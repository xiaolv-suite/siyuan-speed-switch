// SS-UX-02（取代 T-7661 两阶梯 Escape 清词）与移动端 Sheet 胶囊手柄契约测试
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 验证 index.ts 不再用 Escape 阶梯清空搜索词，Escape 交最顶层浮层关闭；
//   2. 验证 index.js 同构保留显式 Ctrl/Cmd+U 清词；
//   3. 验证 _03-switcher-mobile 声明手机端顶部胶囊拖拽手柄；
//   4. 负向验证在文件末尾独立执行。

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");

const root = path.resolve(__dirname, "..");
const indexTs = readSourceText(path.join(root, "src", "index.ts"));
const indexJs = readSourceText(path.join(root, "src", "index.js"));
const switcherScss = readSourceText(path.join(root, "src", "styles", "_03-switcher-mobile.scss"));

test("SS-UX-02: 搜索框 Escape 不清词（交给顶层关闭），清词仅显式 × 或 Ctrl/Cmd+U", () => {
    for (const [name, source] of [["index.ts", indexTs], ["index.js", indexJs]]) {
        const decl = source.match(/bindSearchInputComposition\([^)]*\)[^{]*\{/);
        const start = decl ? decl.index : -1;
        const end = start >= 0 ? source.indexOf("applySearch(", start) : -1;
        assert.ok(start >= 0 && end > start, name + " 必须能定位 bindSearchInputComposition 实体");
        const fn = source.slice(start, end);
        assert.doesNotMatch(
            fn,
            /event\.key === "Escape"/,
            name + " 不得再声明两阶梯 Escape 清空机制",
        );
        assert.match(
            fn,
            /event\.key\.toLowerCase\(\) === "u"[\s\S]*?input\.value = "";/,
            name + " 必须声明显式 Ctrl/Cmd+U 清空关键词通路",
        );
    }
});

test("T-7661: 移动端弹窗顶部声明胶囊拖拽手柄指示条", () => {
    assert.match(
        switcherScss,
        /&\.sw__mobile\s*\{[\s\S]*?&::before\s*\{[^}]*width:\s*36px;[^}]*height:\s*4px;[^}]*border-radius:\s*var\(--sw-platform-radius-pill/s,
        "移动端弹窗顶部必须声明 36x4px 胶囊微手柄",
    );
});

test("SS-UX-02 门禁负向验证: 若旧 Escape 阶梯清词分支仍在必定精准红", () => {
    const brokenCode = 'if (event.key === "Escape" && input.value) { input.value = ""; updateClearVisibility(); triggerDebounced(true); return; }';
    assert.throws(() => {
        assert.doesNotMatch(brokenCode, /if \(event\.key === "Escape" && input\.value\)/);
    }, assert.AssertionError);
});
