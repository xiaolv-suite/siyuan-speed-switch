// tests/topic140-font-floor.test.cjs
// topic#140 字号收口（孙堃 12-19 拍板选项 1）：雷切移动小字抬到 12px 可读下限。
// 1. 验证 --sw-font-xs 抬到 12px、--sw-font-2xs 保持 10px（角标/徽标登记豁免）；
// 2. 验证移动切换器空态药丸、平台导航标签、dock 标签等 11px 来源已落到 12px；
// 3. 验证 _03 手机 10px 组里非角标（历史分区标题/历史 meta/快捷入口标签）已抬到 12px；
// 4. 反向/负向验证：token 回退 11px、空态药丸回退 11px、非角标回退 10px 必须精准失败。

const test = require("node:test");
const assert = require("node:assert/strict");
const {readSourceFile} = require("./source-scan.cjs");
const {declaresIn, findRules} = require("./css-block-scan.cjs");

const tokens = readSourceFile("src/styles/_00-tokens.scss");
const polish = readSourceFile("src/styles/_11-ui-polish.scss");
const platform = readSourceFile("src/styles/_platform-shell.scss");
const mobile = readSourceFile("src/styles/_03-switcher-mobile.scss");
const docTree = readSourceFile("src/styles/_13-doc-tree.scss");
const composite = readSourceFile("src/index.scss");

function checkTokens(css) {
    // T-P1-12：字号随宿主 --b3-font-size 缩放；16px 时 0.75×=12px、0.625×=10px，旧字面刻度值仍兼容。
    return /--sw-font-xs:\s*(?:12px|calc\(var\(--sfs\)\s*\*\s*\.75\));/.test(css)
        && /--sw-font-2xs:\s*(?:10px|calc\(var\(--sfs\)\s*\*\s*\.625\));/.test(css);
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
    assert.match(tokens, /--sw-font-xs:\s*(?:12px|calc\(var\(--sfs\) \* \.75\));/);
    assert.match(tokens, /--sw-font-2xs:\s*(?:10px|calc\(var\(--sfs\) \* \.625\));/);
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
    // topic#149 雷切 P3（doc#194 遗留）：文档树计数/徽标两处字面 10px 已抬到 12px token；角标豁免仅剩 --sw-font-2xs 登记项。
    assert.equal(declaresIn(docTree, ".speed-switch .sw__doc-tree-count", xs), true, "文档树计数必须为 12px token");
    assert.equal(declaresIn(docTree, ".speed-switch .sw__doc-tree-badge", xs), true, "文档树徽标必须为 12px token");
});

// topic#149 雷切 P3（doc#194 遗留）：静态字号地板门禁 —— 插件自有样式与 TS/JS 内联模板不得再出现 <12px 字面量。
// 明确豁免及依据：
//  - src/libs/**、public/lv-kit-*.js：8 仓共享 lv-kit 资产/同步副本，字号由 kit 源统一治理，不在雷切单仓改；
//  - src/snippet-studio-model.js、src/snippet-studio-preview.js：内置片段「内容」文本与片段工坊预览模拟 DOM 演示字体，不是插件界面控件字号；
//  - --sw-font-2xs: 10px 及 var(--sw-font-2xs, 10px)：topic#140 登记的角标/徽标 10px 豁免，由本文件前序断言守护，不属字面量；
//  - 本仓无 .svelte 文件（界面为 TS DOM 渲染）；扫描器仍覆盖 .svelte 以防后续新增。
const fs = require("node:fs");
const path = require("node:path");
const REPO_ROOT = path.resolve(__dirname, "..");
const INLINE_EXEMPT_FILES = new Set(["src/snippet-studio-model.ts", "src/snippet-studio-preview.ts"]);

function stripCssJsComments(source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^[ \t]*\/\/[^\n]*/gm, "");
}

function literalSub12FontHits(source) {
    const cleaned = stripCssJsComments(source);
    const hits = new Set();
    for (const re of [
        /font-size\s*:\s*(\d+(?:\.\d+)?)px/g,
        /font-size\s*[:=]\s*['"`]?\s*(\d+(?:\.\d+)?)px/g,
    ]) {
        let m;
        while ((m = re.exec(cleaned)) !== null) {
            if (Number.parseFloat(m[1]) < 12) hits.add(m[0].replace(/\s+/g, " ").trim());
        }
    }
    return [...hits];
}

function collectFontFloorSources() {
    const stylesDir = path.join(REPO_ROOT, "src", "styles");
    const styleFiles = fs.readdirSync(stylesDir).filter((f) => f.endsWith(".scss")).map((f) => path.join(stylesDir, f));
    styleFiles.push(path.join(REPO_ROOT, "src", "index.scss"));
    const inlineFiles = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
            const full = path.join(dir, entry.name);
            const rel = path.relative(REPO_ROOT, full).replace(/\\/g, "/");
            if (entry.isDirectory()) {
                if (rel === "src/libs" || rel.startsWith("src/libs/")) continue;
                walk(full);
                continue;
            }
            if (!/\.(?:ts|tsx|js|svelte)$/i.test(entry.name)) continue;
            if (INLINE_EXEMPT_FILES.has(rel)) continue;
            inlineFiles.push(full);
        }
    };
    walk(path.join(REPO_ROOT, "src"));
    return [...styleFiles, ...inlineFiles].map((file) => ({
        file: path.relative(REPO_ROOT, file).replace(/\\/g, "/"),
        source: fs.readFileSync(file, "utf8"),
    }));
}

test("topic#149 雷切 P3：自有样式与 TS/JS 内联模板无 <12px 字面字号（字面 10px 清零，豁免登记明确）", () => {
    const sources = collectFontFloorSources();
    assert.ok(sources.length > 10, "扫描集合应覆盖 src/styles/*.scss、src/index.scss 与 src/**/*.ts|js|svelte");
    const violations = [];
    for (const {file, source} of sources) {
        for (const hit of literalSub12FontHits(source)) violations.push(`${file}: ${hit}`);
    }
    assert.deepEqual(violations, [], `发现未登记的 <12px 字面字号（请改用 var(--sw-font-xs, 12px) 或登记理由）：\n${violations.join("\n")}`);
    // 负向自检：注入样例必须被检出；token 12px 不得误报。
    assert.equal(literalSub12FontHits(".probe { font-size: 10px; }").length, 1, "静态探针必须检出 10px 字面量");
    assert.equal(literalSub12FontHits('el.style.cssText = "font-size: 11px;";').length, 1, "静态探针必须检出内联 11px");
    assert.equal(literalSub12FontHits(".ok { font-size: var(--sw-font-xs, 12px); }").length, 0, "token 12px 不得误报");
    assert.equal(literalSub12FontHits(".ok { /* font-size: 10px; */ }").length, 0, "注释中的字号不得误报");
    // 现有豁免 JSON 中 token 仍是 10px（角标/徽标登记豁免），而文档树两处字面 10px 已清零。
    assert.match(readSourceFile("src/styles/_00-tokens.scss"), /--sw-font-2xs:\s*(?:10px|calc\(var\(--sfs\) \* \.625\));/);
});

test("topic#149 真机扫描 10px 选择器抬到 12px：平台副标题/kbd/文档速览状态/片段工坊分类", () => {
    const xs = /font-size:\s*var\(--sw-font-xs,\s*12px\)/;
    const ten = /font-size:\s*var\(--sw-font-2xs,\s*10px\)/;
    const studio = readSourceFile("src/styles/_snippet-studio.scss");
    assert.equal(declaresIn(platform, ".sw-platform-header__brand-subtitle", xs, {topLevel: true}), true,
        ".sw-platform-header__brand-subtitle 必须为 12px token");
    assert.equal(declaresIn(platform, ".sw-platform-kbd", xs, {topLevel: true}), true,
        ".sw-platform-kbd 基础规则必须为 12px token");
    assert.equal(declaresIn(platform, ".sw-platform-header__close-hint .sw-platform-kbd", xs, {topLevel: true}), true,
        "顶栏关闭提示 Esc kbd 必须为 12px token");
    assert.equal(declaresIn(platform, ".sw-platform-dialog__close-hint .sw-platform-kbd", xs, {topLevel: true}), true,
        "对话框关闭提示 Esc kbd 必须为 12px token");
    assert.equal(declaresIn(studio, /\.sw-studio__catalog-kind$/, xs), true,
        ".sw-studio__catalog-kind 必须为 12px token");
    for (const rule of findRules(studio, /\.sw-studio__catalog-kind$/)) {
        assert.equal(ten.test(rule.declarations), false, "任一 .sw-studio__catalog-kind 规则不得退回 10px token");
    }
    assert.equal(declaresIn(mobile, /\.sw__doc-preview-status$/, xs), true,
        ".sw__doc-preview-status 必须为 12px token");

    // 负向回退探针：4 个真机 10px 选择器任一退回 --sw-font-2xs 必须精准失败
    const brokenBrand = platform.replace(
        /(^\.sw-platform-header__brand-subtitle\s*\{[^}]*?)font-size:\s*var\(--sw-font-xs,\s*12px\)/m,
        "$1font-size: var(--sw-font-2xs, 10px)",
    );
    assert.notEqual(brokenBrand, platform, "副标题回退探针必须命中当前规则");
    assert.equal(declaresIn(brokenBrand, ".sw-platform-header__brand-subtitle", xs, {topLevel: true}), false);
    assert.equal(declaresIn(brokenBrand, ".sw-platform-header__brand-subtitle", ten, {topLevel: true}), true);

    const brokenKbd = platform.replace(
        /(^\.sw-platform-kbd\s*\{[^}]*?)font-size:\s*var\(--sw-font-xs,\s*12px\)/m,
        "$1font-size: var(--sw-font-2xs, 10px)",
    );
    assert.notEqual(brokenKbd, platform, "kbd 回退探针必须命中当前规则");
    assert.equal(declaresIn(brokenKbd, ".sw-platform-kbd", xs, {topLevel: true}), false);

    const brokenKind = studio.replaceAll(
        /((?:\.sw-studio__catalog-kind|&__catalog-kind)\s*\{[^}]*?)font-size:\s*var\(--sw-font-xs,\s*12px\)/g,
        "$1font-size: var(--sw-font-2xs, 10px)",
    );
    assert.notEqual(brokenKind, studio, "片段分类回退探针必须命中当前规则");
    assert.equal(declaresIn(brokenKind, /\.sw-studio__catalog-kind$/, xs), false);
    assert.equal(declaresIn(brokenKind, /\.sw-studio__catalog-kind$/, ten), true);

    const brokenPreview = mobile.replace(
        /(\.sw__doc-preview-status\s*\{[^}]*?)font-size:\s*var\(--sw-font-xs,\s*12px\)/,
        "$1font-size: var(--sw-font-2xs, 10px)",
    );
    assert.notEqual(brokenPreview, mobile, "速览状态回退探针必须命中当前规则");
    assert.equal(declaresIn(brokenPreview, /\.sw__doc-preview-status$/, xs), false);
});

test("topic#140 负向验证探针: token/空态药丸/非角标回退或注入 11px 字号必须精准失败", () => {
    assert.throws(() => {
        const broken = tokens.replace("--sw-font-xs: calc(var(--sfs) * .75);", "--sw-font-xs: calc(var(--sfs) * .6875);");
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
