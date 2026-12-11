"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");
const zh = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "zh-CN.json"), "utf8"));
const treeCss = readSourceText(path.join(ROOT, "src", "styles", "_13-doc-tree.scss"));

const ROOT_DOC = "20261201000001-root001";
const CHILD_DOC = "20261201000002-child01";

test("移动端文档树抽屉：44px 行、懒加载、轻点速览、预览内才正式打开", async () => {
    const dom = new JSDOM("<!doctype html><html><body></body></html>");
    const Module = require("node:module");
    const originalLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = dom.window.document.createElement("div"); } destroy() {} },
                Menu: class { addItem() {} open() {} close() {} },
                showMessage: () => {},
                getAllTabs: () => [],
                getFrontend: () => "mobile",
                getActiveEditor: () => null,
                openTab: () => {},
            };
        }
        return originalLoad.apply(this, arguments);
    };
    const prevGlobals = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        Element: globalThis.Element,
        AbortController: globalThis.AbortController,
        getComputedStyle: globalThis.getComputedStyle,
    };
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.HTMLElement = dom.window.HTMLElement;
    globalThis.Element = dom.window.Element;
    globalThis.AbortController = dom.window.AbortController;
    globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);

    try {
        const {showMobileDocTreeSheet, closeAllMobileSheets} = require("../src/mobile-switcher-ui.ts");
        const opened = [];
        const overlayCloses = [];
        let closedSwitcher = false;
        const host = {
            i18n: zh,
            isMobile: true,
            scheduleAnimationFrame: (fn) => { fn(); return 0; },
            loadNotebooks: async () => [{id: "nb-1", name: "工作笔记"}],
            fetchHierarchyDirectory: async (notebookId, listPath) => {
                if (listPath === "/") {
                    return [{
                        id: ROOT_DOC,
                        title: "常规工作",
                        path: `/${ROOT_DOC}.sy`,
                        notebookId: "nb-1",
                        subFileCount: 1,
                        hasChildren: true,
                    }];
                }
                if (listPath === `/${ROOT_DOC}.sy`) {
                    return [{
                        id: CHILD_DOC,
                        title: "部门会议",
                        path: `/${ROOT_DOC}/${CHILD_DOC}.sy`,
                        notebookId: "nb-1",
                        subFileCount: 0,
                        hasChildren: false,
                    }];
                }
                return [];
            },
            fetchKernelJson: async (urlName, body) => {
                if (urlName === "/api/filetree/getDoc") {
                    return {code: 0, data: {content: `<div>这是 ${body.id} 的预览正文</div>`}};
                }
                return null;
            },
            resolveActiveHierarchyLocation: () => ({rootId: "", notebookId: "", path: "", title: ""}),
            openHierarchyTargetDoc: async (target, options) => {
                opened.push({target, options});
                return true;
            },
        };

        showMobileDocTreeSheet.call(host, {element: dom.window.document.body, destroy: () => {}}, () => {
            closedSwitcher = true;
            overlayCloses.push("switcher");
        });
        const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));
        await wait(60);

        assert.equal(dom.window.document.querySelectorAll(".sw__mobile-sheet-overlay--doc-tree").length, 1);
        const overlay = dom.window.document.querySelector(".sw__mobile-sheet-overlay--doc-tree");
        const sheet = overlay.querySelector(".sw__mobile-doc-tree-sheet");
        assert.ok(sheet.classList.contains("sw__mobile-sheet--open"));
        const rows = () => Array.from(overlay.querySelectorAll(".sw__doc-tree-row"));
        assert.equal(rows().length, 1, "默认只显示笔记本，不扫描全库");
        assert.equal(rows()[0].querySelector(".sw__doc-tree-title").textContent, "工作笔记");
        assert.equal(rows()[0].tabIndex, 0, "无活动文档时首行必须是键盘入口");

        // 展开笔记本：懒加载根目录
        rows()[0].querySelector(".sw__doc-tree-twisty").dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        await wait(30);
        assert.ok(rows().some((row) => row.querySelector(".sw__doc-tree-title")?.textContent === "常规工作"));

        // 无选中行时：首行 tabIndex=0，其余 -1；方向键可在树内移动焦点
        assert.equal(rows()[0].tabIndex, 0);
        assert.ok(rows().slice(1).every((row) => row.tabIndex === -1));
        rows()[0].focus({preventScroll: true});
        rows()[0].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true}));
        assert.equal(dom.window.document.activeElement, rows()[1], "ArrowDown 应把焦点移到下一可见树行");

        // 外层抽屉 Tab/Shift+Tab 焦点循环：不逃逸到背景
        const closeBtn = overlay.querySelector(".sw__mobile-sheet-close");
        rows()[0].focus({preventScroll: true});
        overlay.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Tab", bubbles: true, cancelable: true}));
        assert.equal(dom.window.document.activeElement, closeBtn, "末位 Tab 应回到抽屉内首个可聚焦控件");
        overlay.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Tab", shiftKey: true, bubbles: true, cancelable: true}));
        assert.equal(dom.window.document.activeElement, rows()[0], "首位 Shift+Tab 应回到抽屉末个可聚焦树行");

        // ArrowRight 展开父节点：同步重绘 + 异步目录回包后焦点仍回到父行
        const rootRow = rows().find((row) => row.querySelector(".sw__doc-tree-title")?.textContent === "常规工作");
        rootRow.focus({preventScroll: true});
        rootRow.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true}));
        await wait(60);
        const expandedRoot = rows().find((row) => row.querySelector(".sw__doc-tree-title")?.textContent === "常规工作");
        assert.equal(dom.window.document.activeElement, expandedRoot, "ArrowRight 展开后焦点必须留在父行");
        expandedRoot.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true}));
        const childRow = rows().find((row) => row.querySelector(".sw__doc-tree-title")?.textContent === "部门会议");
        assert.ok(childRow);
        assert.equal(dom.window.document.activeElement, childRow, "展开后 ArrowDown 应进入第一个子节点");

        // 轻点只开速览 sheet，不打开文档
        childRow.dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        await wait(40);
        assert.equal(opened.length, 0, "轻点只能速览，不能直接打开页签");
        const preview = dom.window.document.querySelector(".sw__mobile-sheet-overlay--nested.sw__mobile-sheet-overlay--doc-preview");
        assert.ok(preview);
        assert.equal(preview.querySelector(".sw__mobile-doc-preview-title").textContent, "部门会议");
        assert.match(preview.querySelector(".sw__mobile-doc-preview-excerpt").textContent, /预览正文/);

        // 预览层焦点：初始落在「打开」，Tab / Shift+Tab 在弹层内循环
        const selectedRow = rows().find((row) => row.classList.contains("is-selected"));
        const openBtn = preview.querySelector(".lv-btn-primary");
        assert.equal(dom.window.document.activeElement, openBtn, "预览打开后焦点应进入弹层主操作");
        const tabEvent = (shiftKey) => new dom.window.KeyboardEvent("keydown", {key: "Tab", shiftKey, bubbles: true, cancelable: true});
        openBtn.dispatchEvent(tabEvent(false));
        assert.ok(preview.contains(dom.window.document.activeElement), "Tab 必须在预览弹层内循环");
        assert.notEqual(dom.window.document.activeElement, openBtn);
        dom.window.document.activeElement.dispatchEvent(tabEvent(true));
        assert.equal(dom.window.document.activeElement, openBtn, "Shift+Tab 应回到主操作");

        // Esc 关闭预览：焦点回到触发的文档树行
        preview.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true}));
        await wait(320);
        assert.equal(opened.length, 0, "Esc 只能关闭速览，不能打开文档");
        const focusRow = rows().find((row) => row.classList.contains("is-selected"));
        assert.equal(dom.window.document.activeElement, focusRow, "关闭预览后焦点必须回到触发的树行");
        assert.equal(dom.window.document.querySelector(".sw__mobile-sheet-overlay--doc-preview"), null);

        // 再次轻点并点“打开”才正式打开，并关闭速览与抽屉
        focusRow.dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        await wait(40);
        const preview2 = dom.window.document.querySelector(".sw__mobile-sheet-overlay--nested.sw__mobile-sheet-overlay--doc-preview");
        assert.ok(preview2);
        preview2.querySelector(".lv-btn-primary").dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        await wait(20);
        assert.equal(opened.length, 1);
        assert.equal(opened[0].target.id, CHILD_DOC);

        // 父切换器销毁：注册的关闭器必须级联 abort 在途目录请求并移除抽屉
        let aborted = false;
        const pendingHost = {
            ...host,
            fetchHierarchyDirectory: (notebookId, listPath, options) => new Promise((resolve, reject) => {
                options?.signal?.addEventListener("abort", () => {
                    aborted = true;
                    const error = new Error("aborted");
                    error.name = "AbortError";
                    reject(error);
                });
            }),
        };
        showMobileDocTreeSheet.call(pendingHost, {element: dom.window.document.body, destroy: () => {}}, () => {});
        await wait(40);
        const pendingOverlay = dom.window.document.querySelector(".sw__mobile-sheet-overlay--doc-tree");
        assert.ok(pendingOverlay);
        pendingOverlay.querySelector(".sw__doc-tree-twisty").dispatchEvent(new dom.window.MouseEvent("click", {bubbles: true}));
        await wait(20);
        assert.equal(aborted, false);
        closeAllMobileSheets();
        await wait(20);
        assert.equal(aborted, true, "父切换器销毁必须 abort 在途目录请求");
        assert.equal(dom.window.document.querySelector(".sw__mobile-sheet-overlay--doc-tree"), null);

        // 触控与布局契约：44px 行高/折叠钮，抽屉内零固定宽度
        assert.match(treeCss, /\.sw__mobile-doc-tree-row\s*\{\s*min-height:\s*44px/);
        assert.match(treeCss, /\.sw__mobile-doc-tree \.sw__doc-tree-twisty\s*\{[^}]*width:\s*44px/);
        assert.match(treeCss, /max-height:\s*min\(72dvh, 640px\)/);
        assert.equal(closedSwitcher, false, "打开文档的关闭回调由宿主在需要时触发");
        assert.deepEqual(overlayCloses, []);
    } finally {
        Module._load = originalLoad;
        globalThis.window = prevGlobals.window;
        globalThis.document = prevGlobals.document;
        globalThis.HTMLElement = prevGlobals.HTMLElement;
        globalThis.Element = prevGlobals.Element;
        globalThis.AbortController = prevGlobals.AbortController;
        globalThis.getComputedStyle = prevGlobals.getComputedStyle;
    }
});
