# Codex Remote v0.3.0-relay.5

Connect Steam Deck to your Codex desktop app through ChatGPT Relay. This alpha replaces direct LAN/URL connections with browser sign-in, separate Deck authorization, manual PC pairing and PC selection.

## Security update

Account login, PC switching and revocation now retire cached session authority; stale UI actions are rejected using a fresh session identifier. Prototype-named question IDs no longer crash the UI. The legacy Rollup preset and its vulnerable build dependency graph were removed, with zero advisories in the updated lockfile. See [the security audit](docs/security-audit-2026-12-15.md) for reproduction evidence, archive verification and scope.

Starting an account login clears the selected PC. Select a PC and press Connect again after authorization.

## Setup and upgrade

1. Install the plugin in `/home/deck/homebrew/plugins/CodexRemote` and reload it in Decky Loader.
2. In the desktop app, enable **Settings > Connections > Control this PC**. Keep the PC awake with Codex running.
3. On Deck, open **Connection**, sign in to the same ChatGPT account/workspace and complete **Authorize Deck**.
4. Generate a manual pairing code on the PC, enter it on Deck, refresh the PC list, select the PC and connect.

Existing Relay authorization and the selected PC are preserved. The main settings file is migrated automatically: old LAN addresses, capability tokens, remote URLs and proxy settings are removed. Users upgrading from a direct connection need to complete Relay setup. For an existing installation, replace the plugin directory so obsolete runtime files are removed; keep the separate plugin settings directory.

The Deck needs outbound HTTPS/WSS access to OpenAI. Configure any required VPN on SteamOS. The plugin has no network-mode selector or built-in proxy configuration.

## Implementation

- Browser OAuth with PKCE/state checks, a separate Remote Control confirmation and a device key generated on Deck.
- Controller enrollment, credential refresh, revocation, manual pairing and online PC listing.
- Protocol-v3 Relay transport carrying the existing chat, history, streaming, approval and question RPCs.
- Fragmented WebSocket reassembly, partial-read preservation across timeouts, binary JSON envelopes and bounded Relay chunks.
- Linux system CA discovery and OpenSSL library-path fixes for Decky's embedded Python.

## Validation

- Python: 86 discovered tests. Windows skips two Linux key-provider tests and three schema-dependent tests; Steam Deck runs the Linux tests and skips the three schema-dependent tests.
- All three generated-schema contract tests and the isolated, signed-out stdio smoke test passed against Codex 0.177.1.
- All 12 frontend tests, three emitted-bundle tests, TypeScript checks and the packaged build passed.
- Physical Steam Deck: independent login/authorization, manual pairing, a real model reply in an isolated profile, credential reuse and reconnect passed during Relay development.
- The previously installed 0.3.0-relay.4 build connected to the working desktop app, loaded 15 chats and a large transcript, and passed account/authorization/PC diagnostics. No test message was sent into existing desktop work.

## Limits

The Relay controller uses an unofficial, version-sensitive protocol. The SteamOS device key is an exportable software key protected by file permissions, rather than a hardware-backed key. Review [security details](SECURITY.md) and [the migration record](docs/relay-migration.md).
