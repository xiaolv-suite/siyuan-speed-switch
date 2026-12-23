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

test("ROUND3-SPEED-01: 移动端切换器调整排序方式保留搜索词并重放过滤排序", (t) => {
    const dom = installDomGlobals(t, `<!doctype html><body>
        <div class="b3-dialog">
            <div class="sw__mobile">
                <div class="sw__mobile-toolbar">
                    <input class="sw__search" value="周报" />
                    <button class="sw__sort-btn" type="button"></button>
                    <select class="sw__sort">
                        <option value="mru">最近使用</option>
                        <option value="titleAsc">标题升序</option>
                        <option value="titleDesc">标题降序</option>
                    </select>
                </div>
                <div class="sw__scroll" tabindex="0"></div>
            </div>
        </div>
    </body>`);

    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const {bindMobileSwitcherToolbarActions} = require("../src/mobile-switcher-ui.ts");
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = {
        setSortBy: "排序方式",
        mobileSortAndGroupTitle: "排序与分组",
        groupModeTitle: "分组方式",
        groupSortTitle: "组内排序",
        groupNotebook: "按笔记本",
        groupPath: "按路径",
        groupFavorites: "按收藏",
        groupCreatedMonth: "按创建月",
        groupNone: "不分组",
        sortMru: "最近使用",
        sortLayout: "布局顺序",
        sortLayoutDesc: "布局倒序",
        sortUpdatedDesc: "最近编辑",
        sortTitleAsc: "标题升序",
        sortTitleDesc: "标题降序",
        close: "关闭",
    };

    const settings = {groupBy: "none", sortBy: "mru"};
    plugin.getSettings = () => settings;
    plugin.updateSettings = (patch) => Object.assign(settings, patch);
    plugin.scheduleAnimationFrame = () => 1;

    const events = [];
    const dialogEl = dom.window.document.querySelector(".b3-dialog");
    const dialog = {element: dialogEl, destroy: () => {}};
    const searchInput = dom.window.document.querySelector(".sw__search");
    const sortSelect = dom.window.document.querySelector(".sw__sort");
    const sortButton = dom.window.document.querySelector(".sw__sort-btn");
    const scrollElement = dom.window.document.querySelector(".sw__scroll");
    sortSelect.value = "mru";

    const renderMobileList = () => {
        events.push({type: "render", sortBy: settings.sortBy});
    };
    plugin.applySearch = (_scrollEl, input) => {
        events.push({type: "search", query: input.value, sortBy: settings.sortBy});
    };

    const dispose = bindMobileSwitcherToolbarActions.call(
        plugin,
        dialog,
        searchInput,
        sortSelect,
        scrollElement,
        () => {},
        renderMobileList,
        null,
    );
    try {
        // 1. 通过移动端排序抽屉点击切换到「标题升序」
        sortButton.click();
        const overlay = dom.window.document.querySelector(".sw__mobile-sort-overlay");
        assert.ok(overlay, "点击排序按钮应弹出移动端排序抽屉");
        const sortMenu = overlay.querySelectorAll('[role="menu"]')[1];
        const titleAscItem = Array.from(sortMenu.querySelectorAll("button")).find((btn) => btn.textContent === "标题升序");
        assert.ok(titleAscItem);
        titleAscItem.click();

        assert.equal(settings.sortBy, "titleAsc");
        assert.equal(searchInput.value, "周报", "移动端切换排序后不得清空搜索词");
        assert.deepEqual(events, [
            {type: "render", sortBy: "titleAsc"},
            {type: "search", query: "周报", sortBy: "titleAsc"},
        ], "必须先按新排序重绘列表，再携带原搜索词重放 applySearch");

        // 2. 直接触发 sortSelect change 到「标题降序」同样保留搜索词并重放
        sortSelect.value = "titleDesc";
        sortSelect.dispatchEvent(new dom.window.Event("change"));
        assert.equal(settings.sortBy, "titleDesc");
        assert.equal(searchInput.value, "周报");
        assert.deepEqual(events.slice(2), [
            {type: "render", sortBy: "titleDesc"},
            {type: "search", query: "周报", sortBy: "titleDesc"},
        ]);
    } finally {
        dispose();
    }
});

test("SS-UX-02: 80ms 防抖窗口内清除按钮/Ctrl+U 取消挂起定时器且不二次重绘；Escape 不吞词", async (t) => {
    const dom = installDomGlobals(t, `<!doctype html><body>
        <div class="sw__body">
            <div class="sw__search-wrap">
                <input class="sw__search" value="" />
                <button class="sw__search-clear fn__none" type="button"></button>
            </div>
            <div class="sw__scroll" tabindex="0"></div>
        </div>
    </body>`);
    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    const searchInput = dom.window.document.querySelector(".sw__search");
    const clearBtn = dom.window.document.querySelector(".sw__search-clear");
    const scrollElement = dom.window.document.querySelector(".sw__scroll");

    const triggerSnapshots = [];
    plugin.bindSearchInputComposition(searchInput, () => {
        triggerSnapshots.push(searchInput.value);
    }, scrollElement, () => {});

    // 1. 快打关键词后 80ms 内点击清除按钮：立即触发 1 次空值搜索，且已取消原防抖定时器
    searchInput.value = "项目复盘";
    searchInput.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    assert.equal(triggerSnapshots.length, 0);
    assert.equal(clearBtn.classList.contains("fn__none"), false);

    clearBtn.click();
    assert.equal(searchInput.value, "");
    assert.equal(clearBtn.classList.contains("fn__none"), true);
    assert.deepEqual(triggerSnapshots, [""], "点击清除钮应立即触发 1 次清空重绘");

    await new Promise((r) => setTimeout(r, 120));
    assert.deepEqual(triggerSnapshots, [""], "清除按钮取消挂起防抖后 80ms 到期不得二次触发 onTrigger");

    // 2. Escape 不再清词：不 preventDefault，交顶层浮层关闭；挂起防抖按原词正常触发一次
    searchInput.value = "@会议纪要";
    searchInput.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    assert.equal(triggerSnapshots.length, 1);
    const escPrefixed = new dom.window.KeyboardEvent("keydown", {
        key: "Escape",
        keyCode: 27,
        isComposing: false,
        bubbles: true,
        cancelable: true,
    });
    searchInput.dispatchEvent(escPrefixed);
    assert.equal(escPrefixed.defaultPrevented, false, "搜索框不得再拦截 Escape 清词");
    assert.equal(searchInput.value, "@会议纪要", "Escape 不得改写用户关键词");
    await new Promise((r) => setTimeout(r, 120));
    assert.deepEqual(triggerSnapshots, ["", "@会议纪要"], "挂起防抖按原查询触发一次即可");

    // 3. 快打普通关键词后 80ms 内按 Ctrl+U：显式清空并立即触发 1 次，且取消挂起防抖
    searchInput.value = "待办清单";
    searchInput.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const ctrlU = new dom.window.KeyboardEvent("keydown", {
        key: "u",
        ctrlKey: true,
        keyCode: 85,
        isComposing: false,
        bubbles: true,
        cancelable: true,
    });
    searchInput.dispatchEvent(ctrlU);
    assert.equal(ctrlU.defaultPrevented, true);
    assert.equal(searchInput.value, "");
    assert.equal(clearBtn.classList.contains("fn__none"), true);
    assert.deepEqual(triggerSnapshots, ["", "@会议纪要", ""]);

    await new Promise((r) => setTimeout(r, 120));
    assert.deepEqual(triggerSnapshots, ["", "@会议纪要", ""], "Ctrl+U 清空后挂起防抖必须已被取消，绝不多余重绘");

    // 4. IME 合成期 Ctrl+U 不被吞掉且不提前清词
    searchInput.value = "nihao";
    searchInput.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const ctrlUIme = new dom.window.KeyboardEvent("keydown", {
        key: "u",
        ctrlKey: true,
        keyCode: 229,
        isComposing: true,
        bubbles: true,
        cancelable: true,
    });
    searchInput.dispatchEvent(ctrlUIme);
    assert.equal(ctrlUIme.defaultPrevented, false);
    assert.equal(searchInput.value, "nihao", "IME 合成期 Ctrl+U 不得提前清词");
    assert.equal(triggerSnapshots.length, 3);

    await new Promise((r) => setTimeout(r, 120));
    assert.equal(triggerSnapshots[triggerSnapshots.length - 1], "nihao", "合成期结束后按原查询触发一次");
});