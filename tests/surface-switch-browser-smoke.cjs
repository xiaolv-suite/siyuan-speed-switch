// 面板互切 CDP 复现（T-7015 后续诊断）：全屏切换器/工作台 → 打开片段实验室。
// 真实 src/index.ts bundle（siyuan 走高保真桩）以 <script src> 加载，驱动面板互切。
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {createRequire} = require("node:module");
require("./ts-register.cjs");
const assert = require("node:assert/strict");
const esbuild = createRequire(require.resolve("esbuild-loader"))("esbuild");
const {withBrowser} = require("./support/browser.cjs");

const repo = process.cwd();
const artifactDir = path.join(repo, ".tmp", "surface-switch");
fs.mkdirSync(artifactDir, {recursive: true});
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const bundle = esbuild.buildSync({
    stdin: {contents: 'import * as mod from "./index.ts";\nglobalThis.__SpeedSwitch = mod.default ?? mod;',
        resolveDir: path.join(repo, "src"), loader: "ts"},
    bundle: true, format: "iife", platform: "browser", write: false,
    // 与 webpack 生产构建一致注入日志闸：冒烟直编 TS 不经过 DefinePlugin，
    // 缺失时任何 logger.warn 都会在页面里抛 ReferenceError 把 boot 打挂。
    define: {__LOG_ENABLED__: "false"},
    alias: {siyuan: path.join(repo, "tests", "fixtures", "siyuan-stub.ts")},
    loader: {".scss": "empty", ".svg": "empty"},
}).outputFiles[0].text;
fs.writeFileSync(path.join(artifactDir, "bundle.js"), bundle);

const i18nJson = fs.readFileSync(path.join(repo, "src", "i18n", "zh-CN.json"), "utf8");
const pageHtml = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="./index.css">
<!-- SiYuan 宿主全屏与弹窗标准尺寸契约（彻底杜绝外层 margin/尺寸溢出导致的整页横向滚动条） -->
<style>
html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    box-sizing: border-box;
}
.b3-dialog {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    overflow: hidden;
    box-sizing: border-box;
}
.b3-dialog__container {
    pointer-events: auto;
    max-width: 100vw;
    max-height: 100vh;
    box-sizing: border-box;
}
.b3-dialog__content, .b3-dialog__body {
    height: 100%;
    min-height: 0;
    box-sizing: border-box;
}
</style></head><body>
<svg aria-hidden="true" style="display:none">
  <symbol id="iconClose" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" fill="none"/></symbol>
  <symbol id="iconSettings" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2" fill="none"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" stroke-width="2" fill="none"/></symbol>
  <symbol id="iconHelp" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" fill="none"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="17" x2="12.01" y2="17" stroke="currentColor" stroke-width="3"/></symbol>
  <symbol id="iconUp" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7" stroke="currentColor" stroke-width="2" fill="none"/></symbol>
</svg>
<script>window.__stubI18n = ${i18nJson};</script>
<script>window.__bootLog = [];</script>
<script>window.__fetchCalls = [];</script>
<!-- LQ2: 本夹具不提供 lv-kit-compass chunk；预置协议桩，避免 chunk 加载失败提示顶替迁移提示。 -->
<script>window.__LV_KIT_CHUNK_INSTANCES__ = {"lv-kit-compass": {protocol: 210, wireExternalModalHarmonizer: () => () => {}}};</script>
<script src="./bundle.js"></script>
<script>
(async () => {
    try {
        window.siyuan = {zIndex: 90, config: {snippet: {}, lang: "zh_CN"}};
        window.fetch = async (url, opts) => {
            const u = String(url);
            let bodyObj = null;
            try { bodyObj = opts?.body ? JSON.parse(opts.body) : null; } catch(_) {}
            window.__fetchCalls.push({url: u, body: bodyObj, rawBody: opts?.body});
            const ok = (body) => new Response(JSON.stringify(body), {status: 200, headers: {"Content-Type": "application/json"}});
            if (u.includes("/api/snippet/")) return ok({snippets: [], css: [], js: []});
            if (u.includes("/api/notebook/")) return ok({notebooks: [{id: "20261122120000-nb1", name: "默认笔记本"}]});
            if (u.includes("/api/outline/getDocOutline")) {
                return ok({code: 0, msg: "", data: [
                    {id: "20261122120000-h1", content: "第一章 核心导学大纲", subType: "h1", depth: 1},
                    {id: "20261122120000-h2", content: "第二章 进阶解题大纲", subType: "h1", depth: 1}
                ]});
            }
            if (u.includes("/api/filetree/getDoc")) {
                return ok({code: 0, msg: "", data: {
                    content: "<p data-node-id='20261122120000-p1'>这是文档正文内容，重点包含核心导学和复盘总结。</p>"
                }});
            }
            if (u.includes("/api/tag/getTag")) {
                return ok({code: 0, msg: "", data: [
                    {label: "重点标签", count: 3, id: "20261122120000-tag1", rootId: "20261122120000-doc1"},
                    {label: "学习复盘", count: 7, id: "20261122120000-tag2", rootId: "20261122120000-doc1"}
                ]});
            }
            if (u.includes("/api/query/sql")) {
                const stmt = String(bodyObj?.stmt || "");
                if (stmt.includes("subtype='t'") || stmt.includes("type='i'")) {
                    return ok({code: 0, msg: "", data: [
                        {id: "20261122120000-t1", root_id: "20261122120000-doc1", content: "今日重要待办事项", markdown: "* [ ] 今日重要待办事项", type: "i", subtype: "t", updated: "20261122120000"}
                    ]});
                }
                return ok({code: 0, msg: "", data: [
                    {id: "20261122120000-b1", root_id: "20261122120000-doc1", content: "这是正文块搜索命中的关键内容", type: "p", sub_type: "", updated: "20261122120000"}
                ]});
            }
            if (u.includes("/api/filetree/searchDocs") || u.includes("/api/search/fullTextSearch")) {
                return ok({code: 0, msg: "", data: [
                    {id: "20261122120000-doc1", rootID: "20261122120000-doc1", title: "测试大纲文档", hPath: "/测试/大纲"}
                ]});
            }
            return ok({code: 0, msg: "", data: null});
        };
        if (typeof window.__SpeedSwitch !== "function") throw new Error("bundle did not define the plugin class");
        const plugin = new window.__SpeedSwitch();
        await plugin.onload();
        plugin.getActiveTab = () => ({id: "20261122120000-doc1", rootId: "20261122120000-doc1", title: "测试大纲文档"});
        plugin.rootIdOf = () => "20261122120000-doc1";
        plugin.titleOf = () => "测试大纲文档";
        plugin.onLayoutReady();
        window.__plugin = plugin;
        window.__bootState = "booted";
    } catch (e) {
        window.__bootState = "boot-failed: " + (e && e.message);
    }
})();
</script></body></html>`;
try {
    const sass = require("sass");
    const compiledCss = sass.compile(path.join(repo, "src", "index.scss")).css;
    fs.writeFileSync(path.join(artifactDir, "index.css"), compiledCss);
} catch (_) {
    fs.copyFileSync(path.join(repo, "dist", "index.css"), path.join(artifactDir, "index.css"));
}
fs.writeFileSync(path.join(artifactDir, "page.html"), pageHtml);

async function main() {
    await withBrowser({
        suiteName: "surface-switch",
        profileName: "profile",
        timeoutMs: 60000,
        extraArgs: ["--allow-file-access-from-files"],
    }, async ({port, profileDir, setLastAction}) => {
        let socket;
        try {
            setLastAction("connecting-cdp");
            const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
            socket = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
            await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, {once: true}); socket.addEventListener("error", reject, {once: true}); });
            let seq = 0;
            const pending = new Map();
            socket.addEventListener("message", (event) => {
                const msg = JSON.parse(String(event.data));
                if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
            });
            const send = (method, params = {}) => new Promise((resolve, reject) => {
                const id = ++seq;
                const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
                pending.set(id, (msg) => { clearTimeout(timer); msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result); });
                socket.send(JSON.stringify({id, method, params}));
            });
        const evalJs = async (expression) => {
            const r = await send("Runtime.evaluate", {expression, awaitPromise: true, returnByValue: true});
            if (r.exceptionDetails) throw new Error("PAGE ERROR: " + JSON.stringify(r.exceptionDetails).slice(0, 600));
            return r.result.value;
        };
        const captureHeader = async (name) => {
            const shot = await send("Page.captureScreenshot", {format: "png"});
            fs.writeFileSync(path.join(artifactDir, name), Buffer.from(shot.data, "base64"));
        };
        await send("Page.enable");
        await send("Emulation.setDeviceMetricsOverride", {width: 1366, height: 768, deviceScaleFactor: 1, mobile: false});
        await send("Page.navigate", {url: "file:///" + path.join(artifactDir, "page.html").replace(/\\/g, "/")});
        for (let i = 0; i < 40; i += 1) {
            await delay(150);
            const state = await evalJs("window.__bootState || 'loading'");
            if (state !== "loading") { console.log("boot:", state); break; }
        }
        const snapshot = () => evalJs(`(() => {
            const dialogs = [...document.querySelectorAll(".b3-dialog")].map((d) => ({
                studio: !!d.querySelector(".sw-snippet-studio-host"),
                studioMounted: !!d.querySelector(".sw-studio"),
                surface: d.querySelector("[data-sw-surface]")?.dataset.swSurface || null,
                z: Number(d.style.zIndex || 0),
                containerSize: (() => { const r = d.querySelector(".b3-dialog__container").getBoundingClientRect(); return Math.round(r.width) + "x" + Math.round(r.height); })(),
                connected: d.isConnected,
            }));
            return JSON.stringify({dialogs});
        })()`);
        const assertDialogs = async (label, expect) => {
            const snap = JSON.parse(await snapshot());
            const dialogs = snap.dialogs.filter((d) => d.connected);
            for (const rule of expect) {
                const hit = dialogs.find((d) => d.surface === rule.surface);
                assert.ok(hit, `${label}: ${rule.surface} dialog must exist`);
                if (rule.studioMounted !== undefined) {
                    assert.equal(hit.studioMounted, rule.studioMounted, `${label}: ${rule.surface} studio mount state`);
                }
                if (rule.fullscreen) {
                    assert.ok(hit.containerSize.startsWith("1366x"), `${label}: ${rule.surface} must fill viewport, got ${hit.containerSize}`);
                }
                if (rule.zAbove) {
                    const others = dialogs.filter((d) => d !== hit);
                    assert.ok(others.every((d) => hit.z > d.z), `${label}: ${rule.surface} z ${hit.z} must be above ${JSON.stringify(others.map((d) => d.z))}`);
                }
            }
            // SurfaceNav 诚实性：「片段实验室」只能是 BUTTON 或不存在；当前表面的
            // aria-current span 合法（studio 自身 chrome），无 aria-current 的
            // 非 button 项 = 灰字假入口（用户实测形态），必须为零。
            const fakeNav = await evalJs(`[...document.querySelectorAll('.sw-platform-surface-nav__item')].filter((x) => x.dataset.surface === 'studio' && x.tagName !== 'BUTTON' && !x.hasAttribute('aria-current')).length`);
            assert.equal(fakeNav, 0, `${label}: studio nav entry must never render as a non-button (fake entry)`);
            console.log(`${label}: OK`);
        };
        await evalJs(`window.__plugin.showSwitcher()`);
        await delay(250);
        // case A：全屏切换器 + 真实点击工具栏 studio 按钮（与用户操作一致）
        await evalJs(`document.querySelector('.sw__snippet-studio-btn').click()`);
        await delay(600);
        await assertDialogs("case A (fullscreen switcher, real click)", [
            {surface: "studio", studioMounted: true, fullscreen: true, zAbove: true},
        ]);
        // case B：studio=adaptive 从全屏切换器进（T-6986 非全屏分支）
        await evalJs(`window.__plugin.snippetStudioDialog && window.__plugin.snippetStudioDialog.destroy(); window.__plugin.updateSettings({studioSizeMode: 'adaptive'}); window.__plugin.showSwitcher();`);
        await delay(250);
        await evalJs(`document.querySelector('.sw__snippet-studio-btn').click()`);
        await delay(600);
        await assertDialogs("case B (studio adaptive, real click)", [
            {surface: "studio", studioMounted: true},
        ]);
        await evalJs(`window.__plugin.snippetStudioDialog && window.__plugin.snippetStudioDialog.destroy(); window.__plugin.updateSettings({studioSizeMode: 'fullscreen'}); window.__plugin.showSwitcher();`);
        await delay(250);
        // case C：全屏切换器 → SurfaceNav 点「片段实验室」（真实按钮）& 旧 workbench 入口平滑迁移不抛错
        await evalJs(`window.__plugin.openPlatformSurface("workbench");`);
        await delay(150);
        assert.equal(await evalJs("Boolean(document.querySelector('.sw-platform-dialog--workbench'))"), false,
            "legacy workbench surface must not open a workbench dialog");
        assert.equal(await evalJs("document.body.innerText.includes('小驴罗盘')"), true,
            "legacy workbench entry must show migration capsule notice");
        await evalJs(`document.querySelectorAll('.lv-capsule-host, .lv-notice-root, [class*="lv-notice"], [class*="lv-capsule"]').forEach(el => el.remove());`);
        await evalJs(`window.__plugin.showSwitcher();`);
        await delay(300);
        const navClicked = await evalJs(`(() => { const b = [...document.querySelectorAll('.sw-platform-surface-nav__item')].find((x) => x.dataset.surface === 'studio' && x.tagName === 'BUTTON'); if (b) b.click(); return !!b; })()`);
        assert.equal(navClicked, true, "case C: switcher surface-nav must render studio as a real button");
        await delay(600);
        await assertDialogs("case C (fullscreen switcher, surface-nav click)", [
            {surface: "studio", studioMounted: true, fullscreen: true, zAbove: true},
        ]);

        const readHeaderGeometry = async () => JSON.parse(await evalJs(`(() => {
            const headers = [...document.querySelectorAll('.sw-platform-header')]
                .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
            console.log("ALL HEADERS:", JSON.stringify(headers.map((h, i) => ({
                i, parent: h.parentElement.className,
                rect: h.getBoundingClientRect(),
                surface: h.closest('[data-sw-surface]')?.dataset?.swSurface || h.closest('[data-platform-surface]')?.dataset?.platformSurface
            }))));
            const header = headers.at(-1);
            if (!header) return null;
            const rect = (selector) => {
                const el = selector === '.sw-platform-header' ? header : header.querySelector(selector);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                const style = window.getComputedStyle(el);
                const pl = parseFloat(style.paddingLeft) || 0;
                const pr = parseFloat(style.paddingRight) || 0;
                return {
                    left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height,
                    contentLeft: r.left + pl, contentRight: r.right - pr,
                };
            };
            return JSON.stringify({
                allHeaders: headers.map((h, i) => ({
                    i, parent: h.parentElement.className,
                    rect: h.getBoundingClientRect(),
                    surface: h.closest('[data-sw-surface]')?.dataset?.swSurface || h.closest('[data-platform-surface]')?.dataset?.platformSurface
                })),
                header: rect('.sw-platform-header'),
                brand: rect('.sw-platform-header__brand'),
                nav: rect('.sw-platform-surface-nav'),
                actions: rect('.sw-platform-header__actions'),
                settings: rect('.sw-platform-header__settings'),
                close: rect('.sw-platform-header__close'),
                items: [...header.querySelectorAll('.sw-platform-surface-nav__item')].map((el) => {
                    const r = el.getBoundingClientRect();
                    return {surface: el.dataset.surface, tag: el.tagName, width: r.width, height: r.height};
                }),
            });
        })()`));
        const desktopGeometry = await readHeaderGeometry();
        console.log("DEBUG desktopGeometry:", JSON.stringify(desktopGeometry));
        assert.ok(desktopGeometry?.close, "R5 header: close button is present in the active surface");
        assert.ok(desktopGeometry.actions.right <= desktopGeometry.header.right - 12,
            `R5 desktop: action group is anchored to the right edge (${JSON.stringify(desktopGeometry)})`);
        const physicalHeaderCenter = (desktopGeometry.header.left + desktopGeometry.header.right) / 2;
        assert.ok(Math.abs((desktopGeometry.nav.left + desktopGeometry.nav.right) / 2 - physicalHeaderCenter) < 4,
            `R5 desktop: surface navigation is physically centered (${JSON.stringify(desktopGeometry)})`);
        assert.ok(desktopGeometry.items.every((item) => item.width >= 100 && item.height >= 48),
            `R5 desktop: every surface entry has a stable hit target (${JSON.stringify(desktopGeometry.items)})`);

        // Blocker 1: 确保导航胶囊与两侧 brand 及 actions/status 严格不相交/不重叠
        assert.ok(desktopGeometry.nav.right < desktopGeometry.actions.left,
            `20261122-01: surface nav right (${desktopGeometry.nav.right}) must not overlap actions left (${desktopGeometry.actions.left})`);
        assert.ok(desktopGeometry.nav.left > desktopGeometry.brand.right,
            `20261122-01: surface nav left (${desktopGeometry.nav.left}) must not overlap brand right (${desktopGeometry.brand.right})`);

        // Blocker 3a: 每一个导航按钮内的文字，矩形中心必须与按钮自身矩形中心高度对齐（误差 < 1px）
        const labelCentering = JSON.parse(await evalJs(`(() => {
            const header = document.querySelector('.sw-platform-header');
            const items = [...header.querySelectorAll('.sw-platform-surface-nav__item')];
            return JSON.stringify(items.map((btn) => {
                const label = btn.querySelector('.sw-platform-surface-nav__label');
                const br = btn.getBoundingClientRect();
                const lr = label.getBoundingClientRect();
                const btnCenter = br.left + br.width / 2;
                const labelCenter = lr.left + lr.width / 2;
                return {
                    surface: btn.dataset.surface,
                    btnWidth: br.width,
                    diff: Math.abs(btnCenter - labelCenter)
                };
            }));
        })()`));
        for (const item of labelCentering) {
            assert.ok(item.diff < 1.0,
                `20261122-01: text of '${item.surface}' must be physically centered within its button (diff: ${item.diff}px)`);
        }

        // Blocker 3b: 关闭按钮形态（圆角胶囊）、可访问名称、键盘 Tab 聚焦与 Enter/Space 激活
        const closeAffordance = JSON.parse(await evalJs(`(() => {
            const closeBtn = document.querySelector('.sw-platform-header__close');
            const aria = closeBtn?.getAttribute('aria-label') || '';
            const style = closeBtn ? window.getComputedStyle(closeBtn) : null;
            return JSON.stringify({
                exists: !!closeBtn,
                isButton: closeBtn?.tagName === 'BUTTON',
                ariaLabel: aria,
                borderRadius: style?.borderRadius,
                color: style?.color,
            });
        })()`));
        assert.ok(closeAffordance.exists, "Close button must exist");
        assert.ok(closeAffordance.isButton, "Close button must be a native BUTTON element");
        assert.ok(closeAffordance.ariaLabel.length > 0, "Close button must have accessible aria-label");
        assert.ok(closeAffordance.borderRadius.includes("999px"), "Close button must be circular pill shape");

        await evalJs(`(() => {
            const activeHeader = [...document.querySelectorAll('.sw-platform-header')].filter(el => el.getBoundingClientRect().width > 0).at(-1);
            const prev = activeHeader.querySelector('.sw-platform-header__help') || activeHeader.querySelector('.sw-platform-header__settings');
            prev?.focus();
        })()`);
        await delay(100);
        await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: "Tab", windowsVirtualKeyCode: 9});
        await send("Input.dispatchKeyEvent", {type: "keyUp", key: "Tab", windowsVirtualKeyCode: 9});
        await delay(120);

        const closeFocusState = JSON.parse(await evalJs(`(() => {
            const activeHeader = [...document.querySelectorAll('.sw-platform-header')].filter(el => el.getBoundingClientRect().width > 0).at(-1);
            const closeBtn = activeHeader.querySelector('.sw-platform-header__close');
            const style = window.getComputedStyle(closeBtn);
            return JSON.stringify({
                isFocused: document.activeElement === closeBtn,
                activeTag: document.activeElement ? document.activeElement.className : null,
                outline: style.outline,
                outlineColor: style.outlineColor,
                boxShadow: style.boxShadow,
            });
        })()`));
        console.log("DEBUG closeFocusState:", JSON.stringify(closeFocusState));
        assert.equal(closeFocusState.isFocused, true,
            "Close button must receive DOM focus via real keyboard Tab navigation from previous item");
        assert.ok(closeFocusState.outline.includes("rgb") || closeFocusState.boxShadow.includes("rgb"),
            "Close button must have prominent focus-visible outline or box-shadow ring in keyboard focused state");

        // 真实键盘 Space (32) 触发产品关闭，断言活动表面弹窗真实销毁
        await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: " ", code: "Space", text: " ", windowsVirtualKeyCode: 32});
        await send("Input.dispatchKeyEvent", {type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32});
        await delay(200);
        assert.equal(await evalJs("Boolean(document.querySelector('.sw-platform-dialog--studio'))"), false,
            "Pressing real keyboard Space (key 32) on focused close button must trigger actual surface dialog destruction");

        // 重新打开切换器表面并聚焦关闭按钮，发送真实键盘 Enter (13) 断言产品真实关闭
        await evalJs(`(() => {
            window.__plugin.openPlatformSurface("switcher");
            const activeHeader = [...document.querySelectorAll('.sw-platform-header')].filter(el => el.getBoundingClientRect().width > 0).at(-1);
            const closeBtn = activeHeader?.querySelector('.sw-platform-header__close');
            closeBtn?.focus();
        })()`);
        await delay(200);
        await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: "Enter", code: "Enter", text: "\r", windowsVirtualKeyCode: 13});
        await send("Input.dispatchKeyEvent", {type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13});
        await delay(200);
        assert.equal(await evalJs("Boolean(document.querySelector('.sw-platform-dialog--switcher'))"), false,
            "Pressing real keyboard Enter (key 13) on focused close button must trigger actual surface dialog destruction");

        // 重新开启切换器恢复顶栏现场，供后续窄屏/触屏几何走查
        await evalJs(`window.__plugin.openPlatformSurface("switcher");`);
        await delay(300);

        const assertNoHorizontalOverflow = async (viewportLabel) => {
            const overflow = JSON.parse(await evalJs(`(() => {
                const docEl = document.documentElement;
                const body = document.body;
                return JSON.stringify({
                    docScroll: docEl.scrollWidth,
                    docClient: docEl.clientWidth,
                    bodyScroll: body.scrollWidth,
                    bodyClient: body.clientWidth,
                });
            })()`));
            assert.ok(overflow.docScroll <= overflow.docClient,
                `${viewportLabel}: documentElement must not have horizontal scrollbar (${overflow.docScroll} > ${overflow.docClient})`);
            assert.ok(overflow.bodyScroll <= overflow.bodyClient,
                `${viewportLabel}: body must not have horizontal scrollbar (${overflow.bodyScroll} > ${overflow.bodyClient})`);
        };

        await assertNoHorizontalOverflow("Desktop 1366");
        await captureHeader("topbar-desktop.png");

        await send("Emulation.setDeviceMetricsOverride", {width: 560, height: 820, deviceScaleFactor: 1, mobile: false});
        await delay(200);
        const narrowGeometry = await readHeaderGeometry();
        const isTwoRowNarrow = narrowGeometry.nav.top >= narrowGeometry.actions.bottom;
        const isSingleRowCompact = narrowGeometry.nav.left >= narrowGeometry.brand.right - 1
            && narrowGeometry.nav.right <= narrowGeometry.actions.left + 1
            && narrowGeometry.header.height <= 48;
        assert.ok(isTwoRowNarrow || isSingleRowCompact,
            `R5 narrow: navigation either wraps cleanly or sits non-overlapping in compact single row (${JSON.stringify(narrowGeometry)})`);
        assert.ok(narrowGeometry.close.right <= narrowGeometry.header.right - 8,
            `R5 narrow: close button stays at the far right (${JSON.stringify(narrowGeometry)})`);
        assert.ok(narrowGeometry.items.every((item) => isSingleRowCompact ? (item.width >= 50 && item.height >= 30) : (item.width >= 80 && item.height >= 44)),
            `R5 narrow: surface entries remain easy to hit (${JSON.stringify(narrowGeometry.items)})`);
        await assertNoHorizontalOverflow("Narrow 560");
        await captureHeader("topbar-narrow.png");

        await send("Emulation.setDeviceMetricsOverride", {width: 560, height: 600, deviceScaleFactor: 1, mobile: false});
        await delay(120);
        const shortWindowGeometry = await readHeaderGeometry();
        assert.ok(shortWindowGeometry.items.every((item) => item.height >= (shortWindowGeometry.header.height <= 48 ? 30 : 44)),
            `R5 short window: compact header keeps stable navigation targets (${JSON.stringify(shortWindowGeometry.items)})`);

        await send("Emulation.setDeviceMetricsOverride", {width: 390, height: 844, deviceScaleFactor: 1, mobile: false});
        await send("Emulation.setTouchEmulationEnabled", {enabled: true, maxTouchPoints: 1});
        await delay(120);
        const touchGeometry = await readHeaderGeometry();
        const touchPointer = await evalJs(`matchMedia('(pointer: coarse)').matches`);
        assert.ok(touchPointer, "R5 touch: browser is emulating a coarse primary pointer");
        assert.ok(touchGeometry.items.every((item) => item.height >= (touchGeometry.header.height <= 48 ? 30 : 48) && item.width >= 44),
            `R5 touch: surface entries keep reachable targets (${JSON.stringify(touchGeometry.items)})`);
        assert.ok(touchGeometry.close.height >= 44,
            `R5 touch: close remains at least 44px (${JSON.stringify(touchGeometry.close)})`);
        assert.ok(touchGeometry.settings?.height >= 44,
            `R5 touch: settings remains at least 44px (${JSON.stringify(touchGeometry.settings)})`);
        await assertNoHorizontalOverflow("Touch 390");
        await captureHeader("topbar-touch.png");

        // =========================================================================
        // LQ2: 迁移提示真实存在时，窄屏第二行表面导航必须收到真实坐标点击。
        // 不预先清理任何提示层；提示由产品自身布局避让，并可按 Esc 关闭。
        // =========================================================================
        const assertMigrationNoticeNavigation = async (width, height, {touch = false} = {}) => {
            const label = `LQ2 ${width}px migration notice`;
            await send("Emulation.setTouchEmulationEnabled", {enabled: touch, maxTouchPoints: touch ? 1 : undefined});
            await send("Emulation.setDeviceMetricsOverride", {width, height, deviceScaleFactor: 1, mobile: false});
            await delay(150);
            await evalJs(`window.__plugin.snippetStudioDialog && window.__plugin.snippetStudioDialog.destroy(); window.__plugin.openPlatformSurface("switcher");`);
            await delay(350);
            // 用户实际路径：旧工作台入口触发迁移提示；现场不做任何清理。
            await evalJs(`window.__plugin.openPlatformSurface("workbench", "switcher", {entry: "lq2-smoke"});`);
            await delay(250);
            const state = JSON.parse(await evalJs(`(() => {
                const headers = [...document.querySelectorAll('.sw-platform-header')]
                    .filter((el) => el.getBoundingClientRect().width > 0);
                const header = headers.at(-1);
                const brand = header?.querySelector('.sw-platform-header__brand');
                const studioBtn = header ? [...header.querySelectorAll('.sw-platform-surface-nav__item')]
                    .find((el) => el.dataset.surface === 'studio' && el.tagName === 'BUTTON') : null;
                const notice = [...document.querySelectorAll('#lv-notice-host .lv-notice-capsule')]
                    .find((el) => (el.textContent || '').includes('已回归极速切换器'));
                const rect = (el) => { const r = el.getBoundingClientRect(); return {
                    left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height}; };
                const br = studioBtn ? studioBtn.getBoundingClientRect() : null;
                const center = br ? {x: br.left + br.width / 2, y: br.top + br.height / 2} : null;
                const hit = center ? document.elementFromPoint(center.x, center.y) : null;
                return JSON.stringify({
                    notice: notice ? rect(notice) : null,
                    noticeText: notice ? notice.textContent : null,
                    header: header ? rect(header) : null,
                    brand: brand ? rect(brand) : null,
                    studio: br ? rect(studioBtn) : null,
                    center,
                    hit: hit ? {tag: hit.tagName, cls: String(hit.className)} : null,
                    hitInsideStudio: Boolean(hit && studioBtn && (hit === studioBtn || studioBtn.contains(hit))),
                    dialogMarker: document.body.classList.contains('sw-platform-dialog-open'),
                    docScroll: document.documentElement.scrollWidth,
                    docClient: document.documentElement.clientWidth,
                    bodyScroll: document.body.scrollWidth,
                    bodyClient: document.body.clientWidth,
                });
            })()`));
            assert.ok(state.notice, `${label}: migration notice capsule must be visible without pre-clearing`);
            assert.ok(state.noticeText.includes('小驴罗盘'),
                `${label}: visible notice must be the legacy-workbench migration capsule`);
            assert.ok(state.header && state.brand && state.studio,
                `${label}: switcher header, brand and studio entry must exist`);
            assert.equal(state.dialogMarker, true,
                `${label}: platform dialog body marker must scope the narrow notice dock`);
            assert.ok(state.studio.top >= state.brand.bottom,
                `${label}: studio entry must sit on the second navigation row (${JSON.stringify(state)})`);
            const overlapsNav = state.notice.left < state.studio.right && state.notice.right > state.studio.left
                && state.notice.top < state.studio.bottom && state.notice.bottom > state.studio.top;
            assert.equal(overlapsNav, false,
                `${label}: notice must not overlap the second-row navigation (${JSON.stringify(state)})`);
            assert.equal(state.hitInsideStudio, true,
                `${label}: topmost hit at the button center must be the real nav button (${JSON.stringify(state)})`);
            await captureHeader(`lq2-notice-${width}-before.png`);
            await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: state.center.x, y: state.center.y});
            await send("Input.dispatchMouseEvent", {type: "mousePressed", x: state.center.x, y: state.center.y, button: "left", clickCount: 1});
            await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: state.center.x, y: state.center.y, button: "left", clickCount: 1});
            await delay(600);
            assert.equal(await evalJs("Boolean(document.querySelector('.sw-platform-dialog--studio'))"), true,
                `${label}: real coordinate click on the second-row studio entry must open studio`);
            await assertNoHorizontalOverflow(label);
            await captureHeader(`lq2-notice-${width}-after-click.png`);
            // 提示可关闭：Esc 只收迁移提示，不关闭当前表面。
            await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27});
            await send("Input.dispatchKeyEvent", {type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27});
            await delay(300);
            assert.equal(await evalJs("Boolean(document.querySelector('#lv-notice-host .lv-notice-capsule'))"), false,
                `${label}: migration notice must be dismissible with Esc`);
            assert.equal(await evalJs("Boolean(document.querySelector('.sw-platform-dialog--studio'))"), true,
                `${label}: dismissing the notice must not close the active surface`);
            console.log(`${label}: OK (notice ${JSON.stringify(state.notice)}, hit ${state.hit.tag}.${state.hit.cls})`);
        };

        await assertMigrationNoticeNavigation(560, 820);
        await assertMigrationNoticeNavigation(390, 844, {touch: true});

        // 真手机形态：100vw×100dvh 的 mobile switcher 也必须在迁移提示存在时保留
        // 第二行导航的真实点击（Gemini LQ2 复审 P1）。
        const assertMobileSwitcherNoticeNavigation = async () => {
            const label = "LQ2 390px real mobile switcher";
            await send("Emulation.setTouchEmulationEnabled", {enabled: true, maxTouchPoints: 1});
            await send("Emulation.setDeviceMetricsOverride", {width: 390, height: 844, deviceScaleFactor: 1, mobile: true});
            await delay(150);
            await evalJs(`window.__plugin.snippetStudioDialog && window.__plugin.snippetStudioDialog.destroy();
                window.__plugin.platformSwitcherDialog && window.__plugin.platformSwitcherDialog.destroy();`);
            await evalJs(`window.siyuan.mobile = {tabs: {state: {activeTabID: "mobile-tab-1", tabs: [{id: "mobile-tab-1", current: {rootID: "20261122120000-doc1", title: "测试大纲文档", notebookID: "20261122120000-nb1", path: "/测试/大纲"}}]}}};
                window.__plugin.isMobile = true;
                window.__plugin.showSwitcher();`);
            await delay(900);
            await evalJs(`window.__plugin.openPlatformSurface("workbench");`);
            await delay(250);
            const state = JSON.parse(await evalJs(`(() => {
                const dialog = document.querySelector('.sw-mobile-switcher-dialog');
                const container = dialog ? dialog.closest('.b3-dialog__container') : null;
                const header = dialog ? dialog.querySelector('.sw-platform-header') : null;
                const brand = header?.querySelector('.sw-platform-header__brand');
                const nav = header?.querySelector('.sw-platform-surface-nav');
                const current = nav?.querySelector('.sw-platform-surface-nav__item[aria-current="page"]');
                const toolbar = dialog?.querySelector('.sw__mobile-toolbar');
                const notice = [...document.querySelectorAll('#lv-notice-host .lv-notice-capsule')]
                    .find((el) => (el.textContent || '').includes('已回归极速切换器'));
                const rect = (el) => { const r = el.getBoundingClientRect(); return {
                    left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height}; };
                const cr = current ? current.getBoundingClientRect() : null;
                const center = cr ? {x: cr.left + cr.width / 2, y: cr.top + cr.height / 2} : null;
                const hit = center ? document.elementFromPoint(center.x, center.y) : null;
                return JSON.stringify({
                    viewport: {w: innerWidth, h: innerHeight},
                    dialogExists: Boolean(dialog),
                    container: container ? rect(container) : null,
                    header: header ? rect(header) : null,
                    brand: brand ? rect(brand) : null,
                    nav: nav ? rect(nav) : null,
                    toolbar: toolbar ? rect(toolbar) : null,
                    current: cr ? rect(current) : null,
                    center,
                    hit: hit ? {tag: hit.tagName, cls: String(hit.className)} : null,
                    hitInsideCurrent: Boolean(hit && current && (hit === current || current.contains(hit))),
                    notice: notice ? rect(notice) : null,
                    noticeText: notice ? notice.textContent : null,
                    dialogMarker: document.body.classList.contains('sw-platform-dialog-open'),
                    docScroll: document.documentElement.scrollWidth,
                    docClient: document.documentElement.clientWidth,
                    bodyScroll: document.body.scrollWidth,
                    bodyClient: document.body.clientWidth,
                });
            })()`));
            assert.equal(state.dialogExists, true, `${label}: real mobile switcher dialog must open (${JSON.stringify(state)})`);
            assert.ok(state.container && Math.abs(state.container.width - 390) <= 1 && Math.abs(state.container.height - 844) <= 1,
                `${label}: mobile switcher must cover 100vw x 100dvh (${JSON.stringify(state)})`);
            assert.ok(state.notice, `${label}: migration notice must be visible without pre-clearing`);
            assert.equal(state.dialogMarker, true,
                `${label}: mobile dialog must set the platform dialog body marker`);
            assert.ok(state.header && state.brand && state.nav && state.current && state.toolbar,
                `${label}: mobile header, navigation and toolbar must exist`);
            // 真手机 R54 适配把导航收进 40px 顶栏，第二行是搜索/排序工具条；
            // 通知坞必须落在工具条下方，否则会盖住真实操作区。
            assert.ok(state.notice.top >= state.header.bottom,
                `${label}: notice must sit below the mobile header (${JSON.stringify(state)})`);
            assert.ok(state.notice.top >= state.toolbar.bottom,
                `${label}: notice must not cover the mobile second-row toolbar (${JSON.stringify(state)})`);
            const overlapsNav = state.notice.left < state.nav.right && state.notice.right > state.nav.left
                && state.notice.top < state.nav.bottom && state.notice.bottom > state.nav.top;
            assert.equal(overlapsNav, false,
                `${label}: notice must not overlap the mobile navigation (${JSON.stringify(state)})`);
            assert.equal(state.hitInsideCurrent, true,
                `${label}: topmost hit at the nav center must be the real nav button (${JSON.stringify(state)})`);
            await captureHeader("lq2-notice-mobile-before.png");
            await evalJs(`(() => {
                window.__lq2MobileNavClicks = 0;
                const b = document.querySelector('.sw-mobile-switcher-dialog .sw-platform-surface-nav__item[aria-current="page"]');
                b.addEventListener('click', () => { window.__lq2MobileNavClicks += 1; }, {once: true});
            })()`);
            await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: state.center.x, y: state.center.y});
            await send("Input.dispatchMouseEvent", {type: "mousePressed", x: state.center.x, y: state.center.y, button: "left", clickCount: 1});
            await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: state.center.x, y: state.center.y, button: "left", clickCount: 1});
            await delay(200);
            assert.equal(await evalJs("window.__lq2MobileNavClicks"), 1,
                `${label}: real coordinate click must reach the second-row nav button`);
            await assertNoHorizontalOverflow(label);
            await captureHeader("lq2-notice-mobile-after-click.png");
            await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27});
            await send("Input.dispatchKeyEvent", {type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27});
            await delay(300);
            assert.equal(await evalJs("Boolean(document.querySelector('#lv-notice-host .lv-notice-capsule'))"), false,
                `${label}: migration notice must be dismissible with Esc`);
            assert.equal(await evalJs("Boolean(document.querySelector('.sw-mobile-switcher-dialog'))"), true,
                `${label}: dismissing the notice must not close the mobile switcher`);
            console.log(`${label}: OK (container ${JSON.stringify(state.container)}, notice ${JSON.stringify(state.notice)}, hit ${state.hit.tag}.${state.hit.cls})`);
            // 还原桌面运行时，供后续 560 坐标点击用例使用。
            await evalJs(`window.__plugin.mobileSwitcherDialog && window.__plugin.mobileSwitcherDialog.destroy();
                window.__plugin.isMobile = false;
                delete window.siyuan.mobile;
                window.__plugin.openPlatformSurface("switcher");`);
            await delay(400);
        };

        await assertMobileSwitcherNoticeNavigation();

        // v2026.12.22 SL-B1 / SL-B2: 390 mobile switcher empty/query state and >=44px touch targets.
        const assertMobileSwitcherCloseout = async () => {
            const label = "SL-B1/B2 390 mobile switcher closeout";
            await send("Emulation.setTouchEmulationEnabled", {enabled: true, maxTouchPoints: 1});
            await send("Emulation.setDeviceMetricsOverride", {width: 390, height: 844, deviceScaleFactor: 1, mobile: true});
            await delay(150);
            await evalJs(`window.__plugin.mobileSwitcherDialog && window.__plugin.mobileSwitcherDialog.destroy();
                window.siyuan.mobile = {tabs: {state: {activeTabID: "none", tabs: []}}};
                window.__plugin.isMobile = true;
                window.__plugin.updateSettings({showSearchModeChips: true});
                window.__plugin.showSwitcher();`);
            await delay(900);
            const measure = async () => JSON.parse(await evalJs(`(() => {
                const dialog = document.querySelector('.sw-mobile-switcher-dialog');
                if (!dialog) return JSON.stringify({exists: false});
                const rect = (el) => { const r = el.getBoundingClientRect(); return {left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height}; };
                const buttons = [...dialog.querySelectorAll('button')].filter((b) => {
                    const r = b.getBoundingClientRect();
                    return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden';
                });
                const hitHeight = (b) => {
                    // 孙堃 msg#23143 44px 审计（topic#203）：次级胶囊视觉 30px + 透明伪元素 44px 热区。
                    let best = b.getBoundingClientRect().height;
                    for (const pseudo of ['::before', '::after']) {
                        const ps = getComputedStyle(b, pseudo);
                        if (ps.content && ps.content !== 'none') {
                            const h = parseFloat(ps.height);
                            if (Number.isFinite(h)) best = Math.max(best, h);
                        }
                    }
                    return best;
                };
                const small = buttons.map((b) => ({cls: b.className, label: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 30), ...rect(b), hitHeight: hitHeight(b)}))
                    .filter((b) => b.width < 44 || b.hitHeight < 44);
                const empty = dialog.querySelector('.sw__empty');
                const bottom = dialog.querySelector('.sw__mobile-bottom-bar');
                const scroll = dialog.querySelector('.sw__scroll');
                const item = dialog.querySelector('.sw__doc-results .sw__doc-item');
                const emptyRect = empty ? rect(empty) : null;
                const itemRect = item ? rect(item) : null;
                const bottomRect = bottom ? rect(bottom) : null;
                const scrollRect = scroll ? rect(scroll) : null;
                return JSON.stringify({
                    exists: true,
                    buttonCount: buttons.length,
                    small,
                    empty: empty ? {hidden: empty.hidden, display: getComputedStyle(empty).display, ...emptyRect} : null,
                    firstResultAboveBottom: Boolean(itemRect && bottomRect && scrollRect && itemRect.top >= scrollRect.top && itemRect.bottom <= bottomRect.top),
                });
            })()`));
            const emptyState = await measure();
            assert.equal(emptyState.exists, true, `${label}: mobile switcher dialog must exist`);
            assert.ok(emptyState.buttonCount >= 20, `${label}: expected mobile switcher controls, got ${emptyState.buttonCount}`);
            assert.deepEqual(emptyState.small, [], `${label}: visible mobile switcher buttons must all be at least 44px (${JSON.stringify(emptyState.small)})`);
            assert.ok(emptyState.empty && emptyState.empty.hidden === false && emptyState.empty.display !== "none" && emptyState.empty.height > 0,
                `${label}: empty state must be visible when query is empty (${JSON.stringify(emptyState.empty)})`);
            await assertNoHorizontalOverflow(`${label} empty`);
            await captureHeader("slb-mobile-empty-390.png");

            await evalJs(`(() => {
                const input = document.querySelector('.sw-mobile-switcher-dialog .sw__search');
                input.value = '待办';
                input.dispatchEvent(new Event('input', {bubbles: true}));
            })()`);
            await delay(900);
            const queryState = await measure();
            assert.deepEqual(queryState.small, [], `${label}: query-state buttons must stay at least 44px (${JSON.stringify(queryState.small)})`);
            assert.equal(queryState.empty && queryState.empty.hidden, true,
                `${label}: non-empty query must hide the empty state (${JSON.stringify(queryState.empty)})`);
            assert.equal(queryState.empty && queryState.empty.display, "none",
                `${label}: hidden empty state must not take layout space (${JSON.stringify(queryState.empty)})`);
            assert.equal(queryState.firstResultAboveBottom, true,
                `${label}: first document result must be visible above the bottom bar (${JSON.stringify(queryState)})`);
            await assertNoHorizontalOverflow(`${label} query`);
            await captureHeader("slb-mobile-query-390.png");

            await evalJs(`(() => {
                const input = document.querySelector('.sw-mobile-switcher-dialog .sw__search');
                input.value = '';
                input.dispatchEvent(new Event('input', {bubbles: true}));
            })()`);
            await delay(450);
            const clearedState = await measure();
            assert.ok(clearedState.empty && clearedState.empty.hidden === false && clearedState.empty.display !== "none" && clearedState.empty.height > 0,
                `${label}: clearing the query with no tabs must restore the empty state (${JSON.stringify(clearedState.empty)})`);
            assert.deepEqual(clearedState.small, [], `${label}: restored empty-state buttons must stay at least 44px (${JSON.stringify(clearedState.small)})`);
            await assertNoHorizontalOverflow(`${label} cleared`);

            await evalJs(`window.__plugin.mobileSwitcherDialog && window.__plugin.mobileSwitcherDialog.destroy();
                window.__plugin.updateSettings({showSearchModeChips: false});
                window.__plugin.isMobile = false;
                delete window.siyuan.mobile;`);
            await delay(250);
            console.log(`${label}: OK (buttons ${emptyState.buttonCount}/${queryState.buttonCount}, small 0, first result above bottom bar)`);
        };
        await assertMobileSwitcherCloseout();

        await send("Emulation.setTouchEmulationEnabled", {enabled: false});
        await send("Emulation.setDeviceMetricsOverride", {width: 560, height: 820, deviceScaleFactor: 1, mobile: false});
        await delay(120);
        const clickSurfaceWithPointer = async (surface, label) => {
            // LQ2: 不再预先清理迁移提示层——窄屏布局必须保证提示存在时
            // 第二行导航仍是真实可点目标（见下方 assertMigrationNoticeNavigation）。
            const point = await evalJs(`(() => {
                const headers = [...document.querySelectorAll('.sw-platform-header')]
                    .filter((el) => el.getBoundingClientRect().width > 0);
                const activeHeader = headers.at(-1);
                if (!activeHeader) return null;
                const button = [...activeHeader.querySelectorAll('.sw-platform-surface-nav__item')]
                    .find((el) => el.dataset.surface === ${JSON.stringify(surface)} && el.tagName === 'BUTTON');
                if (!button) return null;
                const r = button.getBoundingClientRect();
                return {x: r.left + r.width / 2, y: r.top + r.height / 2};
            })()`);
            assert.ok(point, `${label}: ${surface} surface must be a real button`);
            await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: point.x, y: point.y});
            await send("Input.dispatchMouseEvent", {type: "mousePressed", x: point.x, y: point.y, button: "left", clickCount: 1});
            await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: point.x, y: point.y, button: "left", clickCount: 1});
            await delay(600);
            await assertDialogs(`${label} (coordinate click)`, [{surface, studioMounted: surface === "studio"}]);
        };
        await clickSurfaceWithPointer("studio", "R5 narrow switch to studio");
        await clickSurfaceWithPointer("switcher", "R5 narrow switch to switcher");
        await clickSurfaceWithPointer("studio", "R5 narrow switch back to studio");

        const sidebarSetup = await evalJs(`(() => {
            const host = document.createElement('div');
            host.className = 'sw--sidebar';
            Object.assign(host.style, {position: 'fixed', left: '0', top: '0', width: '245px', zIndex: '99999'});
            document.body.appendChild(host);
            const labels = {
                platformName: '小驴雷切', contextLabel: '工作上下文',
                surfaces: {switcher: '切换器', studio: '片段实验室'},
                hints: {switcher: '查找、预览和打开内容', studio: '安全编辑、预览和管理代码片段'},
            };
            window.__sidebarNavigation = '';
            window.__plugin.mountPlatformChrome(host, {
                surface: 'switcher', labels, status: {label: '已连接'},
                onNavigate: (surface) => { window.__sidebarNavigation = surface; },
                onSettings: () => {}, onClose: () => {}, settingsLabel: '打开设置', closeLabel: '关闭平台',
            });
            return true;
        })()`);
        assert.equal(sidebarSetup, true, "R5 sidebar: production chrome mounts in a native-width host");
        const sidebarGeometry = JSON.parse(await evalJs(`(() => {
            const host = document.querySelector('.sw--sidebar');
            const chrome = host.querySelector(':scope > .sw-platform-chrome');
            const header = chrome.querySelector('.sw-platform-header');
            const rect = (selector) => {
                const el = chrome.querySelector(selector);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return {left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height};
            };
            const nav = chrome.querySelector('.sw-platform-surface-nav');
            const navRect = nav.getBoundingClientRect();
            const actions = chrome.querySelector('.sw-platform-header__actions').getBoundingClientRect();
            return JSON.stringify({
                width: host.getBoundingClientRect().width,
                header: rect('.sw-platform-header'), actions: rect('.sw-platform-header__actions'),
                nav: {left: navRect.left, right: navRect.right, top: navRect.top, bottom: navRect.bottom,
                    width: navRect.width, height: navRect.height, clientWidth: nav.clientWidth, scrollWidth: nav.scrollWidth},
                settings: rect('.sw-platform-header__settings'), close: rect('.sw-platform-header__close'),
                closeGroup: rect('.sw-platform-header__close-group'),
                items: [...header.querySelectorAll('.sw-platform-surface-nav__item')].map((el) => {
                    const r = el.getBoundingClientRect();
                    const label = el.querySelector('.sw-platform-surface-nav__label');
                    return {surface: el.dataset.surface, tag: el.tagName, width: r.width, height: r.height,
                        text: label.textContent, labelWidth: label.clientWidth, labelScrollWidth: label.scrollWidth,
                        current: el.getAttribute('aria-current')};
                }),
            });
        })()`));
        assert.equal(sidebarGeometry.width, 245, `R5 sidebar: fixture must use the actual 245px host width (${JSON.stringify(sidebarGeometry)})`);
        assert.ok(sidebarGeometry.nav.top >= sidebarGeometry.actions.bottom,
            `R5 sidebar: navigation occupies a dedicated row below actions (${JSON.stringify(sidebarGeometry)})`);
        assert.ok(sidebarGeometry.nav.scrollWidth <= sidebarGeometry.nav.clientWidth + 1,
            `R5 sidebar: navigation does not horizontally overflow (${JSON.stringify(sidebarGeometry.nav)})`);
        assert.ok(sidebarGeometry.items.every((item) => item.height >= 44 && item.labelScrollWidth <= item.labelWidth + 1),
            `R5 sidebar: all labels fit inside accessible hit targets (${JSON.stringify(sidebarGeometry.items)})`);
        assert.equal(sidebarGeometry.items.find((item) => item.surface === 'switcher').current, 'page',
            "R5 sidebar: current surface has a current-page state");
        assert.ok(sidebarGeometry.close.right <= sidebarGeometry.header.right - 8,
            `R5 sidebar: close button stays anchored to the right (${JSON.stringify(sidebarGeometry)})`);
        assert.ok(sidebarGeometry.settings.right < sidebarGeometry.closeGroup.left,
            `R5 sidebar: settings and close groups do not overlap (${JSON.stringify(sidebarGeometry)})`);
        const sidebarClick = {
            x: sidebarGeometry.items.find((item) => item.surface === 'studio').width,
            y: sidebarGeometry.items.find((item) => item.surface === 'studio').height,
        };
        const sidebarPoint = await evalJs(`(() => { const b = document.querySelector('.sw--sidebar [data-surface="studio"]'); const r = b.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()`);
        await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: sidebarPoint.x, y: sidebarPoint.y});
        await send("Input.dispatchMouseEvent", {type: "mousePressed", x: sidebarPoint.x, y: sidebarPoint.y, button: "left", clickCount: 1});
        await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: sidebarPoint.x, y: sidebarPoint.y, button: "left", clickCount: 1});
        assert.equal(await evalJs("window.__sidebarNavigation"), "studio",
            `R5 sidebar: coordinate click reaches the intended surface (${JSON.stringify(sidebarClick)})`);
        // 清除测试挂载的 sidebar 悬浮容器，杜绝在后续全屏截图中留下左上角杂质
        await evalJs(`document.querySelector('.sw--sidebar')?.remove();`);

        // =========================================================================
        // Checkpoint 20261122-01: 真实浏览器完整交互链（导航居中、前缀搜索与模式胶囊开关）
        // =========================================================================
        console.log("Starting 20261122-01 interactive checkpoint...");
        await send("Emulation.setDeviceMetricsOverride", {width: 1366, height: 768, deviceScaleFactor: 1, mobile: false});
        await delay(200);

        // 1. 全屏下顶栏双表面导航绝对物理居中实测与截图
        await evalJs(`window.__plugin.openPlatformSurface("switcher");`);
        await delay(400);
        const headerCentering = JSON.parse(await evalJs(`(() => {
            const headers = [...document.querySelectorAll('.sw-platform-header')].filter(el => el.getBoundingClientRect().width > 0);
            const h = headers.at(-1);
            const nav = h.querySelector('.sw-platform-surface-nav');
            const hr = h.getBoundingClientRect();
            const nr = nav.getBoundingClientRect();
            const hCenter = hr.left + hr.width / 2;
            const nCenter = nr.left + nr.width / 2;
            return JSON.stringify({
                hCenter, nCenter, diff: Math.abs(hCenter - nCenter),
                hPadLeft: window.getComputedStyle(h).paddingLeft,
                hPadRight: window.getComputedStyle(h).paddingRight,
                containerClass: h.closest('.b3-dialog__container')?.className,
                navLeft: window.getComputedStyle(nav).left,
            });
        })()`));
        console.log("DEBUG headerCentering:", JSON.stringify(headerCentering));
        assert.ok(headerCentering.diff < 2, `20261122-01: surface nav must be physically centered (diff ${headerCentering.diff}px)`);
        await assertNoHorizontalOverflow("01-workbench-topbar-centered");
        await captureHeader("01-workbench-topbar-centered.png");

        // 真实点击导航切回切换器
        await clickSurfaceWithPointer("switcher", "Interactive surface switch to switcher");
        await delay(400);
        await assertNoHorizontalOverflow("02-switcher-opened");
        await captureHeader("02-switcher-opened.png");

        // 2. 验证搜索模式胶囊栏默认关闭且高度为 0px
        const chipsState = JSON.parse(await evalJs(`(() => {
            const bar = document.querySelector('.sw__mode-chips-bar');
            if (!bar) return JSON.stringify({exists: false});
            const r = bar.getBoundingClientRect();
            const style = window.getComputedStyle(bar);
            return JSON.stringify({
                exists: true,
                hiddenClass: bar.classList.contains('fn__none'),
                display: style.display,
                height: r.height,
            });
        })()`));
        assert.equal(chipsState.hiddenClass, true, "Mode chips bar must have fn__none class by default");
        assert.equal(chipsState.display, "none", "Mode chips bar must have display: none by default");
        assert.equal(chipsState.height, 0, "Mode chips bar must consume 0px height");
        await assertNoHorizontalOverflow("03-chips-default-hidden");
        await captureHeader("03-chips-default-hidden.png");

        // 2b. 真实滚轮滚动复现测试 (Blocker 2): 监听卡片流连续滚动时是否有任何非预期浮层闪现
        await evalJs(`(() => {
            window.__unexpectedPopups = [];
            const observer = new MutationObserver((mutations) => {
                for (const m of mutations) {
                    for (const n of m.addedNodes) {
                        if (n.nodeType === 1) {
                            const el = n;
                            if (el.matches?.('.protyle-preview, .b3-dialog:not(.sw-platform-dialog), .b3-menu')
                                || el.querySelector?.('.protyle-preview, .b3-menu')) {
                                window.__unexpectedPopups.push(el.className);
                            }
                        }
                    }
                }
            });
            observer.observe(document.body, {childList: true, subtree: true});
            window.__popupObserver = observer;
        })()`);

        const scrollBox = await evalJs(`(() => {
            const scroller = document.querySelector('.sw__scroll');
            const r = scroller ? scroller.getBoundingClientRect() : {left: 400, top: 400, width: 400, height: 400};
            return {x: r.left + r.width / 2, y: r.top + r.height / 2};
        })()`);
        for (let step = 0; step < 6; step++) {
            await send("Input.dispatchMouseEvent", {type: "mouseWheel", x: scrollBox.x, y: scrollBox.y, deltaY: 120, deltaX: 0});
            await delay(60);
        }
        for (let step = 0; step < 6; step++) {
            await send("Input.dispatchMouseEvent", {type: "mouseWheel", x: scrollBox.x, y: scrollBox.y, deltaY: -120, deltaX: 0});
            await delay(60);
        }

        const scrollResult = JSON.parse(await evalJs(`(() => {
            window.__popupObserver?.disconnect();
            return JSON.stringify({
                unexpectedPopups: window.__unexpectedPopups,
            });
        })()`));
        assert.equal(scrollResult.unexpectedPopups.length, 0,
            `Scrolling over card stream must not trigger unexpected popovers: ${JSON.stringify(scrollResult.unexpectedPopups)}`);

        // 3. 真实键盘逐字符键入前缀，验证动态 Placeholder 联动与搜索执行
        const typeWithCdp = async (text) => {
            for (const ch of text) {
                await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: ch});
                await send("Input.insertText", {text: ch});
                await send("Input.dispatchKeyEvent", {type: "keyUp", key: ch});
            }
        };

        const clearSearchInputWithCdp = async () => {
            await evalJs(`(() => {
                const input = document.querySelector('.sw__search');
                if (input) { input.focus(); input.select(); }
            })()`);
            await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: "Backspace"});
            await send("Input.dispatchKeyEvent", {type: "keyUp", key: "Backspace"});
            await delay(120);
        };

        const {parsePenetrationQuery} = require(path.join(repo, "src", "penetration-search-model.ts"));

        const testPrefixWithRealTyping = async (prefixText, expectedHint, expectedMode, screenshotName) => {
            const parsedPenetration = parsePenetrationQuery(prefixText);
            assert.equal(parsedPenetration.mode, expectedMode,
                `Prefix '${prefixText}' must be parsed into mode '${expectedMode}'`);

            await clearSearchInputWithCdp();
            await typeWithCdp(prefixText);
            // 等待输入防抖 80ms + 异步请求渲染
            await delay(350);

            // 若有检索结果，将其平滑滚动至视口中央，确保截图与视口内真实可见
            if (expectedMode !== "command") {
                await evalJs(`(() => {
                    const firstItem = document.querySelector('.sw__doc-item');
                    if (firstItem) {
                        firstItem.scrollIntoView({block: 'center', inline: 'nearest'});
                    }
                })()`);
                await delay(150);
            }

            const searchState = JSON.parse(await evalJs(`(() => {
                const input = document.querySelector('.sw__search');
                const scroll = document.querySelector('.sw__scroll');
                const cmdList = document.querySelector('.sw__command-list');
                const cmdItems = [...document.querySelectorAll('.sw__command-item')].map((el) => el.textContent);
                const cmdEmpty = document.querySelector('.sw__doc-status--empty')?.textContent || '';
                const docResults = document.querySelector('.sw__doc-results');
                const docItems = [...document.querySelectorAll('.sw__doc-item')].map((el) => el.textContent);
                const firstItem = document.querySelector('.sw__doc-item');
                let firstItemVisible = false;
                if (firstItem) {
                    const r = firstItem.getBoundingClientRect();
                    const style = window.getComputedStyle(firstItem);
                    firstItemVisible = r.width > 0 && r.height > 0
                        && style.display !== 'none' && style.visibility !== 'hidden'
                        && r.top >= 0 && r.bottom <= window.innerHeight;
                }
                const lastFetch = window.__fetchCalls.at(-1) || null;
                return JSON.stringify({
                    val: input ? input.value : '',
                    ph: input ? input.placeholder : '',
                    searchQuery: scroll ? scroll.dataset.swDocSearchQuery : null,
                    modeDataset: input ? input.dataset.swMode : null,
                    hasCmdList: !!cmdList,
                    cmdItemsCount: cmdItems.length,
                    cmdItemsSample: cmdItems.slice(0, 3),
                    cmdEmpty,
                    hasDocResults: !!docResults,
                    docItemsCount: docItems.length,
                    docItemsSample: docItems.slice(0, 3),
                    firstItemVisible,
                    fetchCallsCount: window.__fetchCalls.length,
                    fetchUrls: window.__fetchCalls.map((c) => c.url),
                    lastFetchBodyByUrl: Object.fromEntries(window.__fetchCalls.map((c) => [c.url, c.body])),
                    lastFetchUrl: lastFetch?.url,
                    lastFetchBody: lastFetch?.body,
                });
            })()`));

            assert.equal(searchState.val, prefixText, `Real typed input value must equal '${prefixText}'`);
            assert.ok(searchState.ph.includes(expectedHint),
                `Prefix '${prefixText}' must dynamically update placeholder with '${expectedHint}', got '${searchState.ph}'`);
            assert.equal(searchState.searchQuery, prefixText,
                `Search query dataset must receive actual executed query '${prefixText}', got '${searchState.searchQuery}'`);

            // 针对各模式断言其专属结果语义与请求参数
            if (expectedMode === "outline") {
                assert.ok(searchState.hasDocResults, "Outline mode must mount doc-results container");
                assert.ok(searchState.docItemsCount > 0, "Outline mode must render outline items from fixture");
                assert.ok(searchState.docItemsSample.some((t) => t.includes("核心导学大纲")),
                    "Outline results must contain the fixture heading title");
                assert.ok(searchState.firstItemVisible, "Outline result must be physically visible in viewport");
                // 大纲查询后可能紧跟一次 lsNotebooks 刷新，不能假设大纲请求是“最后一次”网络调用。
                assert.ok(searchState.fetchUrls.includes("/api/outline/getDocOutline"),
                    "Outline mode must query /api/outline/getDocOutline endpoint");
                assert.ok(String(searchState.lastFetchBodyByUrl["/api/outline/getDocOutline"]?.id || "").length > 0,
                    "Outline query must carry a doc id");
            } else if (expectedMode === "block") {
                assert.ok(searchState.hasDocResults, "Block mode must mount doc-results container");
                assert.ok(searchState.docItemsCount > 0, "Block mode must render block items from fixture");
                assert.ok(searchState.docItemsSample.some((t) => t.includes("正文块搜索命中")),
                    "Block results must contain the fixture block content");
                assert.ok(searchState.firstItemVisible, "Block result must be physically visible in viewport");
                assert.ok(searchState.fetchUrls.includes("/api/query/sql"),
                    "Block mode must query /api/query/sql endpoint");
                assert.ok(String(searchState.lastFetchBodyByUrl["/api/query/sql"]?.stmt || "").includes("LIKE '%正文%'"),
                    "Block search SQL must carry the stripped needle '正文'");
            } else if (expectedMode === "tag") {
                assert.ok(searchState.fetchUrls.includes("/api/tag/getTag"),
                    "Tag mode must query /api/tag/getTag endpoint");
                assert.ok(searchState.hasDocResults, "Tag mode must mount doc-results container");
                assert.ok(searchState.docItemsCount > 0, "Tag mode must render tag items from fixture");
                assert.ok(searchState.docItemsSample.some((t) => t.includes("重点标签")),
                    "Tag results must contain the fixture tag name");
                assert.ok(searchState.firstItemVisible,
                    "Tag result item must be physically visible with positive dimensions within viewport");
            } else if (expectedMode === "command") {
                assert.equal(searchState.modeDataset, "command", "Input mode dataset must be 'command'");
                assert.equal(searchState.hasCmdList, true, "Command list DOM must be mounted in command mode");
                if (prefixText.includes("无匹配")) {
                    assert.equal(searchState.cmdItemsCount, 0, "Unmatched command query must return 0 items");
                    assert.ok(searchState.cmdEmpty.includes("无匹配"), "Unmatched command query must show empty state text");
                } else {
                    assert.ok(searchState.cmdItemsCount > 0, "Matched command query must return command items");
                    assert.ok(searchState.cmdItemsSample.some((t) => t.includes("切换器")),
                        "Command results must contain matched '切换器' command item");
                }
            } else if (expectedMode === "task") {
                assert.ok(searchState.hasDocResults, "Task mode must mount doc-results container");
                assert.ok(searchState.docItemsCount > 0, "Task mode must render task items from fixture");
                assert.ok(searchState.docItemsSample.some((t) => t.includes("今日重要待办事项")),
                    "Task results must contain the fixture task content");
                assert.ok(searchState.firstItemVisible, "Task result must be physically visible in viewport");
                assert.ok(searchState.fetchUrls.includes("/api/query/sql"),
                    "Task mode must query /api/query/sql endpoint");
                assert.ok(String(searchState.lastFetchBodyByUrl["/api/query/sql"]?.stmt || "").includes("subtype='t'"),
                    "Task search SQL must query subtype='t'");
            }

            await assertNoHorizontalOverflow(`Search prefix ${prefixText}`);
            await captureHeader(screenshotName);
        };

        await testPrefixWithRealTyping("@大纲", "大纲", "outline", "04-search-prefix-at.png");

        // Blocker 2 收口: 验证卡片键盘导航、右侧速览窗格查找与真实鼠标卡片点击激活产品状态
        // 1) 真实键盘 ArrowDown 导航：从搜索框直达第一个文档结果项
        await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: "ArrowDown", windowsVirtualKeyCode: 40});
        await send("Input.dispatchKeyEvent", {type: "keyUp", key: "ArrowDown", windowsVirtualKeyCode: 40});
        await delay(200);

        const navFocusResult = JSON.parse(await evalJs(`(() => {
            const items = [...document.querySelectorAll(".sw__doc-item")];
            const activeEl = document.activeElement;
            return JSON.stringify({
                isFirstFocused: activeEl === items[0],
                firstKey: items[0]?.dataset?.swDocKey,
            });
        })()`));
        assert.equal(navFocusResult.isFirstFocused, true,
            "Keyboard ArrowDown from search box must navigate directly to the first document result");

        // 再次发送 ArrowDown，断言焦点切换到第二个卡片
        await send("Input.dispatchKeyEvent", {type: "rawKeyDown", key: "ArrowDown", windowsVirtualKeyCode: 40});
        await send("Input.dispatchKeyEvent", {type: "keyUp", key: "ArrowDown", windowsVirtualKeyCode: 40});
        await delay(200);
        const secondFocusResult = JSON.parse(await evalJs(`(() => {
            const items = [...document.querySelectorAll(".sw__doc-item")];
            return JSON.stringify({
                isSecondFocused: document.activeElement === items[1],
                secondKey: items[1]?.dataset?.swDocKey,
            });
        })()`));
        assert.equal(secondFocusResult.isSecondFocused, true,
            "Keyboard ArrowDown must move focus to the second document result card");

        // 2) 验证右侧速览窗格 (.sw__doc-preview) 内容展示、查找输入与关闭交互
        const previewPaneStatus = JSON.parse(await evalJs(`(() => {
            const pane = document.querySelector(".sw__doc-preview");
            const body = document.querySelector(".sw__doc-preview-body");
            const findToggle = document.querySelector(".sw__doc-preview-find-toggle");
            return JSON.stringify({
                hasPane: !!pane,
                hasBody: !!body,
                hasFindToggle: !!findToggle,
                findAriaExpanded: findToggle?.getAttribute("aria-expanded"),
            });
        })()`));
        assert.equal(previewPaneStatus.hasPane, true, "Doc preview pane must be mounted on the right");
        assert.equal(previewPaneStatus.hasBody, true, "Doc preview pane must have content body");

        // 展开查找条
        await evalJs(`document.querySelector(".sw__doc-preview-find-toggle")?.click();`);
        await delay(150);
        assert.equal(await evalJs(`document.querySelector(".sw__doc-preview-find-toggle")?.getAttribute("aria-expanded")`), "true",
            "Clicking find toggle must expand doc preview find bar");

        // 真实向查找输入框输入预览正文中的关键词
        await evalJs(`(() => {
            const findInput = document.querySelector(".sw__doc-preview-find-input, .sw__doc-preview-find input");
            if (findInput) { findInput.focus(); findInput.value = ""; }
        })()`);
        await typeWithCdp("导学");
        await delay(250);

        const findMatchResult = JSON.parse(await evalJs(`(() => {
            const findInput = document.querySelector(".sw__doc-preview-find-input, .sw__doc-preview-find input");
            const countEl = document.querySelector(".sw__doc-preview-find-count");
            return JSON.stringify({
                val: findInput ? findInput.value : '',
                countText: countEl ? countEl.textContent : '',
            });
        })()`));
        assert.equal(findMatchResult.val, "导学", "Find input must receive typed needle '导学'");
        assert.ok(findMatchResult.countText.length > 0, "Find counter must report match count (e.g. 1/1)");

        // 真实点击查找关闭按钮收起查找条
        await evalJs(`document.querySelector(".sw__doc-preview-find-close")?.click();`);
        await delay(150);
        const findClosedState = JSON.parse(await evalJs(`(() => {
            const findToggle = document.querySelector(".sw__doc-preview-find-toggle");
            const findBar = document.querySelector(".sw__doc-preview-find");
            return JSON.stringify({
                findExpanded: findToggle?.getAttribute("aria-expanded"),
                findBarHidden: findBar ? findBar.hidden : true,
            });
        })()`));
        assert.equal(findClosedState.findExpanded, "false", "Find toggle aria-expanded must reset to false");
        assert.equal(findClosedState.findBarHidden, true, "Find bar must be hidden after clicking close");

        // 3) 真实鼠标坐标点击文档结果项与产品级激活状态变化验证（断言产品自身 lastPicked 与关闭）
        const docItemPoint = JSON.parse(await evalJs(`(() => {
            const item = document.querySelector(".sw__doc-item");
            if (!item) return JSON.stringify(null);
            const r = item.getBoundingClientRect();
            return JSON.stringify({x: r.left + r.width / 2, y: r.top + r.height / 2, id: item.dataset.swDocKey});
        })()`));
        assert.ok(docItemPoint, "Document item must exist for coordinate click");
        await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: docItemPoint.x, y: docItemPoint.y});
        await send("Input.dispatchMouseEvent", {type: "mousePressed", x: docItemPoint.x, y: docItemPoint.y, button: "left", clickCount: 1});
        await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: docItemPoint.x, y: docItemPoint.y, button: "left", clickCount: 1});
        await delay(250);

        // 产品自身状态验证：lastPickedByQuery 记账、openTab 回调入参及弹窗自然收起
        const productActivationResult = JSON.parse(await evalJs(`(() => {
            const lastPicked = window.__plugin.lastPickedByQuery.get("@大纲");
            const lastOpened = window.__lastOpenedTab;
            const isDialogClosed = !document.querySelector(".speed-switch");
            return JSON.stringify({
                lastPicked,
                lastOpened,
                isDialogClosed,
            });
        })()`));
        assert.equal(productActivationResult.lastPicked, docItemPoint.id,
            "Product state: lastPickedByQuery must record the activated doc id");
        assert.ok(productActivationResult.lastOpened,
            "Product behavior: openTab must be invoked by product when activating doc result");
        const openedDocId = productActivationResult.lastOpened?.doc?.id
            || productActivationResult.lastOpened?.docID
            || productActivationResult.lastOpened?.id;
        assert.equal(openedDocId, docItemPoint.id,
            `Product behavior: openTab must carry the activated doc id '${docItemPoint.id}', got '${openedDocId}'`);
        assert.ok(productActivationResult.isDialogClosed,
            "Product behavior: activating document result must close the switcher overlay");

        // 点击激活文档后弹窗收起，重新唤起切换器继续后续前缀测试
        await evalJs(`window.__plugin.showSwitcher();`);
        await delay(300);

        await testPrefixWithRealTyping("^正文", "正文", "block", "05-search-prefix-block.png");
        await testPrefixWithRealTyping("#重点", "标签", "tag", "06-search-prefix-tag.png");
        await testPrefixWithRealTyping(">切换", "命令", "command", "07-search-prefix-cmd-hit.png");
        await testPrefixWithRealTyping(">无匹配xyz", "命令", "command", "07-search-prefix-cmd-empty.png");
        await testPrefixWithRealTyping("- 待办", "待办", "task", "08-search-prefix-task.png");

        await clearSearchInputWithCdp();

        // 4. 打开设置面板并切换到「行为」标签
        await evalJs(`window.__plugin.openSetting('behavior');`);
        await delay(500);
        await assertNoHorizontalOverflow("09-settings-behavior-tab");
        await captureHeader("09-settings-behavior-tab.png");

        // 查找「显示搜索模式筛选胶囊」并使用真实点击开启它
        const toggleResult = JSON.parse(await evalJs(`(() => {
            const dialog = document.querySelector('.sw-settings');
            if (!dialog) return JSON.stringify({found: false, reason: 'no-sw-settings'});
            const items = [...dialog.querySelectorAll('.sw-settings__item')];
            const targetRow = items.find((el) => {
                const title = el.querySelector('.sw-settings__item-title');
                return title && title.textContent && title.textContent.includes('显示搜索模式筛选胶囊');
            });
            if (!targetRow) return JSON.stringify({found: false, reason: 'row-not-found'});
            const switchEl = targetRow.querySelector('label.sw-switch, input[type="checkbox"]');
            if (!switchEl) return JSON.stringify({found: false, reason: 'switch-not-found'});
            const r = switchEl.getBoundingClientRect();
            return JSON.stringify({found: true, x: r.left + r.width / 2, y: r.top + r.height / 2});
        })()`));
        assert.ok(toggleResult.found, `Must locate the showSearchModeChips setting switcher: ${JSON.stringify(toggleResult)}`);
        await evalJs(`(() => {
            const dialog = document.querySelector('.sw-settings');
            const items = [...dialog.querySelectorAll('.sw-settings__item')];
            const targetRow = items.find((el) => el.querySelector('.sw-settings__item-title')?.textContent?.includes('显示搜索模式筛选胶囊'));
            const input = targetRow?.querySelector('input[type="checkbox"]');
            if (input) input.click();
        })()`);
        await delay(400);
        assert.equal(await evalJs(`window.__plugin.getSettings().showSearchModeChips`), true, "Setting must now be true");
        await assertNoHorizontalOverflow("10-settings-chips-toggled-on");
        await captureHeader("10-settings-chips-toggled-on.png");

        // 5. 重新打开切换器，验证胶囊栏恢复可见且包含 8 个胶囊项
        await evalJs(`document.querySelector('.b3-dialog__close, [aria-label="关闭"]')?.click();`);
        await delay(300);
        await evalJs(`window.__plugin.showSwitcher();`);
        await delay(400);

        const visibleChipsState = JSON.parse(await evalJs(`(() => {
            const bar = document.querySelector('.sw__mode-chips-bar');
            if (!bar) return JSON.stringify({exists: false});
            const chips = bar.querySelectorAll('.sw__mode-chip');
            const r = bar.getBoundingClientRect();
            const style = window.getComputedStyle(bar);
            return JSON.stringify({
                exists: true,
                count: chips.length,
                hiddenClass: bar.classList.contains('fn__none'),
                display: style.display,
                height: r.height,
            });
        })()`));
        assert.equal(visibleChipsState.count, 9, "Mode chips bar must render 9 mode chips (含 ? 速查) when enabled");
        assert.equal(visibleChipsState.hiddenClass, false, "Mode chips bar must not have fn__none class");
        assert.notEqual(visibleChipsState.display, "none", "Mode chips bar must be displayed");
        assert.ok(visibleChipsState.height > 20, `Mode chips bar must have non-zero height, got ${visibleChipsState.height}`);
        await assertNoHorizontalOverflow("11-switcher-chips-visible");
        await captureHeader("11-switcher-chips-visible.png");

        // 6. 真实点击「@ 大纲」胶囊
        const chipPoint = JSON.parse(await evalJs(`(() => {
            const btn = document.querySelector('.sw__mode-chip[data-mode="outline"]');
            if (!btn) return JSON.stringify(null);
            const r = btn.getBoundingClientRect();
            return JSON.stringify({x: r.left + r.width / 2, y: r.top + r.height / 2});
        })()`));
        assert.ok(chipPoint, "Outline chip must exist");
        await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: chipPoint.x, y: chipPoint.y});
        await send("Input.dispatchMouseEvent", {type: "mousePressed", x: chipPoint.x, y: chipPoint.y, button: "left", clickCount: 1});
        await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: chipPoint.x, y: chipPoint.y, button: "left", clickCount: 1});
        await delay(200);

        const inputAfterChip = await evalJs(`document.querySelector('.sw__search')?.value || ''`);
        assert.ok(inputAfterChip.startsWith("@"), `Clicking outline chip must set '@' in search input, got '${inputAfterChip}'`);
        await assertNoHorizontalOverflow("12-outline-chip-clicked");
        await captureHeader("12-outline-chip-clicked.png");

        // 二次点击当前胶囊翻转取消前缀
        await send("Input.dispatchMouseEvent", {type: "mousePressed", x: chipPoint.x, y: chipPoint.y, button: "left", clickCount: 1});
        await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: chipPoint.x, y: chipPoint.y, button: "left", clickCount: 1});
        await delay(200);
        const inputAfterUntoggle = await evalJs(`document.querySelector('.sw__search')?.value || ''`);
        assert.equal(inputAfterUntoggle, "", "Second click on active chip must clear the prefix");
        await assertNoHorizontalOverflow("13-chip-toggled-off");
        await captureHeader("13-chip-toggled-off.png");

        // 7. 还原设置：再次将 showSearchModeChips 改回 false，恢复纯净状态
        await evalJs(`window.__plugin.updateSettings({showSearchModeChips: false});`);
        await delay(200);
        await evalJs(`window.__plugin.showSwitcher();`);
        await delay(300);
        const restoredChipsState = JSON.parse(await evalJs(`(() => {
            const bar = document.querySelector('.sw__mode-chips-bar');
            return JSON.stringify({display: window.getComputedStyle(bar).display, hiddenClass: bar.classList.contains('fn__none')});
        })()`));
        assert.equal(restoredChipsState.display, "none", "Mode chips bar must be hidden again");
        assert.equal(restoredChipsState.hiddenClass, true, "Mode chips bar must have fn__none again");
        await assertNoHorizontalOverflow("14-switcher-restored-default");
        await captureHeader("14-switcher-restored-default.png");
        console.log("20261122-01 interactive checkpoint: ALL CHECKS PASSED!");

        // v2026.12.22 SL-B5: desktop wide-card path summary must be readable, ellipsized with tooltip,
        // while raw dataset.searchPath stays intact for path filters/search.
        const assertWideCardReadablePaths = async () => {
            const label = "SL-B5 desktop wide-card path summary";
            await send("Emulation.setTouchEmulationEnabled", {enabled: false});
            await send("Emulation.setDeviceMetricsOverride", {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
            await delay(150);
            const cards = JSON.parse(await evalJs(`(() => {
                const plugin = window.__plugin;
                plugin.notebookListCache = [{id: "box-a", name: "工作笔记"}];
                const host = document.createElement('div');
                host.className = 'speed-switch sw__body';
                host.style.cssText = 'position:fixed;left:20px;top:20px;width:1000px;height:600px;';
                const scroll = document.createElement('div');
                scroll.className = 'sw__scroll';
                const grid = document.createElement('div');
                grid.className = 'sw__grid sw__grid--wide-cards';
                grid.style.gridTemplateColumns = 'repeat(2, 1fr)';
                host.appendChild(scroll);
                scroll.appendChild(grid);
                document.body.appendChild(host);
                const tabs = [
                    {
                        id: 'tab-normal', title: '周报',
                        model: {editor: {protyle: {
                            notebookId: 'box-a',
                            path: '/docs/20240102000000-abcdefg.sy',
                            hPath: '/工作/一个非常非常非常非常非常非常非常非常长的周报路径/周报',
                            block: {rootID: '20240102000000-abcdefg'},
                        }}},
                    },
                    {
                        id: 'tab-restored', title: '方案',
                        current: {
                            rootID: '20240103000000-opqrstu', notebookID: 'box-a',
                            path: '/archive/20240103000000-opqrstu.sy', hPath: '/资料/方案.sy',
                        },
                    },
                ];
                const ctx = {
                    reusable: new Map(), activeTabId: 'tab-normal', pinned: new Set(), favorites: new Set(), mru: [],
                    settings: {...plugin.getSettings(), columns: 2, showCardUpdatedBadge: false},
                    updatedMap: {}, opts: {onOverlayClose: () => {}, onTabsChanged: () => {}},
                };
                const handlers = {onActivate: () => {}, onTogglePin: () => {}, onToggleFav: () => {}, onCloseTab: () => {}};
                const out = tabs.map((tab) => {
                    const card = plugin.createCard({tab}, tab.id === 'tab-normal', false, false, ctx, handlers);
                    grid.appendChild(card);
                    const pathEl = card.querySelector('.sw__card-path');
                    const rect = pathEl ? pathEl.getBoundingClientRect() : {width: 0};
                    const cs = pathEl ? getComputedStyle(pathEl) : null;
                    return {
                        id: tab.id,
                        text: pathEl ? pathEl.textContent : '',
                        title: pathEl ? pathEl.title : '',
                        searchPath: card.dataset.searchPath || '',
                        display: cs ? cs.display : '',
                        overflow: cs ? cs.overflow : '',
                        textOverflow: cs ? cs.textOverflow : '',
                        whiteSpace: cs ? cs.whiteSpace : '',
                        truncated: Boolean(pathEl && pathEl.scrollWidth > pathEl.clientWidth),
                        width: rect.width,
                    };
                });
                host.remove();
                return JSON.stringify(out);
            })()`));
            assert.equal(cards.length, 2, `${label}: expected two wide cards`);
            const [normal, restored] = cards;
            assert.equal(normal.text, "工作笔记 / 工作/一个非常非常非常非常非常非常非常非常长的周报路径/周报",
                `${label}: normal document card must show notebook name / human-readable hPath`);
            assert.equal(normal.title, normal.text, `${label}: truncated path must expose full readable path as tooltip`);
            assert.equal(normal.searchPath, "box-a/docs/20240102000000-abcdefg.sy",
                `${label}: dataset.searchPath must keep the raw storage scope`);
            assert.equal(normal.display, "block", `${label}: path summary must be displayed on wide cards`);
            assert.equal(normal.overflow, "hidden", `${label}: path summary must clip overflow`);
            assert.equal(normal.textOverflow, "ellipsis", `${label}: path summary must use ellipsis`);
            assert.equal(normal.whiteSpace, "nowrap", `${label}: path summary must stay one line`);
            assert.equal(normal.truncated, true, `${label}: long readable path must truncate inside the card`);
            assert.equal(restored.text, "工作笔记 / 资料/方案", `${label}: restored card must resolve hPath aliases and strip .sy`);
            assert.equal(restored.title, restored.text, `${label}: restored card tooltip must carry the full readable path`);
            assert.equal(restored.searchPath, "box-a/archive/20240103000000-opqrstu.sy",
                `${label}: restored card dataset.searchPath must keep the raw storage scope`);
            for (const card of cards) {
                assert.doesNotMatch(card.text, /2024010\d{2}000000-|\.sy\b/i, `${label}: ${card.id} must not render async IDs or .sy`);
            }
            await assertNoHorizontalOverflow(label);
            console.log(`${label}: OK (${normal.text} | ${restored.text})`);
        };
        await assertWideCardReadablePaths();

        console.log("surface-switch smoke: all cases green");
    } finally {
        socket?.close();
    }
    });
}
main().catch((e) => { console.error("HARNESS FAILED:", e.message); process.exit(1); });
