"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {GIST_SECRET_SLOT, readGistSecretFromHost, saveGistSecretToHost} = require("../src/gist-secrets.ts");

function withSiyuanStub(t) {
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class {
                    constructor() { this.element = global.document ? global.document.createElement("div") : {}; }
                    destroy() {}
                },
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                getFrontend: () => "desktop",
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                openTab: async () => {},
                fetchSyncPost: async () => ({code: 0, data: null}),
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => { Module._load = origLoad; });
}

function createHostHarness(t, initialSettings, options = {}) {
    withSiyuanStub(t);
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {url: "https://localhost/"});
    const origWindow = global.window;
    const origDocument = global.document;
    const origEvent = global.Event;
    const origLog = global.__LOG_ENABLED__;
    dom.window.siyuan = {
        config: {
            secrets: {
                items: Array.isArray(options.initialSecrets) ? options.initialSecrets.map((it) => ({...it})) : [],
            },
        },
    };
    global.window = dom.window;
    global.document = dom.window.document;
    global.Event = dom.window.Event;
    global.__LOG_ENABLED__ = false;
    t.after(() => {
        if (origWindow === undefined) delete global.window; else global.window = origWindow;
        if (origDocument === undefined) delete global.document; else global.document = origDocument;
        if (origEvent === undefined) delete global.Event; else global.Event = origEvent;
        if (origLog === undefined) delete global.__LOG_ENABLED__; else global.__LOG_ENABLED__ = origLog;
        dom.window.close();
    });

    const {StorageSyncRuntime} = require("../src/runtime/storage-sync.ts");
    const {SettingsHostRuntime} = require("../src/runtime/settings-host.ts");
    const savedWrites = {};
    const setSecretsCalls = [];
    let secretWriteResult = options.secretWriteResult || null;

    const host = Object.assign(
        Object.create(StorageSyncRuntime.prototype),
        {
            isUnloading: false,
            tier2Ready: false,
            pendingSchemaStamp: false,
            isMobile: false,
            settingsCache: null,
            dataMemos: new Map(),
            data: {
                sw_settings: initialSettings,
                sw_pinned: [],
                sw_quick_actions: [],
                sw_schema_version: 2,
            },
            loadData: async (key) => host.data[key],
            saveDataDebounced: (key) => {
                savedWrites[key] = JSON.parse(JSON.stringify(host.data[key] ?? null));
            },
            queueSave: async (key, value) => {
                host.data[key] = value;
                savedWrites[key] = JSON.parse(JSON.stringify(value ?? null));
            },
            flushPendingSaves: async () => {},
            initFavCollapsed: () => {},
            captureStorageMigrationSnapshot: () => {},
            runQuickActionDefaultsMigration: () => {},
            refreshOpenSwitchers: () => {},
            refreshSidebar: () => {},
            applySkin: () => {},
            applyDensity: () => {},
            clampNum: (v, min, max, fb) => {
                const n = Number(v);
                return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
            },
            getSecret: (name) => {
                const hit = (dom.window.siyuan.config.secrets.items || []).find((it) => it && (it.name === name || it.key === name));
                return hit ? String(hit.value || "") : "";
            },
            fetchKernelJson: async (endpoint, body) => {
                if (endpoint === "/api/system/getConf") {
                    const snapshot = (dom.window.siyuan.config.secrets.items || []).map((it) => ({...it}));
                    return {code: 0, msg: "", data: {conf: {secrets: {items: snapshot}}}};
                }
                if (endpoint === "/api/setting/setSecrets") {
                    setSecretsCalls.push(JSON.parse(JSON.stringify(body)));
                    if (typeof secretWriteResult === "function") return secretWriteResult(body);
                    if (secretWriteResult) return secretWriteResult;
                    return {code: 0, msg: "", data: {items: body.items}};
                }
                return {code: 0, msg: "", data: null};
            },
        },
    );
    // 混入 SettingsHostRuntime 方法
    for (const key of Object.getOwnPropertyNames(SettingsHostRuntime.prototype)) {
        if (key === "constructor") continue;
        host[key] = SettingsHostRuntime.prototype[key];
    }
    return {
        host,
        dom,
        savedWrites,
        setSecretsCalls,
        setSecretWriteResult: (next) => { secretWriteResult = next; },
    };
}

test("Gist Token 平滑迁移：启动加载旧版明文自动一次性写入 lv_raikiri_gist_token 并擦除 sw_settings 明文", async (t) => {
    const legacyToken = "ghp_legacyPlaintextToken1234";
    const snippetId = "20261201120000-snip001";
    const gistUrl = "https://gist.github.com/user/abcdef123456";
    const {host, dom, savedWrites, setSecretsCalls} = createHostHarness(
        t,
        {
            skin: "fusion",
            snippetGist: {token: legacyToken, links: {[snippetId]: gistUrl}},
        },
        {
            initialSecrets: [{name: "other_user_secret", value: "keep-me", allowedHosts: ["api.example.com"]}],
        },
    );

    await host.initPersistentData();

    // 1. 写入 lv_raikiri_gist_token 槽位且保留其他宿主密钥
    assert.equal(setSecretsCalls.length, 1);
    const items = setSecretsCalls[0].items;
    assert.equal(items.some((it) => it.name === GIST_SECRET_SLOT && it.value === legacyToken), true);
    assert.equal(items.some((it) => it.name === "other_user_secret" && it.value === "keep-me"), true);

    // 2. sw_settings 内存与落盘 JSON 均彻底擦除明文且保留 links
    assert.equal(host.data.sw_settings.snippetGist.token, "");
    assert.equal(savedWrites.sw_settings.snippetGist.token, "");
    assert.equal(JSON.stringify(savedWrites.sw_settings).includes(legacyToken), false);
    assert.deepEqual(savedWrites.sw_settings.snippetGist.links, {[snippetId]: gistUrl});

    // 3. getSettings() 不回显明文，getGistToken() 从安全槽读取
    assert.equal(host.getSettings().snippetGist.token, "");
    assert.equal(host.getGistToken(), legacyToken);
    assert.equal(readGistSecretFromHost(host, dom.window), legacyToken);

    // 4. 再次执行迁移幂等跳过（不再重复写 setSecrets）
    const secondMigrated = await host.migrateLegacyGistToken();
    assert.equal(secondMigrated, false);
    assert.equal(setSecretsCalls.length, 1);
});

test("Gist Token 迁移失败保护：setSecrets 失败时暂不擦除旧版明文避免静默丢失，恢复后成功擦除", async (t) => {
    const legacyToken = "ghp_retrySecretToken5678";
    const {host, savedWrites, setSecretsCalls, setSecretWriteResult} = createHostHarness(t, {
        snippetGist: {token: legacyToken, links: {}},
    });

    setSecretWriteResult({code: -1, msg: "kernel readonly"});
    const failed = await host.migrateLegacyGistToken();
    assert.equal(failed, false);
    assert.equal(host.data.sw_settings.snippetGist.token, legacyToken, "迁移失败时不得提前丢弃用户旧密钥");
    assert.equal(host.getGistToken(), legacyToken);

    setSecretWriteResult(null);
    const ok = await host.migrateLegacyGistToken();
    assert.equal(ok, true);
    assert.equal(setSecretsCalls.length, 2);
    assert.equal(host.data.sw_settings.snippetGist.token, "");
    assert.equal(savedWrites.sw_settings.snippetGist.token, "");
    assert.equal(host.getGistToken(), legacyToken);
});

test("Gist Token 保存/读取/清除、后续设置保存及快照导出全程零明文落盘", async (t) => {
    const freshToken = "ghp_freshSecretToken9012";
    const snippetId = "20261201120000-snip002";
    const gistUrl = "https://gist.github.com/user/12345678abcd";
    const {host, savedWrites, setSecretsCalls} = createHostHarness(t, {
        skin: "fusion",
        snippetGist: {token: "", links: {}},
    });

    // 1. 保存新 Token 仅落安全槽，sw_settings 零明文
    const savedOk = await host.saveSnippetGistState({token: freshToken, links: {[snippetId]: gistUrl}});
    assert.equal(savedOk, true);
    assert.equal(setSecretsCalls.length, 1);
    assert.equal(host.getGistToken(), freshToken);
    assert.equal(host.data.sw_settings.snippetGist.token, "");
    assert.equal(savedWrites.sw_settings.snippetGist.token, "");
    assert.deepEqual(savedWrites.sw_settings.snippetGist.links, {[snippetId]: gistUrl});

    // 2. 更新其他设置（skin）绝不回写明文到 sw_settings
    host.updateSettings({skin: "apple"});
    assert.equal(host.data.sw_settings.snippetGist.token, "");
    assert.equal(JSON.stringify(savedWrites.sw_settings).includes(freshToken), false);
    assert.equal(host.getGistToken(), freshToken);

    // 3. dumpData / exportSnapshot / exportConfigPack 全程零明文
    const dumped = await host.dumpData();
    const snap = await host.exportSnapshot();
    const pack = host.exportConfigPack();
    assert.equal(JSON.stringify(dumped).includes(freshToken), false);
    assert.equal(JSON.stringify(snap).includes(freshToken), false);
    assert.equal(pack.includes(freshToken), false);

    // 4. 清除 Token 从安全槽摘除但保留 links
    const clearedOk = await host.saveSnippetGistState({token: "", links: {[snippetId]: gistUrl}});
    assert.equal(clearedOk, true);
    assert.equal(host.getGistToken(), "");
    assert.equal(setSecretsCalls[1].items.some((it) => it.name === GIST_SECRET_SLOT), false);
    assert.deepEqual(host.data.sw_settings.snippetGist.links, {[snippetId]: gistUrl});
});

test("saveGistSecretToHost 在只读模式拒绝写入且保留其他槽位", async (t) => {
    const {dom} = createHostHarness(t, {});
    dom.window.siyuan.isReadOnly = true;
    const roRes = await saveGistSecretToHost("ghp_readonlyTest1234", {
        hostWindow: dom.window,
        postKernel: async () => { throw new Error("must not call setSecrets when readonly"); },
    });
    assert.equal(roRes.ok, false);
    assert.equal(roRes.readOnlyFallback, true);
});

test("B4 saveGistSecretToHost 走共享 lv-secret-host 锁与 getConf 回读：并发双写者双方槽位均保留", async (t) => {
    const {dom} = createHostHarness(t, {}, {
        initialSecrets: [{name: "existing_slot", value: "keep-me", allowedHosts: null}],
    });
    const {installLvSecretHost} = require("../src/libs/lv-secret-host.ts");
    let serverItems = [{name: "existing_slot", value: "keep-me", allowedHosts: null}];
    const makePostKernel = (delayMs) => async (endpoint, payload) => {
        if (endpoint === "/api/system/getConf") {
            if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
            return {code: 0, msg: "", data: {conf: {secrets: {items: serverItems.map((it) => ({...it}))}}}};
        }
        if (endpoint === "/api/setting/setSecrets") {
            serverItems = payload.items.map((it) => ({...it}));
            return {code: 0, msg: "", data: {items: serverItems.map((it) => ({...it}))}};
        }
        return {code: 0, msg: "", data: null};
    };
    const otherSession = installLvSecretHost({owner: "other-plugin", allowedSlots: ["other_slot"]});
    t.after(() => otherSession.dispose());
    const otherFetch = async (url, init) => {
        const res = await makePostKernel(0)(url, JSON.parse(String(init?.body || "{}")));
        return {ok: true, status: 200, json: async () => res};
    };
    const [rGist, rOther] = await Promise.all([
        saveGistSecretToHost("ghp_concurrentToken77", {hostWindow: dom.window, postKernel: makePostKernel(15)}),
        otherSession.saveSlots({other_slot: "other-value"}, {fetch: otherFetch}),
    ]);
    assert.equal(rGist.ok, true);
    assert.equal(rOther.ok, true);
    assert.deepEqual(
        serverItems.map((it) => `${it.name}=${it.value}`).sort(),
        ["existing_slot=keep-me", `${GIST_SECRET_SLOT}=ghp_concurrentToken77`, "other_slot=other-value"].sort(),
    );
});
