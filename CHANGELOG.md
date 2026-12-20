# Changelog

## 0.0.4 — 2026-12-20
- **Implemented logic** (pure, tested, `shared/code/ops.mjs`): R08 assignment tracker (join by stable ID only, unmatched aliases listed, duplicates/malformed rows reported, no penalties), R09 resource backup (versioned destination, checksum validation, path-traversal skip, collision conflicts, even restore sample, never deletes source), R10 curriculum tracker (explicit objective-ID mapping, coverage %, unknown/no-objective lessons → review queue), R11 resource distributor (staged packages, SHA-256 `payloadHash` over sorted audience+files, approval required, nothing delivered, empty audience/missing resources blocked), R13 feedback collector (real SHA-256 + HMAC-SHA256 over canonical JSON, replay window, duplicate id, rate limit, field allowlist, size cap, redaction, aggregated output only, `containsRawMessages: false`), R14 calendar sync (preview creates/updates/unchanged, revision conflicts `REMOTE_NEWER_REVISION` / `SAME_REVISION_DIFFERENT_CONTENT` / `MISSING_REVISION` / `UNKNOWN_EVENT_ID` / duplicate id, `writesPerformed: 0`, deletions ignored unless explicitly allowed + confirmed + revision match), R15 workload reporter (weekly/category aggregates, repeatable-work estimate, staff identifiers never in output, `individualRanking: false`).
- 17 new unit tests in `tests/unit/ops.test.js` (incl. published SHA-256/HMAC vectors) — **42/42 pass**; `npm run smoke` now asserts **15/15** workflows against `fixtures/expected/*`.
- `public/lab-workflows.html` now runs all 10 logic-built workflows (R08–R11, R13–R15 added); `check-site` now sync-guards `public/ops.mjs` too.
- Fixtures/expected regenerated for the seven new workflows; manifests carry `logic: shared/code/ops.mjs#<fn>` + `g2FixtureTested: true`.

## 0.0.3 — 2026-12-20
- **Implemented logic** (pure, tested, `shared/code/workflows.mjs`): R01 resource organiser (sanitise, dedupe by sha256/name+size, collision-safe move plan, undo manifest, traversal skipped), R02 lesson preparation (grade/unit match, missing listed never invented, copy-only), R03 weekly digest (factual Markdown DRAFT, period filter), R07 substitute pack (sensitive notes excluded unless explicitly authorised; counts only), R12 weekly preparation (IANA/DST-aware deadlines, local formatting, duplicate prevention, dependency order with cycles/unknowns reported).
- 16 new unit tests (fixture classes: normal, empty, malformed, duplicate, failure) — **25/25 pass**; new `npm run smoke` asserts all 8 implemented workflows against `fixtures/expected/*` semantically.
- New `public/lab-workflows.html` browser lab for the five workflows; `check-site` now also asserts `public/workflows.mjs` matches the tested source.
- Fixtures/expected regenerated for R01/R02/R03/R07/R12; manifests carry `logic` + `g2FixtureTested`, version follows `package.json`.

## 0.0.2 — 2026-12-20
- GitHub Pages deployment (`pages.yml`) + `scripts/check-site.mjs` subpath guard; version-driven release artefacts; `ROADMAP.md`; `package-lock.json`.

## 0.0.1 — 2026-12-20
- Initial public push: 15 workflow directories, R05→R06→R04 core + tests, validate/package scripts, Docker loopback demo, bilingual quickstarts, CI + tag-only release workflow.

## 1.0.0-preview (superseded)
- First workspace build (renamed Relay → Passmark).
