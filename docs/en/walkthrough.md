# Teacher walkthrough and clean install (gate G5, with G6 browser checks)

This page is the **G5 script**: a short, honest walkthrough for a teacher or technician who has never
seen Passmark, plus the clean-install steps on your own n8n. It is split into three parts so you can
see exactly what has been checked for you and what only you can check on your own machine.

| Part | Who runs it | Status in v1.0.0 |
|---|---|---|
| **A. Browser walkthrough** — the built site and both labs in a real browser | Automated by `npm run test:e2e` (Playwright, test-only harness) | **Automated and passing** (8/8 checks in the v1.0.0 build and in CI run #7/#8) |
| **B. Clean install** — pinned n8n demo, import inactive, run the R05 fixture | You, on your own machine (Docker + n8n) | **Owner-run** — follow `deploy/README.md`; record the evidence row in `HANDOFF.md` |
| **C. Teacher session** — a colleague follows Parts A + B and a short import | You, with a teacher | **Owner-run** — use the notes template below and paste the result into `HANDOFF.md` |

Synthetic data only. Do not paste real pupil names, scores or feedback into a session that will be
recorded as evidence.

---

## Part A — Browser walkthrough (about 5 minutes, no install)

Open the public site (or serve `public/` locally; the site assumes it lives under `/Passmark/`, as
on GitHub Pages). Every step below is what the automated e2e suite checks, so you can use this list
as a script for a colleague.

1. **Home page.** The hero reads “Passmark does the sorting. You keep the judgement.” Further down
   there are **15 workflow cards**, the Get it section with one-click download cards for Windows,
   macOS and Linux (GitHub Releases links, 404 until tag `v1.0.0` publishes), the status table
   (current release build, tests, gates), the FAQ and the footer. Every local link is relative, so
   the site works from a project subpath; the only absolute links are the three Release downloads.
2. **Hero buttons.** “See all 15 workflows” scrolls to the catalogue. “Try R05 → R06 → R04 live”
   opens the lab; “← Passmark home” brings you back.
3. **Lab: R05 → R06 → R04** (`lab.html`). Press **Run R05 → R06 → R04** with the CSV as it is.
   You should see:
   - `R05 result: 3/5 valid, 2 row(s) flagged`, with issue codes `SCORE_OUT_OF_RANGE` (12/10) and
     `BLANK_ID` (the row with no student id);
   - an R06 delta of **+10 percentage points** (8/10 → 9/10), never “+10 % growth”;
   - `R04 drafts (2) — NOT SENT`, two drafts, and `SYN-099` listed as `not approved — excluded`
     with its observation text never shown;
   - the source CSV in the box is unchanged.
4. **Chinese drafts.** Choose **zh-CN 中文** as the locale and run again: the drafts start
   `尊敬的家长：` and end `此致` / `班主任`; no English draft text appears.
5. **Workflow lab** (`lab-workflows.html`). Pick each of R01, R02, R03, R07, R12, R08, R09, R10,
   R11, R13, R14, R15 and press **Run workflow**. Each returns a JSON result headed
   `Result — <id>`. The sensitive-notes checkbox appears **only** for R07.
6. **R13 feedback collector.** With the R13 fixture: one request is accepted, two are rejected
   (one is `UNAUTHENTICATED` because the body was edited after signing), `containsRawMessages` is
   `false`, the email address and phone number are both counted as redactions, and no raw message
   text appears anywhere on the page.
7. **R07 substitute pack.** Run it with the box unticked: the note content is absent and only a
   count of withheld notes is returned (`sensitiveIncluded: false`). Tick the explicit authorisation
   box and run again: the note is now included for the teacher’s pack (`sensitiveIncluded: true`),
   and the result is still copy-only.
8. **Phone (390 px wide).** The menu button opens and closes the navigation (Escape closes it too),
   both labs still run, and no page scrolls sideways.

### What you should see (v1.0.0)

These are the same four screenshots the README embeds, captured from the built site served under
`/Passmark/` by `npm run test:e2e -- --shots docs/assets` at v1.0.0 — not mock-ups.

| Step | What the v1.0.0 site shows |
|---|---|
| 1 — home page (1280 px) | ![Passmark home page: “Passmark does the sorting. You keep the judgement.”](../assets/site-home.png) |
| 3 — R05 → R06 → R04 lab, full page: 3/5 valid, +10 percentage points, two drafts marked NOT SENT | ![R05 → R06 → R04 lab result](../assets/site-lab.png) |
| 6 — workflow lab, R13 result: 1 accepted, 2 rejected (one UNAUTHENTICATED), containsRawMessages false, 2 redactions | ![Workflow lab showing the R13 feedback collector result](../assets/site-workflows-lab.png) |
| 8 — phone (390 px): menu button in the header, no sideways scrolling | ![Home page at phone width](../assets/site-mobile.png) |

Steps 2, 4, 5 and 7 have no screenshot here; `tests/e2e/run.mjs` asserts their exact text.

### Running the walkthrough yourself (optional)

The e2e suite is `tests/e2e/run.mjs`. It serves `public/` under `/Passmark/` and fails on any
console error, page error, failed request, HTTP ≥ 400 or request outside `/Passmark/`. Playwright is
a **test-only harness**, pinned in `tests/e2e/harness.json`; it is never a project dependency and is
never packaged:

```bash
PW=$(node -p "require('./tests/e2e/harness.json').playwright")
npm install --no-save --package-lock=false "playwright@$PW"
npx playwright install --with-deps chromium
npm run test:e2e                                   # 8 browser checks
npm run test:e2e -- --shots docs/assets            # also refresh the README screenshots
```

CI runs the same suite in the `e2e` job. The README screenshots shown above
(`docs/assets/site-home.png`, `site-lab.png`, `site-workflows-lab.png`, `site-mobile.png`) are
regenerated by that `--shots` run from the real site served under `/Passmark/` — not mocked up. Run
it whenever the site copy changes so the README and this page show the current version.

---

## Part B — Clean install on your own n8n (owner-run)

Docker and a live n8n are deliberately not part of the build environment, so these steps are yours.
Full detail, expected output and the live retention check are in [`deploy/README.md`](../../deploy/README.md).

1. Copy `deploy/env.example` to `deploy/.env` and set `DB_PASSWORD` and `N8N_ENCRYPTION_KEY`
   (optionally `PASSMARK_R13_WEBHOOK_SIGNATURE` for R13), or let the one-click launcher /
   `sh deploy/launchers/init-env.sh` do it with random secrets. Never commit `deploy/.env`.
2. From `deploy/`, run `docker compose up -d --build`. Images are pinned by digest and ports bind
   to `127.0.0.1` only. Run `docker compose images` and record the resolved digests.
3. Import `shared/error-workflow.json`, then `workflows/R05/export.json`. It arrives **inactive**.
   Set the error workflow in its settings.
4. Execute R05 manually with `workflows/R05/fixture.json` as the trigger item. Expect
   `status: "succeeded"`, `version: "1.0.0"`, `valid.length === 2`, issues `SCORE_OUT_OF_RANGE` and
   `BLANK_ID` — matching `workflows/R05/expected.json`.
5. Import one gated workflow (for example `workflows/R06/export.json` or `workflows/R10/export.json`),
   run the fixture, and confirm it pauses at **Wait for approval (resume webhook)**. Resume it with
   `{approve, actor, runId, payloadHash, expiresAt}` from the staged item; then repeat with a
   changed `payloadHash` and confirm `rejected` (`APPROVAL_INVALID`).
6. Record `n8n --version`, the digests, anything that deviated, and the date in the evidence table
   below.

---

## Part C — Teacher session script and notes (owner-run)

Use one 20–30 minute session with a colleague who teaches, on a machine that is not yours.

1. **Five minutes, no install:** walk through Part A steps 1–4 on the public site. Ask: *could you
   tell what is a draft and what was sent?* (Correct answer: nothing is sent; every draft says
   `NOT SENT`.)
2. **Five minutes, the labs:** Part A steps 5–7. Ask: *what happens if you edit the R13 message
   before sending?* (Correct answer: the signature check rejects it as `UNAUTHENTICATED`, and no
   raw message text appears.)
3. **Ten minutes, your own n8n:** Part B steps 3–5 together. Let the teacher do the import and the
   approval resume themselves.
4. **Close:** note anything that needed explaining twice; that is the next documentation fix.

### Evidence table (paste into `HANDOFF.md` when done)

| Gate | What was run | Who | Date | Result / notes |
|---|---|---|---|---|
| G5 — browser walkthrough | `npm run test:e2e` (or Part A by hand) |  |  |  |
| G5 — clean install | `deploy/README.md` Part B, steps 1–6 |  |  |  |
| G5 — teacher session | Part C, steps 1–4 |  |  |  |
| G6 — CI e2e job | `e2e` job green on `main` |  |  |  |

### What to record

- `n8n --version` and the resolved image digests from `docker compose images`.
- Which exports you imported and whether R05 matched `expected.json`.
- Whether the gated workflow paused and whether a tampered approval was rejected.
- For the teacher session: what confused the teacher, and what you changed in the docs afterwards.
- Do **not** record real pupil data, names, credentials or `.env` contents.

## What this does not prove

- The v1.0.0 build ran `npm run test:e2e` in a disposable Linux job with Chromium headless and
  locally fetched system libraries; the GitHub CI `e2e` job (`ubuntu-latest`, `npx playwright
  install --with-deps chromium`) has also run green on `main` (runs #7 and #8, see `HANDOFF.md`).
- The one-click launchers were **not executed** in the build workspace (no Docker there). CI
  syntax-checks the shell scripts and runs `init-env.sh` against a temporary copy; a real launcher
  run on Windows/macOS/Linux with Docker is still owner-run evidence — add it to the evidence log.
- Part A covers the browser site and the pure logic copied into the labs. It does not exercise n8n
  itself; that is Part B and the G1/G3 rows in `HANDOFF.md`.
- A clean install being reproducible once is evidence, not a guarantee for every n8n version — the
  exports target n8n ≥ 1.70.0.
