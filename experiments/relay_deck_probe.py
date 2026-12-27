"""Interactive stdio harness for the real Deck backend; never packaged in the ZIP."""

import argparse
import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from py_modules.codex_remote.application.codex_session import CodexSession
from py_modules.codex_remote.infrastructure.relay_auth import RelayAuth


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--home", type=Path, required=True)
    args = parser.parse_args()
    auth = RelayAuth(args.home)
    session = CodexSession()
    session._relay_auth = auth
    print(json.dumps({"ready": True}), flush=True)
    try:
        for line in sys.stdin:
            try:
                command = json.loads(line)
                action = command["action"]
                if action == "login":
                    result = auth.start_login(command["kind"])
                elif action == "status":
                    result = auth.status()
                elif action == "callback":
                    result = auth.complete_callback(command["url"])
                elif action == "environments":
                    result = {"computers": auth.environments()}
                elif action == "pair-file":
                    path = Path(command["path"])
                    pairing = json.loads(path.read_text())
                    try:
                        result = auth.pair(pairing["manualPairingCode"])
                    finally:
                        path.unlink(missing_ok=True)
                elif action == "connect":
                    session.configure({"relayEnvironmentId": command["environment"]})
                    result = session.connect()
                elif action == "check":
                    account = session._rpc("account/read", {"refreshToken": False}, timeout=15)
                    threads = session._rpc("thread/list", {"limit": 10}, timeout=15)
                    result = {"accountRead": True, "hasHostAccount": account.get("account") is not None,
                              "threadList": True, "threadCount": len(threads.get("data", [])), "state": session.state()["status"]}
                elif action == "exercise-turn":
                    thread = session._rpc("thread/start", {"approvalPolicy": "untrusted", "sandbox": "read-only"}, timeout=20)["thread"]
                    thread_id = thread["id"]
                    session.select_thread(thread_id)
                    turn = session._rpc("turn/start", {"threadId": thread_id, "input": [{"type": "text", "text": "Reply with exactly RELAY_SMOKE_OK. Do not use any tools."}]}, timeout=20)
                    deadline = time.monotonic() + 90
                    passed = False
                    while time.monotonic() < deadline:
                        data = session._rpc("thread/turns/list", {"threadId": thread_id, "itemsView": "full", "sortDirection": "desc", "limit": 1}, timeout=15)
                        turns = data.get("data", [])
                        if turns and turns[0].get("status") != "inProgress":
                            text = " ".join(item.get("text", "") for item in turns[0].get("items", []) if item.get("type") == "agentMessage")
                            passed = "RELAY_SMOKE_OK" in text
                            break
                        time.sleep(.5)
                    result = {"turnStarted": bool(turn), "modelReplyReceived": passed}
                    session._rpc("thread/archive", {"threadId": thread_id}, timeout=15)
                elif action == "reconnect":
                    session.disconnect()
                    if session._thread:
                        session._thread.join(timeout=5)
                    result = session.connect()
                elif action == "quit":
                    break
                else:
                    raise ValueError("Unknown test action")
                print(json.dumps(result), flush=True)
            except Exception as exc:
                print(json.dumps({"ok": False, "error": str(exc)}), flush=True)
    finally:
        session.disconnect()
        auth.close()


if __name__ == "__main__":
    main()
