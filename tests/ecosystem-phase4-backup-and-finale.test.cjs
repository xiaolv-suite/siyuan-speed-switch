const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");

function createCompassBackupEnv() {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {url: "http://localhost/"});
    const origWindow = global.window;
    const origDocument = global.document;
    const origEvent = global.Event;
    const origKeyboardEvent = global.KeyboardEvent;
    const origBlob = global.Blob;
    const origURL = global.URL;

    const clickListeners = new WeakMap();
    const origAddEventListener = dom.window.EventTarget.prototype.addEventListener;
    dom.window.EventTarget.prototype.addEventListener = function (type, listener, options) {
        if (type === "click" && typeof listener === "function") {
            const list = clickListeners.get(this) || [];
            list.push(listener);
            clickListeners.set(this, list);
        }
        return origAddEventListener.call(this, type, listener, options);
    };

    let capturedJson = null;
    global.window = dom.window;
    global.document = dom.window.document;
    global.Event = dom.window.Event;
    global.KeyboardEvent = dom.window.KeyboardEvent;
    global.Blob = class MockBlob {
        constructor(parts) {
            this._text = (parts || []).map((p) => String(p)).join("");
        }
    };
    global.URL = {
        createObjectURL(blob) {
            capturedJson = blob._text;
            return "blob:mock-backup";
        },
        revokeObjectURL() {},
    };

    delete dom.window.__LV_BACKUP_HUB__;
    delete dom.window.__LV_BACKUP_REGISTRY__;
    delete dom.window.__LV_NOTICE_HUB__;
    delete require.cache[require.resolve("../public/lv-kit-compass.js")];
    delete require.cache[require.resolve("../public/lv-kit-vault.js")];
    require("../public/lv-kit-compass.js");
    // K-02：备份/恢复族已迁入 lv-kit-vault 懒分包；测试环境预置该分包真实构建产物，供罗盘同步初始化。
    require("../public/lv-kit-vault.js");

    const dispatchTrustedClick = (el) => {
        const list = clickListeners.get(el) || [];
        assert.ok(list.length > 0, "目标按钮必须绑定 click 监听器");
        const baseEvt = new dom.window.Event("click", {bubbles: true, cancelable: true});
        const trustedEvt = new Proxy(baseEvt, {
            get(target, prop) {
                if (prop === "isTrusted") return true;
                const val = Reflect.get(target, prop, target);
                return typeof val === "function" ? val.bind(target) : val;
            },
        });
        for (const listener of list) {
            listener.call(el, trustedEvt);
        }
    };

    return {
        dom,
        dispatchTrustedClick,
        getCapturedJson: () => capturedJson,
        resetCapturedJson: () => { capturedJson = null; },
        close() {
            dom.window.EventTarget.prototype.addEventListener = origAddEventListener;
            if (origWindow === undefined) delete global.window; else global.window = origWindow;
            if (origDocument === undefined) delete global.document; else global.document = origDocument;
            if (origEvent === undefined) delete global.Event; else global.Event = origEvent;
            if (origKeyboardEvent === undefined) delete global.KeyboardEvent; else global.KeyboardEvent = origKeyboardEvent;
            if (origBlob === undefined) delete global.Blob; else global.Blob = origBlob;
            if (origURL === undefined) delete global.URL; else global.URL = origURL;
            dom.window.close();
        },
    };
}

test("lvBackup 联合灾备：注册切面、公开对话框授权导出与一键恢复", async () => {
    const env = createCompassBackupEnv();
    try {
        const {lvBackup, lvEcosystem} = require("../src/libs/lv-notice-kit.ts");

        let restoredRaikiriData = null;
        let restoredQuickgateData = null;

        // 1. 注册雷切备份切面
        const cleanRaikiri = lvBackup.register(
            "siyuan-speed-switch",
            async () => ({
                homeState: {layout: "bento", modules: ["tags", "recent"]},
            }),
            async (data) => {
                restoredRaikiriData = data;
                return true;
            },
        );

        // 2. 注册快门备份切面
        const cleanQuickgate = lvBackup.register(
            "siyuan-quickgate",
            async () => ({
                customShortcuts: [{key: "ctrl+k", action: "open"}],
            }),
            async (data) => {
                restoredQuickgateData = data;
                return true;
            },
        );

        // 3. 验证生态自省已识别已联结插件
        const diag = lvEcosystem.getDiagnostics();
        assert.ok(diag.version >= 130);
        assert.ok(diag.registeredPlugins.includes("siyuan-speed-switch"));
        assert.ok(diag.registeredPlugins.includes("siyuan-quickgate"));

        const badgeText = lvEcosystem.getStatusBadgeText();
        assert.match(badgeText, /🐴 小驴全家桶/);
        assert.match(badgeText, /2 插件已联结/);

        // 3.5 负向门禁：无罗盘授权禁止裸调 exportFull / restoreFull
        await assert.rejects(
            () => lvBackup.exportFull(),
            /需要来自罗盘用户手势的短期授权/,
            "无授权裸调 exportFull 必须被拒绝",
        );
        await assert.rejects(
            () => lvBackup.restoreFull({v: 1, ecosystem: "xiaolv", exportedAt: new Date().toISOString(), plugins: {}}),
            /需要来自罗盘用户手势的短期授权/,
            "无授权裸调 restoreFull 必须被拒绝",
        );

        // 4. 经公开 openExportDialog() + 罗盘确认导出联合灾备总包
        await lvBackup.openExportDialog();
        const exportMask = env.dom.window.document.getElementById("lv-quick-workspace-mask");
        assert.ok(exportMask, "openExportDialog 必须挂载罗盘导出弹窗");
        const exportBtn = exportMask.querySelector(".lv-qw-btn-primary");
        assert.ok(exportBtn, "导出弹窗必须包含确认按钮");

        // 负向：非 trusted 合成点击不得导出
        exportBtn.click();
        await new Promise((r) => setTimeout(r, 20));
        assert.equal(env.getCapturedJson(), null, "非 trusted 点击不得完成导出");

        // 正向：trusted 点击完成导出
        env.dispatchTrustedClick(exportBtn);
        for (let i = 0; i < 30 && !env.getCapturedJson(); i++) {
            await new Promise((r) => setTimeout(r, 10));
        }
        const exportedJson = env.getCapturedJson();
        assert.ok(exportedJson, "trusted 点击确认后应生成联合灾备总包");
        const bundle = JSON.parse(exportedJson);
        assert.equal(bundle.v, 1);
        assert.equal(bundle.ecosystem, "xiaolv");
        assert.ok(bundle.plugins["siyuan-speed-switch"]);
        assert.ok(bundle.plugins["siyuan-quickgate"]);
        assert.deepEqual(bundle.plugins["siyuan-speed-switch"].data.homeState, {
            layout: "bento",
            modules: ["tags", "recent"],
        });

        // 5. 经公开 openRestoreDialog(file) + 罗盘确认一键恢复
        await lvBackup.openRestoreDialog({text: async () => exportedJson});
        const restoreMask = env.dom.window.document.getElementById("lv-quick-workspace-mask");
        assert.ok(restoreMask, "openRestoreDialog 必须挂载罗盘恢复弹窗");
        const restoreBtn = restoreMask.querySelector(".lv-qw-btn-primary");
        assert.ok(restoreBtn, "恢复弹窗必须包含确认按钮");
        for (let i = 0; i < 30 && restoreBtn.disabled; i++) {
            await new Promise((r) => setTimeout(r, 10));
        }
        assert.equal(restoreBtn.disabled, false, "摘要解析完成后确认恢复按钮应可用");

        // 负向：非 trusted 合成点击不得恢复
        restoreBtn.click();
        await new Promise((r) => setTimeout(r, 20));
        assert.equal(restoredRaikiriData, null, "非 trusted 点击不得触发恢复");

        // 正向：trusted 点击完成恢复
        env.dispatchTrustedClick(restoreBtn);
        for (let i = 0; i < 30 && (!restoredRaikiriData || !restoredQuickgateData); i++) {
            await new Promise((r) => setTimeout(r, 10));
        }
        assert.ok(restoredRaikiriData);
        assert.ok(restoredQuickgateData);

        // 6. 清洁注销验证
        cleanRaikiri();
        cleanQuickgate();

        const afterDiag = lvEcosystem.getDiagnostics();
        assert.equal(afterDiag.registeredPlugins.length, 0);
    } finally {
        env.close();
    }
});

test("T-Phase4 源码契约：雷切必须注册全生态灾备切面并展示生态指示器", () => {
    const root = path.resolve(__dirname, "..");
    const indexSource = readSourceText(path.join(root, "src", "index.ts"));
    const settingsSource = readSourceText(path.join(root, "src", "settings-sections.ts"));

    // 灾备切面注册与卸载契约
    assert.match(
        indexSource,
        /lvBackup\.register\s*\(\s*["']siyuan-speed-switch["']\s*,\s*async\s*\(\s*\)\s*=>\s*this\.dumpData\(\)\s*,\s*async\s*\(data\)\s*=>\s*this\.restoreData\(data\)\s*\)/,
        "雷切必须向 lvBackup 登记 siyuan-speed-switch 备份与恢复切面",
    );

    assert.match(
        indexSource,
        /this\.backupCleaner\?\.\(\)/,
        "雷切必须在 onunload 中注销 backupCleaner",
    );

    // dumpData & restoreData 实现完备性
    assert.match(
        indexSource,
        /dumpData\s*\(\s*\)\s*:\s*Promise<Record<string,\s*unknown>>/,
        "雷切必须导出 dumpData 供联合灾备调用",
    );

    assert.match(
        indexSource,
        /restoreData\s*\(\s*data\s*:\s*Record<string,\s*unknown>\s*\)\s*:\s*Promise<boolean>/,
        "雷切必须导出 restoreData 供联合灾备恢复",
    );

    // 侧边栏与设置页指示器契约
    assert.match(
        indexSource,
        /sw__ecosystem-status/,
        "侧边栏必须挂载 sw__ecosystem-status 节点",
    );

    assert.match(
        settingsSource,
        /sw-settings__eco-badge/,
        "设置页存储分节必须挂载 sw-settings__eco-badge 生态徽章",
    );
});

test("T-Phase4 门禁负向验证：无授权裸调、非法灾备包与未注册插件精准拦截", async () => {
    const env = createCompassBackupEnv();
    try {
        const {lvBackup} = require("../src/libs/lv-notice-kit.ts");

        // 负向探针 0：无授权或伪造授权裸调 restoreFull 必须拒绝
        await assert.rejects(
            () => lvBackup.restoreFull({
                v: 1,
                ecosystem: "xiaolv",
                exportedAt: new Date().toISOString(),
                plugins: {},
            }),
            /需要来自罗盘用户手势的短期授权/,
            "无授权裸调 restoreFull 必须拒绝",
        );

        // 负向探针 1：通过公开 openRestoreDialog 提交非法格式 bundle 必须拒绝并停留在弹窗内
        let restoreInvoked = false;
        const cleanProbe = lvBackup.register(
            "siyuan-speed-switch",
            async () => ({}),
            async () => { restoreInvoked = true; return true; },
        );
        const invalidJson = JSON.stringify({
            v: 1,
            ecosystem: "fake-host",
            exportedAt: new Date().toISOString(),
            plugins: {},
        });
        await lvBackup.openRestoreDialog({text: async () => invalidJson});
        const mask1 = env.dom.window.document.getElementById("lv-quick-workspace-mask");
        const btn1 = mask1.querySelector(".lv-qw-btn-primary");
        const summary1 = mask1.querySelector(".lv-restore-summary");
        for (let i = 0; i < 100 && !/非合法的小驴全生态灾备包格式/.test(summary1?.textContent || ""); i++) {
            await new Promise((r) => setTimeout(r, 10));
        }
        assert.equal(btn1.disabled, true, "非法灾备包必须保持确认按钮禁用");
        assert.match(summary1?.textContent || "", /非合法的小驴全生态灾备包格式/, "格式被拒必须展示非法包格式提示");
        // 即便程序化强点禁用按钮，也不得进入 provider 恢复回调（spy 恒为 0）。
        env.dispatchTrustedClick(btn1);
        await new Promise((r) => setTimeout(r, 40));
        assert.equal(restoreInvoked, false, "非法生态标识总包不得触发恢复回调");
        assert.ok(env.dom.window.document.getElementById("lv-quick-workspace-mask"), "格式被拒后弹窗不得错误关闭");
        // 探针 2 独立打开新弹窗：清掉上一轮被拒弹窗，避免复用旧控制器与旧按钮状态。
        env.dom.window.document.getElementById("lv-quick-workspace-mask")?.remove();
        cleanProbe();

        // 负向探针 2：恢复未安装或未注册切面的插件应提示失败项数
        const missingPluginJson = JSON.stringify({
            v: 1,
            ecosystem: "xiaolv",
            exportedAt: new Date().toISOString(),
            plugins: {
                "siyuan-nonexistent-plugin": {
                    plugin: "siyuan-nonexistent-plugin",
                    version: "1.0.0",
                    exportedAt: new Date().toISOString(),
                    data: {},
                },
            },
        });
        await lvBackup.openRestoreDialog({text: async () => missingPluginJson});
        const mask2 = env.dom.window.document.getElementById("lv-quick-workspace-mask");
        const btn2 = mask2.querySelector(".lv-qw-btn-primary");
        // 该包无 manifest（legacy 代际），LP1 预检要求显式确认旧格式风险后才允许恢复。
        const ack2 = mask2.querySelector(".lv-restore-ack-input");
        assert.ok(ack2, "legacy 包必须展示旧格式确认项");
        for (let i = 0; i < 100 && btn2.disabled; i++) {
            if (!ack2.checked) ack2.click();
            await new Promise((r) => setTimeout(r, 10));
        }
        assert.equal(btn2.disabled, false, "合法包预检通过后确认按钮应解锁");
        env.dispatchTrustedClick(btn2);
        let resultMask2 = null;
        for (let i = 0; i < 100; i++) {
            const m = env.dom.window.document.getElementById("lv-quick-workspace-mask");
            if (m && /恢复结果|恢复完成/.test(m.textContent || "")) { resultMask2 = m; break; }
            await new Promise((r) => setTimeout(r, 10));
        }
        assert.ok(resultMask2, "有效包执行完毕后应展示恢复结果面板（K6a 结果面板契约）");
        const resultText2 = resultMask2.textContent || "";
        assert.match(resultText2, /恢复完成/, "结果面板应显示恢复完成");
        assert.match(resultText2, /成功\s*0|成功：\s*0/, "未注册插件不得被回灌");
        assert.match(resultText2, /跳过\s*1|跳过未安装/, "未安装插件必须明确计入跳过项");
        assert.match(resultText2, /siyuan-nonexistent-plugin/, "跳过项应列出未安装插件标识");
        assert.match(resultText2, /重新加载界面/, "非回滚结果应提供重新加载界面主按钮");
    } finally {
        env.close();
    }
});
