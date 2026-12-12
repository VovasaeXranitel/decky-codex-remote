# Codex Remote

Control Codex from your Steam Deck, without leaving the game.

[![Latest release](https://img.shields.io/github/v/release/VovasaeXranitel/decky-codex-remote?style=flat-square&color=2f81f7)](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest) [![Total downloads](https://img.shields.io/github/downloads/VovasaeXranitel/decky-codex-remote/total?style=flat-square&label=downloads&color=238636)](https://github.com/VovasaeXranitel/decky-codex-remote/releases) [![Build](https://img.shields.io/github/actions/workflow/status/VovasaeXranitel/decky-codex-remote/build.yml?branch=main&style=flat-square&label=build)](https://github.com/VovasaeXranitel/decky-codex-remote/actions/workflows/build.yml) [![MIT license](https://img.shields.io/github/license/VovasaeXranitel/decky-codex-remote?style=flat-square&color=8b949e)](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/LICENSE)

**[Download plugin](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest/download/CodexRemote.zip)** | [Setup](#connect-your-pc) | [Troubleshooting](#troubleshooting) | [Changelog](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/CHANGELOG.md) | [Report an issue](https://github.com/VovasaeXranitel/decky-codex-remote/issues)

A Decky Loader plugin for following Codex conversations, replying, and handling approvals from the Quick Access panel. Connect to your own Codex App Server; no separate bridge service or bundled OpenAI account.

> **Alpha.** Codex App Server WebSocket support is experimental upstream. Direct connections are supported; account-based ChatGPT relay access is not yet a working plugin mode.

The download badge updates automatically through [Shields.io](https://shields.io/badges/git-hub-downloads-all-assets-all-releases), using GitHub release statistics. It counts release-file downloads across all versions, not unique people or active installations. Badge caching can delay updates; no manual README edits are needed to refresh the count.

## Screenshots

| Conversation and tools | Chat picker | Command approval |
| :---: | :---: | :---: |
| <img src="https://raw.githubusercontent.com/VovasaeXranitel/decky-codex-remote/main/docs/screenshots/chat-0.2.1.png" width="240" alt="Codex Remote 0.2.1 conversation preview with messages, command output, and file changes"> | <img src="https://raw.githubusercontent.com/VovasaeXranitel/decky-codex-remote/main/docs/screenshots/chats-0.2.1.png" width="240" alt="Codex Remote 0.2.1 chat picker preview with named conversations"> | <img src="https://raw.githubusercontent.com/VovasaeXranitel/decky-codex-remote/main/docs/screenshots/approval-0.2.1.png" width="240" alt="Codex Remote 0.2.1 command approval preview with Approve and Deny actions"> |

Captured from the **0.2.1 frontend**, using a 320 px panel, sample conversations, and simulated Decky UI bindings in a browser. These are **not Steam Deck device captures**; SteamOS fonts, shell, and focus styling may differ. [Capture details](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/docs/screenshots/README.md).

## In The Panel

| View | What you can do |
| --- | --- |
| **Chat** | Follow streamed replies, reasoning, commands, tool activity, and file changes. Reply, interrupt a turn, and handle approvals or questions. |
| **Chats** | Switch conversations by title or preview and load earlier messages with paginated history. |
| **Settings** | Manage connection and account settings, diagnostics, and activity on separate pages. |

**Controller navigation:** D-pad or stick scrolls the focused transcript; L1/R1 moves by pages. At the top and bottom, directional navigation returns to the surrounding controls. New messages stay in view until you scroll away.

## Install

You need **Steam Deck with Decky Loader** and **a PC running Codex App Server**.

1. Download [CodexRemote.zip](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest/download/CodexRemote.zip) and extract it.
2. Copy the `CodexRemote` folder to `/home/deck/homebrew/plugins/CodexRemote` on the Deck.
3. Restart Decky Loader, then open **Codex Remote** in the Quick Access menu.

```bash
sudo systemctl restart plugin_loader.service
```

<details>
<summary>Copy from a development machine over SSH</summary>

With SSH enabled on the Deck, replace `steamdeck` with its hostname or LAN IP:

```bash
scp -r build/CodexRemote deck@steamdeck:/home/deck/homebrew/plugins/
```

Then run the Decky restart command above on the Deck.

</details>

## Connect Your PC

```text
Steam Deck / Decky  -->  WebSocket JSON-RPC  -->  Your PC / Codex App Server
```

### 1. Start App Server

Create a token file containing a strong random secret on your PC. Replace `/path/to/token.txt` with its actual path, then run:

```bash
codex app-server --listen ws://0.0.0.0:43871 --ws-auth capability-token --ws-token-file /path/to/token.txt
```

Keep the PC and Deck on the same trusted LAN and allow inbound TCP **43871** in the PC firewall. See the [official App Server documentation](https://developers.openai.com/codex/app-server) for upstream details.

<details>
<summary>Windows Firewall rule (administrator PowerShell)</summary>

```powershell
New-NetFirewallRule `
  -DisplayName "Codex App Server 43871" `
  -Direction Inbound `
  -Action Allow `
  -Protocol TCP `
  -LocalPort 43871 `
  -Profile Private
```

The rule applies to Private networks. Do not expose an unencrypted `ws://` listener directly to the public internet.

</details>

### 2. Connect On Deck

1. Open **Settings > Connection**.
2. Choose **Scan LAN**, or enter the PC's host and port manually.
3. Enter the same App Server capability token and press **Connect**.
4. Open **Settings > Account > Check account**.
5. If sign-in is needed, choose **ChatGPT login** and open the displayed URL on your phone or PC. Enter the code and complete the official sign-in there.
6. Select a conversation in **Chats**.

**Your account stays yours.** App Server owns OpenAI authentication. The plugin does not collect your OpenAI password, API key, browser cookies, or ChatGPT session. It stores connection settings, including the App Server token, so treat that token as a secret. The plugin requires it before opening the control channel; LAN discovery only probes `/readyz`.

## Away From Home

The Deck must still be able to reach your PC. Signing in to ChatGPT does **not** make a LAN-only endpoint accessible over the internet.

| Mode | Availability |
| --- | --- |
| **LAN** | Host, port, capability token, and local discovery. |
| **Remote URL** | Your reachable `ws://` or `wss://` App Server endpoint; an optional HTTP CONNECT proxy is supported. |
| **ChatGPT relay** | Planned. Host-side prototype only; no end-to-end Deck controller connection yet. |

<details>
<summary>Remote URL and split-VPN settings</summary>

Under **Settings > Connection**:

- **LAN / Remote URL** selects the connection mode. A configured **Server URL** takes priority over host and port.
- **Use VPN proxy** routes the plugin's diagnostics and WebSocket traffic through an HTTP CONNECT proxy.
- **Proxy Host / Proxy Port** default to `127.0.0.1:12334`, matching Hiddify's local mixed proxy.

The proxy setting does not configure system-wide routing. Configure your VPN client separately if you want Steam, LAN, and private IP ranges to remain direct.

Use **Settings > Diagnostics > Run diagnostics** to check the endpoint, token presence, proxy reachability, and tunnel state when proxy mode is enabled. A proxy alone does not make an unreachable PC accessible.

</details>

The source-only [relay experiment](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/experiments/README.md) verified official ChatGPT device login, an online relay host, and short-lived pairing codes. A supported third-party controller enrollment/authentication contract has not been identified. The experiment is not included in the installable ZIP.

## Compatibility

| Component | 0.2.1 baseline |
| --- | --- |
| Codex App Server | Protocol contracts and a credential-free smoke test against **0.177.1**. |
| Decky Loader | Stable **3.3.1** and beta **4.0.0-pre2** interfaces checked; frontend build/type checks with old and new Decky libraries. |
| Build dependencies | `@decky/api` **1.2.0**, `@decky/ui` **5.0.4**; older loader API fallback retained. |

Generated-schema contracts, authenticated WebSocket initialization, account/thread reads, and browser UI interactions were tested. Physical controller behavior on the current SteamOS/Decky combination still needs a device test; the browser harness is not a SteamOS controller emulator.

## Troubleshooting

Start with **Settings > Diagnostics > Run diagnostics**, then **Test server**.

| Problem | Check |
| --- | --- |
| **LAN scan finds nothing** | Same LAN, no client isolation, App Server listening on `0.0.0.0`, and the TCP port allowed by the firewall. Try the PC's LAN IP manually. Discovery does not validate the token. |
| **Connection fails** | Match the host, port, and token to the running server. Remote URLs must start with `ws://` or `wss://`; any configured proxy must be running. For `401` / `403`, check or rotate the token. |
| **ChatGPT login is missing** | Connect first, then use **Settings > Account > Check account**. Login is offered when App Server reports no signed-in ChatGPT account. |
| **Actions are disabled** | Connect and select a conversation. **Pause** is available only while Codex is working. |

Still stuck? [Open an issue](https://github.com/VovasaeXranitel/decky-codex-remote/issues/new) with plugin, Decky, and Codex versions plus diagnostics. Remove tokens, pairing codes, and personal chat content before posting logs or screenshots.

## Development

The backend uses Python's standard library, split into domain, application, and infrastructure layers behind a Decky adapter. The frontend is React/TypeScript using Decky's runtime UI exports.

```bash
pnpm install --frozen-lockfile
pnpm run test:frontend
pnpm exec tsc --noEmit
python -m unittest discover -s tests -p 'test_*.py' -v
pnpm run build
```

<details>
<summary>Real-server checks, packaging, and local preview</summary>

For upstream contract checks, install the development-only schema validator and run:

```bash
python -m pip install jsonschema==4.26.0
python scripts/check_app_server.py --codex-exe /absolute/path/to/codex
```

The script generates schemas and starts a temporary, signed-out, loopback-only server. It does not use or change your existing Codex account or run a model turn. CI pins the tested upstream package version explicitly. Schema-dependent unit tests are skipped unless `CODEX_SCHEMA_DIR` points to generated schemas; this script runs them with that directory set.

Package on Windows with PowerShell:

```powershell
pnpm run package
```

Output: `build/CodexRemote/` and `build/CodexRemote.zip`. Only runtime files are included, not tests, experiments, credentials, or preview assets.

The optional `preview/index.html` is for desktop UI iteration, not SteamOS emulation, and is excluded from the package.

</details>

## License

[MIT](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/LICENSE) for this plugin. Independent community project; not affiliated with OpenAI or Valve.

### Credits And Upstream

**Codex and the ChatGPT remote-control service are developed by OpenAI.** Our relay prototype is an integration experiment, not a separate relay implementation or an OpenAI-endorsed client. See OpenAI's [remote connections documentation](https://learn.chatgpt.com/docs/remote-connections).

OpenAI publishes the [Codex CLI and host-side remote-control code](https://github.com/openai/codex/tree/rust-v0.177.1/codex-rs/app-server-transport/src/transport/remote_control) under [Apache License 2.0](https://github.com/openai/codex/blob/rust-v0.177.1/LICENSE), with its own [copyright and third-party notices](https://github.com/openai/codex/blob/rust-v0.177.1/NOTICE). That does not establish that the hosted relay service itself is open source or available to self-host.

The plugin ZIP does not bundle Codex, and the source-only probe calls a separately installed Codex executable. If Codex source or binaries are redistributed in a future version, their applicable license and notice requirements must be preserved; this project's MIT license does not replace them.
