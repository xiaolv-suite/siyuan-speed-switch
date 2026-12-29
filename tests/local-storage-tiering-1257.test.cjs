// T-W1-12：思源防频繁同步首期止血——L0a localStorage（≤50KB）/ L0b IndexedDB LRU（≤20MB）
// 分层存储、TieredStorageEngine 内容哈希短路 + 5s 防抖、静置 60s 零同步写盘契约。
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");
const store = require("../src/util.js");
const {MRU_KEY, HISTORY_KEY, CLOSED_HISTORY_KEY, FAV_COLLAPSED_KEY, THUMB_CACHE_KEY, RELATED_SWR_KEY, SETTINGS_KEY, SAVE_DEBOUNCE_MS} = require("../src/constants.ts");

function createFakeIndexedDB() {
    const databases = new Map();
    return {
        databases,
        open(name, version) {
            const request = {result: null, error: null, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null};
            queueMicrotask(() => {
                let db = databases.get(name);
                if (!db) {
                    const stores = new Map();
                    db = {
                        name,
                        version,
                        _stores: stores,
                        objectStoreNames: {contains: (storeName) => stores.has(storeName)},
                        createObjectStore(storeName) {
                            stores.set(storeName, new Map());
                            return {name: storeName};
                        },
                        transaction(storeName) {
                            const map = stores.get(storeName);
                            const tx = {oncomplete: null, onerror: null, onabort: null, error: null};
                            let completed = false;
                            const complete = () => {
                                if (completed) return;
                                completed = true;
                                setTimeout(() => { if (typeof tx.oncomplete === "function") tx.oncomplete(); }, 0);
                            };
                            const makeRequest = (fn) => {
                                const req = {result: undefined, error: null, onsuccess: null, onerror: null};
                                queueMicrotask(() => {
                                    req.result = fn();
                                    if (typeof req.onsuccess === "function") req.onsuccess();
                                });
                                complete();
                                return req;
                            };
                            tx.objectStore = () => ({
                                get: (key) => makeRequest(() => {
                                    const value = map.get(key);
                                    return value === undefined ? undefined : structuredClone(value);
                                }),
                                getAll: () => makeRequest(() => [...map.values()].map((value) => structuredClone(value))),
                                put: (record) => {
                                    map.set(record.key, structuredClone(record));
                                    complete();
                                    return {onsuccess: null, onerror: null};
                                },
                                delete: (key) => {
                                    map.delete(key);
                                    complete();
                                    return {onsuccess: null, onerror: null};
                                },
                            });
                            return tx;
                        },
                        close() {},
                    };
                    databases.set(name, db);
                    request.result = db;
                    if (typeof request.onupgradeneeded === "function") request.onupgradeneeded();
                } else {
                    request.result = db;
                }
                if (typeof request.onsuccess === "function") request.onsuccess();
            });
            return request;
        },
    };
}

function createMemoryLocalStorage() {
    const mem = new Map();
    return {
        mem,
        getItem: (key) => (mem.has(key) ? mem.get(key) : null),
        setItem: (key, value) => { mem.set(key, String(value)); },
        removeItem: (key) => { mem.delete(key); },
    };
}

function createLegacyHooks(legacy, calls) {
    return {
        legacyLoad: async (key) => {
            calls.load.push(key);
            return Object.prototype.hasOwnProperty.call(legacy, key) ? legacy[key] : null;
        },
        legacySave: async (key, value) => {
            calls.save.push(key);
            legacy[key] = value;
        },
        legacyRemove: async (key) => {
            calls.remove.push(key);
            delete legacy[key];
        },
    };
}

test("T-W1-12 L0a/L0b 常量与层归属：小状态 ≤50KB localStorage，大缓存 ≤20MB IndexedDB", () => {
    assert.equal(store.DEVICE_LOCAL_MAX_TOTAL_BYTES, 50 * 1024);
    assert.equal(store.INDEXEDDB_CACHE_MAX_BYTES, 20 * 1024 * 1024);
    assert.deepEqual([...store.DEVICE_LOCAL_KEYS].sort(), [MRU_KEY, HISTORY_KEY, CLOSED_HISTORY_KEY, FAV_COLLAPSED_KEY].sort());
    assert.deepEqual([...store.INDEXEDDB_CACHE_KEYS].sort(), [THUMB_CACHE_KEY, RELATED_SWR_KEY].sort());
    assert.equal(store.isDeviceLocalKey(THUMB_CACHE_KEY), false);
    assert.equal(store.isDeviceLocalKey(RELATED_SWR_KEY), false);
    assert.equal(store.isIndexedDbCacheKey(THUMB_CACHE_KEY), true);
    assert.equal(store.isIndexedDbCacheKey(RELATED_SWR_KEY), true);
});

test("T-W1-12 L0b：缩略图/关联 SWR 迁移插件独立 IndexedDB，不落 localStorage，并清理旧副本", async (t) => {
    const fakeIdb = createFakeIndexedDB();
    const ls = createMemoryLocalStorage();
    const prevWindow = global.window;
    global.window = {localStorage: ls, indexedDB: fakeIdb};
    t.after(() => { if (prevWindow === undefined) delete global.window; else global.window = prevWindow; });

    const calls = {load: [], save: [], remove: []};
    const legacy = {};
    const hooks = createLegacyHooks(legacy, calls);

    // 旧 sync P1 曾把缩略图放 localStorage：读取时必须迁移到 IDB 并删除 localStorage 副本
    const bigThumb = {r: {html: `<p>${"x".repeat(60 * 1024)}</p>`, title: "t", ts: 1}};
    ls.setItem(`siyuan-speed-switch:local:${THUMB_CACHE_KEY}`, JSON.stringify(bigThumb));
    const loadedThumb = await store.loadWithDeviceLocal(THUMB_CACHE_KEY, hooks);
    assert.deepEqual(loadedThumb, bigThumb);
    assert.deepEqual(calls.load, [], "迁移时优先读取旧 localStorage 缓存，不读同步 petal");
    assert.deepEqual(calls.save, [], "迁移不得写同步 petal");
    assert.equal(ls.getItem(`siyuan-speed-switch:local:${THUMB_CACHE_KEY}`), null,
        "大缓存严禁继续留在 localStorage，迁移成功后必须清理旧副本");
    const idbThumb = await store.readIndexedDbCache(THUMB_CACHE_KEY);
    assert.equal(idbThumb.found, true);
    assert.equal(idbThumb.value.r.html.length, bigThumb.r.html.length);

    // 再次读取直接命中 IDB
    const reloadedThumb = await store.loadWithDeviceLocal(THUMB_CACHE_KEY, hooks);
    assert.equal(reloadedThumb.r.title, "t");
    assert.deepEqual(calls.load, [], "IDB 命中后不再读旧同步文件");

    // 写入大缓存直接进 IDB，绝不进 localStorage 或 petal
    const nextThumb = {r2: {html: "<p>new</p>", title: "t2", ts: 2}};
    assert.equal(await store.saveWithDeviceLocal(THUMB_CACHE_KEY, nextThumb, hooks), true);
    assert.deepEqual(calls.save, [], "大缓存保存不得写同步 petal");
    assert.equal(ls.getItem(`siyuan-speed-switch:local:${THUMB_CACHE_KEY}`), null);
    assert.deepEqual((await store.readIndexedDbCache(THUMB_CACHE_KEY)).value, nextThumb);

    // 关联 SWR 旧 petal 文件迁移到 IDB 并清理旧同步文件
    const swr = {version: 1, entries: [{rootId: "20260101000000-aaaaaaa", at: 1, projection: {items: [], counts: {backlinks: 0, mentions: 0, shown: 0}, truncated: false}}]};
    legacy[RELATED_SWR_KEY] = swr;
    assert.deepEqual(await store.loadWithDeviceLocal(RELATED_SWR_KEY, hooks), swr);
    assert.ok(calls.remove.includes(RELATED_SWR_KEY), "迁移成功后必须清理旧同步 petal 文件");
    assert.deepEqual(calls.save, []);
    calls.load.length = 0;
    assert.deepEqual(await store.loadWithDeviceLocal(RELATED_SWR_KEY, hooks), swr);
    assert.deepEqual(calls.load, [], "关联 SWR 再次读取命中 IDB");
    await store.saveWithDeviceLocal(RELATED_SWR_KEY, {version: 1, entries: []}, hooks);
    assert.deepEqual(calls.save, [], "关联 SWR 保存不得写同步 petal");

    // IndexedDB 不可用/写入失败时回落旧同步存储，避免丢数据
    global.window = {localStorage: ls, indexedDB: null};
    legacy[THUMB_CACHE_KEY] = {r: {html: "<p>fallback</p>", title: "f", ts: 3}};
    await store.saveWithDeviceLocal(THUMB_CACHE_KEY, legacy[THUMB_CACHE_KEY], hooks);
    assert.deepEqual(calls.save.slice(-1), [THUMB_CACHE_KEY], "IDB 不可用时大缓存回落同步存储保底");
});

test("T-W1-12 L0b LRU：超过 20MB 淘汰最久未访问记录，单条超限拒绝写入", async (t) => {
    const fakeIdb = createFakeIndexedDB();
    const prevWindow = global.window;
    global.window = {localStorage: createMemoryLocalStorage(), indexedDB: fakeIdb};
    t.after(() => { if (prevWindow === undefined) delete global.window; else global.window = prevWindow; });

    assert.equal(await store.writeIndexedDbCache("seed", {ok: true}), true);
    const db = fakeIdb.databases.get("siyuan-speed-switch-l0b");
    assert.ok(db, "必须使用插件独立 IndexedDB 库");
    const cacheMap = db._stores.get("lru_cache");
    assert.ok(cacheMap, "必须建立 lru_cache object store");
    cacheMap.clear();
    cacheMap.set("old-entry", {key: "old-entry", raw: "\"old\"", bytes: 12 * 1024 * 1024, lastAccess: 10, accessSeq: 1});
    cacheMap.set("newer-entry", {key: "newer-entry", raw: "\"newer\"", bytes: 9 * 1024 * 1024, lastAccess: 20, accessSeq: 2});

    assert.equal(await store.writeIndexedDbCache("fresh-entry", {fresh: true}), true);
    assert.equal(cacheMap.has("old-entry"), false, "超 20MB 时必须淘汰最久未访问的旧记录");
    assert.equal(cacheMap.has("newer-entry"), true);
    assert.equal(cacheMap.has("fresh-entry"), true);

    const totalBytes = [...cacheMap.values()].reduce((sum, record) => sum + record.bytes, 0);
    assert.ok(totalBytes <= store.INDEXEDDB_CACHE_MAX_BYTES, `IndexedDB 缓存总量必须 ≤20MB（当前 ${totalBytes}）`);

    const oversized = {blob: "y".repeat(store.INDEXEDDB_CACHE_MAX_BYTES + 1)};
    assert.equal(await store.writeIndexedDbCache("too-big", oversized), false, "单条超过 20MB 必须拒绝写入");
    assert.equal(cacheMap.has("too-big"), false);
});

test("T-W1-12 L0a：localStorage 50KB 总限额与 try/catch 降级", async (t) => {
    const ls = createMemoryLocalStorage();
    const prevWindow = global.window;
    global.window = {localStorage: ls, indexedDB: null};
    t.after(() => { if (prevWindow === undefined) delete global.window; else global.window = prevWindow; });
    const calls = {load: [], save: [], remove: []};
    const legacy = {};
    const hooks = createLegacyHooks(legacy, calls);

    const first = ["a".repeat(30 * 1024)];
    const second = [{key: "20260101000000-aaaaaaa", rootId: "20260101000000-aaaaaaa", title: "b".repeat(21 * 1024), ts: 1}];
    assert.equal(await store.saveWithDeviceLocal(MRU_KEY, first, hooks), true);
    await store.saveWithDeviceLocal(HISTORY_KEY, second, hooks);
    assert.deepEqual(calls.save, [HISTORY_KEY], "总限额超过 50KB 的第二项必须回落同步存储，不能挤爆 localStorage");
    assert.equal(ls.getItem(`siyuan-speed-switch:local:${HISTORY_KEY}`), null);
    const used = [MRU_KEY, HISTORY_KEY, CLOSED_HISTORY_KEY, FAV_COLLAPSED_KEY]
        .map((key) => ls.getItem(`siyuan-speed-switch:local:${key}`) || "")
        .reduce((sum, raw) => sum + Buffer.byteLength(raw, "utf8"), 0);
    assert.ok(used <= store.DEVICE_LOCAL_MAX_TOTAL_BYTES);

    // localStorage 抛异常（QuotaExceeded / 隐私模式）时安全降级不抛错
    global.window = {localStorage: {
        getItem: () => { throw new Error("blocked"); },
        setItem: () => { throw new Error("QuotaExceededError"); },
        removeItem: () => { throw new Error("blocked"); },
    }};
    assert.equal(await store.saveWithDeviceLocal(FAV_COLLAPSED_KEY, ["G1"], hooks), undefined);
    assert.deepEqual(calls.save.slice(-1), [FAV_COLLAPSED_KEY], "localStorage 异常必须回落同步存储");
    assert.deepEqual(await store.loadWithDeviceLocal(FAV_COLLAPSED_KEY, hooks), ["G1"]);
});

test("T-W1-12 TieredStorageEngine：内容哈希短路 + 5s 防抖 + 静置 60s 零同步写盘", async (t) => {
    const {createTieredStorageEngine, hashStorageContent, DEFAULT_STORAGE_DEBOUNCE_MS} = require("../src/core/storage/tiered-storage-engine.ts");
    assert.equal(DEFAULT_STORAGE_DEBOUNCE_MS, 5000);
    assert.ok(SAVE_DEBOUNCE_MS >= 3000 && SAVE_DEBOUNCE_MS <= 10000, "生产防抖必须在 3–10s 区间");
    assert.equal(SAVE_DEBOUNCE_MS, 5000);
    assert.equal(hashStorageContent({a: 1, b: [2, 3]}), hashStorageContent({b: [2, 3], a: 1}), "对象键顺序不同但内容等价必须同哈希");

    const indexSource = readSourceText(path.join(ROOT, "src", "index.ts"));
    assert.match(indexSource, /defaultDebounceMs:\s*5000/, "插件存储引擎默认防抖必须为 5s");
    const storageSyncSource = readSourceText(path.join(ROOT, "src", "runtime", "storage-sync.ts"));
    assert.match(storageSyncSource, /this\.storage\.saveDataDebounced\(key, this\.data\[key\], SAVE_DEBOUNCE_MS\)/);
    const vaultCoreLine = storageSyncSource.split("\n").find((line) => line.includes("const VAULT_CORE_KEYS = new Set([")) || "";
    assert.ok(vaultCoreLine.length > 0, "VAULT_CORE_KEYS 必须存在");
    assert.equal(vaultCoreLine.includes("FAV_COLLAPSED_KEY"), false, "FAV_COLLAPSED_KEY 已迁 localStorage，不得列入 VAULT_CORE_KEYS");
    assert.match(readSourceText(path.join(ROOT, "src", "constants.ts")), /SAVE_DEBOUNCE_MS = 5000/);

    // 1) 相同内容（含键顺序不同）在基线登记后不创建定时器、不落盘
    let writes = 0;
    const saved = new Map();
    const engine = createTieredStorageEngine({
        driver: {
            loadData: async (key) => saved.get(key),
            saveData: async (key, value) => { writes += 1; saved.set(key, value); },
        },
    });
    engine.noteLoaded(SETTINGS_KEY, {theme: "dark", links: {a: 1, b: 2}});
    engine.saveDataDebounced(SETTINGS_KEY, {links: {b: 2, a: 1}, theme: "dark"});
    assert.equal(engine.hasPendingTimer(SETTINGS_KEY), false, "与已落盘内容相同不得创建防抖定时器");
    await engine.flush();
    assert.equal(writes, 0, "无真变更必须零写盘");

    // 2) 真实变更才进入防抖写，重复相同内容被短路
    engine.saveDataDebounced(SETTINGS_KEY, {theme: "light", links: {a: 1, b: 2}});
    assert.equal(engine.hasPendingTimer(SETTINGS_KEY), true);
    await engine.flush();
    assert.equal(writes, 1);
    engine.saveDataDebounced(SETTINGS_KEY, {links: {a: 1, b: 2}, theme: "light"});
    assert.equal(engine.hasPendingTimer(SETTINGS_KEY), false);
    await engine.flush();
    assert.equal(writes, 1, "同一内容再次保存必须被哈希短路");

    // 3) 假时钟静置 60s：启动/加载后所有本机 key 同内容保存零定时器、零同步写盘
    t.mock.timers.enable({apis: ["setTimeout"]});
    let syncWrites = 0;
    const durable = {
        [MRU_KEY]: ["doc-1"],
        [HISTORY_KEY]: [{key: "20260101000000-aaaaaaa", rootId: "20260101000000-aaaaaaa", title: "Doc", ts: 1}],
        [CLOSED_HISTORY_KEY]: [],
        [FAV_COLLAPSED_KEY]: ["G1"],
        [THUMB_CACHE_KEY]: {r1: {html: "<p>x</p>", title: "t", ts: 1}},
        [RELATED_SWR_KEY]: {version: 1, entries: []},
        [SETTINGS_KEY]: {theme: "dark"},
    };
    const idleEngine = createTieredStorageEngine({
        driver: {
            loadData: async (key) => durable[key],
            saveData: async (key, value) => {
                durable[key] = value;
                if (!store.isDeviceLocalKey(key) && !store.isIndexedDbCacheKey(key)) syncWrites += 1;
            },
        },
        defaultDebounceMs: SAVE_DEBOUNCE_MS,
    });
    for (const [key, value] of Object.entries(durable)) {
        idleEngine.noteLoaded(key, value);
        idleEngine.saveDataDebounced(key, structuredClone(value), SAVE_DEBOUNCE_MS);
    }
    assert.equal(idleEngine.activeTimersCount, 0, "加载后同内容回写不得留下任何防抖定时器");
    t.mock.timers.tick(60000);
    await new Promise((resolve) => setImmediate(resolve));
    await idleEngine.flush();
    assert.equal(syncWrites, 0, "静置 60s 零同步写盘");
    assert.equal(idleEngine.activeTimersCount, 0);
    t.mock.timers.reset();
});
