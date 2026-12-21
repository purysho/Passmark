# R05 — Assessment validator

Validate assessment CSV: blank IDs, non-finite scores, out-of-range scores, duplicate composite keys.

**What it saves:** the repetitive step around this job; judgement stays with the teacher.

- **Trigger:** manual
- **Inputs:** CSV student_id,assessment_id,score,max_score,assessed_at
- **Outputs:** valid rows + exception report
- **Approval/recovery:** none (report only). Dry-run first; external effects: none — source immutable.
- **Sensitivity:** personal. Synthetic fixture only in this repo.
- **Logic:** implemented and unit-tested in `shared/code/core.mjs` → `validateAssessments`. Try it in `public/lab.html`.

## How the export is wired (n8n ≥ 1.70.0)

- **`Validate envelope`** — inline `validateRun` from `shared/code/core.mjs`. Accepts a run envelope `{schemaVersion:1, runId, workflowId, tenantId, idempotencyKey, requestedAt, locale, dryRun, input}` or wraps a bare fixture payload in a manual envelope.
- **`Deterministic draft (inline logic)`** — inline Passmark logic (bundled from `shared/code/core.mjs` by `scripts/n8n-code.mjs`; regenerate with `npm run generate`, never edit the Code node by hand). Deterministic, no AI.
Report/draft only: there is no Wait node. `Deterministic draft (inline logic)` computes the result and a `payloadHash` (sha256 of canonical JSON `{workflowId, runId, result}`), and `Build result (no approval needed)` returns the result envelope. Nothing is sent, moved or written.

## 5-minute synthetic example

1. Import `export.json` into your n8n — it arrives **inactive**.
2. Execute the workflow manually; execution data for the trigger is `fixture.json`'s content (paste it as the trigger's JSON, or wrap it in an envelope with `input: <fixture>`).
3. Compare `result` with `expected.json` (semantic match, not byte match).

## Credentials & scopes

None bundled. If your instance needs a destination, add your own least-privilege credential in n8n's store; exports contain no keys.

## Failure recovery

Shared error workflow receives sanitised metadata only (no names/raw rows). Fix input, replay from validated checkpoint. Uncertain external outcomes are reported `uncertain`, never `succeeded`.

## Uninstall

Deactivate, delete the workflow in n8n, delete retained artefacts per your policy. See SECURITY.md.
