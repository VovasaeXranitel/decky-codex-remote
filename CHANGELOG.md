# Changelog

## 0.5.0

### Added

- Group chats that need a response or are still running above pinned chats
  and project folders. Optional silent Steam notifications open the relevant
  conversation. Choose questions and approvals only, or all task events.
- Suggest replies based on the current task. Save up to two personal phrases
  on the Deck. Selecting a phrase fills the draft without sending it.
- Dictate an English or Russian draft for up to 20 seconds. Speech recognition
  runs on the Deck after downloading the optional language pack.
- Choose a model, reasoning level and mode from the options available on the
  paired PC. Apply them to a new chat or the next task in an idle chat.
- Open **Task result** to review commands, exit codes, changed files and
  per-file diffs. Expand a file header to see the full path.
- Enable **Battery saver** to reduce background refreshes and pause
  notifications while the panel is closed.

### Changed

- Use the available height in Quick Access, with a black background across
  the header and conversation. Wrap long chat titles and arrange quick
  replies in a compact grid.
- Keep the reading position, focus and non-secret question selections when
  switching views. Keep unsent text visible while offline and disable Send
  until the connection returns.
- Use a small activity snapshot for notification checks instead of requesting
  the full conversation.

### Fixed

- Keep older messages in view when a new turn starts or a reply streams in.
- Keep a single chat history when opening and closing dictation repeatedly.
- Show only the selected file in a task summary even when one edit changed
  multiple files. Preserve the complete edit in the conversation timeline.
- Check the conversation for an unconfirmed reply after reconnection rather
  than automatically retrying it.

**Upgrade:** Keep your existing ChatGPT Relay pairing and settings directory.
Notifications are off by default. No speech data is bundled with the plugin.

## 0.4.0

### Added

- Answer asynchronous Codex questions in Quick Access or full screen. Select an
  option, switch views and send it once, or dismiss the form without replying.
- Start the first message of a new chat with `/plan` to request Plan mode
  using the PC's selected model.
- Browse conversations by project, search by title or path and collapse the
  full-screen sidebar. Distinguish folders that share the same name.

### Changed

- Reworked Quick Access around the current conversation. Moved connection
  diagnostics, text size and access management into Settings.
- Follow live replies until the reader scrolls away. Added a shortcut back to
  the latest message and made command output and file changes easier to inspect.
- Updated English and Russian labels, typography, quick replies and focus
  indicators. Added confirmation before stopping a task or revoking access.

### Fixed

- Return from Steam's browser after ChatGPT sign-in even when the original
  plugin screen has been unloaded. Request remote access only after a
  successful login and leave unrelated browser pages alone.
- Restore the selected chat highlight and controller navigation between the
  project list, history and composer. Keep buttons readable with Steam themes
  enabled and cover the bottom gap in Quick Access.
- Remove stale approval prompts, duplicate status indicators and account
  events from the conversation. Reject stale or duplicate form submissions.

**Upgrade:** Keep the plugin settings directory. Existing ChatGPT Relay
pairings do not need to be recreated for this update.

## 0.3.1 - 2026-12-27

- Guide users through ChatGPT sign-in, remote access confirmation and PC
  selection directly in the panel without opening settings.
- Retain controller registration on Relay refresh denial, retry with backoff
  and require server authorization before restoring access.
- Require an explicit pending request ID for approvals and denials.
- Reconnect on background transport failures and clean up interrupted RPCs.
- Package the Python backend under Decky's py_modules directory and include
  third-party notices. Verify backend imports outside the development checkout.
- Carry forward the compact and full-screen Relay interface from 0.3.0.

## 0.3.0

- Add a full-screen workspace, compact Quick Access chat, Russian localization
  and improved typography. Group completed commands and inspect output and diffs.
- Start chats in recent folders, pin chats and resume at unread activity.
- Keep account-scoped drafts, insert editable quick replies and prevent replay
  after connection loss. Package text files with LF line endings.

- Document connection migration and native-device release checks.
- Clear stale turn identity on reconnect and synchronize it with authoritative
  snapshots without overwriting newer turn notifications.
- Fence chat selection against late state, action and history responses; reset
  transcript follow/scroll state only when the selected chat changes.
- Make transcript boundary exits explicit for top and bottom response controls.
- Add a quiet task shortcut for working, waiting and idle chats, including
  background approvals/questions; remove startup and connection toasts.

## 0.2.2 - 2026-12-15

- Shut down the isolated compatibility-test server through stdin EOF before forced process-tree cleanup.

- Retire old account/PC sessions and cached UI data before identity changes; reject actions from stale session identifiers.
- Bind saved controllers to the actual workspace member and handle already-closed streams during disconnect.
- Prevent prototype-named question IDs from crashing input rendering.
- Remove the vulnerable legacy build preset, retain required Decky globals and fail unresolved imports. The updated dependency audit reports zero advisories.
- Add session/input/bundle regressions, dependency auditing, a read-only CI token and Linux security tests.
- Record artifact verification and the security review in [the audit report](docs/security-audit-2026-12-15.md).

- Load the Linux system CA bundle in Decky's embedded Python for HTTPS and WSS while retaining certificate and hostname verification.
- Restore system library paths for OpenSSL subprocesses launched from Decky's frozen Python runtime.
- Expose recent session errors in the activity messages even when the initial chat refresh fails.
- Reassemble fragmented WebSocket messages, preserve partial reads across socket timeouts, and accept binary JSON relay envelopes.
- Add browser login, separate controller authorization, device-key proofs, pairing and PC selection on Deck.
- Carry the existing chat/session protocol through a protocol-v3 relay stream, with bounded chunk assembly and a new stream on reconnect.
- Make ChatGPT Relay the only connection method. Remove LAN discovery, direct URLs, capability tokens, HTTP proxy settings and host-side login controls.
- Migrate saved settings to PC selection and live updates, preserving the separate Relay identity with restricted file permissions.
- Add isolated controller/host test harnesses and tests for callback identity, token binding, chunk routing, stream gaps and credential redaction.
- Verify model replies and reconnect using isolated integration fixtures with Codex 0.177.1.

## 0.2.1 - 2026-12-11

Update core compatibility with Codex App Server 0.177.1 and current Decky APIs.

- Handle current agent, reasoning, plan, command-output, and item lifecycle notifications by item and thread ID.
- Preserve final item text without duplicate streaming entries or cross-chat events.
- Reply to permission requests with the requested permission profile and turn scope; correlate queued approvals by request ID.
- Render and answer Codex questions, including explicit choices, custom text, and masked secret fields.
- Load thread history through `thread/turns/list`, preserve loaded pages, and offer earlier history without losing scroll position.
- Use full-history fallback only when an older server explicitly lacks pagination.
- Keep read-only chats refreshed; preserve explicit disconnect and retry transient connection failures.
- Update `@decky/api` to 1.2.0 and `@decky/ui` to 5.0.4 while retaining the loader's older API fallback.
- Add generated-schema contracts and a credential-free smoke test against a real Codex binary to CI.
- Add an isolated, source-only relay host prototype. Live device login, relay registration, connected host status, pairing creation, and pairing-status reads were verified; a third-party Steam Deck controller connection is not implemented.

## 0.2.0 - 2026-12-11

Complete controller navigation around the conversation.

- Hand top-boundary focus directly from the transcript to the active-chat selector.
- Keep directional scrolling inside the transcript while content remains available.
- Preserve bottom-boundary navigation to the composer and panel actions.
- Cover native transcript focus and explicit top-boundary handoff with regression tests.
- Include the repository URL in the packaged manifest so DeckyHub can identify installations and offer updates (issue #1).

## 0.1.38 - 2026-08-11

Restore controller navigation around the transcript.

- Consume directional input only while the transcript can scroll in that direction.
- Return Up, Down, Left, and Right to Steam Navigation at transcript boundaries.
- Allow controller focus to leave the bottom of the chat and reach the composer and navigation controls.
- Add regression coverage for top and bottom boundary behavior.

## 0.1.37 - 2026-08-11

Fix controller navigation and chat selection.

- Register the transcript as a native Steam Navigation focus target so D-pad, sticks, and controller buttons can scroll it.
- Open explicitly selected chats through `thread/read` without waiting for or stealing another Codex client's writer lock.
- Keep a busy desktop chat selected for reading instead of falling back to the first loaded chat.
- Add regressions for native transcript focus and read-only busy-chat selection.

## 0.1.36 - 2026-08-10

Rebuild the Steam Deck frontend around chat and controller input.

- Reduce the Quick Access panel to the active chat, transcript, approvals, composer, chat picker, and settings action.
- Move connection, account, diagnostics, and activity into a dedicated Decky settings route.
- Make the real transcript overflow element the only focus target for message scrolling.
- Add D-pad/stick line scrolling, L1/R1 page scrolling, wheel/trackpad support, native touch scrolling, and streaming tail follow.
- Split the frontend monolith into focused model, API, controller, component, panel, route, and style modules.
- Add regression tests for controller scroll distances and tail-follow behavior.

## 0.1.35 - 2026-08-10

Complete the Codex App Server connection handshake.

- Send the required `initialized` notification immediately after `initialize`.
- Prevent App Server from resetting an otherwise successful WebSocket connection.
- Skip chats owned by another active Codex writer and select the first available chat.
- Add regression coverage for initialization message ordering.

## 0.1.34 - 2026-08-10

Restore responsive offline controls and persisted chats.

- Reconnect in the background so periodic state polling never blocks Decky RPC calls.
- Resume persisted but unloaded App Server threads before reading or sending messages.
- Return a disconnected panel state instead of throwing when an action cannot connect.
- Add regression tests for offline polling and persisted-thread resume.

## 0.1.33 - 2026-08-10

Add connection-mode UX and diagnostics.

- Add LAN/Remote URL mode selection on the Setup page.
- Show only the relevant endpoint fields for the selected connection mode.
- Add backend diagnostics for endpoint, token, proxy reachability, and VPN tunnel state.
- Surface diagnostics as compact status rows in the Decky panel.
- Update security notes for remote endpoints, proxy mode, VPN subscriptions, and public logs.

## 0.1.32 - 2026-08-09

Harden remote endpoint handling.

- Treat `Server URL` as a first-class endpoint anywhere the backend checks connection readiness.
- Move endpoint, `/readyz`, and proxy normalization into the domain layer.
- Preserve immediately delivered WebSocket frame bytes after the HTTP upgrade response.
- Add tests for remote endpoint readiness, proxy normalization, and handshake byte preservation.

## 0.1.31 - 2026-08-09

Add remote endpoint and VPN proxy plumbing.

- Add optional `Server URL` setup for `ws://` and `wss://` Codex App Server endpoints.
- Add optional HTTP CONNECT proxy settings for split VPN clients such as Hiddify's local mixed proxy.
- Keep LAN host/port discovery as the default connection path.
- Teach the backend WebSocket transport to tunnel through an HTTP proxy without losing handshake bytes.
- Route `/readyz` diagnostics through the configured proxy when proxy mode is enabled.

## 0.1.30 - 2026-08-09

Split the backend into onion architecture layers.

- Keep `main.py` as a thin Decky callable adapter.
- Move defaults and settings normalization into the domain layer.
- Move settings persistence, LAN discovery, and raw WebSocket transport into infrastructure adapters.
- Move transcript mapping and Codex session orchestration into the application layer.
- Add Python unit tests for settings, discovery, WebSocket frames, and transcript mapping.
- Package the new Python package directory and build release zips with SteamOS-friendly path separators.

## 0.1.29 - 2026-08-09

Ship the approved bottom-navigation frontend.

- Replace the view dropdown with a persistent five-item bottom navigation bar.
- Make the Remote page the primary surface with chat, task, approvals, transcript, quick actions, and composer visible together.
- Combine chat context and current task into one compact block to reduce vertical noise.
- Increase transcript space after removing the dropdown row.
- Keep Chats, Auth, Setup, and Log as separate focused pages under the same navigation model.

## 0.1.28 - 2026-06-01

Bring the Decky panel UX closer to CSS Loader.

- Replace the custom five-tab strip with a native Decky `DropdownItem` view selector.
- Use `PanelSection` titles for the active view, matching the compact CSS Loader structure.
- Keep the multi-page split while reducing custom navigation chrome.
- Preserve the compact Remote layout introduced in 0.1.27.

## 0.1.27 - 2026-06-01

Split the Quick Access UI into focused pages.

- Add compact page navigation for Remote, Chats, Auth, Setup, and Log.
- Move chat selection/search into a dedicated Chats page.
- Move ChatGPT account checks and device-code login into a dedicated Auth page.
- Move LAN scan, link, diagnostics, host, port, token, and live update settings into Setup.
- Add a lightweight Log page for connection, account, action, and App Server messages.
- Keep the Remote page focused on current chat, task, approvals, transcript, quick actions, and composer.

## 0.1.26 - 2026-06-01

Secure App Server setup pass.

- Require an App Server capability token before opening the WebSocket control channel.
- Keep LAN scan as `/readyz` discovery and make `Link` responsible for token validation.
- Promote `Account` to the setup flow and move ChatGPT device-code login into an Account card.
- Surface `401`/`403` WebSocket handshake failures as token-specific errors.
- Update README setup/security notes to match OpenAI's Codex App Server documentation.

## 0.1.25 - 2026-06-01

Clean up public setup and troubleshooting docs.

- Replace MVP wording with feature-oriented release documentation.
- Remove duplicate legacy setup instructions.
- Add Windows Firewall guidance for the default App Server port.
- Add troubleshooting for LAN scan, linking, ChatGPT login, and disabled controls.
- Expand security notes around firewall scope and token exposure.

## 0.1.24 - 2026-06-01

Wait for the first Codex snapshot before reporting connected.

- Fix a backend race where the WebSocket was marked connected before `initialize` and the first thread snapshot completed.
- Prevent the UI from briefly showing stale disconnected state after a successful link.
- Keep connection initialization as a transient state instead of surfacing it as an error.

## 0.1.23 - 2026-06-01

Fix setup toggle behavior.

- Only force setup open when no host is configured.
- Make the header Hide button actually close setup when a host already exists.
- Allow the main remote screen to show even if the configured server is currently offline.

## 0.1.22 - 2026-06-01

Keep setup mode focused and prevent bottom clipping.

- Hide chat, transcript, and composer while the connection setup panel is open.
- Reserve setup mode for LAN scan, link, ChatGPT, and advanced connection controls.
- Keep the main Codex remote screen compact after setup is hidden or the app is connected.

## 0.1.21 - 2026-06-01

Tighten the real Steam Deck panel layout.

- Verify the Codex panel through the Steam QuickAccess DevTools target.
- Reduce transcript height so the composer stays visible in the Deck panel.
- Clamp the current task text to avoid pushing controls off-screen.
- Style the transcript scrollbar to better match the dark Codex panel.
- Shorten backend current-task snippets.

## 0.1.20 - 2026-05-31

Make the panel smarter and closer to a real Codex remote client.

- Add searchable chat picker with loaded-chat markers.
- Add compact quick commands: Continue, Explain, Retry, and Summary.
- Fold approval text, command details, Approve, and Deny into one focused action card.
- Derive the current task from the latest Codex transcript item instead of a generic status string.
- Keep the existing auto-scroll transcript behavior.

## 0.1.19 - 2026-05-31

Auto-scroll transcript to the latest item.

- Stop fighting Steam Deck scrollbar focus behavior.
- Automatically keep the transcript pinned to the latest message during refresh and streaming.
- Remove custom D-pad transcript scroll interception.

## 0.1.18 - 2026-05-31

Handle transcript gamepad scrolling directly.

- Read Decky's `GamepadButton`/`GamepadEvent` pattern from `@decky/ui`.
- Handle `DIR_UP` and `DIR_DOWN` on focused transcript cards.
- Scroll the transcript container programmatically without visible helper buttons.
- Keep touch and wheel scrolling support.

## 0.1.17 - 2026-05-31

Fix transcript focus scrolling.

- Restore a real overflow container for the transcript.
- Add column focus flow for transcript cards.
- Scroll the focused transcript card into view on Steam Deck gamepad focus.

## 0.1.16 - 2026-05-31

Make transcript scrolling native.

- Remove the temporary `Up` and `Down` scroll buttons.
- Make each transcript card focusable so Decky can scroll the native panel as focus moves.
- Keep the transcript inside Decky's `ScrollPanel` and `ScrollPanelGroup`.

## 0.1.15 - 2026-05-31

Fix Steam Deck transcript scrolling.

- Wrap the transcript in Decky's native `ScrollPanel`/`ScrollPanelGroup`.
- Add explicit `Up` and `Down` controls for reliable gamepad scrolling.
- Keep wheel/touch scrolling available inside the focused transcript area.

## 0.1.14 - 2026-05-31

Add a scrollable professional transcript.

- Replace the single-line activity view with a scrollable transcript.
- Add structured cards for user messages, Codex messages, reasoning, commands, tools, file changes, approvals, errors, and system events.
- Keep streaming Codex deltas as a live transcript item instead of spamming separate log rows.
- Render command/tool/file payloads in compact monospace blocks with statuses.

## 0.1.13 - 2026-05-31

Add chat selection and fix thread titles.

- Add a Steam Deck chat picker for switching Codex threads.
- Use Codex thread `name` and `preview` instead of showing raw thread ids.
- Improve button spacing in compact Decky grids.
- Refocus the panel around Codex mobile's chat, task, activity, approval, and reply flow.

## 0.1.12 - 2026-05-31

Tighten the real Steam Deck panel layout.

- Move Setup and Sync into compact header actions.
- Shorten setup actions to Scan, Link, ChatGPT, and More.
- Reduce activity height so the composer and action buttons stay reachable.
- Keep the layout focused on Codex mobile's status, task, activity, and reply flow.

## 0.1.11 - 2026-05-31

Make Setup compact by default.

- Keep the Setup drawer focused on scan, connect, ChatGPT, and advanced settings.
- Move Host, Port, Token, Check, Account, Disconnect, and live updates into Advanced.
- Reduce the default Setup height so work and composer stay visible.

## 0.1.10 - 2026-05-31

Tighten the live Steam Deck panel controls.

- Force Decky focusable buttons to compact 32px rows.
- Reduce the message input height while keeping the dark focused styling.
- Recheck the layout through the live QuickAccess CEF screenshot path.

## 0.1.9 - 2026-05-31

Fix the live Decky message input styling.

- Inspect the real QuickAccess DOM for Decky `TextField`.
- Override Decky `DialogInput` focus styles inside the Codex composer.
- Keep the input dark when focused on Steam Deck.

## 0.1.8 - 2026-05-31

Fix real Steam Deck panel layout.

- Debug the live QuickAccess CEF tab on the Steam Deck.
- Remove two-column Decky button grids that overflow the panel row width.
- Clamp activity messages so the composer stays reachable.
- Reduce button height and force button widths to fit the Decky row.

## 0.1.7 - 2026-05-31

Move the panel toward the Codex mobile control-surface model.

- Remove the local attachment photo folder from the workspace.
- Rework the Decky panel around current work, activity, approvals, and the composer.
- Collapse connection and account controls into a secondary Setup area.
- Add clearer button hierarchy for primary, quiet, and deny actions.
- Refresh the local Steam Deck preview to match the new structure.

## 0.1.6 - 2026-05-31

Fix Decky callable runtime on Steam Deck.

- Declare Decky `api_version: 1` in the plugin manifest.
- Unblock index-based callable arguments used by `@decky/api`.
- Restore settings, scan, connect, disconnect, refresh, and action button calls.

## 0.1.5 - 2026-05-31

Fix LAN discovery and Steam Deck panel usability.

- Remove localhost discovery candidates from the production LAN scanner.
- Scan SteamOS IPv4 LAN prefixes even when a saved host is present.
- Keep the saved host as a normal prioritized candidate, not a scan shortcut.
- Replace broken localized labels with stable ASCII UI text.
- Add gamepad OK handling to the custom dark Decky buttons.
- Refresh the local Steam Deck panel preview.

## 0.1.4 - 2026-05-31

Fix LAN scan feedback.

- Check the configured host first before scanning the subnet.
- Return a fast successful scan result when the current host is reachable.
- Show the actual frontend scan error instead of a generic failure message.

## 0.1.3 - 2026-05-31

Fix Steam Deck panel readability.

- Replace bright Steam `Button` controls with dark custom `Focusable` controls.
- Keep gamepad focus behavior without white button backgrounds.
- Improve LAN scanner address discovery on SteamOS using `ip` route/address fallbacks.

## 0.1.2 - 2026-05-31

Improve Steam Deck usability.

- Replace the custom settings icon button with a native Decky `ButtonItem`.
- Remove nested grid button groups that were unreliable with Steam Deck focus/navigation.
- Show approval and pause actions only when they can actually be used.
- Save current connection settings before connection, scan, account, and login actions.
- Shorten and localize the panel controls for the Decky side panel.

## 0.1.1 - 2026-05-31

Fix Decky runtime startup on Steam Deck.

- Ensure the Python backend can import bundled plugin modules from its own directory.
- Store the Codex App Server client as Decky-compatible plugin class state.

## 0.1.0 - 2026-05-31

Initial release.

- Decky Loader side-panel UI inspired by Codex App.
- Settings for Codex App Server host, port, token, and refresh behavior.
- LAN scan for Codex App Server discovery.
- ChatGPT device-code login flow through Codex App Server.
- Direct WebSocket JSON-RPC client implemented in the Python backend.
- Active thread status and compact activity view.
- Reply, pause, approve, and deny actions.
- Installable Decky package generation with `pnpm run package`.
