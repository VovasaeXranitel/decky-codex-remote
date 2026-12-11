# ChatGPT Relay Host Prototype

This experiment is separate from the Decky runtime and is not included in the installable ZIP.

## Verified On 2026-12-11

With Codex 0.177.1 and an isolated profile:

- Official ChatGPT device-code sign-in completed in the user's browser.
- `remoteControl/enable` registered the test host with the ChatGPT relay.
- `remoteControl/status/read` returned `connected` and an environment ID.
- `remoteControl/pairing/start` returned short-lived pairing and manual codes.
- `remoteControl/pairing/status` returned `claimed: false` while no controller had paired.

These results prove the host side works. They do not prove a third-party Steam Deck controller can enroll. No controller connection or remote chat exchange through the relay has been established by this prototype.

## Run

Use a real native Codex executable, version 0.177.1 or later. Keep experiment credentials separate from the desktop app:

```bash
python experiments/relay_probe.py --codex-exe /path/to/codex --home .downloads/relay-prototype-home --login --pair --observe-seconds 60
```

Open the official device-login URL and enter the code printed by Codex. After signing in once, omit `--login` on subsequent runs. `--pair` explicitly enables remote control for this test server. `--observe-seconds` keeps that process online briefly. Before exiting, the probe disables its test relay; closing the process also disconnects this test host. It does not start or replace a managed desktop daemon.

Pairing codes are redacted by default. `--show-codes` displays them locally when a user is ready to pair a supported first-party controller. Do not publish the codes or the experiment's home directory. `.downloads/` is ignored by Git and excluded from plugin packaging.

To inspect an already running local daemon without a new profile, use `--proxy` without `--login` or `--pair`. The probe does not start a missing daemon.

## Remaining Controller Work

The generated App Server schema exposes host enable/disable, status, pairing start/status, and device list/revoke operations. It does not describe the controller enrollment, client credential issuance/device proof, or controller relay WebSocket handshake. Those host RPCs are not replacements for the missing controller-side contract.

Until a supported controller contract is available and an end-to-end Deck controller connection has been verified, no relay toggle is exposed in the plugin. The experiment does not copy desktop tokens, use ChatGPT browser cookies, or guess private controller endpoints.

References:

- [Official remote-control commands](https://learn.chatgpt.com/docs/developer-commands#codex-remote-control)
- [Remote connections](https://learn.chatgpt.com/docs/remote-connections)
- [Pinned CLI implementation](https://github.com/openai/codex/blob/rust-v0.177.1/codex-rs/cli/src/remote_control_cmd.rs)
- [Pinned host protocol](https://github.com/openai/codex/blob/rust-v0.177.1/codex-rs/app-server-transport/src/transport/remote_control/protocol.rs)
