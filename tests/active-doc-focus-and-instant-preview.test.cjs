// 20261118-01: 第一面板启动默认聚焦当前活动文档并即时渲染大纲正文预览（零阻塞秒开架构）契约与行为测试
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const ts = require("typescript");
const {JSDOM} = require("jsdom");
const {readSourceFile, readSourceText} = require("./source-scan.cjs");
const {buildDocPreviewSnapshot} = require("../src/search-model.js");
const {createPlatformStatus} = require("../src/platform-dom.js");
const findModule = require("../src/doc-preview-find.js");

const root = path.resolve(__dirname, "..");
const indexTs = readSourceText(path.join(root, "src", "index.ts"));
const docSearchTs = readSourceFile("src/doc-search-ui.ts");

test("20261118-01 静态契约: index.ts 遍历卡片优先比对 activeTabId / activeRootId 锁定焦点", () => {
    assert.match(
        indexTs,
        /const isItemActive = Boolean\(\s*\(ctx\.activeTabId && item\.tab\.id === ctx\.activeTabId\) \|\|\s*\(ctx\.activeRootId && itemRootId === ctx\.activeRootId\)\s*\);/,
        "必须优先比对 tab.id 与 rootId 锁定当前活动文档",
    );
    assert.match(
        indexTs,
        /if \(isItemActive\) \{\s*focusState\.defaultFocusIndex = all\.length - 1;\s*focusState\.matchedActive = true;\s*\} else if \(!focusState\.matchedActive\) \{/,
        "命中活动文档后必须标记 matchedActive 且不得被后续 MRU 覆盖",
    );
    assert.match(
        indexTs,
        /this\.focusCard\(all\[focusState\.defaultFocusIndex\]\?\.card, true\);/,
        "初始焦点必须向 focusCard 传入 domFocus=true 触发即时预览",
    );
    assert.match(
        indexTs,
        /this\.centerCardInView\(card, scrollElement\);/,
        "卡片聚焦必须配合 centerCardInView 确保可视区居中",
    );
});

test("20261118-01 静态契约: doc-search-ui.ts 具备 LRU 内存缓存加速与 immediate 即时调度", () => {
    assert.match(
        docSearchTs,
        /export function previewTabOrDoc\(this: DocSearchUiHost, scrollElement: HTMLElement, item: HTMLElement, immediate = false\): void/,
        "previewTabOrDoc 必须支持 immediate 参数",
    );
    assert.match(
        docSearchTs,
        /function scheduleDocPreview\(this: DocSearchUiHost, scrollElement: HTMLElement, item: HTMLElement, immediate = false, keepInFlight = false\): void/,
        "scheduleDocPreview 必须支持 immediate 与同目标 keepInFlight 参数",
    );
    assert.match(
        docSearchTs,
        /const docPreviewLRUCache = new Map<string, IDocPreviewCacheEntry>\(\);/,
        "必须声明 docPreviewLRUCache 内存字典",
    );
    assert.match(
        docSearchTs,
        /const cached = docPreviewGetCache\(rootId\);[\s\S]*?if \(cached\) \{[\s\S]*?docPreviewRenderContent\.call/,
        "loadDocPreview 必须优先命中 LRU 缓存秒填",
    );
});

function createPreviewFixture(fetchKernelJson) {
    const dom = new JSDOM('<div id="scroll"><div id="box" class="sw__doc-results"><button class="sw__doc-item" data-sw-doc-key="20260926000000-active1"><span class="sw__doc-title">Active Document</span></button></div></div>');
    const document = dom.window.document;
    const timers = new Map();
    let id = 0;
    const window = {
        setTimeout: (fn, delay) => {
            const timerId = ++id;
            timers.set(timerId, {fn, delay});
            return timerId;
        },
        clearTimeout: (timerId) => timers.delete(timerId),
    };

    const ast = ts.createSourceFile("preview.ts", docSearchTs, ts.ScriptTarget.Latest, true);
    const names = new Set(["mountDocPreviewPane", "previewTabOrDoc", "previewBodyOf", "extractDocPreviewBlocks", "setDocPreviewHint", "setDocPreviewStatus", "cancelDocPreview", "scheduleDocPreview", "loadDocPreview", "ensureDocResultsBox", "disposeDocSearchSession", "docPreviewItemTitle", "docPreviewPinButtonOf", "syncDocPreviewPin", "toggleDocPreviewPin", "appendDocSearchHealthBadge", "createDocPreviewBody", "buildDocPreviewFindBar", "docPreviewFindToggleOf", "setDocPreviewFindOpen", "runDocPreviewFind", "moveDocPreviewHit", "updateDocPreviewFindCount", "focusDocPreviewHit", "resetDocPreviewFind"]);
    const pieces = ast.statements.filter((n) => ts.isFunctionDeclaration(n) ? names.has(n.name?.text) : ts.isVariableStatement(n) && n.declarationList.declarations.some((d) => /^(docPreview|DOC_PREVIEW)/.test(d.name.getText(ast))));
    const compiled = ts.transpileModule(pieces.map((n) => n.getText(ast).replace(/^export\s+/, "")).join("\n"), {compilerOptions: {target: ts.ScriptTarget.ES2020}}).outputText;

    const api = new Function(
        "document", "window", "BLOCK_ID_RE", "buildDocPreviewSnapshot", "createPlatformStatus", "disposeSearchSession", "applyPreviewFind", "clampScrollTop", "clearPreviewFind", "HIT_CLASS", "nextHitIndex",
        compiled + "\nreturn {mountDocPreviewPane, previewTabOrDoc, scheduleDocPreview, loadDocPreview, docPreviewLRUCache, docPreviewGetCache, docPreviewSetCache, docPreviewClearCache};"
    )(document, window, /^\d{14}-[0-9a-z]+$/, buildDocPreviewSnapshot, createPlatformStatus, () => {}, findModule.applyPreviewFind, findModule.clampScrollTop, findModule.clearPreviewFind, findModule.HIT_CLASS, findModule.nextHitIndex);

    const host = {
        isMobile: false,
        fetchKernelJson,
        i18n: {
            docSearchPreview: "Preview", docSearchPreviewContent: "Content", docSearchPreviewOutline: "Outline",
            docSearchPreviewEmpty: "Empty", docSearchPreviewLoading: "Loading preview...", docSearchPreviewStatusLoading: "Loading",
            docSearchPreviewStatusReady: "Ready", docSearchPreviewFailed: "Failed", docSearchPreviewNoContent: "No content",
            docSearchPreviewUnavailable: "Unavailable", docSearchPreviewPin: "Pin", docSearchPreviewUnpin: "Unpin",
            docSearchPreviewPinned: "Pinned", docSearchPreviewFind: "Find", docSearchPreviewFindScope: "Scope",
            docSearchPreviewFindNext: "Next", docSearchPreviewFindPrevious: "Prev", docSearchPreviewFindClose: "Close",
            docSearchPreviewFindNoResults: "None",
        },
        docSearchState: {health: new Map(), sessions: new Map(), filters: new Map(), notebookNames: new Map()},
    };
    const scroll = document.getElementById("scroll");
    Object.defineProperty(scroll, "clientWidth", {value: 900});
    const box = document.getElementById("box");
    api.mountDocPreviewPane.call(host, box, scroll);
    const item = box.querySelector("button");

    return {api, host, scroll, box, item, timers, dom};
}

test("20261118-01 行为验证: immediate=true 跳过 300ms setTimeout 并在微任务中即时发起预览", async () => {
    let fetchCalls = 0;
    const f = createPreviewFixture(async (url) => {
        fetchCalls++;
        return url.includes("Outline")
            ? {code: 0, data: [{name: "Instant Heading", level: 1}]}
            : {code: 0, data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">Instant Text</div></div>'}};
    });

    try {
        // immediate = true 调用
        f.api.previewTabOrDoc.call(f.host, f.scroll, f.item, true);

        // 验证：300ms 的 setTimeout 计时器未被排入！
        assert.equal(f.timers.size, 0, "immediate 模式严禁启动 setTimeout 300ms 计时器");

        // 等待微任务与网络完成
        await new Promise((resolve) => setImmediate(resolve));
        await new Promise((resolve) => setImmediate(resolve));

        assert.equal(fetchCalls, 2, "微任务已成功并行拉取 outline 与 getDoc");
        const pane = f.box.querySelector(".sw__doc-preview");
        assert.ok(pane.textContent.includes("Instant Heading"), "大纲已即时渲染");
        assert.ok(pane.textContent.includes("Instant Text"), "正文已即时渲染");
        assert.equal(pane.querySelector(".sw__doc-preview-status")?.textContent, "Ready");
    } finally {
        f.dom.window.close();
    }
});

test("20261118-01 行为验证: LRU 内存缓存秒填与二次访问 0 网络请求", async () => {
    let networkFetches = 0;
    const f = createPreviewFixture(async (url) => {
        networkFetches++;
        return url.includes("Outline")
            ? {code: 0, data: [{name: "Cached Section", level: 1}]}
            : {code: 0, data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">Cached Paragraph Content</div></div>'}};
    });

    try {
        // 第一次访问：走网络并写入缓存
        f.api.previewTabOrDoc.call(f.host, f.scroll, f.item, true);
        await new Promise((resolve) => setImmediate(resolve));
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(networkFetches, 2, "首次请求完成 2 次端点拉取");

        // 验证已存入缓存
        const cached = f.api.docPreviewGetCache("20260926000000-active1");
        assert.ok(cached, "结果必须已写入 docPreviewLRUCache");

        // 清空 pane 内容模拟重新聚焦/打开
        const pane = f.box.querySelector(".sw__doc-preview");
        f.box.querySelector(".sw__doc-preview-body").textContent = "";

        // 第二次访问同一卡片
        f.api.previewTabOrDoc.call(f.host, f.scroll, f.item, true);

        // 同步直接渲染完毕！网络调用计数保持不变！
        assert.equal(networkFetches, 2, "命中 LRU 缓存时网络端点调用次数严禁增加（0 网络请求）");
        assert.ok(pane.textContent.includes("Cached Section"), "秒填大纲");
        assert.ok(pane.textContent.includes("Cached Paragraph Content"), "秒填正文");
    } finally {
        f.dom.window.close();
    }
});

test("20261118-01 行为验证: 未命中缓存时骨架屏平滑过渡", async () => {
    let resolver;
    const pendingPromise = new Promise((resolve) => { resolver = resolve; });
    const f = createPreviewFixture(() => pendingPromise);

    try {
        f.api.previewTabOrDoc.call(f.host, f.scroll, f.item, true);
        await new Promise((resolve) => setImmediate(resolve));

        const pane = f.box.querySelector(".sw__doc-preview");
        const skeleton = pane.querySelector(".sw__doc-status-skeleton");
        assert.ok(skeleton, "未完成网络响应前必须展示骨架屏");
        const lines = skeleton.querySelectorAll(".sw__doc-status-skeleton-line");
        assert.ok(lines.length >= 3, "骨架屏应包含多级占位条");

        resolver({code: 0, data: []});
    } finally {
        f.dom.window.close();
    }
});
