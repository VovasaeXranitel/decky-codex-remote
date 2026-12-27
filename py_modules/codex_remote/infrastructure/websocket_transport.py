import base64
import hashlib
import json
import os
import re
import socket
import ssl
import struct
from collections.abc import Callable
from typing import Any
from urllib.parse import urlparse

from .tls import client_tls_context
from py_modules.codex_remote.domain.models import AuthorizationRequired


SocketLike = socket.socket | ssl.SSLSocket
MAX_WEBSOCKET_MESSAGE = 100 * 1024 * 1024


class WebSocketTransport:
    def __init__(
        self,
        sock: SocketLike | None = None,
        mask_provider: Callable[[], bytes] | None = None,
    ) -> None:
        self._sock = sock
        self._mask_provider = mask_provider or (lambda: os.urandom(4))
        self._incoming = bytearray()
        self._fragment = bytearray()
        self._fragment_opcode: int | None = None

    @property
    def sock(self) -> SocketLike | None:
        return self._sock

    def connect_url(self, url: str, token: str = "", *, headers: dict[str, str] | None = None) -> None:
        self._incoming.clear()
        self._fragment.clear()
        self._fragment_opcode = None
        parsed = urlparse(url)
        if parsed.scheme not in {"ws", "wss"}:
            raise ValueError("WebSocket endpoint must start with ws:// or wss://.")
        if not parsed.hostname:
            raise ValueError("WebSocket endpoint host is required.")
        host = parsed.hostname
        port_number = parsed.port or (443 if parsed.scheme == "wss" else 80)
        path = parsed.path or "/"
        if parsed.query:
            path = f"{path}?{parsed.query}"
        raw = self._open_socket(host, port_number, parsed.scheme == "wss")
        try:
            self._handshake(raw, host, port_number, path, token, headers)
            raw.settimeout(1)
            self._sock = raw
        except Exception:
            raw.close()
            raise

    def _open_socket(self, host: str, port: int, use_tls: bool) -> SocketLike:
        raw = socket.create_connection((host, port), timeout=5)
        if use_tls:
            try:
                return client_tls_context().wrap_socket(raw, server_hostname=host)
            except Exception:
                raw.close()
                raise
        return raw

    def _handshake(self, raw: SocketLike, host: str, port_number: int, path: str, token: str, extra_headers: dict[str, str] | None = None) -> None:
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        headers = [
            f"GET {path} HTTP/1.1",
            f"Host: {host}:{port_number}",
            "Upgrade: websocket",
            "Connection: Upgrade",
            f"Sec-WebSocket-Key: {key}",
            "Sec-WebSocket-Version: 13",
        ]
        if token:
            if any(ord(char) < 32 or ord(char) > 126 for char in token):
                raise ValueError("Invalid WebSocket authorization token.")
            headers.append(f"Authorization: Bearer {token}")
        reserved = {"host", "upgrade", "connection", "authorization", "sec-websocket-key", "sec-websocket-version", "sec-websocket-extensions", "sec-websocket-protocol"}
        for name, value in (extra_headers or {}).items():
            if not re.fullmatch(r"[!#$%&'*+.^_`|~0-9A-Za-z-]+", name) or name.lower() in reserved:
                raise ValueError("Invalid or reserved WebSocket header name.")
            if any(ord(char) < 32 or ord(char) > 126 for char in value):
                raise ValueError("Invalid WebSocket header value.")
            headers.append(f"{name}: {value}")
        raw.sendall(("\r\n".join(headers) + "\r\n\r\n").encode("ascii"))
        response = self._read_http_head(raw, "WebSocket handshake failed.", "WebSocket handshake response too large.")
        head = response.split(b"\r\n\r\n", 1)[0].decode("iso-8859-1")
        if " 101 " not in head.split("\r\n", 1)[0]:
            status_line = head.split("\r\n", 1)[0]
            if " 401 " in status_line or " 403 " in status_line:
                raise AuthorizationRequired("Check ChatGPT Relay authorization.")
            raise RuntimeError(status_line)
        accept = base64.b64encode(hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode("ascii")).digest()).decode("ascii")
        if accept.lower() not in head.lower():
            raise RuntimeError("Invalid WebSocket accept header.")

    def _read_http_head(self, sock: SocketLike, closed_message: str, too_large_message: str) -> bytes:
        response = b""
        while b"\r\n\r\n" not in response:
            chunk = sock.recv(1)
            if not chunk:
                raise RuntimeError(closed_message)
            response += chunk
            if len(response) > 65536:
                raise RuntimeError(too_large_message)
        return response

    def close(self) -> None:
        sock = self._sock
        self._sock = None
        if sock:
            try:
                sock.close()
            except OSError:
                pass

    def send_json(self, payload: dict[str, Any]) -> None:
        data = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        self.send_frame(0x1, data)

    def receive_json(self, timeout: float = 1.0) -> tuple[int, dict[str, Any] | None]:
        opcode, payload = self.receive_frame(timeout)
        if opcode != 0x1:
            return opcode, None
        return opcode, json.loads(payload.decode("utf-8"))

    def receive_frame(self, timeout: float = 1.0) -> tuple[int, bytes]:
        sock = self._require_socket()
        previous_timeout = sock.gettimeout()
        sock.settimeout(timeout)
        try:
            opcode, payload = self.read_frame()
        finally:
            sock.settimeout(previous_timeout)
        return opcode, payload

    def send_frame(self, opcode: int, payload: bytes) -> None:
        sock = self._require_socket()
        header = bytearray([0x80 | opcode])
        length = len(payload)
        if length < 126:
            header.append(0x80 | length)
        elif length < 65536:
            header.append(0x80 | 126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(0x80 | 127)
            header.extend(struct.pack("!Q", length))
        mask = self._mask_provider()
        header.extend(mask)
        masked = bytes(byte ^ mask[index % 4] for index, byte in enumerate(payload))
        sock.sendall(bytes(header) + masked)

    def read_frame(self) -> tuple[int, bytes]:
        while True:
            final, opcode, payload = self._read_wire_frame()
            if opcode in {0x8, 0x9, 0xA}:
                return opcode, payload
            if opcode == 0:
                if self._fragment_opcode is None:
                    raise RuntimeError("Unexpected WebSocket continuation frame.")
            elif self._fragment_opcode is not None:
                raise RuntimeError("WebSocket message interrupted by a new data frame.")
            elif final:
                return opcode, payload
            else:
                self._fragment_opcode = opcode
            if len(self._fragment) + len(payload) > MAX_WEBSOCKET_MESSAGE:
                raise ValueError("WebSocket message exceeds size limit.")
            self._fragment.extend(payload)
            if final:
                result = self._fragment_opcode, bytes(self._fragment)
                self._fragment.clear()
                self._fragment_opcode = None
                return result

    def _read_wire_frame(self) -> tuple[bool, int, bytes]:
        self._fill_incoming(2)
        final = bool(self._incoming[0] & 0x80)
        opcode = self._incoming[0] & 0x0F
        if self._incoming[0] & 0x70 or opcode not in {0, 1, 2, 8, 9, 10}:
            raise RuntimeError("Invalid or unsupported WebSocket frame flags.")
        masked = bool(self._incoming[1] & 0x80)
        length = self._incoming[1] & 0x7F
        offset = 2
        if length == 126:
            self._fill_incoming(4)
            length = struct.unpack("!H", self._incoming[2:4])[0]
            offset = 4
        elif length == 127:
            self._fill_incoming(10)
            length = struct.unpack("!Q", self._incoming[2:10])[0]
            offset = 10
        if length > MAX_WEBSOCKET_MESSAGE:
            raise ValueError("WebSocket frame exceeds size limit.")
        if opcode in {8, 9, 10} and (not final or length > 125):
            raise RuntimeError("Invalid WebSocket control frame.")
        if masked:
            self._fill_incoming(offset + 4)
            mask = self._incoming[offset:offset + 4]
            offset += 4
        self._fill_incoming(offset + length)
        payload = bytes(self._incoming[offset:offset + length])
        del self._incoming[:offset + length]
        if masked:
            payload = bytes(byte ^ mask[index % 4] for index, byte in enumerate(payload))
        return final, opcode, payload

    def _require_socket(self) -> SocketLike:
        if not self._sock:
            raise RuntimeError("Socket is not connected.")
        return self._sock

    def _fill_incoming(self, count: int) -> None:
        sock = self._require_socket()
        while len(self._incoming) < count:
            chunk = sock.recv(min(65536, count - len(self._incoming)))
            if not chunk:
                raise RuntimeError("Socket closed.")
            # Keep partial headers and payloads across socket timeouts.
            self._incoming.extend(chunk)
