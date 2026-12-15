# ChatGPT Relay migration

ChatGPT Relay became the plugin's only connection method in `0.3.0-relay.4`.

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

## Validation coverage

- Python tests cover session isolation, explicit approvals, history, OAuth callbacks, controller identity, transport routing and credential handling on Windows and Linux.
- Generated-schema contracts and an isolated signed-out stdio smoke test check compatibility with Codex 0.177.1.
- Frontend tests, TypeScript checks and emitted-bundle tests cover answer handling, rendering and Decky API compatibility.
- Source-only integration harnesses support isolated login, pairing, model-response and reconnect checks. See [experiments/README.md](../experiments/README.md) for usage and [the security audit](security-audit-2026-12-15.md) for validation results.

Tests, harnesses, generated schemas, private profiles and credentials are excluded from the runtime ZIP.

## Network requirements

The controller and PC need outbound HTTPS/WSS access to OpenAI. Configure any required VPN or network routing separately in the operating system. The plugin package does not install VPN software or manage system routing.

## Known limits

The Relay enrollment/controller protocol is unofficial and can change independently of the plugin. The OpenSSL private key can be exported by the local owner or root; the wire protection-class label does not provide hardware protection. The PC must be online and running Codex. The plugin implements a controller for OpenAI's hosted service and does not provide a self-hosted relay.
