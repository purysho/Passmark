# HANDOFF — Passmark v1.0.0-preview

## Checkpoint
- Commit: **none yet** (workspace only; do not push/publish without explicit authorisation).
- Versions: Node ≥20 tests; Docker images version-pinned in deploy/compose.yaml but **digest pinning still TODO**; n8n minimum version recorded as `PIN_BEFORE_RELEASE` in manifests.
- Commands run this session (Linux job, fresh machine each time): `generate-catalogue` ✓ 15 workflows · `npm test` ✓ 9/9 · `validate` ✓ · `smoke` ✓ · `package` → see Evidence (fixed brace typo after first failure).

## Evidence
- Unit: R05 rejects out-of-range/blank/nonpositive/duplicate/nonfinite; R06 +10pp & no cross-assessment compare; R04 approved-only + zh-CN; CSV injection guard; filename/path traversal guards.
- Structural: 15×7 files present, exports `active:false`, no credential patterns, schemas carry `$schema`.
- ZIP: allowlist build + archive assertions (integrity/forbidden/missing) — re-run output recorded in final handoff message.

## Gates (technical doc §7)
| Gate | State |
|---|---|
| G0 licences/secrets/threat model | PARTIAL — SECURITY.md + allowlist; SPDX inventory & secret-scan CI still to add evidence |
| G1 import inactive into clean pinned n8n | PENDING — exports validated structurally only; needs real instance run |
| G2 normal/empty/malformed/duplicate fixtures | PARTIAL — core logic tested for R05/R06/R04; other 12 workflows are scaffolds with fixtures, logic in Code-node stubs |
| G3 error workflow/retry/restart/ambiguous timeout/schedule | PENDING runtime verification (schedule/Wait nodes present; not yet executed in n8n) |
| G4 security cases | PARTIAL — unit guards (CSV formula, traversal, filename); webhook signing/SSRF need runtime config |
| G5 clean install + teacher walkthrough | PENDING — browser lab is the interim usability evidence |
| G6 release archive/checksums/catalogue | PARTIAL — package.mjs + SHA256SUMS implemented; publish only after tag |

## Unresolved defects / honest limits
- 12 of 15 workflows: correct envelope/approval/error scaffolding and fixtures, but per-workflow transform logic is a Code-node stub pointing at `shared/code/` patterns — fill per-workflow before claiming G2 for them.
- Exports are generated JSON tested structurally, **not yet imported into a real pinned n8n** (G1). Do not claim import-verified.
- Browser lab proves R05→R06→R04 logic in-browser; it is not an n8n run.
- Playwright e2e (playbook §3) not included: this preview site is static template-based; CI runs unit/validate/smoke/package. Add e2e when the site becomes the shipped artefact. Sandbox has no Chromium libs — CI would be authoritative.

## Next action (owner)
1. Review, push to GitHub; set Pages source if deploying the site.
2. Run CI; import R05 export into pinned clean n8n; record G1 evidence here.
3. Pin Docker digests; fill R01–R03/R07–R15 transforms; teacher walkthrough.
4. Tag `v1.0.0` → Release publishes `Passmark-v1.0.0.zip`; verify artifact URLs (playbook §10.5).
