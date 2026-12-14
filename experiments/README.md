# Experimental ChatGPT Relay tests

The harnesses in this directory are excluded from the plugin ZIP. The reusable relay modules under `codex_remote/infrastructure/` are packaged.

## Verified on 2026-12-14

With Codex 0.177.1 and a physical Steam Deck on SteamOS 3.9.8:

- Independent account login and browser Remote Control step-up completed on Deck.
- The Deck created its own OpenSSL device key and enrolled as a controller.
- A manual host pairing code was claimed and the paired PC appeared online.
- Protocol-v3 relay WebSocket authentication, JSON-RPC initialization, account reads and thread listing passed.
- A normal temporary chat returned `RELAY_SMOKE_OK` from the real model over the relay and was archived.
- Reconnect and a new process loaded the saved Deck credentials and connected without another browser login.
- The installed Decky plugin paired a test PC through its settings UI and received `RELAY_DECKY_OK` using the real Decky backend, after fixing embedded-Python CA discovery and OpenSSL subprocess library paths.

Model-response tests used an isolated PC profile. Separately, the installed plugin was paired with the working desktop app, listed 15 chats and read a large transcript. No test message was sent into existing desktop work. Pair the desktop app's own host in its connection settings to control desktop work.

## Harnesses

- `relay_probe.py`: host-only status/device-login/pairing probe. It does not enroll a controller. Pairing codes are redacted unless `--show-codes` is supplied.
- `relay_controller_probe.py`: Windows CNG controller enrollment test with browser step-up. It revokes its temporary registration and deletes its CNG key on exit. This test alone does not open a relay stream.
- `relay_host_fixture.py`: keeps an isolated host online and writes pairing material to an explicitly selected local file. Type `quit` to disable the test host and remove the pairing file.
- `relay_deck_probe.py`: interactive JSON-line harness around the real `RelayAuth` and `CodexSession`, intended to run on Deck. Supports login, status, pairing from a local file, connect, account/thread checks, a model-response check, reconnect, and quit.

Example isolated host (requires a prior device login in the isolated profile):

```powershell
python experiments/relay_host_fixture.py --codex-exe /path/to/codex.exe --home .downloads/relay-prototype-home --pairing-file .downloads/relay-pairing.json
```

Deck harness:

```bash
python3 experiments/relay_deck_probe.py --home /path/to/private/relay-settings
```

Send JSON objects on stdin, for example `{"action":"status"}`, `{"action":"login","kind":"account"}`, `{"action":"login","kind":"controller"}`, `{"action":"connect","environment":"YOUR_ENVIRONMENT_ID"}`, `{"action":"check"}`, `{"action":"exercise-turn"}` and `{"action":"quit"}`. The model check performs real inference in an isolated host profile; do not run it against a production chat.

For browser login on the PC during a Deck test, forward the callback ports with SSH: `-L 1455:127.0.0.1:1455 -L 1457:127.0.0.1:1457`. Only the browser callback travels through SSH; relay traffic remains outbound from the Deck. The plugin also accepts a manually pasted localhost callback URL with matching state and PKCE verifier.

## Limits and credentials

The controller contract is unofficial and version-sensitive. Host RPCs alone do not describe the controller enrollment/handshake. Runtime code implements the observed enrollment/refresh challenges, separate browser step-up, token binding, protocol-v3 stream routing and bounded message chunks. On connection loss it creates a fresh stream rather than replaying potentially mutating requests.

The SteamOS provider stores an exportable software key in a 0600 file within a 0700 directory. Its wire protection-class string is a compatibility label and does not provide non-exportability. See [SECURITY.md](../SECURITY.md). The Windows-only probe uses a separate CNG non-exportable key.

Never commit profile directories, subscription URLs, OAuth tokens, private keys or pairing artifacts. `.downloads/` is ignored; the installable ZIP contains neither experiment credentials nor test harnesses.

References:

- [Official remote connections](https://learn.chatgpt.com/docs/remote-connections)
- [Official remote-control commands](https://learn.chatgpt.com/docs/developer-commands#codex-remote-control)
- [Pinned host wire protocol](https://github.com/openai/codex/blob/rust-v0.177.1/codex-rs/app-server-transport/src/transport/remote_control/protocol.rs)
- [Community Linux controller/key compatibility](https://github.com/ilysenko/codex-desktop-linux/tree/main/linux-features/remote-mobile-control)
- [Third-party endpoint research](https://github.com/B4PT0R/codex-backend-sdk/blob/main/docs/endpoint-coverage.md)
