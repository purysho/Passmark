# Changelog

## 1.0.0-preview — 2026-12-20
- All 15 workflow directories generated (export.json import-inactive, input/output schemas, fixture, expected, manifest, README) via `scripts/generate-catalogue.mjs`.
- Vertical slice R05→R06→R04: pure core in `shared/code/core.mjs`, 9 unit tests, smoke gate, browser lab (`lab.html`, en-GB/zh-CN).
- Shared run/result/approval schemas, sanitised error workflow, Docker loopback demo (pinned-version images, digest pinning TODO), validate/package scripts, CI workflows, bilingual quickstarts.
- Known pending: G0 licence audit evidence, G1 clean pinned-instance import, G3 scheduled/error-path runtime tests, G5 teacher walkthrough — see HANDOFF.md. Not yet tagged/pushed.
