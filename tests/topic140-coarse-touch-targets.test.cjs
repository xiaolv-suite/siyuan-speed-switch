// tests/topic140-coarse-touch-targets.test.cjs
// topic#140：小驴雷切粗指针触控门禁收口（只处理触控尺寸，不碰字号）。
// 1. 验证 .sw__copy-btn 在 @media (pointer: coarse) 下保持 32px 视觉，并由显式 48×48 ::after 外扩命中盒；
// 2. 验证 .sw__mode-chip 在 @media (pointer: coarse) 下为 44×44 实际触控热区（bar 同步 48px 高）；
// 3. 反向断言桌面 1440 的基础声明仍为 28px，且 ≥44 外扩只存在于粗指针媒体块；
// 4. 负向验证探针：注入伪元素缩水 / chip 压回 30px / 桌面被撑大，断言必须精准失败。

const test = require("node:test");
const assert = require("node:assert/strict");
const {readSourceFile} = require("./source-scan.cjs");
const {findRules} = require("./css-block-scan.cjs");

const polishScss = readSourceFile("src/styles/_11-ui-polish.scss");
const COARSE = {atRule: /@media\s*\(pointer:\s*coarse\)/};
const COPY_BASE = ".speed-switch .sw__copy-btn";
const COPY_COARSE = ".speed-switch .speed-switch .sw__card .sw__copy-btn";
const COPY_COARSE_AFTER = `${COPY_COARSE}::after`;
const CHIP_BASE = ".speed-switch .sw__mode-chip";
const CHIP_COARSE = ".speed-switch .sw__mode-chip";
const CHIP_COARSE_AFTER = ".speed-switch .sw__mode-chip::after";
const BAR_COARSE = ".speed-switch .sw__mode-chips-bar";

function nonEmptyRules(css, selector, options) {
    return findRules(css, selector, options).filter((rule) => rule.declarations.trim());
}

function declarationValue(rule, prop) {
    const match = rule.declarations.match(new RegExp(`(?:^|\\n)\\s*${prop}:\\s*([^\\n;]+)`));
    return match ? match[1].trim() : null;
}

function mergedDeclarations(rules) {
    const merged = new Map();
    for (const rule of rules) {
        for (const line of rule.declarations.split("\n")) {
            const colon = line.indexOf(":");
            if (colon <= 0) continue;
            merged.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
        }
    }
    return merged;
}

function pxValue(raw) {
    const match = String(raw || "").match(/^(\d+(?:\.\d+)?)px$/);
    return match ? Number(match[1]) : null;
}

function checkCopyCoarseHitArea(css) {
    const button = nonEmptyRules(css, COPY_COARSE, COARSE);
    const pseudos = nonEmptyRules(css, COPY_COARSE_AFTER, COARSE);
    const ext = pseudos.find((rule) => declarationValue(rule, "width") !== null);
    if (button.length !== 1 || !ext) return false;
    const width = pxValue(declarationValue(ext, "width"));
    const height = pxValue(declarationValue(ext, "height"));
    return declarationValue(button[0], "min-width") === "32px"
        && declarationValue(button[0], "min-height") === "32px"
        && declarationValue(button[0], "width") === null
        && declarationValue(button[0], "height") === null
        && declarationValue(ext, "content") === '""'
        && declarationValue(ext, "position") === "absolute"
        && width !== null && width >= 44
        && height !== null && height >= 44;
}

function checkChipCoarseHitArea(css) {
    const chips = nonEmptyRules(css, CHIP_COARSE, COARSE);
    const pseudos = nonEmptyRules(css, CHIP_COARSE_AFTER, COARSE);
    const bars = nonEmptyRules(css, BAR_COARSE, COARSE);
    if (chips.length !== 1 || pseudos.length !== 1 || bars.length !== 1) return false;
    const minWidth = pxValue(declarationValue(chips[0], "min-width"));
    const minHeight = pxValue(declarationValue(chips[0], "min-height"));
    const height = pxValue(declarationValue(chips[0], "height"));
    return minWidth === 44
        && minHeight === 30
        && height === 30
        && declarationValue(chips[0], "position") === "relative"
        && declarationValue(pseudos[0], "content") === '""'
        && declarationValue(pseudos[0], "position") === "absolute"
        && declarationValue(pseudos[0], "inset") === "-8px 0"
        && pxValue(declarationValue(bars[0], "min-height")) === 48;
}

function checkDesktopSizesUnchanged(css) {
    const copy = mergedDeclarations(nonEmptyRules(css, COPY_BASE, {topLevel: true}));
    const chip = mergedDeclarations(nonEmptyRules(css, CHIP_BASE, {topLevel: true}));
    const topLevelPseudo = nonEmptyRules(css, COPY_COARSE_AFTER, {topLevel: true})
        .filter((rule) => declarationValue(rule, "width") !== null);
    return copy.get("width") === "28px"
        && copy.get("height") === "28px"
        && copy.get("min-width") === "28px"
        && copy.get("min-height") === "28px"
        && chip.get("min-height") === "28px"
        && chip.get("height") === "28px"
        && !chip.has("min-width")
        && topLevelPseudo.length === 0;
}

test("topic#140: 粗指针下 .sw__copy-btn 视觉 32px + 显式 48×48 ::after 命中盒（≥44）", () => {
    assert.equal(checkCopyCoarseHitArea(polishScss), true, "copy 按钮必须在粗指针块内声明 48×48 显式伪元素外扩");
    const ext = nonEmptyRules(polishScss, COPY_COARSE_AFTER, COARSE)
        .find((rule) => declarationValue(rule, "width") !== null);
    assert.equal(declarationValue(ext, "width"), "48px");
    assert.equal(declarationValue(ext, "height"), "48px");
    assert.equal(declarationValue(ext, "content"), '""');
    assert.equal(declarationValue(ext, "position"), "absolute");
});

// 孙堃 msg#23143 44px 审计（topic#203）：视觉 30px + ::after 透明 44px 热区（bar min-height 48px）。
test("topic#140: 粗指针下 .sw__mode-chip 视觉 30px + 透明 44×44 热区（bar min-height 48px）", () => {
    assert.equal(checkChipCoarseHitArea(polishScss), true, "mode chip 必须在粗指针块内声明 30px 视觉 + ::after 透明 44×44 热区");
    const chip = nonEmptyRules(polishScss, CHIP_COARSE, COARSE)[0];
    assert.equal(declarationValue(chip, "min-width"), "44px");
    assert.equal(declarationValue(chip, "min-height"), "30px");
    assert.equal(declarationValue(chip, "height"), "30px");
    const ext = nonEmptyRules(polishScss, CHIP_COARSE_AFTER, COARSE)[0];
    assert.equal(declarationValue(ext, "content"), '""');
    assert.equal(declarationValue(ext, "inset"), "-8px 0");
});

test("topic#140 反向断言: 桌面基础尺寸保持 28px 且 ≥44 外扩不泄漏到非粗指针作用域", () => {
    assert.equal(checkDesktopSizesUnchanged(polishScss), true, "桌面 1440 的 copy/chip 基础尺寸不得被粗指针修复撑大");
    const copyBase = mergedDeclarations(nonEmptyRules(polishScss, COPY_BASE, {topLevel: true}));
    const chipBase = mergedDeclarations(nonEmptyRules(polishScss, CHIP_BASE, {topLevel: true}));
    assert.equal(copyBase.get("width"), "28px");
    assert.equal(copyBase.get("height"), "28px");
    assert.equal(chipBase.get("min-height"), "28px");
    assert.equal(chipBase.get("height"), "28px");
    assert.equal(nonEmptyRules(polishScss, COPY_COARSE_AFTER, {topLevel: true})
        .some((rule) => declarationValue(rule, "width") !== null), false);
});

test("topic#140 负向验证探针: 伪元素缩水、chip 压回 30px 或桌面被撑大时必须精准失败", () => {
    assert.throws(() => {
        const broken = polishScss.replace("width: 48px;", "width: 40px;");
        assert.notEqual(broken, polishScss, "伪元素缩水探针必须命中当前 CSS");
        if (!checkCopyCoarseHitArea(broken)) {
            throw new Error("PROBE_DETECTED_SHRUNK_COPY_HIT_AREA: 粗指针 copy 伪元素命中盒缩水至 <44px");
        }
    }, /PROBE_DETECTED_SHRUNK_COPY_HIT_AREA/);

    assert.throws(() => {
        const broken = polishScss.replace(
            "inset: -8px 0;",
            "inset: -2px 0;",
        );
        assert.notEqual(broken, polishScss, "chip 透传热区缩水探针必须命中当前 CSS");
        if (!checkChipCoarseHitArea(broken)) {
            throw new Error("PROBE_DETECTED_SHRUNK_CHIP_HIT_AREA: 粗指针 mode chip 热区回退至 <44px");
        }
    }, /PROBE_DETECTED_SHRUNK_CHIP_HIT_AREA/);

    assert.throws(() => {
        const broken = polishScss.replace(
            /(\.sw__copy-btn \{[\s\S]*?width:\s*)28px;/,
            "$148px;",
        );
        assert.notEqual(broken, polishScss, "桌面撑大探针必须命中基础 copy 规则");
        if (!checkDesktopSizesUnchanged(broken)) {
            throw new Error("PROBE_DETECTED_DESKTOP_TARGET_ENLARGED: 桌面基础 copy 尺寸被粗指针修复撑大");
        }
    }, /PROBE_DETECTED_DESKTOP_TARGET_ENLARGED/);
});
