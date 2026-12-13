const { test } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { createNavigationService } = require("../src/services/navigation/navigation-service");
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
    const storage = createTieredStorageEngine({
        driver,
    });
    const disposer = createDisposerRegistry();
    return {
        bridge,
        storage,
        disposer,
        isMobile: () => false,
        getI18n: () => ({ restoredClosedTab: "已恢复：{x}" }),
        showMessage: () => {},
    };
}

test("S4: NavigationService lifecycle, MRU recording and history tracking", async () => {
    const deps = createMockDeps();
    const nav = createNavigationService(deps);

    // 1. Initial MRU is empty
    assert.deepEqual(nav.getMru(), []);

    // 2. Record MRU entries
    const updated = nav.recordMru("tab-1");
    assert.deepEqual(updated, ["tab-1"]);
    assert.deepEqual(nav.getMru(), ["tab-1"]);

    // 3. Record open history
    await nav.recordOpenHistory({
        pinKey: "key-doc-1",
        rootId: "20261124-root1",
        title: "Test Doc 1",
    });
    const openHistory = nav.getOpenHistory();
    assert.ok(openHistory.length > 0, "Open history should contain entry");
    assert.equal(openHistory[0].key, "key-doc-1");

    // 4. Remove open history entry
    const removed = await nav.removeOpenHistoryEntry("key-doc-1");
    assert.equal(removed, true);
    assert.equal(nav.getOpenHistory().length, 0);

    // 5. Clean disposal
    nav.dispose();
});

test("S4: ThumbnailEngine sanitization and content measurement", () => {
    const dom = new JSDOM('<!doctype html><body><div id="thumb" class="sw__thumb"></div></body>');
    const { document } = dom.window;
    global.DOMParser = dom.window.DOMParser;

    const deps = createMockDeps();
    const nav = createNavigationService(deps);

    // 1. HTML sanitization strips unsafe tags
    const dirtyHtml = '<p>Safe Text</p><script>alert("xss")</script><iframe src="evil.html"></iframe>';
    const fragment = nav.sanitizeThumbHtml(dirtyHtml);
    assert.ok(fragment, "DocumentFragment should be generated");
    const container = document.createElement("div");
    container.appendChild(fragment);
    assert.equal(container.querySelector("script"), null, "script must be stripped");
    assert.equal(container.querySelector("iframe"), null, "iframe must be stripped");
    assert.ok(container.textContent.includes("Safe Text"), "Safe text must be retained");

    // 2. Clone limited content bounds deep clones
    const bigContainer = document.createElement("div");
    for (let i = 0; i < 50; i++) {
        const child = document.createElement("p");
        child.textContent = `Paragraph ${i}`;
        bigContainer.appendChild(child);
    }
    const cloned = nav.cloneLimitedContent(bigContainer, 5);
    assert.equal(cloned.childElementCount, 5, "Cloned content count must be clamped to max 5");

    nav.dispose();
});

test("S4 Negative probe: missing or invalid pinKey does not corrupt MRU", () => {
    const deps = createMockDeps();
    const nav = createNavigationService(deps);

    const mruBefore = nav.getMru();
    const result = nav.recordMru("");
    assert.deepEqual(result, mruBefore, "Recording empty key must not alter MRU");

    nav.dispose();
});
