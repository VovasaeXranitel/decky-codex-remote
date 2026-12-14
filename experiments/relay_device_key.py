"""Windows test-controller key, kept non-exportable by CNG (not Decky runtime)."""

import base64
import ctypes
from ctypes import wintypes
import hashlib
import json
import os
import uuid


def canonical_payload(payload: dict) -> bytes:
    # Field order is part of the device-key wire contract.
    return json.dumps({"domain": "codex-device-key-sign-payload/v1", "payload": payload},
                      separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def der_integer(value: bytes) -> bytes:
    value = value.lstrip(b"\0") or b"\0"
    if value[0] & 0x80:
        value = b"\0" + value
    return b"\x02" + bytes([len(value)]) + value


class WindowsDeviceKey:
    """An isolated ephemeral enrollment identity; its persisted CNG key is deleted on close."""

    def __init__(self) -> None:
        if os.name != "nt":
            raise RuntimeError("This probe needs Windows CNG. A SteamOS key provider is still required.")
        self._lib = ctypes.WinDLL("ncrypt.dll")
        handle = ctypes.c_size_t
        ptr = ctypes.c_void_p
        dword = wintypes.DWORD
        definitions = {
            "NCryptOpenStorageProvider": [ctypes.POINTER(handle), wintypes.LPCWSTR, dword],
            "NCryptCreatePersistedKey": [handle, ctypes.POINTER(handle), wintypes.LPCWSTR, wintypes.LPCWSTR, dword, dword],
            "NCryptFinalizeKey": [handle, dword],
            "NCryptExportKey": [handle, handle, wintypes.LPCWSTR, ptr, ptr, dword, ctypes.POINTER(dword), dword],
            "NCryptSignHash": [handle, ptr, ptr, dword, ptr, dword, ctypes.POINTER(dword), dword],
            "NCryptDeleteKey": [handle, dword],
            "NCryptFreeObject": [handle],
        }
        for name, args in definitions.items():
            function = getattr(self._lib, name)
            function.argtypes = args
            function.restype = ctypes.c_long
        self._provider = handle()
        self._key = handle()
        self.key_id = "codex-remote-probe-" + str(uuid.uuid4())
        try:
            self._check(self._lib.NCryptOpenStorageProvider(ctypes.byref(self._provider), "Microsoft Software Key Storage Provider", 0))
            # CNG's default export policy does not allow exporting private key material.
            self._check(self._lib.NCryptCreatePersistedKey(self._provider, ctypes.byref(self._key), "ECDSA_P256", self.key_id, 0, 0))
            self._check(self._lib.NCryptFinalizeKey(self._key, 0))
            size = dword()
            self._check(self._lib.NCryptExportKey(self._key, 0, "ECCPUBLICBLOB", None, None, 0, ctypes.byref(size), 0))
            blob = ctypes.create_string_buffer(size.value)
            self._check(self._lib.NCryptExportKey(self._key, 0, "ECCPUBLICBLOB", None, blob, size.value, ctypes.byref(size), 0))
            raw = blob.raw[:size.value]
            if len(raw) != 72 or raw[:8] != b"ECS1\x20\0\0\0":
                raise RuntimeError("Unexpected CNG P-256 public key format")
            spki = bytes.fromhex("3059301306072a8648ce3d020106082a8648ce3d03010703420004") + raw[8:]
            self.public_key = base64.b64encode(spki).decode("ascii")
        except Exception:
            self.close()
            raise

    @staticmethod
    def _check(status: int) -> None:
        if status:
            raise RuntimeError(f"Windows device-key operation failed (0x{status & 0xffffffff:08x})")

    def identity(self) -> dict:
        return {"algorithm": "ecdsa_p256_sha256", "keyId": self.key_id,
                "protectionClass": "os_protected_nonextractable", "publicKeySpkiDerBase64": self.public_key}

    def sign(self, payload: dict) -> dict:
        serialized = canonical_payload(payload)
        digest = hashlib.sha256(serialized).digest()
        output = ctypes.create_string_buffer(64)
        size = wintypes.DWORD()
        self._check(self._lib.NCryptSignHash(self._key, None, digest, len(digest), output, 64, ctypes.byref(size), 0))
        if size.value != 64:
            raise RuntimeError("Unexpected CNG P-256 signature size")
        integers = der_integer(output.raw[:32]) + der_integer(output.raw[32:64])
        signature = b"\x30" + bytes([len(integers)]) + integers
        return {"algorithm": "ecdsa_p256_sha256", "signatureDerBase64": base64.b64encode(signature).decode("ascii"),
                "signedPayloadBase64": base64.b64encode(serialized).decode("ascii")}

    def close(self) -> None:
        if self._key.value:
            status = self._lib.NCryptDeleteKey(self._key, 0)
            if status:
                self._lib.NCryptFreeObject(self._key)
            self._key.value = 0
        if self._provider.value:
            self._lib.NCryptFreeObject(self._provider)
            self._provider.value = 0
