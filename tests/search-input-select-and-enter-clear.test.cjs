// SS-UX-02 平台搜索框获焦自动全选、无匹配 Enter 保持 no-op 与显式 Ctrl/Cmd+U 清词契约测试
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 验证 index.ts 与 index.js 在 bindSearchInputComposition 声明 focus select()；
//   2. 验证 Enter 无匹配结果时不再清空 input.value/触发 onTrigger，关键词保留；
//   3. 验证显式 Ctrl/Cmd+U 清空关键词并触发 onTrigger()；
//   4. 负向验证在文件末尾独立执行。

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");

const root = path.resolve(__dirname, "..");
const indexTs = readSourceText(path.join(root, "src", "index.ts"));
const indexJs = readSourceText(path.join(root, "src", "index.js"));

test("T-7413: bindSearchInputComposition 为 input 绑定 focus select()", () => {
    const focusSelectRe = /(?:input\.addEventListener\("focus",\s*\(\)\s*=>\s*\{[\s\S]*?input\.select\(\);|const\s+onFocus\s*=\s*\(\)\s*=>\s*\{[\s\S]*?input\.select\(\);[\s\S]*?input\.addEventListener\("focus",\s*onFocus\);)/;
    assert.match(indexTs, focusSelectRe, "index.ts 必须绑定 focus select()");
    assert.match(indexJs, focusSelectRe, "index.js 必须绑定 focus select()");
});

test("SS-UX-02: Enter 无匹配项时保持 no-op 保留关键词，Ctrl/Cmd+U 才清空并触发 onTrigger", () => {
    for (const [name, source] of [["index.ts", indexTs], ["index.js", indexJs]]) {
        const decl = source.match(/bindSearchInputComposition\([^)]*\)[^{]*\{/);
        const start = decl ? decl.index : -1;
        const end = start >= 0 ? source.indexOf("applySearch(", start) : -1;
        assert.ok(start >= 0 && end > start, name + " 必须能定位 bindSearchInputComposition 实体");
        const fn = source.slice(start, end);
        const enterStart = fn.indexOf("SS-UX-02：检索词无匹配时");
        assert.ok(enterStart >= 0, name + " 必须声明 SS-UX-02 无匹配 Enter 契约");
        const enterBlock = fn.slice(enterStart, fn.indexOf("return;", enterStart) + 7);
        assert.match(
            enterBlock,
            /event\.preventDefault\(\);/,
            name + " Enter 无匹配分支必须 preventDefault",
        );
        assert.doesNotMatch(
            enterBlock,
            /input\.value\s*=|onTrigger\(/,
            name + " Enter 无匹配分支不得再自愈清空或重放 onTrigger",
        );
        assert.match(
            fn,
            /event\.key\.toLowerCase\(\) === "u"[\s\S]*?input\.value = "";[\s\S]*?triggerDebounced\(true\)/,
            name + " 必须由显式 Ctrl/Cmd+U 清空关键词并立即触发检索",
        );
    }
});

test("SS-UX-02 门禁负向验证: 若 Enter 分支仍自愈清空关键词必定精准红", () => {
    // Enter 无匹配分支只允许 preventDefault + return，不能吞掉 input.value 或重放 onTrigger
    assert.doesNotMatch(indexTs, /if \(input\.value\) \{\s*event\.preventDefault\(\);\s*input\.value = "";/);
    const brokenCode = 'if (input.value) { event.preventDefault(); input.value = ""; updateClearVisibility(); onTrigger(); return; }';
    assert.throws(() => {
        assert.doesNotMatch(brokenCode, /if \(input\.value\) \{\s*event\.preventDefault\(\);\s*input\.value = "";/);
    }, assert.AssertionError);
});
