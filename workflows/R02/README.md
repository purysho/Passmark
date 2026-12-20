# R02 — Lesson preparation

Match timetable grade/unit to the resource index and assemble a copy-only lesson folder.

**What it saves:** the repetitive step around this job; judgement stays with the teacher.

- **Trigger:** manual/calendar
- **Inputs:** timetable, resource index
- **Outputs:** assembled folder + missing-resource list
- **Approval/recovery:** copy-only. Dry-run first; external effects: copy-only folder assembly.
- **Sensitivity:** internal. Synthetic fixture only in this repo.
- **Logic:** implemented and unit-tested in `shared/code/workflows.mjs` → `prepareLessons`; try it in `public/lab-workflows.html`.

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
