"""Experimental host-side ChatGPT relay probe; never used by the Decky runtime."""

import argparse
import json
import os
from pathlib import Path
import queue
import subprocess
import threading
import time
from typing import Any


class StdioRpc:
    def __init__(self, executable: str, home: Path | None, proxy: bool = False) -> None:
        env = os.environ.copy()
        if home is not None:
            home.mkdir(parents=True, exist_ok=True)
            env.update(CODEX_HOME=str(home.resolve()), CODEX_SQLITE_HOME=str(home.resolve()))
        command = [executable, "app-server", "proxy"] if proxy else [executable, "app-server", "--stdio"]
        self._process = subprocess.Popen(command, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding="utf-8", creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        self._messages: queue.Queue[dict[str, Any] | None] = queue.Queue()
        self._notifications: list[dict[str, Any]] = []
        self._next_id = 0
        self._reader = threading.Thread(target=self._read, daemon=True)
        self._reader.start()

    def _read(self) -> None:
        try:
            for line in self._process.stdout:
                try:
                    message = json.loads(line)
                except json.JSONDecodeError:
                    continue
                self._messages.put(message)
        finally:
            self._messages.put(None)

    def send(self, message: dict[str, Any]) -> None:
        self._process.stdin.write(json.dumps(message) + "\n")
        self._process.stdin.flush()

    def receive(self, timeout: float) -> dict[str, Any]:
        try:
            message = self._messages.get(timeout=timeout)
        except queue.Empty as exc:
            raise TimeoutError("App Server response timed out") from exc
        if message is None:
            raise RuntimeError("App Server closed the stdio connection")
        return message

    def request(self, method: str, params: dict[str, Any] | None = None, timeout: float = 35) -> Any:
        self._next_id += 1
        request_id = self._next_id
        self.send({"id": request_id, "method": method, "params": params or {}})
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            message = self.receive(max(.01, deadline - time.monotonic()))
            if message.get("id") == request_id:
                if "error" in message:
                    error = message["error"]
                    raise RuntimeError(f"{method}: {error.get('code')}: {error.get('message')}")
                return message.get("result")
            if "method" in message:
                self._notifications.append(message)
        raise TimeoutError(method)

    def wait_for_login(self, login_id: str, timeout: float = 300) -> None:
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            message = self._notifications.pop(0) if self._notifications else self.receive(max(.01, deadline - time.monotonic()))
            if message.get("method") == "account/login/completed" and message.get("params", {}).get("loginId") == login_id:
                params = message["params"]
                if not params.get("success"):
                    raise RuntimeError("ChatGPT device login did not complete successfully")
                return
        raise TimeoutError("ChatGPT device login timed out")

    def close(self) -> None:
        if self._process.stdin:
            self._process.stdin.close()
        try:
            self._process.wait(timeout=3)
        except subprocess.TimeoutExpired:
            self._process.terminate()
            self._process.wait(timeout=5)
        self._reader.join(timeout=1)


def pairing_summary(response: dict[str, Any], reveal: bool = False) -> dict[str, Any]:
    return {
        "environmentId": response.get("environmentId"),
        "expiresAt": response.get("expiresAt"),
        "pairingCode": response.get("pairingCode") if reveal else "[redacted]",
        "manualPairingCode": response.get("manualPairingCode") if reveal else "[redacted]",
        "controllerConnected": False,
    }


def schema_inventory(directory: Path) -> dict[str, Any]:
    schema = json.loads((directory / "ClientRequest.json").read_text())
    methods = [method for entry in schema.get("oneOf", []) for method in entry.get("properties", {}).get("method", {}).get("enum", [])]
    remote = [method for method in methods if method.startswith("remoteControl/")]
    return {"hostMethods": remote, "controllerEnrollmentDocumented": False,
            "note": "These RPCs administer a host; they do not define relay controller enrollment or a controller WebSocket handshake."}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--codex-exe", default="codex")
    parser.add_argument("--home", type=Path, help="Separate Codex home for this experiment")
    parser.add_argument("--proxy", action="store_true", help="Use an already running local daemon; status only unless explicitly enabled")
    parser.add_argument("--schema-dir", type=Path)
    parser.add_argument("--login", action="store_true", help="Start official ChatGPT device login and wait for browser authorization")
    parser.add_argument("--pair", action="store_true", help="Enable the host relay and create a pairing artifact")
    parser.add_argument("--show-codes", action="store_true", help="Display short-lived pairing codes to the local user")
    parser.add_argument("--observe-seconds", type=int, default=0, help="Keep the test host online and observe pairing for up to 60 seconds")
    args = parser.parse_args()
    if args.schema_dir:
        print(json.dumps(schema_inventory(args.schema_dir), indent=2), flush=True)
        return 0
    if not args.proxy and not args.home:
        parser.error("--home is required for an isolated standalone probe")
    client = StdioRpc(args.codex_exe, args.home, args.proxy)
    try:
        initialized = client.request("initialize", {"clientInfo": {"name": "codex-remote-relay-prototype", "title": "Codex Remote relay prototype", "version": "0.2.1"}, "capabilities": {"experimentalApi": True}})
        client.send({"method": "initialized", "params": {}})
        print(json.dumps({"server": initialized.get("userAgent"), "mode": "host-probe"}), flush=True)
        if args.login:
            login = client.request("account/login/start", {"type": "chatgptDeviceCode"})
            print(json.dumps({"verificationUrl": login.get("verificationUrl"), "userCode": login.get("userCode"), "waitingForUser": True}), flush=True)
            client.wait_for_login(login["loginId"])
            print(json.dumps({"loginCompleted": True}), flush=True)
        status = client.request("remoteControl/status/read")
        print(json.dumps({"remoteControl": status}), flush=True)
        if args.pair:
            client.request("remoteControl/enable")
            pairing = client.request("remoteControl/pairing/start", {"manualCode": True})
            print(json.dumps(pairing_summary(pairing, args.show_codes), indent=2), flush=True)
            print(json.dumps({"remoteControlAfterPairing": client.request("remoteControl/status/read")}), flush=True)
            deadline = time.monotonic() + min(60, max(0, args.observe_seconds))
            while time.monotonic() < deadline:
                time.sleep(min(2, max(0, deadline - time.monotonic())))
                status = client.request("remoteControl/pairing/status", {"manualPairingCode": pairing.get("manualPairingCode")})
                print(json.dumps({"pairingStatus": status}), flush=True)
                if status.get("claimed"):
                    break
            print("Host pairing succeeded. A third-party Deck controller session is not established by this prototype.", flush=True)
        return 0
    except (RuntimeError, TimeoutError, OSError) as exc:
        print(json.dumps({"ok": False, "error": str(exc), "controllerConnected": False}), flush=True)
        return 2
    finally:
        if args.pair:
            try:
                client.request("remoteControl/disable", timeout=10)
                print(json.dumps({"testRelayDisabled": True}), flush=True)
            except (RuntimeError, TimeoutError, OSError):
                pass
        client.close()


if __name__ == "__main__":
    raise SystemExit(main())
