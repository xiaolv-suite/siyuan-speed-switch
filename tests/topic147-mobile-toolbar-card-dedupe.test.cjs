"use strict";
// topic#147 雷切-14（P3）：移动工具栏第二行按钮三套外观 + 卡片动作/内边距重复冲突。
// 静态锁定：
//   - 第二行 7 个按钮外观唯一来源 = _11-ui-polish.scss 的 .sw__mobile-toolbar 软胶囊白卡规则；
//   - 44×44 触控尺寸唯一来源 = _13-doc-tree.scss 的 .sw__toolbar-row2 规则（_12 不再重复 38/44px）；
//   - _03 删除旧 16px 药丸/::after -5px 冲突与重复的卡片 padding-bottom / dead meta 规则；
//   - _12 桌面方形白底动作钮只作用于非移动表面（移动卡片动作行保持透明无边框）。
// 浏览器（Playwright 自带 headless shell）：390 第二行 5 个可见按钮 computed 外观完全一致、
// 44×44 互不重叠；卡片动作透明 44×44、底部动作行 48px；1440 桌面卡片动作仍为白底细边方形。
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");
const sass = require("sass");
const {chromium} = (() => {
    for (const candidate of [
        "@playwright/test",
        path.join(__dirname, "..", "node_modules", "playwright"),
        path.resolve(__dirname, "..", "..", "小驴打卡", "node_modules", "playwright"),
        path.resolve(__dirname, "..", "..", "小驴闪卡", "node_modules", "playwright"),
        path.resolve(__dirname, "..", "..", "小驴管家", "node_modules", "playwright"),
    ]) {
        try {
            return require(candidate);
        } catch {
            /* next */
        }
    }
    throw new Error("Unable to resolve playwright for topic147 mobile toolbar/card dedupe regression");
})();

const root = path.resolve(__dirname, "..");

function mobileFixture(css) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{background:#f4f5f9}</style></head>
<body><div class="sw-mobile-switcher-dialog"><div class="speed-switch sw__body sw__mobile" style="width:390px;height:844px;overflow:auto">
  <div class="sw__toolbar sw__mobile-toolbar">
    <div class="sw__search-wrap">
      <svg class="sw__search-icon" width="14" height="14"><use></use></svg>
      <input class="b3-text-field sw__search" placeholder="搜索页签/文档…" />
      <button type="button" class="sw__search-clear fn__none">✕</button>
      <button type="button" class="sw__search-filter-btn">⚙</button>
    </div>
    <button type="button" class="b3-button b3-button--text sw__sort-btn">排序</button>
    <button type="button" class="b3-button b3-button--text sw__icon-btn sw__mobile-close-btn">✕</button>
    <div class="sw__toolbar-row2">
      <button type="button" class="b3-button b3-button--text sw__icon-btn sw__mobile-fav-btn"><svg width="16" height="16"><use></use></svg><span class="sw__mobile-chip-label">收藏</span></button>
      <div class="sw__history-dd"><button type="button" class="sw__history-trigger"><svg width="13" height="13"><use></use></svg><span class="sw__history-trigger-text">最近打开</span><span class="sw__history-badge">3</span></button></div>
      <button type="button" class="b3-button b3-button--text sw__icon-btn sw__journal-btn"><svg width="16" height="16"><use></use></svg><span class="sw__mobile-chip-label">日记</span></button>
      <button type="button" class="b3-button b3-button--text sw__icon-btn sw__mobile-doc-tree-btn"><svg width="16" height="16"><use></use></svg><span class="sw__mobile-chip-label">文档树</span></button>
      <button type="button" class="b3-button b3-button--text sw__icon-btn sw__mobile-snippet-toggle-btn"><svg width="16" height="16"><use></use></svg><span class="sw__mobile-chip-label">片段</span></button>
      <button type="button" class="b3-button b3-button--text sw__icon-btn sw__settings-btn"><svg width="16" height="16"><use></use></svg><span class="sw__mobile-chip-label">设置</span></button>
      <button type="button" class="b3-button b3-button--text sw__icon-btn sw__help-guide-btn"><svg width="16" height="16"><use></use></svg><span class="sw__mobile-chip-label">指南</span></button>
    </div>
  </div>
  <div class="sw__scroll">
    <div class="sw__grid sw__mobile-grid">
      <div class="sw__card sw__mobile-card">
        <div class="sw__thumb"><div class="sw__thumb-content">预览内容 摘要</div></div>
        <div class="sw__meta"><span class="sw__icon"><svg width="12" height="12"><use></use></svg></span><span class="sw__title">一篇标题很长的思源笔记文档用于验证移动卡片</span></div>
        <button type="button" class="sw__copy-btn" aria-label="复制块超链接">L</button>
        <button type="button" class="sw__pin" aria-label="置顶">P</button>
        <button type="button" class="sw__fav-btn" aria-label="收藏">S</button>
        <button type="button" class="sw__close" aria-label="关闭">X</button>
      </div>
    </div>
  </div>
</div></div></body></html>`;
}

function desktopFixture(css) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style>
<style>html,body{margin:0}body{background:#f4f5f9}.speed-switch{width:1440px;height:900px}</style></head>
<body><div class="speed-switch sw__body">
  <div class="sw__scroll"><div class="sw__grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
    <div class="sw__card">
      <div class="sw__thumb" style="height:80px"></div>
      <div class="sw__meta"><span class="sw__title">桌面文档标题</span></div>
      <button type="button" class="sw__copy-btn" aria-label="复制块超链接">L</button>
      <button type="button" class="sw__pin" aria-label="置顶">P</button>
      <button type="button" class="sw__fav-btn" aria-label="收藏">S</button>
      <button type="button" class="sw__close" aria-label="关闭">X</button>
    </div>
  </div></div>
</div></body></html>`;
}

test("雷切-14 静态：第二行外观唯一来源 _11、44px 唯一来源 _13，_03/_12 冲突重复已删除", () => {
    const mobileCss = readSourceText(path.join(root, "src", "styles", "_03-switcher-mobile.scss"));
    const adapterCss = readSourceText(path.join(root, "src", "styles", "_12-r54-surface-adapter.scss"));
    const docTreeCss = readSourceText(path.join(root, "src", "styles", "_13-doc-tree.scss"));
    const polishCss = readSourceText(path.join(root, "src", "styles", "_11-ui-polish.scss"));

    // 唯一外观来源：_11 移动工具栏软胶囊白卡规则覆盖第二行全部 7 个按钮。
    const polishToolbar = polishCss.slice(polishCss.indexOf(".sw__mobile-toolbar {", polishCss.indexOf("T-7788") >= 0 ? 0 : 0));
    const canonical = /\.sw__mobile-toolbar\s*\{[\s\S]*?\.sw__history-trigger,\s*\.sw__mobile-doc-tree-btn,\s*\.sw__mobile-snippet-toggle-btn,\s*\.sw__mobile-fav-btn,\s*\.sw__journal-btn,\s*\.sw__settings-btn,\s*\.sw__help-guide-btn\s*\{([\s\S]*?)\n\s*\}\s*\n\s*\.sw__sort-btn/s.exec(polishCss);
    assert.ok(canonical, "_11 的 .sw__mobile-toolbar 规则必须把第二行 7 个按钮收进同一外观列表");
    const body = canonical[1];
    assert.match(body, /border-radius:\s*var\(--sw-platform-radius-pill,\s*999px\);/);
    assert.match(body, /border:\s*1px solid var\(--sw-color-line-soft/);
    assert.match(body, /background:\s*var\(--sw-card-float-bg,\s*var\(--sw-color-surface\)\);/);
    assert.match(body, /box-shadow:\s*var\(--sw-shadow-xs\);/);
    assert.match(body, /&\[aria-expanded="true"\]/);
    assert.match(body, /&:active\s*\{\s*transform:\s*scale\(0\.96\);/);
    assert.ok(polishToolbar.length > 0);

    // 44×44 触控尺寸唯一来源：_13 行2 规则显式覆盖 7 个按钮 + 取消旧 ::after 外扩。
    const row2Block = /\.sw__toolbar-row2\s*\{([\s\S]*?)\n\s*\}\s*\n\s*\}\s*\n\s*\}\s*\n/.exec(docTreeCss);
    assert.ok(row2Block, "_13 必须存在 .sw__toolbar-row2 移动尺寸块");
    const r2 = row2Block[1];
    for (const cls of [".sw__history-trigger", ".sw__mobile-fav-btn", ".sw__journal-btn", ".sw__mobile-doc-tree-btn", ".sw__mobile-snippet-toggle-btn", ".sw__settings-btn", ".sw__help-guide-btn"]) {
        assert.ok(r2.includes(cls), `_13 行2 尺寸列表必须显式包含 ${cls}`);
    }
    assert.match(r2, /width:\s*44px\s*!important;/);
    assert.match(r2, /min-width:\s*44px\s*!important;/);
    assert.match(r2, /height:\s*44px\s*!important;/);
    assert.match(r2, /min-height:\s*44px\s*!important;/);
    assert.match(r2, /max-width:\s*44px\s*!important;/);
    assert.match(r2, /&::after\s*\{\s*content:\s*none\s*!important;/);
    assert.match(r2, />\s*svg\s*\{\s*width:\s*var\(--sw-icon-sm,\s*16px\)\s*!important;\s*height:\s*16px\s*!important;/);
    assert.doesNotMatch(r2, /width:\s*18px/);

    // _03：旧 16px 药丸/::after -5px 冲突删除；卡片 padding-bottom 仅一处定义；dead ≤560 meta/card 覆写删除。
    assert.doesNotMatch(mobileCss, /\.sw__history-trigger\s*\{[^}]*border-radius:\s*16px;/);
    assert.doesNotMatch(mobileCss, /\.sw__mobile-fav-btn,\s*\.sw__settings-btn\s*\{[^}]*border-radius:\s*16px;/);
    assert.doesNotMatch(mobileCss, /inset:\s*-5px;/);
    assert.equal((mobileCss.match(/padding-bottom:\s*48px;/g) || []).length, 1, "_03 卡片底部动作行内边距只保留基础卡片一处定义");
    assert.doesNotMatch(mobileCss, /\.sw__mobile-card\s*\{\s*border-radius:\s*14px;/);
    assert.doesNotMatch(mobileCss, /padding:\s*var\(--sw-space-xs,\s*4px\)\s*var\(--sw-space-md,\s*8px\)\s*var\(--sw-space-xs,\s*4px\)\s*10px;/);

    // _12：不再重复行2 尺寸（38px / 44px），桌面白底方形动作钮限定非移动表面。
    const row2MobileIdx = adapterCss.indexOf(".sw__toolbar-row2 {");
    assert.ok(row2MobileIdx > 0, "_12 应保留移动工具栏 row2 隐藏/布局规则");
    const row2MobileBlock = adapterCss.slice(row2MobileIdx, row2MobileIdx + 700);
    assert.ok(!row2MobileBlock.includes("width: 38px"), "_12 row2 块不得再写 38px 覆盖（44px 由 _13 唯一提供）");
    assert.ok(!row2MobileBlock.includes(".sw__history-trigger,"), "_12 row2 块不得再重复行2 按钮尺寸");
    assert.doesNotMatch(adapterCss, /\.sw__mobile-toolbar\s*\{\s*\.sw__search-clear,\s*\.sw__search-filter-btn,\s*\.sw__sort-btn,\s*\.sw__history-trigger/);
    const boxRuleIdx = adapterCss.indexOf("background: var(--sw-color-surface) !important;", adapterCss.indexOf(".sw__card .sw__pin"));
    assert.ok(boxRuleIdx > 0, "_12 桌面动作钮规则应存在");
    const boxLead = adapterCss.slice(Math.max(0, boxRuleIdx - 500), boxRuleIdx);
    assert.ok(boxLead.includes("&:not(.sw__mobile) .sw__card .sw__pin,"), "_12 方形白底动作钮必须限定 :not(.sw__mobile)");
});

test("雷切-14 浏览器：390 第二行 5 个可见按钮外观唯一且 44×44，卡片动作透明 44、桌面不串味", {timeout: 60_000}, async () => {
    const css = sass.compile(path.join(root, "src", "index.scss"), {
        style: "expanded",
        loadPaths: [path.join(root, "src"), path.join(root, "src", "styles")],
    }).css;
    const browser = await chromium.launch({headless: true});
    try {
        const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3});
        const page = await ctx.newPage();
        await page.setContent(mobileFixture(css), {waitUntil: "load"});
        await page.waitForTimeout(120);
        const metrics = await page.evaluate(() => {
            const rect = (el) => {
                const r = el.getBoundingClientRect();
                return {x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom, left: r.left, top: r.top};
            };
            const row2 = document.querySelector(".sw__toolbar-row2");
            const buttons = Array.from(row2.querySelectorAll("button")).map((btn) => {
                const cs = getComputedStyle(btn);
                const svg = btn.querySelector("svg");
                const after = getComputedStyle(btn, "::after");
                return {
                    cls: btn.className,
                    display: cs.display,
                    rect: rect(btn),
                    radius: cs.borderRadius,
                    bg: cs.backgroundColor,
                    borderWidth: cs.borderTopWidth,
                    borderColor: cs.borderTopColor,
                    shadow: cs.boxShadow,
                    color: cs.color,
                    padding: cs.paddingTop,
                    afterContent: after.content,
                    svg: svg ? {w: svg.getBoundingClientRect().width, h: svg.getBoundingClientRect().height} : null,
                };
            });
            const row2Rect = rect(row2);
            const meta = document.querySelector(".sw__mobile-card .sw__meta");
            const metaStyle = getComputedStyle(meta);
            const card = document.querySelector(".sw__mobile-card");
            const cardStyle = getComputedStyle(card);
            const actions = [".sw__copy-btn", ".sw__pin", ".sw__fav-btn", ".sw__close"].map((sel) => {
                const el = card.querySelector(sel);
                const cs = getComputedStyle(el);
                return {
                    sel,
                    rect: rect(el),
                    radius: cs.borderRadius,
                    bg: cs.backgroundColor,
                    borderWidth: cs.borderTopWidth,
                    shadow: cs.boxShadow,
                    color: cs.color,
                    bottom: cs.bottom,
                };
            });
            return {
                row2: {rect: row2Rect, scrollWidth: row2.scrollWidth, clientWidth: row2.clientWidth},
                buttons,
                card: {rect: rect(card), paddingBottom: cardStyle.paddingBottom, borderRadius: cardStyle.borderRadius},
                meta: {rect: rect(meta), padding: `${metaStyle.paddingTop} ${metaStyle.paddingRight} ${metaStyle.paddingBottom} ${metaStyle.paddingLeft}`, display: metaStyle.display},
                actions,
            };
        });

        const visible = metrics.buttons.filter((b) => b.display !== "none");
        const hidden = metrics.buttons.filter((b) => b.display === "none");
        assert.equal(visible.length, 5, "390 第二行应可见历史/日记/文档树/片段/指南 5 个按钮");
        assert.equal(hidden.length, 2, "收藏/设置两个入口在移动对话框应保持隐藏");
        const first = visible[0];
        for (const b of visible) {
            assert.ok(Math.abs(b.rect.w - 44) <= 0.5 && Math.abs(b.rect.h - 44) <= 0.5, `${b.cls} 应为 44×44，实际 ${b.rect.w}×${b.rect.h}`);
            assert.equal(b.radius, "999px", `${b.cls} 圆角应为软胶囊 999px，实际 ${b.radius}`);
            assert.equal(b.bg, first.bg, `${b.cls} 背景应与其它第二行按钮一致`);
            assert.equal(b.borderWidth, "1px", `${b.cls} 应有 1px 细边`);
            assert.equal(b.borderColor, first.borderColor, `${b.cls} 边框色应一致`);
            assert.equal(b.shadow, first.shadow, `${b.cls} 阴影应一致`);
            assert.notEqual(b.shadow, "none", `${b.cls} 应保留微阴影`);
            assert.equal(b.color, first.color, `${b.cls} 图标颜色应一致`);
            assert.equal(b.padding, "0px", `${b.cls} 图标钮内边距应为 0`);
            assert.equal(b.afterContent, "none", `${b.cls} 不应再用旧 ::after 外扩热区`);
            assert.ok(b.svg && Math.round(b.svg.w) === 16 && Math.round(b.svg.h) === 16, `${b.cls} 图标应统一 16×16`);
            assert.ok(b.rect.left >= metrics.row2.rect.left - 0.5 && b.rect.right <= metrics.row2.rect.right + 0.5, `${b.cls} 不得越出第二行`);
        }
        for (let i = 0; i < visible.length; i += 1) {
            for (let j = i + 1; j < visible.length; j += 1) {
                const a = visible[i].rect;
                const b = visible[j].rect;
                assert.ok(a.right <= b.left + 0.5 || b.right <= a.left + 0.5, "第二行按钮 44px 热区不得相交");
            }
        }
        assert.ok(metrics.row2.scrollWidth <= metrics.row2.clientWidth + 1, "390 第二行按钮不得横向溢出");

        assert.equal(metrics.card.paddingBottom, "48px", "移动卡片底部预留 48px 动作行");
        assert.equal(metrics.meta.padding, "4px 8px 4px 8px", "移动卡片 meta 内边距应为单一 4px 8px 定义");
        for (const a of metrics.actions) {
            assert.ok(Math.abs(a.rect.w - 44) <= 0.5 && Math.abs(a.rect.h - 44) <= 0.5, `${a.sel} 应 44×44`);
            assert.equal(a.borderWidth, "0px", `${a.sel} 移动端卡片动作应无边框（不再被 _12 桌面白框覆盖）`);
            assert.equal(a.bg, "rgba(0, 0, 0, 0)", `${a.sel} 移动端卡片动作背景应透明`);
            assert.equal(a.shadow, "none", `${a.sel} 移动端卡片动作不应有桌面阴影`);
            assert.ok(a.rect.left >= metrics.card.rect.left - 0.5 && a.rect.right <= metrics.card.rect.right + 0.5, `${a.sel} 不得越出卡片`);
            assert.ok(a.rect.top >= metrics.meta.rect.bottom - 1, `${a.sel} 应位于 meta 文字区域下方的动作行`);
        }
        for (let i = 0; i < metrics.actions.length; i += 1) {
            for (let j = i + 1; j < metrics.actions.length; j += 1) {
                const a = metrics.actions[i].rect;
                const b = metrics.actions[j].rect;
                assert.ok(a.right <= b.left + 0.5 || b.right <= a.left + 0.5, "四个卡片动作 44px 热区不得相交");
            }
        }
        await ctx.close();

        const desktopCtx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const desktop = await desktopCtx.newPage();
        await desktop.setContent(desktopFixture(css), {waitUntil: "load"});
        await desktop.waitForTimeout(100);
        const d = await desktop.evaluate(() => {
            return [".sw__copy-btn", ".sw__pin", ".sw__fav-btn", ".sw__close"].map((sel) => {
                const cs = getComputedStyle(document.querySelector(sel));
                return {sel, borderWidth: cs.borderTopWidth, borderStyle: cs.borderTopStyle, bg: cs.backgroundColor, radius: cs.borderRadius, shadow: cs.boxShadow};
            });
        });
        for (const a of d) {
            assert.equal(a.borderWidth, "1px", `1440 桌面 ${a.sel} 应保持 1px 细边白底外观`);
            assert.equal(a.borderStyle, "solid");
            assert.equal(a.bg, "rgb(255, 255, 255)");
            // 12.39 1/2/3 视觉打磨：复制钮保持 6px 方角；置顶/收藏/关闭动作改为 999px 圆形
            const expectedRadius = a.sel === ".sw__copy-btn" ? "6px" : "999px";
            assert.equal(a.radius, expectedRadius, `1440 桌面 ${a.sel} 圆角按 12.39 视觉契约应为 ${expectedRadius}`);
            assert.notEqual(a.shadow, "none");
        }
        await desktopCtx.close();
    } finally {
        await browser.close();
    }
});
