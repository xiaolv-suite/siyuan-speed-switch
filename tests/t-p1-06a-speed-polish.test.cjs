// T-P1-06a（小驴雷切外科减负）：R-雷切-06 视口动态 1-9 角标 + 300ms 预览防闪烁/淡化居中。
const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {readSourceFile} = require("./source-scan.cjs");
const {buildDocPreviewSnapshot} = require("../src/search-model.js");
const {createPlatformStatus} = require("../src/platform-dom.js");
const findModule = require("../src/doc-preview-find.js");
const {isImeComposing} = require("../src/libs/core/lv-ime.ts");

const I18N = new Proxy({}, {get(target, prop) { if (typeof prop !== "string") return undefined; return target[prop] ?? prop; }});
class MenuStub { constructor() { this.items = []; } addItem(item) { this.items.push(item); } addSeparator() {} open() {} close() {} }
const originalLoad = Module._load;
Module._load = function (request) {
    if (request && String(request).endsWith(".scss")) return {};
    if (request === "siyuan") {
        return {
            Plugin: class {}, Dialog: class {}, Menu: MenuStub, showMessage: () => {},
            getAllTabs: () => [], getActiveTab: () => undefined, openTab: async () => {},
            getFrontend: () => "desktop",
        };
    }
    return originalLoad.apply(this, arguments);
};
let dom = new JSDOM("<!doctype html><body></body>", {url: "http://localhost/"});
function mountGlobals() {
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.Element = dom.window.Element;
    global.Node = dom.window.Node;
    global.CustomEvent = dom.window.CustomEvent;
    global.getComputedStyle = dom.window.getComputedStyle;
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
}
mountGlobals();
const {SwitcherCardsRuntime} = require("../src/runtime/switcher-cards.ts");
const {SwitcherKeyboardNavRuntime} = require("../src/runtime/switcher-keyboard-nav.ts");
const {createDocSearchState} = require("../src/doc-search-state.ts");
test.after(() => { Module._load = originalLoad; dom.window.close(); });

test("R-雷切-06: digit badges number the first 9 cards intersecting the viewport and renumber on scroll", async () => {
    dom.window.close();
    dom = new JSDOM(`<!doctype html><body><div id="scroll">${Array.from({length: 12}, (_, i) =>
        `<div class="sw__group"><div class="sw__card" data-tab-id="tab-${i}"></div></div>`).join("")}</div></body>`, {url: "http://localhost/"});
    mountGlobals();
    const scroll = dom.window.document.getElementById("scroll");
    let scrollTop = 0;
    Object.defineProperty(scroll, "scrollTop", {get: () => scrollTop, set: (value) => { scrollTop = Number(value) || 0; }});
    scroll.getBoundingClientRect = () => ({top: 0, bottom: 240, left: 0, right: 500, width: 500, height: 240});
    const cards = [...scroll.querySelectorAll(".sw__card")];
    cards.forEach((card, index) => {
        card.getBoundingClientRect = () => {
            const top = index * 80 - scrollTop;
            return {top, bottom: top + 76, left: 0, right: 160, width: 160, height: 76};
        };
    });
    const backTopBtn = dom.window.document.createElement("div");
    backTopBtn.className = "sw__back-top";
    dom.window.document.body.appendChild(backTopBtn);
    dom.window.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
    dom.window.cancelAnimationFrame = (id) => clearTimeout(id);
    const dialogSource = readSourceFile("src/runtime/switcher-dialog.ts");
    const dialogAst = ts.createSourceFile("switcher-dialog.ts", dialogSource, ts.ScriptTarget.Latest, true);
    const backTopMethod = dialogAst.statements.filter((node) => ts.isClassDeclaration(node))
        .flatMap((node) => node.members)
        .find((node) => ts.isMethodDeclaration(node) && node.name?.getText(dialogAst) === "bindSwitcherBackTop");
    assert.ok(backTopMethod, "production bindSwitcherBackTop must exist");
    const backTopCompiled = ts.transpileModule(
        `const BACK_TOP_THRESHOLD_PX = 240; class BackTopHarness { ${backTopMethod.getText(dialogAst)} } return BackTopHarness;`,
        {compilerOptions: {target: ts.ScriptTarget.ES2020}},
    ).outputText;
    const BackTopHarness = new Function("window", backTopCompiled)(dom.window);
    const runtime = new BackTopHarness();
    runtime.updateDigitBadges = (element) => SwitcherCardsRuntime.prototype.updateDigitBadges.call({}, element);
    const dialog = {element: {querySelector: (selector) => (selector === ".sw__back-top" ? backTopBtn : null)}};
    const dispose = runtime.bindSwitcherBackTop(dialog, scroll);
    SwitcherCardsRuntime.prototype.updateDigitBadges.call({}, scroll);
    assert.deepEqual(cards.slice(0, 4).map((card) => card.dataset.swDigit), ["1", "2", "3", undefined],
        "initial viewport (0-240px) covers cards 0..2 only");
    assert.equal(cards.slice(3).filter((card) => card.dataset.swDigit).length, 0);

    scrollTop = 160;
    scroll.dispatchEvent(new dom.window.Event("scroll"));
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.deepEqual(cards.slice(2, 6).map((card) => card.dataset.swDigit), ["1", "2", "3", undefined],
        "after scrolling 160px the visible cards 2..4 are renumbered 1..3");
    assert.equal(cards[0].dataset.swDigit, undefined, "cards scrolled out of the viewport lose their badge");
    dispose();
});

test("R-雷切-06: digit key activates the card carrying that viewport badge rather than the DOM nth card", () => {
    dom.window.close();
    dom = new JSDOM(`<!doctype html><body><div id="scroll">${Array.from({length: 12}, (_, i) =>
        `<div class="sw__group"><div class="sw__card" data-tab-id="tab-${i}" tabindex="0"></div></div>`).join("")}</div></body>`, {url: "http://localhost/"});
    mountGlobals();
    const scroll = dom.window.document.getElementById("scroll");
    const cards = [...scroll.querySelectorAll(".sw__card")];
    cards[7].dataset.swDigit = "1";
    const activated = [];
    let closed = 0;
    const runtime = new SwitcherKeyboardNavRuntime();
    Object.assign(runtime, {
        docSearchState: createDocSearchState(),
        cardTabs: new Map(cards.map((card) => [card, {id: card.dataset.tabId}])),
        cardMenuHandlers: new Map(),
        isMobile: false,
        activateTab: (tab) => { activated.push(tab.id); closed++; },
    });
    runtime.bindKeydown(scroll, () => { closed++; });
    const event = new dom.window.KeyboardEvent("keydown", {key: "1", bubbles: true, cancelable: true});
    scroll.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
    assert.deepEqual(activated, ["tab-7"], "digit 1 follows the viewport badge on card 7");
    assert.equal(closed, 1);
});

// ---- preview pane extraction (mirrors tests/doc-preview-behavior.test.cjs) ----
const previewSource = readSourceFile("src/doc-search-ui.ts");
const previewAst = ts.createSourceFile("preview.ts", previewSource, ts.ScriptTarget.Latest, true);
const previewNames = new Set([
    "mountDocPreviewPane", "previewTabOrDoc", "previewBodyOf", "extractDocPreviewBlocks",
    "setDocPreviewHint", "setDocPreviewStatus", "cancelDocPreview", "syncDocPreviewQuery", "scheduleDocPreview",
    "loadDocPreview", "ensureDocResultsBox", "disposeDocSearchSession", "docPreviewItemTitle",
    "docPreviewPinButtonOf", "syncDocPreviewPin", "toggleDocPreviewPin", "appendDocSearchHealthBadge",
    "createDocPreviewBody", "buildDocPreviewFindBar", "docPreviewFindToggleOf", "setDocPreviewFindOpen",
    "runDocPreviewFind", "moveDocPreviewHit", "updateDocPreviewFindCount", "focusDocPreviewHit",
    "resetDocPreviewFind", "renderPreviewHierarchyIntoBody",
]);
const previewPieces = previewAst.statements.filter((node) => ts.isFunctionDeclaration(node)
    ? previewNames.has(node.name?.text)
    : ts.isVariableStatement(node) && node.declarationList.declarations.some((decl) => /^(docPreview|DOC_PREVIEW)/.test(decl.name.getText(previewAst))));
const previewCompiled = ts.transpileModule(previewPieces.map((node) => node.getText(previewAst).replace(/^export\s+/, "")).join("\n"), {
    compilerOptions: {target: ts.ScriptTarget.ES2020},
}).outputText;

function createPreviewFixture(fetchKernelJson) {
    const previewDom = new JSDOM('<div id="scroll"><div id="box" class="sw__doc-results"><button class="sw__doc-item" data-sw-doc-key="20260926000000-active1"><span class="sw__doc-title">Active Document</span></button></div></div>');
    const document = previewDom.window.document;
    const timers = new Map();
    let timerId = 0;
    const window = {
        setTimeout: (fn) => { const id = ++timerId; timers.set(id, fn); return id; },
        clearTimeout: (id) => { timers.delete(id); },
    };
    const api = new Function(
        "document", "window", "BLOCK_ID_RE", "buildDocPreviewSnapshot", "createPlatformStatus", "disposeSearchSession",
        "applyPreviewFind", "clampScrollTop", "clearPreviewFind", "HIT_CLASS", "nextHitIndex", "isImeComposing",
        previewCompiled + "\nreturn {mountDocPreviewPane, previewTabOrDoc, scheduleDocPreview, loadDocPreview, docPreviewLRUCache, docPreviewGetCache, focusDocPreviewHit, resetDocPreviewFind, docPreviewFindStates, renderPreviewHierarchyIntoBody};",
    )(document, window, /^\d{14}-[0-9a-z]+$/, buildDocPreviewSnapshot, createPlatformStatus, () => {},
        findModule.applyPreviewFind, findModule.clampScrollTop, findModule.clearPreviewFind,
        findModule.HIT_CLASS, findModule.nextHitIndex, isImeComposing);
    const host = {
        isMobile: false,
        fetchKernelJson,
        i18n: I18N,
        docSearchState: {health: new Map(), sessions: new Map(), filters: new Map(), notebookNames: new Map()},
    };
    const scroll = document.getElementById("scroll");
    Object.defineProperty(scroll, "clientWidth", {value: 900});
    const box = document.getElementById("box");
    api.mountDocPreviewPane.call(host, box, scroll);
    const item = box.querySelector("button");
    const flush = async () => {
        const pending = [...timers.values()];
        timers.clear();
        pending.forEach((fn) => fn());
        await new Promise((resolve) => setImmediate(resolve));
    };
    return {api, host, scroll, box, item, flush, dom: previewDom};
}

test("T-P1-06a: uncached first load still shows skeleton, but switching away from ready content keeps old text and fades new content in", async () => {
    let mode = "A";
    const pendingB = [];
    const fetchKernelJson = (url) => {
        if (mode === "A") {
            return Promise.resolve(url.includes("Outline")
                ? {code: 0, data: []}
                : {code: 0, data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">DOC A BODY</div></div>'}});
        }
        return new Promise((resolve) => pendingB.push({url, resolve}));
    };
    const f = createPreviewFixture(fetchKernelJson);
    try {
        // First load: skeleton while pending
        mode = "B";
        f.api.previewTabOrDoc.call(f.host, f.scroll, f.item);
        await f.flush();
        const pane = f.box.querySelector(".sw__doc-preview");
        assert.ok(pane.querySelector(".sw__doc-status-skeleton"), "first uncached load on an empty pane still renders the skeleton");
        // Resolve A payload for the pending B-mode first load
        pendingB[0].resolve({code: 0, data: []});
        pendingB[1].resolve({code: 0, data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">DOC A BODY</div></div>'}});
        await new Promise((resolve) => setImmediate(resolve));
        await new Promise((resolve) => setImmediate(resolve));
        const body = pane.querySelector(".sw__doc-preview-body");
        assert.ok(body.textContent.includes("DOC A BODY"));
        assert.equal(pane.dataset.rootId, "20260926000000-active1");

        // Switch to an uncached document B: old body stays until B arrives (no white flash / skeleton)
        const animations = [];
        body.animate = (frames, options) => { animations.push({frames, options}); return {cancel() {}}; };
        f.item.dataset.swDocKey = "20260926000000-bbbbbbb";
        mode = "B";
        pendingB.length = 0;
        f.api.previewTabOrDoc.call(f.host, f.scroll, f.item);
        assert.ok(body.textContent.includes("DOC A BODY"), "during the 300ms debounce the previous document stays visible");
        await f.flush();
        assert.ok(body.textContent.includes("DOC A BODY"), "while B is loading the previous content is preserved");
        assert.equal(pane.querySelector(".sw__doc-status-skeleton"), null, "no skeleton flash over existing content");

        pendingB[0].resolve({code: 0, data: []});
        pendingB[1].resolve({code: 0, data: {content: '<div data-type="NodeParagraph"><div contenteditable="true">DOC B BODY</div></div>'}});
        await new Promise((resolve) => setImmediate(resolve));
        await new Promise((resolve) => setImmediate(resolve));
        assert.ok(body.textContent.includes("DOC B BODY"));
        assert.ok(!body.textContent.includes("DOC A BODY"));
        assert.equal(animations.length, 1, "new content fades in softly when Element.animate exists");
        assert.deepEqual(animations[0].frames, [{opacity: 0.35}, {}]);
    } finally {
        f.dom.window.close();
    }
});

test("T-P1-06a: highlighted hit is centered within the preview body and recentered after hierarchy insertion", async () => {
    const f = createPreviewFixture(() => Promise.resolve({code: 0, data: []}));
    try {
        f.api.previewTabOrDoc.call(f.host, f.scroll, f.item, true);
        await new Promise((resolve) => setImmediate(resolve));
        await new Promise((resolve) => setImmediate(resolve));
        const pane = f.box.querySelector(".sw__doc-preview");
        const body = pane.querySelector(".sw__doc-preview-body");
        const mark = f.dom.window.document.createElement("mark");
        mark.className = "sw__doc-preview-hit";
        body.appendChild(mark);
        Object.defineProperty(body, "clientHeight", {value: 300, configurable: true});
        Object.defineProperty(body, "scrollHeight", {value: 2000, configurable: true});
        body.scrollTop = 0;
        body.getBoundingClientRect = () => ({top: 100, bottom: 400, height: 300, left: 0, right: 400, width: 400});
        const markTop = () => body.getBoundingClientRect().top + (body.querySelector(".sw__doc-preview-hierarchy") ? 240 : 40);
        mark.getBoundingClientRect = () => ({top: markTop(), bottom: markTop() + 20, height: 20, left: 0, right: 80, width: 80});

        f.api.focusDocPreviewHit(body, 0, true);
        assert.equal(body.scrollTop, 0, "target -90 clamps to the top");

        // Active find state should be recentered after async hierarchy nodes shift the content down by 200px
        f.api.docPreviewFindStates.set(pane, {open: true, query: "alpha", total: 1, current: 0});
        f.api.renderPreviewHierarchyIntoBody.call(f.host, pane, pane.dataset.rootId, {
            breadcrumbs: [], parent: null, prevSibling: null, nextSibling: null, children: [],
        });
        assert.ok(body.querySelector(".sw__doc-preview-hierarchy"), "hierarchy block inserted above content");
        assert.equal(body.scrollTop, 100, "current hit is re-centered after the layout shift");
    } finally {
        f.dom.window.close();
    }
});
