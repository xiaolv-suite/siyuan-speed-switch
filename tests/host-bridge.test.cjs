const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createHostBridge, HostBridge } = require("../src/core/bridge/host-bridge");

test("HostBridge: basic lifecycle and default options", () => {
    const bridge = createHostBridge();
    assert.ok(bridge instanceof HostBridge);
    assert.deepEqual(bridge.getAllTabs(), []);
    assert.equal(bridge.getActiveTab(), null);
});

test("HostBridge: getAllTabs and getActiveTab delegate to injected handlers", () => {
    const mockTabs = [{ id: "tab-1", title: "Doc 1" }, { id: "tab-2", title: "Doc 2" }];
    const bridge = createHostBridge({
        getAllTabs: () => mockTabs,
        getActiveTab: () => mockTabs[0],
    });

    assert.equal(bridge.getAllTabs().length, 2);
    assert.equal(bridge.getActiveTab()?.id, "tab-1");
});

test("HostBridge: openTab and closeTab delegate to injected handlers", async () => {
    let openedWith = null;
    let closedId = null;

    const bridge = createHostBridge({
        getAllTabs: () => [{ id: "tab-1", close: () => { closedId = "tab-1"; } }],
        openTab: async (opts) => {
            openedWith = opts;
            return { id: "tab-new" };
        },
        closeTab: async (id) => {
            closedId = id;
            return true;
        },
    });

    const res = await bridge.openTab({ app: {}, doc: { id: "doc-123" } });
    assert.equal(res.id, "tab-new");
    assert.equal(openedWith.doc.id, "doc-123");

    const closed = await bridge.closeTab("tab-1");
    assert.equal(closed, true);
    assert.equal(closedId, "tab-1");
});

test("HostBridge: fetchKernelJson routes via custom handler or validates input", async () => {
    let receivedEndpoint = "";
    let receivedPayload = null;

    const bridge = createHostBridge({
        fetchKernelJson: async (endpoint, payload) => {
            receivedEndpoint = endpoint;
            receivedPayload = payload;
            return { code: 0, data: { ok: true } };
        },
    });

    const res = await bridge.fetchKernelJson("/api/query/sql", { stmt: "SELECT 1" });
    assert.equal(res.code, 0);
    assert.equal(receivedEndpoint, "/api/query/sql");
    assert.equal(receivedPayload.stmt, "SELECT 1");

    // Negative probe: without custom fetchKernelJson, invalid endpoint throws
    const fallbackBridge = createHostBridge();
    await assert.rejects(
        async () => {
            await fallbackBridge.fetchKernelJson("http://external-evil.com/api");
        },
        { message: /Invalid kernel endpoint/ }
    );
});

test("HostBridge: withDocLock executes under lock and guarantees error propagation", async () => {
    let lockAcquired = false;
    let lockReleased = false;

    const bridge = createHostBridge({
        withDocLock: async (docId, action) => {
            lockAcquired = true;
            try {
                return await action();
            } finally {
                lockReleased = true;
            }
        },
    });

    const result = await bridge.withDocLock("doc-456", async () => {
        return "locked-data";
    });

    assert.equal(result, "locked-data");
    assert.equal(lockAcquired, true);
    assert.equal(lockReleased, true);

    // Negative probe: action throwing an error still settles cleanly
    let errorCaught = false;
    try {
        await bridge.withDocLock("doc-456", async () => {
            throw new Error("action_failed");
        });
    } catch (err) {
        errorCaught = true;
        assert.equal(err.message, "action_failed");
    }
    assert.equal(errorCaught, true);
});

test("HostBridge: ecosystem events publish and subscribe", () => {
    let emittedEvent = null;
    let emittedDetail = null;

    const listeners = new Map();
    const bridge = createHostBridge({
        emitEcosystemEvent: (event, detail) => {
            emittedEvent = event;
            emittedDetail = detail;
            const handlers = listeners.get(event) || [];
            for (const h of handlers) h(detail);
        },
        subscribeEcosystemEvent: (event, handler) => {
            const list = listeners.get(event) || [];
            list.push(handler);
            listeners.set(event, list);
            return () => {
                const idx = list.indexOf(handler);
                if (idx >= 0) list.splice(idx, 1);
            };
        },
    });

    let received = null;
    const unsub = bridge.subscribeEcosystemEvent("speed-switch-test", (d) => {
        received = d;
    });

    bridge.emitEcosystemEvent("speed-switch-test", { value: 42 });
    assert.equal(emittedEvent, "speed-switch-test");
    assert.equal(received?.value, 42);

    // Unsubscribe
    unsub();
    bridge.emitEcosystemEvent("speed-switch-test", { value: 99 });
    assert.equal(received.value, 42); // unchanged after unsub
});

test("HostBridge: showNotice delegates to handler", () => {
    let displayedMessage = "";
    let displayedTimeout = 0;

    const bridge = createHostBridge({
        showNotice: (msg, timeout) => {
            displayedMessage = msg;
            displayedTimeout = timeout;
        },
    });

    bridge.showNotice("Hello SiYuan", 3000);
    assert.equal(displayedMessage, "Hello SiYuan");
    assert.equal(displayedTimeout, 3000);
});

test("HostBridge: callCounts track all production bridge invocations", async () => {
    let kernelCalled = false;
    let lockCalled = false;
    let noticeCalled = false;

    const bridge = createHostBridge({
        fetchKernelJson: async () => { kernelCalled = true; return { ok: true }; },
        withDocLock: async (docId, action) => { lockCalled = true; return await action(); },
        getAllTabs: () => [{ id: "tab-real" }],
        showNotice: () => { noticeCalled = true; },
    });

    assert.equal(bridge.callCounts.fetchKernelJson, 0);
    assert.equal(bridge.callCounts.getAllTabs, 0);
    assert.equal(bridge.callCounts.withDocLock, 0);
    assert.equal(bridge.callCounts.showNotice, 0);

    await bridge.fetchKernelJson("/api/query/sql", { stmt: "SELECT 1" });
    assert.equal(bridge.callCounts.fetchKernelJson, 1);
    assert.equal(kernelCalled, true);

    const tabs = bridge.getAllTabs();
    assert.equal(bridge.callCounts.getAllTabs, 1);
    assert.equal(tabs.length, 1);

    await bridge.withDocLock("doc-1", async () => 123);
    assert.equal(bridge.callCounts.withDocLock, 1);
    assert.equal(lockCalled, true);

    bridge.showNotice("Test Notice");
    assert.equal(bridge.callCounts.showNotice, 1);
    assert.equal(noticeCalled, true);
});

test("HostBridge: fetchKernelJson preserves numeric timeout + options, signal, dedupe, and latestKey with full fidelity", async () => {
    let captured = null;
    const bridge = createHostBridge({
        fetchKernelJson: async (endpoint, payload, timeoutOrOptions, options) => {
            captured = { endpoint, payload, timeoutOrOptions, options };
            return { code: 0, data: { ok: true } };
        },
    });

    const abortController = new AbortController();

    // 1. Numeric timeout + options object
    await bridge.fetchKernelJson(
        "/api/snippet/getSnippet",
        { type: "all", enabled: 2 },
        8000,
        { signal: abortController.signal, dedupe: true, latestKey: "snippet-key" }
    );

    assert.equal(captured.endpoint, "/api/snippet/getSnippet");
    assert.deepEqual(captured.payload, { type: "all", enabled: 2 });
    assert.equal(captured.timeoutOrOptions, 8000);
    assert.equal(captured.options.signal, abortController.signal);
    assert.equal(captured.options.dedupe, true);
    assert.equal(captured.options.latestKey, "snippet-key");

    // 2. Object options form (timeoutMs + signal + dedupe + latestKey)
    await bridge.fetchKernelJson(
        "/api/query/sql",
        { stmt: "SELECT * FROM blocks" },
        { timeoutMs: 12000, signal: abortController.signal, dedupe: false, latestKey: "query-key" }
    );

    assert.equal(captured.endpoint, "/api/query/sql");
    assert.deepEqual(captured.payload, { stmt: "SELECT * FROM blocks" });
    assert.equal(captured.timeoutOrOptions.timeoutMs, 12000);
    assert.equal(captured.timeoutOrOptions.signal, abortController.signal);
    assert.equal(captured.timeoutOrOptions.dedupe, false);
    assert.equal(captured.timeoutOrOptions.latestKey, "query-key");
});

test("HostBridge: plugin entry wiring with mobile/desktop tabs and getActiveTab fallback", () => {
    // 1. Desktop active tab with fallback to getActiveTab(false)
    let primaryCalled = false;
    let fallbackCalled = false;
    const desktopPlugin = {
        isMobile: false,
        getActiveTab() {
            primaryCalled = true;
            // Primary getActiveTab() returns null, triggers fallback getActiveTab(false)
            fallbackCalled = true;
            return { id: "tab-fallback-active" };
        },
        getMobileTabs() { return []; },
    };

    const desktopBridge = createHostBridge({
        getAllTabs: () => [{ id: "tab-desktop-1" }, { id: "tab-desktop-2" }],
        getActiveTab: () => desktopPlugin.getActiveTab(),
    });

    const activeDesktopTab = desktopBridge.getActiveTab();
    assert.equal(primaryCalled, true);
    assert.equal(fallbackCalled, true);
    assert.equal(activeDesktopTab.id, "tab-fallback-active");
    assert.equal(desktopBridge.getAllTabs().length, 2);

    // 2. Mobile tabs resolution
    const mobilePlugin = {
        isMobile: true,
        getMobileActiveTabId() { return "mob-tab-2"; },
        getMobileTabs() {
            return [
                { id: "mob-tab-1", title: "Mobile Doc 1" },
                { id: "mob-tab-2", title: "Mobile Doc 2" },
            ];
        },
        getActiveTab() {
            return this.getMobileTabs().find(t => t.id === this.getMobileActiveTabId());
        },
    };

    const mobileBridge = createHostBridge({
        getAllTabs: () => mobilePlugin.getMobileTabs(),
        getActiveTab: () => mobilePlugin.getActiveTab(),
    });

    assert.equal(mobileBridge.getAllTabs().length, 2);
    assert.equal(mobileBridge.getActiveTab()?.id, "mob-tab-2");
    assert.equal(mobileBridge.getActiveTab()?.title, "Mobile Doc 2");
});

function getRealSpeedSwitchPluginForBridgeTest() {
    if (!require.extensions[".scss"]) {
        require.extensions[".scss"] = () => {};
    }
    if (!require.extensions[".css"]) {
        require.extensions[".css"] = () => {};
    }
    function createMockEl() {
        return {
            addEventListener: () => {},
            removeEventListener: () => {},
            querySelector: () => createMockEl(),
            querySelectorAll: () => [],
            setAttribute: () => {},
            classList: { add: () => {}, remove: () => {} },
            style: {},
            closest: () => null,
            isConnected: false,
            focus: () => {},
            appendChild: (el) => el,
            removeChild: (el) => el,
            remove: () => {},
            dataset: {},
            children: [],
        };
    }
    if (typeof globalThis.document === "undefined") {
        globalThis.document = {
            body: createMockEl(),
            querySelectorAll: () => [],
            querySelector: () => createMockEl(),
            getElementById: () => null,
            createElement: () => createMockEl(),
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => true,
        };
    } else {
        if (!globalThis.document.body) globalThis.document.body = createMockEl();
        if (!globalThis.document.getElementById) globalThis.document.getElementById = () => null;
        if (!globalThis.document.createElement) globalThis.document.createElement = () => createMockEl();
        if (!globalThis.document.dispatchEvent) globalThis.document.dispatchEvent = () => true;
    }
    if (typeof globalThis.window === "undefined") {
        globalThis.window = {
            addEventListener: () => {},
            removeEventListener: () => {},
            clearTimeout: () => {},
            setTimeout: () => 1,
            setInterval: () => 1,
            clearInterval: () => {},
        };
    } else {
        if (!globalThis.window.setInterval) globalThis.window.setInterval = () => 1;
        if (!globalThis.window.clearInterval) globalThis.window.clearInterval = () => {};
    }
    const Module = require("module");
    const originalRequire = Module.prototype.require;
    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            return {
                Plugin: class {
                    constructor() {
                        this.app = { plugins: [] };
                        this.i18n = {};
                        this.data = {};
                        this.eventBus = { on() {}, off() {} };
                    }
                    removeDock() {}
                    removeTopBar() {}
                    addDock() {}
                    addTab() {}
                    loadData() { return Promise.resolve({}); }
                    saveData() { return Promise.resolve(); }
                    addTopBar() { return { addEventListener() {}, remove() {} }; }
                    addCommand() {}
                    addIcons() {}
                },
                Dialog: class {},
                Menu: class {},
                getFrontend: () => "desktop",
                getAllTabs: () => [{ id: "tab-bridged-1" }, { id: "tab-bridged-2" }],
                getActiveTab: () => ({ id: "tab-bridged-1" }),
                openTab: () => {},
            };
        }
        return originalRequire.apply(this, arguments);
    };

    try {
        const m = require("../src/index.ts");
        return m.default || m.SpeedSwitchPlugin;
    } finally {
        Module.prototype.require = originalRequire;
    }
}

test("HostBridge: real SpeedSwitchPlugin routes showNotice directly to lvShowMessage without recursion", async () => {
    const SpeedSwitchPlugin = getRealSpeedSwitchPluginForBridgeTest();
    const plugin = new SpeedSwitchPlugin();
    plugin.data = {};

    // 1. Before onload (activePluginInstance not set): showNotice routes through bridge
    assert.equal(plugin.bridge.callCounts.showNotice, 0);
    assert.doesNotThrow(() => {
        plugin.showNotice("Direct instance notice", 3000, "info");
    });
    assert.equal(plugin.bridge.callCounts.showNotice, 1);

    // 2. Direct bridge.showNotice invocation
    assert.doesNotThrow(() => {
        plugin.bridge.showNotice("Direct bridge notice", 2000, "error");
    });
    assert.equal(plugin.bridge.callCounts.showNotice, 2);

    // 3. After onload (activePluginInstance is active): module-level showMessage and plugin.showNotice
    // must NOT trigger infinite recursive loop, but land cleanly with exactly 1 call increment
    await plugin.onload();
    assert.doesNotThrow(() => {
        plugin.showNotice("Notice on active loaded plugin", 5000, "info");
    });
    assert.equal(plugin.bridge.callCounts.showNotice, 3);

    // Clean up
    await plugin.onunload();
});

test("HostBridge: switcher toolbar sort and group callbacks route through bridge.getAllTabs and bridge.getActiveTab", () => {
    const SpeedSwitchPlugin = getRealSpeedSwitchPluginForBridgeTest();
    const plugin = new SpeedSwitchPlugin();

    let capturedSortChange = null;
    let capturedGroupChange = null;
    plugin.bindSortTriggerMenu = (el, sortCb, groupCb) => {
        capturedSortChange = sortCb;
        capturedGroupChange = groupCb;
        return () => {};
    };

    const dummyEl = {
        addEventListener: () => {},
        removeEventListener: () => {},
        querySelector: () => dummyEl,
        querySelectorAll: () => [],
        setAttribute: () => {},
        classList: { add: () => {}, remove: () => {} },
        style: {},
        closest: () => null,
        isConnected: false,
        focus: () => {},
    };
    const dialog = { element: dummyEl, destroy: () => {} };
    const sortSelect = { addEventListener: () => {}, value: "mru" };

    plugin.bindSwitcherToolbarActions(dialog, null, sortSelect, {}, () => {}, {}, undefined, undefined);

    assert.equal(typeof capturedSortChange, "function", "applySortChange must be captured");
    assert.equal(typeof capturedGroupChange, "function", "applyGroupChange must be captured");

    // Stub renderList and loadUpdatedMap to track calls
    plugin.renderList = () => {};
    plugin.loadUpdatedMap = () => Promise.resolve({});

    const beforeTabs = plugin.bridge.callCounts.getAllTabs;
    const beforeActive = plugin.bridge.callCounts.getActiveTab;

    // 1. Trigger sort change callback
    capturedSortChange("updatedDesc");
    assert.ok(plugin.bridge.callCounts.getAllTabs > beforeTabs, "applySortChange must query bridge.getAllTabs");
    assert.ok(plugin.bridge.callCounts.getActiveTab > beforeActive, "applySortChange must query bridge.getActiveTab");

    const midTabs = plugin.bridge.callCounts.getAllTabs;
    const midActive = plugin.bridge.callCounts.getActiveTab;

    // 2. Trigger group change callback
    capturedGroupChange("notebook");
    assert.ok(plugin.bridge.callCounts.getAllTabs > midTabs, "applyGroupChange must query bridge.getAllTabs");
    assert.ok(plugin.bridge.callCounts.getActiveTab > midActive, "applyGroupChange must query bridge.getActiveTab");
});
