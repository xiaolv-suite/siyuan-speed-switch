const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createTieredStorageEngine, TieredStorageEngine } = require("../src/core/storage/tiered-storage-engine");

test("TieredStorageEngine: Tier 1 get and set with default values", () => {
    const saved = new Map();
    const engine = createTieredStorageEngine({
        driver: {
            loadData: async (k) => saved.get(k),
            saveData: async (k, d) => { saved.set(k, d); },
        },
        defaultDebounceMs: 50,
    });

    assert.equal(engine.getTier1("non-existent", "default-val"), "default-val");
    engine.setTier1("key1", { count: 1 });
    assert.deepEqual(engine.getTier1("key1"), { count: 1 });
});

test("TieredStorageEngine: Tier 2 on-demand asynchronous loader", async () => {
    let loaderCalls = 0;
    const engine = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async () => {},
        },
        tier2Loader: async () => {
            loaderCalls++;
            return {
                fav_items: ["doc-1", "doc-2"],
                history: [100, 200],
            };
        },
    });

    assert.equal(loaderCalls, 0);
    const favs = await engine.getTier2("fav_items");
    assert.deepEqual(favs, ["doc-1", "doc-2"]);
    assert.equal(loaderCalls, 1);

    // Second read does not call loader again (cached)
    const hist = await engine.getTier2("history");
    assert.deepEqual(hist, [100, 200]);
    assert.equal(loaderCalls, 1);
});

test("TieredStorageEngine: saveDataDebounced debounces multiple quick writes", async () => {
    const writes = [];
    const engine = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async (k, d) => {
                writes.push({ key: k, data: d, time: Date.now() });
            },
        },
        defaultDebounceMs: 30,
    });

    engine.saveDataDebounced("pinned", ["v1"]);
    engine.saveDataDebounced("pinned", ["v2"]);
    engine.saveDataDebounced("pinned", ["v3"]);

    assert.equal(writes.length, 0);

    await new Promise((resolve) => setTimeout(resolve, 60));

    // Only the final debounced value was written once
    assert.equal(writes.length, 1);
    assert.deepEqual(writes[0].data, ["v3"]);
});

test("TieredStorageEngine: concurrency serialization prevents disk race condition", async () => {
    const executionOrder = [];
    const engine = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async (k, d) => {
                // Simulate async disk delay
                await new Promise((r) => setTimeout(r, 15));
                executionOrder.push(d);
            },
        },
    });

    const p1 = engine.queueSave("keyA", "step1");
    const p2 = engine.queueSave("keyA", "step2");
    const p3 = engine.queueSave("keyA", "step3");

    await Promise.all([p1, p2, p3]);

    assert.deepEqual(executionOrder, ["step1", "step2", "step3"]);
});

test("TieredStorageEngine: unload flush protects pending debounced data from loss", async () => {
    const written = new Map();
    const engine = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async (k, d) => {
                written.set(k, d);
            },
        },
        defaultDebounceMs: 500, // 500ms delay would normally be lost on fast shutdown
    });

    engine.setTier1("settings", { theme: "dark" });
    engine.saveDataDebounced("mru", ["doc-99"]);

    // Immediate flush simulates unload before the 500ms timer
    assert.equal(written.size, 0);
    assert.equal(engine.isFlushing, false);

    const flushPromise = engine.flush();
    assert.equal(engine.isFlushing, true);
    await flushPromise;
    assert.equal(engine.isFlushing, false);

    // Negative probe check: all pending data successfully committed to disk
    assert.deepEqual(written.get("settings"), { theme: "dark" });
    assert.deepEqual(written.get("mru"), ["doc-99"]);
});

test("TieredStorageEngine: error resilience preserves chain across failures", async () => {
    let callCount = 0;
    const saved = [];
    const engine = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async (k, d) => {
                callCount++;
                if (callCount === 1) {
                    throw new Error("disk_io_error");
                }
                saved.push(d);
            },
        },
    });

    let firstError = null;
    try {
        await engine.queueSave("testKey", "val1");
    } catch (e) {
        firstError = e;
    }
    assert.ok(firstError !== null, "First call failed as expected");

    // Subsequent save on the same key must still succeed (chain recovered)
    await engine.queueSave("testKey", "val2");
    assert.deepEqual(saved, ["val2"]);
});
