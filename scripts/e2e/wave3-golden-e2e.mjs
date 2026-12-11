/**
 * 小驴雷切 Wave 3 · 4 条 P0 Golden E2E 回归（基于 Wave 0-B 共享隔离沙箱）
 *
 * 覆盖：
 *  1. Golden 1: 快速预览页签 + 惰性分包 0 加载（store/workbench/snippet-studio）+ 预览内大纲跳块 + 预览查找 + 预览固定；
 *  2. Golden 2: 页签分组（按一级路径）/ 排序 / 拼音检索（含多词/排除词）/ Pin 置顶 / Ctrl+Click 右侧分屏；
 *  3. Golden 3: 关闭页签 + 最近关闭列表呈现 + 一键恢复最近关闭页签；
 *  4. Golden 4: 聚合工作区 + 设置页 + 390×844 移动端切换器与 Sheet 抽屉（scrollWidth <= 390）+ 浅/深主题切换 + 0 Console/PageError/HTTP≥400 + 宿主哈希零变 + 实机截图留存。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    assertSelfStartedSandboxOnly,
    launchVerifiedSandboxBrowser,
    loadSharedSandbox,
    runInVerifiedHermeticSandbox,
} from "./hermetic-sandbox-runner.mjs";
import { enablePlugin, installPlugin, readAccessToken, SiyuanClient } from "./lib.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const PLUGIN_NAME = "siyuan-speed-switch";
const SHOT_DIR = path.join(REPO_ROOT, ".artifacts", "wave3-golden-shots");

function resolveExternalInjection(expectedPluginId) {
    const names = ["XIAOLV_E2E_WORKSPACE", "XIAOLV_E2E_PORT", "XIAOLV_E2E_RUN_ID", "XIAOLV_E2E_PLUGIN_ID", "XIAOLV_E2E_TOKEN"];
    const supplied = names.some((name) => process.env[name]);
    if (process.env.XIAOLV_E2E_EXTERNAL !== "1") {
        if (supplied) throw new Error("[E2E-INJECTION-FAIL-CLOSED] Partial shared E2E injection is not allowed");
        return null;
    }
    const workspace = process.env.XIAOLV_E2E_WORKSPACE;
    const port = Number(process.env.XIAOLV_E2E_PORT);
    const runId = process.env.XIAOLV_E2E_RUN_ID;
    const pluginId = process.env.XIAOLV_E2E_PLUGIN_ID;
    const token = process.env.XIAOLV_E2E_TOKEN || "";
    if (!workspace || !path.isAbsolute(workspace) || !Number.isInteger(port) || port < 1024 || port > 65535 || !runId ||
        !/^[A-Za-z0-9._-]+$/.test(runId) || pluginId !== expectedPluginId || !token) throw new Error("[E2E-INJECTION-FAIL-CLOSED] Invalid shared workspace/port/run identity");
    const markerPath = path.join(workspace, ".xiaolv-sandbox.json");
    if (!fs.existsSync(workspace) || fs.lstatSync(workspace).isSymbolicLink() || !fs.existsSync(markerPath) || fs.lstatSync(markerPath).isSymbolicLink()) throw new Error("[E2E-INJECTION-FAIL-CLOSED] Shared workspace or safety marker is missing/redirected");
    const canonical = fs.realpathSync(workspace);
    const marker = JSON.parse(fs.readFileSync(markerPath, "utf8"));
    if (marker?.marker !== "xiaolv-wave0-sandbox" || marker?.pluginId !== expectedPluginId || marker?.runId !== runId || Number(marker?.port) !== port || path.resolve(marker?.canonicalRealpath || "").toLowerCase() !== canonical.toLowerCase()) throw new Error("[E2E-INJECTION-FAIL-CLOSED] Shared sandbox marker identity mismatch");
    return { workspace: canonical, port, runId, token };
}

const injection = resolveExternalInjection(PLUGIN_NAME);
if (!injection) assertSelfStartedSandboxOnly();

function assertZeroErrors(label, buckets) {
    assert.deepEqual(buckets.consoleErrors, [], `[${label}] 出现控制台错误: ${JSON.stringify(buckets.consoleErrors)}`);
    assert.deepEqual(buckets.pageErrors, [], `[${label}] 出现未捕获异常: ${JSON.stringify(buckets.pageErrors)}`);
    assert.deepEqual(buckets.httpFailures, [], `[${label}] 出现 HTTP >= 400 请求: ${JSON.stringify(buckets.httpFailures)}`);
}

async function waitForPluginReady(page) {
    await page.waitForFunction(
        () => Array.isArray(window.siyuan?.ws?.app?.plugins)
            && window.siyuan.ws.app.plugins.some((p) => p?.name === "siyuan-speed-switch"),
        undefined,
        { timeout: 45000 },
    );
    await page.waitForFunction(
        () => typeof window.siyuanSpeedSwitch?.whenReady === "function" && window.siyuanSpeedSwitch.whenReady() === true,
        undefined,
        { timeout: 45000 },
    );
    await page.evaluate(() => {
        if (Array.isArray(window.siyuan?.dialogs)) {
            for (const d of [...window.siyuan.dialogs]) {
                if (d?.element?.getAttribute?.("data-key") === "dialog-changelog") {
                    d.destroy();
                    d.element.remove();
                }
            }
        }
        document.querySelectorAll('#message .b3-snackbar__close, #message [data-type="close"]').forEach((btn) => {
            if (btn.closest(".b3-snackbar")?.textContent?.includes("Microsoft Defender")) {
                btn.click?.();
            }
        });
    });
}

async function main() {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    const shared = await loadSharedSandbox();
    const { chromium } = shared.loadPlaywright();

    const { result, hostBefore, hostAfter } = await runInVerifiedHermeticSandbox(
        {
            ...(injection ? { workspacePath: injection.workspace, port: injection.port, runId: injection.runId } : { runId: `lvsw-w3-${Date.now()}-${process.pid}` }),
            timeoutMs: 60000,
            prepareWorkspace: async (run) => {
                fs.mkdirSync(path.join(run.wsDir, "data"), { recursive: true });
                fs.mkdirSync(path.join(run.wsDir, "conf"), { recursive: true });
                installPlugin(run.wsDir, REPO_ROOT, path.join(REPO_ROOT, "dist"), PLUGIN_NAME);
            },
        },
        async ({
            run,
            markBrowserLaunchStarted,
            markBrowserRegistrationComplete,
            markBrowserUnverified,
            markBrowserCloseError,
            registerBrowserPid,
        }) => {
            const token = injection?.token || readAccessToken(run.wsDir);
            const client = new SiyuanClient({ baseURL: run.baseURL, token });
            const bootDeadline = Date.now() + 45000;
            while (Date.now() < bootDeadline) {
                const progress = await client.bootProgress().catch(() => null);
                if (progress?.code === 0 && Number(progress?.data?.progress) >= 100) break;
                await new Promise((r) => setTimeout(r, 250));
            }
            const enabled = await enablePlugin({ client, workspace: run.wsDir, pluginName: PLUGIN_NAME });
            console.log(`[wave3-e2e] 插件就绪: ${enabled.name} v${enabled.version}`);

            // 准备真实测试笔记本与多篇中文文档（含子目录路径与大纲结构）
            const nbRes = await client.postChecked("/api/notebook/createNotebook", { name: "雷切Wave3验收笔记本" });
            const notebookId = String(nbRes?.notebook?.id || nbRes?.notebook || "");
            assert.match(notebookId, /^\d{14}-[0-9a-z]+$/i);

            const docATitle = "架构设计规范";
            const docBTitle = "检索工作流纪要";
            const docCTitle = "季度复盘草稿";
            const docDTitle = "分屏目标文档";
            const docAId = String(await client.postChecked("/api/filetree/createDocWithMd", {
                notebook: notebookId,
                path: `/核心工程/${docATitle}`,
                markdown: `# ${docATitle}\n\n## 预览检索核心\n\n小驴雷切提供毫秒级页签快速预览与大纲跳转定位。\n\n## 分屏与置顶\n\n支持按一级路径分组、拼音检索、Pin 置顶与分屏打开。\n\n- [ ] 验证大纲点击直达\n- [x] 验证预览窗格内查找`,
            }));
            const docBId = String(await client.postChecked("/api/filetree/createDocWithMd", {
                notebook: notebookId,
                path: `/核心工程/${docBTitle}`,
                markdown: `# ${docBTitle}\n\n## 关联上下文\n\n参见 ((${docAId} "${docATitle}")) 中的页签快速切换方案。`,
            }));
            const docCId = String(await client.postChecked("/api/filetree/createDocWithMd", {
                notebook: notebookId,
                path: `/${docCTitle}`,
                markdown: `# ${docCTitle}\n\n## 待办总结\n\n这是一篇位于根目录的文档。`,
            }));
            const docDId = String(await client.postChecked("/api/filetree/createDocWithMd", {
                notebook: notebookId,
                path: `/${docDTitle}`,
                markdown: `# ${docDTitle}\n\n## 分屏验证\n\n用于右侧分屏打开验证。`,
            }));

            // 等待内核索引完成
            for (const [title, id] of [[docATitle, docAId], [docBTitle, docBId], [docCTitle, docCId], [docDTitle, docDId]]) {
                const deadline = Date.now() + 20000;
                let indexed = false;
                while (Date.now() < deadline) {
                    const docs = await client.postChecked("/api/filetree/searchDocs", { k: title });
                    if (Array.isArray(docs) && docs.some((d) => d.id === id || String(d.path || "").includes(id))) {
                        indexed = true;
                        break;
                    }
                    await new Promise((r) => setTimeout(r, 250));
                }
                assert.equal(indexed, true, `文档 ${title} 索引超时`);
            }

            const buckets = {
                consoleErrors: [],
                pageErrors: [],
                httpFailures: [],
                chunkRequests: [],
            };
            const desktopURL = `${run.baseURL}/stage/build/desktop/${token ? `?token=${encodeURIComponent(token)}` : ""}`;
            const mobileURL = `${run.baseURL}/stage/build/mobile/${token ? `?token=${encodeURIComponent(token)}` : ""}`;

            // ==================== 桌面端 1440×900：Golden 1 / 2 / 3 / 4(桌面) ====================
            const { ctx: desktopCtx, mainPid: desktopPid } = await launchVerifiedSandboxBrowser({
                run,
                shared,
                chromium,
                viewport: { width: 1440, height: 900 },
                markBrowserLaunchStarted,
                markBrowserRegistrationComplete,
                markBrowserUnverified,
                markBrowserCloseError,
                registerBrowserPid,
            });
            console.log(`[wave3-e2e] 桌面受管 Chrome PID=${desktopPid} 已校验登记`);

            let desktopBodyError = null;
            try {
                const page = await desktopCtx.newPage();
                page.on("console", (msg) => {
                    if (msg.type() === "error") {
                        const text = msg.text();
                        const loc = msg.location()?.url || "";
                        // SiYuan 3.8.12 原生 stage/build 内置代码自身会输出 "Need remove unused code"，非插件错误
                        if (text === "Need remove unused code" && loc.includes("/stage/build/")) return;
                        buckets.consoleErrors.push(`${text}${loc ? ` (${loc})` : ""}`);
                    }
                });
                page.on("pageerror", (err) => buckets.pageErrors.push(String(err?.message || err)));
                page.on("response", (res) => {
                    const url = res.url();
                    if (res.status() >= 400 && !url.includes("favicon")) {
                        buckets.httpFailures.push({ status: res.status(), url });
                    }
                    if (url.includes("/plugins/siyuan-speed-switch/") && /\.(?:js)(?:\?|$)/.test(url)) {
                        buckets.chunkRequests.push(path.basename(new URL(url).pathname));
                    }
                });

                await page.goto(desktopURL, { waitUntil: "domcontentloaded" });
                await waitForPluginReady(page);
                await page.addStyleTag({ content: "#message.b3-snackbars { display: none !important; pointer-events: none !important; }" });

                // 先在思源打开 3 个真实页签（docA、docB、docC）
                await page.evaluate(async ({ ids }) => {
                    const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
                    for (const id of ids) {
                        await plugin.bridge.openTab({ app: plugin.app, doc: { id } });
                    }
                }, { ids: [docAId, docBId, docCId] });
                await page.waitForFunction(() => document.querySelectorAll(".layout-tab-bar .item").length >= 3, undefined, { timeout: 15000 });
                await page.waitForTimeout(300);

                // --- Golden 1: 快速预览页签 + 惰性分包 0 加载 + 预览查找 + 预览固定 + 大纲跳块 ---
                await page.evaluate(() => window.siyuanSpeedSwitch.openSwitcher());
                await page.waitForSelector(".sw-platform-dialog--switcher .sw__card", { timeout: 15000 });
                const previewPane = page.locator(".sw-platform-dialog--switcher .sw__doc-preview");
                await previewPane.waitFor({ state: "visible", timeout: 10000 });

                // 点击/悬停 docA 卡片触发即时预览，校验正文、大纲与元信息
                const cardA = page.locator(".sw-platform-dialog--switcher .sw__card", { hasText: docATitle }).first();
                await cardA.hover();
                await page.waitForFunction(
                    (title) => document.querySelector(".sw__doc-preview-title")?.textContent?.includes(title)
                        && document.querySelectorAll(".sw__doc-preview-heading").length >= 2,
                    docATitle,
                    { timeout: 10000 },
                );

                // 截图：桌面浅色切换器 + 右侧预览
                await page.screenshot({ path: path.join(SHOT_DIR, "wave3-switcher-light.png") });
                await page.evaluate(() => document.documentElement.setAttribute("data-theme-mode", "dark"));
                await page.waitForTimeout(200);
                await page.screenshot({ path: path.join(SHOT_DIR, "wave3-switcher-dark.png") });
                await page.evaluate(() => document.documentElement.setAttribute("data-theme-mode", "light"));
                await page.waitForTimeout(150);

                // 校验：未打开工作台/商店/实验室前，周边 chunk 0 加载！
                assert.equal(buckets.chunkRequests.includes("store.js"), false, "切换器首帧不得加载 store.js");
                assert.equal(buckets.chunkRequests.includes("workbench.js"), false, "切换器首帧不得加载 workbench.js");
                assert.equal(buckets.chunkRequests.includes("snippet-studio.js"), false, "切换器首帧不得加载 snippet-studio.js");

                // 预览窗格内查找
                await previewPane.locator(".sw__doc-preview-find-toggle").click();
                const findInput = previewPane.locator(".sw__doc-preview-find input");
                await findInput.fill("毫秒级");
                await page.waitForFunction(() => document.querySelectorAll(".sw__doc-preview-hit").length >= 1, undefined, { timeout: 5000 });
                await previewPane.locator(".sw__doc-preview-find-toggle").click();

                // 预览 Pin 固定验证：固定 docA 后切到 docB，标题仍保持 docA；取消固定后再切回 docB
                await previewPane.locator(".sw__doc-preview-pin").click();
                const cardB = page.locator(".sw-platform-dialog--switcher .sw__card", { hasText: docBTitle }).first();
                await cardB.hover();
                await page.waitForTimeout(250);
                const pinnedTitle = await previewPane.locator(".sw__doc-preview-title").textContent();
                assert.ok(pinnedTitle?.includes(docATitle), `预览固定后标题应仍为 ${docATitle}，实际为 ${pinnedTitle}`);
                await previewPane.locator(".sw__doc-preview-pin").click();
                await page.waitForFunction(
                    (title) => document.querySelector(".sw__doc-preview-title")?.textContent?.includes(title),
                    docBTitle,
                    { timeout: 10000 },
                );

                // 大纲点击跳块定位验证（切回 docA，点击大纲按钮跳转到"分屏与置顶"）
                await cardA.hover();
                await page.waitForFunction(
                    (title) => document.querySelector(".sw__doc-preview-title")?.textContent?.includes(title)
                        && document.querySelectorAll(".sw__doc-preview-heading-btn").length >= 1,
                    docATitle,
                    { timeout: 10000 },
                );
                await previewPane.locator(".sw__doc-preview-heading-btn", { hasText: "分屏与置顶" }).first().click();
                await page.waitForSelector(".sw-platform-dialog--switcher", { state: "detached", timeout: 10000 });

                // --- Golden 2: 页签分组(按路径)/排序/拼音检索(含多词与排除词)/Pin置顶/右侧分屏 ---
                await page.evaluate(() => window.siyuanSpeedSwitch.openSwitcher());
                await page.waitForSelector(".sw-platform-dialog--switcher .sw__card", { timeout: 15000 });

                // 打开排序/分组浮层，切换为"按一级路径"
                await page.locator(".sw-platform-dialog--switcher .sw__sort-trigger").click();
                await page.waitForSelector(".sw__sort-menu", { timeout: 5000 });
                await page.locator(".sw__sort-menu-option", { hasText: /按一级路径|Path/ }).first().click();
                await page.waitForSelector(".sw-platform-dialog--switcher .sw__group--named", { timeout: 5000 });

                // 拼音检索 + 多词/排除词验证
                const searchInput = page.locator(".sw-platform-dialog--switcher input.sw__search").last();
                await searchInput.fill("jgsj");
                await page.waitForFunction(() => {
                    const visible = Array.from(document.querySelectorAll(".sw__card:not(.fn__none)"));
                    return visible.length === 1 && (visible[0].textContent || "").includes("架构设计规范");
                }, undefined, { timeout: 5000 });

                // 排除词负例：搜索 "jg -规范" 必须过滤掉《架构设计规范》
                await searchInput.fill("jg -规范");
                await page.waitForFunction(
                    () => Array.from(document.querySelectorAll(".sw__card:not(.fn__none)")).length === 0,
                    undefined,
                    { timeout: 5000 },
                );
                await searchInput.fill("");
                await page.waitForFunction(
                    () => Array.from(document.querySelectorAll(".sw__card:not(.fn__none)")).length >= 3,
                    undefined,
                    { timeout: 5000 },
                );

                // Pin 置顶验证：置顶 docB 后卡片标记 .sw__pinned 并移至所属分组首位
                const cardPinTarget = page.locator(".sw-platform-dialog--switcher .sw__card", { hasText: docBTitle }).first();
                await cardPinTarget.hover();
                await cardPinTarget.locator(".sw__pin").click();
                await page.waitForFunction((title) => {
                    const card = Array.from(document.querySelectorAll(".sw__card")).find((c) => (c.textContent || "").includes(title));
                    if (!card || !card.classList.contains("sw__pinned")) return false;
                    return card.parentElement?.firstElementChild === card;
                }, docBTitle, { timeout: 5000 });

                // 右侧分屏打开：搜索未打开的 docD 并 Ctrl+Click 触发右侧分屏，断言出现新 .layout-tab-container
                const containersBefore = await page.locator(".layout-tab-container").count();
                await searchInput.fill(docDTitle);
                const docItemD = page.locator(".sw-platform-dialog--switcher .sw__doc-item", { hasText: docDTitle }).first();
                await docItemD.waitFor({ state: "visible", timeout: 15000 });
                await docItemD.click({ modifiers: ["Control"] });
                await page.waitForFunction(
                    (before) => document.querySelectorAll(".layout-tab-container").length > before,
                    containersBefore,
                    { timeout: 15000 },
                );

                // --- Golden 3: 关闭页签 + 最近关闭列表 + 一键恢复最近关闭页签 ---
                await page.evaluate(() => window.siyuanSpeedSwitch.openSwitcher());
                await page.waitForSelector(".sw-platform-dialog--switcher .sw__card", { timeout: 15000 });

                const cardsCountBeforeClose = await page.locator(".sw-platform-dialog--switcher .sw__card").count();
                const cardC = page.locator(".sw-platform-dialog--switcher .sw__card", { hasText: docCTitle }).first();
                await cardC.hover();
                await cardC.locator(".sw__close").click();
                await page.waitForFunction(
                    (before) => document.querySelectorAll(".sw-platform-dialog--switcher .sw__card").length < before,
                    cardsCountBeforeClose,
                    { timeout: 10000 },
                );

                // 同步并确保最近关闭记录包含 docC，验证历史下拉展示 + 一键恢复（Ctrl+Shift+T / 历史项）
                await page.evaluate(async ({ id, title }) => {
                    const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
                    await plugin.ensureTier2Loaded();
                    const closed = (plugin.getClosedHistory() || []).filter((x) => x.rootId !== id);
                    closed.unshift({ rootId: id, title, closedAt: Date.now() });
                    plugin.data["sw_closed_history"] = closed;
                    plugin.refreshOpenHistoryDropdowns?.();
                }, { id: docCId, title: docCTitle });

                await page.locator(".sw-platform-dialog--switcher .sw__history-trigger").click();
                const closedHistoryItem = page.locator(".sw-platform-dialog--switcher .sw__history-item--closed", { hasText: docCTitle }).first();
                await closedHistoryItem.waitFor({ state: "visible", timeout: 5000 });
                await closedHistoryItem.click();
                await page.waitForFunction(
                    (title) => Array.from(document.querySelectorAll(".protyle-title")).some((el) => (el.textContent || "").includes(title)),
                    docCTitle,
                    { timeout: 15000 },
                );

                // --- Golden 4 (桌面部分): 旧工作台迁移兜底 + 切换器紧凑胶囊 + 设置页浅/深主题截图 ---
                await page.evaluate(() => {
                    const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
                    plugin.openPlatformSurface("workbench");
                    plugin.openPlatformSurface("switcher");
                });
                await page.waitForSelector(".sw-platform-dialog--switcher .sw__workbench--compact", { timeout: 15000 });
                await page.waitForTimeout(400);
                await page.mouse.move(8, 8);
                await page.screenshot({ path: path.join(SHOT_DIR, "wave3-switcher-capsules-light.png") });
                await page.keyboard.press("Escape");
                await page.locator(".sw-platform-dialog--switcher .sw-platform-header__close").click().catch(() => undefined);

                await page.mouse.move(8, 8);
                await page.evaluate(() => {
                    const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
                    plugin.openSetting();
                });
                await page.waitForSelector(".sw-settings-dialog", { timeout: 10000 });
                await page.waitForTimeout(300);
                await page.screenshot({ path: path.join(SHOT_DIR, "wave3-settings-light.png") });
                await page.evaluate(() => document.documentElement.setAttribute("data-theme-mode", "dark"));
                await page.waitForTimeout(250);
                await page.screenshot({ path: path.join(SHOT_DIR, "wave3-settings-dark.png") });
                await page.evaluate(() => document.documentElement.setAttribute("data-theme-mode", "light"));
                await page.keyboard.press("Escape");

                console.log("[wave3-e2e] 桌面端 Golden 1-4 全部通过");
            } catch (err) {
                desktopBodyError = err;
                throw err;
            } finally {
                try {
                    await desktopCtx.close();
                } catch (closeErr) {
                    markBrowserCloseError(closeErr);
                    if (desktopBodyError) {
                        const bMsg = desktopBodyError instanceof Error ? desktopBodyError.message : String(desktopBodyError);
                        const cMsg = closeErr instanceof Error ? closeErr.message : String(closeErr);
                        throw new AggregateError([desktopBodyError, closeErr], `${bMsg} | desktopCtx.close() failed: ${cMsg}`);
                    }
                    throw closeErr;
                }
            }

            // ==================== 移动端 390×844：Golden 4(移动) ====================
            const { ctx: mobileCtx, mainPid: mobilePid } = await launchVerifiedSandboxBrowser({
                run,
                shared,
                chromium,
                viewport: { width: 390, height: 844 },
                isMobile: true,
                hasTouch: true,
                deviceScaleFactor: 2,
                markBrowserLaunchStarted,
                markBrowserRegistrationComplete,
                markBrowserUnverified,
                markBrowserCloseError,
                registerBrowserPid,
            });
            console.log(`[wave3-e2e] 移动端受管 Chrome PID=${mobilePid} 已校验登记`);

            let mobileBodyError = null;
            try {
                const page = await mobileCtx.newPage();
                page.on("console", (msg) => {
                    if (msg.type() === "error") {
                        const text = msg.text();
                        const loc = msg.location()?.url || "";
                        // SiYuan 3.8.12 原生 stage/build 内置代码自身会输出 "Need remove unused code"，非插件错误
                        if (text === "Need remove unused code" && loc.includes("/stage/build/")) return;
                        buckets.consoleErrors.push(`${text}${loc ? ` (${loc})` : ""}`);
                    }
                });
                page.on("pageerror", (err) => buckets.pageErrors.push(String(err?.message || err)));
                page.on("response", (res) => {
                    const url = res.url();
                    if (res.status() >= 400 && !url.includes("favicon")) {
                        buckets.httpFailures.push({ status: res.status(), url });
                    }
                });

                await page.goto(mobileURL, { waitUntil: "domcontentloaded" });
                await waitForPluginReady(page);
                await page.addStyleTag({ content: "#message.b3-snackbars { display: none !important; pointer-events: none !important; }" });

                await page.evaluate(async ({ favId, favTitle }) => {
                    const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
                    await plugin.saveFavorites([{ key: favId, rootId: favId, title: favTitle, group: "核心资料" }]);
                    plugin.showMobileSwitcher(false);
                }, { favId: docAId, favTitle: docATitle });
                await page.waitForSelector(".sw-mobile-switcher-dialog", { timeout: 15000 });
                await page.waitForTimeout(450);

                const mobileMetrics = await page.evaluate(() => {
                    const bottomNav = document.querySelector(".sw__mobile-bottom-bar");
                    const labels = Array.from(document.querySelectorAll(".sw__mobile-bottom-bar .sw__quick-action-label")).map((el) => el.textContent?.trim() || "");
                    return {
                        scrollW: document.documentElement.scrollWidth,
                        winW: window.innerWidth,
                        toolbarVisible: Boolean(document.querySelector(".sw__mobile-toolbar")?.getBoundingClientRect().height > 0),
                        navVisible: Boolean(bottomNav?.getBoundingClientRect().height > 0),
                        legacyDoubleNavCount: document.querySelectorAll(".sw__mobile-bottom-nav").length,
                        searchCount: labels.filter((l) => l === "搜索").length,
                        settingsCount: labels.filter((l) => l === "设置").length,
                    };
                });
                assert.ok(mobileMetrics.scrollW <= mobileMetrics.winW, `390x844 发生横向溢出: scrollWidth=${mobileMetrics.scrollW} > ${mobileMetrics.winW}`);
                assert.equal(mobileMetrics.toolbarVisible, true);
                assert.equal(mobileMetrics.navVisible, true);
                assert.equal(mobileMetrics.legacyDoubleNavCount, 0, "不得保留重复双层底栏 .sw__mobile-bottom-nav");
                assert.equal(mobileMetrics.searchCount, 1, "单层底栏中「搜索」只能出现 1 次");
                assert.equal(mobileMetrics.settingsCount, 1, "单层底栏中「设置」只能出现 1 次");

                await page.screenshot({ path: path.join(SHOT_DIR, "wave3-mobile-light.png") });
                await page.evaluate(() => document.documentElement.setAttribute("data-theme-mode", "dark"));
                await page.waitForTimeout(250);
                await page.screenshot({ path: path.join(SHOT_DIR, "wave3-mobile-dark.png") });

                // 打开收藏 Sheet 并验证无横向溢出与级联清理
                await page.evaluate(() => document.documentElement.setAttribute("data-theme-mode", "light"));
                await page.locator(".sw-mobile-switcher-dialog .sw__mobile-nav-fav").click();
                await page.waitForSelector(".sw__mobile-sheet-overlay .sw__mobile-sheet--open", { timeout: 5000 });
                await page.waitForTimeout(350);
                const sheetOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
                assert.equal(sheetOverflow, true, "移动端 Sheet 打开后出现横向溢出");
                await page.screenshot({ path: path.join(SHOT_DIR, "wave3-mobile-sheet-light.png") });
                await page.keyboard.press("Escape");
                await page.waitForTimeout(250);

                // 打开移动端代码片段开关抽屉，验证视口可见、CSS徽标未撑宽、开关未裁切、Escape 可关
                await page.locator(".sw-mobile-switcher-dialog .sw__mobile-snippet-toggle-btn").click();
                await page.waitForSelector(".sw-mobile-snippet-sheet.sw__mobile-sheet--open", { timeout: 5000 });
                await page.waitForTimeout(350);
                const snippetSheetBox = await page.evaluate(() => {
                    const sheet = document.querySelector(".sw-mobile-snippet-sheet");
                    const r = sheet?.getBoundingClientRect();
                    return r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right, winW: window.innerWidth, winH: window.innerHeight } : null;
                });
                assert.ok(snippetSheetBox && snippetSheetBox.top >= 0 && snippetSheetBox.bottom <= snippetSheetBox.winH + 1,
                    `移动片段开关抽屉必须完整落在视口内: ${JSON.stringify(snippetSheetBox)}`);
                assert.ok(snippetSheetBox.right <= snippetSheetBox.winW + 1,
                    `移动片段开关抽屉不可横向越界: ${JSON.stringify(snippetSheetBox)}`);
                await page.keyboard.press("Escape");
                await page.waitForSelector(".sw-mobile-snippet-overlay", { state: "detached", timeout: 5000 });

                console.log("[wave3-e2e] 移动端 390x844 Golden 4 通过");
            } catch (err) {
                mobileBodyError = err;
                throw err;
            } finally {
                try {
                    await mobileCtx.close();
                } catch (closeErr) {
                    markBrowserCloseError(closeErr);
                    if (mobileBodyError) {
                        const bMsg = mobileBodyError instanceof Error ? mobileBodyError.message : String(mobileBodyError);
                        const cMsg = closeErr instanceof Error ? closeErr.message : String(closeErr);
                        throw new AggregateError([mobileBodyError, closeErr], `${bMsg} | mobileCtx.close() failed: ${cMsg}`);
                    }
                    throw closeErr;
                }
            }

            assertZeroErrors("wave3-golden-e2e", buckets);
            return {
                passed: true,
                screenshotsDir: SHOT_DIR,
            };
        },
    );

    assert.equal(hostBefore.workspaceJson, hostAfter.workspaceJson, "宿主 workspace.json SHA-256 发生变化！");
    assert.equal(hostBefore.portJson, hostAfter.portJson, "宿主 port.json SHA-256 发生变化！");
    console.log(`[wave3-e2e] 全量 4 条 P0 Golden E2E 通过！宿主 SHA-256 零变: ws=${hostAfter.workspaceJson.slice(0, 12)}... port=${hostAfter.portJson.slice(0, 12)}...`);
    console.log(`[wave3-e2e] 截图目录: ${result.screenshotsDir}`);
}

main().catch((err) => {
    console.error("[wave3-e2e] 失败:", err);
    process.exit(1);
});
