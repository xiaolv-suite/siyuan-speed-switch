// v23 阶段 1 · 小驴雷切 S 级缺陷 R-01 / R-02 / R-03 契约与回归测试
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. R-01：源码无裸全局原生 confirm/prompt/alert；Dialog 缺失时自建 DOM alertdialog，焦点/层级/取消优先闭环；
//   2. R-02：样式不再硬编码 z-index:3100；浮层统一走 window.siyuan.zIndex 动态分配且上界 < confirm 1350；
//   3. R-03：近期搜索仅在 Enter/关面板记录并持久化、异常数据容错；焦点陷阱随节点销毁自动清理并归还焦点；
//   4. 负向验证：注入违规（恢复原生 confirm / 3100 硬编码 / 缺失销毁清理）时断言必定精准红。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {stripComments} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");

function walkSource(dir, out = []) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkSource(full, out);
        else if (/\.(ts|js)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) out.push(full);
    }
    return out;
}

function readCode(file) {
    return stripComments(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
}

const NATIVE_DIALOG_CALL = /(?<![.\w$])(?:window\.)?(?:confirm|prompt|alert)\s*\(/;

test("R-01: 源码清零裸全局原生 confirm/prompt/alert，Dialog 缺失时走自建 DOM 确认框", () => {
    const hits = [];
    for (const file of walkSource(SRC)) {
        const code = readCode(file);
        const match = code.match(NATIVE_DIALOG_CALL);
        if (match) hits.push(`${path.relative(ROOT, file)}: ${match[0]}`);
    }
    assert.deepEqual(hits, [], `不得调用原生 confirm/prompt/alert: ${hits.join("; ")}`);
    const confirmSource = readCode(path.join(SRC, "runtime", "confirm-dialog.ts"));
    assert.match(confirmSource, /openDomConfirmDialog\(/, "confirm-dialog 必须接入自建 DOM 兜底确认框");
    assert.match(confirmSource, /Promise\.resolve\(false\)/, "无 document 宿主时降级返回 false 而非原生 confirm");
    const sections = readCode(path.join(SRC, "settings-sections.ts"));
    assert.match(sections, /openDomConfirmDialog\(message, \{title, danger\}, opener, document\)/, "设置页确认框降级同样走自建 DOM 确认框");
});

test("R-01: 自建 DOM 确认框 alertdialog/默认取消焦点/Tab 闭环/确认与取消/遮罩与 Esc 均正确", async () => {
    const dom = new JSDOM("<!doctype html><html><body><button id=\"trigger\">open</button></body></html>", {url: "https://confirm.test"});
    const {window} = dom;
    const {document} = window;
    const origLoad = Module._load;
    const prevConfirm = global.confirm;
    let nativeCalled = false;
    global.confirm = () => { nativeCalled = true; throw new Error("native confirm must not be called"); };
    Module._load = function (request) {
        if (request === "siyuan") return {Dialog: undefined, showMessage: () => {}};
        return origLoad.apply(this, arguments);
    };
    try {
        const confirmPath = path.join(SRC, "runtime", "confirm-dialog.ts");
        delete require.cache[require.resolve(confirmPath)];
        const {openAsyncConfirmDialog, confirmWithDialog} = require(confirmPath);

        const opener = document.getElementById("trigger");
        opener.focus();
        const accepted = openAsyncConfirmDialog("删除该项？", {title: "危险操作", danger: true}, document);
        const overlay = document.querySelector(".sw-dialog-confirm-overlay");
        assert.ok(overlay, "Dialog 缺失时必须创建自建 DOM 确认框");
        const box = overlay.querySelector(".sw-dialog-confirm");
        assert.equal(box.getAttribute("role"), "alertdialog");
        assert.equal(box.getAttribute("aria-modal"), "true");
        assert.ok(box.getAttribute("aria-describedby"));
        assert.equal(overlay.querySelector(".sw-dialog-confirm__msg").textContent, "删除该项？");
        assert.equal(overlay.style.zIndex, "var(--lv-z-confirm,1350)");
        const buttons = overlay.querySelectorAll(".sw-dialog-confirm__actions button");
        assert.equal(buttons.length, 2);
        assert.equal(document.activeElement, buttons[0], "安全默认焦点必须落在取消键");
        const tab = new window.KeyboardEvent("keydown", {key: "Tab", bubbles: true, cancelable: true});
        buttons[0].dispatchEvent(tab);
        assert.equal(tab.defaultPrevented, true);
        assert.equal(document.activeElement, buttons[1], "Tab 在取消/确定之间闭环");
        buttons[1].click();
        assert.equal(await accepted, true, "点击确定必须 resolve(true)");
        assert.equal(document.querySelector(".sw-dialog-confirm-overlay"), null, "确认后移除确认框");
        assert.equal(document.activeElement, opener, "关闭后焦点归还触发元素");

        const rejected = openAsyncConfirmDialog("取消测试", {}, document);
        document.querySelector(".sw-dialog-confirm-overlay .b3-button--cancel").click();
        assert.equal(await rejected, false, "点击取消必须 resolve(false)");

        const escPromise = openAsyncConfirmDialog("Esc 测试", {}, document);
        document.dispatchEvent(new window.KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true}));
        assert.equal(await escPromise, false, "Esc 必须 resolve(false)");

        let fired = 0;
        confirmWithDialog("回调测试", () => { fired += 1; }, {}, document);
        document.querySelector(".sw-dialog-confirm-overlay .b3-button--cancel").click();
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(fired, 0, "取消时不得执行 onConfirmed");
        assert.equal(nativeCalled, false, "全程不得触碰原生 confirm");
        assert.equal(await openAsyncConfirmDialog("无宿主", {}, undefined), false);
    } finally {
        Module._load = origLoad;
        if (prevConfirm === undefined) delete global.confirm; else global.confirm = prevConfirm;
        dom.window.close();
    }
});

test("R-01 门禁负向验证: 恢复裸原生 confirm 必定被拦截", () => {
    const assertNoNative = (source) => assert.doesNotMatch(source, NATIVE_DIALOG_CALL);
    const injected = "function f(m){ if (typeof confirm === 'function') return confirm(m); }";
    assert.throws(() => assertNoNative(injected), assert.AssertionError);
    const confirmSource = readCode(path.join(SRC, "runtime", "confirm-dialog.ts"));
    const mutated = confirmSource.replace("return openDomConfirmDialog(message, options, opener, doc);", "return Promise.resolve(Boolean(window.confirm(message)));");
    assert.throws(() => assertNoNative(mutated), assert.AssertionError, "负向探针：注入原生 confirm 后守门必须命中");
});

test("R-02: 3100 硬编码清零，动态层级按宿主 window.siyuan.zIndex 递增且上界低于 confirm/管家确认框", () => {
    const cssHits = [];
    const walkCss = (dir) => {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walkCss(full);
            else if (/\.(scss|css)$/.test(entry.name)) {
                if (/z-index\s*:\s*3100\b/.test(fs.readFileSync(full, "utf8"))) cssHits.push(path.relative(ROOT, full));
            }
        }
    };
    walkCss(SRC);
    assert.deepEqual(cssHits, [], `不得残留 z-index:3100: ${cssHits.join(", ")}`);
    const styleFiles = [
        ["src/styles/_01-base-controls.scss", ".sw-quick-icon-picker-overlay"],
        ["src/styles/_03-switcher-mobile.scss", ".sw__mobile-sheet-overlay"],
        ["src/styles/_03-switcher-mobile.scss", ".sw__mobile-sort-overlay"],
        ["src/styles/_03-switcher-mobile.scss", ".sw__sort-menu"],
        ["src/styles/_12-r54-surface-adapter.scss", ".sw__mobile-sheet-overlay"],
        ["src/styles/_11-ui-polish.scss", ".sw__palette-backdrop"],
    ];
    for (const [rel, selector] of styleFiles) {
        const css = fs.readFileSync(path.join(ROOT, rel), "utf8");
        const start = css.indexOf(selector);
        assert.ok(start >= 0, `${rel} 缺少 ${selector}`);
        const block = css.slice(start, start + 400);
        assert.match(block, /z-index:\s*var\(--lv-z-modal,\s*1300\)/, `${selector} 必须使用低于 confirm 的兜底层级`);
    }
    const creatorContracts = [
        ["src/runtime/quick-actions-host.ts", /className = "sw-quick-icon-picker-overlay";[\s\S]{0,90}?applyDynamicOverlayLayer\(overlay\)/],
        ["src/mobile-switcher-ui.ts", /className = "sw__mobile-sort-overlay";[\s\S]{0,240}?applyDynamicOverlayLayer\(overlay\)/],
        ["src/mobile-switcher-ui.ts", /sw__mobile-sheet-overlay--nested";[\s\S]{0,90}?applyDynamicOverlayLayer\(overlay\)/],
        ["src/mobile-switcher-ui.ts", /sw__mobile-sheet-overlay--doc-tree";[\s\S]{0,90}?applyDynamicOverlayLayer\(overlay\)/],
        ["src/mobile-switcher-ui.ts", /previewOverlay\.className = "sw__mobile-sheet-overlay[\s\S]{0,220}?applyDynamicOverlayLayer\(previewOverlay\)/],
        ["src/runtime/mobile-switcher-host.ts", /className = "sw__mobile-sheet-overlay";[\s\S]{0,90}?applyDynamicOverlayLayer\(overlay\)/],
        ["src/runtime/switcher-dialog.ts", /className = "sw__sort-menu";[\s\S]{0,90}?applyDynamicOverlayLayer\(panel\)/],
        ["src/runtime/palette-host.ts", /className = "sw__palette-backdrop";[\s\S]{0,90}?applyDynamicOverlayLayer\(backdrop\)/],
        ["src/mobile-snippet-toggles.ts", /sw-mobile-snippet-overlay";[\s\S]{0,90}?applyDynamicOverlayLayer\(overlay, win\)/],
    ];
    for (const [rel, pattern] of creatorContracts) {
        assert.match(readCode(path.join(ROOT, rel)), pattern, `${rel} 浮层创建点必须接动态层级`);
    }

    const {applyDynamicOverlayLayer, resolveDynamicOverlayZIndex} = require("../src/platform-dom.js");
    const fakeWindow = {siyuan: {zIndex: 210}};
    const el = {style: {}};
    assert.equal(applyDynamicOverlayLayer(el, fakeWindow), 211);
    assert.equal(el.style.zIndex, "211");
    assert.equal(fakeWindow.siyuan.zIndex, 211, "宿主 zIndex 必须同步推进");
    const second = applyDynamicOverlayLayer({style: {}}, fakeWindow);
    assert.equal(second, 212, "后开浮层必须高于先开浮层");
    assert.equal(applyDynamicOverlayLayer({style: {}}, {siyuan: {zIndex: 9999}}), 1349, "动态层级上界 1349 低于 confirm 1350 与管家/人脉 2000");
    assert.ok(1349 < 1350 && 1349 < 2000);
    assert.equal(resolveDynamicOverlayZIndex({siyuan: {}}), 201, "缺省无宿主 zIndex 时从 201 起分配");
});

test("R-02 门禁负向验证: 注入 z-index:3100 或去掉动态接线必定精准红", () => {
    const sample = fs.readFileSync(path.join(ROOT, "src/styles/_11-ui-polish.scss"), "utf8");
    const poisoned = sample.replace("var(--lv-z-modal, 1300)", "3100");
    assert.throws(() => assert.doesNotMatch(poisoned, /z-index\s*:\s*3100\b/), assert.AssertionError);
    const palette = readCode(path.join(ROOT, "src/runtime/palette-host.ts"));
    assert.throws(() => {
        assert.match(palette.replace("applyDynamicOverlayLayer(backdrop);", ""), /className = "sw__palette-backdrop";[\s\S]{0,90}?applyDynamicOverlayLayer\(backdrop\)/);
    }, assert.AssertionError);
});

test("R-03: 近期搜索仅在 Enter/关面板记录并持久化，异常数据容错且重开可恢复", () => {
    const {normalizeRecentSearchQueries, normalizeSettings} = require("../src/settings-model.js");
    assert.deepEqual(normalizeRecentSearchQueries(undefined), []);
    assert.deepEqual(normalizeRecentSearchQueries("bad"), []);
    assert.deepEqual(
        normalizeRecentSearchQueries([null, 123, "", "a", "  ab  ", "ab", "cd", "ef", "gh", "ij", "kl"]),
        ["ab", "cd", "ef", "gh", "ij"],
        "异常类型过滤、去重、长度<2 忽略、最多 5 条",
    );
    assert.equal(normalizeRecentSearchQueries(["x".repeat(300)])[0].length, 120, "单条查询词限长 120");
    const settings = normalizeSettings({recentSearchQueries: ["项目", 42, "  ", "项目", "周报"]});
    assert.deepEqual(settings.recentSearchQueries, ["项目", "周报"], "settings 归一必须容错并去重");

    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") return {
            Dialog: class {},
            getActiveTab: () => undefined,
            openTab: async () => {},
            showMessage: () => {},
            getAllTabs: () => [],
            Menu: class { addItem() {} open() {} },
            getFrontend: () => "desktop",
        };
        return origLoad.apply(this, arguments);
    };
    let DocSearchHostRuntime;
    try {
        ({DocSearchHostRuntime} = require("../src/runtime/doc-search-host.ts"));
    } finally {
        Module._load = origLoad;
    }
    const saves = [];
    const host = Object.assign(Object.create(DocSearchHostRuntime.prototype), {
        recentSearchQueries: [],
        data: {},
        settingsCache: {},
        saveDataDebounced: (key) => saves.push(key),
        getSettings: () => ({recentSearchQueries: host.recentSearchQueries}),
        updateSettings: () => { throw new Error("real host must persist directly without triggering settings refresh"); },
    });
    host.recordRecentSearchQuery(" alpha ");
    host.recordRecentSearchQuery("a");
    host.recordRecentSearchQuery("beta");
    assert.deepEqual(host.recentSearchQueries, ["beta", "alpha"], "近期搜索记录顺序正确且过滤单字符");
    assert.deepEqual(host.data.sw_settings.recentSearchQueries, ["beta", "alpha"], "必须写入持久化 settings 数据");
    assert.equal(host.settingsCache, null, "写入后失效 settings 缓存");
    assert.deepEqual(saves, ["sw_settings", "sw_settings"]);
    host.recordRecentSearchQuery("beta");
    assert.equal(saves.length, 2, "无变化时不重复写盘");
    host.recordRecentSearchQuery("gamma");
    host.recordRecentSearchQuery("delta");
    host.recordRecentSearchQuery("epsilon");
    host.recordRecentSearchQuery("zeta");
    assert.deepEqual(host.recentSearchQueries, ["zeta", "epsilon", "delta", "gamma", "beta"], "上限 5 条，最旧淘汰");

    const reopened = Object.assign(Object.create(DocSearchHostRuntime.prototype), {
        recentSearchQueries: ["stale"],
        getSettings: () => normalizeSettings(host.data.sw_settings),
    });
    reopened.hydrateRecentSearchQueries();
    assert.deepEqual(reopened.recentSearchQueries, ["zeta", "epsilon", "delta", "gamma", "beta"], "重开后从持久化恢复近期搜索");
    const malformed = Object.assign(Object.create(DocSearchHostRuntime.prototype), {
        recentSearchQueries: [],
        getSettings: () => ({recentSearchQueries: {bad: true}}),
    });
    malformed.hydrateRecentSearchQueries();
    assert.deepEqual(malformed.recentSearchQueries, [], "持久化异常数据结构必须容错为空数组");

    const docHost = readCode(path.join(SRC, "runtime", "doc-search-host.ts"));
    assert.doesNotMatch(docHost, /applySearch[\s\S]{0,700}?recordRecentSearchQuery\?\.\(keyword\)/, "输入过程 applySearch 不得记录近期搜索");
    assert.match(docHost, /if \(event\.key === "Enter"\)[\s\S]{0,300}?this\.recordRecentSearchQuery\?\.\(input\.value\)/, "Enter 提交时必须记录近期搜索");
    assert.match(readCode(path.join(SRC, "runtime", "switcher-dialog.ts")), /if \(sceneInput\) this\.recordRecentSearchQuery\?\.\(sceneInput\.value\)/, "桌面切换器关闭时必须记录");
    assert.match(readCode(path.join(SRC, "runtime", "mobile-switcher-host.ts")), /if \(sceneInput\) this\.recordRecentSearchQuery\?\.\(sceneInput\.value\)/, "移动切换器关闭时必须记录");
    const cards = readCode(path.join(SRC, "runtime", "switcher-cards.ts"));
    assert.match(cards, /this\.recentSearchQueries = \[\];\s*recentBox\.remove\(\);\s*this\.persistRecentSearchQueries\?\.\(\);/, "清空近期搜索必须同步持久化");
    const storageSync = readCode(path.join(SRC, "runtime", "storage-sync.ts"));
    assert.ok((storageSync.match(/this\.hydrateRecentSearchQueries\?\.\(\);/g) || []).length >= 2, "启动与 onDataChanged 重载后必须回填近期搜索");
});

test("R-03: 焦点陷阱清理挂接销毁（DOM 摘除）后移除监听并归还焦点，不残留 dataset/闭包", async () => {
    const dom = new JSDOM("<!doctype html><html><body><button id=\"trigger\">open</button><div id=\"dialog\" class=\"sw-platform-dialog\"><button id=\"btn1\">1</button><button id=\"btn2\">2</button></div></body></html>");
    const {window} = dom;
    const {document} = window;
    const {trapDialogFocus, mountPlatformDialogTitleWrap, releasePlatformDialogFocusTrap} = require("../src/platform-dom.js");
    const trigger = document.getElementById("trigger");
    const dialog = document.getElementById("dialog");
    trigger.focus();
    trapDialogFocus(dialog);
    assert.equal(dialog.dataset.swFocusTrapAttached, "true");
    assert.equal(typeof dialog.__swFocusTrapCleanup, "function");
    dialog.remove();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(dialog.dataset.swFocusTrapAttached, undefined, "节点销毁后必须自动清理焦点陷阱标记");
    assert.equal(dialog.__swFocusTrapCleanup, undefined, "节点销毁后必须释放 cleanup 引用");
    assert.equal(document.activeElement, trigger, "节点销毁后焦点归还打开前元素");

    const wrapper = document.createElement("div");
    wrapper.innerHTML = '<div class="b3-dialog"><div class="b3-dialog__header"><div class="b3-dialog__title"></div></div><div class="b3-dialog__container"><button id="inner">inner</button></div></div>';
    const host = wrapper.firstElementChild;
    document.body.appendChild(host);
    trigger.focus();
    mountPlatformDialogTitleWrap(host, "标题", "", "iconSettings");
    assert.equal(host.dataset.swFocusTrapAttached, "true");
    releasePlatformDialogFocusTrap(host);
    assert.equal(host.dataset.swFocusTrapAttached, undefined, "显式释放路径同样清理登记");
    dom.window.close();

    const platformDom = readCode(path.join(SRC, "platform-dom.js"));
    assert.match(platformDom, /root\.isConnected === false\) cleanup\(\)/, "销毁兜底必须在节点脱离文档时触发 cleanup");
    assert.match(platformDom, /observer\.disconnect\(\)/, "清理必须断开 MutationObserver");
});

test("R-03 门禁负向验证: 移除销毁清理接线时断言必定精准红", () => {
    const source = readCode(path.join(SRC, "platform-dom.js"));
    const mutated = source.replace("if (root.isConnected === false) cleanup();", "/* cleanup removed */");
    assert.throws(() => {
        assert.match(mutated, /root\.isConnected === false\) cleanup\(\)/);
    }, assert.AssertionError);
    const docHost = readCode(path.join(SRC, "runtime", "doc-search-host.ts"));
    const mutatedHost = docHost.replace("this.persistRecentSearchQueries();", "/* persist removed */");
    assert.throws(() => {
        assert.match(mutatedHost, /this\.recentSearchQueries = next;\s*this\.persistRecentSearchQueries\(\);/);
    }, assert.AssertionError);
});
