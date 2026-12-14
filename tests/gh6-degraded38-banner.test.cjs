"use strict";

/* GH6：3.8 宿主降级提示守门（设置 → 日记 → 默认日记笔记本）。
   1. 3.8.x → 显示限制提示，文案取调用方 i18n（不在适配层写死中文）；
   2. 3.9.0 → 不显示，行为与旧版本一致；
   3. 相邻版本（3.80 / 4.0）不误命中。 */
const assert = require("node:assert/strict");
const test = require("node:test");
const {isKernel38Host, kernel38WriteBanner} = require("../src/settings-model.js");

const LOCALIZED = "本仓 i18n 的 3.8 提示文案";

function withKernel(version, run) {
    globalThis.siyuan = {config: {system: {kernelVersion: version}}};
    try {
        return run();
    } finally {
        delete globalThis.siyuan;
    }
}

test("GH6 3.8 host: settings hint shows degraded_3_8 with i18n text", () => {
    withKernel("3.8.5", () => {
        assert.equal(isKernel38Host(), true);
        const banner = kernel38WriteBanner({action: "默认日记本"}, LOCALIZED);
        assert.equal(banner.show, true);
        assert.deepEqual(banner.reasons, ["degraded_3_8"]);
        assert.equal(banner.text, LOCALIZED);
    });
});

test("GH6 3.9 host: settings hint hidden and behaviour unchanged", () => {
    withKernel("3.9.0", () => {
        assert.equal(isKernel38Host(), false);
        const banner = kernel38WriteBanner({action: "默认日记本"}, LOCALIZED);
        assert.equal(banner.show, false);
        assert.equal(banner.text, "");
        assert.deepEqual(banner.reasons, []);
    });
});

test("GH6 adjacent versions are not treated as 3.8", () => {
    for (const version of ["3.80.1", "4.0.0", "", "12.8.0"]) {
        withKernel(version, () => {
            assert.equal(isKernel38Host(), false, version);
        });
    }
});
