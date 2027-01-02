# Codex Remote

[![Latest release](https://img.shields.io/github/v/release/VovasaeXranitel/decky-codex-remote?style=flat-square&color=2f81f7)](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest) [![Total downloads](https://img.shields.io/github/downloads/VovasaeXranitel/decky-codex-remote/total?style=flat-square&label=downloads&color=238636)](https://github.com/VovasaeXranitel/decky-codex-remote/releases) [![Build](https://img.shields.io/github/actions/workflow/status/VovasaeXranitel/decky-codex-remote/build.yml?branch=main&style=flat-square&label=build)](https://github.com/VovasaeXranitel/decky-codex-remote/actions/workflows/build.yml) [![MIT license](https://img.shields.io/github/license/VovasaeXranitel/decky-codex-remote?style=flat-square&color=8b949e&cacheSeconds=3600)](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/LICENSE)

**Control Codex on your PC from Steam Deck.** Keep playing while Codex works. Open Quick Access to check a reply or answer a question, then switch to full screen to read a long thread or inspect a command.

**[Download CodexRemote.zip](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest/download/CodexRemote.zip)** · [Install](#install) · [Connect your PC](#connect-your-pc) · [Troubleshooting](#troubleshooting) · [Changelog](CHANGELOG.md)

## Two views, one conversation

| Quick Access | Full screen |
| :---: | :---: |
| [<img src="docs/screenshots/compact-0.5.0.png" width="208" alt="Read a completed Codex response and reply from Quick Access">](docs/screenshots/compact-0.5.0.png) | [<img src="docs/screenshots/fullscreen-0.5.0.png" width="592" alt="The same chat in full screen with the project sidebar hidden">](docs/screenshots/fullscreen-0.5.0.png) |

Captured in Steam Deck Game Mode using Codex Remote 0.5.0. Steam is set to Russian; the example chat is in English. [About the screenshots](docs/screenshots/README.md)

## What's new in 0.5.0

**Keep track of several chats.** Open the chat title to see conversations that need a response, followed by running tasks, pinned chats and project folders. Search by title or path. Switch to full screen for a longer read, then return to the panel without losing your place or draft.

**Get a quiet notification when needed.** Open **Settings → Notifications and replies**. Notifications are off by default. Choose **Questions and approvals** or **All** to include task completions and failures. Select a notification to open its chat. **Battery saver** pauses background notifications and checks for updates less often while the panel is closed.

| Answer a question | Quick replies | Dictation |
| :---: | :---: | :---: |
| [<img src="docs/screenshots/question-0.5.0.png" width="237" alt="A question with Quick Access selected before sending">](docs/screenshots/question-0.5.0.png) | [<img src="docs/screenshots/replies-0.5.0.png" width="237" alt="Suggested replies above the composer">](docs/screenshots/replies-0.5.0.png) | [<img src="docs/screenshots/voice-0.5.0.png" width="237" alt="Russian dictation ready to record a draft">](docs/screenshots/voice-0.5.0.png) |

**Reply without typing.** The lightning button suggests responses for the current task. Save up to two personal phrases in **Notifications and replies**. With an empty draft, select the microphone to dictate for up to 20 seconds in English or Russian. Download the optional speech pack once per language. Audio is processed on the Deck. Both shortcuts fill a draft; review it before choosing **Send**.

**Review what changed.** Open **Chat menu → Task result** to see commands, exit codes and changed files for the latest task. Select a file for its diff or expand the file header for the full path. Review the exact command or permissions before approving a request.

**Choose how the next task runs.** Use **Task options** in a new chat or the menu of an idle chat. Choose a model offered by the paired PC, then set the reasoning level or select **Plan**. **As on PC** uses the host defaults. These choices do not edit the PC's global configuration.

<details>
<summary>Task options and notification settings</summary>

| Task options | Notifications and replies |
| :---: | :---: |
| [<img src="docs/screenshots/options-0.5.0.png" width="208" alt="Model, reasoning and Plan mode for a task">](docs/screenshots/options-0.5.0.png) | [<img src="docs/screenshots/preferences-0.5.0.png" width="592" alt="Silent notifications, battery saver, dictation language and personal phrases">](docs/screenshots/preferences-0.5.0.png) |

Models and reasoning levels depend on your PC and account. Notifications can show chat titles in Steam. Personal phrases are shared on this Deck, while drafts are scoped to the account, controller, PC and chat.

</details>

## Install

You need Steam Deck with **Decky Loader** and a PC running the **Codex desktop app**.

In DeckyHub, search for **Codex Remote** and select the stable release. For manual installation:

1. Download [CodexRemote.zip](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest/download/CodexRemote.zip) and extract it.
2. Place the `CodexRemote` folder under `/home/deck/homebrew/plugins/`. Check that `CodexRemote/plugin.json` is directly inside it.
3. Restart Decky Loader, then open **… → Decky → Codex Remote** in Game Mode.

```bash
sudo systemctl restart plugin_loader.service
```

**Updating?** Replace the plugin files, keeping `/home/deck/homebrew/settings/CodexRemote/` intact. Existing ChatGPT Relay users can keep their pairing. When upgrading from 0.2.1 or earlier, sign in and pair your PC using the steps below. Obsolete connection settings are removed on first launch.

## Connect your PC

Codex Remote connects through **ChatGPT Relay**. Your PC runs Codex and holds the project files. Both devices need internet access, but they do not have to share a network. No IP addresses, port forwarding or separate PC service are required.

1. **On your PC**, open Codex → **Settings → Connections → Control this PC**. Enable it and keep the PC awake with Codex running.
2. **On Steam Deck**, choose **Sign in to ChatGPT**. Use the same account and workspace as on the PC. Complete the remote-control confirmation when prompted. Steam returns to the plugin after sign-in.
3. **Choose an online PC.** For a new pairing, select **Add** in the PC's connection settings. Enter the manual pairing code on the Deck, select **Pair PC**, then choose the PC to open its chats.

The plugin stores OAuth tokens and a software device key in the private `relay/` directory under its settings. Keep this directory private. The key is file-backed, not hardware-backed. Use **Revoke this Deck** to remove the controller's access. [Security and credential storage](SECURITY.md)

## Controller

| In the conversation | Action |
| --- | --- |
| D-pad or left stick | Scroll the focused history. Move past either end to reach the surrounding controls. |
| L1 / R1 | Move by a page. |
| A / Y | Jump to the reply controls or the chat header. |
| Right | Inspect a visible command or file change. |
| Left in full screen | Return to the chat list when the sidebar is open. |

## Troubleshooting

Open **Chat menu → Settings → Connection help → Run diagnostics**.

| Problem | What to check |
| --- | --- |
| PC missing or offline | Confirm the account and workspace, keep Codex running, then select **Refresh PCs**. Pair again if access was revoked on the PC. |
| Browser stays open | After confirmation, press **B** to return. For an unfinished login, use **Trouble signing in?** to reopen the login page. Never share a callback URL. |
| Connection interrupted | Check internet access to `auth.openai.com` and `chatgpt.com`. Wait for recovery or choose **Reconnect**. If a send was not confirmed, check chat history before retrying. |
| Can't find a project | Open the project in Codex on the paired PC. The folder picker uses recent conversations. |
| No task notifications | Check **Notifications and replies** and turn off **Battery saver**. The chat already in view does not notify you. |
| No microphone button | The microphone appears when the draft is empty. Check the selected language and download the pack before recording. |

[Report a problem](https://github.com/VovasaeXranitel/decky-codex-remote/issues/new) with plugin, SteamOS, Decky and Codex versions. Remove private chat content, credentials, codes and callback URLs.

## Development

React and TypeScript run inside Decky. The Python backend handles authentication, the Relay connection and App Server messages. The build uses Node.js 24, pnpm 9.15.9 and Python 3.11.

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run test:frontend
pnpm exec tsc --noEmit
python -m unittest discover -s tests
pnpm run build
pnpm run test:bundle
```

<details>
<summary>App Server checks and release packaging</summary>

Run the schema tests and signed-out smoke test against an installed Codex executable:

```bash
python -m pip install jsonschema==4.26.0
python scripts/check_app_server.py --codex-exe /absolute/path/to/codex
```

Build on Windows with PowerShell. From a clean release commit, verify the ZIP against that commit:

```powershell
pnpm run package
python scripts/package_archive.py check --archive build/CodexRemote.zip --source-ref HEAD
```

Output: `build/CodexRemote.zip`. Screenshots, tests, local settings and development tools are not shipped. [Archive verification](docs/release-build.md)

</details>

## Credits and license

Codex Remote is an independent community plugin for Decky Loader, released under the [MIT license](LICENSE). It is not affiliated with OpenAI or Valve.

See [third-party notices](THIRD_PARTY_NOTICES.md) for the licenses of react-icons, Font Awesome Free and the Decky API bundled with the plugin.

Optional dictation uses [Vosk](https://alphacephei.com/vosk/) with [English or Russian speech models](https://alphacephei.com/vosk/models). The speech runtime and models are downloaded on demand, not included in the release ZIP.

**Codex and ChatGPT Relay are developed by OpenAI.** The plugin connects to OpenAI's hosted service and does not bundle Codex. See [Codex remote connections](https://developers.openai.com/codex/remote-connections) and the [Codex source and notices](https://github.com/openai/codex/tree/rust-v0.177.1).
