# 小驴雷切 v2027.1.1 发布说明

- 版本：`v2027.1.1`
- 日期：2027-01-02
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据格式、既有导出名与预算阈值；本升版 PR 不触碰 lv-kit 托管文件本身；tracked `package.zip.sha256` 已按 Release 实际资产回写

## 本版亮点

`v2027.1.1` 为 2027.1.1 收尾版之雷切仓，汇总 v2027.1.0 发布后合入的变更：

- **兼容读门禁与真历史快照（PR #146）**：新增 `src/compat-read-gate.ts`，为悬浮球设置 v0、文档集 v0 提供兼容迁移，config pack 仅接受 v1；未知/未来/非法版本经 kit #99 fail-closed 并透传原文隔离回调；接入 `floating-ball-settings-model` / `document-sets` / `config-pack-model` / `storage-sync` / `storage-migration` / `settings-sections` 加载与导入路径；新增 7 份真历史快照夹具（附来源 README）与 `tests/compat-read-gate.test.cjs` 14 项门禁测试。
- **2027.1.1 kit 投影（PR #145）**：kit #109 同步根仓 T-W3-13 PR2 投影（host-readonly + bounded-log），`.lv-kit.lock.json` 同步哈希（不手改托管文件）。
- **包体预算收紧（PR #144 / #146）**：gzip ratchet 基准 388,340→349,301 B（新 ratchet 356,287 B）；归档预算按实测定为 1,382,400 B（1,350 KiB），仍严格低于 v2027.1.0 发版基线；本升版 PR 不改预算阈值。
- **发布文档回写（PR #143）**：tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2027.1.0 Release 实际资产回写（release id 506662724），本轮保持该官方 sidecar。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2027.1.1`；双语 README、ROADMAP、双语 CHANGELOG、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2027.1.1-change-log.md`。

## 构建快照（本地，Windows TZ=UTC）

- `dist/index.js` 1,205,324 B（gzip 353,263 B）、`dist/index.css` 545,524 B、`plugin.json` 2,565 B（version `2027.1.1`）、`package.zip` 1,377,852 B / SHA-256 `e6b33b8f9bdb393bcc0b80006555101a94f39dd7f99438ce348f3306e49bd214`；`package.zip` 低于归档预算 1,382,400 B，`dist/index.js` gzip 低于 ratchet 上限 356,287 B。
- 本地 Windows 快照留档；正式发行资产见下方「发布回执」，tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 Release 实际资产回写。

## 发布回执（已发布）

- v2027.1.1 已由 tag CI 发布 GitHub Release（release id `507096774`，published `2027-01-02T01:08:53Z`），Linux CI 构建：`dist/index.js` 1,205,325 B（SHA-256 `fe658358c77c462f297838b0add74abb97037593e4f8db3d9597b78d6d6b0cfe`）、`dist/index.css` 545,524 B（SHA-256 `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`）、`package.zip` 1,377,846 B / SHA-256 `b91f48086e1d8c54854830a21aee39f11bfb8f2dbe50256de671524fa2767f75`、`package.zip.sha256` 78 B / asset digest `9687863fffbcdf62ca9e0d50e963141c6e357e736cb04e9430a2a4bffa5ebc19`、`plugin.json` 2,565 B（SHA-256 `93bb6783fa14111bd199c07e3e0e1ce3a2a9a725fa9e017afeaa1a47cb5d2cd2`）、`release-provenance.json` 8,360 B / SHA-256 `d5043b79851149d7aea9a5ee073b51f372dc9c289231b9201dab9cf68c56af89`。
- tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按上述 Release 实际资产回写；回写 PR 为 STOP-BEFORE-MERGE，不改业务代码、版本号、预算阈值、共享 kit 或 tag。

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/constants.ts`、双语 README、双语文档 CHANGELOG、`CHANGELOG.md`、`ROADMAP.md`、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 与发布说明统一 `2027.1.1`。
- 门禁：`pnpm check`、`pnpm build`（UTC）、完整 `pnpm test`、`pnpm check:bundle`、`pnpm check:i18n`、`pnpm repro:audit`、`pnpm run release:check`、`pnpm run current-status:audit`、`pnpm run release:audit`、`pnpm run quality:audit`、`pnpm run integration:audit`、`node scripts/check-redlines.mjs`、`compatibility:probe`、`desktop:acceptance`、bazaar 预检、UI 回归与 PR CI 复核。
