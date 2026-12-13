const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createQuickActionService } = require("../src/services/actions/quick-action-service");
const { createHostBridge } = require("../src/core/bridge/host-bridge");
const { createTieredStorageEngine } = require("../src/core/storage/tiered-storage-engine");
const { createDisposerRegistry } = require("../src/core/disposer/disposer-registry");

function createMockDeps() {
    const mem = {};
    const driver = {
        loadData: async (key) => mem[key],
        saveData: async (key, val) => { mem[key] = val; },
    };
    const bridge = createHostBridge({
        fetchKernelJson: async () => ({ ok: true }),
        getAllTabs: () => [],
        getActiveTab: () => null,
        openTab: () => {},
        withDocLock: async (id, fn) => fn(),
        showNotice: () => {},
    });
    const storage = createTieredStorageEngine({ driver });
    const disposer = createDisposerRegistry();
    return {
        bridge,
        storage,
        disposer,
        isMobile: () => false,
        getI18n: () => ({ quickActionFailed: "动作失败", quickActionUnavailable: "动作不可用" }),
    };
}

test("S6: QuickActionService adapter registration, targets and unregister", () => {
    let refreshed = false;
    const deps = createMockDeps();
    deps.refreshPanels = () => { refreshed = true; };
    const service = createQuickActionService(deps);

    // 1. Register adapter
    let handledValue = "";
    const unregister = service.registerQuickActionAdapter(
        "test-adapter",
        (val) => { handledValue = val; },
        ["desktop", "mobile"]
    );
    assert.equal(refreshed, true);
    assert.ok(service.getAdapters().has("test-adapter"));
    assert.deepEqual(service.getAdapterTargets().get("test-adapter"), ["desktop", "mobile"]);

    // 2. Unregister adapter
    unregister();
    assert.equal(service.getAdapters().has("test-adapter"), false);
    assert.equal(service.getAdapterTargets().has("test-adapter"), false);

    // 3. Register full action
    let actionExecuted = false;
    const unregisterAction = service.registerQuickAction({
        id: "custom-action",
        label: "My Custom Action",
        value: "do-something",
        handler: () => { actionExecuted = true; },
    });
    assert.ok(service.getAdapters().has("custom-action"));

    unregisterAction();
    assert.equal(service.getAdapters().has("custom-action"), false);

    service.dispose();
});

test("S6 Negative probe: invalid adapter ID or non-function handler is rejected", () => {
    const deps = createMockDeps();
    const service = createQuickActionService(deps);

    const unreg1 = service.registerQuickActionAdapter("invalid id with spaces", () => {});
    assert.equal(service.getAdapters().has("invalid id with spaces"), false);
    assert.equal(typeof unreg1, "function");

    const unreg2 = service.registerQuickActionAdapter("valid-id", null);
    assert.equal(service.getAdapters().has("valid-id"), false);

    service.dispose();
});
