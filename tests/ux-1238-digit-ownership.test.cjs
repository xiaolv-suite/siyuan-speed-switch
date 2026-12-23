// UX-1238 P0 SS-UX-01/SS-P0-1：搜索态数字直达只能归属一套可见角标。
// 复现：页签卡与全库文档结果同时存在时，旧实现两套都写 data-sw-digit，按 1 实际打开文档而非角标所在卡片。
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const I18N = new Proxy({}, {get(target, prop) { if (typeof prop !== "string") return undefined; return target[prop] ?? prop; }});
class MenuStub { constructor() { this.items = []; } addItem(i) { this.items.push(i); } addSeparator() {} open() {} close() {} }
const originalLoad = Module._load;
Module._load = function (request) {
    if (request && String(request).endsWith(".scss")) return {};
    if (request === "siyuan") {
        return {
            Plugin: class {}, Dialog: class {}, Menu: MenuStub, showMessage: () => {},
            getAllTabs: () => [], getActiveTab: () => undefined, openTab: async () => {},
            getFrontend: () => "desktop",
        };
    }
    return originalLoad.apply(this, arguments);
};
let dom = new JSDOM("<!doctype html><body></body>", {url: "http://localhost/"});
function mount() {
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.Element = dom.window.Element;
    global.Node = dom.window.Node;
    global.CustomEvent = dom.window.CustomEvent;
    global.getComputedStyle = dom.window.getComputedStyle;
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
}
mount();
const {renderDocResults} = require("../src/doc-search-ui.ts");
const {SwitcherKeyboardNavRuntime} = require("../src/runtime/switcher-keyboard-nav.ts");
const {SwitcherCardsRuntime} = require("../src/runtime/switcher-cards.ts");
const {createDocSearchState} = require("../src/doc-search-state.ts");

const DOC_A = "20260101000000-aaaa0001";
const DOC_B = "20260101000000-bbbb0001";
const doc = (id, title) => ({id, rootId: id, title, path: `/notebook/${id}.sy`, box: "20260101000000-notebook", name: `${title}.sy`, hPath: `/${title}`});
function makeHost(overrides = {}) {
    return Object.assign({
        docSearchState: createDocSearchState(), i18n: I18N, app: {}, isMobile: false,
        fetchKernelJson: async () => null, loadNotebooks: async () => [], loadNotebooksDetailed: async () => ({notebooks: [], failed: false}),
        escapeAttr: (t) => String(t), applySearch: () => {}, filterCards: () => 0,
        isSemanticSearchAvailable: () => false, getMobileTabs: () => [], getActiveTab: () => undefined,
        rootIdOf: () => null, titleOf: () => "", mobileOpenDoc: async () => false,
        lastPickedByQuery: new Map(), getSavedSearches: () => [], saveCurrentSearch: () => {}, updateSavedSearch: () => false,
        updateSettings: () => {}, applySavedSearch: () => {}, reuseOpenTabsEnabled: () => false,
        activateTabForReuse: () => false, openActionPaletteForDoc: () => {},
        requestKernelJsonOutcome: async () => ({ok: false, error: {kind: "blocked"}}),
        getSettings: () => ({reuseOpenTabs: false, pinyinMatch: true}),
    }, overrides);
}
function mountDom(withCard) {
    dom.window.close();
    const card = withCard ? '<div class="sw__group"><div class="sw__card sw__active" data-tab-id="tab-1"><span class="sw__title">Tab one</span></div></div>' : '';
    dom = new JSDOM(`<!doctype html><body><div class="speed-switch"><input class="sw__search" /><div id="scroll">${card}</div></div></body>`, {url: "http://localhost/"});
    mount();
    return dom.window.document.getElementById("scroll");
}
test.after(() => { Module._load = originalLoad; dom.window.close(); });

test("SS-P0-1 复现：搜索态页签卡与全库结果同时存在时只能有一套 1-9 角标，数字 1 不会打开全库文档", () => {
    const scroll = mountDom(true);
    scroll.dataset.swDocSearchQuery = "alpha";
    const runtime = new SwitcherKeyboardNavRuntime();
    Object.assign(runtime, makeHost());
    renderDocResults.call(runtime, scroll, [doc(DOC_A, "doc-a"), doc(DOC_B, "doc-b")], () => {});
    // 实际生产顺序：卡片渲染器写入卡片数字角标；它必须同时撤下文档结果上的同号角标。
    SwitcherCardsRuntime.prototype.updateDigitBadges.call({}, scroll);
    const card = scroll.querySelector(".sw__card");
    const docItems = Array.from(scroll.querySelectorAll(".sw__doc-item"));
    assert.equal(card.dataset.swDigit, "1", "可见页签卡应保留 1 号角标");
    assert.equal(docItems.filter((el) => el.dataset.swDigit).length, 0,
        "页签卡占用数字时文档结果不得再写 data-sw-digit，避免出现两套 1-9");
    const opened = [];
    const docHit = runtime.activateDocItemByDigit(scroll, "1", () => {});
    assert.equal(docHit, false, "文档结果无角标时数字 1 回退给页签卡，不得抢占打开全库文档");
    // 正向对照：没有可见页签卡时，文档结果独占 1-9 并可由数字直达。
    const scroll2 = mountDom(false);
    scroll2.dataset.swDocSearchQuery = "alpha";
    renderDocResults.call(runtime, scroll2, [doc(DOC_A, "doc-a"), doc(DOC_B, "doc-b")], () => {});
    const digits2 = Array.from(scroll2.querySelectorAll(".sw__doc-item")).map((el) => el.dataset.swDigit);
    assert.deepEqual(digits2, ["1", "2"], "无页签卡时文档结果应按顺序持有 1-9 角标");
    assert.equal(runtime.activateDocItemByDigit(scroll2, "1", () => {}), true, "无页签卡时数字 1 应直达首条文档结果");
});
