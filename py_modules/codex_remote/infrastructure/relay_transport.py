"""Experimental protocol-v3 controller stream for the ChatGPT relay."""

import base64
from datetime import datetime
import hashlib
import json
import socket
import threading
import time
from typing import Any
import uuid

from .websocket_transport import WebSocketTransport
from py_modules.codex_remote.domain.models import HostStreamLost

RELAY_URL = "wss://chatgpt.com/backend-api/codex/remote/control/client"
SCOPES = ["remote_control_controller_websocket"]
MAX_MESSAGE = 16 * 1024 * 1024


def socket_proof(challenge: dict, key: Any, enrollment: dict) -> dict:
    token = enrollment["remote_control_token"]
    digest = base64.urlsafe_b64encode(hashlib.sha256(token.encode("utf-8")).digest()).rstrip(b"=").decode("ascii")
    expires = int(datetime.fromisoformat(enrollment["expires_at"].replace("Z", "+00:00")).timestamp())
    expected = {"type": "device_key_challenge", "purpose": "remote_control_client_websocket",
                "audience": "remote_control_client_websocket", "targetOrigin": "https://chatgpt.com",
                "targetPath": "/backend-api/codex/remote/control/client", "clientId": enrollment["client_id"],
                "accountUserId": enrollment["account_user_id"], "scopes": SCOPES,
                "tokenSha256Base64url": digest, "tokenExpiresAt": expires}
    if any(challenge.get(field) != value for field, value in expected.items()) or expires <= time.time():
        raise ValueError("Relay socket challenge does not match this account, token and target")
    nonce = challenge.get("nonce", "")
    try:
        decoded = base64.b64decode(nonce + "=" * (-len(nonce) % 4), altchars=b"-_", validate=True)
    except ValueError:
        decoded = b""
    if len(decoded) < 32 or not challenge.get("sessionId"):
        raise ValueError("Invalid relay socket challenge")
    payload = {"accountUserId": expected["accountUserId"], "audience": expected["audience"],
               "clientId": expected["clientId"], "nonce": nonce, "scopes": SCOPES,
               "sessionId": challenge["sessionId"], "targetOrigin": expected["targetOrigin"],
               "targetPath": expected["targetPath"], "tokenExpiresAt": expires,
               "tokenSha256Base64url": digest, "type": "remoteControlClientConnection"}
    return {"type": "device_key_proof", "keyId": key.key_id, **key.sign(payload)}


class RelayTransport:
    """One host stream. Reconnect starts a new stream; mutations are never replayed."""

    def __init__(self, wire: WebSocketTransport | None = None) -> None:
        self._wire = wire or WebSocketTransport()
        self._lock = threading.RLock()
        self._client = ""
        self._environment = ""
        self._stream = str(uuid.uuid4())
        self._sequence = 0
        self._server_sequence: int | None = None
        self._chunks: dict | None = None
        self._pending_ids: list = []
        self._authenticated = False
        self._last_ping = time.monotonic()

    def connect_relay(self, headers: dict, enrollment: dict, key: Any, environment: str) -> None:
        if not environment or enrollment.get("scopes") != SCOPES:
            raise ValueError("Relay needs an enrolled controller and a selected computer")
        self._client = enrollment["client_id"]
        self._environment = environment
        headers = {**headers, "x-codex-client-id": self._client, "x-codex-protocol-version": "3",
                   "x-codex-client-session-token": "Bearer " + enrollment["remote_control_token"]}
        authorization = headers.pop("Authorization", "")
        if not authorization.startswith("Bearer "):
            raise ValueError("Relay account authorization is missing")
        try:
            self._wire.connect_url(RELAY_URL, authorization[7:], headers=headers)
            challenge = self._receive_wire(10)
            self._wire.send_json(socket_proof(challenge, key, enrollment))
            self._authenticated = True
        except Exception:
            self._wire.close()
            raise

    def _receive_wire(self, timeout: float) -> dict:
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            opcode, raw = self._wire.receive_frame(max(.01, deadline - time.monotonic()))
            if opcode == 0x9:
                self.send_frame(0xA, raw)
                continue
            if opcode == 0x8:
                raise RuntimeError("Relay closed the connection")
            if opcode == 0xA:
                continue
            if opcode not in {0x1, 0x2}:
                raise RuntimeError(f"Unsupported relay WebSocket frame (opcode {opcode})")
            if len(raw) > MAX_MESSAGE:
                raise ValueError("Relay message exceeds size limit")
            data = json.loads(raw)
            if not isinstance(data, dict):
                raise ValueError("Invalid relay message")
            return data
        raise socket.timeout()

    def _envelope(self, kind: str, **fields) -> dict:
        self._sequence += 1
        return {"type": kind, "client_id": self._client, "env_id": self._environment,
                "stream_id": self._stream, "seq_id": self._sequence, **fields}

    def send_json(self, payload: dict) -> None:
        with self._lock:
            raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
            if len(raw) > MAX_MESSAGE:
                raise ValueError("Relay request exceeds size limit")
            envelope = self._envelope("client_message", skip_history=False, message=payload)
            if "method" in payload and "id" in payload:
                self._pending_ids.append(payload["id"])
            if len(raw) <= 100 * 1024:
                self._wire.send_json(envelope)
                return
            envelope.pop("message")
            size = 60 * 1024
            count = (len(raw) + size - 1) // size
            for index in range(count):
                self._wire.send_json({**envelope, "type": "client_message_chunk", "segment_id": index,
                                      "segment_count": count, "message_size_bytes": len(raw),
                                      "message_chunk_base64": base64.b64encode(raw[index * size:(index + 1) * size]).decode("ascii")})

    def receive_frame(self, timeout: float = 1) -> tuple[int, bytes]:
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if time.monotonic() - self._last_ping > 15:
                with self._lock:
                    self._wire.send_json(self._envelope("ping", state="foreground", skip_history=True))
                self._last_ping = time.monotonic()
            envelope = self._receive_wire(max(.01, deadline - time.monotonic()))
            if envelope.get("type") == "device_key_authenticated":
                if envelope.get("clientId") != self._client:
                    raise ValueError("Relay authenticated a different controller")
                continue
            message = self._accept(envelope)
            if message is not None:
                return 0x1, json.dumps(message, separators=(",", ":")).encode("utf-8")
        raise socket.timeout()

    def _accept(self, envelope: dict) -> dict | None:
        if envelope.get("client_id") != self._client:
            raise ValueError("Relay message belongs to a different controller")
        if envelope.get("env_id") != self._environment or envelope.get("stream_id") != self._stream:
            return None
        kind = envelope.get("type")
        if kind == "ack":
            return None
        seq = envelope.get("seq_id")
        if type(seq) is not int or seq < 0:
            raise ValueError("Invalid relay stream sequence")
        if self._server_sequence is not None:
            if seq <= self._server_sequence:
                return None
            if seq != self._server_sequence + 1:
                raise RuntimeError("Relay stream lost messages; reconnect required")
        if kind == "pong":
            if envelope.get("status") != "active":
                raise HostStreamLost("Relay host stream is no longer active")
            self._server_sequence = seq
            return None
        if kind == "server_message_chunk":
            index, count, size = (envelope.get(field) for field in ("segment_id", "segment_count", "message_size_bytes"))
            if any(type(value) is not int for value in (index, count, size)) or not 1 < count <= 1024 or not 0 <= index < count or not 0 < size <= MAX_MESSAGE:
                raise ValueError("Invalid relay chunk metadata")
            chunk = base64.b64decode(envelope.get("message_chunk_base64", ""), validate=True)
            if self._chunks is None:
                if index != 0:
                    raise RuntimeError("Relay chunk stream is incomplete")
                self._chunks = {"sequence": seq, "count": count, "size": size, "parts": [], "bytes": 0}
            assembly = self._chunks
            if (seq, count, size, index) != (assembly["sequence"], assembly["count"], assembly["size"], len(assembly["parts"])):
                raise RuntimeError("Relay chunks are out of order")
            assembly["bytes"] += len(chunk)
            if assembly["bytes"] > size:
                raise ValueError("Relay chunks exceed declared message size")
            assembly["parts"].append(chunk)
            if index + 1 < count:
                return None
            raw = b"".join(assembly["parts"])
            self._chunks = None
            if len(raw) != size:
                raise ValueError("Relay chunk size mismatch")
            message = json.loads(raw)
        elif kind == "server_message":
            if self._chunks is not None:
                raise RuntimeError("Relay chunk stream was interrupted")
            message = envelope.get("message")
        else:
            raise ValueError("Unknown relay envelope")
        if not isinstance(message, dict):
            raise ValueError("Invalid relay JSON-RPC payload")
        self._server_sequence = seq
        with self._lock:
            if message.get("type") == "error" and "id" not in message:
                if not self._pending_ids:
                    raise RuntimeError("Relay reported an uncorrelated error")
                message = {"id": self._pending_ids[0], "error": {k: v for k, v in message.items() if k != "type"}}
            if "method" not in message and message.get("id") in self._pending_ids:
                self._pending_ids.remove(message["id"])
        return message

    def send_frame(self, opcode: int, payload: bytes) -> None:
        with self._lock:
            self._wire.send_frame(opcode, payload)

    def close(self) -> None:
        with self._lock:
            if self._authenticated:
                try:
                    self._wire.send_json(self._envelope("client_closed"))
                except (OSError, RuntimeError):
                    pass
            self._authenticated = False
            self._wire.close()
