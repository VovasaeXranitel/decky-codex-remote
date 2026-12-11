import unittest

from experiments.relay_probe import pairing_summary


class RelayProbeTest(unittest.TestCase):
    def test_pairing_codes_are_redacted_by_default_and_do_not_claim_connection(self):
        result = pairing_summary({"pairingCode": "secret", "manualPairingCode": "123456", "environmentId": "env"})
        self.assertNotIn("secret", str(result))
        self.assertNotIn("123456", str(result))
        self.assertFalse(result["controllerConnected"])

    def test_explicit_local_display_can_reveal_short_lived_codes(self):
        result = pairing_summary({"pairingCode": "short-lived"}, reveal=True)
        self.assertEqual(result["pairingCode"], "short-lived")


if __name__ == "__main__":
    unittest.main()
