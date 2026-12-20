# R11 — Resource distributor

Stage a group-specific package; approve audience and exact payload hash before delivery.

**What it saves:** the repetitive step around this job; judgement stays with the teacher.

- **Trigger:** manual
- **Inputs:** group assignments, files
- **Outputs:** staged package + receipt
- **Approval/recovery:** audience+payload-hash. Dry-run first; external effects: staged package delivery.
- **Sensitivity:** internal. Synthetic fixture only in this repo.
- **Logic:** implemented and unit-tested in `shared/code/ops.mjs` → `stageDistribution`; try it in `public/lab-workflows.html`.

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
