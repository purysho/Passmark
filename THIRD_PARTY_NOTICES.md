# Third-party notices

- **Passmark-authored workflows & code:** proposed MIT (see LICENSE), subject to dependency/licence audit (gate G0).
- **n8n:** licensed under the Sustainable Use License (not MIT). Passmark distributes workflow JSON + installation instructions only — no n8n binaries, no hosting/white-labelling claim. A paid hosted/UI offering needs fresh licence assessment and written clarification. References (checked 20 Dec 2026): https://support.n8n.io/article/can-i-use-your-license-for-my-use-case · https://github.com/n8n-io/n8n-docs/blob/main/docs/n8n-community-license/license-faq.md
- **Docker demo images** (`postgres:16-alpine`, `n8nio/n8n:1.70.0`, `python:3.12-alpine`): upstream images referenced in `deploy/compose.yaml` and `deploy/mock-receiver/Dockerfile`, **pinned by multi-arch index digest** (resolved from Docker Hub on 20 Dec 2026); their licences apply to the images themselves. No `:latest` tags. Passmark does not redistribute these images.
- No other runtime dependencies: Passmark core/tests use the Node.js standard library only.
