# R13 — Feedback collector

Authenticated, rate-limited webhook: validate, redact and aggregate feedback; reject unexpected data.

**What it saves:** the repetitive step around this job; judgement stays with the teacher.

- **Trigger:** webhook
- **Inputs:** signed webhook payload
- **Outputs:** redacted aggregate
- **Approval/recovery:** authenticated-intake. Dry-run first; external effects: aggregated feedback only.
- **Sensitivity:** personal. Synthetic fixture only in this repo.
- **Logic:** implemented and unit-tested in `shared/code/ops.mjs` → `collectFeedback`. Try it in `public/lab-workflows.html`.

## How the export is wired (n8n ≥ 1.70.0)

- **`Validate envelope`** — inline `validateRun` from `shared/code/core.mjs`. Accepts a run envelope `{schemaVersion:1, runId, workflowId, tenantId, idempotencyKey, requestedAt, locale, dryRun, input}` or wraps a bare fixture payload in a manual envelope.
- **`Deterministic draft (inline logic)`** — inline Passmark logic (bundled from `shared/code/ops.mjs` by `scripts/n8n-code.mjs`; regenerate with `npm run generate`, never edit the Code node by hand). Deterministic, no AI.
Report/draft only: there is no Wait node. `Deterministic draft (inline logic)` computes the result and a `payloadHash` (sha256 of canonical JSON `{workflowId, runId, result}`), and `Build result (no approval needed)` returns the result envelope. Nothing is sent, moved or written.
- **Signing secret:** read only from the environment variable `PASSMARK_R13_WEBHOOK_SIGNATURE` (never from the request payload). If it is unset the run fails closed with `NO_SIGNING_SECRET`. Requests are signed as HMAC-SHA256 over canonical JSON of the body (`signFeedback` in `shared/code/ops.mjs`); a request body `{id, receivedAt, body, signature}` posted to the webhook is handled directly.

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
