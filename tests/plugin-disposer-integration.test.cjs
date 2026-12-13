const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createDisposerRegistry } = require("../src/core/disposer/disposer-registry");

test("Plugin Disposer integration: LIFO cleanup and tree cascade for plugin lifecycle", () => {
    const disposer = createDisposerRegistry();
    const cleanups = [];

    // Register handlers mirroring bindGlobalEvents and cleaners
    disposer.registerFn(() => cleanups.push("eventBusOff"));
    disposer.registerFn(() => cleanups.push("noticeHub"));
    disposer.registerFn(() => cleanups.push("backup"));
    disposer.registerFn(() => cleanups.push("launchpad"));
    disposer.registerFn(() => cleanups.push("omnisearch"));

    const ecosystemChild = disposer.createChild();
    ecosystemChild.registerFn(() => cleanups.push("ecosystemSub1"));
    ecosystemChild.registerFn(() => cleanups.push("ecosystemSub2"));

    assert.equal(disposer.isDisposed, false);
    assert.equal(ecosystemChild.isDisposed, false);

    // Trigger disposal (as in onunload)
    disposer.dispose();

    assert.equal(disposer.isDisposed, true);
    assert.equal(ecosystemChild.isDisposed, true);

    // LIFO verification: ecosystem child cleanups run first, then parent in reverse order
    assert.deepEqual(cleanups, [
        "ecosystemSub2",
        "ecosystemSub1",
        "omnisearch",
        "launchpad",
        "backup",
        "noticeHub",
        "eventBusOff",
    ]);

    // Repeated dispose call is completely idempotent
    disposer.dispose();
    assert.equal(cleanups.length, 7);
});

test("Plugin Disposer integration: exception in one cleaner does not stop remaining cleanups", () => {
    const disposer = createDisposerRegistry();
    const executed = [];

    disposer.registerFn(() => executed.push("cleanup-1"));
    disposer.registerFn(() => {
        executed.push("cleanup-failing");
        throw new Error("unexpected cleaner error");
    });
    disposer.registerFn(() => executed.push("cleanup-3"));

    assert.doesNotThrow(() => {
        disposer.dispose();
    });

    assert.deepEqual(executed, ["cleanup-3", "cleanup-failing", "cleanup-1"]);
});

test("Plugin Disposer integration: single-hub unload execution without dual-track manual calls", () => {
    const cleanerInvocations = {
        externalCommand: 0,
        omnisearch: 0,
        dateCross: 0,
        launchpad: 0,
        noticeHub: 0,
        backup: 0,
        mobileEntry: 0,
        launchpadBallMoved: 0,
        scrimClick: 0,
        raikiriBridge: 0,
        selectionObserver: 0,
    };

    const disposer = createDisposerRegistry();

    // Register all cleaners through the single disposer hub
    disposer.registerFn(() => { cleanerInvocations.externalCommand++; });
    disposer.registerFn(() => { cleanerInvocations.omnisearch++; });
    disposer.registerFn(() => { cleanerInvocations.dateCross++; });
    disposer.registerFn(() => { cleanerInvocations.launchpad++; });
    disposer.registerFn(() => { cleanerInvocations.noticeHub++; });
    disposer.registerFn(() => { cleanerInvocations.backup++; });
    disposer.registerFn(() => { cleanerInvocations.mobileEntry++; });
    disposer.registerFn(() => { cleanerInvocations.launchpadBallMoved++; });
    disposer.registerFn(() => { cleanerInvocations.scrimClick++; });
    disposer.registerFn(() => { cleanerInvocations.raikiriBridge++; });
    disposer.registerFn(() => { cleanerInvocations.selectionObserver++; });

    // 1. Initial state: zero calls
    for (const [key, count] of Object.entries(cleanerInvocations)) {
        assert.equal(count, 0, `${key} must not be invoked before unload`);
    }

    // 2. Unload execution: every cleaner is invoked EXACTLY once
    disposer.dispose();

    for (const [key, count] of Object.entries(cleanerInvocations)) {
        assert.equal(count, 1, `${key} must be invoked exactly once on unload`);
    }

    // 3. Repeated unload: zero duplicate calls (elimination of dual-track manual execution)
    disposer.dispose();

    for (const [key, count] of Object.entries(cleanerInvocations)) {
        assert.equal(count, 1, `${key} must not be called a second time`);
    }
});

function getRealSpeedSwitchPlugin() {
    if (!require.extensions[".scss"]) {
        require.extensions[".scss"] = () => {};
    }
    if (!require.extensions[".css"]) {
        require.extensions[".css"] = () => {};
    }
    if (typeof globalThis.document === "undefined") {
        globalThis.document = {
            querySelectorAll: () => [],
            querySelector: () => null,
            addEventListener: () => {},
            removeEventListener: () => {},
        };
    }
    if (typeof globalThis.window === "undefined") {
        globalThis.window = {
            addEventListener: () => {},
            removeEventListener: () => {},
            clearTimeout: () => {},
            setTimeout: () => {},
        };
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
                    }
                    removeDock() {}
                    removeTopBar() {}
                    loadData() { return Promise.resolve({}); }
                    saveData() { return Promise.resolve(); }
                    addTopBar() { return { addEventListener() {}, remove() {} }; }
                    addCommand() {}
                    addIcons() {}
                },
                Dialog: class {},
                Menu: class {},
                getFrontend: () => "desktop",
                getAllTabs: () => [{ id: "tab1" }],
                getActiveTab: () => ({ id: "tab1" }),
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

test("Plugin Disposer integration: real SpeedSwitchPlugin onunload execution disposes single-hub idempotently", async () => {
    const SpeedSwitchPlugin = getRealSpeedSwitchPlugin();
    assert.ok(SpeedSwitchPlugin, "Real SpeedSwitchPlugin class must load successfully");

    // Negative probe: ensure manual disposeSelectionObserver bypass has been completely purged from onunload
    const onunloadSrc = SpeedSwitchPlugin.prototype.onunload.toString();
    assert.equal(
        onunloadSrc.includes("disposeSelectionObserver"),
        false,
        "onunload must not retain manual disposeSelectionObserver cleanup branch"
    );

    const plugin = new SpeedSwitchPlugin();
    assert.ok(plugin.disposer, "Plugin instance must have disposer initialized");

    let cleanerCalled = 0;
    plugin.disposer.registerFn(() => { cleanerCalled++; });
    assert.equal(cleanerCalled, 0);

    // Call real SpeedSwitchPlugin.prototype.onunload
    await plugin.onunload();
    assert.equal(cleanerCalled, 1, "Disposer-registered cleaner must execute on real onunload");
    assert.equal(plugin.disposer.isDisposed, true, "Disposer must transition to disposed on onunload");

    // Repeated call to real onunload is 100% idempotent
    await plugin.onunload();
    assert.equal(cleanerCalled, 1, "Cleaner must NOT be called a second time on repeated onunload");
});
