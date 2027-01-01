# 小驴雷切 v2026.12.75 发布说明

- 版本：`v2026.12.75`
- 日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名与预算阈值；本升版 PR 不触碰 lv-kit 托管文件；tracked `package.zip.sha256` 保持 v2026.12.74 官方 sidecar 不回写

## 本版亮点

`v2026.12.75` 为 12.75 八仓修复发版，包含以下安全与可靠性修复：

- **B7 图标属性注入修复（PR #129）**：`resolveIconFallback` 白名单收紧为 `/^icon[A-Za-z0-9_-]+$/`；`switcher-cards` / `action-palette-ui` / `mobile-switcher-ui` / `platform-dom` / `protyle-sidebar-host` 统一收敛图标 ID，改用 DOM `setAttribute` 或白名单拼接输出，补充注入回归单测。
- **B4 密钥并发写入修复（PR #129）**：`gist-secrets` 迁移至 `lv-secret-host`（`owner: siyuan-speed-switch`，槽位 `lv_raikiri_gist_token`），锁内 `/api/system/getConf` 新鲜回读合并、写后核验并保留 `postKernel` / `fetchImpl` 适配与本地缓存更新，新增并发双写者回归。
- **12.75 Stage B lv-kit 投影**：`lv-sync-safe-persist` 新增 `maxSyncingMs` 看门狗（默认 60s）与 `dispose({flush:true})` / `disposeAsync()` 卸载前冲刷（B1）；`lv-batch-write` 支持调用方 i18n 文案注入、撤销前置校验并复用 `stableHash`；`lv-http` 错误体读取纳入同一超时/取消窗口；`.lv-kit.lock.json` 同步哈希。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2026.12.75`；双语 README、ROADMAP、双语 CHANGELOG、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2026.12.75-change-log.md`。

## 构建快照

- 本地构建快照（2027-01-01，Windows TZ=UTC）：`dist/index.js` 1,204,618 B（gzip 351,724 B）、`dist/index.css` 545,524 B、`plugin.json` 2,567 B（version `2026.12.75`）。
- 本地 `package.zip`：1,377,583 B / SHA-256 `a8e1a9f6b5999cb99ae4b748557a423cb12eb4cb43f0cd2b1414327ecc055610`（归档预算 1,392,640 B 内）。
- 最终发行资产以 `v2026.12.75` tag CI Release 为准；tracked `package.zip.sha256` 保持 `v2026.12.74` 官方 sidecar（release id `506140193`，`package.zip` 1376452 B / SHA-256 `9b6da7e03262766a0c840b2baaeeee3f663d45f407e5d932730f3998911562a1`）不回写。

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/constants.ts`、双语 README、双语文档 CHANGELOG、`CHANGELOG.md`、`ROADMAP.md`、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 与发布说明统一 `2026.12.75`。
- 门禁：`pnpm check`、`pnpm build`（UTC）、完整 `pnpm test`、`pnpm check:bundle`、`pnpm check:i18n`、`pnpm repro:audit`、`pnpm run release:check`、`pnpm run current-status:audit`、`pnpm run release:audit`、`pnpm run quality:audit`、`node scripts/check-redlines.mjs`、UI 回归与 PR CI 复核。
