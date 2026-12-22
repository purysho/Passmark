# Passmark

[![CI](https://github.com/purysho/Passmark/actions/workflows/ci.yml/badge.svg)](https://github.com/purysho/Passmark/actions/workflows/ci.yml)
[![Pages](https://github.com/purysho/Passmark/actions/workflows/pages.yml/badge.svg)](https://purysho.github.io/Passmark/)
![Version](https://img.shields.io/badge/version-1.0.0-6c4cf1)
![Unit tests](https://img.shields.io/badge/unit%20tests-63%2F63-14632f)
![Browser e2e](https://img.shields.io/badge/browser%20e2e-8%2F8%20(Chromium)-14632f)
![Licence](https://img.shields.io/badge/licence-MIT--NC%20(non--commercial)-555)

**Teacher-first automation for your own n8n.** Fifteen importable workflows that do the sorting, validating and drafting — and stop for a human before anything consequential. Drafts only, dry-run by default, synthetic fixtures, en-GB + zh-CN docs.

[![Download for Windows](https://img.shields.io/badge/Download%20for%20Windows-%E2%96%BC-0067c0?style=for-the-badge)](https://github.com/purysho/Passmark/releases/latest/download/Passmark-Windows.zip)
[![Download for macOS](https://img.shields.io/badge/Download%20for%20macOS-%E2%96%BC-2f2f2f?style=for-the-badge&logo=apple)](https://github.com/purysho/Passmark/releases/latest/download/Passmark-macOS.tar.gz)
[![Download for Linux](https://img.shields.io/badge/Download%20for%20Linux-%E2%96%BC-fcc624?style=for-the-badge&logo=linux&logoColor=black)](https://github.com/purysho/Passmark/releases/latest/download/Passmark-Linux.tar.gz)

> **Release status: pending.** Download links above return 404 until the first `v1.0.0` tag publishes a Release — this is by design (release first, buttons second). Checksums for every asset, including `Passmark-v1.0.0.zip`, are in `SHA256SUMS.txt` on the Release. Full contract: [docs/release.md](docs/release.md).

> ▶ **Try it now (no install):** open `lab.html` — R05 → R06 → R04 live in the browser.

> **Status:** release build **v1.0.0** — *one-click bundles*. New in this drop: OS bundles for Windows (`Passmark-Windows.zip`), macOS (`Passmark-macOS.tar.gz`) and Linux (`Passmark-Linux.tar.gz`), each extracting to a single `Passmark/` folder with a launcher and `START-HERE.txt`; the release-level `SHA256SUMS.txt`; a one-click download card for each OS on the Pages site; and the release workflow now builds, verifies and publishes all five assets. Tests **63/63** unit + **8/8** browser e2e. **G1/G3 are owner-reported PASS (21 Dec 2026)**; G5 Part B (clean install) and the teacher session, the backup/restore rehearsal and the live retention check (§7b) are still owner-run and not yet recorded in [HANDOFF.md](HANDOFF.md) — see the gate table there. Download buttons and links go live only after the `v1.0.0` tag publishes the Release; 404s before that are by design (Shipping Playbook §1).

## One-click bundles

| Your computer | Download asset | After extracting `Passmark/` |
|---|---|---|
| Windows | `Passmark-Windows.zip` | Double-click `Start-Passmark.cmd` |
| macOS | `Passmark-macOS.tar.gz` | Double-click `Start-Passmark.command` (right-click → Open the first time if macOS warns) |
| Linux | `Passmark-Linux.tar.gz` | Run `./start-passmark.sh` in a terminal |

Each launcher needs **Docker Desktop** (Windows/macOS) or **Docker Engine with the Compose v2 plugin** (Linux) already installed and running — Passmark does not bundle Docker or n8n. It only creates `deploy/.env` with fresh random secrets if that file is missing, runs `docker compose up -d --build` inside `deploy/` (digest-pinned images, loopback only) and opens <http://127.0.0.1:5678>. Prefer doing it by hand? [deploy/README.md](deploy/README.md) has the same steps. `Passmark-v1.0.0.zip` is the same toolkit without a launcher, for manual installs.

**First-launch notes (unsigned launchers).** The launchers are short, unsigned scripts — open `START-HERE.txt` or the script itself in a text editor first if you like. Windows SmartScreen / macOS Gatekeeper may warn on first launch; allow it only for downloads from the official `purysho/Passmark` Release. Do not disable system security globally. Nothing is downloaded except the pinned Docker images.

![Passmark home page: “Passmark does the sorting. You keep the judgement.”](docs/assets/site-home.png)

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
                                                          # or run: sh deploy/launchers/init-env.sh  (random secrets, never overwrites)
cd deploy && docker compose up -d --build                 # digest-pinned, loopback-only demo (deploy/README.md)
npm run package && npm run package:os                     # Passmark-v1.0.0.zip + 3 OS bundles + SHA256SUMS.txt
```
The browser e2e is optional for local work and never adds a project dependency. Playwright is pinned in `tests/e2e/harness.json` and installed transiently:
```bash
PW=$(node -p "require('./tests/e2e/harness.json').playwright")
npm install --no-save --package-lock=false "playwright@$PW" && npx playwright install --with-deps chromium
npm run test:e2e                       # add: -- --shots docs/assets   to refresh the README screenshots
```

Import any `workflows/Rxx/export.json` — arrives inactive. Gated workflows (R01, R02, R03, R06, R07, R09, R10, R11, R14) pause at **Wait for approval (resume webhook)**; resume with `{approve, actor, runId, payloadHash, expiresAt}` or the run ends `rejected`. Report/draft workflows end at **Build result (no approval needed)**. Passmark ships no external effect connector. Guides: [docs/en/quickstart.md](docs/en/quickstart.md) · [快速开始](docs/zh-CN/quickstart.md) · [n8n runbook](docs/en/n8n-runbook.md) · [n8n 运行手册](docs/zh-CN/n8n-runbook.md) · [teacher walkthrough (G5)](docs/en/walkthrough.md) / [教师走查](docs/zh-CN/walkthrough.md) · [deploy/README.md](deploy/README.md) · [threat model](docs/en/threat-model.md) · [recovery runbook](docs/en/recovery.md) / [恢复手册](docs/zh-CN/recovery.md)

## Layout
`workflows/R01…R15/` (export, schemas, fixture, expected, manifest, README) · `shared/{schemas,code,error-workflow.json}` · `fixtures/` · `tests/unit/` (63 tests) · `tests/e2e/` (`run.mjs`, `harness.json`) · `scripts/{validate,smoke,package,package-os,generate-catalogue,n8n-code,secret-scan,deps-inventory}.mjs` · `deploy/` (`compose.yaml`, `env.example`, `launchers/{windows,macos,linux,init-env.sh,START-HERE.txt}`, `migrations/001_passmark_runs.sql`, `mock-receiver/`, `README.md`) · `docs/{en,zh-CN,assets}` · SECURITY.md, `docs/en/threat-model.md`, `docs/dependency-inventory.md`, THIRD_PARTY_NOTICES.md, HANDOFF.md, CHANGELOG.md

## Licence honesty
Passmark workflows/code: **MIT-NC** — the MIT licence with a non-commercial restriction ([LICENSE](LICENSE); owner sign-off 21 Dec 2026). It is a custom, source-available licence, not OSI open source: free for non-commercial use (schools and teachers included), commercial use needs a separate written licence. Copies published up to v0.0.7 remain under MIT. The G0 dependency/licence inventory (`docs/dependency-inventory.md`) records every built-in module and pinned image — zero npm packages, plus the Playwright test harness (Apache-2.0, test-only, never shipped). **n8n is under the Sustainable Use License** — Passmark ships workflow JSON and install instructions, never n8n binaries. The demo compose references upstream images pinned by digest; it does not redistribute them. No blanket data-compliance claim; get institutional legal review before real pupil data. MIT-NC is a custom licence text, not legal advice — have counsel review it before relying on it.

## Release
`docs/release.md`: tag `v1.0.0` (== package.json) publishes `Passmark-v1.0.0.zip`, `Passmark-Windows.zip`, `Passmark-macOS.tar.gz`, `Passmark-Linux.tar.gz` and `SHA256SUMS.txt`; manual dispatch builds artefacts only. Gate status and what remains owner-run: [HANDOFF.md](HANDOFF.md).

<!-- purysho-education-collection -->
## Purysho education collection

Explore the [classroom tool catalogue](https://purysho.github.io/#tools) and [developer portfolio](https://github.com/purysho). Consult this repository's licence, release notes and limitations before deployment.
