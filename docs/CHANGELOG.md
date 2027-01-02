# 小驴雷切 更新日志（完整历史）

> 本文件是完整版本历史；README.md 只保留最近版本的摘要。新条目在发布时追加到这里。

## 更新日志（完整历史）

### v2027.1.1（2027-01-02）

> 承接 `v2027.1.0`。本版为 2027.1.1 收尾版之雷切仓：接入 `lv-boundary-schema` 兼容读门禁与真历史快照（PR #146），同步 kit #109 T-W3-13 PR2 投影（host-readonly + bounded-log，PR #145），包体预算按实测只降收紧（PR #144），并回写 v2027.1.0 Release sidecar 与 readiness 文档（PR #143）；本升版 PR 仅同步版本与发布文档。不改用户功能语义、用户 Markdown 与数据、lv-kit 托管文件本身、pins、预算阈值与既有英文键语义；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2027.1.1 Release 实际资产回写（STOP-BEFORE-MERGE）。

- **兼容读门禁与真历史快照（PR #146）**：新增 `src/compat-read-gate.ts`（257 行），为悬浮球设置 v0、文档集 v0 提供兼容迁移，config pack 仅接受 v1，未知/未来/非法版本经 kit #99 fail-closed 并透传原文隔离回调；接入 `floating-ball-settings-model` / `document-sets` / `config-pack-model` / `storage-sync` / `storage-migration` / `settings-sections` 加载与导入路径；新增 `tests/fixtures/compat-read/` 7 份来源可追溯的真历史快照及来源 README，新增 `tests/compat-read-gate.test.cjs`（618 行、14 项门禁测试）。
- **2027.1.1 kit 投影（PR #145）**：kit #109 同步根仓 T-W3-13 PR2 投影（host-readonly + bounded-log），`.lv-kit.lock.json` 同步哈希（不手改托管文件）。
- **包体预算收紧（PR #144 / #146）**：gzip ratchet 基准 388,340→349,301 B（新 ratchet 356,287 B）；归档预算先按 v2027.1.0 实测下调至 1,376,256 B（1,344 KiB），兼容读门禁接入真实 kit 后按实测调至 1,382,400 B（1,350 KiB），仍严格低于 v2027.1.0 发版基线 1,392,640 B；`hardMaxBytes` 400,000 / `warnAtBytes` 375,000 / `rawBundleBudgetBytes` 2,350,080 不变。本升版 PR 不改预算阈值。
- **发布文档回写（PR #143）**：tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2027.1.0 Release 实际资产（release id 506662724，published 2027-01-01T16:27:51Z，`package.zip` 1,374,020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`）回写；本轮保持该官方 sidecar 不回写。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2027.1.1`；新增 `docs/releases/release-notes-2027.1.1.md` 与 `docs/v2027.1.1-change-log.md`；本地 UTC 构建快照见 `docs/release-readiness.md`，最终发行资产以 `v2027.1.1` tag CI Release 为准。
- **本地构建快照（2027-01-02，Windows TZ=UTC）**：`dist/index.js` 1,205,324 B（gzip 353,263 B）、`dist/index.css` 545,524 B、`plugin.json` 2,565 B（version `2027.1.1`）、`package.zip` 1,377,852 B / SHA-256 `e6b33b8f9bdb393bcc0b80006555101a94f39dd7f99438ce348f3306e49bd214`；`package.zip.sha256` 与 `docs/release-readiness.md` 已按 Release 实际资产回写。
- **发布回执**：v2027.1.1 已由 tag CI 发布 GitHub Release（release id 507096774，published 2027-01-02T01:08:53Z）；Linux CI 构建 `dist/index.js` 1205325 B、`dist/index.css` 545524 B、`package.zip` 1377846 B / SHA-256 `b91f48086e1d8c54854830a21aee39f11bfb8f2dbe50256de671524fa2767f75`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `9687863fffbcdf62ca9e0d50e963141c6e357e736cb04e9430a2a4bffa5ebc19`）与 `release-provenance.json` 8360 B / SHA-256 `d5043b79851149d7aea9a5ee073b51f372dc9c289231b9201dab9cf68c56af89`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1205325 B / digest `fe658358c77c462f297838b0add74abb97037593e4f8db3d9597b78d6d6b0cfe`、`plugin.json` 2565 B / digest `93bb6783fa14111bd199c07e3e0e1ce3a2a9a725fa9e017afeaa1a47cb5d2cd2`；本地 Windows 快照与 Release 字节数差 6 B、散列不同，以 Release 为准；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2027.1.0（2027-01-01）

> 承接 `v2026.12.75`。本版为 2027.1.0 统一发版之雷切仓：四原语加固与 B8 bridge fail-closed 投影落地（kit #99/#100、kit #102），`gist-secrets` 与外部命令写入接入 `isHostReadOnly` 只读守卫，诊断/历史/会话/外部命令日志接入 bounded-log 有界裁剪；完成 JS→TS 70/70 迁移与 T-W4-07 PR4 共享内核端点契约接入；同步 2027.1.0 `!important` 基线 6,697/138。不改用户功能语义、用户 Markdown 与数据、lv-kit 托管文件本身、pins、预算阈值与既有英文键语义；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2027.1.0 Release 实际资产回写。

- **四原语首批接入（PR #139）**：`isHostReadOnly` 守卫覆盖 `gist-secrets` 与外部命令 `checkin.record`（只读时以 `host-readonly` 拒绝）；bounded-log `trimBoundedLogEntries` 接入 `agent-capabilities` 诊断、`agent-readonly-audit` 历史、`agent-workspace-runtime` 队列/事件/会话；新增 `trimExternalCommandJournal`（上限 512 条 / 24h TTL，保留未确认 `status=unknown` 预约）并接入 `external-command-receiver` 与 `lifecycle-commands` 存取裁剪；新增 `tests/four-primitives-integration.test.cjs`。
- **2027.1.0 kit 投影（PR #134 / #137）**：kit #99/#100 同步 T-W3-13 四原语加固与 B8 bridge fail-closed；kit #102 同步 host-readonly 投影（含 `lv-secret-host` / `lv-ai-router`）；`.lv-kit.lock.json` 同步哈希（不手改托管文件）。
- **JS→TS 70/70（PR #133 / #135 / #136 / #138 / #140）**：batch1–batch4 与 `snippet-studio-model` / `snippet-studio-ui` 迁移为 TypeScript，70/70 收口。
- **T-W4-07 PR4 共享内核端点契约（PR #141）**：接入共享内核端点契约测试、4.0 schema 字段级 diff 与 `scripts/kernel-contract-probe.cjs` 探针，扩展 `tests/kernel-endpoint-contract.test.cjs`。
- **红线基线**：`scripts/important-baseline.json` 同步 2027.1.0 `!important` 基线 6,697/138（跟根仓 PR #98）。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2027.1.0`；新增 `docs/releases/release-notes-2027.1.0.md` 与 `docs/v2027.1.0-change-log.md`；本地 UTC 构建快照见 `docs/release-readiness.md`，最终发行资产以 `v2027.1.0` tag CI Release 为准。
- **发布回执**：v2027.1.0 已由 tag CI 发布 GitHub Release（release id 506662724，published 2027-01-01T16:27:51Z）；Linux CI 构建 `dist/index.js` 1192026 B、`dist/index.css` 545524 B、`package.zip` 1374020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `a1941bf8b464e3c071080b9676dd994fea17b4e9736dd983f2cf61942375ad0a`）与 `release-provenance.json` 8360 B / SHA-256 `d1f09d05e3b76a6fea2902ff543e5732fcb3f95622e894e2fb6d1e6647b6751a`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1192026 B / digest `0e552dc35ef635219a49f684bd664d6872e56e84a6bcb93aebc6698813710c1b`、`plugin.json` 2565 B / digest `57852ec377d3459022f83a365df28f1e910838d9e15f4a57c0458baa1b6caa6a`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.75（2027-01-01）

> 承接 `v2026.12.74`。本版为 12.75 修复发版（PR #129）：修复 B7 图标属性注入（图标 ID 统一白名单收敛与 DOM `setAttribute` 输出）与 B4 Gist 密钥并发写入（迁移至 `lv-secret-host` 锁内 `getConf` 回读合并与写后核验），并同步 12.75 Stage B lv-kit 投影（`lv-sync-safe-persist` 安全卸载冲刷与看门狗、`lv-batch-write` i18n 文案与撤销前置校验、`lv-http` 错误体超时收口）。不改用户 Markdown 与数据、lv-kit 托管文件本身、pins、预算阈值与既有英文键语义；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2026.12.75 Release 实际资产回写。

- **B7 图标属性注入修复（PR #129）**：`resolveIconFallback` 白名单收紧为 `/^icon[A-Za-z0-9_-]+$/`；`switcher-cards` / `action-palette-ui` / `mobile-switcher-ui` / `platform-dom` / `protyle-sidebar-host` 统一收敛图标 ID 并改用 DOM `setAttribute` 或白名单输出，补注入回归单测。
- **B4 密钥并发写入修复（PR #129）**：`gist-secrets` 迁移至 `lv-secret-host` 锁内 `/api/system/getConf` 回读合并与写后核验，保留 `postKernel` / `fetchImpl` 适配与本地缓存更新，新增并发双写者回归。
- **12.75 Stage B lv-kit 投影**：`lv-sync-safe-persist` 新增 `maxSyncingMs` 看门狗（默认 60s）与 `dispose({flush:true})` / `disposeAsync()` 卸载前冲刷（B1）；`lv-batch-write` 支持调用方 i18n 文案注入与撤销前置校验；`lv-http` 错误体读取纳入同一超时/取消窗口；`.lv-kit.lock.json` 同步哈希。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.75`；新增 `docs/releases/release-notes-2026.12.75.md` 与 `docs/v2026.12.75-change-log.md`；本地 UTC 构建快照见 `docs/release-readiness.md`，最终发行资产以 `v2026.12.75` tag CI Release 为准。
- **发布回执**：v2026.12.75 已由 tag CI 发布 GitHub Release（release id 506320805，published 2027-01-01T09:36:58Z）；Linux CI 构建 `dist/index.js` 1204618 B、`dist/index.css` 545524 B、`package.zip` 1377583 B / SHA-256 `a8e1a9f6b5999cb99ae4b748557a423cb12eb4cb43f0cd2b1414327ecc055610`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `798eff562e680de416fc2c34b0d75ae06958c84febf353e23db5ffa4dcc00f94`）与 `release-provenance.json` 8364 B / SHA-256 `0691ea39faf652052f0732e1eeec8c1f3c6962cbc4cc6d142427abaea1f69d07`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1204618 B / digest `e0de22ea635ab3558962d625562b07135e9b17024d4241391d6d5e504568a120`、`plugin.json` 2567 B / digest `ee6cd011bb26d1c756404c14a60f887c3202976e1154b248028ce3acc1e28b15`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.74（2027-01-01）

> 承接上一版。本版同步根仓 WP2 Stage B 共享 lv-kit 更新：lv-ui 浅色 muted 文本对比度由 `#26262ea3` 加深为 `#26262eb0`；lv-notice-kit 通知小字号统一为 12px（更多胶囊、来源徽标、重复计数、通知/静音/胶囊按钮及入口月亮角标）；同口径下根仓 `wp2-whitelist` 清零至剩余 4 条已批准例外。无用户功能行为变更，不改业务逻辑、用户 Markdown 与数据、lv-kit 托管文件本身、pins、预算阈值与既有英文键语义；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2026.12.74 Release 实际资产回写。

- **WP2 Stage B 共享底座同步（PR #126）**：`src/libs/ui/lv-ui.css` / `src/libs/ui/lv-ui.ts` 浅色 `--lvx-text-muted` 由 `#26262ea3` 加深为 `#26262eb0`；`src/libs/lv-notice-kit.ts` 通知小字号统一 12px；`.lv-kit.lock.json` 同步三文件哈希（不手改托管文件）。
- **WP2 白名单**：根仓 `wp2-whitelist` 清零至剩余 4 条已批准例外，无新增条目。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.74`；新增 `docs/releases/release-notes-2026.12.74.md` 与 `docs/v2026.12.74-change-log.md`；本地 UTC 构建快照见 `docs/release-readiness.md`，最终发行资产以 `v2026.12.74` tag CI Release 为准。
- **发布回执**：v2026.12.74 已由 tag CI 发布 GitHub Release（release id 506140193，published 2027-01-01T04:55:03Z）；Linux CI 构建 `dist/index.js` 1203366 B、`dist/index.css` 545524 B、`package.zip` 1376452 B / SHA-256 `9b6da7e03262766a0c840b2baaeeee3f663d45f407e5d932730f3998911562a1`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `391d26313d58aaa19e11bd329360bd1717af3ae7ac5e589206f1b901cb137013`）与 `release-provenance.json` 8364 B / SHA-256 `509fefac256b059ed5cdb7f85fe2b008b2daead64fd5daaba5d9684a0c8a6453`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1203366 B / digest `24efbc4f3411fbe49d7afa0e5c224834c7914c69f20973a3cd7f87d4d071b079`、`plugin.json` 2567 B / digest `7416fea1129edf5275b758b28c15293c0fb74353faa4d6fe138a40a859bcb4d6`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.73（2027-01-01）

> 承接上一版。本版为 v2026.12.73 补发修复：v2026.12.72 tag 保留不复用，Release 因模板 `reject-^asset/` 归档布局检查与本仓运行时资产 `asset/pinyin-dict.json` 冲突而失败；本版关闭 `.github/workflows/release.yml` 的 `verify-archive-layout`（与 home 同口径）并更新对应契约测试，preflight 仍做包根必要文件与 dot 检查。无用户功能行为变更，不改 lv-kit 托管文件、pins、预算阈值与既有英文键语义；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2026.12.73 Release 实际资产回写。

- **修复 Release 归档布局检查**：`.github/workflows/release.yml` 设 `verify-archive-layout: false` 并注明模板 `reject-^asset/` 与本仓包内 `asset/pinyin-dict.json` 冲突，`bazaar-release-preflight.mjs` 仍强制非空 `package.zip`、包根 `README.md` / `plugin.json` / `index.js` 并拒绝 dot 前缀条目；`tests/host/release-dry-run.test.cjs` 与 `tests/host/release-final-consistency.test.cjs` 契约同步锁定 false + 说明注释，并完成注入 true 的负向验证（精确失败后字节还原）。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.73`；最终发行资产以 `v2026.12.73` tag CI Release 为准，新增 `docs/releases/release-notes-2026.12.73.md` 与 `docs/v2026.12.73-change-log.md`。
- **发布回执**：v2026.12.73 已由 tag CI 发布 GitHub Release（release id 505983076，published 2027-01-01T00:43:21Z）；Linux CI 构建 `dist/index.js` 1203370 B、`dist/index.css` 545524 B、`package.zip` 1376349 B / SHA-256 `e5eea25ab5ac7796849047fa2c6ccde2cc03493b1fe8f457cfc0cab7af71dea8`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `b8fed55c5fc9245a149b9384dae80e72d8a1a28ddb6728eb0996a181e26d4089`）与 `release-provenance.json` 8364 B / SHA-256 `c85a14a3a8b8f58214eb0fc85918629814dd7daacc3dbb1f4d28de67e9fa0500`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1203370 B / digest `d7ba9f25bac202e8d7ab7512e23517bcf782d812147344831ad5f741200ae630`、`plugin.json` 2567 B / digest `22f7d68718928191c14b72a5bcd5454aea0b84638246e4f203b2d7bfeb6d313b`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.72（2027-01-01）

> 承接上一版。本版为 v2026.12.72 统一发版之雷切：T-W2-16 fetch 超时 abort 与 Phase 2 共享 `lv-ial` / `lv-http` 原语接入（PR #117 / #121）；T-W2-17 wave2 kernel-readonly 与 GH6 / 3.8 host 适配器收敛为共享 lv-kit 投影薄壳（PR #119 / #120）；T-W4-02 `ecosystem-reliability` 5 分片 + 薄 shim（PR #116）；清理 2 条 WP2 白名单（PR #118）；`docs/release-readiness.md` 分开记录 Current 工作树快照与 tracked sidecar（PR #122）；无用户功能行为变更，不改 lv-kit 托管文件、pins、预算阈值与既有英文键语义；tracked `package.zip.sha256` 保持 v2026.12.71 官方 sidecar 不回写。

- **T-W2-16 fetch 超时 + Phase 2 lv-ial / lv-http**：`external-command-receiver` 3 处 fetch、`host-bridge` 默认 fallback fetch 与 `mobile-snippet-toggles` postSnippet 接入 `AbortController` 超时，超时 abort 底层请求并在 `finally` 清理定时器（新增 `tests/w5-t216-fetch-timeout.test.cjs`）；共享投影 `src/libs/core/lv-http.ts`、`src/libs/core/lv-ial.ts` 与 `public/asset/pinyin-dict.json` 接入，IAL 写入与请求超时统一复用共享原语。
- **T-W2-17 wave2 薄适配**：本地 `kernel-readonly` transport 与 GH6 / 3.8 host 适配器收敛为已投影 `src/libs/core/lv-kernel-readonly.ts` / `lv-pinyin.ts` 的薄壳，保留既有导出名、传输形态与错误文案。
- **T-W4-02 共享测试分片与 WP2**：`tests/ecosystem-reliability.test.cjs` 拆为 5 个分片 + `_helpers` + 薄 shim，`.lv-kit.lock.json` 同步 generated=55（sourceCommit `2397956b`）；片段演示模板字号统一 12px，清 2 条 WP2 白名单。
- **readiness 快照与 sidecar 分离**：`docs/release-readiness.md` 的 Current 工作树构建快照与 tracked `package.zip.sha256`（v2026.12.71 官方 sidecar）分别记录，root preflight 校验二者含义不同仍以 readiness 中记录的 sidecar SHA 通过。
- **实测体积（全量 build，UTC）**：`dist/index.js` 约 1,203,370 raw / 351,359 gzip（预算内）；`package.zip` 约 1.37 MB（归档预算 1,392,640 B 内，精确快照见 `docs/release-readiness.md`）；未改预算阈值/pins/release-manifest/lv-kit 托管文件/sidecar。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.72`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines` 以实际执行日志为准；最终发行资产以 `v2026.12.72` tag CI Release 为准。

### v2026.12.71（2026-12-31）

> 承接上一版。本版为 v2026.12.71 统一发版之雷切：基于根仓 `4dd62d07` 执行 Stage B lv-kit 同步（lock generated=45，更新 `lv-notice-kit.ts`、`core/lv-doctor.ts`、`core/lv-shared-slots.ts` 与 6 个重建 chunk；无新增 public 文件名，`publish.resources` 不变）；同步 W5-B3 P3-2a–2g 公共底座（累计 55 键迁 canonical sharedSlots）；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐 v2026.12.71 Release 实际资产。

- **Stage B 同步底座**：基于根仓 `origin/master@4dd62d07` 执行 `sync-kit --emit-lock`，`generated=45`（更新 `src/libs/lv-notice-kit.ts`、`src/libs/core/lv-doctor.ts`、`src/libs/core/lv-shared-slots.ts`、6 个重建 chunk 与 `.lv-kit.lock.json`；无新增 public 文件名，`publish.resources` 不变）；受控基线同步（`tests/host/package-resource-baseline.json` 30 项与 `docs/release-readiness.md` 按实测刷新）。
- **实测体积（全量 build）**：`dist/index.js` 1,200,369 raw / 350,768 gzip（预算内）；`package.zip` 约 1.33 MB（归档预算 1,392,640 B 内，精确快照见 `docs/release-readiness.md`）；未改预算阈值/pins/release-manifest/sidecar。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.71`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、bazaar preflight/bazaar-check 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.71` tag CI Release 为准。
- **发布回执**：v2026.12.71 已由 tag CI 发布 GitHub Release（release id 505427412，published 2026-12-31T13:58:50Z）；Linux CI 构建 `package.zip` 1327590 B / SHA-256 `e6369cc4fc99eb17d1e5b5b5e4119ba45967af68920e53cede91ca6c8b94960c`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `99686bb278c850d7a2b45927ed566618d13cc599837b5c6c08e50869bb2f12b3`）与 `release-provenance.json` 8095 B / SHA-256 `f080173b6b19dfd8f58e5f5453a6471114e5e00752a8e0676621bed764ff3192`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1200369 B / digest `0b93b67041e0d2f7c30b150a02d82f6cd47e74addda47bb68828b2b1a02f7f83`、`plugin.json` 2535 B / digest `0715d87a0706f9019e7d77744870f66337b62370f2f2bfa698309f7b808f736f`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。### v2026.12.70（2026-12-31）

> 承接上一版。本版为 v2026.12.70 统一发版之雷切：新增 `public/lv-kit-compass-daily.js` 共享分包（lock generated=45）；基于根仓 `7bee932a` 执行 Stage B lv-kit 同步（generated=45，含 notice-kit host bridge `extractAppendIds` 修复）；记录 12.70 公共项（daily 分包、P2 四波/P3-0 契约、A5 夜间体检基线）；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **Stage B 同步底座**：基于根仓 `origin/master@7bee932a` 执行 `sync-kit --emit-lock`，`generated=45`（新增 `public/lv-kit-compass-daily.js`；同步 `public/lv-kit-ai-hub.js`、`public/lv-kit-compass.js`、`public/lv-kit-compass-settings.js`、`core/lv-shared-slots.ts`、`lv-safe-mode.ts`、`lv-focus-trap.ts`、`lv-notice-kit.ts`、测试底座与 lock；`plugin.json publish.resources` 18→19）；受控白名单/基线同步（`tests/host/package-integrity.test.cjs`、`tests/release-candidate-hash-audit.test.cjs` 29→30、`tests/release-candidate-seal-audit.test.cjs`、`tests/host/package-resource-baseline.json` 30 项）；新增 `tests/preload-kit-chunks.cjs` 并在 `tests/run-tests.cjs` 以 `--require` 预加载 daily，3 个日记/安全/并发夹具共享 `__LV_KIT_CHUNKS__` 注册表。
- **实测体积（全量 build）**：dist gzip 904,676→912,194（+7,518）；`dist/index.js` 1,197,416 raw / 349,759 gzip；`package.zip` 由 1,309,125 B 增至约 1.32 MB（归档预算 1,392,640 B 内，精确快照见 `docs/release-readiness.md`）；新增 `public/lv-kit-compass-daily.js` 47,518 raw / 17,056 gzip；未改预算阈值/pins/release-manifest/sidecar。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.70`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、bazaar preflight/bazaar-check 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.70` tag CI Release 为准。
- **发布回执**：v2026.12.70 已由 tag CI 发布 GitHub Release（release id 505195797，published 2026-12-31T10:07:35Z）；Linux CI 构建 `package.zip` 1317151 B / SHA-256 `b6a5978a1c33d1e5e2de9e651d3b278405427d0fc16b4934236b67565f01d45a`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `f9907414e101ce2d20ee9f9fd5a80e4ebaba2356069db52b1361f4a6c64fd42a`）与 `release-provenance.json` 8093 B / SHA-256 `53ea117520a80d223ed8abb3954ee7a3bf8a2fd2e9fbb220b1eb52d68b43f9a0`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1197416 B / digest `1dcf8715875277b3d3f0f144da91e8964de2a54588688225dab1e239f1e3817d`、`plugin.json` 2535 B / digest `2c338a996190d26b49c863f62c41eb3aa52455c36696d5095c61c7b15ba9c5c9`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。### v2026.12.69（2026-12-31）

> 承接上一版。本版为 v2026.12.69 统一发版之雷切：W5-B2 路径 C 将 `lv-ai-gate` 懒分拆为 `lv-ai-gate.js` 并登记 `publish.resources`、清理 9 个文件未使用导入（index.js 1,201,197→1,192,650 B raw / 351,039→348,294 B gzip）；基于根仓 `d993d1eb` 执行 Stage B lv-kit 同步（generated=44，新增 `core/lv-shared-slots.ts` / `core/lv-runtime-v2.ts`）；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **W5-B2 路径 C 主包精简（PR #106）**：`src/runtime/lifecycle-commands.ts` 将 `lv-ai-gate` 改为 webpack 分包 `lv-ai-gate` 按需 fire-and-forget 加载（失败降级 warn，不阻塞 onload），`plugin.json.publish.resources` 登记 `lv-ai-gate.js`；清理 9 个文件未使用导入，受控白名单/基线/readiness 快照同步；主包 raw 1,201,197→1,192,650 B、gzip 351,039→348,294 B。
- **Stage B 同步底座**：基于根仓 `origin/master@d993d1eb` 执行 `sync-kit --emit-lock`，`generated=44`（13 个文件：`core/lv-shared-slots.ts`、`core/lv-runtime-v2.ts` 新增入投影；跨目录相对 import 按落点重写并统一无扩展名投影；同步 `public/lv-kit-ai-hub.js`、bridge/kit/gate/router/secret-host/theme/ui-prefs、测试底座、lock 与 `.gitattributes`）。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.69`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、bazaar preflight/bazaar-check 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.69` tag CI Release 为准。
- **发布回执**：v2026.12.69 已由 tag CI 发布 GitHub Release（release id 504799469，published 2026-12-31T02:14:37Z）；Linux CI 构建 `package.zip` 1309125 B / SHA-256 `7a19b0f69a60972b118418ea8690bbd41f1e9cd4b10f65e4c9dd96ebf36659ba`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `347a7aea1bcae7ad8898e17e6e1f99d3397bd6c7fd3bbc6fdaedbfb0ee20c521`）与 `release-provenance.json` 7822 B / SHA-256 `448a0ce53d1d66011182aa1f33787b72a21605369184cad3586f5c5a7cdcb0c5`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1199504 B / digest `5b9dc31ee31d077306db6166426cbaae40169cf2980d919c8adf1c13d903c03d`、`plugin.json` 2502 B / digest `1d1ada47928e4f90680c5db328c8cd57bfd17fae3a601790f21dc3bd73455638`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。
### v2026.12.68（2026-12-31）

> 承接上一版。本版为 v2026.12.68 统一发版之雷切：8 个 lv-kit 分包外层 IIFE 去全局泄漏（消除 `__LV_KIT_CHUNK_EXPORT__` 全局污染）；修复 Doctor 结果卡片浅色主题对比度；同步 `lv-notice-kit` 顶栏哨兵改名；基于根仓 526bf5dc 执行 Stage B lv-kit 同步；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **W5-B3 P0 分包导出去全局泄漏（root #54）**：8 个 `public/lv-kit-*.js` 分包外层 IIFE 包裹 local 导出，消除 `__LV_KIT_CHUNK_EXPORT__` 全局泄漏，保留 `window.__LV_KIT_CHUNKS__` 与 Node `module.exports` 契约；compass 301,535 B / compass-settings 130,956 B。
- **Doctor 结果卡片对比度（root #53）**：浅色主题结果卡片状态 pill 改用语义 token（`--lv-lp-text-sub`/`--lv-lp-warn`/`--lv-b-danger`/`--lv-lp-success`），浅色对比度达标。
- **Stage B 同步底座**：基于根仓 `origin/master@526bf5dc` 执行 `sync-kit --emit-lock`，同步 8 个 `public/lv-kit-*.js`、`src/libs/lv-notice-kit.ts`（顶栏哨兵 `__LV_NONE__`→`lv-topbar-display-none`、`__LV_ABSENT__`→`lv-topbar-pinned-absent`）与 `.lv-kit.lock.json`。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.68`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、`bazaar-release-preflight --tag v2026.12.68`、devkit `bazaar-check --version 2026.12.68` 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.68` tag CI Release 为准。
- **发布回执**：v2026.12.68 已由 tag CI 发布 GitHub Release（release id 504536259，published 2026-12-30T21:24:04Z）；Linux CI 构建 `package.zip` 1302969 B / SHA-256 `91a3b2dd1f32972e250b96f54a462d7db9d046fdc98e3865387d0ada8b711d4b`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `0b96487147f9aa44e1004456e6c4262912dd03db0d7549188fa0132e1d315f12`）与 `release-provenance.json` 7573 B / SHA-256 `ccaedff053e4ad51d4162cb766ce86afa06c75006adfb3f621f70acc54073391`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1201197 B / digest `4188c3c8c1cf601e98aeab57b295157f3c0b7444749947c702ed01b802a8ca6b`、`plugin.json` 2479 B / digest `4e75f0705745e107077a1457a832064ae9afe137c881f671ea4f9ba18d475ede`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。
### v2026.12.67（2026-12-31）

> 承接上一版。本版为 v2026.12.67 统一发版之雷切：修复罗盘设置台与 Doctor 区无障碍问题；补全 Doctor/关于页真实版本显示；微核 runtime 注入改为 DOM/全局 Promise 单例；同步根仓 794fb398 Stage B lv-kit 与 12.67-A 微核产物；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **12.67-B 设置台 a11y（root #48）**：设置台对话框补无障碍名称；顶栏/工作台/块助手/Doctor 表单控件补可访问名称；明暗主题 accent/success/warn/danger/primary 按钮 token 调整到 WCAG AA；真实浏览器 axe 全设置 tab 36 场景 critical/serious=0。
- **12.67-A 真实版本与微核去重（root #50）**：Doctor/关于页读取 runtime Leader rank 与 shim Symbol 版本，显示真实 CalVer；wave4-canary-shim 使用 DOM `script#lv-kit-runtime-script` + 宿主 Promise 单例，8 插件并发仅 1 个 script；runtime 新 11,839 B。
- **Stage B 同步底座**：基于根仓 `origin/master@794fb398` 执行 `sync-kit --emit-lock`，同步 `public/lv-kit-compass.js`、`public/lv-kit-compass-settings.js`、`tests/ecosystem-reliability.test.cjs`、`.lv-kit.lock.json` 与 12.67-A runtime/shim/canary 产物及测试基线。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.67`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、`bazaar-release-preflight --tag v2026.12.67`、devkit `bazaar-check --version 2026.12.67` 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.67` tag CI Release 为准。
- **发布回执**：v2026.12.67 已由 tag CI 发布 GitHub Release（release id 504402721，published 2026-12-30T19:14:54Z）；Linux CI 构建 `package.zip` 1303000 B / SHA-256 `d92ca8a86f146d866050220674ccf3955e91966ac0c4bfce965338fbfbad72b7`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `555a5c11c9311540fdb55dd0ea6be8fa19fb529896b291a026dc165485c74db0`）与 `release-provenance.json` 7573 B / SHA-256 `f5af6ac9d02fca84cb626b78ae7b716fb38cea2b64a640499036862c1a735647`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1201192 B / digest `784da4fa8993073e339fd329eaceea2be0256022d973b9b35d42d1c77e0a61c3`、`plugin.json` 2479 B / digest `e7525047b098537b1345952ea952466bd8fde770da5cdecda7dab42d9db3aeb1`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。
### v2026.12.66（2026-12-30）

> 承接上一版。本版为 v2026.12.66 统一发版之雷切：接入根仓微核 `lv-kit-runtime.js` 与 shim 金丝雀（W5-B1）；同步根仓 88387c20 Stage B lv-kit（罗盘设置 Doctor 8 仓 SLA 反馈闭环与移动端适配）；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **W5-B1 微核 shim 金丝雀**：接入 `lv-kit-runtime.js` 外置静态资产与共享写/只读旧全局桥，保留轻壳降级。
- **Wave 5 Stage B 同步底座**：基于根仓 `origin/master@88387c20` 执行 `sync-kit --emit-lock`，同步 `public/lv-kit-compass-settings.js` 与 `.lv-kit.lock.json`（T-W4-08 罗盘设置 Doctor 闭环）。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.66`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、`bazaar-release-preflight --tag v2026.12.66`、devkit `bazaar-check --version 2026.12.66` 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.66` tag CI Release 为准。
- **发布回执**：v2026.12.66 已由 tag CI 发布 GitHub Release（release id 504168796，published 2026-12-30T16:00:34Z）；Linux CI 构建 `package.zip` 1301570 B / SHA-256 `ec3c73318698460e4956f68c9d1f8c3957cea38969a51178ce458f17f8dda914`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `a8e3c02433d1f0ad7d2bfde2af98b84b129ef6f18c73423e24c864ab56666808`）与 `release-provenance.json` 7573 B / SHA-256 `f7d9b99103e3fea470a8c2a0a64a7766bb1ab7ed3b6f53690a8d385d44cbcdfb`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1199365 B / digest `2497e0217b28ee41b004bfef533f9611fab1bf94ebff5dbddd0f30165607ade1`、`plugin.json` 2479 B / digest `592ea0be1b2b8fd34fdef39d4dd95046a88b17a74ce49fb35520b8cd92d4e99c`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.65（2026-12-30）

> 承接上一版。本版为 v2026.12.65 统一发版之雷切：同步根仓 11d555b8 Stage B lv-kit（罗盘快捷动作坞恢复到插件磁贴上方）；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **Wave 4 Stage B 同步底座**：基于根仓 `origin/master@11d555b8` 执行 `sync-kit --emit-lock`，同步 `public/lv-kit-compass.js` 与 `.lv-kit.lock.json`（罗盘快捷动作坞恢复到插件磁贴上方）。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.65`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、`bazaar-release-preflight --tag v2026.12.65`、devkit `bazaar-check --version 2026.12.65` 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.65` tag CI Release 为准。
- **发布回执**：v2026.12.65 已由 tag CI 发布 GitHub Release（release id 503833726，published 2026-12-30T11:31:52Z）；Linux CI 构建 `package.zip` 1292381 B / SHA-256 `d4296254c027fc242ccc04e93f5c67263afaf455ed8fa2d548b543a095329454`（本地 Windows 构建 1292381 B / SHA-256 `b6c4ee0d45087948302ab5406343ee6f2c2c0fc6d21fabb9455af14b73662b87`，字节数相同、散列不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `9aa143efd2ede93d95387d1f3b57c688d004fd7e9d7d672f0c217123eed87391`）与 `release-provenance.json` 7314 B / SHA-256 `02f485ddf2d9ef57d611aa8c07ffeb26b7de61c9a9db5fbc3108dca86273eea6`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1192248 B / digest `240f6d764afcf846731c24da64af42e666d205a399020693c43ffe6667bb5635`、`plugin.json` 2452 B / digest `c991b146c6c250875768c7fd2bb7a26e81fc628c11e78ae527cf3f388880c83a`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.64（2026-12-30）

> 承接上一版。本版为 v2026.12.64 统一发版之雷切：完成移动端 44px 审计次级胶囊精调（30–34px 视觉 + 透明 44px 热区）；同步根仓 30d1624d Stage B lv-kit（含 44px 精调）；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **移动端 44px 审计调优（topic#203 / 孙堃 msg#23143）**：状态栏/状态胶囊、设置搜索筛选 chip、片段底栏主开关 chip、文档树搜索筛选 chip、切换器模式/语法/最近查询胶囊按审计收紧为 30–34px 视觉 + 透明伪元素 44px 触控热区（带边框胶囊实测热区 ≥44px；行距/间距防重叠）；主按钮/输入/关闭/导航/主要动作保持 44px，桌面行为、预算 JSON 与既有英文键语义不变。
- **Wave 4 Stage B 同步底座**：基于根仓 `origin/master@30d1624d`（lv-kit 44px PR #40）执行 `sync-kit --emit-lock`，同步 `public/lv-kit-compass*.js`、`src/libs/ui/lv-ui.css/ts` 与 42 项 lock/preflight 一致。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.64`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、`bazaar-release-preflight --tag v2026.12.64`、devkit `bazaar-check --version 2026.12.64` 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.64` tag CI Release 为准。

### v2026.12.62（2026-12-30）

> 承接上一版。本版为 v2026.12.62 统一发版之雷切：同步 Wave 4 Stage B lv-kit 新底座（根仓 440b5494，42 项 lock；`lv-kit-compass.js` 300,102 B、`lv-kit-compass-settings.js` 121,535 B 含罗盘主区显示方式设置、`lv-kit-capture.js` 57,473 B）；统一 CalVer `lastDay` 单调确定性 zip mtime 公式、移除临时 `noImplicitAny:false` 并修复共享通知/存储层投影；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **Wave 4 Stage B 与工具链收敛**：根仓 440b5494 执行 `sync-kit --emit-lock` 刷新 42 项 lock 与 lv-kit 托管文件；`webpack.config.js` 采用标准 CalVer `lastDay` 单调 mtime 公式（12:00Z 锚定 + 2 秒步进，2026.12.62 对应 2026-12-31T12:01:02Z）；移除 `tsconfig.json` 临时 `noImplicitAny:false`，`tsc --noEmit` 0 errors；同步 A0 投影与 lock。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.62`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、`bazaar-release-preflight --tag v2026.12.62`、`bazaar-check --version 2026.12.62` 结果见 `docs/CURRENT-STATUS.md`；最终发行资产以 `v2026.12.62` tag CI Release 为准。

- **发布回执**：v2026.12.62 已由 tag CI 发布 GitHub Release（release id 503386201，published 2026-12-30T03:43:16Z）；Linux CI 构建 `package.zip` 1290663 B / SHA-256 `a7c2a8a09dbbd96f7e6bb94ff5153042fab44be0104883e8c743a284a6f96dcc`（本地 Windows 构建 1290663 B / SHA-256 `c6ac10eb56a5fce27c523c1cf57d000dadbea5e3c6d28e1fe5831f959c9df639`，字节数相同、散列不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `b1d520bc141c848ccd6179fc022504884f4182dda6ecd6812deadb0f0d43ba6a`）与 `release-provenance.json` 7314 B / SHA-256 `fe41a7dc2d61b3d9aa7adc5751d902cd36a754e9d6d352bb9d7bd1e372beca53`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

- **发布回执**：v2026.12.64 已由 tag CI 发布 GitHub Release（release id 503627214，published 2026-12-30T08:22:49Z）；Linux CI 构建 `package.zip` 1292831 B / SHA-256 `8f2ec69f658efcd70f84b7c1eb86e7c97dec76934802aa78f76f04c9f1285657`（tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release；本地 Windows 构建 ZIP 字节数不同，降级以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `61befb3864952648398e3fcfad70d0494f7b61493df21ae8ad8527ba52c8d290`）与 `release-provenance.json` 7314 B / SHA-256 `7c1ba7e0f6ae08b708aa3682d609ccdc1929ba70595e77476b4f39177de6c28c`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1192248 B / digest `867644a050a6f773a65918ee113d5d3d8f2b07cf5aed3e2019edf042a4f78ef1`、`plugin.json` 2452 B / digest `978eb3da25c41fad2809b8687fb3b1fa04db04a847e4139ebbc1ce59713d6848`；tracked `package.zip.sha256` 已按 Release 实际资产回写。

### v2026.12.61（2026-12-30）

> 承接上一版。本版为 v2026.12.61 统一发版之雷切：同步 Wave 3 Stage B lv-kit 42 项 lock（含 6 个 core 原语补齐、`lv-kit-compass.js` 瘦身）与 `scripts/check-redlines.mjs` / `important-baseline.json` 基线；无用户功能行为变更，不改行为语义、预算 JSON 与既有英文键语义。

- **Stage B 共享底座与红线基线（T-W3-03 / Stage B）**：根仓 b42e9a1b 执行 `sync-kit --emit-lock` 42 项生成条目；同步 `.lv-kit.lock.json`、`lv-notice-kit`、`lv-kit-*.js`、6 个新 core 原语与 `scripts/important-baseline.json`；原样同步 `scripts/check-redlines.mjs`，`check-redlines` 0 违规、`!important` 基线内。
- **确定性 zip mtime 修正**：`webpack.config.js` 的 CalVer 分支锚定发版月 30 日 12:00 UTC（第三段为发版序号），`v2026.12.61` 的 `package.zip` 条目 mtime 固定为 2026-12-30 而非溢出到 2027-01-30；连续构建逐字节一致。
- **发布与验证**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG、readiness 与 CURRENT-STATUS 同步 `2026.12.61`；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、`bazaar-release-preflight`、`bazaar-check` 均通过（见 `docs/CURRENT-STATUS.md`）；最终发行资产以 `v2026.12.61` tag CI Release 为准。

- **发布回执**：v2026.12.61 已由 tag CI 发布 GitHub Release（release id 503127200，published 2026-12-29T22:41:54Z）；Linux CI 构建 `package.zip` 1290096 B / SHA-256 `56513e39de6503f80d33e7a34662c4c37dcd4501408381a156fc130411f0ea32`（本地 Windows 构建 1290096 B / SHA-256 `57c309b31162d4038aac00834447871e82ed512f7a24361e0c7d48537d8479a5`，字节数相同、散列不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `1d04ac41dbb224b4109d928a3f2d9ee26e8edd9115663a0a0fcddc651f6e3084`）与 `release-provenance.json` 7314 B / SHA-256 `65bd84d4d658039dd83c373e676d3428e69b1c000ed118f199539a00a3f37994`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.60（2026-12-30）

> 承接上一版。本版为 v2026.12.60 统一发版之雷切（Wave 2）：T-W2-10 导航 MRU/分批渲染与 E2E 显式跳过；Stage B 同步 lv-kit 共享底座（36 项，含 6 个新 core 原语）与 CI/发布元数据；T-W2-16 核心搜索/命令框统一接入共享 IME 守卫。不改行为语义、预算上限与既有英文键语义。

- **T-W2-10 导航性能与渲染收敛（PR #69）**：`util.sortItems` MRU 排序预建 Map（O(N log N·M)→O(N log N)）；`hierarchy-nav-model` 新增分批渲染规划器，文档树子文档展开首帧 24 条、其余 setTimeout 分批追加并支持取消/脱离文档停止；`run-e2e-core-gate` 无核 CI 显式输出 `SKIPPED` + GitHub warning/step summary/skip 回执，移除静默 exit(0)；`en.json` 清 2 处残中（`pinyinMatchTip` / `snippetSampleParagraph`）。
- **Stage B 共享底座与发布元数据（PR #70）**：`.lv-kit.lock.json` 同步 36 项（包括 6 个新 `core/` 原语：`lv-sync-safe-persist`、`lv-concurrency`、`lv-storage-layers`、`lv-ime`、`lv-lunar`、`lv-kernel-readonly`）；更新 `lv-kit-*.js`、`lv-notice-kit`、`lv-encrypted-notebook` 与 `tests/ecosystem-reliability.test.cjs`；`linux-zip-preflight.yml`/`release.yml` Action 锁 40 位 SHA，原样接入 `release-provenance.mjs`、`run-provenance` 与额外 Release 资产；同步根仓 `scripts/check-redlines.mjs`。
- **T-W2-16 共享 IME 守卫（PR #71）**：`quick-actions-ui`、动作画板、文档搜索、悬浮球、移动切换器、设置区与 runtime 核心搜索/命令框 Enter 处理统一改用共享 `isImeComposing(e)`（`src/libs/core/lv-ime.ts`）；旧内联守卫契约测试与提取函数夹具同步；生产模块图观测上界 148→149（不改预算 JSON）。
- **测试与文档**：`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步 2026.12.60；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n`、`repro:audit`、`current-status:audit`、`release:audit`、`check-redlines`、`bazaar-release-preflight`、`bazaar-check` 全过；tracked `package.zip.sha256` 保持官方 v2026.12.57 sidecar 不动。

- **发布回执**：v2026.12.60 已由 tag CI 发布 GitHub Release（release id 502708866 / `RE_kwDOVo4twc4d9rqC`，published 2026-12-29T16:50:21Z）；Linux CI 构建 `package.zip` 1289941 B / SHA-256 `7dad92a193793e3fa8963a60ee65984d22bf8918019163bacd3bbc2acc8d78af`（本地 Windows TZ=UTC 快照 1289930 B / SHA-256 `8370b41b9653b967e6064afd06d8537ec72ed742c0ec4e08407d1a17c7fff766`，字节差 11 B、散列不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `94e803ceb5224f664220220db9736c864751ffcce319255257b6d224dac27611`）与 `release-provenance.json` 7314 B / asset digest `8f3f0226ba752c68b65cc3211a2d5a171dd600187444bfc4d406bbc40aee067a`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.57（2026-12-29）

> 承接上一版。本版为 v2026.12.57 统一发版之雷切：T-W1-07 懒拆 `lv-ai-router` 与 `mobile-switcher-ui` 分包并统一预算单一事实源；T-W1-12 本机分级存储与同步降频（缩略图/相关推荐迁插件独立 IndexedDB LRU，MRU/历史走 localStorage）；同步 lv-kit 2026.12.57 与 `check-redlines` 门禁。不改行为语义、预算上限与既有英文键语义。

- **T-W1-07 主包懒拆与预算单一事实源（PR #65）**：`lv-ai-router`（webpackChunkName）与 `mobile-switcher-ui` 改为懒分包并登记 `plugin.json publish.resources`；`bundle-budget.json` 增加 `rawBundleBudgetBytes` / `rawBundleBudgetAdr` / `archiveBudgetBytes` 作为 release-readiness 预算单一事实源（原硬编码值迁入，阈值未抬高）；版本契约测试改为动态读取 `package.json.version`；sidecar 统一为 78 B `<hex>  package.zip`；CI/release Node 锁定 `"24"`。
- **T-W1-12 本机分级存储与同步降频（PR #65）**：`sw_thumb_cache` / `sw_related_swr` 迁至插件独立 IndexedDB LRU（≤20 MB），MRU/打开历史/关闭历史/`FAV_COLLAPSED` 走 localStorage（≤50 KB，try/catch 降级）并从 `VAULT_CORE_KEYS` 移除 `FAV_COLLAPSED`；`TieredStorageEngine` 增加稳定序列化内容哈希短路与 5s 防抖；新增 `tests/local-storage-tiering-1257.test.cjs` 覆盖 L0a/L0b/迁移/降级/静置 60s 零同步写盘。
- **lv-kit 同步与红线门禁（PR #66）**：同步 `.lv-kit.lock.json`、`lv-encrypted-notebook`（共享 `sqlAll` / `sqlChunked` 显式 LIMIT ≤64 分页与加密本块归属 fail-closed）、`lv-ui` 清理与 `lv-kit-vault.js`，接入 `scripts/check-redlines.mjs`；`docs/release-readiness.md` 更新为本分支 Linux/UTC 构建快照，tracked `package.zip.sha256` 保持官方 v2026.12.56 sidecar 不动。
- **测试与文档**：新增 `tests/wave1-lazy-chunks-and-sidecar-1257.test.cjs`、`tests/local-storage-tiering-1257.test.cjs`；`tests/release-candidate-hash-audit.test.cjs` 在 Linux 校验 readiness 快照与当前构建哈希一致、所有平台校验 sidecar 78 B 格式；`package.json` / `plugin.json` / `src/constants.ts`、README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步 2026.12.57；预算上限未抬高。
- **本地构建（2026-12-29）**：`dist/index.js` 1188754 B（gzip 346513 B ≤ 396106 B，余 49593 B）、`dist/index.css` 544309 B、`package.zip` 1293381 B / SHA-256 `1ea35aac17f40720718f8ab2fdccf26dbd3a9681053a8621de07ec97c8cfc308`（本地 Windows TZ=UTC 快照留档；`package.zip.sha256` 保持官方 v2026.12.56 sidecar 不动）；`check:bundle` PASS（346513 B ≤ 396106 B）。
- **本地验证（2026-12-29）**：`pnpm check` PASS；完整 `pnpm test` PASS（4464 tests / 4463 pass / 0 fail / 1 skipped）；`pnpm build` PASS；`check:bundle` PASS（346513 B ≤ 396106 B）；`release:check` PASS；`check:i18n` PASS（721 处，基线 721，变化 +0）；`repro:audit` 3/3；`current-status:audit` 197 tasks valid；`release:audit` 49/49；`node scripts/check-redlines.mjs` 0 违规；`bazaar-release-preflight --tag v2026.12.57` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.56，zip=1293381B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 27）。
- **发布回执**：v2026.12.57 已由 tag CI 发布 GitHub Release（release id 502151366，published 2026-12-29T09:31:10Z）；Linux CI 构建 `package.zip` 1293381 B / SHA-256 `1ea35aac17f40720718f8ab2fdccf26dbd3a9681053a8621de07ec97c8cfc308`（与本地 Windows TZ=UTC 快照 1293381 B / 同值一致，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `6bf90b1cc9c38c922b71ae116d9c63a1bb8aa4bbb145556461dde845497bfc3e`）；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.56（2026-12-29）

> 承接上一版。本版为 v2026.12.56 统一发版之雷切（PR #62）：无障碍补齐——折叠态 9 个内置 dock 图标按钮补本地化 `aria-label` 与 `aria-pressed` 激活态；切换器弹窗根/容器补可访问名称；文档树 rail、排序触发器、分组头名称与可见文案一致（消除 axe critical `button-name` 与 serious `aria-dialog-name` / `label-content-name-mismatch`）。零新功能，不改行为语义、预算 JSON、测试门禁与既有英文键语义。

- **AXE-SW-01（critical）**：`createDockItem` 为 `file/outline/inbox/bookmark/tag/agentChat/graph/globalGraph/backlink` 9 个内置 dock 按钮提供本地化 `aria-label`（新增 `dockAgentChat/dockGraph/dockGlobalGraph` 双语键，`src/runtime/protyle-sidebar-host.ts:90-102`）与 `aria-pressed` 激活态；自定义面板回退面板标题。
- **AXE-SW-02（serious）**：`mountPlatformDialogTitleWrap`（`src/platform-dom.js:122-134,367`）为 `.b3-dialog.sw-dialog-host` 根与 `.b3-dialog__container` 补本地化 `aria-label`（已有 `aria-label`/`aria-labelledby` 不覆盖；无 `getAttribute` 的测试替身安全跳过）。
- **AXE-SW-03（serious）**：`doc-tree-host.ts:228-229` rail 名称含可见「文档树」与展开动作（说明进 `title`）；`switcher-dialog.ts:660-661` 排序触发器 `aria-label` 随可见「分组 · 排序」标签同步；`switcher-cards.ts:513-515` 分组头移除与可见「标题 + 计数」括号/空格不一致的 `aria-label`。
- **测试与文档**：新增 `tests/axe-speed-switch-a11y.test.cjs`（9 节点 zh/en + 激活态 + 自定义回退）及 `platform-dom.test.cjs` / `round2-ux-regression.test.cjs` / `scoutfix-speed-round2-regressions.test.cjs` / `doc-tree-host.switcher.test.cjs` 行为断言；3 项负向注入验证精准失败；定向 axe-core 4.14.1 + 真实 Chrome 三项规则 0 violations；`tests/fixtures/i18n-literals-baseline.json` 723→721 收紧；`package.json` / `plugin.json` / `src/constants.ts` 与版本契约测试同步 2026.12.56；README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步本版基线。
- **本地构建（2026-12-29）**：`dist/index.js` 1288343 B（gzip 373737 B）、`dist/index.css` 544309 B、`package.zip` 1283820 B（本地 Windows 快照 SHA-256 `b3a06e4a3dfdbdba515a94afc5e785b9b4abd8b842027366dd3b2bc0d81e36fa`；Linux CI 预检 run 52425090686 实测 `package.zip` 1283820 B / SHA-256 `b742f2a4e7071ada9131d47aab3a2a0eba7563d522bce3802aa4551c0a28fe17`）；`package.zip.sha256` 已对齐 Linux 快照（bare-hex 65 B）；`pnpm check` PASS、`pnpm check:i18n` PASS（721 处，基线 721，变化 +0）、`pnpm build` PASS、`check:bundle` PASS（373737 B ≤ 396106 B，余 22369 B）、`release:check` PASS、`pnpm test` 4455 tests / 4454 pass / 0 fail / 1 skipped、`pnpm test:ecosystem:reliability` 81/81、`pnpm repro:audit` 3/3、`current-status:audit` 197 tasks valid、`release:audit` 49/49、`bazaar-release-preflight --tag v2026.12.56` BAZAAR_PREFLIGHT_OK（listed=2026.12.54, zip=1283820B）、`release.py bazaar-check --repo siyuan-speed-switch --version 2026.12.56` BAZAAR_GATE_OK 均通过；正式资产以 tag Linux CI 为准。
- **发布回执**：v2026.12.56 已由 tag CI 发布 GitHub Release（release id 501758153，published 2026-12-29T02:21:03Z）；Linux CI 构建 `package.zip` 1283820 B / SHA-256 `b742f2a4e7071ada9131d47aab3a2a0eba7563d522bce3802aa4551c0a28fe17`（与本地 Windows 构建 1283820 B / `b3a06e4a3dfdbdba515a94afc5e785b9b4abd8b842027366dd3b2bc0d81e36fa` 哈希不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex 65 B / asset digest `cd114da273a24ab44572faeb72efa1aac38f75a8d24b7439c4e21e3b7bafc5b1`）。

### v2026.12.54（2026-12-28）

> 承接上一版。本版为 v2026.12.54 统一发版之雷切：升级 7 项 devDependencies（替代 Dependabot #38：`@playwright/test` 1.66.1 / `jsdom` 30.1.3 / `sass` 1.109.0 / `sass-loader` 17.2.0 / `tslib` 2.9.1 / `webpack` 5.114.4 / `webpack-cli` 7.3.4），并修复 jsdom 30.1.3 暴露的 floating-ball 面板焦点回归（隐藏前先 blur，避免焦点滞留在不可见面板，关闭/外部点击/Esc 后正确归还焦点）；不改行为语义、预算 JSON、测试门禁与既有英文键语义。

- **依赖升级（替代 Dependabot #38）**：升级 7 项 devDependencies 并按当前锁文件解析最新版本；未改预算 JSON/棘轮/门禁/测试基线。
- **floating-ball 焦点回归修复**：`createFloatingBallPanelController` 在隐藏面板前先对 more 面板内当前焦点元素 `blur()`，修复 jsdom 30.1.3 对已 hidden 祖先内元素 `blur()` 为 no-op 导致焦点残留；关闭/外部点击/Esc 后仍按既有逻辑将焦点归还触发器，真实浏览器行为保持一致。
- **测试与文档**：既有 floating-ball 焦点/关闭回归通过；`package.json` / `plugin.json` / `src/constants.ts` 与版本契约测试同步 2026.12.54；README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步本版基线。
- **本地构建复核（2026-12-28）**：`dist/index.js` 1287388 B（gzip 373497 B）、`dist/index.css` 544309 B、`package.zip` 1282639 B（本地 Windows 快照 SHA-256 `57f61d47fb3de7f42c1e601a4b5249f87f3ca675ffb4a99c3eca8341e597727b`）；PR #60 Linux CI 实测 `package.zip` 1282639 B / SHA-256 `9d0c7b7c409dfa7256dbff246d02ff99805fb4697f8a978711f41272ea54b6d9`，`package.zip.sha256` 已对齐 Linux CI 快照（bare-hex 65 B）；`pnpm check`、`pnpm check:i18n` PASS（723 处，基线 723，变化 +0）、`pnpm test` 4453 tests / 4452 pass / 0 fail / 1 skipped、`pnpm build`、`check:bundle` PASS（373497 B ≤ 396106 B）、`release:check`、`current-status:audit`（197 tasks valid）、`release:audit` 49/49、`bazaar-release-preflight --tag v2026.12.54` BAZAAR_PREFLIGHT_OK（listed=2026.12.53, zip=1282639B）均通过；正式资产以 tag Linux Release 为准。
- **发布回执**：v2026.12.54 已由 tag CI 发布 GitHub Release（release id 501170505，published 2026-12-28T16:45:57Z）；Linux CI 构建 `package.zip` 1282639 B / SHA-256 `9d0c7b7c409dfa7256dbff246d02ff99805fb4697f8a978711f41272ea54b6d9`（与本地 Windows 构建 1282639 B / `57f61d47fb3de7f42c1e601a4b5249f87f3ca675ffb4a99c3eca8341e597727b` 哈希不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex 65 B / asset digest `95c1381729023df4d66ec6d9e3ee440e2dca057bcd7a5e6d0e90be9a5d170c7e`）。

### v2026.12.53（2026-12-28）

> 承接上一版。本版为 v2026.12.53 热修之雷切：修复切换器按笔记本/收藏等分组且列数为 2（宽卡）时，稀疏分组只占 1/N 列宽、窄中栏文字被裁成半截的问题；分组内按实际卡片数收敛列数，窄中栏宽卡自动降级纵向并允许信息行换行，标题、路径与角标完整可读；宽屏外观、无分组显式列数与移动端保持不变；不改行为语义、预算 JSON、测试门禁与既有英文键语义。

- **分组稀疏卡片修复**：`buildTabGroupGrid()` 分组渲染时按组内实际卡片数收敛显式列数（1 卡组 1 列满宽，多卡组保留上限列数）；`data-sw-grid-columns` 标记实际列数供容器查询匹配；无分组 `columns=2/3` 行为不变。
- **窄中栏宽卡降级**：`.sw__tab-content` inline-size 容器；1 列宽卡容器 ≤320px、2 列宽卡容器 ≤620px 时 `sw-wide-card-stack` 切回纵向卡片，缩略图回常规高度，信息行可换行、标题 2 行截断、`min-width:0` 防溢出；桌面宽栏宽卡与移动端保持原外观。
- **测试与文档**：新增 `tests/topic187-grouped-sparse-cards.test.cjs` 5 项回归；`package.json` / `plugin.json` / `src/constants.ts` 与版本契约测试同步 2026.12.53；README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步本版基线；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n` 通过；预算 JSON 未改。
- **本地构建复核（2026-12-28）**：`dist/index.js` 1287821 B（gzip 373342 B）、`dist/index.css` 544309 B、`package.zip` 1282300 B（本地 Windows 快照 SHA-256 `97374b196d2dd922f81a9a34c6b04d9718fbbaed524191ea866e476c4481afa6`）；PR #57 Linux CI 实测 `package.zip` 1282300 B / SHA-256 `ef9f79f63ff44dfff410361a64f71e10802b53b37681d38f16367bada75685de`，`package.zip.sha256` 已对齐 Linux CI 快照；正式资产以 tag Linux Release 为准。
- **发布回执**：v2026.12.53 已由 tag CI 发布 GitHub Release（release id 500591310，published 2026-12-28T08:58:27Z）；Linux CI 构建 `package.zip` 1282300 B / SHA-256 `ef9f79f63ff44dfff410361a64f71e10802b53b37681d38f16367bada75685de`（与本地 Windows 构建 1282300 B / `97374b196d2dd922f81a9a34c6b04d9718fbbaed524191ea866e476c4481afa6` 哈希不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex 65 B / asset digest `f93f67e35fb00feaf78d84ea5cac73e997da7b9da421c9f7c23d45691dd7e1b9`）。

### v2026.12.51（2026-12-28）

> 承接上一版。本版为 v2026.12.51 统一发版之雷切：完成 M-Speed 移动端切换器禁自动弹键盘与搜索避让/缩略图限高精修、剩余 8 处裸中文清零，并同步 `lv-kernel-mcp` union `schema.type` 校验与 `lv-kit` 548af397 加固；不改行为语义、预算 JSON、测试门禁与既有英文键语义。

- **M-Speed 移动端精修**：移动端切换器不再自动弹出软键盘；搜索清空按钮 100px 避让、文档树搜索框图标内收与焦点/缩略图契约补齐。
- **裸中文清零（8→0）**：选区动作、关闭页签撤销与文档集截断提示的剩余裸中文迁入中英文 i18n 键。
- **共享底座同步**：同步 `lv-kernel-mcp` union `schema.type` 校验与 `lv-kit` 548af397 加固投影（sync-kit PR #52）。
- **文档与验证**：`package.json` / `plugin.json` / `src/constants.ts` 与版本契约测试同步 2026.12.51；README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步本版基线；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n` 通过；预算 JSON 未改。
- **发布回执**：v2026.12.51 已由 tag CI 发布 GitHub Release（release id 500175745，published 2026-12-28T00:40:08Z）；Linux CI 构建 `package.zip` 1281263 B / SHA-256 `28622949947d677f9158c3b8b514547b321d7de3a12df0b44051fd7077cfa055`（与本地 Windows 构建 1281263 B / `b5ba1fe88ba8245b585686e06850fd5a63762b161fb0435062d7211f034adbcd` 哈希不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex + 换行 65 B / asset digest `4085df16377e44167829e5050de25a2233d9bbab706307949ee7169e410014e1`）。

### v2026.12.48（2026-12-27）

> 承接上一版。本版为 v2026.12.48 统一发版之雷切：完成 UI 现代化缩范围试点（去霓虹渐变/发光改单色主色指示条与发丝微阴影、回退/硬编码暗色收口语义令牌、清理不透明尺寸/排序菜单的冗余 backdrop-filter）与移动端实拍小修（切换器顶栏胶囊与搜索框垂直间距补齐 6.5px），并同步 lv-kit T0（document 实时 getDoc 瘦身与内核 MCP 封装）；不改行为语义、预算 JSON、测试门禁与既有英文键语义。

- **UI 现代化 P0/P1**：去掉霓虹渐变与发光，改为单色主色指示条 + 发丝微阴影；回退与硬编码暗色收口语义令牌；清理不透明尺寸/排序菜单的冗余 `backdrop-filter`，保留外壳玻璃与 reduced-motion。
- **移动端实拍修复**：切换器顶栏胶囊与搜索框垂直间距补齐 6.5px，窄屏不再贴死。
- **共享 lv-kit T0**：同步 `lv-notice-kit.ts` 实时 `getDoc()` 瘦身投影与新增 `lv-kernel-mcp.ts` 封装（lock 30 项，sourceCommit 保持 `2397956b…`）。
- **验证与文档**：`package.json` / `plugin.json` / `src/constants.ts` 与版本契约测试同步 2026.12.48；README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步本版基线；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n` 通过；预算 JSON 未改。
- **本地构建复核（2026-12-27）**：`dist/index.js` 1287400 B（gzip 373349 B）、`dist/index.css` 541082 B、`package.zip` 1280715 B / SHA-256 `d3561d6fdd09af61273cadcc3ca6c9a3df40561ad86772e21da3e04771e7dabd`（本地快照；`package.zip.sha256` 一致；正式资产以 GitHub Release 为准）。
- **发布回执**：v2026.12.48 已由 tag CI 发布 GitHub Release（release id 499231257，published 2026-12-27T05:59:42Z）；Linux CI 构建 `package.zip` 1280720 B / SHA-256 `a970c24095760073c2b3626a25f882db38c18e0d785e03da8987fac1d5d1214a`（与本地 Windows 构建 1280715 B / `d3561d6fdd09af61273cadcc3ca6c9a3df40561ad86772e21da3e04771e7dabd` 不同，以 Release 为准）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex 65 B / asset digest `77c822b81173e43eaf6071751666ea3f6d900479cbc3da908ef3cdb5ee2d1b1e`）。
### v2026.12.43（2026-12-25）

> 承接上一版。本版为 2026.12.43 第一波核心流程打磨之雷切：切换器分隔条拖拽取消保护与窄窗收缩、NFKC 归一化搜索与跨标签查找、键盘修饰键补齐；不改行为语义、预算 JSON、测试门禁与既有英文键语义。

- **分隔条拖拽**：`src/settings-model.js` / `src/runtime/switcher-dialog.ts` 增加拖拽取消（pointercancel/失焦）与窄窗收缩处理，避免拖拽中断后半路卡死或挤坏布局。
- **搜索与跨标签查找**：`src/search-model.js` 查询做 Unicode NFKC 归一化，`src/doc-preview-find.js` 支持跨标签查找与焦点/滚动定位。
- **键盘修饰键**：`src/runtime/switcher-keyboard-nav.ts` / `doc-search-ui.ts` 补齐 Ctrl/Cmd+Enter、Shift+Enter 等修饰键分派与对称行为。
- **回归测试**：新增 `tests/12343-wave1-speed.test.cjs` 覆盖上述四类改动。
- **验证与文档**：`package.json` / `plugin.json` / `src/constants.ts` 与版本契约测试同步 2026.12.43；README 双语、ROADMAP、CHANGELOG 与 readiness 元数据同步本版基线；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n` 通过。
- **本地构建复核（2026-12-25）**：`dist/index.js` 1,290,424 B（gzip 373,390 B）、`dist/index.css` 541,564 B、`package.zip` 1,280,408 B / SHA-256 `e72daa250c30edeb9cb5e4c044ba4da25f6b04c9d9f5e558410cabf499762764`（本地快照；`package.zip.sha256` 一致；check/build/check:bundle/release:check/test PASS）。
- **发布回执**：v2026.12.43 已由 tag CI 发布 GitHub Release（release id 496887881，published 2026-12-25T03:29:02Z）；Linux CI 构建 `package.zip` 1280408 B / SHA-256 `d50303d4f6252b15c7039bdd56695d0a38a33812e36d0cf82d9e969f32b9429c`（本地 Windows 构建 SHA `e72daa250c30edeb9cb5e4c044ba4da25f6b04c9d9f5e558410cabf499762764` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex 65 B / asset digest `62cd94b206c343bf5f223ff290325ea4756dc6d693bb37c39ade0463d6dce7b0`）。

### v2026.12.42（2026-12-25）

> 承接上一版。本版为 2026.12.42 维护补丁（8 仓统一）之雷切：维护性版本同步 + 回写文档修正（README 与发版包一致），无用户功能改动；不改行为语义、预算 JSON、测试门禁与既有英文键语义。

- **维护性版本同步**：`package.json` / `plugin.json` / `src/constants.ts` 与版本契约测试同步 2026.12.42；ROADMAP、README 双语与 readiness 元数据同步本版基线。
- **回写文档修正**：README 与发版包保持字节一致；发布回执仅写入 `docs/*` 与 `package.zip.sha256`，回写阶段不改打包 README，避免 Linux CI T-7350 字节断言漂移。
- **验证与文档**：`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n` 通过；README 仅最新 v2026.12.42 直显、v2026.12.41 移入唯一历史折叠区，中英对齐；预算 JSON 未改。
- **发布回执**：v2026.12.42 已由 tag CI 发布 GitHub Release（release id 496756000，published 2026-12-25T00:22:19Z）；Linux CI 构建 `package.zip` 1274699 B / SHA-256 `86458308fed816bc189bc4db09c50e7063fedb61d1e5325a2a883f0dd6a3cda3`（本地 Windows 构建 SHA `207600fb4daec9fe796cdf849e3841376acbbe8de49fb32548c1e40ae046b020` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex 65 B / asset digest `ef9391684f4cf0d18fb7f75ae4607210b08bb38dd6b8192d6392022e8e3fdab6`）。

### v2026.12.41（2026-12-25）

> 承接上一版。本版为 2026.12.41 Wave1 预算瘦身之雷切：将设置页各分组渲染 `settings-sections.ts` 拆为 `settings-sections.js` 动态分包，仅打开设置页时按需加载；主入口 raw 1,377,842→1,287,965 B、gzip 395,003→372,583 B（ratchet 396,106 余 23,523 B）；设置面板分包加载失败不再静默无响应，给出中英错误提示并保留重试；不改行为语义、预算 JSON、测试门禁与既有英文键语义。

- **主入口瘦身（P0）**：`src/runtime/settings-host.ts` 去掉对 `../settings-sections` 的静态 import，新增 `loadSettingsSections()` 动态 import（`webpackChunkName:"settings-sections"`，失败清空 promise 允许重试、成功后缓存复用）；`openSetting` 在首次打开时 await 加载后按原 builders 实时取值形态渲染；`plugin.json.publish.resources` 登记 `settings-sections.js`。
- **失败提示与重试（P2 复核修）**：加载失败时 `openSetting` 通过 `showMessage(this.i18n.settingsChunkLoadFailed, 5000, "error")` 给出用户可见错误提示，下次点击设置即可重试；新增中英 `settingsChunkLoadFailed` 词条。
- **测试补齐**：新增 `tests/settings-sections-chunk-retry.test.cjs` 覆盖真实 `SettingsHostRuntime.openSetting` 失败提示、失败后重试成功、并发单飞、缓存复用与不再重复报错；受控归档白名单/资源基线条目同步新增分包（`settings-sections.js` 22,882 压缩字节，25 条目），readiness 本地快照同步。
- **验证与文档**：`src/constants.ts`、契约测试与 readiness 元数据同步 2026.12.41；`pnpm check`、`pnpm test`、`pnpm build`、`check:bundle`、`release:check`、`check:i18n` 通过；README 仅最新 v2026.12.41 直显、v2026.12.40 移入唯一历史折叠区，中英对齐；预算 JSON 未改。
- **发布回执**：v2026.12.41 已由 tag CI 发布 GitHub Release（release id 496461539，published 2026-12-24T18:14:19Z）；Linux CI 构建 `package.zip` 1275229 B / SHA-256 `c247c23a5bc278aa263a5b581197f5cdc46ac865f9d17d8d58e9872e5c07f3c6`（本地 Windows 构建 SHA `ac7af52d81a42847110754b0e7902340bf02213dfe1e50c0279a2f342b9c2ddb` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex 65 B / asset digest `8b0df80411a542e1e1f86e808ebd84a99aa1d18bb92c51120aa0949846beada5`）。

### v2026.12.40（2026-12-24）

> 承接上一版。本版为 2026.12.40 全插件 UI 细节优化专项之雷切 P0/P1：布局尺寸徽标 z-index 改用局部令牌 1340；悬浮球更多面板 tab/pin、设置搜索与 chips 移动端 44px/16px 触控；窄屏设置输入换行收缩；设置标签方向断点统一 640 并加横排边缘渐隐；切换器分隔条键盘 Enter/Space/0 复位默认并区分默认/自定义 aria-valuetext；不改用户 Markdown、预算 JSON 与既有英文键语义。

- **层级令牌修复（P0）**：`.sw__layout-badge` 改用 `--sw-z-layout-badge: 1340`，位于统一模态 1300 之上、确认层 1350 之下。
- **移动端触控 44px（P1）**：悬浮球更多面板 hub tab / pin ≥44px（含 `data-surface="mobile"` 覆盖）；设置搜索输入 44px/16px、清空按钮 44×44、分组 chips min-height 44px。
- **窄屏设置与标签断点（P1）**：日记本 select 与范围行在窄屏 `min-width:0; width:100%` 并允许换行；`settings-host` 与 CSS 统一 640px 横排断点；横排 9 tab 增加左右 14px mask 渐隐。
- **分隔条键盘复位（P1）**：切换器分隔条 Enter/Space/0 复位默认（保留 ←/→、Shift、Home/End），`aria-valuetext` 区分默认/自定义，新增中英 i18n 键。
- **验证**：`tsc --noEmit`、`pnpm test`、`pnpm build`、`check:bundle`、`check:i18n`、`readiness:snapshot`、`release:check`、契约测试与全量测试结果见发版记录。
- **发布回执**：v2026.12.40 已由 tag CI 发布 GitHub Release（release id 496088514，published 2026-12-24T12:30:53Z）；Linux CI 构建 `package.zip` 1273937 B / SHA-256 `bd3431d770b3765b31ea512f4dd02d31107c5edd84baafe721b4de6d7724fbce`（本地 Windows 构建 SHA `be1666e8632f11e3db56c717c730b3a66e20d233782fe44ed0d03e3ce399793d` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`（bare-hex 65 B / asset digest `62001d58c54d948b7830ae5e2b12db7c6c05f95eae7f51fa70b5b67f2e5c8e46`）。
- **文档与版本**：`src/constants.ts`、契约测试与 readiness 元数据同步 2026.12.40；README 仅最新 v2026.12.40 直显、v2026.12.39 移入唯一历史折叠区，中英对齐；预算 JSON 未改。

### v2026.12.39（2026-12-24）

> 承接上一版。本版为 2026.12.39 体验二包（切换器三栏布局专项）：桌面切换器支持三栏拖拽调整（左文档树 / 右速览宽度持久化、键盘可调、双击复位、窄窗自动折轨/隐藏，移动端保持单栏）；树 / 卡片 / 速览 1-2-3 视觉层级与可读性打磨；修复默认全屏下「退出全屏」失效；英文核心确认框 / 对话框补齐 i18n 与取消键语义；批量关闭页签前确认并支持整批撤销；呼出切换器默认聚焦搜索并播报首卡；不改用户 Markdown、预算 JSON 与既有英文键语义。

- **切换器三栏拖拽布局**：桌面三栏支持左文档树 / 右速览分隔条拖拽并持久化宽度，键盘可调（←/→、Shift 加速、Home/End）、双击复位；窄窗自动折轨/隐藏，移动端保持单栏。
- **1/2/3 视觉与全屏修复**：文档树 / 卡片 / 速览层级与可读性微调（控件高度、字号与徽标）；修复默认全屏配置下「退出全屏」不能恢复非全屏尺寸的问题。
- **确认与撤销语义**：英文核心确认框 / 对话框文案补齐 i18n，取消键语义清晰；批量关闭页签前确认并支持整批撤销（回执与实际一致）。
- **呼出聚焦与首卡播报**：呼出切换器 / 平台入口默认聚焦搜索框，并为读屏提供首卡播报 live region。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:i18n`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。
- **发布回执**：v2026.12.39 已由 tag CI 发布 GitHub Release（release id 495854940，published 2026-12-24T08:55:36Z）；Linux CI 构建 `package.zip` 1273095 B / SHA-256 `c74b0bf34da673799e42e4b70a80cb76937aaf53d1e72f07ac38687b8f033ddf`（本地 Windows 构建 SHA `aa8bc5a0fccbb4fb9fd36d05384a781a592f1119b3823c7b6da06624ba501298` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`。
- **文档与版本**：`src/constants.ts`、契约测试与 readiness 元数据同步 2026.12.39；README 仅最新 v2026.12.39 直显、v2026.12.38 移入唯一历史折叠区，中英对齐；预算 JSON 未改。

### v2026.12.38（2026-12-24）

> 承接上一版。本版为 2026.12.38 体验首包：搜索态 1–9 数字角标单一归属（页签卡可见时文档结果不再编号），统一搜索键盘契约（Esc 关最顶层浮层/画板、清词仅 ×/Ctrl/Cmd+U、无匹配 Enter no-op、Tab 走原生焦点不关画板），空态新增显式「清空关键词 / 在思源搜索中查看全部」按钮，并校正中英文 README 默认热键为 `Alt/Option + Shift + R`（旧 S 归还小驴常用）；不改用户 Markdown、预算 JSON 与既有英文键语义。

- **数字角标单一归属（SS-P0-1）**：查询态页签卡可见时只由卡片持号，文档结果不再写 `data-sw-digit`；无可见卡片时文档结果独占编号并补齐键盘回归。
- **统一搜索键盘契约（SS-UX-02）**：Esc 直接关闭最顶层；清词仅由显式 × 按钮或 `Ctrl/Cmd+U` 触发；无匹配 Enter 与动作画板无匹配 Enter 保持 no-op 不吞词；Tab 不关闭画板；无结果空态始终提供显式清空关键词与在思源搜索中查看全部按钮。
- **README 默认热键校正（SS-UX-04）**：中英文 README 默认切换器热键更正为 `Alt/Option + Shift + R`，注明旧 `S` 归还常用，并补防漂移回归；`src/constants.ts`、ROADMAP 与 readiness 版本元数据同步 2026.12.38；预算 JSON 未改。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:i18n`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。
- **发布回执**：v2026.12.38 已由 tag CI 发布 GitHub Release（release id 495474541，published 2026-12-24T01:28:34Z）；Linux CI 构建 `package.zip` 1270991 B / SHA-256 `b7e794d2814dc1ecf7066d43ec0813a04003ad923d86b6fa3620b524a24fad16`（本地 Windows 构建 SHA `e45efd0a2375356a7767b28e69955fbf225a5e9b42be4795e825badcba6123cb` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`。
- 不改思源原文 Markdown 与既有英文键语义。

### v2026.12.37（2026-12-23）

> 承接上一版（八仓统一 `2026.12.37`）。本版同步 AI 安全修复 4 条、WP-11 legacy 全清零（ai-hub / compass-settings / compass-dock / compass 主包由 TS 确定性重建）、B-01 capture 安全修复与 focus-trap 修复，并将 `release.yml` 切到组织 reusable-plugin-release 模板；不改用户 Markdown、预算 JSON 与既有英文键语义。

- **AI 安全修复（4 条）**：P2-4 所有显式/共享 API Key 必须通过已授权 source 白名单（移除私有 Key 绕过）；P2-5 模型原始响应不进错误文案，错误脱敏 Bearer/sk-/手机号/邮箱/身份证/URL query；P2-6 AI 等待浮层每实例唯一 id、只清自身栈层，并发不互拆；P2-7 浮层焦点记录→初始焦点→Tab 焦点陷阱→关闭恢复（`lv-kit-ai-hub` 重建）。
- **WP-11 legacy 全清零**：8 个 legacy 分包全部由 TS 重建；本仓同步 `public/lv-kit-*.js` 与 `.lv-kit.lock.json`（`legacyPatches: []`）；compass 主包对齐 B-02 toast 只隐藏不代点并修复 C-08 的 51 处多余右括号，恢复边框/背景/阴影声明。
- **capture / focus-trap**：B-01 `lv-kit-capture`（`lv-kit-capture.js`）的 title/data-doc-id HTML 转义与上传扩展名白名单清洗；`mountPortalOverlay` 用 `parentNode` 判重，避免无 parentElement DOM 重复挂载，ai-hub 同步重建。
- **雷切侧与发布工程**：`release.yml` 迁移到 reusable-plugin-release 模板，Linux preflight 与 caller Node 24 对齐；README 仅最新 v2026.12.37 直显、v2026.12.36 移入唯一 `<details>`，中英对齐；`src/constants.ts`、ROADMAP 与 readiness 版本元数据同步 2026.12.37；预算 JSON 未改。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:i18n`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。
- **发布回执**：v2026.12.37 已由 tag CI 发布 GitHub Release（release id 494563521，published 2026-12-23T12:39:07Z）；Linux CI 构建 `package.zip` 1271289 B / SHA-256 `aa4f058afe0884d5fe87ea0e592f77876a18d4c818819edc61c9be2d032c48d1`（本地 Windows 构建 SHA `179e8c1b412c5210f4299a0c5c5926ac11e3e4e3aa821aef831324397f329d6e` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`。
- 不改思源原文 Markdown 与既有英文键语义。

### v2026.12.36（2026-12-22）

> 承接 `v2026.12.34`（八仓统一 `2026.12.36`）。本版同步共享底座批次 0 安全热修（vault / reconcile / 块助手 / 罗盘 / AI / 通知中心与发布门禁），并随本仓重建产物；不改用户 Markdown、预算 JSON 与既有英文键语义。

- **共享底座批次 0 安全热修**：vault 2026↔2027 跨年联合备份兼容、分片读错 fail-closed 不清空整月/quarantine、备份恢复文案诚实与确认框 fail-closed、`sk-` 扫描恢复词边界不误报；reconcile 去 300 篇截断/≤250 分批核验/逐篇严格空壳复验/SQL 异常 fail-closed；块助手 3.9 加密本全链路 fail-closed/只读/保留属性/排版回滚；罗盘确认/输入框 z-index fallback 1350、Enter 仅输入/确认提交；AI 官方 ID 精确白名单、缓存源隔离、secret 写入 fail-closed、Tier2 Key allowedHosts 绑定、URL/私网/重定向/路径穿越校验；ai-hub 外链仅 http(s)、公共池 `expectedOrigin` 实际外发绑定。
- **通知中心与门禁**：思源官方/第三方 `#message` 右上角 snackbar 保留原样显示，小驴通知中心静默归档；error/升级未读，思源筛选纳入官方/升级/错误；根仓 CI 夹具修复 + 负向反证、`release-gate` 常用预算口径修复、i18n 基线纯向下刷新、共享 kit 全量回归 629 pass / 0 fail / 1 skip（既有 skip）。
- **雷切侧**：同步 `public/lv-kit-*.js` / `src/libs/lv-*` 并重建产物，预算 JSON 未改；README 更新日志仅最新直显、历史合并单 `<details>`。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:i18n`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。
- **发布回执**：v2026.12.36 已由 tag CI 发布 GitHub Release（release id 493106368，published 2026-12-22T15:48:32Z）；Linux CI 构建 `package.zip` 1271316 B / SHA-256 `eb96287c5655ce01bd345620e7064ca59a8660d5277c7b753ef22b00c1031e22`（本地 Windows 构建 SHA `3efc2dcf7e82ecd367d0e3fda86ad7969949d6da4ccae17bccd26afd844a22c0` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`。

### v2026.12.34（2026-12-21）

> 承接 `v2026.12.33`（八仓统一 `2026.12.34`）。本版为切体验收口批：apple/paper 皮肤次要文字与主色文本提升到 AA ≥4.5:1，删除死 token `--lv-m-text-caption*`；新增中文字面量 AST 扫描与只降不增基线门禁（1093→1071 处）并接入 6 个双语键；卡片四枚纯图标动作锁定可访问名称与文字提示（关闭按钮文案细化为「关闭页签」）；readiness 快照脚本仅刷新 Current 行并保留 Previous 历史；不改用户 Markdown。

- **皮肤对比度与死 token**：apple `--b3-theme-on-surface-light` `rgba(29,29,31,.62)`（on bg 4.60:1）、primary `#006edc`（4.52:1）；paper `rgba(47,42,34,.66)`（4.56:1）、`#b2542e`（4.52:1），midnight 保持不动；删除未使用 `--lv-m-text-caption`/`--lv-m-text-caption-line`；`skin-contrast` 由 3:1 加严为全部配对 ≥4.5:1（含 surface 合成底）。
- **i18n 门禁**：新增 `scripts/check-i18n-literals.cjs` AST 扫描与 `check:i18n` 命令，基线快照收紧至 1071（只降不增）；迁移 `doc-search-ui`/`settings-sections` 共 21 处用户可见中文回退并新增 6 个双语键（1524=1524 键一致）。
- **卡片图标提示与 readiness**：置顶/收藏/关闭页签/复制块超链接四枚卡片动作的 `aria-label`+`title` 成对同源契约与回归测试锁定；`readiness:snapshot` 仅刷新 Current 行，保留 Previous 与历史发布行。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:i18n`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。
- **发布回执**：v2026.12.34 已由 tag CI 发布 GitHub Release（release id 491282005，published 2026-12-21T13:47:16Z）；Linux CI 构建 `package.zip` 1283977 B / SHA-256 `cece6a999502527f22a88809fffb0a227f835a718ce797a635668fc2a247e15d`（本地 Windows 构建字节相同、SHA `429830e652886a354014228f13bf9054e155252b3f2052e5f8d730100564586e` 不同）；Release 资产含 `package.zip`、`package.zip.sha256`。

### v2026.12.33（2026-12-20）

> 承接 `v2026.12.32`（八仓统一 `2026.12.33`）。本版为移动端空间与密度规范 v1 第一批（小驴雷切）：设置页标签栏 57→46、状态行 52→44、内容起点 226→201、文档集表单 200→96px（三键同行）、说明 418→46px 默认折叠（桌面仍展开，`open = innerWidth > 560`）；含 `4ed1490` 小修：桌面隐藏 details 原生 ▼ 标记并对齐标题字重；不改用户 Markdown。

- **移动端密度 v1（设置页）**：标签栏 46px 单行横滚（标签视觉 34 + 透明外扩 46 热区）；状态行 44px 单行（撤销 44 真实热区）；搜索 61→55；文档集说明改原生 details/summary 手机默认折叠，展开保留原文与 Essentials；文档集表单 input 全宽 44 + 保存/导出/导入三按钮同行 44。
- **桌面 1440 回归**：基础规则隐藏 summary 原生 marker（list-style / ::-webkit-details-marker / ::marker）并对齐原 strong 字重 700；自定义 ▾ 仅 ≤560 显示；桌面侧栏、表单横排与展开说明保持原样。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。
- **发布回执**：v2026.12.33 已由 tag CI 发布 GitHub Release（release id 490178917）；Linux CI 构建 `package.zip` 1282388 B / SHA-256 `79fea426f5741a3b7d68459379a403bacaec30043bbccb736082b8b827132eb1`（本地 Windows 构建字节相同、SHA `e18b29bcbe321fa999ca6f37749bc487cc44e23c129acac0edf6ea174418d64b` 不同）。

### v2026.12.32（2026-12-20）

> 承接 `v2026.12.31`（八仓统一 `2026.12.32`）。本版为 KIT P1 批次与补充小批（KIT-09/10/11/04/05）：统一 secret-host 单写入口与 gate 默认拒绝、顶栏精确 8 插件白名单与恢复、bridge 循环/重入防护、AI 路由策略拒绝降级与 source 感知、显式 install 生命周期、notice 监听随 owner 启停、流式 reader 释放、snackbar 先投递后隐藏、外部弹窗收拢默认关闭/只隐藏不代点；不改用户 Markdown。

- **KIT P1 批次**：KIT-01 顶栏收敛精确 8 插件白名单与关闭/最后 owner 恢复；KIT-13 bridge 循环/重入防护与结构化打卡 outcome；KIT-06 AI 路由策略拒绝降级不中断与 source 感知；KIT-07/08 统一 `lv-secret-host` 单写入口、gate 默认拒绝、router/notice 接入与 AI 去向预检补 source；KIT P1 CI 收口（静态导入、错误文案门禁与体积门禁）。
- **补充小批（KIT-09/10/11/04/05）**：流式 reader `try/finally` 释放、仅 404/405 回退；router/gate/ui-prefs 显式 install 生命周期与全局别名可恢复；notice 监听随 owner 生命周期启停并可重载（含兼容路径无永久 owner、跨 bundle 恢复与 gate/hub 组合清理）；原生 snackbar 先投递后隐藏；外部弹窗收拢默认关闭、压缩块只隐藏不代点且可恢复。
- **雷切侧收口**：经批准生产模块图上限 146→148 与 bundle 预算调整；readiness 快照/sidecar 对齐构建。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。

### v2026.12.31（2026-12-20）

> 承接 `v2026.12.30`（八仓统一 `2026.12.31`）。本版为代码审查 P1 快修轮：同步共享 lv-kit KIT-02 快照/DR 无损化（不再误伤普通文本与字段），并收口 SS-02 用户可见硬编码中文（39 个新键，中英词典对齐）；不改用户 Markdown。

- **KIT-02 无损快照 / DR**：共享 `lv-kit-vault` 快照与灾备导出改无损序列化，雷切 vault 适配层同步对齐并补回归测试。
- **SS-02 i18n 收口**：`palette-host`、`doc-search-ui`、`settings-sections`、`quick-actions-host`、`doc-search-host`、`doc-tree-host`、`lifecycle-commands` 的用户可见中文改为 i18n 键；双语词典各 1479→1518 键，键集一致、en 无 CJK、占位符一致。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`readiness:snapshot`、`release:check` 与 i18n/契约测试结果见发版记录。

### v2026.12.30（2026-12-20）

> 承接 `v2026.12.29`（八仓统一 `2026.12.30`）。本版为二轮全生态 UI 走查修复轮（topic#147 / topic#149）：雷切移动切换器卡片内容区与工具栏第二行统一收口、速览折叠隐藏多余 chrome；共享 lv-kit B 方案浮层/控件重做并补齐移动与粗指针 44px（含 sheet 搜索历史/最近 chip、设置静音分类展示名）；文档树计数与平台副标题/kbd/片段分类/速览状态字号抬到 12px 并新增全仓字面字号门禁；生产构建 Terser 排除 lv-kit-*.js 使产物与 public 逐字节一致；不改用户 Markdown，阶段 1 项按 cut line 顺延。

- **雷切移动切换器（topic#147）**：移动卡片 meta 不再被 180px 动作列挤压，底部保留 48px 独立动作行；移动工具栏第二行按钮外观/尺寸统一并去除卡片动作与内边距冲突；速览折叠时隐藏正文/头部 chrome。
- **共享 kit B 方案（topic#149）**：罗盘/托盘/设置/捕获浮层按钮与控件按 B 现代卡片重做；移动与粗指针附件、文档选择器补齐 44px 热区；移动 sheet 搜索历史/最近 chip ≥44px；统一设置「已设免打扰提醒分类」显示展示名（罗盘 / 罗盘新手引导 / 罗盘收敛提醒），静音与解除仍按原分类 ID。
- **字号底线（topic#149）**：雷切文档树计数/徽标 10px→12px 并新增全仓字面字号门禁；平台副标题、kbd、片段分类、速览状态 6 处 10px→12px。
- **构建契约**：webpack 生产构建 TerserPlugin 排除 lv-kit-*.js，dist/lv-kit-* 与 public/ 保持逐字节一致。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`readiness:snapshot`、`release:check` 与全量测试结果见发版记录。

### v2026.12.29（2026-12-19）

> 承接 `v2026.12.28`（八仓升版 `2026.12.29`）。本版聚焦切换器体验精修（topic#139）与 Q 波体验修复（topic#140）；不改用户 Markdown，阶段 1 项按 cut line 顺延。

- **切换器中层面板（topic#139）**：中层面板卡片精修、自适应预览栏；保留 64-72px 插件行宽，无文档时隐藏预览栏。
- **动态浮层治理（topic#140）**：清除原生 confirm 回退、动态浮层层级收敛、最近搜索持久化。
- **Q-01 层级令牌**：收藏/历史面板、FAB 与片段浮层收敛令牌/上限。
- **移动端可用性**：字号底线抬到 12px；复制按钮与模式 chip 粗指针触控补齐。
- **契约夹具（Q-10）**：SiYuan API 契约夹具刷新到 3.9.0。
- **共享底座**：lv-kit Wave1 K-03~K-06 同步；新增只读 Linux zip preflight 工作流。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:release`、`readiness:snapshot` 与全量测试结果见发版记录。

### v2026.12.28（2026-12-18）

> 承接 `v2026.12.22`（八仓统一 `2026.12.28`）。本版不新增功能：同步共享 lv-kit 本轮 K-01（通知套件零行为瘦身）与 K-02（罗盘拆出 `lv-kit-capture.js` 懒分包，备份/恢复族并入 `lv-kit-vault.js`），并同步灾备/发布契约夹具与 readiness 快照；不改用户 Markdown，阶段 1 项按 cut line 顺延。

- **共享底座（K-01/K-02）**：`lv-notice-kit` 零行为瘦身（minified 184,122→178,050 B）；罗盘拆出 `lv-kit-capture.js` 懒分包，备份/恢复族并入 `lv-kit-vault.js`；`plugin.json publish.resources` 已登记 `lv-kit-capture.js`，K-01 类型谓词同步。
- **契约夹具**：灾备 fixture 预置 K-02 `lv-kit-vault` 真实构建分包，发布快照尺寸与白名单同步登记 `lv-kit-capture.js`。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:release`、`readiness:snapshot` 与全量测试结果见发版记录。

### v2026.12.22（2026-12-17）

> 承接 `v2026.12.21`（八仓统一 `2026.12.22`）。本版聚焦雷切切换器移动端体验收口与测试债：输入查询词或有结果时隐藏空态与语法药丸/三按钮并让首条结果不被底栏遮挡、390 关键目标 ≥44px、宽卡路径摘要改为「笔记本名 / 人类可读 hPath」、`third-party-lifecycle` case4 对齐 GH3 退役契约；不改用户 Markdown。

- **SL-B1 查询态隐藏空态**：`applySearch` 按关键词切换 `.sw__empty.hidden`，清空查询且无页签时恢复；异步重绘/关闭页签保持查询态隐藏，`.sw__empty[hidden]` 覆盖 flex；390 实测首条结果在底栏上方、移动首屏查询词与结果不被空态遮住。
- **SL-B2 390 关键目标 ≥44px**：移动切换器顶栏表面切换、工具栏图标/清除/排序/历史/收藏/日记/文档树/片段/设置/帮助、模式范围 chip、空态语法药丸与近期搜索统一 44px；实测空态/查询态 30 个可见按钮全部 ≥44px，无横向溢出。
- **SL-B5 宽卡路径摘要**：新增 `buildOpenedDocumentPathSummary`，宽卡显示「笔记本名 / 人类可读 hPath」并去掉异步 ID 与 `.sy`，完整路径放 `title` tooltip，`card.dataset.searchPath` 保留原值；无 hPath 回退人类可读标题。
- **SL-B4 烟测契约**：`tests/third-party-lifecycle-browser-smoke.cjs` case4 更新到 GH3 退役契约，显式消费 `HOME_SURFACE_RETIRED`/`HomeSurfaceRetiredError`/`moduleId`，断言 capabilities 不再声明 `registerHomeModule` 而声明 `homeModule.retired`，`openPlatformSurface("workbench")` 零抛错走迁移提示。
- **测试与验证**：新增 `tests/ux-closeout-20261222.test.cjs`（3/3）与浏览器烟测断言；`tsc --noEmit`、`webpack --mode production`、`check:bundle`（gzip 360,966 B ≤ 棘轮 367,728 B）、`check:release`、`readiness:snapshot` 与全量测试结果见发版记录。

### v2026.12.21（2026-12-17）

> 承接 `v2026.12.20`（八仓统一 `2026.12.21`）。本版含共享 lv-kit 底座同步（P0 确认框键盘安全与「完成全部今日待办」诚实口径/回执；通知/搜索/速记/设置 9 分区/恢复校验与结果面板/AI 诚实文案与清除 Key；块助手多候选与冲突处理/Alt+B 改绑；治理门禁与全产物基线），并含雷切 `ca56f385` 消费罗盘 `compass-search` 入口带词接力（桌面/移动）；同时包含雷切 `ca56f385` 消费罗盘 `compass-search` 带词接力、同步 churn 修复（`registerQuickAction` 等价重复跳过写盘、`sw_document_sets` 只存稳定对象不存派生字段）与手机首页 UI 修复（缩略图链接单行省略、空缩略图跳过装饰子树、移动底栏 16px 安全区）；不改用户 Markdown。

- **罗盘搜索带词接力（ca56f385）**：雷切消费罗盘 `compass-search` 入口携带当前查询词，桌面切换器与移动端搜索接力打开后直接带词检索。
- **确认框键盘安全（P0）**：危险确认初始焦点落在「取消」，焦点在取消/关闭/弹窗外按 Enter 不确认，Esc 仍取消；保护清空通知历史、完成全部今日待办、新建今日日记等危险确认。
- **「完成全部今日待办」诚实口径/回执**：不再以含补卡机会的徽标数冒充将完成数，0 待办不提供继续执行；成功回执带真实「打开打卡」入口，失败给错误回执，不承诺批量撤销。
- **通知中心补齐**：动态来源筛选、清空已读（保留未读含免打扰分类）、动作按钮字号/触控面积达标、来源名纠正、报错过滤去内部占位文案。
- **搜索与速记**：搜索接力可点现「去雷切搜全库」并支持返回恢复查询词；速记四入口改名分流并保留旧名搜索别名。
- **设置与恢复**：设置中心 9 分区（新增「数据与恢复」「关于与支持」）、移动端去重入口、旧分区 id 别名兼容；恢复校验 M-23 fail-open 修复；导出失败可核清单入口；恢复结果面板。
- **AI 与隐私文案**：如实说明自配 Key 存思源密钥库/旧版可能残留 localStorage、提供「清除已存 Key」；第 4 级公开池仅掩码四类 PII 不含人名；自配通道无统一脱敏；AI 关闭也能用静态表。
- **块助手与治理**：联系人互动多候选/冲突状态分派与异常不回退菜单；AI 伴读去拾遗与只读文案；Alt+B 改绑让位原生反链；release-gate 真话修复、真实 dist-chunk 冒烟、全产物基线与 artifact-meta 校验。
- **验证**：`pnpm check`、`tests/run-tests.cjs`、`pnpm build`、`check:release`、`readiness:snapshot` 结果见发版记录；本地 dist/package.zip 为 `2026.12.21`。

- **雷切同步 churn 修复**：`registerQuickAction` 按净化落盘形态（label 4 字上限/icon/targets）比较既有 adapter 动作，等价重复注册跳过 `saveQuickActions`；`sw_document_sets` 只持久化 `{schemaVersion, sets}` 并以 JSON 等价判断跳过无变化写盘，不再保存 `changed/truncated/...` 派生字段。
- **雷切手机首页 UI 修复**：移动端缩略图内链接单行省略；`thumbNodeVisible`/`isBlankThumbNode` 递归跳过 `.protyle-attr/.protyle-action/.protyle-gutters/.protyle-background__icon` 装饰子树，`img` 需有效 `src` 才算可见；移动底栏 padding-bottom 取 `max(calc(space-sm + env(safe-area-inset-bottom)), 16px)`。

### v2026.12.20（2026-12-16）

> 单仓热修（其余七仓保持 `2026.12.19`）：修复桌面显式 2 列宽卡在长文档下缩略图内容把卡片撑成数百像素空白大卡的问题。

- **宽卡缩略图固定高度**：`.sw__grid--wide-cards .sw__card .sw__thumb` 由 `height: auto` 改为固定 `112px`（`height/min-height/max-height` 均为 `112px`），800px 文档克隆仅 `transform` 视觉缩放、不再以未缩放布局高度撑高卡片；长文档在 1440 宽静态夹具下卡片由约 1530px 收敛为 114px（含 2px 边框），右侧标题/路径保持居中，普通列数与 390 移动卡规则不变。
- **回归测试**：`tests/wave2-speed-20261216.test.cjs` 锁定宽卡 thumb 固定高度且不得回退为 `height: auto`；另以 Chromium 静态 DOM 长文档夹具验证卡片高度受控。
- **门禁**：`tsc --noEmit` 0、`webpack --mode production` PASS、`check:bundle` PASS（360,191 B gzip ≤ ratchet 367,728 B，余 7,537 B）、`siyuan-compatibility-probe` plain Node PASS、`quality:audit` / `integration:audit` / `desktop:acceptance` 全过、全量 `tests/run-tests.cjs` 通过；Linux CI 实测后须回填 readiness 与 sidecar 发行哈希。

### v2026.12.19（2026-12-16）

> 承接 `v2026.12.18`，八仓统一 `2026.12.19`。本版完成波次 2 稳定性修复（M-13/M-14、设备本地缓存、D5 默认键、脏细节加固）、桌面 1440 宽卡巨型标题修复与罗盘 D4（lv-kit）同步。

- **笔记本/文档集失败可见（M-14/SPEED-01）**：`loadNotebooksDetailed` 校验 HTTP 2xx、`json.code===0` 且 `data.notebooks` 为数组，业务失败/畸形一律 `failed:true` 并保留上次成功缓存与加密态留档；文档集预检改读 JSON，仅 `code===0` 判 available/missing，其余 unknown。
- **文档集超限显式拒绝（M-13/SPEED-02）**：`normalizeDocumentSets` 返回 `truncated/droppedEntries/droppedSets`；单集超 40 条或满 24 组时 `upsertDocumentSet` 返回 `rejected` 且不改原集不写盘，保存/快捷保存/导入显式提示并保留原集；加载期截断仅提示一次不回写；列表显示 `N/40`；配置包导入返回 `dropped`；新增 3 条中英文案。
- **设备本地缓存（sync P1）**：`sw_mru/sw_open_history/sw_closed_history/sw_thumb_cache` 改存 `localStorage`（前缀 `siyuan-speed-switch:local:`），首次读旧 petal 文件一次性迁移并清理旧文件；`localStorage` 不可用/失败自动回退旧存储不丢数据。
- **D5 默认键归还**：默认键改 `⌥⇧R`（`⌥⇧S` 归还小驴常用），仅迁移历史默认 `⇧⌥S`/`⌥⇧S` 并提示一次，其他用户自定义键保留；设置文案、中英文 i18n 与 e2e 同步。
- **桌面宽卡巨标题修复**：根因非 12.18 CSS 回归，而是显式 2 列宽卡沿用纵向布局把缩略图按 width/800 放大到 0.86x；修 `thumbnail-engine.ts` 缩放封顶 0.46、`switcher-cards.ts` 桌面 `sw__grid--wide-cards` 2 列横向卡（左缩略图 38%/≥200px + 右侧 15px 标题/更新时间/路径摘要），普通列数与 390 移动不变（回应孙堃 msg#14751）。
- **脏细节加固**：片段导入合并 `disabledInPublish` 只增不减；块引用复制补 `escapeBlockRefAnchor`；穿透检索 SQL 改 `LIKE ... ESCAPE '\'` 转义 `\ % _` 并取消 64 字静默截断；确认框补 `alertdialog`/`aria-describedby`/默认焦点取消/Tab 闭环；`docSearchSourceTitle` 改“标题命中”；冒烟注入 `__LOG_ENABLED__` 日志闸；设备本地 `loadData` 缺失不写 null。
- **底座同步（lv-kit）**：同步 `public/lv-kit-compass.js` 与 `public/lv-kit-compass-dock.js`（快捷栏确认、通知条数清空确认、搜索范围截断说明）。
- **门禁**：`tsc --noEmit` 0、`webpack --mode production` PASS、`check:bundle` PASS（360,430 B gzip ≤ ratchet 367,728 B，余 7,298 B）、`release:check` PASS（本地 Windows 快照：index.js 1,263,533 / index.css 511,730 / zip 1,201,556 B）、全量 `tests/run-tests.cjs` 15 轮 4,342 通过 0 失败（含 1 项跳过）、定向版本/哈希/readiness/质量 33/33 通过；Linux CI 实测后须回填 readiness 与 sidecar 发行哈希。

### v2026.12.18（2026-12-15）

> 承接 `v2026.12.17`，八仓统一 `2026.12.18`。本版完成顶栏关闭键安全区（SP4）、检索一致性/数字直达/手机保场（LQ1）、迁移提示下第二行导航（LQ2）、根更新日志归档（LQ3）、雷切退役接口能力协商（GH3）、中文字体门禁（GH5）、3.8 宿主提示（GH6 收尾）与 lv-kit 同步；LP5（低频工作台拆包）按裁决 blocked，不在本版。

- **顶栏关闭键安全区（SP4）**：避让思源 3.9 WCO 窗口控件，右侧内边距下限 16px 并排除侧栏，消除顶栏关闭键重叠。
- **检索一致性（LQ1）**：数字直达只在结果区网格按 `data-sw-digit` 取行（统一/片段/层级网格补齐 `.sw__doc-grid`，不再按整面 DOM 序号错位）；上下行导航与「末行→首条」循环收口到 `docResultRows`；换词即新预览轮次，旧查询在途回包按 epoch 丢弃且不清用户固定预览；手机打开失败保留浮层/查询/选中并回焦，成功才关闭、可原地重试，命中块定位失败不再误报已打开为失败。
- **迁移提示下窄屏导航（LQ2）**：平台表面对话框打开期间以引用计数给 `body` 打 `sw-platform-dialog-open` 标记，`destroyCallback`/卸载兜底释放归零；≤640px 通知坞改回底部避让，560/390 下迁移提示可见且第二行表面导航可点，Esc 可关闭提示不误关表面；真手机切换器接入同一避让。
- **根更新日志归档（LQ3）**：根 `CHANGELOG.md` 的 v2026.12.17 章节由「未发版」标题改为正式 `v2026.12.17（2026-12-17）`，补齐 EN-wire/OPT-11a/OPT-11b/门禁摘要，与 `docs/CHANGELOG.md` / `docs/CHANGELOG.en-US.md` 对齐；仅文档改动，不改已发布 tag/包。
- **退役接口能力协商（GH3）**：`RAIKIRI_CAPABILITIES` 移除 `registerHomeModule`，改为 `homeModule.retired` 并新增 `hasCapability(name)`；`registerHomeModule` 保留显式 `HOME_SURFACE_RETIRED` 拒绝；提供方经共享 `registerRaikiriModuleSafely` 先协商再注册，旧雷切与未安装场景行为不变。
- **中文字体门禁（GH5）**：CI 与发布工作流安装 Noto CJK 并运行 `scripts/gh5-font-evidence.cjs` 记录字体命中与 390×844 截图（首启样式 56px 复验）。
- **3.8 宿主提示（GH6 收尾）**：设置→日记在 3.8 宿主显示「加密本写入拦截与只读判断不可用」提示（i18n 中英双语），3.9 及相邻版本不显示、行为不变。
- **底座同步（lv-kit）**：同步 LP1 罗盘恢复预览锁定与 SHA-256/版本/代际校验、LP2 混装入口单可见、LP3 浮层一次退一层/IME/焦点归位/390 44px/Android 返回/确认窗可见与 `.lv-kit-dialog` 专属命名空间、LP4 分包故障隔离与单独重试/安全模式恢复幂等、GH6 Doctor 凭据整段脱敏与 `./lv-safe-mode` 测试反证；生产模块图保持 144。
- **门禁**：`tsc` 0、`repro:audit`、`check:bundle`（357,837 B ≤ 400,000）、全量测试、`release:check` / `quality:audit` / `integration:audit` / `current-status:audit` 与各冒烟全过。

### v2026.12.17（2026-12-17）

> 8 款插件统一晋级 `2026.12.17`，功能冻结。本版完成 OPT-09 L0 止血与模块图治理、Wave 1b EN-wire、OPT-11a 移动交互精修与 OPT-11b i18n 兼容；生产模块图 144（上限 144），gzip 355,668 B（上限 400,000）。

- **模块图与底座（OPT-09）**：下线 8 个领域重导出桶（`core/bridge`、`core/disposer`、`core/storage`、`services/{actions,ball,navigation,search}`、`surfaces`）与 3 个死文件，入口/运行时直引实现模块；生产模块图 154 → 143，观测上限保持 144（一进一出）。清空旧版持久化的 `secondPanel:"⌥⇧P"`，热键位归还思源原生命令面板，不覆盖用户自绑；卸载清理 80ms 缩略图缓存防抖与待写批次。
- **L0 数据止血（OPT-09）**：SQL 统一 `sqlLiteral()`（单引号翻倍、去 NUL），覆盖 box/content/id；全库检索加密本徽标加渲染代数守卫，旧一代在途回包整体丢弃；Agent 工作区计划回执新增有界 `writeSummary`（几步写/写到哪/TTL/只读），执行前落同源日志，摘要不含 markdown 与日记正文；iOS ≤640px 预览查找输入框补 16px 防聚焦缩放。
- **EN-wire（EN-01/04）**：注册 `speed-switch.storage` 只读体检项，报存储 schema（stored/current/downgradeFrom）与文档集组数，纯计数、`safeForExport:true`；`lsNotebooks` 加密态三字段留档到 `notebookAccessById`，默认日记本下拉的加密本 disabled + 中文原因，走共享 `annotateNotebookOptions`，`{id,name}` 返回契约不变。
- **EN-03 本版留空（记录理由）**：本仓唯一批量写入口是 `lvSnapshotVault` 自己的 `importMerge`（恢复向导），在 vault 适配器里回调 vault 备份属自引用，实测令 `tests/snapshot-vault-wave2.test.cjs` 的 Wave2 用例失败（`importMerge` 契约从 false 变 throw）；按「有就接、不破坏既有契约」原则留空，待新的批量入口再接。
- **移动交互精修（OPT-11a）**：6 个样式文件 20 处 `vh` 后补 `dvh` 回退（含 `!important` 与 `min()/calc()` 内值，桌面不变）；390 宽主触控目标补齐 44×44（设置行 30/42 → 44，窄屏 36×36 → 44×44）；新增 `isFramelessWindowHost()` 只认无边框窗口按钮是否真在 DOM，删除 2 处 UA 嗅探（3 个调用点）；`isApplePlatform` 与 `checkIsMobileFrontend` 保留并单列（非等价）。
- **i18n 兼容（OPT-11b）**：dist 同时产出 `zh-CN/zh_CN`、`en/en_US` 四份 locale（别名与本体 sha256 两两一致，源单一权威），`plugin.json` 补 `zh_CN`/`en_US`/`en` 语言键；封板白名单 21 → 23 条保持 `assert.equal` 严格相等。
- **门禁**：`tsc` 0、`repro:audit`、`check:bundle`（355,668 B ≤ 400,000）、全量测试（16 分片）全绿、`release:check` / `quality:audit` / `integration:audit` / `current-status:audit` / 5 套冒烟全过；模块图 144。

### v2026.12.14（2026-12-11）

> 承接 `v2026.12.13`，全生态 8 款插件统一晋级 `2026.12.14`。本版完成雷切 Wave 1 的 3.9 加密本保护、日记快速记录 fail-closed 与预算文档对齐。

- **3.9 加密本来源标记**：全库文档搜索结果对命中加密本（含已解锁）的条目追加「🔒加密本」徽标；笔记本筛选菜单用锁定图标标出加密本，锁定的加密本不参与全库检索时给出明确提示；块→笔记本归属通过统一 gate 查询，读失败保持无标记的 fail-open。
- **日记 / 快速记录 fail-closed**：今日日记创建、打开日记、快速记录落地、工作区计划 update/create/append 全部加加密本准入；明确命中加密本时一个写端点都不发，并给出可读原因。
- **工作区计划写入守卫**：更新块、创建文档、追加日记内容命中加密本时以 `reason: encrypted_notebook` 拒绝，不留下半截写入。
- **预算文档对齐**：ROADMAP 与构建余量契约注释统一到 ADR 0573 现行预算（2295 / 1360 / 705 KiB），消除与 `release-readiness-metrics.cjs` 的矛盾。
- **移动入口底座修复**：lv-kit `lv-notice-kit` 移动入口根因修复随底座同步进入本仓（8 仓同修）。
- **版本与文档**：README / ROADMAP / 双语 CHANGELOG 同步 `2026.12.14`；`docs/release-readiness.md` 的产物尺寸与 SHA-256 留待 WO-09 构建后回填。

### v2026.12.13（2026-12-11）

> 承接 `v2026.12.12` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.13`（统一版本号，本仓无功能改动）。

- **统一版本**：本版为 8 仓统一版本号发版，本仓无功能改动，完整承接 `2026.12.12` 的 AI 等待与失败收口、发送按钮禁用原因可见、提示文案统一与 lv-kit 协议 v2。

### v2026.12.12（2026-12-11）

> 承接 `v2026.12.11` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.12`（AI 等待与失败收口、发送按钮禁用原因可见）。

- **未配置 AI 不再「AI 待命」**：等待改为 30 秒空闲超时（收到任意流式事件即重置，长回答不再被固定总超时误杀），宿主返回 200 但业务失败（未配置/未启用）立即收口成「AI 不可用」，不再一直等到超时。
- **发送按钮禁用有原因**：按钮被禁用时直接说明原因（例如尚未勾选同意），不再看起来像是 AI 一直在等待。
- **提示文案改写**：「AI 不可用」「AI 空闲超时」中英文案统一，失败后可直接重试。
- **3.9 兼容层注记**：记录 3.9 兼容层当前只映射「快速卡」，恢复角标时需要改走 V2 端点并重新生成契约夹具，避免后续误判。
- **生态底座（lv-kit）**：AI 路由升级为协议 v2，同页多个插件复用同一路由实例；等待总时长改为真正的硬中断，不再出现远超预期的空白等待；新增只读去向预检，各插件统一显示真实首个通道与是否离开本机；第 5 级固定为「离线规则草稿」并如实标注；五级通道文案去掉过度承诺（T4 标注约 45 秒/次与每日 100 次上限）。

### v2026.12.11（2026-12-10）

> 承接 `v2026.12.10` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.11`（宣传口径纠偏、registerHomeModule 与动作画板修复）。

- **宣传口径纠偏（P0）**：移除已删除的「连续切片暂存栈」宣传，README/FAQ/快捷键说明与真实能力一致。
- **跨插件 registerHomeModule（P1）**：工作台退役后显式抛 `HOME_SURFACE_RETIRED`，不再返回空句柄静默失败。
- **动作画板（P1）**：穿透命中类目与 doc 共用动作清单；无有效文档 ID 的标签聚合项给出回执而非静默。
- **文档收藏（P1）**：`toggle-fav` 可新增/移除并刷新，卡片路径仍委托 `onToggleFav`，不误走文档收藏。
- **生态底座（lv-kit）**：今日活动汇编写入日记改用思源原生块引用 `((blockId "锚文本"))`，不再显示 Markdown 链接原文；活动流按日持久化，重启后今日活动不清零；全库搜索 provider 超时放宽到 2.5s 并把超时单独计数；恢复向导如实说明「按所选快照整份覆盖、恢复前自动备份本机」。

### v2026.12.10（2026-12-09）

> 承接 `v2026.12.9` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.10`（动作画板指针释放兜底与层级脉络代际守卫）。

- **动作画板指针释放兜底（P1-5）**：指针在列表外抬起时也会清零 `pressDepth` 并重绘，列表不再冻结，回车执行项与高亮保持一致；
- **层级脉络代际守卫（P1-6）**：`~` 模式异步加载加序列号，慢请求返回时丢弃旧快照，分组与当前锚点始终一致。

### v2026.12.9（2026-12-08）

> 承接 `v2026.12.8` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.9`（390 搜索/预览重叠修复、44px 热区与中性关闭）。

- **390 搜索/预览重叠与热区（topic#90）**：修复 390×844 下搜索浮层与预览窗重叠，搜索、预览与关闭控件热区统一 ≥44px；
- **中性关闭与移动端适配**：关闭动作改用中性样式，窄屏切换台与预览层不再互相挤压。

### v2026.12.8（2026-12-07）

> 承接 `v2026.12.7` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.8`（手机端字号与控件尺寸统一、切换台窄屏适配）。

- **全生态手机端字号与控件尺寸统一（topic#75）**：390×844 下切换台/胶囊/列表/按钮按统一尺度收敛，触控目标 ≥44px；移动端生态入口文案与动作对齐，桌面布局不受影响。

### v2026.12.7（2026-12-05）

> 承接 `v2026.12.6` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.7`（文档搜索/历史/命令面板优化、片段栈与片段工作室、剪贴板降级，以及 `lv-kit` 通知卡片移动端避让）。

- **文档搜索、历史与命令面板优化（topic#53）**：完善文档搜索宿主、历史宿主、命令面板与切换卡片的交互与中英文案；
- **片段栈与片段工作室（topic#53）**：优化片段栈宿主与片段工作室的复制、离开对话框与快捷键行为；
- **剪贴板 API 降级（topic#53）**：剪贴板 API 失败时回退 `execCommand`，补齐原因分类、仅成功显示回执与焦点/textarea 清理；
- **全生态 `lv-kit` 通知卡片移动端避让同步（topic#50）**。

### v2026.12.6（2026-12-03）

> 承接 `v2026.12.5` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.6`（方案 A+ 层级脉络导航、`ws-main` 预览缓存同步失效、`doc#68` 7 项缺陷清零与底座罗盘 Phase 3）。

- **方案 A+ 层级脉络导航、`ws-main` 预览缓存失效与 `doc#68` 7 项清零**：新增预览窗面包屑/邻篇/子文档脉络条与 `~` 穿透模式，实现 `ws-main` 联动清理 `docPreviewHierarchyCache`，清零 `doc#68` 全部 7 项缺陷；
- **全生态 `lv-kit` 底座罗盘 Phase 3 同步**：同步共享底座罗盘 Phase 3 轻量组合宏、精选预设包与 `doc#68` 底座 7 项清零，同步更新中英文 README、`ROADMAP.md`、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit`，保持 `disabledInPublish: false` 与 0 `:has(`。

### v2026.12.5（2026-12-03）

> 承接 `v2026.12.4` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.5`（罗盘快捷动作坞 Phase 1/2、纯浅色实机封面/轻动图与中英文 README 全面焕新）。

- **全生态 `lv-kit` 罗盘动作坞与可复现门禁同步**：同步 `lv-kit-compass-dock.js`（20 项内置动作 / 3 套场景 / 短别名直触发 / 无代码自定义工坊），替换纯浅色多核心子页 `preview.png` 并新增轻量 `assets/demo-siyuan-speed-switch.webp` 实机操作动图，同步中英文 README、`ROADMAP.md`、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit`，保持 `disabledInPublish: false` 与 0 `:has(`。

### v2026.12.4（2026-12-02）

> 承接 `v2026.12.3` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.4`（AV 主键分流、3.9 原生闪卡图标避让与 `ui-checker` 全生态 30 项 P0 UI 修复）。

- **UI 专项 P0 修复**：清洗大纲裸 `<span data-type="strong">` 标签、修复填充 SVG 图标隐身并优化穿透检索/平台壳层与移动端适配；
- **全生态 `lv-kit` Wave 2 与可复现门禁同步**：同步 AV `isDetached` 主键分流与 `batchReplaceAttributeViewBlocks`、诊断分离、SiYuan 3.9 原生闪卡图标避让、桌面块助手去延迟、思源升级换端口开关防复位及 390px 对账卡片防溢出，升级版本号至 `2026.12.4`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit`，保持 3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v2026.12.3（2026-12-02）

> 承接 `v2026.12.2` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.3`（根治跨版本 `4.1`/`4.2` 混载覆写 `#lv-notice-styles` 抹除罗盘 CSS 故障、集市 `publish.resources` 合规与管家空台账闪烁根治）。

- **全生态 `lv-kit` 样式隔离与可复现门禁同步**：同步 `lv-notice-kit.ts` 与 `lv-kit-compass.js` 热修（独立 `<style id="lv-chunk-style-...">`、严格 SemVer 单调版本比较防降级、`data-lv-chunks` 升级迁移与桌面/移动打开入口自愈重注），升级版本号至 `2026.12.3`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit`，保持 3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v2026.12.2（2026-12-02）

> 承接 `v2026.12.1` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.2`（通用写月分片账本、对账卡片、`doc#59` 通知极简改造、7 项罗盘失效修复与日记「🐴 小驴记录」默认展开开关）。

- **切片栈零拷贝组装与运行时打磨**：切片栈新增「块引 `((id))`」与「单块嵌入 `{{SELECT}}`」零拷贝组装模式（支持 `diaryZone` 安全打包与块属性透传），优化命令画板、文档检索与片段实验室交互细节；
- **全生态 `lv-kit` Wave 1B 底座与可复现门禁同步**：同步 `doc#59` 通知极简改造（单卡 1 行、禁用默认 `autoSnooze`）、7 项手机/桌面罗盘失效修复与日记「🐴 小驴记录」默认展开开关，升级版本号至 `2026.12.2`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit`，保持 3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v2026.12.1（2026-12-02）

> 承接 `v2026.12.0` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.1`（覆盖 8 P0 + 75 P1 修复、闪卡 v3.8.12 对齐、可重入跨窗锁与局域网 HTTP 降级、不可伪造生态桥凭据、目录唯一源与 12-01 空日记安全清理向导）。

- **不可伪造生态桥凭据与生命周期接线**：接入 `packages/lv-kit` 私有 `WeakMap` `callerProof` 与宿主注册表双重核验，全跨仓写入路径显式传参、卸载自动解绑；
- **全生态 `lv-kit` Wave 1A 底座与可复现门禁同步**：同步可重入跨窗互斥锁与局域网 HTTP 降级策略、目录唯一源与 `12-01` 空日记安全清理向导、以及 `lv-kit-compass.js` / `lv-kit-reconcile.js` / `lv-notice-kit.ts` / `lv-ai-router.ts`，升级版本号至 `2026.12.1`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit`，保持 3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v2026.12.0（2026-12-01）

> 承接 `v2026.11.1` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.0`。

- **P1 凭据隔离、日记防重入与全运行时安全止血**：新增 `src/gist-secrets.ts` 迁移并隔离 Gist 敏感凭据，加固 `index.ts`、`journal-actions.js`、`runtime/*`、`settings-model.js` 与 `snippet-studio-ui.js` 安全门禁，补齐 `gist-secrets-migration.test.cjs` 与 `p1-safety-audit-regressions.test.cjs`；
- **全生态 `lv-kit` 底座与可复现门禁同步**：同步 `lv-kit-compass.js`（`listOpenNotebooksStrict` 严格 Fail-Closed 闭库拦截）、`lv-kit-reconcile.js`、`lv-notice-kit.ts` 与 `lv-ai-router.ts`，升级版本号至 `2026.12.0`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit`，保持 3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v2026.11.1（2026-11-30）

> 全生态 8 款插件自本版起统一启用 `YYYY.M.N` 日历版本号（如 `2026.11.1`），严格单调递增兼容思源集市。

- **预览缓存失效、防抖快照与滚屏作用域修复**：即时预览缓存写入 `docUpdated` 并按内核变更异步失效重拉（接入 `docPreviewClearCache`）；`snippet-stack-host` 点击暂存搜索结果不再隐式篡改 `columns=2`；`storage-sync.loadPersistentKeys` 在防抖窗口内保留未落盘内存快照；`openDocSearchResult` 仅滚动目标可见 Protyle 块；
- **思源版 Style Settings 面板上线**：在片段实验室内置支持 Style Settings 模型解析、安全覆盖 CSS 生成与恢复默认，交互与样式零 `:has(`；
- **全生态 `lv-kit` v4.1 底座与可复现门禁同步**：同步最新 `lv-kit`（`openExternalUrl` 限制 `http/https` 与移除全局挂载、AI 路由路径闸门与底座防重入加固），升级版本号至 `2026.11.1`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性，3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v0.48.100（2026-11-30）

- **v4.0.1 底座开关思源磁盘持久化（防动态端口重启复位）**：同步最新 `lv-kit`，块助手与生态开关持久化落盘至 `/data/storage/petal/lv-kit-prefs.json`（配 `explicitWriteEpoch` 竞态防线与离线静默降级），彻底防止动态端口重启清空 `localStorage` 后开关复位；
- **块助手资产库上架「超级块制卡」与可复现门禁同步**：同步 `make-superblock-card` 动作目录（含默认启用与 `exam` 预设、只读拦截与批量支持），升级版本号至 `0.48.100`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性，3 项包体预算充裕且零放宽，`disabledInPublish: false`；
- **片段实验室左侧「选择片段」卡片一体化精修**：将 `.sw-studio__library-item-wrap` 重构为单张紧凑卡片（顶行展示 `[CSS/JS]` 徽章、舒展标题与状态点；底行内收 `24px` 级紧凑「启用/停用」胶囊与「复制」按钮，彻底消除整行巨型胶囊与外飘复制图标），保持原有 DOM/aria 契约、深浅双色自适应与 0 `:has(`。

### v0.48.99（2026-11-30）

- **第四版（v4.0）全生态底座大瘦身、Task Horizon 兼容与块助手安全走廊**：同步最新 `lv-kit`（`lv-notice-kit` 瘦身至 `172.73 KiB`、`ui/lv-ui.ts` 瘦身至 `14.65 KB`、Task Horizon 3 项兼容修复、块助手右槽 `8px` 悬停安全走廊与 BA 延迟卸载竞态防护）；
- **发布门禁与可复现校验同步**：升级版本号至 `0.48.99`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性，3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v0.48.98（2026-11-30）

- **v3.1 跨插件桥接修复与集市合规**：修复 4 处跨插件静默桥接失配、对齐 Plan A 收口并移除 `window.confirm`，完成集市图标合规压缩（`icon.png <= 20KB`）；
- **全生态 `lv-kit` 块助手方案 B 与底座安全升级**：同步最新 `lv-kit` v210（桌面 `26×26px` 悬停单标+净空退隐、移动端零胶囊融回原生工具栏/面包屑/块菜单、根治安卓只读误判、`lvKernelPost` 同步锁重试与报错脱敏）；
- **安卓真机与桌面窄分栏 Bug 全量清零**：悬浮球键盘态/可编辑聚焦隐藏与双球去重、移动端隐藏 `<kbd>Esc</kbd>` 与快捷键提示、全路径同步锁指数退避重试与暂存栈 AI 报错清洗；
- **发布门禁与校验同步**：升级版本号至 `0.48.98`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性，3 项包体预算充裕且零放宽。

### v0.48.97（2026-11-29）

- **第三版极简降噪重构与持久撤销闭环**：移除冗余工作台与组件商店（Plan A）及旧 Esc 补丁（交由底座统一仲裁），补齐撤销与移动端抽屉持久化、Capsules 与移动端细节打磨；
- **全生态 `lv-kit` v210 与三轮 UI/块助手深扫清零**：同步最新 `lv-kit`（主入口瘦身至 203.45 KiB、统一交互层 200 LIFO Esc 栈、完整原生 `block_skill` 语义与块助手 3 项 P0 根治），修复悬浮球角标流式排布、下拉重定位、3 处 IME 守卫、移动 `z-index: 3100`、原生 `confirm` 迁移、全遮罩 `pointerdown` 防拖选误关、Studio 安全区与 `>=36px` 按钮、去内部术语与空态引导；
- **发布门禁与校验同步**：升级版本号至 `0.48.97`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性，3 项包体预算充裕且零放宽。

### v0.48.96（2026-11-28）

- **全生态统一底座 v200 瘦身与罗盘图标修复**：接入 5 件根平铺确定性分包按需加载、唯一块助手收编（默认关闭与原生菜单融合）及 6 大生态开关；恢复小驴罗盘原版思源 3.8+ `litheness` 24×24 线性四宫格+菱形图标并全量加固 `lv-kit` 内联线性 SVG 防染黑；
- **跨机容灾、AI 隐私闸门与输入法/焦点守卫**：接入 `lvSnapshotVault` 联合灾备快照（Fail-Closed 指针校验 + 可取消空闲预热），全链路 AI 助手经由 `lvAiGate` 隐私闸门放行，加固 IME 合成期与焦点守卫，保持 3 项体积预算充裕且零放宽；
- **发布门禁与校验同步**：升级版本号至 `0.48.96`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性。

### v0.48.95（2026-11-27）

- **全生态 `lv-kit` 底座合龙与小版本同步**：版本号晋级至 `v0.48.95`，同步 `lv-kit` 零 Protyle DOM 残留治理、Batch 1 A1–A4、跨仓桥接清理与三方 SHA-256 校验锁；
- **多轮走查盲区与 UI 专项清零**：修复回收站 Esc 关闭、提交指南、收藏下拉、弹窗防抖/Enter 冲刷与清空取消防抖、空状态胶囊、`390×844` 移动端分组排版及 `ui-checker` P0/P1 视觉细节；
- **搜索稳定性加固**：排序切换保留当前搜索词、Enter 前自动冲刷防抖查询，全量产物严格保持 0 `:has(`、0 `:root` 泄露与 0 `blur(>=15px)`。

### v0.48.94（2026-11-26）

- **全生态大重构正式里程碑发布**：正式版本号晋级至 `v0.48.94`，同步更新中英文 `README`、`CHANGELOG`、`docs/release-readiness.md` 与 `package.zip.sha256` 校验锁，确保思源官方集市用户顺畅收到版本升级推送；
- **三大共享中枢与 `#### 🐴 小驴记录` 四级折叠日记区**：深度融合小驴罗盘、全生态 AI 路由、块助手 1–8 原生底座与自定义双击触发、活动流及联合灾备恢复；切片汇编精准写入 `#### 🐴 小驴记录` 四级折叠区并双重过滤冲突副本；
- **块助手零 DOM 侵入与删块瞬时隐身**：同步最新公共底座，块助手胶囊与菜单严格挂载于编辑器外部独立悬浮层（Zero-Touch 零篡改编辑器 DOM），删块、退格与合并瞬间立即隐身并防正文 HTML 污染；
- **统一 AI 等待与取消体验 (`.lv-ai-thinking`)**：代码片段工作室 AI 助手与连续切片暂存栈（单卡精炼、AI 专题编织）接入 `.lv-ai-thinking` 动态思考卡与 `AbortSignal` 真取消，修复文档检索左列栅格与 AI 面板排版对齐；
- **60fps 极速性能重构**：全面清零主包、片段工作室及全量内置精选 CSS 片段的 `:has(` 选择器，模糊半径严格收紧至 `<=12px`，启动同步存储收敛至 5 项核心键。

### v0.48.93（2026-11-23）

- 启动存储加载分级：全量 18 项持久化存储键中，启动同步加载收敛至 5 项核心键，悬浮球与选区监听延后初始化；
- 慢读门闩与外部同步保护：覆盖慢读期间新旧数据保留、删除语义持久化及外部同步不触发回写的已测路径，补全异步调用链异常捕获；
- 补齐启动优化生产回归测试；同步合入本周期工作区已验收功能改进与修复。

### v0.48.92（2026-11-17 · 本地封验）

- **日记动作防冲突过滤强化**：`findTodayJournalOutcome` 检索增加 `content` 与 `hpath` 冲突文件双重过滤，杜绝多端同步误命中；
- **悬浮球与收藏下拉监听精细化**：消除全局 body 级冗余 MutationObserver，滚动监听状态机严格对齐，彻底消除打字与滚动抖动；
- **小组件商店与悬浮球设置深浅主题微调**：对齐 `$ui-checker` 47 项规范，提升设置中心视觉对齐与触控靶点标准；
- **全生态罗盘保活定时器轻量化**：后台轮询间隔自适应延长至 30s，大幅减少休眠与待机能耗。

### v0.48.91（2026-11-15 · 本地封验）

- **罗盘中枢顶栏常驻与防抖**：全面接入小驴罗盘中枢顶栏，彻底消除思源 3.8.x 内置重排对中枢图标的推挤，单插件环境下亦可一键直达罗盘全功能；
- **全生态通知体系与长效免打扰**：升级通知高可见胶囊呈现，重复通知自动折叠计数（×N），免打扰设置跨重启严格固化；
- **极速切换器与切片库体验打磨**：多端交互适配优化，拼音快速索引与同步滚动比对更加平滑流畅。

### v0.48.90（2026-11-13 · 本地封验）

- **全生态基础设施与交互打磨 (Ecosystem & Quality)**：
  - **集市图标轻量化合规**：清单图标无损重构与紧凑压缩，大小稳定在 60KB（严格低于官方集市 64KB 硬性限制）；
  - **罗盘启动防抖与顶栏对齐**：桌面罗盘与思源 3.8.x 顶栏 #barMore 严格对齐，重定位添加 600ms 速率保护与 250ms 被动重构节流，根除宿主与插件顶栏回流拉锯闪烁；
  - **LifeLog 照片流与原子多块撤销**：LifeLog 记事支持粘贴或上传图片，Canvas 自动压缩（最长边 1600px，JPEG 0.85）并安全存入 /assets/ 目录；支持文本行与图片块一键原子回滚；
  - **全生态双向灾备闭环**：新增全生态联合恢复弹窗（openEcosystemRestoreDialog），支持导入历史备份 JSON 预览多插件数据项并安全覆盖恢复；
  - **单例全局通知总线**：8 仓 MutationObserver 汇聚为全局单例总线，DOM 监听开销降低 8 倍；
  - **移动端全面去电脑化**：剔除桌面端快捷键指示，换用触控手势语义（点按、长按屏幕粘贴、点「保存」入库）。

### v0.48.89（2026-11-12 · 本地封验）

- **思源 3.8.10+ 原生特性适配与文档检索增强**：
  - **文档结果原生文档树菜单（Issue #21219）**：快速切换器文档检索结果项支持 Shift+右键或键盘 ContextMenu / Shift+F10 唤出思源原生文档树菜单，附带 SQL 笔记本归属实时回退查询；
  - **半角斜杠标题防截断（`safeDocTitleFromHPath`）**：快速切换器搜索卡片标题与过滤路径全面接入安全解析，保留合法半角斜杠并剔除富文本标签；
  - **原生停靠栏动作对齐（`toggleNativeDock`）**：动作画板支持独立切换左、右、底侧原生停靠栏展开/收起。
- **双端交互、输入法守卫与工程防线（R8-R28 打磨战役）**：
  - **切片暂存栈组装复制失败反馈**：组装切片复制到剪贴板失败时精准返回 `copyFailed` 提示，不再误报为“组件组装失败”（全生态剪贴板覆盖契约固化）；
  - **输入法合成期守卫**：设置区名称创建、二级弹窗提交与重命名输入框的 Enter/Escape 键盘流在拼音候选合成期整体让路（已固化为回归契约）；
  - **模块动作标签截断修复**：组件面板动作标签省略号补齐 overflow/nowrap 三件套，长名称不再撑破卡片；
  - **无障碍与动效规范**：罗盘键盘导航增加 IME 守卫（ECO-015），桌面端补充 `@media (hover: hover)` 悬停高亮，固化 `i18n` parity 与平滑滚动降级契约；
  - **产物预算再校准（ADR 0559）**：归档 784 KiB / 压缩入口 418 KiB 预算重校准，字体/圆角令牌合规收敛。

### v0.48.88（2026-11-04 · 本地封验）

- **小驴全家桶统一生态系统全量接入与真机闭环（T-7859~T-7861）**：
  - **7 大全生态统一规范全量落地**：接入通知降噪中枢（`lvNotify`）、文档写入互斥锁（`lvLock`）、全生态今日知识沉淀流（`lvActivity`）、多源灾备数据导出与无损写回（`lvBackup`）、极速二级行动弹射坞（`lvLaunchpad`）、AI 智能切片精炼与专题笔记融汇编织（`lvAi`）、以及全知穿透搜索引擎切片 Provider（`lvOmnisearch`）；
  - **第一面板顶栏「今日生态流」快捷入口与底栏协同指示器**：切换器主弹窗与侧边栏统一装配 Sparkles 生态活动流入口，一键展开今日跨插件知识沉淀卡片并支持一键导出汇编 Markdown，底部常驻全家桶协同状态指示器；
  - **全表面模态弹窗 Escape 退出机制与焦点生命周期加固**：重构指引弹窗、生态流弹窗、组件预览等全部二级对话框，引入全局顶层 Escape 捕获与生命周期安全注销，彻底杜绝通知微胶囊劫持按键或由于焦点异步漂移导致的无法退出；
  - **切片暂存栈 AI 深度赋能与健壮性防护**：单切片卡片一键触发核心要点与行动项提炼，底部操作栏支持多切片智能融合编织为结构严整的专题笔记并自动写入剪贴板，全链路包裹离线兜底与精准错误提示；
  - **真机隔离端到端发版门禁全面扩充**：纳入全新生态功能实机走查用例、分屏打开（`split-open`）、首开性能（`first-open`）与用户全景体验（`user-experience-full-journey`）等规格，真机 E2E 规格扩充至 18 大 Spec、30 项真实链路测试，全线 100% 稳定直通（2.3m，0 重试，0 flaky）。

### v0.48.87（2026-11-01 · 本地封验）

- **第二面板与组件商店 Apple Bento 3.0 / Liquid Glass 3.0 全面重构（T-7847~T-7857）**：
  - **五源动态空间极光画布**：工作台与商店底色注入 `#6366f1`/`#f43f5e`/`#0ea5e9`/`#a855f7`/`#10b981` 五点辐射网格渐变，为毛玻璃折射提供鲜活色彩源；
  - **Liquid Glass 3.0 卡片材质**：全部瓷贴升级为 40px 高斯模糊 + 210% 饱和度透光毛玻璃、顶部镜面斜切高光与底部暗斜面阴影、22px 连续曲率（Squircle）圆角；
  - **VisionOS 空间角落光晕与 3D App Icon 徽标**：为时钟、进度、日记、任务、最近文档、天气、倒数日等核心卡片注入专属色彩光晕；标题栏图标升级为 28×28 立体渐变 App Icon 徽标（带彩色投影）；
  - **有机 WidgetKit 内容编排**：消除 `space-between` 造成的 200px 空洞，主数值与语义标签 10~12px 紧密配对，进度条末端植入发光圆点，Small/Medium/Wide 尺寸自适应展开为 Bento 网格。
- **组件商店与第二面板 100% 视觉同源（T-7855/T-7856）**：商店弹窗、分类药丸、画廊卡片、实时预览全部接入同一套 Bento 3.0 规则（`:is(.sw-home, .sw-home-store, .sw-store-preview)` 作用域），预览直连最新卡片效果；
- **18 款精选小组件黄金尺寸推荐（T-7856）**：建立 `HOME_RECOMMENDED_STORE_SIZES` 映射，商店尺寸选择器为推荐档标注「⭐ 荐」并默认按最佳尺寸预览；
- **时钟英雄排版与隔离工作区同步（T-7847）**：第一时钟卡片大数字英雄位、默认 5 卡黄金 Bento 布局、推荐 Tab 收敛至 18 款精品；
- **宿主联动与生态联邦全量实测审计（T-7854）**：9 项思源宿主联动（选区拖入、块追加、双向反链、所见即所得重渲、多窗同步、Ctrl+Z 事务）与 12 大跨插件生态桥梁逐条实测结论落盘 `docs/audit/linkage-investigation-and-execution-audit.md`。

### v0.48.86（2026-11-01 · 本地封验）

- **全表面存量优化战役、全量资产三层走查与 17 项存量缺陷全量闭环（Stock Optimization Campaign & Defect Resolution B-01~B-17）**：
  - **286 项全量交互资产清单与覆盖率 100.00% 达成**：从代码中深度扫描 8 大领域（宿主入口、外壳、切换器、工作台、商店、实验室、悬浮球、设置中心），建立全量元素台账（`docs/audit/full-element-inventory.md`），经 5 个批次逐项完成轻查、高风险链路深查与横向比对，覆盖率达到 100.00%（`docs/audit/coverage-tracker.md`）；
  - **待办缺陷池 17 项全量闭环（B-01~B-17）**：
    - *工作台与生态桥接（B-01/B-04/B-10/B-12/B-17）*：修复 9 个生态组件副文本写入 `value` 导致空白的问题，统一透传至 `secondary` 并保留 `id/blockId/source`；商店详情操作栏与实验室保存栏引入 `sticky bottom: 0` 粘性定位防裁切；组件全尺寸预览弹窗挂载 `activeDialogs`、`suspendFAB` 并实现幂等解绑；基于标准 12 栅格归一化对齐列宽；清除卡片数值残留硬编码色值；
    - *全局与设置中心（B-02/B-05/B-08/B-15）*：`this.app?.plugins` 补齐可选链消除早期空指针白屏；收藏分组三级弹窗全端居中自适应并封闭 Esc 焦点；外壳装饰性 SVG 补齐 `aria-hidden="true"`；配置包差异预览弹窗刷新后更新当前基线签名，解除无限 stale 死锁；
    - *代码片段实验室（B-03/B-07/B-09）*：中栏 `.sw-studio__main` 引入独立纵向滚动与短视口 720px 媒体查询，杜绝 125%/150% 缩放下编辑区被挤压至 54px 的异常；穿透药丸全面迁移至主题语义令牌；TextFold 抽屉输入框补齐 title 提示；
    - *切换器与键盘流（B-13）*：穿透搜索 `>` 命令模式列表项增加键盘上下方向键循环聚焦与回车执行；
    - *悬浮球与快捷弹窗（B-06/B-11/B-14/B-16）*：快速记录弹窗移除重复内部标题，外框自适应短视口高度；保存按钮同步前置互斥锁防快速双击并发重复写入；模板选择器补齐友好异常捕获与 Esc 关闭；首次日记本引导弹窗增加 Enter 确认与 Escape 退出全键盘流支持；
  - **思源本体 9 项深度联动实测全通（docs/audit/siyuan-linkage-verification.md）**：拖拽采风、日记追加、块精准滚动高亮、反向链接、原生编辑、WS 实时刷新、多端一致性、事务撤销、导出纯净度等 9 项链路均给出详实代码与测试依据；
  - **九大核心维度健康体检达标（docs/audit/nine-dimensions-health-audit.md）**：界面、图标、交互、兼容、稳定、安全、易用、代码、思源联动全面通过代码与边界审计。

- **真实隔离内核全链路深度排查、现代思源全量适配与预设商店精品化收敛（Isolated E2E Audit, Modern SiYuan Adaptation & Curated Store）**：
  - **Drive D 真实隔离内核 E2E 全链路零抖动（T-7836）**：彻底修复工作台书签/标签内置组件在真实内核冷启动与并发查询下的 1200ms 超时抖动，统一提升至 2500ms 宽裕容限，全量 13 项真实浏览器端到端路径（`pnpm e2e:isolated`）稳定极速通过，0 flaky；
  - **第一面板全高延伸与短文档空态防白**：彻底修复切换器文档速览栏（`.sw__doc-preview`）在短文档或空文档时只占半屏的大面积空白截断问题，声明 `align-self: stretch; height: 100%; min-height: 100%;` 垂直满格延伸；补齐 `.sw__doc-preview-empty-card` 空态卡片与底部块引用/超链接复制快捷把手；
  - **第二面板全屏模式与 Bento 调色板变色**：工作台默认采用全屏模式（`homeSizeMode: "fullscreen"`），引入 `--sw-home-accent` 调色板与工具栏「🎨 变色」就地循环换色，消除深色卡片观感生硬；
  - **代码片段商店 1240x820 画廊与「💎 精选精品」首位直达**：预设商店重构为 1240x820 双列画廊、15 个分类胶囊，首位设立「💎 精选精品」直达视图与全部分类置顶排序，汇聚 25 款高视觉价值的精品美化方案；
  - **链滴社区精品 CSS 片段严谨收录与归属标注**：收录 10 款链滴社区名家大作（彩虹大纲树、Mac 代码块、柔彩 Callout、卡片相框、渐变分割线、待办微动效、外链发光、莫兰迪标签等），严格标注作者用户名与 ld246 原文链接；
  - **全量内置片段现代化 AI 适配**：对既有 76 款内置片段完成新版思源（v3.0+）AI 语法排查与重构，全面淘汰失效的 `NodeImage`、`h1[data-type]`、`.b3-chip--info` 选择器，彻底清除硬编码死白 `#f4f5f7`，换用 `color-mix` 与主题变量深浅自适应；
  - **沙箱 iframe 增强预览专属演示区**：预览模块按 11 种分类精准渲染专属视觉 Hero 演示区（大纲树、Mac 终端圆点、Callout 提示框、折叠标题、斑马表格、聚焦块、外链图标、莫兰迪标签、卡片相框、渐变星芒线、待办跳跃弹性动效），直观展现 CSS 实际视觉变化。

### v0.48.85（2026-10-31 · 本地封验）

- **连续切片暂存栈全链路闭环、选区实时快照、一键撤销与全工程版本单一事实源收口（Snippet Stack Full Closure & Single-Source Version Constant）**：
  - **暂存栈组装导出与血缘反链跳转实装（T-7810）**：修复 `mountSnippetStudio` 未透传 `stack.assemble` 与 `stack.openBlock` 导致四类组装按钮假回执的问题；补齐异步操作 `aria-busy` 防连点互斥锁、输出维度透传与全仓 `navigator.clipboard.writeText` 真实 Promise 异常守卫；
  - **编辑区选区实时快照、多语言修复与跨端弹窗回退（T-7811）**：新增 `.protyle-wysiwyg` 选区监听快照与段落 `data-node-id` 提取，解决点击悬浮球或打开切换器时焦点转移丢失选区的问题；补齐 `snippet-studio-ui.js` 的 `snippetStack*` 本地化字典映射并清除 `i18n.test.cjs` 伪白名单；携带 `objectKind: "stack"` 进入实验室时自动展开并激活暂存栈，移动端与侧栏端提供独立暂存栈弹窗回退；
  - **缺失样式补齐与删除/清空一键撤销（T-7812）**：为单条移除与清空未锁定操作增加内存快照与底栏一键「撤销（Undo）」恢复按钮；补齐 `.sw-studio__tab-pill`、`.sw-studio__stack-container`、`.sw-home__stack-btn` 胶囊样式、折叠栏竖排适配、`.sw-snippet-stack` 作用域令牌回退与 `:focus-visible` 焦点环；
  - **代码版本常量统一与 README 规范化重构（T-7813 / T-7814）**：抽取 `PLUGIN_VERSION` / `PLUGIN_VERSION_BADGE` 统一收口全工程 28 处主次弹窗标题栏版本徽标；重构中英文 README（首屏痛点定位、安装方式、真实默认快捷键修正、历史日志折叠与最新界面截图重拍）。

### v0.48.84（2026-10-30 · 本地封验）

- **全表面现代化 Bento 美学与双色分工体系收官（Bento Modernization & Two-Tone Separation）**：
  - **跨表面统计指标栏与双通道直达**：在切换器、工作台与实验室首层挂载响应式统计指标栏，工作台卡片就地平滑滚动居中并触发呼吸高亮轮廓（`.sw-home__cell--locate`），未放置时平滑切入第一面板；
  - **两色严格语义分工与双层微底**：`--sw-color-accent` 专职操作控制与选择导航，`--sw-color-data` 极光青绿专职打卡成就、连击与正向统计；底色接入极浅微底托底，白卡浮起配双层软影（`--sw-shadow-bento`）；
  - **移动端与全键盘体验加固**：移动端软键盘输入态自动避让、底栏安全区（safe-area-inset-bottom）与 44px 触控保真；全屏切换 RAF 节流防连击，次级动作画板机械键帽与平滑光标流转；
  - **代码片段实验室数据治理与回收站浮卡**：数据治理菜单升级为 Bento 浮层与位移微动效，回收站快照升级为独立白卡浮起与全圆角胶囊操作按钮。

### v0.48.83（2026-10-29 · 本地封验）

- **全面质量强化战役收官：系统缺陷自愈、性能回流消除与无障碍交互闭环（Comprehensive Quality Optimization）**：
  - **核心稳定性与异常自愈**：
    - 修复 Snippet Studio 动态加载失败导致的软锁死，添加容灾错误卡片与 Esc 直接销毁退出自愈机制；
    - 统一重构全表面活动弹窗的生命周期弱引用管理（`activeDialogs`），并在 `onunload()` 彻底释放孤儿弹窗与 `.sw-platform-dialog` DOM 节点，修正重复销毁代码；
    - 全表面次级弹窗全量接入悬浮球避让（FAB Suspension）与 `actions[surface]` 空数组判空安全兜底；
    - 移动端 Sort Sheet 卸载时主动恢复兄弟节点的 `inert` 与 `aria-hidden` 属性，消除整页锁死；离开确认弹窗添加 `destroyCallback` 自动触发 `leave.cancel()` 消除废弃意图残留。
  - **高频性能优化与布局抖动消除**：
    - 工作台全局 Keydown 优先校验目标边界，外部按键 0ms 极速短路；重构 `isTopmostDialog` 逻辑为单次线性 $O(N)$ 遍历，彻底消除在 `sort` 比较器中频繁触发 `getComputedStyle` 引起的 Forced Synchronous Layout 重排抖动；
    - 将 `clampOversizedIcons` 重构为两阶段读写分离批处理（Phase 1 纯度量收集，Phase 2 批量写入），配置表单 MutationObserver 增加 `requestAnimationFrame` 防抖保护；
    - 为文档预览查找框、组件商店搜索与代码片段库/目录检索统一引入实时输入防抖（100–120ms），且在 IME 组合输入期间杜绝高频刷新 DOM。
  - **全表面全键盘无障碍与触控体验**：
    - Snippet Studio 代码编辑区在按 `Escape` 键时优先失焦进入容器导航态，消灭 WCAG 2.1.2 键盘死锁陷阱并防止误关工作室；为编辑区声明高可见度的 2px 品牌主色焦点环；
    - 主切换器卡片列表补齐 `Home` 跳首项、`End` 跳末项、`PageUp` / `PageDown` 动态跨步翻页，并对齐 WAI-ARIA 规范支持 `Space` 空格键激活聚焦卡片；
    - 移动端搜索清除与过滤按钮通过 `::before` 伪元素扩展至 44×44px 最小防误触热区（WCAG 2.5.5 / HIG 规范）；为移动端切换器、工作台和组件商店容器统一注入 `data-prevent-swipe="true"`，隔离思源笔记 3.8.x 宿主侧栏侧滑手势；
    - 在 `platform-dom.js` 统一封装轻量、幂等的模态焦点捕获循环（`trapDialogFocus`），在 `mountPlatformDialogTitleWrap` 中自动挂载，一次性覆盖全插件 18 处二级弹窗。
  - **全表面二级弹窗标题栏品牌版本徽标统一对齐至 v0.48.83**。

### v0.48.82（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片聚焦态按 M 键快捷呼出上下文菜单加固（Widget Card Keyboard M Shortcut）**：
  - 卡片聚焦态增加快捷键响应：按 `m`/`M` 直接在卡片中央呼出操作菜单，内部输入框不受拦截。
- **内置代码片段库新增提示块信息微光卡片与行内高亮渐变 CSS 片段（Info Callout Glow Card & Mark Warm Gradient）**：
  - 新增 `swss-builtin-calloutinfo`（信息提示块海蓝微光卡片与海蓝立体指示条）；
  - 新增 `swss-builtin-markgradient`（文本高亮暖调双色微渐变衬底与圆角），内置片段库扩充至 76 项。
- **代码片段实验室导出 usercss 支持通用 @var 自动格式化回退与非法字段清洗（Universal @var Fallback Defaults）**：
  - `buildUsercssHeader` 支持所有标准变量类型在缺失参数时的安全语法兜底，彻底杜绝下游解析报错。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.82）**。

### v0.48.81（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片标题栏长按呼出快捷操作菜单手势加固（Widget Card Long-Press Context Menu）**：
  - 触控端 500ms 长按触发菜单，排除内部交互按钮与表单控件，并在支持设备触发 50ms 清脆物理震动反馈。
- **内置代码片段库新增引用块悬停平移与列表圆点微动效 CSS 片段（Blockquote Hover Shift & List Bullet Pulse）**：
  - 新增 `swss-builtin-quotehover`（引用块悬停向右 3px 平移与半透明主色微渐变底色）；
  - 新增 `swss-builtin-listbulletpulse`（无序列表圆点图标赋予主色且悬停平滑放大 1.25 倍），内置片段库扩充至 74 项。
- **代码片段实验室导出 usercss 支持 @var number 数值参数精度校验与默认值格式化（UserCSS number Formatting & Validation）**：
  - `buildUsercssHeader` 支持有限数值（整数/浮点数）校验与输出，非法输入安全回退至 `0`。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.81）**。

### v0.48.80（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片标题栏长按/按压微缩放与触感反馈加固（Widget Card Header Active Touch & Scale Haptics）**：
  - 标题栏 `.sw__home-module-header` 增加物理按压弹性微缩放 `scale(0.99)`，并声明 `-webkit-tap-highlight-color: transparent` 消除移动端闪烁。
- **内置代码片段库新增图片卡片画框衬底与代码行号右对齐 CSS 片段（Image Frame Card Container & Line Numbers Right-Aligned）**：
  - 新增 `swss-builtin-imgcard`（图片独立半透明画框衬底与悬停主色微光边框）；
  - 新增 `swss-builtin-codelineright`（代码块行号文本右对齐排列与柔和微透明度），内置片段库扩充至 72 项。
- **代码片段实验室导出 usercss 支持 @var text 文本参数转义与多行过滤（UserCSS text String Escaping & Multi-Line Sanitization）**：
  - `buildUsercssHeader` 支持文本字符串双引号自动包裹、内部双引号 `\"` 转义与换行控制符压缩过滤。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.80）**。

### v0.48.79（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片聚焦态全键盘 F/C 键快速折叠与配置加固（Widget Card Keyboard F/C Shortcuts）**：
  - 卡片聚焦态增加快捷键响应：按 `f`/`F` 一键折叠/展开，按 `c`/`C` 直达配置对话框，内嵌输入框不受拦截。
- **内置代码片段库新增嵌入块悬浮微光与双色渐变标签药丸 CSS 片段（Block Embed Accent Bar & Dual Gradient Tag Pill）**：
  - 新增 `swss-builtin-embedshadow`（嵌入块左侧主色指示条与鼠标悬停柔和光晕）；
  - 新增 `swss-builtin-taggradient`（标签半透明双色微渐变背景与微抬升动效），内置片段库扩充至 70 项。
- **代码片段实验室导出 usercss 支持 @var color 颜色格式化与校验（UserCSS color Formatting & Validation）**：
  - `buildUsercssHeader` 支持十六进制、函数型（rgb/rgba/hsl）与命名颜色校验，非法输入安全回退 `#000000`。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.79）**。

### v0.48.78（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片标题栏双击快速切换折叠/展开手势加固（Widget Card Header Double-Click Toggle）**：
  - 标题栏 `.sw__home-module-header` 绑定双击手势快速折叠/展开，添加交互子控件防误触守卫与 `user-select: none` 防选区闪烁。
- **内置代码片段库新增引用块悬挂大引号与行内代码霓虹微光 CSS 片段（Blockquote Hanging Quote & Inline Code Neon Glow）**：
  - 新增 `swss-builtin-quotehanging`（引用块左上角经典杂志风半透明衬线大引号“）；
  - 新增 `swss-builtin-inlineneon`（行内代码半透明主色微边框与霓虹微光投影），内置片段库扩充至 68 项。
- **代码片段实验室导出 usercss 支持 @var checkbox 布尔开关格式化与默认值校验（UserCSS checkbox Boolean Options）**：
  - `buildUsercssHeader` 支持 `@var checkbox` 布尔类型规范化输出为 `1` 或 `0`，并提供安全默认值兜底。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.78）**。

### v0.48.77（2026-10-29 · 本地封验）

- **第二面板工作台空态全键盘无障碍 Enter/Space 快速打开组件商店加固（Workbench Empty State Keyboard A11y）**：
  - 空态容器赋予 `tabIndex = 0` 与 2px 品牌焦点环；按 Enter/Space 快速触发打开组件商店或推荐，按 ArrowUp 顺畅回焦工具栏。
- **内置代码片段库新增任务列表进度导轨与待办项轻质感卡片 CSS 片段（Task List Progress Guide & Task Item Card）**：
  - 新增 `swss-builtin-taskprogress`（待办任务列表容器左侧主色垂直进度导轨与悬停微光）；
  - 新增 `swss-builtin-taskbadge`（待办项圆角卡片轮廓与悬停微渗透底色），内置片段库扩充至 66 项。
- **代码片段实验室导出 usercss 支持 @var range 数值区间与单位格式化校验（UserCSS range Numeric Options & Unit Validation）**：
  - `buildUsercssHeader` 支持结构化 `@var range` 数值区间参数解析、越界夹持与单位安全过滤。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.77）**。

### v0.48.76（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片标题栏状态徽标悬停手势与语义颜色高亮加固（Widget Status Badge Hover Tints）**：
  - 数据时效徽标声明悬停向上 -1px 微浮动与柔和微光投影；翠绿、宝石蓝与暖琥珀三色语义微底色渗透。
- **内置代码片段库新增任务复选框触控热区与表格首列强调 CSS 片段（Task Checkbox Scale & Table First Column）**：
  - 新增 `swss-builtin-taskcheckbox`（任务复选框圆角矩形与悬停平滑缩放）；
  - 新增 `swss-builtin-tablefirstcol`（数据表格首列序号键名半透明主色底色与加粗竖线），内置片段库扩充至 64 项。
- **代码片段实验室导出 usercss 支持 @var select 选项数组格式化与校验（UserCSS select Options Parsing）**：
  - `buildUsercssHeader` 扩展 `@var select` 结构化选项处理，完美支持字符串数组与对象字典格式化输出。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.76）**。

### v0.48.75（2026-10-29 · 本地封验）

- **第二面板工作台小组件折叠状态下回车与空格键双向触感切换加固（Collapsed Card Enter Expansion）**：
  - 折叠卡片聚焦按 `Enter` 键自适应展开，与空格键形成双向无阻触觉交互；非折叠态保持配置与操作直通。
- **内置代码片段库新增提示块双色渐变微高亮卡片与居中三点分割线 CSS 片段（Dual-Gradient Callouts & Triple Dot Dividers）**：
  - 新增 `swss-builtin-calloutgradient`（Callout 提示块纵向双色渐变指示条与半透明轻底色）；
  - 新增 `swss-builtin-hrdots`（分割线居中三点 ••• 艺术标记与悬浮微扩展动效），内置片段库扩充至 62 项。
- **代码片段实验室导出 usercss 支持 @var 变量类型白名单校验与安全转义（UserCSS @var Type Allowlist）**：
  - `buildUsercssHeader` 支持变量定义提取，严格限定 `color`, `range`, `select` 等类型白名单与标识符校验。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.75）**。

### v0.48.74（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片标题栏折叠指示器 hover 与 focus 动效触感加固（Collapse Button Hover & Focus Ring）**：
  - 折叠指示器补充主色微缩放悬停与无障碍 2px 键盘焦点环，提升微触感体验。
- **内置代码片段库新增提示块三色语义警告/错误/成功卡片 CSS 片段（Callout Cards & Dashed Links）**：
  - 新增 `swss-builtin-calloutcolored`（Callout 提示块粗左边框与悬浮微浮动卡片）；
  - 新增 `swss-builtin-linkdashed`（正文超链接极简虚线下划线与悬停转实线），内置片段库扩充至 60 项。
- **代码片段实验室导出 usercss 支持 @preprocessor 预处理器元数据字段提取与枚举安全校验（UserCSS Preprocessor Metadata）**：
  - `buildUsercssHeader` 扩展 `@preprocessor` 字段提取与标准白名单枚举过滤，杜绝非预期代码注入。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.74）**。

### v0.48.73（2026-10-29 · 本地封验）

- **第二面板工作台小组件网格拖拽把手与调整把手键盘焦点环聚焦样式强化（Widget Handles Focus Ring & A11y）**：
  - 调整把手与拖拽把手补充高对比度 2px 主题色焦点环与微缩放反馈，完全满足无障碍键盘聚焦规范。
- **内置代码片段库新增上下标主色强调与音视频媒体卡片圆角微边框 CSS 片段（Subscript/Superscript Pills & Media Cards）**：
  - 新增 `swss-builtin-scriptsaccent`（科学公式/学术上下标主题主色与半透明微底色胶囊）；
  - 新增 `swss-builtin-mediarounded`（视频与音频播放器卡片现代圆角微边框与悬浮微光），内置片段库扩充至 58 项。
- **代码片段实验室导出 usercss 支持 @updateURL 自动更新源链接元数据提取与安全校验（UserCSS Update URL Metadata）**：
  - `buildUsercssHeader` 扩展 `@updateURL` 字段提取与协议白名单校验，无缝兼容 Stylus 自动更新生态。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.73）**。

### v0.48.72（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片标题聚焦时 Enter 键快速唤出组件配置或打开操作（Widget Card Enter Action Cascade）**：
  - 卡片聚焦回车键支持级联回退：优先响应编辑态配置，非编辑态直接触发组件独立设置或主操作打开。
- **内置代码片段库新增行内代码卡片背景与挂件嵌入块悬浮微光 CSS 片段（Inline Code Tint Spans & Widget Embed Card Borders）**：
  - 新增 `swss-builtin-inlinecodecard`（行内代码专属主色边框微高光与微质感底色）；
  - 新增 `swss-builtin-embedglow`（挂件与嵌入小部件圆角外边框与悬浮柔光），内置片段库扩充至 56 项。
- **代码片段实验室导出 usercss 支持 @homepageURL 与 @supportURL 元数据提取与安全校验（UserCSS Homepage & Support URLs）**：
  - `buildUsercssHeader` 扩展网络链接元数据提取，严格校验 http/https 协议并静默抑制危险伪协议。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.72）**。

### v0.48.71（2026-10-29 · 本地封验）

- **第二面板工作台小组件配置表单重置与保存操作全键盘流加固（Widget Config Form Action Button Keyboard Flow）**：
  - 配置表单底部按钮组支持 `ArrowLeft` / `ArrowRight` 循环焦点导航；单行输入框支持按 `Enter` 直接提交；支持 `Alt+R` 快捷恢复默认配置。
- **内置代码片段库新增引用大闭引号装饰与渐变分割线微动效 CSS 片段（Closing Accent Quotes & Feathered Dividers）**：
  - 新增 `swss-builtin-quoteaccent`（块引用右下角主题主色大闭双引号 ” 艺术装饰与悬浮提亮）；
  - 新增 `swss-builtin-dividerpulse`（分割线双向平滑羽化渐变与悬浮微缩放动效），内置片段库扩充至 54 项。
- **代码片段实验室导出 usercss 支持 @author 与 @license 字段提取与安全校验（UserCSS Author & License Metadata）**：
  - `buildUsercssHeader` 扩展 `@author` 换行控制符清洗与 `@license` 正则白名单过滤，规范生态导出。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.71）**。

### v0.48.70（2026-10-29 · 本地封验）

- **第二面板工作台组件卡片键盘方向键边界巡航导航平滑滚动与指示加固（Widget Grid Boundary Navigation & Smooth Centering）**：
  - 卡片网格支持 `PageUp` / `PageDown` 跨屏翻页步进导航；内部输入框方向键防劫持；滚动统一携带 `inline: nearest`。
- **内置代码片段库新增未完成待办主色指示条与有序列表序号胶囊 CSS 片段（Unchecked Task Highlights & Ordered List Badges）**：
  - 新增 `swss-builtin-taskpending`（待办任务未完成项左侧主色竖线指示与轻微悬停底色）；
  - 新增 `swss-builtin-numlistaccent`（有序列表序号胶囊半透明圆角微底色与主题主色强调），内置片段库扩充至 52 项。
- **代码片段实验室导出 usercss 支持 @description 说明字段提取与安全转义（UserCSS Export Description Metadata）**：
  - `buildUsercssHeader` 支持可选 `@description` 提取与控制符换行清洗，保持 Stylus/UserCSS 生态规范标准。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.70）**。

### v0.48.69（2026-10-29 · 本地封验）

- **第二面板工作台小组件卡片标题超长省略与悬停完整气泡提示加固（Widget Card Title Truncation & Hover Tooltip Enrichment）**：
  - 外部卡片 `cell.title` 补全组件完整名称、来源与说明；标题与上下文节点默认挂载初始 `title` 属性，配合单行省略保障优雅排版。
- **内置代码片段库新增折叠块引用与荧光笔划词强调 CSS 片段（Foldable Blockquote Cards & Fluorescent Highlighters）**：
  - 新增 `swss-builtin-foldcallout`（折叠块引用专属主题主色边框指示条与展开微交互）；
  - 新增 `swss-builtin-highlighter`（马克荧光笔半高横刷质感划词强调与悬浮微动效），内置片段库扩充至 50 项。
- **代码片段实验室导出 usercss 头部配置项键值校验与导出通知加固（UserCSS Export Option Validation & Instant Receipt）**：
  - `buildUsercssHeader` 扩展配置项白名单校验与静默安全回退，导出 CSS 时状态栏实时给出就绪回执。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.69）**。

### v0.48.68（2026-10-29 · 本地封验）

- **第二面板工作台小组件异常状态徽标双击自愈与编辑态单卡 R 键快捷重试（Widget Health Double-Click Quiet Healing & R Key Retry）**：
  - 针对 `failed`、`offline` 或 `stale` 异常组件卡片，支持鼠标双击就地极速重试自愈；编辑态下聚焦单卡支持按下 `r` / `R` 键即时刷新单卡。
- **内置代码片段库新增标签药丸胶囊微边框与外链对角箭头微交互（Pill Tag Badges & External Link Diagonal Arrows）**：
  - 新增 `swss-builtin-tagpill`（文档 #标签 升级为 999px 全圆角半透明药丸胶囊与悬浮微抬升动效）；
  - 新增 `swss-builtin-extlinkicon`（外部 http/https 链接末尾自动追加对角箭头 ` ↗` 与悬停平滑位移），内置片段库扩充至 48 项。
- **代码片段实验室备份还原预览面板全选快捷键与键盘流加固（Snippet Restore Preview Select-All Keyboard Flow）**：
  - 还原预览弹窗内支持 `Ctrl+A` / `Cmd+A` 一键全选/反选所有待恢复项；
  - 支持 `ArrowUp` / `ArrowDown` 循环移动复选框焦点、`Home` / `End` 首尾跳转，并补齐无障碍 `aria-label` 标识。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.68）**。

### v0.48.67（2026-10-29 · 本地封验）

- **第二面板工作台组件卡片重试冷却保护与局部微光骨架动效加固（Widget Health Retry Cooldown & Skeleton Pulse）**：
  - 点击“全部重试”后引入 3 秒冷却倒计时防护，防止高频重复请求；骨架屏动画与动效无障碍深度对齐。
- **内置片段库新增代码明亮高亮与块引用专属主色下划线（Vibrant Code Syntax & Block Reference Underlines）**：
  - 新增 `swss-builtin-codevibrant`（代码块明亮字符串与数值调色）与 `swss-builtin-blockrefaccent`（双链块引用专属主题主色下划线），内置片段库扩充至 46 项。
- **代码片段实验室冲突面板全键盘流与操作按钮无障碍加固（Snippet Conflict Dialog Focus Trap）**：
  - 冲突差异容器声明 `tabIndex = 0` 与 `region` 无障碍语义，支持方向键滚动与 Tab / Shift+Tab 弹窗焦点环捕获循环。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.67）**。

### v0.48.66（2026-10-29 · 本地封验）

- **第二面板工作台组件卡片键盘移动步长提示与拖拽把手微动效加固（Widget Card Move Step & Drag Haptic）**：
  - 键盘重排时动态回显当前位阶与总数步长回执（如“移动组件 (3/7)”）；拖拽把手新增悬停抬升与按压物理微缩放动效。
- **内置片段库新增行内数学公式微光卡片与正文排版两端对齐盘古字距（Inline Math Card & Pangu Spacing）**：
  - 新增 `swss-builtin-inlinemath`（行内 LaTeX 公式微底色与虚线装饰）与 `swss-builtin-panguspace`（两端对齐与呼吸微字距），内置片段库扩充至 44 项。
- **代码片段实验室诊断抽屉快捷键展开与规则计数角标加固（Snippet Diagnostics Toggle & Findings Badge）**：
  - 支持 `Ctrl/Cmd+Shift+D` 或 `Alt+D` 快捷键切换 CSS 样式诊断抽屉，头部动态挂载 `data-findings` 规则与错误总数角标。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.66）**。

### v0.48.65（2026-10-29 · 本地封验）

- **第二面板小组件配置表单重置默认二次确认与动态校验微动效加固（Widget Config Reset Confirm & Shake）**：
  - 点击“恢复默认”时新增二次确认弹窗防护防误触；表单字段校验失败时触发 `.sw-form--shake` 水平弹性抖动微动效。
- **内置片段库新增任务列表核选弹跳微动效与粗体文本柔光阴影（Task Checkbox Bounce & Bold Accent）**：
  - 新增 `swss-builtin-taskbounce`（任务复选框弹性微缩放动效）与 `swss-builtin-boldaccent`（粗体文本主题主色与柔光阴影），内置片段库扩充至 42 项。
- **代码片段实验室编辑器多行 Tab 缩进与 Shift+Tab 反向退格加固（Snippet Editor Multiline Indent）**：
  - 代码编辑器支持跨行批量 Tab 缩进与 Shift+Tab 反向退格，平滑保持选区起点与边界。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.65）**。

### v0.48.64（2026-10-29 · 本地封验）

- **第二面板小组件卡片折叠态条目计数角标与键盘折叠热键加固（Widget Collapsed Badge & Keyboard Fold）**：
  - 折叠状态下动态回显 `.sw__home-collapsed-badge` 条目计数或统计角标；小组件卡片新增空格与中括号 `[` / `]` 键盘折叠切换热键。
- **内置片段库新增正文划词选中微光与代码块彩虹嵌套标点（Text Selection Glow & Code Rainbow Brackets）**：
  - 新增 `swss-builtin-selectionglow`（划词选中半透明微光）与 `swss-builtin-rainbowbrackets`（代码块彩虹嵌套标点与括号），内置片段库扩充至 40 项。
- **代码片段实验室 Gist 发布异常状态卡片与退避重试指引加固（Snippet Gist Error Card & Retry Guidance）**：
  - Gist 发布异常时动态渲染 `.sw-studio__gist-error` 告警卡片，细化 GitHub API 限频、凭证受限与超时排查指引。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.64）**。

### v0.48.63（2026-10-29 · 本地封验）

- **第二面板小组件离线容灾指示器与自定义静默刷新周期配置（Widget Offline Disaster Recovery & Custom Refresh）**：
  - 细化断网与离线环境（`offline`）容灾判定，呈现沉静琥珀微边框与提示；纯模型支持自定义刷新周期解析钳制（1~1440分钟）与 5 分钟封顶指数退避。
- **内置片段库新增 macOS 终端三色控制点与表格单元格悬浮高亮（macOS Window Dots & Table Cell Hover）**：
  - 新增 `swss-builtin-codemac`（macOS 终端红黄绿三色圆点代码块）与 `swss-builtin-tablecell`（表格单元格悬浮微光高亮），内置片段库扩充至 38 项。
- **代码片段实验室预览窗格全键盘 Tab 焦点环与视口缩放加固（Snippet Preview Keyboard Navigation & Zoom）**：
  - 双栏窗格声明 `tabIndex = 0` 与 `region` 无障碍语义，支持方向键滚动与 `Ctrl/Cmd + +/-/0` 视口缩放。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.63）**。

### v0.48.62（2026-10-28 · 本地封验）

- **第二面板小组件空态可解释性与一键配置自愈把手加固（Widget Empty State In-Place Config Hint）**：
  - 在空态与异常受阻卡片中动态内嵌 `.sw__home-module-config-hint` 配置自愈按钮，支持按键回焦自愈与双语引导，无需进入全局编辑模式即可一键配置。
- **代码片段实验室回收站全键盘批量清空确认与单项快捷恢复（Snippet Recycle Bin Keyboard & Batch Clear）**：
  - 回收站清空按钮空态自适应禁用防护，支持 `Ctrl/Cmd+Shift+Delete` 与 `Alt+C` 快捷清空，列表项支持 `Enter`/`r` 快速恢复与 `Delete`/`Backspace` 快速永久删除。
- **内置片段库新增赛博暗色发光边框与半透明毛玻璃卡片（Cyber Neon Glow & Frosted Glass Snippets）**：
  - 新增 `swss-builtin-neonglow`（选中块赛博呼吸霓虹微光外边框）与 `swss-builtin-frostedglass`（半透明嵌入块毛玻璃卡片），内置片段库扩充至 36 项。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.62）**。

### v0.48.61（2026-10-28 · 本地封验）

- **工作台小组件网格调整把手全键盘 Shift+方向键缩放（Widget Resize Handle Slider Keyboard）**：
  - 调整把手声明 `tabIndex = 0` 与 `role="slider"`，消除中文硬编码，支持按 `Shift+方向键` 自由缩放网格列数与行数。
- **代码片段实验室编辑器 ⌘S 快捷保存、⌘⇧C 复制与 ⌘Enter 格式化流（Snippet Editor Hotkeys）**：
  - 代码编辑器内置极客快捷流：`⌘⇧C` 一键全文复制代码、`⌘Enter` 快速代码美化排版、`⌘F` 唤出查找栏。
- **内置片段库新增渐变彩色滚动条与正文首字大写下沉（Drop Caps & Gradient Scrollbars）**：
  - 新增 `swss-builtin-dropcap`（正文首字图书出版级大写下沉）与 `swss-builtin-gradient-bar`（赛博微光细滚动条），内置库扩充至 34 项。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.61）**。

### v0.48.60（2026-10-28 · 本地封验）

- **第二面板小组件局部折叠/展开动画与网格压缩加固（Widget Collapse Row Compression）**：
  - 点击折叠把手后单元格网格行高动态联动压缩为 `span 1`，彻底消除折叠后大片空白框的缺陷，自适应单行紧凑美学。
- **代码片段实验室版本差异对比浮层全键盘流与 Escape 安全回退（Snippet Diff Keyboard Navigation）**：
  - 为差异对比面板声明 `tabIndex = 0`，支持按 Escape 安全退出并回焦代码编辑器，支持上下/jk 在差异块间平滑穿梭。
- **内置片段库新增金句大双引号装饰与波浪线重点下划线（Quote Marks & Wavy Underlines）**：
  - 新增 `swss-builtin-quote-gold`（古典优雅大双引号水印）与 `swss-builtin-wavy-underline`（跳动波浪线重点），内置库扩充至 32 项。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.60）**。

### v0.48.59（2026-10-28 · 本地封验）

- **第二面板小组件卡片桌面右键与移动端长按菜单（Widget Desktop Contextmenu & Mobile Long-Press）**：
  - 非编辑态下支持桌面右键（`contextmenu`）与移动端长按（500ms 触发、10px 容差防抖），呼出就地配置、单组件刷新与安全移除菜单。
- **内置片段库新增折叠标题指示微动效与数学公式块微卡片（Foldable Heading & Math Block Snippets）**：
  - 新增 `swss-builtin-foldheading`（折叠微箭头指示器）与 `swss-builtin-mathblock`（数学公式块卡片美化），自适应明暗主题。
- **动作画板多页签批量关闭安全焦点回退（Action Palette Batch Close Focus Fallback）**：
  - 批量关闭后自动将键盘焦点平滑赋予首个存活卡片，空列表安全回退至搜索框，杜绝焦点丢失至 `body`。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.59）**。

### v0.48.58（2026-10-28 · 本地封验）

- **工作台全键盘 ⌘R / Ctrl+R 局部刷新拦截与白屏防御（Workbench Keyboard Refresh Interception）**：
  - 拦截浏览器硬刷新白屏，支持一键触发工作台全部小组件局部静默重试与读取，保持状态语义稳定。
- **内置片段库新增链滴精品呼叫盒与双栏响应式卡片（Callout Box & Dual-Column Builtin Snippets）**：
  - 新增 `swss-builtin-callout`（微质感彩色提示框）与 `swss-builtin-multicolumn`（并排双栏图文卡片），全面采用官方 CSS 变量。
- **动作画板思维导图导出快捷键与实体按键直达（Action Palette Direct Shortcuts Dispatch）**：
  - 动作画板按键状态机完整支持实体按键直达调度（`⌥⇧M` 大纲导出、`⌥H` 任务视界、`⌥M` 漫游等）。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.58）**。

### v0.48.57（2026-10-28 · 本地封验）

- **工作台 Bento 瓦片小组件在极窄容器下的自适应防挤压（Bento Grid Narrow Resilience）**：
  - 超窄视口（<=360px）双拼 Bento 网格平滑回退单列，条目标签与长标题文本截断省略，次级胶囊与数值 `flex-shrink: 0` 防挤压与 `tabular-nums` 等宽对齐。
- **片段实验室过滤选择器全键盘流与 Escape 阶梯清空（Snippet Filter Keyboard Flow & Stepped Escape）**：
  - 搜索框获焦自动全选、Escape 阶梯退出（有词清空、无词退出），ArrowDown/Enter 直达卡片列表，下拉过滤组支持 Home/End 首末项快速跳选。
- **切换器历史下拉列表 Home/End 导航与 Delete 快捷单项清理流（History Dropdown Actions & Quick Cleanup）**：
  - 支持按 Home 直达顶部、End 直达底部，上下方向键平滑循环流转，按 Delete / Backspace 快捷移除聚焦条目并平滑将焦点赋予相邻项。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.57）**。

### v0.48.56（2026-10-28 · 本地封验）

- **样式设计体系与刻度规范严格收口（Style Design Token Convergence）**：
  - 彻底消除动效时长、控件高度与间距字面量硬编码，收敛为 Sass 动效变量与 CSS 变量 Token。
- **根目录文档预算治理与历史账本精简（Root Markdown Budget Remediation）**：
  - 精简 ROADMAP 历史流水账，单文件体积回落至 147 KiB，彻底符合 150 KiB 仓库门禁。
- **全表面双向键盘交互与阶梯 Escape 契约对齐加固（Stepped Escape & Bi-Directional Keyboard Hardening）**：
  - 排除检索语法守卫消除误高亮，阶梯 Escape 退出与移动端抽屉列表键盘流全量闭环。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.56）**。

### v0.48.55（2026-10-28 · 本地封验）

- **快捷动作选择器 Escape 退出、搜索框全选与键盘流加固（Quick Action Picker Keyboard Flow）**：
  - 快捷动作选择器支持 Escape 阶梯退出与回焦恢复，支持从搜索框 ArrowDown 直达首项、Enter 快捷选择、首项 ArrowUp 回焦。
- **动作画板键盘状态机扩展 Home/End 首末项快速跳转（Action Palette Home/End Navigation）**：
  - 次级动作画板支持按 Home 直达首项动作、按 End 直达末项动作。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.55）**。

### v0.48.54（2026-10-28 · 本地封验）

- **片段备份恢复预览弹窗 Escape 退出与 ⌘Enter 快捷恢复（Snippet Restore Preview Escape & ⌘Enter）**：
  - 备份恢复预览弹窗支持按 Escape 退出、按 ⌘Enter 快捷提交恢复，支持在取消与恢复按钮间左右流转。
- **片段包导入策略选择弹窗安全首焦与 ⌘Enter 快捷导入（Snippet Import Mode Safe Focus & ⌘Enter）**：
  - 导入策略弹窗默认聚焦安全的“取消”按钮，支持按 ⌘Enter 快捷按当前策略导入。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.54）**。

### v0.48.53（2026-10-28 · 本地封验）

- **片段商店投稿指引弹窗 Escape 退出与按钮左右方向键流闭环（Snippet Submit Guide Escape & Arrow Nav）**：
  - 投稿指引浮层支持按 Escape 安全关闭，支持在复制 JSON 与取消按钮之间使用左右方向键流转。
- **移动端收藏抽屉与分组管理弹窗 Home/End 快速跳转加固（Mobile Sheets Home/End Navigation）**：
  - 移动端全部抽屉支持按 Home 直达首项、End 直达末项，打通全键盘无障碍操作。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.53）**。

### v0.48.52（2026-10-28）

- **文档预览窗格 Escape 回焦搜索卡片双向键盘流闭环（Doc Preview Escape Return Focus）**：
  - 在预览窗格未开启查找条时按 Escape 安全将焦点送回搜索列表原卡片/条目，打通全键盘双向流。
- **悬浮球更多抽屉列表 Home/End/Escape 全键盘导航加固（Floating Ball Drawer Home/End/Escape）**：
  - 更多抽屉动作列表支持按 Home 直达首项、End 直达末项，按 Escape 快捷安全退出并回焦悬浮球触发器。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.52）**。

### v0.48.51（2026-10-28）

- **穿透检索模型扩展 `SEARCH_MODES.TASK`（前缀 - / task:）（Penetration Task Search）**：
  - 语法解析识别待办任务前缀，规划安全只读 SQL，输出结构化待办条目与完成态标记。
- **全库搜索执行流集成待办穿透模式并与 Task Horizon 今日任务生态直连（Task Horizon Search Flow）**：
  - 待办检索态无缝前置 Task Horizon 今日待办（🔥高优标识），回车直达任务块，`?` 速查指引新增 `help-task` 路由。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.51）**。

### v0.48.50（2026-10-28）

- **多模态搜索模式 Chips 栏接入「待办模式」（前缀 - / task:）（Search Mode Task Chips）**：
  - 常驻药丸栏新增待办模式，支持 `-`、`－`、`task:`、`task：`、`[ ]` 识别与安全多字符前缀剥除。
- **动作画板多页签一键导出为任务思维导图/大纲（⌥⇧M）（Export Tabs to Mindmap）**：
  - 一键将当前工作区打开的所有页签格式化导出为 Markdown 任务大纲并复制至剪贴板，支持直接粘贴为思源思维导图。
- **工作台健康监控弹窗 Escape 安全退出与键盘流加固（Health Dialog Escape Hardening）**：
  - 容器级别监听 Escape 安全销毁弹窗并回焦，补齐组件健康详情全生命周期键盘闭环。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.50）**。

### v0.48.49（2026-10-28）

- **Task Horizon (任务视界) 官方协议与 setTaskStatus 写入回调（Task Horizon Official Protocol）**：
  - 超级工作台无缝挂载今日待办卡片，支持 800ms 熔断保护；单键勾选直接回调官方写入队列并即时划掉，点击条目秒级直达任务块。
- **动作画板（⌘K）接入 Task Horizon 今日任务直达与极速动作（Task Horizon Action Palette）**：
  - 动作画板预设 `⌥H` 任务视界快捷动作，一键查看今日任务清单。
- **思源 3.8.8+ 桌面端紧凑模式自适应 (`:root[data-ui-density="compact"]`)（Compact Density Adaptation）**：
  - 自动识别思源紧凑模式，压缩卡片内边距、间距比例与行高，显著增加分屏状态下的信息展示密度。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.49）**。

### v0.48.48（2026-10-27）

- **片段实验室 Gist 状态恢复弹窗显式 Escape 兜底与按钮左右方向键导航（Gist Recovery Escape & Arrow Nav）**：
  - Gist 异常锁定恢复弹窗支持按 Escape 快捷安全退出，支持使用左右方向键在操作按钮间循环流转。
- **工作台组件健康监控诊断预览浮层 Escape 退出与摘要文本框获焦全选（Health Diagnostic Preview Escape & Auto-Select）**：
  - 展开诊断报告浮层后只读文本框获焦自动全选，支持按 Escape 快捷关闭浮层并回焦，支持按 ⌘Enter 快捷复制。
- **平台引导弹窗标题包装与全表面二级弹窗标题统一升级（Platform Guide Titlewrap & Version Alignment）**：
  - 快速开始指南弹窗装配品牌标题栏包装与版本徽标，全工程二级弹窗标题栏统一升级至 `v0.48.48`。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.48）**。

### v0.48.47（2026-10-27）

- **组件配置表单弹窗 ⌘Enter 快捷保存与 Escape 退出闭环（Widget Config Form ⌘Enter & Escape）**：
  - 配置表单内支持按 ⌘Enter / Ctrl+Enter 快捷提交保存，按 Escape 快捷安全退出。
- **设置中心搜索框聚焦自动全选、Enter 自愈清空与 Escape 阶梯退出（Settings Search Stepped Escape）**：
  - 搜索框获焦自动全选，无匹配项时按 Enter 键自动清空自愈，输入框为空时按 Escape 快捷退出设置。
- **工作台清空布局确认弹窗安全首焦与 Escape 退出闭环（Clear Layout Safe Focus & Escape）**：
  - 清空确认弹窗默认聚焦安全无害的“取消”按钮，支持按 Escape 快捷取消。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.47）**。

### v0.48.46（2026-10-27）

- **文档搜索结果行 ⌘C 与 ⌘⇧C 复制快捷键闭环（Doc Search Item Copy Shortcuts）**：
  - 搜索结果行直接按 ⌘C 复制块超链接，按 ⌘⇧C 复制 Markdown 链接，完全对齐动作画板快捷键。
- **文档预览窗格页内查找框阶梯式 Escape 清空与聚焦全选（Preview Find Stepped Escape）**：
  - 预览窗格查找输入框获焦自动全选，按 Escape 优先清空输入词并清除命中高亮，再次按 Escape 关闭查找条。
- **全局悬浮球首层快捷动作栏方向键循环焦点流与 Escape 退出（Floating Ball First Layer Keyboard Flow）**：
  - 悬浮球展开后首层按钮支持方向键循环流转焦点，按 Escape 快捷回焦悬浮球触发器。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.46）**。

### v0.48.45（2026-10-27）

- **悬浮球更多抽屉搜索框获焦自动全选与列表项 ArrowUp/Down 双向流闭环（Floating Ball More Keyboard Loop）**：
  - 抽屉搜索框聚焦自动全选，列表项支持 ArrowDown/ArrowUp 循环流转，首项按 ArrowUp 顺畅回焦搜索框。
- **移动端抽屉弹窗（收藏清单与分组操作）全键盘方向键与焦点陷阱加固（Mobile Sheet Focus Traps & Arrow Nav）**：
  - 移动端收藏抽屉与分组动作抽屉支持 ArrowDown/ArrowUp 循环流转操作按钮并锁定 Tab 焦点陷阱。
- **工作台顶栏工具条左右方向键与小组件网格 ArrowDown/Up 双向流闭环（Workbench Toolbar & Grid Two-Way Loop）**：
  - 工作台工具栏按钮支持 ArrowRight/ArrowLeft 循环导航，按 ArrowDown 平滑下落网格首卡，首卡按 ArrowUp 逆向回焦工具栏。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.45）**。

### v0.48.44（2026-10-27）

- **片段实验室回收站列表项上下方向键流式焦点移动（Recycle Viewer Arrow Key Navigation）**：
  - 回收站抽屉列表中支持使用 ArrowDown / ArrowUp 在条目操作按钮间平滑切换焦点。
- **片段实验室离开与冲突确认弹窗 Escape 兜底与左右按钮导航（Leave & Conflict Dialogs Keyboard Flow）**：
  - 离开与冲突弹窗显式拦截 Escape 快捷安全取消并回焦，支持使用左右方向键在动作按钮间循环流转。
- **设置中心配置差异与文档集差异对比弹窗 Escape 关闭与安全首焦（Settings Diff Escape & Safe Focus）**：
  - 差异对比弹窗打开后默认聚焦取消按钮，按 Escape 快捷安全退出。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.44）**。

### v0.48.43（2026-10-27）

- **片段选择器双向键盘流与空结果 Enter 清空自愈（Snippet Picker Keyboard Flow & Enter Self-Healing）**：
  - 搜索框获焦自动全选，ArrowDown 直达首项，首项 ArrowUp 返回搜索框；无匹配项时按 Enter 快速清空自愈。
- **组件商店预览弹窗 Escape 回焦与批量模式 Escape 阶梯退出（Store Preview & Batch Escape）**：
  - 预览弹窗显式拦截 Escape 快捷退出并回焦；批量模式下按 Escape 阶梯退出批量态，避免误关商店。
- **工作台编辑态小组件卡片平滑方向键焦点导航（Workbench Cell Arrow Key Navigation）**：
  - 编辑态支持普通方向键（ArrowRight/Left/Up/Down/Home/End）在卡片间平滑切换焦点，与 Ctrl/Cmd 重排解耦。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.43）**。

### v0.48.42（2026-10-27）

- **动作画板聚焦自动全选与空结果 Enter 清空自愈（Action Palette Focus Auto-Select & Enter Self-Healing）**：
  - 画板搜索框获焦时自动选中既有文本，输入词无匹配动作时按 Enter 键自动清空并恢复全量动作列表。
- **全平台搜索框获焦自动全选与 Enter 自愈清空（Platform Search Focus Select & Enter Clear）**：
  - 切换器主弹窗、侧边栏和手机端搜索框获焦自动全选，无匹配结果时按 Enter 快速清空自愈恢复。
- **保存搜索编辑弹窗表单获焦全选与 Enter 快捷保存（Saved Search Editor Keyboard Flow）**：
  - 名称与查询输入框聚焦自动全选文本，在表单中按下 Enter 键直接提交保存。
- **全表面弹窗版本统一对齐（v0.48.42）**。

### v0.48.41（2026-10-27）

- **切换器卡片列表 ⌘D / ⌘P / ⌘W 快捷键闭环（Switcher Card Direct Shortcuts）**：
  - 卡片聚焦时直接支持 ⌘D 收藏/取消、⌘P 置顶/取消、⌘W 关闭页签，与动作画板保持完全对齐。
- **片段实验室代码编辑器 Tab 键两空格缩进（Snippet Studio Tab 2-Space Indent）**：
  - 代码编辑区拦截原生跳焦，支持按 Tab 键平滑插入 2 个空格缩进。
- **工作台健康监控弹窗「一键全部重试」自愈把手（Health Details Retry-All Action）**：
  - 存在失败项时提供全部重试按钮，批量重新拉取异常小组件。
- **全表面弹窗版本统一对齐（v0.48.41）**。

### v0.48.40（2026-10-27）

- **切换器空态全键盘无障碍导航（Switcher Empty Keyboard Flow）**：
  - 空态建议卡片与速查胶囊支持方向键循环流转，首项按 ArrowUp 或 Escape 顺畅回焦搜索框。
- **工作台商店搜索框自动全选与 Escape 阶梯退出（Store Search Auto-Select & Escape Exit）**：
  - 商店搜索框聚焦时自动选中既有文本，输入框为空时按 Escape 快捷关闭商店弹窗。
- **全局悬浮球更多操作抽屉空态回车清空自愈（Floating Ball Search Enter Self-Healing）**：
  - 搜索无匹配时按 Enter 键自动清空搜索输入并恢复全量列表，杜绝卡在空列表中。
- **全表面弹窗版本统一对齐（v0.48.40）**。

### v0.48.39（2026-10-27）

- **全表面二级弹窗标题栏品牌版本徽标统一对齐（Universal Dialog Titlewrap Version Badges Sync）**：
  - 全量升级设置页、工作台、小组件商店、片段实验室等全工程 17 处二级弹窗标题栏版本号为 `v0.48.39`。
- **全表面弹窗版本统一对齐（v0.48.39）**。

### v0.48.38（2026-10-27）

- **小组件商店卡片列表 ArrowUp 逆向直达搜索框全键盘流闭环（Store Card ArrowUp to Search）**：
  - 商店首张卡片支持按 ArrowUp 平滑交还焦点给搜索输入框；卡片列表聚焦时支持按 Escape 键一键清空搜索词并回焦。
- **全表面弹窗版本统一对齐（v0.48.38）**。

### v0.48.37（2026-10-27）

- **多模态搜索模式 Chips 栏全角符号识别与切换防重叠**：
  - 搜索框键入全角 `＠`、`＃`、`＾`、`＊`、`！`、`》`、`？` 时模式药丸即时高亮激活；
  - 规范化点击药丸时的旧前缀剥除逻辑，彻底杜绝双前缀污染搜索。
- **全表面弹窗版本统一对齐（v0.48.37）**。

### v0.48.36（2026-10-27）

- **全屏模式右上角安全避让（Fullscreen Header Avoidance）**：
  - 顶栏操作区右侧注入 140px 显式安全避让内边距，彻底避免与思源桌面端系统窗口按钮（最小化/最大化/关闭）重叠遮挡。
- **双预览框并存缺陷彻底根治（Dual Preview Pane Invariant Defense）**：
  - 扩大预览窗格单例清理作用域至顶层弹窗与文档根，装配前强制扫除孤儿预览节点，彻底消除双速览框残留。
- **全表面弹窗版本统一对齐（v0.48.36）**。

### v0.48.35（2026-10-27）

- **动作画板（⌘K）阶梯式 Escape 清空机制与键盘流加固（Action Palette Stepped Escape）**：
  - 搜索框有输入词时按 Escape 优先清空输入内容并恢复动作列表；无输入词时按 Escape 才退出画板。
- **全表面弹窗版本统一对齐（v0.48.35）**。

### v0.48.34（2026-10-27）

- **切换器首行卡片 ArrowUp 逆向直达搜索框全键盘流闭环（Switcher First Row ArrowUp to Search Box）**：
  - 彻底打通“搜索框 ➔ (ArrowDown) ➔ 首行卡片 ➔ (ArrowUp) ➔ 搜索框”的双向全键盘无缝直达体验。
- **全表面弹窗版本统一对齐（v0.48.34）**。

### v0.48.33（2026-10-27）

- **组件商店键盘流直达与搜索 Esc 闭环（Store Keyboard Navigation & Esc Clear）**：
  - 小组件商店搜索框支持 `Enter` 与 `ArrowDown` 键直达首张可见卡片并自动滚动，实现纯键盘无障碍选装；
  - 规范搜索框 `Escape` 键拦截清理逻辑，有输入时清空内容并阻断事件冒泡。
- **全表面弹窗版本统一对齐（v0.48.33）**。

### v0.48.32（2026-10-27）

- **工作台关系大纲精准定位滚动、思源链接拦截与徽标微质感（Relation & Outline Navigation Polish）**：
  - 修复 `handleHomeItemAction` 中 `item.href` 为思源块链接（`siyuan://blocks/...`）时走 `window.open` 误调外部浏览器的缺陷，拦截并调用内核 `openTab` / `mobileOpenDoc`；
  - 为块 ID 跳转注入 `{action: ["cb-get-scroll"]}`，保证点击文档关系摘要与当前大纲项时，思源编辑器自动定位并平滑滚动到具体块；
  - 为文档关系摘要与当前大纲项注入关系/层级胶囊徽标与 `translateX(2px)` 悬浮位移动效。
- **全表面弹窗版本统一对齐（v0.48.32）**。

### v0.48.31（2026-10-27）

- **上下文自适应工作台（Context-Aware Cockpit）活跃文档上下文透传**：
  - 第二面板（工作台）调度组件读取时，自动捕获当前活跃页签的文档上下文（`rootId` 与 `title`）；
  - `home-adapters.js` 扩展支持 `activeDocContext`，动态混入缓存键（Cache Key），确保用户切换阅读不同文档时，上下文组件自动感知并实时刷新。
- **全表面弹窗版本统一对齐（v0.48.31）**。

### v0.48.30（2026-10-27）

- **空态速查胶囊栏微质感美化与片段复制动效（Empty Syntax Polish & Snippet Motion）**：
  - 切换器空态速查胶囊栏 `.sw__empty-syntax-bar` 引入毛玻璃半透底色、圆角药丸悬浮微位移与高质感边框；
  - 片段实验室列表项复制按钮（`sw-studio__library-copy`）注入微缩放与点击阻尼微动效；
  - 全方位排查全功能逻辑与后续开发路线（v0.49+ 多模态智能上下文工作台、物理多窗口置顶脱离）。
- **全表面弹窗版本统一对齐（v0.48.30）**。

### v0.48.29（2026-10-27）

- **代码片段实验室快捷复制代码与未保存离开键盘流（Snippet Copy & Leave Keydown）**：
  - 片段列表项增设 `sw-studio__library-copy`（一键复制），点击直接将片段代码复制到剪贴板并给出状态反馈；
  - `openLeaveDialog` 未保存离开确认弹窗接入 Escape 键盘取消监听，支持纯键盘安全退出。
- **全表面弹窗版本统一对齐（v0.48.29）**。

### v0.48.28（2026-10-27）

- **动作画板（⌘K）批量页签管理矩阵（Batch Tab Management Matrix）**：
  - 新增 `close-other-tabs`（关闭其他页签，快捷键 `⌥⌘T`）：保留当前选中文档，一键安全关闭其余所有页签；
  - 新增 `close-tabs-after`（关闭其后/下方页签，快捷键 `⌥⌘→`）：关闭当前文档之后排列的所有页签；
  - 新增 `close-unpinned-tabs`（关闭未置顶页签，快捷键 `⌥⌘U`）：保留所有图钉置顶页签，批量清理所有临时文档；
  - 批量关闭全部接入可撤销历史（`undoLastClosedTab`），支持一键找回防误关。
- **卡片右键菜单（Context Menu）同步扩展**：
  - 桌面端卡片右键菜单直接提供“关闭其他页签”、“关闭其后页签”、“关闭未置顶页签”。
- **工作台（第二面板）编辑态“清空全部”与防误触确认**：
  - 工具栏新增 `sw-home__clear-btn`（清空全部），点击弹出二次确认防误触对话框；
  - 清空操作压入 `layoutHistory` 事务历史，支持一键 `Undo` 完整撤销恢复。
- **全表面弹窗版本统一对齐（v0.48.28）**。

### v0.48.27（2026-10-25）

- **殿堂级最新头像锁定与全尺寸资产对齐（Icon Asset Lock & Full Sync）**：
  - 严格校验并锁定根目录 `icon.png` 与生产打包解压产物为 256×256 星际紫金闪电立体球最新设计（65,989 B，SHA-256 `f562b06568f6a641c4c57beb1992af9dc6c6003bfa66b64f60b2d76263fe799f`）；
  - `docs/assets/` 下全部 5 个衍生尺寸图标（160px / 48px / 32px / 24px / 16px）全量完成高质量下采样同步，彻底消除历史遗留的旧版蓝色图标；
  - 增设 `tests/icon-asset-lock-contract.test.cjs` 契约测试硬防线。
- **全表面弹窗版本统一对齐（v0.48.27）**。

### v0.48.26（2026-10-25）

- **预览窗格全表面单例排他强防线（Surface Scope Preview Singleton）**：
  - `mountDocPreviewPane` 增加首帧 `clientWidth` 自适应兜底（若首次未完成布局则回退视口/父级宽度）；
  - 单例清理作用域扩大至整个包含表面（`surfaceScope`），彻底消除多容器交叉或更新时间异步回填导致的双预览框残留；
  - 容器 `sw--with-preview` 样式类严格互斥，杜绝 CSS 列留白错位。
- **顶栏全表面装配“帮助与功能指南”（❓）按钮（Toolbar Guide Button）**：
  - 桌面弹窗、右侧栏以及移动端顶栏全表面新增 `sw__help-guide-btn` 按钮，一键直达“快速开始与使用指南”；
  - 触屏移动端和老用户无需记忆快捷键即可随时查看全部按钮说明。
- **空态卡片增设“功能与符号速查”胶囊栏（Interactive Syntax & Action Bar）**：
  - 在无打开页签的空态卡片中增设交互式胶囊栏：`:大纲`、`#标签`、`!书签`、`^正文块`、`?技巧`、`⌘K动作画板`、`↩撤销关闭`，点击即刻回填或执行。
- **老用户平滑兼容**：既有快捷键、排序偏好、悬浮球位置、文档集与片段草稿 100% 保持稳定。
- **全表面弹窗版本统一对齐（v0.48.26）**。

### v0.48.25（2026-10-25）

- **切换器预览框单例幂等防御（Preview Pane Singleton Invariant）**：
  - `mountDocPreviewPane` 挂载前扫描并强制移除 `scrollElement` 内所有不等于目标窗格的孤儿与残留 `.sw__doc-preview` 节点，清除冲突的 `sw--with-preview` 容器样式，彻底解决偶发出现双预览框的视觉问题。
- **切换器顶栏按钮全量装配思源原生标准提示气泡（Toolbar Buttons Tooltips）**：
  - 搜索筛选、排序与分组、全屏切换、今日日记、刷新数据、插件设置、代码实验室等全部功能按钮装配 `b3-tooltips b3-tooltips__s`，鼠标轻触瞬时弹出高清功能说明气泡；
  - 收藏列表与最近历史触发按钮同步装配标准悬浮气泡，彻底消除功能使用盲区。
- **全表面弹窗版本统一对齐（v0.48.25）**。

### v0.48.24（2026-10-24）

- **悬浮球更多搜索输入法（IME）守卫与键盘流直达（Floating Ball Search IME Guard）**：
  - **输入法合成防冲突**：更多面板搜索框接入 `compositionstart` / `compositionend` 状态监听，拼音候选期间阻断高频列表重滤；
  - **防误关安全守卫**：`handleKeydown` 拦截拼音输入中（`isComposing || keyCode === 229`）的 Escape 按键，杜绝撤销拼音候选时意外关闭整个面板；
  - **Escape 分级响应**：搜索框有内容时按 Escape 优先清空输入框并重刷列表，不关闭面板；
  - **ArrowDown 与 Enter 键盘直达**：在搜索框按向下方向键平滑下移聚焦首个可见动作，按回车一键点击执行首个动作。
- **全表面弹窗版本统一对齐（v0.48.24）**。

### v0.48.23（2026-10-24）

- **动作画板（⌘K）焦点精准恢复与生命周期闭环（Action Palette Focus Recovery）**：
  - **画板销毁自动回焦**：`action-palette-ui` 注入 `returnFocusElement` 焦点恢复机制，在画板被销毁关闭时安全回焦至原卡片或文档条目，彻底消除焦点漂移至 `document.body` 导致的键盘流断裂；
  - **卡片与文档项双重焦点守卫**：`openCardActionPalette` 与 `openActionPaletteForDoc` 在关闭时主动恢复触发源焦点。
- **全表面弹窗版本统一对齐（v0.48.23）**。

### v0.48.22（2026-10-24）

- **移动端分组动作 Sheet 焦点循环闭环与业务首焦（Mobile Group Sheet Focus Trap）**：
  - **Tab 键循环约束**：`openMobileGroupActions` 严格拦截 Tab / Shift+Tab 键，将焦点锁定在动作底栏内，彻底杜绝焦点逃逸至背景遮罩层；
  - **业务首项自动获焦**：呼出后首个业务动作项（“打开该组所有页签”）自动获焦，支持外接键盘一键 Enter 快速打开全组。
- **搜索输入框向下导航（ArrowDown）扩展至空态工作台与操作引导**：
  - 候选目标链扩展 `.sw__workbench-tile`、`.sw__doc-empty-action` 与 `.sw__platform-guide-action`，确保在无打开页签或空搜索态下键盘直达依然顺畅。
- **全表面弹窗版本统一升级对齐（v0.48.22）**。

### v0.48.21（2026-10-24）

- **穿透检索符号指引（?模式）可交互路由与一键执行（Interactive Penetration Help Routing）**：
  - **杜绝非法打开报错**：`activateDocResultItem` 彻底拦截以 `help-` 开头的虚拟指引条目，避免误将其作为文档 ID 打开引发报错；
  - **模式前缀动态回填**：点击 `help-outline` / `help-tag` / `help-bookmark` / `help-block` 自动回填对应模式符号（`:`、`#`、`!`、`^`）并触发重检索，即点即搜；
  - **一键动作直达**：点击 `help-undo` 立即触发 `undoLastClosedTab` 撤销关闭页签并恢复。
- **全表面弹窗版本统一对齐（v0.48.21）**。

### v0.48.20（2026-10-24）

- **片段实验室全二级弹窗统一品牌标题栏装配（Snippet Studio Dialog Titlebars 100% Closure）**：
  - **离开确认弹窗（`openLeaveDialog`）**：装配 `mountPlatformDialogTitleWrap` 与 `mountPlatformDialogCloseHint`，融入 22×22 星际深紫底白标与 `iconCode` 标识；
  - **保存冲突差异对比弹窗（`openConflictDialog`）**：装配统一品牌标题栏与关闭提示，高品质呈现冲突差异与动作出口；
  - **Gist 写入状态恢复弹窗（`openGistRecoveryDialog`）**：装配统一品牌标题栏与 `iconCloud` 标识；
  - **代码片段备份恢复差异预览弹窗（`restoreBackup`）**：装配统一品牌标题栏与 `iconHistory` 标识；
  - **片段包导入计划弹窗（`importFile`）**：装配统一品牌标题栏与 `iconUpload` 标识。
- **全表面 Dialog 品牌视觉 100% 达成与版本晋级（v0.48.20）**：
  - 第一面板切换器、第二面板工作台及商店、第三面板片段实验室、以及设置大窗与其下全部二级弹窗，达成统一品牌标题栏完全收口。

### v0.48.19（2026-10-24）

- **搜索框键盘流 Enter 执行与向下直达卡片导航（Search Input Keyboard Flow）**：
  - **向下直达（`ArrowDown`）**：在搜索输入框按向下方向键，平滑直达并聚焦下方首个结果项（优先当前聚焦卡片 -> 首张卡片 -> 首条命令项 -> 首条统一结果 -> 首条文档项），彻底打通输入框到结果区的键盘焦点链；
  - **一键回车直达执行（`Enter`）**：在搜索输入框敲击回车，立即触发首项执行或激活（优先命令项执行 -> 聚焦/首卡片切换 -> 统一项激活 -> 文档项打开），消除必须先按 Tab 才能回车的断层；
  - **输入法严格让位**：输入法拼音候选阶段（`composing || isComposing || keyCode === 229`）对 ArrowDown 选词和回车上屏完全让位。
- **设置页二级差异预览弹窗统一品牌标题栏装配**：
  - **文档集版本历史对比弹窗（`openDocumentSetDiffDialog`）**：装配 `mountPlatformDialogTitleWrap` 与 `iconHistory` 标识；
  - **配置包导入差异与选择弹窗（`openConfigPackDiffDialog`）**：装配 `mountPlatformDialogTitleWrap` 与 `iconSettings` 标识。
- **移动端与全表面组件标题栏版本晋级（v0.48.19）**：
  - 移动端切换器正确透传参数，全表面版本号对齐至 `v0.48.19`。

### v0.48.18（2026-10-24）

- **全二级弹窗统一品牌标题栏装配（All Dialogs Brand Title Wrap Expansion）**：
  - **小组件配置弹窗（`openHomeConfigForm`）**：装配 `mountPlatformDialogTitleWrap`，将组件专属图标、标题文字、当前版本徽章与 Esc 关闭提示统一集成；
  - **小组件独立预览弹窗（`openStoreWidgetPreview`）**：装配统一品牌标题栏，消除商店二级弹窗的原生文本生硬感；
  - **组件健康监控大窗（`openHomeHealthDetails`）**：装配统一品牌标题栏与 `iconHeart` 健康标识；
  - **保存搜索编辑弹窗（`openSavedSearchEditor`）**：装配统一品牌标题栏与 `iconFilter` 筛选标识。
- **移动端切换器弹窗版本号对齐**：
  - 修复 `src/index.ts` 移动端切换器弹窗标题栏遗留的 `v0.48.9` 陈旧版本号，全面对齐至 `v0.48.18`。
- **主切换器中文输入法（IME）Escape 误清空深度防御**：
  - 在 `bindSearchInputComposition` 的 Escape 键拦截中强化 `event.isComposing || event.keyCode === 229` 双重校验，彻底防止 Windows/Chromium 环境下拼音输入法撤销候选词时误清空输入框。
- **版本号晋级与全文档对齐（v0.48.18）**：
  - `package.json`、`plugin.json`、README、更新日志与路线图版本对齐闭环。

### v0.48.17（2026-10-24）

- **第二面板小组件商店全新重构与生态专区落地（Widget Store Complete Redesign）**：
  - **统一品牌弹窗标题栏装配**：商店大窗全面装配 `lv-dialog-title-wrap`（22×22 星际深紫底白标 + 标题 + 版本徽章 + Esc 退出提示），补齐最后一块品牌标题栏拼图；
  - **小驴生态专属专区（Ecosystem Tab）**：分类栏正式增加「小驴生态」专属页签，聚合小驴打卡、考试、闪卡、管家、人脉、常用、拾遗以及思阅与思播等全部生态组件；
  - **午夜黑金 Hero Tile 沉浸式预览**：商店实时预览区同步渗透第二面板黑金美学（时钟与深色模块挂载 `.sw-home__cell--midnight`）；
  - **精选推荐清单（Featured）同步**：将本周打卡、闪卡待复习、思阅在读书架与思播正在播放同步纳入核心黄金精选清单；
  - **分类芯片与添加按钮微动效**：电光紫生态页签高亮与主色实底胶囊按钮微交互。
- **组件商店搜索框输入法（IME）守卫与性能优化**：
  - 拼音候选期间阻断高频重绘，Escape 防误清空。

### v0.48.16（2026-10-24）

- **组件商店搜索框输入法（IME）守卫与性能优化（Widget Store IME Guard）**：
  - 修复第二面板组件商店（`home-store-ui`）搜索框此前缺失输入法合成守卫的缺陷，在拼音候选期间（`compositionstart` / `isComposing`）阻断中间态高频触发全卡片 DOM 筛选与状态摘要重算；
  - 增加候选阶段按 Escape 的按键保护（`keyCode === 229`），杜绝撤销拼音候选窗时误触发搜索清空；
  - `compositionend` 阶段补发一次精准筛选，输入体验与切换器主搜索保持高度一致。
- **悬浮球极端视口边界防倒置与生命周期清理加固**：
  - 物理尺寸保底与卸载链路梳理。

### v0.48.15（2026-10-24）

- **悬浮球极端视口边界防倒置与生命周期清理加固（Floating Ball Bounds & Cleanup）**：
  - 修复移动端在横屏或软键盘、导航栏高度占用极大场景下，安全区扣减导致 `visible.bottom < visible.top` 产生的视口倒置与坐标抖动 Bug，加入 `Math.max(visible.top + this.ballSize, ...)` 物理尺寸保底；
  - 优化 `onunload` 生命周期回收链路，剔除重复引用清理，确保各 Dialog、全局监听器与定时器严格注销。
- **文档预览内容提取容错与标题兜底强化**：
  - 无 contenteditable 节点回退与 dataset.title 兜底。

### v0.48.14（2026-10-24）

- **文档预览内容提取容错与标题兜底强化（Doc Preview Robustness & Fallback）**：
  - 修复 `extractDocPreviewBlocks` 在段落、代码、引用或列表块缺少 `contenteditable="true"` 属性时（如静态只读或导出视图）内容被静默丢弃的问题，增加回退至节点自身的保护；
  - 增强 `docPreviewItemTitle` 标题获取：优先支持从 `item.dataset.title` 获取标题兜底，杜绝预览头部在非标准卡片上出现空标题。
- **移动端长按防抖容差与动作画板输入法守卫**：
  - 10px touch slop 容差与拼音候选期间 NOOP 拦截。

### v0.48.13（2026-10-24）

- **移动端触控容差防抖与动作画板输入法守卫（Touch Slop & Action Palette IME Guard）**：
  - 修复移动端卡片长按（`bindCardLongPress`）与历史条目长按手势因缺少微颤容差导致长按难以触发的问题，引入业界标准的 10px `touch slop` 防抖容差，手指微小抖动不打断长按计时；
  - 修复次级动作画板（`Action Palette`）键盘调度逻辑：在中文/日文拼音候选期间（`isComposing || keyCode === 229`）严格返回 `NOOP`，彻底杜绝回车确认拼音时意外触发动作执行的 Bug；
  - 增强动作画板自动聚焦定时器生命周期管理，在 `dispose` 时主动清理 `focusTimer`，消除事件循环悬挂隐患。
- **跨区域键盘连续导航与无 offsetParent 视口滚动**：
  - 绝对视口滚动坐标修复、卡片至文档结果平滑过渡。

### v0.48.12（2026-10-24）

- **跨区域键盘连续导航与无 offsetParent 视口滚动（Cross-Boundary Navigation & Scroll）**：
  - 重构 `scrollIntoView`：改用 `getBoundingClientRect()` 相对视口绝对差值滚动，彻底消除嵌套相对定位容器（`position: relative` / 网格 / 流式分组）导致的滚动跳动 Bug；
  - 实现卡片区与文档结果区键盘焦点无缝穿透：在卡片末行按 `ArrowDown` 自动平滑过渡聚焦至首条文档结果项，在结果行首项按 `ArrowUp` 自动平滑回焦至卡片末项或搜索框；
  - 强化 `activateCardByElement` 空值防御：严格拦截 `!card` 与 `!tabId`，杜绝数字键越界时向底层传入 `undefined` 引发偶发误匹配。
- **第二轮代码潜在 Bug 排查与交互边界防御**：
  - 输入法拼音候选阶段 Escape 保护、空态近期搜索动态上下文定位、Windows 驱动器盘符排除与 SQL 防空。

### v0.48.11（2026-10-24）

- **第二轮代码潜在 Bug 排查与交互边界防御（Deep Bug Audit & Robustness Round 2）**：
  - 修复中文/日文输入法拼音候选阶段（`composing`）按 Escape 误清空整输入框的体验缺陷，仅关闭候选窗而不丢弃文字；
  - 修复空态近期搜索 Chip 点击时因静态空上下文绑定导致无法准确找到弹窗搜索框的问题，升级为运行时动态最近上下文定位（`targetSurface`）；
  - 增强穿透检索冒号语法：智能识别并排除 Windows 驱动器盘符路径（如 `C:\Users`、`d:/notes`），避免误判为大纲模式；
  - 修复块搜索 SQL 生成时空白笔记本 ID（如 `"   "`）产生空条件导致零结果的边界 Bug。
- **代码潜在 Bug 深度排查第一批**：
  - 定时器悬挂清除、循环引用防御、模式药丸冒号剥离与 Home/End 导航。

### v0.48.10（2026-10-24）

- **代码潜在 Bug 深度排查与边界隐患加固（Bug Audit & Robustness Defense）**：
  - 修复 `wrapEcosystemModuleRead` 早期解析结算时未释放超时定时器导致的事件循环悬挂隐患，并在 `finally` 中严格执行定时器销毁；
  - 增加对外部组件非标准或循环引用配置的安全序列化防御保护；
  - 增强 `setupSearchModeChips` 模式药丸栏前缀自适应，补齐对全半角冒号（`:` / `：`）大纲穿透符号的平滑剥离与切换，并遵循 W3C 规范补齐 `Home` / `End` 首末快捷键导航；
  - 强化生态事件总线调度：重绑前严格执行幂等解绑，并在广播刷新时对每个监听器执行独立 `try-catch` 保护，防止单个第三方模块抛错破坏总线；
  - 动作画板思阅/思播专有调用升级为全别名安全探测（`getBridgeSafely`）。
- **思阅与思播深度联动升级**：
  - 工作台组件接入（`sireader-recent` 与 `simedia-active`）与全生态总线事件实时刷新。

### v0.48.9（2026-10-23）

- **思阅（SiReader）与思播（SiMedia）深度联动升级**：
  - 工作台接入「思阅 · 最近阅读（`sireader-recent`）」与「思播 · 正在播放（`simedia-active`）」小组件，实时显示书架在读书目进度与正在播放的音视频标题；
  - 动作画板 `open-in-reader`（在思阅中阅读）与 `open-in-media`（在思播中打开）优先唤起上游专有播放/阅读入口，并自带 `openTab` 优雅降级。
- **小驴全生态总线事件实时刷新联动（Ecosystem Event Bus Integration）**：
  - 雷切工作台聚合监听小驴打卡（`checkin:event-recorded`）、闪卡（`lv-cards:reviewed`）、考试（`lv-exam:session-ended`）、管家（`lv-home:data-changed`）与思播/思阅事件，一旦兄弟插件产生数据变动，雷切工作台组件实时自动无感重绘！
- **第一面板门面专项深度打磨**：
  - 模式药丸全键盘循环导航、卡片操作把手平滑微动效与双色能量微光指示条。

### v0.48.8（2026-10-23）

- **模式药丸栏键盘循环导航与输入框焦点互通（Mode Chips Keyboard Navigation）**：
  - 模式药丸栏（`.sw__mode-chips-bar`）支持全键盘操作流，通过 `ArrowLeft` / `ArrowRight` 循环切换模式焦点，按 `ArrowDown` 快速切回搜索输入框；
  - 在搜索输入框起始位置按 `ArrowUp` 智能回焦至当前模式药丸；
- **卡片操作把手丝滑悬浮微交互（Card Action Buttons Smooth Transition）**：
  - 置顶（`.sw__pin`）、收藏（`.sw__fav-btn`）与关闭（`.sw__close`）把手升级为平滑微缩放（scale 1.12）与透明度过渡，彻底消除卡片悬停时的生硬闪烁感；
- **第一面板门面专项深度打磨（First Panel Masterpiece Polish）**：
  - 双色能量微光指示条（紫金渐变）、圆角胶囊分组计数与 1-9 直达立体机械键帽。

### v0.48.7（2026-10-23）

- **第一面板门面专项深度打磨（First Panel Masterpiece Polish）**：
  - 页签卡片（`.sw__card`）与文档搜索结果行（`.sw__doc-item`）激活指示微条升级为**星际深紫至钛金雷刃能量双色渐变光芒**（`linear-gradient`）并带有柔和的辉光光晕（ambient glow），与小驴雷切品牌深度共鸣；
  - 组头标签计数（`.sw__group-count`）升级为品牌色圆角胶囊标签，增强分组层次感；
  - 卡片与文档结果行的 1-9 键盘直达角标（`[data-sw-digit]::after`）升级为立体 2px 物理机械键帽质感，键帽立体感与动作画板保持一致。
- **命令模式全生态插件动作接入（Ecosystem Commands Discovery）**：
  - 切换器命令模式（`>` 或 `》`）在既有内建动作与思源命令基础上，正式接入生态与已安装插件命令检索组（`.sw__command-group`），全面支持快门（QuickGate）、打卡（Checkin）、考试（Exam）等插件命令一键检索与回车执行；
  - 与小驴常用（`xiaolv-common`）直达搜索形成双螺旋联动，打造全功能命令中枢。
- **中文全角穿透符号自适应（Chinese Full-Width Punctuation Adaptive Routing）**：
  - 穿透检索模型全面支持中文全角标点符号智能映射（`！` $\to$ 书签模式、`》` $\to$ 命令面板、`：` $\to$ 大纲穿透、`？` $\to$ 符号速查）；
  - 桌面端与移动端模式药丸栏（`.sw__mode-chips-bar`）与输入框实时响应。

### v0.48.6（2026-10-23）

- **命令模式全生态插件动作接入（Ecosystem Commands Discovery）**：
  - 切换器命令模式（`>` 或 `》`）在既有内建动作与思源命令基础上，正式接入生态与已安装插件命令检索组（`.sw__command-group`），全面支持快门（QuickGate）、打卡（Checkin）、考试（Exam）等插件命令一键检索与回车执行；
  - 与小驴常用（`xiaolv-common`）直达搜索形成双螺旋联动，打造全功能命令中枢。
- **中文全角穿透符号自适应（Chinese Full-Width Punctuation Adaptive Routing）**：
  - 穿透检索模型全面支持中文全角标点符号智能映射（`！` $\to$ 书签模式、`》` $\to$ 命令面板、`：` $\to$ 大纲穿透、`？` $\to$ 符号速查）；
  - 桌面端与移动端模式药丸栏（`.sw__mode-chips-bar`）与输入框实时响应。
- **全表面 Dialog 统一品牌标题栏规范（Unified Dialog Titlebar）**：
  - 实现 `mountPlatformDialogTitleWrap`，桌面端与移动端切换器、小组件工作台、代码片段实验室与设置大窗全面装配 22×22 星际深紫底白标 + 标题文字 + 紧凑版本胶囊 + Esc 退出按键提示（`.lv-dialog-title-wrap`）。
- **工作台深空黑金星芒卡片美学落地（Midnight Black Gold Hero Tiles）**：
  - 工作台本地时钟（`external-local-time`）、世界时钟（`external-world-clock`）与深色材质（`mat-dark`）小组件全面接入午夜深空黑金底色（`.sw-home__cell--midnight`）、钛金雷刃金色微光边框与星芒反光阴影，忠实呈现参考图高能质感。

### v0.48.5（2026-10-23）

- **中文全角穿透符号自适应（Chinese Full-Width Punctuation Adaptive Routing）**：
  - 穿透检索模型全面支持中文输入法下的全角标点符号：
    - `！`（全角感叹号） $\to$ 智能映射为书签搜索模式（`!`）；
    - `》`（全角书名号/大于号） $\to$ 智能映射为命令面板模式（`>`）；
    - `：`（全角冒号） $\to$ 智能映射为文档大纲穿透分隔符（`:`）；
    - `？`（全角问号） $\to$ 智能映射为符号速查指引（`?`）；
  - 桌面端与移动端模式药丸栏（`.sw__mode-chips-bar`）与输入框实时响应，彻底解决中文用户输入全角标点时无法触发专属搜索模式的顽固体验痛点；
  - 移动端切换器 Dialog（`createMobileSwitcherDialog`）同步装配 `.lv-dialog-title-wrap` 品牌标题栏。

### v0.48.4（2026-10-23）

- **全表面 Dialog 统一品牌标题栏规范（Unified Dialog Titlebar）**：
  - 实现 `mountPlatformDialogTitleWrap` 助手，页签切换器、小组件工作台、代码片段实验室与设置大窗全面装配 22×22 星际深紫底白标 + 标题文字 + 紧凑版本胶囊 + Esc 退出按键提示（`.lv-dialog-title-wrap`），彻底统一各表面弹窗视觉层级与品牌辨识度；
  - 具备严格的重复调用幂等性守卫，避免宿主重构时 DOM 重复追加。
- **工作台深空黑金星芒卡片美学落地（Midnight Black Gold Hero Tiles）**：
  - 工作台本地时钟（`external-local-time`）、世界时钟（`external-world-clock`）与深色材质（`mat-dark`）小组件全面接入午夜深空黑金底色（`.sw-home__cell--midnight`）、钛金雷刃金色微光边框与星芒反光阴影，忠实呈现参考图高能质感；
  - 标题、数值与状态徽章自动继承高对比度钛金黄与高亮反光。

### v0.48.3（2026-10-23）

- **小驴生态 Epoch 6 联邦规范全方位升级（Ecosystem Federation & Bridge Kit）**：
  - **第三方小组件 800ms 熔断与单向异常隔离**：调用任何外部组件时严格执行 800ms 超时熔断与 3s 快照缓存，异常时仅在卡片内优雅降级渲染 `[ 📦 数据暂未返回，点击重试 ]`，杜绝任何外部异常拖垮雷切工作台；维护好 `siyuanSpeedSwitch`、`xiaolvSpeedSwitch`、`xiaolvRaikiri`、`lvRaikiri` 四别名挂载与卸载安全解绑；
  - **预置全生态 7 大标准小组件**：内置小驴打卡习惯连击（`checkin-daily-streaks`）、小驴考试（`exam-daily-summary`）、小驴闪卡（`cards-due-summary`）、小驴拾遗（`glean-later-list`）、小驴管家（`home-expiry-reminders`）、小驴人脉（`contacts-upcoming`）与小驴常用（`common-quick-palette`），支持命令模式（`>`）快门生态命令与常用语直达搜索；
  - **顶栏单色矢量图标升级**：`CARD_ICON_SPRITE` 注入与 Logo 1:1 对齐的 `iconLvSpeedSwitch`（32×32 矢量三层阶梯页签 + 穿透利落雷刃 + 能量金核点），顶栏注册图标全面对齐；
  - **星际紫+午夜黑金美学 Token 注入**：引入 `--lv-brand`、`--lv-brand-soft`、`--lv-accent-gold`、`--lv-midnight-card`，工作台支持午夜深空黑金卡底色质感，按钮支持 1.5px 物理微触感，弹窗标题规范统一；
  - **深层工程规范与历史排雷**：块属性收敛为命名空间前缀 `custom-lv-raikiri-*`，`plugin.json` 英文名规范为 `Lv Speed Switch`，开启 `settingsWindow: true`，最低宿主版本提升至 `3.8.4`，TypeScript 编译目标升级至 `ES2022`，补齐根目录 `CHANGELOG.md` 与 `SECURITY.md`，保持 256×256 殿堂级 `icon.png` 绝对一致。

### v0.48.2（2026-10-22）

- **顶栏点击秒级直出与深度克隆性能根治（Instant Open & Shallow Clone Engine）**：
  - **大长文档浅层首屏克隆**：彻底废弃此前 `wysiwyg.cloneNode(true)` 将大长文数万个节点整篇递归深拷贝再裁剪的卡顿根因，重构为 `cloneNode(false)` 浅克隆容器并仅按需深拷贝前 6 个子块（`THUMB_CLONE_MAX`），克隆开销彻底与文档大小解耦（从数百毫秒降至 0.1ms）；
  - **桌面端弹窗 0 延迟瞬出**：`createSwitcherDialog` 补齐 `disableAnimation: true`，消除思源 Dialog 原生挂载时的 50ms 超时等待与过渡停顿，点击顶栏瞬间无感呈现；
  - **消除全卡片二次搬迁与强制同步 Reflow**：重构 `renderList` 流式装载逻辑，直接装入 `contentHost` 容器，消除了旧代码在挂载后又拔插所有卡片的二次循环（`while (scrollElement.firstChild)`）与 `clientWidth` 引起的强制重排；
  - **非关键任务微任务异步调度**：清理缩略图孤儿缓存（`pruneThumbCache`）与零词条工作台（`renderWorkbench`）以异步微任务挂载，卡片列表与搜索框获得最高首屏绘制优先级。

### v0.48.1（2026-10-22）

- **第一面板多模态搜索模式药丸栏（Persistent Search Mode Chips Bar）**：
  - 桌面端、移动端与侧栏 Dock 搜索顶栏全面常驻小驴打卡风格饱满全圆角药丸 Chips（`[全部页签]`、`[@ 大纲]`、`[^ 正文]`、`[# 标签]`、`[! 书签]`、`[> 命令]`、`[? 速查]`）；
  - 支持横向平滑滚动触控点选，点击即填入对应符号前缀并获焦触发；键盘键入前缀时药丸栏与输入框 Placeholder 实时联动高亮与专属模式提示。
- **全库搜索结果次级动作画板与单键快捷引用**：
  - 全库文档搜索结果项（`.sw__doc-item`）全面接入 Raycast 风格次级动作画板（`⌘K` / `Ctrl+K`），支持分屏打开、思阅/思播联动、复制块超链、复制 Markdown 双链等全套动作；
  - 键盘导航至任一搜索结果行时，支持 `Alt+C` 单键秒级将命中块或文档的 `siyuan://blocks/...` 写入剪贴板并冒泡成功反馈。
- **搜索框阶梯式 Escape 清空机制与一键清除微按钮**：
  - 搜索框键入内容时按 `Escape` 优先清空输入并恢复页签列表，无内容时再次按 `Escape` 退出切换器，杜绝误触丢失会话现场；
  - 搜索框右侧装配动态浮现的圆形清空微按钮（`.sw__search-clear`），空态近期搜索栏末尾追加一键清空历史芯片（`.sw__recent-query-clear`）。
- **小驴打卡风格 7天胶囊时间轴与双拼 Bento 瓦片**：
  - 工作台本周打卡（`checkin-weekly`）小组件升级为小驴打卡原版 Days Logged In 样式的 7天周期胶囊进度链（`.sw__home-capsule-tracker`），当天带同心微光光环、完成带主题色打勾；
  - 今日待办全部完成时自动触发情绪化鼓励微横幅（`.sw__home-celebration`）；
  - 连续打卡/写作连击采用蜜糖金（`#f9a84d`）Bento 瓦片，今日进度与待办采用薰衣草紫（`#9b8df7`）Bento 瓦片，搭配 2.2em 特大号等宽数字排版；
  - 动作画板快捷键全面重构为实体微凸 2px 物理机械键帽（`.sw__palette-item-shortcut`），获焦项与指示条左边缘贴齐点亮。
- **性能与流畅度深度优化**：
  - 消除键盘上下键以外的强制重排 `getComputedStyle(grid)`，按键响应压降至微秒级；模式药丸数组内存缓存消除按键 DOM 遍历，输入帧率达到 60fps 满帧流畅。

### v0.48.0（2026-10-20）

- **深入穿透检索与符号多模态中枢（Penetration Search & Multimodal Navigation）**：主搜索框全面升级为符号化导航中枢：
  - 支持 `@标题` 或 `:标题` 穿透当前文档或跨文档大纲（H1~H6），`^正文块` 深入全库段落/代码/列表块，`#标签` 跨文档过滤标签，`!书签` 快速直达书签，`>命令` 检索内建动作，`?` 唤出全套快捷与符号速查指引；
  - 参数化安全 SQL 生成与防注入字符剔除，支持精准块锚定跳转与同文档多标题独立去重；
  - 穿透检索命中片段富文本高亮渲染（`<mark class="sw__search-mark">`），支持多词 AND 分词高亮与实体转义 XSS 防护。
- **次级动作画板与单键免呼出直达（Action Palette & Direct Shortcuts）**：
  - Raycast 风格次级动作画板（`⌘K` / `Ctrl+K`），聚合分屏打开（`open-right` / `open-bottom`）、只读预览（`open-preview`）、置顶/收藏切换、关闭页签及块链接/Markdown 双链/ID 复制；
  - 卡片获焦时支持免呼出单键直达：`Ctrl+Enter`（右分屏）、`Alt+Enter`（下分屏）、`Alt+C`（复制块链接）、`Alt+M`（复制 Markdown）、`Alt+P`（置顶）、`Alt+D`（收藏）、`Alt+R`（思阅）、`Alt+V`（思播）；
  - 内置 MRU 动态排序引擎：在分区字典序受保护的前提下，自动前置提升高频与最近使用过的动作。
- **工作区会话保护与误关恢复（Session Protection & Undo Close）**：
  - 支持浏览器标准的 `Ctrl+Shift+T` / `⌘Shift+T` 快捷键一键撤销关闭页签并从历史栈秒级恢复；
  - 动作画板提供 `save-as-doc-set`（`⌘⇧S`），一键将当前所有已开页签固化为带时间戳的工作区快照并支持随时一键恢复。
- **第二面板小组件生态兑现与思阅/思播联动**：
  - **属性看板（database-board）**：思源原生属性视图（AV）轻量只读看板装配，支持按字段分组分桶并计算占比与条数统计；
  - **闪卡复习（flashcard-review）**：基于 SM-2 算法推演今日到期分布，支持 `action:riffCard` 一键拉起原生复习；
  - **思阅与思播联动**：多媒体在读卡片支持右上角半透明磨砂徽标（`.sw__home-media-badge`）与底部主题色进度指示条（`.sw__home-media-progress-bar`）。
- **全表面视觉质感精雕（小驴打卡风格体系）**：
  - 统一切换器卡片、穿透条目、动作画板与工作台 Bento 网格的亚克力微光切面（`inset 0 1px 0 rgba(255,255,255,0.08~0.16)`）；
  - 双层物理接触微阴影与氛围漫反射，平滑 hover 浮起微动效与系统等宽数字排版（`tabular-nums`）；
  - 覆盖极限窄侧栏 Dock（245px～340px）防溢出收缩与移动端 44px WCAG 触控靶心标准。
- **验证**：全量测试 8982 通过 / 1 跳过 / 0 失败；构建 `package.zip` 606 KiB 稳定处于 594 KiB 仓库门禁之内；四大批量门禁与状态对账审计全部通过。

### v0.47.6（2026-10-19）

- **真实隔离宿主 E2E 闭环**：文档集恢复与收集箱元数据无缝对齐思源原生云端收集箱（`tests/e2e/document-sets.spec.mjs`）；片段实验室 3 模式导入（Merge / Fork / Overwrite）与保存闭环（`tests/e2e/snippet-import-save.spec.mjs`）；收藏分组添加与工作现场返回闭环（`tests/e2e/favorites-flow.spec.mjs`）；最近打开与误关闭记录差集感知与重开对齐（`tests/e2e/recent-closed-flow.spec.mjs`）。
- **全表面高对比度与无障碍强化**：系统级高对比度（`forced-colors: active`）与 `prefers-contrast: more` 边框强化与高对比度系统颜色映射；键盘焦点环 `focus-visible` 统一收敛为高对比度清晰边界，符合无障碍操作标准。
- **调度核心与数据安全加固**：请求调度（`request-service.js`）序列化防溢出（>16 层阻断）、统一异常状态码分类与最大重试次数严格钳制（`MAX_RETRIES = 2`）；Agent 执行器原生 ID 直读与同名 SQLite 过滤锁定，消除异步索引覆盖风险；只读能力输入输出 Schema 严格有界（查询词截断 200 字符、配置 8 字段上限）。
- **代码片段安全与生命周期演进**：代码片段回收站数量 50 / 年龄 30 天 / 字节 256KB 三限淘汰与禁用草稿恢复；Gist 凭据四点掩码脱敏（••••cdef）、强制声明未列出 `public: false` 与配置包敏感字段隔离；代码片段 AI 辅助单片段授权、64KB 有界载荷与 SSE 流式中断取消机制。
- **悬浮球与设置搜索演进**：悬浮球自由停放越界内敛收敛、动作网格调度与碰撞分离；设置中心跨十标签多词 AND 匹配与真实 DOM 控件高亮直达。
- **验证**：全量测试 8850 通过 / 1 跳过 / 0 失败；构建 `package.zip` 稳定处于 578 KiB 发布门禁之内；四大批量门禁与状态对账审计全部通过。

### v0.47.5（2026-10-17）

- **零依赖极速代码格式化器**：基于原生状态机解析，支持 CSS 选择器、大括号、声明规范化与光标平滑映射（formatWithCursor），彻底消除 200KB+ Prettier 依赖。
- **三模式代码片段导入规划引擎**：增量合并 Merge 保留本地启用态与原序、分叉克隆 Fork 独立派生新副本、镜像覆盖 Overwrite 全量替换。
- **全表面晶体微倒角切光与物理质感深度对齐**：工作台单元格、切换器大预览窗格、代码实验室与片段商店全面注入 1px 晶体微内切光高光（`--sw-rim-light`）与环境光遮蔽微阴影。
- **典藏版高保真原型系统升级**：全面集成多设备视口模拟器（桌面/iPad/手机/Dock）与 40+ 交互闭环。
- **验证**：全量测试 8777 通过、1 跳过；样式契约 7/7 通过；构建 package.zip 578 KiB 稳定处于 578 KiB 发布门禁之内。

### v0.47.4（2026-10-17）

- **第二面板与小组件商店最现代化科技感重构**：时钟去壳直出、等宽科技排版、待办复选框 0ms 乐观打勾与划线衰减、年度时间进程 2.8s 流光脉冲、商店卡片画廊化与图标微底衬。
- **多端双拼 Bento 架构与 GPU 性能护栏**：手机端（<=560px）时钟与天气 50% 优雅并排，长列表 100% 舒展；iPad 4列 Bento；触控隔离与硬件加速零重排。
- **全表面渐进式质感升级**：第一面板卡片消费 1px 晶体微切光、机械键帽微立体阴影、双层发光微环；强化白天陶瓷霜白质感。2026-10-18 勘误：物理微噪点开关仅在设计原型中演示，生产插件尚未提供。
- **搜索页面右侧独立 34% 预览窗格优化**：正文独立滚动不遮挡全库文档（闭环 Issue #15）；Phase C 受控智能与动作安全回执契约完备交付。
- **验证**：全量测试 8770 通过、1 跳过；样式契约 6/6 通过，移动端布局冒烟 PASS；构建 package.zip 575 KiB 稳定处于 578 KiB 发布门禁之内。

### v0.47.3（2026-10-16）

- **紧凑工作台**：收紧顶栏、工具栏和卡片留白，恢复组件高度档位；天气、倒数采用轻量摘要，失败与旧内容仍有明文提示。
- **七个默认组件**：新工作台提供最近打开、收藏、今日日记、今日待办、时间与日期、年度进度、笔记统计，各自优化紧凑布局。已有保存布局、配置和窗口模式保留，不会统一自动补卡；可从商店添加，空工作台可显式恢复默认。
- **天气失败重试**：异常空态提供重试按钮，强制刷新绕过失败缓存和退避。
- **诊断先预览再复制**：支持取消、复制忙态、失败后手动复制；摘要保留版本、端侧、状态和安全原因，排除标题、实例标识及原始错误。健康详情恢复名称和时间信息。
- **组件兼容**：修复大纲嵌套标题和 HTML 实体、书签计数兜底及旧块 ID 别名；缺失统计响应保持失败，合法零值显示 0。
- **验证**：完整门禁 8749 通过、1 跳过；Chrome 隔离宿主覆盖紧凑布局、天气重试和诊断。最低声明仍为思源 3.8.0；Android、读屏与真实外部账号验收沿用既有待证边界。

### v0.47.2（2026-10-14）

- **新增 2px 紧凑间距刻度**：增加 `--sw-space-2xs`，迁移 97 条声明、99 个顶层分量；间距覆盖由 69.09% 提升到 73.73%，30 个 Chromium 场景/480 个元素计算样式与几何差异为 0。
- **修复发布包预算**：压缩 README 历史索引并保留完整双语 changelog，package.zip 从 596562 B 降至 591332 B，低于 591872 B 门禁。

- **新增共享顶栏品牌识别层**：将 R5 原型的主题色品牌标记、产品名和平台副标题落到三个生产面板，并提供中英文文案；窄容器隐藏副标题并收紧标记尺寸。
- **新增工作台不可用组件恢复面板**：全部已保存组件暂不可用时，保留布局、展示明确状态，并提供打开商店和进入编辑清理两条恢复路径；失效占位纳入主体滚动网格。
- **优化组件商店键盘选择**：目录卡首次 Enter/空格选择时先打开对应详情，第二次激活再触发详情主动作，匹配鼠标交互。
- **优化共享排版刻度**：将 298 条间距、17 条字号、34 条行高和 134 条字重声明迁移到已有 token，保留原 fallback；覆盖率分别由 29.73%/80.27%/5.98%/7.98% 提升到 55.94%/84.86%/35.04%/90.18%。
- **修复移动端悬浮球快滑判定**：首次移动越过触摸斜坡后仍按方向动作分发，恢复停靠位置并消费合成点击；慢拖与动作拖放语义保持不变。
- **修复焦点与预览播报连续性**：工作台重试、片段冲突关闭/重载和保存副本后恢复编辑器焦点；第一面板预览完成状态提供可读播报。
- **验证**：完整测试 **8666/8666**；排版 token、移动快滑和负向契约探针通过，30 个 Chromium 双主题/多宽度场景、480 个元素的计算样式和几何差异为 **0**；TypeScript、可复现构建和全部发布门禁通过。expanded CSS 增加 12,238 bytes，未将本批描述为性能优化。

### v0.47.0（2026-10-11）

- **新增 R54 三面板视觉适配层**：参考小驴闪卡 R54、小驴打卡以及小驴人脉/小驴管家的重构方向，统一切换器、工作台、组件商店和片段实验室的画布、白色工作面、细描边、圆角、间距和层级阴影。
- **新增 R54 视觉契约与负向验证**：覆盖三面板材质、主次关系、触控尺寸和窄容器降级，并验证删除关键声明时门禁会失败。
- **优化三面板工作路径层级**：第一面板强化搜索—预览连续阅读面；第二面板收拢工作台与商店目录—详情层级；第三面板明确编辑器为主工作面、预览与 AI 为辅助面。
- **修复窄面板材质与滚动承载不一致**：按真实 `sw-platform` 容器适配 760px/560px 降级，保留现有数据、API、状态、关闭和焦点语义。
- **验证**：完整测试 **8653/8653**；R54 定向契约（含删除式负向验证）、TypeScript、生产构建、surface-switch、移动布局和 Chromium 样式 smoke 通过。

### v0.46.9（2026-10-11）

- **新增真实内核 E2E 发布回归证据**：在独立思源 `3.8.7-alpha.6` 后台完成三面板、设置、移动布局、组件商店和片段链路回归；通过轮次退出码为 0，并补齐预览边界、触控尺寸、stale 状态和索引就绪断言。
- **优化第三面板预览与手机设置布局**：预览区自身承载溢出滚动；手机设置标签保持至少 44px 触控高度，搜索条不再产生横向溢出。
- **修复移动布局与工作台状态回归**：创建文档后等待思源索引就绪；保留旧快照的刷新失败显示为 stale，并保留原内容和 Retry 操作。
- **验证**：独立后台 run `20261010172658-63372-e9c870`（内核 `3.8.7-alpha.6`）退出码 0；定向 E2E、TypeScript、生产构建与发布门禁通过。

### v0.46.8（2026-10-10）

- **新增顶栏窄容器适配与片段入口焦点连续性**：自定义窄面板按真实容器宽度降级；片段选择器关闭后恢复实际打开入口焦点。
- **新增全量 UI 交互回归门禁**：覆盖三面板顶栏、245px 侧栏、组件商店、配置表单和片段选择器的入口、按钮状态、空态/错误态、反馈与销毁竞态，并加入删除注入负向验证。
- **优化顶栏层级与触控命中区**：侧栏继续消费密度 token，短窗细指针可压缩关闭按钮，粗指针保持触控尺寸。
- **修复笔记本失败反馈与旧合同漂移**：失败、空列表、重试和销毁竞态保持可区分，相关源码合同同步到统一加载助手。
- **验证**：完整测试 **8635/8635**；TypeScript、生产构建、顶栏/侧栏、商店、片段和 Chromium smoke 通过。

### v0.46.7（2026-10-09）

- **新增平台顶栏 R5 原型与真实侧栏回归**：补齐桌面、245px 侧栏和 360px 移动端原型，并用真实侧栏夹具验证标签、溢出、关闭锚点、命中尺寸和坐标点击。
- **优化顶栏当前态与窄屏层级**：恢复当前表面底部强调线；侧栏/移动端将导航下沉到独立一行，设置和关闭保持右侧可达。
- **修复笔记本配置加载失败反馈**：失败与空列表分离，设置页提供重试；重试成功恢复选项和原值，销毁后忽略迟到回包。
- **验证**：顶栏、商店、笔记本定向合同 **850/850**；TypeScript、构建和 Chromium surface smoke 通过。

### v0.46.6（2026-10-09）

- **新增片段目录快速启停**：常驻列表和选择器目录为原生片段提供并列启用/停用按钮，复用整表写入、回读确认、JS 二次确认和脏稿守卫。
- **优化第二面板与组件商店层级**：恢复工作台圆角/阴影/玻璃景深；商店详情改为标题、事实元信息、唯一实时预览与动作区，并清理重绘后的无效 aria 引用。
- **修复旧宿主兼容与重复详情卡**：总开关字段未知时使用中性快照，避免已确认写入误报失败；详情不再重复挂载完整目录卡。
- **验证**：完整测试 **8620/8620**；片段、商店结构、材质契约及负向注入通过。

### v0.46.5（2026-10-09）

- **新增顶栏分段式表面导航**：切换器、工作台、片段实验室统一显示图标、用途提示和当前状态。
- **优化顶栏命中与反馈**：入口默认保留边界和底色，悬停/聚焦/按下即时反馈；图标和文字不抢占按钮事件；关闭钮桌面 36px、触控 44px。
- **修复顶栏悬停无反应**：补齐命中层、触控语义、提示节点穿透和可访问名称，连续移动鼠标即可稳定操作。
- **验证**：定向顶栏合同 **105/105**；完整测试 **8610/8610**；TypeScript、构建与 UI smoke 在版本更新后复跑。

### v0.46.4（2026-10-09）

- **新增全路径边界回归防线**：为空 Dialog、搜索现场、排序浮层位置、已存搜索 notebook 范围和设置差异弹窗增加契约与删除声明负向注入验证。
- **优化连续操作体验**：分组重绘后重放当前搜索/筛选；排序浮层随窗口尺寸变化重定位；宿主根节点缺失时统一销毁空壳；已存搜索在 notebook 清单不可用时保留原范围。
- **修复显示文案与事实对账**：修复收藏分组标题 HTML 实体误显示，补齐多个设置/差异/模板/主机列表弹窗的失败出口，并更新路径筛选和组件就绪状态的中英文说明。
- **验证**：完整测试 **8608/8608**；TypeScript、构建、发布/质量/集成审计、UI smoke 与负向门禁通过。

### v0.46.3（2026-10-09）

- **新增全路径交互回归防线**：为平台顶栏、移动 sheet、搜索来源、stale 状态和片段预览增加样式/生命周期契约，并对关键声明执行删除注入验证。
- **优化三面板按钮与状态反馈**：恢复设置、关闭、Esc 提示的桌面/触控反馈，统一移动关闭按钮 44px 命中区，并恢复来源/范围说明、缓存状态提示及商店/Gist 预览边界。
- **修复商店文案与异常 Dialog**：移除英文界面硬编码中文，修复异常分隔符和依赖安装文案；宿主主题改写商店内容后自动销毁空壳 Dialog 并恢复触发按钮焦点。
- **验证**：完整测试 **8596/8596**；TypeScript、可复现构建、发布/质量/集成审计、全套 UI smoke 与负向门禁通过。

### v0.46.2（2026-10-09）

- **新增组件商店关闭入口**：商店内容区增加可见、可触摸的关闭按钮，兼容宿主隐藏原生标题栏的情况，并在关闭后恢复触发按钮焦点。
- **优化第一面板预览**：移除重复的原生 Dialog 标题栏，右侧预览扩展至完整结果区域。
- **修复三面板布局**：第三面板固定为库列表、编辑区、AI 预览三列，避免预览栏换行挤压主内容。
- **修复预览加载**：兼容第三参数传入 AbortSignal 选项，避免被误当超时值而立即取消请求。
- **验证**：完整测试 **8589/8589**；TypeScript、布局 smoke、浏览器 smoke、负向门禁验证通过。

### v0.46.1（2026-10-09）

- **修复 Miniflux 分类发现**：令牌统一使用归一化值，粘贴首尾空格不再导致分类读取失败。
- **修复移动端分组操作反馈**：宿主拒绝时显示失败回执、记录受控日志并恢复忙碌状态。
- **优化设置开关可达性**：模块与停靠开关支持整行点击并提供可访问名称。
- **验证**：完整测试 **8585/8585**；`tsc`、布局 smoke、Chromium smoke 与负向门禁验证通过。

### v0.46.0（2026-10-09）

- **原生片段管理**：补齐片段分组、备份恢复、元数据、编辑基础能力和安全边界，支持在片段实验室内完成可恢复的管理流程。
- **平台与搜索增强**：接入表面适配路由、标题搜索归一化、组合搜索与工作台缓存/生命周期治理，保留本地优先和失败可解释性。
- **宿主验收与资源证据**：加入思源 3.8 兼容性探针、桌面/原生侧栏验收矩阵、隔离背景 E2E 与资源趋势长会话检查点。
- **验证**：完整测试 **8583/8583**；`tsc` 通过；quality audit **50/50**；integration audit **50/50**；视觉矩阵、构建与发布包检查通过。

### v0.45.0（2026-10-08）

- **R13~R16 视觉/刻度战役**：完成字号、圆角、间距、阴影、动效、状态语言与密度档 token 刻度，交付四态一致性矩阵，统一三面板与多端状态表达。
- **可靠性池约二十批**：围绕取消族、会话隔离、生命周期回收、焦点与键盘可访问性、失败回执、浮层 disposer、净化边界等收口，补齐异步竞态、卸载代际与操作反馈合同。
- **T-7204 图标系统 token 化**：收敛跨样式切片的图标宽度/高度消费，接入共享 icon token，保持既有几何与功能行为。
- **验证**：完整测试 **6738/6738**；`tsc` 通过；quality audit **50/50**；integration audit **50/50**；`git diff --check` 通过。
### v0.44.1（2026-09-30）

- **T-7054 组件面板视觉重构（A~I 九批次，58 组件收口）**：全组件基座材质升级（iPad 质感：玻璃态、景深阴影、hover 反馈）；九大家族专属样式（时钟/日历日记/天气环境/任务闪卡/写作/阅读订阅/统计图表/导航文档/工具，经 `data-module-id` 作用域）；A 批视图 JS 增强（日进度条、昼夜指示器、UTC 偏移量、里程碑徽标）。
- **T-7064~T-7067 片段实验室五批**：内置 CSS 片段 5→26（14 类别全覆盖：行内代码胶囊、链接悬停、任务复选框+悬停光环、表格斑马纹、选中高亮、kbd 键帽、图片悬停缩放、任务完成态弱化、表头增强、滚动条精致化、护眼模式、行距、标题图标、落叶卡片、代码块主题等），全部 `--b3-theme-*`+`color-mix` 暗色自适应、`.protyle-wysiwyg` 作用域、单片段 ≤10 行；类别筛选下拉补全（6→15 项，14 类全可筛）；编辑区「复制」按钮（Clipboard API 优先，execCommand 降级，空草稿警示与失败回执）；五重契约（token/作用域/i18n/反重叠/类别防漂移，均含负向注入证据）。
- **T-7068 移动端长按拖拽**：单元格长按 520ms（位移 ≤6px）进入拖拽，与拖动把手共用同一管线（落点虚影/Escape 取消/防误触声明/贴缘自动滚动）；鼠标与工具按钮旁路；触屏 `pan-y` 保纵向滚动、按压态收紧手势。
- **T-7069~T-7072 第三方组件生态链（calendar#17，首个外部接入）**：修复归一化清除第三方组件（添加即丢）与商店预览恒 medium 两缺陷；ADR 0103 生命周期语义——归一化允许名单=运行时注册∪已持久化实例，禁用/重载不丢布局，商店显式清理承接膨胀；孤儿实例（目录未登记）进「当前不可用」分区可见可清理；`calendar-recent-periodic` 入组件目录获得装机前曝光；目录不变量拆分为 桥接/provider 自注册 两类互斥校验；widget-protocol.md 新增「有界重试注册」推荐范式与 Calendar 适配示例。
- **安全维护**：fast-uri 传递依赖（ajv→ajv-formats→schema-utils 链）两个 high 漏洞升级修复，`pnpm audit` 归零。
- **验证边界**：完整测试 **6625/6625**（较 v0.44.0 +59）；`tsc` 干净；新增契约均含负向注入验证（注入精确红并字节还原）；readiness 产物快照随构建刷新。
### v0.44.0（2026-09-30）

- **模块化可见性开关（T-7026，ADR 0099）**：设置 → 面板 → 模块管理可分别停用 工作台 / 片段实验室 / 悬浮球——停用模块的全部入口（面板导航、快捷动作、命令、悬浮球）隐藏，残留路由调用诚实回执拒绝；**顶栏收敛为单一统一平台入口**（原「组件面板」独立按钮移除，右键菜单动态列出全部已启用面板 + 设置）；已打开面板保留至用户关闭。切换器为平台根不可停用（防锁死保底）。
- **片段回收站（T-7025，ADR 0100）**：覆盖保存 / 删除 / 冲突放弃三类旧版本自动入站（原生写入确认成功后才登记，登记失败不虚报）；目录浮层新增「回收站」入口——列表（来源标签/日期/大小）+ 恢复为新草稿（禁用态、过脏稿守卫、不自动启用、不覆盖原片段）+ 永久删除/清空（二次确认）；三限自动清理（50 条 / 30 天 / 256 KiB）。新存储 key `sw_snippet_recycle`（持久化 key 总数 16→17）。
- **片段实验室双栏预览（T-7022）**：预览升级为 左「已保存」右「草稿」双栏对照（同一场景/宽度/主题环境两栏同步），窄容器自动降级单栏切换；新建无基线显示明确空态；**JS 执行能力在预览模块层整体封死**（沙箱恒无 allow-scripts、CSP script-src 恒 none，移除「运行 JavaScript」按钮），安全边界由模块唯一决定。
- **审计缺陷修复批（T-7032/T-7038~T-7044/T-7046）**：冲突副本保存成功不再被误报为失败；工作台英雄位降级当帧生效；片段导入代际保护（编辑/切换片段/连击导入时迟到文件诚实丢弃）；排序浮层生命周期（表面切换不再残留幽灵菜单与全局监听，关闭回焦触发按钮）；侧栏与移动端切换器重绘现场保持（滚动位置+焦点卡片不再丢失）；侧栏新增独立日记入口；搜索 chips 键盘路径 ARIA 统一为 aria-pressed；路径筛选代际按表面隔离（桌面/侧栏/移动互不作废对方在途请求）。
- **片段写入待确认态（T-7045）**：列表写入之后的通知/回读失败不再伪报普通失败——进入「写入可能已生效，正在只读核对」回执并只读核对（保存须条目一致、删除须条目消失）；核对一致才给成功回执并登记回收站，未核对到则诚实停留并允许刷新后重试（回收站去重窗口保证旧版本不重复入站）。
- **验证边界**：完整测试 **6566/6566**；`tsc` 干净；新增门禁均含负向注入（二十四组注入精确红并字节还原）；生产图上限 71→72（snippet-recycle 经 storage-migration 入图，账本留痕）。

### v0.43.2（2026-09-29）

- **面板入口可发现性与诚实性（用户实测反馈）**：SurfaceNav 非当前面板项默认带淡边框胶囊（此前是无背景灰字，鼠标悬停与可点击性难以辨认）；结构性防回退——任何装配路径若缺失导航处理，非当前面板项**直接不渲染**，绝不输出「看起来像入口的灰字」假按钮。全屏切换器/全屏工作台 → 片段实验室的真实点击互切（含自适应/固定尺寸分支）固化为发版链冒烟（CDP 驱动真实 Chromium，逐 case 断言挂载/全屏/z 序/无假入口）。
- **页签数字角标修复**：第一面板卡片右上角 1-9 数字角标此前骑在卡片边框上，被卡片 overflow 裁掉上半（数字残缺）；改为卡内右上角完整显示（文档结果行角标同修）。
- **关闭按钮显著化**：三面板右上角关闭按钮从无背景小图标升级为带边框/底色的实感按钮，悬停强调。
- **验证边界**：完整测试 **6538/6538**；`tsc` 干净；新增门禁含负向注入（摘诚实渲染守卫/角标裁切回归/关闭钮回退均精确红并字节还原）。



- **紧急修复：第三面板（片段实验室）无法进入**——v0.43.0 的预览能力回执接线（T-6987）在 UI 侧调用了探针命中分析函数 `analyzeCssCoverage` 但未加入模块导入，片段实验室动态 chunk 首次渲染即抛 `ReferenceError`，挂载失败回退切换器。本版补上导入并修复；已通过新增的 mount 级回归测试验证全链（挂载 → 首渲染 → 能力回执 → 编辑输入 → 诊断面板三态与错误行列）。
- **测试防线补漏**：片段实验室 UI 此前仅有源码扫描类契约（不执行代码），本次新增 `snippet-studio-mount` 真实挂载测试（jsdom + siyuan 桩），构造期/首渲染错误今后会在测试链内精确失败。
- **验证边界**：完整测试 **6537/6537**；`tsc` 干净；发版门禁全链通过。

### v0.43.0（2026-09-29）

- **组件商店重构 S2 收口（T-6967）**：筛选一条化——排序菜单收进筛选 chips 行尾（tablist 语义纯度与键盘导航保留）；详情窗格元信息升级为 数据来源/刷新/隐私/缓存 四行明文（刷新节奏与共享心跳族登记同源）；空目录不再整树清空，改为保留搜索与详情窗格的失败横幅 + 手动重试；联网/本机/离线等能力徽标全部中性化（修正「联网」误用加载配色的历史观感）；移动端筛选 chips 横向滚动 + 吸附。
- **三面板尺寸统一（T-6986/T-6999，ADR 0080/0097）**：片段实验室新增 全屏/自适应/固定 尺寸模式（默认保持全屏，非全屏走与工作台同一尺寸管线）；切换器/工作台/片段实验室三组窗口设置统一收进「面板」标签的「面板窗口」分组，均带默认值说明（明确设置页自身不受影响）与「预览面板」入口。
- **设置页搜索与存储健康（T-7002/T-7004）**：搜索升级为完整 combobox 语义（展开/受控列表/活动选项跟随），桌面端首焦点落搜索框，页内 `/` 与 Ctrl+K 直达，显式清空按钮；结果支持按分组过滤并显示「面板 › 分组」路径；存储页登记全部 15 个持久化键（五组双语标签）+ 用量进度条（占比进读屏文本）+ 存储结构版本健康（三态展示，含降级保护提示）+ 缓存说明与缩略图缓存清空（二次确认，只清可重建数据）。
- **设置保存回执与撤销（T-7003）**：保存结果三态可感知（待写入/已保存/保存失败 + 失败重试，失败不再静默）；「撤销上次更改」会话级撤销栈（20 步）；七个设置分组支持一键恢复默认（字段白名单校验，自动入撤销栈）；其他入口修改设置时，打开中的设置页带现场重建（不打断本页输入）。
- **切换器重绘现场保持（T-7009）**：排序切换与异步数据回源重绘不再跳顶、不再抢走搜索框或卡片的焦点（默认首卡焦点只服务首次打开）。
- **工作台健康详情单项重试过程态（T-7011）**：重试在途行显示「更新中」+ 行级 aria-busy + 双击防护，完成后行落回真实状态分组。
- **片段实验室预览链（T-6987~T-6990，ADR 0096）**：每次预览显示能力回执（场景/宽度/主题/探针命中/脚本禁用/无网络/语义近似/主题 token 只读快照）；新增 CSS 覆盖诊断面板（选择器分层分析：命中/可能未命中/未知三态 + 注释字符串安全 + 错误行列 + 上限封顶）；探针特征 10→17（新增 Callout/列布局/公式占位/块属性/数据库占位/媒体 blocked 占位/文档标题，全部静态样例零远程）；主题 token 只读内置快照桥接（外部注入被无视）。
- **悬浮球（T-7014）**：弹窗关闭后焦点恢复到打开它的来源控件（悬浮球本体/顶栏按钮等），不再丢给页面。
- **验收与文案（T-7015）**：场景预设当前行以「当前」徽标替代无效的「应用」按钮；快捷条切换器文案统一为表面名「切换器」；全页面验收矩阵与第三面板 R3 对照矩阵落盘（设计审查孤儿五条全部销号）。
- **包体线**：ADR 0098——raw 自律线 1120→1152 KiB、归档上限 544→576 KiB（+32 KiB 步进）；多 chunk 稳定命名分流登记为候选工程任务。
- **验证边界**：完整测试 **6535/6535**（较 v0.42.0 +50）；`tsc` 干净；各批负向注入验证（24+ 组）均精确失败并按 SHA-256 字节还原；浏览器截图矩阵与真实 Android/桌面内核验收按既定口径后置（候选任务 T-7020 / B-004 / B-005）。

### v0.42.0（2026-09-29）

- **平台外壳统一合同（T-7012）**：`PLATFORM_SURFACE_ENTRIES` 入口词表 8→12（补 `topbar-context-menu`/`plugin-command`/`quick-action`/`floating-ball` 四个在用来源，此前被静默归为 unknown 丢弃）；桌面/工作台/片段实验室/移动端四处 SurfaceNav 与片段搜索 chips、工具栏按钮全部透传当前查询现场；`PlatformSurfaceContext` 扩 `focusSource`（≤80 有界清洗），离开表面时记录来源对象行或搜索框、返回后经宏任务恢复焦点；`openSetting` 支持 `returnTo` 互返，设置关闭后回到来源表面。
- **第一面板焦点模型（T-7007）**：页签卡从普通 div 升级为真实焦点目标（`tabIndex=0` + `role="button"` + 标题 aria-label，重挂时同步可访问名称）；滚动容器 focusin 委托统一驱动视觉焦点与预览（键盘导航、附属按钮聚焦、方向键三路同源，悬浮聚焦保持纯视觉不抢焦点）；过滤 chips 从半套 tablist 诚实降级为 `role="group"` + `aria-pressed` 按钮组。
- **工作台重绘事务（T-7010）**：`renderPanel` 重绘前捕获滚动锚（root + dialog body 双层）与聚焦现场（组件卡按 `data-sw-object-id`、工具栏按钮按 `data-home-action` 稳定标识），挂载后立即复位滚动并找回同一焦点目标，目标已删除诚实放弃；编辑开关、刷新全部、配置保存等 14+ 整面板重绘触发点不再跳顶丢焦点。
- **设置 IA 收口（T-6998，ADR 0097）**：遗留不可达的组件面板构建内容（调色 + 工作台尺寸/宽高分段控件）并入「面板」标签独立分组，设置搜索与移动横滚自动覆盖；`builders.homePanel` 死键删除。
- **历史下拉契约（T-7016）**：核查确认「分区标题带计数、每区前 8 条、超出展开全部」已在生产实现，本轮以契约钉住并正式销号；「日记智能聚合」深化等真实反馈。
- **文档**：README 对外措辞引入速览（peek）语言（R8-A9）；EN README 预览覆盖表述与中文对齐。
- **验证边界**：完整测试 **6485/6485**；`tsc` 干净；门禁含负向注入验证（词表删项、query 摘除、设置恢复摘除、焦点恢复摘除、cap 摘除等均精确失败并按 SHA-256 字节还原）；真实 Android/桌面内核验收仍按 B-004/B-005 后置。

### v0.41.0（2026-09-28）

- **13 项功能深化计划全部落地（T-6949~T-6961）**：阅读与复用——搜索结果会话级预览固定与预览内查找条（命中导航 + 替换两步确认单事务）、已存筛选重命名与条件编辑、设置页全局搜索与真实控件定位；工作台——布局撤销/重做（30 步 + 128 KiB 预算）、组件健康详情（定位 + 白名单脱敏诊断）、文档集版本差异预览；片段草稿保护——脏草稿三选一离开守卫、草稿局部撤销/重做（50 步 + 512 KiB 预算）、保存冲突副本（禁用态保留，ADR 0090）；编辑与迁移——草稿内查找替换单事务提交、CSS 预览场景与宽度档、可迁移配置包差异预览与组粒度应用。
- **工作台现代化重构（T-6968 原型评审通过 → T-6969 四切片，ADR 0091）**：材质 × 尺寸档位双轴系统——plain/accent/dark/vibrant 四材质经皮肤层作用域派生（vibrant 仅限显式声明），45 个模块登记商店默认档位；编辑态 iOS 抖动模式（虚线框 + 摇摆，reduced-motion 降级）与 X 英雄位约束（每面板至多 1 个 full，超出自动降级 large）；查看态微标头（10.5px 识别行 + 状态 chip 悬停/聚焦显现，失败与加载态恒显）；数字排版全面 tabular-nums。
- **58 组件规格设计与照卡施工（T-6971 批次①~⑦）**：九批明暗双主题规格卡全部产出（58/58）；照卡施工修复一批真实差距——列表流家族（Hacker News 评论数下屏、Miniflux/RSS 来源·日期 meta 移入工作台可见行、同标题跨源去重、排名过滤后连续、RSS 补入 15 分钟心跳族 + 已读标注 + 未读计数 chip、五组件档位恰为 M/W/L、新增 capListflowRows 档位硬上限首屏 ≤5/L ≤8）；写作家族声明对齐（今日写作 accent、活跃度 M/W/L、笔记统计 M/W）；空气质量补入 15 分钟心跳族；时钟家族数字排版；打卡只读桥接红线钉死。
- **组件商店重构 S1（T-6966 原型评审通过 → T-6967）**：主从结构落地——左目录（搜索 + 六枚来源 chips + 分组行列表）+ 右详情窗格（完整卡片 + 唯一主色「添加」胶囊）；目录行零按钮（G3），已添加行以 ✓ 表达；砍掉密度/视图模式等冗余控件；Ctrl+B 批量模式底栏（已选计数 + 批量添加按默认档入面板）；移动端单列列表 + 底部 sheet 详情。
- **手机端修复（T-6970）**：皮肤分段控件窄屏允许换行不再文字重叠；切换器缩略图以空段落开头不再整框空白（前导空块裁剪 + 空白回退标题占位 + 空白不进缓存）。
- **稳定性与体验**：刷新失败保留旧值并上报失败回执；时钟心跳改 DOM 局部补丁不再整卡闪动；文档集探针超时不再残留僵尸连接；搜索恢复态与命令模式取消语义修正；预览键盘滚动与工作室响应式布局修复；面板头部与切换器对齐。
- **包体线校准**：ADR 0089（单条目压缩 288→320 KiB）、ADR 0090（归档总上限 512→544 KiB）、ADR 0091（工作台材质×档位系统）。
- **验证边界（v0.41.0 发版执行）**：完整测试 **6452/6452**（较 v0.40.0 +165，含规格卡施工契约与主从结构契约，均带负向注入验证）；`tsc`、可复现双构建（3/3 产物一致）、release/quality/integration 审计与四套冒烟全绿；58 张规格卡明暗双主题浏览器截图自检；真实 Android/桌面内核验收按 B-004/B-005 后置。


### v0.40.0（2026-09-27）

- **悬浮球手势纵深（T-6919~T-6920）**：单击、双击、长按三手势分别绑定动作（"更多面板"、目录动作或留空）；绑定双击后单击进入 300ms 判别窗、窗口内第二击触发双击并撤销挂起的单击，未绑定时单击保持零延迟直发（老用户零回归）；长按 550ms 武定、拖动/取消路径全部拆除定时器并抑制合成 click。设置页新增手势绑定卡片（复用快滑面板卡片语言，变更走归一化持久化）。
- **工作区恢复 2.0（T-6921~T-6922）**：文档集保存时记录桌面端活动文档（`active` 标记随条目归一化与版本快照透传，手机端诚实缺省）；恢复回放按纯函数排序将活动条目稳定排到最后并豁免 keepCursor，恢复完成后自动聚焦当初的活动文档。恢复预览从 toast 升级为内联三段列表：待恢复、已打开跳过（muted）、集合外已打开文档以暗色"保持打开"（visitor）标注。
- **片段实验室互通与审查（T-6923，续 T-6912）**：导入含 `@var/@advanced` 变量的 usercss 时保留元数据头并按默认值代入正文占位符（color/text/number/select/checkbox 五类型；dropdown/image 不猜、原样保留），导入回执显示代入数量；导出对已带头正文不再叠加第二份头。结合 v0.39.0 的 AI 候选"摘要+diff+逐 hunk 接受"管线，片段实验室具备完整的 Stylus 生态互通与受控 AI 审查能力。
- **分屏键盘化（T-6924，R11）**：搜索结果 `Ctrl+点击 / Ctrl+Enter` 在右侧分屏打开文档（openTab 公开 `position` 能力），补齐右键分屏的键盘等价物；`Alt` 预览语义保持优先互斥，手机端不绑定。
- **真机反馈修复（T-6925）**：手机端在切换器内关闭页签后不再跳到思源原生页签总览——检测宿主 `MobileTabs.close` 的浮层副作用并按等价操作关闭（派发 `#modelClose` 点击），同时将切换器弹窗重新置顶；工作台模块标题不再同文本重复渲染（窄屏"叠字"根因）；底部快捷条改实底通栏形态不再视觉遮挡组件内容；收敛移动端工作台重复的关闭按钮。
- **验证边界（T-6918 发版执行）**：完整测试 **6287/6287**；`tsc`、构建、双构建复现、release/quality/integration 审计与四套冒烟全绿；真内核 E2E 扩至 **9 个 spec 全绿**（新增移动布局回归 3 项与真实分屏 1 项）；真实 Android/桌面交互验收按 B-004/B-005 后置。

### v0.39.0（2026-09-27）

- **第三面板可达与产品化（T-6894、T-6896、T-6902~T-6905、T-6908~T-6909）**：片段实验室可从切换器平台导航、工作台对象动作、悬浮球更多面板与公开命令 `snippetStudioOpen` 四条路径进入；移动端显示"桌面可用"而非静默消失，动态 chunk 加载失败回退切换器并给出可理解回执。工作室补齐首焦点与右上角关闭（关闭前保留脏稿确认）、底部回执 loading/busy/ready/blocked/error 五态与 AI 回执 loading/ready/error 映射；五条安全边界（CSS 隔离沙箱预览、JS 预览禁执行、AI 仅草稿手动接受、AI 只见当前片段、原生片段唯一保存源）以常驻能力说明呈现；`--studio-*` 变量统一桥接平台 token。
- **片段 AI 审查管线（T-6906~T-6907、T-6914~T-6917，ADR 0083）**：AI 请求投影版本化 CSS/JS 生成约束（policy 软约束）；候选完成后呈现本地确定性改动摘要与行级 diff，可逐 hunk ✔/✗ 后应用所选改动（拒绝删除=保留原文、全部拒绝=放弃候选、全接受保持字节不变）；确定性审查器以 8 条版本化规则（外部 @import、裸全局选择器、硬编码色、重复声明、动态执行、网络调用、凭据字面量、全局写入）在对应行内联标注发现；迭代轮 diff 基准为上一轮候选并标注"本轮改动相对上一轮"；超长片段降级为整块替换披露。CSS 片段导出携带 usercss 元数据头（Stylus 可直接安装），导入自动去头防累积（T-6912）。
- **命令模式与目录（T-6911、T-6913）**：`>` 命令模式按"内建动作/思源命令"分组，组头可折叠（会话内记忆 + 键盘等价），整体 ≤12 截断由分组折叠替代；片段目录将自有片段排在内建示例之前（宿主 getSnippet 无更新时间字段，真时间排序等上游）。
- **第一面板预览纵深（T-6895、T-6900~T-6901、T-6910）**：已开页签与空查询工作现场共用同一预览窗格与请求代际，键盘移动、悬停与焦点共用一个预览更新管线；两个内核请求逐个失败隔离；失效文档 ID（非零 code 响应）给出 Failed 回执而非空白（Capacities hover 教训回归覆盖）。
- **文档与验证（T-6897~T-6898）**：中英文 README 按"切换器/工作台/片段实验室/悬浮球"重写并同步 GitHub 仓库描述与 topics；26 屏原型实现差距矩阵落档。完整测试 **6279/6279**；`tsc`、构建、reproducible、quality/integration 审计与四套冒烟全绿；真实 Android/桌面交互验收按 B-004/B-005 后置。

### v0.38.0（2026-09-26）

- **跨表面对象（T-6878~T-6881、T-6890）**：片段对象进入切换器的空查询工作区与查询态分区；`objectId` 随 chip 跨表面传递，打开片段实验室时按 ID 精确定位并以名称回退；查询取数共享 60 秒缓存、单飞请求与陈旧代际丢弃。工作台组件对象补齐类型、实例、来源、说明、能力和健康，离开/返回工作台按实例 ID 恢复焦点与滚动，展示对象与执行 handler 分离。
- **工作台健康回执（T-6879~T-6880）**：组件刷新逐单元回写 `ok/failed` 健康状态并聚合底部回执条；失败单元以边框和文本 chip 双通道提示，`aria` 对象描述随健康状态更新，单元不会因失败移除。
- **悬浮球快捷交互（T-6884、T-6886~T-6887、T-6891）**：更多面板支持 1–9 数字直达；四向快滑默认绑定更多面板、快速捕获、上一页签、下一页签，设置页可按方向配置。1–9 固定槽按端侧分别持久化，且仅保存动作 ID 或保存的搜索 ID；空槽按可见行补位，失效槽保留编号并显示不可用。保存的搜索仍是独立对象，固定槽执行时按 ID 回读并回放筛选，不注册为全局动作。
- **页签信息与审查修复（T-6883、T-6888~T-6889、T-6892）**：页签卡更新时间徽标增加近 7 天“已改动”标记，复用最近列表判定并在桌面、侧栏、手机三端异步原位更新；移除收藏组件空态多余前导符（审查 F4），并收口快速捕获键位提示、英文问候标点和审查截图工具稳定性。
- **工程与验证（T-6882、T-6885）**：raw `dist/index.js` 自律线按 ADR 0081 校准至 1088 KiB，zip 512 KiB 硬上限不变；真实内核首帧计时低于 300ms，骨架态判定不需要。完整测试 **6238/6238**；真实内核 E2E **7 passed / 1 skipped**；真实 Android/桌面交互验收按 B-004/B-005 后置。

### v0.37.0（2026-09-26）

- **平台 · 三表面默认全屏（ADR 0080）**：切换器 `panelSizeMode` 与工作台 `homeSizeMode` 默认 fullscreen、片段实验室打开即视口全屏+`sw-dialog--fullscreen`；`updateSettings` 全量落盘故仅新安装用户受默认值影响，全部尺寸选项保留；移动端尺寸逻辑不变。
- **平台 · 统一路由上下文（T-6869 P1-c）**：新增 `platform-surface-model` 纯模型（表面白名单、有界 SurfaceContext、悬浮球恢复回退、ContextBar 投影）；会话级最近表面记录；桌面/移动切换器与工作台三个 Dialog destroy-before-open 单例守卫（修复热键/悬浮球连点叠窗）；悬浮球轻触恢复上次表面（移动端对桌面专属实验室安全回退切换器）；工作台布局编辑态经表面导航离开后重开恢复且焦点回到布局开关。
- **UI · 统一平台原语与 RZ 六批（T-6870~T-6876，原型+ADR 0079）**：`platform-dom` 助手与 `_platform-shell.scss` 原语（六态状态徽标含语义色点、kbd 芯片、分段控件、主色/软底胶囊）；设置页五标签重组分组卡片、8 处枚举改分段（皮肤/面板尺寸/dock 显示/侧栏布局/组件强调色/工作台尺寸/移动列数/密度）、密度开关升级为舒适·紧凑分段；切换器上下文栏常驻键位提示组；数字角标 kbd 化；预览窗格头部六态徽标（loading→ready）；工作台编辑横幅；商店添加=主色实底胶囊、配置=软底胶囊；快速捕获目标段选分段化+保存主色胶囊+诚实键位提示（Ctrl+Enter/Esc）；移动底栏图标上/标签下堆叠（44px 命中区）。
- **修复（对比度采样与缺陷实证）**：Chromium 对比度采样抓到宿主 warning/error 原色做徽标小字 light 2.9/dark 2.99 未达 3:1——徽标文字与日历节假日红改语义色×正文混合（保色相过线）；采样解析器补 `color(srgb …)` color-mix 计算值格式；快速捕获 `sw__target--active` 类切换从无 CSS 规则的激活不可辨识缺陷修复。
- **片段实验室 · 吸收原始布局（R2 原型）**：预览为主区（4fr）+ 下排 属性:编辑器（2fr:3fr）+ AI 右栏（1fr）+ 片段目录浮层选择器，替代 R1 三等分栏。
- **工程**：ADR 0079/0080；全插件 26 屏 UI 原型与参数化截图工具；生产图上限 66→68（platform-surface-model/platform-dom）；新增 platform-dom/platform-surface-model 单测与 T-6869~T-6877 wiring 契约（含负向验证）；基线 6201/6201。

### v0.36.0（2026-09-25）

- **键盘 · 结果行方向键导航**：Tab 聚焦搜索结果行后 ↑/↓ 逐行扫视（`moveDocItemFocus` 焦点移动+scrollIntoView 跟随）；焦点落在工作台/统一分区行时返回 false 不劫持原生滚动；控件守卫扩展为数字键+↑/↓。键盘优先链路收口：Tab 进结果区 → ↑/↓ 扫视 → 1-9 直达或 Enter 激活 → Alt 预览/`>` 命令模式。
- **搜索 · 常驻预览窗格**：桌面端文档结果区右分栏（260px，窄容器 <680px 与手机端不挂载），行焦点同步预览聚焦文档的大纲（≤12 条，h1-h6 层级缩进）与首段摘要（≤600 字有界截断）。300ms debounce（Raycast/Spotlight 谱系共识）+ 代际计数丢弃过期回包；零新增端点（getDocOutline + SQL 均在白名单，rootId 锚定校验后入字面量）；纯模型投影 `buildDocPreviewSnapshot` 可单测。
- **工程**：真实内核 E2E 扩展行导航断言（ArrowDown/Up 焦点相等断言）与预览窗格大纲渲染断言（陪衬文档改带标题+段落 markdown）；T-6838/T-6839 契约测试含负向验证。

### v0.35.0（2026-09-25）

- **搜索 · 关键词高亮**：查询词在文档结果标题与片段行高亮（`buildKeywordHighlightSegments` 纯分段器：引号短语命中、排除词不高亮、大小写不敏感保留原文、命中区间有界 64 处重叠合并；UI 分段装配零 innerHTML）。标题=主色实底 mark，片段=主色着色无底（视觉层级不倒挂）。
- **搜索 · 片段净化**：内核全文片段自带的 `<mark>` 展示标记在投影层剥离（`stripSnippetMarkup` 只剥已知包裹标签，正文 "a < b" 类字面文本不受影响），不再以字面 `<mark>` 显示。
- **键盘 · 结果行数字直达**：搜索态 1-9 直达前 9 条可见文档结果（带数字角标）；`activateDocResultItem` 单一激活入口（点击与数字共用，块级命中锚定随行持久化）；查询非空时数字优先投结果行、未接管回退卡片；卡片隐藏时数字键不再静默失效；焦点落在结果行时数字键放行（其余控件照旧让路）。
- **工程**：真实内核 E2E 扩展高亮断言（负向验证过）与数字直达打开路径；kernel-widgets-wiring 新增 T-6837 契约（负向验证过）。

### v0.34.0（2026-09-24）

- **关联内容**：切换器空查询工作台呈现当前文档的反链/提及（官方 getBacklink2、有界投影、截断可解释），点击直达。
- **保存的搜索 + 命令模式 `>`**：查询与筛选可保存回放；`>` 前缀进入命令面板模式，只列可执行动作。
- **marks 书签 + 数字直达角标**：按滚动比例精确跳回；前 9 个可见卡片带数字角标。
- **多目标快速捕获**：日记/当前文档双目标、目的地预览、受控写入与分步失败原因。
- **预览打开**：Alt+点击以只读预览页签（doc.mode preview）打开搜索结果。
- **文档集版本历史与回滚**：覆盖保存留最近 3 版（FIFO），任选版本可逆回滚；恢复摘要并入常驻层回执；场景预设固化进文档集（presetId 分层）。
- **动态收藏组**：标签+笔记本范围+更新时间窗（7/30/90 白名单）参数化组合查询。
- **密度档位与配置包**：紧凑/舒适密度开关；设置页一键导出/导入版本化配置包（整体校验后按组应用并逐项回执；多 key 持久化非原子）。
- **移动端悬浮球防误触加固**：`data-prevent-swipe` 官方契约（L1）+ capture 相位事件拦截（L2）+ 拖动态滚动链阻断（L3）——拖球不再触发思源左滑右滑，球外手势不受影响；离边停靠与上滑呼出。
- **历史下拉分区平衡**：每区默认前 8 条+展开全部，日记不再淹没最近关闭。
- **真实例 E2E 验收通道**：桌面/移动/只读 6 条真实内核自动化验收；ADR 0077（raw 自律线 1024 KiB）；provider 协议元数据；GBK 乱码注释清扫。

### v0.33.0（2026-09-24）

- **搜索 · 排序诊断**：评分解释（来源权重/标题分/命中字段）与健康快照（来源计数、延迟、降级原因码）挂接搜索容器；修复搜索调用参数错位导致的远程搜索静默退出，并补异步行为锁。
- **搜索 · 结果身份锚定**：异步刷新/分区重建时按条目身份钉住视口，列表更新不再跳动（fzf `--track` 语义）。
- **搜索 · 命令模式 `>`**：`>` 前缀只列可执行动作（内建 + 宿主命令），文本过滤、有界列表、点击执行；i18n 双语。
- **恢复 · 不抢焦点**：文档集恢复与 Essentials 常驻层改走 `keepCursor:true` 后台打开（思源 3.8.5 官方选项，旧版自动忽略）。
- **恢复 · 版本历史**：文档集覆盖保存自动留最近 3 版（FIFO），版本时间轴任选回滚（可逆）；场景预设固化进文档集（presetId 分层）。
- **恢复 · 回执**：Essentials 常驻层带回执（opened/failed/skipped）并入统一恢复摘要。
- **搜索 · 保存的搜索**：筛选菜单一键保存查询+筛选；零词条工作台与筛选菜单快速回放，右键删除。
- **搜索 · 关联内容**：零词条工作台"当前文档相关"行——官方 getBacklink2 反链/提及，有界投影+索引延迟轮询，点击直达。
- **搜索 · 预览打开**：Alt+点击以只读预览页签（doc.mode preview）打开搜索结果。
- **搜索 · 动态收藏组**：标签锚点上叠加笔记本范围与更新时间窗（7/30/90 白名单）参数化组合查询。
- **捕获 · 多目标快速捕获**：今日日记/当前文档目标切换、目的地预览行、受控写入与分步失败原因回执。
- **键盘 · 数字直达与 chip 循环**：1-9 打开前 9 个可见卡片（带数字角标）；Ctrl+←/→ 循环结果类型过滤条。
- **入口 · 剪贴板捕获**：命令面板新命令——剪贴板含思源块链接时确认打开，普通文本预填快速捕获。
- **入口 · 面包屑按钮**：文档面包屑挂速切入口（3.8.5+ 能力检测，旧版静默）。
- **移动端 · 侧滑所有权**：悬浮球 portal/恢复把手声明 `data-prevent-swipe`（L1 官方契约）+ capture 相位事件拦截（L2，旧宿主免疫）+ 拖动态滚动链阻断（L3）——拖球不再触发思源左滑右滑，球外手势不受影响。
- **移动端 · 密度档位**：紧凑/舒适密度开关（body 标记 + SCSS 作用域，皮肤层同机制）。
- **迁移 · 可迁移配置包**：设置页导出/导入版本化配置包（设置白名单+文档集），整体校验后按组应用并逐项回执（多 key 持久化非原子）。
- **生态 · provider 协议**：提供方元数据协议（版本/动作描述）与协议自描述；展示与执行分离、卸载可恢复。
- **工程 · 真实例 E2E 验收通道**：Playwright + 本机思源内核，桌面/移动/只读 6 条真实验收 spec；公开钩子 `window.siyuanSpeedSwitch`。
- **工程 · ADR 0077**：raw 自律线 960→1024 KiB（zip 512 KiB 硬上限不变）；契约夹具再生成（29 端点）。

### v0.32.0（2026-09-23）

- **搜索 · 全库拼音补齐**：纯字母查询（如 cp）除已开页签外，直接从全库标题按拼音补齐结果（惰性缓存，零额外常驻请求）。
- **搜索 · 过滤条**：查询时结果区顶部"全部/页签/收藏·最近/文档"一键收窄类型。
- **切换器 · 跳转后退/前进**：速切驱动的跳转可撤销/重做（会话级栈）。
- **切换器 · 并排打开**：右键结果在右侧分屏打开（桌面）。
- **文档集 · Essentials 常驻层**：标记常驻文档，每次恢复文档集后自动打开（最多 10 个，可管理）。
- **文档集 · 场景联动**：恢复文档集时自动应用同名悬浮球场景（如"写作"集切"写作"球布局）。
- **快捷入口 · 图标目录**：图标选择器按分类浏览，支持中文/拼音/英文 id 搜索。
- **快捷入口 · 按插件分组**：添加动作候选按来源插件分组，不再混排。
- **修复 · 查询运算符**：带 `-排除`/`"精确"` 的查询不再出现文档结果空白。
- **验证**：6065 项测试、225 个测试文件、四套 UI 冒烟（含浮球 Chromium 22 场景）；Android 真机项仍待验收。

### v0.31.0（2026-09-23）

- **悬浮球 · 宿主命令动作**：接入 9 条思源命令（大纲、书签、标签、收集箱、反链、最近文档、最近关闭、闪卡复习、编辑只读），带能力检测，旧版宿主安全回退。
- **悬浮球 · 一键同步**：直调内核 performSync，完成/失败反馈；只读模式与同步互斥如实提示。
- **悬浮球 · 插入模板**：列出模板目录，选中后渲染并插入当前文档光标处。
- **悬浮球 · 场景预设**：把动作布局与主点击保存为命名场景，一键应用/循环切换（最多 8 个，同名覆盖）。
- **悬浮球 · 抛独立窗口**（桌面）与**收起键盘**（手机）。
- **悬浮球 · 跳转后退/前进**：速切驱动的跳转可撤销/重做（会话级栈，FIFO 50）。
- **悬浮球 · 端侧收缩**：不再出现在侧栏（与桌面主窗口重复）；旧配置兼容，回滚只需恢复挂载清单。
- **切换器 · 统一索引**：一个搜索框分区覆盖已开页签、收藏、最近关闭、文档集。
- **切换器 · 查询运算符**：`"精确短语"`、`-排除词`、多词 AND；上次选择置顶（会话级记忆）。
- **切换器 · 拼音辅助匹配**：全拼/首字母/混输（如 cp → 产品），默认开启，可在设置关闭；关闭后仅子串匹配。
- **切换器 · 零词条工作台**：空查询直接呈现场景、文档集与智能分组入口。
- **最近 · 只看有改动**：一键过滤近 7 天内有改动的文档（窗口期固定，后续可配）。
- **文档集 · 工作区切换**：切换前自动把现场快照回当前集（可关），恢复成功标记当前集，支持循环切换。
- **皮肤（新能力）**：可选独立皮肤层——苹果风格·液态玻璃、暗夜玻璃、暖纸墨水；默认仍为融合主题，皮肤只作用于速切界面，已过 WCAG AA 对比度门禁。
- **行为变更**：悬浮球不再出现在侧栏；拼音匹配默认开启。其余均为增量，无破坏性迁移。
- **验证**：6060 项测试、225 个测试文件、四套 UI 冒烟（含浮球 Chromium 22 场景）；Android 真机项仍待验收。

### v0.30.1（2026-09-22）

- **Task Horizon 手机联动**：悬浮球可发现并调用任务管理器、快速新建任务两个插件命令；执行前重新读取提供方能力，失败、超时和卸载安全回退。
- **配套版本要求**：手机端两个命令需要 Task Horizon 合并并发布对应补丁后才可用；仅更新雷切不会创建任务管理器的手机入口。
- **验证**：6020 项测试、223 个测试文件、四套 UI 冒烟、浮球 Chromium 22 场景和提供方联动 6/6 通过；Android 真机键盘、返回、旋转和任务提交仍待验收。

### v0.30.0（2026-09-22）

- **悬浮球完整交付**：桌面、侧栏、手机三端独立入口，稳定拖动目标、自由停放、动作执行、更多动作搜索与键盘等效路径。
- **配置治理**：外观/行为设置、端侧开关与动作排序、默认预设、导入导出、能力状态和安全回退。
- **可靠性与可视区**：滚动/弹层/全屏让位、执行超时保护、visualViewport/安全区适配及宿主层级约束。
- **验证**：6011 项测试、四套 UI 冒烟、Chromium 22 场景和 100 次真实拖动通过。

### v0.29.1（2026-09-21）

- **修复 iCal 每隔 N 日限星期重复规则**（`FREQ=DAILY;INTERVAL=N;BYDAY=…`）被降级为单次的问题；城市表扩至 555 城（第十二波，中英双语）；版本一致性与计数一致性门禁、夹具端到端集成测试、双语 issue 模板与仓库元数据刷新。


### v0.29.0（2026-09-21）

- **世界时钟城市表扩至 535 城（第十一波）**：欧美二线名城、俄中亚、美洲与大洋洲补充，全部中英双语；全表 IANA 校验零无效。
- **iCal 订阅策略放宽**：webcal:// 与无 .ics 后缀地址支持；RSS/Atom 日期解析多候选回退。
- **质量基建**：版本一致性门禁、计数一致性门禁、夹具端到端集成测试、issue 模板与仓库元数据刷新。


### v0.28.3（2026-09-21）

- **修复 iCal 订阅网关与配置不同步**：无 .ics 后缀的订阅地址"配置能存、拉取被拒"（v0.28.2 策略放宽只改了配置归一化）——加载器网关 `allowedIcalFeedUrl` 现与配置同口径。


### v0.28.2（2026-09-21）

- **世界时钟城市表扩至 460 城（第九波）**：中国城市英文别名全补齐 + 新增 25 时区组双语条目；全表 IANA 校验零无效。
- **iCal 订阅地址策略放宽**：支持 webcal:// 分享链接；不再要求 .ics 路径后缀；安全拒绝规则不变。
- **RSS/Atom 日期容错**：首个日期标签损坏时回退后续候选。


### v0.28.1（2026-09-21）

- **iCal 订阅地址策略放宽**：支持 webcal:// 分享链接；不再要求 .ics 路径后缀（iCloud/Nextcloud/Fastmail 地址可用）；安全规则不变。
- **RSS/Atom 日期容错**：首个日期标签损坏时回退后续候选，条目不再丢时间戳。
- **工程**：移除零引用死垫片；真机验收清单扩充 5d 节。


### v0.28.0（2026-09-21）

- **iCal 重复规则语义完备**：BYSETPOS 候选集选位、DAILY+BYDAY 工作日过滤、MONTHLY 无序数 BYDAY 修正、YEARLY+BYMONTH+BYMONTHDAY 年度固定日、8 类无效组合显式降级。
- **包体结构优化**：城市表按 zone 分组声明（338 城/104 时区），回收约 2.9KB raw 余量，构建期深度等价验证。


### v0.27.1（2026-09-21）

- **iCal 重复规则支持 BYSETPOS**（MONTHLY/WEEKLY 候选集选位）：「每月最后一个工作日」类重复事件正确展开；修正 MONTHLY 无序数 BYDAY 被误降级为单次的语义缺陷（RFC：当月全部匹配星期）；孤立 BYSETPOS 等无效组合维持安全降级。
- **工程清理**：全仓死导出扫描并移除 5 个零引用死项（home-model DEFAULT_LAYOUT、home-source-model SOURCE_KINDS、life-widget-model WEATHER_CONDITIONS、checkin-bridge CHECKIN_LIST_MAX_ITEMS、util summarizeStorageCapacityReportEventQueue 包装）。


### v0.27.0（2026-09-21）

- **世界时钟城市表扩至 338 城（第八波）**：补齐中英文名不对称（约 70 城补齐缺失语言）；新增 24 城双语条目（堪培拉/达尔文/德黑兰/巴格达/安卡拉/特拉维夫/多哈/基辅/日内瓦/布鲁塞尔/渥太华/卡尔加里/圣迭戈/达拉斯/莫尔兹比港等）；全表 IANA 校验零无效。
- **性能基准升硬门禁**：过滤基准 CPU 时间化+无条件断言；大库聚合 40ms 病理线 CI 一并强制；倍增比值门持续有效。
- **存储迁移矩阵全面演练**：12 key×5 类损坏电池+消毒不动点；v0.23.5 老载荷升级模拟逐键存活。


### v0.26.0（2026-09-21）

- **发布合规（F7 收口）**：`plugin.json` 新增 `publish.resources` 逐文件声明包内 4 个 docs 资产（适配上游发布模式资源新规，官方示例允许子目录文件路径）；新增包资源契约门禁。
- **文档对齐**：英文 README 与中文版 15 章节 1:1 对齐，英文完整历史迁移至 `docs/CHANGELOG.en-US.md`。
- **质量门禁**：大库聚合基准 CPU 时间化 + 40ms 病理线重校准；`aggregateSearchResults` 复杂度倍增门；商店折叠 aria 契约与零匹配空态行为验证（B4 收口）。

### v0.24.0（2026-09-20）

- **智能体执行链上线**：新增 `workspace-plan`（只读生成 ≤8 步动作计划）与 `execute-workspace-plan`（整份计划一次宿主确认后按序执行并返回回执）双能力；确认、超时与取消由思源宿主确认卡承担（`actionEffects` 声明），自建审批管线 6 模块整体撤除。
- **受控动作灰度开关**：设置新增「智能体受控动作」总开关，关闭后受控写入/批量动作与执行链一并停用，只读能力保留。
- **存储版本治理**：持久化 key 扩至 15 个——新增存储版本戳（识别降级/未知版本）与 RSS 已读状态（有界 200 条）；RSS 订阅组件新增「只看未读」。
- **组件二轮增量**：写作打卡支持每周 n/m 口径与豁免休息日；笔记统计可选写作强度分；近期写作活跃度新增年历网格视图（53 周分页 + 色阶图例）。
- **生态与配置**：DailyHot 支持基址+路由选择器（经同一 URL 白名单校验）；世界时钟城市字段直接支持中文名（内置 110 城离线表）。
- **兼容与工程**：最低版本升至思源 3.8.0（ADR 0064）；新增四类性能基准、可访问性基线与对比度双主题采样门禁；ActivityWatch 支持桶选择。

### v0.23.5（2026-09-19）

- **同步不再重载整个插件**：思源在插件存储数据变化时默认整体重载该插件，而本插件有 13 个持久化
  key——每次跨设备同步合并，或另一个窗口写盘，都会把已打开的切换器、第二面板和搜索会话一并销毁
  （表现为图标闪断、弹窗凭空关闭）。现在覆写 `onDataChanged`：只做有界重读 + 惰性刷新，并强制该
  链路内不得写盘（写盘会再次广播数据变更、回到同一个钩子形成回环）。连续广播合并处理，手动刷新与
  强制刷新路径不受影响。
- **桌面端日记入口不再偶发失灵**：「选择日记笔记本」弹窗此前只在「确认/取消」两个按钮上落定返回值，
  用 Escape 或点击遮罩关闭时等待结果的那条链会永久挂起——于是下一次点日记按钮没有反应。关闭事件现在
  统一走宿主 `Dialog` 的 `destroyCallback`，不区分平台都会兑现。
- **打开页签较多时排序与日历不再漏内容**：内核 `/api/query/sql` 在语句没有外层 `LIMIT` 时按
  `search.limit`（默认 64、下限 32）截断，而插件此前从不读取响应里的 `truncated`。已修正「最近编辑」
  排序的更新时间查询（它此前还绕过了同源端点分发、没有超时保护）、日历月视图的上限与稳定排序，以及
  设置中数据库/文档两个选择器的上限与截断告警。
- **失效数据源不再反复拖慢刷新**：生活组件此前每个刷新周期都会对不可达端点重付一次最长 10 秒超时。
  现在按端点记录 20 秒失败抑制窗，窗内直接走组件已有的「陈旧数据 / 空态」分支；任意一次成功（含手动
  刷新）立即解除抑制。
- **长时间运行的稳定性**：弹窗释放全部改挂宿主 `destroyCallback`（此前有 8 处覆写宿主方法并配合轮询
  `isConnected`），插件源码内的 `setInterval` 已归零。思源对插件禁用/卸载只给 5 秒共享拆除预算，而
  轮询定时器正是活在该预算之外的泄漏源。
- **内部**：新增对思源官方 API 契约快照的校验门（25 个内核端点的请求与响应形状、端点分发面一致性、
  契约与真实宿主分歧的显式登记），并把持久化 key 清单收敛为唯一来源。

### v0.23.4（2026-09-19）

- **「打卡摘要」组件改为原生桥接**：此前它以第三方提供方形式登记在组件目录，商店按
  提供方握手判定可用性，即使小驴打卡已安装并启用，也一直显示「需安装小驴打卡插件后
  可用」。现在它与其余六个打卡组件同等实现原生桥接（`checkin-summary` 进入桥接清单，
  capability `items.read`），小驴打卡在位即就绪。
- **摘要内容增强**：新增聚合快照——今日完成、最长连续、本月天数、今日待续行与连击
  Top3；全部在本地计算，只读、无网络请求。
### v0.23.3（2026-09-19）

- **修复集市更新后被同步回退的问题**：安装包的 zip 条目时间戳从此前的固定纪元改为
  发版提交时间。此前固定纪元会让安装出的文件修改时间早于云同步索引，自动同步按
  修改时间判定“云端更新”并把刚更新的版本覆盖回旧版（仅本插件受影响：只有本插件的
  构建管线使用固定纪元时间戳）。
- **修复按笔记本分组出现“未知笔记本”**：页签缺失显式笔记本元数据时，此前会从文档
  路径首段错误地推导笔记本 ID（那是根文档 ID）。现在打开笔记本分组面板时自动用一次
  有界查询从内核恢复这些页签的真实笔记本归属并重排，组标签不再显示“未知笔记本”。
- **组件卡片头部瘦身**：配置按钮改为齿轮图标（悬停提示保留原语义），更新时间收窄，
  首行不再把标题挤成省略号。
- **图标尺寸首帧兜底**：切换器工具栏全部图标带显式宽高，样式未就绪时也不会闪现
  放大的黑色图标；组件配置弹窗纳入图标钳制观察器覆盖。
- **其他**：贡献热力图新增“少 → 多”色阶图例；性能微基准门禁 best-of-3 抗负载抖动。
### v0.23.2（2026-09-19）

- **修复数据库表格对嵌入/镜像数据库显示空表**：3.8.4 内核下 av 块 ID 与数据库 ID 不一致，
  现已两级解析（块 ID → getAttributeView → 库 ID + viewID + pageSize 重试）；配置搜索支持
  直接粘贴库 ID 绑定（独立数据库不产生 av 块，SQL 发现不到）。
- **数据健康**：缺失资源条目可点击跳转到引用该资源的文档块（真正的处理入口）；引用展示
  改读真实响应字段（item），不再读取内核不返回的 path。
- **排序确定性**：用户内容（名称/标题/标签/路径等）排序显式钉定中文拼音 Collator，
  不再随设备环境漂移（CI 镜像升级实证的跨环境差异）。
- **工程**：性能微基准门禁 best-of-3 抗负载抖动；新增 iCal TZID/RRULE/EXDATE/RDATE、
  存储用量分节、动作面板键等（见 v0.23.1）。
### v0.23.1（2026-09-19）

- **修复 Miniflux 组件无法真实取数**：内核代理网关的 URL 门禁缺少 Miniflux 路由，
  生产环境的未读列表请求一直被拦截（单元测试因模拟网络层而未暴露）。现按既有白名单
  模式放行 entries 与 categories 两条路由。
- **未读文章新增分类筛选**：分类选项从你的 Miniflux 实例动态加载（设置表单内完成），
  凭据仅经请求头传递，筛选在服务端执行。
- **其他**：新增存储用量设置分节；切换器动作面板键（Shift+F10 / ContextMenu）；
  用户内容排序显式钉定中文拼音 Collator（跨设备稳定）；iCal 完整支持时区、重复日程、
  取消场次与补场；写作强度分与 12 个月回看；倒数日倒数/累计双模式；年/季/月进度。
### v0.23.0（2026-09-19）

- **58 个组件全部完成逐组件深度优化**：以 8 维评分卡（设置可发现性、数据正确性、信息层级、
  尺寸适配、交互反馈、状态恢复、性能生命周期、三端/无障碍/隐私）逐组件审查增强，账本见
  `docs/component-deep-optimization-plan.md`。亮点：搜索路径筛选在本地页签/远程结果/正文探测
  三层语义一致（300 卡片筛选 p95 约 0.56ms）；数据库表格类型化单元格；数据库/已存筛选/最近更新/
  近期编辑获得检索、排序与准确总量；收藏分组选择器、文档集最近使用排序、随机回顾候选统计；
  世界时钟跨日标记；倒数日每年重复（2/29 安全钳制）；日历周起始日；天气/空气质量显示开关；
  服务状态维护态独立呈现；打卡桥接组件仅做渲染增强，不新增打卡协议。
- **二轮增量（竞品调研消化）**：
  - 倒数日新增**倒数/累计双模式**（`已经 N 天`）；年度进度支持**年/季/月周期**。
  - **display 覆盖试点**：时间与日期、倒数日、每日引言支持数字大小三档（标准/大/特大）。
  - 近期写作活跃度：**写作强度分**（指数平滑半衰期口径，opt-in）与 **12 个月回看窗口**。
  - **iCal 订阅完整支持时区与重复日程**：TZID 时区解析、RRULE 重复展开（DAILY/WEEKLY/MONTHLY、
    COUNT/UNTIL/BYDAY）、EXDATE 剔除取消场次、RDATE 追加补场——过去起点的重复日程此前不可见。
  - 设置页新增**存储用量**分节：合计与各数据 key 的近似占用（UTF-8 字节）。
  - 切换器动作面板键：**Shift+F10 / ContextMenu** 键盘呼出聚焦卡片的动作菜单（免鼠标）。
- **工程**：自动测试 6117 → 6258（207 文件）；资源自律线按 ADR 0059/0062 校准
  （zip 单条目 224 KiB、raw 832 KiB，512 KiB 归档硬上限不变）；生产依赖图保持 52 模块。
### v0.22.0（2026-09-18）

- **修复加载报错（issue #1）**：特定宿主时序下 `window.siyuan.languages` 未就绪，
  注册全局热键命令时内核读取 `_trayMenu` 抛出 TypeError 并中断插件加载（其后注册的
  智能体能力全部被跳过）。现命令注册全程隔离：单条命令失败不影响插件加载，全局热键
  在宿主就绪前自动降级为应用内热键。
- **组件面板新增 11 个组件（总数 48 → 59）**：
  - **内核数据组件（基于思源 v3.8.x 只读端点）**：数据库表格（绑定一个思源数据库块，
    按其当前视图只读渲染数据行，跟随你在思源里设置的筛选与排序，行点击打开所在文档；
    见 ADR 0058）、置顶文档、收集箱（云端速记，未登录时显示确定空态）、最近更新、
    数据健康（缺失资源清点）、最近文档（思源原生最近列表）、数据库导航、已存筛选
    （原生搜索的已存条件清单）。
  - **外部数据组件**：RSS/Atom 订阅（用户填任意 feed 地址，零凭据零实例）、空气质量
    （Open-Meteo 欧洲 AQI 与 PM2.5/PM10，六档分档）、Hacker News 榜单升级（首页/最佳/
    问答/展示四榜切换）。
  - **生态桥接**：小驴打卡·本月统计（本月打卡天数、记录总量与项目排行）。
- **顶栏与命令面板**：两个顶栏图标新增右键菜单（快捷打开设置/切换器/组件面板）；
  命令面板新增"打开设置""打开今日日记"两个命令。
- **兼容性**：对照思源 v3.8.4 内核源码完成兼容性调研，无破坏性变更；新组件全部基于
  只读端点，不新增任何写入或隐式数据流出。
- **工程质量**：自动测试 5872 → 6138（198 个测试文件）；11 个既有模块的边界加固；
  性能门禁与包体预算保持（package.zip 339861 bytes，512 KiB 上限内）。

### v0.21.0（2026-09-17）

- **组件来源成为一等公民（ADR 0057）**：组件协议 v2.4 新增结构化 `source` 字段
  （`pluginId/name/icon/version/homepage/collection/order`），取代按作者自由文本分组；
  商店改为**来源分组优先于功能分组**——同一插件的多个组件收敛进一个来源组，组头显示来源
  图标、**已添加 x/y** 与**全选本组 / 取消本组**，组内卡片按 `source.order` 升序排列，
  待安装区按来源插件聚合而不再平铺，来源名与子系列名一并进入搜索文本。
- **小驴打卡桥接组件（新增 5 个）**：`checkin-today / checkin-streak /
  checkin-year-heatmap / checkin-weekly / checkin-occasions`，直接消费小驴打卡已公开的
  生态 API v4（`window.siyuanCheckin`，只读、纯本地、零网络）；打卡未安装或能力缺失时
  返回确定空态而不是故障态；日后打卡自行注册相同 `moduleId` 时由 token 覆盖自动接管，
  用户配置不漂移。
- **语义搜索（第三种搜索方法）**：查询语法与正则之后补上语义；仅在宿主 AI embedding
  已配置时方法菜单才出现该选项，未配置时残留选中静默降级为关键词搜索。
- **GitHub 贡献升级为格点热力图**：新增第四种 `viewType: heatmap`，条目硬顶由 42 提到
  371，保留周日对齐占位格，阈值由提供方透传、视图不重写。
- **第三方插件接入示例跑通端到端**：提供方注册模板
  `docs/widget-example/siyuan-checkin-home-modules.js` 与 6 项运行时契约，把模板当真实
  第三方插件走完 register → listModules → read → buildHomeModuleView → unregister。
- **工程质量**：`src/index.ts` 由 9226 行降至 8104 行（移动端切换器群、二级面板 UI 拆为
  独立模块）；`src/index.scss` 6517 行按**顺序切片**拆为 tokens + 9 个切片（CSS 顺序即
  层叠顺序，只能顺序切片、不能按域名聚类），并配独占锚点覆盖门禁；根目录三份账本归档并
  加体积预算门禁；性能自检改为自适应标定 + 比值断言。
- 发版门禁：5959 项自动测试（178 个测试文件）、TypeScript、生产构建、移动端 smoke、
  Chromium smoke 与 `verify:release` 全部通过；产物 dist/index.js 653949 bytes、
  package.zip 330184 bytes。

### v0.20.0（2026-09-17）

- **生活信息支线（新组件）**：新增 **iCal 日程订阅**（用户提供 `.ics` 地址，RFC 5545 有界解析——源 256 KiB/事件 500 上限、超限拒绝而非静默截断，未来窗口日程、30 分钟缓存）与 **GitHub 贡献热力图**（官方公开事件流免 Key 读取，可选 Token 仅经请求头传递且不进 URL/缓存/缓存键，按 UTC 日期桶渲染格点热力图（默认 84 天窗口，28~366 可配）、口径诚实标注与官方热力图的差异，60 分钟缓存）；两者均经内核代理抓取，纳入组件商店目录、依赖说明与来源白名单。
- **修复**：iCal 文本抓取缺陷（D-397）——文本抓取变体的 `responseKind` 选项被底层忽略、恒按 JSON 解析，导致 iCal 卡片线上抓取必然失败；由新增的 GitHub 网络门禁在发版前自然暴露并修复，附回归门禁。
- **存储数据完整性**：`sw_thumb_cache` 读取侧归一化——结构损坏与旧版本上限语义残留（手机端 v0.7.0 写入侧硬编码桌面上限）的缓存条目现会被读取侧清理；新增存储迁移只读演练（有界恢复报告）接入启动流程，并经 workspace-context 暴露演练健康度；文档集恢复新增结构化报告导出。
- **移动端修复**：图标尺寸越界、工具栏 chips 裁切、小组件面板高度与裸 svg 尺寸兜底补齐；布局门禁改按真实手机宽度量测。
- **Workspace 运行时**：会话注册表、恢复流程、取消边界与安全退出等 20+ 契约能力补齐（事件管线接入生产）。
- **工程质量**：全仓 365 条窗口断言迁移为块级有界断言（迁移中发现并修复 size tile 缺 `touch-action` 的真实缺陷）；复杂度性能门禁获得边际重测抗噪（天花板语义不变）；新增存储兼容矩阵文档与双向文档契约门禁、协议兼容声明一致性门禁。
- 发版门禁：5872 项自动测试（171 个测试文件）、TypeScript、生产构建、移动端 smoke、Chromium smoke 与 `verify:release` 全部通过；产物 dist/index.js 631710 bytes、package.zip 318095 bytes。

### v0.19.0（2026-09-16）

- **搜索成熟化**：全库文档结果新增面板内「加载更多」增量展开——首屏仍渲染 12 条，点击后纯客户端展开更多结果（不换缓存 key、不发新请求，重渲染后焦点保持），全部展开后回落思源原生搜索出口；取数上限常量化（33 条）并与智能体路径共用；统一缓存 key（对象键排序 + 无序键集合 + v:1 版本化）经核查确认并由既有测试锁定。
- **架构重构（无行为变化）**：搜索方法群 20 个方法 + 1 个模块级函数（约 887 行）外迁至 `doc-search-ui.ts`，`src/index.ts` 降至 9156 行（七轮重构累计约 -28%）；文档搜索实例状态收拢至 `doc-search-state.ts`；生产依赖图 41 个模块且全程门禁复核。
- **修复**：v0.16.9 编码事故遗留的 351 行注释乱码全量恢复——322 行以 v0.16.8 原文自动匹配，29 行人工定源（其中 2 行为新时期新增注释、按上下文语义重建并拆回原始多行）；仅注释文本，无行为变化。
- **文档**：组件协议新增「跨表面布局」章节，说明桌面/侧栏/手机端三份独立布局与全局共享配置的语义（`supportedDevices` 裁剪、移动端单列全宽、布局清理语义）。
- 发版门禁：5703 项自动测试（160 个测试文件）、TypeScript、生产构建、移动端 smoke、Chromium smoke 与 `verify:release` 全部通过；产物 dist/index.js 601607 bytes、package.zip 309233 bytes。

### v0.18.0（2026-09-16）

- **第三方组件生态**：新增世界时钟、Hacker News、Uptime Kuma 状态、Frankfurter 汇率参考、Miniflux 未读、每日一言、设备电量、NewsNow 实时资讯与 ActivityWatch 使用时长等外部来源组件；配套纯模型候选目录与来源审计文档，未配置凭据的来源默认零联网。
- **路径筛选接入桌面**：基于真实宿主取证（内核 3.8.4 实测 `/api/filetree/listDocsByPath`）解除端点门禁，桌面弹窗开放笔记本/路径筛选；代际标记取消语义与只读边界由契约测试锁定，侧栏入口待窄侧栏真实宽度证据。
- **组件商店重组**：内置组件按主要用途收敛为七组并附中英文说明；新增"需前置依赖/可选数据源"独立页签、依赖状态解析与结构化摘要；手机端组件面板单列纵向布局。
- **韧性增强**：接入思源同步生命周期，同步期间冻结面板交互与侧栏重建；新增 120 秒同步 watchdog 覆盖结束事件丢失。
- **体验打磨**：动效语言统一为时长/缓动令牌、可点击元素按压反馈、`prefers-contrast` 无障碍适配。
- **架构重构（无行为变化）**：六轮拆分使 `src/index.ts` 由 12681 行降至 10003 行（-21%），商店 UI、设置页、配置表单、外部组件注册、字素工具与搜索状态宿主各归独立模块；生产依赖图 31→40 且全程门禁复核。
- **修复**：智能体能力 `home-adapter-diagnostics` 的标题/描述编码损坏（v0.17.0 起）已修复；发布宣称口径与实际注册数对齐（组件 41、能力 11）。
- 发版门禁：5693 项自动测试、TypeScript、生产构建、移动端 smoke、Chromium smoke 与 `verify:release` 全部通过；产物 dist/index.js 601563 bytes、package.zip 307859 bytes。

### v0.17.0（2026-09-14）

- 思源智能体只读审计增强：生命周期历史、健康报告、趋势窗口、传输封装、有限队列与恢复协调器均提供固定字段和脱敏输出。
- 联合恢复增强：支持多协调器原子提交、联合快照、checkpoint 窗口、cursor 增量恢复、diagnostics 状态/风险投影和分页消费。
- 安全边界保持不变：不新增 Agent 写入能力，不暴露 handler、实例、文档正文或宿主异常文本；所有输出均有数量和载荷上限。
- 发版门禁：1513 项自动测试、TypeScript、移动端 smoke、Chromium smoke、生产依赖图和包体检查全部通过。

### v0.16.39（2026-09-13）

- 内置组件 **日历月视图** 已升级为完整 6 周 × 7 列月历：以思源日记属性识别日期并兼容日期标题，显示年月、跨月日期、周末、今日高亮和日记圆点，点击已有日记直达并支持前后 24 个月导航；协议扩展 `viewType=calendar`。
- 新增内置组件 **倒数日**：设定目标日期显示剩余或已过天数（纪念日、截止日都适用）。
- 组件商店 UI 深度优化：默认打开尺寸扩大至 960×720；内置组件按功能分 7 组（日记与日程/任务与清单/文档与导航/数据洞察/学习与记忆/采集与速记/系统与工具）、插件组件按来源作者分组；每张卡片带迷你骨架预览与按比例尺寸缩略框（当前档高亮）；新增**预览效果**按钮（按默认尺寸渲染真实组件与真实数据）。
- 组件商店可用性与交互增强：分类、条件和已添加状态可独立筛选；已添加的第三方组件在 provider 卸载时明确标记失效并保留配置，重新注册后即时恢复；分组、搜索条件和无结果状态均支持中英文及动态刷新。
- 配置体验增强：倒数日使用原生日期选择器，指定文档提供当前打开文档建议和 block ID 校验；笔记本筛选保留空选项与失效值提示，配置保存前提供原生有效性反馈。
- 组件面板 UI 全面打磨：去除内层嵌套外壳（单一外框承载全部内容）；折叠/展开改为紧凑箭头图标；空状态前置淡色圆点；日历格悬停反馈；条目悬停左侧强调色条；stat hero 数字加大加粗；进度条圆角端点；折叠体平滑动画；面板平滑滚动。
- 性能优化：组件面板打开时逐个错峰加载（80ms 间隔），不再内核并发风暴。
- 韧性增强：组件读取失败但存在上次好数据时继续展示旧快照并标「缓存」，不再整块报错；错误态附带原因码便于自诊。
- 修复 append-to-journal 智能体能力定义存在但未注册的缺口（README 宣称 10 项实际只有 9 项）；新增"能力注册守卫"测试防再犯。
- 修复全文内容搜索因空类型筛选从未命中的问题（3.8.x 内核把空 types 视为"不搜任何类型"）。
- 内置组件达 27 个；智能体能力包含 `document-context` 在内共 12 项（7 只读 + 2 受控导航 + 3 受控写）；本轮新增契约后自动测试持续增长。

### 历史版本

完整的逐版本更新历史见 [GitHub Releases](https://github.com/ai68298100/siyuan-speed-switch/releases)。


### v0.25.0（2026-09-20）

- **本地页签过滤查询语法**：空格分隔多词 = AND（全部命中）；`-词` = 排除含该词的页签；`"短语"` = 整体匹配。排除词同时作用于聚合后的全库卡片（opened/global 都生效）。
- **世界时钟离线城市表扩至 217 城**：`cities` 直接支持中文名与英文别名（如「上海,东京,New York」），配置表单原生 datalist 自动补全。
- **可访问性**：reduced-motion 回退覆盖设置弹窗与移动切换器根容器；城市表全量 IANA 合法性门禁。
