// T-W4-03 / topic#203：孙堃 msg#23143 移动端 44px 审计后的雷切次级胶囊紧凑化契约。
// 只收紧审计确认的过度膨胀次级胶囊/纯展示条（视觉 30–34px + 透明 44px 热区）；
// 主按钮、输入框、关闭、导航与卡片 44px 触控目标保持不变。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {readSourceFile} = require("./source-scan.cjs");

const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("topic#203 speed: 状态栏纯展示行收紧，撤销按钮仍保留 44px 真实热区", () => {
    const indexScss = read("src/index.scss");
    assert.match(indexScss, /\.sw-settings \.sw-settings__statusbar \{[\s\S]*?min-height: 32px;[\s\S]*?height: auto;/);
    assert.match(indexScss, /\.sw-settings__undo \{[\s\S]*?min-height: 44px;[\s\S]*?height: 44px;/);
});

test("topic#203 speed: 设置/片段/搜索次级胶囊视觉 30–34px + 透明 44px 热区", () => {
    const settings = readSourceFile("src/styles/_02-settings.scss");
    assert.match(settings, /\.sw-settings \.sw-settings__search-chips \{[\s\S]*?gap: 14px var\(--sw-space-sm, 6px\);/);
    assert.match(settings, /\.sw-settings \.sw-settings__search-chip \{[\s\S]*?min-height: 30px;[\s\S]*?height: 30px;/);
    assert.match(settings, /\.sw-settings \.sw-settings__search-chip::after \{[\s\S]*?content: "";[\s\S]*?position: absolute;[\s\S]*?inset: -8px 0;/);

    const mobile = readSourceFile("src/styles/_03-switcher-mobile.scss");
    assert.match(mobile, /\.sw-mobile-snippet-sheet__master-chip \{[\s\S]*?min-height: var\(--sw-control-h, 34px\);/);
    assert.match(mobile, /\.sw-mobile-snippet-sheet__master-chip::after \{[\s\S]*?content: "";[\s\S]*?inset: -5px 0;/);

    const docTree = readSourceFile("src/styles/_13-doc-tree.scss");
    assert.match(docTree, /\.sw__search-chips \{[\s\S]*?row-gap: 14px;/);
    assert.match(docTree, /\.sw__search-chip \{[\s\S]*?min-height: 30px !important;[\s\S]*?height: 30px;/);
    assert.match(docTree, /\.sw__search-chip::after \{[\s\S]*?content: "";[\s\S]*?inset: -8px 0;/);
});

test("topic#203 speed: 模式胶囊/空态与最近查询胶囊紧凑化且保留透明 44px 热区", () => {
    const polish = readSourceFile("src/styles/_11-ui-polish.scss");
    assert.match(polish, /@media \(pointer: coarse\) \{[\s\S]*?\.sw__mode-chip \{[\s\S]*?min-width: 44px;[\s\S]*?min-height: 30px;[\s\S]*?height: 30px;/);
    assert.match(polish, /\.sw__mode-chip::after \{[\s\S]*?content: "";[\s\S]*?inset: -8px 0;/);

    const adapter = readSourceFile("src/styles/_12-r54-surface-adapter.scss");
    assert.match(adapter, /\.sw__mode-chip \{[\s\S]*?min-width: 36px;[\s\S]*?min-height: 30px !important;[\s\S]*?height: 30px;/);
    assert.match(adapter, /\.sw__mode-chip::after \{[\s\S]*?content: "";[\s\S]*?inset: -8px -4px;/);
    assert.match(adapter, /\.sw__empty-syntax-chip,[\s\S]*?\.sw__recent-query-clear \{[\s\S]*?min-height: 44px;[\s\S]*?height: 44px;/);
    assert.match(adapter, /\.sw__empty-syntax-chip::after,[\s\S]*?\.sw__recent-query-clear::after \{[\s\S]*?content: "";[\s\S]*?inset: -8px -6px;/);
});
