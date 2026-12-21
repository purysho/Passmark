# 恢复手册：数据保留、死信、重放与结果不确定（简体中文）

面向在自己的 n8n 上运行 Passmark 的教师或技术人员。以下操作不依赖任何托管服务。SQL 示例对应
`deploy/migrations/001_passmark_runs.sql` 中的表结构（`passmark.runs`、`passmark.dead_letter`）；
n8n 操作步骤适用于任意实例。

> English version: [`docs/en/recovery.md`](../en/recovery.md)。威胁模型（英文）：[`docs/en/threat-model.md`](../en/threat-model.md)。

## 1. 默认保留策略（7 天）

| 配置项 | `deploy/compose.yaml` 默认值 | 含义 | 建议 |
|---|---|---|---|
| `EXECUTIONS_DATA_PRUNE` | `true` | 自动清理旧的 n8n 执行记录 | 处理学生数据的实例请保持 `true` |
| `EXECUTIONS_DATA_MAX_AGE` | `168`（小时，即 7 天） | 超过该时长的执行记录会被清理 | 保持在 `1`–`720` 之间。**`-1` 表示永久保留，不推荐** |
| `EXECUTIONS_DATA_PRUNE_MAX_COUNT` | `10000` | 执行记录数量上限 | 小型演示可调低（如 `500`） |

在 `deploy/.env` 中修改（该文件绝不提交），然后 `docker compose up -d` 生效。在自己的 n8n 实例上也可以直接设置同名环境变量。
`npm run validate` 会检查默认值：清理必须默认开启，保留时长必须在 1–720 小时之间。

实际含义：

- n8n 的执行数据（包括等待审批时暂存的条目）会在 7 天后被清理。审批 24 小时后过期，因此待审批条目通常在清理之前就已过期。
- `passmark.runs` 与 `passmark.dead_letter` **不会**被 n8n 自动清理；它们只保存经过脱敏的元数据（无姓名、无原始行、无密钥）。可按需定期清理：

```sql
-- 清理 90 天前已结束的运行记录，以及 30 天前的死信记录。
DELETE FROM passmark.runs
 WHERE status IN ('succeeded','rejected','expired','failed') AND updated_at < now() - interval '90 days';
DELETE FROM passmark.dead_letter WHERE created_at < now() - interval '30 days';
```

- 定期把过期未审批的记录标记为过期（可重复执行）：

```sql
UPDATE passmark.runs SET status = 'expired'
 WHERE status = 'awaiting_approval' AND approval_expires_at < now();
```

- 演示用的模拟接收端只保留元数据和 SHA-256，不保存请求体；其状态在内存中，重启即清空。

## 2. 失败记录在哪里

| 存储位置 | 内容 | 是否含个人信息 |
|---|---|---|
| n8n 执行列表 | 执行日志、节点输入输出、n8n 错误信息 | 有 —— 所以需要定期清理 |
| 共享错误工作流 | 只输出 `{runId, workflowId, errorCode}` | 无 |
| `passmark.runs` | 每个 `(tenant_id, workflow_id, idempotency_key)` 一行：状态、载荷哈希、审批人、过期时间 | 无 |
| `passmark.dead_letter` | `run_id`、`workflow_id`、`error_code`、`detail`（jsonb） | 只有你写入时才会有 —— 请不要写入 |

在错误处理节点中，或在查看错误工作流输出后手动写入死信：

```sql
INSERT INTO passmark.dead_letter (run_id, workflow_id, error_code, detail)
VALUES ($1, $2, $3, $4::jsonb);   -- detail 只放标识与时间，例如 {"attempt":3,"stage":"connector"}
```

**如果 `detail` 里出现学生姓名、消息正文、邮箱或凭据：** 按安全事件处理 —— 删除该行、轮换受影响的凭据并记录经过。
不要把 n8n 的原始错误载荷直接贴进 `detail`。

## 3. 从最后一个可用检查点重放死信

重放是**用同一输入发起一次新的运行**，不是把旧运行倒回去。它会重新经过校验和审批门，因此任何离开实例的操作仍需人工批准。

1. **查看记录。**

   ```sql
   SELECT id, run_id, workflow_id, error_code, detail, created_at
     FROM passmark.dead_letter ORDER BY id DESC LIMIT 20;
   ```

2. **先分类，再动手。**
   - *确定性失败*（`VALIDATION_FAILED`、`APPROVAL_INVALID`、`APPROVAL_EXPIRED`、HTTP 400/401/403/404/409/422、认证或校验失败、`NO_SIGNING_SECRET`）：先修原因（输入、凭据、时钟、配置），否则重放只会再次失败。
   - *未被处理*（HTTP 408/425/429/503，请求从未到达目标）：目标恢复可达后即可重放。
   - *结果不确定*（`UNCERTAIN`、超时、网络中断、HTTP 5xx、未分类）：**先看第 4 节**。在确认目标是否已执行之前，绝不重放。

3. **如使用 `passmark.runs`，先查运行记录。**

   ```sql
   SELECT run_id, status, payload_hash, approval_actor, approval_expires_at, updated_at
     FROM passmark.runs WHERE run_id = $1;
   ```

   - `failed`、`rejected`、`expired` 且没有回执 → 可以用**新的**幂等键重放。
   - `uncertain`、`committing`、`approved` 但没有回执 → **不要**重放，先对账（第 4 节）。
   - `awaiting_approval` 且尚未过期 → 无需重放；继续等待审批或让它过期。

4. **用派生幂等键重放。** `(tenant_id, workflow_id, idempotency_key)` 的唯一约束会阻止用旧键再开一次运行，所以请使用能标明来源的新键，例如 `<原键>:replay:1`。在 n8n 中：打开工作流，固定同一输入（原示例或信封），填入新键，先用 `dryRun: true` 运行一次确认草稿符合预期，再正式运行并照常审批。

5. **核对回执并闭环。** 只有拿到回执 ID（`receiptId`）才算成功。然后标记死信：

   ```sql
   UPDATE passmark.dead_letter
      SET detail = detail || jsonb_build_object('replayedAs', $2, 'replayedAt', now())
    WHERE id = $1;
   ```

**绝不**为了"让它通过"而关闭审批门，绝不复用 `uncertain` 运行的键，绝不把原始数据行复制到工单或死信表中。

## 4. 结果不确定：先对账，再重试

`shared/code/ops.mjs` 中的 `planRetry` 与 `reconcileOutcome` 固化了原则：**不确定 ≠ 成功**。
它们是你接入连接器时使用的纯函数；随附的导出文件不会调用它们。

| 目标端发生的情况 | `planRetry` 结果 | 你该做什么 |
|---|---|---|
| 已有回执 ID | `succeeded` / `none`（`RECEIPT_PRESENT`） | 完成，记录回执 |
| 400/401/403/404/405/409/410/413/422、校验或认证失败 | `failed` / `none`（`DEFINITIVE_FAILURE_NO_RETRY`） | 修复原因，不要用同一载荷重试 |
| 408/425/429/503 | `failed` / `retry`，按退避等待（`NOT_PROCESSED_RETRY_WITH_BACKOFF`），遵守 `Retry-After`（上限 60 秒） | 到时间后重试；3 次后停止（`RETRIES_EXHAUSTED_NOT_APPLIED`） |
| 超时、网络错误、5xx、无状态码、未分类 | `uncertain` / `reconcile`（`AMBIGUOUS_RECONCILE_BEFORE_RETRY` / `UNCLASSIFIED_OUTCOME_RECONCILE`） | **停下，先对账** |
| 结果不确定，但查询确认目标**并未执行** | `uncertain` / `retry`（`AMBIGUOUS_CONFIRMED_NOT_APPLIED`） | 按延迟重试；拿到回执前状态仍是 `uncertain` |
| 结果不确定且重试次数用尽 | `uncertain` / `none`（`RETRIES_EXHAUSTED_RECONCILE_MANUALLY`） | 由人工核对目标并定论 |

重试策略写死在代码中：`RETRY_POLICY = {maxRetries: 3, baseDelaySeconds: 2, maxDelaySeconds: 60}`
（带抖动的指数退避，受 `Retry-After` 上限约束）。

### 接入对账查询

```js
import { reconcileOutcome } from "./shared/code/ops.mjs";

// lookup(idempotencyKey) 向目标询问"这笔是否已经执行过？"
// -> {found: true, receiptId: "..."} | {found: false}
const decision = reconcileOutcome(outcome, () => destination.lookup(receiptKey));
// decision.reason：
//   RECONCILED_EFFECT_ALREADY_APPLIED        -> 成功，保留 decision.receiptId
//   RECONCILED_WITHOUT_RECEIPT_MANUAL_REVIEW -> 不确定，由人工决定
//   RECONCILIATION_FAILED                    -> 不确定，查询本身失败；稍后再试
//   AMBIGUOUS_CONFIRMED_NOT_APPLIED          -> 等 decision.delaySeconds 后重试
//   RETRIES_EXHAUSTED_RECONCILE_MANUALLY     -> 不确定，停止
// 其他 reason：按 planRetry(outcome) 的结果处理。
```

### `uncertain` 运行的人工处理清单

1. 找到该运行的幂等键（信封、`passmark.runs.idempotency_key` 或连接器日志）。
2. 在目标端按该键搜索（已发送邮件、LMS 发件箱、日历条目、目标文件夹）；目标支持时也按载荷哈希搜索。
3. **找到且有回执** → 把 `passmark.runs.status` 更新为 `succeeded` 并记录回执，不要再次发送。
4. **找到但没有回执** → 由人工决定：多数目标可以补发回执；不能补发的，把证据写入运行备注。
5. **未找到且还有重试次数** → 按 `reconcileOutcome` 给出的延迟重试，保持同一幂等键，便于之后仍能查到。
6. **未找到且重试已用尽** → 如果目标端记录是权威的，按 `failed`（`RETRIES_EXHAUSTED_NOT_APPLIED`）处理；否则保持 `uncertain` 并上报。没有证据时绝不手动把 `uncertain` 改成 `succeeded`。

## 5. 备份与恢复

- 备份 PostgreSQL（`n8n` 数据库与 `passmark` 模式）以及 n8n 数据卷。
- 把 `N8N_ENCRYPTION_KEY` 与备份**分开**保存：只有备份没有密钥，无法解出其中的凭据。
- 恢复到全新数据卷后，必须能成功执行一次使用已解密凭据的工作流才算完整。请用合成数据演练（`HANDOFF.md` 的 G5），并记录日期。
- `docker compose down -v` 会删除演示数据卷 —— 如需要请先导出数据库。

## 6. 事件速查

| 情况 | 首要动作 |
|---|---|
| 凭据泄露（提交进仓库、写进日志、粘贴出去） | **先轮换**（`openssl rand -hex 32`），再从文件和提交历史中移除，最后检查 n8n 执行记录有无滥用 |
| R13 密钥泄露 | 轮换 `PASSMARK_R13_WEBHOOK_SIGNATURE`；旧签名随即失效；清空已用请求 ID |
| 连接器发错对象或发错数据 | 先保留需要的证据，不要急着清除执行日志；按学校的隐私事件流程处理 |
| 死信中含个人信息 | 删除该行、记录事件、修复写入 `detail` 的代码；如含凭据立即轮换 |
| 怀疑连接器遭 SSRF | 停用该连接器调用，确认调用 `checkOutboundUrl` 时传入 `resolvedIps` 且每次重定向都复查；查看目标端日志 |

相关文档：[SECURITY.md](../../SECURITY.md) · [威胁模型（英文）](../en/threat-model.md) ·
[deploy/README.md](../../deploy/README.md) · [n8n 运行手册](n8n-runbook.md)。
