"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const ts = require("typescript");
const sass = require("sass");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

test("UIFIX-SPEED-P0-1: stripSiYuanInlineMarkup 与全仓大纲/穿透/片段清洗彻底剥离 <span data-type=\"strong\"> 等内联标签与 IAL", () => {
    const {
        buildDocPreviewSnapshot,
        stripSnippetMarkup,
        stripSiYuanInlineMarkup,
        flattenOutlineTree,
        aggregatePenetrationResults,
        normalizePenetrationBlockResult,
        planPenetrationSearchRequest,
    } = require("../src/search-model.js");

    // 1. 老板图 2 实机复现用例：大纲节点带 <span data-type="strong">情况介绍</span>
    assert.equal(
        stripSiYuanInlineMarkup('<span data-type="strong">情况介绍</span>'),
        "情况介绍",
    );
    assert.equal(
        stripSiYuanInlineMarkup('<strong>一、</strong><em>总览</em> &amp; <mark>重点</mark> {: id="20261202000000-abc"}'),
        "一、总览 & 重点",
    );
    assert.equal(
        stripSiYuanInlineMarkup("A &lt; B &amp; C &#39;ok&#39; &apos;yes&apos; &#x27;z&#x27;"),
        "A < B & C 'ok' 'yes' 'z'",
    );

    // 2. buildDocPreviewSnapshot 大纲树清洗
    const snapshot = buildDocPreviewSnapshot([
        {
            id: "20261202000000-doc0001",
            name: "月度汇报",
            type: "outline",
            depth: 0,
            blocks: [
                {
                    id: "20261202000001-head001",
                    content: '<span data-type="strong">情况介绍</span>',
                    type: "NodeHeading",
                    subType: "h1",
                    depth: 0,
                    blocks: [
                        {
                            id: "20261202000002-head002",
                            content: '<em>核心</em> &amp; <a href="https://example.com">参考</a> {: style="color:red"}',
                            type: "NodeHeading",
                            subType: "h2",
                            depth: 1,
                        },
                    ],
                },
            ],
        },
    ], []);
    assert.deepEqual(
        snapshot.outline.map((x) => x.name),
        ["月度汇报", "情况介绍", "核心 & 参考"],
    );

    // 3. doc-search-ui.ts collectOutlineIds 与预览 DOM 渲染真实对接：带标签标题也能匹配到 blockId 并零标签渲染
    const docSearchSource = readSourceText(path.join(ROOT, "src", "doc-search-ui.ts"));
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
    const dom = new JSDOM('<div id="scroll"><div id="box" class="sw__doc-results"></div></div>');
    try {
        const findModule = require("../src/doc-preview-find.js");
        const {createPlatformStatus} = require("../src/platform-dom.js");
        const api = new Function(
            "document", "window", "BLOCK_ID_RE", "buildDocPreviewSnapshot", "stripSiYuanInlineMarkup",
            "createPlatformStatus", "disposeSearchSession", "applyPreviewFind", "clampScrollTop",
            "clearPreviewFind", "HIT_CLASS", "nextHitIndex", "openDocSearchResult",
            compiled + "\nreturn {docPreviewRenderContent};",
        )(
            dom.window.document, dom.window, /^\d{14}-[0-9a-z]+$/, buildDocPreviewSnapshot, stripSiYuanInlineMarkup,
            createPlatformStatus, () => {}, findModule.applyPreviewFind, findModule.clampScrollTop,
            findModule.clearPreviewFind, findModule.HIT_CLASS, findModule.nextHitIndex, async () => {},
        );
        const pane = dom.window.document.createElement("aside");
        pane.innerHTML = '<div class="sw__doc-preview-header"></div><div class="sw__doc-preview-body"></div>';
        const host = {
            isMobile: false,
            i18n: {
                docSearchPreview: "Preview",
                docSearchPreviewContent: "Excerpt",
                docSearchPreviewOutline: "Outline",
                docSearchPreviewStatusReady: "Ready",
                docSearchPreviewFailed: "Failed",
                docSearchPreviewNoContent: "Empty",
            },
        };
        api.docPreviewRenderContent.call(
            host,
            pane,
            "20261202000000-doc0001",
            "月度汇报",
            {
                data: [
                    {
                        id: "20261202000000-doc0001",
                        name: "月度汇报",
                        type: "outline",
                        depth: 0,
                        blocks: [
                            {id: "20261202000001-head001", content: '<span data-type="strong">情况介绍</span>', type: "NodeHeading", subType: "h1", depth: 0},
                        ],
                    },
                ],
            },
            {data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">正文</div></div>'}},
            false,
        );
        const headingBtn = pane.querySelector(".sw__doc-preview-heading-btn");
        assert.ok(headingBtn, "必须渲染可跳转的大纲标题按钮");
        assert.equal(headingBtn.textContent, "情况介绍", "大纲标题不得裸露 <span data-type=\"strong\">");
        assert.equal(headingBtn.dataset.blockId, "20261202000001-head001", "清洗后仍必须正确匹配 blockId");
    } finally {
        dom.window.close();
    }

    // 4. 穿透大纲 flattenOutlineTree & aggregatePenetrationResults
    const flat = flattenOutlineTree([
        {id: "20261202000001-head001", content: '<span data-type="strong">情况介绍</span> {: id="x"}', depth: 1},
    ]);
    assert.equal(flat[0].content, "情况介绍");

    const taskPlan = planPenetrationSearchRequest("-介绍");
    const taskRes = aggregatePenetrationResults(taskPlan, {
        data: [{id: "20261202000003-task001", root_id: "20261202000000-doc0001", content: '<span data-type="strong">情况介绍</span> {: id="y"}', markdown: "* [ ] 任务"}],
    });
    assert.equal(taskRes[0].title, "情况介绍");

    // 5. stripSnippetMarkup 与 normalizePenetrationBlockResult
    assert.equal(stripSnippetMarkup('<span data-type="strong">情况介绍</span>'), "情况介绍");
    assert.equal(stripSnippetMarkup("if a < b and c > d then"), "if a < b and c > d then");
    const blk = normalizePenetrationBlockResult({
        id: "20261202000004-blk0001",
        root_id: "20261202000000-doc0001",
        content: '<span data-type="strong">情况介绍</span> &amp; <strong>加粗</strong> {: id="z"}',
    });
    assert.equal(blk.content, "情况介绍 & 加粗");
});

test("UIFIX-SPEED-P0-2: _11-ui-polish.scss 移除误伤填充图标的 svg:not([fill]) 规则", () => {
    const polishScss = readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss"));
    assert.equal(polishScss.includes("svg:not([fill])"), false, "_11-ui-polish.scss 不得存在 svg:not([fill])");
    assert.match(polishScss, /svg\[fill="none"\]\s*\{\s*fill:\s*none;\s*\}/);

    const compiled = sass.compile(path.join(ROOT, "src", "index.scss")).css;
    assert.equal(compiled.includes("svg:not([fill])"), false, "编译产物中不得残留 svg:not([fill])");
});

test("UIFIX-SPEED-P0-3: quick-actions-host 与 platform-chrome 正确使用 SVG XML 命名空间", () => {
    const quickHostSrc = readSourceText(path.join(ROOT, "src", "runtime", "quick-actions-host.ts"));
    const chromeSrc = readSourceText(path.join(ROOT, "src", "runtime", "platform-chrome.ts"));
    assert.equal(/\.createElement\(\s*["']svg["']\s*\)/.test(quickHostSrc), false, "quick-actions-host.ts 禁止使用 createElement('svg')");
    assert.equal(/\.createElement\(\s*["']svg["']\s*\)/.test(chromeSrc), false, "platform-chrome.ts 禁止使用 createElement('svg')");

    const dom = new JSDOM("<!doctype html><body></body>");
    global.document = dom.window.document;
    try {
        const {QuickActionsHostRuntime} = require("../src/runtime/quick-actions-host.ts");
        const host = Object.assign(Object.create(QuickActionsHostRuntime.prototype), {
            i18n: {quickIconImage: "Image"},
            renderQuickActionIcon: (el, icon) => { el.textContent = icon; },
        });
        const btn = dom.window.document.createElement("button");
        host.renderQuickActionIconButton(btn, "iconStar");
        const arrow = btn.querySelector(".sw-setting__quick-icon-arrow");
        assert.ok(arrow, "必须渲染展开箭头 SVG");
        assert.equal(arrow.namespaceURI, "http://www.w3.org/2000/svg", "SVG 必须处于 SVG 命名空间");
        const use = arrow.querySelector("use");
        assert.ok(use, "必须包含 <use> 子节点");
        assert.equal(use.namespaceURI, "http://www.w3.org/2000/svg", "<use> 必须处于 SVG 命名空间");
    } finally {
        delete global.document;
        dom.window.close();
    }
});

test("UIFIX-SPEED-P0-4: 英文模式快捷动作图标选择器点击「All」不再变空态", () => {
    const en = require("../src/i18n/en.json");
    const dom = new JSDOM("<!doctype html><body></body>");
    global.document = dom.window.document;
    try {
        const {QuickActionsHostRuntime} = require("../src/runtime/quick-actions-host.ts");
        const host = Object.assign(Object.create(QuickActionsHostRuntime.prototype), {
            i18n: en,
            activeIconPickerCleanup: null,
            renderQuickActionIcon: (el, icon) => { el.textContent = icon; },
        });
        host.openQuickActionIconPicker(
            {id: "a1", label: "Test", icon: "iconLayout", kind: "builtin", value: "home", order: 0, enabled: true},
            () => {},
        );
        const catButtons = Array.from(dom.window.document.querySelectorAll(".sw-quick-icon-picker__cat"));
        const allBtn = catButtons.find((b) => b.textContent === en.quickIconCategoryAll);
        assert.ok(allBtn, "必须存在英文 All 分类按钮");
        const initialCount = dom.window.document.querySelectorAll(".sw-quick-icon-picker__item").length;
        assert.ok(initialCount > 0, "英文模式初始展开图标网格不得为空");

        const otherCatBtn = catButtons.find((b) => b !== allBtn);
        if (otherCatBtn) {
            otherCatBtn.click();
        }
        allBtn.click();
        const afterAllCount = dom.window.document.querySelectorAll(".sw-quick-icon-picker__item").length;
        assert.equal(afterAllCount, initialCount, "英文模式点击 All 后必须展示全量图标");
        host.activeIconPickerCleanup?.();
    } finally {
        delete global.document;
        dom.window.close();
    }
});
