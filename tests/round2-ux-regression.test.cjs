"use strict";

const {test} = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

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
                Dialog: class {},
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                fetchPost: (_u, _d, cb) => cb?.({code: 0, data: []}),
                fetchSyncPost: async () => ({code: 0, data: []}),
                getActiveTab: () => null,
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

function installDomGlobals(t, html) {
    const prevDocument = globalThis.document;
    const prevWindow = globalThis.window;
    const prevElement = globalThis.Element;
    const prevHTMLElement = globalThis.HTMLElement;
    const prevEvent = globalThis.Event;
    const prevKeyboardEvent = globalThis.KeyboardEvent;

    const dom = new JSDOM(html);
    globalThis.document = dom.window.document;
    globalThis.window = dom.window;
    globalThis.Element = dom.window.Element;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Event = dom.window.Event;
    globalThis.KeyboardEvent = dom.window.KeyboardEvent;

    t.after(() => {
        dom.window.close();
        globalThis.document = prevDocument;
        globalThis.window = prevWindow;
        globalThis.Element = prevElement;
        globalThis.HTMLElement = prevHTMLElement;
        globalThis.Event = prevEvent;
        globalThis.KeyboardEvent = prevKeyboardEvent;
    });

    return dom;
}

test("ROUND2-SPEED-01: 切换器调整「排序方式」保留当前搜索词并重放搜索筛选", (t) => {
    const dom = installDomGlobals(t, `<!doctype html><body>
        <div class="b3-dialog">
            <div class="sw__body">
                <input class="sw__search" value="周报" />
                <button class="sw__sort-trigger"><span class="sw__sort-trigger-label"></span></button>
                <div class="sw__scroll" tabindex="0"></div>
            </div>
        </div>
    </body>`);

    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = {
        groupNone: "不分组",
        groupNotebook: "按笔记本",
        groupPath: "按路径",
        groupFavorites: "按收藏",
        groupCreatedMonth: "按创建月",
        sortMru: "最近使用",
        sortLayout: "布局顺序",
        sortLayoutDesc: "布局倒序",
        sortUpdatedDesc: "最近编辑",
        sortTitleAsc: "标题升序",
        sortTitleDesc: "标题降序",
    };

    const settings = {groupBy: "none", sortBy: "mru", showCardUpdatedBadge: false};
    plugin.getSettings = () => settings;
    plugin.updateSettings = (patch) => Object.assign(settings, patch);

    let capturedSortChange = null;
    plugin.bindSortTriggerMenu = (_el, sortCb) => {
        capturedSortChange = sortCb;
        return () => {};
    };

    const renderCalls = [];
    const applySearchCalls = [];
    plugin.renderList = (_scrollEl, _tabs, _active, _opts, sortBy) => {
        renderCalls.push(sortBy);
    };
    plugin.applySearch = (_scrollEl, input) => {
        applySearchCalls.push(input.value);
    };
    plugin.loadUpdatedMap = () => Promise.resolve({});
    plugin.bridge = {
        getAllTabs: () => [{id: "t1", title: "周报 A"}, {id: "t2", title: "周报 B"}],
        getActiveTab: () => ({id: "t1", title: "周报 A"}),
    };

    const dialog = {element: dom.window.document.querySelector(".b3-dialog"), destroy: () => {}};
    const searchInput = dom.window.document.querySelector(".sw__search");
    const sortSelect = dom.window.document.createElement("select");
    for (const v of ["mru", "titleAsc", "titleDesc", "updatedDesc"]) {
        const opt = dom.window.document.createElement("option");
        opt.value = v;
        sortSelect.appendChild(opt);
    }
    sortSelect.value = "mru";

    plugin.bindSwitcherToolbarActions(dialog, searchInput, sortSelect, {}, () => {}, {}, undefined, undefined);
    assert.equal(typeof capturedSortChange, "function");

    // 1. 通过排序回调切换排序为 titleAsc，搜索词「周报」必须保留且重放筛选
    capturedSortChange("titleAsc");
    assert.equal(settings.sortBy, "titleAsc");
    assert.equal(sortSelect.value, "titleAsc");
    assert.equal(searchInput.value, "周报", "调整排序方式后不得清空搜索词");
    assert.deepEqual(renderCalls, ["titleAsc"]);
    assert.deepEqual(applySearchCalls, ["周报"], "调整排序方式后必须保留关键词并重放 applySearch");
    const sortTrigger = dom.window.document.querySelector(".sw__sort-trigger");
    const sortLabelText = dom.window.document.querySelector(".sw__sort-trigger-label").textContent;
    assert.match(sortLabelText, /标题升序/, "排序触发器标签必须同步更新为新排序方式");
    assert.equal(sortTrigger.getAttribute("aria-label"), sortLabelText, "AXE-SW-03: 排序触发器 accessible name 必须与可见标签一致");

    // 2. 通过 sortSelect 切换为 titleDesc，同样保留搜索词并重放
    sortSelect.value = "titleDesc";
    sortSelect.dispatchEvent(new dom.window.Event("change"));
    assert.equal(searchInput.value, "周报");
    assert.deepEqual(renderCalls, ["titleAsc", "titleDesc"]);
    assert.deepEqual(applySearchCalls, ["周报", "周报"]);

    // 3. 搜索词为空且无筛选条件时，切换排序不误触发 applySearch
    searchInput.value = "";
    capturedSortChange("mru");
    assert.deepEqual(renderCalls, ["titleAsc", "titleDesc", "mru"]);
    assert.equal(applySearchCalls.length, 2);
});

test("ROUND2-SPEED-02: 搜索框 80ms 防抖期内按 Enter 先同步刷新过滤并选中目标再跳转，IME 合成期不误触发", async (t) => {
    const dom = installDomGlobals(t, `<!doctype html><body>
        <div class="sw__body">
            <div class="sw__search-wrap">
                <input class="sw__search" value="" />
                <button class="sw__search-clear fn__none" type="button"></button>
            </div>
            <div class="sw__scroll" tabindex="0">
                <div class="sw__group">
                    <div class="sw__card sw__focused" aria-current="true" data-tab-id="tab-old" data-title="旧日记" data-search-path="/旧日记"></div>
                    <div class="sw__card" data-tab-id="tab-new" data-title="周报总结" data-search-path="/周报总结"></div>
                </div>
            </div>
        </div>
    </body>`);

    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.getSettings = () => ({pinyinMatch: false});
    plugin.updateDigitBadges = () => {};

    const searchInput = dom.window.document.querySelector(".sw__search");
    const scrollElement = dom.window.document.querySelector(".sw__scroll");
    const oldCard = dom.window.document.querySelector('[data-tab-id="tab-old"]');
    const newCard = dom.window.document.querySelector('[data-tab-id="tab-new"]');

    let triggerCount = 0;
    const activatedTabIds = [];
    let closedCount = 0;

    plugin.activateCardByElement = (card, onClose) => {
        activatedTabIds.push(card?.dataset?.tabId);
        onClose?.();
    };

    plugin.bindSearchInputComposition(searchInput, () => {
        triggerCount += 1;
        plugin.filterCards(scrollElement, searchInput.value);
    }, scrollElement, () => {
        closedCount += 1;
    });

    // 1. 快打关键词「周报」，80ms 防抖定时器挂起尚未刷新（旧卡片仍可见且带 sw__focused）
    searchInput.value = "周报";
    searchInput.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    assert.equal(triggerCount, 0, "80ms 防抖期内 input 不应立即触发搜索");
    assert.equal(oldCard.classList.contains("fn__none"), false, "防抖未到期前旧卡片尚未被过滤隐藏");

    // 2. 在 80ms 内立即按 Enter：必须先取消定时器并同步 flush 过滤与焦点，再激活新页签
    const enterEvent = new dom.window.KeyboardEvent("keydown", {
        key: "Enter",
        keyCode: 13,
        isComposing: false,
        bubbles: true,
        cancelable: true,
    });
    searchInput.dispatchEvent(enterEvent);

    assert.equal(triggerCount, 1, "防抖期内按 Enter 必须同步 flush 一次 onTrigger");
    assert.equal(oldCard.classList.contains("fn__none"), true, "flush 后旧卡片必须已隐藏");
    assert.equal(newCard.classList.contains("fn__none"), false, "flush 后匹配的新卡片必须可见");
    assert.equal(newCard.classList.contains("sw__focused"), true, "新匹配卡片必须获得 sw__focused");
    assert.equal(oldCard.classList.contains("sw__focused"), false, "旧卡片必须移除 sw__focused");
    assert.deepEqual(activatedTabIds, ["tab-new"], "Enter 必须跳转到新匹配页签，绝不误跳旧页签");
    assert.equal(closedCount, 1);

    // 3. 等待超过 80ms 防抖窗口，确认原定时器已取消，不会二次触发 onTrigger
    await new Promise((r) => setTimeout(r, 110));
    assert.equal(triggerCount, 1, "已取消的防抖定时器不得重复触发");

    // 4. IME 合成期（isComposing 或 keyCode === 229）按 Enter 必须直接放行，不 flush 也不跳转
    searchInput.value = "旧";
    searchInput.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const imeEnter = new dom.window.KeyboardEvent("keydown", {
        key: "Enter",
        keyCode: 229,
        bubbles: true,
        cancelable: true,
    });
    searchInput.dispatchEvent(imeEnter);
    assert.equal(triggerCount, 1, "IME 合成期 Enter 不得提前 flush 防抖");
    assert.deepEqual(activatedTabIds, ["tab-new"], "IME 合成期 Enter 不得触发跳转");

    // 清理挂起定时器以免测试退出前泄漏
    await new Promise((r) => setTimeout(r, 110));
});
