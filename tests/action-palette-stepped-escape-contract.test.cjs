// SS-UX-02（原 T-7401 阶梯 Escape 旧契约已被 lead 裁决统一键盘契约取代）
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 验证 PALETTE_KEY_ACTIONS 保留 CLEAR 意图供显式清词（Ctrl/Cmd+U）使用；
//   2. 验证有查询词时 Escape 直接返回 CLOSE 并关闭画板，不做阶梯清词；
//   3. 验证 Ctrl/Cmd+U 返回 CLEAR 并清空查询词、保留打开；
//   4. 验证 Tab / Shift+Tab 走原生焦点（NOOP），不关闭画板；
//   5. 负向验证在文件末尾独立执行。

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    PALETTE_KEY_ACTIONS,
    createPaletteNavigationState,
    dispatchPaletteKey,
} = require("../src/action-palette-navigation.js");

const mockActions = [
    {id: "act-1", label: "复制链接", section: "copy"},
    {id: "act-2", label: "置顶页签", section: "manage"},
];

test("SS-UX-02: PALETTE_KEY_ACTIONS 包含 CLEAR 意图（仅显式 ×/Ctrl+U 使用）", () => {
    assert.equal(PALETTE_KEY_ACTIONS.CLEAR, "clear");
});

test("SS-UX-02: 有搜索词时按 Escape 直接 CLOSE，不先清词", () => {
    const state = createPaletteNavigationState(mockActions, {
        isOpen: true,
        query: "复制",
    });
    assert.equal(state.query, "复制");
    assert.equal(state.isOpen, true);

    const res = dispatchPaletteKey(state, {key: "Escape"});
    assert.equal(res.intent, PALETTE_KEY_ACTIONS.CLOSE, "有查询词时 Escape 必须直接关闭画板");
    assert.equal(res.state.isOpen, false, "画板必须被关闭");
    assert.equal(res.state.query, "复制", "关闭路径不得偷偷清掉用户查询词");
});

test("SS-UX-02: 无搜索词时按 Escape 同样返回 CLOSE 并关闭画板", () => {
    const state = createPaletteNavigationState(mockActions, {
        isOpen: true,
        query: "",
    });
    const res = dispatchPaletteKey(state, {key: "Escape"});
    assert.equal(res.intent, PALETTE_KEY_ACTIONS.CLOSE);
    assert.equal(res.state.isOpen, false);
});

test("SS-UX-02: Ctrl/Cmd+U 返回 CLEAR 并清空查询词、保留画板打开", () => {
    const state = createPaletteNavigationState(mockActions, {
        isOpen: true,
        query: "复制",
    });
    for (const event of [{key: "u", ctrlKey: true}, {key: "U", ctrlKey: true}, {key: "u", metaKey: true}]) {
        const res = dispatchPaletteKey(state, event);
        assert.equal(res.intent, PALETTE_KEY_ACTIONS.CLEAR, "Ctrl/Cmd+U 必须派发 CLEAR 意图");
        assert.equal(res.state.query, "", "组合键必须清空查询词");
        assert.equal(res.state.isOpen, true, "清词后画板必须保持打开");
        assert.equal(res.state.filteredActions.length, 2, "清词后恢复全部动作");
    }
});

test("SS-UX-02: Tab 与 Shift+Tab 走原生焦点，不关闭画板", () => {
    const state = createPaletteNavigationState(mockActions, {isOpen: true});
    for (const event of [{key: "Tab", shiftKey: false}, {key: "Tab", shiftKey: true}]) {
        const res = dispatchPaletteKey(state, event);
        assert.equal(res.intent, PALETTE_KEY_ACTIONS.NOOP, "打开态 Tab 不得被画板拦截或关闭");
        assert.equal(res.state.isOpen, true, "Tab 后画板必须保持打开");
    }
});

test("SS-UX-02 门禁负向验证: 有词时 Escape 若只清词不关闭、或 Tab 关闭画板必定精准红", () => {
    const state = createPaletteNavigationState(mockActions, {
        isOpen: true,
        query: "test_keyword",
    });
    const res = dispatchPaletteKey(state, {key: "Escape"});
    assert.notEqual(res.intent, PALETTE_KEY_ACTIONS.CLEAR, "有词时绝不得仍返回旧的 CLEAR 阶梯意图");
    assert.equal(res.state.isOpen, false, "Escape 必须关闭画板");

    const tabRes = dispatchPaletteKey(state, {key: "Tab"});
    assert.notEqual(tabRes.intent, PALETTE_KEY_ACTIONS.CLOSE, "Tab 绝不得触发 CLOSE");
});
