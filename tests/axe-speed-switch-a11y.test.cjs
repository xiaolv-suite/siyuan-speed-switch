"use strict";
// AXE-SW-01 回归：折叠态隐藏 .sw__dock-title 时，9 个内置 dock 图标按钮仍须有本地化
// aria-label 与 aria-pressed 激活态；未知/自定义面板回退到面板标题。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");
const zh = JSON.parse(fs.readFileSync(path.join(ROOT, "src/i18n/zh-CN.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(ROOT, "src/i18n/en.json"), "utf8"));

function loadSidebarRuntime() {
    const originalLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {Dialog: class {}, getAllTabs: () => [], getActiveTab: () => undefined, getActiveEditor: () => null, openTab: () => {}};
        }
        return originalLoad.apply(this, arguments);
    };
    try {
        return require("../src/runtime/protyle-sidebar-host.ts").ProtyleSidebarRuntime;
    } finally {
        Module._load = originalLoad;
    }
}

test("AXE-SW-01: 9 个内置 dock 按钮具备本地化 aria-label 与 aria-pressed 激活态", () => {
    const dom = new JSDOM("<!doctype html><body></body>");
    const previousDocument = globalThis.document;
    globalThis.document = dom.window.document;
    try {
        const ProtyleSidebarRuntime = loadSidebarRuntime();
        const types = ["file", "outline", "inbox", "bookmark", "tag", "agentChat", "graph", "globalGraph", "backlink"];
        const zhLabels = [
            zh.actionFileTree, zh.actionOutline, zh.actionInbox, zh.actionBookmark, zh.actionTag,
            zh.dockAgentChat, zh.dockGraph, zh.dockGlobalGraph, zh.actionBacklinks,
        ];
        const enLabels = [
            en.actionFileTree, en.actionOutline, en.actionInbox, en.actionBookmark, en.actionTag,
            en.dockAgentChat, en.dockGraph, en.dockGlobalGraph, en.actionBacklinks,
        ];
        for (const [index, type] of types.entries()) {
            assert.equal(typeof zhLabels[index], "string", `${type} 缺少中文 i18n 标签`);
            assert.ok(zhLabels[index].length > 0, `${type} 中文 i18n 标签不能为空`);
            assert.equal(typeof enLabels[index], "string", `${type} 缺少英文 i18n 标签`);
            assert.ok(enLabels[index].length > 0, `${type} 英文 i18n 标签不能为空`);
            const dialog = {destroy() {}};
            const hostZh = {i18n: zh, activateDock() {}};
            const active = type === "graph";
            const item = ProtyleSidebarRuntime.prototype.createDockItem.call(
                hostZh,
                {type, title: `fallback-${type}`, icon: "iconFile"},
                dialog,
                active ? type : "__inactive__",
            );
            assert.equal(item.getAttribute("aria-label"), zhLabels[index], `${type} 必须使用本地化中文 aria-label`);
            assert.equal(item.getAttribute("aria-pressed"), active ? "true" : "false", `${type} 必须表达激活态`);
            assert.equal(item.classList.contains("sw__active"), active);
            const hostEn = {i18n: en, activateDock() {}};
            const itemEn = ProtyleSidebarRuntime.prototype.createDockItem.call(
                hostEn,
                {type, title: `fallback-${type}`, icon: "iconFile"},
                dialog,
                null,
            );
            assert.equal(itemEn.getAttribute("aria-label"), enLabels[index], `${type} 必须使用本地化英文 aria-label`);
        }
        const custom = ProtyleSidebarRuntime.prototype.createDockItem.call(
            {i18n: zh, activateDock() {}},
            {type: "customDock", title: "自定义面板", icon: "iconFile"},
            {destroy() {}},
            null,
        );
        assert.equal(custom.getAttribute("aria-label"), "自定义面板", "未知 dock 类型回退到面板标题");
        assert.equal(custom.getAttribute("aria-pressed"), "false");
    } finally {
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
        dom.window.close();
    }
});
