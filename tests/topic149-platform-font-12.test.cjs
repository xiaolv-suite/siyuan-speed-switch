"use strict";
// topic#149 雷切发版前小修：真机扫描 4 个 10px 选择器抬到 12px 后的布局回归。
// 覆盖：平台副标题 .sw-platform-header__brand-subtitle、kbd 提示 .sw-platform-kbd（顶栏关闭 Esc + 上下文 Ctrl+K/1-9/Enter/Alt 预览）、
// 片段工坊分类 .sw-studio__catalog-kind、文档速览状态 .sw-platform-status.sw__doc-preview-status。
// 桌面 1440×900 与移动 390×844、浅/深主题：计算字号 12px、单行不换行、不挤出容器/页面、同级不被压叠。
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
    throw new Error("Unable to resolve playwright for topic149 platform font regression");
})();

function compileCss() {
    return sass.compile(path.join(root, "src", "index.scss"), {
        style: "expanded",
        loadPaths: [path.join(root, "src"), path.join(root, "src", "styles")],
    }).css;
}

function switcherChromeHtml() {
    return `<div class="sw-platform-chrome sw-platform-shell" data-platform-surface="switcher">
  <header class="sw-platform-header" aria-label="标签切换器">
    <div class="sw-platform-header__brand">
      <span class="sw-platform-header__brand-mark" aria-hidden="true">驴</span>
      <span class="sw-platform-header__brand-copy">
        <strong class="sw-platform-header__brand-name">小驴雷切</strong>
        <span class="sw-platform-header__brand-subtitle">文档工作上下文平台</span>
      </span>
    </div>
    <nav class="sw-platform-surface-nav" aria-label="平台视图">
      <button type="button" class="sw-platform-surface-nav__item is-active" aria-current="page"><span class="sw-platform-surface-nav__copy"><span class="sw-platform-surface-nav__label">标签切换器</span><span class="sw-platform-surface-nav__hint">Alt+1</span></span></button>
      <button type="button" class="sw-platform-surface-nav__item"><span class="sw-platform-surface-nav__copy"><span class="sw-platform-surface-nav__label">片段工坊</span><span class="sw-platform-surface-nav__hint">Alt+2</span></span></button>
    </nav>
    <div class="sw-platform-header__actions">
      <span class="sw-platform-status" data-state="ready">已就绪</span>
      <button type="button" class="b3-button b3-button--text sw-platform-header__icon-action sw-platform-header__settings" aria-label="设置" title="设置"><svg aria-hidden="true"><use href="#iconSettings"></use></svg></button>
      <span class="sw-platform-header__close-group">
        <span class="sw-platform-header__close-hint" aria-label="Escape to close"><span class="sw-platform-kbd">Esc</span><span class="sw-platform-header__close-hint-label">关闭</span></span>
        <button type="button" class="b3-button b3-button--text sw-platform-header__close" aria-label="关闭" title="关闭"><svg aria-hidden="true"><use href="#iconClose"></use></svg></button>
      </span>
    </div>
  </header>
  <div class="sw-platform-context" role="group" aria-label="工作上下文">
    <span class="sw-platform-context__trail">工作上下文平台</span>
    <span class="sw-platform-context__separator" aria-hidden="true">/</span>
    <strong class="sw-platform-context__object">标签切换器</strong>
    <span class="sw-platform-context__hint">输入关键词、标签或标题快速定位</span>
    <span class="sw-platform-context__kbd-hints">
      <span class="sw-platform-kbd">Ctrl+K</span>
      <span class="sw-platform-kbd">1-9</span>
      <span class="sw-platform-kbd">Enter</span>
      <span class="sw-platform-kbd">Alt 预览</span>
    </span>
  </div>
</div>`;
}

function studioLibraryHtml() {
    return `<div class="sw-studio__library" style="width:320px;max-width:100%;padding:12px;box-sizing:border-box;min-width:0">
  <div class="sw-studio__library-item-wrap">
    <button type="button" class="sw-studio__library-item" aria-pressed="false">
      <span class="sw-studio__catalog-kind">CSS</span>
      <span class="sw-studio__library-item-copy">自适应卡片标题对齐修复片段</span>
    </button>
  </div>
</div>`;
}

function desktopFixture(css, themeClass, kind) {
    const body = kind === "studio"
        ? `<div class="sw-studio sw-platform-surface sw-platform-surface--studio" style="width:100%;height:900px;display:flex;flex-direction:column;overflow:hidden">
  <div class="sw-platform-chrome sw-platform-shell" data-platform-surface="workbench">
    <header class="sw-platform-header" aria-label="片段工坊">
      <div class="sw-platform-header__brand">
        <span class="sw-platform-header__brand-mark" aria-hidden="true">驴</span>
        <span class="sw-platform-header__brand-copy">
          <strong class="sw-platform-header__brand-name">小驴雷切</strong>
          <span class="sw-platform-header__brand-subtitle">文档工作上下文平台</span>
        </span>
      </div>
      <nav class="sw-platform-surface-nav" aria-label="平台视图">
        <button type="button" class="sw-platform-surface-nav__item"><span class="sw-platform-surface-nav__copy"><span class="sw-platform-surface-nav__label">标签切换器</span><span class="sw-platform-surface-nav__hint">Alt+1</span></span></button>
        <button type="button" class="sw-platform-surface-nav__item is-active" aria-current="page"><span class="sw-platform-surface-nav__copy"><span class="sw-platform-surface-nav__label">片段工坊</span><span class="sw-platform-surface-nav__hint">Alt+2</span></span></button>
      </nav>
      <div class="sw-platform-header__actions">
        <span class="sw-platform-status" data-state="ready">已就绪</span>
        <span class="sw-platform-header__close-group">
          <span class="sw-platform-header__close-hint" aria-label="Escape to close"><span class="sw-platform-kbd">Esc</span><span class="sw-platform-header__close-hint-label">关闭</span></span>
          <button type="button" class="b3-button b3-button--text sw-platform-header__close" aria-label="关闭" title="关闭"><svg aria-hidden="true"><use href="#iconClose"></use></svg></button>
        </span>
      </div>
    </header>
  </div>
  ${studioLibraryHtml()}
</div>`
        : `<div class="speed-switch sw__body" style="width:100%;height:900px;display:flex;flex-direction:column;overflow:hidden">
  ${switcherChromeHtml()}
  <div class="sw__unified-section sw--with-preview" style="display:flex;flex-direction:column;min-height:0;flex:1 1 auto">
    <div class="sw__doc-preview">
      <div class="sw__doc-preview-header">
        <span>文档速览</span>
        <span class="sw-platform-status sw__doc-preview-status" data-state="ready" role="status">已就绪</span>
      </div>
    </div>
  </div>
</div>`;
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{overflow:hidden}</style></head>
<body class="${themeClass}">${body}</body></html>`;
}

function mobileFixture(css, themeClass) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{overflow:hidden}</style></head>
<body class="${themeClass}">
<div class="speed-switch sw__mobile sw__body" style="width:100%;height:844px;display:flex;flex-direction:column;overflow:hidden">
  ${switcherChromeHtml()}
  <div class="sw__unified-section sw--with-preview" style="display:flex;flex-direction:column;min-height:0;flex:1 1 auto;padding:12px;box-sizing:border-box;min-width:0;overflow:auto">
    <div class="sw__doc-preview" style="min-width:0">
      <div class="sw__doc-preview-header">
        <span>文档速览</span>
        <span class="sw-platform-status sw__doc-preview-status" data-state="ready" role="status">已就绪</span>
      </div>
    </div>
    <div class="sw-studio sw-platform-surface" style="width:100%;min-width:0;margin-top:12px">
      ${studioLibraryHtml()}
    </div>
  </div>
</div>
</body></html>`;
}

function measureChrome() {
    const rect = (el) => {
        const r = el.getBoundingClientRect();
        return {left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height};
    };
    const visible = (el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0;
    };
    const font = (el) => Number.parseFloat(getComputedStyle(el).fontSize);
    const lineHeight = (el) => {
        const lh = Number.parseFloat(getComputedStyle(el).lineHeight);
        return Number.isFinite(lh) ? lh : font(el) * 1.2;
    };
    const textLines = (el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5).length;
    };
    const describe = (el) => ({
        text: (el.textContent || "").trim().slice(0, 24),
        fs: font(el),
        lh: lineHeight(el),
        ws: getComputedStyle(el).whiteSpace,
        textLines: textLines(el),
        rects: Array.from(el.getClientRects()).filter((r) => r.width > 0 && r.height > 0).length,
        visible: visible(el),
        ...rect(el),
    });
    const header = document.querySelector(".sw-platform-header");
    const context = document.querySelector(".sw-platform-context");
    const brandSub = document.querySelector(".sw-platform-header__brand-subtitle");
    const hints = document.querySelector(".sw-platform-context__kbd-hints");
    const preview = document.querySelector(".sw__doc-preview-header");
    const statuses = Array.from(document.querySelectorAll(".sw-platform-status, .sw__doc-preview-status")).filter(visible);
    const kinds = Array.from(document.querySelectorAll(".sw-studio__catalog-kind")).filter(visible);
    const libraryItems = Array.from(document.querySelectorAll(".sw-studio__library-item")).filter(visible);
    const root = document.querySelector(".sw-platform-surface") || document.querySelector(".speed-switch") || document.documentElement;
    return {
        winW: window.innerWidth,
        docOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        rootOverflow: root.scrollWidth > root.clientWidth + 1,
        header: header ? {overflow: header.scrollWidth > header.clientWidth + 1, ...rect(header)} : null,
        context: context ? {overflow: context.scrollWidth > context.clientWidth + 1, visible: visible(context), ...rect(context)} : null,
        hints: hints ? {overflow: hints.scrollWidth > hints.clientWidth + 1, visible: visible(hints), ...rect(hints)} : null,
        brandSub: brandSub ? describe(brandSub) : null,
        kbdsVisible: Array.from(document.querySelectorAll(".sw-platform-kbd")).filter(visible).map(describe),
        statuses: statuses.map((el) => ({cls: el.className, ...describe(el)})),
        preview: preview ? {overflow: preview.scrollWidth > preview.clientWidth + 1, visible: visible(preview), ...rect(preview)} : null,
        kinds: kinds.map((el) => ({item: rect(el.closest(".sw-studio__library-item")), itemOverflow: (() => { const it = el.closest(".sw-studio__library-item"); return it.scrollWidth > it.clientWidth + 1; })(), ...describe(el)})),
        libraryItems: libraryItems.length,
    };
}

function assertKbd(kbd, label) {
    assert.ok(Math.abs(kbd.fs - 12) < 0.1, `${label}: ${kbd.text} kbd 计算字号应为 12px，实际 ${kbd.fs}px`);
    assert.equal(kbd.ws, "nowrap", `${label}: ${kbd.text} kbd 不得换行`);
    assert.equal(kbd.rects, 1, `${label}: ${kbd.text} kbd 必须单行显示`);
    assert.equal(kbd.textLines, 1, `${label}: ${kbd.text} kbd 文本必须单行不折行`);
    assert.ok(kbd.h <= 24, `${label}: ${kbd.text} kbd 高度 ${kbd.h} 不应被 12px 撑破 20px 上限`);
    assert.ok(kbd.h >= kbd.lh - 0.5, `${label}: ${kbd.text} kbd 高度 ${kbd.h} 不应小于文字行高 ${kbd.lh}`);
}

test("topic#149 雷切真机 10px 选择器→12px：1440×900 切换器/片段工坊（浅/深）不换行不溢出", {timeout: 90_000}, async () => {
    const css = compileCss();
    const browser = await chromium.launch({headless: true});
    try {
        for (const [themeClass, themeName] of [["b3-theme-light", "light"], ["b3-theme-dark body--dark", "dark"]]) {
            const context = await browser.newContext({viewport: {width: 1440, height: 900}});
            const page = await context.newPage();

            // 1) 切换器：副标题 + 5 个 kbd（Esc/Ctrl+K/1-9/Enter/Alt 预览）+ 速览状态
            await page.setContent(desktopFixture(css, themeClass, "switcher"), {waitUntil: "load"});
            await page.waitForTimeout(120);
            const sw = await page.evaluate(measureChrome);
            assert.equal(sw.docOverflow, false, `1440 切换器 ${themeName}: 页面不得横向溢出`);
            assert.ok(sw.header && sw.header.overflow === false, `1440 切换器 ${themeName}: 顶栏不得横向溢出`);
            assert.ok(sw.context && sw.context.visible && sw.context.overflow === false, `1440 切换器 ${themeName}: 上下文栏不得横向溢出`);
            assert.ok(sw.brandSub && sw.brandSub.visible, `1440 切换器 ${themeName}: 副标题应可见`);
            assert.ok(Math.abs(sw.brandSub.fs - 12) < 0.1, `1440 切换器 ${themeName}: 副标题字号应为 12px，实际 ${sw.brandSub.fs}px`);
            assert.equal(sw.brandSub.ws, "nowrap");
            assert.equal(sw.brandSub.rects, 1);
            assert.ok(sw.brandSub.h <= sw.brandSub.lh + 2, `1440 切换器 ${themeName}: 副标题单行高度 ${sw.brandSub.h} 不应超行高 ${sw.brandSub.lh}`);
            assert.ok(sw.brandSub.right <= sw.header.right + 0.5);
            assert.equal(sw.kbdsVisible.length, 5, `1440 切换器 ${themeName}: 应可见 5 个 kbd（Esc + 4 个快捷键）`);
            for (const kbd of sw.kbdsVisible) {
                assertKbd(kbd, `1440 切换器 ${themeName}`);
                assert.ok(kbd.left >= sw.header.left - 0.5 && kbd.right <= sw.header.right + 0.5, `1440 切换器 ${themeName}: ${kbd.text} kbd 必须在顶栏边界内`);
            }
            const hintKbds = sw.kbdsVisible.filter((k) => k.text !== "Esc");
            for (const kbd of hintKbds) {
                assert.ok(kbd.right <= sw.context.right + 0.5, `1440 切换器 ${themeName}: ${kbd.text} kbd 不得超出上下文栏`);
            }
            assert.ok(sw.hints && sw.hints.overflow === false, `1440 切换器 ${themeName}: 快捷键组不得横向溢出`);
            assert.equal(sw.statuses.length, 2, `1440 切换器 ${themeName}: 应可见顶栏状态 + 速览状态`);
            for (const st of sw.statuses) {
                assert.ok(Math.abs(st.fs - 12) < 0.1, `1440 切换器 ${themeName}: 状态 ${st.cls} 字号应为 12px，实际 ${st.fs}px`);
                assert.equal(st.ws, "nowrap", `1440 切换器 ${themeName}: 状态 ${st.cls} 必须 nowrap`);
                assert.equal(st.rects, 1, `1440 切换器 ${themeName}: 状态 ${st.cls} 必须单行`);
                assert.ok(st.right <= (st.cls.includes("sw__doc-preview-status") ? sw.preview.right + 0.5 : sw.header.right + 0.5), `1440 切换器 ${themeName}: 状态 ${st.cls} 不得挤出容器`);
            }
            assert.ok(sw.preview && sw.preview.visible && sw.preview.overflow === false, `1440 切换器 ${themeName}: 速览头不得横向溢出`);

            // 2) 片段工坊：副标题 + Esc kbd + 片段分类 .sw-studio__catalog-kind
            await page.setContent(desktopFixture(css, themeClass, "studio"), {waitUntil: "load"});
            await page.waitForTimeout(120);
            const studio = await page.evaluate(measureChrome);
            assert.equal(studio.docOverflow, false, `1440 工坊 ${themeName}: 页面不得横向溢出`);
            assert.ok(studio.header && studio.header.overflow === false, `1440 工坊 ${themeName}: 顶栏不得横向溢出`);
            assert.ok(studio.brandSub && studio.brandSub.visible && Math.abs(studio.brandSub.fs - 12) < 0.1, `1440 工坊 ${themeName}: 副标题 12px 可见`);
            assert.ok(studio.brandSub.h <= studio.brandSub.lh + 2, `1440 工坊 ${themeName}: 副标题单行不撑高`);
            assert.equal(studio.kbdsVisible.length, 1, `1440 工坊 ${themeName}: 应可见 1 个 Esc kbd`);
            assertKbd(studio.kbdsVisible[0], `1440 工坊 ${themeName}`);
            assert.ok(studio.kbdsVisible[0].right <= studio.header.right + 0.5, `1440 工坊 ${themeName}: Esc kbd 不得超出顶栏`);
            assert.ok(studio.libraryItems >= 1 && studio.kinds.length >= 1, `1440 工坊 ${themeName}: 片段分类应可见`);
            for (const kind of studio.kinds) {
                assert.ok(Math.abs(kind.fs - 12) < 0.1, `1440 工坊 ${themeName}: 片段分类字号应为 12px，实际 ${kind.fs}px`);
                assert.equal(kind.textLines, 1, `1440 工坊 ${themeName}: 片段分类文本必须单行不折行`);
                assert.equal(kind.rects, 1, `1440 工坊 ${themeName}: 片段分类必须单行`);
                assert.ok(kind.h <= kind.lh + 16, `1440 工坊 ${themeName}: 片段分类高度 ${kind.h} 不应被 12px 撑破`);
                assert.ok(kind.left >= kind.item.left - 0.5 && kind.right <= kind.item.right + 0.5, `1440 工坊 ${themeName}: 片段分类必须在条目边界内`);
                assert.equal(kind.itemOverflow, false, `1440 工坊 ${themeName}: 片段条目不得横向溢出`);
            }
            await context.close();
        }
    } finally {
        await browser.close();
    }
});

test("topic#149 雷切真机 10px 选择器→12px：390×844 移动（浅/深）速览状态/片段分类不换行不溢出", {timeout: 90_000}, async () => {
    const css = compileCss();
    const browser = await chromium.launch({headless: true});
    try {
        for (const [themeClass, themeName] of [["b3-theme-light", "light"], ["b3-theme-dark body--dark", "dark"]]) {
            const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3});
            const page = await context.newPage();
            await page.setContent(mobileFixture(css, themeClass), {waitUntil: "load"});
            await page.waitForTimeout(120);
            const m = await page.evaluate(measureChrome);
            assert.equal(m.winW, 390);
            assert.equal(m.docOverflow, false, `390 移动 ${themeName}: 页面不得横向溢出`);
            assert.equal(m.rootOverflow, false, `390 移动 ${themeName}: 根容器不得横向溢出`);
            assert.ok(m.header && m.header.overflow === false, `390 移动 ${themeName}: 顶栏不得横向溢出`);
            // 390 顶栏容器 ≤560px 隐藏副标题、上下文栏由移动适配隐藏，不应出现可见 10px 文本
            if (m.brandSub) {
                assert.ok(m.brandSub.visible === false || Math.abs(m.brandSub.fs - 12) < 0.1, `390 移动 ${themeName}: 副标题若可见必须 12px`);
            }
            for (const kbd of m.kbdsVisible) assertKbd(kbd, `390 移动 ${themeName}`);
            assert.ok(m.preview && m.preview.visible && m.preview.overflow === false, `390 移动 ${themeName}: 速览头不得横向溢出`);
            const previewStatus = m.statuses.find((s) => s.cls.includes("sw__doc-preview-status"));
            assert.ok(previewStatus, `390 移动 ${themeName}: 速览状态应可见`);
            assert.ok(Math.abs(previewStatus.fs - 12) < 0.1, `390 移动 ${themeName}: 速览状态字号应为 12px，实际 ${previewStatus.fs}px`);
            assert.equal(previewStatus.ws, "nowrap", `390 移动 ${themeName}: 速览状态必须 nowrap`);
            assert.equal(previewStatus.rects, 1, `390 移动 ${themeName}: 速览状态必须单行`);
            assert.ok(previewStatus.h <= previewStatus.lh + 12, `390 移动 ${themeName}: 速览状态高度 ${previewStatus.h} 不应被撑成多行`);
            assert.ok(previewStatus.left >= m.preview.left - 0.5 && previewStatus.right <= m.preview.right + 0.5, `390 移动 ${themeName}: 速览状态必须在速览头边界内`);
            for (const kind of m.kinds) {
                assert.ok(Math.abs(kind.fs - 12) < 0.1, `390 移动 ${themeName}: 片段分类字号应为 12px，实际 ${kind.fs}px`);
                assert.equal(kind.textLines, 1, `390 移动 ${themeName}: 片段分类文本必须单行不折行`);
                assert.equal(kind.rects, 1, `390 移动 ${themeName}: 片段分类必须单行`);
                assert.ok(kind.h <= kind.lh + 16, `390 移动 ${themeName}: 片段分类高度 ${kind.h} 不应被撑破`);
                assert.ok(kind.left >= kind.item.left - 0.5 && kind.right <= kind.item.right + 0.5, `390 移动 ${themeName}: 片段分类必须在条目边界内`);
                assert.equal(kind.itemOverflow, false, `390 移动 ${themeName}: 片段条目不得横向溢出`);
            }
            assert.ok(m.libraryItems >= 1, `390 移动 ${themeName}: 片段条目应可见`);
            await context.close();
        }
    } finally {
        await browser.close();
    }
});
