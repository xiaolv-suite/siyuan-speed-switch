# 小驴雷切 v2026.12.74 发布说明

- 版本：`v2026.12.74`
- 日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名、错误文案、预算阈值与 lv-kit 托管文件；tracked `package.zip.sha256` 保持 `v2026.12.73` 官方 sidecar，待 `v2026.12.74` Release 产出后回写

## 本版亮点

`v2026.12.74` 为 WP2 Stage B 共享底座同步版本，无用户功能行为变更：

- **共享底座同步（PR #126）**：同步根仓 lv-ui 浅色 muted 文本对比度加深（`#26262ea3` → `#26262eb0`）与 lv-notice-kit 通知小字号统一 12px（`.lv-notice-more` / `.lv-notice-source-badge` / `.lv-notice-repeat` / `.lv-notice-btn` / `.lv-notice-btn--mute` / `.lv-notice-capsule-action` 及入口月亮角标）；`.lv-kit.lock.json` 同步三文件哈希。
- **WP2 白名单**：根仓 `wp2-whitelist` 清零至剩余 4 条已批准例外，无新增条目。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2026.12.74`；双语 README、ROADMAP、双语 CHANGELOG、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2026.12.74-change-log.md`。

## 构建快照

- 本地构建快照（2027-01-01，Windows TZ=UTC）：`dist/index.js` 1,203,366 B（gzip 351,348 B）、`dist/index.css` 545,524 B、`plugin.json` 2,567 B（version `2026.12.74`）。
- 本地 `package.zip`：1,376,452 B / SHA-256 `9b6da7e03262766a0c840b2baaeeee3f663d45f407e5d932730f3998911562a1`（归档预算 1,392,640 B 内）。
- 最终发行资产（`package.zip` 字节数、SHA-256、`package.zip.sha256`、`release-provenance.json`）以 `v2026.12.74` tag CI GitHub Release 为准；发布前 tracked `package.zip.sha256` 保持 `v2026.12.73` 官方 sidecar，发布后回写。

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/constants.ts`、双语 README、双语文档 CHANGELOG、`CHANGELOG.md`、`ROADMAP.md`、`docs/CURRENT-STATUS.md` 与发布说明统一 `2026.12.74`。
- 门禁：`pnpm check`、`pnpm build`（UTC）、完整 `pnpm test`、`pnpm check:bundle`、`pnpm check:i18n`、`pnpm repro:audit`、`pnpm run release:check`、`pnpm run current-status:audit`、`pnpm run release:audit`、`pnpm run quality:audit`、`node scripts/check-redlines.mjs` 与 PR CI 复核通过。
