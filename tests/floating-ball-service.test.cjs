const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createFloatingBallService } = require("../src/services/ball/floating-ball-service");
const { computeSnapEdge, computeYRatio } = require("../src/services/ball/ball-gesture-engine");
const { createHostBridge } = require("../src/core/bridge/host-bridge");
const { createTieredStorageEngine } = require("../src/core/storage/tiered-storage-engine");
const { createDisposerRegistry } = require("../src/core/disposer/disposer-registry");
const { normalizeSettings } = require("../src/settings-model");

function createMockDeps() {
    let currentSettings = {
        floatingBall: {
            position: {
                desktop: { edge: "right", yRatio: 0.5 },
                mobile: { edge: "left", yRatio: 0.7 },
            },
        },
    };
    const bridge = createHostBridge({
        fetchKernelJson: async () => ({ ok: true }),
        getAllTabs: () => [],
        getActiveTab: () => null,
        openTab: () => {},
        withDocLock: async (id, fn) => fn(),
        showNotice: () => {},
    });
    const storage = createTieredStorageEngine({
        driver: {
            loadData: async (key) => null,
            saveData: async (key, val) => {},
        },
    });
    const disposer = createDisposerRegistry();
    return {
        bridge,
        storage,
        disposer,
        isMobile: () => false,
        getSettings: () => currentSettings,
        updateSettings: (patch) => {
            currentSettings = { ...currentSettings, ...patch };
        },
        getQuickActions: () => [],
    };
}

test("S8: FloatingBallService position clamping, snap edge and cycle tab", () => {
    const deps = createMockDeps();
    const service = createFloatingBallService(deps);

    // 1. Clamp position
    const clamped = service.clampPosition({ edge: "left", yRatio: 0.5 });
    assert.equal(clamped.edge, "left");
    assert.equal(clamped.yRatio, 0.5);

    // 2. Compute snap edge
    assert.equal(computeSnapEdge(100, 800), "left");
    assert.equal(computeSnapEdge(500, 800), "right");

    // 3. Compute y ratio
    const ratio = computeYRatio(300, 600, 44);
    assert.ok(ratio > 0.5 && ratio < 0.6);

    // 4. Tab cycling
    const tabs = [{ id: "tab-1" }, { id: "tab-2" }, { id: "tab-3" }];
    const nextTab = service.cycleTab(1, "tab-1", tabs);
    assert.equal(nextTab?.tab?.id, "tab-2");
    assert.equal(nextTab?.index, 1);

    const prevTab = service.cycleTab(-1, "tab-1", tabs);
    assert.equal(prevTab?.tab?.id, "tab-3");
    assert.equal(prevTab?.index, 2);

    // 5. Persist position (must write floatingBall.position[surface] and survive normalizeSettings)
    service.persistPosition("desktop", { edge: "left", yRatio: 0.8 });
    const saved = deps.getSettings().floatingBall.position.desktop;
    assert.equal(saved.edge, "left");
    assert.equal(saved.yRatio, 0.8);
    assert.deepEqual(deps.getSettings().floatingBall.position.mobile, { edge: "left", yRatio: 0.7 });
    const normalized = normalizeSettings(deps.getSettings());
    assert.equal(normalized.floatingBall.position.desktop.edge, "left");
    assert.equal(normalized.floatingBall.position.desktop.yRatio, 0.8);

    // 6. Hub payload builder
    const payload = service.buildHubPayload("desktop", [{ id: "act-1" }], {
        tabs: [{ id: "t-1" }],
    });
    assert.equal(payload.surface, "desktop");
    assert.equal(payload.actions.length, 1);
    assert.equal(payload.tabs.length, 1);

    service.dispose();
});

test("S8 Negative probe: cycleTab with empty tabs array returns null", () => {
    const deps = createMockDeps();
    const service = createFloatingBallService(deps);

    const result = service.cycleTab(1, "nonexistent", []);
    assert.equal(result, null, "Cycling empty tabs array must return null");

    // Negative probe 2: buildHubPayload with defaults
    const payload = service.buildHubPayload("mobile", []);
    assert.equal(payload.surface, "mobile");
    assert.deepEqual(payload.actions, []);
    assert.deepEqual(payload.tabs, []);
    assert.deepEqual(payload.favorites, []);
    assert.deepEqual(payload.recent, []);
    assert.deepEqual(payload.docSets, []);

    service.dispose();
});
