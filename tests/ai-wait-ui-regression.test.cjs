"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
// 自装 TypeScript 直装器：src/snippet-studio-ui.js 运行期 require("./libs/lv-notice-kit")
// 指向 .ts，没有该 hook 时 `node --test tests/ai-wait-ui-regression.test.cjs` 会在加载阶段
// MODULE_NOT_FOUND。与 tests/run-tests.cjs 的 --require 同一实现，直接跑与本仓门禁等价。
require("./ts-register.cjs");

function setupDomEnv(t) {
    const dom = new JSDOM("<!doctype html><html><head></head><body><div id=\"root\"></div></body></html>", {
        url: "http://127.0.0.1:8000/",
    });
    const prevWin = global.window;
    const prevDoc = global.document;
    const prevHtml = global.HTMLElement;
    const prevFetch = global.fetch;
    const prevLocalStorage = global.localStorage;
    const prevRaf = global.requestAnimationFrame;

    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.localStorage = dom.window.localStorage;
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
    delete require.cache[require.resolve("../public/lv-kit-ai-hub.js")];
    require("../public/lv-kit-ai-hub.js");

    const origLoad = Module._load;
    Module._load = function (request, parent, isMain) {
        if (request === "siyuan") {
            return {
                Dialog: class {
                    constructor() {
                        this.element = dom.window.document.createElement("div");
                    }
                    destroy() {}
                },
                showMessage: () => {},
                getAllTabs: () => [],
                getActiveTab: () => null,
                openTab: () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };

    t.after(() => {
        Module._load = origLoad;
        try { dom.window.__LV_TICKER__?.destroy?.(); } catch (_) {}
        global.window = prevWin;
        global.document = prevDoc;
        global.HTMLElement = prevHtml;
        global.fetch = prevFetch;
        global.localStorage = prevLocalStorage;
        global.requestAnimationFrame = prevRaf;
        dom.window.close();
    });

    return {dom, document: dom.window.document};
}

test("AIWAIT-SPEED-001: Snippet Studio AI 在首包到达前挂载 .lv-ai-thinking，首包到达后切为流式 textarea", async (t) => {
    const {dom, document} = setupDomEnv(t);
    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");

    let capturedOpts = null;
    let resolveAi;
    const ai = {
        cancel: () => {},
        dispose: () => {},
        generate: (opts) => {
            capturedOpts = opts;
            return new Promise((resolve) => { resolveAi = resolve; });
        },
    };
    const controller = mountSnippetStudio(document.getElementById("root"), {
        i18n,
        ai,
        store: {read: async () => [], dispose: () => {}},
    });
    await controller.ready;

    const prompt = document.querySelector(".sw-studio__prompt");
    prompt.value = "生成一个卡片边框样式";
    prompt.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const consent = document.querySelector(".sw-studio__ai > .sw-studio__consent input");
    consent.checked = true;
    consent.dispatchEvent(new dom.window.Event("change", {bubbles: true}));

    const sendBtn = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetAISend);
    sendBtn.click();

    const thinkingHost = document.querySelector(".sw-studio__ai-thinking");
    const aiResult = document.querySelector(".sw-studio__ai-result");
    assert.equal(thinkingHost.hidden, false, "首包到达前思考卡容器必须可见");
    assert.ok(thinkingHost.querySelector(".lv-ai-thinking"), "必须挂载设计态 .lv-ai-thinking 卡片");
    assert.equal(aiResult.hidden, true, "首包到达前不得展示空白 readonly textarea");
    assert.ok(capturedOpts.signal instanceof AbortSignal, "必须透传 AbortSignal 到 ai.generate");

    // 模拟首个流式 token 到达
    capturedOpts.onToken(".card { border-radius: 10px; }");
    assert.equal(thinkingHost.hidden, true, "收到首包 token 后必须隐藏思考卡");
    assert.equal(thinkingHost.querySelector(".lv-ai-thinking"), null, "收到首包 token 后必须销毁思考卡 DOM");
    assert.equal(aiResult.hidden, false, "收到首包 token 后必须平滑切为流式 textarea");
    assert.equal(aiResult.value, ".card { border-radius: 10px; }");

    resolveAi({type: "css", content: ".card { border-radius: 10px; }"});
    await new Promise((r) => setTimeout(r, 10));
    controller.dispose();
});

test("AIWAIT-SPEED-003: 思源未配置 AI（数据层 ai_unavailable）时结束等待态、显示可读错误并给出重试入口", async (t) => {
    const {dom, document} = setupDomEnv(t);
    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");

    const ai = {
        cancel: () => {},
        dispose: () => {},
        generate: async () => {
            const error = new Error("ai_unavailable");
            error.code = "ai_unavailable";
            throw error;
        },
    };
    const controller = mountSnippetStudio(document.getElementById("root"), {
        i18n,
        ai,
        store: {read: async () => [], dispose: () => {}},
    });
    await controller.ready;

    const prompt = document.querySelector(".sw-studio__prompt");
    prompt.value = "生成一个卡片边框样式";
    prompt.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const consent = document.querySelector(".sw-studio__ai > .sw-studio__consent input");
    consent.checked = true;
    consent.dispatchEvent(new dom.window.Event("change", {bubbles: true}));

    const sendBtn = Array.from(document.querySelectorAll(".sw-studio__ai-actions button"))
        .find((b) => b.textContent === i18n.snippetAISend);
    sendBtn.click();
    await new Promise((resolve) => setTimeout(resolve, 20));

    const thinkingHost = document.querySelector(".sw-studio__ai-thinking");
    const aiStatus = document.querySelector(".sw-studio__ai [role='status']");
    assert.equal(thinkingHost.hidden, true, "业务失败后不得继续显示 AI 思考卡");
    assert.equal(aiStatus.textContent, i18n.snippetAIUnavailable, "必须显示可读的未配置提示");
    assert.equal(aiStatus.dataset.state, "error");
    assert.equal(sendBtn.textContent, i18n.snippetAIRetry, "失败后发送按钮必须变为重试入口");
    assert.equal(sendBtn.disabled, false, "重试入口必须可点击");
    controller.dispose();
});

test("AIWAIT-SPEED-004: 只填指令未勾 AI 同意时，禁用的发送按钮旁边给出可见原因", async (t) => {
    const {dom, document} = setupDomEnv(t);
    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");

    const controller = mountSnippetStudio(document.getElementById("root"), {
        i18n,
        ai: {cancel: () => {}, dispose: () => {}, generate: async () => ({type: "css", content: ".a {}"})},
        store: {read: async () => [], dispose: () => {}},
    });
    await controller.ready;

    const prompt = document.querySelector(".sw-studio__prompt");
    prompt.value = "生成一个卡片边框样式";
    prompt.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const guard = document.querySelector(".sw-studio__ai-guard");
    const sendBtn = Array.from(document.querySelectorAll(".sw-studio__ai-actions button"))
        .find((b) => b.textContent === i18n.snippetAISend);
    assert.equal(sendBtn.disabled, true);
    assert.equal(guard.hidden, false, "按钮禁用时必须在界面上说明原因");
    assert.equal(guard.textContent, i18n.snippetAIConsentRequired);

    const consent = document.querySelector(".sw-studio__ai > .sw-studio__consent input");
    consent.checked = true;
    consent.dispatchEvent(new dom.window.Event("change", {bubbles: true}));
    assert.equal(guard.hidden, true, "勾选同意后提示必须消失");
    assert.equal(sendBtn.disabled, false);
    controller.dispose();
});

test("AIWAIT-SPEED-002: Snippet Studio AI 思考卡取消按钮联动 cancelAIButton 与 AbortSignal", async (t) => {
    const {dom, document} = setupDomEnv(t);
    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");

    let cancelCalled = 0;
    let capturedSignal = null;
    const ai = {
        cancel: () => { cancelCalled += 1; },
        dispose: () => {},
        generate: (opts) => {
            capturedSignal = opts.signal;
            return new Promise(() => {});
        },
    };
    const controller = mountSnippetStudio(document.getElementById("root"), {
        i18n,
        ai,
        store: {read: async () => [], dispose: () => {}},
    });
    await controller.ready;

    const prompt = document.querySelector(".sw-studio__prompt");
    prompt.value = "生成动画";
    prompt.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const consent = document.querySelector(".sw-studio__ai > .sw-studio__consent input");
    consent.checked = true;
    consent.dispatchEvent(new dom.window.Event("change", {bubbles: true}));

    const sendBtn = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetAISend);
    sendBtn.click();

    const cardCancel = document.querySelector(".sw-studio__ai-thinking .lv-ai-thinking__cancel");
    assert.ok(cardCancel, "思考卡必须渲染取消按钮");
    cardCancel.click();

    assert.equal(cancelCalled, 1, "点击思考卡取消按钮必须联动 ai.cancel()");
    assert.equal(capturedSignal.aborted, true, "点击取消必须中止 AbortSignal");
    assert.equal(document.querySelector(".sw-studio__ai-thinking").hidden, true);
    assert.equal(document.querySelector(".sw-studio__ai-result").hidden, true);
    controller.dispose();
});
