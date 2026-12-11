"""Run protocol contracts and a credential-free smoke test against a real Codex binary."""

import argparse
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from codex_remote.application.codex_session import CodexSession


def stop_server(process: subprocess.Popen) -> None:
    # Windows helpers can outlive their parent and keep the isolated home locked.
    if os.name == "nt" and process.poll() is None:
        result = subprocess.run(
            ["taskkill", "/PID", str(process.pid), "/T", "/F"],
            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=15,
        )
        if result.returncode and process.poll() is None:
            raise RuntimeError("Could not stop the isolated App Server process tree")
    elif process.poll() is None:
        process.terminate()
    process.wait(timeout=10)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--codex-exe", type=Path)
    parser.add_argument("--package-root", type=Path, help="Installed @openai packages directory containing the native executable")
    args = parser.parse_args()
    binary = args.codex_exe
    if not binary and args.package_root:
        binary = next(args.package_root.glob("**/bin/codex.exe"), None) or next(args.package_root.glob("**/codex/codex"), None)
    if not binary:
        parser.error("Provide --codex-exe or --package-root")
    executable = str(binary.resolve())
    version = subprocess.check_output([executable, "--version"], text=True).strip()
    with tempfile.TemporaryDirectory(prefix="codex-remote-compat-") as temporary:
        home = Path(temporary)
        env = dict(os.environ, CODEX_HOME=str(home), CODEX_SQLITE_HOME=str(home))
        schema_dir = home / "schema"
        subprocess.run([executable, "app-server", "generate-json-schema", "--experimental", "--out", str(schema_dir)], env=env, check=True, timeout=30)
        subprocess.run([sys.executable, "-m", "unittest", "tests.test_upstream_schema", "-v"], cwd=ROOT, env={**env, "CODEX_SCHEMA_DIR": str(schema_dir)}, check=True, timeout=60)
        with socket.socket() as reserve:
            reserve.bind(("127.0.0.1", 0))
            port = reserve.getsockname()[1]
        token = secrets.token_urlsafe(32)
        token_path = home / "token.txt"
        token_path.write_text(token)
        process = subprocess.Popen([executable, "app-server", "--listen", f"ws://127.0.0.1:{port}", "--ws-auth", "capability-token", "--ws-token-file", str(token_path)], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        client = CodexSession()
        try:
            deadline = time.monotonic() + 15
            while True:
                try:
                    with urlopen(f"http://127.0.0.1:{port}/readyz", timeout=1) as response:
                        assert response.status == 200
                    break
                except OSError:
                    if process.poll() is not None or time.monotonic() >= deadline:
                        raise RuntimeError("Isolated App Server did not become ready")
                    time.sleep(.1)
            client.configure({"host": "127.0.0.1", "port": str(port), "token": token})
            connection = client.connect()
            assert connection["ok"], connection
            account = client.account()
            assert account["ok"], account
            assert account.get("account") is None, "Smoke test must not use a real account"
            assert client.state()["status"] == "idle"
            assert client._rpc("thread/list", {"limit": 20})["data"] == []
            print(json.dumps({"passed": True, "server": version, "checks": ["generated-schema", "streaming-contracts", "approval-contracts", "input-contract", "readyz", "authenticated-websocket", "initialize", "account/read", "thread/list", "plugin-state"]}, indent=2))
        finally:
            client.disconnect()
            if client._thread:
                client._thread.join(timeout=3)
            stop_server(process)


if __name__ == "__main__":
    main()
