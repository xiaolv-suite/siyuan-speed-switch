import {expect, test, devices} from "@playwright/test";
import {openApp} from "./helpers/app.mjs";

test.describe("Batch A Audit Regressions (Real Isolated SiYuan)", () => {
    test("P0-2/P1-1/P0-3: 悬浮球坐标持久化 + 按路径分组持久化 + 活动流 XSS 防护 + dumpData 脱敏 + 0 404", async ({page}) => {
        const failed404s = [];
        const pageErrors = [];
        page.on("response", (res) => {
            if (res.status() >= 400 && res.url().includes("/plugins/siyuan-speed-switch/")) {
                failed404s.push({status: res.status(), url: res.url()});
            }
        });
        page.on("pageerror", (err) => pageErrors.push(String(err?.message || err)));

        await openApp(page);
        await page.addStyleTag({content: "#message.b3-snackbars { display: none !important; pointer-events: none !important; }"});

        // 1. 悬浮球坐标持久化 + groupBy: "path" 持久化（跨页面重载验证）
        const persistedBeforeReload = await page.evaluate(async () => {
            const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
            plugin.ball.persistPosition("desktop", {edge: "left", yRatio: 0.25});
            plugin.updateSettings({groupBy: "path"});
            await plugin.flushPendingSaves();
            const s = plugin.getSettings();
            return {
                pos: s.floatingBall?.position?.desktop,
                groupBy: s.groupBy,
            };
        });
        expect(persistedBeforeReload.pos).toEqual({edge: "left", yRatio: 0.25});
        expect(persistedBeforeReload.groupBy).toBe("path");

        await openApp(page);
        const persistedAfterReload = await page.evaluate(() => {
            const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
            const s = plugin.getSettings();
            return {
                pos: s.floatingBall?.position?.desktop,
                groupBy: s.groupBy,
            };
        });
        expect(persistedAfterReload.pos).toEqual({edge: "left", yRatio: 0.25});
        expect(persistedAfterReload.groupBy).toBe("path");

        // 2. 活动流弹窗存储型 XSS 防护
        await page.evaluate(() => {
            window.__swssXssFired = false;
            const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
            // 先调用一次 openActivityStreamDialog 确保 lvActivity Hub 已初始化并挂载 window.__LV_ACTIVITY_STREAM__
            plugin.openActivityStreamDialog();
            for (const d of [...plugin.activeDialogs]) {
                if (d?.element?.querySelector(".sw-activity-stream-dialog")) {
                    d.destroy();
                    d.element?.remove();
                }
            }
            const stream = window.__LV_ACTIVITY_STREAM__;
            if (stream) {
                window.__origGetTodayRecords = stream.getTodayRecords.bind(stream);
                stream.getTodayRecords = () => [{
                    timeStr: '<img src=x onerror="window.__swssXssFired=true">',
                    source: '<script>window.__swssXssFired=true</script>雷切',
                    title: '<img src=x onerror="window.__swssXssFired=true">安全标题',
                    linkBlockId: 'invalid" onclick="window.__swssXssFired=true',
                }];
            }
            plugin.openActivityStreamDialog();
        });
        const activityDlg = page.locator(".sw-activity-stream-dialog");
        await expect(activityDlg).toBeVisible({timeout: 5000});
        const xssCheck = await page.evaluate(() => ({
            fired: Boolean(window.__swssXssFired),
            imgCount: document.querySelectorAll(".sw-activity-stream-dialog img").length,
            scriptCount: document.querySelectorAll(".sw-activity-stream-dialog script").length,
            text: document.querySelector(".sw-activity-stream-list")?.textContent || "",
        }));
        expect(xssCheck.fired).toBe(false);
        expect(xssCheck.imgCount).toBe(0);
        expect(xssCheck.scriptCount).toBe(0);
        expect(xssCheck.text).toContain("安全标题");
        await page.evaluate(() => {
            if (window.__LV_ACTIVITY_STREAM__ && window.__origGetTodayRecords) {
                window.__LV_ACTIVITY_STREAM__.getTodayRecords = window.__origGetTodayRecords;
            }
        });
        await page.keyboard.press("Escape");

        // 3. dumpData() 脱敏验证（不导出 snippetGist.token）
        const dumpCheck = await page.evaluate(async () => {
            const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
            plugin.updateSettings({snippetGist: {token: "ghp_secret_regression_token_123", links: {}}});
            const dumped = await plugin.dumpData();
            return {
                exportedToken: dumped?.settings?.snippetGist?.token,
            };
        });
        expect(dumpCheck.exportedToken).toBe("");

        expect(failed404s).toEqual([]);
        expect(pageErrors).toEqual([]);
    });

    test("P1-3/P0-6: 移动端 390x844 历史栏/快捷动作栏/帮助按钮可见无溢出，分组 Sheet 级联销毁无遮罩锁屏", async ({browser}) => {
        const context = await browser.newContext({...devices["iPhone 13"]});
        const page = await context.newPage();
        const pageErrors = [];
        page.on("pageerror", (err) => pageErrors.push(String(err?.message || err)));

        await openApp(page, {bundle: "mobile"});
        await page.evaluate(async () => {
            const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
            await plugin.saveFavorites([{key: "20261124120000-fav0001", rootId: "20261124120000-fav0001", title: "测试收藏", group: "默认组"}]);
            plugin.showMobileSwitcher(false);
        });
        await page.waitForSelector(".sw-mobile-switcher-dialog", {timeout: 15000});
        await page.waitForTimeout(400);

        const mobileMetrics = await page.evaluate(() => {
            const dlg = document.querySelector(".sw-mobile-switcher-dialog");
            const historyDd = dlg?.querySelector(".sw__history-dd");
            const helpBtn = dlg?.querySelector(".sw__help-guide-btn");
            const quickActions = dlg?.querySelector(".sw__quick-actions");
            const docScrollW = document.documentElement.scrollWidth;
            const winW = window.innerWidth;
            return {
                historyDisplay: historyDd ? getComputedStyle(historyDd).display : null,
                historyRect: historyDd ? historyDd.getBoundingClientRect().toJSON() : null,
                helpDisplay: helpBtn ? getComputedStyle(helpBtn).display : null,
                helpRect: helpBtn ? helpBtn.getBoundingClientRect().toJSON() : null,
                qaDisplay: quickActions ? getComputedStyle(quickActions).display : null,
                qaChildCount: quickActions ? quickActions.children.length : 0,
                docScrollW,
                winW,
            };
        });
        console.log("[audit-mobile]", JSON.stringify(mobileMetrics));
        expect(mobileMetrics.historyDisplay).not.toBe("none");
        expect(mobileMetrics.historyRect?.width).toBeGreaterThan(0);
        expect(mobileMetrics.helpDisplay).not.toBe("none");
        expect(mobileMetrics.helpRect?.width).toBeGreaterThan(0);
        expect(mobileMetrics.qaDisplay).not.toBe("none");
        expect(mobileMetrics.docScrollW).toBeLessThanOrEqual(mobileMetrics.winW);

        // 验证移动端收藏 Sheet + 分组操作 Sheet 在切换器销毁时同步清除，无残余遮罩锁屏
        await page.locator(".sw-mobile-switcher-dialog .sw__mobile-nav-fav").click();
        await expect(page.locator(".sw__mobile-sheet-overlay")).toHaveCount(1, {timeout: 5000});
        await page.locator(".sw__mobile-sheet-more").first().click();
        await expect(page.locator(".sw__mobile-sheet-overlay--nested")).toHaveCount(1, {timeout: 5000});

        await page.evaluate(() => {
            const plugin = window.siyuan.ws.app.plugins.find((p) => p?.name === "siyuan-speed-switch");
            plugin.mobileSwitcherDialog?.destroy();
        });
        await expect(page.locator(".sw__mobile-sheet-overlay")).toHaveCount(0, {timeout: 5000});
        expect(pageErrors).toEqual([]);
        await context.close();
    });
});
