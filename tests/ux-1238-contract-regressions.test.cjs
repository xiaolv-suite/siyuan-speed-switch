// 2026.12.38 体验首包（topic#170）SS-UX-02 / SS-UX-04 回归锁：
// ① 动作画板真实 DOM 键盘契约：Esc 直接关、Ctrl/Cmd+U 清词、无匹配 Enter no-op、Tab 不关画板；
// ② 搜索空态按钮：清空关键词（显式）与在思源搜索中查看全部；
// ③ README 中英文默认热键对齐 constants.DEFAULT_HOTKEY，旧 S 组合已归还常用。
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

test("SS-UX-02: 动作画板真实 DOM 键盘契约（Esc 关 / Ctrl+U 清 / Enter 无匹配保留 / Tab 不关）", () => {
    const dom = new JSDOM("<!doctype html><body><div id='container'></div></body>", {url: "http://localhost/"});
    const container = dom.window.document.getElementById("container");
    const actions = [
        {id: "open-right", section: "open", label: "右侧分栏打开", icon: "iconLayoutRight", shortcut: "⌘↵"},
        {id: "copy-id", section: "copy", label: "复制 ID", icon: "iconCopy", shortcut: "⌥C"},
    ];
    const {mountActionPalette} = require("../src/action-palette-ui.js");
    let closed = 0;
    const handle = mountActionPalette(container, actions, {
        idSuffix: "ux1238",
        initialQuery: "无匹配词xyz",
        onClose: () => { closed += 1; },
    });
    const fire = (key, init = {}) => {
        const ev = new dom.window.KeyboardEvent("keydown", {key, bubbles: true, cancelable: true, ...init});
        handle.searchInput.dispatchEvent(ev);
        return ev;
    };
    assert.equal(handle.getState().filteredActions.length, 0, "初始查询应无匹配动作");

    // 1) 无匹配 Enter 为 no-op：保留关键词、画板不关、不触发关闭
    const enterEv = fire("Enter");
    assert.equal(enterEv.defaultPrevented, false, "无匹配 Enter 应为 no-op（不拦截）");
    assert.equal(handle.searchInput.value, "无匹配词xyz", "关键词不得被回车清掉");
    assert.equal(handle.getState().query, "无匹配词xyz");
    assert.equal(closed, 0);
    assert.equal(handle.isDisposed(), false);

    // 2) Tab / Shift+Tab 不关闭画板，交原生焦点
    const tabEv = fire("Tab");
    assert.equal(tabEv.defaultPrevented, false, "Tab 必须放行原生焦点流");
    assert.equal(closed, 0, "Tab 不得关闭画板");
    assert.equal(handle.isDisposed(), false);
    fire("Tab", {shiftKey: true});
    assert.equal(closed, 0, "Shift+Tab 不得关闭画板");

    // 3) Ctrl+U 显式清词并恢复全量动作，画板保持打开
    const clearEv = fire("u", {ctrlKey: true});
    assert.equal(clearEv.defaultPrevented, true, "Ctrl+U 必须由画板接管清词");
    assert.equal(handle.searchInput.value, "", "Ctrl+U 后输入框清空");
    assert.equal(handle.getState().query, "", "状态 query 清空");
    assert.equal(handle.getState().filteredActions.length, actions.length, "恢复全量动作");
    assert.equal(closed, 0);

    // 4) 有查询词时 Esc 直接关闭（不先清词）
    handle.updateQuery("复制");
    const escEv = fire("Escape");
    assert.equal(escEv.defaultPrevented, true);
    assert.equal(closed, 1, "Esc 必须直接关闭画板一次");
    assert.equal(handle.isDisposed(), true);
    dom.window.close();
});

test("SS-UX-02: 无结果空态同时提供显式清空关键词与在思源搜索中查看全部", () => {
    const originalLoad = Module._load;
    Module._load = function (request) {
        if (request && String(request).endsWith(".scss")) return {};
        if (request === "siyuan") {
            return {
                Plugin: class {}, Dialog: class {}, Menu: class { addItem() {} addSeparator() {} open() {} close() {} },
                showMessage: () => {}, getAllTabs: () => [], getActiveTab: () => undefined,
                openTab: async () => {}, getFrontend: () => "desktop",
            };
        }
        return originalLoad.apply(this, arguments);
    };
    const dom = new JSDOM("<!doctype html><body><div class='speed-switch'><input class='sw__search' /><div id='scroll'><div class='sw__doc-results'></div></div></div></body>", {url: "http://localhost/"});
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.Element = dom.window.Element;
    global.Node = dom.window.Node;
    global.CustomEvent = dom.window.CustomEvent;
    global.getComputedStyle = dom.window.getComputedStyle;
    try {
        const {appendDocResultsEmpty} = require("../src/doc-search-ui.ts");
        const {createDocSearchState} = require("../src/doc-search-state.ts");
        const scroll = dom.window.document.getElementById("scroll");
        const box = scroll.querySelector(".sw__doc-results");
        const input = dom.window.document.querySelector(".sw__search");
        input.value = "^不存在";
        scroll.dataset.swDocSearchQuery = "^不存在";
        let inputEvents = 0;
        input.addEventListener("input", () => { inputEvents += 1; });
        const host = {
            i18n: {
                noDocResults: "未找到匹配的文档",
                docSearchEmptyHint: "当前范围没有匹配",
                searchTryPenetration: "尝试深度穿透",
                searchModeBlock: "块", searchModeHeading: "大纲", searchModeTag: "标签",
                settingsSearchClear: "清空搜索",
                docSearchViewAll: "在思源搜索中查看全部",
            },
            docSearchState: createDocSearchState(),
            isSemanticSearchAvailable: () => false,
            isMobile: false,
        };
        appendDocResultsEmpty.call(host, box, scroll, () => {});
        const clearBtn = box.querySelector(".sw__search-empty-clear");
        assert.ok(clearBtn, "空态必须渲染显式清空关键词按钮");
        assert.equal(clearBtn.textContent, "清空搜索");
        const viewAll = box.querySelector(".sw__doc-view-all");
        assert.ok(viewAll, "空态必须保留在思源搜索中查看全部出口");
        assert.equal(viewAll.textContent, "在思源搜索中查看全部");
        clearBtn.click();
        assert.equal(input.value, "", "点击清空按钮后输入框清空");
        assert.equal(inputEvents, 1, "点击清空按钮必须触发 input 事件重放检索");
        assert.equal(dom.window.document.activeElement, input, "清空后焦点回到搜索框");
        // 普通检索（非运算符）同样有显式清空按钮
        box.innerHTML = "";
        input.value = "普通无结果词";
        scroll.dataset.swDocSearchQuery = "普通无结果词";
        appendDocResultsEmpty.call(host, box, scroll, () => {});
        assert.ok(box.querySelector(".sw__search-empty-clear"), "普通检索空态也必须有清空关键词按钮");
        assert.ok(box.querySelectorAll(".sw__search-empty-chip").length >= 3, "普通检索空态保留深度穿透提示");
    } finally {
        Module._load = originalLoad;
        dom.window.close();
    }
});

test("SS-UX-04: 中英文 README 默认热键与 constants.DEFAULT_HOTKEY 同步，旧 S 已归还", () => {
    const constantsTs = readSourceText(path.join(ROOT, "src", "constants.ts"));
    const match = constantsTs.match(/export const DEFAULT_HOTKEY\s*=\s*"([^"]+)"/);
    assert.ok(match, "constants.ts 必须声明 DEFAULT_HOTKEY");
    const hotkey = match[1];
    // macOS 符号 -> README 人类可读修饰键
    const macReadable = hotkey.replace(/⌥/g, "Option").replace(/⇧/g, "Shift").replace(/([A-Z])/g, " $1").trim();
    const winReadable = macReadable.replace(/^Option/, "Alt");
    assert.equal(hotkey, "⌥⇧R", "当前默认热键应为 ⌥⇧R（旧 S 已归还小驴常用）");
    const zh = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
    const en = fs.readFileSync(path.join(ROOT, "README.en-US.md"), "utf8");
    for (const [name, text] of [["README.md", zh], ["README.en-US.md", en]]) {
        assert.ok(text.includes(`\`${winReadable}\``) || text.includes(`\`${winReadable.replace(/ /g, " + ")}\``) || text.includes(winReadable.replace(/ /g, " + ")),
            name + " 必须写明默认 Windows/Linux 热键 " + winReadable);
        assert.ok(text.includes(macReadable) || text.includes(macReadable.replace(/ /g, " + ")),
            name + " 必须写明默认 macOS 热键 " + macReadable);
        assert.doesNotMatch(text, /Alt \+ Shift \+ S|Option \+ Shift \+ S|Alt\+Shift\+S|Option\+Shift\+S/,
            name + " 不得再把旧 S 组合写成默认热键");
        assert.match(text, /旧.*S|old.*S/i, name + " 必须注明旧 S 组合已归还小驴常用");
        assert.match(text, /Ctrl\+U|Ctrl \+ U/, name + " 必须说明清词快捷键 Ctrl+U");
    }
    // 防漂移：热键映射必须由常量推导而非硬编码
    assert.equal(winReadable, "Alt Shift R");
    assert.equal(macReadable, "Option Shift R");
});
