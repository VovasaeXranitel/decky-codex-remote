# ChatGPT Relay migration

Implemented and deployed to a physical Steam Deck as `0.3.0-relay.4` on 2026-12-15. ChatGPT Relay is the plugin's only connection method.

## Connection flow

```text
Steam Deck / Decky  ->  ChatGPT Relay  <-  PC / Codex desktop app
```

Both devices connect outbound. The PC runs the desktop app's own Remote Control host. On Deck, the user signs into the same ChatGPT account/workspace, separately authorizes the Deck as a controller, claims the PC's manual pairing code and selects the paired online PC. Pair the desktop app's host to access its desktop conversations; a standalone CLI test host has its own profile and conversations.

OAuth uses a browser flow with PKCE and state validation. A login completed on another device can return through SSH-forwarded loopback ports during development, or through the plugin's manually pasted callback URL. SSH is used for installation and testing; normal Relay traffic goes from Deck to OpenAI.

## Code and responsibilities

| Module | Responsibility |
| --- | --- |
| `main.py` | Decky RPC adapter for settings, session actions, Relay login/pairing and diagnostics. |
| `relay_auth.py` | Account credentials, controller enrollment/refresh/revocation, PC pairing and PC listing. |
| `relay_identity.py` | Fixed OpenAI HTTPS endpoints, browser callback validation and enrollment proofs. |
| `relay_key.py` | Persistent OpenSSL software device key and signing. Restores system library paths for subprocesses in Decky's frozen Python runtime. |
| `relay_transport.py` | Protocol-v3 controller authentication, host/stream routing, sequence checks, keepalive and bounded chunks. Reconnect creates a new stream; mutating requests are not replayed. |
| `websocket_transport.py` | Shared WebSocket framing, verified TLS, fragmented messages and partial reads across socket timeouts. |
| `tls.py` | Secure SSL context including the Linux system CA bundle when embedded Python cannot discover it. |
| `codex_session.py` | Existing App Server JSON-RPC session, chat selection, history, streaming, replies, approvals and user questions over Relay. |
| `SettingsRoute.tsx` / `useCodexRemote.ts` | A single Relay setup flow, PC selection, account state, connection actions and diagnostics. |

LAN discovery and direct-connect diagnostics were deleted, along with host/port, remote URL, capability token, connection-mode and HTTP proxy settings, API methods and UI controls. Generic WebSocket/TLS and chat protocol code remains in use by Relay.

## Settings and identity migration

The main `settings.json` now contains only:

```json
{
  "relayEnvironmentId": "",
  "autoRefresh": true
}
```

`SettingsStore.read()` normalizes existing JSON and rewrites legacy fields out of the file. A saved Relay PC selection and live-update preference survive. A direct-only installation becomes an unpaired Relay installation requiring browser setup.

The separate `relay/` directory contains OAuth/controller credentials and the Deck's device key. The settings migration leaves it intact. Credentials are persisted atomically; private files use mode 0600 and private directories use mode 0700 on Linux. Account/controller details are excluded from public status responses and the installation ZIP. See [SECURITY.md](../SECURITY.md) for the software-key limitation and revocation behavior.

## Validation record

- 75 Python tests discovered on Windows and Steam Deck. Windows skips two Linux-only OpenSSL key tests and three generated-schema tests; Deck runs the Linux key tests and skips the three generated-schema tests.
- Three generated-schema tests passed separately against Codex 0.177.1, covering notifications, approval responses and user-input responses. The isolated signed-out smoke test initializes App Server over stdio and reads account/thread state without using a real account or performing inference.
- Ten frontend logic tests, TypeScript checking, frontend build and ZIP packaging passed.
- During Relay implementation, an isolated PC profile and a physical Deck completed account login, controller authorization, enrollment, manual pairing, real model responses and reconnect with saved credentials. Temporary model-test chats were archived.
- The final Relay-only package was loaded through Decky's plugin reload API. The existing identity and PC selection survived, 15 working-desktop chats and a transcript of more than 980 items loaded, and all three Relay diagnostics passed. The current settings UI contained Relay controls and no legacy network controls.
- No test prompt was sent to an existing desktop-work conversation. These checks do not replace testing every physical controller interaction.

The source-only harnesses and their usage are documented in [experiments/README.md](../experiments/README.md). Tests, harnesses, generated schemas, private profiles and credentials are excluded from the runtime ZIP.

## SteamOS deployment and network routing

VPN configuration is separate from the plugin. On the tested Deck, a headless Throne system service supplies Internet routing in TUN mode while preserving LAN access. This device-specific VPN setup is not installed or configured by the plugin package.

The initial VPN installation placed approximately 174 MiB of runtime files on SteamOS's small `/var` partition and exhausted it. The runtime and persistent data were moved to `/home/deck/.local/share/throne-daemon/{runtime,data}` and `throne.service` was updated. The old `/var/lib/throne-install` and `/var/lib/throne` paths are only compatibility symlinks for persisted application paths. After relocation, `/var` used about 40 MiB (19%), with 174 MiB available. The VPN remained enabled and its control API and OpenAI HTTPS access were verified.

All integration staging directories, temporary deployment archives, installation reports and plugin backups were removed from the tested Deck after validation. The temporary SSH key was revoked and removed. The installed plugin, its Relay identity and the active VPN files were retained. No account identifiers, pairing codes, passwords or subscription URLs are part of this record.

## Known limits

The Relay enrollment/controller protocol is unofficial and can change independently of the plugin. The OpenSSL private key can be exported by the local owner or root; the wire protection-class label does not provide hardware protection. The PC must be online and running Codex. The plugin implements a controller for OpenAI's hosted service and does not provide a self-hosted relay.
