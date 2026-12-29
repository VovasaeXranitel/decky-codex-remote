import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import Mock, patch

from py_modules.codex_remote.application.codex_session import CodexSession
from py_modules.codex_remote.infrastructure.settings_store import SettingsStore


class PluginIdentityBoundaryTest(unittest.IsolatedAsyncioTestCase):
    async def test_activity_has_no_transcript_or_command(self):
        activity = await self.plugin.get_activity()
        self.assertNotIn("transcript", activity)
        self.assertNotIn("command", activity)
        self.assertNotIn("messages", activity)
        self.assertEqual(activity["approvalRequest"], {"id":"17"})

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.settings_path = Path(self.temporary.name) / "settings.json"
        self.store = SettingsStore(self.settings_path)
        settings = self.store.write({"relayEnvironmentId": "pc-A", "autoRefresh": False})
        decky = types.SimpleNamespace(logger=Mock(), DECKY_PLUGIN_SETTINGS_DIR=self.temporary.name)
        spec = importlib.util.spec_from_file_location("plugin_security_fixture", Path(__file__).resolve().parents[1] / "main.py")
        module = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, {"decky_plugin": decky}):
            spec.loader.exec_module(module)
        self.plugin = module.Plugin()
        self.cls = module.Plugin
        self.auth = Mock()
        self.cls._relay_auth = self.auth
        self.old = CodexSession()
        self.old.configure(settings)
        self.old._connected = True
        self.old._thread = Mock()
        self.old._thread.is_alive.return_value = True
        self.old._transport = Mock()
        self.old._active_thread_id = "chat-A"
        self.old._last_state["transcript"] = [{"body": "private account A history"}]
        self.old._handle_message({"id": 17, "method": "item/commandExecution/requestApproval",
                                  "params": {"threadId": "chat-A", "command": "fixture command"}})
        self.cls._client = self.old
        environment = patch.dict("os.environ", {"DECKY_PLUGIN_SETTINGS_DIR": self.temporary.name})
        environment.start()
        self.addCleanup(environment.stop)

    async def test_account_login_retires_old_context_before_starting_oauth(self):
        def login(kind):
            self.assertEqual(kind, "account")
            self.assertIsNot(self.cls._client, self.old)
            self.assertFalse(self.old._connected)
            self.assertEqual(self.store.read(), {"relayEnvironmentId": "", "autoRefresh": False})
            return {"ok": True}
        self.auth.start_login.side_effect = login
        self.assertTrue((await self.plugin.relay_login("account"))["ok"])
        state = await self.plugin.get_state()
        self.assertNotIn("private account A", json.dumps(state))
        self.assertNotEqual(state["sessionId"], self.old.session_id)
        self.assertIsNone(self.cls._client._thread)
        self.old._transport.close.assert_called_once()

    async def test_pc_switch_drops_cached_history_and_pending_requests(self):
        await self.plugin.set_settings({"relayEnvironmentId": "pc-B", "autoRefresh": False})
        self.assertIsNot(self.cls._client, self.old)
        # A late callback on the old object cannot publish into the replacement.
        self.old._last_state["transcript"] = [{"body": "late account A response"}]
        state = await self.plugin.get_state()
        self.assertNotIn("account A", json.dumps(state))
        self.assertNotIn("approvalRequest", state)
        self.assertEqual(state["status"], "disconnected")
        self.assertIsNone(self.cls._client._thread)

    async def test_old_ui_action_cannot_target_a_new_pc_session(self):
        old_id = self.old.session_id
        await self.plugin.set_settings({"relayEnvironmentId": "pc-B"})
        for action in ("approve", "deny", "reply", "pause", "answer"):
            with self.subTest(action=action), self.assertRaisesRegex(ValueError, "Connection changed"):
                await self.plugin.send_action(action, "17", old_id)
        self.old._transport.send_json.assert_not_called()
        self.assertIsNone(self.cls._client._thread)

    async def test_missing_context_action_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "Connection changed"):
            await self.plugin.send_action("approve", "17")
        self.old._transport.send_json.assert_not_called()

    async def test_current_context_can_send_actions(self):
        self.old.send_action = Mock(return_value={"status": "idle"})
        self.assertEqual(await self.plugin.send_action("deny", "17", self.old.session_id), {"status": "idle"})
        self.old.send_action.assert_called_once_with("deny", "17", session_id=self.old.session_id)

    async def test_refresh_preference_does_not_replace_the_session(self):
        await self.plugin.set_settings({"relayEnvironmentId": "pc-A", "autoRefresh": True})
        self.assertIs(self.cls._client, self.old)
        self.assertTrue(self.old._connected)
        self.old._transport.close.assert_not_called()

    async def test_choose_pc_validates_identity_and_starts_connection(self):
        self.auth.status.return_value = {"draftScope": "current"}
        self.auth.environments.return_value = [{"id": "pc-B", "online": True}]
        with patch.object(CodexSession, "begin_connect", return_value=None) as start:
            saved = await self.plugin.choose_pc("pc-B", "current")
            start.assert_called_once()
        self.assertEqual(saved, {"relayEnvironmentId": "pc-B", "autoRefresh": False})
        self.assertEqual((await self.plugin.get_relay())["selectedPC"], "pc-B")
        self.assertFalse(self.old._connected)

    async def test_choose_pc_rejects_stale_list_or_offline_pc(self):
        self.auth.status.return_value = {"draftScope": "current"}
        self.auth.environments.return_value = [{"id": "pc-B", "online": False}]
        for pc, scope in [("pc-B", ""), ("pc-B", "old"), ("pc-B", "current"), ("unknown", "current")]:
            with self.assertRaises(ValueError):
                await self.plugin.choose_pc(pc, scope)
        self.auth.environments.return_value = [{"id": "pc-B", "online": True}]
        self.auth.status.side_effect = [{"draftScope": "current"}, {"draftScope": "other"}]
        with self.assertRaises(ValueError):
            await self.plugin.choose_pc("pc-B", "current")
        self.assertIs(self.cls._client, self.old)
        self.assertEqual(self.store.read()["relayEnvironmentId"], "pc-A")

    async def test_revocation_removes_local_session_history(self):
        self.auth.revoke.return_value = {"ok": True}
        self.assertTrue((await self.plugin.relay_revoke())["ok"])
        state = await self.plugin.get_state()
        self.assertNotIn("private account A", json.dumps(state))
        self.assertNotIn("approvalRequest", state)
        self.assertIsNot(self.cls._client, self.old)
