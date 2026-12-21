# HANDOFF — Passmark v0.0.7

## Checkpoint
- Repo: `purysho/Passmark` — v0.0.1–v0.0.6 pushed and CI/Pages green (owner-confirmed). This drop is **v0.0.7** ("Browser e2e, README screenshots, teacher walkthrough", `Passmark-source-v0.0.7.zip`); owner extracts over the local repo, commits, pushes `main`, CI is the authority.
- Version: `package.json` = `package-lock.json` = 0.0.7; workflows, manifests, fixtures and generated exports regenerated at 0.0.7.
- Commands run by this build (disposable Linux job, Node 24, no Docker): `generate` ✓ (15 workflows) · `typecheck` ✓ · `npm test` ✓ **63/63** · `npm run test:e2e` ✓ **8/8** (Playwright 1.66.1, headless Chromium, site served under `/Passmark/`) · `secret-scan` ✓ (198 files, 0 findings) · `audit:deps -- --check` ✓ (inventory matches) · `check:site` ✓ (11 files, subpath-safe) · `validate` ✓ · `smoke` ✓ (15/15 workflows) · `package` ✓ → `Passmark-v0.0.7.zip` + `Passmark-source-v0.0.7.zip`, both checked by archive assertions.
- **Not run by this build:** Docker / live n8n (not available in this workspace) and the GitHub-hosted CI `e2e` job. Gates G1 and G3 are recorded below as **owner-reported PASS on 21 Dec 2026** — keep any dated evidence rows, `n8n --version` output and deviations the owner recorded, and do not overwrite them when merging.

## What changed in v0.0.7
- **Playwright e2e (new, test-only):** `tests/e2e/run.mjs` + `tests/e2e/harness.json`, run with `npm run test:e2e`. It starts a built-in `node:http` static server for `public/` under the `/Passmark/` prefix (same shape as the GitHub Pages project site) and runs 8 checks in headless Chromium:
  1. home render — title, hero heading, 15 workflow cards, ≥6 FAQ items, footer brand, nav links, hero artwork, versioned status copy (`Passmark-v0.0.7.zip`, `Preview build v0.0.7`, `Tag v0.0.7`) and relative-only links;
  2. hero CTA scrolls to the catalogue, primary CTA opens `lab.html`, the back link returns;
  3. lab happy path — `R05 result: 3/5 valid, 2 row(s) flagged`, `SCORE_OUT_OF_RANGE` + `BLANK_ID`, R06 `+10 percentage points`, `R04 drafts (2) — NOT SENT`, `SYN-099` excluded as `not approved — excluded` with its observation text never shown, source CSV unmutated;
  4. zh-CN locale — `尊敬的家长：`, `此致`, `班主任`, `百分点`, and no English draft text;
  5. workflow lab — all 12 lab workflows (R01, R02, R03, R07, R12, R08, R09, R10, R11, R13, R14, R15) run on their fixtures, heading `Result — <id>`, parseable JSON, sensitive-notes checkbox visible only for R07;
  6. R13 — 1 accepted, 2 rejected (one `UNAUTHENTICATED`), `containsRawMessages === false`, ≥2 redactions, no leak of the synthetic email, phone number, message text or alias;
  7. R07 — excluded by default (`sensitiveIncluded: false`, count only, note text absent) and included only after explicit authorisation (`sensitiveIncluded: true`, still `copyOnly: true`);
  8. phone 390×844 — menu toggle (`aria-expanded`, `data-open`, Escape), both labs run, no horizontal overflow on home, lab and workflow lab.
  Every check also fails on any console error, uncaught page error, failed request, HTTP ≥ 400, external request, or request outside `/Passmark/`.
- **Harness stays out of the project:** Playwright 1.66.1 (Apache-2.0) is pinned in `tests/e2e/harness.json`, installed transiently with `npm install --no-save --package-lock=false`, and is not in `package.json`, `package-lock.json` or any archive. `scripts/deps-inventory.mjs` now allows `playwright` only inside `tests/e2e/` and lists it in a separate "Test-only browser harness" section of `docs/dependency-inventory.md`; runtime dependencies remain **none (0)**.
- **CI (`.github/workflows/ci.yml`):** new `e2e` job (checkout, Node 20, install pinned harness, `npx playwright install --with-deps chromium`, `npm run test:e2e`, then `git diff --exit-code -- package.json package-lock.json`). The `gate` job's archive assertion now also requires `docs/en/walkthrough.md`, `docs/zh-CN/walkthrough.md`, the four screenshots and the two `tests/e2e/` files.
- **Screenshots:** `npm run test:e2e -- --shots docs/assets` captures `site-home.png`, `site-lab.png` (full page), `site-workflows-lab.png` (R13 result in view) and `site-mobile.png` with animations disabled, from the real site under `/Passmark/`. README embeds all four and adds badges for CI, Pages, version, unit tests, browser e2e and licence.
- **Teacher walkthrough (G5, new):** `docs/en/walkthrough.md` and `docs/zh-CN/walkthrough.md` — Part A browser walkthrough (what the e2e suite automates, plus how to run it), Part B clean install on your own n8n (owner-run; refers to `deploy/README.md`), Part C teacher session script + evidence table to paste into this file; synthetic data only.
- **Fixes the e2e run forced:**
  - `public/styles.css`: the poster hero's picture row (`.parade`) now wraps and shrinks at ≤ 600 px instead of widening the home page to 780 px; nowrap status/price values (`.rows dd`) wrap; footer link columns stack (`.foot-cols`). Home, lab and workflow lab are now ≤ 390 px wide on a 390 px viewport.
  - `public/lab.html` + `public/lab-workflows.html`: long inline `code` tokens break (`overflow-wrap: anywhere`).
  - `public/lab-workflows.html`: the R07 guarantee now matches `substitutePack` — notes are excluded by default (count only) and included for the teacher's pack only when the explicit authorisation box is ticked (`sensitiveIncluded: true`), still copy-only.
- **`scripts/validate.mjs` additions:** requires the e2e files, both walkthroughs and four real PNG screenshots (magic bytes + non-trivial size); checks the harness pin (`x.y.z`) and licence (`Apache-2.0`); requires `test:e2e` and `typecheck` to cover `tests/e2e/run.mjs`; requires `README.md` to embed `docs/assets/site-home.png`, show the CI badge and mention the current version; requires `public/content.js` to name `Passmark-v0.0.7.zip`.
- **Docs/copy refreshed to 0.0.7:** `README.md` (badges, screenshots, status, quick start incl. optional harness install, layout, release), `CHANGELOG.md`, `ROADMAP.md` (v0.0.7 as this drop, v1.0.0 next), `public/content.js` (v0.0.7 status rows, e2e/testing FAQ, walkthrough links), en + zh-CN quickstarts, `deploy/README.md` (v0.0.7, expected `version: "0.0.7"`), `SECURITY.md`, `THIRD_PARTY_NOTICES.md`, `docs/en/threat-model.md` (harness in the supply-chain row), `docs/dependency-inventory.md` (regenerated).

## Gates (technical doc §7)
| Gate | State |
|---|---|
| G0 licences / secrets / threat model | **EVIDENCED (v0.0.6, refreshed v0.0.7)** — `docs/dependency-inventory.md` generated + checked in CI (`audit:deps -- --check`); zero npm packages; Playwright 1.66.1 listed as a test-only harness only; `npm run secret-scan` clean over 198 files; `docs/en/threat-model.md`. Proposed MIT on Passmark-authored code remains subject to owner sign-off; n8n Sustainable Use License unchanged. |
| G1 import inactive into clean pinned n8n | **PASS — owner-reported 21 Dec 2026** (from the v0.0.5 runbook run; not re-run by this build). Keep the owner's dated evidence row (`n8n --version`, deviations) when merging. |
| G2 fixtures per workflow | **15/15** — `smoke` ✓; logic + fixtures + unit tests; generated Code-node JavaScript executed by `tests/unit/n8n-code.test.js`; regenerated at 0.0.7. |
| G3 error / retry / timeout / approval / schedule runtime | **PASS — owner-reported 21 Dec 2026** (from the v0.0.5 runbook run; not re-run by this build). Retention config verified by `validate` + `audit` only; the live pruning check (`deploy/README.md` §7b) has not been run — append the owner's result when available. |
| G4 security cases | **EXPANDED (v0.0.6)** — traversal, malicious CSV/prototype pollution, unauthorised R13 webhook, oversized payload, SSRF (`checkOutboundUrl`), credential redaction, ambiguous-timeout reconciliation: all in `tests/unit/security.test.js`, passing. Residual limits: SSRF check is lexical (no DNS); R13 rate-limit/replay state is per execution. |
| G5 clean install + teacher walkthrough | **PARTIAL (v0.0.7)** — Part A browser walkthrough **automated** by `npm run test:e2e` (8/8); **Part B clean install and Part C teacher session are owner-run** using `docs/en/walkthrough.md` (evidence table at the end); backup/restore rehearsal still to record. |
| G6 release archive / checksums / catalogue / e2e | **EVIDENCED in the build sandbox (v0.0.7)** — browser e2e **8/8** (headless Chromium); `npm run package` ✓ (`Passmark-v0.0.7.zip` + `SHA256SUMS.txt`); source ZIP assertions ✓; catalogue regenerated. **Owner-run:** the GitHub CI `e2e` job has not been exercised yet — confirm it is green after pushing `main` and add a dated row. |

## Honest limits
- **The e2e run used a local browser setup, not the CI runner.** In this workspace Chromium needed system libraries fetched from Debian packages into a temp folder (`LD_LIBRARY_PATH`); the CI job relies on `npx playwright install --with-deps chromium` on `ubuntu-latest`. The suite code is the same, but the CI `e2e` job is unverified until the owner pushes.
- **Browser coverage is Chromium only**, at 1280×800 and 390×844 (plus one full-page capture). Safari/iOS, Firefox, tablet widths and zoom levels are not tested.
- **The e2e suite tests the browser site and the pure logic copied into the labs** (`public/core.mjs`, `workflows.mjs`, `ops.mjs`, kept byte-identical to `shared/code/` by `check:site`). It does not run n8n; G1/G3 remain owner-reported from the v0.0.5 run.
- **Screenshots are generated by Playwright** with animations disabled; fonts fall back to the runner's system fonts, so glyphs can differ slightly from your desktop.
- **No Docker or n8n in this workspace.** Exports changed only by the regenerated 0.0.7 version strings and any code bundle refresh; node topology, approval binding and R13 behaviour are unchanged, so v0.0.5 runtime evidence still applies by reasoning, not by re-test.
- **Security helpers remain unwired** (`checkOutboundUrl`, `redactSecrets`, `planRetry`, `reconcileOutcome` are for a connector you attach); the exports still ship no external effect connector.
- **Secret scan and redaction are pattern-based**, and **R13 limits are per execution** — unchanged from v0.0.6.
- **Dependency inventory covers what Passmark ships or pins**, not n8n or upstream images; image digests are unchanged from v0.0.5.
- **G5 is not complete** until an owner records Part B and a teacher session in this file.

## Next action (owner)
1. Extract `Passmark-source-v0.0.7.zip` over the local repo → commit → push `main`; confirm the `gate` job and the new `e2e` job are green and Pages is updated.
2. Run the walkthrough: Part A yourself (`npm run test:e2e` or by hand), Part B on your n8n, Part C with a teacher; paste the evidence rows into `HANDOFF.md` (keep your dated G1/G3 rows).
3. Optional: tag `v0.0.7` — the Release workflow only publishes when the tag equals `package.json` (0.0.7); `workflow_dispatch` builds artefacts without publishing.
4. Next drop **v1.0.0**: close the remaining owner-run evidence (G5 rows, backup/restore rehearsal, live retention check §7b, green CI e2e), confirm the MIT sign-off, then tag `v1.0.0` to publish the Release and light up the download buttons.
