// topic#158 WP2 雷切：卡片四枚纯图标动作（置顶/收藏/关闭页签/复制块超链接）可访问名称与提示契约。
// 说明：四枚按钮自既有实现起已有 aria-label + title；本契约锁定四者均显式成对设置并复用
// 现有双语 i18n 键（关闭按钮使用更明确的 actionPaletteCloseTab=关闭页签/Close tab），
// 防止后续重构丢失可访问名称或文字提示。负向探针独立执行。
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");

const root = path.resolve(__dirname, "..");
const source = readSourceText(path.join(root, "src", "runtime", "switcher-cards.ts"));
const zh = require(path.join(root, "src", "i18n", "zh-CN.json"));
const en = require(path.join(root, "src", "i18n", "en.json"));

function actionBlock(src) {
    const start = src.indexOf("private buildCardActions(");
    const end = src.indexOf("private bindCardLongPress(", start);
    assert.notEqual(start, -1, "缺少 buildCardActions 方法");
    assert.notEqual(end, -1, "缺少 bindCardLongPress 方法边界");
    assert.ok(end > start, "buildCardActions 片段范围必须有效");
    return src.slice(start, end);
}

function checkHintContracts(src, zhDict, enDict) {
    const block = actionBlock(src);
    const rules = [
        ["置顶 pinBtn", [
            /const pinBtn = document\.createElement\("button"\);/,
            /pinBtn\.className = "sw__pin";/,
            /const pinLabel = isPinned \? this\.i18n\.unpinTab : this\.i18n\.pinTab;/,
            /pinBtn\.setAttribute\("aria-label", pinLabel\);/,
            /pinBtn\.title = pinLabel;/,
        ]],
        ["收藏 favBtn", [
            /const favBtn = document\.createElement\("button"\);/,
            /favBtn\.className = "sw__fav-btn";/,
            /const favLabel = isFaved \? this\.i18n\.unfavoriteTab : this\.i18n\.favoriteTab;/,
            /favBtn\.setAttribute\("aria-label", favLabel\);/,
            /favBtn\.title = favLabel;/,
        ]],
        ["关闭页签 closeBtn", [
            /const closeBtn = document\.createElement\("button"\);/,
            /closeBtn\.className = "sw__close";/,
            /const closeLabel = this\.i18n\.actionPaletteCloseTab;/,
            /closeBtn\.setAttribute\("aria-label", closeLabel\);/,
            /closeBtn\.title = closeLabel;/,
        ]],
        ["复制块超链接 copyBtn", [
            /const copyBtn = document\.createElement\("button"\);/,
            /copyBtn\.className = "sw__copy-btn";/,
            /const copyLabel = this\.i18n\.actionPaletteCopyBlockLink \|\| "复制块超链接";/,
            /copyBtn\.setAttribute\("aria-label", copyLabel\);/,
            /copyBtn\.title = copyLabel \+ " \(Alt\+C\)";/,
        ]],
    ];
    for (const [name, patterns] of rules) {
        for (const pattern of patterns) {
            assert.match(block, pattern, `${name} 缺少约定：${pattern}`);
        }
    }
    for (const key of [
        "pinTab", "unpinTab", "favoriteTab", "unfavoriteTab",
        "actionPaletteCloseTab", "actionPaletteCopyBlockLink",
    ]) {
        for (const [locale, dict] of [["zh-CN", zhDict], ["en", enDict]]) {
            assert.equal(typeof dict[key], "string", `${locale}.${key} 必须存在`);
            assert.ok(dict[key].trim().length > 0, `${locale}.${key} 文案不得为空`);
        }
    }
}

test("topic#158 雷切：四枚卡片纯图标动作均成对设置 aria-label 与 title，并复用现有双语键", () => {
    checkHintContracts(source, zh, en);
    assert.equal(zh.actionPaletteCloseTab, "关闭页签");
    assert.equal(en.actionPaletteCloseTab, "Close tab");
    assert.equal(zh.actionPaletteCopyBlockLink, "复制块超链接");
    assert.equal(en.actionPaletteCopyBlockLink, "Copy block link");
});

test("topic#158 雷切 门禁负向验证：删掉任一 aria-label/title、改错类名或清空双语文案必须精准失败", () => {
    const deletedNeedles = [
        'pinBtn.title = pinLabel;',
        'favBtn.setAttribute("aria-label", favLabel);',
        'closeBtn.title = closeLabel;',
        'copyBtn.setAttribute("aria-label", copyLabel);',
    ];
    for (const needle of deletedNeedles) {
        const broken = source.replace(needle, "");
        assert.notEqual(broken, source, `注入探针必须命中当前源码：${needle}`);
        assert.throws(() => checkHintContracts(broken, zh, en), assert.AssertionError);
    }
    const wrongClass = source.replace('copyBtn.className = "sw__copy-btn";', 'copyBtn.className = "sw__copy-btn--wrong";');
    assert.notEqual(wrongClass, source, "类名注入探针必须命中当前源码");
    assert.throws(() => checkHintContracts(wrongClass, zh, en), assert.AssertionError);

    const emptyZh = {...zh, actionPaletteCloseTab: "  "};
    assert.throws(() => checkHintContracts(source, emptyZh, en), assert.AssertionError);
    const emptyEn = {...en, pinTab: ""};
    assert.throws(() => checkHintContracts(source, zh, emptyEn), assert.AssertionError);
});
