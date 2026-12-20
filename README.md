# Passmark

**Teacher-first automation for your own n8n.** Fifteen importable workflows that do the sorting, validating and drafting — and stop for a human before anything consequential. Drafts only, dry-run by default, synthetic fixtures, en-GB + zh-CN docs.

> ▶ **Try it now (no install):** open `lab.html` — R05 → R06 → R04 live in the browser.
>
> **Status:** preview build v0.0.4. G2 at 15/15 workflows (logic + fixture level) evidenced locally; G0/G4 partial, G1/G3/G5 pending; tests 42/42; n8n exports are still scaffolds, clean-instance import, Docker run and teacher usability walkthrough are pending (see HANDOFF.md). Download buttons go live only after the first `v*` tag publishes the Release — 404s before that are by design (Shipping Playbook §1).

## Catalogue
R01 Resource organiser · R02 Lesson preparation · R03 Weekly digest · **R04 Parent communication** · **R05 Assessment validator** · **R06 Progress reporter** · R07 Substitute pack · R08 Assignment tracker · R09 Resource backup · R10 Curriculum tracker · R11 Resource distributor · R12 Weekly preparation · R13 Feedback collector · R14 Calendar sync · R15 Workload reporter

First slice: **R05 → R06 → R04** (lab: `lab.html`). All fifteen workflows now have pure, tested logic (R01–R03, R07, R12 in `shared/code/workflows.mjs`; R08–R11, R13–R15 in `shared/code/ops.mjs`) with fixtures and unit tests — try 10 of them in `lab-workflows.html`. R05 rejects blank IDs, non-finite/out-of-range scores, duplicate keys. R06: 8/10 → 9/10 = **+10 percentage points** (not relative %), same-assessment only. R04 drafts from approved observations; **no send connector**.

## Quick start
```bash
npm ci && npm test && npm run validate && npm run smoke   # gates that run today
cp deploy/env.example deploy/.env && cd deploy && docker compose up -d   # loopback demo
npm run package                                            # Passmark-v0.0.4.zip + checksums
```
Import any `workflows/Rxx/export.json` — arrives inactive. Full guide: [docs/en/quickstart.md](docs/en/quickstart.md) · [快速开始](docs/zh-CN/quickstart.md)

## Layout
`workflows/R01…R15/` (export, schemas, fixture, expected, manifest, README) · `shared/{schemas,code,error-workflow.json}` · `fixtures/` · `tests/` · `scripts/{validate,smoke,package,generate-catalogue}.mjs` · `deploy/` · `docs/{en,zh-CN}` · SECURITY.md, THIRD_PARTY_NOTICES.md, HANDOFF.md, CHANGELOG.md

## Licence honesty
Passmark workflows/code: proposed MIT pending G0 audit. **n8n is under the Sustainable Use License** — Passmark ships workflow JSON, never n8n binaries. No blanket data-compliance claim; get institutional legal review before real pupil data.

## Release
`docs/release.md`: tag `v0.0.4` (== package.json) publishes `Passmark-v0.0.4.zip`; manual dispatch builds artefacts only.
