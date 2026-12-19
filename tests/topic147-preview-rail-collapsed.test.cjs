"use strict";
// topic#147 雷切-速览：插件页聚焦时右栏折叠为 40px 窄轨，但 _12/_03 的
// .sw__doc-preview-body{display:flex} 与头部按钮规则特异性更高，导致折叠态仍渲染
// 空态 hint 正文，竖排挤在 40px 窄条里（孙堃截图 msg#16939）。
// 静态锁定折叠态覆盖选择器的特异性锚点；浏览器用 Playwright 自带 headless shell
// 断言折叠态 body/find/头部按钮均不渲染、窄轨只剩 40×88 的速览展开入口，展开态不受影响。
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
    throw new Error("Unable to resolve playwright for topic147 preview rail regression");
})();

const root = path.resolve(__dirname, "..");

function fixture(css, collapsed) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{background:#f4f5f9}</style></head>
<body>
<div class="speed-switch sw__body" style="display:flex;flex-direction:column;width:1440px;height:900px">
  <div class="sw__body-main" style="display:flex;flex:1 1 auto;min-height:0">
    <aside class="sw__dock sw__dock--tree" style="width:184px;flex:none"></aside>
    <div class="sw__scroll" style="flex:1 1 auto;min-height:0;overflow:auto;container-type:size">
      <div class="sw__tab-preview sw--with-preview ${collapsed ? "sw--preview-collapsed" : ""}">
        <div class="sw__tab-content" style="grid-column:1">
          <div class="sw__grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div class="sw__card" style="min-height:112px">文档卡片 A</div>
            <div class="sw__card" style="min-height:112px">文档卡片 B</div>
          </div>
        </div>
        <aside class="sw__doc-preview" aria-label="文档速览">
          <div class="sw__doc-preview-header">
            <span class="sw__doc-preview-header-label">文档速览</span>
            <button type="button" class="sw__doc-preview-open" disabled>↗ 打开</button>
            <button type="button" class="sw__doc-preview-pin" aria-pressed="false" aria-disabled="true">固定</button>
            <button type="button" class="sw__doc-preview-find-toggle" aria-expanded="false" disabled>查找</button>
            <button type="button" class="sw__doc-preview-rail-toggle" aria-expanded="${collapsed ? "false" : "true"}" aria-label="${collapsed ? "展开速览" : "折叠速览"}" title="${collapsed ? "展开速览" : "折叠速览"}">
              <svg aria-hidden="true"><use xlink:href="#iconRight"></use></svg><span class="sw__doc-preview-rail-label">${collapsed ? "速览" : ""}</span>
            </button>
          </div>
          <div class="sw__doc-preview-find" hidden></div>
          <div class="sw__doc-preview-body">
            <div class="sw__doc-preview-empty-card">
              <div class="sw__doc-preview-empty-text">当前为插件页面，聚焦文档卡片查看大纲与摘要</div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>
</div>
</body></html>`;
}

test("雷切-速览 静态：折叠态覆盖规则须带 .sw--with-preview 与 .sw__doc-preview 锚点", () => {
    const docTreeCss = readSourceText(path.join(root, "src", "styles", "_13-doc-tree.scss"));
    const collapsedBody = /\.speed-switch \.sw__tab-preview\.sw--with-preview\.sw--preview-collapsed \.sw__doc-preview \.sw__doc-preview-body\s*\{[\s\S]*?display:\s*none\s*!important;/;
    const collapsedFind = /\.speed-switch \.sw__tab-preview\.sw--with-preview\.sw--preview-collapsed \.sw__doc-preview \.sw__doc-preview-find,\s*\.speed-switch \.sw__tab-preview\.sw--with-preview\.sw--preview-collapsed \.sw__doc-preview \.sw__doc-preview-body\s*\{[\s\S]*?display:\s*none\s*!important;/;
    assert.match(docTreeCss, collapsedBody, "折叠态必须隐藏 .sw__doc-preview-body，且选择器特异性高于 _12 的 display:flex 规则");
    assert.match(docTreeCss, collapsedFind, "折叠态必须同时隐藏 .sw__doc-preview-find 与 .sw__doc-preview-body（同样需覆盖高特异性规则）");
    assert.match(docTreeCss, /\.speed-switch \.sw__tab-preview\.sw--with-preview\.sw--preview-collapsed \.sw__doc-preview \.sw__doc-preview-header \.sw__doc-preview-rail-toggle\s*\{[\s\S]*?min-height:\s*88px;/, "折叠态窄轨入口必须覆盖 _03 头部按钮的 28px 药丸样式");
    assert.match(docTreeCss, /\.speed-switch \.sw__tab-preview\.sw--with-preview\.sw--preview-collapsed \.sw__doc-preview \.sw__doc-preview-header\s*\{[\s\S]*?padding:\s*0;/, "折叠态头部必须清零内边距");
});

test("雷切-速览 浏览器：折叠 40px 窄轨只渲染速览入口，展开态正文正常", {timeout: 60_000}, async () => {
    const css = sass.compile(path.join(root, "src", "index.scss"), {
        style: "expanded",
        loadPaths: [path.join(root, "src"), path.join(root, "src", "styles")],
    }).css;
    const browser = await chromium.launch({headless: true});
    try {
        const context = await browser.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: 2});
        const page = await context.newPage();

        await page.setContent(fixture(css, true), {waitUntil: "load"});
        await page.waitForTimeout(80);
        const collapsed = await page.evaluate(() => {
            const info = (selector) => {
                const el = document.querySelector(selector);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                const cs = getComputedStyle(el);
                return {
                    display: cs.display,
                    width: r.width,
                    height: r.height,
                    writingMode: cs.writingMode,
                    paddingTop: parseFloat(cs.paddingTop),
                    paddingLeft: parseFloat(cs.paddingLeft),
                    borderTopWidth: parseFloat(cs.borderTopWidth),
                    minHeight: parseFloat(cs.minHeight),
                    minWidth: parseFloat(cs.minWidth),
                };
            };
            const layout = document.querySelector(".sw__tab-preview");
            const preview = document.querySelector(".sw__doc-preview");
            return {
                layoutCols: getComputedStyle(layout).gridTemplateColumns,
                preview: info(".sw__doc-preview"),
                previewWidth: preview.getBoundingClientRect().width,
                header: info(".sw__doc-preview-header"),
                label: info(".sw__doc-preview-header-label"),
                open: info(".sw__doc-preview-open"),
                pin: info(".sw__doc-preview-pin"),
                findToggle: info(".sw__doc-preview-find-toggle"),
                railToggle: info(".sw__doc-preview-rail-toggle"),
                body: info(".sw__doc-preview-body"),
                find: info(".sw__doc-preview-find"),
                hintVisible: (() => {
                    const hint = document.querySelector(".sw__doc-preview-empty-text");
                    return !!(hint && hint.getClientRects().length > 0 && hint.offsetParent !== null);
                })(),
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth,
            };
        });

        assert.ok(collapsed.previewWidth <= 42, `折叠窄轨宽度应约 40px，实际 ${Math.round(collapsed.previewWidth)}px`);
        assert.ok(collapsed.preview.height <= 100, `折叠窄轨高度应只容纳速览入口（≤100px），实际 ${Math.round(collapsed.preview.height)}px`);
        assert.equal(collapsed.body.display, "none", "折叠态正文容器必须 display:none，不得在窄轨内竖排渲染提示");
        assert.equal(collapsed.body.height, 0, "折叠态正文容器高度必须为 0");
        assert.equal(collapsed.find.display, "none", "折叠态查找条必须隐藏");
        assert.equal(collapsed.hintVisible, false, "折叠态空态 hint 正文不得可见");
        assert.equal(collapsed.label.display, "none", "折叠态头部标题文字应隐藏，只留速览入口");
        assert.equal(collapsed.open.display, "none", "折叠态头部打开按钮应隐藏");
        assert.equal(collapsed.pin.display, "none", "折叠态头部固定按钮应隐藏");
        assert.equal(collapsed.findToggle.display, "none", "折叠态头部查找按钮应隐藏");

        assert.equal(collapsed.header.paddingTop, 0, "折叠态头部 padding-top 必须为 0");
        assert.equal(collapsed.header.paddingLeft, 0, "折叠态头部 padding-left 必须为 0");
        assert.equal(collapsed.railToggle.display, "flex", "折叠态速览入口必须可见");
        assert.ok(collapsed.railToggle.width >= 40 && collapsed.railToggle.width <= 42, `折叠态速览入口宽度应约 40px，实际 ${Math.round(collapsed.railToggle.width)}px`);
        assert.ok(collapsed.railToggle.height >= 88, `折叠态速览入口高度应 ≥88px，实际 ${Math.round(collapsed.railToggle.height)}px`);
        assert.equal(collapsed.railToggle.writingMode, "vertical-rl", "折叠态速览入口文字保持竖排");
        assert.equal(collapsed.railToggle.paddingTop, 10, "折叠态速览入口应覆盖 _03 头部药丸 padding，保持 10px 垂直内边距");
        assert.equal(collapsed.railToggle.borderTopWidth, 0, "折叠态速览入口不应残留 _03 头部按钮的 1px 药丸描边");
        assert.equal(collapsed.scrollWidth, collapsed.innerWidth, "1440 下不得出现横向溢出");

        await page.setContent(fixture(css, false), {waitUntil: "load"});
        await page.evaluate(() => {
            const body = document.querySelector(".sw__doc-preview-body");
            body.innerHTML = '<div class="sw__doc-preview-title">示例文档标题</div><div class="sw__doc-preview-block">这里是文档速览内容，展示选中文档的结构化正文与大纲摘要。</div>';
        });
        await page.waitForTimeout(80);
        const expanded = await page.evaluate(() => {
            const preview = document.querySelector(".sw__doc-preview");
            const body = document.querySelector(".sw__doc-preview-body");
            const label = document.querySelector(".sw__doc-preview-header-label");
            return {
                previewWidth: preview.getBoundingClientRect().width,
                bodyDisplay: getComputedStyle(body).display,
                bodyWidth: body.getBoundingClientRect().width,
                bodyText: body.innerText.trim(),
                labelDisplay: getComputedStyle(label).display,
            };
        });
        assert.ok(expanded.previewWidth >= 280, `展开态右侧速览宽度应 ≥280px，实际 ${Math.round(expanded.previewWidth)}px`);
        assert.equal(expanded.bodyDisplay, "flex", "展开态正文容器必须恢复显示");
        assert.ok(expanded.bodyWidth > 200, `展开态正文宽度应 >200px，实际 ${Math.round(expanded.bodyWidth)}px`);
        assert.match(expanded.bodyText, /示例文档标题/, "展开态正文内容应正常渲染");
        assert.equal(expanded.labelDisplay, "block", "展开态头部标题应显示");
    } finally {
        await browser.close();
    }
});
