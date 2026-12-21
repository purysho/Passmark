# Security & privacy

## Responsibilities
Teacher/institution owns credentials (n8n credential store, least-privilege scopes), legal basis for any real pupil data, retention policy, and reverse-proxy/TLS for non-loopback use. Passmark makes **no blanket compliance claim** (GDPR/UK GDPR, FERPA, local child-data rules vary) — obtain institutional legal review before real deployment.

## Controls shipped
- Dry-run by default; exports contain no credentials and import inactive.
- Path allowlist after symlink-aware resolution on the n8n side; CSV formula-injection guard (`shared/code/core.mjs: csvSafe`); oversized/malformed input rejected at envelope validation.
- R13 verifies an HMAC-SHA256 signature over canonical JSON of the request body (replay window, duplicate id, rate limit, field allowlist, size cap, email/phone redaction; aggregate output only). Its signing key is read **only** from the environment variable `PASSMARK_R13_WEBHOOK_SIGNATURE` — never from the request payload — and an unset key fails closed (`NO_SIGNING_SECRET`). Put a TLS reverse proxy in front for any non-loopback use.
- Sanitised error workflow: runId/workflowId/errorCode only — never names, raw rows or keys. Demo retention default 7 days (`EXECUTIONS_DATA_MAX_AGE=168` hours in `deploy/compose.yaml`).
- Approvals bind actor, payload hash, expiry and run ID. In the n8n export, `Verify approval binding` requires `approve === true`, non-empty `actor`, matching `runId`, constant-time match of the `payloadHash` **recomputed from the staged result**, and a matching, unexpired `expiresAt` (default TTL 24 h). A changed payload ⇒ approval invalid (`STAGED_PAYLOAD_ALTERED` / `PAYLOAD_HASH_MISMATCH`); a late approval ⇒ `APPROVAL_EXPIRED`. Ambiguous external timeout ⇒ `uncertain`, reconcile before retry (max 3 retries, bounded backoff; no blind retry of validation/auth failures).
- The demo mock receiver never stores, echoes or logs request bodies — only metadata and a sha256.
- No telemetry by default; AI optional/off by default; no pupil data to external models by default.

## Procedures
- **Backups:** back up PostgreSQL + n8n data; encryption key stored **separately** from backups; test restore with synthetic data (HANDOFF G5).
- **Deletion:** delete execution data in n8n, remove exported artefacts, rotate credentials if exposed.
- **Reporting:** open a private issue / contact maintainer before public disclosure; do not attach real pupil data to reports.
