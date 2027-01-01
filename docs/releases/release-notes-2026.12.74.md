# 小驴雷切 v2026.12.74 发布说明

- 版本：`v2026.12.74`
- 日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名、错误文案、预算阈值与 lv-kit 托管文件；tracked `package.zip.sha256` 已按 Release 实际资产回写

## 本版亮点

`v2026.12.74` 为 WP2 Stage B 共享底座同步版本，无用户功能行为变更：

- **共享底座同步（PR #126）**：同步根仓 lv-ui 浅色 muted 文本对比度加深（`#26262ea3` → `#26262eb0`）与 lv-notice-kit 通知小字号统一 12px（`.lv-notice-more` / `.lv-notice-source-badge` / `.lv-notice-repeat` / `.lv-notice-btn` / `.lv-notice-btn--mute` / `.lv-notice-capsule-action` 及入口月亮角标）；`.lv-kit.lock.json` 同步三文件哈希。
- **WP2 白名单**：根仓 `wp2-whitelist` 清零至剩余 4 条已批准例外，无新增条目。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2026.12.74`；双语 README、ROADMAP、双语 CHANGELOG、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2026.12.74-change-log.md`。

## 构建快照

- 本地构建快照（2027-01-01，Windows TZ=UTC）：`dist/index.js` 1,203,366 B（gzip 351,348 B）、`dist/index.css` 545,524 B、`plugin.json` 2,567 B（version `2026.12.74`）。
- 本地 `package.zip`：1,376,452 B / SHA-256 `9b6da7e03262766a0c840b2baaeeee3f663d45f407e5d932730f3998911562a1`（归档预算 1,392,640 B 内）。
- 本地 Windows 快照留档；正式发版资产见下方「发布回执」，tracked `package.zip.sha256` 已按 Release 实际资产回写。

## 发布回执（已发布）

- v2026.12.74 已由 tag CI 发布 GitHub Release（release id `506140193`，published 2027-01-01T04:55:03Z）：`dist/index.js` 1203366 B（SHA-256 `24efbc4f3411fbe49d7afa0e5c224834c7914c69f20973a3cd7f87d4d071b079`）、`dist/index.css` 545524 B（SHA-256 `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`）、`package.zip` 1376452 B / SHA-256 `9b6da7e03262766a0c840b2baaeeee3f663d45f407e5d932730f3998911562a1`、`package.zip.sha256` 78 B / asset digest `391d26313d58aaa19e11bd329360bd1717af3ae7ac5e589206f1b901cb137013`、`plugin.json` 2567 B（SHA-256 `7416fea1129edf5275b758b28c15293c0fb74353faa4d6fe138a40a859bcb4d6`）、`release-provenance.json` 8364 B / SHA-256 `509fefac256b059ed5cdb7f85fe2b008b2daead64fd5daaba5d9684a0c8a6453`。
- tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按上述 Release 实际资产回写；回写 PR 为 STOP-BEFORE-MERGE，不改业务代码、版本号、预算阈值、共享 kit 或 tag。

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/constants.ts`、双语 README、双语文档 CHANGELOG、`CHANGELOG.md`、`ROADMAP.md`、`docs/CURRENT-STATUS.md` 与发布说明统一 `2026.12.74`。
- 门禁：`pnpm check`、`pnpm build`（UTC）、完整 `pnpm test`、`pnpm check:bundle`、`pnpm check:i18n`、`pnpm repro:audit`、`pnpm run release:check`、`pnpm run current-status:audit`、`pnpm run release:audit`、`pnpm run quality:audit`、`node scripts/check-redlines.mjs` 与 PR CI 复核通过。
