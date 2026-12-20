# Codex Remote

Control Codex from your Steam Deck, without leaving the game.

[![Latest release](https://img.shields.io/github/v/release/VovasaeXranitel/decky-codex-remote?style=flat-square&color=2f81f7)](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest) [![Total downloads](https://img.shields.io/github/downloads/VovasaeXranitel/decky-codex-remote/total?style=flat-square&label=downloads&color=238636)](https://github.com/VovasaeXranitel/decky-codex-remote/releases) [![Build](https://img.shields.io/github/actions/workflow/status/VovasaeXranitel/decky-codex-remote/build.yml?branch=main&style=flat-square&label=build)](https://github.com/VovasaeXranitel/decky-codex-remote/actions/workflows/build.yml) [![MIT license](https://img.shields.io/github/license/VovasaeXranitel/decky-codex-remote?style=flat-square&color=8b949e)](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/LICENSE)

**[Choose a release](#releases)** | [Published releases](https://github.com/VovasaeXranitel/decky-codex-remote/releases) | [Setup](#connect-your-pc) | [Troubleshooting](#troubleshooting) | [Changelog](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/CHANGELOG.md) | [Report an issue](https://github.com/VovasaeXranitel/decky-codex-remote/issues)

A Decky Loader plugin for following Codex conversations, replying, and handling approvals from the Quick Access panel. Connect to your PC through ChatGPT Relay with your own ChatGPT account.

> **Relay alpha (0.3.0).** ChatGPT Relay is the only connection method. The relay controller uses an undocumented, version-sensitive protocol.

## Releases

| Line | Download | Connection and upgrade |
| --- | --- | --- |
| **Previous LAN release: 0.2.1** | [0.2.1 ZIP](https://github.com/VovasaeXranitel/decky-codex-remote/releases/download/v0.2.1/CodexRemote.zip) | Direct App Server/LAN. Does not provide Relay. Historical release, not a recommendation to ignore its [audit findings](docs/security-audit-2026-12-15.md). |
| **Relay alpha: 0.3.0** | [0.3.0 ZIP](https://github.com/VovasaeXranitel/decky-codex-remote/releases/download/v0.3.0/CodexRemote.zip) | Relay only. A 0.2.1 LAN connection will stop working after upgrade until ChatGPT sign-in, Deck authorization and PC pairing are completed. |

**Before upgrading from 0.2.1:** this is a connection-method migration, not a drop-in LAN update. Back up the existing installation and separate settings directory first. The alpha removes saved LAN addresses, capability tokens and proxy settings during migration; keep that backup if you may need to return to LAN.

The badge above describes GitHub's latest tag, **not a stable-channel guarantee**. A DeckyHub listing and GitHub Latest can refer to different versions. Check the version actually installed on the Deck; a listing alone does not establish which ZIP a device received. Native Relay acceptance, clean-install/upgrade tests and a maintainer decision are required before promoting Relay to the stable line. See [release gates](docs/release-policy.md).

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

Use the compact panel in-game or open the full-screen workspace to browse chats and read longer replies. The UI follows the Steam language (Russian or English). The quiet **Working / Needs you / Done** shortcut opens the target chat only when selected.

**Controller navigation:** D-pad or stick scrolls the focused transcript; L1/R1 moves by pages. At the top and bottom, directional navigation returns to the surrounding controls. New messages stay in view until you scroll away.

## Install

You need **Steam Deck with Decky Loader** and **a PC running the Codex desktop app with Remote Control enabled**.

1. Choose the [connection line](#releases) explicitly and extract its versioned ZIP. The setup below describes **Relay alpha 0.3.0**. Development artifacts from [main builds](https://github.com/VovasaeXranitel/decky-codex-remote/actions/workflows/build.yml) are not stable releases.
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

### ChatGPT Relay (experimental)

```text
Steam Deck / Decky  -->  ChatGPT Relay  <--  PC / Codex
```

1. Keep Codex running and the PC awake. In the desktop app, open **Settings > Connections > Control this PC** and enable connections.
2. On Deck, open **Settings > Connection** and **Sign in to ChatGPT** using the same account/workspace.
3. Choose **Authorize Deck** and complete the separate Remote Control confirmation in your browser.
4. On PC, choose **Add** in the connection settings. Enter its manual pairing code on Deck and press **Pair PC**.
5. Press **Refresh PCs**, select your PC, then **Connect** and choose a chat.

The login page opens in Steam's browser. If you complete login on another device and its localhost callback cannot open, paste the complete callback URL into **Callback URL** on Deck. The state and PKCE verifier must match the pending login. Codes and credentials are never included in the plugin ZIP.

Relay stores OAuth tokens and controller identity under the plugin settings directory (`relay/`). This SteamOS experiment uses an OpenSSL software key in a 0600 file inside a 0700 directory. The private key is exportable by its owner; it does not provide hardware/non-exportable protection. The protocol's `os_protected_nonextractable` value is only a Linux compatibility label, following the community Linux client. **Revoke this Deck** removes the controller's relay authorization.

The Deck needs outbound access to both `auth.openai.com` and `chatgpt.com`. A system VPN in TUN mode can provide this access. Configure VPN routing separately on SteamOS.

To test a standalone CLI host instead of the desktop app, use `codex remote-control start` and `codex remote-control pair`. That host is separate from the desktop app's running server; pair the desktop host to control desktop work.

The source-only [relay test harnesses](experiments/README.md) exercise isolated Relay hosts and controllers. They are excluded from the installable ZIP. Relay runtime modules are included; the integration remains unofficial and can break when the service changes.

Upgrading preserves your paired PC selection and the separate Relay credentials. Saved LAN addresses, capability tokens and proxy settings are removed automatically. Older installations without Relay authorization need to complete the steps above.

For the architecture, migration details and validation coverage, see [Relay migration](docs/relay-migration.md).

The [security audit](docs/security-audit-2026-12-15.md) explains the historical DeckyHub warning, artifact verification and fixes in 0.2.2.

## Compatibility

| Component | Verified baseline |
| --- | --- |
| Codex App Server | Protocol contracts and a credential-free smoke test against **0.177.1**. |
| Decky Loader | Stable **3.3.1** and beta **4.0.0-pre2** interfaces checked; frontend build/type checks with old and new Decky libraries. |
| Build dependencies | `@decky/api` **1.2.0**, `@decky/ui` **5.0.4**; older loader API fallback retained. |

Automated checks cover protocol schemas, isolated stdio initialization, session boundaries and browser rendering. Native SteamOS controller input requires separate integration testing.

## Troubleshooting

Start with **Settings > Diagnostics > Run diagnostics**, then **Test connection**.

| Problem | Check |
| --- | --- |
| **PC is missing or offline** | Keep the PC awake with Codex running, enable Control this PC, pair it using its manual code and refresh the PC list. Use the same ChatGPT account/workspace on both devices. |
| **Connection or login fails** | Check outbound HTTPS/WSS access to `auth.openai.com` and `chatgpt.com`. Use a system VPN if needed. Confirm account login and the separate Deck authorization under Connection. |
| **Localhost cannot open after browser login** | Paste the full callback URL into the pending login on Deck. |
| **Actions are disabled** | Connect and select a conversation. **Pause** is available only while Codex is working. |

Still stuck? [Open an issue](https://github.com/VovasaeXranitel/decky-codex-remote/issues/new) with plugin, Decky, and Codex versions plus diagnostics. Remove tokens, pairing codes, and personal chat content before posting logs or screenshots.

## Development

The backend uses Python's standard library, split into domain, application, and infrastructure layers behind a Decky adapter. The frontend is React/TypeScript using Decky's runtime UI exports.

```bash
pnpm install --frozen-lockfile
pnpm audit --audit-level low
pnpm run test:frontend
pnpm exec tsc --noEmit
python -m unittest discover -s tests -p 'test_*.py' -v
pnpm run build
pnpm run test:bundle
```

<details>
<summary>Real-server checks, packaging, and local preview</summary>

For upstream contract checks, install the development-only schema validator and run:

```bash
python -m pip install jsonschema==4.26.0
python scripts/check_app_server.py --codex-exe /absolute/path/to/codex
```

The script generates schemas and starts a temporary, signed-out server over stdio. It does not use or change your existing Codex account or run a model turn. CI pins the tested upstream package version explicitly. Schema-dependent unit tests are skipped unless `CODEX_SCHEMA_DIR` points to generated schemas; this script runs them with that directory set.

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
