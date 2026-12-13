const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createSearchService } = require("../src/services/search/search-service");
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
        getI18n: () => ({}),
    };
}

test("S5: SearchService query parsing, command mode detection and filtering", () => {
    const deps = createMockDeps();
    const search = createSearchService(deps);

    // 1. Command mode detection (both > and fullwidth 》)
    assert.equal(search.isCommandMode(">reload"), true);
    assert.equal(search.isCommandMode("》reload"), true);
    assert.equal(search.isCommandMode("regular query"), false);
    assert.equal(search.extractCommandQuery("> reload "), "reload");
    assert.equal(search.extractCommandQuery("》 reload "), "reload");

    // 2. Command filtering
    const commands = [
        { id: "cmd-1", label: "Open Daily Note", command: "daily" },
        { id: "cmd-2", label: "Reload Window", command: "reload" },
        { id: "cmd-3", label: "Close All Tabs", command: "close-all" },
    ];
    const filtered = search.filterCommands(">reload", commands);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, "cmd-2");

    // 3. Query parsing
    const parsed = search.parseQuery("foo bar -baz");
    assert.ok(parsed.terms.includes("foo"));
    assert.ok(parsed.terms.includes("bar"));

    // 4. Clean disposal
    search.dispose();
});

test("S5 Negative probe: empty query returns all commands", () => {
    const deps = createMockDeps();
    const search = createSearchService(deps);

    const commands = [
        { id: "cmd-1", label: "Item 1" },
        { id: "cmd-2", label: "Item 2" },
    ];
    const filtered = search.filterCommands("", commands);
    assert.equal(filtered.length, 2, "Empty query must return all commands");

    search.dispose();
});
