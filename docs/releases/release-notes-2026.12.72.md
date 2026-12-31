# 小驴雷切 v2026.12.72 发布说明

- 版本：`2026.12.72`（三段 CalVer，高于 v2026.12.71）
- 发布日期：2027-01-01
- 适用：思源笔记 3.8.4+
- 兼容性：不改变用户数据、既有导出名、错误文案、预算阈值与 lv-kit 托管文件

## 本版亮点

本版为 12.72 统一发版之雷切，聚焦共享底座迁移、超时健壮性、共享测试分片与 readiness 文档口径对齐；无用户功能行为变更：

- **T-W2-16 fetch 超时 + Phase 2 lv-http / lv-ial**：`external-command-receiver`、`host-bridge` fallback 与 `mobile-snippet-toggles` 的 fetch 接入默认 `AbortController` 超时并在 `finally` 清理定时器；共享投影 `src/libs/core/lv-http.ts`、`src/libs/core/lv-ial.ts` 与 `public/asset/pinyin-dict.json` 接入，IAL 写入与请求超时统一复用共享原语。
- **T-W2-17 wave2 薄适配**：本地 `kernel-readonly` transport 与 GH6 / 3.8 host 适配器收敛为共享 `lv-kernel-readonly` / `lv-pinyin` 投影薄壳，保留既有导出名、传输形态与错误文案。
- **T-W4-02 共享测试分片**：`tests/ecosystem-reliability.test.cjs` 拆为 5 个分片 + `_helpers` + 薄 shim，`.lv-kit.lock.json` 同步 generated=55（sourceCommit `2397956b`）。
- **WP2 白名单清理**：片段演示模板字号统一 12px，清理 2 条 WP2 白名单。
- **发布文档口径**：`docs/release-readiness.md` 将 Current 工作树构建快照与 tracked `package.zip.sha256`（保持 v2026.12.71 官方 sidecar）分开记录。

## 发布状态

- 本 PR 为发版准备（STOP-BEFORE-MERGE）：仅同步版本号与发布文档，不合并、不打 tag、不回写 tracked `package.zip.sha256`。
- 最终发行资产以 `v2026.12.72` tag CI Release 为准；精确本地构建快照见 `docs/release-readiness.md`。
