// @ts-check
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");

function readSource(rel) {
    return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function setupDom(html = "<!doctype html><html><body></body></html>") {
    const dom = new JSDOM(html, {url: "https://localhost/"});
    const keys = ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "HTMLTextAreaElement", "Node", "Event", "CustomEvent", "KeyboardEvent", "MutationObserver", "ResizeObserver", "Option", "requestAnimationFrame"];
    const prev = {};
    for (const k of keys) {
        prev[k] = Object.prototype.hasOwnProperty.call(globalThis, k) ? globalThis[k] : Symbol.for("__missing__");
        if (k === "ResizeObserver") {
            globalThis[k] = class { observe() {} disconnect() {} };
        } else if (k === "requestAnimationFrame") {
            globalThis[k] = (cb) => setTimeout(cb, 0);
        } else if (dom.window[k] !== undefined) {
            globalThis[k] = dom.window[k];
        }
    }
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                openTab: () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    return {
        dom,
        cleanup() {
            Module._load = origLoad;
            for (const [k, v] of Object.entries(prev)) {
                if (v === Symbol.for("__missing__")) delete globalThis[k];
                else globalThis[k] = v;
            }
            dom.window.close();
        },
    };
}

test("1. 即时预览缓存写入 docUpdated 并按内核变更异步失效重拉 + docPreviewClearCache 接线", async () => {
    const {cleanup} = setupDom();
    try {
        delete require.cache[require.resolve("../src/doc-search-ui.ts")];
        const docSearchUi = require("../src/doc-search-ui.ts");
        docSearchUi.docPreviewClearCache();

        let currentUpdated = "20261130120000";
        let currentBody = '<div data-node-id="20261130120002-p000001" data-type="NodeParagraph"><div contenteditable="true">Preview V1</div></div>';
        let currentHeading = "Heading V1";
        let getDocCalls = 0;

        const box = document.createElement("div");
        const scrollElement = document.createElement("div");
        const listEl = document.createElement("div");
        const item = document.createElement("button");
        const rootId = "20261130120000-abc1234";
        item.dataset.rootId = rootId;
        item.dataset.swDocKey = rootId;
        item.dataset.title = "Doc Title";
        listEl.appendChild(item);
        scrollElement.appendChild(listEl);
        box.appendChild(scrollElement);
        document.body.appendChild(box);

        const host = {
            isMobile: false,
            i18n: {
                docSearchPreview: "Preview",
                docSearchPreviewEmpty: "Empty",
                docSearchPreviewStatusLoading: "Loading",
                docSearchPreviewStatusReady: "Ready",
                docSearchPreviewStatusError: "Error",
                docSearchPreviewStatusEmpty: "Empty",
                docSearchPreviewError: "Error",
                docSearchPreviewRetry: "Retry",
                docSearchPreviewOutline: "Outline",
                docSearchPreviewBody: "Body",
                docSearchPreviewPin: "Pin",
                docSearchPreviewUnpin: "Unpin",
                docSearchPreviewOpen: "Open",
                docSearchPreviewFind: "Find",
                docSearchPreviewFindScope: "Scope",
                docSearchPreviewFindPrevious: "Prev",
                docSearchPreviewFindNext: "Next",
                docSearchPreviewFindClose: "Close",
                docSearchPreviewNoHeading: "No heading",
                docSearchPreviewTruncated: "Truncated",
            },
            docSearchState: {
                timers: new WeakMap(),
                controllers: new WeakMap(),
                generations: new WeakMap(),
                filters: new WeakMap(),
                health: new WeakMap(),
                notebookNames: new WeakMap(),
                pathTitles: new WeakMap(),
            },
            rootIdOf: (el) => el?.dataset?.rootId || "",
            async fetchKernelJson(url) {
                if (url === "/api/query/sql") {
                    return {code: 0, data: [{updated: currentUpdated}]};
                }
                if (url === "/api/outline/getDocOutline") {
                    return {code: 0, data: [{id: "20261130120001-hd00001", name: currentHeading, depth: 0, blocks: []}]};
                }
                if (url === "/api/filetree/getDoc") {
                    getDocCalls += 1;
                    return {code: 0, data: {content: currentBody, updated: currentUpdated}};
                }
                return null;
            },
        };

        docSearchUi.mountDocPreviewPane.call(host, box, scrollElement, 900);
        const pane = box.querySelector(".sw__doc-preview");
        assert.ok(pane, "preview pane must be mounted");

        // 首次触发预览（v1）
        docSearchUi.previewTabOrDoc.call(host, scrollElement, item, true);
        await new Promise((r) => setTimeout(r, 40));
        assert.equal(getDocCalls, 1);
        assert.ok(pane.textContent.includes("Preview V1"));

        // 60s 内文档在内核侧更新为 v2
        currentUpdated = "20261130120055";
        currentBody = '<div data-node-id="20261130120002-p000001" data-type="NodeParagraph"><div contenteditable="true">Preview V2 Fresh</div></div>';
        currentHeading = "Heading V2";

        // 再次命中缓存 -> 先秒填缓存，随后异步校验到 updated 变化并淘汰重拉 v2
        docSearchUi.previewTabOrDoc.call(host, scrollElement, item, true);
        await new Promise((r) => setTimeout(r, 60));
        assert.equal(getDocCalls, 2, "updated changed within 60s must evict cache and re-fetch");
        assert.ok(pane.textContent.includes("Preview V2 Fresh"));

        // 验证 docPreviewClearCache 在生命周期/数据变更钩子中真实被调用
        const indexSrc = readSource("src/index.ts");
        const lifecycleSrc = readSource("src/runtime/lifecycle-commands.ts");
        assert.match(indexSrc + "\n" + lifecycleSrc, /docPreviewClearCache\s*\(/, "docPreviewClearCache must be wired into lifecycle/data-change hooks");
    } finally {
        cleanup();
    }
});

test("2. selection-actions-host 点击收藏搜索结果不再隐式篡改 columns=2", async () => {
    const hostSrc = readSource("src/runtime/selection-actions-host.ts");
    const match = hostSrc.match(/searchOmniFavorites[\s\S]*?onClick:\s*async\s*\(\)\s*=>\s*\{[\s\S]*?\n\s*\},/);
    assert.ok(match, "searchOmniFavorites onClick handler must exist");
    assert.doesNotMatch(match[0], /updateSettings\s*\(\s*\{\s*columns\s*:\s*2\s*\}\s*\)/, "searchOmniFavorites must not mutate columns setting");
});

test("3. storage-sync.loadPersistentKeys 在防抖窗口内保留未落盘内存快照", async () => {
    const {TieredStorageEngine} = require("../src/core/storage/tiered-storage-engine.ts");
    const {StorageSyncRuntime} = require("../src/runtime/storage-sync.ts");

    const disk = {
        sw_settings: {columns: 1},
        sw_pinned: ["old-pin"],
    };
    const host = Object.create(StorageSyncRuntime.prototype);
    Object.assign(host, {
        data: {
            sw_settings: {columns: 1},
            sw_pinned: ["old-pin"],
        },
        tier2Ready: false,
        isUnloading: false,
        loadData: async (key) => {
            host.data[key] = JSON.parse(JSON.stringify(disk[key] ?? null));
            return host.data[key];
        },
        saveData: async (key, val) => {
            disk[key] = JSON.parse(JSON.stringify(val));
        },
    });
    host.storage = new TieredStorageEngine({
        driver: {loadData: host.loadData, saveData: host.saveData},
        getPendingData: (k) => host.data[k],
        defaultDebounceMs: 500,
    });

    // 模拟用户在防抖窗口内修改了 sw_settings，尚未写盘
    host.data.sw_settings = {columns: 3};
    host.storage.saveDataDebounced("sw_settings", host.data.sw_settings, 500);
    // 同时远端更新了 sw_pinned（无本地待写）
    disk.sw_pinned = ["remote-pin"];

    await host.loadPersistentKeys();

    assert.deepEqual(host.data.sw_settings, {columns: 3}, "unpersisted debounced settings must be preserved across loadPersistentKeys");
    assert.deepEqual(host.data.sw_pinned, ["remote-pin"], "non-pending remote keys must still refresh from disk");
    await host.storage.flush();
});

test("4. openDocSearchResult scrollBlockIntoViewIfPresent 仅滚动目标可见 protyle 块", async () => {
    const {cleanup} = setupDom(`<!doctype html><html><body>
        <div class="protyle fn__none" data-id="bg">
            <div class="protyle-title" data-node-id="20261130120000-root001"></div>
            <div class="protyle-wysiwyg"><div data-node-id="20261130120001-blk0001">hidden</div></div>
        </div>
        <div class="sy__backlink">
            <div class="protyle-wysiwyg"><div data-node-id="20261130120001-blk0001">backlink</div></div>
        </div>
        <div class="protyle" data-id="other">
            <div class="protyle-title" data-node-id="20261130120000-other02"></div>
            <div class="protyle-wysiwyg"><div data-node-id="20261130120001-blk0001">wrong-doc</div></div>
        </div>
        <div class="protyle" data-id="target">
            <div class="protyle-title" data-node-id="20261130120000-root001"></div>
            <div class="protyle-wysiwyg"><div data-node-id="20261130120001-blk0001">visible-target</div></div>
        </div>
    </body></html>`);
    try {
        delete require.cache[require.resolve("../src/doc-search-ui.ts")];
        const docSearchUi = require("../src/doc-search-ui.ts");
        const scrolled = [];
        document.querySelectorAll("[data-node-id='20261130120001-blk0001']").forEach((el) => {
            el.scrollIntoView = () => scrolled.push(el.textContent);
        });
        const host = {
            isMobile: true,
            app: {},
            reuseOpenTabsEnabled: () => true,
            activateTabForReuse: () => true,
        };
        await docSearchUi.openDocSearchResult.call(host, "20261130120000-root001", "20261130120001-blk0001");
        assert.deepEqual(scrolled, ["visible-target"]);
    } finally {
        cleanup();
    }
});

test("5. 思源版 Style Settings 模型解析、安全生成覆盖 CSS 与恢复默认", () => {
    const model = require("../src/snippet-studio-model.js");
    assert.equal(typeof model.parseStyleSettingsSchema, "function", "parseStyleSettingsSchema must be exported");
    assert.equal(typeof model.applyStyleSettingsOverrides, "function", "applyStyleSettingsOverrides must be exported");
    assert.equal(typeof model.renderStyleSettingsPreviewCss, "function", "renderStyleSettingsPreviewCss must be exported");

    const cssWithVars = [
        "/* ==UserStyle==",
        "@name Neon Accent",
        "@namespace siyuan-speed-switch",
        "@version 1.0.0",
        '@var color accent "主色调" #3575f0',
        '@var range fontSize "正文字号" [16, 12, 28, 1, "px"]',
        '@var number lineHeight "行高" 1.75',
        '@var select themeTone "卡片质感" ["soft*", "solid", "outline"]',
        '@var checkbox compactMode "紧凑模式" 0',
        '@var text badgeLabel "角标文案" "FOCUS"',
        "==/UserStyle== */",
        "/* 保留原作者注释 */",
        ".protyle-wysiwyg { color: var(--accent, /*[[accent]]*/); font-size: /*[[fontSize]]*/; }",
    ].join("\n");

    const schema = model.parseStyleSettingsSchema(cssWithVars);
    assert.equal(schema.vars.length, 6);
    assert.deepEqual(schema.vars.map((v) => v.type), ["color", "range", "number", "select", "checkbox", "text"]);
    assert.equal(schema.vars[0].defaultValue, "#3575f0");
    assert.equal(schema.vars[1].min, 12);
    assert.equal(schema.vars[1].max, 28);
    assert.equal(schema.vars[1].unit, "px");
    assert.equal(schema.vars[4].defaultValue, "0");

    const updated = model.applyStyleSettingsOverrides(cssWithVars, {
        accent: "#ff5500",
        fontSize: "20",
        compactMode: "1",
    }, schema);

    assert.ok(updated.includes("/* ==UserStyle=="), "UserStyle header must remain intact");
    assert.ok(updated.includes("/* 保留原作者注释 */"), "original comments must remain intact");
    assert.ok(updated.includes("/* lv-style-settings:start */"), "must write start marker");
    assert.ok(updated.includes("/* lv-style-settings:end */"), "must write end marker");
    assert.ok(updated.includes("--accent: #ff5500;"));
    assert.ok(updated.includes("--fontSize: 20px;"));
    assert.ok(updated.includes("--compactMode: 1;"));

    // 持久化回读校验
    const reread = model.parseStyleSettingsSchema(updated);
    assert.equal(reread.values.accent, "#ff5500");
    assert.equal(reread.values.fontSize, "20");
    assert.equal(reread.values.compactMode, "1");

    // 预览代换校验
    const previewCss = model.renderStyleSettingsPreviewCss(updated, reread.values, reread);
    assert.ok(previewCss.includes("font-size: 20px;"));

    // 恢复默认 cleanly removes override block
    const reset = model.applyStyleSettingsOverrides(updated, {
        accent: "#3575f0",
        fontSize: "16",
        lineHeight: "1.75",
        themeTone: "soft",
        compactMode: "0",
        badgeLabel: "FOCUS",
    }, schema);
    assert.ok(!reset.includes("/* lv-style-settings:start */"), "resetting to defaults must remove override block");
    assert.ok(reset.includes("/* ==UserStyle=="));
    assert.ok(reset.includes("/* 保留原作者注释 */"));

    // 无 @var 的普通片段不受任何影响
    const plain = "/* plain comment */\n.protyle-wysiwyg { color: red; }";
    assert.equal(model.parseStyleSettingsSchema(plain).vars.length, 0);
    assert.equal(model.applyStyleSettingsOverrides(plain, {accent: "#000"}, model.parseStyleSettingsSchema(plain)), plain);
});

test("6. 思源版 Style Settings 面板 UI 交互、持久化和样式零 :has(", async () => {
    const {cleanup} = setupDom();
    try {
        const zh = require("../src/i18n/zh-CN.json");
        const en = require("../src/i18n/en.json");
        for (const key of ["snippetStyleSettingsTitle", "snippetStyleSettingsReset", "snippetStyleSettingsHint"]) {
            assert.ok(zh[key] && en[key], `i18n key ${key} must exist in both zh-CN and en`);
        }

        const scss = readSource("src/styles/_snippet-studio.scss");
        assert.doesNotMatch(scss, /:has\(/, "_snippet-studio.scss must stay free of :has(");
        assert.match(scss, /\.sw-studio__style-settings/, "_snippet-studio.scss must style .sw-studio__style-settings");

        delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
        const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
        const styledContent = [
            "/* ==UserStyle==",
            "@name Card Polish",
            '@var color cardAccent "强调色" #3575f0',
            '@var range cardRadius "圆角" [10, 0, 24, 2, "px"]',
            '@var checkbox cardShadow "阴影" 1',
            "==/UserStyle== */",
            ".protyle-wysiwyg .bq { border-color: var(--cardAccent, #3575f0); border-radius: var(--cardRadius, 10px); }",
        ].join("\n");

        let nativeList = [
            {id: "20261130120000-sty0001", name: "Styled Card", type: "css", content: styledContent, enabled: true},
            {id: "20261130120000-pln0001", name: "Plain Snippet", type: "css", content: ".protyle-wysiwyg { margin: 0; }", enabled: false},
        ];
        const store = {
            read: async () => nativeList,
            mutate: async (_baseline, action, draft) => {
                if (action === "save") {
                    nativeList = nativeList.map((s) => (s.id === draft.id ? {...s, ...draft} : s));
                }
                return nativeList;
            },
            dispose: () => {},
        };
        const root = document.createElement("div");
        document.body.appendChild(root);
        const handle = mountSnippetStudio(root, {
            i18n: zh,
            store,
            session: {draft: {...nativeList[0]}, baseline: {...nativeList[0]}},
        });
        await handle.ready;

        const panel = root.querySelector(".sw-studio__style-settings");
        assert.ok(panel && !panel.hidden, "Style Settings panel must be visible for @var snippets");
        const colorInput = panel.querySelector('input[type="color"][data-var-name="cardAccent"]');
        const rangeInput = panel.querySelector('input[type="range"][data-var-name="cardRadius"]');
        const checkboxInput = panel.querySelector('input[type="checkbox"][data-var-name="cardShadow"]');
        const resetBtn = panel.querySelector('[data-action="reset-style-settings"]');
        assert.ok(colorInput && rangeInput && checkboxInput && resetBtn, "must render color, range, checkbox and reset controls");

        // 拖动滑块和改色实时更新草稿
        rangeInput.value = "18";
        rangeInput.dispatchEvent(new Event("input", {bubbles: true}));
        colorInput.value = "#e11d48";
        colorInput.dispatchEvent(new Event("input", {bubbles: true}));

        const editor = root.querySelector(".sw-studio__editor");
        assert.ok(editor.value.includes("/* lv-style-settings:start */"));
        assert.ok(editor.value.includes("--cardRadius: 18px;"));
        assert.ok(editor.value.includes("--cardAccent: #e11d48;"));

        // 点击保存持久化
        const saveBtn = Array.from(root.querySelectorAll(".sw-studio__footer button")).find((b) => b.textContent === zh.snippetSave);
        assert.ok(saveBtn && !saveBtn.disabled);
        saveBtn.click();
        await new Promise((r) => setTimeout(r, 30));
        assert.ok(nativeList[0].content.includes("--cardRadius: 18px;"), "saved snippet must persist Style Settings overrides");

        // 点击恢复默认
        resetBtn.click();
        assert.ok(!editor.value.includes("/* lv-style-settings:start */"), "reset must strip override block");

        // 无 @var 普通片段自动隐藏面板
        editor.value = ".protyle-wysiwyg { margin: 0; }";
        editor.dispatchEvent(new Event("input", {bubbles: true}));
        assert.equal(panel.hidden, true, "Style Settings panel must hide when snippet has no @var/@advanced");

        handle.dispose?.();
    } finally {
        cleanup();
    }
});
