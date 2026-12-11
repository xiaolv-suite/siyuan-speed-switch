// 选区上下文识别与推荐动作排序（原连续切片暂存栈下线后保留的纯领域能力）
// 覆盖：空选区、长段落、URL、待办列表、代码块、ID 清洗与排序副作用。
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    SELECTION_KINDS,
    analyzeSelectionContext,
    rankActionsBySelectionContext,
} = require("../src/selection-context-model.js");

test("空选区和空白文本：kind=none 且不给出推荐动作", () => {
    for (const input of ["", "   \n  ", null, undefined, {}]) {
        const ctx = analyzeSelectionContext(input);
        assert.equal(ctx.kind, "none");
        assert.equal(ctx.charCount, 0);
        assert.deepEqual(ctx.recommendedFloatingBallActionIds, []);
        assert.deepEqual(ctx.recommendedPaletteActionIds, []);
    }
    assert.ok(SELECTION_KINDS.includes("none"));
});

test("元信息清洗：合法块 ID 透传，含空格或非法形态的 ID 丢弃", () => {
    const ctx = analyzeSelectionContext({
        text: "普通短文本",
        blockId: "20261201120001-blk1111",
        rootId: "bad id with spaces",
        docTitle: "  测试   文档  ",
    });
    assert.equal(ctx.kind, "short-text");
    assert.equal(ctx.sourceBlockId, "20261201120001-blk1111");
    assert.equal(ctx.sourceDocId, "");
    assert.equal(ctx.sourceTitle, "测试 文档");
});

test("长段落：识别 long-paragraph 并首推快速记录而不是已下线的切片栈", () => {
    const longText = "小驴雷切是一个非常优秀的思源插件。".repeat(15);
    const ctx = analyzeSelectionContext(longText);
    assert.equal(ctx.kind, "long-paragraph");
    assert.equal(ctx.isLongParagraph, true);
    const actions = [{id: "open-active"}, {id: "quick-capture"}, {id: "clipboard"}];
    const ranked = rankActionsBySelectionContext(actions, ctx, {target: "floating-ball"});
    assert.equal(ranked[0].id, "quick-capture");
    assert.equal(ranked[0].recommended, true);
    assert.equal(ranked[0].recommendReason, "long-paragraph");
    assert.ok(ranked.every((item) => item.id !== "stack-capture"));
});

test("URL 选区：提取首个链接并首推继续漫游", () => {
    const ctx = analyzeSelectionContext("请参考 GitHub 标杆项目：https://github.com/chenxiachan/textfold 了解语义折叠。");
    assert.equal(ctx.kind, "url");
    assert.equal(ctx.hasUrl, true);
    assert.equal(ctx.extractedUrl, "https://github.com/chenxiachan/textfold");
    const actions = [{id: "open-active"}, {id: "glean-keep-roaming"}, {id: "clipboard"}];
    const ranked = rankActionsBySelectionContext(actions, ctx, {target: "palette"});
    assert.equal(ranked[0].id, "glean-keep-roaming");
});

test("待办列表：识别 task-list 并首推今日任务视野", () => {
    const ctx = analyzeSelectionContext("- [ ] 完成单元测试\n- [ ] 提交本地 Git");
    assert.equal(ctx.kind, "task-list");
    assert.equal(ctx.hasTaskList, true);
    const actions = [{id: "open-active"}, {id: "task-horizon-today"}, {id: "clipboard"}];
    const ranked = rankActionsBySelectionContext(actions, ctx, {target: "palette"});
    assert.equal(ranked[0].id, "task-horizon-today");
});

test("代码块：识别 code-block 并首推复制块链接", () => {
    const ctx = analyzeSelectionContext("```js\nconst answer = 42;\n```");
    assert.equal(ctx.kind, "code-block");
    assert.equal(ctx.isCodeBlock, true);
    const actions = [{id: "open-active"}, {id: "copy-block-link"}, {id: "clipboard"}];
    const ranked = rankActionsBySelectionContext(actions, ctx, {target: "palette"});
    assert.equal(ranked[0].id, "copy-block-link");
});

test("排序契约：不改写入参、kind=none 原样返回、未命中动作保持原顺序", () => {
    const actions = [{id: "a"}, {id: "b"}, {id: "c"}];
    const snapshot = JSON.parse(JSON.stringify(actions));
    assert.deepEqual(rankActionsBySelectionContext(actions, ""), actions);
    const ranked = rankActionsBySelectionContext(actions, {kind: "url"});
    assert.deepEqual(actions, snapshot, "入参数组不得被原地修改");
    assert.equal(ranked.length, 3);
});
