import unittest
from codex_remote.domain.models import computer_selected


class ConnectionSettingsTest(unittest.TestCase):
    def test_legacy_endpoint_cannot_select_a_computer(self):
        self.assertFalse(computer_selected({"host": "old-pc", "serverUrl": "wss://old-pc", "token": "old-token"}))
        self.assertFalse(computer_selected({"relayEnvironmentId": "  "}))
        self.assertTrue(computer_selected({"relayEnvironmentId": " env "}))
