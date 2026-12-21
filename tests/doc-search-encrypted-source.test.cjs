/**
 * WO-08 回归：搜索 / 穿透检索的 3.9 加密本来源标记。
 *
 * 覆盖：
 * 1. 文档搜索结果按 notebookId 命中加密本；
 * 2. 穿透块 / 待办 / 大纲 / 标签 / 书签按块→笔记本 SQL 命中加密本；
 * 3. 同一结果集内只标加密来源，普通本不误标；
 * 4. 3.8 lsNotebooks 无 encrypted/unlocked/state 时 fail-open，不误标；
 * 5. 锁定的加密本在笔记本筛选菜单给出禁用提示，已解锁加密本在菜单内标源。
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

require("./ts-register.cjs");

const I18N = {
    docSearchResults: "Results",
    docSearchPreview: "Preview",
    docSearchSourceOpened: "Opened content",
    docSearchSourceTitle: "Title/path",
    docSearchSourceFullText: "Full-text hit",
    docSearchHealthUnavailable: "Unavailable",
    docSearchHealthLoading: "Loading",
    docSearchHealthFallback: "Fallback",
    searchModeHeading: "Heading",
    searchModeTask: "Task",
    searchModeBlock: "Block",
    searchFilters: "Filters",
    searchFiltersActive: "Filters ({x})",
    searchFilterNotebook: "Notebook",
    searchFilterPath: "Path",
    searchFilterType: "Type",
    searchFilterSubType: "Sub type",
    searchFilterMethod: "Method",
    searchFilterOrder: "Order",
    searchAllNotebooks: "All notebooks",
    searchAllPaths: "All paths",
    searchPathPickNotebook: "Pick a notebook first",
    searchPathBrowse: "Browse",
    searchPathLoading: "Loading",
    searchPathFailed: "Failed",
    searchPathUnavailable: "Unavailable",
    searchPathTruncated: "Truncated",
    searchPathUp: "Up",
    searchPathHere: "Here",
    searchNoPaths: "No paths",
    searchNoNotebooks: "No notebooks",
    notebookLoadFailed: "Notebooks failed",
    homeRetry: "Retry",
    searchContentType: "Content type",
    searchTypeAll: "All types",
    searchTypeDocument: "Document",
    searchTypeHeading: "Heading",
    searchTypeParagraph: "Paragraph",
    searchTypeCodeBlock: "Code",
    searchSubTypeAll: "All sub types",
    searchSubTypeH1: "H1",
    searchSubTypeH2: "H2",
    searchSubTypeH3: "H3",
    searchSubTypeH4: "H4",
    searchSubTypeH5: "H5",
    searchSubTypeH6: "H6",
    searchSubTypeOrdered: "Ordered",
    searchSubTypeUnordered: "Unordered",
    searchSubTypeTask: "Task",
    searchMethod: "Method",
    searchMethodKeyword: "Keyword",
    searchMethodQuery: "Query",
    searchMethodRegexp: "Regexp",
    searchMethodSemantic: "Semantic",
    searchResultOrder: "Order",
    searchOrderRelevance: "Relevance",
    searchOrderUpdated: "Updated",
    searchOrderCreated: "Created",
    searchOrderContent: "Content",
    searchResetFilters: "Reset filters",
    searchSaveCurrent: "Save current",
    workbenchSaved: "Saved",
    searchEncryptedLockedNotice: "{x} encrypted notebook(s) locked",
};

const menus = [];
class MenuStub {
    constructor(type) {
        this.type = type;
        this.items = [];
        menus.push(this);
    }
    addItem(item) { this.items.push(item); }
    addSeparator() { this.items.push({type: "separator"}); }
    open() {}
    close() {}
}

// doc-search-ui 在模块求值期 import "siyuan"；测试环境用最小桩替代。
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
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
global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.CustomEvent = dom.window.CustomEvent;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);

const {renderDocResults, bindDocSearchFilter} = require("../src/doc-search-ui.ts");
const {createDocSearchState} = require("../src/doc-search-state.ts");

const ENC = "20260101000000-enc0001";
const PLAIN = "20260101000000-pln0001";
const LOCKED = "20260101000000-lck0001";
const DOC_ENC = "20260101000000-doc0001";
const DOC_PLAIN = "20260101000000-doc0002";
const BLOCK_ENC = "20260101000000-blk0001";
const BLOCK_PLAIN = "20260101000000-blk0002";
const TASK_ENC = "20260101000000-tsk0001";
const HEAD_ENC = "20260101000000-hdr0001";
const TAG_ENC = "20260101000000-tag0001";
const BOOKMARK_ENC = "20260101000000-bkm0001";

function remountDom(body = '<div id="scroll"></div>') {
    dom.window.close();
    dom = new JSDOM(`<!doctype html><body>${body}</body>`, {url: "http://localhost/"});
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.Element = dom.window.Element;
    global.Node = dom.window.Node;
    global.CustomEvent = dom.window.CustomEvent;
    global.getComputedStyle = dom.window.getComputedStyle;
    return dom;
}

function makeHost({notebooks, visibleNotebooks = notebooks, sqlRows = []}) {
    return {
        docSearchState: createDocSearchState(),
        i18n: I18N,
        app: {},
        isMobile: false,
        fetchKernelJson: async () => null,
        loadNotebooks: async () => visibleNotebooks,
        loadNotebooksDetailed: async () => ({notebooks: visibleNotebooks, failed: false}),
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
        requestKernelJsonOutcome: async (url) => {
            if (url === "/api/notebook/lsNotebooks") {
                return {ok: true, value: {code: 0, data: {notebooks}}};
            }
            if (url === "/api/query/sql") {
                return {ok: true, value: {code: 0, data: sqlRows}};
            }
            return {ok: false, error: {kind: "not-allowlisted"}};
        },
    };
}

const tick = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate, timeout = 1200) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
        if (predicate()) return true;
        await tick(10);
    }
    return predicate();
}

function resultItemByText(scroll, text) {
    return [...scroll.querySelectorAll(".sw__doc-item")].find((item) => item.textContent.includes(text));
}

function assertMarked(item, label) {
    assert.ok(item, `${label}: result card missing`);
    assert.equal(item.dataset.swEncryptedSource, "1", `${label}: data-sw-encrypted-source missing`);
    assert.match(item.querySelector(".sw__doc-source")?.textContent || "", /🔒加密本/, `${label}: badge missing`);
}

function assertUnmarked(item, label) {
    assert.ok(item, `${label}: result card missing`);
    assert.notEqual(item.dataset.swEncryptedSource, "1", `${label}: must not be marked encrypted`);
    assert.doesNotMatch(item.querySelector(".sw__doc-source")?.textContent || "", /🔒加密本/, `${label}: must not show badge`);
}

test.after(() => {
    Module._load = originalLoad;
    dom.window.close();
});

test("WO-08: document search result from an encrypted notebook shows the source badge", async () => {
    remountDom();
    const scroll = document.getElementById("scroll");
    const host = makeHost({
        notebooks: [{id: ENC, name: "加密本A", encrypted: true}],
        visibleNotebooks: [{id: ENC, name: "加密本A"}],
    });
    renderDocResults.call(host, scroll, [{
        id: DOC_ENC,
        rootId: DOC_ENC,
        title: "加密本文档",
        notebookId: ENC,
        source: "title",
    }], () => {});
    await waitFor(() => Boolean(scroll.querySelector('.sw__doc-item[data-sw-encrypted-source="1"]')));
    assertMarked(resultItemByText(scroll, "加密本文档"), "document");
});

test("WO-08: penetration block/task/outline/tag/bookmark results are marked via block→notebook lookup", async () => {
    remountDom();
    const scroll = document.getElementById("scroll");
    const host = makeHost({
        notebooks: [{id: ENC, name: "加密本A", unlocked: true}],
        visibleNotebooks: [{id: ENC, name: "加密本A"}],
        sqlRows: [
            {id: BLOCK_ENC, box: ENC},
            {id: TASK_ENC, box: ENC},
            {id: HEAD_ENC, box: ENC},
            {id: TAG_ENC, box: ENC},
            {id: BOOKMARK_ENC, box: ENC},
        ],
    });
    renderDocResults.call(host, scroll, [
        {id: BLOCK_ENC, rootId: DOC_ENC, blockId: BLOCK_ENC, title: "正文块结果", subTitle: "加密本A · 正文块", kind: "block"},
        {id: TASK_ENC, rootId: DOC_ENC, blockId: TASK_ENC, title: "待办结果", subTitle: "待办 · 待处理", kind: "task"},
        {id: HEAD_ENC, rootId: DOC_ENC, blockId: HEAD_ENC, title: "大纲标题结果", subTitle: "加密本A · H2 标题", kind: "heading"},
        {id: TAG_ENC, rootId: DOC_ENC, blockId: TAG_ENC, title: "#加密标签#", subTitle: "标签 · 1 处引用", kind: "tag"},
        {id: BOOKMARK_ENC, rootId: DOC_ENC, blockId: BOOKMARK_ENC, title: "!加密书签", subTitle: "书签 · 1 处标记", kind: "bookmark"},
    ], () => {});
    await waitFor(() => scroll.querySelectorAll('.sw__doc-item[data-sw-encrypted-source="1"]').length === 5);
    for (const [text, label] of [
        ["正文块结果", "block"],
        ["待办结果", "task"],
        ["大纲标题结果", "outline"],
        ["#加密标签#", "tag"],
        ["!加密书签", "bookmark"],
    ]) {
        assertMarked(resultItemByText(scroll, text), label);
    }
});

test("WO-08: mixed encrypted/plain sources only mark the encrypted ones", async () => {
    remountDom();
    const scroll = document.getElementById("scroll");
    const host = makeHost({
        notebooks: [
            {id: ENC, name: "加密本A", encrypted: true},
            {id: PLAIN, name: "普通本"},
        ],
        visibleNotebooks: [
            {id: ENC, name: "加密本A"},
            {id: PLAIN, name: "普通本"},
        ],
        sqlRows: [
            {id: BLOCK_ENC, box: ENC},
            {id: BLOCK_PLAIN, box: PLAIN},
        ],
    });
    renderDocResults.call(host, scroll, [
        {id: DOC_ENC, rootId: DOC_ENC, title: "加密本文档", notebookId: ENC, source: "title"},
        {id: DOC_PLAIN, rootId: DOC_PLAIN, title: "普通本文档", notebookId: PLAIN, source: "title"},
        {id: BLOCK_ENC, rootId: DOC_ENC, blockId: BLOCK_ENC, title: "加密本文正文块", subTitle: "加密本A · 正文块", kind: "block"},
        {id: BLOCK_PLAIN, rootId: DOC_PLAIN, blockId: BLOCK_PLAIN, title: "普通本文正文块", subTitle: "普通本 · 正文块", kind: "block"},
    ], () => {});
    await waitFor(() => scroll.querySelectorAll('.sw__doc-item[data-sw-encrypted-source="1"]').length === 2);
    assertMarked(resultItemByText(scroll, "加密本文档"), "encrypted document");
    assertMarked(resultItemByText(scroll, "加密本文正文块"), "encrypted block");
    assertUnmarked(resultItemByText(scroll, "普通本文档"), "plain document");
    assertUnmarked(resultItemByText(scroll, "普通本文正文块"), "plain block");
});

test("WO-08: 3.8 notebooks without encryption flags stay fail-open and unmarked", async () => {
    remountDom();
    const scroll = document.getElementById("scroll");
    const host = makeHost({
        // 3.8 只有 closed，没有 encrypted/unlocked/state。
        notebooks: [{id: PLAIN, name: "3.8 普通本", closed: true}],
        visibleNotebooks: [{id: PLAIN, name: "3.8 普通本"}],
        sqlRows: [{id: BLOCK_PLAIN, box: PLAIN}],
    });
    renderDocResults.call(host, scroll, [
        {id: DOC_PLAIN, rootId: DOC_PLAIN, title: "3.8 文档", notebookId: PLAIN, source: "title"},
        {id: BLOCK_PLAIN, rootId: DOC_PLAIN, blockId: BLOCK_PLAIN, title: "3.8 正文块", subTitle: "3.8 普通本 · 正文块", kind: "block"},
    ], () => {});
    await tick(120);
    assert.equal(scroll.querySelectorAll('.sw__doc-item[data-sw-encrypted-source="1"]').length, 0);
    assert.doesNotMatch(scroll.textContent || "", /🔒加密本/);
});

test("WO-08: notebook filter menu marks encrypted notebooks and announces locked ones", async () => {
    remountDom('<div id="filter"><button class="sw__search-filter-btn" type="button"></button></div><div id="scroll"></div><input id="q" />');
    menus.length = 0;
    const host = makeHost({
        notebooks: [
            {id: PLAIN, name: "普通本"},
            {id: ENC, name: "已解锁加密本", unlocked: true},
            {id: LOCKED, name: "锁定加密本", state: "Locked", closed: true},
        ],
        visibleNotebooks: [
            {id: PLAIN, name: "普通本"},
            {id: ENC, name: "已解锁加密本"},
        ],
    });
    const container = document.getElementById("filter");
    const scroll = document.getElementById("scroll");
    const input = document.getElementById("q");
    const dispose = bindDocSearchFilter.call(host, container, scroll, input, () => {});
    const button = container.querySelector(".sw__search-filter-btn");
    button.dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true, cancelable: true}));
    await waitFor(() => menus.some((entry) => entry.type === "swSearchFilter"));

    const menu = menus.find((entry) => entry.type === "swSearchFilter");
    assert.ok(menu, "filter menu was not opened");
    const notebookMenu = menu.items.find((item) => item.type === "submenu" && item.label === I18N.searchFilterNotebook);
    assert.ok(notebookMenu && Array.isArray(notebookMenu.submenu), "notebook submenu missing");

    const labels = notebookMenu.submenu.map((item) => String(item.label || ""));
    assert.ok(labels.includes("普通本"), "plain notebook label missing");
    assert.ok(labels.some((label) => label.includes("已解锁加密本") && label.includes("🔒加密本")),
        "unlocked encrypted notebook must carry the source badge");
    assert.ok(notebookMenu.submenu.some((item) => item.disabled === true && /1 encrypted notebook\(s\) locked/.test(String(item.label))),
        "locked encrypted notebook hint missing");
    const plainItem = notebookMenu.submenu.find((item) => item.label === "普通本");
    const encryptedItem = notebookMenu.submenu.find((item) => String(item.label).includes("已解锁加密本"));
    assert.equal(plainItem.icon, "iconFiles");
    assert.equal(encryptedItem.icon, "iconLock");

    dispose();
});
