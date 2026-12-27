"""Experimental SteamOS key provider using the system OpenSSL executable.

This is a file-backed compatibility provider, NOT a hardware/non-exportable key.
The protocol's os_protected_nonextractable value is a compatibility label, as in
the community Linux client. Private material remains exportable by its owner.
"""

import base64
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import uuid


def canonical_payload(payload: dict) -> bytes:
    return json.dumps({"domain": "codex-device-key-sign-payload/v1", "payload": payload},
                      separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def openssl_environment() -> dict[str, str]:
    environment = os.environ.copy()
    if getattr(sys, "frozen", False) or hasattr(sys, "_MEIPASS"):
        # PyInstaller redirects the dynamic linker to its bundled libraries.
        # System OpenSSL must load the matching system libssl/libcrypto instead.
        original = environment.get("LD_LIBRARY_PATH_ORIG")
        if original:
            environment["LD_LIBRARY_PATH"] = original
        else:
            environment.pop("LD_LIBRARY_PATH", None)
    return environment


class OpenSslDeviceKey:
    def __init__(self, directory: Path) -> None:
        if os.name == "nt":
            raise RuntimeError("SteamOS relay keys need OpenSSL on Linux; use the Windows controller probe for PC tests")
        self._openssl = shutil.which("openssl")
        if not self._openssl:
            raise RuntimeError("OpenSSL is required for the experimental SteamOS relay")
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        info = directory.lstat()
        if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
            raise ValueError("Relay key directory must be owned by this user with permissions 0700")
        self._path = directory / "device.pem"
        if not self._path.exists():
            descriptor = os.open(self._path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
            try:
                result = subprocess.run([self._openssl, "genpkey", "-algorithm", "EC", "-pkeyopt", "ec_paramgen_curve:P-256"],
                                        stdout=descriptor, stderr=subprocess.DEVNULL, timeout=10, env=openssl_environment())
                if result.returncode:
                    raise RuntimeError("OpenSSL could not create a relay device key")
                os.fsync(descriptor)
            except Exception:
                self._path.unlink(missing_ok=True)
                raise
            finally:
                os.close(descriptor)
        info = self._path.lstat()
        if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o600:
            raise ValueError("Relay private key must be owned by this user with permissions 0600")
        self.public_key = base64.b64encode(self._run(["pkey", "-in", str(self._path), "-pubout", "-outform", "DER"])).decode("ascii")
        # Stable, public identifier; no separate key-id file to lose on restart.
        self.key_id = "codex-remote-" + str(uuid.uuid5(uuid.NAMESPACE_OID, self.public_key))

    def _run(self, args: list[str], data: bytes | None = None) -> bytes:
        result = subprocess.run([self._openssl, *args], input=data, stdout=subprocess.PIPE,
                                stderr=subprocess.DEVNULL, timeout=10, env=openssl_environment())
        if result.returncode:
            raise RuntimeError("OpenSSL relay device-key operation failed")
        return result.stdout

    def identity(self) -> dict:
        return {"algorithm": "ecdsa_p256_sha256", "keyId": self.key_id,
                "protectionClass": "os_protected_nonextractable", "publicKeySpkiDerBase64": self.public_key}

    def sign(self, payload: dict) -> dict:
        serialized = canonical_payload(payload)
        signature = self._run(["dgst", "-sha256", "-sign", str(self._path)], serialized)
        return {"algorithm": "ecdsa_p256_sha256", "signatureDerBase64": base64.b64encode(signature).decode("ascii"),
                "signedPayloadBase64": base64.b64encode(serialized).decode("ascii")}
