<div align="center">

<img src="icon.png" width="88" alt="小驴雷切图标" />

# 小驴雷切 · Lv Speed Switch

**专为思源笔记打造的本地优先统一切换与工作上下文平台**

全能切换器 · 代码片段实验室 · 全局智能悬浮球

**当前版本：v2026.12.34** ｜ 最近正式版：v2026.12.34（2026-12-21） ｜ [📖 官网文档](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) ｜ [English Documentation](./README.en-US.md) ｜ [更新日志](./CHANGELOG.md)

[![Version](https://img.shields.io/badge/version-2026.12.34-blue)](./plugin.json)
[![思源笔记](https://img.shields.io/badge/思源笔记-%3E%3D%203.8.4-brightgreen.svg)](https://b3log.org/siyuan)
[![Docs](https://img.shields.io/badge/官网文档-docs.68298100.xyz-5e59cb)](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE)

[📖 官网文档](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) · [⬇️ 安装方式](#-安装方式) · [🚀 快速上手](#-三步快速上手quick-start) · [🖥️ 面板指南](#-三大核心工作入口与功能说明) · [⚙️ 设置参考](#-设置项说明10-大配置面板) · [⌨️ 快捷键](#-常用快捷键一览表) · [🔒 隐私说明](#-隐私与本地优先说明)

<br/>

<img src="preview.png" alt="小驴雷切实机界面预览" width="880" />

</div>

---

## 本次更新（v2026.12.34 · 2026-12-21）

> 承接 `v2026.12.33`（八仓统一 `2026.12.34`）。本版为切体验收口批：apple/paper 皮肤次要文字与主色文本提升到 AA ≥4.5:1，删除死 token `--lv-m-text-caption*`；新增中文字面量 AST 扫描与只降不增基线门禁（1093→1071 处）并接入 6 个双语键；卡片四枚纯图标动作锁定可访问名称与文字提示（关闭按钮文案细化为「关闭页签」）；readiness 快照脚本仅刷新 Current 行并保留 Previous 历史；不改用户 Markdown。

- **皮肤对比度与死 token**：apple `--b3-theme-on-surface-light` `rgba(29,29,31,.62)`（on bg 4.60:1）、primary `#006edc`（4.52:1）；paper `rgba(47,42,34,.66)`（4.56:1）、`#b2542e`（4.52:1），midnight 保持不动；删除未使用 `--lv-m-text-caption`/`--lv-m-text-caption-line`；`skin-contrast` 由 3:1 加严为全部配对 ≥4.5:1（含 surface 合成底）。
- **i18n 门禁**：新增 `scripts/check-i18n-literals.cjs` AST 扫描与 `check:i18n` 命令，基线快照收紧至 1071（只降不增）；迁移 `doc-search-ui`/`settings-sections` 共 21 处用户可见中文回退并新增 6 个双语键（1524=1524 键一致）。
- **卡片图标提示与 readiness**：置顶/收藏/关闭页签/复制块超链接四枚卡片动作的 `aria-label`+`title` 成对同源契约与回归测试锁定；`readiness:snapshot` 仅刷新 Current 行，保留 Previous 与历史发布行。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:i18n`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。

## 上一版更新（v2026.12.33 · 2026-12-20）

> 承接 `v2026.12.32`（八仓统一 `2026.12.33`）。本版为移动端空间与密度规范 v1 第一批（小驴雷切）：设置页标签栏 57→46px、状态行 52→44px、内容起点 226→201px、文档集表单 200→96px（保存/导出/导入三键同行）、文档集说明 418→46px 手机默认折叠（原生 details/summary，桌面仍展开，`open = innerWidth > 560`）；桌面隐藏原生 ▼ 标记并对齐标题字重；桌面 1440×900 零回归，深色/320×568/字体 130% 已回归；不改用户 Markdown。

- **移动端密度 v1（设置页）**：标签栏 46px 单行横滚（标签视觉 34 + 透明外扩 46 热区）；状态行 44px 单行（保存回执 + 撤销 44 真实热区）；搜索行 61→55px；文档集说明改 `<details>`/`<summary>` 手机默认折叠、展开保留全部原文与 Essentials；文档集表单 input 全宽 44 + 三按钮同行 44；Essentials 卡收紧。
- **桌面 1440 回归**：`summary` 基础规则隐藏原生 marker（`list-style:none`/`::-webkit-details-marker`/`::marker`）并对齐原 `strong` 字重 700，自定义 ▾ 仅 ≤560 显示；桌面侧栏标签、表单横排与说明展开保持原样。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。

## 上一版更新（v2026.12.32 · 2026-12-20）

> 承接 `v2026.12.31`（八仓统一 `2026.12.32`）。本版为 KIT P1 批次与补充小批（KIT-09/10/11/04/05）：统一 secret-host 单写入口与 gate 默认拒绝、顶栏收敛精确 8 插件白名单与恢复、bridge 循环/重入防护、AI 路由策略拒绝降级与 source 感知、显式 install 生命周期与全局别名可恢复、notice 监听随 owner 启停、流式 reader 释放、snackbar 先投递后隐藏、外部弹窗收拢默认关闭/只隐藏不代点；不改用户 Markdown。

- **KIT P1 共享底座**：KIT-01 顶栏收敛精确 8 插件白名单与关闭/最后 owner 恢复（含 restore 保真与外部基线刷新）；KIT-13 bridge 循环/重入防护、结构化打卡 outcome 与活动链 hop/cycle 生效；KIT-06 AI 路由策略拒绝降级不中断与 source 感知 `isConfigured`；KIT-07/08 统一 `lv-secret-host` 单写入口、gate 默认拒绝、router/notice 接入、AI 去向预检补 source 与 12px 对齐；KIT P1 CI 收口（静态导入、错误文案门禁与体积门禁）。
- **补充小批（KIT-09/10/11/04/05）**：流式 reader `try/finally` 释放、仅 404/405 回退；router/gate/ui-prefs 显式 install 生命周期与全局别名可恢复；notice 监听与导入期副作用随 owner 启停并可重载（含兼容路径无永久 owner、跨 bundle 恢复与 gate/hub 组合清理）；原生 snackbar 先投递后隐藏；外部弹窗收拢默认关闭、压缩块只隐藏不代点且可恢复。
- **雷切侧收口**：经批准生产模块图上限 146→148（KIT-10 在 `lifecycle-commands` 新增静态引入 `lv-ai-gate`/`lv-ai-router` 两个共享模块）与 bundle 预算按批准调整；readiness 快照/sidecar 对齐构建；不改共享 kit 内容与用户 Markdown。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`readiness:snapshot`、`release:check`、全量 `pnpm test` 与契约测试结果见发版记录。

## 上一版更新（v2026.12.31 · 2026-12-20）

> 承接 `v2026.12.30`（八仓统一 `2026.12.31`）。本版为代码审查清单 P1 快修轮：同步共享 lv-kit KIT-02 快照/DR 无损化（不再误伤普通文本与密钥字段），并收口 SS-02 用户可见硬编码中文（动作画板/文档搜索预览/设置双球说明/快捷动作反馈/文档树速览徽标/外部命令桥保存失败提示等 39 个新键，中英词典对齐）；不改用户 Markdown。

- **KIT-02 无损快照 / DR**：共享 `lv-kit-vault` 快照与灾备导出改为无损序列化，不再做有损脱敏/误改普通文本与字段；雷切私有 vault 适配层同步对齐，并新增回归测试。
- **SS-02 i18n 收口**：`palette-host`、`doc-search-ui`、`settings-sections`、`quick-actions-host`、`doc-search-host`、`doc-tree-host`、`lifecycle-commands` 7 处用户可见中文改为 i18n 键引用；`zh-CN.json`/`en.json` 各 1479→1518 键，中英键集一致、en 无中文、占位符一致。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`readiness:snapshot`、`release:check` 与 i18n/契约测试结果见发版记录。

## 上一版更新（v2026.12.30 · 2026-12-20）

> 承接 `v2026.12.29`（八仓统一 `2026.12.30`）。本版为二轮全生态 UI 走查修复轮（topic#147 / topic#149）：雷切移动切换器卡片内容区与工具栏第二行统一收口、速览折叠隐藏多余 chrome；共享 lv-kit B 方案浮层/控件重做并补齐移动与粗指针 44px（含 sheet 搜索历史/最近 chip、设置静音分类展示名）；文档树计数与平台副标题/kbd/片段分类/速览状态字号抬到 12px 并新增全仓字面字号门禁；生产构建 Terser 排除 lv-kit-*.js 使产物与 public 逐字节一致；不改用户 Markdown，阶段 1 项按 cut line 顺延。

- **雷切移动切换器（topic#147）**：移动卡片 meta 不再被 180px 动作列挤压，底部保留 48px 独立动作行；移动工具栏第二行按钮外观/尺寸统一并去除卡片动作与内边距冲突；速览折叠时隐藏正文/头部 chrome。
- **共享 kit B 方案（topic#149）**：罗盘/托盘/设置/捕获浮层按钮与控件按 B 现代卡片重做；移动与粗指针附件、文档选择器补齐 44px 热区；移动 sheet 搜索历史/最近 chip ≥44px；统一设置「已设免打扰提醒分类」显示展示名（罗盘 / 罗盘新手引导 / 罗盘收敛提醒），静音与解除仍按原分类 ID。
- **字号底线（topic#149）**：雷切文档树计数/徽标 10px→12px 并新增全仓字面字号门禁；平台副标题、kbd、片段分类、速览状态 6 处 10px→12px。
- **构建契约**：webpack 生产构建 TerserPlugin 排除 lv-kit-*.js，dist/lv-kit-* 与 public/ 保持逐字节一致。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`readiness:snapshot`、`release:check` 与全量测试结果见发版记录。

## 上一版更新（v2026.12.29 · 2026-12-19）

> 承接 `v2026.12.28`（八仓升版 `2026.12.29`）。本版聚焦切换器体验精修（topic#139）与 Q 波体验修复（topic#140）：切换器中层面板精修与自适应预览栏、清键原生 confirm 回退与动态浮层治理、Q-01 收藏/历史面板与 FAB/片段浮层令牌收敛、移动端字号底线 12px 与粗指针触控补齐；不改用户 Markdown，阶段 1 项按 cut line 顺延。

- **切换器中层面板（topic#139）**：中层面板卡片精修、自适应预览栏；保留 64-72px 插件行宽，无文档时隐藏预览栏。
- **动态浮层治理（topic#140）**：清除原生 confirm 回退、动态浮层层级收敛、最近搜索持久化。
- **Q-01 层级令牌**：收藏/历史面板、FAB 与片段浮层收敛令牌/上限。
- **移动端可用性**：字号底线抬到 12px；复制按钮与模式 chip 粗指针触控补齐。
- **契约夹具（Q-10）**：SiYuan API 契约夹具刷新到 3.9.0。
- **共享底座**：lv-kit Wave1 K-03~K-06 同步；新增只读 Linux zip preflight 工作流。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:release`、`readiness:snapshot` 与全量测试结果见发版记录。

## 上一版更新（v2026.12.28 · 2026-12-18）
> 承接 `v2026.12.22`（八仓统一 `2026.12.28`）。本版不新增功能：同步共享 lv-kit 本轮 K-01（通知套件零行为瘦身）与 K-02（罗盘拆出 `lv-kit-capture.js` 懒分包，备份/恢复族并入 `lv-kit-vault.js`），并同步雷切灾备/发布契约夹具与 readiness 快照；不改用户 Markdown，阶段 1 项按 cut line 顺延。

- **共享底座（K-01/K-02）**：`lv-notice-kit` 零行为瘦身（minified 184,122→178,050 B）；罗盘拆出 `lv-kit-capture.js` 懒分包，备份/恢复族并入 `lv-kit-vault.js`；`plugin.json publish.resources` 已登记 `lv-kit-capture.js`，K-01 类型谓词同步。
- **契约夹具**：灾备 fixture 预置 K-02 `lv-kit-vault` 真实构建分包、发布快照尺寸与白名单同步登记 `lv-kit-capture.js`。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`、`check:release`、`readiness:snapshot` 与全量测试结果见发版记录。

## 上一版更新（v2026.12.22 · 2026-12-17）

> 承接 `v2026.12.21`（八仓统一 `2026.12.22`）。本版聚焦雷切切换器移动端体验收口与测试债：输入查询词或有结果时隐藏空态与语法药丸/三按钮并让首条结果不被底栏遮挡、390 关键目标 ≥44px、宽卡路径摘要改为「笔记本名 / 人类可读 hPath」、`third-party-lifecycle` case4 对齐 GH3 退役契约；不改用户 Markdown。

- **SL-B1 查询态隐藏空态**：`applySearch` 按关键词切换 `.sw__empty.hidden`，清空查询且无页签时恢复；异步重绘/关闭页签保持查询态隐藏，`.sw__empty[hidden]` 覆盖 flex；390 实测首条结果在底栏上方。
- **SL-B2 390 关键目标 ≥44px**：移动切换器顶栏表面切换、工具栏图标/清除/排序/历史/收藏/日记/文档树/片段/设置/帮助、模式范围 chip、空态语法药丸与近期搜索统一 44px；实测空态/查询态 30 个可见按钮全部 ≥44px，无横向溢出。
- **SL-B5 宽卡路径摘要**：新增 `buildOpenedDocumentPathSummary`，宽卡显示「笔记本名 / 人类可读 hPath」并去掉异步 ID 与 `.sy`，完整路径放 `title` tooltip，`card.dataset.searchPath` 保留原值；无 hPath 回退人类可读标题。
- **SL-B4 烟测契约**：`third-party-lifecycle-browser-smoke.cjs` case4 更新到 GH3 退役契约，显式消费 `HOME_SURFACE_RETIRED`/`HomeSurfaceRetiredError`/`moduleId`，断言 capabilities 不再声明 `registerHomeModule` 而声明 `homeModule.retired`。
- **验证**：`tsc --noEmit`、`webpack --mode production`、`check:bundle`（gzip 360,966 B ≤ 棘轮 367,728 B）、`check:release`、`readiness:snapshot` 与全量测试结果见发版记录。

## 上一版更新（v2026.12.21 · 2026-12-17）

> 承接 `v2026.12.20`（八仓统一 `2026.12.21`）。本版含共享 lv-kit 底座同步（P0 确认框键盘安全与「完成全部今日待办」诚实口径/回执；通知/搜索/速记/设置 9 分区/恢复校验与结果面板/AI 诚实文案与清除 Key；块助手多候选与冲突处理/Alt+B 改绑；治理门禁与全产物基线），同时包含雷切 `ca56f385` 消费罗盘 `compass-search` 带词接力、同步 churn 修复（`registerQuickAction` 等价重复跳过写盘、`sw_document_sets` 只存稳定对象不存派生字段）与手机首页 UI 修复（缩略图链接单行省略、空缩略图跳过装饰子树、移动底栏 16px 安全区）；不改用户 Markdown。

- **罗盘搜索带词接力（ca56f385）**：雷切消费罗盘 `compass-search` 入口携带当前查询词，桌面切换器与移动端搜索接力打开后直接带词检索。
- **同步 churn 修复**：`registerQuickAction` 按净化落盘形态（label 4 字上限/icon/targets）比较既有 adapter 动作，等价重复注册跳过 `saveQuickActions`；`sw_document_sets` 只持久化 `{schemaVersion, sets}` 并以 JSON 等价判断跳过无变化写盘，不再保存 `changed/truncated/...` 派生字段。
- **手机首页 UI 修复**：移动端缩略图内链接单行省略；`thumbNodeVisible`/`isBlankThumbNode` 递归跳过 `.protyle-attr/.protyle-action/.protyle-gutters/.protyle-background__icon` 装饰子树，`img` 需有效 `src` 才算可见；移动底栏 padding-bottom 取 `max(calc(space-sm + env(safe-area-inset-bottom)), 16px)`。
- **确认框键盘安全（P0）**：危险确认初始焦点落在「取消」，焦点在取消/关闭/弹窗外按 Enter 不确认，Esc 仍取消；保护清空通知历史等危险确认。
- **「完成全部今日待办」诚实口径/回执**：不拿含补卡机会的徽标数冒充将完成数，0 待办不提供继续执行；成功带真实打开打卡入口，失败给错误回执，不承诺批量撤销。
- **通知/搜索/速记/设置/恢复/AI/块助手/治理**：通知来源筛选与清空已读、搜索接力恢复查询词、速记改名分流、设置 9 分区与移动端去重、M-23 恢复校验修复/失败清单入口/结果面板、AI 诚实文案与清除 Key、块助手多候选与冲突分派/Alt+B 改绑、release-gate 真话修复/真实 dist-chunk 冒烟/全产物基线与 artifact-meta 校验。

## 上一版更新（v2026.12.20 · 2026-12-16）

> 单仓热修（其余七仓保持 `2026.12.19`）：修复桌面显式 2 列宽卡在长文档下，缩略图未缩放布局高度把卡片撑成数百像素空白大卡的问题。

- **宽卡缩略图固定高度**：`.sw__grid--wide-cards .sw__card .sw__thumb` 由 `height: auto` 改为固定 `112px`（`height/min-height/max-height` 均为 `112px`），800px 文档克隆仅 `transform` 视觉缩放，不再撑高卡片；1440 宽静态夹具卡片高度由约 1530px 收敛为 114px（含 2px 边框），右侧标题/路径保持居中，普通列数与 390 移动卡规则不变。
- **回归测试**：`tests/wave2-speed-20261216.test.cjs` 锁定宽卡 thumb 固定高度且不得回退为 `height: auto`，Chromium 静态 DOM 长文档夹具验证卡片高度受控。
- **门禁**：`tsc --noEmit` 0、`webpack --mode production` PASS、`check:bundle` PASS（360,191 B gzip ≤ ratchet 367,728 B，余 7,537 B）、`siyuan-compatibility-probe` plain Node PASS、`quality:audit` / `integration:audit` / `desktop:acceptance` 全过、全量 `tests/run-tests.cjs` 通过；Linux CI 实测后须回填 readiness 与 sidecar 发行哈希。

## 上一版更新（v2026.12.19 · 2026-12-16）

> 承接 v2026.12.18，八仓统一 `2026.12.19`。本版完成波次 2 稳定性修复（笔记本/文档集失败可见、文档集超限拒绝、设备本地缓存、D5 默认键 `⌥⇧R`、脏细节加固）、桌面 1440 宽卡巨型标题修复与罗盘 D4 同步。

- **笔记本/文档集失败可见（M-14/SPEED-01）**：`loadNotebooksDetailed` 校验 HTTP 2xx、`json.code===0` 且 `data.notebooks` 为数组，业务失败/畸形一律 `failed:true` 并保留上次成功缓存与加密态留档；文档集预检改读 JSON，仅 `code===0` 判 available/missing，其余 unknown。
- **文档集超限显式拒绝（M-13/SPEED-02）**：单集超 40 条或满 24 组时新增返回 `rejected` 且不改原集不写盘，保存/快捷保存/导入显式提示并保留原集；加载期截断只提示一次不回写；列表显示 `N/40`；配置包导入返回 `dropped`。
- **设备本地缓存（sync P1）**：`sw_mru`、开关/关闭历史与缩略图缓存改存 `localStorage`（`siyuan-speed-switch:local:` 前缀），首次读旧 petal 文件一次性迁移并清理旧文件；`localStorage` 不可用时自动回退旧存储不丢数据。
- **D5 默认键归还**：默认键改 `⌥⇧R`（`⌥⇧S` 归还小驴常用），仅迁移历史默认 `⇧⌥S`/`⌥⇧S` 并提示一次，用户自定义键保留；设置文案、中英 i18n 与 e2e 同步。
- **桌面宽卡巨标题修复**：桌面 1440 切换器宽卡改横向布局（左缩略图 38%/≥200px + 右侧 15px 标题/更新时间/路径摘要），缩略图缩放封顶 0.46；普通列数与 390 移动端不变（回应孙堃 msg#14751）。
- **细节加固**：片段导入合并 `disabledInPublish` 只增不减；块引用复制转义；穿透检索 SQL `LIKE ... ESCAPE '\'` 转义 `\ % _` 并取消 64 字静默截断；确认框补 `alertdialog`/`aria-describedby`/默认焦点取消/Tab 闭环；`docSearchSourceTitle` 改为“标题命中”；设备本地 `loadData` 缺失不写 null、冒烟补日志闸；宽卡规则改用 spacing token。
- **底座同步**：同步 lv-kit 罗盘 D4（快捷栏确认、通知条数清空确认、搜索范围截断说明）。
- **门禁**：`tsc --noEmit` 0、`webpack --mode production` PASS、`check:bundle` PASS（360,430 B gzip ≤ ratchet 367,728 B）、`release:check` PASS、全量测试 4,342 通过 0 失败（含 1 项跳过）、定向版本/哈希/readiness/质量 33/33 通过；Linux CI 实测后须回填 readiness 与 sidecar 发行哈希。

## 上一版更新（v2026.12.18 · 2026-12-15）

> 承接 v2026.12.17，八仓统一 `2026.12.18`。本版完成顶栏关闭键安全区（SP4）、检索一致性与手机保场（LQ1）、迁移提示下第二行导航（LQ2）、根更新日志归档（LQ3）、雷切退役接口能力协商（GH3）、中文字体门禁（GH5）与 lv-kit 同步；LP5（低频工作台拆包）blocked，不在本版。

- **顶栏关闭键安全区（SP4）**：避让思源 3.9 WCO 窗口控件，右侧内边距下限 16px 并排除侧栏，消除顶栏关闭键重叠。
- **检索一致性（LQ1）**：数字直达只取结果区 `data-sw-digit`（统一/片段/层级网格补齐 `.sw__doc-grid`，不再按整面 DOM 序号错位）；上下导航与循环收口到 `docResultRows`；换词即新预览轮次，旧查询在途回包按 epoch 丢弃且不清用户固定预览；手机打开失败保留浮层/查询/选中并回焦，成功才关闭、可原地重试，命中块定位失败不误报打开失败。
- **迁移提示下窄屏导航（LQ2）**：平台表面对话框打开期间给 `body` 打引用计数标记 `sw-platform-dialog-open`，≤640px 通知坞改回底部避让；560/390 下迁移提示仍可见且第二行表面导航可点，Esc 可关闭提示不误关表面；真手机切换器接入同一避让，卸载兜底归零。
- **根更新日志归档（LQ3）**：根 `CHANGELOG.md` 的 v2026.12.17 由「未发版」标题改为正式 `v2026.12.17（2026-12-17）`，与 `docs/CHANGELOG.md` / `docs/CHANGELOG.en-US.md` 对齐；仅文档变更，不改已发布 tag/包。
- **退役接口能力协商（GH3）**：`RAIKIRI_CAPABILITIES` 移除 `registerHomeModule`，改为 `homeModule.retired` 并新增 `hasCapability(name)`；`registerHomeModule` 保留显式 `HOME_SURFACE_RETIRED` 拒绝；提供方经共享 `registerRaikiriModuleSafely` 先协商再注册，重复注册幂等。
- **中文字体门禁（GH5）与 3.8 提示（GH6）**：CI 与发布工作流安装 Noto CJK 并运行 `scripts/gh5-font-evidence.cjs` 记录字体命中与 390×844 截图；设置→日记在 3.8 宿主显示加密本限制提示，3.9 不显示、行为不变。
- **底座同步（lv-kit）**：同步 LP1 恢复预览锁定与 SHA-256/版本/代际校验、LP2 混装入口单可见、LP3 浮层一次退一层/IME/焦点归位/390 44px/Android 返回/确认窗可见与 `.lv-kit-dialog` 专属命名空间、LP4 分包故障隔离与单独重试/安全模式恢复幂等、GH6 Doctor 凭据脱敏与 `./lv-safe-mode` 测试反证；生产模块图保持 144。
- **门禁**：`tsc` / `repro:audit` / `check:bundle`（357,837 B ≤ 400,000）/ 全量测试 / `release:check` / `quality:audit` / `integration:audit` / `current-status:audit` / 冒烟全过。

## 本次更新（v2026.12.17 · 2026-12-17）

> 8 仓统一稳定版，功能冻结：完成 OPT-09 L0 止血与模块图治理、Wave 1b EN-wire、OPT-11a 移动交互精修与 OPT-11b i18n 兼容；生产模块图 144（上限 144），gzip 355,668 B（上限 400,000）。

- **模块图与底座（OPT-09）**：下线 8 个领域重导出桶与 3 个死文件，生产模块图 154 → 143；清空旧版持久化的 `secondPanel:"⌥⇧P"`，热键位归还思源原生命令面板（只清历史默认值，不覆盖用户自绑）；卸载时清理 80ms 缩略图缓存防抖与待写批次。
- **L0 数据止血（OPT-09）**：SQL 统一 `sqlLiteral()`（单引号翻倍、去 NUL），覆盖 box/content/id；全库检索加密本徽标加渲染代数守卫，旧一代在途回包整体丢弃；Agent 工作区计划回执新增有界 `writeSummary`（几步写/写到哪/TTL/只读），执行前落同源日志。
- **EN-wire（EN-01/04）**：注册 `speed-switch.storage` 只读体检项（存储 schema 与文档集组数）；`lsNotebooks` 加密态三字段留档到 `notebookAccessById`，默认日记本下拉的加密本 disabled + 中文原因，走共享 `annotateNotebookOptions`。EN-03 本版留空：唯一批量入口是 `lvSnapshotVault` 自身的 `importMerge`，在 vault 适配器里回调 vault 备份属自引用，实测破坏 `snapshot-vault-wave2` 契约，按「不破坏既有契约」原则不接。
- **移动交互精修（OPT-11a）**：6 个样式文件 20 处 `vh` 后补 `dvh` 回退（桌面不变）；390 宽主触控目标补齐 44×44（设置行 36/42 → 44）；新增 `isFramelessWindowHost()` 能力判定，删除 2 处 UA 嗅探（3 个调用点）；保留 2 处非等价平台判定并单列。
- **i18n 兼容（OPT-11b）**：dist 同时产出 `zh-CN/zh_CN`、`en/en_US` 四份 locale（别名与本体逐字节一致，源单一权威），`plugin.json` 补 `zh_CN`/`en_US`/`en` 语言键；封板白名单 21 → 23 条保持严格相等。
- **门禁**：`tsc` / `repro:audit` / `check:bundle` / 全量测试 / `release:check` / `quality:audit` / `integration:audit` / `current-status:audit` / 冒烟全过；模块图 144、gzip 355,668 B。

### v2026.12.14 原有发布内容

- **3.9 加密本来源标记**：全库文档搜索结果对命中加密本（含已解锁）的条目追加「🔒加密本」徽标；笔记本筛选菜单用锁定图标标出加密本，锁定的加密本不参与全库检索时给出明确提示。
- **日记 / 快速记录 fail-closed**：今日日记创建、打开日记、快速记录落地、工作区计划 update/create/append 全部加统一加密本准入；明确命中加密本时一个写端点都不发，并给出可读原因。
- **加密本来源判断走统一 gate**：块→笔记本归属与笔记本清单通过 lv-kit 契约 A 查询，读失败保持 fail-open，不因一次读失败阻断正常笔记。
- **预算文档对齐**：ROADMAP 与构建余量契约注释统一到 ADR 0573 现行预算（2295 / 1360 / 705 KiB），与 `release-readiness-metrics.cjs` 消除矛盾。
- **移动入口底座修复**：lv-kit `lv-notice-kit` 移动入口根因修复已同步进本仓（8 仓同修）。
- **版本与文档**：README / ROADMAP / 双语 CHANGELOG 同步 `2026.12.14`。

### v2026.12.13 原有发布内容

- **统一版本 2026.12.13**：全生态 8 款插件同步升版；本仓无功能改动，完整承接 `2026.12.12` 的 AI 等待与失败收口、发送按钮禁用原因可见与 lv-kit 协议 v2。
- **未配置 AI 不再「AI 待命」**：等待改为 30 秒空闲超时（收到任意流式事件即重置，长回答不再被固定总超时误杀）；宿主返回 200 但业务失败（未配置/未启用）立即收口成「AI 不可用」，不再一直等到超时。
- **发送按钮禁用有原因**：按钮被禁用时直接说明原因（例如尚未勾选同意），不再看起来像 AI 一直在等待。
- **提示文案改写**：「AI 不可用」「AI 空闲超时」中英文案统一，失败后可直接重试。
- **3.9 兼容层注记**：记录 3.9 兼容层当前只映射「快速卡」，恢复角标需改走 V2 端点并重新生成契约夹具，避免后续误判。
- **生态底座（lv-kit）**：AI 路由升级为协议 v2，同页多个插件复用同一路由实例；等待总时长改为真正的硬中断，不再出现远超预期的空白等待；新增只读去向预检，各插件统一显示真实首个通道与是否离开本机；第 5 级固定为「离线规则草稿」并如实标注；五级通道文案去掉过度承诺（T4 标注约 45 秒/次与每日 100 次上限）。

![实机演示](assets/demo-siyuan-speed-switch.webp)

> 📺 查看完整交互教程与高清视频演示：[小驴雷切官网文档中心](https://docs.68298100.xyz/10-雷切/10.1-雷切-介绍篇) · [全生态联动指南](https://docs.68298100.xyz/40-插件联动指南)

<details>
<summary>展开查看历史版本更新摘要（v2026.12.3 及更早版本 · 完整记录见 <a href="./CHANGELOG.md">CHANGELOG.md</a>）</summary>

- **v2026.12.3（2026-12-02）**：生态 2026.12.3 紧急热修 · 跨版本混载 `lv-kit` 样式隔离与罗盘自愈。

- **v2026.12.2（2026-12-02）**：生态 Wave 1B 切片栈零拷贝组装模式（`((id))` / `{{SELECT}}`，该能力已在后续版本下线）、`doc#59` 通知极简改造与 7 项罗盘失效修复。

- **v2026.12.1（2026-12-02）**：生态 Wave 1A 安全加固与底座全链路收口 · 不可伪造生态桥凭据、可重入跨窗互斥锁与 `12-01` 空日记安全清理向导。

- **v2026.12.0（2026-12-01）**：生态 2026.12.0 安全止血与底座一致性升级 · P1 Gist 凭据隔离、全运行时安全边界加固与 `listOpenNotebooksStrict` 严格闭库拦截。

- **v2026.11.1（2026-11-30）**：生态 v4.1 统一日历版 · 预览缓存失效、防抖快照、滚屏作用域修复与思源版 Style Settings 面板上线。

- **v0.48.100（2026-11-30）**：v4.0.1 底座开关思源磁盘持久化、块助手资产库上架「超级块制卡」与片段实验室「选择片段」卡片一体化精修。

- **v0.48.99（2026-11-30）**：第四版（v4.0）`lv-kit` 底座大瘦身、Task Horizon 兼容、块助手右槽走廊与 `repro:audit` 3/3 合龙。

- **v0.48.98（2026-11-30）**：v3.1 跨插件桥接修复、图标合规、底座块助手方案 B 与安卓真机/桌面窄分栏 Bug 全量清零。

- **v0.48.97（2026-11-29）**：第三版极简聚焦与持久撤销（Plan A 收口）、`lv-kit` v210 与三轮 UI/块助手深扫清零。

- **v0.48.96（2026-11-28）**：全生态底座 v200 瘦身与原生罗盘图标恢复、`lvSnapshotVault` 跨机容灾与 `lvAiGate` 隐私闸门接入。

- **v0.48.95（2026-11-27）**：全生态 `lv-kit` 零 Protyle DOM 残留治理合龙、多轮走查盲区清零、排序保留搜索词与 Enter 防抖冲刷加固。

- **v0.48.94（2026-11-26）**：全生态大重构里程碑正式版，插件页签自动归组并标明来源、三大共享中枢、`.lv-ai-thinking` 等待卡、`#### 🐴 小驴记录` 四级折叠日记区及零 `:has()` 60fps 性能优化。
- **v0.48.93（2026-11-23）**：启动存储加载分级（18 项收敛至 5 项）、慢读门闩与外部同步保护。

- **v0.48.91（2026-11-15）**：罗盘中枢顶栏常驻与防抖，全生态通知体系与长效免打扰，极速切换器与切片库体验打磨。

- **v0.48.90（2026-11-13）**：思源 3.8.10+ 原生特性适配（文档树菜单与斜杠保护）、输入法合成期守卫与剪贴板健壮性加固。
- **v0.48.88（2026-11-04）**：接入小驴全家桶 7 大生态基础设施，上线「今日生态流」入口与底栏协同指示器。
- **v0.48.87（2026-11-01）**：第二面板 Apple Bento 3.0 / Liquid Glass 3.0 全面重构。
</details>

---

## 🐴 小驴思源全家桶生态矩阵与交流

本插件为「小驴思源生态」8 大官方集市插件之一。所有插件共享小驴罗盘（顶栏常驻中枢）、全域穿透搜索与统一备份恢复：

| 插件名称 | 核心用途 | 官方集市 / 仓库 |
| :--- | :--- | :--- |
| **小驴打卡** | 本地优先习惯打卡、日程提醒与多维人生热力图工作台 | [`siyuan-checkin`](https://github.com/xiaolv-suite/siyuan-checkin) |
| **小驴管家** | 一物一档家庭档案、证照保单到期预警与 LifeLog 流水协同 | [`siyuan-home`](https://github.com/xiaolv-suite/siyuan-home) |
| **小驴人脉** | 一人一文档人际管理、离线人脉地图与会前破冰速览 | [`siyuan-contacts`](https://github.com/xiaolv-suite/siyuan-contacts) |
| **小驴拾遗** | 剪藏文章深度消化、读库正文有据问答与 4 大学术著录 | [`siyuan-glean`](https://github.com/xiaolv-suite/siyuan-glean) |
| **小驴闪卡** | 原生 FSRS 算法调度、SiYuan 3.9 V2 双轨兼容与全场景极速制卡 | [`siyuan-lv-cards`](https://github.com/xiaolv-suite/siyuan-lv-cards) |
| **小驴考试** | 全真模拟考场环境、错题靶向归因复训与 A4 双栏印卷 | [`siyuan-exam`](https://github.com/xiaolv-suite/siyuan-exam) |
| **小驴常用** | 思源原生块级常用语、动态变量模板、片段嵌套与安全剪贴板历史 | [`xiaolv-common`](https://github.com/xiaolv-suite/xiaolv-common) |
| **小驴雷切** | 极速页签切换、片段实验室与智能悬浮球 | [`siyuan-speed-switch`](https://github.com/xiaolv-suite/siyuan-speed-switch) |

💬 **官方交流与需求反馈 QQ 群**：**871707735**（开发者实时在线，欢迎反馈问题、交流使用体验与提交新功能构想）。

---

## 🎯 为什么需要小驴雷切？它解决什么问题？

当你在思源笔记中打开十几个页签、在多个项目间频繁穿插或安全调试自定义样式时，往往面临**“页签找不着、误关难找回、CSS 调试容易破坏宿主、高频动作找不到”**四大痛点：

| 痛点场景 | 原生思源 / 传统操作局限 | 小驴雷切解决方案 |
| :--- | :--- | :--- |
| **页签堆积，找不着也回不去** | 打开十几个页签后标题被挤成缩略图标，误关后想找回历史难如登天 | **全能切换器 (Switcher)**：汉字全拼/简拼秒级检索，大纲正文双栏即时预览，`Ctrl+Shift+T` 一键撤销找回 |
| **自定义 CSS/JS 易崩溃白屏** | 在思源调试样式一旦写错整站白屏，甚至无法打开设置撤销修改 | **片段实验室 (Studio)**：独立 iframe 沙箱隔离预览，行号语法诊断，一键开关，内置 76 款官方片段 + 26 款链滴社区精选（共 102 款） |
| **全天候高频操作无处安放** | 常用操作藏在层层多级菜单里，鼠标需频繁长途移动寻找按钮 | **全局智能悬浮球 (FAB)**：主窗口与移动端边缘贴靠，自动识别正文选区动态置顶匹配动作，四向滑动手势绑定 |

---

## 🌟 三大核心工作入口与功能说明

| 入口表面 | 解决的核心问题 | 支持形态与核心能力 |
| :--- | :--- | :--- |
| **第一面板：切换器 (Switcher)** | **“去哪儿”**：毫秒级检索已开页签、收藏、最近关闭与全库内容，右侧 34% 独立阅读窗格实时预览大纲与正文。 | 桌面全屏/自适应弹窗、右侧栏 Dock、移动端 Sheet；支持汉字全拼/简拼、路径首字母缩写、多模态穿透与次级动作画板。 |
| **第二表面：片段实验室 (Studio)** | **“改什么”**：左中栏安全管理与沙箱预览 CSS/JS 片段（76 款官方内置 + 26 款链滴社区精选，共 102 款）；右栏集成 AI 伴侣。 | 桌面窗口；支持行号/括号诊断、零依赖 CSS 格式化、回收站版本自愈与 Style Settings。 |
| **全局触发器：悬浮球 (FAB)** | **“随处可达”**：主窗口与移动端全局边缘吸附，识别当前正文选区特征动态置顶最匹配的快捷动作。 | 支持自由停放/贴边半隐、四向快滑手势绑定、单击/双击/长按独立映射、1–9 数字固定槽与移动端防宿主侧滑冲突（`data-prevent-swipe`）。 |

> 注：原旧版独立 Bento 小组件工作台已按 Plan A 极简聚焦策略下线，并统一收口整合至顶栏「小驴罗盘」。

### 核心特性详解
1. **深入穿透检索与次级动作画板（Action Palette）**：
   - 支持 `:标题`（或 `@标题`）大纲穿透、`^正文块` 块级穿透、`#标签`、`!书签`、`-待办`、`>命令` 及 `?速查` 符号导航速查指引（CheatSheet），点击已激活药丸可二次点击反选重置；
   - 在任意卡片或结果项上按 `Ctrl+K` 或 `⌘K` 呼出次级动作画板，支持右侧/下方分屏打开、复制块超链/Markdown 引用、将当前打开页签保存为文档集、导出大纲思维导图；
   - 搜索框支持**两阶梯智能 Escape 回退**：首按 Esc 清空关键词保留模式前缀，再按清空前缀回全量，第三次按 Esc 关闭窗口。
2. **命名文档集（Document Sets）与 Agent 受控能力**：
   - 将当前工作区所有打开页签保存为命名文档集（保留活动页签焦点标记与最多 3 版覆盖历史），恢复前自动预检缺失项并支持导出恢复报告；
   - 提供只读工作区与文档上下文协议（[Agent 上下文契约说明](docs/agent-document-context-m2.md)）。

---

## ⚡ 三步快速上手（Quick Start）

1. **一键呼出**：在思源笔记任意界面按下默认快捷键 `Alt + Shift + S`（macOS 为 `Option + Shift + S`）或点击顶栏雷切图标唤出第一面板切换器；
2. **极速检索**：输入文档标题、关键词或拼音首字母简拼（如输入 `yj` 匹配“研究规范”），或点击顶栏多模态药丸（`@大纲`、`^正文块`、`#标签`、`!书签`、`-待办`）深入全库检索；
3. **秒级动作**：按 `Enter` 直接切换文档，按 `Ctrl+K`（或 `⌘K`）呼出次级动作画板分屏打开；在正文选中文本后，也可通过悬浮球的上下文动作进行快速记录、收录或制卡。

---

## 📦 安装方式

1. **思源集市安装（推荐）**：打开思源笔记 `设置` → `集市` → `插件`，搜索 **「小驴雷切」**（或 `siyuan-speed-switch`）点击下载并启用；
2. **离线安装包手动安装**：获取发行归档包 `package.zip`（见 Releases 或本地构建产物），解压至思源工作空间下的 `data/plugins/siyuan-speed-switch/` 目录，在思源 `设置` → `插件` 中开启开关即可生效；
3. **升级与安全回退**：升级前可在插件 `设置` → `数据与存储` 中一键导出完整配置备份包（Config Pack）；插件所有用户数据均保存在工作区 `data/storage/petal/siyuan-speed-switch/` 下，停用或覆盖升级不会丢失已有收藏、文档集与布局配置。

> 最低宿主版本：**思源笔记 v3.8.4+**（桌面端 / 侧栏 Dock / 移动端全平台支持，包括 Android 与 iOS）。

---

## ⚙️ 设置项说明（10 大配置面板）

在切换器右上角点击「设置」齿轮或在命令面板执行「打开小驴雷切设置」，即可通过顶部搜索框跨 10 个分组检索配置：

| 设置分组 | 核心设置项 | 默认值 | 说明 |
| :--- | :--- | :---: | :--- |
| **1. 外观 (Appearance)** | 皮肤模式、界面密度（舒适/紧凑）、减弱动态效果 | `融合主题 / 舒适` | 支持默认融合、液态玻璃、暗夜玻璃、暖纸墨水等独立皮肤与低眩晕减动效。 |
| **2. 行为 (Behavior)** | 拼音首字母/全拼匹配、复用已打开页签、离开自动快照 | `开启` | 控制搜索匹配策略、打开文档是否优先激活已有页签及切换后位置恢复。 |
| **3. 面板 (Panels)** | 面板尺寸模式（全屏/自适应/固定宽高）、缩略图开关、模块显隐 | `全屏 / 开启` | 独立配置切换器、片段实验室的窗口尺寸，或按需隐藏不使用的表面入口。 |
| **4. 收藏 (Favorites)** | 收藏分组创建、重命名、排序与智能动态收藏组 | `默认未分组` | 管理多层级收藏分类，支持按查询条件配置动态智能分组。 |
| **5. 快捷动作 (Quick Actions)** | 桌面端、侧栏端、移动端工具栏快捷按钮分配与排序 | `三端独立预设` | 自定义各端工具栏显示的一级动作与顺序，日记入口三端常驻可达。 |
| **6. 悬浮球 (Floating Ball)** | 桌面/移动端开关、贴边吸附、单击/双击/长按与四向快滑动作、1–9 固定槽 | `关闭（首次使用引导）` | 可视化预览并配置悬浮球尺寸、透明度、手势映射及独立配置导入导出；首次启用前不占用屏幕边缘。 |
| **7. 文档集 (Document Sets)** | 文档集新建、覆盖、重命名、版本差异对比、恢复预览、Essentials 常驻文档 | `按需保存` | 一键捕获或恢复项目工作区页签快照，支持 JSON 导入导出与 Markdown 恢复报告。 |
| **8. 日记 (Journal)** | 默认日记笔记本选择、只读探测与点击创建策略 | `首次触发引导` | 指定快速日记、今日待办与快速记录的目标笔记本。 |
| **9. 移动端 (Mobile)** | 手机卡片列数（单列/双列/自动）、移动缩略图高度（48–200px） | `自动 / 80px` | 针对手机竖屏与横屏优化卡片密度，全控件满足 ≥44px 触控热区。 |
| **10. 存储 (Storage)** | 18 项存储键用量进度条、迁移健康状态、完整配置包（Config Pack）导入导出 | `本地存储` | 查看各存储键占用与 schema 健康度，支持带差异预览的配置包备份与恢复。 |

---

## ⌨️ 常用快捷键一览表

| 快捷键 (Windows / Linux) | 快捷键 (macOS) | 触发范围 | 执行动作 |
| :--- | :--- | :--- | :--- |
| `Alt + Shift + S` | `Option + Shift + S` | 全局（可在思源快捷键设置自定义） | 打开第一面板（切换器 Switcher） |
| `Ctrl+K` 或 `⌘K` | `Cmd+K` 或 `⌘K` | 切换器卡片 / 搜索结果项 | 唤出该条目的次级动作画板（Action Palette） |
| `Shift+F10` | `Shift+F10` | 切换器卡片 | 键盘呼出聚焦卡片上下文操作菜单 |
| `Ctrl+Shift+T` | `Cmd+Shift+T` | 切换器面板内 / 动作画板 | 一键撤销关闭并恢复最近关闭的页签 |
| `Alt+R` | `Option+R` | 切换器卡片 / 搜索结果项 | 在「小驴思阅」中打开阅读该文档（未安装时回退默认编辑器） |
| `Ctrl+Shift+S` / `⌘⇧S` | `Cmd+Shift+S` / `⌘⇧S` | 切换器动作画板 | 将当前所有打开页签一键保存为新文档集 |
| `Alt + C` | `Alt + C` | 切换器搜索结果项 | 一键复制当前文档或命中块的 `siyuan://` 链接 |
| `Home` / `End` / `PgUp` / `PgDn` | `Home` / `End` / `PgUp` / `PgDn` | 切换器 / 悬浮球更多面板 | 跳至首尾卡片或跨步巡航 |
| `1 ~ 9` | `1 ~ 9` | 切换器 / 悬浮球更多面板 | 直接激活对应的第 1 至 9 项候选 |
| `Ctrl + S` | `Cmd + S` | 片段实验室（编辑区） | 保存当前正在编辑的代码片段草稿 |
| `Ctrl + Shift + D` | `Cmd + Shift + D` | 片段实验室 | 运行代码片段语法诊断自检 |
| `Ctrl + Z` / `Ctrl + Y` | `Cmd + Z` / `Cmd + Shift + Z` | 片段实验室（编辑区） | 撤销与重做代码修改 |
| `Esc` | `Esc` | 任意面板 / 弹窗 | 阶梯清空搜索词 / 失焦退出编辑区 / 关闭当前弹窗 |

---

## ❓ 常见问题（FAQ）

### Q1: 为什么按 `Ctrl+P` 打开的是思源自带搜索，而不是小驴雷切？
**解答**：为避免覆盖思源原生的全局搜索热键（`Ctrl+P`），小驴雷切的默认切换器快捷键为 **`Alt + Shift + S`**（macOS 为 `Option + Shift + S`）。如需改为其他顺手热键，可在思源 `设置` → `快捷键` → `插件` 中找到「小驴雷切」自由修改。

### Q2: 搜索框输入关键词后，如何搜索还没打开过的全库笔记或正文段落？
**解答**：直接输入普通词时，第一层会立即过滤已打开页签，并在下方渐进展示已打开文档内容与全库标题匹配；若要直接穿透检索全库正文块或标题大纲，请在词前加上 `^正文内容` 或 `:标题关键词`（或直接点击搜索框下方的 `^正文`、`@大纲`、`#标签`、`!书签`、`-待办` 模式药丸）。

### Q3: 移动端拖动悬浮球或滑动抽屉时，会误触发思源的左右侧栏吗？
**解答**：不会。移动端悬浮球、切换器与相关弹窗根节点均已声明思源官方手势所有权标记（`data-prevent-swipe="true"`）并配合 8px 触摸斜坡分流，确保插件内手势与宿主侧滑互不干扰。

---

## 🔒 隐私与本地优先说明

- **100% 本地优先**：插件全部核心逻辑均在本地运行（`data/storage/petal/siyuan-speed-switch/`），不设任何遥测埋点或外网统计服务器，绝不上传任何笔记正文与个人数据；未配置外网 AI 时零外网请求。
- **Gist 凭据隔离与 AI 隐私闸门**：片段分享 Gist Token 与敏感凭据严禁明文混入常规设置包（独立隔离校验）；AI 辅助严格经 `lvAiGate` 隐私闸门校验，支持在小驴罗盘一键开启「仅允许思源本体 AI」。
- **跨机容灾底座**：`lvSnapshotVault` 按设备独占分片写入 `/data/storage/petal/xiaolv-suite/vault/devices/<deviceId>/`（`manifest.json` + `siyuan-speed-switch.lvsnap.gz`），自动剥离一切敏感 Token 与密钥。

---

## 🛠️ 发布前检查与工程验证 (Release Checklist)

本项目执行严格的本地离线构建与发布前检查（Release Checklist）：
- 运行 `pnpm run verify:release` 执行 TypeScript 类型检查、可复现双构建审计、全量单元/契约测试与 5 套 Chromium 冒烟验证；
- 测试运行器自动发现并执行仓库中的全部 `*.test.cjs` 测试文件；
- 生产构建输出包含 `dist/` 与离线安装包 `package.zip`；
- 桌面端与移动端兼容性验证遵循证据分级原则（浏览器模拟仅作结构冒烟，不冒充 Android 真机验收）；
- 本地正式发布候选版本（published release candidate）须通过全部离线门禁并保留上一版可回滚归档包后方可封验。

> 架构设计详见 [系统架构图](docs/architecture.svg) 与 [界面结构图](docs/interface-map.svg)。当前版本为 `v2026.12.34`。

---

## 📄 开源协议 (License)

[MIT License](LICENSE) · Copyright (c) 2026 xiaolv-suite · 当前版本为 `v2026.12.34`
