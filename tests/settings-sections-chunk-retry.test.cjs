"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {readSourceFile} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");
const zh = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "zh-CN.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "en.json"), "utf8"));

function setupDom() {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {url: "http://localhost/"});
    const prev = {
        window: global.window,
        document: global.document,
        HTMLElement: global.HTMLElement,
        Element: global.Element,
    };
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.Element = dom.window.Element;
    if (!dom.window.window.matchMedia) {
        dom.window.window.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
    }
    if (!dom.window.window.requestAnimationFrame) {
        dom.window.window.requestAnimationFrame = (fn) => setTimeout(fn, 0);
    }
    return () => {
        dom.window.close();
        for (const [key, value] of Object.entries(prev)) {
            if (value === undefined) delete global[key];
            else global[key] = value;
        }
    };
}

test("settings-sections 动态分包失败提示、重试成功与缓存复用", async () => {
    const restoreDom = setupDom();
    global.__LOG_ENABLED__ = false;
    global.__PLUGIN_VERSION__ = "test";
    const messages = [];
    const originalLoad = Module._load;
    Module._load = function loadWithMocks(request, parent, isMain) {
        if (request === "siyuan") {
            return {
                Dialog: class MockDialog { constructor() { this.element = document.createElement("div"); } },
                fetchSyncPost: async () => ({code: 0}),
            };
        }
        if (parent && parent.filename.endsWith(path.join("runtime", "settings-host.ts")) && request === "./runtime-notice") {
            return {showMessage: (...args) => messages.push(args)};
        }
        return originalLoad.apply(this, arguments);
    };
    let hostMod;
    try {
        hostMod = require("../src/runtime/settings-host.ts");
    } finally {
        Module._load = originalLoad;
    }
    const host = new hostMod.SettingsHostRuntime();
    const selected = [];
    host.isMobile = false;
    host.dialogSizeMode = "adaptive";
    host.dialogScale = 100;
    host.dialogFixedSize = {width: 800, height: 600};
    host.isUnloading = false;
    host.disposed = false;
    host.disposing = false;
    host.activeIconPickerCleanup = null;
    host.settingsDialog = null;
    host.i18n = {
        ...zh,
        settings: zh.settings,
        secAppearance: zh.secAppearance,
        secBehavior: zh.secBehavior,
        secPanels: zh.secPanels,
        secFavorites: zh.secFavorites,
        secQuickActions: zh.secQuickActions,
        secFloatingBall: zh.secFloatingBall,
        secDocumentSets: zh.secDocumentSets,
        secJournal: zh.secJournal,
        secMobile: zh.secMobile,
        secStorage: zh.secStorage,
    };
    host.getSettings = () => ({panelSizeMode: "adaptive", panelScale: 100});
    host.getPlatformShortcutBindings = () => ({switcher: "Alt+Q"});
    host.suspendFABForDialog = () => () => undefined;
    host.updateSettings = (patch) => {
        selected.push(patch);
        return patch;
    };
    host.persistSettings = async () => undefined;
    host.updateSettings = (patch) => { selected.push(patch); return patch; };
    host.scheduleAnimationFrame = (cb) => cb();

    // 第一次打开：chunk 加载失败 → 必须给用户可见错误提示，不静默无响应
    await host.openSetting();
    assert.equal(messages.length, 1, "settings-sections 失败必须调用 showMessage 提示用户");
    assert.equal(messages[0][0], zh.settingsChunkLoadFailed, "失败提示必须使用双语 i18n 文案");
    assert.equal(messages[0][2], "error", "失败提示应为 error 级别");

    // 失败后再次加载应重新发起并成功；成功后缓存复用，不再重复加载
    const fakeSections = {buildSettingsAppearance: () => ({})};
    let importerCalls = 0;
    const importer = async () => {
        importerCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return fakeSections;
    };
    const [retriedA, retriedB] = await Promise.all([hostMod.loadSettingsSections(importer), hostMod.loadSettingsSections(importer)]);
    assert.strictEqual(retriedA, fakeSections, "重试必须成功返回 settings-sections 模块");
    assert.strictEqual(retriedB, fakeSections, "并发重试必须复用同一 Promise/模块");
    assert.equal(importerCalls, 1, "并发重试只加载一次");
    const cached = await hostMod.loadSettingsSections(importer);
    assert.strictEqual(cached, fakeSections, "成功后再次调用必须直接复用缓存模块");
    assert.equal(importerCalls, 1, "缓存命中不得再次触发加载");
    assert.equal(messages.length, 1, "重试成功不应再显示失败提示");

    // 文案键在中英文均有定义
    assert.equal(typeof zh.settingsChunkLoadFailed, "string");
    assert.equal(typeof en.settingsChunkLoadFailed, "string");
    assert.ok(zh.settingsChunkLoadFailed.length > 0 && en.settingsChunkLoadFailed.length > 0);

    restoreDom();
});

test("settings-sections 失败后清空重试状态，下一次打开会重新加载（不永久缓存失败）", () => {
    const source = readSourceFile("src/runtime/settings-host.ts");
    assert.match(source, /_settingsSectionsPromise = null;/, "catch 必须清空 promise 以允许重试");
    assert.match(source, /if \(!sections\) \{\s*showMessage\(this\.i18n\.settingsChunkLoadFailed, 5000, "error"\);\s*return;\s*\}/,
        "openSetting 加载失败必须给用户可见错误提示并返回");
    assert.match(source, /await loadSettingsSections\(\)/, "openSetting 每次打开都必须重新走 loader（失败后可重试）");
});
