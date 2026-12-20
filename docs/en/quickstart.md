# Passmark quick start (en-GB)

1. **Browser lab first (2 min):** open `lab.html`, run R05→R06→R04 on synthetic CSV. 8/10→9/10 shows +10 percentage points; the bad rows (12/10, blank ID) are flagged; parent drafts are **not sent**.
1b. **Workflow lab (R01–R03, R07–R15):** open `lab-workflows.html` — pick a workflow, edit the synthetic fixture and run: move plan with undo, missing-resource list, Markdown digest draft, substitute pack (sensitive notes excluded unless ticked), DST-aware weekly checklist, assignment tracker, versioned backup plan, curriculum coverage, staged distribution, signed feedback webhook (tampering is rejected as `UNAUTHENTICATED`), calendar preview, workload report. Nothing is moved, sent or written.
2. **Local demo:** `cp deploy/env.example deploy/.env` (set strong secrets), `cd deploy && docker compose up -d` — n8n binds to loopback only.
3. **Import:** Workflows → Import from File → pick `workflows/R05/export.json`. It arrives **inactive**. Compare a manual dry-run against `fixtures/synthetic/R05.json` / `expected.json`.
4. **Chain:** feed R05 valid output into R06 (same assessment only), then approved observations into R04. Approve at the Wait node; payload changes invalidate approval (hash-bound).
5. **Checks:** `npm ci && npm test && npm run validate && npm run smoke` — all must pass before you trust a run.
6. **Before real data:** read SECURITY.md; get institutional legal review; keep encryption key separate from backups; disable/minimise execution-data retention.

中文版见 `docs/zh-CN/quickstart.md`.
