# 小驴雷切 v2027.1.0 发布说明

- 版本：`v2027.1.0`
- 日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名与预算阈值；本升版 PR 不触碰 lv-kit 托管文件；tracked `package.zip.sha256` 保持 v2026.12.75 官方 sidecar 不回写，发行资产以 `v2027.1.0` tag CI Release 为准

## 本版亮点

`v2027.1.0` 为 2027.1.0 统一发版之雷切仓，包含以下变更：

- **四原语首批接入（PR #139）**：`isHostReadOnly` 守卫覆盖 `gist-secrets` 与外部命令 `checkin.record`（只读时以 `host-readonly` 拒绝）；bounded-log `trimBoundedLogEntries` 接入 `agent-capabilities` 诊断、`agent-readonly-audit` 历史、`agent-workspace-runtime` 队列/事件/会话；新增 `trimExternalCommandJournal`（上限 512 条 / 24h TTL，保留未确认 `status=unknown` 预约）并接入 `external-command-receiver` 与 `lifecycle-commands` 存取裁剪；新增 `tests/four-primitives-integration.test.cjs`。
- **2027.1.0 kit 投影（PR #134 / #137）**：kit #99/#100 同步 T-W3-13 四原语加固与 B8 bridge fail-closed；kit #102 同步 host-readonly 投影（含 `lv-secret-host` / `lv-ai-router`）；`.lv-kit.lock.json` 同步哈希（不手改托管文件）。
- **JS→TS 70/70（PR #133 / #135 / #136 / #138 / #140）**：batch1–batch4 与 `snippet-studio-model` / `snippet-studio-ui` 迁移为 TypeScript，70/70 目标收口。
- **T-W4-07 PR4 共享内核端点契约（PR #141）**：接入共享内核端点契约测试、4.0 schema 字段级 diff 与 `scripts/kernel-contract-probe.cjs` 探针，扩展 `tests/kernel-endpoint-contract.test.cjs`。
- **红线基线**：`scripts/important-baseline.json` 同步 2027.1.0 `!important` 基线 6,697/138（跟根仓 PR #98）。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2027.1.0`；双语 README、ROADMAP、双语 CHANGELOG、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2027.1.0-change-log.md`。

## 构建快照（本地候选，未发布）

- `dist/index.js` 1,192,026 B（gzip 349,301 B）、`dist/index.css` 545,524 B、`plugin.json` 2,565 B（version `2027.1.0`）、`package.zip` 1,374,020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`；tracked `package.zip.sha256` 保持 `v2026.12.75` 官方 sidecar 不回写
- tracked `package.zip.sha256` 保持 v2026.12.75 官方 Release sidecar 不回写；正式发版资产由 `v2027.1.0` tag CI Release 生成，发布后由回写 PR 更新 sidecar 与 readiness 快照。

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/constants.ts`、双语 README、双语文档 CHANGELOG、`CHANGELOG.md`、`ROADMAP.md`、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 与发布说明统一 `2027.1.0`。
- 门禁：`pnpm check`、`pnpm build`（UTC）、完整 `pnpm test`、`pnpm check:bundle`、`pnpm check:i18n`、`pnpm repro:audit`、`pnpm run release:check`、`pnpm run current-status:audit`、`pnpm run release:audit`、`pnpm run quality:audit`、`pnpm run integration:audit`、`node scripts/check-redlines.mjs`、`compatibility:probe`、`desktop:acceptance`、UI 回归与 PR CI 复核。
