import base64
from datetime import datetime, timezone
import hashlib
import json
import unittest
from unittest.mock import Mock, patch

from py_modules.codex_remote.infrastructure.relay_transport import RelayTransport, SCOPES, socket_proof


class RelayTransportTest(unittest.TestCase):
    def setUp(self):
        self.wire = Mock()
        self.transport = RelayTransport(self.wire)
        self.transport._client = "client"
        self.transport._environment = "host"
        self.transport._stream = "stream"

    def envelope(self, **fields):
        return {"client_id": "client", "env_id": "host", "stream_id": "stream", "seq_id": 1,
                "type": "server_message", "message": {"id": 1, "result": {}}, **fields}

    def test_close_retires_a_stream_even_if_its_socket_is_already_gone(self):
        self.transport._authenticated = True
        self.wire.send_json.side_effect = RuntimeError("Socket is not connected")
        self.transport.close()
        self.wire.close.assert_called_once()
        self.assertFalse(self.transport._authenticated)

    def test_outbound_requests_have_host_stream_and_increasing_sequence(self):
        self.transport.send_json({"id": 1, "method": "initialize"})
        self.transport.send_json({"method": "initialized"})
        first, second = [call.args[0] for call in self.wire.send_json.call_args_list]
        self.assertEqual((first["env_id"], first["stream_id"], first["client_id"]), ("host", "stream", "client"))
        self.assertEqual((first["seq_id"], second["seq_id"]), (1, 2))
        self.assertEqual(first["message"]["method"], "initialize")

    def test_large_request_is_chunked_without_changing_rpc_or_sequence(self):
        request = {"id": 1, "method": "turn/start", "params": {"text": "СЏ" * 120000}}
        self.transport.send_json(request)
        chunks = [call.args[0] for call in self.wire.send_json.call_args_list]
        self.assertGreater(len(chunks), 1)
        self.assertEqual({chunk["seq_id"] for chunk in chunks}, {1})
        self.assertTrue(all(chunk["type"] == "client_message_chunk" for chunk in chunks))
        raw = b"".join(base64.b64decode(chunk["message_chunk_base64"]) for chunk in chunks)
        self.assertEqual(json.loads(raw), request)

    def test_duplicate_is_ignored_and_sequence_gap_requires_new_connection(self):
        self.assertEqual(self.transport._accept(self.envelope()), {"id": 1, "result": {}})
        self.assertIsNone(self.transport._accept(self.envelope()))
        with self.assertRaisesRegex(RuntimeError, "lost messages"):
            self.transport._accept(self.envelope(seq_id=3))

    def test_different_controller_is_rejected_and_other_host_is_not_routed(self):
        with self.assertRaises(ValueError):
            self.transport._accept(self.envelope(client_id="other"))
        self.assertIsNone(self.transport._accept(self.envelope(env_id="other")))
        self.assertIsNone(self.transport._accept(self.envelope(stream_id="other")))

    def test_chunked_unicode_response_reassembles_across_byte_boundaries(self):
        response = {"result": {"text": "РџСЂРёРІРµС‚"}}
        raw = json.dumps(response, ensure_ascii=False).encode()
        parts = (raw[:24], raw[24:])
        for index, part in enumerate(parts):
            result = self.transport._accept(self.envelope(type="server_message_chunk", segment_id=index,
                segment_count=2, message_size_bytes=len(raw), message_chunk_base64=base64.b64encode(part).decode()))
            self.assertEqual(result, None if index == 0 else response)

    def test_chunk_sizes_and_order_are_enforced(self):
        for changes in ({"segment_id": 1}, {"segment_count": 999999}, {"message_size_bytes": 1}):
            with self.subTest(changes=changes), self.assertRaises((ValueError, RuntimeError)):
                self.transport._chunks = None
                self.transport._accept(self.envelope(type="server_message_chunk", **{
                    "segment_id": 0, "segment_count": 2, "message_size_bytes": 5,
                    "message_chunk_base64": base64.b64encode(b"abc").decode(), **changes}))

    def test_relay_error_is_correlated_to_the_pending_request(self):
        self.transport.send_json({"id": 9, "method": "thread/read"})
        response = self.transport._accept(self.envelope(message={"type": "error", "code": 503, "message": "offline"}))
        self.assertEqual(response, {"id": 9, "error": {"code": 503, "message": "offline"}})

    def test_unknown_host_stream_is_not_treated_as_a_healthy_connection(self):
        with self.assertRaisesRegex(RuntimeError, "no longer active"):
            self.transport._accept(self.envelope(type="pong", status="unknown"))

    def test_binary_json_envelopes_use_the_same_rpc_routing(self):
        self.wire.receive_frame.return_value = (2, json.dumps(self.envelope()).encode())
        opcode, payload = self.transport.receive_frame()
        self.assertEqual(opcode, 1)
        self.assertEqual(json.loads(payload), {"id": 1, "result": {}})

    def test_socket_proof_binds_signature_to_account_target_token_and_scope(self):
        token = "test-session-token"
        expires = 2000000000
        enrollment = {"remote_control_token": token, "expires_at": datetime.fromtimestamp(expires, timezone.utc).isoformat(),
                      "client_id": "client", "account_user_id": "user"}
        digest = base64.urlsafe_b64encode(hashlib.sha256(token.encode()).digest()).rstrip(b"=").decode()
        challenge = {"type": "device_key_challenge", "purpose": "remote_control_client_websocket", "audience": "remote_control_client_websocket",
                     "targetOrigin": "https://chatgpt.com", "targetPath": "/backend-api/codex/remote/control/client",
                     "clientId": "client", "accountUserId": "user", "scopes": SCOPES, "tokenExpiresAt": expires,
                     "tokenSha256Base64url": digest, "nonce": base64.urlsafe_b64encode(b"n" * 32).rstrip(b"=").decode(), "sessionId": "session"}
        key = Mock(key_id="key")
        key.sign.return_value = {"algorithm": "ecdsa_p256_sha256", "signatureDerBase64": "signature", "signedPayloadBase64": "payload"}
        with patch("time.time", return_value=1900000000):
            self.assertEqual(socket_proof(challenge, key, enrollment)["type"], "device_key_proof")
            for field, value in (("clientId", "other"), ("accountUserId", "other"), ("targetOrigin", "https://evil.example"),
                                 ("targetPath", "/different"), ("tokenSha256Base64url", "other"), ("scopes", []), ("nonce", "short")):
                with self.subTest(field=field), self.assertRaises(ValueError):
                    socket_proof({**challenge, field: value}, key, enrollment)
        self.assertEqual(key.sign.call_count, 1)


if __name__ == "__main__":
    unittest.main()
