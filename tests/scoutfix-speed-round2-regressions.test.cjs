"use strict";

const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {readSourceFile, readSourceText} = require("./source-scan.cjs");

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
    const prevLogEnabled = globalThis.__LOG_ENABLED__;

    const dom = new JSDOM(html, {url: "https://localhost"});
    globalThis.__LOG_ENABLED__ = false;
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
        globalThis.__LOG_ENABLED__ = prevLogEnabled;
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
                        const doc = globalThis.document;
                        this.element = doc.createElement("div");
                        this.element.innerHTML = opts.content || "";
                        this.destroyCallback = opts.destroyCallback;
                        doc.body.appendChild(this.element);
                    }
                    destroy() {
                        this.element.remove();
                        this.destroyCallback?.();
                    }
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

test("R2-P0-1: compiled CSS has no unscoped global button:active / .b3-button:active and keeps reduced-motion reset", (t) => {
    const polishScss = readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss"));
    assert.doesNotMatch(
        polishScss,
        /(?:^|\n)button:active:not\(:disabled\),\s*\n\.b3-button:active:not\(:disabled\)/,
        "_11-ui-polish.scss 严禁存在无作用域全局 button:active / .b3-button:active 规则",
    );
    assert.match(
        polishScss,
        /:is\(\.speed-switch,\s*\.sw-home,\s*\.sw-settings-dialog,\s*\.sw-platform-dialog,\s*\.sw-home-store-dialog,\s*\.sw-studio[^)]*\)\s*\{[\s\S]*?button:active:not\(:disabled\)[\s\S]*?prefers-reduced-motion:\s*reduce/,
        "_11-ui-polish.scss 必须限定根容器作用域并在 prefers-reduced-motion 下禁用位移",
    );

    const cssPath = path.join(ROOT, "dist", "index.css");
    if (!fs.existsSync(cssPath)) {
        t.skip("dist/index.css not built yet");
        return;
    }
    const css = fs.readFileSync(cssPath, "utf8");
    // Ensure no rule starts with bare button:active or .b3-button:active
    const bareMatch = css.match(/(?:^|\}|;)\s*(?:button:active:not\(:disabled\)|\.b3-button:active:not\(:disabled\))/g);
    assert.equal(bareMatch, null, `dist/index.css 不得存在裸全局 button:active 或 .b3-button:active，实测命中: ${JSON.stringify(bareMatch)}`);
});

test("R2-P0-2 & R2-P2-2: skins cover .sw-settings + body portals and dark secondary border contrast is raised", (t) => {
    const skinsScss = readSourceText(path.join(ROOT, "src", "styles", "_10-skins.scss"));
    const tokensScss = readSourceText(path.join(ROOT, "src", "styles", "_00-tokens.scss"));

    for (const sel of [".sw-settings,", ".sw-settings-dialog,", ".sw__palette-backdrop,", ".sw__sort-menu,", ".sw-home__size-menu,", ".sw-platform-dialog,"]) {
        assert.ok(skinsScss.includes(sel), `_10-skins.scss sw-skin-root-vars 必须包含 ${sel}`);
    }
    assert.match(tokensScss, /--b3-border-color:\s*rgba\(255,\s*255,\s*255,\s*0\.14\)/, "暗黑主边框透明度必须提升至 0.14");
    assert.match(tokensScss, /--sw-color-line-soft:\s*rgba\(255,\s*255,\s*255,\s*0\.10\)/, "暗黑二级边框透明度必须提升至 >= 0.10");

    const cssPath = path.join(ROOT, "dist", "index.css");
    if (!fs.existsSync(cssPath)) {
        t.skip("dist/index.css not built yet");
        return;
    }
    const css = fs.readFileSync(cssPath, "utf8");
    assert.match(css, /data-sw-skin=midnight[^\n{]*\.sw-settings\b/, "dist/index.css midnight 皮肤必须命中 .sw-settings");
    assert.match(css, /data-sw-skin=midnight[^\n{]*\.sw__palette-backdrop\b/, "dist/index.css midnight 皮肤必须命中 .sw__palette-backdrop");
});

test("R2-P1-1: collapsing a named group clears digits from hidden cards and re-indexes visible cards for 1~9", async (t) => {
    const dom = installDomGlobals(t, '<!doctype html><body><div class="sw-platform-surface"><input class="sw__search"><div class="sw__scroll"></div></div></body>');
    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = require("../src/i18n/zh-CN.json");

    const mkHead = (rootId) => {
        const el = dom.window.document.createElement("li");
        el.dataset.rootId = rootId;
        return el;
    };
    const tabs = [
        {id: "tab-a1", title: "A1", headElement: mkHead("20261127000001-aaaaaa1"), model: {rootId: "20261127000001-aaaaaa1", notebookId: "nb1"}},
        {id: "tab-b1", title: "B1", headElement: mkHead("20261127000002-bbbbbb1"), model: {rootId: "20261127000002-bbbbbb1", notebookId: "nb2"}},
    ];
    const activated = [];
    plugin.bridge = {
        getAllTabs: () => tabs,
        getActiveTab: () => tabs[0],
        openTab: async () => {},
        closeTab: async () => {},
        fetchKernelJson: async () => ({code: 0, data: []}),
        showNotice: () => {},
    };
    plugin.getSettings = () => ({
        sortBy: "mru",
        groupBy: "notebook",
        compact: false,
        showThumb: false,
        pinyinMatch: true,
        moduleVisibility: {switcher: true, workbench: true, studio: true},
    });
    plugin.getMru = () => [];
    plugin.getPinned = () => new Set();
    plugin.getFavorites = () => [];
    plugin.notebookListCache = [{id: "nb1", name: "Audit-NB-1"}, {id: "nb2", name: "Audit-NB-2"}];
    plugin.rootNotebookCache = {"20261127000001-aaaaaa1": "nb1", "20261127000002-bbbbbb1": "nb2"};
    plugin.notebookNameMap = new Map([["nb1", "Audit-NB-1"], ["nb2", "Audit-NB-2"]]);
    plugin.activateTab = (tab) => activated.push(tab.id);
    plugin.refreshCardUpdatedBadges = () => {};
    plugin.renderThumbnails = () => {};
    plugin.previewTabOrDoc = () => {};

    const scrollEl = dom.window.document.querySelector(".sw__scroll");
    plugin.renderList(scrollEl, tabs, tabs[0], {onOverlayClose: () => {}, onTabsChanged: () => {}}, "mru", {});
    plugin.bindKeydown(scrollEl, () => {});
    await new Promise((r) => setTimeout(r, 10));

    const headers = scrollEl.querySelectorAll(".sw__group-header");
    assert.equal(headers.length, 2, "必须渲染两个笔记本分组");
    headers.forEach((header) => {
        assert.equal(header.getAttribute("aria-label"), null, "AXE-SW-03: 分组头名称应来自可见标题与计数，避免与可见文字不一致");
        assert.ok(header.querySelector(".sw__group-title")?.textContent, "分组头必须有可见标题");
        assert.ok(header.querySelector(".sw__group-count")?.textContent, "分组头必须有可见计数");
    });

    // Collapse first group Audit-NB-1
    headers[0].click();
    const groups = scrollEl.querySelectorAll(".sw__group--named");
    assert.equal(groups[0].classList.contains("sw__group--collapsed"), true, "第一组必须折叠");

    const g1Card = groups[0].querySelector(".sw__card");
    const g2Card = groups[1].querySelector(".sw__card");
    assert.equal(g1Card.dataset.swDigit, undefined, "折叠分组中的隐藏卡片不得保留 data-sw-digit");
    assert.equal(g2Card.dataset.swDigit, "1", "折叠首组后，第二组首卡必须重新编号为 1");

    // Press digit "1" inside scrollEl -> must activate B1 (tab-b1), not hidden A1
    const key1 = new dom.window.KeyboardEvent("keydown", {key: "1", bubbles: true, cancelable: true});
    scrollEl.dispatchEvent(key1);
    assert.deepEqual(activated, ["tab-b1"], "按下数字 1 必须激活可见的 B1 卡片，绝不能激活被折叠的 A1");
});

test("R2-P1-2: openPicker + openRecycleViewer and openSubmitGuide use LIFO Esc dispatch + host z-index stack", async (t) => {
    const dom = installDomGlobals(t, '<!doctype html><body><div id="root"></div></body>');
    dom.window.siyuan = {zIndex: 210};
    loadRealSpeedSwitchPlugin(t);
    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");

    const controller = mountSnippetStudio(dom.window.document.getElementById("root"), {
        i18n,
        store: {read: async () => [], dispose: () => {}},
        groups: {load: () => null, save: () => {}},
        recycle: {load: () => ({version: 1, entries: []}), save: () => {}},
    });
    await controller.ready;

    // 1. Store (openPicker(true)) -> Recycle Viewer -> Esc must close ONLY Recycle Viewer first
    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetStore).click();
    const storeOverlay = dom.window.document.querySelector(".sw-studio__picker");
    assert.ok(storeOverlay, "商店必须先打开");
    assert.ok(Number(storeOverlay.style.zIndex) > 210, "商店浮层必须占用宿主 zIndex 栈而不是固定层级");
    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetRecycle).click();
    const recycleOverlay = dom.window.document.querySelector(".sw-studio__recycle");
    assert.ok(recycleOverlay, "回收站必须打开");
    assert.ok(Number(recycleOverlay.style.zIndex) > Number(storeOverlay.style.zIndex), "后开回收站必须高于商店");

    dom.window.document.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true}));
    assert.equal(dom.window.document.querySelector(".sw-studio__recycle"), null, "首次 Esc 必须只关闭栈顶回收站");
    assert.ok(dom.window.document.querySelector(".sw-studio__picker"), "首次 Esc 后底层商店必须保持打开");

    // 2. Store -> Submit Guide -> Esc must close ONLY Submit Guide first
    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetSubmit).click();
    const submitOverlay = dom.window.document.body.querySelector(".sw-studio__dialog-overlay");
    assert.equal(dom.window.document.body.querySelectorAll(".sw-studio__dialog-overlay").length, 1, "投稿指南浮层必须打开");
    assert.ok(Number(submitOverlay.style.zIndex) > Number(storeOverlay.style.zIndex), "投稿指南必须高于底层商店");
    assert.ok(Number(dom.window.siyuan.zIndex) >= Number(submitOverlay.style.zIndex), "宿主 zIndex 必须同步推进，供后续原生确认框/菜单使用");
    dom.window.document.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true}));
    assert.equal(dom.window.document.body.querySelectorAll(".sw-studio__dialog-overlay").length, 0, "Esc 必须先关闭投稿指南");
    assert.ok(dom.window.document.querySelector(".sw-studio__picker"), "关闭投稿指南后底层商店必须保持打开");

    // 3. Next Esc closes Store
    dom.window.document.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true}));
    assert.equal(dom.window.document.querySelector(".sw-studio__picker"), null, "再次按 Esc 必须关闭商店");

    controller.dispose();
});

test("R2-P2-2: snippet studio overlay uses host z-index stack, no fixed 10001", () => {
    const studioCss = readSourceText(path.join(ROOT, "src", "styles", "_snippet-studio.scss"));
    assert.doesNotMatch(studioCss, /z-index:\s*10001\b/, "片段工坊浮层不得再写死 z-index: 10001");
    const studioUi = readSourceText(path.join(ROOT, "src", "snippet-studio-ui.js"));
    assert.match(studioUi, /nextOverlayZIndex/, "片段工坊浮层必须使用宿主 zIndex 分配器");
    assert.match(studioUi, /win\?\.siyuan/, "分配器必须读取 window.siyuan");
    assert.match(studioUi, /host\?\.zIndex/, "分配器必须读取宿主 zIndex");
    assert.match(studioUi, /applyOverlayLayer\(node\("div", "sw-studio__dialog-overlay"\)\)/, "投稿指南浮层必须走动态层级");
});

test("R2-P1-2b: studio Tier2 guard (workbench removed)", () => {
    const platformSurfaceHost = readSourceText(path.join(ROOT, "src", "runtime", "platform-surface-host.ts"));
    assert.match(platformSurfaceHost, /Promise\.all\(\[this\.loadSnippetStudioModule[\s\S]*?tier2Gate\]\)/, "openSnippetStudio 必须等待 Tier2 就绪后再挂载");
});

test("R2-P2-1: smart group tag in favorites dropdown is rendered via textContent without XSS", async (t) => {
    const dom = installDomGlobals(t, '<!doctype html><body><div id="panel"></div></body>');
    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = require("../src/i18n/zh-CN.json");
    plugin.fetchKernelJson = async () => ({code: 0, data: []});

    const panel = dom.window.document.getElementById("panel");
    const payload = '<img src=x onerror="window.__xss=1">';
    plugin.appendFavSmartGroup(panel, {name: "TestGroup", tag: payload}, () => {});

    const countEl = panel.querySelector(".sw__fav-count");
    assert.ok(countEl, "必须渲染 .sw__fav-count");
    assert.equal(countEl.querySelector("img"), null, "智能分组标签绝不能被解析为 HTML 节点");
    assert.equal(countEl.textContent, `#${payload}`, "智能分组标签必须纯文本安全显示");

    // Negative check: verify unescaped innerHTML injection would create an <img>
    const probe = dom.window.document.createElement("span");
    probe.innerHTML = `#${payload}`;
    assert.ok(probe.querySelector("img") !== null, "负向探针确认未转义 innerHTML 会产生 img 注入");
});
