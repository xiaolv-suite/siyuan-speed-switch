// T-7435 思源 3.8.8+ 桌面紧凑模式自适应契约测试
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 验证 _platform-shell.scss 仅在插件自身作用域下声明 [data-ui-density="compact"]（禁止污染 :root）；
//   2. 验证包含紧凑间距 scale 与 sw__card, sw-home__cell, sw__doc-item 样式微调；
//   3. 负向验证覆盖全局 :root 泄露与缺失规则。

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");

const root = path.resolve(__dirname, "..");
const shellScss = readSourceText(path.join(root, "src", "styles", "_platform-shell.scss"));

const SCOPED_DENSITY_RE = /\[data-ui-density="compact"\]\s*:is\(\.sw-platform-shell,\s*\.sw-platform-surface,\s*\.speed-switch,\s*\.sw-home,\s*\.sw-studio,\s*\.sw-fab-root\)\s*\{[\s\S]*?--sw-platform-space-1:\s*2px;[\s\S]*?--sw-platform-header-height:\s*48px;/;

test("T-7435: _platform-shell.scss 将 [data-ui-density='compact'] 收敛到插件自身作用域且禁止 :root 泄露", () => {
    assert.doesNotMatch(
        shellScss,
        /:root\[data-ui-density/,
        "禁止使用全局 :root[data-ui-density] 选择器以免污染宿主",
    );
    assert.match(
        shellScss,
        SCOPED_DENSITY_RE,
        "必须在插件作用域选择器内声明紧凑模式变量压缩",
    );
    assert.match(
        shellScss,
        /\.sw__card\s*\{[\s\S]*?padding:\s*var\(--sw-space-xs,\s*4px\)\s*var\(--sw-space-sm,\s*6px\);/,
        "必须声明卡片紧凑内边距",
    );
    assert.match(
        shellScss,
        /\.sw-home__cell\s*\{[\s\S]*?padding:\s*var\(--sw-space-xs,\s*4px\);/,
        "必须声明工作台单元格紧凑内边距",
    );
    assert.match(
        shellScss,
        /\.sw__doc-item\s*\{[\s\S]*?padding-block:\s*var\(--sw-space-xs,\s*4px\);/,
        "必须声明文档条目紧凑内边距",
    );
});

test("T-7435 门禁负向验证: 注入全局 :root[data-ui-density] 或缺失紧凑规则必定精准红", () => {
    const poisoned = ':root[data-ui-density="compact"] { --sw-platform-space-1: 2px; }';
    assert.match(poisoned, /:root\[data-ui-density/);
    assert.doesNotMatch(poisoned, SCOPED_DENSITY_RE);
});
