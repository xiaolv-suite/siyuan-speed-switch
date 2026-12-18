const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {readSourceFile} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

function withSiyuanStub(t) {
    global.__LOG_ENABLED__ = false;
    global.__PLUGIN_VERSION__ = "2026.12.4";
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request && String(request).endsWith(".scss")) return {};
        if (request === "siyuan") {
            return {
                Plugin: class {},
                Dialog: class {},
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                getFrontend: () => "desktop",
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                openTab: async () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => { Module._load = origLoad; });
}

test("1. 插件页签统一归入「🧩 插件页面」分组并正确识别小驴8插件与第三方插件", () => {
    const {detectSpecialTabKind, groupTabsByMode} = require("../src/util.js");
    const dom = new JSDOM("<!doctype html><body></body>");
    const doc = dom.window.document;

    const makeTab = ({id, title, initData, model, type, customType, headType = "tab-header", rootId, notebookId}) => {
        const headElement = doc.createElement("li");
        headElement.setAttribute("data-type", headType);
        if (initData !== undefined) {
            headElement.setAttribute("data-initdata", typeof initData === "string" ? initData : JSON.stringify(initData));
        }
        headElement.innerHTML = `<span class="item__graphic"><svg><use xlink:href="#iconFile"></use></svg></span><span class="item__text">${title}</span>`;
        return {id, title, type, customType, headElement, model, rootId, notebookId};
    };

    const plugins = [
        {name: "siyuan-plugin-task-manager", displayName: "任务管理器"},
        {name: "siyuan-glean", displayName: "小驴拾遗"},
        {name: "siyuan-home", displayName: "小驴管家"},
    ];

    const taskTab = makeTab({
        id: "t-task",
        title: "任务管理器",
        initData: {instance: "Custom", custom: {id: "siyuan-plugin-task-manager-view"}},
        model: {type: "siyuan-plugin-task-manager-view", element: doc.createElement("div")},
    });
    const gleanTab = makeTab({
        id: "t-glean",
        title: "拾遗工作台",
        initData: {instance: "Custom", customModelType: "siyuan-gleanworkbench"},
    });
    const homeTab = makeTab({
        id: "t-home",
        title: "小驴管家",
        type: "custom",
        model: {type: "siyuan-homebutler", element: doc.createElement("div")},
    });
    const thirdPartyCustomTab = makeTab({
        id: "t-whale",
        title: "鲸鱼快速批注",
        customType: "whale-annotator-tab",
    });
    const headerOnlyPluginTab = makeTab({
        id: "t-yegui",
        title: "叶归 | 批注记录",
    });
    const docTab = makeTab({
        id: "t-doc",
        title: "工程设计文档",
        initData: {instance: "Editor", rootId: "20261125000001-abc1234"},
        rootId: "20261125000001-abc1234",
        notebookId: "nb-1",
    });
    const standaloneDocTab = {id: "t-standalone", title: "独立文档", rootId: "20261125000002-def5678", notebookId: ""};

    assert.equal(detectSpecialTabKind(taskTab, {plugins}).badgeText, "任务管理器");
    assert.equal(detectSpecialTabKind(gleanTab, {plugins}).badgeText, "小驴拾遗");
    assert.equal(detectSpecialTabKind(homeTab, {plugins}).badgeText, "小驴管家");
    assert.equal(detectSpecialTabKind(thirdPartyCustomTab, {plugins}).badgeText, "鲸鱼快速批注");
    assert.equal(detectSpecialTabKind(headerOnlyPluginTab, {plugins}).badgeText, "叶归");
    assert.equal(detectSpecialTabKind(docTab, {plugins}).isSpecial, false);

    const groups = groupTabsByMode(
        [taskTab, gleanTab, homeTab, thirdPartyCustomTab, headerOnlyPluginTab, docTab, standaloneDocTab],
        "notebook",
        {
            pinKeyOf: (t) => t.rootId || t.id,
            isFavorite: () => false,
            favoriteGroupOf: () => "",
            favoriteGroupOrder: [],
            plugins,
            notebookIdOf: (t) => t.notebookId || "",
            notebookNameOf: (id) => ({ "nb-1": "工作笔记本" }[id] || ""),
            notebookOrder: ["nb-1"],
            createdOf: () => "",
            labels: {unknownNotebook: "未归档页面", pluginGroup: "🧩 插件页面"},
        },
    );

    const pluginGroups = groups.filter((g) => g.key === "plugins");
    assert.equal(pluginGroups.length, 1, "所有插件页签必须合并进唯一一个 plugins 分组");
    assert.equal(pluginGroups[0].label, "🧩 插件页面");
    assert.equal(pluginGroups[0].items.length, 5, "5 个插件页签全部归入同一分组");

    const unknownGroup = groups.find((g) => g.key === "nb:none");
    assert.ok(unknownGroup, "真实独立文档仍归入未归档页面");
    assert.deepEqual(unknownGroup.items.map((x) => x.id), ["t-standalone"]);
    dom.window.close();
});

test("2. 插件页签卡片渲染轻卡片视觉区、来源角标并支持按插件名搜索过滤", (t) => {
    withSiyuanStub(t);
    const dom = new JSDOM("<!doctype html><body><div class='sw__scroll'></div></body>");
    global.document = dom.window.document;
    global.window = dom.window;
    try {
        const {SwitcherCardsRuntime} = require("../src/runtime/switcher-cards.ts");
        const {createDocSearchState} = require("../src/doc-search-state.ts");
        const doc = dom.window.document;
        const head = doc.createElement("li");
        head.setAttribute("data-type", "tab-header");
        head.setAttribute("data-initdata", JSON.stringify({instance: "Custom", custom: {id: "siyuan-gleanworkbench"}}));
        head.innerHTML = `<span class="item__graphic"><svg><use xlink:href="#iconSparkles"></use></svg></span><span class="item__text">拾遗工作台</span>`;
        const pluginTab = {id: "tab-glean", title: "拾遗工作台", headElement: head, model: {type: "siyuan-gleanworkbench"}};

        const host = Object.assign(Object.create(SwitcherCardsRuntime.prototype), {
            i18n: require("../src/i18n/zh-CN.json"),
            isMobile: false,
            cardTabs: new WeakMap(),
            cardMenuHandlers: new WeakMap(),
            docSearchState: createDocSearchState(),
            getSettings: () => ({pinyinMatch: true, showCardUpdatedBadge: false}),
            updateDigitBadges: () => {},
            focusCard: () => {},
        });

        const card = host.createCard(
            {tab: pluginTab},
            false,
            false,
            false,
            {reusable: new Map(), activeTabId: "", pinned: new Set(), favorites: new Set(), mru: [], settings: host.getSettings(), updatedMap: {}, opts: {onOverlayClose: () => {}, onTabsChanged: () => {}}},
            {onActivate: () => {}, onTogglePin: () => {}, onToggleFav: () => {}, onCloseTab: () => {}},
        );
        // topic#139：插件/系统页签改为紧凑入口行——只保留真插件图标 + 标题一次 + 异名来源说明，
        // 不再渲染左半装饰性假缩略图，也不再重复相同标题/来源。
        assert.ok(card.classList.contains("sw__card--plugin"), "插件卡片必须标记 sw__card--plugin 紧凑入口修饰类");
        assert.equal(card.querySelector(".sw__thumb"), null, "插件卡片不得再渲染装饰性假缩略图");
        assert.equal(card.querySelector(".sw__thumb--special"), null, "旧假缩略图类必须消失");
        assert.equal(card.querySelector(".sw__thumb-plugin-title"), null, "不得再渲染重复标题");
        assert.equal(card.querySelector(".sw__thumb-plugin-source"), null, "不得再渲染重复来源 eyebrow");
        assert.equal(card.querySelector(".sw__thumb-loading"), null, "插件卡片不应出现无限加载转圈");
        assert.equal(card.querySelectorAll(".sw__title").length, 1, "插件标题只能出现一次");
        assert.equal(card.querySelector(".sw__title")?.textContent, "拾遗工作台");
        assert.ok(card.querySelector(".sw__meta .sw__icon"), "紧凑入口行必须保留真实插件图标位置");
        assert.equal(card.querySelector(".sw__plugin-badge")?.textContent, "小驴拾遗",
            "来源与标题不同时以低调次要文字展示一次");

        // 负向验证：来源名与标题同名时不得再出现重复徽标。
        const sameNameHead = doc.createElement("li");
        sameNameHead.setAttribute("data-type", "tab-header");
        sameNameHead.setAttribute("data-initdata", JSON.stringify({instance: "Custom", custom: {id: "siyuan-plugin-task-manager-view"}}));
        sameNameHead.innerHTML = `<span class="item__graphic"><svg><use xlink:href="#iconPlugin"></use></svg></span><span class="item__text">任务管理器</span>`;
        const sameNameTab = {id: "tab-task", title: "任务管理器", headElement: sameNameHead, model: {type: "siyuan-plugin-task-manager-view"}};
        const sameNameCard = host.createCard(
            {tab: sameNameTab}, false, false, false,
            {reusable: new Map(), activeTabId: "", pinned: new Set(), favorites: new Set(), mru: [], settings: host.getSettings(), updatedMap: {}, opts: {onOverlayClose: () => {}, onTabsChanged: () => {}}},
            {onActivate: () => {}, onTogglePin: () => {}, onToggleFav: () => {}, onCloseTab: () => {}},
        );
        assert.equal(sameNameCard.querySelector(".sw__plugin-badge"), null,
            "来源与标题同名时不得渲染重复来源徽标（负向验证）");
        assert.equal(sameNameCard.querySelectorAll(".sw__title").length, 1, "同名插件标题也仅出现一次");

        const scrollEl = doc.querySelector(".sw__scroll");
        const group = doc.createElement("div");
        group.className = "sw__group";
        group.appendChild(card);
        scrollEl.appendChild(group);

        assert.equal(host.filterCards(scrollEl, "小驴拾遗"), 1, "应支持按所属插件名搜出拾遗工作台");
        assert.equal(host.filterCards(scrollEl, "不存在的插件"), 0);
    } finally {
        delete global.document;
        delete global.window;
        dom.window.close();
    }
});

test("3. 性能回归：loadNotebooksDetailed 并发去重 + sanitizeThumbHtml 缓存 + clampOversizedIcons 跳过缩略内容", async (t) => {
    withSiyuanStub(t);
    const {KernelHostRuntime} = require("../src/runtime/kernel-host.ts");
    const {ThumbnailEngine} = require("../src/services/navigation/thumbnail-engine.ts");
    const {clampOversizedIcons} = require("../src/util.js");

    let fetchCount = 0;
    const origFetch = global.fetch;
    global.fetch = async () => {
        fetchCount += 1;
        await new Promise((r) => setTimeout(r, 10));
        return {ok: true, json: async () => ({code: 0, data: {notebooks: [{id: "nb-1", name: "测试", closed: 0}]}})};
    };
    t.after(() => { global.fetch = origFetch; });

    const hadWindow = "window" in global;
    const prevWindow = global.window;
    global.window = global;
    t.after(() => {
        if (hadWindow) global.window = prevWindow;
        else delete global.window;
    });
    const kernelHost = Object.create(KernelHostRuntime.prototype);
    const [r1, r2] = await Promise.all([kernelHost.loadNotebooksDetailed(), kernelHost.loadNotebooksDetailed()]);
    assert.equal(fetchCount, 1, "并发调用 loadNotebooksDetailed 必须合并为单次网络请求");
    assert.equal(r1.notebooks.length, 1);
    assert.equal(r2.notebooks.length, 1);

    const dom = new JSDOM("<!doctype html><body><div id='root'><div class='sw__thumb-content'><svg id='thumb-svg'></svg></div><svg id='ui-svg'></svg></div></body>");
    global.DOMParser = dom.window.DOMParser;
    t.after(() => { delete global.DOMParser; });

    const engine = new ThumbnailEngine({isMobile: () => false});
    const html = "<p>hello</p><script>alert(1)</script>";
    const f1 = engine.sanitizeThumbHtml(html);
    const f2 = engine.sanitizeThumbHtml(html);
    assert.ok(f1 && f2 && f1 !== f2, "缓存命中必须返回独立克隆 Fragment");
    assert.equal(f2.querySelector("script"), null, "缓存路径仍不含危险标签");

    const root = dom.window.document.getElementById("root");
    const thumbSvg = dom.window.document.getElementById("thumb-svg");
    const uiSvg = dom.window.document.getElementById("ui-svg");
    thumbSvg.getBoundingClientRect = () => { throw new Error("不得对缩略图内部 SVG 触发 getBoundingClientRect 回流"); };
    uiSvg.getBoundingClientRect = () => ({width: 300, height: 150});
    const fixed = clampOversizedIcons(root);
    assert.equal(fixed, 1, "仅应修剪 UI 异常图标，跳过缩略图内部 SVG");
    dom.window.close();
});

test("4. 设置页修复与【外观与动效】去重：版本徽章防裁切、吸顶搜索不压字、品牌名纠偏、移除重复动效块", (t) => {
    withSiyuanStub(t);
    const zh = require("../src/i18n/zh-CN.json");
    assert.ok(zh.skinTip.includes("小驴雷切"), "skinTip 必须使用「小驴雷切」");
    assert.ok(!zh.skinTip.includes("小驴速切"), "skinTip 不得残留「小驴速切」");

    const settingsSections = readSourceFile("src/settings-sections.ts");
    assert.doesNotMatch(settingsSections, /mountLvUiPrefsSection/, "已按 Ruling 1 移除重复【外观与动效】挂载");

    const dom = new JSDOM("<!doctype html><body></body>");
    global.document = dom.window.document;
    global.window = dom.window;
    try {
        const {buildSettingsAppearance} = require("../src/settings-sections.ts");
        const {SettingsHostRuntime} = require("../src/runtime/settings-host.ts");
        const host = Object.assign(Object.create(SettingsHostRuntime.prototype), {
            i18n: zh,
            isMobile: false,
            isUnloading: false,
            getSettings: () => ({skin: "fusion", columns: 0, thumbHeight: 128, showCardUpdatedBadge: false}),
            updateSettings: () => {},
            clampNum: (v, min, max, fb) => Math.max(min, Math.min(max, Number(v) || fb)),
        });
        const appearanceEl = buildSettingsAppearance.call(host, host.getSettings());
        assert.equal(appearanceEl.querySelector(".lv-uipref__card"), null, "外观设置页不再挂载重复的 lv-uipref__card");
        assert.ok(!appearanceEl.textContent.includes("外观与动效"), "外观设置页不再出现「外观与动效」");
    } finally {
        delete global.document;
        delete global.window;
        dom.window.close();
    }

    const polishCss = readSourceFile("src/styles/_11-ui-polish.scss");
    const r54Css = readSourceFile("src/styles/_12-r54-surface-adapter.scss");
    const settingsCss = readSourceFile("src/styles/_02-settings.scss");
    assert.match(polishCss, /\.lv-dialog-title-badge\s*\{[\s\S]*?min-width:\s*max-content;[\s\S]*?white-space:\s*nowrap;/, "版本徽章必须声明 max-content 与 nowrap");
    assert.match(r54Css, /\.sw-settings-dialog[\s\S]*?\.lv-dialog-title-badge\s*\{[\s\S]*?white-space:\s*nowrap;[\s\S]*?overflow:\s*visible;/, "R54 适配层必须锁死设置弹窗版本徽章不裁切");
    assert.match(settingsCss, /\.sw-settings__statusbar\s*\{[\s\S]*?&\[hidden\]\s*\{\s*display:\s*none;\s*\}/, "隐藏态 statusbar 必须 display:none 不占空位");
    assert.match(r54Css, /\.b3-dialog__container\.sw-settings-dialog[\s\S]*?>\s*\.b3-dialog__body\s*\{[\s\S]*?overflow:\s*hidden;/, "设置弹窗 body 必须锁定 overflow:hidden");
});
