# HANDOFF — Passmark v0.0.4

## Checkpoint
- Repo: `purysho/Passmark` — v0.0.1–v0.0.3 pushed and CI/Pages green (owner-confirmed). This drop is **v0.0.4** (`Passmark-source-v0.0.4.zip`); owner extracts, commits, pushes, tags.
- Version: `package.json` = 0.0.4; manifests/artefacts follow it.
- Commands run this session (disposable Linux job): `generate-catalogue` ✓ · `typecheck` ✓ · `npm test` ✓ **42/42** · `check:site` ✓ (11 files) · `validate` ✓ · `smoke` ✓ **15 workflows** · `package` ✓ → source ZIP assertions.

## What changed in v0.0.4
- `shared/code/ops.mjs` — pure, dependency-free logic + crypto primitives:
  - **SHA-256 / HMAC-SHA256** (`sha256Hex`, `hmacSha256Hex`, `canonicalJson`, `constantTimeEqual`) — verified against published vectors in unit tests.
  - **R08** `assignmentTracker`: joins only by stable `student_id`; alias-like submissions go to `unmatchedSubmissions`; duplicate roster/submission rows and missing IDs reported; no penalties, no messages.
  - **R09** `planBackup`: copies into a new versioned destination, validates sha256 hex, skips path traversal, flags same-destination/different-checksum conflicts, even restore sample, `noSourceDeletion: true`.
  - **R10** `curriculumTracker`: maps lessons to explicit objective IDs (case-insensitive), coverage %; unknown objectives and lessons without objectives go to `reviewQueue`.
  - **R11** `stageDistribution`: stages packages with `payloadHash` = SHA-256 over sorted audience + files; `delivered: false`, `requiresApproval: true`; blocks `EMPTY_AUDIENCE` / `MISSING_RESOURCES`; empty input rejected.
  - **R13** `collectFeedback`: HMAC signature over canonical body, replay window, duplicate request id, rate limit, field allowlist, size cap, email/phone redaction; output is aggregate-only (`containsRawMessages: false`).
  - **R14** `calendarPreview`: creates/updates/unchanged preview, conflict detection (`REMOTE_NEWER_REVISION`, `SAME_REVISION_DIFFERENT_CONTENT`, `MISSING_REVISION`, `UNKNOWN_EVENT_ID`, `DUPLICATE_EVENT_ID_IN_REQUEST`), `payloadHash`, `writesPerformed: 0`; deletions ignored unless `allowDeletes` + `confirmDelete: true` + revision match.
  - **R15** `workloadReport`: weekly/category aggregates, repeatable-work estimate; staff ids/names never in output; `privacy.individualRanking: false`.
- Tests: `tests/unit/ops.test.js` (+17, fixture classes: normal, empty, malformed, duplicate, failure) → **42/42**.
- Fixtures/expected regenerated for R08–R11, R13–R15; `scripts/smoke.mjs` now asserts all **15** workflows semantically against `fixtures/expected`.
- `public/lab-workflows.html` extended to all 10 logic-built workflows; `check-site` sync-guards `public/ops.mjs` as well.
- Manifests: `logic: shared/code/ops.mjs#<fn>` + `g2FixtureTested: true` for R08–R11, R13–R15; `version` follows `package.json`.

## Gates (technical doc §7)
| Gate | State |
|---|---|
| G0 licences/secrets/threat model | PARTIAL — docs in place; SPDX inventory + secret scan planned v0.0.6 |
| G1 import inactive into clean pinned n8n | PENDING — needs real instance (v0.0.5) |
| G2 fixtures per workflow | **15/15 at logic level** — normal/empty/malformed/duplicate/failure; n8n export nodes still scaffolds until v0.0.5 |
| G3 error/retry/timeout/approval/schedule runtime | PENDING (v0.0.5) |
| G4 security cases | PARTIAL — CSV formula guard, traversal/filename guards, sensitive-note exclusion, dependency-cycle warnings, webhook signature/replay/rate-limit/redaction checks at logic level |
| G5 clean install + teacher walkthrough | PENDING (v0.0.7) |
| G6 release archive/checksums/catalogue | PARTIAL — Playwright e2e pending (v0.0.7) |

## Honest limits
- Logic is tested in Node/browser; n8n exports are still scaffolds (Code-node stubs) until v0.0.5 — do not claim n8n-verified behaviour.
- R13 crypto is implemented in plain JS (no WebCrypto/Node crypto dependency) and checked against published vectors; it is not a constant-time-hardened production crypto library.
- R03 draft is copied from supplied notes only; no inference, no AI.
- Docker image digests still TODO.

## Next action (owner)
1. Extract `Passmark-source-v0.0.4.zip` over local repo → commit → push `main`; confirm CI + Pages green (Workflow lab at `/Passmark/lab-workflows.html`).
2. Optional: tag `v0.0.4` to publish the Release artefact.
3. Next drop v0.0.5: real n8n wiring (Code nodes inline from `shared/code/`), Wait-node approval bound to payload hash, idempotency table, Docker digests → G1 + G3 evidence.
