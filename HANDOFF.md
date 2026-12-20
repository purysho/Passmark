# HANDOFF — Passmark v0.0.3

## Checkpoint
- Repo: `purysho/Passmark` — v0.0.1 and v0.0.2 pushed and CI/Pages green (owner-confirmed). This drop is **v0.0.3** (`Passmark-source-v0.0.3.zip`); owner extracts, commits, pushes, tags.
- Version: `package.json` = 0.0.3; manifests/artefacts follow it.
- Commands run this session (disposable Linux job): `generate-catalogue` ✓ · `typecheck` ✓ · `npm test` ✓ **25/25** · `check:site` ✓ · `validate` ✓ · `smoke` ✓ **8 workflows** · `package` ✓ → source ZIP assertions.

## What changed in v0.0.3
- `shared/code/workflows.mjs` — pure, dependency-free logic for five more workflows:
  - **R01** `organiseResources`: Unicode-safe name sanitising, taxonomy categories with fallback, duplicate detection (sha256, else name+size; duplicates left in place), collision-safe `(2)` renaming, traversal skipped, dry-run plan + reverse `undoManifest`.
  - **R02** `prepareLessons`: grade/unit match by id or title, mismatches and absent items go to `missing` (never fabricated), auto-match when no `required` list, copy-only.
  - **R03** `weeklyDigest`: factual Markdown **DRAFT** grouped by class, period filter, malformed rows warned, follow-ups counted.
  - **R07** `substitutePack`: copy-only file list, missing resources listed, sensitive notes **excluded by default** (only counts reported); included only with explicit `authoriseSensitive`.
  - **R12** `weeklyChecklist`: IANA timezone with DST (`zonedToUtc`, `tzOffsetMinutes`), local due formatting, overdue/window flags, duplicate-prevention by id (or title+due), dependency topological order with `UNKNOWN_DEPENDENCY`/`DEPENDENCY_CYCLE` warnings.
- Tests: `tests/unit/workflows.test.js` (+16) covering normal, empty, malformed, duplicate and failure cases per workflow.
- Fixtures/expected regenerated for R01/R02/R03/R07/R12; `scripts/smoke.mjs` now asserts all 8 implemented workflows semantically against `fixtures/expected`.
- New `public/lab-workflows.html` (dropdown of the 5 workflows, editable fixture JSON, R07 authorise checkbox); `check-site` now guards `public/workflows.mjs` sync too.
- Manifests: `logic: shared/code/workflows.mjs#<fn>` and `g2FixtureTested: true` for the 8; `version` follows `package.json`.

## Gates (technical doc §7)
| Gate | State |
|---|---|
| G0 licences/secrets/threat model | PARTIAL — docs in place; SPDX inventory + secret scan planned v0.0.6 |
| G1 import inactive into clean pinned n8n | PENDING — needs real instance (v0.0.5) |
| G2 fixtures per workflow | **8/15 at logic level** (R01–R07, R12) — normal/empty/malformed/duplicate/failure; remaining 7 are scaffolds (v0.0.4) |
| G3 error/retry/timeout/approval/schedule runtime | PENDING (v0.0.5) |
| G4 security cases | PARTIAL — CSV formula guard, traversal/filename guards, sensitive-note exclusion, dependency-cycle warnings |
| G5 clean install + teacher walkthrough | PENDING (v0.0.7) |
| G6 release archive/checksums/catalogue | PARTIAL — Playwright e2e pending (v0.0.7) |

## Honest limits
- Logic is tested in Node/browser; n8n exports are still scaffolds (Code-node stubs) until v0.0.5 — do not claim n8n-verified behaviour.
- R03 draft is copied from supplied notes only; no inference, no AI.
- Docker image digests still TODO.

## Next action (owner)
1. Extract `Passmark-source-v0.0.3.zip` over local repo → commit → push `main`; confirm CI + Pages green (Workflow lab at `/Passmark/lab-workflows.html`).
2. Optional: tag `v0.0.3` to publish the Release artefact.
3. Next drop v0.0.4: R08–R11, R13–R15 logic + tests (G2 15/15).
