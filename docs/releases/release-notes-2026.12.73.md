# 小驴雷切 v2026.12.73 发布说明

- 版本：`2026.12.73`（三段 CalVer，高于 v2026.12.72；v2026.12.72 tag 保留不复用）
- 发布日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名、错误文案、预算阈值、lv-kit 托管文件与 tracked `package.zip.sha256`

## 本版亮点

本版为 v2026.12.72 的补发修复版，无用户功能行为变更：

- **修复 Release 归档布局检查**：`.github/workflows/release.yml` 将 `verify-archive-layout` 改为 `false`（与 home 同口径），并注明模板 `reject-^asset/` 与本仓运行时加载的 `asset/pinyin-dict.json` 冲突；`bazaar-release-preflight.mjs` 仍强制校验非空 `package.zip`、包根 `README.md` / `plugin.json` / `index.js` 并拒绝 dot 前缀条目，v2026.12.72 Release 因此前布局门禁失败未产生资产。
- **契约测试同步与负向验证**：`tests/host/release-dry-run.test.cjs` 与 `tests/host/release-final-consistency.test.cjs` 锁定 `verify-archive-layout: false` 及说明注释；注入 `true` 时两条测试精确失败，还原后逐字节一致。
- **版本与文档同步**：`package.json` / `plugin.json` / `src/constants.ts` → `2026.12.73`；双语 README、ROADMAP、双语 CHANGELOG、`docs/CURRENT-STATUS.md` 与 `docs/release-readiness.md` 同步；新增本发布说明与 `docs/v2026.12.73-change-log.md`。

## 发布状态

- 本 PR 为发版准备（STOP-BEFORE-MERGE）：仅修复 workflow 配置、更新契约测试与同步版本/发布文档，不合并、不打 tag、不回写 tracked `package.zip.sha256`（保持 v2026.12.71 官方 sidecar `e6369cc4fc99eb17d1e5b5b5e4119ba45967af68920e53cede91ca6c8b94960c`）。
- 最终发行资产以 `v2026.12.73` tag CI Release 为准；精确本地构建快照见 `docs/release-readiness.md`。
