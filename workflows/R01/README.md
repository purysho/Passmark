# R01 — Resource organiser

Sort a file inventory into a taxonomy, sanitise names, detect duplicates and produce an undoable move plan.

**What it saves:** the repetitive step around this job; judgement stays with the teacher.

- **Trigger:** manual
- **Inputs:** file inventory, taxonomy rules
- **Outputs:** dry-run move plan + undo manifest
- **Approval/recovery:** moves. Dry-run first; external effects: scoped file moves after approval.
- **Sensitivity:** internal. Synthetic fixture only in this repo.
- **Logic:** implemented and unit-tested in `shared/code/workflows.mjs` → `organiseResources`. Try it in `public/lab-workflows.html`.

## How the export is wired (n8n ≥ 1.70.0)

- **`Validate envelope`** — inline `validateRun` from `shared/code/core.mjs`. Accepts a run envelope `{schemaVersion:1, runId, workflowId, tenantId, idempotencyKey, requestedAt, locale, dryRun, input}` or wraps a bare fixture payload in a manual envelope.
- **`Deterministic draft (inline logic)`** — inline Passmark logic (bundled from `shared/code/workflows.mjs` by `scripts/n8n-code.mjs`; regenerate with `npm run generate`, never edit the Code node by hand). Deterministic, no AI.
This export has an approval gate. After the draft is staged, the run pauses at **`Wait for approval (resume webhook)`** and exposes its resume URL (`$execution.resumeUrl` on the staged item). POST the approval binding there before it expires (86400s after staging):

```json
{"approve": true, "actor": "teacher-name", "runId": "<runId>", "payloadHash": "<sha256 from the staged item>", "expiresAt": "<expiresAt from the staged item>"}
```

`Verify approval binding` checks `approve === true`, non-empty `actor`, matching `runId`, constant-time match of `payloadHash`, matching and unexpired `expiresAt`. Any mismatch → `rejected` with `APPROVAL_INVALID` or `APPROVAL_EXPIRED`; nothing is sent, moved or written either way. **Passmark ships no external effect connector** — attach your own connector only after the approval node.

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
