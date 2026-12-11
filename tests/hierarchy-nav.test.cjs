const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

const {
    parseHierarchyDocPath,
    buildHierarchyListRequest,
    normalizeHierarchyFiles,
    isHierarchyInvalidationWsCmd,
    createHierarchyDirCache,
    resolveHierarchySnapshot,
    isTabPinned,
    shouldRemovePreviousTab,
    filterHierarchyEntries,
} = require("../src/hierarchy-nav-model.js");

const {
    SEARCH_MODES,
    parsePenetrationQuery,
} = require("../src/penetration-search-model.js");

const {
    getBuiltinQuickActions,
    resolveQuickActionPickerLabels,
    resolveQuickActionLabel,
} = require("../src/quick-actions.js");

const {
    PLATFORM_OBJECT_KINDS,
    normalizeSurfaceContext,
} = require("../src/platform-surface-model.js");

const {
    nextConflictCopyName,
} = require("../src/snippet-studio-model.js");

const {
    formatShortcutForPlatform,
    filterPaletteActions,
    getBuiltinActionDefinitions,
    validateActionShortcutRegistry,
} = require("../src/action-palette-model.js");

const zh = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "zh-CN.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "en.json"), "utf8"));

test("A+: parseHierarchyDocPath 解析顶层与嵌套文档路径", () => {
    const top = parseHierarchyDocPath("/20261203120001-top0001.sy", "nb-1", "20261203120001-top0001");
    assert.equal(top.valid, true);
    assert.equal(top.parentDocId, "");
    assert.equal(top.parentListPath, "/");
    assert.equal(top.selfListPath, "/20261203120001-top0001.sy");
    assert.deepEqual(top.ancestors, []);

    const nested = parseHierarchyDocPath(
        "/20261203120001-top0001/20261203120002-mid0002/20261203120003-leaf003.sy",
        "nb-1",
    );
    assert.equal(nested.valid, true);
    assert.equal(nested.docId, "20261203120003-leaf003");
    assert.equal(nested.parentDocId, "20261203120002-mid0002");
    assert.equal(nested.parentListPath, "/20261203120001-top0001/20261203120002-mid0002.sy");
    assert.equal(nested.ancestors.length, 2);
    assert.equal(nested.ancestors[0].id, "20261203120001-top0001");
    assert.equal(nested.ancestors[0].parentListPath, "/");
    assert.equal(nested.ancestors[1].id, "20261203120002-mid0002");
    assert.equal(nested.ancestors[1].parentListPath, "/20261203120001-top0001.sy");
});

test("A+: buildHierarchyListRequest 刻意省略 sort 且传 maxListCount=0 + ignoreMaxListHint=true，100% 继承内核排序", () => {
    const req = buildHierarchyListRequest("nb-1", "/20261203120001-top0001.sy");
    assert.equal(req.endpoint, "/api/filetree/listDocsByPath");
    assert.equal(Object.prototype.hasOwnProperty.call(req.body, "sort"), false);
    assert.equal(req.body.maxListCount, 0);
    assert.equal(req.body.ignoreMaxListHint, true);

    // 保序验证：自定义拖拽倒序（Z 在 A 前）绝不被客户端二次重排
    const normalized = normalizeHierarchyFiles({
        code: 0,
        data: {
            box: "nb-1",
            path: "/20261203120001-top0001.sy",
            files: [
                {id: "20261203120010-zzzzzzz", name: "Zebra.sy", path: "/20261203120001-top0001/20261203120010-zzzzzzz.sy", subFileCount: 0},
                {id: "20261203120011-aaaaaaa", name: "Alpha.sy", path: "/20261203120001-top0001/20261203120011-aaaaaaa.sy", subFileCount: 2},
                {id: "20261203120012-mmmmmmm", name: "Middle.sy", path: "/20261203120001-top0001/20261203120012-mmmmmmm.sy", subFileCount: 0},
            ],
        },
    }, "nb-1", "/20261203120001-top0001.sy");
    assert.deepEqual(normalized.map((f) => f.title), ["Zebra", "Alpha", "Middle"]);
    assert.equal(normalized[1].hasChildren, true);
    assert.equal(normalized[1].subFileCount, 2);
});

test("A+: resolveHierarchySnapshot 精确计算面包屑、父级、上下篇、首子与边界", () => {
    const siblings = [
        {id: "20261203120010-sib0001", title: "第一篇", path: "/20261203120001-p000001/20261203120010-sib0001.sy", notebookId: "nb-1", subFileCount: 0, hasChildren: false},
        {id: "20261203120011-sib0002", title: "第二篇", path: "/20261203120001-p000001/20261203120011-sib0002.sy", notebookId: "nb-1", subFileCount: 1, hasChildren: true},
        {id: "20261203120012-sib0003", title: "第三篇", path: "/20261203120001-p000001/20261203120012-sib0003.sy", notebookId: "nb-1", subFileCount: 0, hasChildren: false},
    ];
    const children = [
        {id: "20261203120020-ch00001", title: "子文档一", path: "/20261203120001-p000001/20261203120011-sib0002/20261203120020-ch00001.sy", notebookId: "nb-1", subFileCount: 0, hasChildren: false},
    ];
    const mid = resolveHierarchySnapshot({
        docId: "20261203120011-sib0002",
        title: "第二篇",
        path: "/20261203120001-p000001/20261203120011-sib0002.sy",
        notebookId: "nb-1",
        notebookName: "工作笔记",
        siblings,
        children,
        ancestorTitles: {"20261203120001-p000001": "父专题"},
    });
    assert.equal(mid.breadcrumbs.length, 3);
    assert.equal(mid.breadcrumbs[0].title, "工作笔记");
    assert.equal(mid.breadcrumbs[1].title, "父专题");
    assert.equal(mid.breadcrumbs[1].clickable, true);
    assert.equal(mid.breadcrumbs[2].current, true);
    assert.equal(mid.parent.id, "20261203120001-p000001");
    assert.equal(mid.prevSibling.id, "20261203120010-sib0001");
    assert.equal(mid.nextSibling.id, "20261203120012-sib0003");
    assert.equal(mid.firstChild.id, "20261203120020-ch00001");

    const first = resolveHierarchySnapshot({
        docId: "20261203120010-sib0001",
        path: "/20261203120001-p000001/20261203120010-sib0001.sy",
        notebookId: "nb-1",
        siblings,
        children: [],
        ancestorTitles: {"20261203120001-p000001": "父专题"},
    });
    assert.equal(first.hasPrev, false);
    assert.equal(first.hasNext, true);
    assert.equal(first.hasChildren, false);
    assert.equal(first.firstChild, null);
});

test("A+: 30s 目录缓存与 ws-main 事件精准失效", () => {
    let clock = 1000;
    const cache = createHierarchyDirCache({ttlMs: 30_000, now: () => clock});
    cache.set("nb-1", "/", [{id: "20261203120001-a000001", title: "A"}]);
    cache.set("nb-2", "/", [{id: "20261203120002-b000001", title: "B"}]);
    assert.equal(cache.get("nb-1", "/").length, 1);

    clock += 29_999;
    assert.equal(cache.get("nb-1", "/").length, 1);

    clock += 2;
    assert.equal(cache.get("nb-1", "/"), null, "超出 30s TTL 必须失效");

    cache.set("nb-1", "/", [{id: "20261203120001-a000001", title: "A"}]);
    cache.set("nb-2", "/", [{id: "20261203120002-b000001", title: "B"}]);
    assert.equal(isHierarchyInvalidationWsCmd("moveDoc"), true);
    assert.equal(isHierarchyInvalidationWsCmd("rename"), true);
    assert.equal(isHierarchyInvalidationWsCmd("sort"), true);
    cache.invalidate({notebookId: "nb-1", cmd: "rename"});
    assert.equal(cache.get("nb-1", "/"), null);
    assert.equal(cache.get("nb-2", "/").length, 1, "跨笔记本缓存不得误清");
});

test("A+: 真·原地替换页签严格避让 .item--pin 固定页签与同页签", () => {
    const pinnedTab = {
        id: "tab-1",
        headElement: {classList: {contains: (cls) => cls === "item--pin"}},
    };
    const normalTab = {
        id: "tab-2",
        headElement: {classList: {contains: () => false}},
    };
    assert.equal(isTabPinned(pinnedTab), true);
    assert.equal(shouldRemovePreviousTab(pinnedTab, "tab-3"), false, "固定页签绝不可被误关闭");
    assert.equal(shouldRemovePreviousTab(normalTab, "tab-2"), false, "目标与原页签相同时不关闭");
    assert.equal(shouldRemovePreviousTab(normalTab, "tab-3"), true, "未固定原页签且已打开新页签时允许关闭");
});

test("A+: 预览窗口直出文档脉络条/子文档、窗内连续穿透及直接打开/分屏", async () => {
    const Module = require("node:module");
    const dom = new JSDOM("<!doctype html><html><body><div class='sw__scroll'><div class='sw__doc-results'><div class='sw__doc-grid'><button class='sw__doc-item' data-root-id='20261203120010-doc0001' data-title='当前文档'></button></div></div></div></body></html>");
    const prevGlobals = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        Element: globalThis.Element,
        AbortController: globalThis.AbortController,
    };
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                Menu: class { addItem() {} open() {} close() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                openTab: () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Element = dom.window.Element;
    globalThis.AbortController = dom.window.AbortController;

    try {
        const docSearchUi = require("../src/doc-search-ui.ts");
        docSearchUi.docPreviewClearCache();
        const scrollElement = dom.window.document.querySelector(".sw__scroll");
        const box = dom.window.document.querySelector(".sw__doc-results");
        const item = dom.window.document.querySelector(".sw__doc-item");

        const snapshots = {
            "20261203120010-doc0001": {
                valid: true,
                docId: "20261203120010-doc0001",
                title: "当前文档",
                path: "/20261203120001-parent1/20261203120010-doc0001.sy",
                notebookId: "nb-1",
                notebookName: "主笔记本",
                parentListPath: "/20261203120001-parent1.sy",
                selfListPath: "/20261203120001-parent1/20261203120010-doc0001.sy",
                breadcrumbs: [
                    {kind: "notebook", id: "nb-1", title: "主笔记本", notebookId: "nb-1", clickable: false},
                    {kind: "doc", id: "20261203120001-parent1", title: "父专题", notebookId: "nb-1", clickable: true},
                    {kind: "doc", id: "20261203120010-doc0001", title: "当前文档", notebookId: "nb-1", current: true, clickable: false},
                ],
                parent: {id: "20261203120001-parent1", title: "父专题", path: "/20261203120001-parent1.sy", notebookId: "nb-1"},
                siblings: [],
                currentIndex: 1,
                prevSibling: {id: "20261203120009-prev001", title: "上一篇测试", path: "/20261203120001-parent1/20261203120009-prev001.sy", notebookId: "nb-1", subFileCount: 0, hasChildren: false},
                nextSibling: {id: "20261203120011-next001", title: "下一篇测试", path: "/20261203120001-parent1/20261203120011-next001.sy", notebookId: "nb-1", subFileCount: 0, hasChildren: false},
                children: Array.from({length: 7}, (_, idx) => ({
                    id: `2026120312002${idx}-child0${idx}`,
                    title: `子文档-${idx + 1}`,
                    path: `/20261203120001-parent1/20261203120010-doc0001/2026120312002${idx}-child0${idx}.sy`,
                    notebookId: "nb-1",
                    subFileCount: 0,
                    hasChildren: false,
                })),
                firstChild: {id: "20261203120020-child00", title: "子文档-1"},
                hasParent: true,
                hasPrev: true,
                hasNext: true,
                hasChildren: true,
            },
            "20261203120011-next001": {
                valid: true,
                docId: "20261203120011-next001",
                title: "下一篇测试",
                path: "/20261203120001-parent1/20261203120011-next001.sy",
                notebookId: "nb-1",
                notebookName: "主笔记本",
                parentListPath: "/20261203120001-parent1.sy",
                selfListPath: "/20261203120001-parent1/20261203120011-next001.sy",
                breadcrumbs: [
                    {kind: "notebook", id: "nb-1", title: "主笔记本", notebookId: "nb-1", clickable: false},
                    {kind: "doc", id: "20261203120001-parent1", title: "父专题", notebookId: "nb-1", clickable: true},
                    {kind: "doc", id: "20261203120011-next001", title: "下一篇测试", notebookId: "nb-1", current: true, clickable: false},
                ],
                parent: {id: "20261203120001-parent1", title: "父专题", path: "/20261203120001-parent1.sy", notebookId: "nb-1"},
                siblings: [],
                currentIndex: 2,
                prevSibling: {id: "20261203120010-doc0001", title: "当前文档"},
                nextSibling: null,
                children: [],
                firstChild: null,
                hasParent: true,
                hasPrev: true,
                hasNext: false,
                hasChildren: false,
            },
        };

        const openedCalls = [];
        const host = {
            i18n: zh,
            isMobile: false,
            docSearchState: {filters: new WeakMap(), notebookNames: new WeakMap(), pathTitles: new WeakMap(), parsedQueries: new WeakMap(), chipFilters: new WeakMap(), health: new WeakMap(), docAnchors: new WeakMap(), filterButtonSync: new WeakMap(), pathGenerations: new WeakMap(), sessions: new WeakMap(), activeSessions: new Set(), pathCache: new Map()},
            rootIdOf: (el) => el?.dataset?.rootId || "",
            async fetchKernelJson(url, body) {
                if (url === "/api/outline/getDocOutline") return {code: 0, data: []};
                if (url === "/api/filetree/getDoc") {
                    return {code: 0, data: {content: `<div data-node-id="${body.id}-p1" data-type="NodeParagraph"><div contenteditable="true">正文:${body.id}</div></div>`}};
                }
                return null;
            },
            async loadDocHierarchyContext({rootId}) {
                return snapshots[rootId] || null;
            },
            async openHierarchyTargetDoc(target, options) {
                openedCalls.push({target, options});
                return true;
            },
        };

        docSearchUi.mountDocPreviewPane.call(host, box, scrollElement, 900);
        docSearchUi.previewTabOrDoc.call(host, scrollElement, item, true);
        await new Promise((r) => setTimeout(r, 40));

        const pane = box.querySelector(".sw__doc-preview");
        assert.equal(pane.dataset.rootId, "20261203120010-doc0001");
        assert.ok(pane.querySelector(".sw__doc-preview-breadcrumbs")?.textContent.includes("父专题"));
        assert.equal(pane.querySelectorAll(".sw__doc-preview-child-row").length, 5, "默认仅显示前 5 篇子文档");
        const moreBtn = pane.querySelector(".sw__doc-preview-children-more");
        assert.ok(moreBtn, "超 5 篇必须渲染展开按钮");
        moreBtn.click();
        assert.equal(pane.querySelectorAll(".sw__doc-preview-child-row").length, 7, "点击展开后应显示全部 7 篇");

        // 直接点子文档右侧 ↗ 图标按钮，按 Shift 分屏打开
        const firstChildOpen = pane.querySelector(".sw__doc-preview-child-open");
        firstChildOpen.dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true, shiftKey: true}));
        assert.equal(openedCalls.length, 1);
        assert.equal(openedCalls[0].target.id, "20261203120020-child00");
        assert.deepEqual(openedCalls[0].options, {position: "right"});

        // 单击「下一篇 ›」按钮 -> 窗内连续穿透到下一篇（不关闭窗口、不额外调用 open）
        const nextBtn = pane.querySelector('[data-hnav="next"]');
        nextBtn.click();
        await new Promise((r) => setTimeout(r, 40));
        assert.equal(pane.dataset.rootId, "20261203120011-next001", "单击必须直接在预览窗内穿透切换目标文档");
        assert.equal(openedCalls.length, 1, "单击穿透不得直接跳转打开文档");
        assert.equal(pane.querySelector(".sw__doc-preview-children"), null, "无子文档时子文档区块应自动收起");
        assert.equal(pane.querySelector('[data-hnav="next"]').disabled, true, "末篇时下一篇按钮应禁用");
    } finally {
        Module._load = origLoad;
        globalThis.window = prevGlobals.window;
        globalThis.document = prevGlobals.document;
        globalThis.HTMLElement = prevGlobals.HTMLElement;
        globalThis.Element = prevGlobals.Element;
        globalThis.AbortController = prevGlobals.AbortController;
    }
});

test("A+: 切换器 ~ 层级脉络模式与 4 项悬浮球/全局动作覆盖", () => {
    assert.equal(SEARCH_MODES.HIERARCHY, "hierarchy");
    const parsed = parsePenetrationQuery("~关键字");
    assert.equal(parsed.mode, SEARCH_MODES.HIERARCHY);
    assert.equal(parsed.hierarchyNeedle, "关键字");
    assert.equal(filterHierarchyEntries([{id: "1", title: "周报"}, {id: "2", title: "日记"}], "周").length, 1);

    const builtins = getBuiltinQuickActions();
    for (const val of ["jump-parent-doc", "jump-prev-sibling", "jump-next-sibling", "jump-first-child"]) {
        const entry = builtins.find((b) => b.value === val);
        assert.ok(entry && entry.mobileSafe === true && entry.targets.includes("mobile"), `${val} 必须支持移动端悬浮球`);
    }
});

test("doc#68 全部 7 项缺陷回归守卫（2 P0 + 3 P1 + 2 P2）", () => {
    const studioSrc = readSourceText(path.join(ROOT, "src", "snippet-studio-ui.js"));
    const settingsHostSrc = readSourceText(path.join(ROOT, "src", "runtime", "settings-host.ts"));
    const switcherDialogSrc = readSourceText(path.join(ROOT, "src", "runtime", "switcher-dialog.ts"));
    const lifecycleSrc = readSourceText(path.join(ROOT, "src", "runtime", "lifecycle-commands.ts"));
    const readmeZh = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
    const readmeEn = fs.readFileSync(path.join(ROOT, "README.en-US.md"), "utf8");

    // 1. [P0] 克隆副本参数顺序正确，实测不再生成逗号拼接名
    assert.match(studioSrc, /nextConflictCopyName\(snippets\.map\(\(s\) => s\.name\), draft\.name \|\| t\("snippetNew"\)\)/);
    assert.equal(nextConflictCopyName(["片段A", "片段B"], "片段A"), "片段A (冲突副本)");

    // 2. [P0] 暂存栈 Tab 已彻底下线：片段实验室不再引用 stackTabBtn，对象白名单也不再含 stack
    assert.doesNotMatch(studioSrc, /stackTabBtn/);
    assert.equal(PLATFORM_OBJECT_KINDS.includes("stack"), false, "连续切片暂存栈下线后对象白名单不得保留 stack");
    assert.equal(normalizeSurfaceContext({entry: "quick-action", objectKind: "stack", objectId: "1"}).objectKind, undefined);

    // 3. [P1] 速查表与顶栏提示不再误写 Tab 打开画板，README 校准 Alt+R
    assert.doesNotMatch(settingsHostSrc, /\["Tab",\s*"画板"\]/);
    assert.doesNotMatch(switcherDialogSrc, /kbdHints:\s*\["Tab"/);
    assert.match(readmeZh, /Alt\+R[\s\S]*思阅/);
    assert.match(readmeEn, /Alt\+R[\s\S]*Lv Reader/);

    // 4. [P1] 连续切片暂存栈退役：内置快捷动作与选择器标签映射中不得再暴露 stack-capture
    const stackAction = getBuiltinQuickActions().find((a) => a.value === "stack-capture");
    assert.equal(stackAction, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(resolveQuickActionPickerLabels(zh), "stack-capture"), false);

    // 5. [P1] 已退役 secondPanel 释放 Alt+Shift+P（置为空串）
    const {SECOND_PANEL_HOTKEY} = require("../src/constants.ts");
    assert.equal(SECOND_PANEL_HOTKEY, "");
    assert.match(lifecycleSrc, /langKey:\s*"secondPanel",\s*\n\s*hotkey:\s*SECOND_PANEL_HOTKEY/);

    // 6. [P2] README 统一 76 + 26 = 102 口径
    assert.match(readmeZh, /76[\s\S]*26[\s\S]*102/);
    assert.match(readmeEn, /76[\s\S]*26[\s\S]*102/);

    // 7. [P2] Windows 平台快捷键符号转换与画板注册无冲突
    assert.equal(formatShortcutForPlatform("⌘K", "win"), "Ctrl+K");
    assert.equal(formatShortcutForPlatform("⌥R", "win"), "Alt+R");
    assert.equal(formatShortcutForPlatform("⌘⇧S", "win"), "Ctrl+Shift+S");
    assert.equal(formatShortcutForPlatform("⌘K", "darwin"), "⌘K");
    assert.ok(filterPaletteActions(getBuiltinActionDefinitions({}), "ctrl+w").some((a) => a.id === "close-tab"));
    assert.equal(validateActionShortcutRegistry().ok, true);
});

test("A+: ws-main 层级变更同步失效预览窗 docPreviewHierarchyCache 并刷新 DOM", async () => {
    const Module = require("node:module");
    const dom = new JSDOM(`<!doctype html><html><body>
        <div class="sw__scroll">
            <div class="sw__doc-results">
                <div class="sw__doc-grid">
                    <button class="sw__doc-item is-active" data-root-id="20261203120088-wsdoc1" data-title="缓存测试文档">缓存测试文档</button>
                </div>
            </div>
        </div>
    </body></html>`);

    const prevGlobals = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        Element: globalThis.Element,
        AbortController: globalThis.AbortController,
    };
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                Menu: class { addItem() {} open() {} close() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                openTab: () => {},
                getActiveEditor: () => null,
            };
        }
        return origLoad.apply(this, arguments);
    };
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Element = dom.window.Element;
    globalThis.AbortController = dom.window.AbortController;

    try {
        const docSearchUi = require("../src/doc-search-ui.ts");
        const {HierarchyNavRuntime} = require("../src/runtime/hierarchy-nav-host.ts");
        const lifecycleSrc = readSourceText(path.join(ROOT, "src", "runtime", "lifecycle-commands.ts"));
        assert.match(lifecycleSrc, /const wsMain =[\s\S]*?this\.invalidateHierarchyCache\(event\?\.detail\)/);

        docSearchUi.docPreviewClearCache();
        const scrollElement = dom.window.document.querySelector(".sw__scroll");
        const box = dom.window.document.querySelector(".sw__doc-results");
        const item = dom.window.document.querySelector(".sw__doc-item");

        let fetchCount = 0;
        let currentChildren = [
            {
                id: "20261203120089-childA",
                title: "旧子文档A",
                path: "/20261203120088-wsdoc1/20261203120089-childA.sy",
                notebookId: "nb-ws",
                subFileCount: 0,
                hasChildren: false,
            },
        ];

        const host = {
            i18n: zh,
            isMobile: false,
            isUnloading: false,
            sidebarElement: null,
            docSearchState: {filters: new WeakMap(), notebookNames: new WeakMap(), pathTitles: new WeakMap(), parsedQueries: new WeakMap(), chipFilters: new WeakMap(), health: new WeakMap(), docAnchors: new WeakMap(), filterButtonSync: new WeakMap(), pathGenerations: new WeakMap(), sessions: new WeakMap(), activeSessions: new Set(), pathCache: new Map()},
            rootIdOf: (el) => el?.dataset?.rootId || "",
            ensureHierarchyDirCache: HierarchyNavRuntime.prototype.ensureHierarchyDirCache,
            refreshSidebarHierarchyStrip: HierarchyNavRuntime.prototype.refreshSidebarHierarchyStrip,
            async fetchKernelJson(url, body) {
                if (url === "/api/outline/getDocOutline") return {code: 0, data: []};
                if (url === "/api/filetree/getDoc") {
                    return {code: 0, data: {box: "nb-ws", path: "/20261203120088-wsdoc1.sy", content: `<div data-node-id="${body.id}-p1" data-type="NodeParagraph"><div contenteditable="true">正文</div></div>`}};
                }
                return null;
            },
            async loadDocHierarchyContext({rootId}) {
                fetchCount += 1;
                return {
                    valid: true,
                    docId: rootId,
                    title: "缓存测试文档",
                    path: "/20261203120088-wsdoc1.sy",
                    notebookId: "nb-ws",
                    notebookName: "测试笔记本",
                    parentListPath: "/",
                    selfListPath: "/20261203120088-wsdoc1.sy",
                    breadcrumbs: [
                        {kind: "notebook", id: "nb-ws", title: "测试笔记本", notebookId: "nb-ws", clickable: false},
                        {kind: "doc", id: rootId, title: "缓存测试文档", notebookId: "nb-ws", current: true, clickable: false},
                    ],
                    parent: null,
                    siblings: [],
                    currentIndex: 0,
                    prevSibling: null,
                    nextSibling: null,
                    children: currentChildren.map((c) => ({...c})),
                    firstChild: currentChildren[0] ? {...currentChildren[0]} : null,
                    hasParent: false,
                    hasPrev: false,
                    hasNext: false,
                    hasChildren: currentChildren.length > 0,
                };
            },
        };

        // 1. 首次 hydrate 预览层级快照
        docSearchUi.mountDocPreviewPane.call(host, box, scrollElement, 900);
        docSearchUi.previewTabOrDoc.call(host, scrollElement, item, true);
        await new Promise((r) => setTimeout(r, 40));
        const pane = box.querySelector(".sw__doc-preview");
        assert.equal(fetchCount, 1);
        assert.equal(pane.querySelectorAll(".sw__doc-preview-child-row").length, 1);
        assert.ok(pane.querySelector(".sw__doc-preview-children")?.textContent.includes("旧子文档A"));

        // 2. 命中 TTL 缓存时不再重复拉取
        docSearchUi.previewTabOrDoc.call(host, scrollElement, item, true);
        await new Promise((r) => setTimeout(r, 40));
        assert.equal(fetchCount, 1);

        // 3. 更新底层子文档并触发 ws-main 层级变更事件（如新建/移动子文档）
        currentChildren = [
            ...currentChildren,
            {
                id: "20261203120090-childB",
                title: "新增子文档B",
                path: "/20261203120088-wsdoc1/20261203120090-childB.sy",
                notebookId: "nb-ws",
                subFileCount: 0,
                hasChildren: false,
            },
        ];
        HierarchyNavRuntime.prototype.invalidateHierarchyCache.call(host, {cmd: "create", data: {box: "nb-ws"}});

        // 4. 再次预览同文档：必须失效重建并把最新子文档渲染进 DOM
        docSearchUi.previewTabOrDoc.call(host, scrollElement, item, true);
        await new Promise((r) => setTimeout(r, 40));
        assert.equal(fetchCount, 2, "ws-main 层级变更后再次预览同文档必须重新拉取层级上下文");
        assert.equal(pane.querySelectorAll(".sw__doc-preview-child-row").length, 2);
        assert.ok(pane.querySelector(".sw__doc-preview-children")?.textContent.includes("新增子文档B"));
    } finally {
        Module._load = origLoad;
        globalThis.window = prevGlobals.window;
        globalThis.document = prevGlobals.document;
        globalThis.HTMLElement = prevGlobals.HTMLElement;
        globalThis.Element = prevGlobals.Element;
        globalThis.AbortController = prevGlobals.AbortController;
    }
});

// P1 回归（走查清单 6）：~ 层级脉络的慢请求返回时必须做代际守卫，
// 否则旧快照会覆盖新 anchor 的分组，点击却按新 anchor 导航。
test("P1 regression: stale ~ hierarchy snapshot must not overwrite the newer anchor", async () => {
    const Module = require("node:module");
    const dom = new JSDOM(`<!doctype html><html><body>
        <div class="sw__scroll"><input class="kw" value="~"><div class="sw__doc-results"></div></div>
    </body></html>`);
    const prevGlobals = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        Element: globalThis.Element,
        AbortController: globalThis.AbortController,
    };
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                Menu: class { addItem() {} open() {} close() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                openTab: () => {},
                getActiveEditor: () => null,
            };
        }
        return origLoad.apply(this, arguments);
    };
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Element = dom.window.Element;
    globalThis.AbortController = dom.window.AbortController;

    try {
        const {HierarchyNavRuntime} = require("../src/runtime/hierarchy-nav-host.ts");
        const pending = [];
        const host = {
            i18n: zh,
            isMobile: false,
            isUnloading: false,
            sidebarElement: null,
            docSearchState: {filters: new WeakMap(), notebookNames: new WeakMap(), pathTitles: new WeakMap(), parsedQueries: new WeakMap(), chipFilters: new WeakMap(), health: new WeakMap(), docAnchors: new WeakMap(), filterButtonSync: new WeakMap(), pathGenerations: new WeakMap(), sessions: new WeakMap(), activeSessions: new Set(), pathCache: new Map()},
            rootIdOf: () => "",
            resolveActiveHierarchyLocation: () => ({rootId: "20261203120001-doc0001", notebookId: "nb-1", path: "/20261203120001-doc0001.sy", title: "当前文档"}),
            loadDocHierarchyContext(options) {
                return new Promise((resolve) => {
                    pending.push({rootId: options && options.rootId, signal: options && options.signal, resolve});
                });
            },
            async fetchKernelJson() { return {code: 0, data: []}; },
            async openHierarchyTargetDoc() { return true; },
        };
        const snapshotOf = (docId, title, siblingTitle) => ({
            valid: true,
            docId,
            title,
            path: `/${docId}.sy`,
            notebookId: "nb-1",
            notebookName: "测试笔记本",
            parentListPath: "/",
            selfListPath: `/${docId}.sy`,
            breadcrumbs: [
                {kind: "notebook", id: "nb-1", title: "测试笔记本", notebookId: "nb-1", clickable: false},
                {kind: "doc", id: docId, title, notebookId: "nb-1", current: true, clickable: false},
            ],
            parent: null,
            siblings: [{id: `${docId}-sib`, title: siblingTitle, path: `/${docId}-sib.sy`, notebookId: "nb-1", subFileCount: 0, hasChildren: false}],
            currentIndex: 0,
            prevSibling: null,
            nextSibling: null,
            children: [],
            firstChild: null,
            hasParent: false,
            hasPrev: false,
            hasNext: false,
            hasChildren: false,
        });
        const scroll = dom.window.document.querySelector(".sw__scroll");
        const input = dom.window.document.querySelector(".kw");
        const go = (anchorId) => {
            scroll.dataset.swHierarchyAnchorId = anchorId;
            return HierarchyNavRuntime.prototype.renderHierarchySearchMode.call(host, scroll, input, "", () => {});
        };

        const first = go("20261203120001-doc0001");
        const second = go("20261203120002-doc0002");
        assert.equal(pending.length, 2, "两次下钻应各发起一次层级请求");

        // 后发起的请求先返回
        pending[1].resolve(snapshotOf("20261203120002-doc0002", "第二个文档", "第二个同级"));
        await second;
        // 旧的慢请求后返回：必须被代际守卫丢弃
        pending[0].resolve(snapshotOf("20261203120001-doc0001", "第一个文档", "第一个同级"));
        await first;

        const groupsText = scroll.querySelector(".sw__hierarchy-groups")?.textContent || "";
        assert.match(groupsText, /第二个同级/, "最终分组必须是后发起的那次渲染");
        assert.doesNotMatch(groupsText, /第一个同级/, "旧的慢请求不得覆盖新 anchor");
    } finally {
        Module._load = origLoad;
        globalThis.window = prevGlobals.window;
        globalThis.document = prevGlobals.document;
        globalThis.HTMLElement = prevGlobals.HTMLElement;
        globalThis.Element = prevGlobals.Element;
        globalThis.AbortController = prevGlobals.AbortController;
    }
});
