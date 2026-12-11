"use strict";

/**
 * 剪贴板安全降级回归（移动端复制权限缺陷）：
 * 1. Clipboard API 可用且成功 → 直接写入，不触碰 execCommand；
 * 2. API 抛 NotAllowedError / SecurityError（WebView 常见）→ 临时 textarea + execCommand 成功；
 * 3. API 拒绝且 execCommand 也失败 → 返回结构化失败原因（denied），由调用方给准确文案；
 * 4. 无 Clipboard API / 非安全上下文 → 直接走 execCommand，不误报“权限被拒”；
 * 5. 失败文案按原因区分，zh/en 键集齐全。
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");
const {
    copyTextToClipboard,
    copyTextViaExecCommand,
    classifyClipboardError,
    clipboardFailureI18nKey,
    resolveClipboardFailureMessage,
} = require("../src/libs/clipboard.ts");

const zh = require("../src/i18n/zh-CN.json");
const en = require("../src/i18n/en.json");

function createDom(t, {clipboard, secure = true, execCommand} = {}) {
    const dom = new JSDOM("<!doctype html><body><button id='origin'>copy</button></body>", {url: "https://localhost"});
    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    // Node 22+ 的 globalThis.navigator 是只读 getter，直接赋值在 strict mode 下会抛错；
    // 这里用可配置定义替换成最小 navigator 替身，测试结束再还原。
    Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: clipboard !== undefined ? {clipboard} : {},
    });
    try {
        Object.defineProperty(dom.window, "isSecureContext", {configurable: true, value: secure});
    } catch {
        /* JSDOM 某些版本已是只读 getter，忽略 */
    }
    if (execCommand !== undefined) {
        dom.window.document.execCommand = execCommand;
    }
    t.after(() => {
        delete global.window;
        delete global.document;
        delete global.HTMLElement;
        if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
        else delete globalThis.navigator;
        dom.window.close();
    });
    return dom;
}

function deniedError(name = "NotAllowedError") {
    const error = new Error("clipboard denied");
    error.name = name;
    return error;
}

test("剪贴板：Clipboard API 成功时直接写入且不触发 execCommand", async (t) => {
    let written = "";
    let execCalls = 0;
    createDom(t, {
        clipboard: {writeText: async (value) => { written = value; }},
        execCommand: () => { execCalls += 1; return true; },
    });
    const result = await copyTextToClipboard("hello");
    assert.deepEqual(result, {ok: true, method: "clipboard-api"});
    assert.equal(written, "hello");
    assert.equal(execCalls, 0, "API 成功时不得再去动 textarea/execCommand");
});

test("剪贴板：API 拒绝 NotAllowedError 时降级 execCommand 并真实写入选区", async (t) => {
    let copiedFrom = "";
    const dom = createDom(t, {
        clipboard: {writeText: async () => { throw deniedError("NotAllowedError"); }},
        execCommand: (command) => {
            assert.equal(command, "copy");
            const scratch = dom.window.document.body.lastElementChild;
            assert.equal(scratch?.tagName, "TEXTAREA", "降级必须使用临时 textarea");
            copiedFrom = scratch.value;
            return true;
        },
    });
    const origin = dom.window.document.getElementById("origin");
    origin.focus();
    const result = await copyTextToClipboard("切片段内容");
    assert.deepEqual(result, {ok: true, method: "exec-command"});
    assert.equal(copiedFrom, "切片段内容");
    assert.equal(dom.window.document.querySelector("textarea"), null, "降级结束后必须移除临时 textarea");
    assert.equal(dom.window.document.activeElement, origin, "降级结束后必须把焦点还给原触发按钮");
});

test("剪贴板：两条通路都失败时返回 denied 而不是笼统失败", async (t) => {
    const dom = createDom(t, {
        clipboard: {writeText: async () => { throw deniedError("SecurityError"); }},
        execCommand: () => false,
    });
    const result = await copyTextToClipboard("x");
    assert.equal(result.ok, false);
    assert.equal(result.method, "none");
    assert.equal(result.reason, "denied");
    assert.equal(dom.window.document.querySelectorAll("textarea").length, 0, "失败也必须清理临时节点");
});

test("剪贴板：无 API / 非安全上下文直接降级，原因归为 unsupported", async (t) => {
    let copied = "";
    const dom = createDom(t, {
        secure: false,
        clipboard: {writeText: async () => { throw new Error("should not be called"); }},
        execCommand: () => {
            copied = dom.window.document.body.lastElementChild?.value || "";
            return true;
        },
    });
    const okResult = await copyTextToClipboard("局域网复制");
    assert.deepEqual(okResult, {ok: true, method: "exec-command"});
    assert.equal(copied, "局域网复制");

    dom.window.document.execCommand = () => false;
    const failedResult = await copyTextToClipboard("局域网复制");
    assert.equal(failedResult.ok, false);
    assert.equal(failedResult.reason, "unsupported", "没有 API 时不应把原因说成权限被拒");
});

test("剪贴板：execCommand 缺失时返回 unsupported 且不抛错", async (t) => {
    createDom(t, {secure: false});
    const result = await copyTextToClipboard("x");
    assert.equal(result.ok, false);
    assert.equal(result.reason, "unsupported");
    assert.equal(copyTextViaExecCommand("x"), false);
});

test("剪贴板：失败原因分类与中英文案按原因区分", () => {
    assert.equal(classifyClipboardError(deniedError("NotAllowedError"), true), "denied");
    assert.equal(classifyClipboardError(deniedError("SecurityError"), true), "denied");
    assert.equal(classifyClipboardError(new TypeError("boom"), true), "failed");
    assert.equal(classifyClipboardError(null, false), "unsupported");

    assert.equal(clipboardFailureI18nKey("unsupported"), "clipboardUnsupported");
    assert.equal(clipboardFailureI18nKey("denied"), "clipboardDenied");
    assert.equal(clipboardFailureI18nKey(undefined), "clipboardWriteFailed");

    for (const key of ["clipboardUnsupported", "clipboardDenied", "clipboardWriteFailed"]) {
        assert.ok(typeof zh[key] === "string" && zh[key].trim(), `zh-CN 缺少 ${key}`);
        assert.ok(typeof en[key] === "string" && en[key].trim(), `en 缺少 ${key}`);
    }
    assert.match(resolveClipboardFailureMessage("denied", zh), /拒绝/);
    assert.match(resolveClipboardFailureMessage("unsupported", zh), /不支持/);
    assert.match(resolveClipboardFailureMessage("failed", en), /Copy failed/);
    assert.doesNotMatch(resolveClipboardFailureMessage("denied", zh), /检查剪贴板权限/, "不得再把系统限制误述为权限问题");
});

test("复制回执：切换器卡片复制按钮只在确认写入成功后提示成功（源码契约）", () => {
    const source = readSourceText(path.join(__dirname, "..", "src", "runtime", "switcher-cards.ts"));
    const guarded = /const copied = await this\.copyToClipboard\(`siyuan:\/\/blocks\/\$\{rootId\}`, \{successReceipt: false\}\);\s*if \(copied\) lvNotify\.inline\(copyBtn/;
    assert.match(source, guarded, "卡片复制必须等待 copyToClipboard 结果，成功后才给 inline 回执");
    // 负向探针：对真实源码注入修复前的“先发成功回执、再异步复制”片段，必须不再满足门禁。
    const guardedBlock = [
        "                const copied = await this.copyToClipboard(`siyuan://blocks/${rootId}`, {successReceipt: false});",
        '                if (copied) lvNotify.inline(copyBtn, this.i18n.snippetCopied || "已复制到剪贴板");',
    ].join("\n");
    const legacyBlock = [
        "                this.copyToClipboard(`siyuan://blocks/${rootId}`);",
        '                lvNotify.inline(copyBtn, this.i18n.snippetCopied || "已复制到剪贴板");',
    ].join("\n");
    const corrupted = source.replace(guardedBlock, legacyBlock);
    assert.notEqual(corrupted, source, "负向注入必须命中真实源码片段，不能是测试内自造字符串");
    assert.doesNotMatch(corrupted, guarded, "旧的无条件成功回执必须被门禁识别为违规");
});

test("片段实验室：四个复制入口只在确认写入成功后给成功回执（源码契约）", () => {
    const source = readSourceText(path.join(__dirname, "..", "src", "snippet-studio-ui.js"));
    assert.match(
        source,
        /async function copyText\(text\) \{[\s\S]*?await copyTextToClipboard\(text\);[\s\S]*?return false;[\s\S]*?return true;/,
        "copyText 必须复用统一入口并返回 Promise<boolean>",
    );
    const entries = [
        [/copyBtn\.addEventListener\("click", \(event\) => \{\s*event\.stopPropagation\(\);\s*copyWithReceipt\(item\.content\);/, "片段库复制按钮"],
        [/if \(event\.shiftKey && String\(event\.key\)\.toLowerCase\(\) === "c"\) \{[\s\S]*?copyWithReceipt\(draft\.content \|\| editor\.value\);/, "Ctrl/Cmd+Shift+C"],
        [/storeCopyBtn\.addEventListener\("click", \(\) => \{[\s\S]*?void copyText\(storeSelection\.content\)\.then\(\(ok\) => \{\s*if \(!ok\) return;\s*storeCopyBtn\.textContent = "✓ 已复制";/, "商店复制按钮"],
        [/void copyText\(payload\)\.then\(\(ok\) => \{\s*if \(!ok\) return;\s*copyJsonBtn\.textContent = "✓ 已复制配置 JSON";/, "配置 JSON 复制按钮"],
    ];
    for (const [pattern, label] of entries) {
        assert.match(source, pattern, `${label} 必须 await 复制结果后才显示成功`);
    }
});
