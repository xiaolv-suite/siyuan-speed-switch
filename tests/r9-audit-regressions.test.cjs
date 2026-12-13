const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");
const {readSourceFile, readSourceText} = require("./source-scan.cjs");
const {declaresIn} = require("./css-block-scan.cjs");

function withSiyuanStub(t, dialogRecords) {
    global.__LOG_ENABLED__ = false;
    global.__PLUGIN_VERSION__ = "2026.12.4";
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request && String(request).endsWith(".scss")) {
            return {};
        }
        if (request === "siyuan") {
            return {
                Plugin: class {
                    constructor() {
                        this.i18n = {};
                        this.data = {};
                        this.eventBus = {on() {}, off() {}};
                    }
                    loadData() { return Promise.resolve(null); }
                    saveData() { return Promise.resolve(); }
                    removeTopBar() {}
                    removeDock() {}
                },
                Dialog: class {
                    constructor(opts = {}) {
                        const doc = global.document;
                        this.element = doc ? doc.createElement("div") : {querySelector: () => null, querySelectorAll: () => []};
                        if (doc && opts.content) {
                            this.element.innerHTML = opts.content;
                        }
                        this.destroyCallback = opts.destroyCallback;
                        this.destroyed = false;
                        if (Array.isArray(dialogRecords)) dialogRecords.push(this);
                    }
                    destroy() {
                        this.destroyed = true;
                        this.destroyCallback?.();
                    }
                },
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

// ---------------------------------------------------------------------------
// P1-R9-SPEED-1a: -任务/-待办 搜索不吞成空串 + 药丸转换 + filterCards 穿透短路
// ---------------------------------------------------------------------------
test("P1-R9-SPEED-1a: -任务/-待办 与药丸转换不丢失 kernelQuery，同时保留布尔排除", async (t) => {
    withSiyuanStub(t);
    const {parseSearchQuery, formatCleanQuery, matchesParsedQuery} = require("../src/search-model.js");
    const {parsePenetrationQuery, SEARCH_MODES} = require("../src/penetration-search-model.js");

    // 1. search-model 解析与清洗
    for (const q of ["-任务", "-待办", "- 待办", "－待办", "-"]) {
        const parsed = parseSearchQuery(q);
        const clean = formatCleanQuery(parsed);
        assert.equal(clean, q, `formatCleanQuery(${JSON.stringify(q)}) 不得吞为空串`);
        const penetration = parsePenetrationQuery(clean);
        assert.equal(penetration.mode, SEARCH_MODES.TASK, `${q} 必须路由到 TASK 穿透模式`);
    }
    // 布尔排除仍保留
    const boolParsed = parseSearchQuery("-周报 项目");
    assert.equal(formatCleanQuery(boolParsed), "项目");
    assert.equal(matchesParsedQuery("产品 周报", boolParsed), false);
    assert.equal(matchesParsedQuery("产品 项目", boolParsed), true);

    // 2. DocSearchHostRuntime.applySearch 对 -任务 / -待办 触发远程查询且 kernelQuery 非空
    const dom = new JSDOM("<!doctype html><body><div class=\"speed-switch\"><div class=\"sw__mode-chips-bar\"></div><input class=\"sw__search\" /><div class=\"sw__scroll\"></div></div></body>");
    global.document = dom.window.document;
    global.window = dom.window;
    try {
        const {DocSearchHostRuntime} = require("../src/runtime/doc-search-host.ts");
        const {createDocSearchState} = require("../src/doc-search-state.ts");
        const {createSearchService} = require("../src/services/search/search-service.ts");
        const {createDisposerRegistry} = require("../src/core/disposer/disposer-registry");
        const {renderDocResults} = require("../src/doc-search-ui.ts");
        const searchService = createSearchService({
            bridge: {},
            storage: {},
            disposer: createDisposerRegistry(),
            isMobile: () => false,
        });
        const docSearchState = createDocSearchState();
        const sessions = docSearchState.sessions;
        const host = Object.assign(Object.create(DocSearchHostRuntime.prototype), {
            i18n: require("../src/i18n/zh-CN.json"),
            search: searchService,
            isMobile: false,
            recentSearchQueries: [],
            lastPickedByQuery: new Map(),
            getSettings: () => ({showSearchModeChips: true, recentSearchQueries: []}),
            updateSettings: () => {},
            docSearchState,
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

        // setupSearchModeChips 点击 "- 待办" 药丸转换多词查询
        const chipsContainer = dom.window.document.querySelector(".sw__mode-chips-bar");
        const searchInput = dom.window.document.querySelector(".sw__search");
        const scrollEl = dom.window.document.querySelector(".sw__scroll");
        let triggerCount = 0;
        const disposeChips = host.setupSearchModeChips(chipsContainer, searchInput, () => { triggerCount += 1; });
        searchInput.value = "周报 计划";
        const taskChip = chipsContainer.querySelector('[data-mode="task"]');
        assert.ok(taskChip, "必须渲染 task 模式药丸");
        taskChip.click();
        assert.equal(searchInput.value, "- 周报 计划", "点击待办药丸应转为带空格 '- 周报 计划' 避免误判布尔排除");
        assert.equal(triggerCount, 1);
        assert.equal(parsePenetrationQuery(searchInput.value).mode, SEARCH_MODES.TASK);
        disposeChips();

        // 验证 applySearch 对 "-待办" / "-任务" 会生成非空 kernelQuery 并进入 loading
        for (const query of ["-待办", "-任务", "- 周报 计划"]) {
            searchInput.value = query;
            host.applySearch(scrollEl, searchInput, () => {});
            const health = host.docSearchState.health.get(scrollEl);
            assert.equal(health.remote, true, `${query} 必须触发远程穿透检索而非被吞为空`);
            assert.equal(health.state, "loading", `${query} 必须进入 loading 状态`);
            // 取消防抖定时器以免测试结束后残留句柄
            const sess = sessions.get(scrollEl);
            if (sess?.timer) {
                clearTimeout(sess.timer);
                sess.timer = null;
            }
        }

        // 验证 renderDocResults 在 "-待办" 穿透结果下不会因 excludes:["待办"] 把 "完成待办事项" 误剔除
        searchInput.value = "-待办";
        host.applySearch(scrollEl, searchInput, () => {});
        const sess2 = sessions.get(scrollEl);
        if (sess2?.timer) { clearTimeout(sess2.timer); sess2.timer = null; }
        renderDocResults.call(host, scrollEl, [{
            id: "20261125000001-t111111",
            rootId: "20261125000001-d111111",
            blockId: "20261125000001-t111111",
            title: "完成待办事项",
            hPath: "/任务清单",
            kind: "task",
            icon: "iconCheck",
            done: false,
        }], () => {});
        assert.ok(scrollEl.textContent.includes("完成待办事项"), "renderDocResults 不得把 -待办 命中任务条目误当作排除词过滤掉");

        // 3. SwitcherCardsRuntime.filterCards 对 - 待办 与 -待办 均短路，而对 "-周报 项目" 不短路
        const {SwitcherCardsRuntime} = require("../src/runtime/switcher-cards.ts");
        const cardsDom = new JSDOM(`<!doctype html><body><div class="sw__scroll"><div class="sw__group"><div class="sw__card" data-title="项目进度" data-search-path="/项目"></div></div></div></body>`);
        const cardsScroll = cardsDom.window.document.querySelector(".sw__scroll");
        const cardHost = Object.assign(Object.create(SwitcherCardsRuntime.prototype), {
            i18n: require("../src/i18n/zh-CN.json"),
            docSearchState: {filters: new Map()},
            getSettings: () => ({pinyinMatch: true}),
            updateDigitBadges: () => {},
        });
        assert.equal(cardHost.filterCards(cardsScroll, "-待办"), 0);
        assert.equal(cardHost.filterCards(cardsScroll, "- 待办"), 0);
        assert.equal(cardHost.filterCards(cardsScroll, "-周报 项目"), 1, "布尔排除 '-周报 项目' 不得被短路");
        cardsDom.window.close();
    } finally {
        delete global.document;
        delete global.window;
        dom.window.close();
    }
});

// ---------------------------------------------------------------------------
// P1-R9-SPEED-1b: 移动端单层主导航与快捷栏配置彻底解耦 + 死类清理 + 胶囊底色保护
// ---------------------------------------------------------------------------
test("P1-R9-SPEED-1b: 移动端单层主导航在 hidden/icons/collapsed 配置下始终可见且样式不被覆盖", (t) => {
    withSiyuanStub(t);
    const {buildMobileSwitcherHtml} = require("../src/surfaces/mobile/mobile-switcher-surface");
    const {QuickActionsHostRuntime} = require("../src/runtime/quick-actions-host.ts");
    const zh = require("../src/i18n/zh-CN.json");
    const html = buildMobileSwitcherHtml(zh);

    for (const scenario of [
        {name: "hidden", settings: {quickActionsDisplayMobile: "hidden", quickActionsCollapsedMobile: false}},
        {name: "icons", settings: {quickActionsDisplayMobile: "icons", quickActionsCollapsedMobile: false}},
        {name: "collapsed", settings: {quickActionsDisplayMobile: "bar", quickActionsCollapsedMobile: true}},
    ]) {
        const dom = new JSDOM(`<!doctype html><body>${html}</body>`);
        global.document = dom.window.document;
        try {
            const host = Object.assign(Object.create(QuickActionsHostRuntime.prototype), {
                i18n: zh,
                getSettings: () => ({...scenario.settings, moduleVisibility: {}}),
                getQuickActions: () => [
                    {id: "journal", label: "日记", icon: "iconCalendar", kind: "builtin", value: "journal", targets: ["mobile"], order: 10, enabled: true},
                ],
                getQuickActionDeclaredTargets: () => undefined,
                moduleActionEnabled: () => true,
                getAvailablePlatformSurfaces: () => ["switcher", "workbench"],
                renderQuickActionIcon: (el, icon) => { el.innerHTML = `<svg><use xlink:href="#${icon}"></use></svg>`; },
            });
            host.renderQuickActions(dom.window.document.body, "mobile", null, () => {});
            const bar = dom.window.document.querySelector(".sw__mobile-bottom-bar");
            assert.ok(bar, `${scenario.name}: .sw__mobile-bottom-bar 必须存在`);
            assert.equal(bar.classList.contains("sw__quick-actions--hidden"), false,
                `${scenario.name}: 移动端主导航底栏绝不能挂载 sw__quick-actions--hidden`);
            const navItems = Array.from(bar.querySelectorAll(".sw__mobile-nav-item"));
            assert.equal(navItems.length, 3, `${scenario.name}: 必须始终渲染 3 个移动端主导航项`);
            const labels = navItems.map((el) => el.querySelector(".sw__mobile-nav-label")?.textContent);
            assert.deepEqual(labels, ["搜索", zh.favorites, zh.settingsShort]);
            if (scenario.name === "hidden") {
                assert.equal(bar.querySelectorAll(".sw__quick-action:not(.sw__mobile-nav-item)").length, 0,
                    "hidden 模式下仅隐藏快捷动作，保留主导航");
            }
        } finally {
            delete global.document;
            dom.window.close();
        }
    }

    // SCSS 契约验证：彻底清理 .sw__mobile-bottom-nav 死类，保护可滚动、文字与激活态胶囊底色
    const mobileScss = readSourceText(path.join(ROOT, "src", "styles", "_03-switcher-mobile.scss"));
    const polishScss = readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss"));
    const adapterScss = readSourceText(path.join(ROOT, "src", "styles", "_12-r54-surface-adapter.scss"));

    assert.equal(mobileScss.includes("sw__mobile-bottom-nav"), false, "_03-switcher-mobile.scss 不得残留 .sw__mobile-bottom-nav");
    assert.equal(adapterScss.includes("sw__mobile-bottom-nav"), false, "_12-r54-surface-adapter.scss 不得残留 .sw__mobile-bottom-nav");
    assert.match(mobileScss, /\.sw__quick-actions--icons\s*\{[\s\S]*?\.sw__quick-action:not\(\.sw__mobile-nav-item\)/);
    assert.match(mobileScss, /\.sw__quick-actions--hidden:not\(\.sw__mobile-bottom-bar\)/);
    assert.match(mobileScss, /\.sw__quick-actions--collapsed:not\(\.sw__mobile-bottom-bar\)/);
    assert.equal(declaresIn(polishScss, ".speed-switch.sw__mobile .sw__quick-action.sw__mobile-nav-item.is-active", /background:\s*var\(--sw-color-accent-soft,\s*var\(--sw-accent-soft\)\)/), true,
        "_11-ui-polish.scss 必须显式保留移动端主导航激活态胶囊底色");
    assert.equal(declaresIn(adapterScss, ".sw-mobile-switcher-dialog .sw__mobile-nav-item.is-active", /background:\s*var\(--sw-accent-soft\)/), true,
        "_12-r54-surface-adapter.scss 必须保留激活态胶囊底色不被覆盖");
});

// ---------------------------------------------------------------------------
// P1-R9-SPEED-1c: updateTask SQL 兼容 type IN ('i', 'p')
// ---------------------------------------------------------------------------
test("P1-R9-SPEED-1c: AGENT_CAPABILITY_SPECS.updateTask SQL 兼容思源任务列表项 type IN ('i', 'p')", async () => {
    const lifecycleSrc = readSourceFile("src/runtime/lifecycle-commands.ts");
    const {AGENT_CAPABILITY_SPECS, flipTaskMarkdown, normalizeAgentDocumentId} = require("../src/agent-capabilities.js");
    const match = lifecycleSrc.match(/spec:\s*AGENT_CAPABILITY_SPECS\.updateTask,[\s\S]*?handler:\s*(async\s*\(args:[\s\S]*?\n\s{12}\}),/);
    assert.ok(match, "必须存在 AGENT_CAPABILITY_SPECS.updateTask handler");
    const handlerJs = ts.transpileModule(`const h = ${match[1]};`, {
        compilerOptions: {target: ts.ScriptTarget.ES2020},
    }).outputText;
    const executedSqls = [];
    const host = {
        clampTaskWritePayload: (md) => md,
        agentContentResult: (payload) => ({structuredContent: payload, result: JSON.stringify(payload)}),
        fetchKernelJson: async (url, body) => {
            if (url === "/api/query/sql") {
                executedSqls.push(body.stmt);
                return {code: 0, data: [{markdown: "* [ ] 列表任务项", content: "列表任务项"}]};
            }
            if (url === "/api/block/updateBlock") {
                return {code: 0, data: []};
            }
            return {code: 0};
        },
    };
    const handler = new Function("normalizeAgentDocumentId", "flipTaskMarkdown", "assertBlocksWritableForHost", `${handlerJs}; return h;`)
        .call(host, normalizeAgentDocumentId, flipTaskMarkdown, async () => ({ok: true, message: ""}));
    const res = await handler({id: "20261125120000-task001", done: true});
    assert.equal(res.structuredContent.ok, true);
    assert.equal(executedSqls.length, 1);
    assert.match(executedSqls[0], /type IN \('i',\s*'p'\)/i, "SQL 必须兼容 type IN ('i', 'p')");
    assert.ok(AGENT_CAPABILITY_SPECS.updateTask);
});

// ---------------------------------------------------------------------------
// P1-R9-SPEED-2a: i18n 4 处裸 Key 补齐（含静态发现）
// ---------------------------------------------------------------------------
test("P1-R9-SPEED-2a: zh-CN.json / en.json 与 snippet-studio-ui 补齐 4 个缺失片段键", () => {
    const zh = require("../src/i18n/zh-CN.json");
    const en = require("../src/i18n/en.json");
    const studioSrc = readSourceFile("src/snippet-studio-ui.js");
    for (const key of ["snippetStatsTitle", "snippetAlreadySaved", "snippetRestoreUndone", "snippetLoadFailed"]) {
        assert.ok(typeof zh[key] === "string" && zh[key].trim().length > 0, `zh-CN 缺失 ${key}`);
        assert.ok(typeof en[key] === "string" && en[key].trim().length > 0, `en 缺失 ${key}`);
        assert.ok(studioSrc.includes(`t("${key}")`), `snippet-studio-ui.js 必须消费 ${key}`);
    }
});

// ---------------------------------------------------------------------------
// P1-R9-SPEED-2b: 3 处 IME 组合守卫 (isComposing || keyCode === 229)
// ---------------------------------------------------------------------------
test("P1-R9-SPEED-2b: quick-actions-ui 与 favorites-host 3 处输入拦截 IME 组合键", (t) => {
    const dialogs = [];
    withSiyuanStub(t, dialogs);
    const dom = new JSDOM("<!doctype html><body><button id=\"trigger\"></button><div id=\"host\"></div></body>");
    global.document = dom.window.document;
    global.window = dom.window;
    global.HTMLElement = dom.window.HTMLElement;
    try {
        // 1. quick-actions-ui
        const {mountQuickActionPicker} = require("../src/quick-actions-ui.js");
        const trigger = dom.window.document.getElementById("trigger");
        const pickerHost = dom.window.document.getElementById("host");
        let picked = 0;
        mountQuickActionPicker({
            trigger,
            host: pickerHost,
            candidates: [{id: "c1", label: "打开设置", group: "常用"}],
            searchPlaceholder: "搜索",
            emptyText: "无",
            onSelect: () => { picked += 1; },
        });
        const picker = dom.window.document.querySelector(".sw-setting__quick-picker");
        const search = picker.querySelector("input");
        search.focus();
        // 发送 isComposing=true 的 Enter 与 keyCode=229 的 Escape，均不得触发选择或关闭
        search.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", isComposing: true, bubbles: true}));
        assert.equal(picked, 0, "IME 组合态 Enter 不得触发选中动作");
        assert.ok(picker.isConnected, "IME 组合态 Enter 不得关闭选择器");
        search.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Escape", keyCode: 229, bubbles: true}));
        assert.ok(picker.isConnected, "IME 组合态(keyCode=229) Escape 不得关闭选择器");
        picker.remove();

        // 2 & 3. favorites-host 两处分组弹窗
        const {FavoritesHostRuntime} = require("../src/runtime/favorites-host.ts");
        let addFavGroupCalls = 0;
        let setFavGroupCalls = 0;
        const favHost = Object.assign(Object.create(FavoritesHostRuntime.prototype), {
            i18n: require("../src/i18n/zh-CN.json"),
            activeDialogs: new Set(),
            suspendFABForDialog: () => () => {},
            getFavoriteGroupNames: () => ["工作"],
            getFavorites: () => [],
            escapeAttr: (v) => String(v),
            pinKeyOf: (tab) => tab.id,
            titleOf: (tab) => tab.title,
            addFavoriteToGroup: () => { addFavGroupCalls += 1; },
            setFavoriteGroup: () => { setFavGroupCalls += 1; },
            applyFavItemChange: (fn) => fn(),
            refreshCardFavState: () => {},
        });
        favHost.openGroupDialog({id: "t1", title: "文档1"}, null);
        const dlg1 = dialogs[0];
        const inp1 = dlg1.element.querySelector(".sw__group-input");
        inp1.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", isComposing: true, bubbles: true}));
        inp1.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", keyCode: 229, bubbles: true}));
        assert.equal(addFavGroupCalls, 0, "openGroupDialog IME 组合 Enter 不得提前提交");
        assert.equal(dlg1.destroyed, false);
        inp1.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", isComposing: false, bubbles: true}));
        assert.equal(addFavGroupCalls, 1);

        const panel = dom.window.document.createElement("div");
        favHost.openFavoriteGroupDialog(panel, {key: "k1", title: "收藏1", group: ""}, () => {});
        const dlg2 = dialogs[1];
        const inp2 = dlg2.element.querySelector(".sw__group-input");
        inp2.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", isComposing: true, bubbles: true}));
        inp2.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", keyCode: 229, bubbles: true}));
        assert.equal(setFavGroupCalls, 0, "openFavoriteGroupDialog IME 组合 Enter 不得提前提交");
        assert.equal(dlg2.destroyed, false);
        inp2.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", isComposing: false, bubbles: true}));
        assert.equal(setFavGroupCalls, 1);
    } finally {
        delete global.document;
        delete global.window;
        delete global.HTMLElement;
        dom.window.close();
    }
});

// ---------------------------------------------------------------------------
// P1-R9-SPEED-2c: StorageSyncRuntime.restoreData 真实等待写盘完成
// ---------------------------------------------------------------------------
test("P1-R9-SPEED-2c: restoreData 必须等待磁盘写盘完成再返回 true，写盘失败返回 false", async (t) => {
    withSiyuanStub(t);
    const {StorageSyncRuntime} = require("../src/runtime/storage-sync.ts");
    const {createTieredStorageEngine} = require("../src/core/storage/tiered-storage-engine");
    let writeResolved = false;
    let releaseWrite;
    const storage = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: () => new Promise((resolve) => {
                releaseWrite = () => {
                    writeResolved = true;
                    resolve();
                };
            }),
        },
        defaultDebounceMs: 20,
    });
    const host = Object.assign(Object.create(StorageSyncRuntime.prototype), {
        isUnloading: false,
        storage,
        data: {},
        ensureTier2Loaded: async () => {},
        getSettings: () => ({snippetGist: {token: "", links: {}}}),
        updateSettings: (patch) => {
            host.data.settings = patch;
            host.saveDataDebounced("settings");
        },
        scheduleSidebarRefresh: () => {},
    });

    const restorePromise = host.restoreData({favorites: [{key: "f1", title: "A"}]});
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(writeResolved, false, "写盘未完成前 restoreData 不得提前结算");
    releaseWrite();
    const ok = await restorePromise;
    assert.equal(ok, true);
    assert.equal(writeResolved, true);

    // 写盘失败时返回 false
    const failingStorage = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async () => { throw new Error("disk full"); },
        },
        defaultDebounceMs: 20,
    });
    const failHost = Object.assign(Object.create(StorageSyncRuntime.prototype), {
        isUnloading: false,
        storage: failingStorage,
        data: {},
        ensureTier2Loaded: async () => {},
        getSettings: () => ({snippetGist: {token: "", links: {}}}),
        updateSettings: () => {},
        scheduleSidebarRefresh: () => {},
    });
    const failOk = await failHost.restoreData({favorites: [{key: "f2", title: "B"}]});
    assert.equal(failOk, false, "写盘失败时 restoreData 必须返回 false");
});

// ---------------------------------------------------------------------------
// P1-R9-SPEED-2d: onunload abort thumbApiControllers + 补齐 uninstall()
// ---------------------------------------------------------------------------
test("P1-R9-SPEED-2d: SpeedSwitchPlugin onunload 终止 thumbApiControllers 并补齐 uninstall()", async (t) => {
    withSiyuanStub(t);
    const dom = new JSDOM("<!doctype html><body></body>");
    global.document = dom.window.document;
    global.window = dom.window;
    global.HTMLElement = dom.window.HTMLElement;
    try {
        const {SpeedSwitchPlugin} = require("../src/index.ts");
        const plugin = new SpeedSwitchPlugin();
        const c1 = new AbortController();
        const c2 = new AbortController();
        plugin.thumbApiControllers.set({id: 1}, c1);
        plugin.thumbApiControllers.set({id: 2}, c2);

        assert.equal(typeof SpeedSwitchPlugin.prototype.uninstall, "function", "SpeedSwitchPlugin 必须声明 uninstall() 方法");
        await plugin.onunload();
        assert.equal(c1.signal.aborted, true, "onunload 必须对 thumbApiControllers 调用 abort()");
        assert.equal(c2.signal.aborted, true, "onunload 必须对所有 thumbApiControllers 调用 abort()");
        assert.equal(plugin.thumbApiControllers.size, 0);

        // uninstall() 在未卸载时也能安全触发清理
        const plugin2 = new SpeedSwitchPlugin();
        const c3 = new AbortController();
        plugin2.thumbApiControllers.set({id: 3}, c3);
        await plugin2.uninstall();
        assert.equal(c3.signal.aborted, true, "uninstall() 必须触发未卸载资源的清理");
    } finally {
        delete global.document;
        delete global.window;
        delete global.HTMLElement;
        dom.window.close();
    }
});

// ---------------------------------------------------------------------------
// P1-R9-SPEED-2e: @media print 隐藏悬浮球与覆盖层
// ---------------------------------------------------------------------------
test("P1-R9-SPEED-2e: _12-r54-surface-adapter.scss @media print 隐藏 .sw__floating-ball-portal 等覆盖层", () => {
    const adapterScss = readSourceText(path.join(ROOT, "src", "styles", "_12-r54-surface-adapter.scss"));
    assert.equal(
        declaresIn(adapterScss, ".sw__floating-ball-portal", /display:\s*none\s*!important/, {atRule: /print/}),
        true,
        "@media print 下必须对 .sw__floating-ball-portal 声明 display: none !important",
    );
    assert.equal(
        declaresIn(adapterScss, ".sw-fab-root", /display:\s*none\s*!important/, {atRule: /print/}),
        true,
        "@media print 下必须对 .sw-fab-root 声明 display: none !important",
    );
});

test("P2-R9-SPEED-4: parseSearchTerms 不截掉未闭合双引号末字符", () => {
    const {parseSearchTerms} = require("../src/search-model.js");
    assert.deepEqual(parseSearchTerms('"abc'), {includes: ["abc"], excludes: []});
    assert.deepEqual(parseSearchTerms('"a'), {includes: ["a"], excludes: []});
    assert.deepEqual(parseSearchTerms('"abc def'), {includes: ["abc", "def"], excludes: []});
    assert.deepEqual(parseSearchTerms('"abc"'), {includes: ["abc"], excludes: []});
    assert.deepEqual(parseSearchTerms('"'), {includes: [], excludes: []});
});

// ---------------------------------------------------------------------------
// 门禁负向验证（docs/gate-audit-checklist.md）
// ---------------------------------------------------------------------------
test("R9 门禁负向验证: 破坏关键守卫时断言必定精准报错", () => {
    assert.throws(() => {
        const brokenAdapter = readSourceText(path.join(ROOT, "src", "styles", "_12-r54-surface-adapter.scss"))
            .replace(".sw__floating-ball-portal,", ".sw__nonexistent_portal,");
        assert.equal(declaresIn(brokenAdapter, ".sw__floating-ball-portal", /display:\s*none\s*!important/, {atRule: /print/}), true);
    }, assert.AssertionError);

    assert.throws(() => {
        const brokenScss = readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss"))
            .replace("background: var(--sw-color-accent-soft, var(--sw-accent-soft));", "/* removed */");
        assert.equal(declaresIn(brokenScss, ".speed-switch.sw__mobile .sw__quick-action.sw__mobile-nav-item.is-active", /background:\s*var\(--sw-color-accent-soft,\s*var\(--sw-accent-soft\)\)/), true);
    }, assert.AssertionError);
});
