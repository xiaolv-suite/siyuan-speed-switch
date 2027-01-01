# 小驴雷切 v2026.12.73 发布说明

- 版本：`2026.12.73`（三段 CalVer，高于 v2026.12.72；v2026.12.72 tag 保留不复用）
- 发布日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名、错误文案、预算阈值与 lv-kit 托管文件；tracked `package.zip.sha256` 已按 Release 实际资产回写

## 本版亮点

本版为 v2026.12.72 的补发修复版，无用户功能行为变更：

- **修复 Release 归档布局检查**：`.github/workflows/release.yml` 将 `verify-archive-layout` 改为 `false`（与 home 同口径），并注明模板 `reject-^asset/` 与本仓运行时加载的 `asset/pinyin-dict.json` 冲突；`bazaar-release-preflight.mjs` 仍强制校验非空 `package.zip`、包根 `README.md` / `plugin.json` / `index.js` 并拒绝 dot 前缀条目，v2026.12.72 Release 因此前布局门禁失败未产生资产。
- **契约测试同步与负向验证**：`tests/host/release-dry-run.test.cjs` 与 `tests/host/release-final-consistency.test.cjs` 锁定 `verify-archive-layout: false` 及说明注释；注入 `true` 时两条测试精确失败，还原后逐字节一致。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2026.12.73`；双语 README、ROADMAP、双语 CHANGELOG、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2026.12.73-change-log.md`。

## 发布回执（已发布）

- v2026.12.73 已由 tag CI 发布 GitHub Release（release id `505983076`，published 2027-01-01T00:43:21Z）：`dist/index.js` 1203370 B（SHA-256 `d7ba9f25bac202e8d7ab7512e23517bcf782d812147344831ad5f741200ae630`）、`dist/index.css` 545524 B（SHA-256 `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`）、`package.zip` 1376349 B / SHA-256 `e5eea25ab5ac7796849047fa2c6ccde2cc03493b1fe8f457cfc0cab7af71dea8`、`package.zip.sha256` 78 B / asset digest `b8fed55c5fc9245a149b9384dae80e72d8a1a28ddb6728eb0996a181e26d4089`、`plugin.json` 2567 B（SHA-256 `22f7d68718928191c14b72a5bcd5454aea0b84638246e4f203b2d7bfeb6d313b`）、`release-provenance.json` 8364 B / SHA-256 `c85a14a3a8b8f58214eb0fc85918629814dd7daacc3dbb1f4d28de67e9fa0500`。
- tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按上述 Release 实际资产回写；回写 PR 为 STOP-BEFORE-MERGE，不改业务代码、版本号、预算阈值、共享 kit 或 tag。
