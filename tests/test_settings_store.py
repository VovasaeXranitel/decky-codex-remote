import json
import tempfile
import unittest
from pathlib import Path

from py_modules.codex_remote.domain.defaults import DEFAULT_SETTINGS
from py_modules.codex_remote.domain.models import normalize_settings
from py_modules.codex_remote.infrastructure.settings_store import SettingsStore


class SettingsStoreTest(unittest.TestCase):
    def test_normalize_settings_coerces_values_and_keeps_defaults(self):
        self.assertEqual(normalize_settings({"relayEnvironmentId": " env ", "autoRefresh": 0}),
                         {"relayEnvironmentId": "env", "autoRefresh": False})

    def test_read_missing_file_returns_default_copy(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = SettingsStore(Path(tmp) / "settings.json")
            store.read()["relayEnvironmentId"] = "changed"
            self.assertEqual(store.read(), DEFAULT_SETTINGS)

    def test_write_creates_parent_and_persists_normalized_settings(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "nested" / "settings.json"
            written = SettingsStore(path).write({"relayEnvironmentId": " env ", "autoRefresh": False})
            self.assertEqual(written, {"relayEnvironmentId": "env", "autoRefresh": False})
            self.assertEqual(json.loads(path.read_text(encoding="utf-8")), written)

    def test_migration_removes_legacy_secrets_and_preserves_relay_credentials(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "settings.json"
            credentials = Path(tmp) / "relay" / "credentials.json"
            credentials.parent.mkdir()
            credentials.write_text('{"fixture": "keep identity"}', encoding="utf-8")
            original = credentials.read_bytes()
            path.write_text(json.dumps({
                "connectionType": "relay", "relayEnvironmentId": "env-work", "autoRefresh": False,
                "host": "old-pc", "port": "43871", "serverUrl": "wss://old-pc", "token": "secret",
                "proxyEnabled": True, "proxyHost": "localhost", "proxyPort": "12334",
            }), encoding="utf-8")
            store = SettingsStore(path)
            self.assertEqual(store.read(), {"relayEnvironmentId": "env-work", "autoRefresh": False})
            self.assertEqual(json.loads(path.read_text(encoding="utf-8")), store.read())
            self.assertEqual(credentials.read_bytes(), original)

    def test_direct_settings_migrate_to_unpaired_relay(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "settings.json"
            path.write_text('{"host": "pc", "token": "secret"}', encoding="utf-8")
            self.assertEqual(SettingsStore(path).read(), DEFAULT_SETTINGS)
            self.assertNotIn("secret", path.read_text(encoding="utf-8"))

    def test_invalid_settings_return_defaults(self):
        for raw in ("{broken", "[]", "null"):
            with self.subTest(raw=raw), tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / "settings.json"
                path.write_text(raw, encoding="utf-8")
                self.assertEqual(SettingsStore(path).read(), DEFAULT_SETTINGS)
