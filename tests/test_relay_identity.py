import base64
import json
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import Mock
from urllib.parse import parse_qs, urlencode, urlparse

from codex_remote.infrastructure.relay_auth import RelayAuth
from codex_remote.infrastructure.relay_identity import StepUpLogin, enrollment_proof, validate_step_up


def token(claims):
    raw = json.dumps(claims).encode()
    return "header." + base64.urlsafe_b64encode(raw).rstrip(b"=").decode() + ".signature"


class RelayIdentityTest(unittest.TestCase):
    def test_browser_callback_checks_origin_port_state_and_single_use(self):
        flow = StepUpLogin(scope="openid profile email offline_access")
        try:
            query = urlencode({"state": flow.state, "code": "one-use-code"})
            for url in ("http://evil.example/auth/callback?" + query, flow.redirect_uri + "?state=wrong&code=x",
                        flow.redirect_uri.replace(str(flow.server.server_port), "9999") + "?" + query,
                        flow.redirect_uri + "?" + query + "&code=duplicate"):
                self.assertFalse(flow.accept_callback(url))
            self.assertTrue(flow.accept_callback(flow.redirect_uri + "?" + query))
            self.assertFalse(flow.accept_callback(flow.redirect_uri + "?" + query))
            params = parse_qs(urlparse(flow.url).query)
            self.assertEqual(params["code_challenge_method"], ["S256"])
            self.assertNotIn("reauth", params)
        finally:
            flow.server.server_close()

    def test_step_up_requires_fresh_login_for_the_same_user_with_exact_scope(self):
        api = Mock(user_ids={"user"})
        now = time.time()
        claims = {"iat": int(now), "pwd_auth_time": int(now * 1000), "scope": "codex.remote_control.enroll",
                  "https://api.openai.com/auth": {"chatgpt_account_user_id": "user"}}
        validate_step_up(token(claims), api)
        for change in ({"iat": int(now) - 301}, {"pwd_auth_time": int(now * 1000) - 300001},
                       {"scope": "openid"}, {"scope": "codex.remote_control.enroll other"},
                       {"https://api.openai.com/auth": {"chatgpt_account_user_id": "other"}}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate_step_up(token({**claims, **change}), api)

    def test_enrollment_signature_rejects_another_target_before_signing(self):
        key = Mock(key_id="key")
        key.identity.return_value = {"keyId": "key"}
        with self.assertRaises(ValueError):
            enrollment_proof({"target_origin": "https://evil.example"}, key, "user", "client")
        key.sign.assert_not_called()

    def test_account_and_key_material_never_appear_in_public_status(self):
        with tempfile.TemporaryDirectory() as temporary:
            auth = RelayAuth(Path(temporary) / "relay")
            auth._saved = {"tokens": {"access_token": "secret-access", "refresh_token": "secret-refresh"},
                           "controller": {"client_id": "private-client", "key_id": "private-key"}}
            auth._save()
            public = json.dumps(auth.status())
            for secret in ("secret-access", "secret-refresh", "private-client", "private-key"):
                self.assertNotIn(secret, public)
            loaded = RelayAuth(auth._directory)
            self.assertTrue(loaded.status()["authorized"])

    def test_revocation_removes_controller_without_logging_out_the_account(self):
        with tempfile.TemporaryDirectory() as temporary:
            auth = RelayAuth(Path(temporary) / "relay")
            auth._saved = {"tokens": {"access_token": "secret"}, "controller": {"client_id": "client"}}
            api = Mock()
            auth._api = lambda: api
            auth.revoke()
            api.call.assert_called_once_with("/wham/remote/control/clients/client", method="DELETE")
            self.assertTrue(auth.status()["hasAccount"])
            self.assertFalse(auth.status()["authorized"])


if __name__ == "__main__":
    unittest.main()
