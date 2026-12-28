"use strict";

const {test} = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

function installDomGlobals(t, html = "<!doctype html><body></body>") {
    const prevDocument = globalThis.document;
    const prevWindow = globalThis.window;
    const prevElement = globalThis.Element;
    const prevHTMLElement = globalThis.HTMLElement;
    const prevEvent = globalThis.Event;
    const prevKeyboardEvent = globalThis.KeyboardEvent;
    const prevMouseEvent = globalThis.MouseEvent;
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCancelRaf = globalThis.cancelAnimationFrame;

    const dom = new JSDOM(html, {url: "https://localhost"});
    globalThis.document = dom.window.document;
    globalThis.window = dom.window;
    globalThis.Element = dom.window.Element;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Event = dom.window.Event;
    globalThis.KeyboardEvent = dom.window.KeyboardEvent;
    globalThis.MouseEvent = dom.window.MouseEvent;
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
    globalThis.cancelAnimationFrame = (id) => clearTimeout(id);

    t.after(() => {
        dom.window.close();
        globalThis.document = prevDocument;
        globalThis.window = prevWindow;
        globalThis.Element = prevElement;
        globalThis.HTMLElement = prevHTMLElement;
        globalThis.Event = prevEvent;
        globalThis.KeyboardEvent = prevKeyboardEvent;
        globalThis.MouseEvent = prevMouseEvent;
        globalThis.requestAnimationFrame = prevRaf;
        globalThis.cancelAnimationFrame = prevCancelRaf;
    });

    return dom;
}

function loadRealSpeedSwitchPlugin(t) {
    if (!require.extensions[".scss"]) require.extensions[".scss"] = () => {};
    if (!require.extensions[".css"]) require.extensions[".css"] = () => {};

    const originalRequire = Module.prototype.require;
    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            return {
                Plugin: class {
                    constructor() {
                        this.app = {plugins: []};
                        this.i18n = {};
                        this.data = {};
                        this.eventBus = {on() {}, off() {}};
                    }
                    removeDock() {}
                    removeTopBar() {}
                    addDock() {}
                    addTab() {}
                    loadData() { return Promise.resolve({}); }
                    saveData() { return Promise.resolve(); }
                    addTopBar() { return {addEventListener() {}, remove() {}}; }
                    addCommand() {}
                    addSetting() {}
                },
                Dialog: class {
                    constructor(opts = {}) {
                        this.element = globalThis.document.createElement("div");
                        this.element.innerHTML = opts.content || "";
                        globalThis.document.body.appendChild(this.element);
                    }
                    destroy() { this.element.remove(); }
                },
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                fetchPost: (_u, _d, cb) => cb?.({code: 0, data: []}),
                fetchSyncPost: async () => ({code: 0, data: []}),
                getActiveTab: () => null,
                getAllTabs: () => [],
                openTab: () => {},
                getFrontend: () => "desktop",
            };
        }
        return originalRequire.apply(this, arguments);
    };
    t.after(() => {
        Module.prototype.require = originalRequire;
    });

    const mod = require("../src/index.ts");
    return mod.default || mod.SpeedSwitchPlugin || mod;
}

function createPlugin(t, dom, settings, tabs) {
    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = require("../src/i18n/zh-CN.json");
    plugin.bridge = {
        getAllTabs: () => tabs,
        getActiveTab: () => tabs[0],
        openTab: async () => {},
        closeTab: async () => {},
        fetchKernelJson: async () => ({code: 0, data: []}),
        showNotice: () => {},
    };
    plugin.getSettings = () => settings;
    plugin.getMru = () => [];
    plugin.getPinned = () => new Set();
    plugin.getFavorites = () => [];
    plugin.notebookListCache = [
        {id: "nb1", name: "Audit-NB-1"},
        {id: "nb2", name: "Audit-NB-2"},
    ];
    plugin.rootNotebookCache = {
        "20261127000001-aaaaaa1": "nb1",
        "20261127000002-bbbbbb2": "nb2",
        "20261127000003-cccccc3": "nb2",
    };
    plugin.notebookNameMap = new Map([["nb1", "Audit-NB-1"], ["nb2", "Audit-NB-2"]]);
    plugin.activateTab = () => {};
    plugin.refreshCardUpdatedBadges = () => {};
    plugin.renderThumbnails = () => {};
    plugin.previewTabOrDoc = () => {};
    return plugin;
}

function makeTabs(dom) {
    const mkHead = (rootId) => {
        const el = dom.window.document.createElement("li");
        el.dataset.rootId = rootId;
        return el;
    };
    return [
        {id: "tab-a1", title: "A1", headElement: mkHead("20261127000001-aaaaaa1"), model: {rootId: "20261127000001-aaaaaa1", notebookId: "nb1"}},
        {id: "tab-b1", title: "B1", headElement: mkHead("20261127000002-bbbbbb2"), model: {rootId: "20261127000002-bbbbbb2", notebookId: "nb2"}},
        {id: "tab-b2", title: "B2", headElement: mkHead("20261127000003-cccccc3"), model: {rootId: "20261127000003-cccccc3", notebookId: "nb2"}},
    ];
}

function renderTabs(t, columns, groupBy) {
    const dom = installDomGlobals(t, '<!doctype html><body><div class="sw-platform-surface"><input class="sw__search"><div class="sw__scroll"></div></div></body>');
    const tabs = makeTabs(dom);
    const settings = {
        sortBy: "mru",
        groupBy,
        compact: false,
        showThumb: false,
        pinyinMatch: true,
        columns,
        moduleVisibility: {switcher: true, workbench: true, studio: true},
    };
    const plugin = createPlugin(t, dom, settings, tabs);
    const scrollEl = dom.window.document.querySelector(".sw__scroll");
    plugin.renderList(scrollEl, tabs, tabs[0], {onOverlayClose: () => {}, onTabsChanged: () => {}}, "mru", {});
    return {dom, scrollEl};
}

test("T187-1: 分组模式稀疏组按实际卡片数收窄显式列数（columns=2，1 卡组不占半宽裁切）", (t) => {
    const {scrollEl} = renderTabs(t, 2, "notebook");
    const groups = Array.from(scrollEl.querySelectorAll(".sw__group--named"));
    assert.equal(groups.length, 2, "按笔记本应渲染两个分组");
    const grids = groups.map((group) => group.querySelector(".sw__grid"));
    assert.equal(grids[0].style.gridTemplateColumns, "repeat(1, 1fr)", "1 卡组只能占 1 列，不得保留空的第二列把卡片挤窄");
    assert.equal(grids[1].style.gridTemplateColumns, "repeat(2, 1fr)", "2 卡组在 columns=2 下保持两列");
    assert.equal(grids[0].dataset.swGridColumns, "1", "1 卡组网格需记录实际列数供容器查询匹配");
    assert.equal(grids[1].dataset.swGridColumns, "2", "2 卡组网格需记录实际列数供容器查询匹配");
    assert.equal(grids[0].classList.contains("sw__grid--wide-cards"), true, "columns=2 宽卡类保留，由窄栏容器查询负责降级");
    assert.equal(grids[1].classList.contains("sw__grid--wide-cards"), true);
});

test("T187-2: 分组模式 columns=3 时按组内卡片数收敛且不误加宽卡类", (t) => {
    const {scrollEl} = renderTabs(t, 3, "notebook");
    const groups = Array.from(scrollEl.querySelectorAll(".sw__group--named"));
    const grids = groups.map((group) => group.querySelector(".sw__grid"));
    assert.equal(grids[0].style.gridTemplateColumns, "repeat(1, 1fr)", "1 卡组在 columns=3 下收敛为 1 列");
    assert.equal(grids[1].style.gridTemplateColumns, "repeat(2, 1fr)", "2 卡组在 columns=3 下收敛为 2 列");
    assert.equal(grids[0].classList.contains("sw__grid--wide-cards"), false);
    assert.equal(grids[1].classList.contains("sw__grid--wide-cards"), false);
});

test("T187-3: 分组模式 columns=0 自动列沿用 CSS auto-fill，不写 inline 列数", (t) => {
    const {scrollEl} = renderTabs(t, 0, "notebook");
    const grids = Array.from(scrollEl.querySelectorAll(".sw__group--named .sw__grid"));
    assert.equal(grids.length, 2);
    for (const grid of grids) {
        assert.equal(grid.style.gridTemplateColumns, "", "自动列数不得写死 inline grid-template-columns");
        assert.equal(grid.classList.contains("sw__grid--wide-cards"), false);
    }
});

test("T187-4: 无分组路径 columns=2/3 显式列数回归保持默认行为", (t) => {
    const two = renderTabs(t, 2, "none");
    const twoGrid = two.scrollEl.querySelector(".sw__grid");
    assert.equal(twoGrid.style.gridTemplateColumns, "repeat(2, 1fr)", "无分组 columns=2 仍按 2 列");
    assert.equal(twoGrid.classList.contains("sw__grid--wide-cards"), true, "无分组 columns=2 仍启用宽卡");

    const three = renderTabs(t, 3, "none");
    const threeGrid = three.scrollEl.querySelector(".sw__grid");
    assert.equal(threeGrid.style.gridTemplateColumns, "repeat(3, 1fr)", "无分组 columns=3 仍按 3 列");
    assert.equal(threeGrid.classList.contains("sw__grid--wide-cards"), false, "无分组 columns=3 不启用宽卡");
});

test("T187-5: 窄中栏宽卡降级由 tab-content 容器查询兜底（信息列 min-width:0 + 缩略图回常规高度）", () => {
    const css = readSourceText(path.join(ROOT, "src", "styles", "_13-doc-tree.scss"));
    assert.match(css, /\.speed-switch\s+\.sw__tab-content\s*\{[\s\S]*?container-type:\s*inline-size;[\s\S]*?container-name:\s*sw-tab-content;/, "卡片列必须作为容器查询锚点");
    assert.match(css, /@container\s+sw-tab-content\s*\(max-width:\s*620px\)[\s\S]*?\.sw__grid--wide-cards\[data-sw-grid-columns="2"\][\s\S]*?@include\s+sw-wide-card-stack;/, "2 列宽卡在窄中栏必须走降级 mixin");
    assert.match(css, /@container\s+sw-tab-content\s*\(max-width:\s*320px\)[\s\S]*?\.sw__grid--wide-cards\[data-sw-grid-columns="1"\][\s\S]*?@include\s+sw-wide-card-stack;/, "1 列宽卡在更窄中栏必须走降级 mixin");
    assert.match(css, /@mixin\s+sw-wide-card-stack\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-direction:\s*column;[\s\S]*?\.sw__thumb\s*\{[\s\S]*?height:\s*var\(--sw-thumb-height,\s*128px\);[\s\S]*?border-right:\s*0;/, "降级 mixin 需把宽卡切回纵向并恢复缩略图常规高度");
    assert.match(css, /@mixin\s+sw-wide-card-stack\s*\{[\s\S]*?\.sw__meta\s*\{[\s\S]*?flex-wrap:\s*wrap;/, "极窄列信息行必须允许换行避免 scrollWidth 溢出");
    assert.match(css, /\.sw__card:not\(\.sw__card--special\)\s+\.sw__meta\s*\{[\s\S]*?min-width:\s*0;/, "宽卡信息列必须允许收缩到 0");
});
