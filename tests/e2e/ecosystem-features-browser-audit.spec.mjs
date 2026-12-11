/* 全生态新增功能（罗盘/穿透搜索/灾备/生态流）真实浏览器深度审计：
   在真实思源隔离实例中，逐一实测近期新增的生态接入：
   1. 今日生态流（Activity Stream）弹窗渲染、汇编复制与 Escape 关闭；
   2. 小驴罗盘（Launchpad）二级动作调度（双栏、三栏、重置）；
   3. 连续切片暂存栈已彻底下线：宿主/Omnisearch/片段实验室均无旧入口；
   4. 全知穿透搜索（Omnisearch）收藏文档命中能力；
   5. 全生态灾备（Backup）全量配置导出、旧 snippetStack 备份静默恢复与无损回写。 */
import {expect, test} from "@playwright/test";
import {openApp, openSwitcher} from "./helpers/app.mjs";

test("全生态新增功能真实浏览器 UI、功能与交互全方位实测", async ({page}) => {
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err.message || err)));

    await openApp(page);
    await page.addStyleTag({content: "#message.b3-snackbars { display: none !important; pointer-events: none !important; }"});

    // ==================== 1. 切换器顶栏「今日生态流」弹窗渲染与交互 ====================
    await openSwitcher(page);
    const switcherDialog = page.locator(".sw-platform-dialog--switcher").last();
    const activityBtn = switcherDialog.locator(".sw__activity-stream-btn");
    await expect(activityBtn).toBeVisible({timeout: 10000});

    // 先模拟记录一条生态活动
    await page.evaluate(() => {
        const win = window;
        if (win.__LV_ACTIVITY_HUB__) {
            win.__LV_ACTIVITY_HUB__.record({
                source: "雷切",
                category: "note",
                title: "E2E测试切片知识沉淀",
            });
        }
    });

    // 点击打开今日生态流弹窗
    await activityBtn.click();
    const streamDialog = page.locator(".sw-activity-stream-dialog").last();
    await expect(streamDialog).toBeVisible({timeout: 5000});

    // 验证包含记录列表与复制按钮
    const copyBtn = streamDialog.locator(".sw-activity-stream-copy-btn");
    await expect(copyBtn).toBeVisible();
    await copyBtn.click();

    // 验证 Escape 安全关闭生态流弹窗
    await page.keyboard.press("Escape");
    await expect(streamDialog).toHaveCount(0, {timeout: 5000});

    // 关闭切换器
    await page.keyboard.press("Escape");
    await expect(switcherDialog).toHaveCount(0, {timeout: 5000});

    // ==================== 2. 小驴罗盘（lvLaunchpad）二级动作真实联动 ====================
    const launchpadCheck = await page.evaluate(async () => {
        const plugin = window.siyuan?.ws?.app?.plugins?.find((p) => p.name === "siyuan-speed-switch");
        if (!plugin) throw new Error("Plugin not loaded");

        // 1. 测试切换至双栏对照模式
        await plugin.handleQuickAction("切换至双栏对照模式");
        const s1 = plugin.getSettings();

        // 2. 测试切换至三栏专注模式
        await plugin.handleQuickAction("切换至三栏专注模式");
        const s2 = plugin.getSettings();

        // 3. 测试一键重置单栏默认布局
        await plugin.handleQuickAction("一键重置单栏默认布局");
        const s3 = plugin.getSettings();

        return {
            col1: s1.columns,
            col2: s2.columns,
            col3: s3.columns,
        };
    });
    expect(launchpadCheck.col1).toBe(2);
    expect(launchpadCheck.col2).toBe(3);
    expect(launchpadCheck.col3).toBe(0);

    // ==================== 3. 连续切片暂存栈已彻底下线 ====================
    const removedApis = await page.evaluate(() => {
        const plugin = window.siyuan?.ws?.app?.plugins?.find((p) => p.name === "siyuan-speed-switch");
        return {
            saveSnippetStack: typeof plugin.saveSnippetStack,
            getSnippetStack: typeof plugin.getSnippetStack,
            openSnippetStackDialog: typeof plugin.openSnippetStackDialog,
            searchOmniSlices: typeof plugin.searchOmniSlices,
            searchOmniFavorites: typeof plugin.searchOmniFavorites,
            legacyStackDialogs: document.querySelectorAll(".sw-dialog--snippet-stack").length,
            legacyStudioContainers: document.querySelectorAll(".sw-studio__stack-container").length,
        };
    });
    expect(removedApis).toEqual({
        saveSnippetStack: "undefined",
        getSnippetStack: "undefined",
        openSnippetStackDialog: "undefined",
        searchOmniSlices: "undefined",
        searchOmniFavorites: "function",
        legacyStackDialogs: 0,
        legacyStudioContainers: 0,
    });

    // 真实打开片段实验室，确认右侧只剩 AI 单标题
    const studioRemoved = await page.evaluate(async () => {
        const plugin = window.siyuan?.ws?.app?.plugins?.find((p) => p.name === "siyuan-speed-switch");
        plugin.openPlatformSurface("studio", "switcher", {entry: "e2e"});
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        for (let i = 0; i < 60 && !document.querySelector(".sw-snippet-studio-host.sw-studio"); i += 1) {
            await wait(100);
        }
        const root = document.querySelector(".sw-snippet-studio-host.sw-studio");
        return {
            opened: Boolean(root),
            stackContainers: root ? root.querySelectorAll(".sw-studio__stack-container").length : 0,
            aiNav: root ? root.querySelectorAll(".sw-studio__ai-nav").length : 0,
            aiTitle: Boolean(root?.querySelector(".sw-studio__ai-title")),
            hasStackText: (root?.textContent || "").includes("连续切片"),
        };
    });
    expect(studioRemoved).toEqual({
        opened: true,
        stackContainers: 0,
        aiNav: 0,
        aiTitle: true,
        hasStackText: false,
    });
    await page.locator(".sw-snippet-studio-host.sw-studio .sw-platform-header__close").click();
    await expect(page.locator(".sw-snippet-studio-host.sw-studio")).toHaveCount(0, {timeout: 5000});

    // ==================== 4. 全知穿透搜索（lvOmnisearch）收藏文档检索 ====================
    const omniResult = await page.evaluate(async () => {
        const plugin = window.siyuan?.ws?.app?.plugins?.find((p) => p.name === "siyuan-speed-switch");
        await plugin.addFavorite({
            key: "20261103120000-doc0001",
            title: "架构设计收藏",
            rootId: "20261103120000-doc0001",
            group: "",
        });
        const results = plugin.searchOmniFavorites("架构设计");
        const hit = results.find((item) => item.title === "架构设计收藏");
        await plugin.removeFavorite("20261103120000-doc0001");
        return {found: Boolean(hit), category: hit?.category || "", count: results.length};
    });
    expect(omniResult.found).toBe(true);
    expect(omniResult.category).toBe("收藏文档");
    expect(omniResult.count).toBeGreaterThan(0);

    // ==================== 5. 全生态灾备（lvBackup）快照导出与写回 ====================
    const backupCheck = await page.evaluate(async () => {
        const plugin = window.siyuan?.ws?.app?.plugins?.find((p) => p.name === "siyuan-speed-switch");
        // 1. 固定一个可识别的分栏值并导出全量快照：不得再包含 snippetStack
        plugin.updateSettings({columns: 2});
        const dumped = await plugin.dumpData();
        const hasStackField = Object.prototype.hasOwnProperty.call(dumped, "snippetStack");

        // 2. 注入旧版本备份中的 snippetStack，验证恢复时静默忽略、不报错
        dumped.snippetStack = {version: 1, items: [{id: "legacy-1", title: "旧切片"}]};
        plugin.updateSettings({columns: 99});

        // 3. 恢复快照
        const restoredOk = await plugin.restoreData(dumped);
        const restoredSettings = plugin.getSettings();

        return {
            hasStackField,
            settingsHasStack: Object.prototype.hasOwnProperty.call(restoredSettings, "snippetStack"),
            restoredOk,
            restoredColumns: restoredSettings.columns,
        };
    });
    expect(backupCheck.hasStackField).toBe(false);
    expect(backupCheck.settingsHasStack).toBe(false);
    expect(backupCheck.restoredOk).toBe(true);
    expect(backupCheck.restoredColumns).toBe(2);

    expect(pageErrors, `真实浏览器实测发现未捕获异常：${pageErrors.join(" | ")}`).toEqual([]);
});
