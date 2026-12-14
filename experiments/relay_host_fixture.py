"""Keep an isolated relay test host alive and write pairing material to a local file."""

import argparse
import json
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from experiments.relay_probe import StdioRpc


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--codex-exe", required=True)
    parser.add_argument("--home", type=Path, required=True)
    parser.add_argument("--pairing-file", type=Path, required=True)
    parser.add_argument("--create-chat", action="store_true", help="Create and later archive an isolated chat for Decky UI checks")
    args = parser.parse_args()
    client = StdioRpc(args.codex_exe, args.home)
    thread_id = None
    try:
        client.request("initialize", {"clientInfo": {"name": "codex-remote-relay-fixture", "version": "0.2.1"},
                                      "capabilities": {"experimentalApi": True}})
        client.send({"method": "initialized", "params": {}})
        client.request("remoteControl/enable")
        if args.create_chat:
            thread_id = client.request("thread/start", {"approvalPolicy": "untrusted", "sandbox": "read-only"})["thread"]["id"]
            client.request("turn/start", {"threadId": thread_id, "input": [{"type": "text", "text": "Reply exactly RELAY_UI_READY. Do not use tools."}]})
        pairing = client.request("remoteControl/pairing/start", {"manualCode": True})
        descriptor = os.open(args.pairing_file, os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600)
        with os.fdopen(descriptor, "w", encoding="utf-8") as file:
            json.dump(pairing, file)
        print(json.dumps({"ready": True, "environmentId": pairing["environmentId"], "pairingFileWritten": True}), flush=True)
        for line in sys.stdin:
            if line.strip() == "quit":
                break
            if line.strip() == "status":
                print(json.dumps(client.request("remoteControl/status/read")), flush=True)
    finally:
        try:
            if thread_id:
                client.request("thread/archive", {"threadId": thread_id}, timeout=10)
            client.request("remoteControl/disable", timeout=10)
        finally:
            client.close()
            args.pairing_file.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
