const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const ts = require("typescript");
const { JSDOM } = require("jsdom");
const { readSourceFile } = require("./source-scan.cjs");
const { buildDocPreviewSnapshot, matchesParsedQuery, parseSearchQuery, pinyinTitleHit } = require("../src/search-model.js");
const { createPlatformStatus } = require("../src/platform-dom.js");
const findModule = require("../src/doc-preview-find.js");
const { openDocumentOnDesktop } = require("../src/document-actions.js");

test("Wave 3 行为验证 1: filterCards 多词拼音 AND 语义与排除词真实DOM过滤", () => {
    const cardsSource = readSourceFile("src/runtime/switcher-cards.ts");
    const ast = ts.createSourceFile("switcher-cards.ts", cardsSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const klass = ast.statements.find((n) => ts.isClassDeclaration(n) && n.name?.text === "SwitcherCardsRuntime");
    const method = klass?.members.find((m) => ts.isMethodDeclaration(m) && m.name?.getText(ast) === "filterCards");
    assert.ok(method, "SwitcherCardsRuntime.filterCards 必须存在");
    const compiled = ts.transpileModule(`class Host {${method.getText(ast)}}`, {
        compilerOptions: { target: ts.ScriptTarget.ES2020 },
    }).outputText;

    const dom = new JSDOM(`
        <div id="scroll">
            <div class="sw__group">
                <div class="sw__card" data-title="架构设计规范" data-root-id="doc-a" data-search-path="/核心" data-notebook-id="nb1"><div class="sw__meta"></div></div>
                <div class="sw__card" data-title="架构旧版归档" data-root-id="doc-b" data-search-path="/归档" data-notebook-id="nb1"><div class="sw__meta"></div></div>
                <div class="sw__card" data-title="检索工作流纪要" data-root-id="doc-c" data-search-path="/核心" data-notebook-id="nb1"><div class="sw__meta"></div></div>
            </div>
        </div>
    `);
    try {
        const scroll = dom.window.document.getElementById("scroll");
        const HostClass = new Function(
            "parseSearchQuery", "matchesParsedQuery", "pinyinTitleHit", "buildSearchDocumentFilterMatcher",
            `${compiled}\nreturn Host;`,
        )(parseSearchQuery, matchesParsedQuery, pinyinTitleHit, () => () => true);

        const host = new HostClass();
        host.docSearchState = { filters: new Map() };
        host.getSettings = () => ({ pinyinMatch: true });
        host.updateDigitBadges = () => {};

        // 1. 多词拼音 AND：jg gf 仅命中《架构设计规范》
        assert.equal(host.filterCards(scroll, "jg gf", new Set(), {}), 1);
        assert.equal(scroll.querySelector('[data-root-id="doc-a"]').classList.contains("fn__none"), false);
        assert.equal(scroll.querySelector('[data-root-id="doc-b"]').classList.contains("fn__none"), true);
        assert.equal(scroll.querySelector('[data-root-id="doc-c"]').classList.contains("fn__none"), true);

        // 2. 多词负例：jg gz 中 gz 不在《架构设计规范》里，不可靠单 token .some() 误放行
        assert.equal(host.filterCards(scroll, "jg gz", new Set(), {}), 0);

        // 3. 排除词：jg -旧版 命中《架构设计规范》，剔除《架构旧版归档》
        assert.equal(host.filterCards(scroll, "jg -旧版", new Set(), {}), 1);
        assert.equal(scroll.querySelector('[data-root-id="doc-a"]').classList.contains("fn__none"), false);
        assert.equal(scroll.querySelector('[data-root-id="doc-b"]').classList.contains("fn__none"), true);
    } finally {
        dom.window.close();
    }
});

test("Wave 3 行为验证 2: 同级同名大纲标题按序映射独立 block ID（不覆盖第 2/3 个标题）", async () => {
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
        { compilerOptions: { target: ts.ScriptTarget.ES2020 } },
    ).outputText;

    const dom = new JSDOM('<div id="scroll"><div id="box" class="sw__doc-results"><button class="sw__doc-item" data-sw-doc-key="20261125000000-docroot"><span class="sw__doc-title">重复标题测试文档</span></button></div></div>');
    const document = dom.window.document;
    const timers = new Map();
    let tid = 0;
    const window = { setTimeout: (fn) => (timers.set(++tid, fn), tid), clearTimeout: (id) => timers.delete(id) };
    const jumpedHits = [];
    try {
        const api = new Function(
            "document", "window", "BLOCK_ID_RE", "buildDocPreviewSnapshot", "createPlatformStatus",
            "disposeSearchSession", "applyPreviewFind", "clampScrollTop", "clearPreviewFind",
            "HIT_CLASS", "nextHitIndex", "openDocSearchResult",
            compiled + "\nreturn {mountDocPreviewPane, previewTabOrDoc, docPreviewClearCache};",
        )(
            document, window, /^\d{14}-[0-9a-z]+$/, buildDocPreviewSnapshot, createPlatformStatus,
            () => {}, findModule.applyPreviewFind, findModule.clampScrollTop, findModule.clearPreviewFind,
            findModule.HIT_CLASS, findModule.nextHitIndex,
            async (rootId, hitId) => { jumpedHits.push({ rootId, hitId }); },
        );
        api.docPreviewClearCache();

        const host = {
            isMobile: false,
            fetchKernelJson: async (url) => {
                if (url.includes("Outline")) {
                    return {
                        code: 0,
                        data: [{
                            id: "20261125000000-docroot",
                            name: "重复标题测试文档",
                            depth: 0,
                            blocks: [
                                { id: "20261125010101-aaaaaaa", name: "小结", depth: 1 },
                                { id: "20261125010102-bbbbbbb", name: "小结", depth: 1 },
                                { id: "20261125010103-ccccccc", name: "小结", depth: 1 },
                            ],
                        }],
                    };
                }
                return { code: 0, data: { content: '<div data-type="NodeParagraph"><div contenteditable="true">正文</div></div>' } };
            },
            i18n: {
                docSearchPreview: "Preview", docSearchPreviewContent: "Excerpt", docSearchPreviewOutline: "Outline",
                docSearchPreviewEmpty: "Select", docSearchPreviewLoading: "Loading", docSearchPreviewStatusLoading: "Loading",
                docSearchPreviewStatusReady: "Ready", docSearchPreviewFailed: "Failed", docSearchPreviewNoContent: "Empty",
                docSearchPreviewUnavailable: "Unavailable", docSearchPreviewPin: "Pin", docSearchPreviewUnpin: "Unpin",
                docSearchPreviewPinned: "Pinned", docSearchPreviewFind: "Find", docSearchPreviewFindScope: "Scope",
                docSearchPreviewFindNext: "Next", docSearchPreviewFindPrevious: "Prev", docSearchPreviewFindClose: "Close",
                docSearchPreviewFindNoResults: "None",
            },
            docSearchState: { health: new Map(), sessions: new Map(), filters: new Map(), notebookNames: new Map() },
        };
        const scroll = document.getElementById("scroll");
        Object.defineProperty(scroll, "clientWidth", { value: 900 });
        const box = document.getElementById("box");
        api.mountDocPreviewPane.call(host, box, scroll);
        api.previewTabOrDoc.call(host, scroll, box.querySelector("button"), true);
        await new Promise((r) => setTimeout(r, 30));

        const btns = [...box.querySelectorAll(".sw__doc-preview-heading-btn")];
        assert.deepEqual(btns.map((b) => b.dataset.blockId), [
            "20261125010101-aaaaaaa",
            "20261125010102-bbbbbbb",
            "20261125010103-ccccccc",
        ]);
        btns[1].click();
        btns[2].click();
        assert.deepEqual(jumpedHits, [
            { rootId: "20261125000000-docroot", hitId: "20261125010102-bbbbbbb" },
            { rootId: "20261125000000-docroot", hitId: "20261125010103-ccccccc" },
        ]);
    } finally {
        dom.window.close();
    }
});

test("Wave 3 行为验证 3: openDocSearchResult 复用页签与移动端均严格定位 hitId 标题块", async () => {
    const docSearchSource = readSourceFile("src/doc-search-ui.ts");
    const ast = ts.createSourceFile("open-result.ts", docSearchSource, ts.ScriptTarget.Latest, true);
    const decl = ast.statements.find((n) => ts.isFunctionDeclaration(n) && n.name?.text === "openDocSearchResult");
    assert.ok(decl, "openDocSearchResult 必须存在");
    const compiled = ts.transpileModule(decl.getText(ast).replace(/^export\s+/, ""), {
        compilerOptions: { target: ts.ScriptTarget.ES2020 },
    }).outputText;

    const dom = new JSDOM('<div class="protyle-wysiwyg"><div data-node-id="20261125010102-h222222">H2</div><div data-node-id="20261125010103-h333333">H3</div></div>');
    try {
        const scrolledNodes = [];
        dom.window.document.querySelectorAll("[data-node-id]").forEach((el) => {
            el.scrollIntoView = () => { scrolledNodes.push(el.getAttribute("data-node-id")); };
        });

        const openTabCalls = [];
        const openDocSearchResultFn = new Function(
            "document", "window", "BLOCK_ID_RE", "openDocumentOnDesktop", "openTab", "logger", "showMessage",
            `${compiled}\nreturn openDocSearchResult;`,
        )(
            dom.window.document,
            dom.window,
            /^\d{14}-[0-9a-z]+$/,
            openDocumentOnDesktop,
            async (opts) => { openTabCalls.push(opts); },
            { warn() {} },
            () => {},
        );

        // 3A. 桌面复用开启 + 已有页签激活 + 传入 hitId：不可丢弃 hitId，必须定位到块
        let reusedRoot = "";
        const desktopReuseHost = {
            isMobile: false,
            app: {},
            i18n: { openDocFailed: "failed" },
            reuseOpenTabsEnabled: () => true,
            activateTabForReuse: (rootId) => { reusedRoot = rootId; return true; },
        };
        await openDocSearchResultFn.call(desktopReuseHost, "20261125000000-docroot", "20261125010102-h222222");
        assert.equal(reusedRoot, "20261125000000-docroot");
        assert.equal(openTabCalls.length, 1);
        assert.equal(openTabCalls[0]?.doc?.id, "20261125010102-h222222");
        assert.deepEqual(scrolledNodes, ["20261125010102-h222222"]);

        // 3B. 移动端打开携带 hitId：先 mobileOpenDoc(rootId) 再定位到 hitId 块
        const mobileOpenedRoots = [];
        const mobileHost = {
            isMobile: true,
            app: {},
            i18n: { openDocFailed: "failed" },
            reuseOpenTabsEnabled: () => false,
            activateTabForReuse: () => false,
            fetchKernelJson: async () => ({ data: [{ root_id: "20261125000000-docroot" }] }),
            mobileOpenDoc: async (root) => { mobileOpenedRoots.push(root); return true; },
        };
        await openDocSearchResultFn.call(mobileHost, "20261125000000-docroot", "20261125010103-h333333");
        assert.deepEqual(mobileOpenedRoots, ["20261125000000-docroot"]);
        assert.deepEqual(scrolledNodes, ["20261125010102-h222222", "20261125010103-h333333"]);
    } finally {
        dom.window.close();
    }
});

test("Wave 3 行为验证 4: undoLastClosedTab 恢复关闭页签后同步恢复滚动现场且主入口 AST 零静态引入周边分包", async () => {
    const historySource = readSourceFile("src/runtime/history-host.ts");
    const historyAst = ts.createSourceFile("history-host.ts", historySource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const historyClass = historyAst.statements.find((n) => ts.isClassDeclaration(n) && n.name?.text === "HistoryHostRuntime");
    const undoMethod = historyClass?.members.find((m) => ts.isMethodDeclaration(m) && m.name?.getText(historyAst) === "undoLastClosedTab");
    assert.ok(undoMethod, "HistoryHostRuntime.undoLastClosedTab 必须存在");
    const compiledUndo = ts.transpileModule(`class Host {${undoMethod.getText(historyAst)}}`, {
        compilerOptions: { target: ts.ScriptTarget.ES2020 },
    }).outputText;
    const HostClass = new Function(
        "CLOSED_HISTORY_KEY", "logger", "showMessage",
        `${compiledUndo}\nreturn Host;`,
    )("sw_closed_history", { warn() {} }, () => {});

    const restoredScrolls = [];
    const openedTabs = [];
    const fakeHost = new HostClass();
    Object.assign(fakeHost, {
        isMobile: false,
        app: {},
        i18n: {},
        data: { sw_closed_history: [{ rootId: "20261125000000-docroot", title: "测试文档", closedAt: 1000 }] },
        getClosedHistory: () => [{ rootId: "20261125000000-docroot", title: "测试文档", closedAt: 1000 }],
        removeClosedHistoryEntry: async () => {},
        navigation: {
            getClosedHistory: () => [{ rootId: "20261125000000-docroot", title: "测试文档", closedAt: 1000 }],
            removeClosedHistoryEntry: async () => {},
        },
        bridge: {
            openTab: async (opts) => { openedTabs.push(opts); },
        },
        saveDataDebounced: () => {},
        refreshOpenHistoryDropdowns: () => {},
        applyDocScrollAfterOpen: (rootId) => { restoredScrolls.push(rootId); },
    });
    fakeHost.undoLastClosedTab();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(openedTabs.length, 1);
    assert.equal(openedTabs[0]?.doc?.id, "20261125000000-docroot");
    assert.deepEqual(restoredScrolls, ["20261125000000-docroot"]);

    // AST 检查 src/index.ts 不得静态 import second-panel-ui / home-store-ui / snippet-studio-ui
    const indexAst = ts.createSourceFile("index.ts", readSourceFile("src/index.ts"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const staticSpecifiers = indexAst.statements
        .filter(ts.isImportDeclaration)
        .map((d) => String(d.moduleSpecifier.text || ""));
    assert.equal(staticSpecifiers.some((s) => /second-panel-ui|home-store-ui|snippet-studio-ui/.test(s)), false);
});
