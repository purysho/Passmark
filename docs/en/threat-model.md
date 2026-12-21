# Threat model (en-GB)

Gate **G0** evidence. Scope: everything Passmark ships — the 15 workflow exports, the pure logic in
`shared/code/*.mjs`, the scripts, the `deploy/` demo assets and the docs. n8n itself, the host, TLS,
and any connector *you* attach are outside the boundary (see "Out of scope").

This is a working document for a teacher or small school team, not a certification. It is reviewed
whenever a dependency, connector, webhook or approval/retry rule changes.

## Assets to protect

| Asset | Where it lives | Owner |
|---|---|---|
| Pupil / student personal data (scores, feedback text, observations, names) | Teacher's own files and n8n execution data | Teacher / institution |
| Credentials: `N8N_ENCRYPTION_KEY`, `DB_PASSWORD`, `PASSMARK_R13_WEBHOOK_SIGNATURE`, any connector credential | `deploy/.env` (git-ignored) or the n8n credential store | Teacher / institution |
| Integrity of outputs: drafts, move plans, approval bindings | n8n execution data, `passmark.runs` | Teacher / institution |
| Availability of the instance and its records | Docker host / n8n | Teacher / institution |
| Public source and release artefacts | GitHub repo, Pages site, Release ZIP | Maintainer |

## Actors and trust boundaries

| Actor | Trust | Notes |
|---|---|---|
| Teacher running Passmark | Trusted operator, may misconfigure | Dry-run by default; approval gates exist for them too |
| Pupil / parent / anonymous sender hitting R13 | Untrusted | Must prove possession of the HMAC key |
| Network attacker / malicious page | Untrusted | No outbound request happens unless a connector is attached |
| Input files (CSV, resource indexes, names) | Untrusted data | Parsed as data; never evaluated |
| Maintainer's CI and package step | Semi-trusted | Builds and checks artefacts; no secrets exist in the repo |

Boundaries crossed during a run:

1. **Input → envelope validation.** Everything enters through `Validate envelope`; oversized or malformed input is rejected before logic runs.
2. **Pure logic.** `shared/code/*.mjs` performs no network, file-system or clock writes. Plans and drafts only.
3. **Approval gate.** Nothing conversational reaches an external system without an approval bound to actor, run ID, payload hash and expiry.
4. **Connector (not shipped).** Any real send/move/write is code *you* attach. The security helpers in `shared/code/ops.mjs` exist for it.
5. **Instance ↔ network.** The demo binds to `127.0.0.1` only; any non-loopback use needs a TLS reverse proxy with authentication.

## Threats and controls

| # | Threat | Control shipped | Evidence | Residual risk / owner action |
|---|---|---|---|---|
| 1 | Path traversal or crafted filenames (R01, R09) | `safeName` strips separators, dot-runs, control characters and device names; `planBackup`/`organiseResources` skip any `..` path (`PATH_TRAVERSAL`); `isPathInside` normalises backslashes and rejects `..` segments, NUL bytes and empty roots | `tests/unit/security.test.js` (G4 traversal) | Lexical only. Set `N8N_RESTRICT_FILE_ACCESS_TO` (demo: `/data`) and keep symlinks out of watched folders |
| 2 | Malicious CSV: formula injection, prototype pollution, CRLF tricks | `csvSafe` prefixes `'` to `= + - @` (and tab/CR-led) values; `parseCsv` builds own-property rows, so `__proto__`/`constructor` headers cannot pollute prototypes; validators reject non-finite/out-of-range scores, blank IDs and duplicate keys | `tests/unit/security.test.js` (G4 malicious CSV) | The raw source file stays untouched; a teacher who re-exports without `csvSafe` loses the guard |
| 3 | Unauthorised webhook (R13): forged/missing signature, key in payload, replay, oversized body | Key read only from `PASSMARK_R13_WEBHOOK_SIGNATURE`; unset or empty → `NO_SIGNING_SECRET` (fails closed); caller-supplied `secret`/`key` is ignored; constant-time HMAC-SHA256 over canonical JSON; 300 s replay window; duplicate IDs and 5 requests / 60 s per execution; 2 000-byte body cap (`PAYLOAD_TOO_LARGE`); field allowlist; aggregate output only, `containsRawMessages: false` | `tests/unit/security.test.js`, `tests/unit/n8n-code.test.js` | Rate limit and replay memory are per execution, not shared across workers — use a TLS proxy and/or the `passmark.runs` table for cross-request limits |
| 4 | SSRF via an outbound connector you attach | `checkOutboundUrl(url, {allowedHosts, resolvedIps, allowedPorts})`: https only, no embedded credentials, port and host allowlists, blocks literal and resolved private, loopback, link-local/cloud-metadata, CGNAT, documentation, multicast, IPv6 ULA/link-local/NAT64/6to4/Teredo and IPv4-mapped ranges | `tests/unit/security.test.js` (G4 SSRF) | **Lexical only — no DNS lookup, no redirect following.** Resolve the hostname yourself, pass `resolvedIps`, and re-run the check on every redirect hop |
| 5 | Credentials leaking into logs, errors, tickets or Git | `redactSecrets` strips private keys, URL credentials, bearer/basic headers, `key=value` secrets and common token shapes; the shared error workflow keeps only `runId`/`workflowId`/`errorCode`; `npm run secret-scan` fails CI on 13 credential patterns (placeholders allowed) and never echoes values | `tests/unit/security.test.js`, `npm run secret-scan` | Pattern-based, not a guarantee for unusual formats. Never paste raw error bodies into tickets |
| 6 | Oversized or malformed payload | Envelope validation caps input; R13 caps bytes, field length, topic normalisation; workflow manifests bound retries (≤ 3) and timeouts (≤ 30 s) | `validate`, `tests/unit/security.test.js` | n8n has no global rate limit in the demo; keep the instance on loopback or behind a proxy |
| 7 | Ambiguous external outcome → double send | `planRetry` returns `state: "uncertain", action: "reconcile"` for timeouts, network errors, 5xx and unclassified outcomes; retries only after `reconciled: true`; max 3 retries with bounded jittered backoff and `Retry-After` cap; 4xx/auth/validation never retried; `reconcileOutcome` looks the effect up by idempotency key before any retry | `tests/unit/security.test.js`, `docs/en/recovery.md` | The lookup function is yours to implement; without it the run stays `uncertain` and waits for a human |
| 8 | Unapproved or altered action | Payload-hash approval gate: `approve === true`, non-empty actor, matching run ID, constant-time match of the hash **recomputed from the staged result** (tamper → `STAGED_PAYLOAD_ALTERED`), matching unexpired `expiresAt` (24 h); no external connector ships | `tests/unit/n8n-code.test.js` | Live Wait-node resume is evidenced by the owner's G1/G3 run (`deploy/README.md`) |
| 9 | Supply chain | Zero npm packages (Node.js built-ins only), Python stdlib only, container images digest-pinned, `docs/dependency-inventory.md` regenerated and checked in CI. Playwright is a test-only harness pinned to an exact version in `tests/e2e/harness.json`, installed with `--no-save`, allowed by the inventory only inside `tests/e2e/`, and excluded from every archive | `npm run audit:deps -- --check`; CI `e2e` job checks `git diff --exit-code -- package.json package-lock.json` | Passmark does not audit n8n or the upstream images; re-check digests with `docker compose pull` |
| 10 | Sensitive data kept too long or too widely | Demo pruning defaults: `EXECUTIONS_DATA_PRUNE=true`, `EXECUTIONS_DATA_MAX_AGE=168` (7 days), `EXECUTIONS_DATA_PRUNE_MAX_COUNT=10000`, overridable in `deploy/.env`; mock receiver hashes and discards bodies | `validate`, `docs/en/recovery.md` | The teacher can override (including `-1` = keep forever, documented as not recommended) |
| 11 | Lost key or corrupted DB | Guidance to store `N8N_ENCRYPTION_KEY` separately from backups and test a restore with synthetic data | `SECURITY.md`, `docs/en/recovery.md` | Restore rehearsal (G5) is still pending |
| 12 | Secret committed to the repo | `secret-scan` in CI; no `.env` in source ZIPs; `validate` credential scan over workflows | `npm run secret-scan`, `validate` | History can only be cleaned by rotating the secret — do that first |

## Out of scope

- n8n internals, its CVEs, and the security of the host running Docker.
- TLS termination, SSO, network segmentation and institution-wide identity.
- Legal basis or compliance determination (GDPR / UK GDPR, FERPA, local child-data rules). Passmark makes no blanket compliance claim.
- AI providers: none is bundled, and none is required.

## Assumptions

- The instance is reachable only on loopback, or behind a TLS reverse proxy with authentication.
- Real pupil data is used only after institutional review and with retention settings you chose deliberately.
- Anyone who attaches a connector wires in `checkOutboundUrl`, `redactSecrets`, `planRetry` and `reconcileOutcome`.

## Review triggers

Add or change a dependency, image pin, webhook, connector, approval rule or retry rule → run
`npm test && npm run secret-scan && npm run audit:deps -- --check && npm run validate` and update
this file. Related: [SECURITY.md](../../SECURITY.md) · [recovery.md](recovery.md) ·
[dependency-inventory.md](../dependency-inventory.md) · [HANDOFF.md](../../HANDOFF.md).
