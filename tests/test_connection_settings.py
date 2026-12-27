import json
import tempfile
import unittest
from pathlib import Path
from py_modules.codex_remote.domain.models import computer_selected
from py_modules.codex_remote.infrastructure.settings_store import SettingsStore


class ConnectionSettingsTest(unittest.TestCase):
    def test_clean_start_and_021_migration_require_new_pairing(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "settings.json"
            store = SettingsStore(path)
            self.assertEqual(store.read(), {"relayEnvironmentId": "", "autoRefresh": True})
            path.write_text(json.dumps({
                "host": "old-pc", "port": "43871", "serverUrl": "ws://old-pc",
                "token": "dummy", "proxyEnabled": True, "proxyHost": "127.0.0.1",
                "proxyPort": "12334", "autoRefresh": False,
            }), encoding="utf-8")
            expected = {"relayEnvironmentId": "", "autoRefresh": False}
            self.assertEqual(store.read(), expected)
            self.assertEqual(json.loads(path.read_text(encoding="utf-8")), expected)
            self.assertEqual(SettingsStore(path).read(), expected)

    def test_legacy_endpoint_cannot_select_a_computer(self):
        self.assertFalse(computer_selected({"host": "old-pc", "serverUrl": "wss://old-pc", "token": "old-token"}))
        self.assertFalse(computer_selected({"relayEnvironmentId": "  "}))
        self.assertTrue(computer_selected({"relayEnvironmentId": " env "}))
