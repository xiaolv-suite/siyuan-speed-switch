"use strict";
// topic#149 雷切 P3（doc#194 遗留）：文档树计数/徽标字面 10px 抬到 12px 后的真实布局回归。
// 覆盖：390×844 移动在切换器弹窗里的文档树 sheet（44px 行高）、桌面 168px 窄停靠栏、1440 常规左栏、
// 折叠 52px 图标 rail；浅/深主题各验一遍，断言计数/徽标计算字号 12px、不换行不溢出、行内可达。
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const sass = require("sass");

const root = path.resolve(__dirname, "..");
const {chromium} = (() => {
    for (const candidate of [
        "@playwright/test",
        path.join(root, "node_modules", "playwright"),
        path.resolve(root, "..", "小驴打卡", "node_modules", "playwright"),
        path.resolve(root, "..", "小驴闪卡", "node_modules", "playwright"),
        path.resolve(root, "..", "小驴管家", "node_modules", "playwright"),
    ]) {
        try {
            return require(candidate);
        } catch {
            /* next */
        }
    }
    throw new Error("Unable to resolve playwright for topic149 doc-tree font regression");
})();

function compileCss() {
    return sass.compile(path.join(root, "src", "index.scss"), {
        style: "expanded",
        loadPaths: [path.join(root, "src"), path.join(root, "src", "styles")],
    }).css;
}

function treeRow({depth = 0, title, count = "", badge = "", selected = false, previewing = false, hasChildren = false}) {
    const twisty = hasChildren
        ? `<button type="button" class="sw__doc-tree-twisty" tabindex="-1" aria-label="展开 ${title}"><svg aria-hidden="true"><use xlink:href="#iconRight"></use></svg></button>`
        : `<span class="sw__doc-tree-twisty sw__doc-tree-twisty--empty" aria-hidden="true"></span>`;
    const meta = (count || badge)
        ? `<span class="sw__doc-tree-meta">${count ? `<span class="sw__doc-tree-count">${count}</span>` : ""}${badge ? `<span class="sw__doc-tree-badge">${badge}</span>` : ""}</span>`
        : `<span class="sw__doc-tree-meta"></span>`;
    return `<div class="sw__doc-tree-row sw__mobile-doc-tree-row${selected ? " is-selected" : ""}${previewing ? " is-previewing" : ""}" role="treeitem" aria-selected="${selected ? "true" : "false"}" style="--sw-doc-tree-depth:${depth}">
        ${twisty}
        <span class="sw__doc-tree-icon"><svg aria-hidden="true"><use xlink:href="#iconFile"></use></svg></span>
        <span class="sw__doc-tree-title" title="${title}">${title}</span>
        ${meta}
    </div>`;
}

function rowsHtml() {
    return [
        treeRow({depth: 0, title: "星港观测站 · 合成样本", hasChildren: true}),
        treeRow({depth: 1, title: "周报撰写通用模板（2026 冬季复盘长标题示例）", count: "12"}),
        treeRow({depth: 1, title: "薄荷星系 · 观测手册", count: "128", selected: true}),
        treeRow({depth: 2, title: "速览中的文档", badge: "速览", previewing: true}),
        treeRow({depth: 1, title: "短标题", count: "3"}),
    ].join("");
}

function mobileDialogFixture(css, themeClass) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}.b3-dialog{position:fixed;inset:0}</style></head>
<body class="${themeClass}">
<div class="b3-dialog">
 <div class="b3-dialog__container sw-mobile-switcher-dialog" style="width:390px;height:844px;display:flex;flex-direction:column;box-sizing:border-box">
  <div class="b3-dialog__body" style="flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden">
   <div class="speed-switch sw__mobile sw__body" style="flex:1 1 auto;min-height:0;display:flex;flex-direction:column">
    <div class="sw__mobile-doc-tree" style="flex:1 1 auto;min-height:0">
     <div class="sw__doc-tree-search"><svg aria-hidden="true"><use xlink:href="#iconSearch"></use></svg><input type="search" class="b3-text-field sw__doc-tree-filter" placeholder="筛选已展开的文档" aria-label="筛选已展开的文档"></div>
     <div class="sw__doc-tree-list" role="tree" aria-label="文档树">${rowsHtml()}</div>
     <div class="sw__doc-tree-status fn__none" role="status"></div>
    </div>
   </div>
  </div>
 </div>
</div></body></html>`;
}

function desktopDockFixture(css, {containerWidth, collapsed = false, themeClass}) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style>
<style>html,body{margin:0;height:100%}.sw-platform-surface{box-sizing:border-box}</style></head>
<body class="${themeClass}">
<div class="sw-platform-surface" style="width:${containerWidth}px;height:800px;display:flex">
 <div class="speed-switch sw__body" style="display:flex;width:100%;height:100%;min-width:0">
  <aside class="sw__dock sw__dock--tree${collapsed ? " sw__dock--collapsed" : ""}" style="display:flex;flex-direction:column">
   <div class="sw__side-mode"><button type="button" class="sw__side-mode-btn">文档树</button><button type="button" class="sw__side-mode-btn">面板</button></div>
   <div class="sw__doc-tree">
    <div class="sw__doc-tree-search"><svg aria-hidden="true"><use xlink:href="#iconSearch"></use></svg><input type="search" class="b3-text-field sw__doc-tree-filter" placeholder="筛选已展开的文档" aria-label="筛选已展开的文档"></div>
    <div class="sw__doc-tree-list" role="tree" aria-label="文档树">${rowsHtml()}</div>
   </div>
   <button type="button" class="sw__doc-tree-rail" aria-label="展开文档树"><svg aria-hidden="true"><use xlink:href="#iconFile"></use></svg><span>文档树</span></button>
  </aside>
  <div class="sw__main" style="flex:1 1 auto;min-width:0"></div>
 </div>
</div></body></html>`;
}

function measureTree() {
    const R = (el) => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const rects = Array.from(el.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
        return {left: b.left, right: b.right, top: b.top, bottom: b.bottom, w: b.width, h: b.height, fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), ws: cs.whiteSpace, display: cs.display, rectCount: rects.length, text: (el.textContent || "").trim().slice(0, 20)};
    };
    const rows = Array.from(document.querySelectorAll(".sw__doc-tree-row")).map((row) => {
        const meta = row.querySelector(".sw__doc-tree-meta");
        return {
            row: R(row), title: R(row.querySelector(".sw__doc-tree-title")), meta: R(meta),
            count: R(row.querySelector(".sw__doc-tree-count")), badge: R(row.querySelector(".sw__doc-tree-badge")),
            rowScrollOverflow: row.scrollWidth > row.clientWidth + 1,
        };
    });
    const list = document.querySelector(".sw__doc-tree-list");
    const dock = document.querySelector(".sw__dock--tree");
    const tree = document.querySelector(".sw__doc-tree");
    const rail = document.querySelector(".sw__doc-tree-rail");
    const root = document.querySelector(".sw-platform-surface") || document.querySelector(".b3-dialog__container");
    return {
        rows, viewport: {w: window.innerWidth, h: window.innerHeight},
        list: list ? {...R(list), scrollOverflow: list.scrollWidth > list.clientWidth + 1} : null,
        dock: dock ? R(dock) : null, tree: tree ? R(tree) : null, rail: rail ? R(rail) : null,
        root: R(root),
        rootScrollOverflow: root ? root.scrollWidth > root.clientWidth + 1 : false,
        docOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
}

function assertTreeTypography(m, label, {requireCount = true, requireBadge = true} = {}) {
    let seenCount = 0;
    let seenBadge = 0;
    for (const item of m.rows) {
        assert.ok(item.row, `${label}: row 必须存在`);
        assert.ok(item.title, `${label}: title 必须存在`);
        assert.equal(item.rowScrollOverflow, false, `${label}: 行不得横向溢出（${item.title.text}）`);
        assert.ok(item.title.left >= item.row.left - 0.5 && item.title.right <= item.row.right + 0.5, `${label}: 标题必须在行边界内`);
        for (const key of ["count", "badge"]) {
            const el = item[key];
            if (!el) continue;
            if (key === "count") seenCount++;
            else seenBadge++;
            assert.ok(Math.abs(el.fs - 12) < 0.1, `${label}: .sw__doc-tree-${key} 计算字号必须为 12px，实际 ${el.fs}px（${el.text}）`);
            assert.equal(el.rectCount, 1, `${label}: .sw__doc-tree-${key} 必须单行不换行（${el.text}）`);
            assert.equal(el.ws, "nowrap", `${label}: .sw__doc-tree-${key} 必须 nowrap`);
            assert.ok(el.h <= el.lh + 2, `${label}: .sw__doc-tree-${key} 高度 ${el.h} 不应超过行高 ${el.lh}（换行/撑高）`);
            assert.ok(el.left >= item.row.left - 0.5 && el.right <= item.row.right + 0.5, `${label}: .sw__doc-tree-${key} 必须在行边界内可达（${el.text}）`);
            assert.ok(item.title.right <= el.left + 1, `${label}: 标题不得压住元信息计数/徽标`);
        }
    }
    if (requireCount) assert.ok(seenCount >= 2, `${label}: 应至少实测 2 个 .sw__doc-tree-count`);
    if (requireBadge) assert.ok(seenBadge >= 1, `${label}: 应至少实测 1 个 .sw__doc-tree-badge`);
    assert.ok(m.list && m.list.scrollOverflow === false, `${label}: 文档树列表不得横向溢出`);
    assert.equal(m.rootScrollOverflow, false, `${label}: 根容器不得横向溢出`);
    assert.equal(m.docOverflow, false, `${label}: 页面不得横向溢出`);
}

test("topic#149 雷切 P3 浏览器：390×844 移动文档树 sheet 计数/徽标 12px 不换行不溢出（浅/深）", {timeout: 90_000}, async () => {
    const css = compileCss();
    const browser = await chromium.launch({headless: true});
    try {
        for (const [themeClass, themeName] of [["b3-theme-light", "light"], ["b3-theme-dark body--dark", "dark"]]) {
            const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3});
            const page = await context.newPage();
            await page.setContent(mobileDialogFixture(css, themeClass), {waitUntil: "load"});
            await page.waitForTimeout(120);
            const m = await page.evaluate(measureTree);
            await context.close();
            assertTreeTypography(m, `390 移动 ${themeName}`);
            for (const item of m.rows) {
                assert.ok(item.row.h >= 44 - 0.5, `390 移动 ${themeName}: 文档树行高应 ≥44px，实际 ${item.row.h}`);
            }
            assert.ok(!m.dock || m.dock.display !== "none", "移动 sheet 模式不渲染桌面 dock");
        }
    } finally {
        await browser.close();
    }
});

test("topic#149 雷切 P3 浏览器：1440/窄停靠栏/折叠 rail 计数/徽标 12px 不撑破桌面布局（浅/深）", {timeout: 90_000}, async () => {
    const css = compileCss();
    const browser = await chromium.launch({headless: true});
    try {
        for (const [themeClass, themeName] of [["b3-theme-light", "light"], ["b3-theme-dark body--dark", "dark"]]) {
            const context = await browser.newContext({viewport: {width: 1440, height: 900}});
            const page = await context.newPage();

            // 1440 常规左栏（12.39 新三栏默认 clamp(200px,17vw,300px) → 244.8px；200–360 可拖拽范围内）
            await page.setViewportSize({width: 1440, height: 900});
            await page.setContent(desktopDockFixture(css, {containerWidth: 1440, collapsed: false, themeClass}), {waitUntil: "load"});
            await page.waitForTimeout(120);
            const wide = await page.evaluate(measureTree);
            assert.ok(wide.dock && Math.abs(wide.dock.w - 244.8) < 1, `1440 ${themeName}: 常规 doc-tree 左栏应按 12.39 默认 17vw≈244.8px，实际 ${wide.dock && wide.dock.w}`);
            assert.ok(wide.dock && wide.dock.w >= 200 - 0.5 && wide.dock.w <= 360 + 0.5, `1440 ${themeName}: 常规 doc-tree 左栏必须在可拖拽 200–360px 范围内`);
            assertTreeTypography(wide, `1440 常规 ${themeName}`);
            for (const item of wide.rows) assert.ok(item.row.h <= 44, `1440 ${themeName}: 文档树行高不应被 12px 撑高超过 44px，实际 ${item.row.h}`);

            // 窄窗口（视口 760 → 17vw=129 被 clamp 到 min 200px）：计数/徽标 12px 仍单行、行内可达、无横向溢出
            await page.setViewportSize({width: 760, height: 900});
            await page.setContent(desktopDockFixture(css, {containerWidth: 760, collapsed: false, themeClass}), {waitUntil: "load"});
            await page.waitForTimeout(120);
            const narrow = await page.evaluate(measureTree);
            assert.ok(narrow.dock && Math.abs(narrow.dock.w - 200) < 1, `窄视口 760 ${themeName}: doc-tree 左栏应被 clamp 到 min 200px，实际 ${narrow.dock && narrow.dock.w}`);
            assertTreeTypography(narrow, `窄视口 200 ${themeName}`);

            // 折叠 rail（44px 图标条，12.39 新布局）：文档树与计数/徽标隐藏，rail 入口完整不溢出
            await page.setViewportSize({width: 1440, height: 900});
            await page.setContent(desktopDockFixture(css, {containerWidth: 1440, collapsed: true, themeClass}), {waitUntil: "load"});
            await page.waitForTimeout(120);
            const collapsed = await page.evaluate(measureTree);
            assert.equal(collapsed.tree.display, "none", `折叠 rail ${themeName}: 文档树必须隐藏`);
            assert.ok(collapsed.rail && collapsed.rail.display === "flex", `折叠 rail ${themeName}: .sw__doc-tree-rail 必须显示`);
            assert.ok(collapsed.rail.w <= 52 + 0.5, `折叠 rail ${themeName}: 入口宽度不应超过折叠轨宽度 52px，实际 ${collapsed.rail.w}`);
            assert.ok(collapsed.rail.h >= 44 - 0.5, `折叠 rail ${themeName}: 入口热区应 ≥44px，实际 ${collapsed.rail.h}`);
            assert.equal(collapsed.rootScrollOverflow, false, `折叠 rail ${themeName}: 根容器不得横向溢出`);
            assert.equal(collapsed.docOverflow, false, `折叠 rail ${themeName}: 页面不得横向溢出`);
            assert.match(collapsed.rail.text, /文档树/);

            await context.close();
        }
    } finally {
        await browser.close();
    }
});
