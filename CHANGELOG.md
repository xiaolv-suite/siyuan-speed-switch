# 小驴雷切（Lv Speed Switch）更新日志

完整中英文版本更新历史请参阅：
- 中文完整日志：[docs/CHANGELOG.md](docs/CHANGELOG.md)
- 英文完整日志：[docs/CHANGELOG.en-US.md](docs/CHANGELOG.en-US.md)

---

### v2027.1.1（2027-01-02）

> 承接 `v2027.1.0`。本版为 2027.1.1 收尾版之雷切仓：接入 `lv-boundary-schema` 兼容读门禁与真历史快照（PR #146），同步 kit #109 T-W3-13 PR2 投影（host-readonly + bounded-log，PR #145），包体预算按实测只降收紧（PR #144），并回写 v2027.1.0 Release sidecar 与 readiness 文档（PR #143）；本升版 PR 仅同步版本与发布文档。不改用户功能语义、用户 Markdown 与数据、lv-kit 托管文件本身、pins、预算阈值；tracked `package.zip.sha256` 已按 v2027.1.1 Release 实际资产回写。完整历史见 [docs/CHANGELOG.md](docs/CHANGELOG.md)。

- **兼容读门禁与真历史快照（PR #146）**：新增 `src/compat-read-gate.ts`，悬浮球设置 v0 / 文档集 v0 兼容迁移、config pack 仅 v1，未知/未来/非法版本经 kit #99 fail-closed 并透传原文隔离回调；接入 `floating-ball-settings-model` / `document-sets` / `config-pack-model` / `storage-sync` / `storage-migration` / `settings-sections` 加载与导入路径；新增 7 份真历史快照夹具与 `tests/compat-read-gate.test.cjs` 14 项门禁测试。
- **2027.1.1 kit 投影（PR #145）**：kit #109 同步根仓 T-W3-13 PR2 投影（host-readonly + bounded-log），`.lv-kit.lock.json` 同步哈希（不手改托管文件）。
- **包体预算收紧（PR #144 / #146）**：gzip ratchet 基准 388,340→349,301 B（新 ratchet 356,287 B），归档预算按实测定为 1,382,400 B（1,350 KiB），仍低于 v2027.1.0 发版基线；本升版 PR 不改预算阈值。
- **发布文档回写（PR #143）**：tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2027.1.0 Release 实际资产（release id 506662724）回写，本轮保持该官方 sidecar。
- **版本与文档**：`package.json` / `plugin.json` / `src/constants.ts`、双语 README、ROADMAP、双语 CHANGELOG、`CHANGELOG.md`、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 同步 `2027.1.1`；新增 `docs/releases/release-notes-2027.1.1.md` 与 `docs/v2027.1.1-change-log.md`。
- **本地构建快照（2027-01-02，Windows TZ=UTC）**：`dist/index.js` 1,205,324 B（gzip 353,263 B）、`dist/index.css` 545,524 B、`plugin.json` 2,565 B（version `2027.1.1`）、`package.zip` 1,377,852 B / SHA-256 `e6b33b8f9bdb393bcc0b80006555101a94f39dd7f99438ce348f3306e49bd214`；`package.zip.sha256` 与 `docs/release-readiness.md` 已按 Release 实际资产回写
- **发布回执**：v2027.1.1 已由 tag CI 发布 GitHub Release（release id 507096774，published 2027-01-02T01:08:53Z）；Linux CI 构建 `dist/index.js` 1,205,325 B、`dist/index.css` 545,524 B、`package.zip` 1,377,846 B / SHA-256 `b91f48086e1d8c54854830a21aee39f11bfb8f2dbe50256de671524fa2767f75`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `9687863fffbcdf62ca9e0d50e963141c6e357e736cb04e9430a2a4bffa5ebc19`）与 `release-provenance.json` 8,360 B / SHA-256 `d5043b79851149d7aea9a5ee073b51f372dc9c289231b9201dab9cf68c56af89`；另附 `index.css` 545,524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1,205,325 B / digest `fe658358c77c462f297838b0add74abb97037593e4f8db3d9597b78d6d6b0cfe`、`plugin.json` 2,565 B / digest `93bb6783fa14111bd199c07e3e0e1ce3a2a9a725fa9e017afeaa1a47cb5d2cd2`；本地 Windows 快照与 Release 字节数差 6 B、散列不同，以 Release 为准；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2027.1.0（2027-01-01）

> 承接 `v2026.12.75`。本版为 2027.1.0 统一发版之雷切仓：四原语加固与 B8 bridge fail-closed 投影落地（kit #99/#100、kit #102），`gist-secrets` 与外部命令写入接入 `isHostReadOnly` 只读守卫，诊断/历史/会话/外部命令日志接入 bounded-log 有界裁剪；完成 JS→TS 70/70 迁移与 T-W4-07 PR4 共享内核端点契约接入；同步 2027.1.0 `!important` 基线 6,697/138。不改用户功能语义、用户 Markdown 与数据、lv-kit 托管文件本身、pins、预算阈值；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2027.1.0 Release 实际资产回写。完整历史见 [docs/CHANGELOG.md](docs/CHANGELOG.md)。

- **四原语首批接入（PR #139）**：`isHostReadOnly` 守卫覆盖 `gist-secrets` 与外部命令 `checkin.record`（只读时以 `host-readonly` 拒绝）；bounded-log `trimBoundedLogEntries` 接入 `agent-capabilities` 诊断、`agent-readonly-audit` 历史、`agent-workspace-runtime` 队列/事件/会话；新增 `trimExternalCommandJournal`（上限 512 条 / 24h TTL，保留未确认 `status=unknown` 预约）并接入 `external-command-receiver` 与 `lifecycle-commands` 存取裁剪；新增 `tests/four-primitives-integration.test.cjs`。
- **2027.1.0 kit 投影（PR #134 / #137）**：kit #99/#100 同步 T-W3-13 四原语加固与 B8 bridge fail-closed；kit #102 同步 host-readonly 投影（含 `lv-secret-host` / `lv-ai-router`）；`.lv-kit.lock.json` 同步哈希（不手改托管文件）。
- **JS→TS 70/70（PR #133 / #135 / #136 / #138 / #140）**：batch1–batch4 与 `snippet-studio-model` / `snippet-studio-ui` 迁移为 TypeScript，70/70 收口。
- **T-W4-07 PR4 共享内核端点契约（PR #141）**：接入共享内核端点契约测试、4.0 schema 字段级 diff 与 `scripts/kernel-contract-probe.cjs` 探针，扩展 `tests/kernel-endpoint-contract.test.cjs`。
- **红线基线**：`scripts/important-baseline.json` 同步 2027.1.0 `!important` 基线 6,697/138（跟根仓 PR #98）。
- **版本与文档**：`package.json` / `plugin.json` / `src/constants.ts`、双语 README、ROADMAP、双语 CHANGELOG、`CHANGELOG.md`、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 同步 `2027.1.0`；新增 `docs/releases/release-notes-2027.1.0.md` 与 `docs/v2027.1.0-change-log.md`。
- **本地构建快照（2027-01-01，Windows TZ=UTC）**：`dist/index.js` 1,192,026 B（gzip 349,301 B）、`dist/index.css` 545,524 B、`plugin.json` 2,565 B（version `2027.1.0`）、`package.zip` 1,374,020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`；`package.zip.sha256` 与 `docs/release-readiness.md` 已按 Release 实际资产回写
- **发布回执**：v2027.1.0 已由 tag CI 发布 GitHub Release（release id 506662724，published 2027-01-01T16:27:51Z）；Linux CI 构建 `dist/index.js` 1,192,026 B、`dist/index.css` 545,524 B、`package.zip` 1,374,020 B / SHA-256 `9aa9a2fc73edf8a05b66a3d17f7c4eb3d0f5900658c1ac1ea481436148936c9f`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `a1941bf8b464e3c071080b9676dd994fea17b4e9736dd983f2cf61942375ad0a`）与 `release-provenance.json` 8,360 B / SHA-256 `d1f09d05e3b76a6fea2902ff543e5732fcb3f95622e894e2fb6d1e6647b6751a`；另附 `index.css` 545,524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1,192,026 B / digest `0e552dc35ef635219a49f684bd664d6872e56e84a6bcb93aebc6698813710c1b`、`plugin.json` 2,565 B / digest `57852ec377d3459022f83a365df28f1e910838d9e15f4a57c0458baa1b6caa6a`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.75（2027-01-01）

> 承接 `v2026.12.74`。本版为 12.75 八仓修复发版（PR #129）：修复 B7 图标属性注入（统一收敛图标 ID 白名单与 DOM `setAttribute` 输出）与 B4 Gist 密钥并发写入（迁移至 `lv-secret-host` 锁内 `getConf` 回读合并与写后核验）；同时同步 12.75 Stage B lv-kit 投影（`lv-sync-safe-persist` 安全卸载冲刷与看门狗、`lv-batch-write` i18n 文案与撤销前置校验、`lv-http` 错误体超时收口）。不改用户 Markdown 与数据、lv-kit 托管文件本身、pins、预算阈值；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2026.12.75 Release 实际资产回写。完整历史见 [docs/CHANGELOG.md](docs/CHANGELOG.md)。

- **B7 图标属性注入修复（PR #129）**：`resolveIconFallback` 白名单收紧为 `/^icon[A-Za-z0-9_-]+$/`；`switcher-cards` / `action-palette-ui` / `mobile-switcher-ui` / `platform-dom` / `protyle-sidebar-host` 统一收敛图标 ID，改用 DOM `setAttribute` 或白名单拼接输出，补充注入回归单测。
- **B4 密钥并发写入修复（PR #129）**：`gist-secrets` 迁移至 `lv-secret-host`（`owner: siyuan-speed-switch`，槽位 `lv_raikiri_gist_token`），锁内 `/api/system/getConf` 新鲜回读合并、写后核验并保留 `postKernel` / `fetchImpl` 适配与本地缓存更新，新增并发双写者回归。
- **12.75 Stage B lv-kit 投影**：`lv-sync-safe-persist` 新增 `maxSyncingMs` 看门狗（默认 60s）与 `dispose({flush:true})` / `disposeAsync()` 卸载前冲刷（B1）；`lv-batch-write` 支持 i18n 文案注入、撤销前置校验并复用 `stableHash`；`lv-http` 错误体读取纳入同一超时/取消窗口；`.lv-kit.lock.json` 同步哈希。
- **版本与文档**：`package.json` / `plugin.json` / `src/constants.ts`、双语 README、ROADMAP、双语 CHANGELOG、`CHANGELOG.md`、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 同步 `2026.12.75`；新增 `docs/releases/release-notes-2026.12.75.md` 与 `docs/v2026.12.75-change-log.md`。
- **发布回执**：v2026.12.75 已由 tag CI 发布 GitHub Release（release id 506320805，published 2027-01-01T09:36:58Z）；Linux CI 构建 `dist/index.js` 1204618 B、`dist/index.css` 545524 B、`package.zip` 1377583 B / SHA-256 `a8e1a9f6b5999cb99ae4b748557a423cb12eb4cb43f0cd2b1414327ecc055610`；Release 资产含 `package.zip`、`package.zip.sha256`（78 B `<hex>  package.zip` / asset digest `798eff562e680de416fc2c34b0d75ae06958c84febf353e23db5ffa4dcc00f94`）与 `release-provenance.json` 8364 B / SHA-256 `0691ea39faf652052f0732e1eeec8c1f3c6962cbc4cc6d142427abaea1f69d07`；另附 `index.css` 545524 B / digest `909a423b9e970c5265dbf09536bcf04bb025f280a62d1052103306e7288316c9`、`index.js` 1204618 B / digest `e0de22ea635ab3558962d625562b07135e9b17024d4241391d6d5e504568a120`、`plugin.json` 2567 B / digest `ee6cd011bb26d1c756404c14a60f887c3202976e1154b248028ce3acc1e28b15`；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已精确对齐本 Release。

### v2026.12.74（2027-01-01）

> 承接 `v2026.12.73`。WP2 Stage B 共享底座同步：lv-ui 浅色 muted 文本对比度加深 `#26262ea3` → `#26262eb0`，lv-notice-kit 通知小字号统一 12px（更多胶囊、来源徽标、重复计数、通知/静音/胶囊按钮及入口月亮角标）；根仓 `wp2-whitelist` 清零至剩余 4 条已批准例外。无用户功能行为变更，不改业务逻辑、用户 Markdown 与数据、lv-kit 托管文件本身、pins、预算阈值；tracked `package.zip.sha256` 与 `docs/release-readiness.md` 已按 v2026.12.74 Release 实际资产回写。完整历史见 [docs/CHANGELOG.md](docs/CHANGELOG.md)。

- **共享底座（PR #126）**：同步 `src/libs/ui/lv-ui.css` / `src/libs/ui/lv-ui.ts` 浅色 muted 对比度与 `src/libs/lv-notice-kit.ts` 12px 小字号；`.lv-kit.lock.json` 同步三文件哈希（不手改托管文件）。
- **版本与文档**：`package.json` / `plugin.json` / `src/constants.ts`、双语 README、ROADMAP、双语 CHANGELOG、`docs/CURRENT-STATUS.md`、`docs/release-readiness.md` 同步 `2026.12.74`；新增 `docs/releases/release-notes-2026.12.74.md` 与 `docs/v2026.12.74-change-log.md`。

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
- **通知/搜索/速记/设置/恢复**：通知来源筛选与清空已读（保留未读）；搜索接力可点并恢复查询词；速记入口改名分流；设置中心 9 分区与移动端去重；恢复校验 M-23 修复、导出失败清单入口与恢复结果面板。
- **AI/块助手/治理**：AI 诚实文案与清除 Key；块助手联系人多候选/冲突状态分派、AI 伴读去拾遗与 Alt+B 改绑；release-gate 真话修复、真实 dist-chunk 冒烟、全产物基线与 artifact-meta 校验。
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

- **方案 A+ 层级脉络导航、`ws-main` 预览缓存失效与 `doc#68` 7 项清零**：新增预览窗面包屑/邻篇/子文档脉络条与 `~` 穿透模式，实现 `ws-main` 联动清理 `docPreviewHierarchyCache` 消除陈旧快照盲区，清零 `doc#68` 全部 7 项缺陷；
- **全生态 `lv-kit` 底座罗盘 Phase 3 同步**：同步共享底座罗盘 Phase 3 轻量组合宏、精选预设包与 `doc#68` 底座 7 项清零，保持 `disabledInPublish: false` 与 0 `:has(`。

### v2026.12.5（2026-12-03）

> 承接 `v2026.12.4` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.5`（罗盘快捷动作坞 Phase 1/2、纯浅色实机封面/轻动图与中英文 README 全面焕新）。

- **全生态 `lv-kit` 罗盘动作坞与可复现门禁同步**：同步 `lv-kit-compass-dock.js`（20 项内置动作 / 3 套场景 / 短别名直触发 / 无代码自定义工坊），替换纯浅色多核心子页 `preview.png`（202,870 B <= 350 KB 门限）并新增轻量 `assets/demo-siyuan-speed-switch.webp` 实机操作动图，同步中英文 README、`ROADMAP.md`、`package.zip.sha256` 与 `repro:audit`，保持 `disabledInPublish: false` 与 0 `:has(`。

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

- **P1 凭据隔离、日记防重入与全运行时安全止血**：新增 `src/gist-secrets.ts` 迁移并隔离 Gist 敏感凭据，加固 `index.ts`、`journal-actions.js`、`runtime/*`（`agent-host` / `capture-journal-host` / `kernel-host` / `lifecycle-commands` / `platform-surface-host` / `settings-host` / `snippet-stack-host` / `storage-sync`）、`settings-model.js` 与 `snippet-studio-ui.js` 安全门禁；
- **全生态 `lv-kit` 底座同步与可复现门禁**：同步 `lv-kit-compass.js`（`listOpenNotebooksStrict` 严格 Fail-Closed 闭库拦截）、`lv-kit-reconcile.js`、`lv-notice-kit.ts` 与 `lv-ai-router.ts`，完成 `repro:audit` 与 `package.zip.sha256` 校验，保持 3 项包体预算充裕、`disabledInPublish: false` 与 0 `:has(`。

### v2026.11.1（2026-11-30）

> 全生态 8 款插件自本版起统一启用 `YYYY.M.N` 日历版本号（如 `2026.11.1`），严格单调递增兼容思源集市。

- **预览缓存失效、防抖与滚屏作用域修复**：即时预览缓存写入 `docUpdated` 并按内核变更异步失效重拉（接入 `docPreviewClearCache`）；`snippet-stack-host` 点击暂存搜索结果不再隐式篡改 `columns=2`；`storage-sync.loadPersistentKeys` 在防抖窗口内保留未落盘内存快照；`openDocSearchResult` 仅滚动目标可见 Protyle 块；
- **思源版 Style Settings 面板上线**：在片段实验室内置支持 Style Settings 模型解析、安全覆盖 CSS 生成与恢复默认，零 `:has(` 且深浅双色自适应；
- **全生态 `lv-kit` v4.1 底座同步与可复现门禁**：同步最新 `lv-kit`（`openExternalUrl` 限制 `http/https` 与移除全局挂载、AI 路由路径闸门与底座防重入加固），完成 `repro:audit` 3/3 逐字节一致性与 `package.zip.sha256` 校验，保持 3 项包体预算充裕、`disabledInPublish: false` 与 0 `:has(`。

### v0.48.100（2026-11-30）

- **v4.0.1 底座开关思源磁盘持久化（防动态端口重启复位）**：同步最新 `lv-kit`，块助手与生态开关持久化落盘至 `/data/storage/petal/lv-kit-prefs.json`（配 `explicitWriteEpoch` 竞态防线与离线静默降级），彻底防止动态端口重启清空 `localStorage` 后开关复位；
- **块助手资产库上架「超级块制卡」与可复现门禁同步**：同步 `make-superblock-card` 动作目录（含默认启用与 `exam` 预设、只读拦截与批量支持），同步版本元数据、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性，3 项包体预算充裕且零放宽，`disabledInPublish: false`；
- **片段实验室左侧「选择片段」卡片一体化精修**：将 `.sw-studio__library-item-wrap` 重构为单张紧凑卡片（顶行展示 `[CSS/JS]` 徽章、完整舒展标题与紧凑状态点；底行内收 `24px` 级紧凑「启用/停用」胶囊与「复制」按钮，彻底消除整行巨型胶囊与孤立外飘复制图标），保持原有 DOM/aria 契约、深浅双色自适应与 0 `:has(`。

### v0.48.99（2026-11-30）

- **第四版（v4.0）全生态底座大瘦身、Task Horizon 兼容与块助手安全走廊**：同步最新 `lv-kit`（`lv-notice-kit` 瘦身至 `172.73 KiB`、`ui/lv-ui.ts` 瘦身至 `14.65 KB`、Task Horizon 3 项兼容修复、块助手右槽 `8px` 悬停安全走廊与 BA 延迟卸载竞态防护）；
- **全生态跨插件协同与可复现门禁同步**：对齐 `lv-kit-ai-hub.js` 凭据测试夹具并同步版本元数据、中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性，3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v0.48.98（2026-11-30）

- **v3.1 跨插件桥接修复与集市合规**：修复 4 处跨插件静默桥接失配、对齐 Plan A 收口并移除全部 `window.confirm` 原生弹窗，完成集市图标合规压缩（`icon.png <= 20KB`）；
- **全生态 `lv-kit` 块助手方案 B 与底座安全升级**：同步最新 `lv-kit` v210（桌面 `26×26px` 悬停单标与净空退隐、移动端零胶囊融回原生 `#keyboardToolbar`/面包屑/块菜单、根治安卓只读误判、`lvKernelPost` 同步锁重试与报错脱敏）；
- **安卓真机与桌面窄分栏同类 Bug 全量清零**：`floating-ball-ui.ts` 新增 `hiddenReasons.keyboard` 软键盘与可编辑聚焦自动隐藏（且 `#lv-launchpad-mobile-ball` 可见时抑制 `.sw-fab-root` 防双球叠显、移动端跳过重复 `addTopBar`）；移动端彻底隐藏 `<kbd>Esc</kbd>` 与切片栈快捷键文案；`mobile-snippet-toggles.ts` / `snippet-studio-host.js` / `kernel-host.ts` / `durable-json.ts` 接入同步锁 `code=-1` 指数退避重试；`snippet-stack-host.ts` 新增 `sanitizeStackAiError` 剥离 `/api/...`/英文堆栈；
- **发布门禁与校验同步**：升级版本号至 `0.48.98`，同步中英文 README、`docs/release-readiness.md`、`package.zip.sha256` 与 `repro:audit` 3/3 逐字节一致性，3 项包体预算充裕且零放宽，`disabledInPublish: false`。

### v0.48.97（2026-11-29）

- **第三版极简降噪重构与持久撤销闭环**：移除冗余工作台与组件商店（Plan A）及旧 Esc 补丁（交由底座统一仲裁），补齐撤销与移动端抽屉持久化、Capsules 与移动端细节打磨；
- **全生态 `lv-kit` v210 与三轮 UI/块助手深扫清零**：同步最新 `lv-kit`（主入口瘦身至 203.45 KiB、统一交互层 200 LIFO Esc 栈、完整原生 `block_skill` 语义与块助手 3 项 P0 根治——外部留白槽零遮挡与 `¶` 同款静息弱化、锚定触发按钮、仅认 `.protyle-wysiwyg` 彻底排除侧栏/文件树/大纲/预览）；修复悬浮球更多抽屉角标流式排布不压控件、排序与历史下拉上下翻转+滚动重定位、3 处 Esc IME 守卫、活动流 `min-width: 0`、移动抽屉/图标选择器抬至 `z-index: 3100`、原生 `confirm` 迁移异步 `Dialog`、全遮罩 `pointerdown` 防拖选误关、Studio 确认高限/安全区与 `>=36px` 按钮、去除 `Fold L`/`gleanId` 内部术语及空态引导按钮；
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
- **修复与体验打磨（R8-R25 打磨战役）**：
  - **切片暂存栈组装复制失败反馈**：组装切片复制到剪贴板失败时精准返回 copyFailed 提示，不再跳出误报为“组件组装失败”；
  - **输入法合成期守卫**：设置区名称创建、二级弹窗提交与重命名输入框的 Enter/Escape 键盘流在拼音候选合成期整体让路，不再以拼音半成品误创建/误保存（已固化为回归契约）；
  - **模块动作标签截断修复**：组件面板动作标签省略号此前未生效（缺 overflow/nowrap 三件套），长名称不再撑破卡片；
  - **罗盘键盘导航输入法守卫**：罗盘弹窗键盘导航在输入法合成期整体让路（全生态统一，ECO-015 契约固化）；
  - **桌面端悬停反馈**：关闭钮、悬浮球恢复与图标选择器增加 hover 高亮（触屏不残留悬停态）；
  - **产物预算再校准（ADR 0559）**：打磨战役后归档 784 KiB / 压缩入口 418 KiB 预算重校准，字体/圆角令牌合规收敛。

### v0.48.88（2026-11-04 · 本地封验）

- **小驴全家桶统一生态系统全量接入与真机闭环（T-7859~T-7861）**：
  - **7 大全生态统一规范全量落地**：接入通知降噪中枢（`lvNotify`）、文档写入互斥锁（`lvLock`）、全生态今日知识沉淀流（`lvActivity`）、多源灾备数据导出与无损写回（`lvBackup`）、极速二级行动弹射坞（`lvLaunchpad`）、AI 智能切片精炼与专题笔记融汇编织（`lvAi`）、以及全知穿透搜索引擎切片 Provider（`lvOmnisearch`）；
  - **第一面板顶栏「今日生态流」快捷入口与底栏协同指示器**：切换器主弹窗与侧边栏统一装配 Sparkles 生态活动流入口，一键展开今日跨插件知识沉淀卡片并支持一键导出汇编 Markdown，底部常驻全家桶协同状态指示器；
  - **全表面模态弹窗 Escape 退出机制与焦点生命周期加固**：重构指引弹窗、生态流弹窗、组件预览等全部二级对话框，引入全局顶层 Escape 捕获与生命周期安全注销，彻底杜绝通知微胶囊劫持按键或由于焦点异步漂移导致的无法退出；
  - **切片暂存栈 AI 深度赋能与健壮性防护**：单切片卡片一键触发核心要点与行动项提炼，底部操作栏支持多切片智能融合编织为结构严整的专题笔记并自动写入剪贴板，全链路包裹离线兜底与精准错误提示；
  - **真机隔离端到端发版门禁全面扩充**：纳入全新生态功能实机走查用例、分屏打开（`split-open`）、首开性能（`first-open`）与用户全景体验（`user-experience-full-journey`）等规格，真机 E2E 规格扩充至 18 大 Spec、30 项真实链路测试，全线 100% 稳定直通（2.3m，0 重试，0 flaky）。

### v0.48.87 (2026-11-01 · 本地封验)
- **新增（Added）**：
  - **第二面板与组件商店 Apple Bento 3.0 / Liquid Glass 3.0 全面重构**：五源动态空间极光画布、40px 高斯模糊透光毛玻璃、镜面斜切高光、22px 连续曲率、VisionOS 空间角落光晕与 28×28 立体 App Icon 徽标；
  - **18 款精选小组件黄金尺寸推荐**：`HOME_RECOMMENDED_STORE_SIZES` 映射 + 商店尺寸「⭐ 荐」标注与默认最佳预览；
  - **组件商店 100% 视觉同源**：商店弹窗、分类药丸、画廊卡片、实时预览全部接入与第二面板同一套 Bento 3.0 规则。
- **优化（Changed）**：
  - **有机 WidgetKit 内容编排**：消除 `space-between` 空洞，主数值与语义标签紧密配对，进度条末端发光圆点，Small/Medium/Wide 尺寸自适应展开；
  - **时钟英雄排版**：第一时钟卡片大数字英雄位与 5 卡黄金 Bento 默认布局；
  - **宿主联动与生态联邦全量实测审计**：9 项宿主联动 + 12 大生态桥梁逐条实测结论落盘。

### v0.48.86 (2026-11-01 · 本地封验)
- **修复（Fixed）**：
  - **隔离环境 E2E 并发读超时抖动**：内置书签与标签组件在真实思源内核冷启动高并发查询时的 `timeoutMs` 统一由 1200ms 调整为 2500ms，消除 Playwright E2E 隔离验收偶发 flaky；
  - **第一面板速览栏空白截断**：彻底修复阅读速览栏（`.sw__doc-preview`）在短文档或空文档时垂直高度截断问题，声明全高延伸与专属空态防白卡片；
  - **新版思源选择器失效修复**：AI 重构全部内置片段失效选择器（`NodeImage`、`h1[data-type]`、`.b3-chip--info`）并消除硬编码死白 `#f4f5f7`。
- **新增（Added）**：
  - **代码片段商店「💎 精选精品」首位直达胶囊**：设立 25 款高视觉价值的精品美化专区，全量分类自动置顶，剔除平庸代码干扰；
  - **10 款链滴社区经典 CSS 片段收录**：彩虹大纲树、Mac 终端代码块、柔彩 Callout、浮起卡片相框、渐变分割线、待办微跳跃等，严格标注作者与 ld246 原文；
  - **沙箱 iframe 11 种分类增强预览 Hero 演示区**：直观对比展现真实排版变化；
  - **第二面板全屏模式与 Bento 调色板变色**：默认全屏铺展，工具栏增加「🎨 变色」就地循环换色。
- **优化（Changed）**：
  - **移除歧义的“连续切片暂存栈”按钮**：从工作台顶栏与片段实验室中彻底解耦；
  - **组件商店与片段商店双列宽屏画廊重构**：打造 52% : 48% 与 1240x820 平衡视窗。

### v0.48.85 (2026-10-31 · 本地封验)
- **修复（Fixed）**：
  - **连续切片暂存栈组装与块跳转全链路打通**：修复片段实验室中暂存栈未挂载 `assemble` 与 `openBlock` 导致点击推入日报、插入当前文档、生成新文档、复制组装块仅显示假成功回执的问题；支持点击 `((blockId))` 血缘反链直接定位思源目标块；
  - **异步并发防连点锁与全仓剪贴板消伪**：为暂存栈异步操作补齐 `aria-busy` 防连点互斥锁与 `try/catch` 异常隔离；修复 `index.ts` 与 `doc-search-ui.ts` 残余裸 `void navigator.clipboard.writeText` 无条件提示成功的问题；
  - **编辑区选区实时快照与双语裸键名修复**：新增 `.protyle-wysiwyg` 选区快照缓存与段落 `data-node-id` 精确提取，解决点击悬浮球或呼出切换器后选区失焦丢失的问题；补齐 `snippet-studio-ui.js` 的 `snippetStack*` 多语言映射，消除 `"snippetStackTitle"` 裸键名渲染与死键白名单。
- **新增（Added）**：
  - **暂存栈不可逆操作一键撤销（Undo）**：移除单条切片或执行「清空未锁定」后自动保留内存快照，底栏提供「撤销」按钮一键无损恢复；
  - **跨端独立暂存栈弹窗回退**：在移动端、侧栏端或禁用片段实验室时，点击工作台顶栏「连续切片暂存栈」按钮自动打开独立 `.sw-dialog--snippet-stack` 弹窗；
  - **统一代码版本常量 `PLUGIN_VERSION`**：在 `src/constants.ts` 与 `src/constants.js` 导出单一版本常量 `PLUGIN_VERSION` / `PLUGIN_VERSION_BADGE`，统一收口全工程 28 处主次弹窗标题栏版本徽标。
- **优化（Changed）**：
  - **缺失样式补齐与中英文 README 重构**：补齐 `.sw-studio__ai-nav`、`.sw-studio__tab-pill`、`.sw-studio__stack-container`、`.sw-home__stack-btn` Bento 胶囊样式、伴侣栏折叠态竖排适配、作用域令牌回退与 `:focus-visible` 焦点环；重构中英文 README（补齐安装方式、修正真实默认快捷键、折叠历史更新日志、重拍当前版本全套界面预览图）。

### v0.48.84 (2026-10-30 · 本地封验)
- **新增（Added）**：
  - **Bento 双层视觉结构与极浅同族底色**：基于宿主主题色动态派生明度约 97%、饱和度 4.5% 的极浅同族托底色（`--sw-bg-tinted`），内容卡片采用纯白/近白浮起，以微明度差和近远双层柔影彻底替代生硬的灰色实线边框；
  - **操作与数据两色严格分工体系**：主题色负责按钮、交互选中与导航；色轮偏移约 25° 派生的高明度极光青绿（`--sw-color-data`）专门负责打卡连续天数、热力成绩等正向数据，两色严格物理隔离，绝不混用；
  - **倒数日 36px 英雄位主数据与深色重音卡片**：主数据字号放大为 36px（结合等宽排版），与 10px 辅助文字形成 3.6 倍强力视觉落差；核心块支持钛黑深邃对比重音卡；
  - **搜索框两阶梯 Escape 智能回退**：带前缀关键词时，第 1 次按 Esc 优先清空关键词保留前缀，第 2 次清空前缀回到全量，第 3 次关闭窗口；
  - **移动端弹窗顶部胶囊微手柄**：顶部注入 36×4px 胶囊手柄指示条，赋予明确的原生底部页（Bottom Sheet）手势预期；
  - **空状态温润多阶几何微徽章**：空态提示注入 36×36px 基于主题色三档明度（10%/24%/48%）的多阶径向体积感微徽章，带来温润陪伴感。
- **变更（Changed）**：
  - **三级按钮跨窗口与表面统一**：全面固化 Primary（主色胶囊）、Soft（12% 淡底胶囊）与 Quiet（文本静默）三级模型，同一语义在切换器、工作台、设置页样式严格对齐；
  - **精密排版与等宽数字全面对齐**：时钟、倒数日、待办统计与清单次级数值全面注入 `font-variant-numeric: tabular-nums` 与右对齐，消灭数据跳抖；
  - **中文字体排版黄金行高**：正文行高锁定为 1.65，字重严格收敛至常规(400)、中黑(500)、半粗(600)三档，清除历史散落字重；
  - **非对称进出顺滑动效**：进入采用偏快偏缓出曲线 `cubic-bezier(0.16, 1, 0.3, 1)`（160ms），退出干脆利落（120ms），纯由 transform 与 opacity 驱动；
  - **视口滚动 8px 舒适安全缓冲**：键盘上下导航时卡片与视口上下边缘保持 8px 呼吸间距，杜绝贴边压盖。
- **修复（Fixed）**：
  - **剪贴板异步写入防空承诺加固**：一键复制与大纲导出全面接入真实 Promise 捕获，权限拒绝或写入失败时如实报错，消除虚假成功提示；
  - **生态插件（思阅/思播）未安装伪回执消除**：调用前严格检测插件活跃状态，未安装时在打开原生页签的同时如实提示“在默认编辑器打开”，消灭伪回执；
  - **残存内阴影与多重描边彻底清零**：铲除设置舞台 `box-shadow: inset 0 1px 5px` 内凹阴影，消除开关控件双重描边；
  - **5 项 UI 待办全面闭环**：收藏重命名按钮对齐至 26px 网格、日记下拉框扩增 8px 舒适留白、天气摄氏度上标基线齐平、折叠三角物理缓动与悬浮球按钮深色微反光；
  - **同构镜像键盘导航补齐**：在纯 JS 同构镜像 `src/index.js` 同步对齐完整的药丸栏键盘循环流转逻辑。
- **移除（Removed）**：
  - 彻底清除所有残存的过时字面阴影、粗描边与硬编码高饱和度渐变色。

### v0.48.82 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片聚焦态按 M 键快捷呼出上下文菜单加固（Widget Card Keyboard M Shortcut）**：
  - 卡片聚焦态增加快捷键响应：按 `m`/`M` 直接在卡片中央呼出操作菜单，内部输入框不受拦截。
- **内置代码片段库新增提示块信息微光卡片与行内高亮渐变 CSS 片段（Info Callout Glow Card & Mark Warm Gradient）**：
  - 新增 `swss-builtin-calloutinfo`（信息提示块海蓝微光卡片与海蓝立体指示条）；
  - 新增 `swss-builtin-markgradient`（文本高亮暖调双色微渐变衬底与圆角），内置片段库扩充至 76 项。
- **代码片段实验室导出 usercss 支持通用 @var 自动格式化回退与非法字段清洗（Universal @var Fallback Defaults）**：
  - `buildUsercssHeader` 支持所有标准变量类型在缺失参数时的安全语法兜底，彻底杜绝下游解析报错。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.82）**。

### v0.48.81 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片标题栏长按呼出快捷操作菜单手势加固（Widget Card Long-Press Context Menu）**：
  - 触控端 500ms 长按触发菜单，排除内部交互按钮与表单控件，并在支持设备触发 50ms 清脆物理震动反馈。
- **内置代码片段库新增引用块悬停平移与列表圆点微动效 CSS 片段（Blockquote Hover Shift & List Bullet Pulse）**：
  - 新增 `swss-builtin-quotehover`（引用块悬停向右 3px 平移与半透明主色微渐变底色）；
  - 新增 `swss-builtin-listbulletpulse`（无序列表圆点图标赋予主色且悬停平滑放大 1.25 倍），内置片段库扩充至 74 项。
- **代码片段实验室导出 usercss 支持 @var number 数值参数精度校验与默认值格式化（UserCSS number Formatting & Validation）**：
  - `buildUsercssHeader` 支持有限数值（整数/浮点数）校验与输出，非法输入安全回退至 `0`。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.81）**。

### v0.48.80 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片标题栏长按/按压微缩放与触感反馈加固（Widget Card Header Active Touch & Scale Haptics）**：
  - 标题栏 `.sw__home-module-header` 增加物理按压弹性微缩放 `scale(0.99)`，并声明 `-webkit-tap-highlight-color: transparent` 消除移动端闪烁。
- **内置代码片段库新增图片卡片画框衬底与代码行号右对齐 CSS 片段（Image Frame Card Container & Line Numbers Right-Aligned）**：
  - 新增 `swss-builtin-imgcard`（图片独立半透明画框衬底与悬停主色微光边框）；
  - 新增 `swss-builtin-codelineright`（代码块行号文本右对齐排列与柔和微透明度），内置片段库扩充至 72 项。
- **代码片段实验室导出 usercss 支持 @var text 文本参数转义与多行过滤（UserCSS text String Escaping & Multi-Line Sanitization）**：
  - `buildUsercssHeader` 支持文本字符串双引号自动包裹、内部双引号 `\"` 转义与换行控制符压缩过滤。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.80）**。

### v0.48.79 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片聚焦态全键盘 F/C 键快速折叠与配置加固（Widget Card Keyboard F/C Shortcuts）**：
  - 卡片聚焦态增加快捷键响应：按 `f`/`F` 一键折叠/展开，按 `c`/`C` 直达配置对话框，内嵌输入框不受拦截。
- **内置代码片段库新增嵌入块悬浮微光与双色渐变标签药丸 CSS 片段（Block Embed Accent Bar & Dual Gradient Tag Pill）**：
  - 新增 `swss-builtin-embedshadow`（嵌入块左侧主色指示条与鼠标悬停柔和光晕）；
  - 新增 `swss-builtin-taggradient`（标签半透明双色微渐变背景与微抬升动效），内置片段库扩充至 70 项。
- **代码片段实验室导出 usercss 支持 @var color 颜色格式化与校验（UserCSS color Formatting & Validation）**：
  - `buildUsercssHeader` 支持十六进制、函数型（rgb/rgba/hsl）与命名颜色校验，非法输入安全回退 `#000000`。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.79）**。

### v0.48.78 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片标题栏双击快速切换折叠/展开手势加固（Widget Card Header Double-Click Toggle）**：
  - 标题栏 `.sw__home-module-header` 绑定双击手势快速折叠/展开，添加交互子控件防误触守卫与 `user-select: none` 防选区闪烁。
- **内置代码片段库新增引用块悬挂大引号与行内代码霓虹微光 CSS 片段（Blockquote Hanging Quote & Inline Code Neon Glow）**：
  - 新增 `swss-builtin-quotehanging`（引用块左上角经典杂志风半透明衬线大引号“）；
  - 新增 `swss-builtin-inlineneon`（行内代码半透明主色微边框与霓虹微光投影），内置片段库扩充至 68 项。
- **代码片段实验室导出 usercss 支持 @var checkbox 布尔开关格式化与默认值校验（UserCSS checkbox Boolean Options）**：
  - `buildUsercssHeader` 支持 `@var checkbox` 布尔类型规范化输出为 `1` 或 `0`，并提供安全默认值兜底。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.78）**。

### v0.48.77 (2026-10-29 · 本地封验)
- **第二面板工作台空态全键盘无障碍 Enter/Space 快速打开组件商店加固（Workbench Empty State Keyboard A11y）**：
  - 空态容器赋予 `tabIndex = 0` 与 2px 品牌焦点环；按 Enter/Space 快速触发打开组件商店或推荐，按 ArrowUp 顺畅回焦工具栏。
- **内置代码片段库新增任务列表进度导轨与待办项轻质感卡片 CSS 片段（Task List Progress Guide & Task Item Card）**：
  - 新增 `swss-builtin-taskprogress`（待办任务列表容器左侧主色垂直进度导轨与悬停微光）；
  - 新增 `swss-builtin-taskbadge`（待办项圆角卡片轮廓与悬停微渗透底色），内置片段库扩充至 66 项。
- **代码片段实验室导出 usercss 支持 @var range 数值区间与单位格式化校验（UserCSS range Numeric Options & Unit Validation）**：
  - `buildUsercssHeader` 支持结构化 `@var range` 数值区间参数解析、越界夹持与单位安全过滤。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.77）**。

### v0.48.76 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片标题栏状态徽标悬停手势与语义颜色高亮加固（Widget Status Badge Hover Tints）**：
  - 数据时效徽标声明悬停向上 -1px 微浮动与柔和微光投影；翠绿、宝石蓝与暖琥珀三色语义微底色渗透。
- **内置代码片段库新增任务复选框触控热区与表格首列强调 CSS 片段（Task Checkbox Scale & Table First Column）**：
  - 新增 `swss-builtin-taskcheckbox`（任务复选框圆角矩形与悬停平滑缩放）；
  - 新增 `swss-builtin-tablefirstcol`（数据表格首列序号键名半透明主色底色与加粗竖线），内置片段库扩充至 64 项。
- **代码片段实验室导出 usercss 支持 @var select 选项数组格式化与校验（UserCSS select Options Parsing）**：
  - `buildUsercssHeader` 扩展 `@var select` 结构化选项处理，完美支持字符串数组与对象字典格式化输出。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.76）**。

### v0.48.75 (2026-10-29 · 本地封验)
- **第二面板工作台小组件折叠状态下回车与空格键双向触感切换加固（Collapsed Card Enter Expansion）**：
  - 折叠卡片聚焦按 `Enter` 键自适应展开，与空格键形成双向无阻触觉交互；非折叠态保持配置与操作直通。
- **内置代码片段库新增提示块双色渐变微高亮卡片与居中三点分割线 CSS 片段（Dual-Gradient Callouts & Triple Dot Dividers）**：
  - 新增 `swss-builtin-calloutgradient`（Callout 提示块纵向双色渐变指示条与半透明轻底色）；
  - 新增 `swss-builtin-hrdots`（分割线居中三点 ••• 艺术标记与悬浮微扩展动效），内置片段库扩充至 62 项。
- **代码片段实验室导出 usercss 支持 @var 变量类型白名单校验与安全转义（UserCSS @var Type Allowlist）**：
  - `buildUsercssHeader` 支持变量定义提取，严格限定 `color`, `range`, `select` 等类型白名单与标识符校验。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.75）**。

### v0.48.74 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片标题栏折叠指示器 hover 与 focus 动效触感加固（Collapse Button Hover & Focus Ring）**：
  - 折叠指示器补充主色微缩放悬停与无障碍 2px 键盘焦点环，提升微触感体验。
- **内置代码片段库新增提示块三色语义警告/错误/成功卡片 CSS 片段（Callout Cards & Dashed Links）**：
  - 新增 `swss-builtin-calloutcolored`（Callout 提示块粗左边框与悬浮微浮动卡片）；
  - 新增 `swss-builtin-linkdashed`（正文超链接极简虚线下划线与悬停转实线），内置片段库扩充至 60 项。
- **代码片段实验室导出 usercss 支持 @preprocessor 预处理器元数据字段提取与枚举安全校验（UserCSS Preprocessor Metadata）**：
  - `buildUsercssHeader` 扩展 `@preprocessor` 字段提取与标准白名单枚举过滤，杜绝非预期代码注入。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.74）**。

### v0.48.73 (2026-10-29 · 本地封验)
- **第二面板工作台小组件网格拖拽把手与调整把手键盘焦点环聚焦样式强化（Widget Handles Focus Ring & A11y）**：
  - 调整把手与拖拽把手补充高对比度 2px 主题色焦点环与微缩放反馈，完全满足无障碍键盘聚焦规范。
- **内置代码片段库新增上下标主色强调与音视频媒体卡片圆角微边框 CSS 片段（Subscript/Superscript Pills & Media Cards）**：
  - 新增 `swss-builtin-scriptsaccent`（科学公式/学术上下标主题主色与半透明微底色胶囊）；
  - 新增 `swss-builtin-mediarounded`（视频与音频播放器卡片现代圆角微边框与悬浮微光），内置片段库扩充至 58 项。
- **代码片段实验室导出 usercss 支持 @updateURL 自动更新源链接元数据提取与安全校验（UserCSS Update URL Metadata）**：
  - `buildUsercssHeader` 扩展 `@updateURL` 字段提取与协议白名单校验，无缝兼容 Stylus 自动更新生态。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.73）**。

### v0.48.72 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片标题聚焦时 Enter 键快速唤出组件配置或打开操作（Widget Card Enter Action Cascade）**：
  - 卡片聚焦回车键支持级联回退：优先响应编辑态配置，非编辑态直接触发组件独立设置或主操作打开。
- **内置代码片段库新增行内代码卡片背景与挂件嵌入块悬浮微光 CSS 片段（Inline Code Tint Spans & Widget Embed Card Borders）**：
  - 新增 `swss-builtin-inlinecodecard`（行内代码专属主色边框微高光与微质感底色）；
  - 新增 `swss-builtin-embedglow`（挂件与嵌入小部件圆角外边框与悬浮柔光），内置片段库扩充至 56 项。
- **代码片段实验室导出 usercss 支持 @homepageURL 与 @supportURL 元数据提取与安全校验（UserCSS Homepage & Support URLs）**：
  - `buildUsercssHeader` 扩展网络链接元数据提取，严格校验 http/https 协议并静默抑制危险伪协议。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.72）**。

### v0.48.71 (2026-10-29 · 本地封验)
- **第二面板工作台小组件配置表单重置与保存操作全键盘流加固（Widget Config Form Action Button Keyboard Flow）**：
  - 配置表单底部按钮组支持 `ArrowLeft` / `ArrowRight` 循环焦点导航；单行输入框支持按 `Enter` 直接提交；支持 `Alt+R` 快捷恢复默认配置。
- **内置代码片段库新增引用大闭引号装饰与渐变分割线微动效 CSS 片段（Closing Accent Quotes & Feathered Dividers）**：
  - 新增 `swss-builtin-quoteaccent`（块引用右下角主题主色大闭双引号 ” 艺术装饰与悬浮提亮）；
  - 新增 `swss-builtin-dividerpulse`（分割线双向平滑羽化渐变与悬浮微缩放动效），内置片段库扩充至 54 项。
- **代码片段实验室导出 usercss 支持 @author 与 @license 字段提取与安全校验（UserCSS Author & License Metadata）**：
  - `buildUsercssHeader` 扩展 `@author` 换行控制符清洗与 `@license` 正则白名单过滤，规范生态导出。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.71）**。

### v0.48.70 (2026-10-29 · 本地封验)
- **第二面板工作台组件卡片键盘方向键边界巡航导航平滑滚动与指示加固（Widget Grid Boundary Navigation & Smooth Centering）**：
  - 卡片网格支持 `PageUp` / `PageDown` 跨屏翻页步进导航；内部输入框方向键防劫持；滚动统一携带 `inline: nearest`。
- **内置代码片段库新增未完成待办主色指示条与有序列表序号胶囊 CSS 片段（Unchecked Task Highlights & Ordered List Badges）**：
  - 新增 `swss-builtin-taskpending`（待办任务未完成项左侧主色竖线指示与轻微悬停底色）；
  - 新增 `swss-builtin-numlistaccent`（有序列表序号胶囊半透明圆角微底色与主题主色强调），内置片段库扩充至 52 项。
- **代码片段实验室导出 usercss 支持 @description 说明字段提取与安全转义（UserCSS Export Description Metadata）**：
  - `buildUsercssHeader` 支持可选 `@description` 提取与控制符换行清洗，保持 Stylus/UserCSS 生态规范标准。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.70）**。

### v0.48.69 (2026-10-29 · 本地封验)
- **第二面板工作台小组件卡片标题超长省略与悬停完整气泡提示加固（Widget Card Title Truncation & Hover Tooltip Enrichment）**：
  - 外部卡片 `cell.title` 补全组件完整名称、来源与说明；标题与上下文节点默认挂载初始 `title` 属性，配合单行省略保障优雅排版。
- **内置代码片段库新增折叠块引用与荧光笔划词强调 CSS 片段（Foldable Blockquote Cards & Fluorescent Highlighters）**：
  - 新增 `swss-builtin-foldcallout`（折叠块引用专属主题主色边框指示条与展开微交互）；
  - 新增 `swss-builtin-highlighter`（马克荧光笔半高横刷质感划词强调与悬浮微动效），内置片段库扩充至 50 项。
- **代码片段实验室导出 usercss 头部配置项键值校验与导出通知加固（UserCSS Export Option Validation & Instant Receipt）**：
  - `buildUsercssHeader` 扩展配置项白名单校验与静默安全回退，导出 CSS 时状态栏实时给出就绪回执。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.69）**。

### v0.48.68 (2026-10-29 · 本地封验)
- **第二面板工作台小组件异常状态徽标双击自愈与编辑态单卡 R 键快捷重试（Widget Health Double-Click Quiet Healing & R Key Retry）**：
  - 针对 `failed`、`offline` 或 `stale` 异常组件卡片，支持鼠标双击就地极速重试自愈；编辑态下聚焦单卡支持按下 `r` / `R` 键即时刷新单卡。
- **内置代码片段库新增标签药丸胶囊微边框与外链对角箭头微交互（Pill Tag Badges & External Link Diagonal Arrows）**：
  - 新增 `swss-builtin-tagpill`（文档 #标签 升级为 999px 全圆角半透明药丸胶囊与悬浮微抬升动效）；
  - 新增 `swss-builtin-extlinkicon`（外部 http/https 链接末尾自动追加对角箭头 ` ↗` 与悬停平滑位移），内置片段库扩充至 48 项。
- **代码片段实验室备份还原预览面板全选快捷键与键盘流加固（Snippet Restore Preview Select-All Keyboard Flow）**：
  - 还原预览弹窗内支持 `Ctrl+A` / `Cmd+A` 一键全选/反选所有待恢复项；
  - 支持 `ArrowUp` / `ArrowDown` 循环移动复选框焦点、`Home` / `End` 首尾跳转，并补齐无障碍 `aria-label` 标识。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.68）**。

### v0.48.67 (2026-10-29 · 本地封验)
- **第二面板工作台组件卡片重试冷却保护与局部微光骨架动效加固（Widget Health Retry Cooldown & Skeleton Pulse）**：
  - 点击“全部重试”后引入 3 秒冷却倒计时防护，防止高频重复请求；骨架屏动画与动效无障碍深度对齐。
- **内置片段库新增代码明亮高亮与块引用专属主色下划线（Vibrant Code Syntax & Block Reference Underlines）**：
  - 新增 `swss-builtin-codevibrant`（代码块明亮字符串与数值调色）与 `swss-builtin-blockrefaccent`（双链块引用专属主题主色下划线），内置片段库扩充至 46 项。
- **代码片段实验室冲突面板全键盘流与操作按钮无障碍加固（Snippet Conflict Dialog Focus Trap）**：
  - 冲突差异容器声明 `tabIndex = 0` 与 `region` 无障碍语义，支持方向键滚动与 Tab / Shift+Tab 弹窗焦点环捕获循环。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.67）**。

### v0.48.66 (2026-10-29 · 本地封验)
- **第二面板工作台组件卡片键盘移动步长提示与拖拽把手微动效加固（Widget Card Move Step & Drag Haptic）**：
  - 键盘重排时动态回显当前位阶与总数步长回执（如“移动组件 (3/7)”）；拖拽把手新增悬停抬升与按压物理微缩放动效。
- **内置片段库新增行内数学公式微光卡片与正文排版两端对齐盘古字距（Inline Math Card & Pangu Spacing）**：
  - 新增 `swss-builtin-inlinemath`（行内 LaTeX 公式微底色与虚线装饰）与 `swss-builtin-panguspace`（两端对齐与呼吸微字距），内置片段库扩充至 44 项。
- **代码片段实验室诊断抽屉快捷键展开与规则计数角标加固（Snippet Diagnostics Toggle & Findings Badge）**：
  - 支持 `Ctrl/Cmd+Shift+D` 或 `Alt+D` 快捷键切换 CSS 样式诊断抽屉，头部动态挂载 `data-findings` 规则与错误总数角标。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.66）**。

### v0.48.65 (2026-10-29 · 本地封验)
- **第二面板小组件配置表单重置默认二次确认与动态校验微动效加固（Widget Config Reset Confirm & Shake）**：
  - 点击“恢复默认”时新增二次确认弹窗防护防误触；表单字段校验失败时触发 `.sw-form--shake` 水平弹性抖动微动效。
- **内置片段库新增任务列表核选弹跳微动效与粗体文本柔光阴影（Task Checkbox Bounce & Bold Accent）**：
  - 新增 `swss-builtin-taskbounce`（任务复选框弹性微缩放动效）与 `swss-builtin-boldaccent`（粗体文本主题主色与柔光阴影），内置片段库扩充至 42 项。
- **代码片段实验室编辑器多行 Tab 缩进与 Shift+Tab 反向退格加固（Snippet Editor Multiline Indent）**：
  - 代码编辑器支持跨行批量 Tab 缩进与 Shift+Tab 反向退格，平滑保持选区起点与边界。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.65）**。

### v0.48.64 (2026-10-29 · 本地封验)
- **第二面板小组件卡片折叠态条目计数角标与键盘折叠热键加固（Widget Collapsed Badge & Keyboard Fold）**：
  - 折叠状态下动态回显 `.sw__home-collapsed-badge` 条目计数或统计角标；小组件卡片新增空格与中括号 `[` / `]` 键盘折叠切换热键。
- **内置片段库新增正文划词选中微光与代码块彩虹嵌套标点（Text Selection Glow & Code Rainbow Brackets）**：
  - 新增 `swss-builtin-selectionglow`（划词选中半透明微光）与 `swss-builtin-rainbowbrackets`（代码块彩虹嵌套标点与括号），内置片段库扩充至 40 项。
- **代码片段实验室 Gist 发布异常状态卡片与退避重试指引加固（Snippet Gist Error Card & Retry Guidance）**：
  - Gist 发布异常时动态渲染 `.sw-studio__gist-error` 告警卡片，细化 GitHub API 限频、凭证受限与超时排查指引。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.64）**。

### v0.48.63 (2026-10-29 · 本地封验)
- **第二面板小组件离线容灾指示器与自定义静默刷新周期配置（Widget Offline Disaster Recovery & Custom Refresh）**：
  - 细化断网与离线环境（`offline`）容灾判定，呈现沉静琥珀微边框与提示；纯模型支持自定义刷新周期解析钳制（1~1440分钟）与 5 分钟封顶指数退避。
- **内置片段库新增 macOS 终端三色控制点与表格单元格悬浮高亮（macOS Window Dots & Table Cell Hover）**：
  - 新增 `swss-builtin-codemac`（macOS 终端红黄绿三色圆点代码块）与 `swss-builtin-tablecell`（表格单元格悬浮微光高亮），内置片段库扩充至 38 项。
- **代码片段实验室预览窗格全键盘 Tab 焦点环与视口缩放加固（Snippet Preview Keyboard Navigation & Zoom）**：
  - 双栏窗格声明 `tabIndex = 0` 与 `region` 无障碍语义，支持方向键滚动与 `Ctrl/Cmd + +/-/0` 视口缩放。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.63）**。

### v0.48.62 (2026-10-28 · 本地封验)
- **第二面板小组件空态可解释性与一键配置自愈把手加固（Widget Empty State In-Place Config Hint）**：
  - 在空态与异常受阻卡片中动态内嵌 `.sw__home-module-config-hint` 配置自愈按钮，支持按键回焦自愈与双语引导，无需进入全局编辑模式即可一键配置。
- **代码片段实验室回收站全键盘批量清空确认与单项快捷恢复（Snippet Recycle Bin Keyboard & Batch Clear）**：
  - 回收站清空按钮空态自适应禁用防护，支持 `Ctrl/Cmd+Shift+Delete` 与 `Alt+C` 快捷清空，列表项支持 `Enter`/`r` 快速恢复与 `Delete`/`Backspace` 快速永久删除。
- **内置片段库新增赛博暗色发光边框与半透明毛玻璃卡片（Cyber Neon Glow & Frosted Glass Snippets）**：
  - 新增 `swss-builtin-neonglow`（选中块赛博呼吸霓虹微光外边框）与 `swss-builtin-frostedglass`（半透明嵌入块毛玻璃卡片），内置片段库扩充至 36 项。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.62）**。

### v0.48.61 (2026-10-28 · 本地封验)
- **工作台小组件网格调整把手全键盘 Shift+方向键缩放（Widget Resize Handle Slider Keyboard）**：
  - 调整把手声明 `tabIndex = 0` 与 `role="slider"`，消除中文硬编码，支持按 `Shift+方向键` 自由缩放网格列数与行数。
- **代码片段实验室编辑器 ⌘S 快捷保存、⌘⇧C 复制与 ⌘Enter 格式化流（Snippet Editor Hotkeys）**：
  - 代码编辑器内置极客快捷流：`⌘⇧C` 一键全文复制代码、`⌘Enter` 快速代码美化排版、`⌘F` 唤出查找栏。
- **内置片段库新增渐变彩色滚动条与正文首字大写下沉（Drop Caps & Gradient Scrollbars）**：
  - 新增 `swss-builtin-dropcap`（正文首字图书出版级大写下沉）与 `swss-builtin-gradient-bar`（赛博微光细滚动条），内置库扩充至 34 项。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.61）**。

### v0.48.60 (2026-10-28 · 本地封验)
- **第二面板小组件局部折叠/展开动画与网格压缩加固（Widget Collapse Row Compression）**：
  - 点击折叠把手后单元格网格行高动态联动压缩为 `span 1`，彻底消除折叠后大片空白框的缺陷，自适应单行紧凑美学。
- **代码片段实验室版本差异对比浮层全键盘流与 Escape 安全回退（Snippet Diff Keyboard Navigation）**：
  - 为差异对比面板声明 `tabIndex = 0`，支持按 Escape 安全退出并回焦代码编辑器，支持上下/jk 在差异块间平滑穿梭。
- **内置片段库新增金句大双引号装饰与波浪线重点下划线（Quote Marks & Wavy Underlines）**：
  - 新增 `swss-builtin-quote-gold`（古典优雅大双引号水印）与 `swss-builtin-wavy-underline`（跳动波浪线重点），内置库扩充至 32 项。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.60）**。

### v0.48.59 (2026-10-28 · 本地封验)
- **第二面板小组件卡片桌面右键与移动端长按菜单（Widget Desktop Contextmenu & Mobile Long-Press）**：
  - 非编辑态下支持桌面右键（`contextmenu`）与移动端长按（500ms 触发、10px 容差防抖），呼出就地配置、单组件刷新与安全移除菜单。
- **内置片段库新增折叠标题指示微动效与数学公式块微卡片（Foldable Heading & Math Block Snippets）**：
  - 新增 `swss-builtin-foldheading`（折叠微箭头指示器）与 `swss-builtin-mathblock`（数学公式块卡片美化），自适应明暗主题。
- **动作画板多页签批量关闭安全焦点回退（Action Palette Batch Close Focus Fallback）**：
  - 批量关闭后自动将键盘焦点平滑赋予首个存活卡片，空列表安全回退至搜索框，杜绝焦点丢失至 `body`。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.59）**。

### v0.48.58 (2026-10-28 · 本地封验)
- **工作台全键盘 ⌘R / Ctrl+R 局部刷新拦截与白屏防御（Workbench Keyboard Refresh Interception）**：
  - 拦截浏览器硬刷新白屏，支持一键触发工作台全部小组件局部静默重试与读取，保持状态语义稳定。
- **内置片段库新增链滴精品呼叫盒与双栏响应式卡片（Callout Box & Dual-Column Builtin Snippets）**：
  - 新增 `swss-builtin-callout`（微质感彩色提示框）与 `swss-builtin-multicolumn`（并排双栏图文卡片），全面采用官方 CSS 变量。
- **动作画板思维导图导出快捷键与实体按键直达（Action Palette Direct Shortcuts Dispatch）**：
  - 动作画板按键状态机完整支持实体按键直达调度（`⌥⇧M` 大纲导出、`⌥H` 任务视界、`⌥M` 漫游等）。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.58）**。

### v0.48.57 (2026-10-28 · 本地封验)
- **工作台 Bento 瓦片小组件在极窄容器下的自适应防挤压（Bento Grid Narrow Resilience）**：
  - 超窄视口（<=360px）双拼 Bento 网格平滑回退单列，条目标签与长标题文本截断省略，次级胶囊与数值 `flex-shrink: 0` 防挤压与 `tabular-nums` 等宽对齐。
- **片段实验室过滤选择器全键盘流与 Escape 阶梯清空（Snippet Filter Keyboard Flow & Stepped Escape）**：
  - 搜索框获焦自动全选、Escape 阶梯退出（有词清空、无词退出），ArrowDown/Enter 直达卡片列表，下拉过滤组支持 Home/End 首末项快速跳选。
- **切换器历史下拉列表 Home/End 导航与 Delete 快捷单项清理流（History Dropdown Actions & Quick Cleanup）**：
  - 支持按 Home 直达顶部、End 直达底部，上下方向键平滑循环流转，按 Delete / Backspace 快捷移除聚焦条目并平滑将焦点赋予相邻项。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.57）**。

### v0.48.56 (2026-10-28 · 本地封验)
- **样式设计体系与刻度规范严格收口（Style Design Token Convergence）**：
  - 彻底消除动效时长、控件高度与间距字面量硬编码，收敛为 Sass 动效变量与 CSS 变量 Token。
- **根目录文档预算治理与历史账本精简（Root Markdown Budget Remediation）**：
  - 精简 ROADMAP 历史流水账，单文件体积回落至 147 KiB，彻底符合 150 KiB 仓库门禁。
- **全表面双向键盘交互与阶梯 Escape 契约对齐加固（Stepped Escape & Bi-Directional Keyboard Hardening）**：
  - 排除检索语法守卫消除误高亮，阶梯 Escape 退出与移动端抽屉列表键盘流全量闭环。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.56）**。

### v0.48.55 (2026-10-28 · 本地封验)
- **快捷动作选择器 Escape 退出、搜索框全选与键盘流加固（Quick Action Picker Keyboard Flow）**：
  - 快捷动作选择器支持 Escape 阶梯退出与回焦恢复，支持从搜索框 ArrowDown 直达首项、Enter 快捷选择、首项 ArrowUp 回焦。
- **动作画板键盘状态机扩展 Home/End 首末项快速跳转（Action Palette Home/End Navigation）**：
  - 次级动作画板支持按 Home 直达首项动作、按 End 直达末项动作。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.55）**。

### v0.48.54 (2026-10-28 · 本地封验)
- **片段备份恢复预览弹窗 Escape 退出与 ⌘Enter 快捷恢复（Snippet Restore Preview Escape & ⌘Enter）**：
  - 备份恢复预览弹窗支持按 Escape 退出、按 ⌘Enter 快捷提交恢复，支持在取消与恢复按钮间左右流转。
- **片段包导入策略选择弹窗安全首焦与 ⌘Enter 快捷导入（Snippet Import Mode Safe Focus & ⌘Enter）**：
  - 导入策略弹窗默认聚焦安全的“取消”按钮，支持按 ⌘Enter 快捷按当前策略导入。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.54）**。

### v0.48.53 (2026-10-28 · 本地封验)
- **片段商店投稿指引弹窗 Escape 退出与按钮左右方向键流闭环（Snippet Submit Guide Escape & Arrow Nav）**：
  - 投稿指引浮层支持按 Escape 安全关闭，支持在复制 JSON 与取消按钮之间使用左右方向键流转。
- **移动端收藏抽屉与分组管理弹窗 Home/End 快速跳转加固（Mobile Sheets Home/End Navigation）**：
  - 移动端全部抽屉支持按 Home 直达首项、End 直达末项，打通全键盘无障碍操作。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.53）**。

### v0.48.52 (2026-10-28)
- **文档预览窗格 Escape 回焦搜索卡片双向键盘流闭环（Doc Preview Escape Return Focus）**：
  - 在预览窗格未开启查找条时按 Escape 安全将焦点送回搜索列表原卡片/条目，打通全键盘双向流。
- **悬浮球更多抽屉列表 Home/End/Escape 全键盘导航加固（Floating Ball Drawer Home/End/Escape）**：
  - 更多抽屉动作列表支持按 Home 直达首项、End 直达末项，按 Escape 快捷安全退出并回焦悬浮球触发器。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.52）**。

### v0.48.51 (2026-10-28)
- **穿透检索模型扩展 `SEARCH_MODES.TASK`（前缀 - / task:）（Penetration Task Search）**：
  - 语法解析识别待办任务前缀，规划安全只读 SQL，输出结构化待办条目与完成态标记。
- **全库搜索执行流集成待办穿透模式并与 Task Horizon 今日任务生态直连（Task Horizon Search Flow）**：
  - 待办检索态无缝前置 Task Horizon 今日待办（🔥高优标识），回车直达任务块，`?` 速查指引新增 `help-task` 路由。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.51）**。

### v0.48.50 (2026-10-28)
- **多模态搜索模式 Chips 栏接入「待办模式」（前缀 - / task:）（Search Mode Task Chips）**：
  - 常驻药丸栏新增待办模式，支持 `-`、`－`、`task:`、`task：`、`[ ]` 识别与安全多字符前缀剥除。
- **动作画板多页签一键导出为任务思维导图/大纲（⌥⇧M）（Export Tabs to Mindmap）**：
  - 一键将当前工作区打开的所有页签格式化导出为 Markdown 任务大纲并复制至剪贴板，支持直接粘贴为思源思维导图。
- **工作台健康监控弹窗 Escape 安全退出与键盘流加固（Health Dialog Escape Hardening）**：
  - 容器级别监听 Escape 安全销毁弹窗并回焦，补齐组件健康详情全生命周期键盘闭环。
- **全表面二级弹窗标题栏品牌版本徽标统一对齐（v0.48.50）**。

---

> 更早版本的完整逐项更新记录（v0.48.49 及更早历史版本）已完整收录于 [完整更新日志 (docs/CHANGELOG.md)](docs/CHANGELOG.md) 与 [英文完整更新日志 (docs/CHANGELOG.en-US.md)](docs/CHANGELOG.en-US.md)。
