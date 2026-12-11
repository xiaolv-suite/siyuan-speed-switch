# T-7396 · 雷切 bundle 体积预算超支档案

> 由 DL2 UI 会话于 2026-11-18 走查时发现并移交功能会话治理。
> UI 会话按边界不越界修（bundle 拆分属构建/功能架构工程），本文档为交接底稿。

## 现状（2026-11-18 实测）

| 指标 | 当前值 | 预算 | 差额 |
|---|---|---|---|
| `dist/index.js`（RAW） | 1,931,299 B | 1,843,200 B（`RAW_BUNDLE_BUDGET_BYTES`） | **超 ~88 KB** |
| `package.zip`（根目录静态产物） | 1,140,570 B | 1,126,400 B（`ARCHIVE_BUDGET_BYTES`） | **超 ~14 KB** |

- `tests/bundle-optimization-and-headroom-contract.test.cjs`（T-7396）当前 2 红。
- `package.zip` 为历史静态产物（非 git 跟踪），重建前不代表最新体积。
- DL2 阶段 2/3 的 UI 改动净增 ~6-7 KB（mascots/Skeleton/图标转发层），**不是超支主体**；超支为功能迭代累计膨胀。

## 复现

```bash
node tests/run-tests.cjs   # T-7396 两条红
node -e "const s=require('fs').statSync('dist/index.js').size, m=require('./scripts/release-readiness-metrics.cjs'); console.log(s, m.RAW_BUNDLE_BUDGET_BYTES)"
```

## 治理建议（按预期收益排序）

1. **snippet-studio.js 拆分懒加载**：`dist/snippet-studio.js` 已是独立 chunk，确认主 bundle 不再内联其依赖；
2. **内置片段资产外置**：BUILTIN_SNIPPETS 的 CSS 模板字符串较大，可改为运行时 fetch 仓库内 JSON/独立 chunk；
3. **i18n 冗余裁剪**：双语文案打包进主 bundle，可按需拆分；
4. **预算调整评估**：若 1-3 后仍贴近门限，按 ADR 流程评估上调 `RAW_BUNDLE_BUDGET_BYTES`（需同步 `scripts/release-readiness-metrics.cjs` 与 README 自律线声明）。

## 验收口径

T-7396 两条全绿 + `node scripts/suite.mjs test leiqie` 全绿。
