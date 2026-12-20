# R12 — Weekly preparation

Timezone-aware weekly checklist with deadlines, dependencies and duplicate prevention.

**What it saves:** the repetitive step around this job; judgement stays with the teacher.

- **Trigger:** weekly
- **Inputs:** timetable, tasks, IANA timezone
- **Outputs:** checklist
- **Approval/recovery:** none (checklist). Dry-run first; external effects: none (checklist).
- **Sensitivity:** internal. Synthetic fixture only in this repo.
- **Logic:** implemented and unit-tested in `shared/code/workflows.mjs` → `weeklyChecklist`; try it in `public/lab-workflows.html`.

## 5-minute synthetic example

1. Import `export.json` into your n8n — it arrives **inactive**.
2. Open `fixture.json`, run manually with dry-run on.
3. Compare with `expected.json` (semantic match, not byte match).

## Credentials & scopes

None bundled. If your instance needs a destination, add your own least-privilege credential in n8n's store; exports contain no keys.

## Failure recovery

Shared error workflow receives sanitised metadata only (no names/raw rows). Fix input, replay from validated checkpoint. Uncertain external outcomes are reported `uncertain`, never `succeeded`.

## Uninstall

Deactivate, delete the workflow in n8n, delete retained artefacts per your policy. See SECURITY.md.
