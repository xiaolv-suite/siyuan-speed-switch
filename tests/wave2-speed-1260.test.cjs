"use strict";
// Wave 2 T-W2-10 回归：MRU 排序预建 Map、大目录分批渲染、无核 E2E 显式 skip、en 残中清零。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {spawnSync} = require("node:child_process");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");
const {sortItems} = require("../src/util.js");
const {
    DEFAULT_CHILDREN_PREVIEW_LIMIT,
    DEFAULT_CHILDREN_RENDER_BATCH,
    planHierarchyChildrenRender,
} = require("../src/hierarchy-nav-model.js");

test("T-W2-10: MRU 排序预建 Map，O(1) 查下标且不调用 mru.indexOf", () => {
    const mru = ["c", "a", "c"];
    let indexOfCalls = 0;
    Object.defineProperty(mru, "indexOf", {
        value() {
            indexOfCalls += 1;
            throw new Error("sortItems mru 路径不得再线性 indexOf");
        },
    });
    const items = [
        {id: "b"}, {id: "a"}, {id: "d"}, {id: "c"},
    ];
    const sorted = sortItems(items, "mru", mru, {pinKeyOf: (item) => item.id});
    assert.deepEqual(sorted.map((x) => x.id), ["c", "a", "b", "d"], "重复 MRU 键应保留首次出现位次，未命中置末且稳定");
    assert.equal(indexOfCalls, 0);

    // 大库下预建 Map 仍保持正确位次
    const big = Array.from({length: 2000}, (_, i) => ({id: `doc-${i}`}));
    const bigMru = Array.from({length: 1000}, (_, i) => `doc-${1999 - i}`);
    const out = sortItems(big, "mru", bigMru, {pinKeyOf: (x) => x.id});
    assert.equal(out[0].id, "doc-1999");
    assert.equal(out[999].id, "doc-1000");
    assert.equal(out[1000].id, "doc-0");
});

test("T-W2-10: 大目录子文档渲染按批切片（预览 5 / 展开每批 24）", () => {
    assert.equal(DEFAULT_CHILDREN_PREVIEW_LIMIT, 5);
    assert.equal(DEFAULT_CHILDREN_RENDER_BATCH, 24);
    const children = Array.from({length: 60}, (_, i) => ({id: `c-${i}`, title: `子文档 ${i}`}));

    const collapsed = planHierarchyChildrenRender(children, {expanded: false});
    assert.deepEqual(collapsed.items.map((c) => c.id), ["c-0", "c-1", "c-2", "c-3", "c-4"]);
    assert.equal(collapsed.total, 5);
    assert.equal(collapsed.hasMore, false);

    const seen = [];
    let rendered = 0;
    let batches = 0;
    while (true) {
        const batch = planHierarchyChildrenRender(children, {expanded: true, rendered});
        assert.ok(batch.items.length <= DEFAULT_CHILDREN_RENDER_BATCH);
        seen.push(...batch.items.map((c) => c.id));
        rendered = batch.next;
        batches += 1;
        if (!batch.hasMore) break;
        assert.ok(batches < 10, "分批次数必须线性有界");
    }
    assert.equal(batches, 3, "60 篇应按 24/24/12 三批渲染");
    assert.equal(seen.length, 60);
    assert.equal(new Set(seen).size, 60);
    assert.equal(seen[59], "c-59");
});

test("T-W2-10: 预览子文档展开大目录时分批异步追加（首屏 24，最终全部 60）", async () => {
    const Module = require("node:module");
    const dom = new JSDOM("<!doctype html><html><body><div class='sw__scroll'><div class='sw__doc-results'><div class='sw__doc-grid'><button class='sw__doc-item' data-root-id='20261203120010-doc0001' data-title='当前文档'></button></div></div></div></body></html>");
    const prevGlobals = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        Element: globalThis.Element,
        AbortController: globalThis.AbortController,
    };
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                Menu: class { addItem() {} open() {} close() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                openTab: () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Element = dom.window.Element;
    globalThis.AbortController = dom.window.AbortController;

    try {
        const docSearchUi = require("../src/doc-search-ui.ts");
        docSearchUi.docPreviewClearCache();
        const zh = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "zh-CN.json"), "utf8"));
        const scrollElement = dom.window.document.querySelector(".sw__scroll");
        const box = dom.window.document.querySelector(".sw__doc-results");
        const item = dom.window.document.querySelector(".sw__doc-item");
        const children = Array.from({length: 60}, (_, idx) => ({
            id: `2026120312002${idx % 10}-child${String(idx).padStart(2, "0")}`,
            title: `子文档-${idx + 1}`,
            path: `/20261203120001-parent1/20261203120010-doc0001/2026120312002${idx % 10}-child${String(idx).padStart(2, "0")}.sy`,
            notebookId: "nb-1",
            subFileCount: 0,
            hasChildren: false,
        }));
        const snapshot = {
            valid: true,
            docId: "20261203120010-doc0001",
            title: "当前文档",
            path: "/20261203120001-parent1/20261203120010-doc0001.sy",
            notebookId: "nb-1",
            notebookName: "主笔记本",
            parentListPath: "/20261203120001-parent1.sy",
            selfListPath: "/20261203120001-parent1/20261203120010-doc0001.sy",
            breadcrumbs: [{kind: "doc", id: "20261203120010-doc0001", title: "当前文档", current: true, clickable: false}],
            parent: null,
            siblings: [],
            currentIndex: 0,
            prevSibling: null,
            nextSibling: null,
            children,
            firstChild: children[0],
            hasParent: false,
            hasPrev: false,
            hasNext: false,
            hasChildren: true,
        };
        const host = {
            i18n: zh,
            isMobile: false,
            docSearchState: {filters: new WeakMap(), notebookNames: new WeakMap(), pathTitles: new WeakMap(), parsedQueries: new WeakMap(), chipFilters: new WeakMap(), health: new WeakMap(), docAnchors: new WeakMap(), filterButtonSync: new WeakMap(), pathGenerations: new WeakMap(), sessions: new WeakMap(), activeSessions: new Set(), pathCache: new Map()},
            rootIdOf: (el) => el?.dataset?.rootId || "",
            async fetchKernelJson(url) {
                if (url === "/api/outline/getDocOutline") return {code: 0, data: []};
                if (url === "/api/filetree/getDoc") return {code: 0, data: {content: "<div data-node-id='20261203120010-doc0001-p1' data-type='NodeParagraph'><div contenteditable='true'>正文</div></div>"}};
                return null;
            },
            async loadDocHierarchyContext() { return snapshot; },
            async openHierarchyTargetDoc() { return true; },
        };

        docSearchUi.mountDocPreviewPane.call(host, box, scrollElement, 900);
        docSearchUi.previewTabOrDoc.call(host, scrollElement, item, true);
        await new Promise((r) => setTimeout(r, 40));
        const pane = box.querySelector(".sw__doc-preview");
        const list = pane.querySelector(".sw__doc-preview-children-list");
        assert.equal(pane.querySelectorAll(".sw__doc-preview-child-row").length, 5, "折叠态只渲染前 5 篇");

        pane.querySelector(".sw__doc-preview-children-more").click();
        assert.equal(pane.querySelectorAll(".sw__doc-preview-child-row").length, DEFAULT_CHILDREN_RENDER_BATCH, "展开首帧只同步追加首批 24 篇");
        assert.equal(list.dataset.renderPending, "1", "剩余批次应异步调度而非一次阻塞主线程");

        for (let i = 0; i < 20 && list.dataset.renderDone !== "true"; i += 1) {
            await new Promise((r) => setTimeout(r, 10));
        }
        assert.equal(list.dataset.renderDone, "true");
        assert.equal(pane.querySelectorAll(".sw__doc-preview-child-row").length, 60, "分批完成后应展示全部子文档");
    } finally {
        Module._load = origLoad;
        globalThis.window = prevGlobals.window;
        globalThis.document = prevGlobals.document;
        globalThis.HTMLElement = prevGlobals.HTMLElement;
        globalThis.Element = prevGlobals.Element;
        globalThis.AbortController = prevGlobals.AbortController;
    }
});

test("T-W2-10: 无核 E2E 门禁显式输出 SKIPPED，不再静默 exit(0)", () => {
    const source = fs.readFileSync(path.join(ROOT, "scripts", "run-e2e-core-gate.mjs"), "utf8");
    assert.equal(source.includes("process.exit(0)"), false, "无核分支不得静默 exit(0)");
    assert.match(source, /SKIPPED/);
    const receipt = path.join(ROOT, ".artifacts", "tmp-wave2-skip-receipt.json");
    const res = spawnSync(process.execPath, [path.join(ROOT, "scripts", "run-e2e-core-gate.mjs")], {
        cwd: ROOT,
        encoding: "utf8",
        env: {
            ...process.env,
            CI: "true",
            SWSS_E2E_FORCE_SKIP: "1",
            SWSS_E2E_SKIP_RECEIPT: receipt,
        },
        timeout: 30000,
    });
    assert.equal(res.status, 0, res.stderr || res.stdout);
    assert.match(res.stdout, /\[e2e:core\] SKIPPED:/, "必须显式打印 SKIPPED 状态");
    assert.match(res.stdout, /真实核心路径 E2E 未执行/, "必须说明 E2E 未执行，不得伪装通过");
    assert.ok(fs.existsSync(receipt), "应写出显式跳过回执");
    const parsed = JSON.parse(fs.readFileSync(receipt, "utf8"));
    assert.equal(parsed.status, "skipped");
    fs.rmSync(receipt, {force: true});
});

test("T-W2-10: en.json 清零 2 处残留中文", () => {
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "en.json"), "utf8"));
    const han = /[\u3400-\u4dbf\u4e00-\u9fff]/;
    const residual = Object.entries(en).filter(([, value]) => typeof value === "string" && han.test(value));
    assert.deepEqual(residual, []);
    assert.match(en.pinyinMatchTip, /cp for chan pin/);
    assert.match(en.snippetSampleParagraph, /Mixed Chinese and English/);
});
