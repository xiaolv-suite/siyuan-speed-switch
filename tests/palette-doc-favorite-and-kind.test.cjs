// WALK-LEIQIE P1-2 回归：文档搜索结果的动作画板「收藏」不得再静默空操作。
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 直接调用生产实现 PaletteHostRuntime.prototype.executePaletteAction（不重写算法）；
//   2. 文档路径（无 Tab）：toggle-fav 必须走 addFavorite/removeFavorite 并在两种状态下都持久化；
//   3. 卡片路径（有 Tab + handlers）仍委托既有回调，不误走文档路径；
//   4. 无有效 rootId 的标签/书签聚合项：openActionPaletteForDoc 返回 null 且有可见回执；
//   5. 负向验证探针独立执行（伪造动作不应被收藏分支处理）。
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

const siyuanStub = {
    Menu: class { addItem() {} open() {} },
    getAllTabs: () => [],
    getActiveTab: () => null,
    openTab: () => undefined,
};

const originalLoad = Module._load;
Module._load = function (request) {
    if (request === "siyuan") return siyuanStub;
    return originalLoad.apply(this, arguments);
};
const noticeKey = require.resolve("../src/runtime/runtime-notice.ts");
delete require.cache[noticeKey];
const {PaletteHostRuntime} = require("../src/runtime/palette-host.ts");
const {setActivePluginInstance} = require("../src/runtime/runtime-notice.ts");
Module._load = originalLoad;

const ROOT_ID = "20260101123456-docroot";

function createHost(overrides = {}) {
    const calls = {added: [], removed: [], refreshed: 0};
    const host = Object.assign(Object.create(PaletteHostRuntime.prototype), {
        isMobile: false,
        i18n: {favoriteTab: "收藏", unfavoriteTab: "取消收藏", actionPaletteEmpty: "无可用动作"},
        recentPaletteActions: [],
        platformSwitcherDialog: null,
        mobileSwitcherDialog: null,
        rootIdOf: (tab) => String(tab?.rootId || tab?.id || ""),
        titleOf: (tab) => String(tab?.title || tab?.id || ""),
        getFavorites: () => [],
        addFavorite: async (item) => { calls.added.push(item); },
        removeFavorite: async (key) => { calls.removed.push(key); },
        refreshFavSelects: () => { calls.refreshed += 1; },
        ...overrides,
    });
    return {host, calls};
}

function flushAsync() {
    return new Promise((resolve) => setTimeout(resolve, 0));
}

test("WALK-LEIQIE P1-2: 文档结果 toggle-fav 新增收藏并刷新", async (t) => {
    const messages = [];
    setActivePluginInstance({bridge: {showNotice: (message) => messages.push(message)}});
    t.after(() => setActivePluginInstance(null));
    const {host, calls} = createHost();

    PaletteHostRuntime.prototype.executePaletteAction.call(
        host, "toggle-fav", null, undefined, undefined, {rootId: ROOT_ID, title: "文档标题"},
    );
    await flushAsync();

    assert.deepEqual(calls.added, [{key: ROOT_ID, title: "文档标题", rootId: ROOT_ID, group: ""}],
        "文档路径必须按 rootId 写入收藏，而不是静默跳过");
    assert.equal(calls.removed.length, 0);
    assert.equal(calls.refreshed, 1, "收藏状态变化后必须刷新收藏下拉");
    assert.ok(messages.includes("收藏"), "必须给用户可见回执");
});

test("WALK-LEIQIE P1-2: 文档结果 toggle-fav 对已收藏项移除", async (t) => {
    setActivePluginInstance({bridge: {showNotice: () => undefined}});
    t.after(() => setActivePluginInstance(null));
    const {host, calls} = createHost({
        getFavorites: () => [{key: ROOT_ID, title: "文档标题", rootId: ROOT_ID, group: ""}],
    });

    PaletteHostRuntime.prototype.executePaletteAction.call(
        host, "toggle-fav", null, undefined, undefined, {rootId: ROOT_ID, title: "文档标题"},
    );
    await flushAsync();

    assert.deepEqual(calls.removed, [ROOT_ID], "已收藏的文档结果必须能取消收藏");
    assert.equal(calls.added.length, 0);
    assert.equal(calls.refreshed, 1);
});

test("WALK-LEIQIE P1-2: 卡片路径仍委托 onToggleFav，不误走文档收藏", async (t) => {
    setActivePluginInstance({bridge: {showNotice: () => undefined}});
    t.after(() => setActivePluginInstance(null));
    const toggled = [];
    const {host, calls} = createHost();
    const tab = {id: "tab-1", parent: {switchTab() {}}};
    const card = {querySelector: () => null};
    const handlers = {onToggleFav: (targetTab, targetCard) => toggled.push([targetTab, targetCard])};

    PaletteHostRuntime.prototype.executePaletteAction.call(
        host, "toggle-fav", tab, card, handlers, {rootId: ROOT_ID, title: "文档标题"},
    );
    await flushAsync();

    assert.equal(toggled.length, 1, "卡片路径必须调用既有 onToggleFav");
    assert.equal(calls.added.length, 0, "卡片路径不得同时写入文档收藏");
});

test("WALK-LEIQIE P1-1: 无有效文档 ID 的标签聚合项给出回执而非静默", (t) => {
    const messages = [];
    setActivePluginInstance({bridge: {showNotice: (message) => messages.push(message)}});
    t.after(() => setActivePluginInstance(null));
    const {host} = createHost();

    const handle = PaletteHostRuntime.prototype.openActionPaletteForDoc.call(host, {
        kind: "tag",
        id: "tag-读书",
        title: "#读书",
    }, undefined);

    assert.equal(handle, null, "没有文档锚点的标签项不得弹出无法执行的动作画板");
    assert.deepEqual(messages, ["无可用动作"], "必须给用户可见回执");
});

// ==================== 负向探针（门禁自查 §核心原则） ====================
test("WALK-LEIQIE negative probes: 未知动作不会触发文档收藏", async (t) => {
    setActivePluginInstance({bridge: {showNotice: () => undefined}});
    t.after(() => setActivePluginInstance(null));
    const {host, calls} = createHost();

    PaletteHostRuntime.prototype.executePaletteAction.call(
        host, "fake_non_existent_action", null, undefined, undefined, {rootId: ROOT_ID},
    );
    await flushAsync();

    assert.deepEqual(calls.added, [], "负向探针失败：未知动作被收藏分支误处理");
    assert.deepEqual(calls.removed, []);
});
