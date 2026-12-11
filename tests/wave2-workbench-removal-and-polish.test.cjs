const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const {readSourceFile, readStyleSource} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

test("Wave 2: workbench surface & 75-line local Esc patch are cleanly removed", () => {
    const lifecycleSrc = readSourceFile("src/runtime/lifecycle-commands.ts");
    const indexSrc = readSourceFile("src/index.ts");
    const {PLATFORM_SURFACE_IDS, MODULE_TOGGLE_KEYS, isSurfaceModuleEnabled} = require("../src/platform-surface-model.js");

    assert.doesNotMatch(lifecycleSrc, /onModalEscapeArbiter/, "75-line local Esc patch must be removed");
    assert.deepEqual(PLATFORM_SURFACE_IDS, ["switcher", "studio"]);
    assert.deepEqual(MODULE_TOGGLE_KEYS, ["studio", "floatingBall"]);
    assert.equal(isSurfaceModuleEnabled("workbench", {workbench: true, studio: true, floatingBall: true}), false);
    assert.match(indexSrc, /if\s*\(surface === "workbench"\)\s*\{\s*this\.redirectLegacyWorkbenchEntry\(context\);\s*return;\s*\}/);
    assert.match(lifecycleSrc, /redirectLegacyWorkbenchEntry\(/);
});

test("Wave 2: snippet-recycle persists up to 5 restore undo steps across store round-trips", () => {
    const {
        SNIPPET_RESTORE_UNDO_MAX,
        normalizeRecycleStore,
        pushRestoreUndoEntry,
        popRestoreUndoEntry,
        appendRecycleEntry,
        buildRecycleEntry,
        clearRecycleStore,
    } = require("../src/snippet-recycle.js");
    const {normalizeSnippetBackup} = require("../src/snippet-studio-model.js");

    assert.equal(SNIPPET_RESTORE_UNDO_MAX, 5);
    let store = normalizeRecycleStore(null);
    for (let i = 1; i <= 7; i++) {
        store = pushRestoreUndoEntry(store, {
            kind: "siyuan-snippet-backup",
            version: 1,
            createdAt: 1732838400000 + i * 1000,
            source: "undo",
            exportedAt: `2026-11-29T00:0${i}:00Z`,
            settings: {enabledCSS: true, enabledJS: true},
            snippets: [{id: `20261129000000-aaaa00${i}`, name: `step-${i}`, type: "css", enabled: true, content: `.s${i}{}`}],
        });
    }
    assert.equal(store.restoreUndoStack.length, 5, "undo stack must retain latest 5 steps");
    assert.equal(store.restoreUndoStack[0].snippets[0].name, "step-3");
    assert.equal(store.restoreUndoStack[4].snippets[0].name, "step-7");
    const reloadedBackup = normalizeSnippetBackup(normalizeRecycleStore(JSON.parse(JSON.stringify(store))).restoreUndoStack[0]);
    assert.ok(reloadedBackup, "persisted restoreUndoStack entry must pass normalizeSnippetBackup after reload");
    assert.equal(reloadedBackup.kind, "siyuan-snippet-backup");
    assert.ok(reloadedBackup.createdAt > 0);

    // Appending/clearing recycle entries must preserve restoreUndoStack
    const rec = buildRecycleEntry({origin: "overwrite", snippetId: "s1", name: "n", type: "css", content: ".x{}"}, Date.now());
    const appended = appendRecycleEntry(store, rec, Date.now());
    assert.equal(appended.store.restoreUndoStack.length, 5);
    const cleared = clearRecycleStore(appended.store);
    assert.equal(cleared.entries.length, 0);
    assert.equal(cleared.restoreUndoStack.length, 5);

    const popped = popRestoreUndoEntry(cleared);
    assert.equal(popped.entry.snippets[0].name, "step-7");
    assert.equal(popped.store.restoreUndoStack.length, 4);
});

test("Wave 2: cleanOrphanThirdPartyActionsFromState removes providerMissing actions while keeping builtins & active plugins", () => {
    const {cleanOrphanThirdPartyActionsFromState} = require("../src/floating-ball-settings-model.js");
    const quickActions = [
        {id: "journal", label: "日记", icon: "iconCalendar", kind: "builtin", value: "journal", targets: ["desktop"], order: 10, enabled: true},
        {id: "dead-plugin::cmd", label: "DeadCmd", icon: "iconPlugin", kind: "command", value: "dead-plugin::cmd", targets: ["desktop"], order: 20, enabled: true},
        {id: "alive-plugin/act", label: "AliveAct", icon: "iconPlugin", kind: "adapter", value: "alive-plugin/act", targets: ["desktop"], order: 30, enabled: true},
    ];
    const floatingBall = {
        schemaVersion: 1,
        enabled: {desktop: true, sidebar: false, mobile: true},
        clickAction: {desktop: "dead-plugin::cmd", sidebar: "switcher", mobile: "switcher"},
        behavior: {
            flickActions: {up: "more", down: "dead-adapter/x", left: "alive-plugin/act", right: ""},
            doubleTapAction: "dead-plugin::cmd",
            longPressAction: "journal",
        },
        digitSlots: {
            desktop: [{kind: "action", actionId: "dead-adapter/x"}, {kind: "action", actionId: "journal"}, null, null, null, null, null, null, null],
            sidebar: Array(9).fill(null),
            mobile: Array(9).fill(null),
        },
        actions: {
            desktop: [
                {actionId: "journal", enabled: true, firstLayer: true, order: 10},
                {actionId: "dead-plugin::cmd", enabled: true, firstLayer: true, order: 20},
                {actionId: "dead-adapter/x", enabled: true, firstLayer: false, order: 30},
                {actionId: "alive-plugin/act", enabled: true, firstLayer: false, order: 40},
            ],
            sidebar: [],
            mobile: [{actionId: "dead-plugin::cmd", enabled: true, firstLayer: false, order: 10}],
        },
    };
    const catalog = [
        {id: "journal", kind: "builtin", value: "journal", available: true},
        {id: "dead-plugin::cmd", kind: "command", value: "dead-plugin::cmd", available: false, providerMissing: true},
        {id: "alive-plugin/act", kind: "adapter", value: "alive-plugin/act", available: true},
    ];

    const res = cleanOrphanThirdPartyActionsFromState({quickActions, floatingBall, catalog});
    assert.equal(res.removedCount, 2);
    assert.deepEqual(res.removedIds.sort(), ["dead-adapter/x", "dead-plugin::cmd"]);
    assert.deepEqual(res.quickActions.map((a) => a.id), ["journal", "alive-plugin/act"]);
    assert.deepEqual(res.floatingBall.actions.desktop.map((a) => a.actionId), ["journal", "alive-plugin/act"]);
    assert.deepEqual(res.floatingBall.actions.mobile, []);
    assert.equal(res.floatingBall.clickAction.desktop, "switcher");
    assert.equal(res.floatingBall.digitSlots.desktop[0], null);
    assert.equal(res.floatingBall.digitSlots.desktop[1].actionId, "journal");
    assert.equal(res.floatingBall.behavior.flickActions.down, "");
    assert.equal(res.floatingBall.behavior.flickActions.left, "alive-plugin/act");
    assert.equal(res.floatingBall.behavior.doubleTapAction, "");
    assert.equal(res.floatingBall.behavior.longPressAction, "journal");
});

test("Wave 2: mobile-snippet-toggles is lightweight and toggles CSS/JS snippets cleanly", async () => {
    const mobileTogglesSrc = readSourceFile("src/mobile-snippet-toggles.ts");
    assert.doesNotMatch(mobileTogglesSrc, /snippet-studio-ui|snippet-studio-preview|snippet-diff|snippet-formatter|snippet-lint/);

    const {openMobileSnippetToggleSheet} = require("../src/mobile-snippet-toggles.ts");
    const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {url: "http://localhost/"});
    global.window = dom.window;
    global.document = dom.window.document;

    let snippetsState = [
        {id: "s1", name: "Clean Table", type: "css", enabled: false, content: ".protyle table{}", disabledInPublish: false},
        {id: "s2", name: "Helper Script", type: "js", enabled: true, content: "console.log(1)", disabledInPublish: false},
    ];
    let flagsState = {enabledCSS: true, enabledJS: true};
    const calls = [];
    const fetchMock = async (url, init) => {
        const body = JSON.parse(init.body);
        calls.push({url, body});
        if (url === "/api/snippet/getSnippet") return {ok: true, json: async () => ({code: 0, data: {snippets: snippetsState}})};
        if (url === "/api/snippet/setSnippet") {
            snippetsState = body.snippets;
            return {ok: true, json: async () => ({code: 0})};
        }
        if (url === "/api/setting/setSnippet") {
            flagsState = body;
            return {ok: true, json: async () => ({code: 0})};
        }
        return {ok: false, status: 404, json: async () => ({code: -1})};
    };

    let closed = false;
    const handle = openMobileSnippetToggleSheet({
        doc: dom.window.document,
        fetchImpl: fetchMock,
        getSnippetSettings: () => flagsState,
        onClose: () => { closed = true; },
    });

    await new Promise((r) => setTimeout(r, 30));
    const sheetEl = dom.window.document.querySelector(".sw-mobile-snippet-sheet");
    assert.equal(sheetEl.classList.contains("sw__mobile-sheet--open"), true, "sheet must mount with sw__mobile-sheet--open class");
    const rows = dom.window.document.querySelectorAll(".sw-mobile-snippet-sheet__row");
    assert.equal(rows.length, 2);
    const firstSwitch = rows[0].querySelector('input[type="checkbox"]');
    assert.equal(firstSwitch.checked, false);
    firstSwitch.checked = true;
    firstSwitch.dispatchEvent(new dom.window.Event("change", {bubbles: true}));
    await new Promise((r) => setTimeout(r, 40));

    assert.equal(snippetsState[0].enabled, true);
    assert.ok(dom.window.document.getElementById("snippetCSSs1"), "enabled CSS snippet must sync style tag");
    assert.ok(calls.some((c) => c.url === "/api/snippet/setSnippet"));

    // Escape closes mobile snippet sheet even when lv-notice-active-card is on stack
    const {lvSurfaceStack} = require("../src/libs/lv-notice-kit.ts");
    let toastDismissed = false;
    const unregToast = lvSurfaceStack.push({id: "lv-notice-active-card", layer: "notice-card", dismiss: () => { toastDismissed = true; return true; }});
    dom.window.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true}));
    assert.equal(closed, true, "Escape must dismiss mobile snippet sheet above toast");
    assert.equal(toastDismissed, false, "toast below sheet must not steal Escape");
    unregToast();
    assert.equal(dom.window.document.querySelector(".sw-mobile-snippet-overlay"), null);
});

test("Wave 2: Neon walkthrough P0/P1 regressions stay closed", () => {
    const zh = require("../src/i18n/zh-CN.json");
    const en = require("../src/i18n/en.json");
    assert.equal(zh.platformGuideSettings.includes("{workbench}"), false, "guide footer must not leak {workbench}");
    assert.equal(en.platformGuideSettings.includes("{workbench}"), false, "en guide footer must not leak {workbench}");
    assert.equal(zh.platformGuideIntro.includes("三个工作面板"), false, "guide intro must reflect 2 surfaces");
    assert.equal(zh.snippetStudioTitle, zh.dialogStudioTitle, "studio title must match header nav label");

    const mobileScss = readStyleSource("src/styles/_03-switcher-mobile.scss");
    assert.match(mobileScss, /\.sw__mobile-sheet\s+\.sw__mobile-sheet-item\s*\{[\s\S]*?\.sw-mobile-snippet-sheet__type\s*\{\s*flex:\s*none;/);
    const cardsSrc = readSourceFile("src/runtime/switcher-cards.ts");
    const dialogSrc = readSourceFile("src/runtime/switcher-dialog.ts");
    const guideSrc = readSourceFile("src/runtime/settings-host.ts");
    assert.ok((cardsSrc.match(/this\.renderWorkbench\(rootScroll/g) || []).length >= 2, "async renderList paths must restore compact capsules");
    assert.ok((dialogSrc.match(/this\.renderWorkbench\(/g) || []).length >= 4, "dialog sort/group updates must restore compact capsules");
    assert.match(guideSrc, /lvSurfaceStack\.push\(\{\s*id:\s*"sw-platform-guide",\s*layer:\s*"modal"/, "platform guide must register modal Esc layer");
});

test("Wave 2: switcher .sw__workbench collapses to compact mode capsules and path drill-down has 30s cache", () => {
    const docSearchHost = readSourceFile("src/runtime/doc-search-host.ts");
    const docSearchUi = readSourceFile("src/doc-search-ui.ts");
    const docSearchState = readSourceFile("src/doc-search-state.ts");

    assert.match(docSearchHost, /sw__workbench--compact/);
    assert.match(docSearchHost, /sw__workbench-capsules/);
    assert.match(docSearchHost, /sw__workbench-drawer fn__none/);
    assert.match(docSearchUi, /PATH_CACHE_TTL_MS\s*=\s*30_000/);
    assert.match(docSearchState, /pathCache:\s*Map/);
});

test("Wave 2: CSS invariants hold (0 :has(, 0 blur >= 15px, 0 bare :root)", () => {
    const styleText = readSourceFile("src/index.scss");
    assert.equal(/:has\s*\(/.test(styleText), false, "0 :has( allowed");
    assert.equal(/(?:^|[^\w-]):root\b/.test(styleText), false, "0 bare :root allowed");
    const blurs = [...styleText.matchAll(/blur\(\s*(\d+(?:\.\d+)?)px\s*\)/g)].map((m) => Number(m[1]));
    const heavy = blurs.filter((px) => px >= 15);
    assert.deepEqual(heavy, [], `0 blur(>=15px) allowed, found: ${heavy.join(", ")}`);
    const distCss = fs.readFileSync(path.join(ROOT, "dist", "index.css"), "utf8");
    assert.equal(/:has\s*\(/.test(distCss), false, "built CSS must have 0 :has(");
    assert.equal(/(?:^|[^a-zA-Z0-9_-]):root\b/.test(distCss), false, "built CSS must have 0 bare :root");
});
