const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {runCompatibilityProbe, readFixture} = require("../scripts/siyuan-compatibility-probe.cjs");

const fixturePath = path.join(__dirname, "fixtures", "siyuan-compatibility-probes.json");

test("T-7114 compatibility probe exercises both 3.8.x shapes and lifecycle", () => {
    const report = runCompatibilityProbe();
    assert.equal(report.versions.length, 2);
    assert.equal(report.aliases.length, 2);
    assert.equal(report.lifecycle.checked, 5);
    assert.deepEqual(report.versions.map((entry) => entry.version), ["3.8.4-beta.2", "3.8.6"]);
});

test("T-7114 probe rejects a path-only title record when its safe path disappears", () => {
    const fixture = readFixture(fixturePath);
    fixture.versions[1].titleSearch.record.path = "/unsafe/title.md";
    assert.throws(() => runCompatibilityProbe({fixture}), /3\.8\.6 标题路径记录未归一化/);
});

test("T-7114 probe rejects lifecycle cleanup drift", () => {
    const fixture = readFixture(fixturePath);
    const source = fs.readFileSync(path.join(__dirname, "..", "src", "index.ts"), "utf8")
        .replace("delete (window as any).siyuanSpeedSwitch;", "void window;");
    assert.throws(() => runCompatibilityProbe({fixture, sourceText: source}), /生命周期接线缺失/);
});

test("T-7114 probe runs under plain Node without TS loader and util keys stay aligned with constants.ts", () => {
    const root = path.join(__dirname, "..");
    const utilSource = fs.readFileSync(path.join(root, "src", "util.ts"), "utf8");
    assert.doesNotMatch(utilSource, /require\(["']\.\/constants(?:\.ts)?["']\)/,
        "util.ts must not require TS constants at runtime (plain Node probe breaks)");
    const util = require("../src/util.js");
    const constants = require("../src/constants.ts");
    const expected = [constants.MRU_KEY, constants.HISTORY_KEY, constants.CLOSED_HISTORY_KEY, constants.FAV_COLLAPSED_KEY];
    assert.deepEqual([...util.DEVICE_LOCAL_KEYS].sort(), [...expected].sort(),
        "util.js L0a DEVICE_LOCAL_KEYS must match src/constants.ts exports");
    for (const key of expected) assert.equal(util.isDeviceLocalKey(key), true);
    assert.equal(util.isDeviceLocalKey(constants.PINNED_KEY), false);
    assert.equal(util.isDeviceLocalKey(constants.THUMB_CACHE_KEY), false,
        "thumb cache must stay out of the 5MB shared localStorage quota");
    const expectedCache = [constants.THUMB_CACHE_KEY, constants.RELATED_SWR_KEY];
    assert.deepEqual([...util.INDEXEDDB_CACHE_KEYS].sort(), [...expectedCache].sort(),
        "util.js L0b INDEXEDDB_CACHE_KEYS must match src/constants.ts exports");
    for (const key of expectedCache) assert.equal(util.isIndexedDbCacheKey(key), true);
    const {spawnSync} = require("node:child_process");
    const result = spawnSync(process.execPath, ["scripts/siyuan-compatibility-probe.cjs"], {
        cwd: root,
        encoding: "utf8",
        env: {...process.env, NODE_OPTIONS: ""},
    });
    assert.equal(result.status, 0, `plain Node compatibility probe failed: ${result.stderr || result.stdout}`);
    assert.match(result.stdout, /siyuan-compatibility-probe: 2 versions, 2 alias cases valid/);
});
