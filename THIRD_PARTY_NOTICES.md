# Third-party notices

Generated inventory with every module, image digest and licence: [`docs/dependency-inventory.md`](docs/dependency-inventory.md) (regenerate with `npm run audit:deps`, checked in CI with `--check`).

- **Passmark-authored workflows & code:** proposed MIT (see LICENSE); dependency/licence audit evidence is in the inventory (gate G0, v0.0.6) — zero npm packages, Node.js built-ins only, Python standard library only for the mock receiver.
- **n8n:** licensed under the Sustainable Use License (not MIT). Passmark distributes workflow JSON + installation instructions only — no n8n binaries, no hosting/white-labelling claim. A paid hosted/UI offering needs fresh licence assessment and written clarification. References (checked 20 Dec 2026): https://support.n8n.io/article/can-i-use-your-license-for-my-use-case · https://github.com/n8n-io/n8n-docs/blob/main/docs/n8n-community-license/license-faq.md
- **Docker demo images** (`postgres:16-alpine`, `n8nio/n8n:1.70.0`, `python:3.12-alpine`): upstream images referenced in `deploy/compose.yaml` and `deploy/mock-receiver/Dockerfile`, **pinned by multi-arch index digest** (resolved from Docker Hub on 20 Dec 2026); their licences apply to the images themselves — PostgreSQL Licence, Sustainable Use License and PSF-2.0 respectively. No floating tags. Passmark does not redistribute these images.
- **Node.js built-in modules** (`node:fs`, `node:crypto`, `node:test`, …): covered by the Node.js MIT licence; not bundled by Passmark.
- No other runtime dependencies.
