# Release Lines And Promotion Gates

This document prepares release policy. It does not publish a release, change a
GitHub Latest/prerelease flag, edit DeckyHub, or choose a stable successor.

## Existing Lines

- 0.2.1 is the last direct App Server/LAN release. Its historical artifact and
  security audit are unchanged; it does not gain the fixes developed later.
- 0.2.2 and 0.3.0 are Relay previews: sign-in, separate controller authorization and PC pairing
  replace LAN/direct URL/capability-token/proxy setup. There is no LAN fallback.
- GitHub Latest is a mutable repository label, not evidence of stable readiness.
  The reported DeckyHub stable listing (0.2.1) and GitHub Latest (0.2.2) must be
  reconciled by the maintainer, not silently treated as the same channel.
- The installed package version, selected source and downloaded ZIP digest must
  be checked separately. Seeing 0.2.2 on one existing Deck does not prove which
  version a clean DeckyHub install or update would receive.

## Before A 0.2.1 Upgrade

Tell the user, before replacing runtime files, that LAN access will be removed
and a new Relay setup is required. Back up both the old plugin directory and
its separate settings directory. The alpha migrates legacy settings on read,
so replacing the ZIP alone is not a complete rollback procedure.

Do not delete the backup or publish it: old capability tokens and new Relay
credentials are secrets. Preserve ownership and permissions. A controlled
rollback requires the matching old runtime and settings backup; any new Relay
controller authorization should be managed explicitly, not copied into a public
artifact or silently revoked.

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
- [ ] Verify which version and ZIP a fresh DeckyHub install and update receive.
- [ ] Maintainer explicitly approves channel/tag/listing changes and publication.

Any reconnect or controller-focus failure blocks promotion and takes priority
over task-status enhancements. Incomplete cases remain untested, not passed.
No version bump, release upload, GitHub flag change, catalog update or push is
authorized by preparing these changes.
