# Security

Codex Remote does not ask for or store an OpenAI password, ChatGPT session cookie, or OpenAI API key.

The plugin connects through ChatGPT Relay and stores OAuth access/refresh tokens and a controller device key under `relay/` in the plugin settings directory. Treat these as remote-control secrets.

Relay login uses the official browser flow with PKCE and state checking, followed by a separate Remote Control step-up. It does not import desktop cookies or clone an existing controller identity. API credentials are sent only to fixed OpenAI HTTPS endpoints; redirects are rejected. Socket challenges bind the signature to the account, device, destination, session token hash, expiry and scope.

The experimental SteamOS key provider uses system OpenSSL and a private-key file with mode 0600 in a directory with mode 0700. This is weaker than a hardware-backed or OS non-exportable key. The wire value `os_protected_nonextractable` is a compatibility label, not a claim about this file provider. An owner/root process can export the key. Use **Revoke this Deck** or revoke it in the PC's connection settings if the Deck or credentials are lost.

Keep the Deck's `relay/` settings directory private. Revoke a lost Deck from the PC's connection settings. Do not publish OAuth tokens, callback URLs, pairing codes, private keys or VPN subscription URLs in logs or screenshots. Enter passwords and MFA only in the official browser flow.

Relay uses outbound HTTPS and WSS with certificate and hostname verification. Network routing and VPN configuration belong to SteamOS. Upgrading removes saved direct-connection secrets from the main settings file while preserving the separate Relay identity.

Account reauthentication retires the previous PC session and clears its UI/history state. PC selection changes create a fresh session; backend actions include its identifier so a stale UI cannot submit an action to a replacement context. A new connection must be explicitly requested.

The [2026-12-15 audit and remediation record](docs/security-audit-2026-12-15.md) covers the Relay source, build dependency warnings and published v0.2.1 artifact comparison.

Please report security issues privately rather than opening a public issue.
