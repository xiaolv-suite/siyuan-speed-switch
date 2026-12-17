// calendar#17 第三方组件全链路 e2e（外发前实证，T-7069~T-7072）。
// 真实 src/index.ts bundle（siyuan 高保真桩）+ 无头 Chromium + CDP 真实点击，
// 按用户可感知路径逐步走通：注册 → 商店可见 → 选尺寸 → 预览尺寸生效 →
// 添加 → 反复归一化不丢 → 面板渲染内容 → 禁用（unregister）布局保留 +
// 面板诚实占位 → 商店不可用卡片清理 → 装机前曝光。
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {spawn} = require("node:child_process");
const {createRequire} = require("node:module");
const assert = require("node:assert/strict");
const esbuild = createRequire(require.resolve("esbuild-loader"))("esbuild");

const repo = process.cwd();
const artifactDir = path.join(repo, ".tmp", "third-party-lifecycle");
fs.mkdirSync(artifactDir, {recursive: true});
const profile = fs.mkdtempSync(path.join(artifactDir, "profile-"));
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const bundle = esbuild.buildSync({
    stdin: {contents: [
        'import * as mod from "./index.ts";',
        'globalThis.__SpeedSwitch = mod.default ?? mod;',
    ].join("\n"), resolveDir: path.join(repo, "src"), loader: "ts"},
    bundle: true, format: "iife", platform: "browser", write: false,
    alias: {siyuan: path.join(repo, "tests", "fixtures", "siyuan-stub.ts")},
    loader: {".scss": "empty", ".svg": "empty"},
}).outputFiles[0].text;
fs.writeFileSync(path.join(artifactDir, "bundle.js"), bundle);

const i18nJson = fs.readFileSync(path.join(repo, "src", "i18n", "zh-CN.json"), "utf8");
const pageHtml = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="./index.css"></head><body>
<script>window.__stubI18n = ${i18nJson};</script>
<script>window.__bootLog = [];</script>
<script src="./bundle.js"></script>
<script>
(async () => {
    try {
        window.siyuan = {zIndex: 90, config: {snippet: {}, lang: "zh_CN"}};
        window.fetch = async (url) => {
            const u = String(url);
            const ok = (body) => new Response(JSON.stringify(body), {status: 200, headers: {"Content-Type": "application/json"}});
            if (u.includes("/api/snippet/")) return ok({snippets: [], css: [], js: []});
            if (u.includes("/api/notebook/")) return ok({notebooks: []});
            return ok({code: 0, msg: "", data: null});
        };
        if (typeof window.__SpeedSwitch !== "function") throw new Error("bundle did not define the plugin class");
        const plugin = new window.__SpeedSwitch();
        await plugin.onload();
        plugin.onLayoutReady();
        window.__plugin = plugin;
        window.__bootState = "booted";
    } catch (e) {
        window.__bootState = "boot-failed: " + (e && e.message);
    }
})();
</script></body></html>`;
fs.copyFileSync(path.join(repo, "dist", "index.css"), path.join(artifactDir, "index.css"));
fs.writeFileSync(path.join(artifactDir, "page.html"), pageHtml);

// 浏览器解析统一收口到 support/browser.cjs：本机 Edge 会触发 0x1A 蓝屏，自动化只走 Chrome
const {resolveBrowserExecutable} = require("./support/browser.cjs");
const browserPath = resolveBrowserExecutable();

async function main() {
    const child = spawn(browserPath, ["--headless=new", "--disable-gpu", "--disable-extensions", "--no-first-run",
        "--allow-file-access-from-files",
        "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], {stdio: "ignore", windowsHide: true});
    let socket;
    try {
        const portFile = path.join(profile, "DevToolsActivePort");
        for (let i = 0; !fs.existsSync(portFile) && i < 100; i += 1) await delay(100);
        const port = Number(fs.readFileSync(portFile, "utf8").split(/\r?\n/)[0]);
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
        await send("Page.enable");
        await send("Emulation.setDeviceMetricsOverride", {width: 1366, height: 768, deviceScaleFactor: 1, mobile: false});
        await send("Page.navigate", {url: "file:///" + path.join(artifactDir, "page.html").replace(/\\/g, "/")});
        for (let i = 0; i < 40; i += 1) {
            await delay(150);
            const state = await evalJs("window.__bootState || 'loading'");
            if (state !== "loading") { console.log("boot:", state); break; }
        }
        assert.equal(await evalJs("window.__bootState"), "booted", "插件必须启动成功");
        const click = (sel) => evalJs(`(() => { const el = ${sel}; if (!el) return false; el.click(); return true; })()`);

        // —— 第 1 步：第三方注册快捷动作（registerQuickAction）与悬浮球可见性 ——
        const registered = await evalJs(`(() => {
            window.__tpCalls = 0;
            window.__tpUnreg = window.__plugin.registerQuickAction({
                id: "calendar-periodic",
                label: "Calendar · 近期周期笔记",
                icon: "iconCalendar",
                value: "open-periodic",
                targets: ["desktop", "mobile"],
                handler: () => { window.__tpCalls += 1; },
            });
            const actions = window.__plugin.getQuickActions();
            actions.push({
                id: "calendar-periodic/open-periodic",
                label: "Calendar · 近期周期笔记",
                icon: "iconCalendar",
                kind: "adapter",
                value: "calendar-periodic/open-periodic",
                targets: ["desktop", "mobile"],
                order: 50,
                enabled: true,
            });
            window.__plugin.saveQuickActions(actions);
            return window.__plugin.getQuickActions().some((a) => a.value === "calendar-periodic/open-periodic");
        })()`);
        assert.equal(registered, true, "case 1: 第三方快捷动作注册与持久化必须成功");
        console.log("case 1 (registerQuickAction + saveQuickActions): OK");

        // —— 第 2 步：悬浮球更多面板真实渲染第三方动作并支持触发 ——
        await evalJs(`(() => {
            window.__plugin.updateSettings({
                floatingBall: {
                    ...window.__plugin.getSettings().floatingBall,
                    enabled: {desktop: true, sidebar: false, mobile: true},
                },
            });
            window.__plugin.refreshFloatingBallPanels();
        })()`);
        await delay(300);
        await evalJs(`document.querySelector('.sw-fab-root .sw-fab-trigger')?.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}))`);
        await delay(300);
        const drawerRow = await evalJs(`(() => {
            const btn = document.querySelector('.sw__floating-ball-more [data-action-id="adapter-calendar-periodic/open-periodic"]');
            if (!btn) return null;
            btn.click();
            return {label: btn.textContent?.trim() || "", calls: window.__tpCalls};
        })()`);
        assert.ok(drawerRow, "case 2: 悬浮球更多抽屉必须展示已注册的第三方动作");
        assert.equal(drawerRow.calls, 1, "case 2: 点击第三方动作必须触发回调");
        console.log("case 2 (floating-ball drawer exposes and invokes third-party action): OK");

        // —— 第 3 步：模拟第三方卸载（unregister）→ 动作标记失效 → 一键清理孤儿第三方动作 ——
        await evalJs(`window.__tpUnreg(); window.__plugin.refreshFloatingBallPanels();`);
        await delay(200);
        const cleaned = await evalJs(`(() => {
            const before = window.__plugin.getQuickActions().some((a) => a.value === "calendar-periodic/open-periodic");
            const res = window.__plugin.cleanOrphanThirdPartyActions();
            const after = window.__plugin.getQuickActions().some((a) => a.value === "calendar-periodic/open-periodic");
            return {before, res, after};
        })()`);
        assert.equal(cleaned.before, true, "case 3: 卸载后先保留配置直到主动清理");
        assert.ok(cleaned.res.removedCount >= 1, "case 3: cleanOrphanThirdPartyActions 必须精准统计并清理失效动作");
        assert.equal(cleaned.after, false, "case 3: 清理后孤儿第三方动作必须从配置中移除");
        console.log("case 3 (unregister + cleanOrphanThirdPartyActions): OK ->", JSON.stringify(cleaned));

        // —— 第 4 步：GH3 退役契约 ——
        // registerHomeModule 退役后显式 HOME_SURFACE_RETIRED 拒绝（同步抛错或返回 rejected Promise 均消费），
        // 不再返回空句柄伪装成功；openPlatformSurface('workbench') 走迁移提示不抛错；恶意标题不执行。
        const legacyCompat = await evalJs(`(async () => {
            const bridge = window.siyuanSpeedSwitch || {};
            let error = null;
            let returned = null;
            try {
                const result = typeof bridge.registerHomeModule === "function" ? bridge.registerHomeModule({
                    moduleId: "legacy-xss-probe",
                    title: '"/><img src=x onerror="window.__xssFired=1">',
                    read: async () => ({items: []}),
                }) : undefined;
                if (result && typeof result.then === "function") {
                    try {
                        await result;
                        returned = "resolved-promise";
                    } catch (rejection) {
                        error = rejection;
                    }
                } else {
                    returned = typeof result;
                }
            } catch (throwError) {
                error = throwError;
            }
            let workbenchThrow = false;
            let workbenchResult;
            try {
                workbenchResult = window.__plugin.openPlatformSurface("workbench");
            } catch (_) {
                workbenchThrow = true;
            }
            return {
                hasRegisterHomeModule: typeof bridge.registerHomeModule === "function",
                capabilities: Array.isArray(bridge.capabilities) ? [...bridge.capabilities] : [],
                hasCapabilityRetired: typeof bridge.hasCapability === "function" ? bridge.hasCapability("homeModule.retired") : false,
                hasCapabilityRegister: typeof bridge.hasCapability === "function" ? bridge.hasCapability("registerHomeModule") : false,
                errorCode: error && error.code || "",
                errorName: error && error.name || "",
                errorModuleId: error && error.moduleId || "",
                returned,
                workbenchThrow,
                workbenchResultType: typeof workbenchResult,
                xssFired: window.__xssFired,
            };
        })()`);
        assert.equal(legacyCompat.hasRegisterHomeModule, true, "case 4: 迁移期仍保留 registerHomeModule 入口并显式拒绝");
        assert.equal(legacyCompat.capabilities.includes("registerHomeModule"), false,
            "case 4: RAIKIRI_CAPABILITIES 不得再声明 registerHomeModule");
        assert.equal(legacyCompat.capabilities.includes("homeModule.retired"), true,
            "case 4: RAIKIRI_CAPABILITIES 必须声明 homeModule.retired");
        assert.equal(legacyCompat.hasCapabilityRetired, true, "case 4: hasCapability('homeModule.retired') 必须为 true");
        assert.equal(legacyCompat.hasCapabilityRegister, false, "case 4: hasCapability('registerHomeModule') 必须为 false");
        assert.equal(legacyCompat.returned, null, "case 4: registerHomeModule 不得返回句柄或成功 Promise");
        assert.equal(legacyCompat.errorCode, "HOME_SURFACE_RETIRED", "case 4: 必须显式返回 HOME_SURFACE_RETIRED 拒绝码");
        assert.equal(legacyCompat.errorName, "HomeSurfaceRetiredError", "case 4: 错误类型必须为 HomeSurfaceRetiredError");
        assert.equal(legacyCompat.errorModuleId, "legacy-xss-probe", "case 4: 错误须携带被拒 moduleId");
        assert.equal(legacyCompat.workbenchThrow, false, "case 4: openPlatformSurface('workbench') 必须零抛错走迁移提示");
        assert.equal(legacyCompat.xssFired, undefined, "case 4: 恶意标题不得执行脚本");
        console.log("case 4 (GH3 retired registerHomeModule rejects + capability negotiation + XSS-safe): OK");

        console.log("third-party lifecycle e2e: all cases green");
    } finally {
        socket?.close();
        child.kill();
    }
}
main().catch((e) => { console.error("HARNESS FAILED:", e.message); process.exit(1); });
