"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");
const zh = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "zh-CN.json"), "utf8"));

const ROOT_DOC = "20261201000001-root001";
const CHILD_DOC = "20261201000002-child01";
const OTHER_DOC = "20261201000003-other01";

function makeDom() {
    return new JSDOM(`<!doctype html><html><body>
        <div class="speed-switch">
            <div class="sw__main">
                <div class="sw__dock">
                    <button type="button" class="sw__dock-toggle"></button>
                    <div class="sw__dock-label">面板</div>
                    <button type="button" class="sw__dock-item" data-dock-type="outline"><span class="sw__dock-title">大纲</span></button>
                </div>
                <div class="sw__scroll">
                    <div class="sw__tab-preview"><div class="sw__tab-content"></div></div>
                </div>
            </div>
        </div>
    </body></html>`);
}

function listEntry(id, title, docPath, subFileCount = 0) {
    return {
        id,
        title,
        path: docPath,
        notebookId: "nb-1",
        subFileCount,
        hasChildren: subFileCount > 0,
    };
}

async function flush(ms = 30) {
    await new Promise((resolve) => setTimeout(resolve, ms));
}

test("左栏文档树：默认树、懒加载、单击速览/双击打开、页签同步、插件页签保位、面板模式不被覆盖", async () => {
    const dom = makeDom();
    const prevGlobals = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        Element: globalThis.Element,
        AbortController: globalThis.AbortController,
    };
    const Module = require("node:module");
    const originalLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                Menu: class { addItem() {} open() {} close() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                getActiveEditor: () => null,
                openTab: () => {},
            };
        }
        return originalLoad.apply(this, arguments);
    };
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Element = dom.window.Element;
    globalThis.AbortController = dom.window.AbortController;

    try {
        const {DocTreeRuntime} = require("../src/runtime/doc-tree-host.ts");
        const container = dom.window.document.querySelector(".speed-switch");
        const dock = container.querySelector(".sw__dock");
        const scroll = container.querySelector(".sw__scroll");
        const previewBox = container.querySelector(".sw__tab-preview");
        Object.defineProperty(scroll, "clientWidth", {value: 900, configurable: true});
        const dialog = {element: container, isConnected: true, destroy() { this.destroyed = true; }};

        const opened = [];
        const directoryCalls = [];
        const snapshotCalls = [];
        const activeTab = {id: "tab-root"};
        const host = {
            i18n: zh,
            isMobile: false,
            isUnloading: false,
            getSettings: () => ({dockDisplay: "full"}),
            rootIdOf: (tab) => (tab && tab.id === "tab-plugin" ? "" : (tab?.id === "tab-root" ? ROOT_DOC : (tab?.rootId || ""))),
            resolveActiveHierarchyLocation: () => ({
                rootId: ROOT_DOC,
                notebookId: "nb-1",
                path: `/${ROOT_DOC}.sy`,
                title: "常规工作",
            }),
            loadNotebooks: async () => [{id: "nb-1", name: "工作笔记"}],
            fetchHierarchyDirectory: async (notebookId, listPath) => {
                directoryCalls.push(listPath);
                if (listPath === "/") {
                    return [
                        listEntry(ROOT_DOC, "常规工作", `/${ROOT_DOC}.sy`, 1),
                        listEntry(OTHER_DOC, "项目计划", `/${OTHER_DOC}.sy`, 0),
                    ];
                }
                if (listPath === `/${ROOT_DOC}.sy`) {
                    return [listEntry(CHILD_DOC, "部门会议", `/${ROOT_DOC}/${CHILD_DOC}.sy`, 0)];
                }
                return [];
            },
            loadDocHierarchyContext: async ({rootId}) => {
                snapshotCalls.push(rootId);
                const isChild = rootId === CHILD_DOC;
                const isOther = rootId === OTHER_DOC;
                return {
                    valid: true,
                    docId: rootId,
                    title: isOther ? "项目计划" : (isChild ? "部门会议" : "常规工作"),
                    notebookId: "nb-1",
                    notebookName: "工作笔记",
                    path: isOther ? `/${OTHER_DOC}.sy` : (isChild ? `/${ROOT_DOC}/${CHILD_DOC}.sy` : `/${ROOT_DOC}.sy`),
                    parentListPath: isChild ? `/${ROOT_DOC}.sy` : "/",
                    selfListPath: isOther ? `/${OTHER_DOC}.sy` : (isChild ? `/${ROOT_DOC}/${CHILD_DOC}.sy` : `/${ROOT_DOC}.sy`),
                    breadcrumbs: [],
                    children: [],
                    siblings: [],
                };
            },
            fetchKernelJson: async (urlName, body) => {
                if (urlName === "/api/outline/getDocOutline") {
                    return {code: 0, data: [{name: "小节", id: `${body.id}-h1`}]};
                }
                if (urlName === "/api/filetree/getDoc") {
                    return {
                        code: 0,
                        data: {
                            box: "nb-1",
                            path: `/${body.id}.sy`,
                            content: `<div data-node-id="${body.id}-p1" data-type="NodeParagraph"><div contenteditable="true">正文 ${body.id}</div></div>`,
                        },
                    };
                }
                return null;
            },
            openHierarchyTargetDoc: async (target, options) => {
                opened.push({target, options});
                return true;
            },
        };
        host.mountSwitcherDocTree = DocTreeRuntime.prototype.mountSwitcherDocTree.bind(host);
        host.syncSwitcherDocTree = DocTreeRuntime.prototype.syncSwitcherDocTree.bind(host);
        host.previewSwitcherDocTreeFromCard = DocTreeRuntime.prototype.previewSwitcherDocTreeFromCard.bind(host);
        host.previewSwitcherDocTree = DocTreeRuntime.prototype.previewSwitcherDocTree.bind(host);
        host.noteSwitcherDocTreeInteraction = DocTreeRuntime.prototype.noteSwitcherDocTreeInteraction.bind(host);
        host.disposeSwitcherDocTree = DocTreeRuntime.prototype.disposeSwitcherDocTree.bind(host);
        host.platformSwitcherDialog = dialog;

        host.mountSwitcherDocTree(dialog, {dockDisplay: "full"}, activeTab);
        await flush(60);

        // 1）默认文档树；原面板列表仍在 DOM，切回面板可用
        assert.ok(dock.classList.contains("sw__dock--tree"));
        const modeGroup = dock.querySelector(".sw__side-mode");
        assert.equal(modeGroup.getAttribute("role"), "group");
        const treeModeBtn = dock.querySelector('[data-side-mode="tree"]');
        const panelModeBtn = dock.querySelector('[data-side-mode="panel"]');
        assert.equal(treeModeBtn.getAttribute("aria-pressed"), "true");
        assert.equal(panelModeBtn.getAttribute("aria-pressed"), "false");
        assert.equal(treeModeBtn.tabIndex, 0);
        assert.equal(panelModeBtn.tabIndex, 0, "两个模式按钮都必须能被 Tab 聚焦");
        assert.ok(dock.querySelector(".sw__doc-tree"));
        assert.ok(dock.querySelector(".sw__dock-item"));

        // 2）默认定位当前文档：笔记本与当前文档都展开/选中
        assert.ok(directoryCalls.includes("/"), "应只拉根目录以展开当前路径");
        const selected = dock.querySelector(".sw__doc-tree-row.is-selected");
        assert.ok(selected, "当前活动文档必须高亮");
        assert.equal(selected.dataset.key, `d:nb-1:${ROOT_DOC}`);
        assert.equal(selected.getAttribute("aria-level"), "2");

        // 3）展开父文档 → 懒加载子目录，行内出现子文档
        const rootRow = Array.from(dock.querySelectorAll(".sw__doc-tree-row"))
            .find((row) => row.dataset.key === `d:nb-1:${ROOT_DOC}`);
        rootRow.querySelector(".sw__doc-tree-twisty").dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        await flush(30);
        assert.ok(directoryCalls.includes(`/${ROOT_DOC}.sy`));
        const childRow = Array.from(dock.querySelectorAll(".sw__doc-tree-row"))
            .find((row) => row.dataset.key === `d:nb-1:${CHILD_DOC}`);
        assert.ok(childRow, "点击展开后应出现子文档行");
        assert.equal(childRow.getAttribute("aria-level"), "3");

        // 4）单击只速览：右栏出现预览，当前页签未被切换
        childRow.dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        await flush(60);
        assert.equal(opened.length, 0, "单击不得打开新页签");
        assert.ok(childRow.classList.contains("is-selected"));
        const pane = previewBox.querySelector(".sw__doc-preview");
        assert.ok(pane, "单击应挂载右栏速览");
        assert.equal(pane.dataset.rootId, CHILD_DOC);

        // 5）双击正式打开
        childRow.dispatchEvent(new dom.window.MouseEvent("dblclick", {bubbles: true}));
        await flush(10);
        assert.equal(opened.length, 1);
        assert.equal(opened[0].target.id, CHILD_DOC);

        // 6）文档页签反向同步：切到另一篇已打开文档，左树只展开其路径并高亮
        host.syncSwitcherDocTree(dialog, {id: "tab-other", rootId: OTHER_DOC});
        await flush(60);
        const otherSelected = dock.querySelector(".sw__doc-tree-row.is-selected");
        assert.equal(otherSelected.dataset.key, `d:nb-1:${OTHER_DOC}`);

        // 6b）自动展开收拢不碰用户手动展开：root 由用户点开，切到同层文档后仍保持展开
        const rootAfterSync = Array.from(dock.querySelectorAll(".sw__doc-tree-row"))
            .find((row) => row.dataset.key === `d:nb-1:${ROOT_DOC}`);
        assert.equal(rootAfterSync.getAttribute("aria-expanded"), "true", "手动展开的目录不得被联动收起");

        // 6c）悬停防抖：快速划过只保留最后一篇，前一目标不发起目录解析
        const card = (id, title) => ({dataset: {rootId: id, title, notebookId: "nb-1"}});
        const beforeHover = snapshotCalls.length;
        host.previewSwitcherDocTreeFromCard(card(ROOT_DOC, "常规工作"), false);
        await flush(50);
        host.previewSwitcherDocTreeFromCard(card(CHILD_DOC, "部门会议"), false);
        await flush(220);
        assert.equal(dock.querySelector(".sw__doc-tree-row.is-selected").dataset.key, `d:nb-1:${CHILD_DOC}`);
        assert.equal(snapshotCalls.slice(beforeHover).includes(ROOT_DOC), false, "被取消的悬停目标不得发请求");

        // 6d）键盘聚焦 0ms 立即同步
        host.previewSwitcherDocTreeFromCard(card(OTHER_DOC, "项目计划"), true);
        await flush(30);
        assert.equal(dock.querySelector(".sw__doc-tree-row.is-selected").dataset.key, `d:nb-1:${OTHER_DOC}`);

        // 6e）左树接管：进入左栏后，残留悬停定时器不得覆盖用户位置
        const beforeTakeover = snapshotCalls.length;
        host.previewSwitcherDocTreeFromCard(card(ROOT_DOC, "常规工作"), false);
        host.noteSwitcherDocTreeInteraction(dialog);
        await flush(220);
        assert.equal(dock.querySelector(".sw__doc-tree-row.is-selected").dataset.key, `d:nb-1:${OTHER_DOC}`);
        assert.equal(snapshotCalls.slice(beforeTakeover).includes(ROOT_DOC), false);

        // 6f）悬停插件卡片：保持上次定位，只给轻提示
        host.previewSwitcherDocTreeFromCard(card("", ""), true);
        await flush(20);
        assert.equal(dock.querySelector(".sw__doc-tree-row.is-selected").dataset.key, `d:nb-1:${OTHER_DOC}`);
        assert.ok(!dock.querySelector(".sw__doc-tree-notice").classList.contains("fn__none"));

        // 7）插件页签旁路：保持上次文档定位，不改变选中，只给轻提示
        host.syncSwitcherDocTree(dialog, {id: "tab-plugin"});
        await flush(20);
        assert.equal(dock.querySelector(".sw__doc-tree-row.is-selected").dataset.key, `d:nb-1:${OTHER_DOC}`);
        const notice = dock.querySelector(".sw__doc-tree-notice");
        assert.ok(notice && !notice.classList.contains("fn__none"));
        assert.match(notice.textContent, /插件页签/);

        // 8）手动切到面板后，页签同步不得把用户选择切回文档树
        dock.querySelector('[data-side-mode="panel"]').dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        assert.equal(dock.classList.contains("sw__dock--tree"), false);
        assert.equal(dock.querySelector('[data-side-mode="panel"]').getAttribute("aria-pressed"), "true");
        host.syncSwitcherDocTree(dialog, {id: "tab-root"});
        await flush(60);
        assert.equal(dock.classList.contains("sw__dock--tree"), false, "用户手选面板后不得被页签同步覆盖");
        host.previewSwitcherDocTreeFromCard(card(OTHER_DOC, "项目计划"), true);
        await flush(40);
        assert.equal(dock.classList.contains("sw__dock--tree"), false, "面板模式下卡片聚焦不得强切回文档树");

        // 9）折叠为图标条后仍有展开入口（真实环境由 renderDockList 的折叠按钮驱动）
        dock.querySelector(".sw__dock-toggle").addEventListener("click", () => {
            const collapsed = !dock.classList.contains("sw__dock--collapsed");
            dock.classList.toggle("sw__dock--collapsed", collapsed);
        });
        dock.querySelector(".sw__dock-toggle").dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        assert.ok(dock.classList.contains("sw__dock--collapsed"));
        const treeRail = dock.querySelector(".sw__doc-tree-rail");
        assert.ok(treeRail);
        assert.ok(treeRail.getAttribute("aria-label").includes(zh.docTreeSideTree), "AXE-SW-03: rail 的 accessible name 必须包含可见文字「文档树」");
        assert.ok(treeRail.getAttribute("aria-label").includes(zh.docTreeExpandNode), "AXE-SW-03: rail 的 accessible name 应保留展开动作");

        host.disposeSwitcherDocTree(dialog);
    } finally {
        Module._load = originalLoad;
        globalThis.window = prevGlobals.window;
        globalThis.document = prevGlobals.document;
        globalThis.HTMLElement = prevGlobals.HTMLElement;
        globalThis.Element = prevGlobals.Element;
        globalThis.AbortController = prevGlobals.AbortController;
    }
});

function deferred() {
    let resolve;
    const promise = new Promise((r) => { resolve = r; });
    return {promise, resolve};
}

function snapshotFor(rootId) {
    const isChild = rootId === CHILD_DOC;
    const isOther = rootId === OTHER_DOC;
    return {
        valid: true,
        docId: rootId,
        title: isOther ? "Other" : (isChild ? "Child" : "Root"),
        notebookId: "nb-1",
        notebookName: "Notebook",
        path: isOther ? `/${OTHER_DOC}.sy` : (isChild ? `/${ROOT_DOC}/${CHILD_DOC}.sy` : `/${ROOT_DOC}.sy`),
        parentListPath: isChild ? `/${ROOT_DOC}.sy` : "/",
        selfListPath: isOther ? `/${OTHER_DOC}.sy` : (isChild ? `/${ROOT_DOC}/${CHILD_DOC}.sy` : `/${ROOT_DOC}.sy`),
        breadcrumbs: [],
        children: [],
        siblings: [],
    };
}

function setupRaceHarness() {
    const dom = makeDom();
    const prevGlobals = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        Element: globalThis.Element,
        AbortController: globalThis.AbortController,
    };
    const Module = require("node:module");
    const originalLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                Menu: class { addItem() {} open() {} close() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                getActiveEditor: () => null,
                openTab: () => {},
            };
        }
        return originalLoad.apply(this, arguments);
    };
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Element = dom.window.Element;
    globalThis.AbortController = dom.window.AbortController;

    // The big switcher test above switches the module-level preferred side mode to panel.
    // Re-require doc-tree-host so this harness starts from the default tree mode.
    const docTreeHostPath = require.resolve("../src/runtime/doc-tree-host.ts");
    delete require.cache[docTreeHostPath];
    const {DocTreeRuntime} = require(docTreeHostPath);
    const container = dom.window.document.querySelector(".speed-switch");
    const dock = container.querySelector(".sw__dock");
    const scroll = container.querySelector(".sw__scroll");
    Object.defineProperty(scroll, "clientWidth", {value: 900, configurable: true});
    const dialog = {element: container, isConnected: true, destroy() { this.destroyed = true; }};
    const bDeferred = deferred();
    const snapshotCalls = [];
    const host = {
        i18n: zh,
        isMobile: false,
        isUnloading: false,
        getSettings: () => ({dockDisplay: "full"}),
        rootIdOf: (tab) => (tab && tab.id === "tab-plugin" ? "" : (tab?.id === "tab-root" ? ROOT_DOC : (tab?.rootId || ""))),
        resolveActiveHierarchyLocation: () => ({
            rootId: ROOT_DOC,
            notebookId: "nb-1",
            path: `/${ROOT_DOC}.sy`,
            title: "Root",
        }),
        loadNotebooks: async () => [{id: "nb-1", name: "Notebook"}],
        fetchHierarchyDirectory: async (notebookId, listPath) => {
            if (listPath === "/") {
                return [
                    listEntry(ROOT_DOC, "Root", `/${ROOT_DOC}.sy`, 1),
                    listEntry(OTHER_DOC, "Other", `/${OTHER_DOC}.sy`, 0),
                ];
            }
            if (listPath === `/${ROOT_DOC}.sy`) {
                return [listEntry(CHILD_DOC, "Child", `/${ROOT_DOC}/${CHILD_DOC}.sy`, 0)];
            }
            return [];
        },
        loadDocHierarchyContext: async ({rootId}) => {
            snapshotCalls.push(rootId);
            if (rootId === CHILD_DOC) return bDeferred.promise;
            return snapshotFor(rootId);
        },
        fetchKernelJson: async (urlName, body) => {
            if (urlName === "/api/outline/getDocOutline") {
                return {code: 0, data: [{name: "h1", id: `${body.id}-h1`}]};
            }
            if (urlName === "/api/filetree/getDoc") {
                return {code: 0, data: {box: "nb-1", path: `/${body.id}.sy`, content: `<div data-node-id="${body.id}-p1" data-type="NodeParagraph"><div contenteditable="true">preview</div></div>`}};
            }
            return null;
        },
        openHierarchyTargetDoc: async () => true,
    };
    host.mountSwitcherDocTree = DocTreeRuntime.prototype.mountSwitcherDocTree.bind(host);
    host.syncSwitcherDocTree = DocTreeRuntime.prototype.syncSwitcherDocTree.bind(host);
    host.previewSwitcherDocTreeFromCard = DocTreeRuntime.prototype.previewSwitcherDocTreeFromCard.bind(host);
    host.previewSwitcherDocTree = DocTreeRuntime.prototype.previewSwitcherDocTree.bind(host);
    host.noteSwitcherDocTreeInteraction = DocTreeRuntime.prototype.noteSwitcherDocTreeInteraction.bind(host);
    host.disposeSwitcherDocTree = DocTreeRuntime.prototype.disposeSwitcherDocTree.bind(host);
    host.platformSwitcherDialog = dialog;
    host.mountSwitcherDocTree(dialog, {dockDisplay: "full"}, {id: "tab-root"});

    return {
        host,
        dialog,
        dock,
        dom,
        bDeferred,
        snapshotCalls,
        cleanup() {
            try { host.disposeSwitcherDocTree(dialog); } catch {}
            Module._load = originalLoad;
            globalThis.window = prevGlobals.window;
            globalThis.document = prevGlobals.document;
            globalThis.HTMLElement = prevGlobals.HTMLElement;
            globalThis.Element = prevGlobals.Element;
            globalThis.AbortController = prevGlobals.AbortController;
            dom.window.close();
        },
    };
}

test("doc tree keeps A when a deferred B request resolves after returning to A", async () => {
    const h = setupRaceHarness();
    try {
        await flush(60);
        const card = (id, title) => ({dataset: {rootId: id, title, notebookId: "nb-1"}});
        const selectedKey = () => h.dock.querySelector(".sw__doc-tree-row.is-selected")?.dataset.key;
        assert.equal(selectedKey(), `d:nb-1:${ROOT_DOC}`);

        h.host.previewSwitcherDocTreeFromCard(card(CHILD_DOC, "Child"), true);
        await flush(10);
        assert.ok(h.snapshotCalls.includes(CHILD_DOC), "B request should start");

        // Return to A while B is still pending. The same-root short-circuit must invalidate B.
        h.host.previewSwitcherDocTreeFromCard(card(ROOT_DOC, "Root"), true);
        h.bDeferred.resolve(snapshotFor(CHILD_DOC));
        await flush(60);

        assert.equal(selectedKey(), `d:nb-1:${ROOT_DOC}`, "B must not overwrite A after returning to A");
    } finally {
        h.cleanup();
    }
});

test("doc tree keeps A and plugin notice when a deferred B request resolves after plugin card", async () => {
    const h = setupRaceHarness();
    try {
        await flush(60);
        const card = (id, title) => ({dataset: {rootId: id, title, notebookId: "nb-1"}});
        const selectedKey = () => h.dock.querySelector(".sw__doc-tree-row.is-selected")?.dataset.key;
        assert.equal(selectedKey(), `d:nb-1:${ROOT_DOC}`);

        h.host.previewSwitcherDocTreeFromCard(card(CHILD_DOC, "Child"), true);
        await flush(10);
        assert.ok(h.snapshotCalls.includes(CHILD_DOC), "B request should start");

        // Plugin card has no rootId; it must invalidate B and keep A.
        h.host.previewSwitcherDocTreeFromCard(card("", ""), true);
        h.bDeferred.resolve(snapshotFor(CHILD_DOC));
        await flush(60);

        assert.equal(selectedKey(), `d:nb-1:${ROOT_DOC}`, "B must not overwrite A after plugin card");
        const notice = h.dock.querySelector(".sw__doc-tree-notice");
        assert.ok(notice && !notice.classList.contains("fn__none"), "plugin notice should remain visible");
    } finally {
        h.cleanup();
    }
});

test("card hover syncs tree B but never overrides the pinned preview A", async () => {
    const h = setupRaceHarness();
    try {
        await flush(60);
        const card = (id, title) => ({dataset: {rootId: id, title, notebookId: "nb-1"}});
        const selectedKey = () => h.dock.querySelector(".sw__doc-tree-row.is-selected")?.dataset.key;
        const click = (el) => el.dispatchEvent(new h.dom.window.MouseEvent("click", {bubbles: true}));
        const pane = h.dialog.element.querySelector(".sw__doc-preview");
        assert.ok(pane, "initial sync should mount the preview pane");
        assert.equal(pane.dataset.rootId, ROOT_DOC);
        const pin = pane.querySelector(".sw__doc-preview-pin");
        assert.ok(pin, "preview pane should expose the pin button");

        // Pin A.
        click(pin);
        await flush(10);
        assert.equal(pin.getAttribute("aria-pressed"), "true");

        // Card hover/focus B only syncs the left tree; the pinned preview must stay A.
        h.host.previewSwitcherDocTreeFromCard(card(OTHER_DOC, "Other"), true);
        await flush(80);
        assert.equal(selectedKey(), `d:nb-1:${OTHER_DOC}`);
        assert.equal(pane.dataset.rootId, ROOT_DOC, "pinned preview must not be overridden by hover sync");
        assert.equal(pin.getAttribute("aria-pressed"), "true");
        assert.equal(pane.querySelector(".sw__doc-preview-title")?.textContent, "Root");

        // Unpin, then an explicit left-tree click previews B.
        click(pin);
        await flush(20);
        assert.equal(pin.getAttribute("aria-pressed"), "false");
        const rowB = Array.from(h.dock.querySelectorAll(".sw__doc-tree-row"))
            .find((row) => row.dataset.key === `d:nb-1:${OTHER_DOC}`);
        assert.ok(rowB, "B row should exist");
        click(rowB);
        await flush(80);
        assert.equal(pane.dataset.rootId, OTHER_DOC, "explicit tree click after unpin should preview B");

        // Tab sync is also a background path: pin B, switch tabs, tree follows but preview stays B.
        click(pin);
        await flush(10);
        assert.equal(pin.getAttribute("aria-pressed"), "true");
        h.host.syncSwitcherDocTree(h.dialog, {id: "tab-root"});
        await flush(80);
        assert.equal(selectedKey(), `d:nb-1:${ROOT_DOC}`);
        assert.equal(pane.dataset.rootId, OTHER_DOC, "pinned preview must not be overridden by tab sync");
        assert.equal(pin.getAttribute("aria-pressed"), "true");
    } finally {
        h.cleanup();
    }
});
