"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");
const DOC_A = "20270102000000-aaaa001";
const BLK_1 = "20270102000001-bbbb001";
const BLK_2 = "20270102000002-bbbb002";
const BLK_3 = "20270102000003-bbbb003";

const I18N = new Proxy({}, {
    get(target, prop) {
        if (typeof prop !== "string") return undefined;
        return target[prop] ?? prop;
    },
});

const openedTabs = [];
const shownMessages = [];
const confirmCalls = [];

class MenuStub { addItem() {} addSeparator() {} open() {} close() {} }
class DialogStub {
    constructor(opts = {}) {
        this.opts = opts;
        this.element = document.createElement("div");
        this.element.innerHTML = opts.content || "";
        document.body.appendChild(this.element);
    }
    destroy() {
        this.element.remove();
        this.opts.destroyCallback?.();
    }
}

const siyuanStub = {
    Plugin: class {},
    Dialog: DialogStub,
    Menu: MenuStub,
    showMessage(msg, _ms, level) { shownMessages.push({msg, level}); },
    confirm(title, msg, cb) { confirmCalls.push({title, msg, cb}); },
    fetchSyncPost: async () => ({code: 0, data: {}}),
    getAllTabs: () => [],
    getActiveTab: () => undefined,
    openTab: async (options) => { openedTabs.push(options); },
    getFrontend: () => "desktop",
};

const originalLoad = Module._load;
Module._load = function (request) {
    if (request && String(request).endsWith(".scss")) return {};
    if (request === "siyuan") return siyuanStub;
    return originalLoad.apply(this, arguments);
};

let dom = new JSDOM("<!doctype html><body></body>", {url: "http://localhost/"});
function mountDom(html = "") {
    dom.window.close();
    dom = new JSDOM(`<!doctype html><body>${html}</body>`, {url: "http://localhost/"});
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.Element = dom.window.Element;
    global.Node = dom.window.Node;
    global.CustomEvent = dom.window.CustomEvent;
    global.Event = dom.window.Event;
    global.getComputedStyle = dom.window.getComputedStyle;
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
    global.cancelAnimationFrame = (id) => clearTimeout(id);
    return dom.window.document;
}
mountDom("");
test.after(() => { Module._load = originalLoad; dom.window.close(); });

test("T-P0-09: 同文档连续 3 次 cb-get-scroll 子块跳转始终复用单页签（即便 reuseOpenTabs 默认关闭）", async () => {
    const {openDocSearchResult} = require(path.join(ROOT, "src/doc-search-preview-pane.ts"));
    openedTabs.length = 0;
    const tabs = [{id: "tab-a", rootId: DOC_A}];
    const activated = [];
    const host = {
        app: {},
        isMobile: false,
        recentPaletteActions: [],
        i18n: I18N,
        reuseOpenTabsEnabled: () => false,
        activateTabForReuse: (rootId) => {
            const hit = tabs.find((t) => t.rootId === rootId);
            if (!hit) return false;
            activated.push(hit.id);
            return true;
        },
        mobileOpenDoc: async () => false,
    };

    for (const blk of [BLK_1, BLK_2, BLK_3]) {
        const ok = await openDocSearchResult.call(host, DOC_A, blk);
        assert.equal(ok, true);
        // Simulate SiYuan honoring removeCurrentTab: tab count remains 1.
        const last = openedTabs[openedTabs.length - 1];
        assert.equal(last.doc.id, blk);
        assert.deepEqual(last.doc.action, ["cb-get-scroll"]);
        assert.equal(last.removeCurrentTab, true, "cb-get-scroll 跳转已打开文档时必须原位替换，不得堆叠重复页签");
        if (!last.removeCurrentTab) tabs.push({id: `tab-${blk}`, rootId: DOC_A});
    }
    assert.equal(activated.length, 3);
    assert.equal(tabs.length, 1, "同文 3 次子块跳仅占 1 页签");

    // right 分屏与 preview 必须保留，不走复用去重
    openedTabs.length = 0;
    await openDocSearchResult.call(host, DOC_A, BLK_1, "right");
    assert.equal(openedTabs[0].position, "right");
    assert.equal(openedTabs[0].removeCurrentTab, undefined, "right 分屏不得被复用去重吞掉");

    openedTabs.length = 0;
    await openDocSearchResult.call(host, DOC_A, null, undefined, {preview: true});
    assert.equal(openedTabs[0].doc.mode, "preview");
    assert.equal(openedTabs[0].removeCurrentTab, undefined, "preview 打开不得被复用去重吞掉");
});

test("T-P0-09: selection-actions TaskHorizon cb-get-scroll 命中已开页签时原位跳转", async () => {
    const {SelectionActionsRuntime} = require(path.join(ROOT, "src/runtime/selection-actions-host.ts"));
    const runtime = new SelectionActionsRuntime();
    const calls = [];
    const reused = [];
    const origTaskHorizon = global.window.TaskHorizon;
    global.window.TaskHorizon = {
        getTodayTasks: async () => [{id: BLK_1, rootId: DOC_A, title: "Task 1"}],
    };
    try {
        Object.assign(runtime, {
            app: {},
            isMobile: false,
            i18n: I18N,
            activateTabForReuse: (rootId) => { reused.push(rootId); return rootId === DOC_A; },
            bridge: {openTab: async (opts) => { calls.push(opts); }},
        });
        const ok = await runtime.executeTaskHorizonTodayQuiet();
        assert.equal(ok, true);
        assert.deepEqual(reused, [DOC_A]);
        assert.equal(calls.length, 1);
        assert.deepEqual(calls[0].doc, {id: BLK_1, action: ["cb-get-scroll"]});
        assert.equal(calls[0].removeCurrentTab, true);
    } finally {
        global.window.TaskHorizon = origTaskHorizon;
    }
});

test("T-P0-09: tab-close-guard 精准区分脏表单插件页签与普通/干净页签", () => {
    const {isDirtyPluginTab, partitionTabsForBatchClose} = require(path.join(ROOT, "src/runtime/palette-host.ts"));
    const doc = mountDom("");

    // 1) 普通干净文档页签：放行
    const cleanDocPanel = doc.createElement("div");
    cleanDocPanel.innerHTML = '<div class="protyle-wysiwyg"><input value="changed-in-doc" /></div>';
    const cleanDocTab = {id: "t-doc", rootId: DOC_A, model: {rootId: DOC_A}, panelElement: cleanDocPanel};
    assert.equal(isDirtyPluginTab(cleanDocTab), false, "普通文档编辑页签不得误判为脏插件页签");

    // 2) 仅含搜索框的干净插件页签：放行
    const searchPluginPanel = doc.createElement("div");
    searchPluginPanel.innerHTML = '<div class="sw-platform-surface"><input type="search" class="sw__search" /></div>';
    const searchInput = searchPluginPanel.querySelector("input");
    searchInput.defaultValue = "";
    searchInput.value = "query";
    const cleanPluginTab = {id: "t-clean-plugin", model: {custom: {fn: () => {}}}, panelElement: searchPluginPanel};
    assert.equal(isDirtyPluginTab(cleanPluginTab), false, "插件页签搜索框输入不得误报为未保存表单");

    // 3) 含未保存 text/textarea 改动的插件页签：保护
    const dirtyInputPanel = doc.createElement("div");
    dirtyInputPanel.innerHTML = '<div class="sw-snippet-studio-host"><textarea></textarea></div>';
    const ta = dirtyInputPanel.querySelector("textarea");
    ta.defaultValue = "old";
    ta.value = "new unsaved snippet";
    const dirtyInputTab = {id: "t-dirty-input", model: {custom: {}}, panelElement: dirtyInputPanel};
    assert.equal(isDirtyPluginTab(dirtyInputTab), true);

    // 4) 显式 data-dirty / model.isDirty：保护
    const dirtyAttrPanel = doc.createElement("div");
    dirtyAttrPanel.innerHTML = '<div data-dirty="true">form</div>';
    const dirtyAttrTab = {id: "t-dirty-attr", panelElement: dirtyAttrPanel};
    assert.equal(isDirtyPluginTab(dirtyAttrTab), true);

    const dirtyFlagTab = {id: "t-dirty-flag", model: {custom: {}, isDirty: true}};
    assert.equal(isDirtyPluginTab(dirtyFlagTab), true);

    // 5) 隐藏的脏标记：不误报
    const hiddenDirtyPanel = doc.createElement("div");
    hiddenDirtyPanel.innerHTML = '<div class="fn__none" data-dirty="true"></div><div class="sw-settings"></div>';
    const hiddenDirtyTab = {id: "t-hidden-dirty", model: {custom: {}}, panelElement: hiddenDirtyPanel};
    assert.equal(isDirtyPluginTab(hiddenDirtyTab), false);

    // 6) checkbox / select 改动：保护
    const dirtySelectPanel = doc.createElement("div");
    dirtySelectPanel.innerHTML = '<form><select><option value="a" selected>A</option><option value="b">B</option></select></form>';
    const sel = dirtySelectPanel.querySelector("select");
    sel.options[0].defaultSelected = true;
    sel.options[0].selected = false;
    sel.options[1].selected = true;
    assert.equal(isDirtyPluginTab({id: "t-sel", model: {custom: {}}, panelElement: dirtySelectPanel}), true);

    const partitioned = partitionTabsForBatchClose([cleanDocTab, cleanPluginTab, dirtyInputTab, dirtyAttrTab, dirtyFlagTab]);
    assert.deepEqual(partitioned.closable.map((t) => t.id), ["t-doc", "t-clean-plugin"]);
    assert.deepEqual(partitioned.protectedDirty.map((t) => t.id), ["t-dirty-input", "t-dirty-attr", "t-dirty-flag"]);
});

test("T-P0-09: batchCloseTabsWithReport 全脏不弹销毁框、混合仅关干净项并汇报跳过数", async () => {
    const {PaletteHostRuntime} = require(path.join(ROOT, "src/runtime/palette-host.ts"));
    const {setActivePluginInstance} = require(path.join(ROOT, "src/runtime/runtime-notice.ts"));
    const doc = mountDom("");
    shownMessages.length = 0;
    confirmCalls.length = 0;
    setActivePluginInstance({
        bridge: {showNotice: (msg, _ms, level) => { shownMessages.push({msg, level}); }},
    });
    try {

    const dirtyPanel = doc.createElement("div");
    dirtyPanel.innerHTML = '<div class="sw-snippet-studio-host" data-unsaved="true"></div>';
    const tabKeep = {id: "tab-anchor", rootId: DOC_A, title: "Anchor"};
    const tabDirty = {id: "tab-dirty", model: {custom: {}}, panelElement: dirtyPanel, title: "Studio"};
    const tabClean = {id: "tab-clean", rootId: "20270102000009-cccc009", title: "Clean"};
    const closedIds = [];

    const runtime = new PaletteHostRuntime();
    Object.assign(runtime, {
        app: {},
        isMobile: false,
        recentPaletteActions: [],
        i18n: Object.assign({}, I18N, {
            closeTabsConfirm: "Close {n}",
            closeTabsConfirmDirtySkipped: "Skip {s}, close {n}",
            closeTabsDirtySkippedSuffix: " [skipped={s}]",
            skippedDirtyPluginTabsOnly: "Only dirty {s}",
            closedOtherTabsReceipt: "Closed {x}",
        }),
        currentTabs: () => [tabKeep, tabDirty],
        rootIdOf: (t) => t?.rootId || "",
        titleOf: (t) => t?.title || "",
        pinKeyOf: (t) => t?.id || "",
        getPinned: () => [],
        closeTabQuietly: async (t) => { closedIds.push(t.id); return true; },
        navigation: {markBatchClosedTabs: () => {}},
    });

    // 场景 A：仅剩脏插件页签 → 不弹销毁确认、不关任何页签
    runtime.executePaletteAction("close-other-tabs", tabKeep, null, {});
    assert.equal(doc.querySelectorAll(".sw-dialog, .b3-dialog, [role='dialog']").length, 0, "全脏时不得弹出销毁确认框");
    assert.equal(closedIds.length, 0);
    assert.equal(shownMessages.at(-1).msg, "Only dirty 1");

    // 场景 B：混合 → 确认框提示跳过 1 个且仅关 tab-clean
    runtime.currentTabs = () => [tabKeep, tabDirty, tabClean];
    runtime.executePaletteAction("close-other-tabs", tabKeep, null, {});
    const dialogText = doc.body.textContent || "";
    assert.match(dialogText, /Skip 1, close 1/, "确认框必须说明将跳过脏插件页签");
    const buttons = Array.from(doc.querySelectorAll("button"));
    const confirmBtn = buttons.find((b) => /confirm/i.test(b.textContent || "") || b.classList.contains("b3-button--text") || b.classList.contains("sw-btn--danger"));
    assert.ok(confirmBtn, "应渲染确认按钮");
    confirmBtn.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(closedIds, ["tab-clean"], "只应关闭干净页签，脏插件页签必须受保护保留");
    assert.equal(shownMessages.at(-1).msg, "Closed 1 [skipped=1]");
    } finally {
        setActivePluginInstance(null);
    }
});
