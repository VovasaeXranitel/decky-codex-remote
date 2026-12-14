# Security audit РІР‚вЂќ 2026-12-15

Scope: all first-party plugin runtime code, UI, local credential/key lifecycle, build/package configuration, source-only harnesses and dependency reachability at `f1a8408`. Fixes are prepared as `0.3.0-relay.5` on `codex/security-audit`. The published v0.2.1 ZIP was separately checked for source consistency and bundled dependency code.

## Findings and fixes

| Finding | Severity | Result |
| --- | --- | --- |
| A new ChatGPT login retained the previous account's live PC socket, history and pending approvals. | Medium | Account login now closes and replaces the session before OAuth begins, clears PC selection and cached UI state, and requires a new explicit connection. A shared-workspace controller is also cleared when its account member changes. Existing controller networking is paused during account login, and cancellation during token exchange cannot commit the cancelled credentials. |
| Prototype-named question IDs could throw during rendering. | Low | Answers are read only from own properties and checked for string type. IDs such as `constructor`, `__proto__`, `toString` and `hasOwnProperty` remain ordinary data and cannot crash answer validation. |

The account issue required an already-connected old identity followed by an account switch. An isolated fixture demonstrated that an approval could still be sent through the old transport after the new account was signed in but not controller-authorized. This was not an unauthenticated Internet takeover. The question issue was a render-time availability failure, not JavaScript execution or prototype pollution.

PC switching and controller revocation now replace the session object too, so late responses from the previous worker cannot repopulate the new session. Each backend session has a fresh identifier; replies, approvals, answers and interrupts from an old UI context are rejected. Frontend generation checks discard stale state/action/history responses, and a reset event clears both settings and Quick Access views. Live-update preferences do not replace the connection.

## DeckyHub warning and v0.2.1 artifact

The [DeckyHub page](https://deckyhub.com/plugins/decky-codex-remote.html) displayed Known vulnerabilities for v0.2.1. The underlying [published audit record](https://decky-extended-plugins.beallio.com/audit.json) listed 13 CVE rule IDs and a matching artifact identity. It publishes rule IDs rather than private file-level evidence.

Downloaded `CodexRemote.zip` from the repository's [v0.2.1 release](https://github.com/VovasaeXranitel/decky-codex-remote/releases/tag/v0.2.1):

```text
ZIP SHA-256: fef8cab11ebb9c5982484712bd6d97a461d9a7b77fcf68f2c2ea6873ca5c4f87
Published dist/index.js SHA-256: 0ba6f6518af9572e7cfed5b8148faf77d6fedbe21c8c9f03c0ce8cca7a77b95c
```

The ZIP contained 21 files and no `node_modules` copies. Absence of package directories alone was not treated as proof: the exact v0.2.1 tag was extracted and rebuilt using its unchanged lockfile. All 21 archive files matched the tag or rebuilt output after CRLF/LF normalization. The emitted frontend source map contained dependency code from only `@decky/api` and `react-icons`; Python runtime modules use the standard library and system OpenSSL. The four advisory-affected build packages did not enter the emitted JavaScript.

The current registry scan of the baseline returned 20 affected-version records, corresponding to 13 distinct GHSA/CVE advisories across `brace-expansion`, `minimatch`, `glob` and `cross-spawn`. The 13 CVE IDs exactly matched the public v0.2.1 audit record. They came through the old `@decky/rollup` preset, including its legacy CommonJS and delete/glob toolchain. This establishes vulnerable build dependencies and explains the warning; it does not establish those runtime CVEs in the shipped plugin.

| Advisory | Build package | CVE |
| --- | --- | --- |
| [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) | glob | CVE-2026-118773 |
| [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) | brace-expansion | CVE-2026-13149 |
| [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | brace-expansion | CVE-2026-102276 |
| [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) | glob | CVE-2026-144291 |
| [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | minimatch | CVE-2026-140006 |
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | minimatch | CVE-2026-118764 |
| [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) | cross-spawn | CVE-2026-137199 |
| [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) | cross-spawn | CVE-2026-137198 |
| [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) | brace-expansion | CVE-2026-14257 |
| [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | brace-expansion | CVE-2026-102277 |
| [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | brace-expansion | CVE-2026-102278 |
| [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) | brace-expansion | CVE-2026-69152 |
| [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) | cross-spawn | CVE-2026-137197 |

## Dependency and CI remediation

The legacy preset and its unused JSON/asset/delete/merge plugins were removed. The Rollup config now names the required current CommonJS, TypeScript, resolver and Decky-global transforms directly. Manifest injection and Steam/Decky React/UI globals are preserved; unresolved imports fail the build. Host-provided React/Decky UI packages and all build tools are classified as development dependencies.

`pnpm audit --json` returned zero vulnerabilities after the lockfile update. No advisory was hidden through an ignore list or audit exclusion. CI installs with lifecycle scripts disabled, uses a read-only repository token, checks both runtime and build dependencies, and tests the final emitted bundle. A Linux job covers Unix file permissions, symlink rejection and the OpenSSL key provider. CI also runs for `codex/**` branches.

A bundle test boots the emitted ESM under simulated Decky API versions 3 and 1, renders the Quick Access/settings routes, verifies manifest/global injection and checks that only the two reviewed runtime dependency packages appear in its source map. This protects the build-preset replacement, without presenting the simulation as a physical SteamOS test.

## Reviewed security boundaries

- Browser OAuth: loopback binding, state, PKCE, callback path/origin/port, duplicate callback handling and fresh account-bound Remote Control step-up.
- Identity lifecycle: account/workspace member binding, enrollment/refresh/revocation, fixed OpenAI HTTPS recipients, no credential-bearing redirect following, public-status redaction and atomic credential persistence.
- Device key: owner-only directory/file permissions, symlink rejection, OpenSSL invocation without shell interpretation, key/token/target binding and signature verification tests.
- Transport: certificate and hostname verification, header injection checks, bounded frames/chunks, client/PC/stream routing, sequence gaps and reconnect without replaying mutating requests.
- Session authority: selected-thread and request-ID checks, explicit approval/answers, turn-scoped permission grants, stale request rejection, history cursor validation and read-only chat selection.
- Rendering: React text nodes for conversation/tool/command data; no transcript-controlled HTML, script execution or local command execution. Prototype-named input identifiers are now covered by regressions.
- Build/distribution: archive contents, exact-tag rebuild, dependency source maps, CI permissions, package boundaries and exclusion of test profiles/credentials/harnesses from ZIP.

No additional exploitable issue was established in these reviewed boundaries. For example, stricter WebSocket upgrade-header parsing is possible hardening, but the inspected production path is fixed-origin authenticated TLS; no unprivileged bypass was demonstrated. A same-UID attacker already has access to that user's files and is not treated as gaining a new authority boundary solely by reading them.

## Validation and limits

Local validation passed: 86 Python tests discovered (five platform/schema skips on Windows), all three generated-schema contract tests and the isolated signed-out stdio smoke against Codex 0.177.1, 12 frontend logic tests, three emitted-bundle tests, TypeScript checks, packaging and a zero-advisory dependency scan. Linux-specific tests are run by the added Linux CI job. The audit/fix used synthetic credentials and fixtures; no real-account attack was attempted and no test prompt was sent to production chats.

The audit was performed by one reviewer. It does not audit all upstream Decky Loader, Steam, SteamOS, OpenAI or VPN implementations, prove the absence of every vulnerability, or rescan an installed Deck with the new package. The hardware-backed-key limitation remains documented in [SECURITY.md](../SECURITY.md). The historical v0.2.1 release is unchanged; future registry badges depend on which release/hash the registry scans and its policy. A zero local dependency result does not itself remove a historical registry warning.

The immutable source-audit report covers the baseline revision; this document records remediation and build evidence for the security branch. Reproduction fixtures and regression tests live under `tests/`; deployment archives and downloaded audit material remain ignored development artifacts.
