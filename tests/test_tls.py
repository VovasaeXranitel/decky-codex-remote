import ssl
import unittest
from unittest.mock import Mock, patch

from py_modules.codex_remote.infrastructure.tls import client_tls_context


class TlsTest(unittest.TestCase):
    def test_embedded_python_loads_system_bundle_and_keeps_verification(self):
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        loader = Mock()
        with patch("py_modules.codex_remote.infrastructure.tls.ssl.create_default_context", return_value=context), \
             patch("py_modules.codex_remote.infrastructure.tls.os.name", "posix"), \
             patch.dict("os.environ", {}, clear=True), \
             patch("py_modules.codex_remote.infrastructure.tls.Path") as path, \
             patch.object(ssl.SSLContext, "load_verify_locations", loader):
            path.return_value.is_file.return_value = True
            result = client_tls_context()
        loader.assert_called_once_with(cafile="/etc/ssl/certs/ca-certificates.crt")
        self.assertTrue(result.check_hostname)
        self.assertEqual(result.verify_mode, ssl.CERT_REQUIRED)

    def test_custom_trust_configuration_is_preserved(self):
        context = Mock()
        with patch("py_modules.codex_remote.infrastructure.tls.ssl.create_default_context", return_value=context), \
             patch("py_modules.codex_remote.infrastructure.tls.os.name", "posix"), \
             patch.dict("os.environ", {"SSL_CERT_FILE": "/custom/roots.pem"}):
            self.assertIs(client_tls_context(), context)
        context.load_verify_locations.assert_not_called()


if __name__ == "__main__":
    unittest.main()
