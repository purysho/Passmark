# Security & privacy

## Responsibilities
Teacher/institution owns credentials (n8n credential store, least-privilege scopes), legal basis for any real pupil data, retention policy, and reverse-proxy/TLS for non-loopback use. Passmark makes **no blanket compliance claim** (GDPR/UK GDPR, FERPA, local child-data rules vary) — obtain institutional legal review before real deployment.

## Controls shipped
- Dry-run by default; exports contain no credentials and import inactive.
- Path allowlist after symlink-aware resolution on the n8n side; CSV formula-injection guard (`shared/code/core.mjs: csvSafe`); oversized/malformed input rejected at envelope validation.
- R13 webhook must be signed/authenticated (set header-auth credential in n8n), replay-window + rate-limit via your proxy/n8n settings; unexpected fields rejected.
- Sanitised error workflow: runId/workflowId/status/error-category/timing only — never names, tokens or raw rows. Demo retention default 7 days (sanitised logs).
- Approvals bind actor, destination, payload hash, expiry, run ID. Changed payload ⇒ approval invalid. Ambiguous external timeout ⇒ `uncertain`, reconcile before retry (max 3 retries, bounded backoff+jitter, honours Retry-After; no blind retry of validation/auth failures).
- No telemetry by default; AI optional/off by default; no pupil data to external models by default.

## Procedures
- **Backups:** back up PostgreSQL + n8n data; encryption key stored **separately** from backups; test restore with synthetic data (HANDOFF G5).
- **Deletion:** delete execution data in n8n, remove exported artefacts, rotate credentials if exposed.
- **Reporting:** open a private issue / contact maintainer before public disclosure; do not attach real pupil data to reports.
