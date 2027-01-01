# 小驴雷切 v2027.1.0 发布说明

- 版本：`v2027.1.0`
- 日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名与预算阈值；本升版 PR 不触碰 lv-kit 托管文件；tracked `package.zip.sha256` 已按 Release 实际资产回写

## 本版亮点

`v2027.1.0` 为 2027.1.0 统一发版之雷切仓，包含以下变更：

- **四原语首批接入（PR #139）**：`isHostReadOnly` 守卫覆盖 `gist-secrets` 与外部命令 `checkin.record`（只读时以 `host-readonly` 拒绝）；bounded-log `trimBoundedLogEntries` 接入 `agent-capabilities` 诊断、`agent-readonly-audit` 历史、`agent-workspace-runtime` 队列/事件/会话；新增 `trimExternalCommandJournal`（上限 512 条 / 24h TTL，保留未确认 `status=unknown` 预约）并接入 `external-command-receiver` 与 `lifecycle-commands` 存取裁剪；新增 `tests/four-primitives-integration.test.cjs`。
- **2027.1.0 kit 投影（PR #134 / #137）**：kit #99/#100 同步 T-W3-13 四原语加固与 B8 bridge fail-closed；kit #102 同步 host-readonly 投影（含 `lv-secret-host` / `lv-ai-router`）；`.lv-kit.lock.json` 同步哈希（不手改托管文件）。
- **JS→TS 70/70（PR #133 / #135 / #136 / #138 / #140）**：batch1–batch4 与 `snippet-studio-model` / `snippet-studio-ui` 迁移为 TypeScript，70/70 目标收口。
- **T-W4-07 PR4 共享内核端点契约（PR #141）**：接入共享内核端点契约测试、4.0 schema 字段级 diff 与 `scripts/kernel-contract-probe.cjs` 探针，扩展 `tests/kernel-endpoint-contract.test.cjs`。
- **红线基线**：`scripts/important-baseline.json` 同步 2027.1.0 `!important` 基线 6,697/138（跟根仓 PR #98）。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2027.1.0`；双语 README、ROADMAP、双语 CHANGELOG、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2027.1.0-change-log.md`。

## 构建快照（本地）

- `dist/index.js` 1,192,026 B（gzip 349,301 B）、`dist/index.css` 545,524 B、`plugin.json` 2,565 B（version `2027.1.0`）、`package.zip` 1,374,020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`；`package.zip.sha256` 与 `docs/release-readiness.md` 已按 Release 实际资产回写
- 本地 Windows 快照与 Release 实际资产一致；正式发行资产见下方「发布回执」。

## 发布回执（已发布）

- v2027.1.0 已由 tag CI 发布 GitHub Release（release id `506662724`，published `2027-01-01T16:27:51Z`）：`dist/index.js` 1,192,026 B（SHA-256 `0e552dc35ef635219a49f684bd664d6872e56e84a6bcb93aebc6698813710c1b`）、`dist/index.css` 545,524 B（SHA-256 `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`）、`package.zip` 1,374,020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`、`package.zip.sha256` 78 B / asset digest `a1941bf8b464e3c071080b9676dd994fea17b4e9736dd983f2cf61942375ad0a`、`plugin.json` 2,565 B（SHA-256 `57852ec377d3459022f83a365df28f1e910838d9e15f4a57c0458baa1b6caa6a`）、`release-provenance.json` 8,360 B / SHA-256 `d1f09d05e3b76a6fea2902ff543e5732fcb3f95622e894e2fb6d1e6647b6751a`。
- tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按上述 Release 实际资产回写；回写 PR 为 STOP-BEFORE-MERGE，不改业务代码、版本号、预算阈值、共享 kit 或 tag。

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/constants.ts`、双语 README、双语文档 CHANGELOG、`CHANGELOG.md`、`ROADMAP.md`、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 与发布说明统一 `2027.1.0`。
- 门禁：`pnpm check`、`pnpm build`（UTC）、完整 `pnpm test`、`pnpm check:bundle`、`pnpm check:i18n`、`pnpm repro:audit`、`pnpm run release:check`、`pnpm run current-status:audit`、`pnpm run release:audit`、`pnpm run quality:audit`、`pnpm run integration:audit`、`node scripts/check-redlines.mjs`、`compatibility:probe`、`desktop:acceptance`、UI 回归与 PR CI 复核。
