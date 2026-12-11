const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildSwitcherHtml } = require("../src/surfaces/switcher/switcher-surface");
const { buildMobileSwitcherHtml } = require("../src/surfaces/mobile/mobile-switcher-surface");

test("S9: surfaces HTML generation and structure", () => {
    const i18n = {
        searchTabs: "搜索页签",
        setSortBy: "排序与分组",
        exitFullscreen: "退出全屏",
        enterFullscreen: "进入全屏",
        journalBtn: "日记",
        settings: "设置",
        snippetStudioOpen: "片段实验室",
        sortMru: "最近使用",
        sortLayout: "布局顺序",
        sortLayoutDesc: "布局倒序",
        sortUpdatedDesc: "更新时间",
        sortTitleAsc: "标题升序",
        sortTitleDesc: "标题降序",
    };

    // 1. Desktop switcher HTML
    const desktopHtml = buildSwitcherHtml(false, i18n);
    assert.ok(desktopHtml.includes('class="speed-switch sw__body sw-platform-surface sw-platform-surface--switcher"'));
    assert.ok(desktopHtml.includes('class="b3-text-field sw__search"'));
    assert.ok(desktopHtml.includes('class="sw__scroll"'));

    // 2. Mobile switcher HTML
    const mobileHtml = buildMobileSwitcherHtml(i18n);
    assert.ok(mobileHtml.includes('sw__mobile'));
    assert.ok(mobileHtml.includes('sw__mobile-toolbar'));
    assert.ok(mobileHtml.includes('sw__sort'));
});

test("S9 Negative probe: fullscreen toggle produces sw--fullscreen class", () => {
    const i18n = {
        searchTabs: "Search",
        setSortBy: "Sort",
        exitFullscreen: "Exit",
        enterFullscreen: "Enter",
        journalBtn: "Journal",
        settings: "Settings",
        snippetStudioOpen: "Studio",
    };

    const normal = buildSwitcherHtml(false, i18n);
    assert.equal(normal.includes("sw--fullscreen"), false);

    const fullscreen = buildSwitcherHtml(true, i18n);
    assert.equal(fullscreen.includes("sw--fullscreen"), true);
});
