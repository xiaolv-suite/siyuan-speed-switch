# 小驴雷切 v2026.12.75 发布说明

- 版本：`v2026.12.75`
- 日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名与预算阈值；本升版 PR 不触碰 lv-kit 托管文件；tracked `package.zip.sha256` 已按 Release 实际资产回写

## 本版亮点

`v2026.12.75` 为 12.75 八仓修复发版，包含以下安全与可靠性修复：

- **B7 图标属性注入修复（PR #129）**：`resolveIconFallback` 白名单收紧为 `/^icon[A-Za-z0-9_-]+$/`；`switcher-cards` / `action-palette-ui` / `mobile-switcher-ui` / `platform-dom` / `protyle-sidebar-host` 统一收敛图标 ID，改用 DOM `setAttribute` 或白名单拼接输出，补充注入回归单测。
- **B4 密钥并发写入修复（PR #129）**：`gist-secrets` 迁移至 `lv-secret-host`（`owner: siyuan-speed-switch`，槽位 `lv_raikiri_gist_token`），锁内 `/api/system/getConf` 新鲜回读合并、写后核验并保留 `postKernel` / `fetchImpl` 适配与本地缓存更新，新增并发双写者回归。
- **12.75 Stage B lv-kit 投影**：`lv-sync-safe-persist` 新增 `maxSyncingMs` 看门狗（默认 60s）与 `dispose({flush:true})` / `disposeAsync()` 卸载前冲刷（B1）；`lv-batch-write` 支持调用方 i18n 文案注入、撤销前置校验并复用 `stableHash`；`lv-http` 错误体读取纳入同一超时/取消窗口；`.lv-kit.lock.json` 同步哈希。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2026.12.75`；双语 README、ROADMAP、双语 CHANGELOG、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2026.12.75-change-log.md`。

## 构建快照

- 本地构建快照（2027-01-01，Windows TZ=UTC）：`dist/index.js` 1,204,618 B（gzip 351,724 B）、`dist/index.css` 545,524 B、`plugin.json` 2,567 B（version `2026.12.75`）。
- 本地 `package.zip`：1,377,583 B / SHA-256 `a8e1a9f6b5999cb99ae4b748557a423cb12eb4cb43f0cd2b1414327ecc055610`（归档预算 1,392,640 B 内；与 Release 实际资产一致）。
- 本地 Windows 快照留档（与 Release 实际资产一致）；正式发版资产见下方「发布回执」，tracked `package.zip.sha256` 已按 Release 实际资产回写。

## 发布回执（已发布）

- v2026.12.75 已由 tag CI 发布 GitHub Release（release id `506320805`，published 2027-01-01T09:36:58Z）：`dist/index.js` 1204618 B（SHA-256 `e0de22ea635ab3558962d625562b07135e9b17024d4241391d6d5e504568a120`）、`dist/index.css` 545524 B（SHA-256 `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`）、`package.zip` 1377583 B / SHA-256 `a8e1a9f6b5999cb99ae4b748557a423cb12eb4cb43f0cd2b1414327ecc055610`、`package.zip.sha256` 78 B / asset digest `798eff562e680de416fc2c34b0d75ae06958c84febf353e23db5ffa4dcc00f94`、`plugin.json` 2567 B（SHA-256 `ee6cd011bb26d1c756404c14a60f887c3202976e1154b248028ce3acc1e28b15`）、`release-provenance.json` 8364 B / SHA-256 `0691ea39faf652052f0732e1eeec8c1f3c6962cbc4cc6d142427abaea1f69d07`。
- tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按上述 Release 实际资产回写；回写 PR 为 STOP-BEFORE-MERGE，不改业务代码、版本号、预算阈值、共享 kit 或 tag。

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/constants.ts`、双语 README、双语文档 CHANGELOG、`CHANGELOG.md`、`ROADMAP.md`、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 与发布说明统一 `2026.12.75`。
- 门禁：`pnpm check`、`pnpm build`（UTC）、完整 `pnpm test`、`pnpm check:bundle`、`pnpm check:i18n`、`pnpm repro:audit`、`pnpm run release:check`、`pnpm run current-status:audit`、`pnpm run release:audit`、`pnpm run quality:audit`、`node scripts/check-redlines.mjs`、UI 回归与 PR CI 复核。
