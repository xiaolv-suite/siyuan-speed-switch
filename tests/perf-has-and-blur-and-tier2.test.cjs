// 性能专项回归门禁（msg#4068）：
// 1. 彻底清零 dist/index.css 与 src/styles/*.scss 中全部 :has() 选择器（=== 0）；
// 2. 清除列表子卡片与嵌套大半径 backdrop-filter（blur 28-40px），外层主弹层毛玻璃 <= 14px；
// 3. 冷启动 10 秒窗口内零 Tier 2 loadData I/O 风暴（延后至 11s + idle，且 onload 清洗/落戳不触发 800ms 回写），首次打开表面时按需加载。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const zlib = require("node:zlib");
const sass = require("sass");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");
const distCssPath = path.join(ROOT, "dist", "index.css");
const entryScssPath = path.join(ROOT, "src", "index.scss");
const stylesDir = path.join(ROOT, "src", "styles");

let cachedCompiledCss;
function compileEntryScss() {
    if (cachedCompiledCss === undefined) {
        cachedCompiledCss = sass.compile(entryScssPath).css;
    }
    return cachedCompiledCss;
}

function findHasOccurrences(text) {
    return [...String(text || "").matchAll(/:has\(/g)].map((m) => m[0]);
}

function findForbiddenStoreOrCardBlur(scssPolish, scssSkins) {
    const violations = [];
    if (/\.sw-home-store\s*\{[^}]*backdrop-filter:\s*(?:var\(--sw-blur-(?:lg|xl|2xl|3xl)\)|blur\((?:1[5-9]|[2-9]\d)px\))/s.test(scssPolish)) {
        violations.push("store-outer-blur-gt-14px");
    }
    if (/\.sw-home-store__card\s*\{[^}]*backdrop-filter:\s*(?!none)/s.test(scssPolish)) {
        violations.push("store-card-backdrop-filter");
    }
    if (/\.sw-home-store__detail\s*\{[^}]*backdrop-filter:\s*(?!none)/s.test(scssPolish)) {
        violations.push("store-detail-backdrop-filter");
    }
    if (/\.sw__doc-item[^}]*backdrop-filter:\s*(?!none)/s.test(scssSkins)) {
        violations.push("skins-list-item-backdrop-filter");
    }
    return violations;
}

test("perf gate 1: compiled CSS (sass in-memory & dist/index.css if present) and src/styles/*.scss contain ZERO :has() selectors", () => {
    const scssFiles = fs.readdirSync(stylesDir).filter((f) => f.endsWith(".scss")).sort();
    for (const file of scssFiles) {
        const src = readSourceText(path.join(stylesDir, file));
        assert.deepEqual(
            findHasOccurrences(src),
            [],
            `${file} must contain 0 :has() selectors`,
        );
    }

    const compiledCss = compileEntryScss();
    assert.ok(compiledCss.length > 0, "in-memory sass compilation of src/index.scss must produce CSS");
    assert.deepEqual(
        findHasOccurrences(compiledCss),
        [],
        "in-memory compiled src/index.scss must contain exactly 0 :has() selectors",
    );

    if (fs.existsSync(distCssPath)) {
        const distCss = fs.readFileSync(distCssPath, "utf8");
        assert.deepEqual(
            findHasOccurrences(distCss),
            [],
            "dist/index.css must contain exactly 0 :has() selectors",
        );
    }

    // Negative probe: injecting a :has() selector must fail the gate
    assert.throws(() => {
        assert.deepEqual(findHasOccurrences("body:has(.b3-dialog--open) .sw-fab-root { display: none; }"), []);
    }, assert.AssertionError);
});

test("perf gate 2: list sub-cards and skins strip nested/heavy backdrop-filter blur", () => {
    const polishScss = readSourceText(path.join(stylesDir, "_11-ui-polish.scss"));
    const skinsScss = readSourceText(path.join(stylesDir, "_10-skins.scss"));
    const switcherMobileScss = readSourceText(path.join(stylesDir, "_03-switcher-mobile.scss"));
    const cssTargets = [compileEntryScss()];
    if (fs.existsSync(distCssPath)) {
        cssTargets.push(fs.readFileSync(distCssPath, "utf8"));
    }

    assert.deepEqual(findForbiddenStoreOrCardBlur(polishScss, skinsScss), []);
    assert.match(
        switcherMobileScss,
        /\.sw__mobile-sheet,\s*\.sw__mobile-sort-sheet\s*\{[^}]*backdrop-filter:\s*var\(--sw-blur-md\)/s,
        "mobile main sheets (.sw__mobile-sheet, .sw__mobile-sort-sheet) must use <=14px blur (--sw-blur-md)",
    );
    assert.equal(
        /\.sw__mobile-sheet,\s*\.sw__mobile-sort-sheet\s*\{[^}]*backdrop-filter:\s*(?:var\(--sw-blur-(?:lg|xl|2xl|3xl)\)|blur\((?:1[5-9]|[2-9]\d)px\))/s.test(switcherMobileScss),
        false,
        "mobile main sheets must not exceed 14px blur",
    );
    for (const compiled of cssTargets) {
        assert.equal(
            /\.sw-home-store__card\s*\{[^}]*backdrop-filter/s.test(compiled),
            false,
            "compiled CSS must not apply backdrop-filter on .sw-home-store__card",
        );
        assert.equal(
            /\.sw-home-store__detail\s*\{[^}]*backdrop-filter/s.test(compiled),
            false,
            "compiled CSS must not apply backdrop-filter on .sw-home-store__detail",
        );
        assert.equal(
            /backdrop-filter:\s*(?:[^;]*blur\((?:1[5-9]|[2-9]\d)px\)|var\(--sw-blur-(?:lg|xl|2xl|3xl)\))/.test(compiled),
            false,
            "compiled CSS must not apply blur > 14px or --sw-blur-lg/xl/2xl/3xl in backdrop-filter",
        );
    }

    // Negative probe: injecting blur(28px) / var(--sw-blur-2xl) on store cards must fail
    const poisoned = `${polishScss}\n.sw-home-store__card { backdrop-filter: var(--sw-blur-2xl); }`;
    assert.ok(findForbiddenStoreOrCardBlur(poisoned, skinsScss).includes("store-card-backdrop-filter"));
});

test("perf gate 3: cold-start 10s window fires 0 Tier 2 loadData requests and defers schema stamp", async () => {
    const storageSyncSrc = readSourceText(path.join(ROOT, "src", "runtime", "storage-sync.ts"));
    const delayMatch = storageSyncSrc.match(/this\.tier2ScheduledTimer\s*=\s*window\.setTimeout\(scheduleIdle,\s*(\d+)\)/);
    assert.ok(delayMatch, "scheduleTier2Load must schedule timer via window.setTimeout");
    assert.ok(Number(delayMatch[1]) >= 10000, `Tier 2 background delay (${delayMatch[1]}ms) must exceed 10s cold-start window`);

    const loadedTier2Keys = [];
    const savedKeys = [];
    const timers = new Map();
    let nextTimerId = 1;

    const origLoad = Module._load;
    const origWindow = global.window;
    const origDocument = global.document;
    try {
        Module._load = function (request, parent, isMain) {
            if (request.endsWith(".scss")) return {};
            if (request === "siyuan") {
                return {
                    Plugin: class MockPlugin {
                        constructor() { this.data = {}; this.name = "siyuan-speed-switch"; this.i18n = {}; this.eventBus = { on() {}, off() {} }; }
                        addIcons() {}
                        addTopBar() { return {}; }
                        addCommand() {}
                        addDock() {}
                        removeDock() {}
                        loadData() { return Promise.resolve(null); }
                        saveData() { return Promise.resolve(); }
                    },
                    Dialog: class MockDialog { constructor() { this.element = { classList: { add() {} }, querySelector() { return null; }, setAttribute() {} }; } destroy() {} },
                    Menu: class MockMenu {},
                    getFrontend: () => "desktop",
                    getAllTabs: () => [],
                    getActiveTab: () => undefined,
                    openTab: async () => {},
                    showMessage: () => {},
                };
            }
            return origLoad.call(this, request, parent, isMain);
        };

        const mockDoc = {
            body: { children: [], dataset: {}, style: {}, appendChild() {}, querySelectorAll: () => [], querySelector: () => null },
            documentElement: { clientWidth: 1280, clientHeight: 800 },
            activeElement: null,
            addEventListener() {},
            removeEventListener() {},
            querySelectorAll: () => [],
            querySelector: () => null,
            getElementById: () => null,
            createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, appendChild() {}, append() {}, addEventListener() {}, remove() {} }),
        };
        global.document = mockDoc;
        global.window = {
            innerWidth: 1280,
            innerHeight: 800,
            location: { pathname: "/" },
            addEventListener() {},
            removeEventListener() {},
            matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
            setInterval: () => 0,
            clearInterval: () => {},
            requestAnimationFrame: (cb) => { const id = nextTimerId++; timers.set(id, { fn: cb, ms: 16 }); return id; },
            cancelAnimationFrame: (id) => { timers.delete(id); },
            setTimeout: (fn, ms) => {
                const id = nextTimerId++;
                timers.set(id, { fn, ms });
                return id;
            },
            clearTimeout: (id) => { timers.delete(id); },
            requestIdleCallback: (cb) => {
                const id = nextTimerId++;
                timers.set(id, { fn: cb, ms: 0, idle: true });
                return id;
            },
            cancelIdleCallback: (id) => { timers.delete(id); },
        };

        delete require.cache[require.resolve("../src/index.ts")];
        const SpeedSwitchPlugin = require("../src/index.ts").default;
        const plugin = new SpeedSwitchPlugin();
        const tier1Set = new Set(["sw_settings", "sw_mru", "sw_pinned", "sw_quick_actions", "sw_quick_actions_defaults"]);
        plugin.loadData = async (key) => {
            if (!tier1Set.has(key)) loadedTier2Keys.push(key);
            return null;
        };
        plugin.saveData = async (key) => { savedKeys.push(key); };
        plugin.externalJsonIO = { read: async () => ({ kind: "missing" }) };

        await plugin.onload();
        plugin.onLayoutReady();

        // Simulate advancing past the 800ms save debounce & 5s window (only timers < 10000ms)
        for (const [id, entry] of [...timers.entries()]) {
            if (!entry.idle && entry.ms < 10000) {
                timers.delete(id);
                await entry.fn();
            }
        }
        assert.equal(loadedTier2Keys.length, 0, "No Tier 2 loadData may fire inside the first 10 seconds when user has not opened any surface");
        assert.equal(savedKeys.length, 0, "No Tier 2 schema/defaults save may fire during cold start before Tier 2 loads");
        assert.equal(plugin.tier2Ready, false);

        // Pre-populated in-memory Tier 2 state (e.g., before lazy load completes) must be preserved
        const sentinelHome = { schemaVersion: 1, instances: [{ instanceId: "w1", moduleId: "today-tasks", enabled: true, config: {} }], layouts: { desktop: [] } };
        plugin.data.sw_home_state = sentinelHome;

        await plugin.ensureTier2Loaded();
        assert.equal(plugin.tier2Ready, true);
        assert.equal(loadedTier2Keys.length, 13, "On-demand ensureTier2Loaded must read all 13 Tier 2 keys");
        assert.deepEqual(plugin.data.sw_home_state, sentinelHome, "Pre-populated in-memory Tier 2 state must not be clobbered");

        await plugin.onunload();
    } finally {
        Module._load = origLoad;
        global.window = origWindow;
        global.document = origDocument;
    }
});

function walkDistJsCss(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            out.push(...walkDistJsCss(full));
        } else if (entry.isFile() && /\.(js|css)$/i.test(entry.name)) {
            out.push(full);
        }
    }
    return out.sort();
}

function readZipJsCssEntries(zipBuf) {
    let eocdOffset = -1;
    for (let i = zipBuf.length - 22; i >= 0; i -= 1) {
        if (zipBuf.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    assert.ok(eocdOffset >= 0, "package.zip must contain a valid EOCD header");
    const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
    let p = zipBuf.readUInt32LE(eocdOffset + 16);
    const items = [];
    for (let i = 0; i < totalEntries; i += 1) {
        assert.equal(zipBuf.readUInt32LE(p), 0x02014b50, "central directory entry signature");
        const compression = zipBuf.readUInt16LE(p + 10);
        const compressedSize = zipBuf.readUInt32LE(p + 20);
        const nameLen = zipBuf.readUInt16LE(p + 28);
        const extraLen = zipBuf.readUInt16LE(p + 30);
        const commentLen = zipBuf.readUInt16LE(p + 32);
        const localHeaderOffset = zipBuf.readUInt32LE(p + 42);
        const name = zipBuf.toString("utf8", p + 46, p + 46 + nameLen);
        if (/\.(js|css)$/i.test(name)) {
            const localFileNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
            const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
            const dataOffset = localHeaderOffset + 30 + localFileNameLen + localExtraLen;
            const compressedData = zipBuf.subarray(dataOffset, dataOffset + compressedSize);
            const content = (compression === 8 ? zlib.inflateRawSync(compressedData) : compressedData).toString("utf8");
            items.push({name, content});
        }
        p += 46 + nameLen + extraLen + commentLen;
    }
    return items;
}

function scanBundleEntriesForHas(entries) {
    const violations = [];
    for (const {name, content} of entries) {
        const hits = findHasOccurrences(content);
        if (hits.length > 0) {
            violations.push({name, count: hits.length});
        }
    }
    return violations;
}

test("perf gate 4: src/snippet-studio-model.js, recursive dist/**/*.{js,css}, and all package.zip .js/.css entries contain ZERO :has(", () => {
    const studioModelSrc = readSourceText(path.join(ROOT, "src", "snippet-studio-model.js"));
    assert.deepEqual(
        findHasOccurrences(studioModelSrc),
        [],
        "src/snippet-studio-model.js must contain 0 :has() selectors",
    );

    const distDir = path.join(ROOT, "dist");
    assert.ok(fs.existsSync(distDir), "dist/ directory must exist after build");
    const distFiles = walkDistJsCss(distDir);
    assert.ok(distFiles.length >= 4, `expected recursive dist/**/*.{js,css} entries >= 4, got ${distFiles.length}`);
    const distEntries = distFiles.map((filePath) => ({
        name: path.relative(ROOT, filePath).replace(/\\/g, "/"),
        content: fs.readFileSync(filePath, "utf8"),
    }));
    assert.deepEqual(
        scanBundleEntriesForHas(distEntries),
        [],
        "recursive dist/**/*.{js,css} scan must contain strictly 0 :has( matches",
    );

    const zipPath = path.join(ROOT, "package.zip");
    assert.ok(fs.existsSync(zipPath), "package.zip must exist after build");
    const zipEntries = readZipJsCssEntries(fs.readFileSync(zipPath));
    assert.ok(
        zipEntries.some((entry) => entry.name === "snippet-studio.js"),
        "package.zip must include snippet-studio.js for lazy-chunk :has( scanning",
    );
    assert.ok(zipEntries.length >= 4, `expected package.zip .js/.css entries >= 4, got ${zipEntries.length}`);
    assert.deepEqual(
        scanBundleEntriesForHas(zipEntries),
        [],
        "every .js/.css entry inside package.zip must contain strictly 0 :has( matches",
    );

    // Negative probes: injecting :has( into simulated snippet-studio.js or CSS bundle must fail
    const poisonedEntries = [
        {name: "snippet-studio.js", content: "const css = '.li:has(.block-focus)>.protyle-action{color:red}';"},
        {name: "index.css", content: ".p:has(span.img){text-align:center}"},
    ];
    const poisonedViolations = scanBundleEntriesForHas(poisonedEntries);
    assert.equal(poisonedViolations.length, 2, "negative probe must flag both poisoned JS and CSS entries");
    assert.throws(() => {
        assert.deepEqual(poisonedViolations, []);
    }, assert.AssertionError);
});
