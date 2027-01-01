"use strict";

// 四原语第二批 · speed 兼容读门禁（kit #99 lv-boundary-schema）：
// 真实历史快照直读 / 旧版本迁移 / 未知、未来、非法版本 fail-closed + 原文隔离。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
    parseLvBoundaryJson,
    FLOATING_BALL_SETTINGS_COMPAT_VERSIONS,
    DOCUMENT_SETS_COMPAT_VERSIONS,
    CONFIG_PACK_COMPAT_VERSIONS,
    migrateFloatingBallSettingsV0ToV1,
    migrateDocumentSetsV0ToV1,
    parseFloatingBallSettingsCompat,
    parseDocumentSetsCompat,
    parseConfigPackCompat,
} = require("../src/compat-read-gate.js");
const {
    exportFloatingBallSettings,
    importFloatingBallSettings,
} = require("../src/floating-ball-settings-model.js");
const {createDefaultFloatingBallConfig} = require("../src/floating-ball-model.js");
const {getDefaultQuickActions} = require("../src/quick-actions.js");
const {
    normalizeDocumentSets,
} = require("../src/document-sets.js");
const {
    buildConfigPack,
    normalizeConfigPackImport,
} = require("../src/config-pack-model.js");
const {runStorageMigration} = require("../src/storage-migration.js");

const FIXTURES = path.join(__dirname, "fixtures", "compat-read");

function fixtureText(name) {
    return fs.readFileSync(path.join(FIXTURES, name), "utf8");
}

function fixtureJson(name) {
    return JSON.parse(fixtureText(name));
}

function captureQuarantine() {
    const calls = [];
    const quarantine = (input) => {
        calls.push(input);
        return `quarantine://${input.source}/${calls.length}.json`;
    };
    return {calls, quarantine};
}

test("compat-read: 兼容版本声明与历史事实一致", () => {
    assert.deepEqual([...FLOATING_BALL_SETTINGS_COMPAT_VERSIONS], [0]);
    assert.deepEqual([...DOCUMENT_SETS_COMPAT_VERSIONS], [0]);
    assert.deepEqual([...CONFIG_PACK_COMPAT_VERSIONS], []);
});

test("compat-read: floating-ball v0.29 真实裸数组旧快照可读并迁移", () => {
    const rawText = fixtureText("floating-ball-v0-v0.29.0-bare-quick-actions.json");
    const legacy = JSON.parse(rawText);
    assert.ok(Array.isArray(legacy), "v0.29 快照应为裸 quick-action 数组");
    assert.ok(legacy.length > 0);

    const {calls, quarantine} = captureQuarantine();
    const parsed = parseFloatingBallSettingsCompat(rawText, {
        boundary: "import-file",
        source: "floating-ball-v0.29",
        quarantine,
    });
    assert.equal(parsed.ok, true);
    assert.equal(parsed.reason, "legacy-quick-actions");
    assert.equal(parsed.legacyShape, true);
    assert.equal(parsed.migrated, true);
    assert.deepEqual(parsed.value.quickActions, legacy);
    assert.equal(parsed.value.schemaVersion, 1);
    assert.equal(calls.length, 0, "可迁移旧版本不应触发隔离");

    const currentConfig = createDefaultFloatingBallConfig();
    const currentActions = [];
    const previousConfig = JSON.stringify(currentConfig);
    const imported = importFloatingBallSettings(rawText, currentConfig, currentActions, {
        boundary: "import-file",
        source: "floating-ball-v0.29",
        quarantine,
    });
    assert.equal(imported.ok, true);
    assert.equal(imported.reason, "legacy-quick-actions");
    assert.equal(imported.migrated, true);
    assert.equal(imported.quickActions.length > 0, true, "旧版快捷动作应被接受");
    assert.deepEqual(imported.config.enabled, currentConfig.enabled, "裸数组旧格式不得改 floating-ball 开关");
    assert.deepEqual(imported.config.position, currentConfig.position, "裸数组旧格式不得改 floating-ball 位置");
    assert.equal(JSON.stringify(currentConfig), previousConfig, "输入配置对象不得被修改");
    assert.equal(calls.length, 0);
});

test("compat-read: floating-ball v0.30 早期信封与 v2027.1.0 当前快照均可读", () => {
    for (const [name, expectQuickActionKeys] of [
        ["floating-ball-v1-v0.30.0-envelope.json", true],
        ["floating-ball-v1-v2027.1.0-envelope.json", true],
    ]) {
        const rawText = fixtureText(name);
        const pack = JSON.parse(rawText);
        const {calls, quarantine} = captureQuarantine();
        const parsed = parseFloatingBallSettingsCompat(rawText, {
            boundary: "import-file",
            source: name,
            quarantine,
        });
        assert.equal(parsed.ok, true, name);
        assert.equal(parsed.reason, "imported", name);
        assert.equal(parsed.legacyShape, false, name);
        assert.equal(parsed.migrated, false, name);
        assert.equal(parsed.value.schemaVersion, 1, name);
        assert.equal(parsed.value.floatingBall.schemaVersion, 1, name);
        assert.ok(Array.isArray(parsed.value.quickActions), name);
        assert.equal(parsed.value.quickActions.length, pack.quickActions.length, name);
        assert.equal(calls.length, 0, name);

        const current = createDefaultFloatingBallConfig();
        const imported = importFloatingBallSettings(rawText, current, [], {
            boundary: "import-file",
            source: name,
            quarantine,
        });
        assert.equal(imported.ok, true, name);
        assert.equal(imported.reason, "imported", name);
        assert.equal(imported.migrated, false, name);
        assert.equal(imported.quickActions.length, pack.quickActions.length, name);
        assert.equal(calls.length, 0, name);
    }
    const early = fixtureJson("floating-ball-v1-v0.30.0-envelope.json");
    assert.equal(early.floatingBall.clickAction, undefined, "v0.30.0 尚未引入 clickAction 字段");
    assert.equal(early.floatingBall.digitSlots, undefined, "v0.30.0 尚未引入 digitSlots 字段");
});

test("compat-read: floating-ball 无版本 / schemaVersion:0 / 嵌套缺版本按 v0 串行迁移", () => {
    const quickActions = fixtureJson("floating-ball-v0-v0.29.0-bare-quick-actions.json");

    const noVersion = {quickActions};
    const snapshot = JSON.stringify(noVersion);
    const migratedTop = parseFloatingBallSettingsCompat(noVersion);
    assert.equal(migratedTop.ok, true);
    assert.equal(migratedTop.migrated, true);
    assert.equal(migratedTop.reason, "migrated");
    assert.equal(migratedTop.value.schemaVersion, 1);
    assert.equal(JSON.stringify(noVersion), snapshot, "兼容读不得改写入参对象");

    const zeroVersion = {schemaVersion: 0, quickActions};
    const migratedZero = parseFloatingBallSettingsCompat(zeroVersion);
    assert.equal(migratedZero.ok, true);
    assert.equal(migratedZero.migrated, true);
    assert.equal(migratedZero.value.schemaVersion, 1);
    assert.equal(zeroVersion.schemaVersion, 0, "原对象版本保持 0");

    const nested = {schemaVersion: 1, floatingBall: {enabled: {desktop: true}}};
    const nestedSnapshot = JSON.stringify(nested);
    const imported = importFloatingBallSettings(nested, createDefaultFloatingBallConfig(), []);
    assert.equal(imported.ok, true);
    assert.equal(imported.reason, "migrated");
    assert.equal(imported.migrated, true);
    assert.equal(JSON.stringify(nested), nestedSnapshot, "嵌套归一不得回写入参");

    const migratedNested = parseFloatingBallSettingsCompat(nested);
    assert.equal(migratedNested.ok, true);
    assert.equal(migratedNested.value.floatingBall.schemaVersion, 1);
    assert.equal(migratedNested.migrated, true);
});

test("compat-read: floating-ball 未知 / 未来 / 非法版本 fail-closed 并隔离原文", () => {
    const cases = [
        {label: "未来版本", value: {schemaVersion: 2, quickActions: []}},
        {label: "非整数版本", value: {schemaVersion: 1.5, quickActions: []}},
        {label: "负数版本", value: {schemaVersion: -1, quickActions: []}},
        {label: "字符串版本", value: {schemaVersion: "1", quickActions: []}},
        {label: "null 版本", value: {schemaVersion: null, quickActions: []}},
        {label: "嵌套未来版本", value: {schemaVersion: 1, floatingBall: {schemaVersion: 2, enabled: {desktop: true}}}},
        {label: "嵌套非法版本", value: {schemaVersion: 1, floatingBall: {schemaVersion: "1"}}},
    ];
    for (const entry of cases) {
        const {calls, quarantine} = captureQuarantine();
        const rawText = JSON.stringify(entry.value, null, 2);
        const parsed = parseFloatingBallSettingsCompat(rawText, {
            boundary: "import-file",
            source: `floating-ball:${entry.label}`,
            quarantine,
        });
        assert.equal(parsed.ok, false, entry.label);
        assert.equal(parsed.reason, "invalid-schema", entry.label);
        assert.equal(parsed.value, null, entry.label);
        assert.equal(parsed.quarantined, true, entry.label);
        assert.equal(calls.length, 1, entry.label);
        assert.equal(calls[0].raw, rawText, `${entry.label} 隔离必须保留原始文本`);
        assert.equal(calls[0].source, `floating-ball:${entry.label}`);
        assert.equal(calls[0].boundary, "import-file");
        assert.equal(parsed.quarantinePath, `quarantine://floating-ball:${entry.label}/1.json`);

        const currentConfig = createDefaultFloatingBallConfig();
        const currentActions = [{id: "keep", label: "保留", kind: "builtin", value: "search", targets: ["desktop"], order: 1, enabled: true}];
        const imported = importFloatingBallSettings(entry.value, currentConfig, currentActions, {quarantine});
        assert.equal(imported.ok, false, `${entry.label} 导入失败`);
        assert.equal(imported.reason, "invalid-schema", entry.label);
        assert.equal(imported.migrated, false, entry.label);
        assert.deepEqual(imported.quickActions.map((item) => item.id), ["keep"], `${entry.label} 保留既有快捷动作`);
    }
});

test("compat-read: floating-ball 隔离回调抛错/非法 JSON/空串/非对象仍 fail-closed", () => {
    const {calls, quarantine} = captureQuarantine();
    const badJson = "{ not-json";
    const invalidJson = parseFloatingBallSettingsCompat(badJson, {source: "fb-bad-json", quarantine});
    assert.equal(invalidJson.ok, false);
    assert.equal(invalidJson.reason, "invalid-json");
    assert.equal(invalidJson.code, "invalid-json");
    assert.equal(invalidJson.quarantined, true);
    assert.equal(calls[0].raw, badJson);

    const emptyCalls = [];
    const empty = parseFloatingBallSettingsCompat("   ", {
        source: "fb-empty",
        quarantine: (input) => {
            emptyCalls.push(input);
            return "q://empty";
        },
    });
    assert.equal(empty.ok, false);
    assert.equal(empty.reason, "invalid-json");
    assert.equal(empty.quarantined, true);
    assert.equal(emptyCalls.length, 1);
    assert.equal(emptyCalls[0].raw, "   ");

    const throwing = parseFloatingBallSettingsCompat({schemaVersion: 9, quickActions: []}, {
        source: "fb-throw-quarantine",
        quarantine: () => {
            throw new Error("quarantine disk full");
        },
    });
    assert.equal(throwing.ok, false);
    assert.equal(throwing.reason, "invalid-schema");
    assert.equal(throwing.quarantined, false);
    assert.match(throwing.quarantineError, /quarantine disk full/);

    const scalar = parseFloatingBallSettingsCompat(42, {source: "fb-scalar"});
    assert.equal(scalar.ok, false);
    assert.equal(scalar.reason, "invalid-shape");

    const cyclic = {quickActions: []};
    cyclic.self = cyclic;
    const cyclicCalls = [];
    const cyclicResult = parseFloatingBallSettingsCompat(cyclic, {
        source: "fb-cyclic",
        quarantine: (input) => {
            cyclicCalls.push(input);
            return "q://cyclic";
        },
    });
    assert.equal(cyclicResult.ok, false);
    assert.equal(cyclicResult.reason, "invalid-shape");
    assert.equal(cyclicResult.quarantined, true);
    assert.equal(cyclicCalls.length, 1);
});

test("compat-read: floating-ball 既有导入原因码与预算保持不变", () => {
    const currentConfig = createDefaultFloatingBallConfig();
    const currentActions = [];
    const check = (input, expectedReason) => {
        const result = importFloatingBallSettings(input, currentConfig, currentActions);
        assert.equal(result.ok, false, `期望失败：${expectedReason}`);
        assert.equal(result.reason, expectedReason);
        assert.equal(result.migrated, false);
    };
    check("{bad", "invalid-json");
    check("{}", "invalid-envelope");
    check({schemaVersion: 1}, "invalid-envelope");
    check({schemaVersion: 1, quickActions: "bad"}, "invalid-actions");
    check({schemaVersion: 1, quickActions: [{id: "!"}]}, "invalid-actions");
    check({schemaVersion: 1, floatingBall: {}}, "invalid-envelope");
    check({schemaVersion: 1, floatingBall: null}, "invalid-floating-ball");
    check({schemaVersion: 1, floatingBall: {enabled: {mobile: "true"}}}, "invalid-floating-ball");
    check({schemaVersion: 1, floatingBall: {behavior: []}}, "invalid-floating-ball");
    check("x".repeat(600 * 1024), "too-large");

    const partial = importFloatingBallSettings(
        {schemaVersion: 1, floatingBall: {enabled: {desktop: true}}},
        currentConfig,
        currentActions,
    );
    assert.equal(partial.ok, true);
    assert.equal(partial.reason, "migrated", "嵌套 floatingBall 缺 schemaVersion 按既有迁移语义标记 migrated");
    assert.equal(partial.migrated, true);

    const exported = exportFloatingBallSettings(createDefaultFloatingBallConfig(), getDefaultQuickActions());
    assert.equal(exported.schemaVersion, 1);
    assert.equal(exported.floatingBall.schemaVersion, 1);
});

test("compat-read: document sets 真实 v0.16.16 / v2027.1.0 快照可读", () => {
    for (const [name, expectedChanged] of [
        ["document-sets-v1-v0.16.16.json", true],
        ["document-sets-v1-v2027.1.0.json", false],
    ]) {
        const rawText = fixtureText(name);
        const payload = JSON.parse(rawText);
        const {calls, quarantine} = captureQuarantine();
        const parsed = parseDocumentSetsCompat(rawText, {
            boundary: "storage-load",
            source: "sw_document_sets",
            quarantine,
        });
        assert.equal(parsed.ok, true, name);
        assert.equal(parsed.reason, "ok", name);
        assert.equal(parsed.migrated, false, name);
        assert.equal(parsed.legacyShape, false, name);
        assert.equal(parsed.value.schemaVersion, 1, name);
        assert.equal(parsed.value.sets.length, payload.sets.length, name);
        assert.equal(calls.length, 0, name);

        const normalized = normalizeDocumentSets(payload, undefined, {quarantine});
        assert.equal(normalized.ok, true, name);
        assert.equal(normalized.schemaVersion, 1, name);
        assert.equal(normalized.sets.length, payload.sets.length, name);
        assert.equal(normalized.sets[0].name, "工作区", name);
        assert.equal(normalized.changed, expectedChanged, name);
        assert.equal(normalized.truncated, false, name);
        assert.equal(calls.length, 0, name);
    }
});

test("compat-read: document sets 无版本裸数组/对象走 v0 串行迁移且保持既有语义", () => {
    const baseSet = {
        setId: "set-legacy",
        name: "旧工作集",
        entries: [{rootId: "20260101000000-docwork", title: "工作文档", index: 0}],
    };

    const legacyArray = normalizeDocumentSets([baseSet]);
    assert.equal(legacyArray.ok, true);
    assert.equal(legacyArray.schemaVersion, 1);
    assert.equal(legacyArray.sets.length, 1);
    assert.equal(legacyArray.sets[0].setId, "set-legacy");
    assert.equal(legacyArray.changed, true);

    const versionlessObject = normalizeDocumentSets({sets: [baseSet]});
    assert.equal(versionlessObject.ok, true);
    assert.equal(versionlessObject.sets.length, 1);
    assert.equal(versionlessObject.changed, true);

    const staleZero = parseDocumentSetsCompat({schemaVersion: 0, sets: [baseSet]});
    assert.equal(staleZero.ok, true);
    assert.equal(staleZero.migrated, true);
    assert.equal(staleZero.value.schemaVersion, 1);
    assert.equal(staleZero.value.sets.length, 1);

    const staleZeroNormalized = normalizeDocumentSets({schemaVersion: 0, sets: [baseSet]});
    assert.equal(staleZeroNormalized.ok, true);
    assert.equal(staleZeroNormalized.changed, true);

    const migration = runStorageMigration({"sw_document_sets": {schemaVersion: 0, sets: []}});
    const entry = migration.report.keys.find((item) => item.key === "sw_document_sets");
    assert.equal(entry.status, "migrated");
    assert.deepEqual(migration.data.sw_document_sets, {schemaVersion: 1, sets: []});

    for (const emptyInput of [null, undefined, 42, {nonsense: true}, "", "   "]) {
        const empty = normalizeDocumentSets(emptyInput);
        assert.equal(empty.ok, true, `旧空状态 ${JSON.stringify(emptyInput)}`);
        assert.equal(empty.schemaVersion, 1);
        assert.deepEqual(empty.sets, []);
        assert.equal(empty.changed, true);
    }
});

test("compat-read: document sets 未知/未来/非法版本与畸形信封 fail-closed 并隔离原文", () => {
    const futureText = JSON.stringify({schemaVersion: 2, sets: [{setId: "keep-me", name: "保留", entries: []}]}, null, 2);
    const {calls, quarantine} = captureQuarantine();
    const parsed = parseDocumentSetsCompat(futureText, {
        boundary: "storage-load",
        source: "sw_document_sets",
        quarantine,
    });
    assert.equal(parsed.ok, false);
    assert.equal(parsed.code, "schema-version-mismatch");
    assert.equal(parsed.reason, "schema-version-mismatch");
    assert.equal(parsed.value, null);
    assert.equal(parsed.quarantined, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].raw, futureText, "隔离保留原始字符串");
    assert.equal(calls[0].boundary, "storage-load");
    assert.equal(calls[0].source, "sw_document_sets");

    const futureNormalized = normalizeDocumentSets({schemaVersion: 2, sets: []}, undefined, {quarantine});
    assert.equal(futureNormalized.ok, false);
    assert.equal(futureNormalized.reason, "schema-version-mismatch");
    assert.deepEqual(futureNormalized.sets, []);
    assert.equal(futureNormalized.changed, false);
    assert.equal(calls.length, 2);

    for (const bad of [
        {schemaVersion: -1, sets: []},
        {schemaVersion: 1.5, sets: []},
        {schemaVersion: "1", sets: []},
        {schemaVersion: null, sets: []},
        {schemaVersion: 1, sets: "bad"},
        {schemaVersion: 2},
        {schemaVersion: 1},
    ]) {
        const {calls: badCalls, quarantine: badQuarantine} = captureQuarantine();
        const result = parseDocumentSetsCompat(bad, {quarantine: badQuarantine});
        assert.equal(result.ok, false, JSON.stringify(bad));
        assert.equal(result.quarantined, true, JSON.stringify(bad));
        assert.equal(badCalls.length, 1, JSON.stringify(bad));
        assert.equal(badCalls[0].raw, JSON.stringify(bad), `对象输入隔离原文：${JSON.stringify(bad)}`);
    }

    const badJson = "{broken document sets";
    const {calls: jsonCalls, quarantine: jsonQuarantine} = captureQuarantine();
    const jsonResult = parseDocumentSetsCompat(badJson, {quarantine: jsonQuarantine});
    assert.equal(jsonResult.ok, false);
    assert.equal(jsonResult.code, "invalid-json");
    assert.equal(jsonResult.quarantined, true);
    assert.equal(jsonCalls[0].raw, badJson);

    const throwing = parseDocumentSetsCompat({schemaVersion: 2, sets: []}, {
        quarantine: () => {
            throw new Error("quarantine unavailable");
        },
    });
    assert.equal(throwing.ok, false);
    assert.equal(throwing.quarantined, false);
    assert.match(throwing.quarantineError, /quarantine unavailable/);
});

test("compat-read: 存储迁移对未知/未来文档集 fail-closed（不产出覆盖数据）", () => {
    const input = {schemaVersion: 2, sets: [{setId: "future", name: "未来版本", entries: []}]};
    const before = JSON.stringify(input);
    const result = runStorageMigration({"sw_document_sets": input});
    const entry = result.report.keys.find((item) => item.key === "sw_document_sets");
    assert.equal(entry.status, "reset");
    assert.equal(entry.kept, 0);
    assert.match(entry.note, /unsupported document sets schema/);
    assert.equal(Object.prototype.hasOwnProperty.call(result.data, "sw_document_sets"), false, "不得产出覆盖数据");
    assert.equal(JSON.stringify(input), before, "不得改写输入原文");

    const healthy = runStorageMigration({
        "sw_document_sets": fixtureJson("document-sets-v1-v2027.1.0.json"),
    });
    const healthyEntry = healthy.report.keys.find((item) => item.key === "sw_document_sets");
    assert.equal(healthyEntry.status, "kept");
    assert.equal(healthy.data.sw_document_sets.schemaVersion, 1);
    const fixed = runStorageMigration(healthy.data);
    const fixedEntry = fixed.report.keys.find((item) => item.key === "sw_document_sets");
    assert.equal(fixedEntry.status, "kept", "二次运行必须为 fixpoint kept");
});

test("compat-read: config pack v0.33.0 / v2027.1.0 真实快照可读", () => {
    for (const name of ["config-pack-v1-v0.33.0.json", "config-pack-v1-v2027.1.0.json"]) {
        const rawText = fixtureText(name);
        const pack = JSON.parse(rawText);
        const {calls, quarantine} = captureQuarantine();
        const parsed = parseConfigPackCompat(rawText, {
            boundary: "import-file",
            source: name,
            quarantine,
        });
        assert.equal(parsed.ok, true, name);
        assert.equal(parsed.reason, "ok", name);
        assert.equal(parsed.value.schemaVersion, 1, name);
        assert.equal(parsed.value.documentSets.schemaVersion, 1, name);
        assert.equal(parsed.value.documentSets.sets[0].name, "工作区", name);
        assert.equal(calls.length, 0, name);

        const normalized = normalizeConfigPackImport(rawText, {quarantine});
        assert.equal(normalized.ok, true, name);
        assert.equal(normalized.schemaVersion, 1, name);
        assert.equal(normalized.generatedAt, 1000, name);
        assert.equal(normalized.note, "迁移包快照", name);
        assert.deepEqual(normalized.settings, {density: "compact", skin: "fusion"}, name);
        assert.equal(normalized.documentSets.schemaVersion, 1, name);
        assert.equal(normalized.documentSets.sets.length, pack.documentSets.sets.length, name);
        assert.equal(calls.length, 0, name);
    }
});

test("compat-read: config pack 未来/非法版本与内嵌文档集 fail-closed 并隔离原文", () => {
    const {calls, quarantine} = captureQuarantine();
    const futureText = JSON.stringify({schemaVersion: 2, app: "siyuan-speed-switch", settings: {density: "compact"}}, null, 2);
    const future = parseConfigPackCompat(futureText, {
        boundary: "import-file",
        source: "config-pack",
        quarantine,
    });
    assert.equal(future.ok, false);
    assert.equal(future.reason, "unsupported-version");
    assert.equal(future.code, "schema-version-mismatch");
    assert.equal(future.quarantined, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].raw, futureText);
    assert.equal(normalizeConfigPackImport(futureText).reason, "unsupported-version");

    for (const badVersion of [0, -1, 1.5, "1", null, undefined]) {
        const payload = {schemaVersion: badVersion, app: "siyuan-speed-switch", settings: {}};
        const result = normalizeConfigPackImport(payload);
        assert.equal(result.ok, false, `版本 ${JSON.stringify(badVersion)}`);
        assert.equal(result.reason, "unsupported-version", `版本 ${JSON.stringify(badVersion)}`);
    }

    const {calls: foreignCalls, quarantine: foreignQuarantine} = captureQuarantine();
    const foreign = parseConfigPackCompat({schemaVersion: 99, app: "other-plugin", settings: {}}, {quarantine: foreignQuarantine});
    assert.equal(foreign.ok, false);
    assert.equal(foreign.reason, "foreign");
    assert.equal(normalizeConfigPackImport({schemaVersion: 99, app: "other-plugin", settings: {}}).reason, "foreign");
    assert.equal(foreignCalls.length, 0, "foreign 不属于版本迁移失败，不写隔离舱");

    const {calls: badJsonCalls, quarantine: badJsonQuarantine} = captureQuarantine();
    const badJson = "not-json";
    const badJsonResult = parseConfigPackCompat(badJson, {quarantine: badJsonQuarantine});
    assert.equal(badJsonResult.ok, false);
    assert.equal(badJsonResult.reason, "invalid");
    assert.equal(badJsonResult.quarantined, true);
    assert.equal(badJsonCalls[0].raw, badJson);

    const embeddedFuture = {
        schemaVersion: 1,
        app: "siyuan-speed-switch",
        settings: {density: "compact"},
        documentSets: {schemaVersion: 2, sets: []},
    };
    const {calls: dsCalls, quarantine: dsQuarantine} = captureQuarantine();
    const embedded = normalizeConfigPackImport(embeddedFuture, {quarantine: dsQuarantine});
    assert.equal(embedded.ok, false);
    assert.equal(embedded.reason, "unsupported-version");
    assert.equal(dsCalls.length, 1);
    assert.equal(dsCalls[0].raw, JSON.stringify(embeddedFuture.documentSets));
    assert.equal(dsCalls[0].source, "config-pack.documentSets");

    const embeddedMalformed = normalizeConfigPackImport({
        schemaVersion: 1,
        app: "siyuan-speed-switch",
        settings: {density: "compact"},
        documentSets: {schemaVersion: 1, sets: "bad"},
    });
    assert.equal(embeddedMalformed.ok, false);
    assert.equal(embeddedMalformed.reason, "invalid");

    const embeddedLegacy = normalizeConfigPackImport({
        schemaVersion: 1,
        app: "siyuan-speed-switch",
        settings: {density: "compact"},
        documentSets: {sets: [{setId: "set-a", name: "旧包文档集", entries: []}]},
    });
    assert.equal(embeddedLegacy.ok, true);
    assert.equal(embeddedLegacy.documentSets.schemaVersion, 1);
    assert.equal(embeddedLegacy.documentSets.sets[0].setId, "set-a");

    const throwingPack = parseConfigPackCompat(
        {schemaVersion: 2, app: "siyuan-speed-switch", settings: {}},
        {quarantine: () => { throw new Error("quarantine denied"); }},
    );
    assert.equal(throwingPack.ok, false);
    assert.equal(throwingPack.quarantined, false);
    assert.match(throwingPack.quarantineError, /quarantine denied/);
});

test("compat-read: 串行迁移失败（migrate 抛错/返回非对象/缺少 migrate）由 kit 隔离", () => {
    const rawText = JSON.stringify({schemaVersion: 0, quickActions: []});
    const {calls, quarantine} = captureQuarantine();
    const throwing = parseLvBoundaryJson(rawText, {
        boundary: "import-file",
        source: "migrate-throw",
        schema: {type: "object", additionalProperties: true},
        expectedSchemaVersion: 1,
        compatVersions: [0],
        migrate: () => {
            throw new Error("boom");
        },
        quarantine,
    });
    assert.equal(throwing.ok, false);
    assert.equal(throwing.code, "schema-migration-failed");
    assert.equal(throwing.quarantined, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].raw, rawText);

    const nonObject = parseLvBoundaryJson(rawText, {
        boundary: "import-file",
        source: "migrate-non-object",
        schema: {type: "object", additionalProperties: true},
        expectedSchemaVersion: 1,
        compatVersions: [0],
        migrate: () => "not-an-object",
    });
    assert.equal(nonObject.ok, false);
    assert.equal(nonObject.code, "schema-migration-failed");

    const missingMigrate = parseLvBoundaryJson(rawText, {
        boundary: "import-file",
        source: "migrate-missing",
        schema: {type: "object", additionalProperties: true},
        expectedSchemaVersion: 1,
        compatVersions: [0],
    });
    assert.equal(missingMigrate.ok, false);
    assert.equal(missingMigrate.code, "schema-migration-failed");

    assert.throws(() => migrateFloatingBallSettingsV0ToV1(1, {schemaVersion: 0}), /unsupported floating-ball/);
    assert.throws(() => migrateFloatingBallSettingsV0ToV1(0, null), /requires an object/);
    assert.throws(() => migrateDocumentSetsV0ToV1(2, {sets: []}), /unsupported document sets/);
    assert.throws(() => migrateDocumentSetsV0ToV1(0, "bad"), /requires an object/);
    assert.deepEqual(
        migrateFloatingBallSettingsV0ToV1(0, {schemaVersion: 0, quickActions: []}),
        {schemaVersion: 1, quickActions: []},
    );
    assert.deepEqual(
        migrateDocumentSetsV0ToV1(0, {schemaVersion: 0, sets: []}),
        {schemaVersion: 1, sets: []},
    );
});
