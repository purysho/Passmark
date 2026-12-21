# Passmark

[![CI](https://github.com/purysho/Passmark/actions/workflows/ci.yml/badge.svg)](https://github.com/purysho/Passmark/actions/workflows/ci.yml)
[![Pages](https://github.com/purysho/Passmark/actions/workflows/pages.yml/badge.svg)](https://purysho.github.io/Passmark/)
![Version](https://img.shields.io/badge/version-0.0.7-6c4cf1)
![Unit tests](https://img.shields.io/badge/unit%20tests-63%2F63-14632f)
![Browser e2e](https://img.shields.io/badge/browser%20e2e-8%2F8%20(Chromium)-14632f)
![Licence](https://img.shields.io/badge/licence-MIT--NC%20(non--commercial)-555)

**Teacher-first automation for your own n8n.** Fifteen importable workflows that do the sorting, validating and drafting — and stop for a human before anything consequential. Drafts only, dry-run by default, synthetic fixtures, en-GB + zh-CN docs.

![Passmark home page: “Passmark does the sorting. You keep the judgement.”](docs/assets/site-home.png)

> ▶ **Try it now (no install):** open `lab.html` — R05 → R06 → R04 live in the browser.
>
> **Status:** preview build v0.0.7 — *e2e, screenshots and the teacher walkthrough*. New in this drop: a Playwright browser e2e suite (`tests/e2e/run.mjs`, 8 checks, test-only harness pinned in `tests/e2e/harness.json`; the toolkit still has **zero npm packages**), a CI `e2e` job that serves `public/` under `/Passmark/` exactly like GitHub Pages, README badges and screenshots captured from that real run, and the bilingual teacher walkthrough ([docs/en/walkthrough.md](docs/en/walkthrough.md) · [docs/zh-CN/walkthrough.md](docs/zh-CN/walkthrough.md)) for gate G5. The e2e run also caught and fixed three real phone-width layout overflows on the Pages site and an inaccurate R07 sentence in the workflow lab. Tests **63/63** unit + **8/8** browser e2e. **G1/G3 are owner-reported PASS (21 Dec 2026)**; G5 Part B (clean install) and the teacher session, and the CI `e2e` job itself, are owner-run — the walkthrough has the script and the evidence table. Download buttons go live only after the first `v*` tag publishes the Release — 404s before that are by design (Shipping Playbook §1).

## Screenshots

Captured from the built site served under `/Passmark/` by `npm run test:e2e -- --shots docs/assets` (no mock-ups).

| Home (1280 px) | Phone (390 px) | Workflow lab — R13 |
|---|---|---|
| ![Home page hero and navigation](docs/assets/site-home.png) | ![Home page at phone width](docs/assets/site-mobile.png) | ![Workflow lab showing the R13 feedback collector result](docs/assets/site-workflows-lab.png) |

![R05 → R06 → R04 lab: 3/5 valid, +10 percentage points, two parent drafts marked NOT SENT](docs/assets/site-lab.png)

## Catalogue
R01 Resource organiser · R02 Lesson preparation · R03 Weekly digest · **R04 Parent communication** · **R05 Assessment validator** · **R06 Progress reporter** · R07 Substitute pack · R08 Assignment tracker · R09 Resource backup · R10 Curriculum tracker · R11 Resource distributor · R12 Weekly preparation · R13 Feedback collector · R14 Calendar sync · R15 Workload reporter

First slice: **R05 → R06 → R04** (lab: `lab.html`). All fifteen workflows have pure, tested logic (R01–R03, R07, R12 in `shared/code/workflows.mjs`; R08–R11, R13–R15 in `shared/code/ops.mjs`; R04–R06 in `shared/code/core.mjs`) with fixtures and unit tests — try 12 of them in `lab-workflows.html`. R05 rejects blank IDs, non-finite/out-of-range scores, duplicate keys. R06: 8/10 → 9/10 = **+10 percentage points** (not relative %), same-assessment only. R04 drafts from approved observations; **no send connector**.

## Quick start
```bash
npm ci && npm test && npm run validate && npm run smoke   # gates that run today (63 unit tests)
npm run secret-scan && npm run audit:deps -- --check      # G0: no credential-like material, inventory in sync
npm run test:e2e                                          # browser e2e (needs the test-only Playwright harness — see below)
cp deploy/env.example deploy/.env                         # then edit: DB_PASSWORD, N8N_ENCRYPTION_KEY
cd deploy && docker compose up -d --build                 # digest-pinned, loopback-only demo (deploy/README.md)
npm run package                                           # Passmark-v0.0.7.zip + checksums
```
The browser e2e is optional for local work and never adds a project dependency. Playwright is pinned in `tests/e2e/harness.json` and installed transiently:
```bash
PW=$(node -p "require('./tests/e2e/harness.json').playwright")
npm install --no-save --package-lock=false "playwright@$PW" && npx playwright install --with-deps chromium
npm run test:e2e                       # add: -- --shots docs/assets   to refresh the README screenshots
```

Import any `workflows/Rxx/export.json` — arrives inactive. Gated workflows (R01, R02, R03, R06, R07, R09, R10, R11, R14) pause at **Wait for approval (resume webhook)**; resume with `{approve, actor, runId, payloadHash, expiresAt}` or the run ends `rejected`. Report/draft workflows end at **Build result (no approval needed)**. Passmark ships no external effect connector. Guides: [docs/en/quickstart.md](docs/en/quickstart.md) · [快速开始](docs/zh-CN/quickstart.md) · [n8n runbook](docs/en/n8n-runbook.md) · [n8n 运行手册](docs/zh-CN/n8n-runbook.md) · [teacher walkthrough (G5)](docs/en/walkthrough.md) / [教师走查](docs/zh-CN/walkthrough.md) · [deploy/README.md](deploy/README.md) · [threat model](docs/en/threat-model.md) · [recovery runbook](docs/en/recovery.md) / [恢复手册](docs/zh-CN/recovery.md)

## Layout
`workflows/R01…R15/` (export, schemas, fixture, expected, manifest, README) · `shared/{schemas,code,error-workflow.json}` · `fixtures/` · `tests/unit/` (63 tests) · `tests/e2e/` (`run.mjs`, `harness.json`) · `scripts/{validate,smoke,package,generate-catalogue,n8n-code,secret-scan,deps-inventory}.mjs` · `deploy/` (`compose.yaml`, `env.example`, `migrations/001_passmark_runs.sql`, `mock-receiver/`, `README.md`) · `docs/{en,zh-CN,assets}` · SECURITY.md, `docs/en/threat-model.md`, `docs/dependency-inventory.md`, THIRD_PARTY_NOTICES.md, HANDOFF.md, CHANGELOG.md

## Licence honesty
Passmark workflows/code: **MIT-NC** — the MIT licence with a non-commercial restriction ([LICENSE](LICENSE); owner sign-off 21 Dec 2026). It is a custom, source-available licence, not OSI open source: free for non-commercial use (schools and teachers included), commercial use needs a separate written licence. Copies published up to v0.0.7 remain under MIT. The G0 dependency/licence inventory (`docs/dependency-inventory.md`) records every built-in module and pinned image — zero npm packages, plus the Playwright test harness (Apache-2.0, test-only, never shipped). **n8n is under the Sustainable Use License** — Passmark ships workflow JSON and install instructions, never n8n binaries. The demo compose references upstream images pinned by digest; it does not redistribute them. No blanket data-compliance claim; get institutional legal review before real pupil data.

## Release
`docs/release.md`: tag `v0.0.7` (== package.json) publishes `Passmark-v0.0.7.zip`; manual dispatch builds artefacts only. Gate status and what remains owner-run: [HANDOFF.md](HANDOFF.md).
