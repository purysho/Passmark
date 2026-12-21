# Passmark 快速开始（简体中文）

1. **先用浏览器实验室（2 分钟）：** 打开 `lab.html`，在教学演示 CSV 上运行 R05→R06→R04。8/10→9/10 显示为 **+10 个百分点**；错误行（12/10、空白学号）会被标记；家长信只是**草稿、不会发送**。
1b. **工作流实验室（R01–R03、R07–R15）：** 打开 `lab-workflows.html`，选择工作流、修改合成示例并运行：移动计划与撤销清单、缺失资源列表、周报 Markdown 草稿、代课包（默认排除敏感备注）、考虑夏令时的周准备清单、作业跟踪、版本化备份计划、课程目标覆盖、分组分发预演、带签名的反馈收集（篡改会被判为 `UNAUTHENTICATED`）、日历同步预览、工作量汇总。不会移动、发送或写入任何内容。
2. **本地演示：** `cp deploy/env.example deploy/.env`（设置 `DB_PASSWORD`、`N8N_ENCRYPTION_KEY`，可选 `PASSMARK_R13_WEBHOOK_SIGNATURE`），然后 `cd deploy && docker compose up -d --build`。镜像按摘要固定（n8n 1.70.0、PostgreSQL 16、模拟接收端使用 Python 3.12），端口仅绑定本机回环地址。完整步骤与预期证据见 `deploy/README.md`。
3. **导入：** n8n → Workflows → Import from File → 选择 `workflows/R05/export.json`，导入后默认**未激活**。把 `workflows/R05/fixture.json` 固定为手动触发器的输入并执行：应得到 `status: "succeeded"`、`valid.length === 2`，问题为 `SCORE_OUT_OF_RANGE` 与 `BLANK_ID`（与 `expected.json` 一致）。同时导入 `shared/error-workflow.json`，并在每个工作流的 Settings 中选择它作为错误工作流。
4. **串联与批准：** 把 R05 的有效输出交给 R06（只比较同一测验），再把经教师批准的观察交给 R04。需审批的工作流（R01、R02、R03、R06、R07、R09、R10、R11、R14）会在 **Wait for approval (resume webhook)** 暂停；向暂存项给出的恢复 URL POST `{approve: true, actor, runId, payloadHash, expiresAt}`。载荷被改动、run/哈希/过期时间不符或超时回复都会以 `rejected` 结束（`APPROVAL_INVALID` / `APPROVAL_EXPIRED`）。不附带任何外部写入连接器。详见 `docs/zh-CN/n8n-runbook.md`。
5. **检查：** `npm ci && npm test && npm run validate && npm run smoke && npm run secret-scan && npm run audit:deps -- --check` —— 全部通过后再信任结果（v0.0.7 共 63/63 项测试；密钥扫描覆盖 198 个文件，且不会输出匹配到的值）。如需运行浏览器 e2e，请按 `tests/e2e/harness.json` 中的固定版本临时安装仅测试用的 Playwright（`npm install --no-save --package-lock=false "playwright@<固定版本>" && npx playwright install --with-deps chromium`），然后运行 `npm run test:e2e`（8/8 项检查；见[教师走查](walkthrough.md)）。
6. **使用真实数据前：** 阅读 SECURITY.md 与[威胁模型（英文）](../en/threat-model.md)；完成学校法务/隐私审查；加密密钥与备份分开存放。数据保留默认开启：执行数据 7 天后清理（`EXECUTIONS_DATA_MAX_AGE=168`、开启清理、最多保留 10 000 条执行记录）——可在 `deploy/.env` 中修改，处理学生数据的实例切勿把时长设为 `-1`。失败或结果不确定时，请按[恢复手册](recovery.md)处理：先对账再重试，只从最后一个可用检查点重放死信。需要按 G5 门槛做完整走查（浏览器、干净安装、教师试用）时，请使用[教师走查](walkthrough.md)。

English version: `docs/en/quickstart.md`.
