# Passmark 快速开始（简体中文）

1. **先用浏览器实验室（2 分钟）：** 打开 `lab.html`，在教学演示 CSV 上运行 R05→R06→R04。8/10→9/10 显示为 **+10 个百分点**；错误行（12/10、空白学号）会被标记；家长信只是**草稿、不会发送**。
1b. **工作流实验室（R01–R03、R07–R15）：** 打开 `lab-workflows.html`，选择工作流、修改合成示例并运行：移动计划与撤销清单、缺失资源列表、周报 Markdown 草稿、代课包（默认排除敏感备注）、考虑夏令时的周准备清单、作业跟踪、版本化备份计划、课程目标覆盖、分组分发预演、带签名的反馈收集（篡改会被判为 `UNAUTHENTICATED`）、日历同步预览、工作量汇总。不会移动、发送或写入任何内容。
2. **本地演示：** `cp deploy/env.example deploy/.env`（设置强密码与加密密钥），`cd deploy && docker compose up -d` —— n8n 仅绑定本机回环地址。
3. **导入：** n8n → Workflows → Import from File → 选择 `workflows/R05/export.json`。导入后默认**未激活**。手动干运行并对照 `fixtures/synthetic/R05.json` 与 `expected.json`。
4. **串联：** 把 R05 的有效输出交给 R06（只比较同一测验），再把经教师批准的观察交给 R04。在 Wait 节点批准；如载荷被修改，批准自动失效（哈希绑定）。
5. **检查：** `npm ci && npm test && npm run validate && npm run smoke` —— 全部通过后再信任结果。
6. **使用真实数据前：** 阅读 SECURITY.md；完成学校法务/隐私审查；加密密钥与备份分开存放；关闭或最小化执行数据留存。

English version: `docs/en/quickstart.md`.
