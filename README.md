# Codex Remote

[![Latest release](https://img.shields.io/github/v/release/VovasaeXranitel/decky-codex-remote?style=flat-square&color=2f81f7)](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest) [![Total downloads](https://img.shields.io/github/downloads/VovasaeXranitel/decky-codex-remote/total?style=flat-square&label=downloads&color=238636)](https://github.com/VovasaeXranitel/decky-codex-remote/releases) [![Build](https://img.shields.io/github/actions/workflow/status/VovasaeXranitel/decky-codex-remote/build.yml?branch=main&style=flat-square&label=build)](https://github.com/VovasaeXranitel/decky-codex-remote/actions/workflows/build.yml) [![MIT license](https://img.shields.io/github/license/VovasaeXranitel/decky-codex-remote?style=flat-square&color=8b949e)](https://github.com/VovasaeXranitel/decky-codex-remote/blob/main/LICENSE)

**Control Codex on your PC from Steam Deck.** Keep playing while Codex works. Open Quick Access to check a reply or answer a question, then switch to full screen to read a long thread or inspect a command.

**[Download CodexRemote.zip](https://github.com/VovasaeXranitel/decky-codex-remote/releases/latest/download/CodexRemote.zip)** · [Install](#install) · [Connect your PC](#connect-your-pc) · [Troubleshooting](#troubleshooting) · [Changelog](CHANGELOG.md)

## Two views, one conversation

| Quick Access | Full screen |
| :---: | :---: |
| [<img src="docs/screenshots/compact-0.4.0.png" width="226" alt="Compact chat with the latest answer, status and message field">](docs/screenshots/compact-0.4.0.png) | [<img src="docs/screenshots/fullscreen-0.4.0.png" width="570" alt="Expanded conversation with the project sidebar hidden and the composer below the transcript">](docs/screenshots/fullscreen-0.4.0.png) |

Captured in Steam Deck Game Mode. Steam is set to Russian; the conversation is in English. [About the screenshots](docs/screenshots/README.md)

## What's new in 0.4.0

- **Find a chat by project.** Open the chat title to browse folders, search by title or path, and pin a conversation. In full screen, hide the sidebar for more reading space.
- **Answer Codex directly.** Pick an option in Quick Access and finish in full screen. Your selection follows you between views. For an optional question, **Dismiss** closes the form without sending an answer.
- **Read without losing your place.** Replies follow the latest message until you scroll away. Select **Latest** to catch up. Open grouped commands or file changes for output and diffs.
- **Start a task in a recent folder.** Choose **New chat**, select a project and enter your request. Prefix the first message with `/plan` to ask Codex to plan the work first.
- **Stay in the game.** The panel shows working, waiting and completed states without notification sounds. Use **Settings** for text size, PC selection and connection help.

| Answer a question | Insert a quick reply |
| :---: | :---: |
| [<img src="docs/screenshots/question-0.4.0.png" width="252" alt="A question from Codex with two choices and a Send button">](docs/screenshots/question-0.4.0.png) | [<img src="docs/screenshots/replies-0.4.0.png" width="252" alt="Four editable quick replies above the composer">](docs/screenshots/replies-0.4.0.png) |

The lightning button opens quick replies. Choosing a phrase inserts it into your draft; **Send** is separate. Drafts are stored on the Deck per account, controller, PC and chat. Review the exact command or requested permissions before choosing **Approve** or **Deny**.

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

**Codex and ChatGPT Relay are developed by OpenAI.** The plugin connects to OpenAI's hosted service and does not bundle Codex. See [Codex remote connections](https://developers.openai.com/codex/remote-connections) and the [Codex source and notices](https://github.com/openai/codex/tree/rust-v0.177.1).
