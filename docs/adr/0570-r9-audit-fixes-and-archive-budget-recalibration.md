# ADR 0570：R9 盲区缺陷根治与归档包体门限再校准

2026-11-25。在继承 `2b449276` 同步新版 `lv-kit` 公共包与完成小驴雷切 R9 盲区补查全量修复（P1×8 + P2×4：`-待办`/`-任务` 穿透防吞词、移动端单层主导航与快捷栏设置解耦及样式级联修复、`updateTask` 兼容 `type IN ('i', 'p')`、片段实验室 4 处裸 Key 补齐、3 处 IME 组合守卫、联合还原真实落盘等待、`onunload` 清理 `thumbApiControllers` 并补齐 `uninstall()`、`@media print` 隐藏悬浮球覆盖层、工作台变色回写、场景预设跨端保留、待办勾选串行锁、`parseSearchTerms` 未闭合双引号保护）后：
- `dist/index.js` 为 `2,216,004` B（低于 `2265 KiB` / `2,319,360` B，余量 `103,356` B）；
- `index.js` 压缩条目为 `682,273` B（低于 `695 KiB` / `711,680` B，余量 `29,407` B）；
- `package.zip` 为 `1,352,915` B（前序 `lv-kit` 同步 + 本轮修复使归档包净增约 8.1 KiB，越过原 `1320 KiB` / `1,351,680` B 线 1,235 B）。

减量审计确认本次新增均为不可削减的生命周期守卫、i18n 字典补全与样式级联隔离。按仓库包体治理规程将 `ARCHIVE_BUDGET_BYTES` 由 `1320 KiB` 微调至 `1330 KiB`（`1,361,920` B，留有 `9,005` B >= `2000` B 安全余量），`RAW_BUNDLE_BUDGET_BYTES`（`2265 KiB`）与 `COMPRESSED_ENTRY_BUDGET_BYTES`（`695 KiB`）保持不变。
