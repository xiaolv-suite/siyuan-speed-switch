// LQ1（doc#168 v5）文档检索一致性行为锁：
// ①乱序回包——旧搜索最后返回时不得覆盖当前查询的结果、角标与计数；
// ②数字直达——1-9 必须命中带同一角标的结果行（统一分区/片段分区也占用 .sw__doc-grid）；
// ③移动打开失败——保留检索面、查询与选中项，原地重试有效；
// ④换词——旧查询的预览正文与在途预览回包不得留到新结果旁。
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const I18N = new Proxy({}, {
    get(target, prop) {
        if (typeof prop !== "string") return undefined;
        return target[prop] ?? prop;
    },
});
class MenuStub {
    constructor() { this.items = []; }
    addItem(item) { this.items.push(item); }
    addSeparator() { this.items.push({type: "separator"}); }
    open() {}
    close() {}
}

// doc-search-ui / switcher-keyboard-nav 在模块求值期 import "siyuan"，测试环境用最小桩替代。
const originalLoad = Module._load;
Module._load = function (request) {
    if (request && String(request).endsWith(".scss")) return {};
    if (request === "siyuan") {
        return {
            Plugin: class {},
            Dialog: class {},
            Menu: MenuStub,
            showMessage: () => {},
            getAllTabs: () => [],
            getActiveTab: () => undefined,
            openTab: async () => {},
            getFrontend: () => "desktop",
        };
    }
    return originalLoad.apply(this, arguments);
};

let dom = new JSDOM("<!doctype html><body></body>", {url: "http://localhost/"});
function mountWindow() {
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.Element = dom.window.Element;
    global.Node = dom.window.Node;
    global.CustomEvent = dom.window.CustomEvent;
    global.getComputedStyle = dom.window.getComputedStyle;
}
mountWindow();

const {renderDocResults, runDocSearchFetch, previewTabOrDoc} = require("../src/doc-search-ui.ts");
const {SwitcherKeyboardNavRuntime} = require("../src/runtime/switcher-keyboard-nav.ts");
const {createDocSearchState} = require("../src/doc-search-state.ts");
const {createSearchSession, beginSearch} = require("../src/search-session.js");

const DOC_ALPHA = "20260101000000-aaaa0001";
const DOC_BETA = "20260101000000-bbbb0001";
const DOC_ONE = "20260101000000-doc00001";
const DOC_TWO = "20260101000000-doc00002";
const DOC_THREE = "20260101000000-doc00003";
const DOC_FAV = "20260101000000-fav00001";
const DOC_SNIPPET = "20260101000000-snp00001";
const DOC_LATE = "20260101000000-late0001";

const tick = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate, timeout = 1500) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
        if (predicate()) return true;
        await tick(10);
    }
    return predicate();
}

function remountDom(body = '<div class="speed-switch"><input class="sw__search" /><div id="scroll"></div></div>') {
    dom.window.close();
    dom = new JSDOM(`<!doctype html><body>${body}</body>`, {url: "http://localhost/"});
    mountWindow();
    return dom;
}

function makeHost(overrides = {}) {
    return Object.assign({
        docSearchState: createDocSearchState(),
        i18n: I18N,
        app: {},
        isMobile: false,
        fetchKernelJson: async () => null,
        loadNotebooks: async () => [],
        loadNotebooksDetailed: async () => ({notebooks: [], failed: false}),
        escapeAttr: (text) => String(text),
        applySearch: () => {},
        filterCards: () => 0,
        isSemanticSearchAvailable: () => false,
        getMobileTabs: () => [],
        getActiveTab: () => undefined,
        rootIdOf: () => null,
        titleOf: () => "",
        mobileOpenDoc: async () => false,
        lastPickedByQuery: new Map(),
        getSavedSearches: () => [],
        saveCurrentSearch: () => {},
        updateSavedSearch: () => false,
        updateSettings: () => {},
        applySavedSearch: () => {},
        reuseOpenTabsEnabled: () => false,
        activateTabForReuse: () => false,
        openActionPaletteForDoc: () => {},
        requestKernelJsonOutcome: async () => ({ok: false, error: {kind: "blocked"}}),
    }, overrides);
}

function titleDoc(id, title) {
    return {id, rootId: id, title, path: `/notebook/${id}.sy`, box: "20260101000000-notebook", name: `${title}.sy`, hPath: `/${title}`};
}

function resultsBox(scroll) {
    return scroll.querySelector(".sw__doc-results");
}

function gridItems(scroll) {
    return Array.from(scroll.querySelectorAll(".sw__doc-results .sw__doc-grid > .sw__doc-item"));
}

function findByKey(scroll, key) {
    return scroll.querySelector(`.sw__doc-item[data-sw-doc-key="${key}"]`);
}

test.after(() => {
    Module._load = originalLoad;
    dom.window.close();
});

test("LQ1-P0-01: an old search returning last never repaints results, badges or counts", async () => {
    remountDom();
    const scroll = document.getElementById("scroll");
    const input = document.querySelector(".sw__search");
    const pending = new Map();
    const host = makeHost({
        requestKernelJsonOutcome: (url, body) => {
            if (url === "/api/filetree/searchDocs") {
                return new Promise((resolve) => pending.set(String(body.k), resolve));
            }
            return Promise.resolve({ok: false, error: {kind: "blocked"}});
        },
    });
    scroll.dataset.swDocSearchQuery = "alpha";
    const session = createSearchSession(16);
    host.docSearchState.sessions.set(scroll, session);

    input.value = "alpha";
    const alphaVersion = beginSearch(session);
    const alphaRequest = runDocSearchFetch.call(
        host, scroll, input, "alpha", alphaVersion, () => {}, {}, "key:alpha", "alpha",
    );
    await tick();
    assert.ok(pending.has("alpha"), "old search must reach the kernel before the query changes");

    input.value = "beta";
    scroll.dataset.swDocSearchQuery = "beta";
    const betaVersion = beginSearch(session);
    const betaRequest = runDocSearchFetch.call(
        host, scroll, input, "beta", betaVersion, () => {}, {}, "key:beta", "beta",
    );
    await tick();
    assert.ok(pending.has("beta"), "current search must reach the kernel");

    pending.get("beta")({ok: true, value: {code: 0, data: [titleDoc(DOC_BETA, "beta-doc")]}});
    await betaRequest;
    await waitFor(() => gridItems(scroll).length === 1);

    // 旧搜索此刻才返回：结果、角标、计数都必须还是 beta 的。
    pending.get("alpha")({ok: true, value: {code: 0, data: [titleDoc(DOC_ALPHA, "alpha-doc")]}});
    await alphaRequest;
    await tick(60);

    const items = gridItems(scroll);
    assert.equal(items.length, 1, "stale response must not add or replace result rows");
    assert.equal(items[0].dataset.swDocKey, DOC_BETA, "visible result must stay on the current query");
    assert.equal(findByKey(scroll, DOC_ALPHA), null, "old query result must never be painted");
    assert.equal(items[0].dataset.swDigit, "1", "digit badge must stay on the current result");
    assert.match(resultsBox(scroll).querySelector(".sw__window-label").textContent, /· 1$/, "result count must match the current query");
    assert.equal(scroll.dataset.swDocSearchQuery, "beta", "surface query must not be rewound by a stale response");
});

test("LQ1-P0-02: digit direct access hits the same item as its badge and as a click", async () => {
    remountDom();
    const scroll = document.getElementById("scroll");
    scroll.dataset.swDocSearchQuery = "alpha";
    const runtime = new SwitcherKeyboardNavRuntime();
    Object.assign(runtime, makeHost());
    runtime.getSettings = () => ({reuseOpenTabs: false});

    renderDocResults.call(runtime, scroll, [
        titleDoc(DOC_ONE, "one-doc"),
        titleDoc(DOC_TWO, "two-doc"),
        titleDoc(DOC_THREE, "three-doc"),
    ], () => {});
    // 生产顺序：统一分区与片段分区在结果区之前，且复用 .sw__doc-grid/.sw__doc-item，
    // 但没有数字角标。
    const unified = document.createElement("div");
    unified.className = "sw__unified";
    unified.innerHTML = `<div class="sw__unified-section"><div class="sw__doc-grid">`
        + `<button type="button" class="sw__doc-item" data-sw-doc-key="${DOC_FAV}">favorite</button>`
        + `</div></div>`;
    const snippets = document.createElement("div");
    snippets.className = "sw__snippet-results";
    snippets.innerHTML = `<div class="sw__doc-grid">`
        + `<button type="button" class="sw__doc-item" data-sw-doc-key="${DOC_SNIPPET}">snippet</button>`
        + `</div>`;
    scroll.insertBefore(snippets, resultsBox(scroll));
    scroll.insertBefore(unified, snippets);

    const badged = gridItems(scroll).map((item) => [item.dataset.swDigit, item.dataset.swDocKey]);
    assert.deepEqual(badged, [["1", DOC_ONE], ["2", DOC_TWO], ["3", DOC_THREE]], "badges must follow the rendered result order");

    const closed = [];
    for (const [digit, key] of badged) {
        runtime.lastPickedByQuery.clear();
        assert.equal(runtime.activateDocItemByDigit(scroll, digit, () => closed.push(digit)), true);
        assert.equal(runtime.lastPickedByQuery.get("alpha"), key,
            `digit ${digit} must activate the row that carries badge ${digit}`);
    }

    // 交替点选：点击同一角标的行，目标必须与数字直达一致。
    for (const [digit, key] of badged) {
        runtime.lastPickedByQuery.clear();
        findByKey(scroll, key).click();
        assert.equal(runtime.lastPickedByQuery.get("alpha"), key, `click on badge ${digit} must open the same item`);
        runtime.lastPickedByQuery.clear();
        runtime.activateDocItemByDigit(scroll, digit, () => {});
        assert.equal(runtime.lastPickedByQuery.get("alpha"), key, `digit ${digit} and click must agree`);
    }

    // 负向：没有角标的分区条目不能被数字直达误选。
    runtime.lastPickedByQuery.clear();
    assert.equal(runtime.activateDocItemByDigit(scroll, "9", () => {}), false);
    assert.equal(runtime.lastPickedByQuery.size, 0, "a digit without a badge must not activate anything");
});

test("LQ1-P0-03: mobile open failure keeps query and selection, and the retry works", async () => {
    remountDom();
    const scroll = document.getElementById("scroll");
    const input = document.querySelector(".sw__search");
    scroll.dataset.swDocSearchQuery = "alpha";
    input.value = "alpha";
    let openCalls = 0;
    const host = makeHost({
        isMobile: true,
        mobileOpenDoc: async () => {
            openCalls += 1;
            return openCalls > 1;
        },
    });
    let closed = 0;
    renderDocResults.call(host, scroll, [titleDoc(DOC_ONE, "one-doc")], () => {closed += 1;});
    const item = findByKey(scroll, DOC_ONE);
    assert.ok(item, "result row must exist");

    item.click();
    await tick(60);

    assert.equal(openCalls, 1, "the first tap must attempt to open the document");
    assert.equal(closed, 0, "a failed mobile open must keep the search surface open");
    assert.equal(scroll.isConnected, true, "the result surface must survive the failure");
    assert.equal(input.value, "alpha", "the query must be preserved after a failed open");
    assert.equal(scroll.dataset.swDocSearchQuery, "alpha", "the surface query must be preserved");
    assert.equal(findByKey(scroll, DOC_ONE), item, "the selected result row must be preserved");
    assert.equal(document.activeElement, item, "failed open must return focus to the selected row");
    assert.equal(host.lastPickedByQuery.get("alpha"), DOC_ONE, "the selected item must stay recorded");

    // 原地重试：同一条目再次激活即可成功，无需重新输入查询。
    item.click();
    await tick(60);
    assert.equal(openCalls, 2, "retry must reach the open path again");
    assert.equal(closed, 1, "a successful retry closes the surface");
});

test("LQ1-P1-04: switching the query retires the old preview and its late response", async () => {
    remountDom();
    const scroll = document.getElementById("scroll");
    const late = {};
    let lateHold = false;
    const host = makeHost({
        fetchKernelJson: async (url, body) => {
            if (url === "/api/outline/getDocOutline") return {code: 0, data: []};
            if (url === "/api/filetree/getDoc") {
                if (lateHold && body.id === DOC_LATE) {
                    return new Promise((resolve) => { late.resolve = resolve; });
                }
                return {code: 0, data: {content: `<div data-type="NodeParagraph"><div contenteditable="true">${body.id === DOC_LATE ? "late body" : "alpha body"}</div></div>`}};
            }
            return null;
        },
    });
    scroll.dataset.swDocSearchQuery = "alpha";
    renderDocResults.call(host, scroll, [titleDoc(DOC_ONE, "one-doc")], () => {});
    const pane = scroll.querySelector(".sw__doc-preview");
    assert.ok(pane, "wide surfaces must mount the preview pane");
    previewTabOrDoc.call(host, scroll, findByKey(scroll, DOC_ONE), true);
    await waitFor(() => /alpha body/.test(pane.textContent || ""));
    assert.match(pane.textContent || "", /alpha body/, "preview must render for the current query");
    assert.equal(pane.dataset.rootId, DOC_ONE);

    // 换词：旧预览正文不能留在新结果旁。
    scroll.dataset.swDocSearchQuery = "beta";
    renderDocResults.call(host, scroll, [titleDoc(DOC_BETA, "beta-doc")], () => {});
    await tick(40);
    const currentPane = scroll.querySelector(".sw__doc-preview");
    assert.doesNotMatch(currentPane.textContent || "", /alpha body/, "old query preview must be retired");
    assert.equal(currentPane.dataset.rootId, undefined, "old preview target must be cleared");
    assert.equal(currentPane.querySelector(".sw__doc-preview-open").disabled, true, "the stale open button must be disabled");
    assert.equal(currentPane.querySelector(".sw__doc-preview-header-label").textContent, "docSearchPreview");

    // 在途预览回包：换词后才返回的旧文档预览同样不得落到新结果旁。
    lateHold = true;
    scroll.dataset.swDocSearchQuery = "gamma";
    renderDocResults.call(host, scroll, [titleDoc(DOC_LATE, "late-doc")], () => {});
    previewTabOrDoc.call(host, scroll, findByKey(scroll, DOC_LATE), true);
    await tick(40);
    assert.equal(typeof late.resolve, "function", "late preview request must be in flight");
    scroll.dataset.swDocSearchQuery = "delta";
    renderDocResults.call(host, scroll, [titleDoc(DOC_TWO, "two-doc")], () => {});
    late.resolve({code: 0, data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">late body</div></div>'}});
    await tick(80);
    const finalPane = scroll.querySelector(".sw__doc-preview");
    assert.doesNotMatch(finalPane.textContent || "", /late body/, "a late preview response from an older query must be discarded");
    assert.equal(finalPane.dataset.rootId, undefined, "late preview must not claim the pane");
});
