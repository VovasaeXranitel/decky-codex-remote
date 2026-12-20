# Relay Release Policy

ChatGPT Relay is the only supported connection method. Direct connections are
discontinued. Historical releases are not distribution or maintenance channels.
Test migration only to protect users updating from an older installation.

## Upgrade safety

Warn users of 0.2.1 and earlier that they must sign in, authorize their Deck
and pair their PC. Back up the matching runtime and separate settings directory
before testing. Keep credentials private and preserve permissions. The plugin
discards obsolete connection settings on first read; restoring runtime files
alone does not restore settings. Never revoke a controller without consent.
Verify that an existing Relay installation retains its credentials and PC.

## Relay Promotion Checklist

- [ ] Record SteamOS, Steam client, Decky, plugin and running Codex host versions.
- [ ] Clean install in Game Mode: own account, authorize Deck, pair desktop host.
- [ ] Upgrade from 0.2.1: warning is visible, pairing works, rollback is documented.
- [ ] Open a running chat, send a harmless test prompt, observe a streamed reply.
- [ ] Approve only a displayed, pre-agreed harmless test command (for example a
      version query); deny a second request and verify exact request identity.
- [ ] Sleep/wake and network loss return to the same selected chat without
      replaying a message, approval or other mutation.
- [ ] Earlier history preserves the visible message and scroll offset.
- [ ] Physical D-pad/stick/trackpad navigation reaches both chat selection above
      and response/composer controls below, including question/approval states.
- [ ] Inspect native screenshots and logs; no overlap, credential leakage or
      unhandled exception. Browser renders and automated checks are separate.
- [ ] Verify the candidate ZIP, version, repository and digest against the tag.
- [ ] Obtain maintainer approval before promoting the tested artifact.
- [ ] After promotion, verify the DeckyHub index, scan, fresh install and update
      against that same version and digest.

Any reconnect or controller-focus failure blocks promotion and takes priority
over task-status enhancements. Incomplete cases remain untested, not passed.
No version bump, release upload, GitHub flag change, catalog update or push is
authorized by preparing these changes.
