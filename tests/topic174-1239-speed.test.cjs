// topic#174 / 2026.12.39：公司主力雷切基础 + UX 回归（SS-UX-08 / SS-UX-10）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");

function withSiyuanStub(fn) {
    const origLoad = Module._load;
    const stub = {
        Dialog: class {},
        Menu: class {},
        showMessage() {},
        confirm() {},
        fetchSyncPost: async () => ({code: 0, data: {}}),
        getFrontend: () => "desktop",
        openTab() {},
    };
    Module._load = function loadWithStub(request, parent, isMain) {
        if (request === "siyuan") return stub;
        return origLoad.call(this, request, parent, isMain);
    };
    try {
        return fn();
    } finally {
        Module._load = origLoad;
    }
}

const ROOT = path.resolve(__dirname, "..");
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const zh = JSON.parse(readSrc("src/i18n/zh-CN.json"));
const en = JSON.parse(readSrc("src/i18n/en.json"));

function makeClassList() {
    const set = new Set();
    return {
        add: (...names) => names.forEach((n) => set.add(n)),
        remove: (...names) => names.forEach((n) => set.delete(n)),
        toggle: (name, force) => {
            const on = force === undefined ? !set.has(name) : Boolean(force);
            if (on) set.add(name); else set.delete(name);
            return on;
        },
        contains: (name) => set.has(name),
    };
}

test("SS-UX-08: 默认全屏配置退出全屏返回非全屏尺寸（而非仍是 100vw/100vh）", () => {
    global.window = { innerWidth: 1440, innerHeight: 900, requestAnimationFrame: (cb) => cb() };
    try {
        const {PlatformSurfaceRuntime} = withSiyuanStub(() => require(path.join(ROOT, "src/runtime/platform-surface-host.ts")));
        const host = Object.create(PlatformSurfaceRuntime.prototype);
        host.i18n = {exitFullscreen: "Exit fullscreen", enterFullscreen: "Enter fullscreen"};
        host.isMobile = false;
        const settings = {panelSizeMode: "fullscreen", panelScale: 90, dialogWidth: 880, dialogHeight: 600};

        const container = {style: {}, classList: makeClassList(), setAttribute() {}};
        const swBody = {classList: makeClassList()};
        const fsBtn = {
            attrs: {},
            handlers: {},
            setAttribute(k, v) { this.attrs[k] = v; },
            addEventListener(type, fn) { this.handlers[type] = fn; },
            click() { this.handlers.click?.(); },
        };
        const dialog = {
            element: {
                querySelector(sel) {
                    if (sel === ".sw__fullscreen-btn") return fsBtn;
                    if (sel === ".b3-dialog__container") return container;
                    if (sel === ".sw__body") return swBody;
                    return null;
                },
            },
        };
        const {SwitcherDialogRuntime} = withSiyuanStub(() => require(path.join(ROOT, "src/runtime/switcher-dialog.ts")));
        SwitcherDialogRuntime.prototype.bindSwitcherFullscreenToggle.call(host, dialog, settings, true);

        // 初始全屏 → 点退出全屏：应恢复 90% 自适应尺寸（1296×810），绝不再返回 1440×900 全屏
        fsBtn.click();
        assert.equal(container.style.width, "1296px", "退出全屏后宽度必须恢复非全屏尺寸");
        assert.equal(container.style.height, "810px", "退出全屏后高度必须恢复非全屏尺寸");
        assert.equal(container.classList.contains("sw-dialog--fullscreen"), false);
        assert.equal(fsBtn.attrs["aria-label"], "Enter fullscreen");
        assert.equal(fsBtn.attrs.title, "Enter fullscreen");

        // 再次点击进入全屏，再退出仍恢复先前记录的非全屏尺寸
        fsBtn.click();
        assert.equal(container.style.width, "100vw");
        assert.equal(container.style.height, "100dvh");
        fsBtn.click();
        assert.equal(container.style.width, "1296px");
        assert.equal(container.style.height, "810px");
        assert.equal(fsBtn.attrs["aria-label"], "Enter fullscreen");

        // 自适应模式 Open 记录尺寸后，全屏→退出恢复记录尺寸并 clamp 到当前视口
        global.window.innerWidth = 1000;
        global.window.innerHeight = 700;
        const restored = host.resolvePanelDialogSize({...settings, panelSizeMode: "fullscreen"}, false);
        assert.equal(restored.width, 1000);
        assert.equal(restored.height, 700);
        assert.equal(host.resolvePanelDialogSize(settings, true).width, 1000);
    } finally {
        delete global.window;
    }
});

test("SS-UX-10: 确认框/平台兜底不再硬编码中文默认文案，调用方走 i18n", () => {
    const confirm = readSrc("src/runtime/confirm-dialog.ts");
    assert.doesNotMatch(confirm, /options\.title\s*\|\|\s*"确认操作"/);
    assert.doesNotMatch(confirm, /options\.cancelText\s*\|\|\s*"取消"/);
    assert.doesNotMatch(confirm, /options\.confirmText\s*\|\|\s*"确定"/);
    const platformDom = readSrc("src/platform-dom.js");
    assert.doesNotMatch(platformDom, /options\.title\s*\|\|\s*"确认操作"/);
    assert.doesNotMatch(platformDom, /options\.cancelText\s*\|\|\s*"取消"/);
    assert.doesNotMatch(platformDom, /options\.confirmText\s*\|\|\s*"确定"/);
    assert.doesNotMatch(platformDom, /setAttribute\("aria-label",\s*"关闭"\)/);

    // 所有 confirmWithDialog / openAsyncConfirmDialog 业务调用传 confirm/cancel i18n 文案
    for (const rel of [
        "src/doc-search-ui.ts",
        "src/runtime/doc-search-host.ts",
        "src/runtime/capture-journal-host.ts",
        "src/runtime/document-sets-host.ts",
        "src/runtime/history-host.ts",
    ]) {
        const src = readSrc(rel);
        assert.match(src, /confirmText:\s*this\.i18n\.confirm/, `${rel} 必须传 confirmText 词库`);
        assert.match(src, /cancelText:\s*this\.i18n\.cancel/, `${rel} 必须传 cancelText 词库`);
    }
});

test("SS-UX-10: 收藏行内回执区分「已收藏/已取消收藏」，中英键对齐", () => {
    const fav = readSrc("src/runtime/favorites-host.ts");
    assert.match(fav, /favoritedInline \|\| "Favorited"/);
    assert.match(fav, /unfavoritedInline \|\| "Unfavorited"/);
    assert.doesNotMatch(fav, /this\.i18n\.favoriteTab \|\| "已收藏"/);
    assert.doesNotMatch(fav, /this\.i18n\.unfavoriteTab \|\| "已取消收藏"/);
    for (const key of ["favoritedInline", "unfavoritedInline"]) {
        assert.ok(zh[key], `zh.${key}`);
        assert.ok(en[key], `en.${key}`);
        assert.ok(!/[\u4e00-\u9fff]/.test(en[key]), `en.${key} 不得含中文`);
    }
    assert.equal(zh.favoritedInline, "已收藏");
    assert.equal(zh.unfavoritedInline, "已取消收藏");
    // 核心确认/取消词库存在且英文侧无中文
    for (const key of ["confirm", "cancel", "close"]) {
        assert.ok(zh[key] && en[key], `i18n ${key}`);
        assert.ok(!/[\u4e00-\u9fff]/.test(en[key]), `en.${key} 不得含中文`);
    }
});

test("SS-UX-09: 批量关闭先确认，一次撤销整批恢复 N 项且 toast 与实际一致", async () => {
    const palette = readSrc("src/runtime/palette-host.ts");
    assert.match(palette, /confirmWithDialog\(confirmMessage/);
    assert.match(palette, /closeTabsConfirm/);
    assert.match(palette, /markBatchClosedTabs/);
    assert.match(palette, /receiptTemplate\.replace\("\{x\}", String\(closedCount\)\)/);

    const {MruTracker} = require(path.join(ROOT, "src/services/navigation/mru-tracker.ts"));
    const store = {};
    const opened = [];
    const messages = [];
    const storage = {
        isTier2Loaded: () => true,
        ensureTier2Loaded: async () => undefined,
        getTier1: (key, fallback) => store[key] ?? fallback,
        setTier1: (key, val) => { store[key] = val; },
        peekTier2: (key, fallback) => store[key] ?? fallback,
        setTier2Sync: (key, val) => { store[key] = val; },
        setTier2: async (key, val) => { store[key] = val; },
        saveDataDebounced: () => undefined,
    };
    const tracker = new MruTracker({
        bridge: {openTab: (arg) => { opened.push(arg.doc.id); return Promise.resolve(); }},
        storage,
        isMobile: () => false,
        getI18n: () => zh,
        showMessage: (message) => messages.push(message),
        getData: (key) => store[key],
        setData: (key, value) => { store[key] = value; },
        isTier2Ready: () => true,
    });
    tracker.markBatchClosedTabs([
        {rootId: "20261224000001-aaaaaaa", title: "甲文档"},
        {rootId: "20261224000002-bbbbbbb", title: "乙文档"},
        {rootId: "20261224000003-ccccccc", title: "丙文档"},
    ]);
    assert.equal(tracker.getClosedHistory().length, 3, "批量关闭三项均应进入关闭历史");
    assert.equal(tracker.undoLastClosedTab(), true);
    assert.deepEqual(opened, [
        "20261224000001-aaaaaaa",
        "20261224000002-bbbbbbb",
        "20261224000003-ccccccc",
    ], "一次撤销必须恢复整批 N 项");
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(tracker.getClosedHistory().length, 0, "撤销后关闭历史应清空整批");
    assert.equal(messages[messages.length - 1], "已恢复 3 个页签");
    assert.equal(zh.restoredClosedTabs, "已恢复 {x} 个页签");
    assert.equal(en.restoredClosedTabs, "Restored {x} closed tabs");
    // 收藏内联回执语义与 favorites-host 统一
    const cards = readSrc("src/runtime/switcher-cards.ts");
    assert.match(cards, /unfavoritedInline \|\| "Unfavorited"/);
    assert.match(cards, /favoritedInline \|\| "Favorited"/);
});

test("SS-UX-06: 呼出默认聚焦搜索框 + 读屏首卡播报区", () => {
    const dialog = readSrc("src/runtime/switcher-dialog.ts");
    assert.match(dialog, /public showSwitcher\(focusSearch = true,/);
    assert.match(dialog, /searchInput\.focus\(\)/);
    assert.match(dialog, /announceFirstSwitcherCard\?\.\(dialog, scrollElement\)/);
    assert.match(dialog, /\.sw__sr-announce/);
    const index = readSrc("src/index.ts");
    assert.match(index, /public showSwitcher\(focusSearch = true,/);
    assert.match(index, /this\.showSwitcher\(true, nextReturnTo, nextContext\)/);
    const surface = readSrc("src/surfaces/switcher/switcher-surface.ts");
    assert.match(surface, /class="sw__sr-announce" role="status" aria-live="polite" aria-atomic="true"/);
    const style = readSrc("src/styles/_13-doc-tree.scss");
    assert.match(style, /\.sw__sr-announce\s*\{/);
});

test("切换器专项：switcherLayout 归一化/clamp、默认比例与中栏保底折右轨", () => {
    const withSiyuan = withSiyuanStub;
    const layout = withSiyuan(() => require(path.join(ROOT, "src/settings-model.js")));
    assert.deepEqual(layout.defaultSwitcherLayoutWidths(1440), {leftWidth: 245, previewWidth: 403});
    assert.deepEqual(layout.defaultSwitcherLayoutWidths(1280), {leftWidth: 218, previewWidth: 358});
    assert.deepEqual(layout.defaultSwitcherLayoutWidths(1920), {leftWidth: 300, previewWidth: 460});
    // 旧配置/缺省/非法回默认
    assert.deepEqual(layout.normalizeSwitcherLayout(undefined), {leftWidth: 0, previewWidth: 0});
    assert.deepEqual(layout.normalizeSwitcherLayout({leftWidth: 999, previewWidth: -5}), {leftWidth: 360, previewWidth: 0});
    assert.deepEqual(layout.normalizeSwitcherLayout({leftWidth: 50, previewWidth: 999}), {leftWidth: 200, previewWidth: 520});
    // settings normalize 持久化保留合法宽度并夹紧
    const {normalizeSettings} = require(path.join(ROOT, "src/settings-model.js"));
    assert.deepEqual(normalizeSettings({switcherLayout: {leftWidth: 300.4, previewWidth: 480.6}}).switcherLayout, {leftWidth: 300, previewWidth: 481});
    assert.deepEqual(normalizeSettings({}).switcherLayout, {leftWidth: 0, previewWidth: 0});
    // 中栏 min 420：1440 默认满足；窄屏折右 40 轨
    assert.equal(layout.fitSwitcherLayoutWidths({leftWidth: 245, previewWidth: 403}, 1440).previewRail, false);
    const rail = layout.fitSwitcherLayoutWidths({leftWidth: 300, previewWidth: 520}, 1100);
    assert.equal(rail.previewRail, true);
    assert.equal(rail.previewWidth, 40);
    assert.ok(1100 - rail.leftWidth - rail.previewWidth >= 420);
});

test("切换器专项：分隔条 DOM/ARIA、拖拽键盘/双击复位/设置持久化接线", () => {
    const surface = readSrc("src/surfaces/switcher/switcher-surface.ts");
    assert.match(surface, /class="sw__splitter sw__splitter--left" role="separator" aria-orientation="vertical"/);
    assert.match(surface, /data-sw-splitter="left"/);
    const controller = readSrc("src/runtime/switcher-dialog.ts");
    for (const pattern of [
        /setPointerCapture/,
        /aria-valuemin/,
        /aria-valuemax/,
        /aria-valuenow/,
        /aria-valuetext/,
        /ArrowLeft/,
        /ArrowRight/,
        /dblclick/,
        /sw__splitter--preview/,
        /sw__layout-badge/,
        /sw--layout-rail/,
        /updateSettings\?\.\(\{switcherLayout:/,
    ]) assert.match(controller, pattern, String(pattern));
    const dialog = readSrc("src/runtime/switcher-dialog.ts");
    assert.match(dialog, /mountSwitcherLayout\(this, dialog\)/);
    assert.match(dialog, /disposeSwitcherLayout\(dialog\.element\)/);
    const settings = readSrc("src/settings-sections.ts");
    assert.match(settings, /normalizeSwitcherLayout/);
    assert.match(settings, /switcherLeftWidth/);
    assert.match(settings, /switcherPreviewWidth/);
    assert.match(settings, /switcherLayoutReset/);
    const css = readSrc("src/styles/_13-doc-tree.scss");
    assert.match(css, /--sw-left-width/);
    assert.match(css, /--sw-preview-width/);
    assert.match(css, /\.sw__splitter\s*\{/);
    assert.match(css, /@container sw-r54-surface \(max-width: 560px\)/);
    assert.match(css, /pointer: coarse/);
});

test("i18n 门禁：中英文键集合对齐（雷切）", () => {
    assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
});

test("切换器专项：mountSwitcherLayout 真实拖拽 rAF 钳制、键盘、双击复位与窄屏折轨", () => {
    const {JSDOM} = require("jsdom");
    const dom = new JSDOM(`<!doctype html><html><body>
        <div class="b3-dialog">
            <div class="speed-switch">
                <div class="sw__main">
                    <div class="sw__dock"></div>
                    <div class="sw__splitter sw__splitter--left" role="separator" aria-orientation="vertical" tabindex="0"></div>
                    <div class="sw__scroll"><div class="sw__doc-results sw--with-preview"></div></div>
                </div>
            </div>
        </div>
    </body></html>`, {url: "http://127.0.0.1/"});
    const prevWin = global.window;
    const prevDoc = global.document;
    const prevRaf = global.requestAnimationFrame;
    const prevCaf = global.cancelAnimationFrame;
    const prevMO = global.MutationObserver;
    const rafQueue = [];
    const flushRaf = () => {
        while (rafQueue.length) {
            const cb = rafQueue.shift();
            cb(Date.now());
        }
    };
    dom.window.innerWidth = 1440;
    dom.window.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };
    dom.window.cancelAnimationFrame = () => undefined;
    dom.window.PointerEvent = dom.window.MouseEvent;
    global.window = dom.window;
    global.document = dom.window.document;
    global.requestAnimationFrame = dom.window.requestAnimationFrame;
    global.cancelAnimationFrame = dom.window.cancelAnimationFrame;
    global.MutationObserver = undefined;

    try {
        const {mountSwitcherLayout, disposeSwitcherLayout} = withSiyuanStub(() =>
            require(path.join(ROOT, "src/runtime/switcher-dialog.ts"))
        );
        const state = {switcherLayout: {leftWidth: 0, previewWidth: 0}};
        const host = {
            i18n: {switcherResizeTree: "Resize tree", switcherResizePreview: "Resize preview", switcherWidthDefault: "默认", switcherWidthCustom: "自定义"},
            getSettings: () => state,
            updateSettings: (patch) => { Object.assign(state, patch); },
        };
        const element = dom.window.document.querySelector(".b3-dialog");
        const root = dom.window.document.querySelector(".speed-switch");
        const left = dom.window.document.querySelector(".sw__splitter--left");
        mountSwitcherLayout(host, {element});
        flushRaf();

        // 1) 初始默认值 1440 -> 245 / 403 + ARIA 齐备
        assert.equal(root.style.getPropertyValue("--sw-left-width"), "245px");
        assert.equal(root.style.getPropertyValue("--sw-preview-width"), "403px");
        assert.equal(left.getAttribute("aria-valuenow"), "245");
        assert.equal(left.getAttribute("aria-valuetext"), "245px (默认)");
        assert.ok(dom.window.document.querySelector(".sw__splitter--preview"), "应自动挂载预览分隔条");

        // 2) 拖拽（rAF 合批 + 越界钳制 360）
        left.dispatchEvent(new dom.window.MouseEvent("pointerdown", {button: 0, clientX: 245, clientY: 200, bubbles: true, cancelable: true}));
        left.dispatchEvent(new dom.window.MouseEvent("pointermove", {button: 0, clientX: 500, clientY: 200, bubbles: true, cancelable: true}));
        flushRaf();
        assert.equal(root.style.getPropertyValue("--sw-left-width"), "360px");
        assert.equal(dom.window.document.querySelector(".sw__layout-badge").textContent, "360px");
        left.dispatchEvent(new dom.window.MouseEvent("pointerup", {button: 0, clientX: 500, clientY: 200, bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 360);
        assert.equal(left.getAttribute("aria-valuetext"), "360px (自定义)");

        // 3) 键盘 ←/→ ±16、Shift ±48、Home/End
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 344);
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowLeft", shiftKey: true, bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 296);
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Home", bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 200);
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "End", bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 360);

        // 4) 键盘 Enter / Space / 0 复位默认，aria-valuetext 区分默认/自定义；双击同样复位
        assert.equal(left.getAttribute("aria-valuetext"), "360px (自定义)");
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 0);
        assert.equal(left.getAttribute("aria-valuetext"), "245px (默认)");
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 261);
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: " ", bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 0);
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 261);
        left.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "0", bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 0);
        left.dispatchEvent(new dom.window.MouseEvent("dblclick", {bubbles: true, cancelable: true}));
        assert.equal(state.switcherLayout.leftWidth, 0);
        assert.equal(root.style.getPropertyValue("--sw-left-width"), "245px");
        assert.equal(left.getAttribute("aria-valuetext"), "245px (默认)");

        // 5) 清理：不残留预览分隔条、badge 与 CSS 变量
        disposeSwitcherLayout(element);
        assert.equal(dom.window.document.querySelector(".sw__splitter--preview"), null);
        assert.equal(dom.window.document.querySelector(".sw__layout-badge"), null);
        assert.equal(root.style.getPropertyValue("--sw-left-width"), "");
    } finally {
        global.window = prevWin;
        global.document = prevDoc;
        global.requestAnimationFrame = prevRaf;
        global.cancelAnimationFrame = prevCaf;
        global.MutationObserver = prevMO;
        dom.window.close();
    }
});
