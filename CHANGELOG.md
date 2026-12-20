# Changelog

## 0.0.2 — 2026-12-20
- GitHub Pages deployment (`pages.yml`) for `public/` + `scripts/check-site.mjs` subpath/reference guard (`npm run check:site`).
- Version-driven release artefacts (`Passmark-v<version>.zip`); release workflow uploads the ZIP as a workflow artefact; no hardcoded version in workflows.
- `ROADMAP.md`; release archive now includes `public/` and `ROADMAP.md`; `package-lock.json` (zero deps) so `npm ci` works.

## 0.0.1 — 2026-12-20
- Initial public push: 15 workflow directories (generated), R05→R06→R04 pure core + 9 unit tests + smoke, validate/package scripts, Docker loopback demo, bilingual quickstarts, CI + tag-only release workflow.

## 1.0.0-preview (superseded by 0.0.x preview versioning)
- First workspace build, renamed from Relay to Passmark.
