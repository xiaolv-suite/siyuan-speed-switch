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
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCancelRaf = globalThis.cancelAnimationFrame;

    const dom = new JSDOM(html, {url: "https://localhost"});
    globalThis.document = dom.window.document;
    globalThis.window = dom.window;
    globalThis.Element = dom.window.Element;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Event = dom.window.Event;
    globalThis.KeyboardEvent = dom.window.KeyboardEvent;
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

test("WAVE2-A1: dispose() cleans up recycle capture keydown listener and submitGuide body overlay", async (t) => {
    const dom = installDomGlobals(t, '<!doctype html><body><div id="root"></div></body>');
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

    // 1. Open Picker -> Recycle Viewer, then dispose studio externally without closing Recycle Viewer
    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetChoose).click();
    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetRecycle).click();
    assert.ok(dom.window.document.querySelector(".sw-studio__recycle"), "Recycle viewer must be mounted");

    controller.dispose();

    const escEvent = new dom.window.KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true});
    dom.window.document.dispatchEvent(escEvent);
    assert.equal(escEvent.defaultPrevented, false, "Studio dispose() must unbind recycle viewer capture keydown so Esc is never leaked");

    // 2. Re-mount, open Store -> Submit Guide (which mounts onto document.body), then dispose studio externally
    const controller2 = mountSnippetStudio(dom.window.document.getElementById("root"), {
        i18n,
        store: {read: async () => [], dispose: () => {}},
        groups: {load: () => null, save: () => {}},
    });
    await controller2.ready;

    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetStore).click();
    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetSubmit).click();
    assert.equal(dom.window.document.body.querySelectorAll(".sw-studio__dialog-overlay").length, 1, "Submit guide overlay must be attached to body");

    controller2.dispose();
    assert.equal(dom.window.document.body.querySelectorAll(".sw-studio__dialog-overlay").length, 0, "Studio dispose() must remove orphan submitGuide overlay from document.body");
});

test("WAVE2-A2: sidebar favorite dropdown with tag smart groups survives SQL resolution without self-destructing", async (t) => {
    const dom = installDomGlobals(t, '<!doctype html><body><div id="sidebar"></div></body>');
    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = require("../src/i18n/zh-CN.json");

    let resolveSql;
    const sqlPromise = new Promise((resolve) => { resolveSql = resolve; });

    plugin.getSettings = () => ({
        sortBy: "mru",
        groupBy: "none",
        sidebarLayout: "enlarge",
        favoriteSmartGroups: [{name: "AI笔记", tag: "ai"}],
        favoriteGroupNames: [],
        quickActions: [],
        moduleVisibility: {switcher: true, workbench: true, studio: true},
    });
    plugin.getFavorites = () => [{key: "20261127000002-favdoc1", rootId: "20261127000002-favdoc1", title: "常用文档", group: ""}];
    plugin.getFavoriteGroupNames = () => [];
    plugin.fetchKernelJson = () => sqlPromise;
    plugin.bridge = {
        getAllTabs: () => [],
        getActiveTab: () => undefined,
        openTab: async () => {},
        closeTab: async () => {},
        fetchKernelJson: async () => ({code: 0, data: []}),
        showNotice: () => {},
    };

    const sidebarEl = dom.window.document.getElementById("sidebar");
    let refreshCount = 0;
    const origRefresh = plugin.refreshSidebar.bind(plugin);
    plugin.refreshSidebar = () => {
        refreshCount += 1;
        return origRefresh();
    };

    plugin.renderSidebarPanel(sidebarEl);
    const initialRefreshCount = refreshCount;

    const favTrigger = sidebarEl.querySelector(".sw__fav-trigger");
    const favPanelBefore = sidebarEl.querySelector(".sw__fav-panel");
    assert.ok(favTrigger && favPanelBefore, "Sidebar must render favorite trigger and panel");

    favTrigger.click();
    assert.equal(favPanelBefore.classList.contains("fn__none"), false, "Clicking favorite trigger must open panel");

    resolveSql({
        code: 0,
        data: [{id: "20261127000001-aabbcc1", content: "AI 架构笔记", updated: "20261127090000"}],
    });
    await new Promise((r) => setTimeout(r, 20));

    const favPanelAfter = sidebarEl.querySelector(".sw__fav-panel");
    assert.ok(favPanelAfter && favPanelAfter.isConnected, "Favorite panel must stay mounted in DOM after smart group SQL resolves");
    assert.equal(favPanelAfter.classList.contains("fn__none"), false, "Favorite panel must remain open after smart group SQL resolves");
    assert.equal(refreshCount, initialRefreshCount, "Opening smart group dropdown must NOT trigger full sidebar innerHTML rebuild");
    assert.ok(favPanelAfter.textContent.includes("AI 架构笔记"), "Smart group item must render inside the open dropdown");
});

test("WAVE2-B1/B2/B3: UI polish, token scoping, dark contrast, and confirm Dialog contracts", () => {
    const shellScss = readSourceText(path.join(ROOT, "src", "styles", "_platform-shell.scss"));
    const tokensScss = readSourceText(path.join(ROOT, "src", "styles", "_00-tokens.scss"));
    const skinsScss = readSourceText(path.join(ROOT, "src", "styles", "_10-skins.scss"));
    const polishScss = readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss"));
    const r54Scss = readSourceText(path.join(ROOT, "src", "styles", "_12-r54-surface-adapter.scss"));
    const studioScss = readSourceText(path.join(ROOT, "src", "styles", "_snippet-studio.scss"));
    const studioJs = readSourceFile("src/snippet-studio-ui.js");

    // B1: mobile resets margin-right: 0 and desktop 140px is scoped to frameless avoidance
    assert.match(shellScss, /@media\s*\(max-width:\s*560px\)[\s\S]*?\.sw-platform-header__actions\s*\{\s*margin-right:\s*0;\s*\}/);
    assert.match(shellScss, /\.sw-dialog--frameless-avoidance[\s\S]*?\.sw-platform-header__actions\s*\{\s*margin-right:\s*140px;\s*\}/);

    // B2: .sw-platform-dialog in tokens & skins; dark contrast uses --b3-theme-on-primary; apple/paper gated to light mode
    assert.match(tokensScss, /\.sw-platform-dialog,[\s\S]*?--b3-theme-on-primary:/);
    assert.match(tokensScss, /\[data-theme-mode="dark"\][\s\S]*?\.sw-platform-dialog[\s\S]*?--sw-color-on-accent:\s*var\(--b3-theme-on-primary,\s*#0f1722\)/);
    assert.match(skinsScss, /@mixin sw-skin-root-vars[\s\S]*?\.sw-platform-dialog/);
    assert.match(skinsScss, /html:not\(\[data-theme-mode="dark"\]\)[\s\S]*?body\[data-sw-skin="apple"\]/);
    assert.match(skinsScss, /html:not\(\[data-theme-mode="dark"\]\)[\s\S]*?body\[data-sw-skin="paper"\]/);
    assert.match(studioScss, /&__category-pill[\s\S]*?&\.is-active\s*\{[^}]*color:\s*var\(--b3-theme-on-primary/s);

    // B3: confirmStudioDialog replaces win.confirm
    assert.match(r54Scss, /\.sw-settings\s*\{[\s\S]*?\.sw-settings__tabs\s*\{[\s\S]*?max-width:\s*100%\s*!important;[\s\S]*?overflow-x:\s*auto\s*!important;/s);
    assert.match(shellScss, /\.sw-platform-seg__item\s*\{[^}]*border:\s*1px solid/s);
    assert.doesNotMatch(studioJs, /function deleteSnippetGroup\(group\)\s*\{\s*if\s*\([^)]*win\.confirm/);

    // Negative gate verification (fail when violation injected)
    assert.throws(() => {
        const broken = studioJs.replace("async function deleteSnippetGroup", "function deleteSnippetGroup(group) { if (win.confirm('x')) return; } //");
        assert.doesNotMatch(broken, /function deleteSnippetGroup\(group\)\s*\{\s*if\s*\([^)]*win\.confirm/);
    }, /ERR_ASSERTION/);
});
