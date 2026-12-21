# HANDOFF — Passmark v0.0.5

## Checkpoint
- Repo: `purysho/Passmark` — v0.0.1–v0.0.4 pushed and CI/Pages green (owner-confirmed). This drop is **v0.0.5** (`Passmark-source-v0.0.5.zip`); owner extracts, commits, pushes, tags.
- Version: `package.json` = 0.0.5; manifests/artefacts follow it.
- Commands run this session (disposable Linux job): `generate-catalogue` ✓ · `typecheck` ✓ · `npm test` ✓ **49/49** · `check:site` ✓ (11 files) · `validate` ✓ · `smoke` ✓ **15 workflows** · mock receiver functional check ✓ (health 200, POST 202 with sha256 receipt, invalid JSON 400, body not stored, DELETE clears) · Docker Hub digests resolved (postgres:16-alpine, python:3.12-alpine, n8nio/n8n:1.70.0) · `package` ✓ → source ZIP assertions.
- **Not run:** Docker / n8n import / Wait-node resume (no Docker or live n8n in this workspace). That is the owner's G1/G3 step below.

## What changed in v0.0.5
- `scripts/n8n-code.mjs` — bundles `shared/code/{core,workflows,ops}.mjs` for n8n Code nodes (strips ESM, wires module dependencies, never re-implements logic) and builds the glue nodes:
  - `Validate envelope` — inline `validateRun`; accepts a run envelope or wraps a bare payload in a manual envelope (`dryRun:true`, `runId: local-<id>-…`, `idempotencyKey: manual:<id>:<time>`); unwraps n8n webhook shape for R13.
  - `Deterministic draft (inline logic)` — calls the workflow's pure function on the envelope input, computes `payloadHash = sha256(canonicalJson({workflowId, runId, result}))`, `expiresAt` = requestedAt + 24 h, `resumeUrl` from `$execution.resumeUrl`.
  - `Verify approval binding` — `approve === true`, non-empty `actor`, `runId` match, constant-time match of the `payloadHash` **recomputed from the staged result** (`STAGED_PAYLOAD_ALTERED` on tamper), matching `expiresAt`, not expired.
  - `Build result (from approval)` / `Build result (no approval needed)` — final envelope per the updated `output.schema.json`; rejected approvals → `APPROVAL_INVALID` / `APPROVAL_EXPIRED`; no external effect connector ships.
- Approval gate (Wait node, `resume: "webhook"`) for R01, R02, R03, R06, R07, R09, R10, R11, R14; report/draft-only (no Wait) for R04, R05, R08, R12, R13, R15.
- R13: signing key read only from `PASSMARK_R13_WEBHOOK_SIGNATURE` (never from the payload); unset → `NO_SIGNING_SECRET` (fail closed); signed single request `{id, receivedAt, body, signature}` handled directly from the webhook.
- Deploy: `deploy/compose.yaml` digest-pinned images + loopback ports + Postgres healthcheck + `EXECUTIONS_DATA_MAX_AGE=168`; `deploy/migrations/001_passmark_runs.sql` (`passmark.runs` with `UNIQUE (tenant_id, workflow_id, idempotency_key)`, `passmark.dead_letter`, claim/approve/finalise SQL); `deploy/mock-receiver/` (stdlib Python, hashes and discards bodies); `deploy/README.md` runbook; `docs/en/n8n-runbook.md`, `docs/zh-CN/n8n-runbook.md`.
- Manifests: `minimumN8nVersion: "1.70.0"`, `approvalGate`, `approvalResume`, `approvalTtlSeconds: 86400`, `n8nCodeInlined: true`, `idempotencyTable: "passmark.runs"`; `logic` + `g2FixtureTested: true` for all 15.
- Tests: `tests/unit/n8n-code.test.js` (+7 → **49/49**) executes the generated Code-node JS for all 15 workflows, the approval-binding matrix, tamper detection, envelope rejection, R13 fail-closed and webhook intake, and the error workflow sanitiser.
- `validate.mjs`: non-stub Code nodes, no ESM in jsCode, Wait node ⇔ `approvalGate`, pinned `minimumN8nVersion`, embedded-credential scan (literal assignment only), digest-pinned images, no `:latest`, loopback ports, idempotency unique key present. CI compiles the mock receiver.

## Gates (technical doc §7)
| Gate | State |
|---|---|
| G0 licences/secrets/threat model | PARTIAL — docs in place; SPDX inventory + secret scan planned v0.0.6 |
| G1 import inactive into clean pinned n8n | **PENDING (owner)** — exports now import-shaped with real code; run `deploy/README.md` §4 on the pinned n8n 1.70.0 image and record the result here |
| G2 fixtures per workflow | **15/15** — logic + fixtures + unit/smoke tests, and inlined Code-node JavaScript executed by tests (same results as `shared/code`) |
| G3 error/retry/timeout/approval/schedule runtime | **PENDING (owner)** — approval-binding logic tested in Node; Wait-node resume, error workflow wiring and pruning need the live instance (`deploy/README.md` §5–§6) |
| G4 security cases | PARTIAL — CSV formula guard, traversal/filename guards, sensitive-note exclusion, dependency cycles, R13 signature/replay/rate-limit/redaction fail-closed, approval binding tamper/expiry rejection, mock receiver discards bodies |
| G5 clean install + teacher walkthrough | PENDING (v0.0.7) |
| G6 release archive/checksums/catalogue | PARTIAL — Playwright e2e pending (v0.0.7) |

## Honest limits
- The generated Code nodes were executed in Node by the tests, **not** inside n8n. Node type/parameter names target n8n 1.70.0 (the pinned image); if your instance shows a different Wait resume transport or webhook response shape, the binding checks are unchanged — record the deviation.
- Approval binding assumes the staged item is carried through the Wait node and read back with `$('Deterministic draft (inline logic)').first()`; the hash is recomputed from `result`, so altering the staged result fails verification.
- R13 rate-limit/replay state is per-execution (in-memory in the logic); cross-request enforcement needs the `passmark.runs` table or your proxy (documented, not wired into the export).
- The Postgres idempotency SQL is provided as a migration + documented statements; exports do not include a Postgres node or credentials.
- Docker image digests were resolved from Docker Hub on 20 Dec 2026; re-check with `docker compose pull` if a tag is re-pushed (digest pins then fail loudly rather than silently changing).

## Next action (owner)
1. Extract `Passmark-source-v0.0.5.zip` over local repo → commit → push `main`; confirm CI + Pages green.
2. Optional: tag `v0.0.5` to publish the Release artefact.
3. Run `deploy/README.md` on a machine with Docker; fill in G1/G3 rows above with the date, `n8n --version`, and any deviations.
4. Next drop v0.0.6: G0/G4 hardening (SPDX inventory, secret scan, threat model, dead-letter replay runbook, retention config).
