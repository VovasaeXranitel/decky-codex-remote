# Screenshot Provenance

## 0.5.0 · Steam Deck Game Mode

Captured on 2026-12-29 from the installed plugin on SteamOS 3.9.10 with
Decky Loader 4.0.0. Steam's embedded browser captured just the active panel
or workspace, excluding the profile bar, computer name and other chats.
The images show the actual Russian interface and an English demonstration
chat running over ChatGPT Relay. No messages or controls were composited.

| Image | Content |
| --- | --- |
| [Quick Access](compact-0.5.0.png) | Completed response, status and composer in the black panel. |
| [Full screen](fullscreen-0.5.0.png) | The same response with the project sidebar hidden. |
| [Question](question-0.5.0.png) | A live question before sending the selected response. |
| [Quick replies](replies-0.5.0.png) | Contextual suggestions and personal phrases. |
| [Dictation](voice-0.5.0.png) | The Russian speech pack is ready. Recording has not started. |
| [Task options](options-0.5.0.png) | A model available to the test account, reasoning level and Plan mode. |
| [Preferences](preferences-0.5.0.png) | Notifications, battery saver, language and personal replies. |

Quick Access captures are 450 × 681 px and full-screen captures are
1280 × 672 px. These files are not included in the plugin ZIP.

## 0.4.0 · Steam Deck Game Mode

Captured directly from the installed plugin in Game Mode on 2026-12-28,
using a dedicated conversation with a real Codex desktop host over ChatGPT
Relay. The interface follows Steam's Russian language setting. Conversation
text is in English. These are native Steam UI captures, not mockups.

- `compact-0.4.0.png`: latest reply and composer in Quick Access.
- `fullscreen-0.4.0.png`: expanded chat with the project sidebar hidden.
- `question-0.4.0.png`: a live question with the first option selected.
- `replies-0.4.0.png`: quick replies above the message field.

Only the panel or workspace was captured. The system profile bar, computer
name and unrelated conversations are outside the captures. The screenshots
are repository documentation and are not included in the plugin ZIP.

## 0.3.0 · Steam Deck Game Mode

Both images show the same test conversation in the installed [0.3.0 build](https://github.com/VovasaeXranitel/decky-codex-remote/releases/tag/v0.3.0). Steam was set to Russian.

- `compact-0.3.0.png`: the Quick Access panel, captured without the surrounding game.
- `fullscreen-0.3.0.png`: the full-screen workspace, with the system profile bar excluded and chat search filtered to the test conversation.

## 0.2.1 · Browser previews

These images illustrate the released **Codex Remote 0.2.1** frontend. They are browser captures, not photographs, mockup drawings, or SteamOS device captures.

| Property | Capture setup |
| --- | --- |
| Capture date | 2026-12-12 |
| Frontend | Production `dist/index.js`, rebuilt from repository commit `739d1c2` (no runtime changes since release 0.2.1) |
| Browser | Chrome, automated with Playwright |
| Viewport | 1280 x 800 CSS pixels |
| Captured panel | 320 x 650 CSS pixels at device scale factor 2 |
| Data | Fictional conversations, command output, and approval requests; no user account, token, or private chat content |
| Decky environment | Simulated runtime bindings and outer panel; not native Steam UI |

- `chat-0.2.1.png`: conversation, command output, file activity, and composer.
- `chats-0.2.1.png`: chat picker with human-readable titles.
- `approval-0.2.1.png`: request-specific command approval.

The renderer uses the real production frontend, with simulated backend responses and Decky components. The command results shown in the images are sample data, not evidence that those commands ran during capture. Fonts, native text fields, focus styling, and surrounding UI can differ on SteamOS.

Capture checks exercised the chat picker and approval response and found no browser runtime errors. These checks do not verify physical controller behavior. No image editing or AI image generation was used.
