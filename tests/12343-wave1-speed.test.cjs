"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");
const I18N = new Proxy({}, {get(target, prop) { if (typeof prop !== "string") return undefined; return target[prop] ?? prop; }});
const openedTabs = [];
class MenuStub { addItem() {} addSeparator() {} open() {} close() {} }
const siyuanStub = {
    Plugin: class {}, Dialog: class {}, Menu: MenuStub, showMessage() {}, confirm() {},
    fetchSyncPost: async () => ({code: 0, data: {}}), getAllTabs: () => [], getActiveTab: () => undefined,
    openTab: async (options) => { openedTabs.push(options); }, getFrontend: () => "desktop",
};
const originalLoad = Module._load;
Module._load = function (request) {
    if (request && String(request).endsWith(".scss")) return {};
    if (request === "siyuan") return siyuanStub;
    return originalLoad.apply(this, arguments);
};
let dom = new JSDOM("<!doctype html><body></body>", {url: "http://localhost/"});
function mountDom(html, width = 1440) {
    dom.window.close();
    dom = new JSDOM(`<!doctype html><body>${html}</body>`, {url: "http://localhost/"});
    dom.window.innerWidth = width;
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.Element = dom.window.Element;
    global.Node = dom.window.Node;
    global.CustomEvent = dom.window.CustomEvent;
    global.getComputedStyle = dom.window.getComputedStyle;
    global.PointerEvent = dom.window.MouseEvent;
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
    global.cancelAnimationFrame = (id) => clearTimeout(id);
    global.MutationObserver = undefined;
    return dom.window.document;
}
mountDom("");
test.after(() => { Module._load = originalLoad; dom.window.close(); });

test("W1-SPEED-01: 窄窗同步收缩左树防挤压，宽窗保持既有宽度", () => {
    const layout = require(path.join(ROOT, "src/settings-model.js"));
    const wide = layout.fitSwitcherLayoutWidths({leftWidth: 245, previewWidth: 403}, 1440);
    assert.equal(wide.previewRail, false);
    assert.equal(wide.leftWidth, 245);
    assert.equal(wide.previewWidth, 403);
    const rail = layout.fitSwitcherLayoutWidths({leftWidth: 300, previewWidth: 520}, 1100);
    assert.equal(rail.previewRail, true);
    assert.equal(rail.previewWidth, 40);
    assert.equal(rail.leftWidth, 300);
    const narrow = layout.fitSwitcherLayoutWidths({leftWidth: 360, previewWidth: 520}, 640);
    assert.equal(narrow.previewRail, true);
    assert.equal(narrow.previewWidth, 40);
    assert.ok(narrow.leftWidth < 360, "窄窗应同步收缩左树");
    assert.ok(640 - narrow.leftWidth - narrow.previewWidth >= 420, "中栏保底 420px 不应被左右栏挤压");
});

test("W1-SPEED-02: 搜索词 Unicode NFKC 归一化（全角/连字折叠）", () => {
    const model = require(path.join(ROOT, "src/search-model.js"));
    assert.equal(model.normalizeSearchQuery("  ＡＢＣ　１２３ ﬁ  "), "ABC 123 fi");
    assert.equal(model.normalizeSearchQuery("ﬁle\tＴＥＳＴ"), "file TEST");
    const parsed = model.parseSearchQuery("ＡＢＣ");
    assert.equal(model.formatCleanQuery(parsed), "abc");
});

test("W1-SPEED-03: 预览查找支持跨行内标签匹配并可完整复原", () => {
    const findModule = require(path.join(ROOT, "src/doc-preview-find.js"));
    const doc = mountDom('<div id="body"><p>请<strong>在下方</strong><em>插入</em>内容</p></div>');
    const root = doc.getElementById("body");
    const before = root.innerHTML;
    const total = findModule.applyPreviewFind(root, "在下方插入");
    assert.equal(total, 1, "跨行内标签应算一处命中");
    assert.ok(root.querySelectorAll("mark.sw__doc-preview-hit").length >= 2, "跨标签命中应在各文本节点内分别标记");
    assert.equal(root.textContent, "请在下方插入内容", "可见文本不得改变");
    findModule.clearPreviewFind(root);
    assert.equal(root.querySelectorAll("mark.sw__doc-preview-hit").length, 0);
    assert.equal(root.innerHTML, before, "清除后 innerHTML 必须逐字节复原");
});

test("W1-SPEED-04: 分隔条 pointercancel 与 0 位移不写宽", () => {
    const doc = mountDom(`<div class="b3-dialog"><div class="speed-switch"><div class="sw__main"><div class="sw__dock"></div><div class="sw__splitter sw__splitter--left" role="separator" tabindex="0"></div><div class="sw__scroll"><div class="sw__doc-results sw--with-preview"></div></div></div></div></div>`, 1440);
    const {mountSwitcherLayout, disposeSwitcherLayout} = require(path.join(ROOT, "src/runtime/switcher-dialog.ts"));
    const state = {switcherLayout: {leftWidth: 0, previewWidth: 0}};
    const host = {i18n: {}, getSettings: () => state, updateSettings: (patch) => { Object.assign(state, patch); }};
    const element = doc.querySelector(".b3-dialog");
    const root = doc.querySelector(".speed-switch");
    const left = doc.querySelector(".sw__splitter--left");
    mountSwitcherLayout(host, {element});
    const before = JSON.stringify(state.switcherLayout);
    // 0 位移 pointerup：不写宽
    left.dispatchEvent(new dom.window.MouseEvent("pointerdown", {button: 0, clientX: 245, clientY: 200, bubbles: true, cancelable: true}));
    left.dispatchEvent(new dom.window.MouseEvent("pointerup", {button: 0, clientX: 245, clientY: 200, bubbles: true, cancelable: true}));
    assert.equal(JSON.stringify(state.switcherLayout), before, "0 位移 pointerup 不应持久化宽度");
    // 拖动中途 pointercancel：不写宽且清理 resizing
    left.dispatchEvent(new dom.window.MouseEvent("pointerdown", {button: 0, clientX: 245, clientY: 200, bubbles: true, cancelable: true}));
    left.dispatchEvent(new dom.window.MouseEvent("pointermove", {button: 0, clientX: 500, clientY: 200, bubbles: true, cancelable: true}));
    root.classList.add("sw--resizing");
    left.dispatchEvent(new dom.window.MouseEvent("pointercancel", {button: 0, clientX: 0, clientY: 0, bubbles: true, cancelable: true}));
    assert.equal(JSON.stringify(state.switcherLayout), before, "pointercancel 不应把宽度写成 0 或 event.clientX 推导值");
    assert.equal(root.classList.contains("sw--resizing"), false, "pointercancel 后应清理 resizing 状态");
    disposeSwitcherLayout(element);
});

function makeNavHost(overrides = {}) {
    const calls = {palette: [], openTab: [], close: 0};
    const host = Object.assign({
        docSearchState: require(path.join(ROOT, "src/doc-search-state.ts")).createDocSearchState(),
        i18n: I18N, app: {}, isMobile: false,
        fetchKernelJson: async () => null, loadNotebooks: async () => [], loadNotebooksDetailed: async () => ({notebooks: [], failed: false}),
        escapeAttr: (t) => String(t), applySearch: () => {}, filterCards: () => 0,
        isSemanticSearchAvailable: () => false, getMobileTabs: () => [], getActiveTab: () => undefined,
        rootIdOf: (tab) => tab?.rootId || null, titleOf: () => "", mobileOpenDoc: async () => false,
        lastPickedByQuery: new Map(), getSavedSearches: () => [], saveCurrentSearch: () => {}, updateSavedSearch: () => false,
        updateSettings: () => {}, applySavedSearch: () => {}, reuseOpenTabsEnabled: () => true,
        activateTabForReuse: () => false, openActionPaletteForDoc: () => {},
        requestKernelJsonOutcome: async () => ({ok: false, error: {kind: "blocked"}}),
        getSettings: () => ({reuseOpenTabs: false, pinyinMatch: true}),
        scrollIntoView: () => {}, focusCard: () => {}, cardTabs: new Map(), cardMenuHandlers: new Map(),
        executePaletteAction: (id, tab, card) => calls.palette.push({id, tab, card}),
        bridge: {openTab: async (opts) => { calls.openTab.push(opts); }},
        saveDataDebounced: () => {}, recordOpenHistory: async () => {}, getMru: () => [],
        _calls: calls,
    }, overrides);
    return host;
}

test("W1-SPEED-05: 卡片/文档行 Shift+Enter 优先复用已有页签（R-雷切-02），Ctrl/Cmd+Enter 保持右侧分屏；树行方向键对称", async () => {
    const {SwitcherKeyboardNavRuntime} = require(path.join(ROOT, "src/runtime/switcher-keyboard-nav.ts"));
    const {renderDocResults} = require(path.join(ROOT, "src/doc-search-ui.ts"));
    const DOC_A = "20260101000000-aaaa0001";
    const DOC_B = "20260101000000-bbbb0001";
    const DOC_C = "20260101000000-cccc0001";
    const docItem = (id, title) => ({id, rootId: id, title, path: `/notebook/${id}.sy`, box: "20260101000000-notebook", name: `${title}.sy`, hPath: `/${title}`});
    const doc = mountDom(`<div class="speed-switch"><input class="sw__search" /><div id="scroll"><div class="sw__group"><div class="sw__card sw__active" data-tab-id="tab-1" tabindex="0"><span class="sw__title">Tab one</span></div></div></div></div>`);
    const scroll = doc.getElementById("scroll");
    const card = scroll.querySelector(".sw__card");
    const runtime = new SwitcherKeyboardNavRuntime();
    const host = makeNavHost();
    Object.assign(runtime, host);
    runtime.cardTabs.set(card, {id: "tab-1", rootId: DOC_A, title: "Tab one"});
    runtime.bindKeydown(scroll, () => { host._calls.close++; });

    // 卡片 Shift+Enter：已有页签时复用聚焦不新建（R-雷切-02）；未打开时再新建
    openedTabs.length = 0;
    let cardReused = 0;
    runtime.activateTabForReuse = (rootId, onClose) => {
        if (rootId === DOC_A) {
            cardReused++;
            if (typeof onClose === "function") onClose();
            return true;
        }
        return false;
    };
    card.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", shiftKey: true, bubbles: true, cancelable: true}));
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(cardReused, 1, "Shift+Enter 命中已有页签时应复用聚焦");
    assert.equal(openedTabs.length, 0, "Shift+Enter 命中已有页签时不得重复调用 openTab");
    runtime.activateTabForReuse = () => false;
    card.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", shiftKey: true, bubbles: true, cancelable: true}));
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(openedTabs.length, 1, "Shift+Enter 未打开页签时应触发 openTab");
    assert.equal(openedTabs[0].doc.id, DOC_A);
    assert.equal(openedTabs[0].position, undefined, "Shift+Enter 新页签不应带分屏 position");

    // 卡片 Ctrl+Enter：右侧分屏动作
    card.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", ctrlKey: true, bubbles: true, cancelable: true}));
    assert.equal(host._calls.palette.length, 1);
    assert.equal(host._calls.palette[0].id, "open-right");

    // 文档结果行：方向键对称（Right/Down 前进，Left/Up 后退）；Ctrl+Enter 右侧分屏；Shift+Enter 新页签
    const scroll2 = mountDom(`<div class="speed-switch"><input class="sw__search" /><div id="scroll"></div></div>`).getElementById("scroll");
    const runtime2 = new SwitcherKeyboardNavRuntime();
    const host2 = makeNavHost();
    Object.assign(runtime2, host2);
    renderDocResults.call(runtime2, scroll2, [docItem(DOC_A, "doc-a"), docItem(DOC_B, "doc-b"), docItem(DOC_C, "doc-c")], () => {});
    const scrollEl2 = scroll2;
    runtime2.bindKeydown(scrollEl2, () => { host2._calls.close++; });
    const items = Array.from(scrollEl2.querySelectorAll(".sw__doc-item"));
    assert.equal(items.length, 3);
    items[0].focus();
    items[0].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true}));
    assert.equal(document.activeElement, items[1], "ArrowRight 应前进到下一结果行");
    items[1].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true}));
    assert.equal(document.activeElement, items[2], "ArrowDown 应前进到下一结果行");
    items[2].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true, cancelable: true}));
    assert.equal(document.activeElement, items[1], "ArrowLeft 应后退到上一结果行");
    items[1].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowUp", bubbles: true, cancelable: true}));
    assert.equal(document.activeElement, items[0], "ArrowUp 应后退到上一结果行");

    openedTabs.length = 0;
    const ctrlEvt = new dom.window.KeyboardEvent("keydown", {key: "Enter", ctrlKey: true, bubbles: true, cancelable: true});
    items[0].dispatchEvent(ctrlEvt);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(ctrlEvt.defaultPrevented, true, "Ctrl+Enter 应由键盘导航接管");
    assert.equal(openedTabs.length, 1, "Ctrl+Enter 应调用 openTab");
    assert.equal(openedTabs[0].position, "right", "Ctrl+Enter 应右侧分屏");

    openedTabs.length = 0;
    items[0].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", ctrlKey: false, metaKey: true, bubbles: true, cancelable: true}));
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(openedTabs.length, 1);
    assert.equal(openedTabs[0].position, "right", "Cmd+Enter 同样右侧分屏");

    openedTabs.length = 0;
    let docReused = 0;
    runtime2.reuseOpenTabsEnabled = () => false; // 默认关闭 reuseOpenTabs 时 Shift+Enter 也必须去重
    runtime2.activateTabForReuse = (rootId) => {
        if (rootId === DOC_A) { docReused++; return true; }
        return false;
    };
    items[0].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", shiftKey: true, bubbles: true, cancelable: true}));
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(docReused, 1, "文档结果行 Shift+Enter 命中已有页签时应复用聚焦（R-雷切-02）");
    assert.equal(openedTabs.length, 0, "文档结果行 Shift+Enter 不得重复开页签");
    runtime2.activateTabForReuse = () => false;
    items[0].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", shiftKey: true, bubbles: true, cancelable: true}));
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(openedTabs.length, 1, "文档结果行 Shift+Enter 未打开时应调用 openTab 新页签");
    assert.equal(openedTabs[0].position, undefined, "Shift+Enter 不应带分屏 position");
});