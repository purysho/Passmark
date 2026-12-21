-- Passmark idempotency + dead-letter schema (PostgreSQL 13+; the demo image is postgres 16).
-- Applied automatically by the postgres image on first start (mounted at /docker-entrypoint-initdb.d).
-- To apply to an existing demo volume:
--   docker compose exec -T postgres psql -U n8n -d n8n < deploy/migrations/001_passmark_runs.sql

CREATE SCHEMA IF NOT EXISTS passmark;

CREATE TABLE IF NOT EXISTS passmark.runs (
  run_id              text PRIMARY KEY,
  tenant_id           text NOT NULL DEFAULT 'local',
  workflow_id         text NOT NULL CHECK (workflow_id ~ '^R(0[1-9]|1[0-5])$'),
  idempotency_key     text NOT NULL CHECK (position(':' in idempotency_key) > 1),
  payload_hash        text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  status              text NOT NULL DEFAULT 'awaiting_approval' CHECK (status IN (
                        'queued','validating','running','awaiting_approval','approved',
                        'committing','succeeded','rejected','expired','failed','uncertain')),
  approval_actor      text,
  approval_expires_at timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  -- One row per (tenant, workflow, idempotencyKey): a replayed key can never start a second run.
  CONSTRAINT passmark_runs_idempotency_unique UNIQUE (tenant_id, workflow_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS passmark_runs_status_idx ON passmark.runs (status);
CREATE INDEX IF NOT EXISTS passmark_runs_workflow_idx ON passmark.runs (workflow_id);

-- Sanitised failure records only: runId / workflowId / error category / timing. No names, raw rows or keys.
CREATE TABLE IF NOT EXISTS passmark.dead_letter (
  id          bigserial PRIMARY KEY,
  run_id      text,
  workflow_id text,
  error_code  text NOT NULL,
  detail      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION passmark.touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS passmark_runs_touch ON passmark.runs;
CREATE TRIGGER passmark_runs_touch
  BEFORE UPDATE ON passmark.runs
  FOR EACH ROW EXECUTE FUNCTION passmark.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Claiming a run idempotently (run this from your n8n Postgres node or app):
-- returns the new run_id exactly once; a replay of the same key returns 0 rows.
--
--   INSERT INTO passmark.runs (run_id, tenant_id, workflow_id, idempotency_key, payload_hash, status, approval_expires_at)
--   VALUES ($1, $2, $3, $4, $5, 'awaiting_approval', $6)
--   ON CONFLICT (tenant_id, workflow_id, idempotency_key) DO NOTHING
--   RETURNING run_id;
--
-- Recording a verified approval (single transition out of awaiting_approval, hash + expiry enforced):
--
--   UPDATE passmark.runs
--      SET status = 'approved', approval_actor = $2
--    WHERE run_id = $1 AND status = 'awaiting_approval'
--      AND payload_hash = $3 AND approval_expires_at > now()
--   RETURNING run_id;
--
-- Recording the final state:
--
--   UPDATE passmark.runs SET status = $2 WHERE run_id = $1 AND status IN ('approved','committing');
--
-- Expiring stale approvals (safe to run on a schedule):
--
--   UPDATE passmark.runs SET status = 'expired'
--    WHERE status = 'awaiting_approval' AND approval_expires_at < now();
-- ---------------------------------------------------------------------------
