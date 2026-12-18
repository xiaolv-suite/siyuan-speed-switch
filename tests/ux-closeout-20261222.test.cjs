// v2026.12.22 SL-B1 / SL-B5 closeout regression tests.
// Covers: querying hides the empty switcher state and clearing restores it;
// wide-card path summary is human readable (notebook / hPath) while
// dataset.searchPath keeps the raw storage scope.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const repo = path.resolve(__dirname, "..");

function withSiyuanStub(t) {
    global.__LOG_ENABLED__ = false;
    global.__PLUGIN_VERSION__ = "2026.12.22";
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request && String(request).endsWith(".scss")) return {};
        if (request === "siyuan") {
            return {
                Plugin: class {},
                Dialog: class {},
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                getFrontend: () => "desktop",
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                openTab: async () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => { Module._load = origLoad; });
}

test("SL-B1: non-empty query hides .sw__empty and clearing the query restores it", (t) => {
    withSiyuanStub(t);
    const dom = new JSDOM(`<!doctype html><body>
        <div class="speed-switch">
            <input class="sw__search" value="" />
            <div class="sw__scroll" tabindex="0">
                <div class="sw__empty">
                    <div class="sw__empty-title">暂无打开的页签</div>
                    <button type="button" class="sw__empty-action">开始搜索</button>
                </div>
            </div>
        </div>
    </body>`);
    global.document = dom.window.document;
    global.window = dom.window;
    try {
        const {DocSearchHostRuntime} = require("../src/runtime/doc-search-host.ts");
        const {createDocSearchState} = require("../src/doc-search-state.ts");
        const {createSearchService} = require("../src/services/search/search-service.ts");
        const {createDisposerRegistry} = require("../src/core/disposer/disposer-registry.ts");
        const searchService = createSearchService({
            bridge: {},
            storage: {},
            disposer: createDisposerRegistry(),
            isMobile: () => false,
        });
        const host = Object.assign(Object.create(DocSearchHostRuntime.prototype), {
            i18n: require("../src/i18n/zh-CN.json"),
            search: searchService,
            isMobile: false,
            recentSearchQueries: [],
            lastPickedByQuery: new Map(),
            getSettings: () => ({showSearchModeChips: false, recentSearchQueries: []}),
            updateSettings: () => {},
            docSearchState: createDocSearchState(),
            commandCollapsedGroups: new Set(),
            filterCards: () => 0,
            renderUnifiedSections: () => {},
            renderSnippetSearchSection: () => {},
            renderWorkbench: () => {},
            applySearchChips: () => {},
            getFavorites: () => [],
            getClosedHistory: () => [],
            getDocumentSets: () => [],
            currentTabs: () => [],
            escapeAttr: (v) => String(v || ""),
        });
        const input = dom.window.document.querySelector(".sw__search");
        const scroll = dom.window.document.querySelector(".sw__scroll");
        const empty = dom.window.document.querySelector(".sw__empty");
        const stopPending = () => {
            const session = host.docSearchState.sessions.get(scroll);
            if (session?.timer) {
                clearTimeout(session.timer);
                session.timer = null;
            }
        };
        try {
            input.value = "待办";
            host.applySearch(scroll, input, () => {});
            stopPending();
            assert.equal(empty.hidden, true, "non-empty query must hide the no-opened-tabs empty state");
            assert.equal(scroll.dataset.swDocSearchQuery, "待办");

            input.value = "";
            host.applySearch(scroll, input, () => {});
            stopPending();
            assert.equal(empty.hidden, false, "clearing the query with no opened tabs must restore the empty state");
            assert.equal(scroll.dataset.swDocSearchQuery, "");
        } finally {
            stopPending();
            const session = host.docSearchState.sessions.get(scroll);
            if (session) require("../src/doc-search-ui.ts").disposeDocSearchSession.call(host, scroll);
        }
    } finally {
        delete global.document;
        delete global.window;
        dom.window.close();
    }
});

test("SL-B5: readable path summary uses notebook name + hPath without storage IDs or .sy", () => {
    const {buildOpenedDocumentPathSummary} = require("../src/search-model.js");
    assert.equal(typeof buildOpenedDocumentPathSummary, "function", "search-model must export buildOpenedDocumentPathSummary");

    const normalTab = {
        id: "tab-normal",
        title: "周报",
        notebookName: "工作笔记",
        model: {
            editor: {
                protyle: {
                    notebookId: "box-a",
                    path: "/20240101000000-abcdefg/20240102000000-hijklmn.sy",
                    hPath: "/工作/周报",
                    block: {rootID: "20240102000000-hijklmn"},
                },
            },
        },
    };
    assert.equal(
        buildOpenedDocumentPathSummary(normalTab, "工作笔记", "周报"),
        "工作笔记 / 工作",
        "topic#139: path summary shows parent path only (leaf title already rendered as card title)",
    );

    const restoredTab = {
        id: "tab-restored",
        title: "方案",
        current: {
            rootID: "20240103000000-opqrstu",
            notebookID: "box-b",
            path: "/archive/20240103000000-opqrstu.sy",
            hPath: "/资料/方案.sy",
        },
    };
    assert.equal(
        buildOpenedDocumentPathSummary(restoredTab, "资料库", "方案"),
        "资料库 / 资料",
        "topic#139: restored/search tab aliases keep parent path only and strip .sy/leaf title",
    );

    const initDataTab = {
        id: "tab-init",
        title: "计划",
        headElement: {
            getAttribute: (name) => name === "data-initdata"
                ? JSON.stringify({rootID: "20240104000000-uvwxyza", notebookID: "box-c", path: "/p/20240104000000-uvwxyza.sy", hPath: "/项目/计划"})
                : null,
        },
    };
    assert.equal(
        buildOpenedDocumentPathSummary(initDataTab, "项目库", "计划"),
        "项目库 / 项目",
        "topic#139: initData hPath keeps parent path only, leaf title not repeated",
    );

    const noHPathTab = {
        id: "tab-fallback",
        title: "无路径文档",
        notebookId: "box-a",
        model: {editor: {protyle: {notebookId: "box-a", path: "/docs/20240105000000-abcdefg.sy", block: {rootID: "20240105000000-abcdefg"}}}},
    };
    const fallbackSummary = buildOpenedDocumentPathSummary(noHPathTab, "工作笔记", "无路径文档");
    assert.equal(fallbackSummary, "工作笔记", "topic#139: missing hPath must not repeat the card title in path summary");
    assert.doesNotMatch(fallbackSummary, /20240105000000-abcdefg|\.sy\b/, "summary must not leak async IDs or .sy");

    const idSegmentTab = {
        id: "tab-id-segment",
        title: "清洁路径",
        model: {editor: {protyle: {notebookId: "box-a", path: "/x/20240106000000-abcdefg.sy", hPath: "/20240101000000-abcdefg/清洁路径", block: {rootID: "20240106000000-abcdefg"}}}},
    };
    assert.equal(
        buildOpenedDocumentPathSummary(idSegmentTab, "工作笔记", "清洁路径"),
        "工作笔记",
        "topic#139: async ID segments are removed and title-only leaf leaves notebook only",
    );

    assert.equal(buildOpenedDocumentPathSummary({}, "", ""), "", "empty metadata must not fabricate a path");
});

test("SL-B5: wide card path element uses readable summary + tooltip while dataset.searchPath keeps raw scope", (t) => {
    withSiyuanStub(t);
    const dom = new JSDOM("<!doctype html><body></body>");
    global.document = dom.window.document;
    global.window = dom.window;
    try {
        const {SwitcherCardsRuntime} = require("../src/runtime/switcher-cards.ts");
        const {createDocSearchState} = require("../src/doc-search-state.ts");
        const i18n = require("../src/i18n/zh-CN.json");
        const host = Object.assign(Object.create(SwitcherCardsRuntime.prototype), {
            i18n,
            isMobile: false,
            cardTabs: new WeakMap(),
            cardMenuHandlers: new WeakMap(),
            docSearchState: createDocSearchState(),
            getSettings: () => ({pinyinMatch: true, showCardUpdatedBadge: false}),
            updateDigitBadges: () => {},
            focusCard: () => {},
            notebookListCache: [{id: "box-a", name: "工作笔记"}],
            rootNotebookCache: {},
        });
        const doc = dom.window.document;
        const tab = {
            id: "tab-a",
            title: "周报",
            model: {
                editor: {
                    protyle: {
                        notebookId: "box-a",
                        path: "/docs/20240102000000-abcdefg.sy",
                        hPath: "/工作/周报",
                        block: {rootID: "20240102000000-abcdefg"},
                    },
                },
            },
        };
        const card = host.createCard(
            {tab},
            true,
            false,
            false,
            {
                reusable: new Map(),
                activeTabId: "tab-a",
                pinned: new Set(),
                favorites: new Set(),
                mru: [],
                settings: host.getSettings(),
                updatedMap: {},
                opts: {onOverlayClose: () => {}, onTabsChanged: () => {}},
            },
            {onActivate: () => {}, onTogglePin: () => {}, onToggleFav: () => {}, onCloseTab: () => {}},
        );
        const pathEl = card.querySelector(".sw__card-path");
        assert.ok(pathEl, "wide card must render .sw__card-path for a document tab");
        assert.equal(pathEl.textContent, "工作笔记 / 工作", "topic#139: path summary omits repeated leaf title");
        assert.equal(pathEl.title, "工作笔记 / 工作", "ellipsis summary must expose the full readable path as tooltip");
        assert.equal(card.dataset.searchPath, "box-a/docs/20240102000000-abcdefg.sy", "dataset.searchPath must preserve the original machine scope");
        assert.doesNotMatch(pathEl.textContent, /20240102000000-abcdefg|\.sy\b/, "display path must not expose storage IDs or .sy");
        assert.equal(card.querySelector(".sw__title").textContent, "周报");
    } finally {
        delete global.document;
        delete global.window;
        dom.window.close();
    }
});
