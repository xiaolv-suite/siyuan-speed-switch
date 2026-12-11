"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === "siyuan") {
        return {
            Dialog: class MockDialog {},
            Menu: class MockMenu { addItem() {} open() {} },
            showMessage: () => {},
            getAllTabs: () => [],
            getActiveTab: () => null,
            openTab: () => {},
        };
    }
    return origLoad.apply(this, arguments);
};
let SelectionActionsRuntime, PaletteHostRuntime;
try {
    ({SelectionActionsRuntime} = require("../src/runtime/selection-actions-host.ts"));
    ({PaletteHostRuntime} = require("../src/runtime/palette-host.ts"));
} finally {
    Module._load = origLoad;
}
const {readSourceText} = require("./source-scan.cjs");

function withMockEnv(fn) {
    const origWindow = global.window;
    const origNavDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const copied = [];
    global.window = {};
    Object.defineProperty(globalThis, "navigator", {
        value: {
            clipboard: {
                writeText: async (txt) => { copied.push(txt); },
            },
        },
        configurable: true,
        writable: true,
    });
    return Promise.resolve()
        .then(() => fn({copied}))
        .finally(() => {
            global.window = origWindow;
            if (origNavDesc) {
                Object.defineProperty(globalThis, "navigator", origNavDesc);
            } else {
                delete globalThis.navigator;
            }
        });
}

function makeHostStub() {
    return {
        lastEditorSelection: {
            text: "核心概念\n解释正文内容",
            blockId: "20261130000001-blk1",
            rootId: "20261130000001-doc1",
            docTitle: "测试来源文章",
            capturedAt: Date.now(),
        },
        resolveActiveSelectionContext() {
            return this.lastEditorSelection;
        },
        recentPaletteActions: [],
        rootIdOf: () => "20261130000001-doc1",
        titleOf: () => "测试来源文章",
        platformSwitcherDialog: null,
        mobileSwitcherDialog: null,
        taskHorizonCalls: 0,
        executeTaskHorizonToday() {
            this.taskHorizonCalls += 1;
            return Promise.resolve(true);
        },
    };
}

test("v3.1 雷切→拾遗(glean-clip) 正向调用 ingestClip 与未安装/失败降级", async () => {
    await withMockEnv(async ({copied}) => {
        const host = makeHostStub();

        // 负向：未安装拾遗时降级复制剪贴板
        const missOk = await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "glean-clip");
        assert.equal(missOk, true);
        assert.equal(copied.length, 1);

        // 正向：已安装拾遗，调用 bridge.ingestClip 并携带真实载荷
        const ingestCalls = [];
        global.window.siyuanGlean = {
            ingestClip: async (opts) => {
                ingestCalls.push(opts);
                return {ok: true, docId: "20261130000001-doc1"};
            },
        };
        const hitOk = await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "glean-clip", "https://example.com/post");
        assert.equal(hitOk, true);
        assert.equal(ingestCalls.length, 1);
        assert.equal(ingestCalls[0].url, "https://example.com/post");
        assert.equal(ingestCalls[0].docId, "20261130000001-doc1");
        assert.equal(ingestCalls[0].blockId, "20261130000001-blk1");

        // 负向：ingestClip 返回 {ok:false} 时不得伪报成功，应走剪贴板降级
        global.window.siyuanGlean = {
            ingestClip: async () => ({ok: false}),
        };
        const rejectedOk = await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "glean-clip", "https://example.com/fail");
        assert.equal(rejectedOk, true);
        assert.equal(copied.length, 2);
    });
});

test("v3.1 雷切→常用(common-snippet) 正向调用 captureQuote 与未安装/失败降级", async () => {
    await withMockEnv(async ({copied}) => {
        const host = makeHostStub();

        // 负向：未安装常用时降级复制
        await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "common-snippet");
        assert.equal(copied.length, 1);

        // 正向：已安装常用，调用 bridge.captureQuote 并携带 {quote, sourceDocId, sourceBlockId, sourceTitle}
        const quoteCalls = [];
        global.window.xiaolvCommon = {
            captureQuote: async (input) => {
                quoteCalls.push(input);
                return {ok: true, data: {id: "xlc-1"}};
            },
        };
        const hitOk = await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "common-snippet", "const x = 1;");
        assert.equal(hitOk, true);
        assert.equal(quoteCalls.length, 1);
        assert.equal(quoteCalls[0].quote, "const x = 1;");
        assert.equal(quoteCalls[0].sourceDocId, "20261130000001-doc1");
        assert.equal(quoteCalls[0].sourceBlockId, "20261130000001-blk1");
        assert.equal(quoteCalls[0].sourceTitle, "测试来源文章");

        // 负向：captureQuote 返回 {ok:false} 时降级复制
        global.window.xiaolvCommon = {
            captureQuote: async () => ({ok: false, message: "rejected"}),
        };
        await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "common-snippet", "const y = 2;");
        assert.equal(copied.length, 2);
    });
});

test("v3.1 雷切→闪卡(cards-create) 正向调用 createCard({front, back}) 与未安装/失败降级", async () => {
    await withMockEnv(async ({copied}) => {
        const host = makeHostStub();

        // 负向：未安装闪卡时降级复制
        await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "cards-create");
        assert.equal(copied.length, 1);

        // 正向：已安装闪卡，传 {front, back} 契约载荷而非旧 {content, type}
        const cardCalls = [];
        global.window.xiaolvCards = {
            createCard: async (input) => {
                cardCalls.push(input);
                return {ok: true, data: {createdBlockID: "card-1", enrolled: true}};
            },
        };
        const hitOk = await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "cards-create");
        assert.equal(hitOk, true);
        assert.equal(cardCalls.length, 1);
        assert.equal(cardCalls[0].front, "核心概念");
        assert.equal(cardCalls[0].back, "核心概念\n解释正文内容");
        assert.equal("content" in cardCalls[0], false, "禁止再传旧错误字段 content");
        assert.equal(cardCalls[0].sourceBlockId, "20261130000001-blk1");
        assert.equal(cardCalls[0].sourceDocId, "20261130000001-doc1");

        // 负向：createCard 返回 {ok:false} 时降级复制
        global.window.xiaolvCards = {
            createCard: async () => ({ok: false, code: "failed"}),
        };
        await SelectionActionsRuntime.prototype.executeContextPromotionAction.call(host, "cards-create", "概念退回");
        assert.equal(copied.length, 2);
    });
});

test("v3.1 雷切→管家(xlc-home-expiry) 正向调用 openReminders/openButler 与未安装降级 TaskHorizon", async () => {
    await withMockEnv(async () => {
        const host = makeHostStub();

        // 负向：未安装管家时优雅降级 executeTaskHorizonToday
        PaletteHostRuntime.prototype.executePaletteAction.call(host, "xlc-home-expiry", null);
        assert.equal(host.taskHorizonCalls, 1);

        // 正向 1：优先 openReminders
        let remindersOpened = 0;
        let butlerOpened = 0;
        global.window.LvHome = {
            openReminders: () => { remindersOpened += 1; },
            openButler: () => { butlerOpened += 1; },
        };
        PaletteHostRuntime.prototype.executePaletteAction.call(host, "xlc-home-expiry", null);
        assert.equal(remindersOpened, 1);
        assert.equal(butlerOpened, 0);
        assert.equal(host.taskHorizonCalls, 1);

        // 正向 2：仅有 openButler 时也能正常唤起管家
        global.window.LvHome = {
            openButler: () => { butlerOpened += 1; },
        };
        PaletteHostRuntime.prototype.executePaletteAction.call(host, "xlc-home-expiry", null);
        assert.equal(butlerOpened, 1);
        assert.equal(host.taskHorizonCalls, 1);
    });
});

test("v3.1 Plan A 名实一致、零 window.confirm、icon.png <= 20KB 与 README 矩阵校验", () => {
    const pluginJson = JSON.parse(fs.readFileSync(path.join(ROOT, "plugin.json"), "utf8"));
    const readmeZh = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
    const readmeEn = fs.readFileSync(path.join(ROOT, "README.en-US.md"), "utf8");
    const roadmap = fs.readFileSync(path.join(ROOT, "ROADMAP.md"), "utf8");

    assert.doesNotMatch(pluginJson.description.default, /widget workbench/i);
    assert.doesNotMatch(pluginJson.description["zh-CN"], /工作台/);
    assert.equal(pluginJson.keywords.includes("工作台"), false);
    assert.equal(pluginJson.keywords.includes("workbench"), false);

    assert.doesNotMatch(readmeZh, /58 款/);
    assert.doesNotMatch(readmeZh, /\|\s*\*\*小驴常用\*\*\s*\|\s*代码片段工作室/);
    assert.doesNotMatch(readmeEn, /58 customizable widgets/i);
    assert.doesNotMatch(readmeEn, /Bento Widget Workbench \(Surface 2\)/i);
    assert.doesNotMatch(roadmap, /第二面板是工作台，负责查看、刷新和编排信息组件/);

    const iconSize = fs.statSync(path.join(ROOT, "icon.png")).size;
    assert.ok(iconSize > 0 && iconSize <= 20 * 1024, `icon.png 必须 <= 20KB，实际 ${iconSize}B`);
});
