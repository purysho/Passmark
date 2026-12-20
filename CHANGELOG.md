# Changelog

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
