const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createTieredStorageEngine } = require("../src/core/storage/tiered-storage-engine");

test("TieredStorageEngine integration: plugin.saveDataDebounced routes directly to storage engine", async () => {
    const saved = new Map();
    let saveCount = 0;

    // Simulate SpeedSwitchPlugin host instance wiring
    const mockPlugin = {
        data: {
            sw_pinned: ["doc-1", "doc-2"],
            sw_settings: { theme: "dark" },
        },
        isUnloading: false,
        lastSaveOutcome: {},
        notifySettingsSaveState() {},
        storage: null,
        saveDataDebounced(key) {
            if (this.isUnloading) return;
            this.storage.saveDataDebounced(key, this.data[key], 300);
        },
        queueSave(key, value) {
            return this.storage.queueSave(key, value);
        },
        flushPendingSaves() {
            return this.storage.flush();
        },
        async onunload() {
            this.isUnloading = true;
            await this.flushPendingSaves();
        },
    };

    mockPlugin.storage = createTieredStorageEngine({
        driver: {
            loadData: async (k) => saved.get(k),
            saveData: async (k, d) => {
                saveCount++;
                saved.set(k, JSON.parse(JSON.stringify(d)));
            },
        },
        defaultDebounceMs: 400,
        onSaveStatusChange: (key, status) => {
            mockPlugin.lastSaveOutcome[key] = status;
        },
        getPendingData: (key) => mockPlugin.data[key],
    });

    // 1. Calling saveDataDebounced puts key in storage engine's debounce queue
    mockPlugin.saveDataDebounced("sw_pinned");
    assert.equal(mockPlugin.storage.hasPendingTimer("sw_pinned"), true);
    assert.equal(mockPlugin.storage.activeTimersCount, 1);
    assert.equal(saved.has("sw_pinned"), false); // Not saved yet (debounced)

    // 2. Calling flushPendingSaves flushes the storage engine immediately without waiting for timer
    await mockPlugin.flushPendingSaves();

    assert.equal(mockPlugin.storage.hasPendingTimer("sw_pinned"), false);
    assert.equal(mockPlugin.storage.activeTimersCount, 0);
    assert.deepEqual(saved.get("sw_pinned"), ["doc-1", "doc-2"]);
    assert.equal(mockPlugin.lastSaveOutcome["sw_pinned"], "ok");

    // 3. Unload flush zero data loss protection
    mockPlugin.data["sw_settings"] = { theme: "light" };
    mockPlugin.saveDataDebounced("sw_settings");
    assert.equal(mockPlugin.storage.hasPendingTimer("sw_settings"), true);

    // Immediate unload
    await mockPlugin.onunload();

    assert.equal(mockPlugin.storage.hasPendingTimer("sw_settings"), false);
    assert.deepEqual(saved.get("sw_settings"), { theme: "light" });
    assert.equal(mockPlugin.lastSaveOutcome["sw_settings"], "ok");
});

test("TieredStorageEngine integration: concurrent writes serialize and do not race", async () => {
    const writtenOrder = [];
    const engine = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async (k, d) => {
                await new Promise((r) => setTimeout(r, 20));
                writtenOrder.push({ key: k, val: d });
            },
        },
    });

    const p1 = engine.queueSave("pinned", "v1");
    const p2 = engine.queueSave("pinned", "v2");
    const p3 = engine.queueSave("pinned", "v3");

    assert.equal(engine.hasActiveChain("pinned"), true);
    await Promise.all([p1, p2, p3]);
    assert.equal(engine.hasActiveChain("pinned"), false);

    assert.deepEqual(writtenOrder.map(w => w.val), ["v1", "v2", "v3"]);
});

test("TieredStorageEngine integration: flush drain loop handles concurrent writes queued during flush", async () => {
    const saved = new Map();
    let firstWriteDelayedResolve;
    const firstWriteDelayed = new Promise((resolve) => { firstWriteDelayedResolve = resolve; });

    const engine = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async (k, d) => {
                if (d === "val1") {
                    // Delay first write to allow concurrent injection during flush
                    await firstWriteDelayed;
                }
                saved.set(k, d);
            },
        },
    });

    // 1. Queue initial write
    void engine.queueSave("keyConcurrent", "val1");

    // 2. Start flush
    const flushPromise = engine.flush();

    // 3. Concurrently queue another write while flush is actively waiting on val1
    void engine.saveDataDebounced("keyConcurrent", "val2_injected");
    assert.equal(engine.hasPendingTimer("keyConcurrent"), true);

    // 4. Release first write
    firstWriteDelayedResolve();

    // 5. Await flush
    await flushPromise;

    // Both initial and injected writes must be completely drained
    assert.equal(engine.activeTimersCount, 0);
    assert.equal(engine.activeChainsCount, 0);
    assert.equal(saved.get("keyConcurrent"), "val2_injected");
});

test("TieredStorageEngine integration: flush handles failure + slow chain + new write with allSettled and error aggregation", async () => {
    const saved = new Map();
    let bStartedResolve;
    const bStartedPromise = new Promise((r) => { bStartedResolve = r; });
    let slowResolve;
    const slowPromise = new Promise((r) => { slowResolve = r; });

    const engine = createTieredStorageEngine({
        driver: {
            loadData: async () => null,
            saveData: async (k, d) => {
                if (k === "chainA") {
                    throw new Error("disk_fail_A");
                }
                if (k === "chainB") {
                    bStartedResolve();
                    await slowPromise;
                }
                saved.set(k, d);
            },
        },
    });

    // 1. Chain A (will fail) and Slow Chain B (in-flight)
    void engine.queueSave("chainA", "valA");
    void engine.queueSave("chainB", "valB");

    // B-start 闸门：显式确保慢链 B 已实际进入底层 saveData 并在等待 slowPromise，稳固消除并发启动竞态
    await bStartedPromise;

    // 2. Before flush settles, queue new write C
    const flushPromise = engine.flush();
    void engine.saveDataDebounced("chainC", "valC");

    // 3. Release slow chain B
    slowResolve();

    // 4. flush must wait for B and C to complete, then throw aggregated error from A
    let errorCaught = null;
    try {
        await flushPromise;
    } catch (err) {
        errorCaught = err;
    }

    assert.ok(errorCaught !== null, "flush must throw error from failed chain A");
    assert.equal(errorCaught.message, "disk_fail_A");
    assert.ok(Array.isArray(errorCaught.flushErrors), "flushErrors array must be attached");

    // 5. Verify that slow chain B and newly queued chain C were NOT abandoned, but 100% saved!
    assert.equal(saved.get("chainB"), "valB");
    assert.equal(saved.get("chainC"), "valC");
    assert.equal(engine.activeTimersCount, 0);
    assert.equal(engine.activeChainsCount, 0);
});
