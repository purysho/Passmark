# Changelog

## 0.0.5 — 2026-12-20
- **Real n8n exports (no more stubs):** `scripts/n8n-code.mjs` bundles `shared/code/*.mjs` (ESM stripped, dependencies wired, logic never re-implemented) and `scripts/generate-catalogue.mjs` embeds it into every `workflows/Rxx/export.json` Code node. All 15 exports now carry: `Validate envelope` (inline `validateRun`) → `Deterministic draft (inline logic)` (pure logic + `payloadHash` = SHA-256 of canonical `{workflowId, runId, result}`) → approval gate or final result.
- **Payload-hash approval gate:** gated workflows (R01, R02, R03, R06, R07, R09, R10, R11, R14) pause at `Wait for approval (resume webhook)`; `Verify approval binding` requires `approve === true`, non-empty `actor`, matching `runId`, constant-time match of the `payloadHash` recomputed from the staged result, and a matching, unexpired `expiresAt` (24 h TTL). Failures → `rejected` with `APPROVAL_INVALID` / `APPROVAL_EXPIRED` and nothing happens. Report/draft-only workflows (R04, R05, R08, R12, R13, R15) finish at `Build result (no approval needed)`. No external effect connector ships.
- **R13 webhook:** signing key read only from `PASSMARK_R13_WEBHOOK_SIGNATURE` (never from the payload), fails closed with `NO_SIGNING_SECRET`; accepts a signed `{id, receivedAt, body, signature}` request via the webhook trigger.
- **Deploy:** `deploy/compose.yaml` images pinned by Docker Hub digest (`n8nio/n8n:1.70.0`, `postgres:16-alpine`, `python:3.12-alpine` via the mock-receiver Dockerfile), loopback-only ports, Postgres healthcheck, 7-day execution pruning; `deploy/migrations/001_passmark_runs.sql` (idempotency unique key on `(tenant_id, workflow_id, idempotency_key)`, dead-letter table, claim/approve SQL); stdlib `deploy/mock-receiver/` that hashes and discards POST bodies; `deploy/README.md` runbook for G1/G3 evidence; `docs/en/n8n-runbook.md` + `docs/zh-CN/n8n-runbook.md`.
- Manifests: `minimumN8nVersion: "1.70.0"`, `approvalGate`, `approvalResume: "webhook"`, `approvalTtlSeconds`, `n8nCodeInlined: true`, `idempotencyTable: "passmark.runs"`; `logic` + `g2FixtureTested: true` now set for all 15 (R04–R06 point to `shared/code/core.mjs`). Output schema updated to the real result envelope.
- Tests: `tests/unit/n8n-code.test.js` (+7) executes the generated Code-node JavaScript for all 15 workflows — identical results to `shared/code`, approval-binding acceptance/rejection matrix, tamper detection, envelope rejection, R13 fail-closed — **49/49 pass**. `validate` now enforces generated (non-stub) Code nodes, Wait node matches `approvalGate`, digest-pinned images, migration idempotency key; CI compiles the mock receiver.
- Gate progress: G2 remains 15/15 and now includes inlined Code-node behaviour; **G1/G3 stay PENDING** until the owner runs `deploy/README.md` on a clean instance and records the result in `HANDOFF.md`.

## 0.0.4 — 2026-12-20
- **Implemented logic** (pure, tested, `shared/code/ops.mjs`): R08 assignment tracker (join by stable ID only, unmatched aliases listed, duplicates/malformed rows reported, no penalties), R09 resource backup (versioned destination, checksum validation, path-traversal skip, collision conflicts, even restore sample, never deletes source), R10 curriculum tracker (explicit objective-ID mapping, coverage %, unknown/no-objective lessons → review queue), R11 resource distributor (staged packages, SHA-256 `payloadHash` over sorted audience+files, approval required, nothing delivered, empty audience/missing resources blocked), R13 feedback collector (real SHA-256 + HMAC-SHA256 over canonical JSON, replay window, duplicate id, rate limit, field allowlist, size cap, redaction, aggregated output only, `containsRawMessages: false`), R14 calendar sync (preview creates/updates/unchanged, revision conflicts `REMOTE_NEWER_REVISION` / `SAME_REVISION_DIFFERENT_CONTENT` / `MISSING_REVISION` / `UNKNOWN_EVENT_ID` / duplicate id, `writesPerformed: 0`, deletions ignored unless explicitly allowed + confirmed + revision match), R15 workload reporter (weekly/category aggregates, repeatable-work estimate, staff identifiers never in output, `individualRanking: false`).
- 17 new unit tests in `tests/unit/ops.test.js` (incl. published SHA-256/HMAC vectors) — **42/42 pass**; `npm run smoke` now asserts **15/15** workflows against `fixtures/expected/*`.
- `public/lab-workflows.html` now runs all 10 logic-built workflows (R08–R11, R13–R15 added); `check-site` now sync-guards `public/ops.mjs` too.
- Fixtures/expected regenerated for the seven new workflows; manifests carry `logic: shared/code/ops.mjs#<fn>` + `g2FixtureTested: true`.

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
