// topic#139 小驴雷切切换器中间页面显示优化（后续版本）契约与行为门禁
// 覆盖孙堃裁定（msg#15758 选项 1）：
//   1) 右栏预览自适应/可折叠（无文档不挂、插件焦点 40px 窄轨、文档卡展开、固定不折叠）
//   2) 插件卡去重 + 64–72px 紧凑行（删除装饰性假缩略图，图标/标题一次，来源仅异名展示）
//   3) 宽文档卡重排（缩略图 ≈124px、标题独占一行、日期/改动第二行低调、路径去叶标题重复）
//   4) 预览空态中性化（无红色 blocked 徽标、单条 role=status、无对象时禁用动作、按钮 ≥28px/12px）
//   5) P2 细节：1-9 角标与动作不重叠、动作热区 ≥24/粗指针 44px、focused vs active 视觉与
//      aria-current=page、卡片 role=group 修嵌套 button、分组头计数贴标签/单图标、footer 单行收敛。
// 门禁纪律（docs/gate-audit-checklist.md）：
//   - 源码契约使用块/正则直接读取生产源码，不依赖注释自指；
//   - 行为测试走真实 DOM / compiled 生产函数（jsdom），不伪造生产实现；
//   - 文件末尾独立负向注入：逐一破坏源码/样式/文案后断言校验器精准抛错。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const {JSDOM} = require("jsdom");
const {readSourceText, readSourceFile} = require("./source-scan.cjs");
const {buildDocPreviewSnapshot} = require("../src/search-model.js");
const {createPlatformStatus} = require("../src/platform-dom.js");
const findModule = require("../src/doc-preview-find.js");

const ROOT = path.resolve(__dirname, "..");

function loadSources() {
    const zh = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "zh-CN.json"), "utf8"));
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "en.json"), "utf8"));
    return {
        cards: readSourceText(path.join(ROOT, "src", "runtime", "switcher-cards.ts")),
        docUi: readSourceText(path.join(ROOT, "src", "doc-search-ui.ts")),
        keyboard: readSourceText(path.join(ROOT, "src", "runtime", "switcher-keyboard-nav.ts")),
        dialog: readSourceText(path.join(ROOT, "src", "runtime", "switcher-dialog.ts")),
        quick: readSourceText(path.join(ROOT, "src", "runtime", "quick-actions-host.ts")),
        docHost: readSourceText(path.join(ROOT, "src", "runtime", "doc-search-host.ts")),
        searchModel: readSourceText(path.join(ROOT, "src", "search-model.js")),
        util: readSourceText(path.join(ROOT, "src", "util.js")),
        scss03: readSourceText(path.join(ROOT, "src", "styles", "_03-switcher-mobile.scss")),
        scss11: readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss")),
        scss12: readSourceText(path.join(ROOT, "src", "styles", "_12-r54-surface-adapter.scss")),
        scss13: readSourceText(path.join(ROOT, "src", "styles", "_13-doc-tree.scss")),
        zh,
        en,
    };
}

function validatePreviewRail(s) {
    assert.match(s.cards, /const hasDocCards = all\.some\(\(item\) => blockIdRe\.test\(this\.rootIdOf\(item\.tab\) \|\| ""\)\);/,
        "renderList 必须按当前卡片是否含合法 rootId 文档卡决定是否挂预览");
    assert.match(s.cards, /layout\.dataset\.swPreviewAvailable = hasDocCards \? "1" : "0";/,
        "layout 必须记录预览可用性供 doc-search-host 清查询重挂使用");
    assert.match(s.cards, /mountDocPreviewPane\.call\(this, layout, scrollElement, measuredWidth, hasDocCards\);/,
        "renderList 必须把 hasDocCards 传给 mountDocPreviewPane（无文档卡不挂）");
    assert.match(s.cards, /layout\.classList\.toggle\("sw--preview-collapsed", initialCollapsed\);/,
        "默认焦点是插件卡时初始右栏应为折叠窄轨");
    assert.match(s.cards, /!isDocPreviewPinned\(scrollElement\)\s*&&\s*!isDocPreviewRailUserExpanded\(scrollElement\)/,
        "初始折叠必须尊重固定与用户显式展开偏好");
    assert.match(s.docUi, /if \(available === false\)\s*\{\s*box\.classList\.remove\("sw--with-preview", "sw--preview-collapsed"\);[\s\S]*?docPreviewPanes\.delete\(scrollElement\);[\s\S]*?return;/,
        "无文档卡时 mountDocPreviewPane 必须移除 sw--with-preview 且不挂窗格");
    assert.match(s.docUi, /previewAvailable = box\.dataset\.swPreviewAvailable !== "0"[\s\S]*?\.some\(\(card\) => !card\.classList\.contains\("fn__none"\) && BLOCK_ID_RE\.test\(card\.dataset\.rootId \|\| ""\)\);[\s\S]*?if \(!previewAvailable\) \{[\s\S]*?mountDocPreviewPane\.call\(this, box, scrollElement, 0, false\);\s*return;/,
        "previewTabOrDoc 必须按 DOM 文档卡事实在无文档时拒绝重挂预览/窄轨");
    assert.match(s.docUi, /className = "sw__doc-preview-rail-toggle"/,
        "预览头必须提供明确可用的速览折叠/展开入口");
    assert.match(s.docUi, /tabPreviewBox\.classList\.toggle\("sw--preview-collapsed", collapsed\);/,
        "插件页聚焦折叠、文档卡聚焦展开必须由 previewTabOrDoc 维护");
    assert.match(s.docUi, /item\.closest<HTMLElement>\("\.sw__tab-preview"\)\?\.classList\.remove\("sw--preview-collapsed"\);\s*syncDocPreviewPin\.call\(this, scrollElement\);\s*return;/,
        "固定预览必须保持展开且不被插件焦点折叠");
    assert.match(s.docUi, /docPreviewRailUserExpanded\.add\(scrollElement\);/,
        "用户显式展开必须记录在会话级状态中");
    assert.match(s.docUi, /const collapsed = !BLOCK_ID_RE\.test\(rootId\) && !docPreviewRailUserExpanded\.has\(scrollElement\);/,
        "折叠条件必须是插件/系统页且未被用户显式展开");
    assert.match(s.docHost, /mountDocPreviewPane\.call\(this, tabLayout, scrollElement, 0, hasDocCards\);/,
        "查询清空恢复页签列表时也必须沿用可预览性");
    assert.match(s.scss13, /\.speed-switch \.sw__tab-preview\.sw--with-preview\.sw--preview-collapsed \{\s*grid-template-columns: minmax\(0, 1fr\) 40px;/,
        "折叠窄轨宽度必须为 40–44px 且中间卡片拿回剩余宽度");
}

function validateNeutralEmptyState(s) {
    assert.match(s.docUi, /card\.className = "sw__doc-preview-empty-card";/,
        "空态/不支持态必须复用中性空态卡样式");
    assert.match(s.docUi, /hint\.setAttribute\("role", "status"\);\s*hint\.setAttribute\("aria-live", "polite"\);/,
        "中性空态必须保留读屏可感知的 role=status/aria-live");
    assert.doesNotMatch(s.docUi, /setDocPreviewStatus\(pane, "blocked"/,
        "插件页不再渲染红色 blocked 状态徽标");
    assert.match(s.docUi, /pane\.querySelector\("\.sw-platform-status"\)\?\.remove\(\);/,
        "非文档目标必须移除旧状态徽标避免红色 error 残留");
    assert.match(s.docUi, /openBtn\.disabled = !hasTarget;\s*openBtn\.setAttribute\("aria-disabled", String\(openBtn\.disabled\)\);/,
        "无预览对象时打开按钮必须真正禁用");
    assert.match(s.docUi, /pin\.disabled = !pinned && !current;\s*pin\.setAttribute\("aria-disabled", String\(pin\.disabled\)\);/,
        "无预览对象时固定按钮必须真正禁用");
    assert.match(s.docUi, /findToggle\.disabled = !hasTarget;\s*findToggle\.setAttribute\("aria-disabled", String\(findToggle\.disabled\)\);/,
        "无预览对象时查找按钮也必须禁用");
    assert.match(s.scss03, /\.sw__doc-preview-open,\s*\.sw__doc-preview-rail-toggle,\s*\.sw__doc-preview-pin,\s*\.sw__doc-preview-find-toggle \{[^}]*min-height: 28px;[^}]*font-size: var\(--sw-font-sm, 12px\);/,
        "预览头动作按钮热区必须 ≥28px、文本 ≥12px");
    assert.match(s.zh.docSearchPreviewUnavailable, /插件页面/,
        "中文不支持态文案应为中性提示（当前为插件页面…）");
    assert.match(s.en.docSearchPreviewUnavailable, /Plugin page/i,
        "英文不支持态文案应为中性提示");
    for (const key of ["docSearchPreviewExpandRail", "docSearchPreviewCollapseRail", "docSearchPreviewRailTitle"]) {
        assert.ok(s.zh[key] && s.en[key], `i18n 双语必须补充 ${key}`);
    }
}

function validatePluginCardCompact(s) {
    assert.doesNotMatch(s.cards, /sw__thumb-plugin-title|sw__thumb-plugin-source|sw__thumb--special/,
        "插件卡不得再生成装饰性假缩略图/重复标题/重复来源 DOM");
    assert.match(s.cards, /if \(!special\.isSpecial\) card\.appendChild\(this\.buildCardThumb\(tab\)\);/,
        "仅文档卡渲染缩略图区，插件/系统页签不渲染假缩略图");
    assert.match(s.cards, /\(special\.isSpecial \? " sw__card--special" : ""\)\s*\+ \(special\.isPlugin \? " sw__card--plugin" : ""\)/,
        "createCard/syncCardState 必须同步 sw__card--special / sw__card--plugin 修饰类");
    assert.match(s.cards, /if \(special\.badgeText !== titleText\) \{/,
        "来源名与标题同名时不得重复渲染来源徽标");
    assert.match(s.scss11, /\.sw__card--plugin \.sw__meta,\s*\.sw__card--special \.sw__meta \{[^}]*min-height: 68px;/,
        "插件卡紧凑行高必须落在 64–72px 档（68px）");
    assert.match(s.scss11, /\.speed-switch:not\(\.sw__mobile\) \.sw__card\.sw__card--plugin \.sw__meta,\s*\.speed-switch:not\(\.sw__mobile\) \.sw__card\.sw__card--special \.sw__meta \{[^}]*min-height: 68px;[^}]*padding-block: 10px;/,
        "桌面默认视图插件卡必须用更高特异度覆盖 _04 的 .sw__meta min-height 规则");
    assert.match(s.scss13, /\.sw__card\.sw__card--plugin,\s*\.sw__card\.sw__card--special \{[^}]*min-height: 68px;/,
        "宽卡模式下插件/系统入口必须保持 68px 紧凑行高");
    assert.doesNotMatch(s.scss11, /\.sw__thumb-plugin-card|\.sw__thumb-plugin-title/,
        "旧假缩略图样式必须清理，避免死类进包体");
    assert.match(s.cards, /const fallback = resolveIconFallback\(tab\.icon \|\| \(special\.isSpecial \? \(special\.icon \|\| ""\) : ""\)\);/,
        "无图标插件页回退必须走真实图标解析（非空白/无限加载）");
}

function validateWideDocCard(s) {
    assert.match(s.scss13, /grid-template-columns: minmax\(120px, 26%\) minmax\(0, 1fr\);/,
        "2 列宽卡缩略图列必须收窄到 minmax(120px,26%)（约 124px）");
    assert.doesNotMatch(s.scss13, /minmax\(200px, 38%\)/,
        "旧 200px 缩略图列规则必须移除");
    assert.match(s.scss13, /grid-template-areas:\s*"icon title title title"\s*"path path updated changed";/,
        "宽文档卡标题必须独占第一行，路径/日期/改动落第二行");
    assert.match(s.scss13, /\.sw__card:not\(\.sw__card--special\) \.sw__meta \.sw__title \{[\s\S]*?-webkit-line-clamp: 2;/,
        "宽文档卡标题允许两行展示避免硬截断");
    assert.match(s.scss13, /contain-intrinsic-size: 220px 112px;/,
        "宽卡 intrinsic size 必须匹配 112px 行高");
    assert.match(s.searchModel, /segments\[segments\.length - 1\]\.trim\(\) === leafTitle/,
        "路径摘要必须去掉与标题相同的叶段");
    assert.doesNotMatch(s.searchModel, /readablePath = normalizeReadableDocumentPath\(\s*firstText\(fallbackTitle,/,
        "缺少 hPath 时不得再用标题填充路径摘要造成重复");
}

function validateActionAndA11y(s) {
    // 1-9 角标槽 right 4..22，关闭按钮 24px 位于 right 26..50，二者不重叠。
    assert.match(s.scss03, /\.sw__card\[data-sw-digit\]\s*\{[\s\S]*?&::after\s*\{[^}]*right: 4px;[^}]*min-width: 18px;[^}]*height: 18px;/,
        "序号角标必须落在右上角 18px 槽位（right 4..22）");
    assert.match(s.scss03, /\.sw__card \.sw__close \{\s*right: 26px;\s*\}/,
        "关闭按钮必须让出角标槽（right 26px 起）");
    assert.match(s.scss03, /\.sw__card \.sw__pin,\s*\.sw__card \.sw__fav-btn,\s*\.sw__card \.sw__close \{[\s\S]*?width: 24px;[\s\S]*?height: 24px;/,
        "桌面卡片动作按钮视觉与命中盒必须 ≥24px");
    assert.match(s.scss11, /@media \(pointer: coarse\) \{[\s\S]*?\.speed-switch \.sw__card \.sw__close,\s*\.speed-switch \.sw__card \.sw__copy-btn \{[\s\S]*?inset: -10px;/,
        "粗指针下必须用透明伪元素把动作命中盒扩到 44×44");
    // focused 与 active 视觉区分
    assert.match(s.scss03, /&\.sw__focused \{\s*border-color:[^}]*outline: 2px solid/,
        "键盘焦点态必须是外描边 focus ring");
    assert.match(s.scss03, /&\.sw__active \{\s*border-color: var\(--sw-color-accent\);\s*background-color:[^}]*box-shadow: 0 0 0 1\.5px/,
        "活动页签必须是主色细环 + 淡主色底");
    assert.match(s.scss11, /\.sw__card\.sw__active \{[\s\S]*?&::before \{\s*opacity: 1;/,
        "只有活动页签点亮左侧光条");
    assert.doesNotMatch(s.scss11, /\.sw__card\.sw__focused[^{]*\{[^}]*&::before\s*\{[^}]*opacity:\s*1;/,
        "焦点态不得与活动页签共用点亮光条");
    assert.match(s.scss11, /\.sw__card\.sw__focused \{[\s\S]*?outline: 2px solid/,
        "焦点态不得包含光条点亮规则");
    // aria / 语义
    assert.match(s.cards, /card\.setAttribute\("role", "group"\);/,
        "卡片容器必须使用合法容器语义避免 role=button 内嵌 button");
    assert.doesNotMatch(s.cards, /card\.setAttribute\("role", "button"\)/,
        "卡片不得再使用 role=button 包真实动作按钮");
    assert.match(s.cards, /if \(isActive\) card\.setAttribute\("aria-current", "page"\);\s*else card\.removeAttribute\("aria-current"\);/,
        "aria-current=page 必须跟随真正活动页签");
    assert.match(s.keyboard, /container\.querySelectorAll<HTMLElement>\("\.sw__card\.sw__focused"\)/,
        "focusCard 只清理焦点卡 sw__focused");
    assert.doesNotMatch(s.keyboard, /setAttribute\("aria-current", "true"\)/,
        "focusCard 不得再把 aria-current 给键盘焦点卡");
    // 分组头 / 图标 / footer
    assert.match(s.scss03, /\.sw__group-title \{\s*flex: 0 1 auto;/,
        "分组头标题不得 flex:1 把计数推到列右缘");
    assert.doesNotMatch(s.zh.groupPluginPages, /\p{Extended_Pictographic}/u,
        "中文插件分组文案不得再带 emoji 与 SVG 图标重复");
    assert.doesNotMatch(s.en.groupPluginPages, /\p{Extended_Pictographic}/u,
        "英文插件分组文案不得再带 emoji 与 SVG 图标重复");
    assert.match(s.util, /const groupLabel = \(ctx && ctx\.labels && ctx\.labels\.pluginGroup\) \|\| "";/,
        "util 默认插件分组回退不再带 emoji（12.39 i18n 预算剥离为空串兜底）");
    assert.match(s.dialog, /switcherEcoStatus\.classList\.add\("sw__ecosystem-status--inline"\);[\s\S]*?quickActionsHost\.appendChild\(switcherEcoStatus\);/,
        "桌面切换器生态状态必须并入快捷动作同一行");
    assert.match(s.quick, /const inlineEcoStatus = host\.querySelector<HTMLElement>\("\.sw__ecosystem-status--inline"\);/,
        "快捷动作重绘必须保留迁入的生态状态节点");
    assert.match(s.quick, /if \(inlineEcoStatus\) host\.appendChild\(inlineEcoStatus\);/,
        "快捷动作重绘后必须把生态状态挂回单行");
    assert.match(s.scss13, /\.speed-switch \.sw__ecosystem-status\.sw__ecosystem-status--inline \{[\s\S]*?border: 0;[\s\S]*?font-size: var\(--sw-font-sm, 12px\);/,
        "行内生态状态必须去虚线胶囊并保持 ≥12px");
    assert.match(s.scss13, /\.speed-switch:not\(\.sw__mobile\):not\(\.sw--sidebar\) \.sw__toolbar \.sw__settings-btn \{\s*display: none;/,
        "桌面工具栏与顶栏重复的设置入口必须隐藏（保留 DOM 与移动端）");
    // 样式红线：无 :has(、无新增全局根选择器污染
    for (const [name, css] of [["_03", s.scss03], ["_11", s.scss11], ["_12", s.scss12], ["_13", s.scss13]]) {
        assert.ok(!css.includes(":has("), `${name} 不得使用 :has( 选择器`);
        assert.doesNotMatch(css, /(^|\n)\s*:root\s*\{/, `${name} 不得新增 :root 全局规则`);
        assert.doesNotMatch(css, /(^|\n)\s*(html|body)\s*\{/, `${name} 不得新增 html/body 全局规则`);
    }
}

function validateAll(s) {
    validatePreviewRail(s);
    validateNeutralEmptyState(s);
    validatePluginCardCompact(s);
    validateWideDocCard(s);
    validateActionAndA11y(s);
}

test("topic#139 源码契约：预览自适应/插件紧凑/宽卡重排/中性空态/P2 细节全部落地", () => {
    validateAll(loadSources());
});

test("topic#139 行为：无文档不挂预览，插件焦点折叠窄轨、文档卡展开、显式展开记忆与固定不折叠", async () => {
    const docSearchTs = readSourceFile("src/doc-search-ui.ts");
    const ast = ts.createSourceFile("preview.ts", docSearchTs, ts.ScriptTarget.Latest, true);
    const names = new Set(["mountDocPreviewPane", "previewTabOrDoc", "previewBodyOf", "extractDocPreviewBlocks", "setDocPreviewHint", "setDocPreviewStatus", "cancelDocPreview", "scheduleDocPreview", "loadDocPreview", "ensureDocResultsBox", "disposeDocSearchSession", "docPreviewItemTitle", "docPreviewPinButtonOf", "syncDocPreviewPin", "toggleDocPreviewPin", "appendDocSearchHealthBadge", "createDocPreviewBody", "buildDocPreviewFindBar", "docPreviewFindToggleOf", "setDocPreviewFindOpen", "runDocPreviewFind", "moveDocPreviewHit", "updateDocPreviewFindCount", "focusDocPreviewHit", "resetDocPreviewFind"]);
    const pieces = ast.statements.filter((n) => ts.isFunctionDeclaration(n)
        ? names.has(n.name?.text)
        : ts.isVariableStatement(n) && n.declarationList.declarations.some((d) => /^(docPreview|DOC_PREVIEW)/.test(d.name.getText(ast))));
    const compiled = ts.transpileModule(
        pieces.map((n) => n.getText(ast).replace(/^export\s+/, "")).join("\n"),
        {compilerOptions: {target: ts.ScriptTarget.ES2020}},
    ).outputText;
    const dom = new JSDOM('<!doctype html><body><div id="scroll" class="sw__scroll"><div id="layout" class="sw__tab-preview sw--with-preview"><div class="sw__tab-content">'
        + '<div class="sw__card" id="docCard" data-tab-id="doc" data-root-id="20260926000000-bbbbbbb" data-title="Doc"></div>'
        + '<div class="sw__card sw__card--plugin" id="pluginCard" data-tab-id="plugin" data-title="Plugin"></div>'
        + '</div></div></div></body>');
    const document = dom.window.document;
    const timers = new Map();
    let timerId = 0;
    const window = {
        setTimeout: (fn) => { const id = ++timerId; timers.set(id, fn); return id; },
        clearTimeout: (id) => timers.delete(id),
    };
    const api = new Function(
        "document", "window", "BLOCK_ID_RE", "buildDocPreviewSnapshot", "createPlatformStatus", "disposeSearchSession",
        "applyPreviewFind", "clampScrollTop", "clearPreviewFind", "HIT_CLASS", "nextHitIndex",
        compiled + "\nreturn {mountDocPreviewPane, previewTabOrDoc};",
    )(document, window, /^\d{14}-[0-9a-z]+$/, buildDocPreviewSnapshot, createPlatformStatus, () => {},
        findModule.applyPreviewFind, findModule.clampScrollTop, findModule.clearPreviewFind, findModule.HIT_CLASS, findModule.nextHitIndex);
    const host = {
        isMobile: false,
        fetchKernelJson: async (url) => Promise.resolve(url.includes("Outline") ? {code: 0, data: []} : {code: 0, data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">Doc body</div></div>'}}),
        i18n: {
            docSearchPreview: "Preview", docSearchPreviewContent: "Excerpt", docSearchPreviewOutline: "Outline",
            docSearchPreviewEmpty: "Select", docSearchPreviewLoading: "Loading", docSearchPreviewStatusLoading: "Loading",
            docSearchPreviewStatusReady: "Ready", docSearchPreviewFailed: "Failed", docSearchPreviewNoContent: "Empty",
            docSearchPreviewUnavailable: "DocsOnly", docSearchPreviewPin: "Pin", docSearchPreviewUnpin: "Unpin",
            docSearchPreviewPinned: "Pinned · {x}", docSearchPreviewFind: "Find", docSearchPreviewFindScope: "Scope",
            docSearchPreviewFindNext: "Next", docSearchPreviewFindPrevious: "Prev", docSearchPreviewFindClose: "Close",
            docSearchPreviewFindNoResults: "None",
            docSearchPreviewExpandRail: "Expand preview", docSearchPreviewCollapseRail: "Collapse preview", docSearchPreviewRailTitle: "Preview",
        },
        docSearchState: {health: new Map(), sessions: new Map(), filters: new Map(), notebookNames: new Map()},
    };
    const scroll = document.getElementById("scroll");
    Object.defineProperty(scroll, "clientWidth", {value: 900});
    const layout = document.getElementById("layout");
    const docCard = document.getElementById("docCard");
    const pluginCard = document.getElementById("pluginCard");
    const flush = async () => { const pending = [...timers.values()]; timers.clear(); pending.forEach((fn) => fn()); await new Promise((r) => setImmediate(r)); };
    try {
        api.mountDocPreviewPane.call(host, layout, scroll, 900, true);
        assert.ok(layout.classList.contains("sw--with-preview"), "有文档卡时挂预览必须加 sw--with-preview");
        const pane = layout.querySelector(".sw__doc-preview");
        assert.ok(pane, "有文档卡时必须存在预览窗格");
        const pin = pane.querySelector(".sw__doc-preview-pin");
        const open = pane.querySelector(".sw__doc-preview-open");
        const find = pane.querySelector(".sw__doc-preview-find-toggle");
        assert.equal(pin.disabled, true, "无当前对象时固定禁用");
        assert.equal(open.disabled, true, "无当前对象时打开禁用");
        assert.equal(find.disabled, true, "无当前对象时查找禁用");
        assert.ok(pane.querySelector(".sw__doc-preview-empty-card"), "初始提示使用中性空态卡");
        assert.equal(pane.querySelector(".sw-platform-status"), null, "初始无红色状态徽标");

        // 插件卡聚焦 → 折叠为 40px 窄轨 + 中性空态单条 role=status
        api.previewTabOrDoc.call(host, scroll, pluginCard);
        assert.equal(layout.classList.contains("sw--preview-collapsed"), true, "插件卡聚焦必须折叠右栏");
        const status = pane.querySelector('[role="status"]');
        assert.ok(status, "不支持态必须保留 role=status 供读屏感知");
        assert.equal((pane.textContent.match(/DocsOnly/g) || []).length, 1, "不支持态文案只出现一次，不再胶囊+正文重复");
        assert.equal(pane.querySelector(".sw-platform-status"), null, "不支持态不得渲染红色 blocked 胶囊");
        assert.equal(pin.disabled, true, "不支持态固定禁用");
        assert.equal(open.disabled, true, "不支持态打开禁用");
        assert.equal(find.disabled, true, "不支持态查找禁用");

        // 文档卡聚焦 → 正常展开并启用动作
        api.previewTabOrDoc.call(host, scroll, docCard, true);
        assert.equal(layout.classList.contains("sw--preview-collapsed"), false, "选择文档卡必须展开预览");
        assert.equal(pin.disabled, false, "有文档对象时固定启用");
        assert.equal(open.disabled, false, "有文档对象时打开启用");
        assert.equal(find.disabled, false, "有文档对象时查找启用");
        await flush();
        assert.ok(pane.textContent.includes("Doc body"), "文档预览正文正常渲染");

        // 用户显式展开 → 插件焦点保持展开（会话记忆）
        api.previewTabOrDoc.call(host, scroll, pluginCard);
        assert.equal(layout.classList.contains("sw--preview-collapsed"), true, "切回插件卡自动折叠");
        const railToggle = pane.querySelector(".sw__doc-preview-rail-toggle");
        assert.equal(railToggle.getAttribute("aria-expanded"), "false", "折叠态 aria-expanded=false");
        railToggle.click();
        assert.equal(layout.classList.contains("sw--preview-collapsed"), false, "点击窄轨入口必须展开");
        assert.equal(railToggle.getAttribute("aria-expanded"), "true");
        api.previewTabOrDoc.call(host, scroll, pluginCard);
        assert.equal(layout.classList.contains("sw--preview-collapsed"), false, "用户显式展开后插件焦点保持展开");
        railToggle.click();
        assert.equal(layout.classList.contains("sw--preview-collapsed"), true, "显式折叠生效");

        // 固定预览 → 永不折叠且内容不被插件目标覆盖
        api.previewTabOrDoc.call(host, scroll, docCard, true);
        await flush();
        pin.click();
        assert.equal(pin.getAttribute("aria-pressed"), "true");
        api.previewTabOrDoc.call(host, scroll, pluginCard);
        assert.equal(layout.classList.contains("sw--preview-collapsed"), false, "固定预览必须保持展开不折叠");
        assert.ok(pane.textContent.includes("Doc body"), "固定中插件焦点不得覆盖固定正文");

        // 无文档卡（available=false）→ 移除 sw--with-preview 且不挂窗格
        const layout2 = document.createElement("div");
        layout2.className = "sw__tab-preview sw--with-preview";
        const scroll2 = document.createElement("div");
        api.mountDocPreviewPane.call(host, layout2, scroll2, 900, false);
        assert.equal(layout2.classList.contains("sw--with-preview"), false, "无文档卡必须移除 sw--with-preview");
        assert.equal(layout2.querySelector(".sw__doc-preview"), null, "无文档卡不得挂预览窗格");

        // 初始无文档卡（仅插件入口）+ 聚焦插件卡：不得重挂预览/窄轨
        const emptyLayout = document.createElement("div");
        emptyLayout.className = "sw__tab-preview";
        const emptyContent = document.createElement("div");
        emptyContent.className = "sw__tab-content";
        const pluginOnly = document.createElement("div");
        pluginOnly.className = "sw__card sw__card--plugin";
        pluginOnly.dataset.tabId = "plugin-only";
        emptyContent.appendChild(pluginOnly);
        emptyLayout.appendChild(emptyContent);
        document.body.appendChild(emptyLayout);
        const scroll3 = document.createElement("div");
        Object.defineProperty(scroll3, "clientWidth", {value: 900});
        api.previewTabOrDoc.call(host, scroll3, pluginOnly);
        assert.equal(emptyLayout.classList.contains("sw--with-preview"), false, "无文档聚焦插件不得加 sw--with-preview");
        assert.equal(emptyLayout.classList.contains("sw--preview-collapsed"), false, "无文档聚焦插件不得加折叠窄轨");
        assert.equal(emptyLayout.querySelector(".sw__doc-preview"), null, "无文档聚焦插件不得挂载预览窗格");
        assert.equal(emptyLayout.dataset.swPreviewAvailable, "0", "无文档状态必须同步为 0");

        // 从有文档到无文档：关闭/移除最后文档卡后聚焦插件卡，同样不得重挂预览
        const liveLayout = document.createElement("div");
        liveLayout.className = "sw__tab-preview";
        const liveContent = document.createElement("div");
        liveContent.className = "sw__tab-content";
        const liveDoc = document.createElement("div");
        liveDoc.className = "sw__card";
        liveDoc.dataset.rootId = "20260926000000-live001";
        const livePlugin = document.createElement("div");
        livePlugin.className = "sw__card sw__card--plugin";
        liveContent.append(liveDoc, livePlugin);
        liveLayout.appendChild(liveContent);
        document.body.appendChild(liveLayout);
        const scroll4 = document.createElement("div");
        Object.defineProperty(scroll4, "clientWidth", {value: 900});
        api.previewTabOrDoc.call(host, scroll4, liveDoc, true);
        assert.ok(liveLayout.querySelector(".sw__doc-preview"), "有文档卡时聚焦文档应挂载预览");
        liveDoc.remove();
        api.previewTabOrDoc.call(host, scroll4, livePlugin);
        assert.equal(liveLayout.querySelector(".sw__doc-preview"), null, "最后文档卡消失后聚焦插件不得重挂预览");
        assert.equal(liveLayout.classList.contains("sw--with-preview"), false, "最后文档卡消失后不得保留 sw--with-preview");
        assert.equal(liveLayout.classList.contains("sw--preview-collapsed"), false, "最后文档卡消失后不得显示窄轨");
        assert.equal(liveLayout.dataset.swPreviewAvailable, "0", "最后文档卡消失后可用性标记必须回写 0");
    } finally {
        dom.window.close();
    }
});

function withSiyuanStub(t) {
    global.__LOG_ENABLED__ = false;
    global.__PLUGIN_VERSION__ = "2026.12.28";
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request && String(request).endsWith(".scss")) return {};
        if (request === "siyuan") {
            return {
                Plugin: class {}, Dialog: class {}, Menu: class { addItem() {} open() {} },
                showMessage: () => {}, getFrontend: () => "desktop",
                getAllTabs: () => [], getActiveTab: () => undefined, openTab: async () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => { Module._load = origLoad; });
}

test("topic#139 行为：插件卡紧凑去重、活动页签 aria-current=page 与 role=group、路径去叶标题", (t) => {
    withSiyuanStub(t);
    const dom = new JSDOM("<!doctype html><body><div class='sw__scroll'></div></body>");
    global.document = dom.window.document;
    global.window = dom.window;
    try {
        const {SwitcherCardsRuntime} = require("../src/runtime/switcher-cards.ts");
        const {createDocSearchState} = require("../src/doc-search-state.ts");
        const doc = dom.window.document;
        const host = Object.assign(Object.create(SwitcherCardsRuntime.prototype), {
            i18n: require("../src/i18n/zh-CN.json"),
            isMobile: false,
            cardTabs: new WeakMap(),
            cardMenuHandlers: new WeakMap(),
            docSearchState: createDocSearchState(),
            getSettings: () => ({pinyinMatch: true, showCardUpdatedBadge: false}),
            updateDigitBadges: () => {},
            focusCard: () => {},
            notebookListCache: [{id: "box-a", name: "工作笔记"}],
            rootNotebookCache: {},
        });
        const mkHead = (txt, href, icon) => {
            const li = doc.createElement("li");
            li.setAttribute("data-type", "tab-header");
            li.setAttribute("data-initdata", JSON.stringify({instance: "Custom", custom: {id: "siyuan-plugin-task-manager-view"}}));
            li.innerHTML = `<span class="item__graphic"><svg><use xlink:href="${href}"></use></svg></span><span class="item__text">${txt}</span>`;
            return li;
        };
        const ctx = {reusable: new Map(), activeTabId: "", pinned: new Set(), favorites: new Set(), mru: [], settings: host.getSettings(), updatedMap: {}, opts: {onOverlayClose: () => {}, onTabsChanged: () => {}}};
        const handlers = {onActivate: () => {}, onTogglePin: () => {}, onToggleFav: () => {}, onCloseTab: () => {}};
        const pluginTab = {id: "tab-plugin", title: "任务管理器", headElement: mkHead("任务管理器", "#iconPlugin"), model: {type: "siyuan-plugin-task-manager-view"}};
        const pluginCard = host.createCard({tab: pluginTab}, true, false, false, ctx, handlers);
        assert.ok(pluginCard.classList.contains("sw__card--plugin"), "插件卡带 sw__card--plugin");
        assert.equal(pluginCard.getAttribute("role"), "group", "卡片容器为合法 group 语义");
        assert.equal(pluginCard.getAttribute("aria-current"), "page", "活动页签写入 aria-current=page");
        assert.equal(pluginCard.querySelector(".sw__thumb"), null, "插件卡无装饰性假缩略图");
        assert.equal(pluginCard.querySelectorAll(".sw__title").length, 1, "插件标题只出现一次");
        assert.equal(pluginCard.querySelector(".sw__title").textContent, "任务管理器");
        assert.equal(pluginCard.querySelector(".sw__plugin-badge"), null, "来源同名时不再重复徽标");
        assert.ok(pluginCard.querySelector(".sw__meta .sw__icon svg use"), "真实插件图标存在");
        const inactivePlugin = host.createCard({tab: pluginTab}, false, false, false, ctx, handlers);
        assert.equal(inactivePlugin.hasAttribute("aria-current"), false, "非活动页签不得带 aria-current");
        // 无图标插件页真实回退
        const noIconTab = {id: "tab-noicon", title: "小驴管家"};
        const noIconCard = host.createCard({tab: noIconTab}, false, false, false, ctx, handlers);
        assert.ok(noIconCard.querySelector(".sw__icon svg use"), "无图标插件页必须回退到真实 SVG 图标");

        // 宽文档卡路径摘要去叶标题，不重复卡片标题
        const docTab = {
            id: "tab-doc", title: "任务", model: {editor: {protyle: {notebookId: "box-a", path: "/20240101000000-abcdefg/20240102000000-hijklmn.sy", hPath: "/收集箱/上级/任务", block: {rootID: "20240102000000-hijklmn"}}}},
        };
        const docCard = host.createCard({tab: docTab}, false, false, false, ctx, handlers);
        const pathEl = docCard.querySelector(".sw__card-path");
        assert.ok(pathEl, "文档卡仍渲染路径摘要");
        assert.equal(pathEl.textContent, "工作笔记 / 收集箱/上级", "路径摘要只保留父路径，不重复叶标题");
        assert.equal(pathEl.textContent.includes("任务"), false, "路径摘要不得重复标题叶节点");
        assert.equal(docCard.getAttribute("role"), "group", "文档卡同为合法 group 语义");
    } finally {
        delete global.document;
        delete global.window;
        dom.window.close();
    }
});

test("topic#139 路径摘要行为：嵌套路径去叶、标题-only 叶返回笔记本名、缺 hPath 不再回填标题", () => {
    const {buildOpenedDocumentPathSummary} = require("../src/search-model.js");
    const nested = {
        id: "tab-nested", title: "任务",
        model: {editor: {protyle: {notebookId: "box-collect", hPath: "/收集箱/上级/任务", block: {rootID: "20240102000000-hijklmn"}}}},
    };
    assert.equal(buildOpenedDocumentPathSummary(nested, "收集箱", "任务"), "收集箱 / 上级");
    const rootOnly = {id: "tab-root", title: "今日待办", model: {editor: {protyle: {hPath: "/今日待办"}}}};
    assert.equal(buildOpenedDocumentPathSummary(rootOnly, "收集箱", "今日待办"), "收集箱");
    const noHPath = {id: "tab-noh", title: "无路径文档", model: {editor: {protyle: {notebookId: "box-a", block: {rootID: "20240105000000-abcdefg"}}}}};
    assert.equal(buildOpenedDocumentPathSummary(noHPath, "工作笔记", "无路径文档"), "工作笔记");
    // 负向探针：旧实现会把叶标题重复拼回摘要，必须与当前结果不同
    assert.notEqual(buildOpenedDocumentPathSummary(nested, "收集箱", "任务"), "收集箱 / 上级/任务", "叶标题重复必须被拒绝");
});

test("topic#139 运行时级联：默认桌面插件卡计算 min-height=68px，不被 _04 高特异度 .sw__meta 覆盖", () => {
    const sass = require("sass");
    const styleDir = path.join(ROOT, "src", "styles");
    const order = ["_03-switcher-mobile.scss", "_04-fab-fullscreen-soft.scss", "_11-ui-polish.scss", "_12-r54-surface-adapter.scss", "_13-doc-tree.scss"];
    const compile = (file, source) => sass.compileString(
        source ?? fs.readFileSync(path.join(styleDir, file), "utf8"),
        {loadPaths: [styleDir]},
    ).css;
    const cached = new Map(order.map((file) => [file, compile(file)]));
    const buildCss = (override11) => order.map((file) => file === "_11-ui-polish.scss" && override11 !== undefined ? override11 : cached.get(file)).join("\n");
    const buildDom = (css, pluginClass) => new JSDOM(`<!doctype html><html><head><style>${css}</style></head><body>`
        + '<div class="speed-switch sw__body sw-platform-surface"><div class="sw__content"><div class="sw__scroll">'
        + '<div class="sw__tab-preview"><div class="sw__tab-content"><div class="sw__grid">'
        + `<div class="sw__card${pluginClass ? " sw__card--plugin" : ""}"><div class="sw__meta"><span class="sw__icon"></span><span class="sw__title">任务管理器</span></div></div>`
        + '</div></div></div></div></div></div></body></html>');
    const css = buildCss();
    const pluginDom = buildDom(css, true);
    const ordinaryDom = buildDom(css, false);
    try {
        const pluginMeta = pluginDom.window.document.querySelector(".sw__meta");
        const pluginStyle = pluginDom.window.getComputedStyle(pluginMeta);
        assert.equal(pluginStyle.minHeight, "68px", "默认桌面插件卡 .sw__meta 计算 min-height 必须为 68px（不被 _04 的 34px 覆盖）");
        assert.equal(pluginMeta.matches(".speed-switch:not(.sw__mobile) .sw__card.sw__card--plugin .sw__meta"), true,
            "桌面插件卡必须命中高特异度规则");
        // 移动端/普通卡片不被此桌面规则劫持
        pluginDom.window.document.querySelector(".speed-switch").classList.add("sw__mobile");
        assert.equal(pluginMeta.matches(".speed-switch:not(.sw__mobile) .sw__card.sw__card--plugin .sw__meta"), false,
            "sw__mobile 下桌面规则不得命中（保留移动规则）");
        const ordinaryMeta = ordinaryDom.window.document.querySelector(".sw__meta");
        const ordinaryStyle = ordinaryDom.window.getComputedStyle(ordinaryMeta);
        assert.notEqual(ordinaryStyle.minHeight, "68px", "普通 .sw__meta 仍走 _04 既有规则，不被插件卡覆盖");
        // 负向验证：移除桌面高特异度覆盖后，级联应回退到 _04 的 var(--sw-control-h)（不再是 68px）
        const raw11 = fs.readFileSync(path.join(styleDir, "_11-ui-polish.scss"), "utf8");
        const mutated = raw11.replace(/\.speed-switch:not\(\.sw__mobile\) \.sw__card\.sw__card--plugin \.sw__meta,[\s\S]*?\n\}/, "");
        assert.notEqual(mutated, raw11, "负向注入必须先真实移除桌面覆盖规则");
        const brokenDom = buildDom(buildCss(compile("_11-ui-polish.scss", mutated)), true);
        try {
            const brokenStyle = brokenDom.window.getComputedStyle(brokenDom.window.document.querySelector(".sw__meta"));
            assert.notEqual(brokenStyle.minHeight, "68px", "移除桌面高特异度覆盖后必须检测到回落（证明本测试能拦截 _04 特异度缺陷）");
            assert.equal(brokenStyle.minHeight, "var(--sw-control-h)", "无覆盖时回落为 _04 的 var(--sw-control-h)");
        } finally {
            brokenDom.window.close();
        }
    } finally {
        pluginDom.window.close();
        ordinaryDom.window.close();
    }
});

test("topic#139 门禁负向验证：逐项注入违规后校验器必须精准失败", () => {
    const base = loadSources();
    const expectFail = (mutate, pattern, label) => {
        const broken = {...base, ...mutate(base)};
        assert.throws(() => validateAll(broken), pattern, label);
    };
    expectFail((s) => ({cards: s.cards.replace(/mountDocPreviewPane\.call\(this, layout, scrollElement, measuredWidth, hasDocCards\);/, "mountDocPreviewPane.call(this, layout, scrollElement, measuredWidth);")}),
        /renderList 必须把 hasDocCards 传给 mountDocPreviewPane/, "移除无文档不挂预览传参");
    expectFail((s) => ({docUi: s.docUi.replace(/previewAvailable = box\.dataset\.swPreviewAvailable !== "0"[\s\S]*?if \(!previewAvailable\) \{[\s\S]*?return;\s*\}/, "")}),
        /previewTabOrDoc 必须按 DOM 文档卡事实/, "移除 previewTabOrDoc 无文档防重挂守卫");
    expectFail((s) => ({docUi: s.docUi.replace(/tabPreviewBox\.classList\.toggle\("sw--preview-collapsed", collapsed\);/, "")}),
        /previewTabOrDoc 维护/, "移除插件聚焦折叠");
    expectFail((s) => ({docUi: s.docUi.replace(/setDocPreviewHint\.call\(this, pane, this\.i18n\.docSearchPreviewUnavailable\);/, 'setDocPreviewStatus(pane, "blocked", this.i18n.docSearchPreviewUnavailable); setDocPreviewHint.call(this, pane, this.i18n.docSearchPreviewUnavailable);')}),
        /插件页不再渲染红色 blocked/, "注入红色 blocked 回归");
    expectFail((s) => ({docUi: s.docUi.replace(/findToggle\.disabled = !hasTarget;/, "")}),
        /查找按钮也必须禁用/, "移除查找禁用");
    expectFail((s) => ({scss03: s.scss03.replace(/(\.sw__doc-preview-open,[\s\S]*?min-height: )28px;/, (_m, p1) => `${p1}20px;`)}),
        /≥28px/, "回退预览头按钮高度");
    expectFail((s) => ({cards: s.cards.replace(/if \(!special\.isSpecial\) card\.appendChild\(this\.buildCardThumb\(tab\)\);/, "card.appendChild(this.buildCardThumb(tab));")}),
        /仅文档卡渲染缩略图区/, "插件卡重新挂假缩略图");
    expectFail((s) => ({scss11: s.scss11.replace(/(\.sw__card--plugin \.sw__meta,[\s\S]*?min-height: )68px;/, (_m, p1) => `${p1}112px;`)}),
        /64–72px/, "插件卡行高回退 112px");
    expectFail((s) => ({scss11: s.scss11.replace(/\.speed-switch:not\(\.sw__mobile\) \.sw__card\.sw__card--plugin \.sw__meta,[\s\S]*?\n\}/, "")}),
        /更高特异度覆盖/, "移除桌面高特异度插件卡规则（_04 特异度回归）");
    expectFail((s) => ({scss13: s.scss13.replace(/grid-template-columns: minmax\(120px, 26%\) minmax\(0, 1fr\);/, "grid-template-columns: minmax(200px, 38%) minmax(0, 1fr);")}),
        /minmax\(120px,\s*26%\)/, "宽卡缩略图回退 200px");
    expectFail((s) => ({scss03: s.scss03.replace(/\.sw__card \.sw__close \{\s*right: 26px;\s*\}/, ".sw__card .sw__close { right: 8px; }")}),
        /关闭按钮必须让出角标槽/, "关闭按钮回退覆盖角标");
    expectFail((s) => ({scss03: s.scss03.replace(/(\.sw__card \.sw__pin,\s*\.sw__card \.sw__fav-btn,\s*\.sw__card \.sw__close \{[\s\S]*?width: )24px;/, (_m, p1) => `${p1}22px;`)}),
        /≥24px/, "动作热区回退 22px");
    expectFail((s) => ({scss11: s.scss11.replace(/(@media \(pointer: coarse\) \{[\s\S]*?inset: )-10px;/, (_m, p1) => `${p1}10px;`)}),
        /44×44/, "粗指针命中盒丢失扩展");
    expectFail((s) => ({scss11: s.scss11.replace(/\.sw__card\.sw__active \{[\s\S]*?&::before \{\s*opacity: 1;/, ".sw__card.sw__focused, .sw__card.sw__active { &::before { opacity: 1; }")}),
        /焦点态不得与活动页签共用点亮光条/, "focused 与 active 回归同形光条");
    expectFail((s) => ({cards: s.cards.replace(/card\.setAttribute\("role", "group"\);/, 'card.setAttribute("role", "button");')}),
        /role=group|role=button/, "回退嵌套 button 语义");
    expectFail((s) => ({cards: s.cards.replace(/if \(isActive\) card\.setAttribute\("aria-current", "page"\);/, "")}),
        /aria-current=page/, "移除活动页签 aria-current");
    expectFail((s) => ({keyboard: s.keyboard.replace(/card\.classList\.add\("sw__focused"\);/, 'card.classList.add("sw__focused");\n        card.setAttribute("aria-current", "true");')}),
        /focusCard 不得再把 aria-current/, "回退焦点卡 aria-current 错位");
    expectFail((s) => ({scss03: s.scss03.replace(/\.sw__group-title \{\s*flex: 0 1 auto;/, ".sw__group-title { flex: 1;")}),
        /分组头标题不得 flex:1/, "回退分组计数推右");
    expectFail((s) => ({zh: {...s.zh, groupPluginPages: "🧩 插件页面"}}),
        /中文插件分组文案不得再带 emoji/, "注入插件组双图标 emoji");
    expectFail((s) => ({dialog: s.dialog.replace(/switcherEcoStatus\.classList\.add\("sw__ecosystem-status--inline"\);[\s\S]*?quickActionsHost\.appendChild\(switcherEcoStatus\);/, "")}),
        /生态状态必须并入快捷动作同一行/, "移除 footer 单行收敛");
    expectFail((s) => ({scss13: `${s.scss13}\n.speed-switch .x:has(.y) { color: red; }\n`}),
        /不得使用 :has\(/, "注入 :has( 违规选择器");
    expectFail((s) => ({scss13: `${s.scss13}\n:root { --sw-color-accent: red; }\n`}),
        /不得新增 :root 全局规则/, "注入 :root 全局污染");
});
