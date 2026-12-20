# HANDOFF — Passmark v0.0.2

## Checkpoint
- Repo: `purysho/Passmark`, `main` has v0.0.1 pushed by owner. This drop is **v0.0.2** (`Passmark-source-v0.0.2.zip`). Do not tag/publish from the workspace; owner tags.
- Version: `package.json` = 0.0.2. Release artefacts are named from `package.json` (`Passmark-v<version>.zip`) — no hardcoded version left in ci.yml / release.yml.
- Commands run this session (disposable Linux job): `generate-catalogue` ✓ · `typecheck` ✓ · `check:site` ✓ · `npm test` ✓ 9/9 · `validate` ✓ · `smoke` ✓ · `package` ✓ → source ZIP assertions.
- Roadmap: see `ROADMAP.md` (v0.0.3 → v0.0.7 → v1.0.0).

## What changed in v0.0.2
- `.github/workflows/pages.yml`: publishes `public/` via `actions/deploy-pages` on push to `main` (and manual dispatch). **Owner once:** repo Settings → Pages → Source = **GitHub Actions**. Site URL: `https://purysho.github.io/Passmark/` (lab: `/Passmark/lab.html`).
- `scripts/check-site.mjs` (`npm run check:site`): fails CI if any local `href`/`src`/import is root-absolute (breaks on the `/Passmark/` project subpath) or missing; also asserts `public/core.mjs` is identical to `shared/code/core.mjs`.
- `package.mjs` now also ships `public/` and `ROADMAP.md`; CI + release workflows read the version from `package.json` and upload the built ZIP as a workflow artefact on every run.
- `package-lock.json` committed (zero dependencies) so `npm ci` works.

## Gates (technical doc §7)
| Gate | State |
|---|---|
| G0 licences/secrets/threat model | PARTIAL — SECURITY.md, THIRD_PARTY_NOTICES.md; SPDX inventory + secret scan still to add (v0.0.6) |
| G1 import inactive into clean pinned n8n | PENDING — needs a real instance run |
| G2 fixtures per workflow | PARTIAL — R04/R05/R06 logic tested; other 12 are scaffolds (v0.0.3/v0.0.4) |
| G3 error/retry/timeout/approval/schedule runtime | PENDING (v0.0.5) |
| G4 security cases | PARTIAL — CSV formula guard, traversal, filename guards unit-tested |
| G5 clean install + teacher walkthrough | PENDING (v0.0.7) |
| G6 release archive/checksums/catalogue | PARTIAL — package + SHA256SUMS + archive assertions working; Playwright e2e pending (v0.0.7) |

## Honest limits (unchanged)
- Exports are structurally validated, **not yet imported into real n8n**.
- 12/15 workflow transforms are Code-node stubs.
- Docker images are version-pinned, **digests still TODO**.
- Pages site is static ES modules; no Playwright e2e yet — `check:site` is the current guard.

## Next action (owner)
1. Extract `Passmark-source-v0.0.2.zip` over local repo, commit, push `main` (GitHub Desktop).
2. Settings → Pages → Source: **GitHub Actions**; after the Pages run, open `https://purysho.github.io/Passmark/` and the Lab.
3. Check CI + Pages runs are green; paste any failure log.
4. Then work `ROADMAP.md` v0.0.3 (R01–R03/R07/R12 logic) — or tag `v0.0.2` if you want the Release artefact published.
