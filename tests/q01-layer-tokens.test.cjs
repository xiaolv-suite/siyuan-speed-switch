// Q-01 小驴雷切层级令牌统一：剩余 999/9999 高值收敛到共享令牌或具名常量，动态层上限 1349。
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");

const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("Q-01 雷切移动浮层/FAB 使用 --lv-z-pop / --lv-z-float 令牌", () => {
    const mobile = read("src/styles/_03-switcher-mobile.scss");
    const favIdx = mobile.indexOf(".sw__fav-panel");
    assert.ok(favIdx >= 0);
    assert.match(mobile.slice(favIdx, favIdx + 500), /z-index:\s*var\(--lv-z-pop,\s*1000\);/);
    const histIdx = mobile.indexOf(".sw__history-panel");
    assert.ok(histIdx >= 0);
    assert.match(mobile.slice(histIdx, histIdx + 500), /z-index:\s*var\(--lv-z-pop,\s*1000\);/);
    assert.doesNotMatch(mobile, /\.sw__fav-panel\s*\{[\s\S]{0,120}?z-index:\s*999\s*;/);
    assert.doesNotMatch(mobile, /\.sw__history-panel\s*\{[\s\S]{0,120}?z-index:\s*999\s*;/);

    const fab = read("src/styles/_04-fab-fullscreen-soft.scss");
    assert.match(fab, /\.sw__fab\s*\{[\s\S]{0,700}?z-index:\s*var\(--lv-z-float,\s*960\);/);
    assert.doesNotMatch(fab, /\.sw__fab\s*\{[\s\S]{0,700}?z-index:\s*999\s*;/);
});

test("Q-01 雷切 FAB/片段工坊动态层使用具名上限 959/1349，不残留 999/2000+ 回退", () => {
    const fabUi = read("src/floating-ball-ui.ts");
    assert.match(fabUi, /SW_FAB_Z_CAP = 959;/);
    assert.match(fabUi, /SW_FAB_Z_FALLBACK = 959;/);
    assert.match(fabUi, /Math\.min\(SW_FAB_Z_CAP, hostLayer - 1\)\) : SW_FAB_Z_FALLBACK/);
    assert.doesNotMatch(fabUi, /Math\.min\(999, hostLayer - 1\)\) : 999/);
    assert.ok(959 < 960, "FAB 回退层必须低于共享浮层梯子 --lv-z-float(960)");

    const studio = readSourceText(path.join(root, "src/snippet-studio-ui.js"));
    assert.match(studio, /const OVERLAY_Z_MAX = 1349;/);
    assert.match(studio, /const OVERLAY_Z_FALLBACK_BASE = 900;/);
    assert.match(studio, /Math\.min\(OVERLAY_Z_MAX, OVERLAY_Z_FALLBACK_BASE \+ overlayZCounter\)/);
    assert.doesNotMatch(studio, /return 2000 \+ overlayZCounter/);
    assert.match(studio, /Math\.min\(OVERLAY_Z_MAX, Math\.max\(current, 200\) \+ 1\)/);
    assert.doesNotMatch(studio, /const next = Math\.max\(current, 200\) \+ 1;/);

    const platform = read("src/platform-dom.js");
    const {applyDynamicOverlayLayer, resolveDynamicOverlayZIndex} = require(path.join(root, "src", "platform-dom.js"));
    assert.equal(resolveDynamicOverlayZIndex({siyuan: {zIndex: 99999}}), 1349);
    const el = {style: {}};
    assert.equal(applyDynamicOverlayLayer(el, {siyuan: {zIndex: 99999}}), 1349);
    assert.equal(el.style.zIndex, "1349");
    assert.match(platform, /z-index:var\(--lv-z-confirm,1350\)/);
});
