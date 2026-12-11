# Minimal QAM And Controller Scroll Design

## Status

Approved on 2026-08-10.

## Goal

Make Codex Remote feel like a focused Steam Deck control surface. The Quick Access panel is for reading the active Codex chat, switching chats, handling approvals, and sending a message. Connection, account, diagnostics, and activity controls belong in a dedicated settings route.

## Quick Access Panel

The main panel contains only:

- A compact active-chat row with status and a direct chat picker action.
- The transcript, which receives most of the available vertical space.
- An inline approval strip when Codex needs a decision.
- A compact composer with send and context-sensitive pause controls.
- Three compact navigation actions: Chat, Chats, and Settings.

The panel does not show the endpoint, token state, sync button, diagnostics, account controls, setup instructions, or a separate current-task block.

## Controller Scrolling

The transcript has one focusable scroll container. Transcript items are semantic, non-focusable articles so directional navigation cannot become trapped in dozens of message cards.

- D-pad and left stick up/down scroll by a stable line-sized step.
- L1/R1 scroll by most of one visible page.
- Right trackpad and mouse-wheel input scroll the same container.
- Touch keeps native momentum scrolling.
- New transcript content follows the tail automatically unless the user has intentionally moved away from the latest content.
- Returning to the bottom re-enables automatic tail following.

The ref, wheel handler, gamepad handler, and auto-follow logic all target the actual overflow element.

## Settings Route

A dedicated Decky route uses a sidebar with these pages:

- Connection: LAN/remote mode, scan, endpoint, token, proxy, connect, disconnect, and live updates.
- Account: Codex App Server account state and ChatGPT device-code login.
- Diagnostics: connection test and structured diagnostic checks.
- Activity: recent connection, account, action, and App Server messages.

The settings route reuses the existing backend callables and persisted settings model. No credentials are logged or rendered outside masked inputs.

## Visual Direction

- Match the restrained Codex App visual language: neutral charcoal surfaces, thin dividers, muted secondary text, and one clear focus ring.
- Remove repeated titles, nested frames, pill-heavy status decoration, and large button grids.
- Use familiar icons for chats, settings, send, and pause, with accessible labels and tooltips.
- Keep controls at stable Steam Deck dimensions and at least 6 px apart.
- Keep error feedback to one compact inline status row plus a toast for completed actions.

## Acceptance Criteria

- The main QAM panel contains no connection/account/diagnostic form controls.
- Chat selection remains directly reachable from QAM.
- D-pad/stick, L1/R1, right trackpad/wheel, and touch can scroll the transcript.
- Directional input while the transcript is focused does not jump to composer actions until the user deliberately navigates out.
- Streaming updates remain visible through tail auto-follow.
- Settings pages are reachable through a Decky route and work with controller focus.
- The frontend builds, packages, installs on the Deck, and produces no new frontend errors.
- A live Steam Deck screenshot shows no overlap or clipped controls at QAM width.
