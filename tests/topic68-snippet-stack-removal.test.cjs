// topic#68 回归：小驴雷切「连续切片暂存栈」彻底下线后
// 1. 片段实验室不再挂载暂存栈页签 / 容器；
// 2. 旧 data.json 中的 snippetStack 字段在设置归一化时静默丢弃、零报错；
// 3. 旧快捷动作中的 stack-capture 在清洗时静默移除。
const test = require("node:test");
const assert = require("node:assert/strict");
const {JSDOM} = require("jsdom");
const {readSourceFile} = require("./source-scan.cjs");

test("片段实验室源码：不再引用连续切片暂存栈入口", () => {
    const source = readSourceFile("src/snippet-studio-ui.js");
    assert.doesNotMatch(source, /snippetStack|snippet-stack|stackTabBtn|stackContainer|initStackView/);
    assert.doesNotMatch(source, /mountSnippetStackView|pushSnippetStackItem|assembleSnippetStackMarkdown/);
});

test("片段实验室挂载：只保留 AI 单标题，不再渲染暂存栈页签与容器", (t) => {
    const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', {url: "https://localhost"});
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.navigator = dom.window.navigator;
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
    const Module = require("node:module");
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                openTab: () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => {
        Module._load = origLoad;
        delete global.window;
        delete global.document;
        delete global.HTMLElement;
        delete global.navigator;
        delete global.requestAnimationFrame;
        dom.window.close();
    });
    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");
    const controller = mountSnippetStudio(dom.window.document.getElementById("root"), {
        i18n,
        getConfig: () => ({}),
        store: {
            list: async () => ({snippets: [], css: [], js: []}),
            get: async () => null,
            mutate: async () => ({}),
            dispose: () => {},
        },
        platform: null,
        onBack: () => {},
    });

    const aside = dom.window.document.querySelector(".sw-studio__ai");
    assert.ok(aside, "AI 伴侣栏必须存在");
    assert.equal(dom.window.document.querySelector(".sw-studio__stack-container"), null, "不得再挂载暂存栈容器");
    assert.equal(dom.window.document.querySelector(".sw-studio__ai-nav"), null, "只剩思源 AI 时不得渲染空 tab 切换条");
    assert.ok(aside.textContent.includes(i18n.snippetAI), "必须保留思源 AI 单标题");
    assert.equal(aside.textContent.includes("连续切片"), false, "不得残留暂存栈文案");
    controller.dispose();
});

test("旧配置兼容：snippetStack 字段被静默丢弃且初始化零报错", () => {
    const {normalizeSettings} = require("../src/settings-model.js");
    let settings;
    assert.doesNotThrow(() => {
        settings = normalizeSettings({
            snippetStack: {version: 1, items: [{id: "s1", rawFragment: "旧切片"}]},
            columns: 2,
        });
    }, "含 snippetStack 的旧配置必须可安全归一化");
    assert.equal(Object.prototype.hasOwnProperty.call(settings, "snippetStack"), false, "归一化结果不得保留 snippetStack");
    assert.equal(settings.columns, 2, "其它设置必须原样保留");
});

test("旧快捷动作兼容：stack-capture 在清洗时被静默移除", () => {
    const {sanitizeQuickActions} = require("../src/quick-actions.js");
    const result = sanitizeQuickActions([
        {id: "old-stack", kind: "builtin", value: "stack-capture", label: "原子切片入栈", targets: ["desktop"], enabled: true},
        {id: "search", kind: "builtin", value: "search", label: "搜索", targets: ["desktop"], enabled: true},
    ]);
    assert.equal(result.items.some((item) => item.value === "stack-capture"), false);
    assert.equal(result.items.some((item) => item.value === "search"), true);
});

test("选区推荐「快速记录」带入选中文本，普通入口保持空白", async () => {
    const Module = require("node:module");
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                openTab: async () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    let FloatingBallHostRuntime;
    try {
        ({FloatingBallHostRuntime} = require("../src/runtime/floating-ball-host.ts"));
    } finally {
        Module._load = origLoad;
    }
    const calls = [];
    const host = Object.create(FloatingBallHostRuntime.prototype);
    Object.assign(host, {
        floatingBallUis: new Map([["desktop", {beginExecution: () => () => {}}]]),
        floatingBallPanels: new Map([["desktop", {closeMore: () => {}}]]),
        actions: {},
        app: null,
        isMobile: false,
        i18n: {quickActionFailed: "failed", quickActionUnavailable: "unavailable"},
        getDockByType: () => undefined,
        openQuickCapture: (notebook, initialText) => calls.push([notebook, initialText]),
        resolveActiveSelectionContext: () => ({kind: "short-text", text: "被选中的正文内容"}),
    });

    host.executeFloatingBallSurfaceAction("desktop", {
        id: "quick-capture",
        kind: "builtin",
        value: "quick-capture",
        recommended: true,
        recommendReason: "short-text",
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(calls[0], ["", "被选中的正文内容"], "选区推荐必须把选中文本作为 initialText 传入");

    host.executeFloatingBallSurfaceAction("desktop", {
        id: "quick-capture",
        kind: "builtin",
        value: "quick-capture",
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(calls[1], ["", ""], "普通工具栏入口不得预填选区文本");
});
