# Minimal QAM And Controller Scroll Implementation Plan

**Goal:** Deliver the approved minimal Quick Access panel, reliable controller scrolling, and a dedicated settings route without changing the backend protocol.

**Architecture:** Split the current monolithic frontend into reusable panel content and a route-based settings surface. Keep backend state/callables shared by a single controller hook. Make the real overflow element the only transcript focus target and centralize every scroll input through one helper.

**Tech Stack:** React 19, TypeScript, `@decky/api`, `@decky/ui`, React Icons, Rollup, Python unittest backend suite.

## Tasks

1. Add focused frontend logic tests for scroll-step calculation, tail-follow decisions, and page navigation data.
2. Extract transcript scrolling into a single focusable container with D-pad/stick, bumper, wheel/trackpad, touch, and tail-follow support.
3. Replace focusable transcript cards with semantic non-focusable articles.
4. Recompose QAM into active-chat header, transcript, approval strip, composer, and Chat/Chats/Settings navigation.
5. Move Connection, Account, Diagnostics, and Activity into a dedicated Decky settings route with sidebar navigation.
6. Simplify CSS, remove duplicate headers and frames, add stable spacing and icon controls.
7. Build and run frontend/backend tests.
8. Package and install on the live Steam Deck.
9. Verify focus navigation and scroll inputs through CDP plus physical-Deck-visible behavior, inspect logs, and capture final screenshots.

## Verification

- `pnpm run test:frontend`
- `pnpm run build`
- `python -m unittest discover -s tests -v`
- `pnpm run package`
- Live Decky QAM screenshot and DOM geometry audit.
- Decky and Codex Remote log inspection after reload.
