# Recovery runbook: retention, dead letters, replay and uncertain outcomes (en-GB)

For the teacher or technician running Passmark on their own n8n. Nothing here requires a hosted
service. SQL snippets target the schema in `deploy/migrations/001_passmark_runs.sql`
(`passmark.runs`, `passmark.dead_letter`); the n8n steps work on any instance.

> 中文版见 [`docs/zh-CN/recovery.md`](../zh-CN/recovery.md)。Threat model (English): [`threat-model.md`](threat-model.md).

## 1. Retention defaults (7 days)

| Setting | Default in `deploy/compose.yaml` | Meaning | Guidance |
|---|---|---|---|
| `EXECUTIONS_DATA_PRUNE` | `true` | Delete old n8n execution records | Keep `true` on any instance that sees pupil data |
| `EXECUTIONS_DATA_MAX_AGE` | `168` (hours = 7 days) | Age at which executions are pruned | Keep between `1` and `720`. **`-1` means "keep forever" — not recommended** |
| `EXECUTIONS_DATA_PRUNE_MAX_COUNT` | `10000` | Hard cap on stored executions | Lower it for small demos (e.g. `500`) |

Change them in `deploy/.env` (never commit that file), then `docker compose up -d` to apply. The
same variables work on your own n8n instance as environment variables. The values are checked by
`npm run validate` (default age must stay within 1–720 h and pruning must default to on).

What the defaults mean in practice:

- n8n execution data — including the staged item that holds a pending approval — is pruned after 7 days.
  Approvals expire after 24 h, so a pending approval is normally expired long before pruning.
- `passmark.runs` and `passmark.dead_letter` are **not** pruned by n8n. They hold sanitised metadata
  only (no names, no raw rows, no keys). Suggested housekeeping, run on your own schedule:

```sql
-- Terminal runs older than 90 days, and dead-letter rows older than 30 days.
DELETE FROM passmark.runs
 WHERE status IN ('succeeded','rejected','expired','failed') AND updated_at < now() - interval '90 days';
DELETE FROM passmark.dead_letter WHERE created_at < now() - interval '30 days';
```

- Expire stale approvals on a schedule (safe to repeat):

```sql
UPDATE passmark.runs SET status = 'expired'
 WHERE status = 'awaiting_approval' AND approval_expires_at < now();
```

- The demo mock receiver keeps metadata and a SHA-256 only, never request bodies. Its state is in
  memory and disappears on restart.

## 2. Where a failed run is recorded

| Store | Contents | Personal data? |
|---|---|---|
| n8n execution list | Execution log, node inputs/outputs, error message from n8n | Yes — that is why it is pruned |
| Shared error workflow | Emits `{runId, workflowId, errorCode}` only | No |
| `passmark.runs` | One row per `(tenant_id, workflow_id, idempotency_key)` with status, payload hash, actor, expiry | No |
| `passmark.dead_letter` | `run_id`, `workflow_id`, `error_code`, `detail` (jsonb) | Only if you put it there — don't |

Record a dead letter from your error-handling step or by hand after reading the error workflow output:

```sql
INSERT INTO passmark.dead_letter (run_id, workflow_id, error_code, detail)
VALUES ($1, $2, $3, $4::jsonb);   -- detail: identifiers and timings only, e.g. {"attempt":3,"stage":"connector"}
```

**If a `detail` value ever contains a pupil name, message text, an email address or a credential:**
treat it as an incident — delete the row, rotate the affected credential, and note what happened.
Never paste raw n8n error payloads into `detail`.

## 3. Replaying a dead letter from the last good checkpoint

A replay is a **new run of the same input**, not a rewind of the old one. It passes through validation
and the approval gate again, so a human still approves whatever would leave the instance.

1. **Look at the record.**

   ```sql
   SELECT id, run_id, workflow_id, error_code, detail, created_at
     FROM passmark.dead_letter ORDER BY id DESC LIMIT 20;
   ```

2. **Classify the failure before touching anything.**
   - *Definitive* (`VALIDATION_FAILED`, `APPROVAL_INVALID`, `APPROVAL_EXPIRED`, HTTP 400/401/403/404/409/422, auth or validation failure, `NO_SIGNING_SECRET`): fix the cause first (input, credential, clock, configuration). Replaying without fixing it just fails again.
   - *Not processed* (HTTP 408/425/429/503, connector never reached): safe to replay once the destination is reachable.
   - *Ambiguous* (`UNCERTAIN`, timeout, network reset, HTTP 5xx, unclassified): **go to §4 first.** Never replay an ambiguous run until you know whether the destination applied it.

3. **Check the run row, if you are using `passmark.runs`.**

   ```sql
   SELECT run_id, status, payload_hash, approval_actor, approval_expires_at, updated_at
     FROM passmark.runs WHERE run_id = $1;
   ```

   - `failed`, `rejected`, `expired` and no receipt → replay is allowed with a **new** idempotency key.
   - `uncertain`, `committing`, `approved` with no recorded receipt → do **not** replay; reconcile first (§4).
   - `awaiting_approval` and not yet expired → there is nothing to replay; resume or let it expire.

4. **Replay with a derived idempotency key.** The unique constraint on
   `(tenant_id, workflow_id, idempotency_key)` is what stops a second run under the old key, so use a
   new key that names its origin, e.g. `<original-key>:replay:1`. In n8n: open the workflow, pin the
   same input (the original fixture or envelope), set the new key, run once with `dryRun: true` to
   confirm the draft matches what you expect, then run for real and approve as usual.

5. **Verify the receipt and close the loop.** A run is only succeeded when it has a receipt ID
   (`receiptId`). Then mark the dead letter:

   ```sql
   UPDATE passmark.dead_letter
      SET detail = detail || jsonb_build_object('replayedAs', $2, 'replayedAt', now())
    WHERE id = $1;
   ```

**Never** disable the approval gate "just to get it through", reuse an `uncertain` run's key, or copy
raw rows into a ticket or the dead-letter table.

## 4. Uncertain outcomes: reconcile before retry

`planRetry` and `reconcileOutcome` in `shared/code/ops.mjs` encode the rule **uncertain ≠ succeeded**.
They are pure functions for the connector you attach; nothing in the shipped exports calls them.

| What happened at the destination | `planRetry` result | What you do |
|---|---|---|
| Receipt ID present | `succeeded` / `none` (`RECEIPT_PRESENT`) | Done. Record the receipt |
| 400/401/403/404/405/409/410/413/422, validation or auth failure | `failed` / `none` (`DEFINITIVE_FAILURE_NO_RETRY`) | Fix the cause; do not retry the same payload |
| 408/425/429/503 | `failed` / `retry` with backoff (`NOT_PROCESSED_RETRY_WITH_BACKOFF`), honouring `Retry-After` up to the 60 s cap | Retry after the delay; after 3 retries it stops (`RETRIES_EXHAUSTED_NOT_APPLIED`) |
| Timeout, network error, 5xx, no status, unclassified | `uncertain` / `reconcile` (`AMBIGUOUS_RECONCILE_BEFORE_RETRY` / `UNCLASSIFIED_OUTCOME_RECONCILE`) | **Stop. Reconcile first** |
| Ambiguous, but your lookup confirmed the effect was *not* applied | `uncertain` / `retry` (`AMBIGUOUS_CONFIRMED_NOT_APPLIED`) | Retry after the delay; state stays `uncertain` until a receipt arrives |
| Ambiguous and retries are used up | `uncertain` / `none` (`RETRIES_EXHAUSTED_RECONCILE_MANUALLY`) | A human checks the destination and settles it |

The retry policy is fixed in code: `RETRY_POLICY = {maxRetries: 3, baseDelaySeconds: 2, maxDelaySeconds: 60}`
(jittered exponential backoff, clamped by `Retry-After`).

### Wiring the reconciliation lookup

```js
import { reconcileOutcome } from "./shared/code/ops.mjs";

// lookup(idempotencyKey) asks the destination "did you already apply this?"
// -> {found: true, receiptId: "..."} | {found: false}
const decision = reconcileOutcome(outcome, () => destination.lookup(receiptKey));
// decision.reason:
//   RECONCILED_EFFECT_ALREADY_APPLIED        -> succeeded, keep decision.receiptId
//   RECONCILED_WITHOUT_RECEIPT_MANUAL_REVIEW -> uncertain, a human decides
//   RECONCILIATION_FAILED                    -> uncertain, the lookup itself failed; retry after a delay
//   AMBIGUOUS_CONFIRMED_NOT_APPLIED          -> retry after decision.delaySeconds
//   RETRIES_EXHAUSTED_RECONCILE_MANUALLY     -> uncertain, stop
// Any other reason: treat exactly as planRetry(outcome) returned it.
```

### Operator checklist for an `uncertain` run

1. Find the run's idempotency key (envelope, `passmark.runs.idempotency_key`, or your connector log).
2. Search the destination for that key (sent folder, LMS outbox, calendar entry, file target). Also check by payload hash where the destination supports it.
3. **Found with a receipt** → update `passmark.runs.status = 'succeeded'` and record the receipt. Do not send again.
4. **Found without a receipt** → a human decides: most destinations can issue a receipt; if not, record the evidence in the run notes.
5. **Not found** and attempts remain → retry with the delay from `reconcileOutcome`, keeping the same idempotency key so a later lookup still finds it.
6. **Not found** and retries are exhausted → treat as `failed` (`RETRIES_EXHAUSTED_NOT_APPLIED`) if the destination is authoritative, otherwise leave `uncertain` and escalate. Never flip an `uncertain` row to `succeeded` by hand without evidence.

## 5. Backups and restore

- Back up PostgreSQL (both the `n8n` database and `passmark` schema) and the n8n data volume.
- Store `N8N_ENCRYPTION_KEY` **separately** from the backups: a stolen backup without the key does
  not reveal stored credentials.
- A restore into a fresh volume is only complete when an execution runs with a decrypted credential.
  Rehearse with synthetic data (gate G5 in `HANDOFF.md`) and record the date.
- `docker compose down -v` deletes the demo volumes — take a dump first if you need them.

## 6. Incident quick card

| Situation | First actions |
|---|---|
| Credential exposed (committed, logged, pasted) | **Rotate it first** (`openssl rand -hex 32`), then remove it from files/history, then check n8n executions for misuse |
| R13 key exposed | Rotate `PASSMARK_R13_WEBHOOK_SIGNATURE`; old signatures stop verifying; clear any replayed IDs |
| Wrong recipient or wrong data sent by a connector | Do not delete the execution log before saving what you need; follow your institution's data-protection incident procedure |
| Dead letter contains personal data | Delete the row, note the incident, fix whatever wrote `detail`, rotate credentials if any were included |
| Suspected SSRF attempt in a connector | Remove the connector call, confirm `checkOutboundUrl` is called with `resolvedIps` and on every redirect; review destination logs |

Related: [SECURITY.md](../../SECURITY.md) · [threat-model.md](threat-model.md) ·
[deploy/README.md](../../deploy/README.md) · [n8n-runbook.md](n8n-runbook.md).
