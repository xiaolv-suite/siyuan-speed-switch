// 今日日记写入旁路回归门禁与 CSS-JS 类名接线验证
// 1. 验证 3 处今日日记写入点全部经 ensureXiaolvDiaryZone(docId) + /api/block/insertBlock 写入四级折叠区，
//    并附带 buildXiaolvLifeLogAttrs(...) 统一属性；
// 2. 验证运行时 ensureXiaolvDiaryZone + buildXiaolvLifeLogAttrs + attachXiaolvLifeLogIal 联合行为；
// 3. 验证 .sw-saved-search-editor* 与 .sw-studio-loading* 类名在编译后 CSS 中存在；
// 4. 负向验证：注入旁路 appendBlock 写入今日日记必被精准拦截。

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const sass = require("sass");
const {JSDOM} = require("jsdom");
const {readSourceFile} = require("./source-scan.cjs");
const {attachXiaolvLifeLogIal} = require("../src/journal-actions.js");
if (typeof globalThis.window === "undefined") globalThis.window = globalThis;
require("../public/lv-kit-compass.js");
require("../public/lv-kit-compass-daily.js");
const {ensureXiaolvDiaryZone, buildXiaolvLifeLogAttrs} = require("../src/libs/lv-notice-kit.ts");

const ROOT = path.resolve(__dirname, "..");

// B1 3.9 fail-closed fixture: ensureXiaolvDiaryZone now checks encrypted-notebook state before writing.
globalThis.siyuan = {
    ...(globalThis.siyuan || {}),
    config: { ...((globalThis.siyuan || {}).config || {}), system: { ...(((globalThis.siyuan || {}).config || {}).system || {}), kernelVersion: "3.9.0" } },
};
globalThis.fetchSyncPost = async (url, payload) => {
    if (url === "/api/notebook/lsNotebooks") return {code: 0, data: {notebooks: []}};
    if (url === "/api/query/sql" && String(payload?.stmt || "").includes("SELECT box FROM blocks")) {
        return {code: 0, data: [{box: "nb-plain"}]};
    }
    return {code: 0, data: []};
};

function checkJournalWriteSite(source, label) {
    const violations = [];
    if (!/ensureXiaolvDiaryZone\s*\(\s*docId\s*\)/.test(source)) {
        violations.push(`${label}: missing ensureXiaolvDiaryZone(docId)`);
    }
    if (!/buildXiaolvLifeLogAttrs\s*\(/.test(source)) {
        violations.push(`${label}: missing buildXiaolvLifeLogAttrs(...)`);
    }
    if (!/attachXiaolvLifeLogIal\s*\(/.test(source)) {
        violations.push(`${label}: missing attachXiaolvLifeLogIal(...)`);
    }
    if (!/["']\/api\/block\/insertBlock["']/.test(source)) {
        violations.push(`${label}: missing /api/block/insertBlock`);
    }
    if (/\/api\/block\/appendBlock[\s\S]{0,160}parentID:\s*docId\b/.test(source)) {
        violations.push(`${label}: forbidden direct appendBlock to journal docId`);
    }
    return violations;
}

test("all 3 daily journal write sites route through ensureXiaolvDiaryZone + insertBlock + LifeLog attrs", () => {
    const sites = [
        {label: "capture-journal-host", file: "src/runtime/capture-journal-host.ts"},
        {label: "lifecycle-commands", file: "src/runtime/lifecycle-commands.ts"},
        {label: "index-workspace-plan", file: "src/index.ts"},
    ];
    for (const site of sites) {
        const src = readSourceFile(site.file);
        assert.deepEqual(checkJournalWriteSite(src, site.label), []);
    }

    // 负向验证：若任一写入点退化为直接 appendBlock(parentID: docId)，门禁必须精准报红
    const bypassed = `
        const docId = "20261126000001-journal";
        const res = await this.fetchKernelJson("/api/block/appendBlock", { dataType: "markdown", data: content, parentID: docId });
    `;
    const violations = checkJournalWriteSite(bypassed, "bypass-probe");
    assert.ok(violations.length >= 4, "bypass probe must trigger all missing diary-zone & forbidden appendBlock checks");
    assert.ok(violations.some((v) => v.includes("forbidden direct appendBlock")));
});

test("runtime diary zone creation + LifeLog IAL attachment produces valid default-expanded #### 🐴 小驴记录 anchor", async () => {
    const calls = [];
    const childBlocks = [];
    const postFn = async (endpoint, payload) => {
        calls.push({endpoint, payload});
        if (endpoint === "/api/block/getChildBlocks") {
            return {code: 0, data: childBlocks};
        }
        if (endpoint === "/api/block/appendBlock") {
            const id = "20261126000002-zoneh4";
            childBlocks.push({
                id,
                type: "h",
                subtype: "h4",
                content: "🐴 小驴记录",
                ial: '{: custom-lv-diary-zone="1"}',
            });
            return {code: 0, data: [{doOperations: [{id}]}]};
        }
        if (endpoint === "/api/attr/setBlockAttrs") {
            return {code: 0, data: null};
        }
        if (endpoint === "/api/attr/getBlockAttrs") {
            return {code: 0, data: {"custom-lv-diary-zone": "1"}};
        }
        return {code: 0, data: []};
    };

    const docId = "20261126000001-journal";
    const zone1 = await ensureXiaolvDiaryZone(docId, {postFn});
    assert.equal(zone1.ok, true);
    assert.equal(zone1.created, true);
    assert.equal(zone1.headingLevel, 4);
    assert.equal(zone1.folded, false);
    assert.equal(zone1.zoneHeadingId, "20261126000002-zoneh4");
    assert.equal(zone1.anchorBlockId, "20261126000002-zoneh4");

    const createHeadingCall = calls.find((c) => c.endpoint === "/api/block/appendBlock");
    assert.ok(createHeadingCall);
    assert.match(createHeadingCall.payload.data, /^#### 🐴 小驴记录/);
    assert.match(createHeadingCall.payload.data, /custom-lv-diary-zone="1"/);

    // 复用已存在分区时不再新建标题
    const zone2 = await ensureXiaolvDiaryZone(docId, {postFn});
    assert.equal(zone2.created, false);
    assert.equal(zone2.anchorBlockId, "20261126000002-zoneh4");

    const attrs = buildXiaolvLifeLogAttrs({
        type: "闪念速记",
        source: "雷切",
        module: "quick-capture",
        body: "测试内容",
    });
    const plainMd = attachXiaolvLifeLogIal("测试内容", attrs);
    assert.match(plainMd, /^测试内容\n\{: /);
    assert.match(plainMd, /custom-lv-lifelog="1"/);
    assert.match(plainMd, /custom-lv-source="雷切"/);

    const mergedMd = attachXiaolvLifeLogIal('### 1. 笔记\n\n{: custom-lv-source-block="20261126000003-src" }', attrs);
    assert.match(mergedMd, /custom-lv-source-block="20261126000003-src"/);
    assert.match(mergedMd, /custom-lv-lifelog="1"/);
    assert.equal((mergedMd.match(/\{:/g) || []).length, 1, "merged markdown must preserve a single trailing IAL block");
});

function parseTrailingIalAttrs(md) {
    const m = String(md || "").match(/\{:([^}]*)\}\s*$/);
    if (!m) return {};
    const out = {};
    for (const pair of m[1].matchAll(/([a-z0-9_-]+)="([^"]*)"/gi)) {
        out[pair[1]] = pair[2];
    }
    return out;
}

test("CSS-JS link integrity: compiled CSS defines saved-search-editor and studio-loading classes", () => {
    const compiled = sass.compile(path.join(ROOT, "src", "index.scss")).css;
    for (const cls of [
        ".sw-saved-search-editor",
        ".sw-saved-search-editor__field",
        ".sw-saved-search-editor__label",
        ".sw-saved-search-editor__hint",
        ".sw-saved-search-editor__actions",
        ".sw-studio-loading",
        ".sw-studio-loading__spinner",
    ]) {
        assert.ok(compiled.includes(cls), `compiled CSS must define ${cls}`);
    }
});
