"use strict";
// topic#83 P1：雷切 390 搜索文字与预览卡「链接」按钮重叠回归。
// 用编译后的真实 index.scss + 系统 Chrome，断言搜索输入可用宽度、复制按钮
// 不再覆盖缩略图内容、meta 为四个动作预留独立槽位、无横向溢出。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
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
    throw new Error("Unable to resolve playwright for topic83 mobile overlap regression");
})();

const root = path.resolve(__dirname, "..");

function systemChrome() {
    return [
        process.env.CHROME_PATH,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe") : "",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
    ].filter(Boolean).find((candidate) => fs.existsSync(candidate));
}

function fixture(css) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{padding:0;background:#f4f5f9}</style></head>
<body><div class="sw-mobile-switcher-dialog"><div class="speed-switch sw__body sw__mobile" style="width:390px;height:844px">
  <div class="sw__toolbar sw__mobile-toolbar">
    <div class="sw__search-wrap">
      <svg class="sw__search-icon" width="14" height="14"><use></use></svg>
      <input class="b3-text-field sw__search" placeholder="搜索页签/文档…" />
      <button type="button" class="sw__search-clear fn__none">✕</button>
      <button type="button" class="sw__search-filter-btn">⚙</button>
    </div>
    <button type="button" class="b3-button sw__sort-btn">排序</button>
    <button type="button" class="b3-button sw__mobile-close-btn">✕</button>
  </div>
  <div class="sw__scroll">
    <div class="sw__mobile-card sw__card">
      <div class="sw__thumb" style="height:80px"><div class="sw__thumb-content">深度工作是一种在无干扰状态下专注开展职业活动的能力，这种专注能把个人认知能力推向极致。</div></div>
      <div class="sw__meta"><span class="sw__title">全新的开始</span></div>
      <button type="button" class="sw__copy-btn" aria-label="复制块超链接">🔗</button>
      <button type="button" class="sw__pin" aria-label="置顶">📌</button>
      <button type="button" class="sw__fav-btn" aria-label="收藏">★</button>
      <button type="button" class="sw__close" aria-label="关闭">✕</button>
    </div>
  </div>
</div></div></body></html>`;
}

test("雷切 390 搜索框文字不被按钮挤压、预览复制按钮不压摘要", {timeout: 60_000}, async (t) => {
    const chrome = systemChrome();
    if (!chrome) {
        t.skip("本机未安装系统 Chrome，跳过真实计算回归");
        return;
    }
    const css = sass.compile(path.join(root, "src", "index.scss"), {
        style: "expanded",
        loadPaths: [path.join(root, "src"), path.join(root, "src", "styles")],
    }).css;
    const browser = await chromium.launch({channel: "chrome", headless: true});
    try {
        const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
        const page = await context.newPage();
        await page.setContent(fixture(css), {waitUntil: "load"});
        await page.waitForTimeout(120);
        const metrics = await page.evaluate(() => {
            const input = document.querySelector(".sw__search");
            const wrap = document.querySelector(".sw__search-wrap");
            const style = getComputedStyle(input);
            const thumb = document.querySelector(".sw__thumb");
            const copy = document.querySelector(".sw__copy-btn");
            const meta = document.querySelector(".sw__meta");
            const ir = input.getBoundingClientRect();
            const tr = thumb.getBoundingClientRect();
            const cr = copy.getBoundingClientRect();
            const mr = meta.getBoundingClientRect();
            const hitRects = [".sw__copy-btn", ".sw__pin", ".sw__fav-btn", ".sw__close"].map((selector) => {
                const el = document.querySelector(selector);
                const rect = el.getBoundingClientRect();
                const after = getComputedStyle(el, "::after");
                const top = parseFloat(after.top) || 0;
                const right = parseFloat(after.right) || 0;
                const bottom = parseFloat(after.bottom) || 0;
                const left = parseFloat(after.left) || 0;
                return {
                    selector,
                    width: Math.round(rect.width - left - right),
                    height: Math.round(rect.height - top - bottom),
                    left: rect.left + left,
                    right: rect.right - right,
                    top: rect.top + top,
                    bottom: rect.bottom - bottom,
                };
            });
            return {
                inputWidth: Math.round(ir.width),
                contentWidth: Math.round(ir.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)),
                wrapWidth: Math.round(wrap.getBoundingClientRect().width),
                copyOpacity: getComputedStyle(copy).opacity,
                copyPointer: getComputedStyle(copy).pointerEvents,
                copyInsideThumb: cr.top < tr.bottom - 1 && cr.bottom > tr.top + 1,
                copyInMetaRow: cr.top >= tr.bottom - 1,
                metaPaddingRight: Math.round(parseFloat(getComputedStyle(meta).paddingRight)),
                metaRight: Math.round(mr.right),
                copyRight: Math.round(cr.right),
                hitRects,
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth,
            };
        });

        assert.ok(metrics.contentWidth >= 200, `搜索输入可用文字宽度应 ≥200px，实际 ${metrics.contentWidth}px`);
        assert.ok(Number(metrics.copyOpacity) >= 0.8, `复制块超链接按钮在手机端应常显，实际 opacity=${metrics.copyOpacity}`);
        assert.equal(metrics.copyPointer, "auto", "复制块超链接按钮必须可点击");
        assert.equal(metrics.copyInsideThumb, false, "复制按钮不得覆盖缩略图摘要文字");
        assert.equal(metrics.copyInMetaRow, true, "复制按钮应落在缩略图下方的 meta 动作行");
        assert.ok(metrics.metaPaddingRight >= 140, `meta 需为四个动作预留右侧槽位，实际 ${metrics.metaPaddingRight}px`);
        assert.ok(metrics.copyRight <= metrics.metaRight, "复制按钮不得超出卡片右边界");
        assert.equal(metrics.scrollWidth, metrics.innerWidth, "390 下不得出现横向溢出");

        assert.equal(metrics.hitRects.length, 4, "必须测量复制/置顶/收藏/关闭四个动作热区");
        for (const hit of metrics.hitRects) {
            assert.ok(hit.width >= 44 && hit.height >= 44, `${hit.selector} 命中区应 ≥44×44，实际 ${hit.width}×${hit.height}`);
        }
        for (let i = 0; i < metrics.hitRects.length; i += 1) {
            for (let j = i + 1; j < metrics.hitRects.length; j += 1) {
                const a = metrics.hitRects[i];
                const b = metrics.hitRects[j];
                const overlaps = !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
                assert.equal(overlaps, false, `${a.selector} 与 ${b.selector} 的 44px 热区不得相交`);
            }
        }

        const source = readSourceText(path.join(root, "src", "styles", "_12-r54-surface-adapter.scss"));
        assert.match(source, /\.sw-mobile-switcher-dialog \.sw__mobile > \.sw-platform-chrome \.sw-platform-header__close \{[\s\S]*?color: var\(--sw-color-text-muted\)/, "手机端关闭按钮必须使用中性色");
    } finally {
        await browser.close();
    }
});
