import base64
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from py_modules.codex_remote.infrastructure.relay_key import OpenSslDeviceKey, canonical_payload, openssl_environment


class OpenSslEnvironmentTest(unittest.TestCase):
    def test_frozen_runtime_restores_original_system_linker_paths(self):
        with patch("sys.frozen", True, create=True), patch.dict("os.environ", {"LD_LIBRARY_PATH": "/tmp/_MEI123", "LD_LIBRARY_PATH_ORIG": "/system/lib"}, clear=True):
            self.assertEqual(openssl_environment()["LD_LIBRARY_PATH"], "/system/lib")

    def test_frozen_runtime_removes_bundle_path_when_no_original_exists(self):
        with patch("sys.frozen", True, create=True), patch.dict("os.environ", {"LD_LIBRARY_PATH": "/tmp/_MEI123"}, clear=True):
            self.assertNotIn("LD_LIBRARY_PATH", openssl_environment())


@unittest.skipUnless(os.name == "posix" and shutil.which("openssl"), "SteamOS OpenSSL provider")
class RelayKeyTest(unittest.TestCase):
    def test_device_key_survives_reload_and_signature_verifies(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            key = OpenSslDeviceKey(root / "keys")
            reloaded = OpenSslDeviceKey(root / "keys")
            self.assertEqual(key.identity(), reloaded.identity())
            self.assertEqual(stat.S_IMODE((root / "keys/device.pem").stat().st_mode), 0o600)
            payload = {"type": "remoteControlClientConnection", "nonce": "test-nonce"}
            signed = key.sign(payload)
            signature = root / "signature.der"
            signature.write_bytes(base64.b64decode(signed["signatureDerBase64"]))
            public = root / "public.pem"
            subprocess.run(["openssl", "pkey", "-in", str(root / "keys/device.pem"), "-pubout", "-out", str(public)], check=True, stderr=subprocess.DEVNULL)
            checked = subprocess.run(["openssl", "dgst", "-sha256", "-verify", str(public), "-signature", str(signature)],
                                     input=canonical_payload(payload), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
            self.assertEqual(checked.returncode, 0)
            checked = subprocess.run(["openssl", "dgst", "-sha256", "-verify", str(public), "-signature", str(signature)],
                                     input=b"different payload", stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
            self.assertNotEqual(checked.returncode, 0)

    def test_publicly_readable_key_and_symlink_are_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary) / "keys"
            OpenSslDeviceKey(directory)
            path = directory / "device.pem"
            path.chmod(0o644)
            with self.assertRaises(ValueError):
                OpenSslDeviceKey(directory)
            path.chmod(0o600)
            other = directory / "other.pem"
            path.rename(other)
            path.symlink_to(other)
            with self.assertRaises(ValueError):
                OpenSslDeviceKey(directory)


if __name__ == "__main__":
    unittest.main()
