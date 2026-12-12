# Screenshot Provenance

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

The renderer uses the real production frontend, with simulated backend responses and Decky components. The command results shown in the images are sample data, not evidence that those commands ran during capture. Fonts, native text fields, focus styling, and surrounding SteamOS UI can differ on a physical Steam Deck.

Capture checks exercised the chat picker and approval response and found no browser runtime errors. These checks do not verify physical controller behavior. No image editing or AI image generation was used.
