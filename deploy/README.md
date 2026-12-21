# Passmark local demo & n8n runbook (v1.0.0)

This folder is the **loopback-only demo** for Passmark: a pinned n8n instance, PostgreSQL with the
idempotency schema, and a tiny mock receiver. Nothing here is hosted or exposed beyond `127.0.0.1`.

> **Honesty first.** The v1.0.0 build verified everything that can be checked without n8n: the
> inlined Code-node JavaScript is executed by `tests/unit/n8n-code.test.js`, security and recovery
> helpers by `tests/unit/security.test.js` (63/63 tests in total), the browser site and labs by the
> Playwright e2e suite (`npm run test:e2e`, 8/8 checks), the exports pass `validate` and
> `npm run secret-scan`, the dependency inventory matches (`npm run audit:deps -- --check`), the
> OS bundles are built and asserted by `npm run package:os`, and the
> images are pinned by real Docker Hub digests. **Importing the exports into a clean n8n instance
> has not been run by the build** — that is exactly what this runbook produces (gates **G1** and
> **G3**), and it is how the retention settings can be checked. The teacher walkthrough
> (`docs/en/walkthrough.md`, `docs/zh-CN/walkthrough.md`) wraps these steps into the G5 script.
> Record the result, with the date and `n8n --version`, in `HANDOFF.md`; do not mark G1/G3 done
> until you have run these steps yourself. The one-click launchers themselves were not executed in
> this workspace either (no Docker here) — CI only syntax-checks them and runs `init-env.sh`; the
> `docker compose` step they call is the same one documented below.

## Files

| Path | What it is |
|---|---|
| `compose.yaml` | n8n `1.70.0` + PostgreSQL `16-alpine` + mock receiver, all digest-pinned, loopback ports only |
| `env.example` | Copy to `.env`; never commit `.env` |
| `launchers/` | One-click launchers: `windows/Start-Passmark.cmd` (+ `init-env.ps1`), `macos/Start-Passmark.command`, `linux/start-passmark.sh`, shared `init-env.sh`, `START-HERE.txt` |
| `migrations/001_passmark_runs.sql` | `passmark.runs` (unique `(tenant_id, workflow_id, idempotency_key)`) + `passmark.dead_letter` |
| `mock-receiver/` | Python stdlib mock destination: hashes POST bodies and discards them (metadata + sha256 only) |

## 0. One-click launchers (optional)

The OS downloads on the GitHub Release add a launcher at the top of the `Passmark/` folder:

- **Windows:** double-click `Start-Passmark.cmd` (it calls `windows/init-env.ps1` via PowerShell if `deploy\.env` is missing).
- **macOS:** double-click `Start-Passmark.command` (right-click → Open the first time if Gatekeeper warns).
- **Linux:** run `./start-passmark.sh` in a terminal.

Each launcher checks that `docker` is on the PATH, creates `deploy/.env` from `deploy/env.example`
with fresh random secrets **only if `.env` is missing** (never overwrites), runs
`docker compose up -d --build` inside `deploy/`, and opens <http://127.0.0.1:5678>. They are
short, unsigned scripts — read them first if you like; they do nothing else and download nothing
except the pinned Docker images. Without Docker, use the manual steps below. To create `.env`
yourself without Docker: `sh deploy/launchers/init-env.sh`.

## 1. Configure

```bash
cp deploy/env.example deploy/.env
# edit deploy/.env:
#   DB_PASSWORD=<random>
#   N8N_ENCRYPTION_KEY=<openssl rand -hex 32>   (keep separate from backups)
#   PASSMARK_R13_WEBHOOK_SIGNATURE=<openssl rand -hex 32>   (optional; empty = R13 fails closed)
```

Retention is on by default (v0.0.6): `EXECUTIONS_DATA_PRUNE=true`, `EXECUTIONS_DATA_MAX_AGE=168`
(7 days), `EXECUTIONS_DATA_PRUNE_MAX_COUNT=10000`. Leave the age between 1 and 720 hours — `-1`
means "keep forever" and is not recommended on any instance that sees pupil data. Change the values
in `deploy/.env` and run `docker compose up -d` to apply. Full policy, dead-letter replay and
uncertain-outcome procedures: `docs/en/recovery.md` (中文: `docs/zh-CN/recovery.md`).

## 2. Start (pinned images, loopback only)

```bash
cd deploy
docker compose config --images        # shows image:tag@sha256:… for postgres, n8n and the mock receiver
docker compose up -d --build
docker compose ps                     # postgres should become healthy, then n8n starts
```

Open n8n at <http://127.0.0.1:5678> and create the local owner account. Record the version string:

```bash
docker compose exec -T n8n n8n --version
```

## 3. Check the database schema

`migrations/001_passmark_runs.sql` is mounted at `/docker-entrypoint-initdb.d` and runs on first
start of an **empty** `pgdata` volume. On an existing volume apply it yourself (it is idempotent):

```bash
docker compose exec -T postgres psql -U n8n -d n8n -c '\dt passmark.*'
# expect: passmark.runs, passmark.dead_letter
# if missing:
docker compose exec -T postgres psql -U n8n -d n8n < migrations/001_passmark_runs.sql
docker compose exec -T postgres psql -U n8n -d n8n -c '\d passmark.runs'
# expect: "passmark_runs_idempotency_unique" UNIQUE (tenant_id, workflow_id, idempotency_key)
```

## 4. Import (G1 evidence)

In n8n: **Workflows → Import from File** and pick each `workflows/Rxx/export.json`. They arrive
**inactive**. For a clean G1 run, do this for all 15, plus:

- `shared/error-workflow.json` → import, then in each workflow's **Settings → Error Workflow** select
  "Passmark — shared error workflow (sanitised)". It keeps only `runId`, `workflowId`, `errorCode`.

Expected: every workflow imports without errors, the Code nodes show the inlined Passmark code
(not stubs), gated workflows show **Wait for approval (resume webhook)**, and report/draft
workflows end at **Build result (no approval needed)**.

Then run **R05** manually: open the workflow, **Execute workflow**. The trigger emits an empty item;
replace the manual trigger's output by pinning this JSON (or edit `Validate envelope`'s input):
paste the contents of `workflows/R05/fixture.json` as the trigger item JSON and execute again.
Expected final item (Build result node):

- `status: "succeeded"`, `version: "1.0.0"`
- `result.valid.length === 2`, `result.issues` codes `SCORE_OUT_OF_RANGE` (row 2) and `BLANK_ID` (row 3)
- matches `workflows/R05/expected.json` semantically

Repeat for R13's batch fixture if you want a second G1 sample (set `PASSMARK_R13_WEBHOOK_SIGNATURE`
in `deploy/.env` first, otherwise it correctly returns `NO_SIGNING_SECRET`).

## 5. Approval gate (G3 evidence) — R01

1. Pin `workflows/R01/fixture.json` as the trigger item and **Execute workflow**.
2. The execution pauses at **Wait for approval (resume webhook)**. Open the staged item from
   **Deterministic draft (inline logic)**: it contains `runId`, `payloadHash` (64 hex),
   `expiresAt` (+24 h) and `resumeUrl`. Nothing has been moved: `result.dryRun === true`.
3. Resume it with the binding (use the exact values from the staged item):

```bash
curl -sS -X POST "$RESUME_URL" -H 'content-type: application/json' -d '{
  "approve": true, "actor": "Demo Teacher",
  "runId": "<runId>", "payloadHash": "<payloadHash>", "expiresAt": "<expiresAt>"
}'
```

Expected after resume: **Verify approval binding** → `approved: true`; **Build result (from approval)**
→ `status: "succeeded"`, `approval.bound: true`, `approval.actor: "Demo Teacher"`,
`effectReceipts: []`, and `note` stating that no external effect connector ships.

Negative checks (each should end `status: "rejected"` with `approval.bound: false`):

| Change in the POST body | Expected `errorCode` | Expected `errors` contains |
|---|---|---|
| `"approve": false` | `APPROVAL_INVALID` | `NOT_APPROVED` |
| different `runId` | `APPROVAL_INVALID` | `RUN_MISMATCH` |
| `payloadHash` of `"0"`×64 | `APPROVAL_INVALID` | `PAYLOAD_HASH_MISMATCH` |
| `expiresAt` changed | `APPROVAL_INVALID` | `EXPIRY_MISMATCH` |
| resume after `expiresAt` | `APPROVAL_EXPIRED` | `APPROVAL_EXPIRED` |

If your n8n build shows a different Wait resume URL shape, the binding checks are unchanged —
only the transport differs. Note what you saw in `HANDOFF.md`.

## 6. Signed webhook (G3 evidence) — R13 + mock receiver

```bash
curl -sS http://127.0.0.1:9000/health          # {"ok": true, ...}
```

In n8n open R13 → **Listen for test event** (or activate the workflow and use `/webhook/…`). Sign
one request with the same key that is in `deploy/.env` and POST it:

```bash
set -a; . deploy/.env; set +a
node -e 'import("./shared/code/ops.mjs").then(({signFeedback})=>{
  const body={topic:"Homework",message:"Fractions worksheet was clear. Contact me at parent@example.org",sentiment:"positive"};
  console.log(JSON.stringify({id:"demo-1",receivedAt:new Date().toISOString(),body,signature:signFeedback(process.env.PASSMARK_R13_WEBHOOK_SIGNATURE,body)}));
})' > /tmp/r13-request.json
curl -sS -X POST "http://127.0.0.1:5678/webhook-test/passmark-r13-feedback" \
  -H 'content-type: application/json' --data @/tmp/r13-request.json
```

Expected response item: `status: "succeeded"`, `result.accepted === 1`,
`result.aggregate.redactions === 1`, `result.containsRawMessages === false`, and the response must
**not** contain `parent@example.org`. Posting the same file twice within a minute exercises the
duplicate/rate-limit paths; editing the message without re-signing gives `UNAUTHENTICATED`.

Optional: forward an approved result to the mock receiver (shows a destination that hashes and
discards bodies):

```bash
curl -sS -X POST http://127.0.0.1:9000/inbox -H 'content-type: application/json' -d '{"receipt":"demo"}'
curl -sS http://127.0.0.1:9000/inbox     # metadata + sha256 only; no body stored
```

## 7. Idempotency schema (optional, SQL)

`passmark.runs` enforces one row per `(tenant_id, workflow_id, idempotency_key)`; a replay of the
same key inserts nothing. The claim/approve/finalise statements are at the bottom of
`migrations/001_passmark_runs.sql`. Wiring those statements into a Postgres node is left to you —
the exports do not ship a Postgres node or credentials.

## 7b. Check retention on the live instance (G3 evidence)

```bash
docker compose exec -T n8n printenv EXECUTIONS_DATA_PRUNE EXECUTIONS_DATA_MAX_AGE EXECUTIONS_DATA_PRUNE_MAX_COUNT
# expect: true / 168 / 10000 (or the values you set in deploy/.env)
docker compose exec -T postgres psql -U n8n -d n8n -c 'SELECT status, count(*) FROM passmark.runs GROUP BY status;'
docker compose exec -T postgres psql -U n8n -d n8n -c 'SELECT id, workflow_id, error_code, created_at FROM passmark.dead_letter ORDER BY id DESC LIMIT 5;'
```

Expected: pruning is enabled with a bounded age, `passmark.runs` shows the run statuses you created,
and `passmark.dead_letter` holds no names, message text or keys. n8n prunes on its own schedule, so
old executions may take a while to disappear — note what you observed rather than assuming. For a
deliberate failure record, use the shared error workflow output (runId/workflowId/errorCode only)
and insert it as shown in `docs/en/recovery.md` §2.

## 8. Record the evidence

Edit `HANDOFF.md` → gates table: set **G1** and **G3** to PASS with the date, the `n8n --version`
output, and any deviation from the expectations above. If something failed, write what failed —
an honest PENDING is better than an unverified PASS. Keep any evidence rows that are already there
when you merge a new drop.

## 9. Stop / clean up

```bash
docker compose down        # stop, keep demo volumes
docker compose down -v     # stop and delete demo volumes (workflows, credentials, demo data)
```
