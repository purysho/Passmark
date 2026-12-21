# 在真实 n8n 实例上运行 Passmark（简体中文）

自 v0.0.5 起，每个 `workflows/Rxx/export.json` 都是可用的 n8n 工作流，而不是占位脚手架：

- **Validate envelope** 内联了 `validateRun`（来自 `shared/code/core.mjs`）：接受完整运行信封，或把裸载荷包装为手动信封（`dryRun: true`）。
- **Deterministic draft (inline logic)** 内联该工作流的纯逻辑（由 `scripts/n8n-code.mjs` 从 `shared/code/*.mjs` 生成），并计算 `payloadHash = sha256(canonicalJson({workflowId, runId, result}))`。
- 需审批的工作流（R01、R02、R03、R06、R07、R09、R10、R11、R14）会在 **Wait for approval (resume webhook)** 暂停。**Verify approval binding** 校验：`approve === true`、`actor` 非空、`runId` 一致、`payloadHash` 与暂存结果重新计算的值常量时间匹配、`expiresAt` 一致且未过期。任何不符 → `rejected`（`APPROVAL_INVALID` / `APPROVAL_EXPIRED`）。
- 仅报告/草稿类工作流（R04、R05、R08、R12、R13、R15）结束于 **Build result (no approval needed)**。
- **Passmark 不附带任何外部写入连接器。** 审批通过后，除非你自己接入连接器，否则不会发送、移动或写入任何内容。

## 两种运行方式

1. **本地演示（仅本机回环）：** 按 `deploy/README.md` 操作 —— 摘要固定的 n8n 1.70.0 + PostgreSQL 16 + 模拟接收端，并提供取得 G1（干净导入）与 G3（审批/错误处理）证据的具体步骤。
2. **自己的实例：** 导入 `workflows/Rxx/export.json`（导入后未激活），设置共享错误工作流；可选执行 `deploy/migrations/001_passmark_runs.sql` 获得幂等表。清单中记录的最低版本为 `1.70.0`。

## R13 签名密钥

R13 只从环境变量 `PASSMARK_R13_WEBHOOK_SIGNATURE` 读取 HMAC 密钥（演示 compose 为此设置了 `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`）。未设置时会失败关闭并返回 `NO_SIGNING_SECRET`。请求使用 `shared/code/ops.mjs` 中的 `signFeedback` 对请求体的规范化 JSON 做 HMAC-SHA256 签名；向 Webhook 路径 `passmark-r13-feedback` 发送 `{id, receivedAt, body, signature}` 即可直接校验（重放窗口、重复 ID、速率限制、字段白名单、大小上限、脱敏；仅输出聚合结果）。

## 已验证与未验证

| 构建过程已验证 | 构建过程未验证 |
|---|---|
| 内联的 Code 节点 JavaScript 可运行，且 15 个工作流的输出与 `shared/code` 完全一致 | 将导出文件导入真实 n8n 实例（G1） |
| 审批绑定只接受与暂存载荷完全一致、含审批人且未过期的确认 | 真实 Wait 节点的恢复传输方式（G1/G3） |
| 信封拒绝、R13 失败关闭与签名请求处理 | 运行时重试/超时与执行数据清理行为（G3） |

请把 G1/G3 的结果记录到 `HANDOFF.md`。

English version: `docs/en/n8n-runbook.md`.
