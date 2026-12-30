"use strict";
// topic#150 SS-02：用户可见中文硬编码成簇收口（palette-host / doc-search-ui / settings-sections /
// quick-actions-host / doc-search-host / doc-tree-host / lifecycle-commands）到 i18n 词典。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const {readSourceText} = require("./source-scan.cjs");

const NEW_KEYS = [
    "paletteCheckinOpened", "paletteCheckinMissingJournal", "paletteContactsOpened",
    "paletteContactsMissingTemplate", "paletteCardsReviewOpened", "paletteCardsMissingNativeReview",
    "paletteCardsMissingHub", "paletteHomeOpened", "paletteHomeMissingShownToday",
    "paletteHomeMissingInstallHint", "paletteExamWrongbookOpened", "paletteExamMissingTemplate",
    "paletteNoNotebookDoc", "docSearchPreviewStreaming", "docSearchPreviewEmptyHint",
    "docSearchPreviewMetaTitle", "docSearchPreviewWordCount", "docSearchPreviewBlockCount",
    "docSearchCopyBlockRef", "docSearchCopyBlockRefDone", "docSearchCopyLink", "docSearchCopyLinkDone",
    "docSearchNoValidNotebookDoc", "docSearchNativeMenuHint", "symbolGuideSelected",
    "dualBallSectionTitle", "dualBallSectionDesc", "dualBallModeBoth", "dualBallModeBall",
    "dualBallModeTopbar", "dualBallModeNone", "quickActionBallOpened", "quickActionBallClosed",
    "quickActionDualMode", "quickActionTripleMode", "quickActionSingleModeReset", "quickNavSearch",
    "commonCommandGroupName", "externalPolicySaveFailed",
];

test("topic#150 SS-02：新增 i18n key 中英齐全、词典对齐、占位符一致、en 无 CJK", () => {
    const zh = JSON.parse(read("src/i18n/zh-CN.json"));
    const en = JSON.parse(read("src/i18n/en.json"));
    const zhKeys = Object.keys(zh).sort();
    const enKeys = Object.keys(en).sort();
    assert.deepEqual(zhKeys, enKeys, "zh-CN 与 en 词典 key 集合必须一致");
    for (const key of NEW_KEYS) {
        assert.ok(typeof zh[key] === "string" && zh[key].length > 0, `zh 缺 ${key}`);
        assert.ok(typeof en[key] === "string" && en[key].length > 0, `en 缺 ${key}`);
        assert.doesNotMatch(en[key], /[\u4e00-\u9fff]/, `en.${key} 不得含中文：${en[key]}`);
        const ph = (s) => (s.match(/\{[a-zA-Z0-9_]+\}/g) || []).sort();
        assert.deepEqual(ph(en[key]), ph(zh[key]), `${key} 占位符必须中英一致`);
    }
});

test("topic#150 SS-02：清单范围内硬编码中文文案已改为 i18n 键引用", () => {
    const palette = read("src/runtime/palette-host.ts");
    for (const s of [
        'showMessage("已打开小驴打卡', 'showMessage("未安装小驴打卡插件，已打开今日日记',
        'showMessage("已打开小驴人脉', 'showMessage("已开启小驴闪卡复习',
        'showMessage("未安装小驴闪卡插件', 'showMessage("已打开小驴管家',
        'showMessage("已进入小驴考试错题攻坚', 'showMessage("未检测到有效的文档笔记本关联',
        'copyToClipboardWithNotice(template, "未安装小驴人脉插件', 'copyToClipboardWithNotice(template, "未安装小驴考试插件',
        'ok ? "未安装小驴管家插件', 'info(next ? "动作悬浮球已开启',
    ]) assert.ok(!palette.includes(s), `palette-host.ts 仍硬编码：${s}`);
    for (const k of ["paletteCheckinOpened", "paletteContactsMissingTemplate", "paletteCardsMissingNativeReview", "paletteHomeMissingShownToday", "paletteExamMissingTemplate", "paletteNoNotebookDoc"]) {
        assert.ok(palette.includes(`this.i18n.${k}`), `palette-host.ts 未使用 ${k}`);
    }

    const docSearch = readSourceText(path.join(root, "src/doc-search-ui.ts"));
    for (const s of [
        'hintEl.textContent = "即时流式加载预览中"', 'metaTitle.textContent = "文档概览与快捷操作"',
        'copyBtn.textContent = "复制块引用"', 'copyLinkBtn.textContent = "复制超链接"',
        ', "已复制块引用代码"', ', "已复制思源协议超链接"', '· ⇧右键 原生菜单',
        'item.title || "已选择符号指引"', 'showMessage("未检测到有效的文档笔记本关联"',
        '>可通过下方快捷按钮复制引用或超链接<',
    ]) assert.ok(!docSearch.includes(s), `doc-search-ui.ts 仍硬编码：${s}`);
    for (const k of ["docSearchPreviewStreaming", "docSearchPreviewMetaTitle", "docSearchPreviewWordCount", "docSearchPreviewBlockCount", "docSearchCopyBlockRefDone", "docSearchCopyLinkDone", "docSearchNativeMenuHint", "symbolGuideSelected"]) {
        assert.ok(docSearch.includes(`this.i18n.${k}`), `doc-search-ui.ts 未使用 ${k}`);
    }

    const settings = read("src/settings-sections.ts");
    assert.ok(!settings.includes('dualBallTitle.textContent = "🐴'), "settings-sections 仍硬编码双球标题");
    assert.ok(!settings.includes('new Option("双球并行'), "settings-sections 仍硬编码入口模式选项");
    for (const k of ["dualBallSectionTitle", "dualBallSectionDesc", "dualBallModeBoth", "dualBallModeBall", "dualBallModeTopbar", "dualBallModeNone"]) {
        assert.ok(settings.includes(`this.i18n.${k}`), `settings-sections 未使用 ${k}`);
    }

    const quick = read("src/runtime/quick-actions-host.ts");
    for (const s of ['info(next ? "动作悬浮球已开启"', 'info("已切换至双栏对照模式")', 'info("已切换至三栏专注模式")', 'info("已重置为默认单栏自适应布局")', 'label: "搜索"']) {
        assert.ok(!quick.includes(s), `quick-actions-host.ts 仍硬编码：${s}`);
    }
    assert.ok(quick.includes("this.i18n.quickActionBallOpened") && quick.includes("this.i18n.quickNavSearch"));

    const searchHost = read("src/runtime/doc-search-host.ts");
    assert.ok(!searchHost.includes('commonHeading.textContent = `小驴常用 · '), "doc-search-host.ts 仍硬编码分组标题");
    assert.ok(searchHost.includes("this.i18n.commonCommandGroupName || \"\""));

    const treeHost = read("src/runtime/doc-tree-host.ts");
    assert.ok(!treeHost.includes('badge.textContent = "速览"'), "doc-tree-host.ts 仍硬编码速览徽标");
    assert.ok(treeHost.includes("host.i18n?.docTreePreviewing || \"\""));

    const lifecycle = read("src/runtime/lifecycle-commands.ts");
    assert.ok(!lifecycle.includes('showMessage("外部命令桥设置保存失败 / Save failed"'), "lifecycle-commands.ts 仍硬编码保存失败提示");
    assert.ok(lifecycle.includes("i18n.externalPolicySaveFailed"));
});
