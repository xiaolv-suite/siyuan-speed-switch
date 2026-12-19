// tests/topic140-font-floor.test.cjs
// topic#140 字号收口（孙堃 12-19 拍板选项 1）：雷切移动小字抬到 12px 可读下限。
// 1. 验证 --sw-font-xs 抬到 12px、--sw-font-2xs 保持 10px（角标/徽标登记豁免）；
// 2. 验证移动切换器空态药丸、平台导航标签、dock 标签等 11px 来源已落到 12px；
// 3. 验证 _03 手机 10px 组里非角标（历史分区标题/历史 meta/快捷入口标签）已抬到 12px；
// 4. 反向/负向验证：token 回退 11px、空态药丸回退 11px、非角标回退 10px 必须精准失败。

const test = require("node:test");
const assert = require("node:assert/strict");
const {readSourceFile} = require("./source-scan.cjs");
const {declaresIn} = require("./css-block-scan.cjs");

const tokens = readSourceFile("src/styles/_00-tokens.scss");
const polish = readSourceFile("src/styles/_11-ui-polish.scss");
const platform = readSourceFile("src/styles/_platform-shell.scss");
const mobile = readSourceFile("src/styles/_03-switcher-mobile.scss");
const docTree = readSourceFile("src/styles/_13-doc-tree.scss");
const composite = readSourceFile("src/index.scss");

function checkTokens(css) {
    return /--sw-font-xs:\s*12px;/.test(css) && /--sw-font-2xs:\s*10px;/.test(css);
}

function checkEmptySyntaxChip(css) {
    return declaresIn(css, ".sw__empty-syntax-bar .sw__empty-syntax-chip", /font-size:\s*var\(--sw-font-xs,\s*12px\)/);
}

function checkHistoryMetaRaised(css) {
    return declaresIn(css, ".speed-switch .sw__history-item .sw__history-meta", /font-size:\s*var\(--sw-font-xs,\s*12px\)/);
}

function checkNoElevenFontFloor(css) {
    return !/font-size:\s*11px(?:\s*;|\b)/.test(css)
        && !/font-size:\s*var\(--sw-font-xs,\s*11px\)/.test(css);
}

test("topic#140: --sw-font-xs 抬到 12px，--sw-font-2xs 保持 10px 角标下限", () => {
    assert.equal(checkTokens(tokens), true, "--sw-font-xs 必须为 12px 且 --sw-font-2xs 必须保持 10px");
    assert.match(tokens, /--sw-font-xs:\s*12px;/);
    assert.match(tokens, /--sw-font-2xs:\s*10px;/);
});

test("topic#140: 雷切空态药丸 6 处 11px 来源随 --sw-font-xs 落到 12px，且全样式无 11px 字号残留", () => {
    assert.equal(checkEmptySyntaxChip(polish), true, ".sw__empty-syntax-chip 必须声明 font-size: var(--sw-font-xs, 12px)");
    assert.equal(checkNoElevenFontFloor(composite), true, "全部样式切片不得残留 font-size 11px 或 --sw-font-xs 11px 回退");
});

test("topic#140: 平台导航标签 3 个窄屏分支与移动 dock 标签落到 12px", () => {
    const label = /font-size:\s*var\(--sw-font-xs,\s*12px\)/;
    assert.equal(declaresIn(platform, ".sw-platform-surface-nav__label", label, {atRule: /max-width:\s*560px/}), true);
    assert.equal(declaresIn(platform, ".sw-platform-surface:not(.sw--sidebar) > .sw-platform-chrome .sw-platform-surface-nav__label", label, {atRule: /@container\s+sw-platform\s+\(max-width:\s*560px\)/}), true);
    assert.equal(declaresIn(platform, ".sw--sidebar > .sw-platform-chrome .sw-platform-surface-nav__label", label, {atRule: /@container\s+sw-platform\s+\(max-width:\s*300px\)/}), true);
    assert.equal(declaresIn(mobile, ".speed-switch .sw__dock-label", label), true);
});

test("topic#140: _03 手机 10px 组内非角标（历史分区标题/历史 meta/快捷入口标签）抬到 12px，角标保持 10px", () => {
    const xs = /font-size:\s*var\(--sw-font-xs,\s*12px\)/;
    const sm = /font-size:\s*var\(--sw-font-sm,\s*12px\)/;
    assert.equal(declaresIn(mobile, ".speed-switch .sw__history-section-title", xs), true);
    assert.equal(checkHistoryMetaRaised(mobile), true);
    assert.equal(declaresIn(mobile, ".speed-switch.sw__mobile .sw__quick-action .sw__quick-action-label", sm), true);
    // 角标/徽标仍保留 10px token
    for (const selector of [
        ".speed-switch .sw__toolbar .sw__select-wrap .sw__fav-trigger .sw__fav-badge",
        ".speed-switch .sw__history-trigger .sw__history-badge",
        ".speed-switch .sw__meta .sw__changed-badge",
        ".sw-mobile-snippet-sheet__type",
    ]) {
        assert.equal(declaresIn(mobile, selector, /font-size:\s*var\(--sw-font-2xs,\s*10px\)/), true, `${selector} 角标应保留 10px token`);
    }
    assert.equal(declaresIn(docTree, ".speed-switch .sw__doc-tree-badge", /font-size:\s*10px/), true, "文档树徽标保持 10px 豁免");
});

test("topic#140 负向验证探针: token/空态药丸/非角标回退或注入 11px 字号必须精准失败", () => {
    assert.throws(() => {
        const broken = tokens.replace("--sw-font-xs: 12px;", "--sw-font-xs: 11px;");
        assert.notEqual(broken, tokens, "token 回退探针必须命中当前 token");
        if (!checkTokens(broken)) throw new Error("PROBE_DETECTED_FONT_TOKEN_REGRESSION: --sw-font-xs 回退到 11px");
    }, /PROBE_DETECTED_FONT_TOKEN_REGRESSION/);

    assert.throws(() => {
        const broken = polish.replace("font-size: var(--sw-font-xs, 12px);", "font-size: var(--sw-font-xs, 11px);");
        assert.notEqual(broken, polish, "空态药丸回退探针必须命中当前声明");
        if (!checkNoElevenFontFloor(broken) || !checkEmptySyntaxChip(polish.replaceAll("var(--sw-font-xs, 12px)", "var(--sw-font-xs, 11px)"))) {
            throw new Error("PROBE_DETECTED_EMPTY_SYNTAX_REGRESSION: 空态药丸字号回退到 11px");
        }
    }, /PROBE_DETECTED_EMPTY_SYNTAX_REGRESSION/);

    assert.throws(() => {
        const broken = mobile.replace(
            ".sw__history-meta { color: var(--sw-color-text-muted); font-size: var(--sw-font-xs, 12px); }",
            ".sw__history-meta { color: var(--sw-color-text-muted); font-size: var(--sw-font-2xs, 10px); }",
        );
        assert.notEqual(broken, mobile, "非角标回退探针必须命中当前规则");
        if (!checkHistoryMetaRaised(broken)) throw new Error("PROBE_DETECTED_NON_BADGE_TEN_PX: 历史 meta 非角标回退到 10px");
    }, /PROBE_DETECTED_NON_BADGE_TEN_PX/);

    assert.throws(() => {
        if (!checkNoElevenFontFloor(`${composite}\n.x { font-size: 11px; }`)) {
            throw new Error("PROBE_DETECTED_ELEVEN_PX_LITERAL: 注入 11px 字号未被检出");
        }
    }, /PROBE_DETECTED_ELEVEN_PX_LITERAL/);
});
