// 罗盘全域搜索接力入口（entry: "compass-search"）真实行为回归：
// - 桌面 switcher-dialog：带当前词直接进入首屏 applySearch，覆盖旧场景 query；
// - 移动 mobile-switcher-ui：带当前词写入 searchInput 并 applySearch，尊重 focusSearch 策略；
// - command / ~query / 普通打开不回归；平台入口白名单保留 compass-search。
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const ts = require("typescript");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");
const desktopSource = readSourceText(path.join(ROOT, "src/runtime/switcher-dialog.ts"));
const mobileSource = readSourceText(path.join(ROOT, "src/mobile-switcher-ui.ts"));

function loadDesktopRuntime() {
    const file = ts.createSourceFile("switcher-dialog.ts", desktopSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const cls = file.statements.find((node) => ts.isClassDeclaration(node) && node.name?.text === "SwitcherDialogRuntime");
    assert.ok(cls, "SwitcherDialogRuntime class must exist");
    const methods = new Map();
    for (const member of cls.members) {
        if (ts.isMethodDeclaration(member) && member.name && ts.isIdentifier(member.name)) {
            methods.set(member.name.text, member.getText(file));
        }
    }
    for (const name of ["assembleSwitcherParts", "bindSwitcherListArea"]) {
        assert.ok(methods.has(name), `production method ${name} must exist`);
    }
    const compiled = ts.transpileModule(
        `class Host {\n${methods.get("assembleSwitcherParts")}\n${methods.get("bindSwitcherListArea")}\n}`,
        {compilerOptions: {target: ts.ScriptTarget.ES2020}},
    ).outputText;
    return new Function(
        "window", "document", "bindDocSearchFilter", "hasDocSearchFilter",
        "requestAnimationFrame", "cancelAnimationFrame", "queueMicrotask", "disposeDocSearchSession",
        `${compiled}\nreturn Host;`,
    );
}

function runDesktop(context, {focusSearch = true, scene = null, settings = {sortBy: "mru"}} = {}) {
    const dom = new JSDOM("<!doctype html><body></body>", {pretendToBeVisual: true});
    const document = dom.window.document;
    const root = document.createElement("div");
    root.innerHTML = `<div class="sw__search-wrap"><input class="sw__search" type="text"></div>
        <select class="sw__sort"><option value="mru">mru</option><option value="updatedDesc">updatedDesc</option></select>
        <div class="sw__scroll"></div><div class="sw__body"></div>
        <div class="sw__quick-actions"></div><div class="sw__quick-rail"></div>
        <div class="sw__mode-chips-bar"></div><div class="sw__history-dd"></div><div class="sw__fav-dd"></div><div class="sw__back-top"></div>`;
    document.body.appendChild(root);
    const dialog = {element: root, destroy() { root.remove(); }};
    const calls = {applySearch: [], renderList: 0, renderWorkbench: 0};
    const Host = loadDesktopRuntime()(
        dom.window, document,
        () => () => {},
        () => false,
        (cb) => setTimeout(cb, 0),
        (id) => clearTimeout(id),
        queueMicrotask,
        () => {},
    );
    const runtime = new Host();
    Object.assign(runtime, {
        isMobile: false,
        docSearchState: {filters: new Map(), parsedQueries: new Map()},
        switcherScene: scene,
        prepareSwitcherChrome() {},
        renderDockList() {},
        pruneThumbCache() {},
        getSettings: () => settings,
        renderList() { calls.renderList += 1; },
        applySearch(scroll, input, _close) { calls.applySearch.push({scroll, value: input.value}); },
        renderWorkbench() { calls.renderWorkbench += 1; },
        syncSwitcherDocTree() {},
        renderQuickActions() {},
        registerSwitcherRefresh: () => () => {},
        collectDirtyIconRoots() {},
        flushDirtyIconRoots() {},
        setupSearchModeChips: () => () => {},
        setupOpenHistoryDropdown: () => () => {},
        bindSwitcherFullscreenToggle() {},
        bindSwitcherToolbarActions: () => () => {},
        setupFavDropdown: () => () => {},
        mountSwitcherDocTree() {},
        bindKeydown() {},
        loadUpdatedMap: async () => ({}),
        bindSearchInputComposition: () => () => {},
        bindSwitcherBackTop: () => () => {},
    });
    const release = {fn: () => {}};
    runtime.assembleSwitcherParts(dialog, settings, false, [], undefined, release, focusSearch, "switcher", context);
    const input = root.querySelector(".sw__search");
    const scroll = root.querySelector(".sw__scroll");
    return {dom, root, input, scroll, calls, runtime, release};
}

test("desktop compass-search carries current keyword into searchInput + first-paint applySearch, overriding stale scene", () => {
    const run = runDesktop(
        {entry: "compass-search", query: "测试词"},
        {focusSearch: true, scene: {query: "旧场景词", filters: {stale: true}, scrollTop: 20}},
    );
    try {
        assert.equal(run.input.value, "测试词", "开关后 searchInput 必须直接带当前词");
        assert.ok(run.calls.applySearch.length >= 1, "非空 query 必须进入首屏 applySearch");
        assert.equal(run.calls.applySearch.at(-1).value, "测试词", "applySearch 读取到的必须是当前词");
        assert.equal(run.calls.applySearch.at(-1).scroll, run.scroll);
        assert.equal(run.runtime.docSearchState.filters.size, 0, "compass-search 不沿用旧场景筛选");
        assert.equal(run.dom.window.document.activeElement, run.input, "focusSearch=true 时保持聚焦搜索框");
    } finally {
        run.release.fn();
        run.dom.window.close();
    }
});

test("desktop entry behaviors remain: command / ~query / ordinary open", () => {
    {
        const run = runDesktop({entry: "command"}, {focusSearch: true});
        try {
            assert.equal(run.input.value, "> ");
            assert.ok(run.calls.applySearch.length >= 1);
            assert.equal(run.calls.applySearch.at(-1).value, "> ");
        } finally { run.release.fn(); run.dom.window.close(); }
    }
    {
        const run = runDesktop({entry: "back", query: "~层级词", objectId: "doc-anchor-1"}, {focusSearch: false});
        try {
            assert.equal(run.input.value, "~层级词");
            assert.equal(run.scroll.dataset.swHierarchyAnchorId, "doc-anchor-1");
            assert.equal(run.calls.applySearch.at(-1).value, "~层级词");
        } finally { run.release.fn(); run.dom.window.close(); }
    }
    {
        const run = runDesktop(null, {focusSearch: false});
        try {
            assert.equal(run.input.value, "");
            assert.equal(run.calls.applySearch.length, 0);
            assert.ok(run.calls.renderList >= 1);
        } finally { run.release.fn(); run.dom.window.close(); }
    }
});

function loadMobileApi() {
    const ast = ts.createSourceFile("mobile-switcher-ui.ts", mobileSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const names = new Set(["bindMobileSwitcherToolbarActions", "openMobileSwitcherDialog", "openMobileGroupActions", "registerMobileSheetCloser", "closeAllMobileSheets"]);
    const functions = ast.statements.filter((node) => ts.isFunctionDeclaration(node) && names.has(node.name?.text));
    assert.equal(functions.length, names.size, "mobile fixture must execute production functions");
    const sheetClosersState = ast.statements.find((node) => ts.isVariableStatement(node)
        && node.declarationList.declarations.some((decl) => decl.name.getText(ast) === "activeGroupSheetClosers"));
    assert.ok(sheetClosersState, "activeGroupSheetClosers must exist");
    const compiled = ts.transpileModule(
        `${sheetClosersState.getText(ast)}\n${functions.map((node) => node.getText(ast).replace(/^export\s+/, "")).join("\n")}`,
        {compilerOptions: {target: ts.ScriptTarget.ES2020}},
    ).outputText;
    return new Function(
        "document", "window", "HTMLElement", "Event", "bindDocSearchFilter",
        "requestAnimationFrame", "cancelAnimationFrame", "disposeDocSearchSession", "hasDocSearchFilter",
        "FAB_HIDE_DELAY_MS", "MESSAGE_DEFAULT_MS", "logger", "showMessage", "getComputedStyle",
        `${compiled}\nreturn {bindMobileSwitcherToolbarActions, openMobileSwitcherDialog, openMobileGroupActions};`,
    );
}

function runMobile(context, {focusSearch = true} = {}) {
    const dom = new JSDOM("<!doctype html><body></body>");
    const document = dom.window.document;
    const root = document.createElement("div");
    root.innerHTML = `<div class="b3-dialog__container"><div class="b3-dialog__body"><div class="sw__mobile">
        <div class="sw__mobile-toolbar"><input class="sw__search"><button class="sw__sort-btn">Sort</button>
        <select class="sw__sort"><option value="mru">MRU</option><option value="titleAsc">A-Z</option></select>
        <button class="sw__mobile-fav-btn">Fav</button><button class="sw__mobile-doc-tree-btn">Tree</button></div>
        <div class="sw__mode-chips-bar"></div><div class="sw__scroll"></div>
        <div class="sw__quick-actions"></div><div class="sw__history-dd"></div></div></div></div>`;
    document.body.appendChild(root);
    const frames = [];
    const settings = {groupBy: "favorites", sortBy: "titleAsc"};
    const calls = {applySearch: [], rendered: 0};
    let release = () => {};
    const dialog = {element: root, destroy: () => {release(); root.remove();}};
    const host = {
        i18n: {sortBy: "Sort"},
        isMobile: true,
        getSettings: () => settings,
        updateSettings() {},
        applySearch(scroll, input, _close) { calls.applySearch.push({scroll, value: input.value}); },
        bindSearchInputComposition() {},
        scheduleAnimationFrame(cb) { frames.push(cb); return frames.length; },
        getMobileActiveTabId: () => undefined,
        createMobileSwitcherDialog: (holder) => {release = () => holder.fn(); return dialog;},
        suspendFABForDialog: () => () => {},
        pruneThumbCache() {},
        registerSwitcherRefresh: () => () => {},
        renderMobileSwitcherList: () => ({renderMobileList: () => {calls.rendered += 1;}}),
        setupSearchModeChips: () => () => {},
        setupOpenHistoryDropdown: () => () => {},
        renderQuickActions() {},
        mobileSwitcherDialog: null,
        escapeAttr: (text) => String(text || "").replace(/"/g, "&quot;"),
        openGroupTabs: async () => 1,
        closeGroupTabs: async () => 1,
        showMobileFavSheet() {},
        showMobileDocTreeSheet() {},
    };
    const api = loadMobileApi()(
        document, dom.window, dom.window.HTMLElement, dom.window.Event,
        () => () => {},
        (cb) => { frames.push(cb); return frames.length; },
        () => {},
        () => {},
        () => false,
        200, 5000, {warn() {}}, () => {},
        dom.window.getComputedStyle,
    );
    api.openMobileSwitcherDialog.call(host, [], focusSearch, "switcher", context);
    return {dom, root, dialog, calls, input: root.querySelector(".sw__search"), frames};
}

test("mobile compass-search writes keyword into searchInput and applies search, honoring focusSearch", () => {
    {
        const run = runMobile({entry: "compass-search", query: "移动词"}, {focusSearch: true});
        try {
            assert.equal(run.input.value, "移动词");
            assert.ok(run.calls.applySearch.length >= 1, "移动 compass-search 必须 applySearch");
            assert.equal(run.calls.applySearch.at(-1).value, "移动词");
            assert.equal(run.dom.window.document.activeElement, run.input, "显式 focusSearch=true 时聚焦搜索框");
        } finally { run.dialog.destroy(); run.dom.window.close(); }
    }
    {
        const run = runMobile({entry: "compass-search", query: "移动词2"}, {focusSearch: false});
        try {
            assert.equal(run.input.value, "移动词2");
            assert.equal(run.calls.applySearch.at(-1).value, "移动词2");
            assert.notEqual(run.dom.window.document.activeElement, run.input, "ordinary focus policy: focusSearch=false 不主动弹键盘聚焦");
        } finally { run.dialog.destroy(); run.dom.window.close(); }
    }
});

test("mobile entry behaviors remain: command / ordinary open", () => {
    {
        const run = runMobile({entry: "command"}, {focusSearch: false});
        try {
            assert.equal(run.input.value, "> ");
            assert.ok(run.calls.applySearch.length >= 1);
            assert.equal(run.calls.applySearch.at(-1).value, "> ");
            assert.notEqual(run.dom.window.document.activeElement, run.input, "command 入口显式 focusSearch=false 时尊重不聚焦");
        } finally { run.dialog.destroy(); run.dom.window.close(); }
    }
    {
        const run = runMobile({entry: "command"}, {focusSearch: true});
        try {
            assert.equal(run.input.value, "> ");
            assert.ok(run.calls.applySearch.length >= 1);
            assert.equal(run.dom.window.document.activeElement, run.input, "command 入口显式 focusSearch=true 时聚焦搜索框");
        } finally { run.dialog.destroy(); run.dom.window.close(); }
    }
    {
        const run = runMobile(null, {focusSearch: false});
        try {
            assert.equal(run.input.value, "");
            assert.equal(run.calls.applySearch.length, 0);
            assert.notEqual(run.dom.window.document.activeElement, run.input);
        } finally { run.dialog.destroy(); run.dom.window.close(); }
    }
});

test("platform surface context whitelist preserves compass-search entry", () => {
    const {normalizeSurfaceContext, PLATFORM_SURFACE_ENTRIES} = require("../src/platform-surface-model.js");
    assert.ok(PLATFORM_SURFACE_ENTRIES.includes("compass-search"), "compass-search 必须在入口白名单");
    const ctx = normalizeSurfaceContext({entry: "compass-search", query: "  全库词  "});
    assert.equal(ctx.entry, "compass-search");
    assert.equal(ctx.query, "全库词");
});
