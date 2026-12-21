# Passmark

**Teacher-first automation for your own n8n.** Fifteen importable workflows that do the sorting, validating and drafting — and stop for a human before anything consequential. Drafts only, dry-run by default, synthetic fixtures, en-GB + zh-CN docs.

> ▶ **Try it now (no install):** open `lab.html` — R05 → R06 → R04 live in the browser.
>
> **Status:** preview build v0.0.6 — *security & recovery hardening*. All fifteen `workflows/Rxx/export.json` are real n8n workflows: each inlines its tested logic into Code nodes and computes a payload hash; nine pause at a webhook-resumed approval gate that verifies actor, run, payload hash and 24 h expiry. New in this drop: G0 evidence (`docs/dependency-inventory.md` — zero npm packages; `npm run secret-scan` — 13 credential patterns; `docs/en/threat-model.md`), G4 cases in `tests/unit/security.test.js` (SSRF guard `checkOutboundUrl`, `redactSecrets`, traversal/filename hardening, malicious CSV, R13 unauthorised webhook + oversized payload, ambiguous-timeout reconciliation via `planRetry`/`reconcileOutcome`), env-configurable 7-day retention defaults, and a bilingual recovery runbook (`docs/en/recovery.md`, `docs/zh-CN/recovery.md`: dead-letter replay from checkpoint, uncertain outcomes, retention). Tests **63/63**. **G1 (clean import) and G3 (approval/error runtime) are owner-reported PASS as of 21 Dec 2026** — run `deploy/README.md` yourself to reproduce and keep your evidence rows in `HANDOFF.md`. G5 (clean install + teacher walkthrough) and G6 (Playwright e2e) remain pending for v0.0.7. Download buttons go live only after the first `v*` tag publishes the Release — 404s before that are by design (Shipping Playbook §1).

## Catalogue
R01 Resource organiser · R02 Lesson preparation · R03 Weekly digest · **R04 Parent communication** · **R05 Assessment validator** · **R06 Progress reporter** · R07 Substitute pack · R08 Assignment tracker · R09 Resource backup · R10 Curriculum tracker · R11 Resource distributor · R12 Weekly preparation · R13 Feedback collector · R14 Calendar sync · R15 Workload reporter

First slice: **R05 → R06 → R04** (lab: `lab.html`). All fifteen workflows have pure, tested logic (R01–R03, R07, R12 in `shared/code/workflows.mjs`; R08–R11, R13–R15 in `shared/code/ops.mjs`; R04–R06 in `shared/code/core.mjs`) with fixtures and unit tests — try 10 of them in `lab-workflows.html`. R05 rejects blank IDs, non-finite/out-of-range scores, duplicate keys. R06: 8/10 → 9/10 = **+10 percentage points** (not relative %), same-assessment only. R04 drafts from approved observations; **no send connector**.

## Quick start
```bash
npm ci && npm test && npm run validate && npm run smoke   # gates that run today
npm run secret-scan && npm run audit:deps -- --check      # G0: no credential-like material, inventory in sync
cp deploy/env.example deploy/.env                         # then edit: DB_PASSWORD, N8N_ENCRYPTION_KEY
cd deploy && docker compose up -d --build                 # digest-pinned, loopback-only demo (deploy/README.md)
npm run package                                           # Passmark-v0.0.6.zip + checksums
```
Import any `workflows/Rxx/export.json` — arrives inactive. Gated workflows (R01, R02, R03, R06, R07, R09, R10, R11, R14) pause at **Wait for approval (resume webhook)**; resume with `{approve, actor, runId, payloadHash, expiresAt}` or the run ends `rejected`. Report/draft workflows end at **Build result (no approval needed)**. Passmark ships no external effect connector. Guides: [docs/en/quickstart.md](docs/en/quickstart.md) · [快速开始](docs/zh-CN/quickstart.md) · [n8n runbook](docs/en/n8n-runbook.md) · [n8n 运行手册](docs/zh-CN/n8n-runbook.md) · [deploy/README.md](deploy/README.md) · [threat model](docs/en/threat-model.md) · [recovery runbook](docs/en/recovery.md) / [恢复手册](docs/zh-CN/recovery.md)

## Layout
`workflows/R01…R15/` (export, schemas, fixture, expected, manifest, README) · `shared/{schemas,code,error-workflow.json}` · `fixtures/` · `tests/` · `scripts/{validate,smoke,package,generate-catalogue,n8n-code,secret-scan,deps-inventory}.mjs` · `deploy/` (`compose.yaml`, `env.example`, `migrations/001_passmark_runs.sql`, `mock-receiver/`, `README.md`) · `docs/{en,zh-CN}` · SECURITY.md, `docs/en/threat-model.md`, `docs/dependency-inventory.md`, THIRD_PARTY_NOTICES.md, HANDOFF.md, CHANGELOG.md

## Licence honesty
Passmark workflows/code: proposed MIT; the G0 dependency/licence inventory (`docs/dependency-inventory.md`) records every built-in module and pinned image — zero npm packages. **n8n is under the Sustainable Use License** — Passmark ships workflow JSON and install instructions, never n8n binaries. The demo compose references upstream images pinned by digest; it does not redistribute them. No blanket data-compliance claim; get institutional legal review before real pupil data.

## Release
`docs/release.md`: tag `v0.0.6` (== package.json) publishes `Passmark-v0.0.6.zip`; manual dispatch builds artefacts only.
