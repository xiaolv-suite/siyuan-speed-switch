const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const {JSDOM} = require("jsdom");
const Module = require("node:module");

const ROOT = path.resolve(__dirname, "..");
const {readSourceFile, readSourceText} = require("./source-scan.cjs");

function withSiyuanStub(t) {
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = global.document ? global.document.createElement("div") : {}; } destroy() {} },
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

// ---------------------------------------------------------------------------
// P1-1: dumpData() / restoreData() 脱敏敏感字段并保留本地密钥
// ---------------------------------------------------------------------------
test("P1-1: dumpData 保留 homeState 普通字段/密钥文本且显式 Gist 槽置空、不污染内存", async () => {
    const {StorageSyncRuntime} = require("../src/runtime/storage-sync.ts");
    const host = Object.assign(Object.create(StorageSyncRuntime.prototype), {
        ensureTier2Loaded: async () => {},
        getSettings: () => ({snippetGist: {token: "gist_tok", links: {}}}),
        updateSettings: () => {},
        saveDataDebounced: () => {},
        scheduleSidebarRefresh: () => {},
        data: {
            sw_schema_version: 1,
            sw_home_state: {schemaVersion: 1, instances: [{config: {token: "mf_secret_token_123"}}]},
        },
    });
    const dumped = await host.dumpData();
    assert.equal(dumped.settings.snippetGist.token, "", "显式 Gist 槽仍置空");
    assert.equal(dumped.homeState.instances[0].config.token, "mf_secret_token_123", "KIT-02 homeState 普通字段无损保留");
    assert.equal(host.data.sw_home_state.instances[0].config.token, "mf_secret_token_123");
});

// ---------------------------------------------------------------------------
// P1-2: flipTaskMarkdown 处理 >64KiB 长任务块严禁截断尾部正文
// ---------------------------------------------------------------------------
test("P1-2: flipTaskMarkdown 处理 >64KiB 长任务块严禁截断尾部正文", async () => {
    const {flipTaskMarkdown} = require("../src/agent-capabilities.js");
    const longTail = "A".repeat(70000) + "\nTAIL_MARKER_PRESERVED";
    const fullTask = `- [ ] 超长待办首行\n${longTail}`;
    assert.ok(fullTask.length > 65536);

    const checked = flipTaskMarkdown(fullTask, true);
    assert.equal(checked.startsWith("- [x] 超长待办首行\n"), true);
    assert.equal(checked.length, fullTask.length);
    assert.equal(checked.endsWith("TAIL_MARKER_PRESERVED"), true);

    const unchecked = flipTaskMarkdown(checked, false);
    assert.equal(unchecked, fullTask);
});

// ---------------------------------------------------------------------------
// P1-4: Ctrl+K 动作画板修复 openActive/openRight/openBottom/openPreview 裸键名
// ---------------------------------------------------------------------------
test("P1-4: action-palette-model 使用 zh-CN/en 匹配的 openInActive/openInRight/openInBottom/openInPreview", () => {
    const {getAvailableActions} = require("../src/action-palette-model.js");
    const zh = require("../src/i18n/zh-CN.json");
    const en = require("../src/i18n/en.json");

    for (const locale of [zh, en]) {
        const tabActions = getAvailableActions({kind: "tab", rootId: "20261125110000-doc0001"}, {platform: "desktop", i18n: locale});
        const tabMap = new Map(tabActions.map((a) => [a.id, a.label]));
        assert.equal(tabMap.get("open-active"), locale.actionPaletteOpenInActive);
        assert.equal(tabMap.get("open-right"), locale.actionPaletteOpenInRight);
        assert.equal(tabMap.get("open-bottom"), locale.actionPaletteOpenInBottom);
        const docActions = getAvailableActions({kind: "doc", rootId: "20261125110000-doc0001"}, {platform: "desktop", i18n: locale});
        const docMap = new Map(docActions.map((a) => [a.id, a.label]));
        assert.equal(docMap.get("open-preview"), locale.actionPaletteOpenInPreview);
        assert.equal(tabMap.get("open-active") === "openActive", false);
        assert.equal(tabMap.get("open-right") === "openRight", false);
    }
});

// ---------------------------------------------------------------------------
// P1-5: 片段实验室 AI 未配置提示、优化模式引导解除死锁、右侧 AI 栏滚动可见
// ---------------------------------------------------------------------------
test("P1-5: 片段实验室区分 ai_unavailable 与端点缺失、优化模式给出显式引导解除死锁、AI 栏样式不裁切", async (t) => {
    const {createSnippetAIClient} = require("../src/snippet-studio-ai.js");
    // 1. HTTP 500 JSON {code: -1} 与 HTTP 200 JSON {code: -1} 都归类为 ai_unavailable
    for (const status of [200, 500]) {
        const client = createSnippetAIClient({
            fetchImpl: async () => new Response(JSON.stringify({code: -1, msg: "no ai"}), {
                status,
                headers: {"Content-Type": "application/json"},
            }),
        });
        await assert.rejects(client.generate({type: "css", instruction: "test"}), {code: "ai_unavailable"});
    }

    // 2. UI 层对 ai_unavailable 提示「思源 AI 未配置」，并在 optimize 模式呈现显式引导按钮
    const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', {url: "https://localhost"});
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.navigator = dom.window.navigator;
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                showMessage: () => {}, getAllTabs: () => [], openTab: () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => {
        Module._load = origLoad;
        delete global.window;
        delete global.document;
        delete global.HTMLElement;
        delete global.navigator;
        delete global.requestAnimationFrame;
        dom.window.close();
    });

    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");

    const ai = {
        cancel: () => {},
        dispose: () => {},
        generate: async () => {
            const err = new Error("ai_unavailable");
            err.code = "ai_unavailable";
            throw err;
        },
    };
    const controller = mountSnippetStudio(dom.window.document.getElementById("root"), {
        i18n, ai, store: {read: async () => [], dispose: () => {}},
    });
    await controller.ready;

    const editor = dom.window.document.querySelector(".sw-studio__editor");
    editor.value = ".card { color: red; }";
    editor.dispatchEvent(new dom.window.Event("input", {bubbles: true}));

    const modeSelect = dom.window.document.querySelector(`[aria-label="${i18n.snippetAIMode}"]`);
    modeSelect.value = "optimize";
    modeSelect.dispatchEvent(new dom.window.Event("change", {bubbles: true}));

    const guide = dom.window.document.querySelector(".sw-studio__ai-context-guide");
    const guideBtn = dom.window.document.querySelector(".sw-studio__ai-context-guide-btn");
    assert.equal(guide.hidden, false, "optimize 模式未勾选代码时必须展示显式引导");
    assert.equal(guideBtn.hidden, false, "必须提供一键勾选按钮解除禁用死锁");

    guideBtn.click();
    const codeCheckbox = dom.window.document.querySelector(`[aria-label="${i18n.snippetAIIncludeCode}"]`);
    assert.equal(codeCheckbox.checked, true);
    assert.equal(guide.hidden, true);

    const prompt = dom.window.document.querySelector(".sw-studio__prompt");
    prompt.value = "优化圆角";
    prompt.dispatchEvent(new dom.window.Event("input", {bubbles: true}));
    const consent = dom.window.document.querySelector(".sw-studio__ai > .sw-studio__consent input");
    consent.checked = true;
    consent.dispatchEvent(new dom.window.Event("change", {bubbles: true}));

    const sendBtn = Array.from(dom.window.document.querySelectorAll(".sw-studio__ai-actions button"))
        .find((b) => b.textContent === i18n.snippetAISend);
    assert.equal(sendBtn.disabled, false);
    sendBtn.click();
    await new Promise((r) => setTimeout(r, 20));

    const aiStatus = dom.window.document.querySelector(".sw-studio__ai [role='status']");
    assert.equal(aiStatus.textContent, i18n.snippetAIUnavailable);
    assert.equal(aiStatus.textContent.includes("片段端点"), false);
    controller.dispose();

    // 3. CSS 滚动与按钮防裁切验证
    const studioScss = readSourceFile("src/styles/_snippet-studio.scss");
    assert.match(studioScss, /&__layout\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\);/);
    assert.match(studioScss, /&__ai\s*\{[^}]*overflow-y:\s*auto;/);
    assert.match(studioScss, /&__ai-result-panel\s*\{[^}]*flex:\s*1 1 auto;/);
    assert.doesNotMatch(studioScss, /&__ai-result-panel\s*\{[^}]*flex:\s*1 0 auto;/);
    assert.match(studioScss, /&__commands\s*\{[^}]*position:\s*sticky;/);
    assert.match(studioScss, /&__ai[\s\S]*?> \.sw-studio__button\.is-primary\s*\{[^}]*flex:\s*0 0 auto;/);
});

// ---------------------------------------------------------------------------
// P1-6: 退役二级菜单清理 + 390×844 移动端单层合并底栏 + 缩短 placeholder
// ---------------------------------------------------------------------------
test("P1-6: 清理退役悬浮球二级菜单、合并移动端重复搜索/设置双层底栏并缩短搜索 placeholder", () => {
    const lifecycleSrc = readSourceFile("src/runtime/lifecycle-commands.ts");
    const launchpadMatch = lifecycleSrc.match(/lvLaunchpad\.register\(\{[\s\S]*?actions:\s*\[([\s\S]*?)\]/);
    assert.ok(launchpadMatch);
    assert.equal(launchpadMatch[1].includes("开关动作悬浮球"), false);
    assert.equal(launchpadMatch[1].includes("切片"), false, "连续切片暂存栈下线后不得再注册切片动作");
    assert.ok(launchpadMatch[1].includes("双栏"));
    assert.ok(launchpadMatch[1].includes("三栏"));

    const {buildMobileSwitcherHtml} = require("../src/surfaces/mobile/mobile-switcher-surface");
    const zh = require("../src/i18n/zh-CN.json");
    const html = buildMobileSwitcherHtml(zh);
    assert.equal(html.includes("sw__mobile-bottom-nav"), false, "必须移除重复的双层 .sw__mobile-bottom-nav");
    assert.ok(html.includes('class="sw__quick-actions sw__mobile-bottom-bar"'));
    assert.ok(html.includes(`placeholder="${zh.searchTabsMobile}"`), "移动端必须使用缩短后的 placeholder");
    assert.ok(zh.searchTabsMobile.length < zh.searchTabs.length);

    // 验证 QuickActionsHostRuntime.renderQuickActions 在移动端底栏不重复渲染「搜索/设置」
    const dom = new JSDOM(`<!doctype html><body>${html}</body>`);
    global.document = dom.window.document;
    try {
        const {QuickActionsHostRuntime} = require("../src/runtime/quick-actions-host.ts");
        const host = Object.assign(Object.create(QuickActionsHostRuntime.prototype), {
            i18n: zh,
            getSettings: () => ({quickActionsDisplayMobile: "bar", quickActionsCollapsedMobile: false, moduleVisibility: {}}),
            getQuickActions: () => [
                {id: "journal", label: "日记", icon: "iconCalendar", kind: "builtin", value: "journal", targets: ["mobile"], order: 10, enabled: true},
                {id: "settings", label: "设置", icon: "iconSettings", kind: "builtin", value: "settings", targets: ["mobile"], order: 20, enabled: true},
                {id: "search", label: "搜索", icon: "iconSearch", kind: "builtin", value: "search", targets: ["mobile"], order: 30, enabled: true},
            ],
            getQuickActionDeclaredTargets: () => undefined,
            moduleActionEnabled: () => true,
            getAvailablePlatformSurfaces: () => ["switcher", "workbench"],
            renderQuickActionIcon: (el, icon) => { el.innerHTML = `<svg><use xlink:href="#${icon}"></use></svg>`; },
        });
        host.renderQuickActions(dom.window.document.body, "mobile", null, () => {});
        const labels = Array.from(dom.window.document.querySelectorAll(".sw__quick-actions .sw__quick-action-label")).map((el) => el.textContent);
        assert.equal(labels.filter((l) => l === "搜索").length, 1, "移动端单层底栏只能有 1 个「搜索」");
        assert.equal(labels.filter((l) => l === zh.settingsShort).length, 1, "移动端单层底栏只能有 1 个「设置」");
        assert.ok(dom.window.document.querySelector(".sw__quick-actions .sw__mobile-nav-fav"), "合并后的底栏仍需保留 .sw__mobile-nav-fav");
    } finally {
        delete global.document;
        dom.window.close();
    }
});

// ---------------------------------------------------------------------------
// P2-1 ~ P2-7 全覆盖回归测试
// ---------------------------------------------------------------------------
test("P2-1: 与文档同名的真实首标题传递 blockId 并可在预览大纲中跳块", async () => {
    const {buildDocPreviewSnapshot} = require("../src/search-model.js");
    const outline = [
        {
            id: "20261125000000-docroot",
            name: "同名测试文档",
            type: "outline",
            depth: 0,
            blocks: [
                {id: "20261125010101-realh11", content: "同名测试文档", type: "NodeHeading", subType: "h1", depth: 0},
                {id: "20261125010102-realh22", content: "第二节", type: "NodeHeading", subType: "h2", depth: 1},
            ],
        },
    ];
    const snapshot = buildDocPreviewSnapshot(outline, []);
    assert.equal(snapshot.outline.length, 2);
    assert.equal(snapshot.outline[0].name, "同名测试文档");
    assert.equal(snapshot.outline[0].blockId, "20261125010101-realh11");
    assert.equal(snapshot.outline[1].blockId, "20261125010102-realh22");

    // 真实 doc-search-ui 预览渲染后点击同名首标题能跳到 20261125010101-realh11
    const docSearchSource = readSourceFile("src/doc-search-ui.ts");
    const ast = ts.createSourceFile("preview.ts", docSearchSource, ts.ScriptTarget.Latest, true);
    const names = new Set([
        "mountDocPreviewPane", "previewTabOrDoc", "previewBodyOf", "extractDocPreviewBlocks",
        "setDocPreviewHint", "setDocPreviewStatus", "cancelDocPreview", "scheduleDocPreview",
        "loadDocPreview", "ensureDocResultsBox", "disposeDocSearchSession", "docPreviewItemTitle",
        "docPreviewPinButtonOf", "syncDocPreviewPin", "toggleDocPreviewPin", "appendDocSearchHealthBadge",
        "createDocPreviewBody", "buildDocPreviewFindBar", "docPreviewFindToggleOf", "setDocPreviewFindOpen",
        "runDocPreviewFind", "moveDocPreviewHit", "updateDocPreviewFindCount", "focusDocPreviewHit", "resetDocPreviewFind",
    ]);
    const pieces = ast.statements.filter((n) => ts.isFunctionDeclaration(n)
        ? names.has(n.name?.text)
        : ts.isVariableStatement(n) && n.declarationList.declarations.some((d) => /^(docPreview|DOC_PREVIEW)/.test(d.name.getText(ast))));
    const compiled = ts.transpileModule(
        pieces.map((n) => n.getText(ast).replace(/^export\s+/, "")).join("\n"),
        {compilerOptions: {target: ts.ScriptTarget.ES2020}},
    ).outputText;

    const dom = new JSDOM('<div id="scroll"><div id="box" class="sw__doc-results"><button class="sw__doc-item" data-sw-doc-key="20261125000000-docroot"><span class="sw__doc-title">同名测试文档</span></button></div></div>');
    const jumpedHits = [];
    try {
        const findModule = require("../src/doc-preview-find.js");
        const {createPlatformStatus} = require("../src/platform-dom.js");
        const api = new Function(
            "document", "window", "BLOCK_ID_RE", "buildDocPreviewSnapshot", "createPlatformStatus",
            "disposeSearchSession", "applyPreviewFind", "clampScrollTop", "clearPreviewFind",
            "HIT_CLASS", "nextHitIndex", "openDocSearchResult",
            compiled + "\nreturn {mountDocPreviewPane, previewTabOrDoc, docPreviewClearCache};",
        )(
            dom.window.document, {setTimeout: (fn) => setTimeout(fn, 0), clearTimeout},
            /^\d{14}-[0-9a-z]+$/, buildDocPreviewSnapshot, createPlatformStatus,
            () => {}, findModule.applyPreviewFind, findModule.clampScrollTop, findModule.clearPreviewFind,
            findModule.HIT_CLASS, findModule.nextHitIndex,
            async (rootId, hitId) => { jumpedHits.push({rootId, hitId}); },
        );
        api.docPreviewClearCache();
        const host = {
            isMobile: false,
            fetchKernelJson: async (url) => url.includes("Outline")
                ? {code: 0, data: outline}
                : {code: 0, data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">正文</div></div>'}},
            i18n: {
                docSearchPreview: "Preview", docSearchPreviewContent: "Excerpt", docSearchPreviewOutline: "Outline",
                docSearchPreviewEmpty: "Select", docSearchPreviewLoading: "Loading", docSearchPreviewStatusLoading: "Loading",
                docSearchPreviewStatusReady: "Ready", docSearchPreviewFailed: "Failed", docSearchPreviewNoContent: "Empty",
                docSearchPreviewUnavailable: "Unavailable", docSearchPreviewPin: "Pin", docSearchPreviewUnpin: "Unpin",
                docSearchPreviewPinned: "Pinned", docSearchPreviewFind: "Find", docSearchPreviewFindScope: "Scope",
                docSearchPreviewFindNext: "Next", docSearchPreviewFindPrevious: "Prev", docSearchPreviewFindClose: "Close",
                docSearchPreviewFindNoResults: "None",
            },
            docSearchState: {health: new Map(), sessions: new Map(), filters: new Map(), notebookNames: new Map()},
        };
        const scroll = dom.window.document.getElementById("scroll");
        Object.defineProperty(scroll, "clientWidth", {value: 900});
        const box = dom.window.document.getElementById("box");
        api.mountDocPreviewPane.call(host, box, scroll);
        api.previewTabOrDoc.call(host, scroll, box.querySelector("button"), true);
        await new Promise((r) => setTimeout(r, 30));

        const btns = [...box.querySelectorAll(".sw__doc-preview-heading-btn")];
        assert.deepEqual(btns.map((b) => b.dataset.blockId), ["20261125010101-realh11", "20261125010102-realh22"]);
        btns[0].click();
        assert.deepEqual(jumpedHits, [{rootId: "20261125000000-docroot", hitId: "20261125010101-realh11"}]);
    } finally {
        dom.window.close();
    }
});

test("P2-2: agent-host searchDocuments 拆开 32 上限与下一页语义，末页返回 truncated:false 防死循环", async (t) => {
    withSiyuanStub(t);
    const {AgentHostRuntime} = require("../src/runtime/agent-host.ts");
    const docs15 = Array.from({length: 15}, (_, i) => ({
        id: `202611250000${String(i).padStart(2, "0")}-doc000${i}`,
        rootId: `202611250000${String(i).padStart(2, "0")}-doc000${i}`,
        title: `文档 ${i}`,
        hPath: `/文档 ${i}`,
        box: "20261125000000-nb00001",
    }));
    const origFetch = global.fetch;
    global.fetch = async () => new Response(JSON.stringify({code: 0, data: docs15}), {
        status: 200,
        headers: {"Content-Type": "application/json"},
    });
    const prevWindow = global.window;
    global.window = {setTimeout, clearTimeout};
    try {
        const host = Object.assign(Object.create(AgentHostRuntime.prototype), {
            activeAgentSearchControllers: new Set(),
            currentTabs: () => [],
            agentContentResult: (c) => c,
        });
        const page1 = await host.searchAgentDocuments({query: "文档", limit: 10, offset: 0});
        assert.equal(page1.count, 10);
        assert.equal(page1.truncated, true, "第一页存在下一页时应为 truncated:true");

        const page2 = await host.searchAgentDocuments({query: "文档", limit: 10, offset: 10});
        assert.equal(page2.count, 5);
        assert.equal(page2.total, 15);
        assert.equal(page2.truncated, false, "末页（<=32 且无下一页）必须返回 truncated:false，避免分页死循环");
    } finally {
        global.fetch = origFetch;
        if (prevWindow === undefined) delete global.window;
        else global.window = prevWindow;
    }
});

test("P2-3: reuseOpenTabs=true 在命中有 hitId 时透传 removeCurrentTab:true 原位复用不重开新页签", async () => {
    const docSearchSource = readSourceFile("src/doc-search-ui.ts");
    const ast = ts.createSourceFile("open-result.ts", docSearchSource, ts.ScriptTarget.Latest, true);
    const decl = ast.statements.find((n) => ts.isFunctionDeclaration(n) && n.name?.text === "openDocSearchResult");
    const compiled = ts.transpileModule(decl.getText(ast).replace(/^export\s+/, ""), {
        compilerOptions: {target: ts.ScriptTarget.ES2020},
    }).outputText;

    const {openDocumentOnDesktop} = require("../src/document-actions.js");
    const dom = new JSDOM('<div class="protyle-wysiwyg"><div data-node-id="20261125010102-h222222">H2</div></div>');
    try {
        const openTabCalls = [];
        const openDocSearchResultFn = new Function(
            "document", "window", "BLOCK_ID_RE", "openDocumentOnDesktop", "openTab", "logger", "showMessage",
            `${compiled}\nreturn openDocSearchResult;`,
        )(
            dom.window.document, dom.window, /^\d{14}-[0-9a-z]+$/,
            openDocumentOnDesktop, async (opts) => { openTabCalls.push(opts); }, {warn() {}}, () => {},
        );
        const reuseHost = {
            isMobile: false, app: {}, i18n: {openDocFailed: "failed"},
            reuseOpenTabsEnabled: () => true,
            activateTabForReuse: () => true,
        };
        await openDocSearchResultFn.call(reuseHost, "20261125000000-docroot", "20261125010102-h222222");
        assert.equal(openTabCalls.length, 1);
        assert.equal(openTabCalls[0].removeCurrentTab, true, "复用页签定位块时必须原位替换当前激活页签，不得另开重复页签");

        // 分屏（position='right'）不走复用，允许新开右侧分屏
        await openDocSearchResultFn.call(reuseHost, "20261125000000-docroot", "20261125010102-h222222", "right");
        assert.equal(openTabCalls.length, 2);
        assert.equal(openTabCalls[1].position, "right");
        assert.equal(openTabCalls[1].removeCurrentTab, undefined);
    } finally {
        dom.window.close();
    }
});

test("P2-4: 片段实验室与语言包不得向用户暴露「探针」调试词", () => {
    const zh = require("../src/i18n/zh-CN.json");
    const en = require("../src/i18n/en.json");
    assert.equal(zh.snippetCapabilityProbeOn.includes("探针"), false);
    assert.equal(zh.snippetCapabilityProbeOff.includes("探针"), false);
    assert.equal(zh.snippetProbeTitle.includes("探针"), false);
    assert.equal(en.snippetCapabilityProbeOn.toLowerCase().includes("probe"), false);
    assert.equal(en.snippetCapabilityProbeOff.toLowerCase().includes("probe"), false);

    const {buildSnippetPreviewDocument} = require("../src/snippet-studio-preview.js");
    const doc = buildSnippetPreviewDocument({
        scene: "reading",
        type: "css",
        content: "h1 { color: red; } .b3-callout { padding: 8px; }",
        labels: {
            probeTitle: zh.snippetProbeTitle,
            probeNote: zh.snippetProbeNote,
            probeCallout: zh.snippetProbeCallout,
        },
    });
    assert.equal(doc.includes("探针"), false);
});

test("P2-5: CARD_ICON_SPRITE 补齐图标", () => {
    const {CARD_ICON_SPRITE} = require("../src/runtime/plugin-types.ts");
    for (const iconId of ["iconQuote", "iconSparkles", "iconRiffCard"]) {
        assert.ok(CARD_ICON_SPRITE.includes(`id="${iconId}"`), `CARD_ICON_SPRITE 必须补齐 ${iconId}`);
    }
});

test("PR-AUDIT-SPEED-1: 穿透搜索结果页(.sw__doc-results.sw--with-preview)左列标签与网格不掉到预览栏下方，Studio AI 空态不压按钮", () => {
    const mobileScss = readSourceFile("src/styles/_03-switcher-mobile.scss");
    const adapterScss = readSourceFile("src/styles/_12-r54-surface-adapter.scss");
    const studioScss = readSourceFile("src/styles/_snippet-studio.scss");
    const studioJs = readSourceFile("src/snippet-studio-ui.js");

    assert.match(mobileScss, /&\.sw--with-preview\s*\{[\s\S]*?\.sw__window-label\s*\{\s*grid-column:\s*1;\s*grid-row:\s*1;\s*\}/);
    assert.match(mobileScss, /&\.sw--with-preview\s*\{[\s\S]*?\.sw__doc-grid\s*\{\s*grid-column:\s*1;/);
    assert.match(adapterScss, /:is\(\.sw__tab-preview,\s*\.sw__doc-results,\s*\.sw__unified-section\)\.sw--with-preview\s*\{[\s\S]*?grid-template-rows:\s*auto\s+minmax\(0,\s*1fr\);[\s\S]*?>\s*\.sw__window-label\s*\{\s*grid-column:\s*1;\s*grid-row:\s*1;\s*\}/);
    assert.match(studioScss, /&__ai-result-panel\s*\{[^}]*min-height:\s*fit-content;[^}]*flex:\s*1 1 auto;/);
    assert.match(studioJs, /aiThinkingHost\.scrollIntoView\?\./);
});
