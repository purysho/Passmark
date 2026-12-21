# Release contract (playbook §1/§8)

| Artefact | Produced by | Published when |
|---|---|---|
| `Passmark-v<version>.zip` | `npm run package` (allowlist + SHA256SUMS inside) | `v1.0.0` tag only |
| `Passmark-Windows.zip` | `npm run package:os` (same allowlist + `Start-Passmark.cmd` + `START-HERE.txt`, extracts to `Passmark/`) | `v1.0.0` tag only |
| `Passmark-macOS.tar.gz` | `npm run package:os` (`Start-Passmark.command`, extracts to `Passmark/`) | `v1.0.0` tag only |
| `Passmark-Linux.tar.gz` | `npm run package:os` (`start-passmark.sh`, extracts to `Passmark/`) | `v1.0.0` tag only |
| `SHA256SUMS.txt` | `npm run package:os` (release-level: one line per asset above) | `v1.0.0` tag only |

- Tag must equal `package.json` version; the workflow refuses otherwise.
- `workflow_dispatch` builds artefacts only — it never publishes a Release (playbook mistake #5).
- Release first, buttons second: the README one-click badges and the site download cards point at `https://github.com/purysho/Passmark/releases/latest/download/<asset>`, so they return 404 until the first `v*` tag publishes a Release — **by design** (mistake #1). README carries the status note.
- The Release workflow builds both package steps, verifies every archive (zip/tar integrity, single `Passmark/` root, executable launcher bits, no forbidden paths, `SHA256SUMS.txt` matches the four assets) and then creates the Release with all five files.
- CI (`gate` job) runs `npm run package` + `npm run package:os` and asserts the same things on every push, so a broken bundle fails before tagging; it also syntax-checks the shells and runs `init-env.sh` in a temp copy to prove it writes random secrets and never overwrites an existing `.env`.
- Launchers are unsigned scripts that require Docker (Desktop or Engine + Compose v2); they create `deploy/.env` with random secrets if missing, run `docker compose up -d --build` in `deploy/` and open `http://127.0.0.1:5678`. Nothing else is downloaded.
- Bump checklist: version in package.json + package-lock.json + CHANGELOG + HANDOFF + ROADMAP + README + `public/content.js` + quickstarts; copy `shared/code/*.mjs` → `public/`; re-pin Docker digests; regenerate catalogue if changed; `npm run package` + `npm run package:os` + source ZIP + archive assertions (§9).
