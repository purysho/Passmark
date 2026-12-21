# 教师走查与干净安装（G5 门槛，含 G6 浏览器检查）

本页是 **G5 脚本**：面向从未见过 Passmark 的教师或技术人员的简短走查，以及在你自己 n8n 上的干净安装步骤。分为三部分，清楚区分哪些已替你验证、哪些只能由你在自己的机器上验证。

| 部分 | 由谁执行 | v1.0.0 状态 |
|---|---|---|
| **A. 浏览器走查** —— 在真实浏览器中检查站点与两个实验室 | 由 `npm run test:e2e` 自动执行（Playwright，仅测试用） | **已自动化并通过**（v1.0.0 构建中 8/8；CI 第 #7、#8 次运行同样通过） |
| **B. 干净安装** —— 固定版本的 n8n 演示、未激活导入、运行 R05 示例 | 你，在自己的机器上（需要 Docker 与 n8n） | **由仓库所有者执行** —— 按 `deploy/README.md` 操作，并把证据行记入 `HANDOFF.md` |
| **C. 教师试用** —— 同事按 A、B 两部分操作并完成一次导入 | 你与一位教师 | **由仓库所有者执行** —— 使用下方记录模板并把结果粘贴到 `HANDOFF.md` |

只使用合成数据。不要把真实学生姓名、成绩或反馈粘贴到需要作为证据保存的会话中。

---

## A 部分 —— 浏览器走查（约 5 分钟，无需安装）

打开公开站点（或在本地以 `/Passmark/` 前缀提供 `public/`，与 GitHub Pages 一致）。以下每一步都是自动 e2e 测试检查的内容，可以直接作为给同事的脚本。

1. **首页。** 主标题为 “Passmark does the sorting. You keep the judgement.”；向下有 **15 张工作流卡片**、“Get it” 区域中的 Windows、macOS、Linux 一键下载卡片（指向 GitHub Releases，在 `v1.0.0` 标签发布前返回 404）、状态表（当前发布版本、测试数、门槛）、常见问题与页脚。本地链接都是相对路径，因此站点可以从项目子路径访问；仅有的绝对链接是三个 Release 下载地址。
2. **主按钮。** “See all 15 workflows” 滚动到目录；“Try R05 → R06 → R04 live” 打开实验室；“← Passmark home” 返回首页。
3. **实验室：R05 → R06 → R04**（`lab.html`）。保持 CSV 不变，点击 **Run R05 → R06 → R04**，应看到：
   - `R05 result: 3/5 valid, 2 row(s) flagged`，问题代码为 `SCORE_OUT_OF_RANGE`（12/10）和 `BLANK_ID`（缺少学号的行）；
   - R06 的差值为 **+10 个百分点**（8/10 → 9/10），而不是“增长 10%”；
   - `R04 drafts (2) — NOT SENT`，共两封草稿；`SYN-099` 列为 `not approved — excluded`，其观察内容从不显示；
   - 输入框中的原始 CSV 未被修改。
4. **中文草稿。** 把语言切换为 **zh-CN 中文** 后再次运行：草稿以 `尊敬的家长：` 开头，以 `此致` / `班主任` 结尾，不出现英文草稿。
5. **工作流实验室**（`lab-workflows.html`）。依次选择 R01、R02、R03、R07、R12、R08、R09、R10、R11、R13、R14、R15 并点击 **Run workflow**，每个都返回以 `Result — <id>` 开头的 JSON 结果。敏感备注勾选框**只在 R07** 出现。
6. **R13 反馈收集。** 使用 R13 示例：1 个请求被接受，2 个被拒绝（其中一个因签名后内容被改动而返回 `UNAUTHENTICATED`），`containsRawMessages` 为 `false`，邮箱与电话各计为一次脱敏，页面上不出现任何原始消息文本。
7. **R07 代课包。** 不勾选时运行：备注内容不出现，只返回被排除的数量（`sensitiveIncluded: false`）。勾选明确授权后再次运行：备注被纳入教师使用的代课包（`sensitiveIncluded: true`），结果仍然只是复制计划。
8. **手机（宽 390 px）。** 菜单按钮可以打开/关闭导航（Esc 也可关闭），两个实验室仍可运行，页面不会横向滚动。

### 应看到的结果（v1.0.0）

以下四张截图与 README 中嵌入的相同，由 `npm run test:e2e -- --shots docs/assets` 在 v1.0.0 从 `/Passmark/` 下的真实站点截取，并非拼凑的示意图。

| 步骤 | v1.0.0 站点应显示的内容 |
|---|---|
| 1 —— 首页（1280 px） | ![Passmark 首页：“Passmark does the sorting. You keep the judgement.”](../assets/site-home.png) |
| 3 —— R05 → R06 → R04 实验室整页：3/5 有效、+10 个百分点、两封标注 NOT SENT 的草稿 | ![R05 → R06 → R04 实验室结果](../assets/site-lab.png) |
| 6 —— 工作流实验室 R13 结果：接受 1 个、拒绝 2 个（其中一个 UNAUTHENTICATED）、containsRawMessages 为 false、2 次脱敏 | ![工作流实验室显示 R13 反馈收集结果](../assets/site-workflows-lab.png) |
| 8 —— 手机（390 px）：页眉中有菜单按钮，页面不横向滚动 | ![手机宽度下的首页](../assets/site-mobile.png) |

第 2、4、5、7 步没有截图；其精确文本由 `tests/e2e/run.mjs` 断言。

### 自己运行走查（可选）

e2e 套件是 `tests/e2e/run.mjs`，它以 `/Passmark/` 前缀提供 `public/`，并在出现任何控制台错误、页面错误、失败请求、HTTP ≥ 400 或 `/Passmark/` 之外的请求时判定失败。Playwright 是**仅用于测试的工具**，版本固定在 `tests/e2e/harness.json`，永远不会成为项目依赖，也不会进入发布压缩包：

```bash
PW=$(node -p "require('./tests/e2e/harness.json').playwright")
npm install --no-save --package-lock=false "playwright@$PW"
npx playwright install --with-deps chromium
npm run test:e2e                                   # 8 项浏览器检查
npm run test:e2e -- --shots docs/assets            # 同时刷新 README 截图
```

CI 的 `e2e` 任务运行同一套测试。上方展示的 README 截图（`docs/assets/site-home.png`、`site-lab.png`、`site-workflows-lab.png`、`site-mobile.png`）由该 `--shots` 运行从 `/Passmark/` 下的真实站点重新生成，并非拼凑的示意图。站点文案变化后请重新运行，使 README 与本页始终显示当前版本。

---

## B 部分 —— 在自己的 n8n 上干净安装（由仓库所有者执行）

构建环境刻意不包含 Docker 和运行中的 n8n，因此这些步骤需要你亲自完成。完整说明、预期输出与在线数据保留检查见 [`deploy/README.md`](../../deploy/README.md)。

1. 复制 `deploy/env.example` 为 `deploy/.env`，设置 `DB_PASSWORD` 和 `N8N_ENCRYPTION_KEY`（可选 `PASSMARK_R13_WEBHOOK_SIGNATURE` 供 R13 使用）；也可以让一键启动脚本或 `sh deploy/launchers/init-env.sh` 自动生成随机密钥。不要把 `deploy/.env` 提交到 Git。
2. 在 `deploy/` 目录运行 `docker compose up -d --build`。镜像按摘要固定，端口只绑定 `127.0.0.1`。运行 `docker compose images` 并记录解析出的镜像摘要。
3. 先导入 `shared/error-workflow.json`，再导入 `workflows/R05/export.json`（导入后为**未激活**），并在设置中选择错误工作流。
4. 以 `workflows/R05/fixture.json` 作为触发项手动执行 R05。应得到 `status: "succeeded"`、`version: "1.0.0"`、`valid.length === 2`，问题为 `SCORE_OUT_OF_RANGE` 与 `BLANK_ID`，与 `workflows/R05/expected.json` 一致。
5. 再导入一个需审批的工作流（如 `workflows/R06/export.json` 或 `workflows/R10/export.json`），运行示例，确认它停在 **Wait for approval (resume webhook)**。用暂存项中的 `{approve, actor, runId, payloadHash, expiresAt}` 恢复执行；然后把 `payloadHash` 改掉再试一次，确认结果为 `rejected`（`APPROVAL_INVALID`）。
6. 在下表记录 `n8n --version`、镜像摘要、任何偏差以及日期。

---

## C 部分 —— 教师试用脚本与记录（由仓库所有者执行）

与一位任课教师在一台不属于你的机器上安排一次 20–30 分钟的试用。

1. **5 分钟、无需安装：** 在公开站点上演示 A 部分第 1–4 步。提问：*你能分辨哪些是草稿、哪些已经发送吗？*（正确答案：不会发送任何内容，每封草稿都标注 `NOT SENT`。）
2. **5 分钟、两个实验室：** A 部分第 5–7 步。提问：*如果在发送前改动了 R13 的消息内容会怎样？*（正确答案：签名校验会拒绝并返回 `UNAUTHENTICATED`，且不显示原始消息文本。）
3. **10 分钟、自己的 n8n：** 一起完成 B 部分第 3–5 步，让教师亲自完成导入和批准恢复。
4. **收尾：** 记下哪些地方需要解释两遍——那就是下一版文档要改的地方。

### 证据表（完成后粘贴到 `HANDOFF.md`）

| 门槛 | 执行内容 | 执行人 | 日期 | 结果 / 备注 |
|---|---|---|---|---|
| G5 —— 浏览器走查 | `npm run test:e2e`（或手动执行 A 部分） |  |  |  |
| G5 —— 干净安装 | `deploy/README.md` B 部分第 1–6 步 |  |  |  |
| G5 —— 教师试用 | C 部分第 1–4 步 |  |  |  |
| G6 —— CI e2e 任务 | `main` 上 `e2e` 任务通过 |  |  |  |

### 需要记录的内容

- `n8n --version` 以及 `docker compose images` 解析出的镜像摘要。
- 导入了哪些工作流，R05 是否与 `expected.json` 一致。
- 需审批的工作流是否暂停，被篡改的批准是否被拒绝。
- 教师试用中：哪些地方让教师困惑，以及随后修改了哪些文档。
- **不要**记录真实学生数据、姓名、凭据或 `.env` 内容。

## 本页不能证明的事项

- v1.0.0 构建在一次性 Linux 任务中用无头 Chromium 和本地获取的系统库运行了 `npm run test:e2e`；GitHub CI 的 `e2e` 任务（Ubuntu 运行器、`npx playwright install --with-deps chromium`）也已在 `main` 上通过（第 #7、#8 次运行，见 `HANDOFF.md`）。
- 一键启动脚本**未在构建工作区中实际执行**（该环境没有 Docker）。CI 只检查 shell 语法，并在临时副本上运行 `init-env.sh`；在 Windows/macOS/Linux 上配合 Docker 真实运行启动脚本仍属于由仓库所有者执行的证据——请补记到证据日志。
- A 部分覆盖浏览器站点与复制到实验室中的纯逻辑，不涉及 n8n 本身；那属于 B 部分和 `HANDOFF.md` 中的 G1/G3 行。
- 一次可复现的干净安装是证据，而不是对每个 n8n 版本的保证——这些导出面向 n8n ≥ 1.70.0。
