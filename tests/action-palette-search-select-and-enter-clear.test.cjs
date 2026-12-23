// SS-UX-02（取代 T-7412 旧的“无匹配 Enter 自愈清空”契约）
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 验证 action-palette-ui.js 在 focus 时执行 select()；
//   2. 验证 action-palette-navigation.js 在无匹配动作时按 Enter 为 no-op（保留关键词）；
//   3. 验证显式 Ctrl/Cmd+U 才清空查询词并恢复全量动作；
//   4. 负向验证在文件末尾独立执行。

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");
const {
    createPaletteNavigationState,
    dispatchPaletteKey,
    PALETTE_KEY_ACTIONS,
    updatePaletteQuery,
} = require("../src/action-palette-navigation.js");

const root = path.resolve(__dirname, "..");
const uiJs = readSourceText(path.join(root, "src", "action-palette-ui.js"));

test("T-7412: action-palette-ui.js 搜索框 focus 执行 select()", () => {
    assert.match(
        uiJs,
        /const onFocus = \(\) => \{[\s\S]*?searchInput\.select\(\);/,
        "必须绑定 onFocus 执行 select()",
    );
});

test("SS-UX-02: 无匹配动作且有搜索词时按 Enter 为 NOOP，保留关键词与空态", () => {
    const rawState = createPaletteNavigationState(
        [{id: "action-1", title: "复制块超链接"}],
        {isOpen: true},
    );
    const queryState = updatePaletteQuery(rawState, "xyz_no_match");
    assert.equal(queryState.filteredActions.length, 0);

    const result = dispatchPaletteKey(queryState, {key: "Enter"});
    assert.equal(result.intent, PALETTE_KEY_ACTIONS.NOOP, "无匹配时按 Enter 必须为 no-op");
    assert.equal(result.state.query, "xyz_no_match", "关键词必须保留，不得被回车吞掉");
    assert.equal(result.state.filteredActions.length, 0, "空结果列表不得被回车重置为全量");
    assert.equal(result.state.isOpen, true, "画板必须保持打开");
});

test("SS-UX-02: 无匹配时 Ctrl/Cmd+U 清空关键词并恢复全量动作", () => {
    const rawState = createPaletteNavigationState(
        [{id: "action-1", title: "复制块超链接"}],
        {isOpen: true},
    );
    const queryState = updatePaletteQuery(rawState, "xyz_no_match");
    const result = dispatchPaletteKey(queryState, {key: "u", ctrlKey: true});
    assert.equal(result.intent, PALETTE_KEY_ACTIONS.CLEAR, "Ctrl+U 必须派发 CLEAR 意图");
    assert.equal(result.state.query, "", "状态 query 必须被重置为空");
    assert.ok(result.state.filteredActions.length > 0, "恢复全部动作列表");
    assert.equal(result.state.isOpen, true, "画板保持打开");
});

test("SS-UX-02 门禁负向验证: 若 Enter 无匹配时返回 CLEAR 或清空关键词必定精准红", () => {
    const rawState = createPaletteNavigationState(
        [{id: "action-1", title: "复制块超链接"}],
        {isOpen: true},
    );
    const queryState = updatePaletteQuery(rawState, "xyz_no_match");
    const result = dispatchPaletteKey(queryState, {key: "Enter"});
    assert.notEqual(result.intent, PALETTE_KEY_ACTIONS.CLEAR, "Enter 不得再触发自愈清空");
    assert.equal(result.state.query, "xyz_no_match", "Enter 不得丢失查询词");
});
