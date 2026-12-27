"""Run protocol contracts and a credential-free smoke test against a real Codex binary."""

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from experiments.relay_probe import StdioRpc


def stop_server(process: subprocess.Popen) -> None:
    # EOF lets the server flush SQLite/background tasks before releasing its home.
    # Forced termination is a fallback, not the normal stdio shutdown path.
    if process.stdin:
        try:
            process.stdin.close()
        except BrokenPipeError:
            pass
    try:
        process.wait(timeout=5)
        return
    except subprocess.TimeoutExpired:
        pass

    if os.name == "nt" and process.poll() is None:
        result = subprocess.run(
            ["taskkill", "/PID", str(process.pid), "/T", "/F"],
            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=15,
        )
        if result.returncode:
            # taskkill can race a process which has just handled EOF. Only an
            # observed process exit makes that nonzero status safe to accept.
            try:
                process.wait(timeout=10)
                return
            except subprocess.TimeoutExpired as exc:
                raise RuntimeError("Could not stop the isolated App Server process tree") from exc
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
        # App Server JSON-RPC is shared with Relay; exercise its contracts over
        # isolated stdio without adding a direct connection mode to the plugin.
        client = StdioRpc(executable, home)
        try:
            version_info = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
            client.request("initialize", {"clientInfo": {"name": "codex-remote-compat", "version": version_info}, "capabilities": {"experimentalApi": True}})
            client.send({"method": "initialized", "params": {}})
            account = client.request("account/read", {"refreshToken": False})
            assert account.get("account") is None, "Smoke test must not use a real account"
            assert client.request("thread/list", {"limit": 20})["data"] == []
            print(json.dumps({"passed": True, "server": version, "checks": ["generated-schema", "streaming-contracts", "approval-contracts", "input-contract", "stdio-initialize", "account/read", "thread/list"]}, indent=2))
        finally:
            stop_server(client._process)
            client.close()


if __name__ == "__main__":
    main()
