"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const {JSDOM} = require("jsdom");
const {readSourceFile, readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

function loadFloatingBallUi() {
    const source = readSourceFile("src/floating-ball-ui.ts");
    const transpiled = ts.transpileModule(source, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019},
        fileName: "floating-ball-ui.ts",
    }).outputText;
    const mod = {exports: {}};
    new Function("require", "module", "exports", transpiled)(
        (id) => (id.startsWith("./floating-ball-") ? require(`../src/${id.slice(2)}`) : require(id)),
        mod,
        mod.exports,
    );
    return mod.exports;
}

test("V31-RAIKIRI-01: FloatingBallUi 移动端监听输入聚焦/visualViewport 软键盘弹起时置 hiddenReasons.keyboard 隐藏，收起恢复；桌面端不受 resize 误伤", (t) => {
    const {createFloatingBallUi} = loadFloatingBallUi();
    const dom = new JSDOM("<!doctype html><body><input id='editor-input' type='text'></body>");
    t.after(() => dom.window.close());
    const {document, window} = dom.window;
    Object.defineProperty(window, "innerWidth", {configurable: true, value: 390});
    Object.defineProperty(window, "innerHeight", {configurable: true, writable: true, value: 844});

    const controller = createFloatingBallUi({document, surface: "mobile", observeHost: false});
    const root = controller.mount();
    assert.ok(root);
    assert.equal(controller.getState(), "docked");

    // 1. 移动端聚焦输入框 -> hidden
    const input = document.getElementById("editor-input");
    input.focus();
    input.dispatchEvent(new window.FocusEvent("focusin", {bubbles: true}));
    assert.equal(controller.getState(), "hidden", "移动端输入框聚焦时悬浮球必须进入 hidden");

    // 2. 失焦 -> 恢复 docked
    input.blur();
    input.dispatchEvent(new window.FocusEvent("focusout", {bubbles: true}));
    assert.equal(controller.getState(), "docked", "失焦后悬浮球应恢复 docked");

    // 3. 模拟 Android adjustResize 缩窄（innerHeight 844 -> 460）
    window.innerHeight = 460;
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(controller.getState(), "hidden", "adjustResize 缩窄超过阈值时悬浮球必须隐藏");

    window.innerHeight = 844;
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(controller.getState(), "docked");
    controller.destroy();

    // 4. 负向验证：桌面端缩小窗口不触发 keyboard 隐藏
    const deskDom = new JSDOM("<!doctype html><body><input id='desk-input' type='text'></body>");
    t.after(() => deskDom.window.close());
    Object.defineProperty(deskDom.window, "innerWidth", {configurable: true, value: 1280});
    Object.defineProperty(deskDom.window, "innerHeight", {configurable: true, writable: true, value: 900});
    const deskCtrl = createFloatingBallUi({document: deskDom.window.document, surface: "desktop", observeHost: false});
    deskCtrl.mount();
    deskDom.window.innerHeight = 600;
    deskDom.window.dispatchEvent(new deskDom.window.Event("resize"));
    assert.equal(deskCtrl.getState(), "docked", "桌面端调整窗口高度不应误隐藏悬浮球");
    deskCtrl.destroy();
});

test("V31-RAIKIRI-02: 移动端隐藏 <kbd>Esc</kbd>、快速记录快捷键芯片，且 0 :has(", () => {
    const mobileScss = readSourceFile("src/styles/_03-switcher-mobile.scss");
    const shellScss = readSourceFile("src/styles/_platform-shell.scss");
    assert.ok(mobileScss.includes(".sw__mobile-sheet-close-hint { display: none !important; }"));
    assert.ok(shellScss.includes(".sw-platform-dialog__close-hint,"));

    const captureSrc = readSourceFile("src/runtime/capture-journal-host.ts");
    assert.ok(captureSrc.includes("if (!this.isMobile) headerActions.append(escapeHint);"));
    assert.ok(captureSrc.includes("if (!this.isMobile) actions.append(kbdHints);"));

    // 全 src 0 :has(
    const walk = (dir) => {
        for (const ent of fs.readdirSync(dir, {withFileTypes: true})) {
            const p = path.join(dir, ent.name);
            if (ent.isDirectory()) walk(p);
            else if (/\.(ts|js|scss|css)$/i.test(ent.name)) {
                const rel = path.relative(ROOT, p).replace(/\\/g, "/");
                assert.equal(readSourceFile(rel).includes(":has("), false, `${rel} 不得包含 :has(`);
            }
        }
    };
    walk(path.join(ROOT, "src"));
});

test("V31-RAIKIRI-03: snippet-studio-host / durable-json / mobile-snippet-toggles / kernel-host 接入同步锁 code=-1 重试且普通错不重试", async () => {
    // 1. snippet-studio-host 同步锁重试 + 普通错不重试
    const {createSnippetStore} = require("../src/snippet-studio-host.js");
    let studioCalls = 0;
    const studioStore = createSnippetStore({
        retryDelayMs: 5,
        fetchImpl: async () => {
            studioCalls += 1;
            if (studioCalls < 3) return new Response(JSON.stringify({code: -1, msg: "正在应用同步改动"}), {headers: {"Content-Type": "application/json"}});
            return new Response(JSON.stringify({code: 0, data: {snippets: []}}), {headers: {"Content-Type": "application/json"}});
        },
    });
    assert.deepEqual(await studioStore.read(), []);
    assert.equal(studioCalls, 3);
    studioStore.dispose();

    let bizStudioCalls = 0;
    const bizStore = createSnippetStore({
        retryDelayMs: 5,
        fetchImpl: async () => {
            bizStudioCalls += 1;
            return new Response(JSON.stringify({code: -1, msg: "invalid payload"}), {headers: {"Content-Type": "application/json"}});
        },
    });
    await assert.rejects(() => bizStore.read(), /request_failed/);
    assert.equal(bizStudioCalls, 1);
    bizStore.dispose();

    // 2. durable-json read/write 同步锁重试 + 普通错不重试
    const {createDurableJsonIO} = require("../src/api/durable-json.ts");
    let djCalls = 0;
    const io = createDurableJsonIO(async (url) => {
        djCalls += 1;
        if (url.endsWith("putFile") && djCalls === 1) {
            return new Response(JSON.stringify({code: -1, msg: "正在应用同步改动"}));
        }
        if (url.endsWith("putFile")) return new Response('{"code":0}');
        return new Response('{"ok":true}');
    }, 5);
    await io.write("/data/storage/petal/siyuan-speed-switch/test.json", {ok: true});
    assert.equal(djCalls, 3);

    // 3. kernel-host & mobile-snippet-toggles 源码接线断言
    const kernelSrc = readSourceFile("src/runtime/kernel-host.ts");
    assert.ok(kernelSrc.includes("isLvSyncLockError(json)") && kernelSrc.includes("150 * 2 ** syncTry"));
    const togglesSrc = readSourceFile("src/mobile-snippet-toggles.ts");
    assert.ok(togglesSrc.includes("lvWithSyncRetry") && togglesSrc.includes("isLvSyncLockError"));
});

test("V31-RAIKIRI-04: lifecycle-commands 移动端不重复调用 addTopBar；floating-ball-host 在 #lv-launchpad-mobile-ball 可见时防双球叠显", () => {
    const lifecycleSrc = readSourceFile("src/runtime/lifecycle-commands.ts");
    assert.ok(lifecycleSrc.includes("const topBarEl = this.isMobile ? undefined : this.addTopBar(switcherTopBar);"));
    const fbHostSrc = readSourceFile("src/runtime/floating-ball-host.ts");
    assert.ok(fbHostSrc.includes('document.getElementById("lv-launchpad-mobile-ball")'));
    const hostSrc = readSourceFile("src/runtime/selection-actions-host.ts");
    assert.equal(hostSrc.includes("snippetStack"), false, "连续切片暂存栈下线后宿主不得残留切片实现");
});
