# Codex Remote

Decky Loader plugin for controlling a Codex App session from the Steam Deck quick access panel.

The plugin is designed to be account-neutral. It does not include an OpenAI API key, does not ship with a developer account, and does not store OpenAI credentials. Each user connects it to their own Codex App Server endpoint.

> Alpha status: Codex App Server WebSocket support is currently experimental upstream. This plugin is usable for testing, but the protocol may change.

## Features

- Codex-style Decky side panel.
- Compact Chat / Chats / Settings navigation in the Quick Access panel.
- Dedicated settings pages for Connection, Account, Diagnostics, and Activity.
- Connection settings for host, port, App Server capability token, LAN scan, and proxy.
- LAN scan for Codex App Server discovery.
- Optional `Server URL` mode for remote `ws://` or `wss://` endpoints.
- Optional HTTP CONNECT proxy mode for split VPN clients such as Hiddify's local mixed proxy.
- Remote endpoint handling is shared across state refresh, diagnostics, and WebSocket link.
- Setup diagnostics for endpoint, token, proxy reachability, and VPN tunnel state.
- ChatGPT device-code login through Codex App Server.
- Chat picker with user-facing Codex thread names/previews.
- Current chat/status/task view.
- Scrollable transcript with structured Codex, user, reasoning, command, tool, file-change, approval, and error cards.
- Native Steam navigation focuses one transcript scroll area: D-pad/stick scroll messages, L1/R1 scroll pages, and Up/Down at the boundaries reach surrounding controls.
- Transcript follows the latest messages during refresh and streaming until the user scrolls away.
- Controller-friendly `Approve`, `Deny`, `Pause`, and `Reply` actions.
- Explicit answers to Codex questions, including choices, custom text, and secret fields.
- Paginated history; load earlier messages from the transcript or its secondary controller action.
- Onion-structured Python backend with Decky adapter, application, domain, and infrastructure layers.
- Direct Codex App Server WebSocket JSON-RPC client in the plugin backend.

The plugin can connect to Codex App Server, list/read/select threads, send replies, interrupt an active turn, and answer App Server approval requests that are routed to this client.

## Target Connection

```text
Steam Deck Decky plugin
  -> WebSocket JSON-RPC
  -> Codex App Server on the user's PC
  -> the user's Codex App session
```

No separate bridge service is planned.

## Compatibility

Version 0.2.1 targets Codex App Server 0.177.1 and uses `@decky/api` 1.2.0 / `@decky/ui` 5.0.4. The plugin uses Decky's runtime UI exports and retains the API fallback for older loaders. Stable Decky 3.3.1 and beta 4.0.0-pre2 retain the plugin manifest and callable interfaces used here.

Generated-schema contracts, authenticated WebSocket initialization, account/thread reads, and browser UI interactions are tested locally. Current physical Steam Deck navigation still needs a device test; a browser harness is not a SteamOS controller emulator.

## Install

1. Install Decky Loader on the Steam Deck.
2. Download the latest `CodexRemote.zip` release and extract it.
3. Copy the extracted `CodexRemote` folder to `/home/deck/homebrew/plugins/CodexRemote`.
4. Restart Decky Loader.

Restart Decky Loader:

```bash
sudo systemctl restart plugin_loader.service
```

## User Setup

1. Start Codex App Server on the PC where Codex App is running.
2. Open the Codex Remote plugin on Steam Deck.
3. Open `Settings` > `Connection`.
4. Press `Scan LAN`, or enter the PC host and port manually.
5. Enter the App Server capability token for the user's own Codex App Server.
6. Press `Connect`.
7. Open the `Account` settings page and press `Check account`.
8. If Codex is not signed in, press `ChatGPT login`, then open the shown URL and enter the shown code.

Windows Firewall example for the default port:

```powershell
New-NetFirewallRule `
  -DisplayName "Codex App Server 43871" `
  -Direction Inbound `
  -Action Allow `
  -Protocol TCP `
  -LocalPort 43871 `
  -Profile Private
```

Codex App Server example:

```bash
codex app-server --listen ws://0.0.0.0:43871 --ws-auth capability-token --ws-token-file /path/to/token.txt
```

Keep the listener on a trusted LAN and use a strong token. Codex Remote requires a token before it will open the WebSocket control channel. LAN scan uses `/readyz` only to discover a reachable App Server; `Connect` validates the token through the WebSocket handshake.

Codex App Server is documented by OpenAI here: https://developers.openai.com/codex/app-server

## Remote Endpoint And VPN Proxy

For non-LAN setups, `Settings` > `Connection` also supports:

- `LAN` / `Remote URL`: connection mode selector. LAN uses host/port and LAN scan; Remote URL uses a full WebSocket endpoint.
- `Server URL`: a full `ws://...` or `wss://...` Codex App Server endpoint. When this is set, it takes priority over `Host` and `Port`.
- `Use VPN proxy`: routes diagnostics and WebSocket traffic through an HTTP CONNECT proxy.
- `Proxy Host` / `Proxy Port`: defaults are `127.0.0.1` and `12334`, matching Hiddify's local mixed proxy.
- `Settings` > `Diagnostics` > `Run diagnostics` checks endpoint configuration, token presence, proxy reachability, and whether a tunnel interface is up when proxy mode is enabled.

This is intended for user-owned split VPN setups. Keep Steam, LAN, and private IP ranges direct in the VPN client, and route only the remote Codex/OpenAI/relay domains through the VPN.

## Connection Flow

1. Steam Deck discovers or selects the user's PC.
2. The plugin connects to Codex App Server with the App Server capability token.
3. Codex App Server owns ChatGPT/OpenAI authentication.
4. If sign-in is needed, the plugin starts the official ChatGPT device-code flow and displays the URL/code.

## Planned Official Relay Mode

OpenAI already supports remote Codex control through the official ChatGPT mobile app and Codex App remote connections flow. A future version of this plugin may add an official relay mode so Steam Deck can connect through the same kind of account-based remote access instead of relying on LAN/VPN connectivity.

The current CLI exposes `codex remote-control start`, `codex remote-control pair`, and host-side `remoteControl/*` RPCs. The source-only [relay prototype](experiments/README.md) verified official ChatGPT device login, an online relay host, and short-lived pairing codes. It does not establish a Steam Deck controller session: a supported third-party controller enrollment/authentication contract has not been identified. Codex Remote therefore continues using the direct App Server connection.

Default port placeholder:

```text
43871
```

The plugin should not ask for an OpenAI username, password, API key, or ChatGPT session. Codex App on the PC owns OpenAI authentication. The Decky plugin only authenticates to the user's own Codex App Server using the App Server capability token.

For ChatGPT sign-in, the plugin uses Codex App Server's official device-code flow. The Steam Deck only displays the `verificationUrl` and `userCode`; the actual ChatGPT login happens in the browser on the user's chosen device.

## Troubleshooting

### LAN scan finds nothing

- Make sure Steam Deck and PC are on the same trusted LAN.
- Make sure Codex App Server listens on `0.0.0.0`, not only `127.0.0.1`.
- Open the App Server TCP port in the PC firewall.
- Try entering the PC LAN IP manually in `Settings` > `Connection`.
- Scan does not check the token. It only checks `/readyz`.

### Connection fails

- Check that the host, port, and token match the running Codex App Server.
- If using `Server URL`, make sure it starts with `ws://` or `wss://`.
- If using VPN proxy mode, make sure the local proxy is running and reachable on the configured host/port.
- Run `Settings` > `Diagnostics` > `Run diagnostics` and fix any failed row before pressing `Connect`.
- Press `Test server` on the `Diagnostics` page.
- Restart Codex App Server and press `Connect` on the `Connection` page.
- If the error is `401` or `403`, rotate/copy the App Server token again.

### ChatGPT login does not appear

- Open `Settings` > `Account`, press `Check account`, then press `ChatGPT login` if Codex App Server reports no ChatGPT account.
- The plugin does not collect ChatGPT credentials. It only displays the device-code URL/code returned by Codex App Server.

### Buttons look disabled

- Connect to Codex App Server first.
- Select a chat if there are multiple threads.
- `Pause` is enabled only while Codex is actively working.

## Development

Install dependencies:

```bash
pnpm install
```

Build the Decky frontend:

```bash
pnpm run build
```

Run local tests and type checking:

```bash
pnpm run test:frontend
pnpm exec tsc --noEmit
python -m unittest discover -s tests -p 'test_*.py' -v
```

To validate against a real Codex executable, install `jsonschema` in your development Python environment and run:

```bash
python scripts/check_app_server.py --codex-exe /absolute/path/to/codex
```

This command generates schemas and starts a temporary, signed-out, loopback-only server. It does not use or change your existing Codex account or run a model turn. CI pins the tested upstream package version explicitly.

Create an installable Decky package:

```powershell
pnpm run package
```

The package command creates:

```text
build/CodexRemote/
build/CodexRemote.zip
```

The installable folder includes only the runtime files Decky needs:

```text
plugin.json
package.json
main.py
codex_app_client.py
codex_remote/
README.md
LICENSE
dist/index.js
```

## Manual Install On Steam Deck

Copy the packaged folder to the Decky plugins directory:

```bash
scp -r build/CodexRemote deck@steamdeck:/home/deck/homebrew/plugins/
```

Restart Decky Loader:

```bash
systemctl --user restart plugin_loader.service
```

After restart, the plugin should appear in the Decky quick access menu.

## Local Preview

The optional browser preview is for desktop UI iteration only:

```text
preview/index.html
```

It is not included in the Decky package.
