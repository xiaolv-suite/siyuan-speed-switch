const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const ts = require("typescript");
const {readSourceFile} = require("./source-scan.cjs");
const {listZipEntryNames, readZipEntry} = require("./host/lib/zip.cjs");
const {normalizeSettings} = require("../src/settings-model");
const {createFloatingBallService} = require("../src/services/ball/floating-ball-service");
const {createHostBridge} = require("../src/core/bridge/host-bridge");
const {createTieredStorageEngine} = require("../src/core/storage/tiered-storage-engine");
const {createDisposerRegistry} = require("../src/core/disposer/disposer-registry");
const {MruTracker} = require("../src/services/navigation/mru-tracker");
const {HISTORY_KEY, CLOSED_HISTORY_KEY} = require("../src/constants");

const ROOT = path.resolve(__dirname, "..");

test("P0-1/P1-7: dist/ 与 package.zip 1:1 布局完全一致，且 3 个动态 chunk 接入 loadChunkWithRetry", () => {
    const zipPath = path.join(ROOT, "package.zip");
    const distDir = path.join(ROOT, "dist");
    if (fs.existsSync(zipPath)) {
        const zipBuf = fs.readFileSync(zipPath);
        const entries = listZipEntryNames(zipBuf);
        assert.ok(entries.length >= 16);
        for (const entry of entries) {
            const diskPath = path.join(distDir, entry);
            assert.ok(fs.existsSync(diskPath), `dist/ 缺少 package.zip 条目 ${entry}`);
            const diskBuf = fs.readFileSync(diskPath);
            const zipEntryBuf = readZipEntry(zipBuf, entry);
            assert.equal(diskBuf.equals(zipEntryBuf), true, `dist/${entry} 与 package.zip 条目字节不一致`);
        }
    }

    const platformSurfaceSrc = readSourceFile("src/runtime/platform-surface-host.ts");
    const lifecycleSrc = readSourceFile("src/runtime/lifecycle-commands.ts");

    assert.match(platformSurfaceSrc, /loadChunkWithRetry\s*\(/);
    assert.match(lifecycleSrc, /__webpack_public_path__\s*=/);
});

test("P0-2: FloatingBallService.persistPosition 写入 floatingBall.position[surface] 并经 normalizeSettings 保留", () => {
    let settings = normalizeSettings({});
    const service = createFloatingBallService({
        bridge: createHostBridge({
            fetchKernelJson: async () => null,
            getAllTabs: () => [],
            getActiveTab: () => null,
            openTab: () => {},
            withDocLock: async (_id, fn) => fn(),
            showNotice: () => {},
        }),
        storage: createTieredStorageEngine({driver: {loadData: async () => null, saveData: async () => {}}}),
        disposer: createDisposerRegistry(),
        isMobile: () => false,
        getSettings: () => settings,
        updateSettings: (patch) => {
            settings = normalizeSettings({...settings, ...patch});
        },
        getQuickActions: () => [],
    });

    service.persistPosition("desktop", {edge: "left", yRatio: 0.25});
    assert.deepEqual(settings.floatingBall.position.desktop, {edge: "left", yRatio: 0.25});
    assert.equal(settings.floatingBall.desktop, undefined, "不得写入错误的 floatingBall[surface].position 路径");
});

test("P0-5: MruTracker 在 Tier 2 加载完成前触发写入不会清空既有磁盘历史", async () => {
    const existingOpen = [{key: "20261124000001-aaaaaaa", rootId: "20261124000001-aaaaaaa", title: "Old Open", ts: 1000}];
    const existingClosed = [{rootId: "20261124000002-bbbbbbb", title: "Old Closed", closedAt: 900}];
    const saved = {};
    const storeData = {};
    let resolveTier2;
    const tier2Gate = new Promise((r) => { resolveTier2 = r; });

    const storage = createTieredStorageEngine({
        driver: {
            loadData: async (k) => storeData[k],
            saveData: async (k, v) => { saved[k] = v; },
        },
        tier2Loader: async () => {
            await tier2Gate;
            storeData[HISTORY_KEY] = [...existingOpen];
            storeData[CLOSED_HISTORY_KEY] = [...existingClosed];
            return {
                [HISTORY_KEY]: [...existingOpen],
                [CLOSED_HISTORY_KEY]: [...existingClosed],
            };
        },
    });

    const tracker = new MruTracker({
        bridge: createHostBridge({
            fetchKernelJson: async () => null,
            getAllTabs: () => [],
            getActiveTab: () => null,
            openTab: () => {},
            withDocLock: async (_id, fn) => fn(),
            showNotice: () => {},
        }),
        storage,
        isMobile: () => false,
        getData: (k) => storeData[k],
        setData: (k, v) => { storeData[k] = v; },
    });

    const recordPromise = tracker.recordOpenHistory("20261124000003-ccccccc", "20261124000003-ccccccc", "New Doc");
    // 在 Tier 2 尚未 resolve 前，磁盘历史不得被空数组覆写
    assert.equal(storeData[HISTORY_KEY], undefined);
    resolveTier2();
    await recordPromise;
    await storage.flush();

    const merged = tracker.getOpenHistory();
    assert.equal(merged.length, 2, "原有历史与新增记录必须合并保留");
    assert.ok(merged.some((it) => it.key === "20261124000001-aaaaaaa"));
    assert.ok(merged.some((it) => it.key === "20261124000003-ccccccc"));
});

test("P0-3: openActivityStreamDialog 转义全部动态文本并拦截非法 linkBlockId", () => {
    const src = readSourceFile("src/runtime/selection-actions-host.ts");
    assert.match(src, /const esc = \(v: unknown\) => this\.escapeAttr\(String\(v \?\? ""\)\)/);
    assert.match(src, /esc\(r\?\.timeStr\)/);
    assert.match(src, /esc\(r\?\.source\)/);
    assert.match(src, /esc\(r\?\.title\)/);
    assert.match(src, /BLOCK_ID_RE\.test\(rawLinkId\)/);
});

test("P0-4: dumpData 脱敏 snippetGist.token 且 restoreData 不以空 token 覆写现存密钥", async () => {
    const src = readSourceFile("src/runtime/storage-sync.ts");
    assert.match(src, /async dumpData\([\s\S]*?snippetGist[\s\S]*?token:\s*""/);
    assert.match(src, /async restoreData\([\s\S]*?!incoming\.snippetGist\.token && existingToken/);
});

test("P0-6: openMobileGroupActions 将实际关闭器注册进 activeGroupSheetClosers 并在销毁时移除遮罩", () => {
    const src = readSourceFile("src/mobile-switcher-ui.ts");
    assert.doesNotMatch(src, /activeGroupSheetClosers\.add\(unregisterGroupSheet\)/);
    assert.match(src, /activeGroupSheetClosers\.add\(forceCloseSheet\)/);
    assert.match(src, /export function registerMobileSheetCloser/);
    const hostSrc = readSourceFile("src/runtime/mobile-switcher-host.ts");
    assert.match(hostSrc, /registerMobileSheetCloser/);
});

test("P1-1: normalizeSettings 保留 groupBy='path'，移动端分组菜单与 renderMobileList 均支持 path", () => {
    const normalized = normalizeSettings({groupBy: "path"});
    assert.equal(normalized.groupBy, "path");

    const mobileSrc = readSourceFile("src/mobile-switcher-ui.ts");
    assert.match(mobileSrc, /value:\s*"path"/);
    assert.match(mobileSrc, /pathOf:\s*\(tab:\s*Tab\)\s*=>/);
    assert.match(mobileSrc, /rootPath:\s*this\.i18n\.groupRootPath/);
});

test("P1-2/P1-3/P1-4/P1-5/P1-6/P1-8/P1-10/P1-11 源码级回归守卫", () => {
    const switcherDialogSrc = readSourceFile("src/runtime/switcher-dialog.ts");
    assert.doesNotMatch(switcherDialogSrc, /if\s*\(\s*sortSelect\?\.value\s*===\s*"updatedDesc"/);
    assert.match(switcherDialogSrc, /activeSort\s*===\s*"updatedDesc"/);

    const r54Scss = readSourceFile("src/styles/_12-r54-surface-adapter.scss");
    assert.doesNotMatch(r54Scss, /\.sw__mobile-close-btn,\s*\.sw__quick-actions\s*\{\s*display:\s*none\s*!important/);
    assert.doesNotMatch(r54Scss, /\.sw__help-guide-btn,\s*\.sw__history-dd,/);

    const quickActionsSrc = readSourceFile("src/runtime/quick-actions-host.ts");
    assert.doesNotMatch(quickActionsSrc, /stack-capture|openSnippetStackDialog|getSnippetStack/);

    const indexSrc = fs.readFileSync(path.join(ROOT, "src/index.ts"), "utf8");
    assert.match(indexSrc, /if\s*\(this\.disposer\.isDisposed\)\s*this\.disposer\s*=\s*createDisposerRegistry\(\)/);
    assert.match(indexSrc, /const pendingSaves\s*=\s*this\.flushPendingSaves\(\);\s*\n\s*this\.tier2Ready\s*=\s*false;/);

    const lifecycleSrc = readSourceFile("src/runtime/lifecycle-commands.ts");
    assert.doesNotMatch(lifecycleSrc, /langKey:\s*"commandPalette"[\s\S]{0,60}hotkey:\s*"⌥⌃P"/);
    assert.match(lifecycleSrc, /langKey:\s*"commandPalette"[\s\S]{0,60}hotkey:\s*"⌥⇧⌘P"/);

    const favSrc = readSourceFile("src/runtime/favorites-host.ts");
    assert.match(favSrc, /this\.finishFavChange\(/);
    assert.match(favSrc, /if \(!this\.tier2Ready && typeof this\.ensureTier2Loaded === "function"\) await this\.ensureTier2Loaded\(\)/);
});
