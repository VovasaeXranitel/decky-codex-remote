"""Optional offline dictation. Decode in an isolated process, never save microphone data."""
import ctypes as c
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import urllib.request
import zipfile

WHEEL = ("https://files.pythonhosted.org/packages/fc/ca/83398cfcd557360a3d7b2d732aee1c5f6999f68618d1645f38d53e14c9ff/vosk-0.3.45-py3-none-manylinux_2_12_x86_64.manylinux2010_x86_64.whl",
         "25e025093c4399d7278f543568ed8cc5460ac3a4bf48c23673ace1e25d26619f")
LANGUAGES = {
    "ru": ("ru-0.22", "961d5ff98a17f4aa6de69864d0aa71fa5bac682301d2b5d17a3f24c5c99a46d4"),
    "en": ("en-us-0.15", "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498"),
}


def archive(url, digest):
    with urllib.request.urlopen(url, timeout=30) as response:
        data = response.read(64 * 1024 * 1024)
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Speech package checksum mismatch")
    return zipfile.ZipFile(io.BytesIO(data))


def unpack(root, lang):
    name, digest = LANGUAGES[lang]
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    model = "vosk-model-small-" + name
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        if not (root / "libvosk.so").exists():
            with archive(*WHEEL) as wheel:
                lib = Path(tmp) / "libvosk.so"
                lib.write_bytes(wheel.read("vosk/libvosk.so"))
                lib.replace(root / "libvosk.so")
        if not (root / lang).exists():
            with archive(f"https://alphacephei.com/vosk/models/{model}.zip", digest) as package:
                package.extractall(tmp)
            (Path(tmp) / model).replace(root / lang)


def recognize(root, lang, pcm):
    # This process exits after one utterance, releasing the acoustic model.
    lib = c.CDLL(str(root / "libvosk.so"))
    ptr, string = c.c_void_p, c.c_char_p
    def bind(name, result, *args):
        fn = getattr(lib, "vosk_" + name)
        fn.argtypes, fn.restype = args, result
        return fn

    bind("set_log_level", None, c.c_int)(-1)
    model = bind("model_new", ptr, string)(os.fsencode(root / lang))
    if not model:
        raise RuntimeError("Model not available")
    decoder = bind("recognizer_new", ptr, ptr, c.c_float)(model, 16000)
    if not decoder:
        raise RuntimeError("Decoder not available")
    feed = bind("recognizer_accept_waveform", c.c_int, ptr, string, c.c_int)
    result = bind("recognizer_result", string, ptr)
    final = bind("recognizer_final_result", string, ptr)
    parts = []
    for pos in range(0, len(pcm), 8000):
        chunk = pcm[pos:pos + 8000]
        if feed(decoder, chunk, len(chunk)) == 1:
            parts.append(json.loads(result(decoder))["text"])
    parts.append(json.loads(final(decoder))["text"])
    return " ".join(filter(None, parts)).strip()


class Voice:
    def __init__(self, root):
        self.root = root
        self.lock = threading.Lock()
        self.process = None
        self.token = None
        self.busy = False

    def stop(self):
        with self.lock:
            self.token = None
            if self.process and self.process.poll() is None:
                self.process.terminate()

    def run(self, action, lang, token):
        if lang not in LANGUAGES or not isinstance(token, str) or not token:
            raise ValueError("Invalid voice request")
        if action == "status":
            return "ready" if (self.root / lang / "am/final.mdl").is_file() else "missing"
        with self.lock:
            if action in ("finish", "cancel"):
                if self.token == token:
                    if action == "cancel":
                        self.token = None
                    if self.process and self.process.poll() is None:
                        self.process.terminate()
                return ""
            if self.busy:
                raise RuntimeError("Speech input is busy")
            self.busy, self.token = True, token
        try:
            if action == "install":
                unpack(self.root, lang)
                return "ready"
            if action != "record" or self.run("status", lang, token) != "ready":
                raise ValueError("Speech input unavailable")
            env = dict(os.environ, XDG_RUNTIME_DIR=f"/run/user/{os.getuid()}", OPENBLAS_NUM_THREADS="1")
            # Use SteamOS libraries for parec and Python, not Decky's frozen runtime.
            if env.get("LD_LIBRARY_PATH_ORIG"):
                env["LD_LIBRARY_PATH"] = env["LD_LIBRARY_PATH_ORIG"]
            else:
                env.pop("LD_LIBRARY_PATH", None)
            with self.lock:
                if self.token != token:
                    return ""
                self.process = subprocess.Popen(
                    ["/usr/bin/parec", "--raw", "--format=s16le", "--rate=16000", "--channels=1",
                     "--latency-msec=50", "--client-name=Codex Remote"],
                    stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env)
            try:
                pcm = self.process.communicate(timeout=20)[0]
            except subprocess.TimeoutExpired:
                self.process.kill()
                pcm = self.process.communicate()[0]
            if token != self.token:
                return ""
            if len(pcm) < 4000:
                raise RuntimeError("Microphone unavailable")
            result = subprocess.run(["/usr/bin/python3", "-IS", __file__, str(self.root), lang],
                                    input=pcm, capture_output=True, timeout=40, check=True, env=env)
            return result.stdout.decode().strip() if self.token == token else ""
        finally:
            with self.lock:
                self.process = self.token = None
                self.busy = False


if __name__ == "__main__":
    print(recognize(Path(sys.argv[1]), sys.argv[2], sys.stdin.buffer.read()))
