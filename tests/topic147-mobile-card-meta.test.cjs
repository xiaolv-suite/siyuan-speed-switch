"use strict";
// topic#147 雷切-13：移动卡片 meta 被 padding-right:180px 挤压回归。
// 静态锁定：
//   - _03/_12 不再存在 114px / 180px 的 meta 横向动作槽位；
//   - 移动卡片底部预留 48px 独立动作行（4×44px 热区），meta 全宽。
// 浏览器（Playwright 自带 headless shell，不传 channel/executablePath）：
//   - 390×844 单列 / 双列卡片：meta 可用宽度恢复、标题宽度恢复、动作 44×44 且不压文字；
//   - 1440×900 桌面卡片回归：不串入移动动作行 padding。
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
    throw new Error("Unable to resolve playwright for topic147 mobile card meta regression");
})();

const root = path.resolve(__dirname, "..");

function mobileFixture(css, gridClass) {
    const card = (title) => `
    <div class="sw__card sw__mobile-card">
      <div class="sw__thumb"><div class="sw__thumb-content">预览内容 摘要</div></div>
      <div class="sw__meta">
        <span class="sw__icon"><svg width="12" height="12"><use></use></svg></span>
        <span class="sw__title">${title}</span>
      </div>
      <button type="button" class="sw__copy-btn" aria-label="复制块超链接">L</button>
      <button type="button" class="sw__pin" aria-label="置顶">P</button>
      <button type="button" class="sw__fav-btn" aria-label="收藏">S</button>
      <button type="button" class="sw__close" aria-label="关闭">X</button>
    </div>`;
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{background:#f4f5f9}</style></head>
<body><div class="sw-mobile-switcher-dialog"><div class="speed-switch sw__body sw__mobile" style="width:390px;height:844px;overflow:auto">
  <div class="sw__scroll">
    <div class="sw__grid sw__mobile-grid ${gridClass}">
      ${card("一篇标题非常非常长的思源笔记文档用于验证移动端卡片标题不被右侧动作区挤压")}
      ${card("短标题")}
    </div>
  </div>
</div></div></body></html>`;
}

function desktopFixture(css) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{background:#f4f5f9}</style></head>
<body><div class="speed-switch sw__body" style="width:1440px;height:900px">
  <div class="sw__grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
    <div class="sw__card">
      <div class="sw__thumb"><div class="sw__thumb-content">桌面缩略图</div></div>
      <div class="sw__meta">
        <span class="sw__icon"><svg width="12" height="12"><use></use></svg></span>
        <span class="sw__title">桌面文档标题</span>
      </div>
      <button type="button" class="sw__pin" aria-label="置顶">P</button>
      <button type="button" class="sw__fav-btn" aria-label="收藏">S</button>
      <button type="button" class="sw__close" aria-label="关闭">X</button>
    </div>
  </div>
</div></body></html>`;
}

test("雷切-13 静态：移动卡片 meta 不再预留 114/180px 横向槽位，底部保留 48px 动作行", () => {
    const mobileCss = readSourceText(path.join(root, "src", "styles", "_03-switcher-mobile.scss"));
    const adapterCss = readSourceText(path.join(root, "src", "styles", "_12-r54-surface-adapter.scss"));
    const docTreeCss = readSourceText(path.join(root, "src", "styles", "_13-doc-tree.scss"));

    assert.doesNotMatch(mobileCss, /\b114px\b/, "_03 不得再以 114px 固定右内边距挤占移动卡片 meta");
    assert.doesNotMatch(mobileCss, /padding-right:\s*180px/, "_03 不得再以 180px 固定右内边距挤占移动卡片 meta");
    assert.doesNotMatch(adapterCss, /padding-right:\s*180px\s*!important/, "_12 适配层不得再强制 meta padding-right:180px");
    assert.doesNotMatch(adapterCss, /\.sw-mobile-switcher-dialog \.sw__mobile \.sw__mobile-card \.sw__meta\s*\{/, "_12 的移动卡片 meta 覆写规则应已删除");

    const actionRowReservations = mobileCss.match(/padding-bottom:\s*48px;/g) || [];
    assert.equal(actionRowReservations.length, 1, `48px 动作行内边距只应在基础 .sw__mobile-card 定义一处（双列/自动双列继承），实际 ${actionRowReservations.length} 处`);
    assert.match(mobileCss, /\.sw__mobile-card\s*\{[^}]*padding-bottom:\s*48px;/, "基础 .sw__mobile-card 应预留 48px 底部动作行");

    assert.match(docTreeCss, /\.sw__copy-btn\s*\{\s*bottom:\s*2px\s*!important;/, "移动对话框复制按钮应落在底部动作行内居中");
    assert.ok((docTreeCss.match(/bottom:\s*2px\s*!important;/g) || []).length >= 2, "移动对话框卡片动作（置顶/收藏/关闭 + 复制）应统一 bottom:2px");
    assert.match(docTreeCss, /\.sw__copy-btn\s*\{[\s\S]*?right:\s*134px\s*!important;/, "四个 44px 动作槽位应保持 134/90/46/2 排布");
});

test("雷切-13 浏览器：390 单列/双列标题与 meta 不再被动作区挤断，1440 桌面不串味", {timeout: 60_000}, async () => {
    const css = sass.compile(path.join(root, "src", "index.scss"), {
        style: "expanded",
        loadPaths: [path.join(root, "src"), path.join(root, "src", "styles")],
    }).css;
    const browser = await chromium.launch({headless: true});
    try {
        const mobileContext = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3});
        const mobilePage = await mobileContext.newPage();
        for (const [label, gridClass, minTitleWidth] of [["single", "", 300], ["double", "sw__mobile-grid--double", 120]]) {
            await mobilePage.setContent(mobileFixture(css, gridClass), {waitUntil: "load"});
            await mobilePage.waitForTimeout(100);
            const metrics = await mobilePage.evaluate(() => {
                const cards = Array.from(document.querySelectorAll(".sw__mobile-card"));
                return {
                    cards: cards.map((card) => {
                        const meta = card.querySelector(".sw__meta");
                        const title = card.querySelector(".sw__title");
                        const metaStyle = getComputedStyle(meta);
                        const cr = card.getBoundingClientRect();
                        const mr = meta.getBoundingClientRect();
                        const tr = title.getBoundingClientRect();
                        const actions = [".sw__copy-btn", ".sw__pin", ".sw__fav-btn", ".sw__close"].map((sel) => {
                            const el = card.querySelector(sel);
                            const r = el.getBoundingClientRect();
                            return {sel, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height};
                        });
                        return {
                            card: {left: cr.left, right: cr.right, top: cr.top, bottom: cr.bottom},
                            metaPaddingRight: parseFloat(metaStyle.paddingRight),
                            metaBottom: mr.bottom,
                            titleWidth: tr.width,
                            titleText: title.textContent,
                            actions,
                        };
                    }),
                    scrollWidth: document.documentElement.scrollWidth,
                    innerWidth: window.innerWidth,
                };
            });
            assert.equal(metrics.scrollWidth, metrics.innerWidth, `${label} 390 下不得出现横向溢出`);
            for (const [index, item] of metrics.cards.entries()) {
                assert.ok(item.metaPaddingRight <= 16, `${label}#${index + 1} meta padding-right 应 ≤16px，实际 ${item.metaPaddingRight}px`);
                assert.ok(item.titleWidth >= minTitleWidth, `${label}#${index + 1} 标题可用宽度应 ≥${minTitleWidth}px，实际 ${Math.round(item.titleWidth)}px`);
                for (const hit of item.actions) {
                    assert.ok(hit.width >= 44 && hit.height >= 44, `${label}#${index + 1} ${hit.sel} 命中区应 ≥44×44，实际 ${Math.round(hit.width)}×${Math.round(hit.height)}`);
                    assert.ok(hit.left >= item.card.left - 0.5 && hit.right <= item.card.right + 0.5, `${label}#${index + 1} ${hit.sel} 不得超出卡片左右边界`);
                    assert.ok(hit.bottom <= item.card.bottom + 0.5 && hit.top >= item.card.top - 0.5, `${label}#${index + 1} ${hit.sel} 不得超出卡片上下边界`);
                    assert.ok(hit.top >= item.metaBottom - 1, `${label}#${index + 1} ${hit.sel} 应位于 meta 文字区域下方，不得与标题/meta 同行挤压`);
                }
                for (let i = 0; i < item.actions.length; i += 1) {
                    for (let j = i + 1; j < item.actions.length; j += 1) {
                        const a = item.actions[i];
                        const b = item.actions[j];
                        const overlaps = !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
                        assert.equal(overlaps, false, `${label}#${index + 1} ${a.sel} 与 ${b.sel} 热区不得相交`);
                    }
                }
            }
        }

        const desktopContext = await browser.newContext({viewport: {width: 1440, height: 900}});
        const desktopPage = await desktopContext.newPage();
        await desktopPage.setContent(desktopFixture(css), {waitUntil: "load"});
        await desktopPage.waitForTimeout(100);
        const desktop = await desktopPage.evaluate(() => {
            const card = document.querySelector(".sw__card");
            const meta = card.querySelector(".sw__meta");
            const cs = getComputedStyle(card);
            return {
                cardPaddingBottom: parseFloat(cs.paddingBottom),
                metaPaddingRight: parseFloat(getComputedStyle(meta).paddingRight),
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth,
            };
        });
        assert.equal(desktop.cardPaddingBottom, 0, "1440 桌面卡片不得串入移动底部动作行 padding");
        assert.ok(desktop.metaPaddingRight < 40, `1440 桌面卡片 meta 默认右内边距不应被移动规则改写，实际 ${desktop.metaPaddingRight}px`);
        assert.equal(desktop.scrollWidth, desktop.innerWidth, "1440 桌面不得出现横向溢出");
    } finally {
        await browser.close();
    }
});
