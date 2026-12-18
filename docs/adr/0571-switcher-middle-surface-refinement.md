# ADR 0571：切换器中间页面显示优化（右栏自适应折叠、插件紧凑入口、宽文档卡重排与中性空态）

- 日期：2026-12-18
- 状态：已采纳（topic#139，孙堃裁定 msg#15758 选项 1 推荐方案；本地后续版本实现）
- 关联：ADR 0082（第一面板共享预览窗格，本次修订其决定 2 并新增决定 7）、审计报告 `speed-switcher-audit.md`
- 范围：`src/runtime/switcher-cards.ts`、`src/doc-search-ui.ts`、`src/runtime/switcher-keyboard-nav.ts`、`src/runtime/doc-search-host.ts`、`src/runtime/switcher-dialog.ts`、`src/runtime/quick-actions-host.ts`、`src/search-model.js`、`src/util.js`、`src/i18n/{zh-CN,en}.json`、`src/styles/_03/_11/_12/_13`

## 背景

topic#139 截图显示桌面切换器存在五类问题：右侧「文档速览」在没有任何可预览对象时仍占约 34% 宽 × 整列高；6 张插件卡左半是重复标题/来源的装饰性假缩略图、右半又重复同名徽标；宽文档卡缩略图 200px 挤压标题导致硬截断且路径重复叶标题；插件页空态用红色 blocked 胶囊并重复两遍「仅文档支持大纲预览」、动作按钮 20px/10px 且查找未禁用；1-9 序号角标与关闭按钮重叠、focused 与 active 共用同一蓝框、卡片 `role=button` 内嵌真实按钮、分组计数远离标签、footer 双行。

## 决策

1. **右栏预览自适应（修订 ADR 0082 决定 2/6，新增决定 7）**
   - 当前列表没有任何带合法 `rootId`（`^\d{14}-[0-9a-z]+$`）的文档卡时：不挂载 `.sw__doc-preview`、不加 `sw--with-preview`，`.sw__tab-content` 占满整行；`.sw__tab-preview` 容器保留以兼容 `focusCard` 检查。
   - 存在文档卡但默认焦点/活动卡是插件/系统页时：右栏默认折叠为 40px 窄轨（`sw--preview-collapsed`），只显示带 `aria-expanded` / 双语 `aria-label` 的 `sw__doc-preview-rail-toggle`；聚焦/激活文档卡时自动展开。
   - 用户显式展开/折叠记录在会话级 `WeakSet`（不持久化、不新增设置项）；显式展开后插件焦点保持展开；固定预览（`docPreviewPins`）永不被折叠。查询清空重挂路径沿用列表的 `data-sw-preview-available` 与当前折叠态。
   - 文档聚焦/展开时的既有 `clamp(280px, 34%, 480px)` / 14px 间隔 / 满高拉伸保持不变。
2. **插件/系统页签紧凑去重（64–72px）**
   - 删除 `buildCardThumb` 对插件/系统页签的装饰性假缩略图与 `.sw__thumb-plugin-*` DOM/CSS；卡片新增 `sw__card--special` / `sw__card--plugin` 修饰类（`createCard`/`syncCardState` 同步维护）。
   - `.sw__meta` 作为紧凑入口行（68px，网格 `icon / title / sub`）：只保留真实插件图标（无图标时按 `tab.icon` → `special.icon` 真实 SVG/emoji 回退）、标题一次；来源仅在 `badgeText !== title` 时以低调次要文字出现（`.sw__plugin-badge`），同名 pill 不再渲染；1-9 角标 keycap 保留。
   - 移动端复用同一 DOM，仍满足 44px 动作与不溢出；宽卡模式下插件卡覆盖为 flex 68px 行。
3. **宽文档卡重排**
   - 2 列宽卡左列从 `minmax(200px, 38%)` 收窄为 `minmax(120px, 26%)`（约 124px），缩略图盒高保持 112px；`content-visibility` 固有高度匹配 `220px 112px`。
   - `.sw__meta` 改为两行网格：第一行 `icon + title`（标题独占整行，允许 2 行 clamp，不再被日期/徽标挤压）；第二行 `path + updated + changed`（日期/「有改动」弱化为低调 11–12px 文本/细边胶囊）。
   - `buildOpenedDocumentPathSummary` 去掉与标题相同的叶段（层级路径只保留父路径）；缺少 hPath 时不再用标题回填路径，仅保留笔记本名；`dataset.searchPath` 原始机器范围不变。
4. **预览空态中性化**
   - 非文档目标不再调用 `setDocPreviewStatus(pane, "blocked", ...)`，移除旧状态胶囊与重复文案；`setDocPreviewHint` 统一渲染 `.sw__doc-preview-empty-card` 内的单条 `.sw__doc-preview-hint`（保持 `role=status` / `aria-live=polite`）。
   - `docSearchPreviewUnavailable` 文案改为中性提示（zh：「当前为插件页面，聚焦文档卡片查看大纲与摘要」；en：「Plugin page — focus a document card to preview its outline and excerpt」）。
   - `syncDocPreviewPin` 统一按 `hasTarget = BLOCK_ID_RE.test(pinned || current || pane.dataset.rootId)` 设置 `disabled` + `aria-disabled`：打开/固定/查找在无对象或不支持时真正禁用；头部动作按钮提升到 `min-height: 28px` / `12px`。
5. **P2 细节**
   - 角标与动作：1-9 角标 `right: 4px`、`min-width/height: 18px`（占 4..22）；关闭 24px 移至 `right: 26px`（26..50）；复制按钮 `right: 54px`；置顶/收藏 24px（left 8/36）。粗指针媒体查询用透明 `::after` 将 24px 动作扩到 44×44 并以 44px 中心距排布。
   - focused vs active：`.sw__active` 用主色边框 + `1.5px` 环 + 淡主色底 + 左侧 3px 光条；`.sw__focused` 只用 2px 外描边 focus ring（无光条、无淡主色底）。`aria-current="page"` 只在活动页签由 `createCard`/`syncCardState` 写入；`focusCard` 只维护 `.sw__focused`，不再写 `aria-current`。
   - 语义：卡片容器从 `role="button"` 改为 `role="group"`，消除嵌套真实 `<button>` 的非法/易混淆 ARIA；键盘焦点模型（卡片 tabindex=0、方向键/1-9/Enter/Alt 快捷键、动作按钮焦点）保持不变。
   - 分组头：`.sw__group-title { flex: 0 1 auto; }` 让计数紧跟标签；插件分组文案去掉 `🧩`（zh/en + util 回退），只保留 SVG 图标。
   - 顶栏/底栏：桌面切换器隐藏与平台头重复的工具栏设置入口（保留 DOM/事件、移动端与侧栏）；生态状态条改为快捷栏同一行的普通 meta 文本（`.sw__ecosystem-status--inline`，去虚线胶囊，≥12px），`renderQuickActions` 重绘时保留并挂回该节点。未删除其它工具栏/快捷动作入口，避免破坏既有 E2E 深链与快捷键。

## 取舍 / 风险

- **宽卡缩略图缩到 ≈124px 后缩略图内文字更小**：本次按「先重排布局」落地（不改 `computeThumbScale` 契约与既有缩略图管线）；可读性主要由「标题独占 + 第二行路径/日期」补救，如后续仍不足，另立 ADR 评估替换为摘要文本或加载后的 2× 渲染。
- **未新增持久设置**：折叠/展开是会话级状态；刷新/重开切换器后插件焦点默认再次折叠。固定（pin）与用户显式展开在本会话内保留。
- **header/工具栏仍未删除全部重复入口**：平台头与工具栏还有帮助、片段实验室、日记等重叠，但现有 Playwright/E2E 与浏览器 smoke 通过可见选择器深链这些按钮；本次仅做低风险的去重/单行收敛，其余留待独立 ADR 与测试迁移。
- **空态文案 key 复用**：沿用 `docSearchPreviewUnavailable` key 但改为中性文案，避免同步改 6 处测试夹具；语义仍为「当前目标不支持大纲预览」。
- 真实桌面/移动 1440、390、深浅主题渲染与几何走查由 lead 另安排；本地已通过类型检查、全量单测、production build、bundle 预算与 i18n parity。
