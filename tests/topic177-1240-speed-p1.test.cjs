const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("T-1240-P1: 移动端悬浮球更多面板与设置搜索/标签达到 44px 触控契约", () => {
    const moreCss = read("src/styles/_floating-ball-more.scss");
    assert.match(moreCss, /\.sw__floating-ball-hub-tab[\s\S]*?@media \(max-width: 640px\), \(pointer: coarse\)\s*\{[\s\S]*?min-height:\s*44px;/, "hub tab must be >=44px on touch/mobile");
    assert.match(moreCss, /\.sw__floating-ball-more-pin[\s\S]*?@media \(max-width: 640px\), \(pointer: coarse\)\s*\{[\s\S]*?min-height:\s*44px;[\s\S]*?min-width:\s*44px;/, "pin button must be >=44px on touch/mobile");
    const fullCss = read("src/styles/_04-fab-fullscreen-soft.scss");
    assert.match(fullCss, /\.sw__floating-ball-hub-tab\s*\{\s*min-height:\s*44px;/, "mobile surface hub tab override must stay 44px");
    assert.match(fullCss, /\.sw__floating-ball-more-pin\s*\{[^}]*min-height:\s*44px;/, "mobile surface pin override must stay 44px");
    const settingsCss = read("src/styles/_02-settings.scss");
    assert.match(settingsCss, /\.sw-settings \.sw-settings__search-input\s*\{[\s\S]*?height:\s*44px;[\s\S]*?font-size:\s*16px;/, "settings search input must be 44px/16px on <=560");
    assert.match(settingsCss, /\.sw-settings \.sw-settings__search-chip\s*\{[\s\S]*?min-height:\s*44px;/, "settings search chips must be >=44px on <=560");
});

test("T-1240-P1: 窄屏设置控件允许换行/收缩，标签方向断点统一 640 并带边缘渐隐", () => {
    const settingsCss = read("src/styles/_02-settings.scss");
    assert.match(settingsCss, /\.sw-settings__journal-sel\s*\{[\s\S]*?min-width:\s*220px;/, "journal select keeps base width contract");
    assert.match(settingsCss, /\.sw-settings \.sw-settings__journal-sel\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?width:\s*100%;/, "journal select overrides min-width on narrow screens");
    assert.match(settingsCss, /\.sw-settings \.sw-settings__range-number\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?width:\s*100%;[\s\S]*?flex-wrap:\s*wrap;/, "range-number row overrides min-width and wraps on narrow screens");
    assert.match(settingsCss, /mask-image:\s*linear-gradient\(to right, transparent 0, #000 14px/, "horizontal tabs expose edge fade mask");
    const host = read("src/runtime/settings-host.ts");
    assert.doesNotMatch(host, /max-width:\s*680px/, "settings tab orientation breakpoint must align with CSS 640");
    assert.match(host, /matchMedia\("\(max-width: 640px\)"\)/, "settings host uses the 640px horizontal breakpoint");
});

test("T-1240-P1: 切换器分隔条支持键盘复位默认并区分默认/自定义 aria-valuetext", () => {
    const dialog = read("src/runtime/switcher-dialog.ts");
    assert.match(dialog, /event\.key === "Enter" \|\| event\.key === " " \|\| event\.key === "Spacebar" \|\| event\.key === "0"/, "splitter supports Enter/Space/0 reset");
    assert.match(dialog, /isDefaultWidth/, "splitter tracks default vs custom width");
    assert.match(dialog, /switcherWidthDefault/, "splitter valuetext uses default label");
    assert.match(dialog, /switcherWidthCustom/, "splitter valuetext uses custom label");
    const zh = require(path.join(ROOT, "src", "i18n", "zh-CN.json"));
    const en = require(path.join(ROOT, "src", "i18n", "en.json"));
    assert.equal(zh.switcherWidthDefault, "默认");
    assert.equal(zh.switcherWidthCustom, "自定义");
    assert.equal(en.switcherWidthDefault, "Default");
    assert.equal(en.switcherWidthCustom, "Custom");
});
