"use strict";

const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {readSourceFile, readSourceText} = require("./source-scan.cjs");
const {declaresIn} = require("./css-block-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

function installDomGlobals(t, html = "<!doctype html><body></body>") {
    const prevDocument = globalThis.document;
    const prevWindow = globalThis.window;
    const prevElement = globalThis.Element;
    const prevHTMLElement = globalThis.HTMLElement;
    const prevEvent = globalThis.Event;
    const prevKeyboardEvent = globalThis.KeyboardEvent;
    const prevRaf = globalThis.requestAnimationFrame;

    const dom = new JSDOM(html, {url: "https://localhost"});
    globalThis.document = dom.window.document;
    globalThis.window = dom.window;
    globalThis.Element = dom.window.Element;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Event = dom.window.Event;
    globalThis.KeyboardEvent = dom.window.KeyboardEvent;
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);

    t.after(() => {
        dom.window.close();
        globalThis.document = prevDocument;
        globalThis.window = prevWindow;
        globalThis.Element = prevElement;
        globalThis.HTMLElement = prevHTMLElement;
        globalThis.Event = prevEvent;
        globalThis.KeyboardEvent = prevKeyboardEvent;
        globalThis.requestAnimationFrame = prevRaf;
    });

    return dom;
}

function loadRealSpeedSwitchPlugin(t) {
    if (!require.extensions[".scss"]) require.extensions[".scss"] = () => {};
    if (!require.extensions[".css"]) require.extensions[".css"] = () => {};

    const originalRequire = Module.prototype.require;
    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            return {
                Plugin: class {
                    constructor() {
                        this.app = {plugins: []};
                        this.i18n = {};
                        this.data = {};
                        this.eventBus = {on() {}, off() {}};
                    }
                    removeDock() {}
                    removeTopBar() {}
                    addDock() {}
                    addTab() {}
                    loadData() { return Promise.resolve({}); }
                    saveData() { return Promise.resolve(); }
                    addTopBar() { return {addEventListener() {}, remove() {}}; }
                    addCommand() {}
                    addSetting() {}
                },
                Dialog: class {
                    constructor(opts = {}) {
                        const doc = globalThis.document;
                        this.element = doc.createElement("div");
                        this.element.innerHTML = opts.content || "";
                        this.destroyCallback = opts.destroyCallback;
                        doc.body.appendChild(this.element);
                    }
                    destroy() {
                        this.element.remove();
                        this.destroyCallback?.();
                    }
                },
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                fetchPost: (_u, _d, cb) => cb?.({code: 0, data: []}),
                fetchSyncPost: async () => ({code: 0, data: []}),
                getActiveTab: () => null,
                getAllTabs: () => [],
                openTab: () => {},
                getFrontend: () => "desktop",
            };
        }
        return originalRequire.apply(this, arguments);
    };
    t.after(() => {
        Module.prototype.require = originalRequire;
    });

    const mod = require("../src/index.ts");
    return mod.default || mod.SpeedSwitchPlugin || mod;
}

function contrastRatio(fgHex, bgHex) {
    const lum = (hex) => {
        const [r, g, b] = hex.slice(1).match(/../g).map((part) => {
            const v = parseInt(part, 16) / 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const l1 = lum(fgHex);
    const l2 = lum(bgHex);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function mixHex(fgHex, bgHex, fgWeight) {
    const f = fgHex.slice(1).match(/../g).map((x) => parseInt(x, 16));
    const b = bgHex.slice(1).match(/../g).map((x) => parseInt(x, 16));
    return "#" + [0, 1, 2].map((i) => Math.round(f[i] * fgWeight + b[i] * (1 - fgWeight)).toString(16).padStart(2, "0")).join("");
}

test("WALKTHROUGH-P0-1: 全仓零 window.prompt/win.prompt 调用，片段分组使用非阻塞 Dialog 输入", async (t) => {
    const srcDir = path.join(ROOT, "src");
    const stack = [srcDir];
    const promptCallers = [];
    while (stack.length > 0) {
        const dir = stack.pop();
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                stack.push(full);
            } else if (/\.(?:ts|js)$/.test(entry.name)) {
                const stripped = readSourceFile(path.relative(ROOT, full));
                if (/\b(?:window|win)\.prompt\s*\(/.test(stripped)) {
                    promptCallers.push(path.relative(ROOT, full));
                }
            }
        }
    }
    assert.deepEqual(promptCallers, [], `全仓源码不得调用 Electron 必崩的 prompt(): ${promptCallers.join(", ")}`);

    const dom = installDomGlobals(t, '<!doctype html><body><div id="root"></div></body>');
    loadRealSpeedSwitchPlugin(t);
    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");

    let groupState = null;
    const controller = mountSnippetStudio(dom.window.document.getElementById("root"), {
        i18n,
        store: {read: async () => [], dispose: () => {}},
        groups: {load: () => groupState, save: (next) => { groupState = next; }},
    });
    t.after(() => controller.dispose());
    await controller.ready;

    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetChoose).click();
    Array.from(dom.window.document.querySelectorAll("button")).find((b) => b.textContent === i18n.snippetGroupNew).click();
    const input = dom.window.document.querySelector(".sw-studio__group-prompt-input");
    assert.ok(input, "新建分组必须渲染非阻塞输入弹窗");
    input.value = "走查分组";
    input.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true}));
    assert.equal(groupState?.groups?.[0]?.name, "走查分组");
});

test("WALKTHROUGH-P0-2: 快速键入未打开文档名后立即 Enter 立即 flush 远程检索而不擦除搜索词", async (t) => {
    const dom = installDomGlobals(t, `<!doctype html><body>
        <div class="sw__body">
            <div class="sw__search-wrap">
                <input class="sw__search" value="" />
                <button class="sw__search-clear fn__none" type="button"></button>
            </div>
            <div class="sw__scroll" tabindex="0"></div>
        </div>
    </body>`);

    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = require("../src/i18n/zh-CN.json");
    const searchInput = dom.window.document.querySelector(".sw__search");
    const scrollEl = dom.window.document.querySelector(".sw__scroll");

    let remoteFlushCount = 0;
    plugin.filterCards = () => 0;
    plugin.renderUnifiedSections = () => {};
    plugin.renderSnippetSearchSection = () => {};
    plugin.renderWorkbench = () => {};
    plugin.applySearchChips = () => {};
    plugin.requestKernelJsonOutcome = async () => ({ok: true, value: {code: 0, data: []}});

    const origApply = plugin.applySearch.bind(plugin);
    plugin.applySearch = (sc, inp, onClose) => {
        origApply(sc, inp, onClose);
        const sess = plugin.docSearchState.sessions.get(sc);
        if (sess && typeof sess.flush === "function") {
            const origFlush = sess.flush;
            sess.flush = () => {
                remoteFlushCount += 1;
                origFlush();
            };
        }
    };

    const dispose = plugin.bindSearchInputComposition(searchInput, () => {
        plugin.applySearch(scrollEl, searchInput, () => {});
    }, scrollEl, () => {});
    t.after(() => dispose());

    // 1. 快打未打开文档名后立即按 Enter（80ms 防抖与 180ms 远程防抖均挂起）
    searchInput.value = "未打开检索靶标文档";
    searchInput.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const enter1 = new dom.window.KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true});
    searchInput.dispatchEvent(enter1);

    assert.equal(enter1.defaultPrevented, true);
    assert.equal(searchInput.value, "未打开检索靶标文档", "挂起态按 Enter 绝不能擦除用户输入关键词");
    assert.equal(remoteFlushCount, 1, "处于 180ms 远程防抖期按 Enter 必须立即 flush 远程检索");
    const session = plugin.docSearchState.sessions.get(scrollEl);
    assert.equal(session.timer, null, "flush 后挂起定时器必须清零");

    // 2. 在途远程检索期（controller 仍挂起或 loading 元素在场）再按 Enter 也不得擦除
    session.controller = new AbortController();
    scrollEl.innerHTML = '<div class="sw__doc-status--loading"></div>';
    searchInput.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true}));
    assert.equal(searchInput.value, "未打开检索靶标文档", "在途远程检索期按 Enter 不得误触发自愈清空");

    // 3. SS-UX-02：远程检索完成且 0 命中时按 Enter 仍为 no-op，保留关键词；清词只由显式 × 或 Ctrl/Cmd+U
    session.controller = null;
    scrollEl.innerHTML = "";
    const enterNoMatch = new dom.window.KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true});
    searchInput.dispatchEvent(enterNoMatch);
    assert.equal(enterNoMatch.defaultPrevented, true);
    assert.equal(searchInput.value, "未打开检索靶标文档", "零命中按 Enter 必须保留用户输入关键词");
    const ctrlU = new dom.window.KeyboardEvent("keydown", {key: "u", ctrlKey: true, bubbles: true, cancelable: true});
    searchInput.dispatchEvent(ctrlU);
    assert.equal(ctrlU.defaultPrevented, true);
    assert.equal(searchInput.value, "", "显式 Ctrl+U 必须清空关键词");
});

test("WALKTHROUGH-P0-3: 80ms 防抖 disposer 与 applySearch scrollElement.isConnected 守卫", async (t) => {
    const dom = installDomGlobals(t, `<!doctype html><body>
        <div class="sw__body">
            <div class="sw__search-wrap">
                <input class="sw__search" value="" />
                <button class="sw__search-clear fn__none" type="button"></button>
            </div>
            <div class="sw__scroll" tabindex="0"></div>
        </div>
    </body>`);

    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    const searchInput = dom.window.document.querySelector(".sw__search");
    const scrollEl = dom.window.document.querySelector(".sw__scroll");

    let triggers = 0;
    const dispose = plugin.bindSearchInputComposition(searchInput, () => {
        triggers += 1;
    }, scrollEl, () => {});
    assert.equal(typeof dispose, "function", "bindSearchInputComposition 必须返回清理函数");

    // 输入后立即关闭/销毁：80ms 到期后不得再触发回调
    searchInput.value = "游离防抖测试";
    searchInput.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    dispose();
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(triggers, 0, "销毁后 80ms 防抖回调不得再触发");

    // 断连 DOM 调用 applySearch：首行 isConnected 守卫直接退出，不注册孤儿会话
    scrollEl.remove();
    assert.equal(scrollEl.isConnected, false);
    plugin.applySearch(scrollEl, searchInput, () => {});
    assert.equal(plugin.docSearchState.sessions.has(scrollEl), false, "断连容器调用 applySearch 不得创建孤儿检索会话");

    // 验证三大宿主调用方均接入 disposer
    const switcherSrc = readSourceFile("src/runtime/switcher-dialog.ts");
    const mobileSrc = readSourceFile("src/mobile-switcher-ui.ts");
    const sidebarSrc = readSourceFile("src/runtime/protyle-sidebar-host.ts");
    assert.match(switcherSrc, /disposeSearchComposition\(\)/);
    assert.match(mobileSrc, /disposeSearchComposition\(\)/);
    assert.match(sidebarSrc, /disposeSearchComposition\(\)/);
});

test("WALKTHROUGH-P0-4: 桌面端空态挂出 sw__empty-actions，移动端空态渲染可点击快捷语法药丸", (t) => {
    const dom = installDomGlobals(t, `<!doctype html><body>
        <div class="speed-switch sw__mobile">
            <div class="sw__search-wrap">
                <input class="sw__search" value="" />
                <button class="sw__search-clear fn__none" type="button"></button>
            </div>
            <div class="sw__scroll"></div>
        </div>
    </body>`);

    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = require("../src/i18n/zh-CN.json");

    // 1. 桌面端 buildEmptyState 必须挂载 .sw__empty-actions
    const desktopEmpty = plugin.buildEmptyState();
    const actionsEl = desktopEmpty.querySelector(".sw__empty-actions");
    assert.ok(actionsEl, "桌面端空态必须将 .sw__empty-actions 真正挂载进 DOM");
    assert.ok(actionsEl.querySelectorAll(".sw__empty-action").length >= 2, "桌面端空态必须包含可点击快捷操作按钮");

    // 2. 移动端空态必须渲染可点击的快捷语法药丸并与搜索框联动
    const {renderMobileList} = require("../src/mobile-switcher-ui.ts");
    const scrollEl = dom.window.document.querySelector(".sw__scroll");
    const searchInput = dom.window.document.querySelector(".sw__search");
    const clearBtn = dom.window.document.querySelector(".sw__search-clear");
    const searchCalls = [];
    plugin.applySearch = (_sc, inp) => { searchCalls.push(inp.value); };

    renderMobileList.call(plugin, scrollEl, [], undefined, {onOverlayClose: () => {}, onTabsChanged: () => {}}, "mru", {});
    const mobilePills = scrollEl.querySelectorAll(".sw__mobile-empty .sw__empty-syntax-bar .sw__empty-syntax-chip");
    assert.ok(mobilePills.length >= 5, "移动端空态必须渲染穿透检索快捷语法药丸");
    const helpPill = Array.from(mobilePills).find((btn) => btn.dataset.prefix === "?");
    assert.ok(helpPill, "移动端空态药丸必须包含 ? 速查入口");
    helpPill.click();
    assert.equal(searchInput.value, "?");
    assert.equal(clearBtn.classList.contains("fn__none"), false);
    assert.deepEqual(searchCalls, ["?"]);
});

test("WALKTHROUGH-P0-5: 移动端切换分组方式保留当前搜索词并重放 applySearch", (t) => {
    const dom = installDomGlobals(t, `<!doctype html><body>
        <div class="b3-dialog">
            <div class="sw__mobile">
                <div class="sw__mobile-toolbar">
                    <input class="sw__search" value="架构" />
                    <button class="sw__sort-btn" type="button"></button>
                    <select class="sw__sort"><option value="mru">最近使用</option></select>
                </div>
                <div class="sw__scroll" tabindex="0"></div>
            </div>
        </div>
    </body>`);

    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const {bindMobileSwitcherToolbarActions} = require("../src/mobile-switcher-ui.ts");
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = require("../src/i18n/zh-CN.json");
    const settings = {groupBy: "none", sortBy: "mru"};
    plugin.getSettings = () => settings;
    plugin.updateSettings = (patch) => Object.assign(settings, patch);
    plugin.scheduleAnimationFrame = () => 1;

    const searchQueries = [];
    plugin.applySearch = (_sc, inp) => { searchQueries.push(inp.value); };

    const dialogEl = dom.window.document.querySelector(".b3-dialog");
    const dispose = bindMobileSwitcherToolbarActions.call(
        plugin,
        {element: dialogEl, destroy: () => {}},
        dom.window.document.querySelector(".sw__search"),
        dom.window.document.querySelector(".sw__sort"),
        dom.window.document.querySelector(".sw__scroll"),
        () => {},
        () => {},
        null,
    );
    try {
        dom.window.document.querySelector(".sw__sort-btn").click();
        const groupMenu = dom.window.document.querySelectorAll('.sw__mobile-sort-overlay [role="menu"]')[0];
        const notebookOpt = Array.from(groupMenu.querySelectorAll("button")).find((b) => b.textContent === plugin.i18n.groupNotebook);
        notebookOpt.click();

        assert.equal(settings.groupBy, "notebook");
        assert.equal(dom.window.document.querySelector(".sw__search").value, "架构", "移动端切换分组方式不得清空搜索词");
        assert.deepEqual(searchQueries, ["架构"]);
    } finally {
        dispose();
    }
});

test("WALKTHROUGH-P1: 多词命令检索、裸ID脱敏、移动端布局与 WCAG>=4.5:1 对比度全绿", async (t) => {
    // 1. 命令模式支持空格分词多关键词匹配
    const {filterCommands} = require("../src/services/search/command-filter.ts");
    const cmds = [
        {id: "open-diary", label: "打开今日日记", pluginTitle: "小驴雷切"},
        {id: "checkin-today", label: "今日打卡汇总", pluginTitle: "小驴打卡"},
    ];
    assert.deepEqual(filterCommands("> 打开 日记", cmds).map((c) => c.id), ["open-diary"]);
    assert.deepEqual(filterCommands("> 小驴 打卡", cmds).map((c) => c.id), ["checkin-today"]);
    assert.deepEqual(filterCommands("> dk hz", cmds).map((c) => c.id), ["checkin-today"]);
    assert.deepEqual(filterCommands("> 雷切 打开", cmds).map((c) => c.id), ["open-diary"]);

    // 2. favorites-host 与 doc-search-ui 不向用户暴露裸 rootId / notebook ID
    const dom = installDomGlobals(t, "<!doctype html><body></body>");
    const SpeedSwitchPlugin = loadRealSpeedSwitchPlugin(t);
    const plugin = new SpeedSwitchPlugin();
    plugin.i18n = require("../src/i18n/zh-CN.json");
    const rawDocId = "20261125000001-rawdoc1";
    plugin.getDocumentSetEssentials = () => [rawDocId];
    plugin.currentDocumentSetEntries = () => [{rootId: rawDocId, title: "架构设计规范"}];
    const essSection = plugin.buildDocumentSetEssentialsManager();
    const essText = essSection.textContent || "";
    assert.ok(essText.includes("架构设计规范"), "Essentials 列表必须展示可读文档标题");
    assert.equal(essText.includes(rawDocId.slice(0, 14)), false, "Essentials 列表不得暴露裸 rootId");

    // 3. doc-search-ui 编辑保存搜索 fallback 不暴露裸笔记本 ID
    const docSearchUiSrc = readSourceFile("src/doc-search-ui.ts");
    assert.doesNotMatch(docSearchUiSrc, /fallbackOption\.textContent\s*=\s*savedNotebook;/, "保存搜索编辑框不得直接展示裸笔记本 ID");

    // 4. 对比度 WCAG >= 4.5:1 契约检查
    const tokensCss = readSourceText(path.join(ROOT, "src", "styles", "_00-tokens.scss"));
    const mobileCss = readSourceText(path.join(ROOT, "src", "styles", "_03-switcher-mobile.scss"));
    const polishCss = readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss"));

    const darkSection = tokensCss.slice(tokensCss.indexOf('html[data-theme-mode="dark"]'));
    const lightMuted = tokensCss.match(/--b3-theme-on-surface-light:\s*(#[0-9a-fA-F]{6});/)?.[1];
    const darkMuted = darkSection.match(/--b3-theme-on-surface-light:\s*(#[0-9a-fA-F]{6});/)?.[1];
    const lightBadge = tokensCss.match(/--sw-badge-recommend:\s*(#[0-9a-fA-F]{6});/)?.[1];
    const darkBadge = darkSection.match(/--sw-badge-recommend:\s*(#[0-9a-fA-F]{6});/)?.[1];
    assert.ok(lightMuted && contrastRatio(lightMuted, "#eef1f5") >= 4.5, `浅色次级文本对比度必须 >= 4.5:1 (${lightMuted})`);
    assert.ok(darkMuted && contrastRatio(darkMuted, "#2a2f38") >= 4.5, `暗色次级文本对比度必须 >= 4.5:1 (${darkMuted})`);
    assert.ok(lightBadge && contrastRatio(lightBadge, mixHex(lightBadge, "#ffffff", 0.14)) >= 4.5, "浅色推荐徽标对比度必须 >= 4.5:1");
    assert.ok(darkBadge && contrastRatio(darkBadge, mixHex(darkBadge, "#1c1f25", 0.14)) >= 4.5, "暗色推荐徽标对比度必须 >= 4.5:1");
    assert.match(polishCss, /mark\.sw__search-mark[\s\S]*?color:\s*color-mix\(in srgb,\s*var\(--sw-color-accent\)\s*45%,\s*var\(--sw-color-text\)\)/);
    assert.match(mobileCss, /mark\s*\{[\s\S]*?color:\s*color-mix\(in srgb,\s*var\(--sw-color-accent\)\s*45%,\s*var\(--sw-color-text\)\)/);

    // 5. 移动端双列卡片去除 114px 硬编码挤压 + 搜索清空/筛选热区拉距 + 底栏紧凑收口
    assert.equal(declaresIn(mobileCss, ".speed-switch.sw__mobile .sw__mobile-grid.sw__mobile-grid--double .sw__mobile-card .sw__meta", /padding-right:\s*var\(--sw-space-md,\s*8px\)/), true);
    assert.match(mobileCss, /\.sw__mobile-toolbar[\s\S]*?\.sw__search-clear\s*\{[\s\S]*?right:\s*52px;/);
    assert.match(polishCss, /\.sw__mobile-nav-item\s*\{[\s\S]*?min-width:\s*46px;/);
});
