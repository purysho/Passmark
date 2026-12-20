# Release contract (playbook §1/§8)

| Artefact | Produced by | Published when |
|---|---|---|
| `Passmark-v<version>.zip` | `npm run package` (allowlist + SHA256SUMS) | `v1.0.0` tag only |
| `SHA256SUMS.txt` (inside zip) | package.mjs, verified in CI | `v1.0.0` tag only |

- Tag must equal `package.json` version; workflow refuses otherwise.
- `workflow_dispatch` builds artefacts only — it never publishes a Release (playbook mistake #5).
- Site download buttons therefore 404 until the first tag — **by design** (mistake #1). README carries the status note.
- Bump checklist: version in package.json + package-lock.json + CHANGELOG + HANDOFF + ROADMAP + README + `public/content.js` + quickstarts; copy `shared/code/*.mjs` → `public/`; re-pin Docker digests; regenerate catalogue if changed; `npm run package` + source ZIP + archive assertions (§9).
