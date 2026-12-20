import base64
import json
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlencode, urlparse

from codex_remote.infrastructure.relay_auth import RelayAuth
from codex_remote.infrastructure.relay_identity import StepUpLogin, enrollment_proof, validate_step_up


def token(claims):
    raw = json.dumps(claims).encode()
    return "header." + base64.urlsafe_b64encode(raw).rstrip(b"=").decode() + ".signature"


class RelayIdentityTest(unittest.TestCase):
    def test_draft_scope_is_stable_opaque_and_separated_by_account_and_controller(self):
        with tempfile.TemporaryDirectory() as temporary:
            auth = RelayAuth(Path(temporary) / "relay")
            auth._saved = {"tokens": {"account_id": "account-a"}, "controller": {
                "client_id": "controller-a", "account_user_id": "user-a"}}
            initial = auth.status()["draftScope"]
            self.assertEqual(len(initial), 64)
            self.assertEqual(auth.status()["draftScope"], initial)
            auth._saved["tokens"]["account_id"] = "account-b"
            self.assertNotEqual(auth.status()["draftScope"], initial)
            auth._saved["tokens"]["account_id"] = "account-a"
            auth._saved["controller"]["client_id"] = "controller-b"
            self.assertNotEqual(auth.status()["draftScope"], initial)
            auth._flow, auth._login_kind = Mock(), "account"
            self.assertEqual(auth.status()["draftScope"], "")
            auth._flow = None
            auth._saved.pop("controller")
            self.assertEqual(auth.status()["draftScope"], "")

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

    def test_same_workspace_relogin_is_bound_to_the_actual_member(self):
        for member, preserved in (("member-A", True), ("member-B", False)):
            with self.subTest(member=member), tempfile.TemporaryDirectory() as temporary:
                auth = RelayAuth(Path(temporary) / "relay")
                auth._saved = {"tokens": {"account_id": "workspace"},
                               "controller": {"client_id": "controller-A", "account_user_id": "member-A"}}
                auth._cached = {"fixture": "old enrollment"}
                flow = Mock(failed=False)
                auth._flow = flow
                auth._login_kind = "account"
                flow.wait_tokens.return_value = {"access_token": token({"https://api.openai.com/auth": {"chatgpt_account_id": "workspace"}})}
                with patch("codex_remote.infrastructure.relay_auth.RelayApi", return_value=Mock(user_ids={member})):
                    auth._finish_login("account", flow)
                self.assertEqual(auth.status()["authorized"], preserved)
                if not preserved:
                    self.assertIsNone(auth._cached)

    def test_account_login_pauses_existing_controller_network_authority(self):
        with tempfile.TemporaryDirectory() as temporary:
            auth = RelayAuth(Path(temporary) / "relay")
            auth._saved = {"tokens": {"access_token": "fixture"}, "controller": {"client_id": "client-A"}}
            auth._flow = Mock(failed=False)
            auth._login_kind = "account"
            self.assertFalse(auth.status()["authorized"])
            for operation in (auth._api, auth.connection, auth.environments, lambda: auth.pair("fixture-code")):
                with self.assertRaisesRegex(RuntimeError, "Finish or cancel account login"):
                    operation()

    def test_cancellation_during_token_exchange_cannot_commit_credentials(self):
        with tempfile.TemporaryDirectory() as temporary:
            auth = RelayAuth(Path(temporary) / "relay")
            original = {"tokens": {"account_id": "account-A"}, "controller": {"client_id": "controller-A"}}
            auth._saved = original.copy()
            flow = Mock(failed=False)
            auth._flow = flow
            auth._login_kind = "account"
            def cancelled_exchange():
                flow.failed = True
                return {"access_token": "a token that must never be accepted"}
            flow.wait_tokens.side_effect = cancelled_exchange
            with patch("codex_remote.infrastructure.relay_auth.RelayApi") as api:
                auth._finish_login("account", flow)
            self.assertEqual(auth._saved, original)
            api.assert_not_called()
            self.assertIsNone(auth._flow)
            self.assertFalse(auth._path.exists())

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
