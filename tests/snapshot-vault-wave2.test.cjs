const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const {JSDOM} = require("jsdom");

const ROOT = path.resolve(__dirname, "..");

function withSiyuanStub(t) {
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Plugin: class {},
                Dialog: class {
                    constructor() {
                        this.element = global.document ? global.document.createElement("div") : {};
                    }
                    destroy() {}
                },
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                getFrontend: () => "desktop",
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                openTab: async () => {},
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => { Module._load = origLoad; });
}

function createRuntimeHost(StorageSyncRuntime, initialData = {}) {
    const saved = {};
    const host = Object.assign(Object.create(StorageSyncRuntime.prototype), {
        isUnloading: false,
        tier2Ready: true,
        data: structuredClone(initialData),
        dataMemos: new Map(),
        settingsCache: null,
        storage: {
            saveDataDebounced(key, val) { saved[key] = val; },
            queueSave: async (key, val) => { saved[key] = val; },
            flush: async () => {},
        },
        ensureTier2Loaded: async () => {},
        getSettings() {
            const raw = this.data.sw_settings || {};
            return {
                skin: "fusion",
                columns: 0,
                thumbHeight: 128,
                snippetGist: {token: "", links: {}, ...(raw.snippetGist || {})},
                ...raw,
            };
        },
        updateSettings(patch) {
            this.data.sw_settings = {...this.getSettings(), ...patch};
            this.settingsCache = null;
            this.saveDataDebounced("sw_settings");
        },
        initFavCollapsed() {},
        scheduleSidebarRefresh() {},
        refreshOpenSwitchers() {},
        refreshFloatingBallPanels() {},
        workbench: {
            listModules: () => [
                {
                    moduleId: "external-movie-tmdb",
                    title: "电影推荐",
                    configSchema: [
                        {key: "tmdbKey", label: "TMDB Key", type: "secret", defaults: ""},
                        {key: "apiKey", label: "API Key", type: "secret", defaults: ""},
                    ],
                },
            ],
        },
    });
    return {host, saved};
}

test("Wave2: lvSnapshotVault 注册、全量无损导出、显式 Gist 槽保护与空库计数 0", async (t) => {
    withSiyuanStub(t);
    const {lvSnapshotVault} = require("../src/libs/lv-notice-kit.ts");
    const {StorageSyncRuntime} = require("../src/runtime/storage-sync.ts");

    t.after(() => {
        lvSnapshotVault.unregister("siyuan-speed-switch");
        lvSnapshotVault.cancelScheduledBackups();
    });

    // 1. 空库计数为 0
    const {host: emptyHost} = createRuntimeHost(StorageSyncRuntime, {});
    const emptyAdapter = emptyHost.createSnapshotVaultAdapter();
    assert.equal(emptyAdapter.pluginId, "siyuan-speed-switch");
    assert.equal(emptyAdapter.label, "小驴雷切");
    assert.equal(emptyAdapter.schemaVersion, 1);

    const emptySnap = await emptyAdapter.exportSnapshot();
    assert.equal(emptyAdapter.countRecords(emptySnap), 0);
    assert.equal(emptyAdapter.countRecords({}), 0);

    // 2. 含多类数据与显式 Gist 凭据时，完整导出工作上下文（KIT-02 无损；仅显式 Gist 槽置空）
    const {host, saved} = createRuntimeHost(StorageSyncRuntime, {
        sw_schema_version: 1,
        sw_favorites: [
            {key: "20260101000000-abcdef1", rootId: "20260101000000-abcdef1", title: "Fav 1", group: "G1"},
            {key: "20260101000000-abcdef2", rootId: "20260101000000-abcdef2", title: "Fav 2", group: "G1"},
        ],
        sw_fav_groups: ["G1"],
        sw_fav_collapsed: ["G1"],
        sw_pinned: ["20260101000000-abcdef1"],
        sw_quick_actions: [
            {id: "search", label: "搜索", kind: "builtin", value: "search", targets: ["desktop"], order: 1, enabled: true},
        ],
        sw_document_sets: {
            schemaVersion: 1,
            sets: [
                {setId: "set-1", name: "工作集", entries: [{rootId: "20260101000000-abcdef1", title: "Fav 1", index: 0}]},
            ],
        },
        sw_home_state: {
            schemaVersion: 1,
            defaultsVersion: 2,
            instances: [
                {
                    instanceId: "inst-miniflux",
                    moduleId: "external-rss-miniflux",
                    enabled: true,
                    config: {
                        endpoint: "https://rss.example.com",
                        token: "mf_secret_token",
                        "X-Auth-Token": "x_auth_secret_123",
                        limit: 10,
                    },
                },
                {
                    instanceId: "inst-github",
                    moduleId: "external-github-contrib",
                    enabled: true,
                    config: {username: "xiaolv", token: "ghp_1234567890abcdef"},
                },
                {
                    instanceId: "inst-tmdb",
                    moduleId: "external-movie-tmdb",
                    enabled: true,
                    config: {tmdbKey: "tmdb_key_999", apiKey: "sk-1234567890abcdef", aiKey: "sk-ai99999999", region: "CN"},
                },
            ],
            layouts: {desktop: [{instanceId: "inst-miniflux", x: 0, y: 0, w: 4, h: 3, collapsed: false}], sidebar: [], mobile: []},
        },
        sw_snippet_groups: {
            version: 1,
            groups: [{id: "sg-1", name: "排版", collapsed: false}],
            assignments: [{snippetId: "20260101000000-snip001", groupId: "sg-1"}],
            view: "tree",
            showUngrouped: true,
        },
        sw_settings: {
            skin: "apple",
            snippetGist: {token: "ghp_gistSecretToken12345", links: {}},
            aiKey: "sk-settingsSecret999999",
        },
    });

    const adapter = host.createSnapshotVaultAdapter();
    const unregister = lvSnapshotVault.register(adapter);
    assert.ok(lvSnapshotVault.getAdapters().some((a) => a.pluginId === "siyuan-speed-switch"));

    const snap = await adapter.exportSnapshot();
    const serialized = JSON.stringify(snap);

    // 确认核心数据存在
    assert.equal(snap.favorites.length, 2);
    assert.deepEqual(snap.favGroups, ["G1"]);
    assert.deepEqual(snap.favCollapsed, ["G1"]);
    assert.equal(snap.quickActions.length, 1);
    assert.equal(snap.documentSets.sets.length, 1);
    assert.equal(snap.homeState.instances.length, 3);
    assert.equal(snap.snippetGroups.groups.length, 1);
    assert.equal(snap.settings.skin, "apple");

    // 精确计数：2 收藏 + 1 快捷 + 1 文档集 + 3 主页组件 = 7
    assert.equal(adapter.countRecords(snap), 7);

    // KIT-02：显式 Gist 槽仍不导出；homeState/settings 普通字段与文本改为无损保留
    assert.equal(snap.settings.snippetGist.token, "", "显式 Gist Token 槽仍置空");
    assert.equal(serialized.includes("ghp_gistSecretToken12345"), false, "显式 Gist Token 不得进入快照");
    assert.equal(snap.settings.aiKey, "sk-settingsSecret999999", "settings 普通 aiKey 字段无损保留");
    assert.equal(snap.homeState.instances[0].config.token, "mf_secret_token", "homeState 普通配置文本无损保留");
    assert.equal(snap.homeState.instances[0].config["X-Auth-Token"], "x_auth_secret_123");
    assert.equal(snap.homeState.instances[1].config.token, "ghp_1234567890abcdef");
    assert.equal(snap.homeState.instances[2].config.tmdbKey, "tmdb_key_999");
    assert.equal(snap.homeState.instances[2].config.apiKey, "sk-1234567890abcdef");
    assert.equal(snap.homeState.instances[2].config.aiKey, "sk-ai99999999");
    for (const preserved of [
        "mf_secret_token",
        "x_auth_secret_123",
        "ghp_1234567890abcdef",
        "tmdb_key_999",
        "sk-1234567890abcdef",
        "sk-ai99999999",
        "sk-settingsSecret999999",
    ]) {
        assert.ok(serialized.includes(preserved), `KIT-02 snapshot must preserve ordinary text/field: ${preserved}`);
    }

    // 3. previewDiff 可读摘要
    const diff = await adapter.previewDiff({
        favorites: [{key: "k1", title: "A"}],
        quickActions: [],
        documentSets: {sets: []},
        homeState: {instances: []},
    });
    assert.equal(diff.currentCount, 7);
    assert.equal(diff.incomingCount, 1);
    assert.match(diff.summary, /收藏 2→1/);

    // 4. importMerge 幂等合并恢复 + 脏结构拦截 + 本地密钥保留
    assert.equal(await adapter.importMerge(null), false);
    assert.equal(await adapter.importMerge([]), false);

    const incoming = {
        favorites: [
            {key: "20260101000000-abcdef1", rootId: "20260101000000-abcdef1", title: "Fav 1", group: "G1"},
            {key: "20260101000000-abcdef3", rootId: "20260101000000-abcdef3", title: "Fav 3", group: "G2"},
            {bad: true}, // 脏条目应被 sanitize 拦截丢弃
        ],
        favGroups: ["G1", "G2"],
        favCollapsed: ["G2"],
        pinned: ["20260101000000-abcdef3"],
        quickActions: [
            {id: "journal", label: "日记", kind: "builtin", value: "journal", targets: ["desktop"], order: 2, enabled: true},
        ],
        documentSets: {
            schemaVersion: 1,
            sets: [
                {setId: "set-2", name: "新工作集", entries: [{rootId: "20260101000000-abcdef3", title: "Fav 3", index: 0}]},
            ],
        },
        homeState: {
            schemaVersion: 1,
            instances: [
                {instanceId: "inst-miniflux", moduleId: "external-rss-miniflux", enabled: true, config: {endpoint: "https://rss.example.com", token: "", limit: 10}},
                {instanceId: "inst-clock", moduleId: "external-local-time", enabled: true, config: {}},
            ],
            layouts: {desktop: [{instanceId: "inst-clock", x: 4, y: 0, w: 4, h: 3, collapsed: false}]},
        },
        snippetGroups: {
            version: 1,
            groups: [{id: "sg-2", name: "卡片", collapsed: true}],
            assignments: [{snippetId: "20260101000000-snip002", groupId: "sg-2"}],
        },
        settings: {
            snippetGist: {token: "", links: {}},
        },
    };

    const ok1 = await adapter.importMerge(incoming);
    assert.equal(ok1, true);
    assert.equal(host.data.sw_favorites.length, 3);
    assert.deepEqual(host.data.sw_fav_groups, ["G1", "G2"]);
    assert.deepEqual(host.data.sw_fav_collapsed, ["G1", "G2"]);
    assert.deepEqual(host.data.sw_pinned, ["20260101000000-abcdef1", "20260101000000-abcdef3"]);
    assert.equal(host.data.sw_quick_actions.length, 2);
    assert.equal(host.data.sw_document_sets.sets.length, 2);
    assert.equal(host.data.sw_settings.snippetGist.token, "ghp_gistSecretToken12345");
    assert.equal(host.data.sw_snippet_groups.groups.length, 2);

    // 幂等二次合并：条数不变
    const beforeRepeat = JSON.stringify(host.data);
    const ok2 = await adapter.importMerge(incoming);
    assert.equal(ok2, true);
    assert.equal(JSON.stringify(host.data), beforeRepeat);
    assert.ok(saved.sw_favorites);

    // 5. 核心配置保存触发节流 scheduleAutoBackup，onunload 注销清理
    let scheduledId = "";
    const origSched = lvSnapshotVault.scheduleAutoBackup;
    lvSnapshotVault.scheduleAutoBackup = (id) => { scheduledId = id; };
    t.after(() => { lvSnapshotVault.scheduleAutoBackup = origSched; });
    host.vaultCleaner = unregister;
    host.lastVaultScheduleAt = 0;
    host.saveDataDebounced("sw_favorites");
    assert.equal(scheduledId, "siyuan-speed-switch");

    unregister();
    lvSnapshotVault.unregister("siyuan-speed-switch");
    assert.equal(lvSnapshotVault.getAdapters().some((a) => a.pluginId === "siyuan-speed-switch"), false);
});

test("Wave2: 设置页挂载容灾备份与跨机恢复向导按钮，并正确触发 lvSnapshotVault", async (t) => {
    withSiyuanStub(t);
    const dom = new JSDOM("<!doctype html><html><body></body></html>");
    const prevWin = global.window;
    const prevDoc = global.document;
    global.window = dom.window;
    global.document = dom.window.document;
    t.after(() => {
        global.window = prevWin;
        global.document = prevDoc;
        dom.window.close();
    });

    const {lvSnapshotVault} = require("../src/libs/lv-notice-kit.ts");
    const {buildSettingsStorage} = require("../src/settings-sections.ts");
    const zh = JSON.parse(fs.readFileSync(path.join(ROOT, "src/i18n/zh-CN.json"), "utf8"));

    let backupCalled = "";
    let wizardOpened = false;
    const origRunBackupNow = lvSnapshotVault.runBackupNow;
    const origOpenWizard = lvSnapshotVault.openRestoreWizardDialog;
    lvSnapshotVault.runBackupNow = async (pid) => {
        backupCalled = pid;
        return {ok: true, pluginId: pid, snapshotRevision: 3, recordCount: 5};
    };
    lvSnapshotVault.openRestoreWizardDialog = async () => {
        wizardOpened = true;
    };
    t.after(() => {
        lvSnapshotVault.runBackupNow = origRunBackupNow;
        lvSnapshotVault.openRestoreWizardDialog = origOpenWizard;
    });

    const fakeHost = {
        i18n: zh,
        isUnloading: false,
        data: {},
        exportConfigPack: () => "{}",
        getSettings: () => ({}),
        measureStorageUsage: async () => [],
        getStorageSchemaHealth: () => ({stored: 1, current: 1, downgradeFrom: null}),
        settingItem: (title, desc, control) => {
            const el = dom.window.document.createElement("div");
            if (control) el.appendChild(control);
            return el;
        },
        clearThumbCache: () => {},
    };

    const el = buildSettingsStorage.call(fakeHost);
    const backupBtn = el.querySelector('[data-action="vault-backup-now"]');
    const wizardBtn = el.querySelector('[data-action="vault-restore-wizard"]');
    assert.ok(backupBtn, "设置页必须挂载立即备份到容灾中心按钮");
    assert.ok(wizardBtn, "设置页必须挂载全生态跨机恢复向导按钮");
    assert.equal(backupBtn.textContent, zh.vaultBackupNow);
    assert.equal(wizardBtn.textContent, zh.vaultRestoreWizard);

    backupBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(backupCalled, "siyuan-speed-switch");

    wizardBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(wizardOpened, true);
});

test("Wave2: AI 隐私闸门与焦点陷阱 IME / 浮层菜单兼容守卫", async (t) => {
    const dom = new JSDOM('<!doctype html><html><body><div id="commonMenu" class="b3-menu fn__none"><button id="menuBtn">m</button></div><div id="dialog" class="sw-platform-dialog"><button class="b3-dialog__close">X</button><input id="inp" /><button id="btn2">B</button></div></body></html>');
    const prevWin = global.window;
    const prevDoc = global.document;
    global.window = dom.window;
    global.document = dom.window.document;
    t.after(() => {
        global.window = prevWin;
        global.document = prevDoc;
        delete globalThis.__LV_AI_GATE__;
        dom.window.close();
    });

    // 1. trapDialogFocus 对 IME keyCode=229 与原生菜单放行
    const {trapDialogFocus} = require("../src/platform-dom.js");
    const dialog = dom.window.document.getElementById("dialog");
    const inp = dom.window.document.getElementById("inp");
    const closeBtn = dialog.querySelector(".b3-dialog__close");
    let closed = false;
    closeBtn.addEventListener("click", () => { closed = true; });
    const cleanup = trapDialogFocus(dialog);
    inp.focus();

    const imeEsc = new dom.window.KeyboardEvent("keydown", {key: "Escape", keyCode: 229, bubbles: true, cancelable: true});
    inp.dispatchEvent(imeEsc);
    assert.equal(closed, false, "IME 合成期 (keyCode=229) 按 Esc 必须放行");

    const commonMenu = dom.window.document.getElementById("commonMenu");
    commonMenu.classList.remove("fn__none");
    const menuEsc = new dom.window.KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true});
    inp.dispatchEvent(menuEsc);
    assert.equal(closed, false, "原生菜单打开时按 Esc 必须优先让路");
    commonMenu.classList.add("fn__none");
    cleanup();

    // 2. snippet-studio-ai 经由 assertLvAiChannelAllowed 闸门
    const {createSnippetAIClient} = require("../src/snippet-studio-ai.js");
    const {assertLvAiChannelAllowed, LvAiPolicyBlockedError} = require("../src/libs/lv-ai-gate.ts");
    let gateCalled = false;
    globalThis.__LV_AI_GATE__ = {
        assertLvAiChannelAllowed(ctx) {
            gateCalled = true;
            return assertLvAiChannelAllowed(ctx);
        },
    };
    const client = createSnippetAIClient({
        fetchImpl: async () => ({
            status: 200,
            ok: true,
            headers: new Map([["Content-Type", "text/event-stream"]]),
            body: {
                getReader() {
                    const chunks = [new TextEncoder().encode('event: content\ndata: {"token":".a{color:red}"}\n\nevent: done\ndata: {"finishReason":"stop"}\n\n')];
                    return {
                        read: async () => chunks.length ? {done: false, value: chunks.shift()} : {done: true},
                        cancel: async () => {},
                    };
                },
            },
        }),
    });
    const out = await client.generate({type: "css", instruction: "test", mode: "generate"});
    assert.equal(gateCalled, true, "snippet AI 必须经过 assertLvAiChannelAllowed 统一闸门");
    assert.equal(out.content, ".a{color:red}");

    globalThis.__LV_AI_GATE__ = {
        assertLvAiChannelAllowed() {
            throw new LvAiPolicyBlockedError("ai_siyuan_only", "siyuan-speed-switch", "user_custom");
        },
    };
    await assert.rejects(
        () => client.generate({type: "css", instruction: "test", mode: "generate"}),
        (err) => err && err.name === "LvAiPolicyBlockedError",
    );
});
