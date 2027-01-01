const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// T-6477 / T-W4-07 PR4：把插件对内核端点的假设钉在官方契约快照上。
// 契约来源：siyuan master（kernel 3.9.0，tag v3.9.0）kernel/apicontract/schema.json；
// 本仓 tests/fixtures/siyuan-api-contract.json 是根仓共享契约
// rules/kernel-endpoint-contract.json（xiaolv-kernel-endpoint-contract/v1）的封条快照。
// 共享契约读取优先级：XIAOLV_KERNEL_CONTRACT_FILE > monorepo 根仓相对路径 > 仓内快照。
// 找到根仓 scripts/api-contract-probe.mjs 时直接复用根仓导出函数；独立 CI 无根仓
// checkout 时回退到 scripts/kernel-contract-probe.cjs 的同口径纯函数副本。
// 边界声明：本门禁只保证"与上游契约快照一致"，不保证与用户运行时内核一致；
// 运行时真值以 docs/kernel-api-smoke-*.md 实测为准，分歧登记在 MEASURED_DIVERGENCE。

const ROOT = path.resolve(__dirname, "..");
const FIXTURE_PATH = path.join(ROOT, "tests/fixtures/siyuan-api-contract.json");
const localProbe = require("../scripts/kernel-contract-probe.cjs");
const indexSource = fs.readFileSync(path.join(ROOT, "src/runtime/kernel-host.ts"), "utf8");

const fixture = localProbe.loadKernelEndpointContract(FIXTURE_PATH);
const byPath = new Map(fixture.endpoints.map((e) => [e.path, e]));

async function importRootProbeIfAvailable(contractPath) {
    // 标准布局：<root>/rules/kernel-endpoint-contract.json 与 <root>/scripts/api-contract-probe.mjs。
    if (path.basename(contractPath) !== "kernel-endpoint-contract.json") return null;
    const repoRoot = path.dirname(path.dirname(contractPath));
    const probePath = path.join(repoRoot, "scripts", "api-contract-probe.mjs");
    if (!fs.existsSync(probePath)) return null;
    try {
        const mod = await import(pathToFileURL(probePath).href);
        const required = [
            "loadKernelEndpointContract",
            "verifyKernelEndpointContract",
            "computeKernelContractSubsetSha256",
            "compareKernelContractWithSchema",
        ];
        if (required.every((name) => typeof mod[name] === "function")) {
            return { ...mod, sourcePath: probePath };
        }
    } catch {
        // 根仓探针不可用（例如依赖缺失）时回退到本地同口径副本，不阻断独立 CI。
    }
    return null;
}

const ready = (async () => {
    const sharedPath = localProbe.resolveKernelContractPath({ root: ROOT });
    const rootProbe = await importRootProbeIfAvailable(sharedPath);
    const probe = rootProbe || { ...localProbe, sourcePath: path.join(ROOT, "scripts/kernel-contract-probe.cjs") };
    const sharedContract = probe.loadKernelEndpointContract(sharedPath);
    return { sharedPath, probe, sharedContract };
})();

// ── 0. 共享契约快照与根仓规则一致（CI 可无根仓，用仓内快照 + 封条复算） ──
test("shared kernel endpoint contract snapshot conforms to root schema and seal", async () => {
    const { probe, sharedContract, sharedPath } = await ready;

    assert.equal(probe.verifyKernelEndpointContract(fixture).ok, true);
    assert.equal(fixture.schema, localProbe.KERNEL_ENDPOINT_CONTRACT_SCHEMA);
    assert.equal(fixture.source.repo, "siyuan-note/siyuan");
    assert.equal(fixture.source.kernelVersion, "3.9.0");
    assert.match(fixture.source.retrievedAt, /^\d{4}-\d{2}-\d{2}$/,
        "fixture 必须记录快照取回日期");
    assert.equal(fixture.promotedFrom.repo, "siyuan-speed-switch");
    assert.equal(fixture.promotedFrom.path, "tests/fixtures/siyuan-api-contract.json");
    assert.equal(fixture.endpoints.length, 39);
    assert.equal(fixture.nonKernel.length, 4);
    assert.equal(
        localProbe.computeKernelContractSubsetSha256(fixture.endpoints),
        fixture.source.subsetSha256,
        "fixture 被手改过；请用根仓 rules/kernel-endpoint-contract.json 同步快照");

    // 根仓覆盖或 monorepo 相对路径读取到的共享契约必须与本地封条快照一致。
    assert.ok(sharedPath);
    assert.equal(sharedContract.schema, localProbe.KERNEL_ENDPOINT_CONTRACT_SCHEMA);
    assert.equal(
        probe.computeKernelContractSubsetSha256(sharedContract.endpoints),
        sharedContract.source.subsetSha256,
        `${sharedPath} 的 subsetSha256 封条不一致`);
    assert.equal(sharedContract.source.subsetSha256, fixture.source.subsetSha256,
        `共享契约 ${sharedPath} 与本地快照漂移，请同步 tests/fixtures/siyuan-api-contract.json`);
    assert.deepEqual(sharedContract.endpoints, fixture.endpoints,
        "本地快照 endpoints 必须与共享契约逐字段一致");
    assert.deepEqual(sharedContract.nonKernel, fixture.nonKernel,
        "本地快照 nonKernel 必须与共享契约一致");

    // 防手改负向：篡改 endpoint 字段后封条校验失败
    const tampered = structuredClone(fixture);
    tampered.endpoints[0].method = "GET";
    const verdict = probe.verifyKernelEndpointContract(tampered);
    assert.equal(verdict.ok, false);
    assert.ok(verdict.issues.some((issue) => /fixture 被手改过/.test(issue)));
    assert.throws(
        () => probe.loadKernelEndpointContract(path.join(ROOT, "does-not-exist.json")),
        /ENOENT|no such file/i);
});

test("XIAOLV_KERNEL_CONTRACT_FILE override and local relative fallback resolve reproducibly", () => {
    const configured = localProbe.resolveKernelContractPath({
        root: ROOT,
        env: { XIAOLV_KERNEL_CONTRACT_FILE: FIXTURE_PATH },
    });
    assert.equal(configured, FIXTURE_PATH);

    assert.throws(
        () => localProbe.resolveKernelContractPath({
            root: ROOT,
            env: { XIAOLV_KERNEL_CONTRACT_FILE: path.join(ROOT, "missing-kernel-contract.json") },
        }),
        /XIAOLV_KERNEL_CONTRACT_FILE/);

    const fallback = localProbe.resolveKernelContractPath({ root: ROOT, env: {} });
    assert.ok(fs.existsSync(fallback));
    assert.equal(localProbe.loadKernelEndpointContract(fallback).source.subsetSha256,
        fixture.source.subsetSha256);
});

// ── 2. src/ 里每个 /api/ 字面量都必须有归属 ──
test("every kernel-shaped literal in src is classified by the contract", () => {
    const literals = new Set();
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) { if (entry.name === "libs") continue; walk(full); continue; }
            if (!/\.(ts|js)$/.test(entry.name)) continue;
            for (const m of fs.readFileSync(full, "utf8").matchAll(/"(\/api\/[A-Za-z0-9\-/]+)"/g)) {
                literals.add(m[1]);
            }
        }
    };
    walk(path.join(ROOT, "src"));
    assert.ok(literals.size >= 25, `扫描到的 /api/ 字面量过少（${literals.size}），扫描可能失效`);
    const classified = new Set([...fixture.endpoints, ...fixture.nonKernel]
        .map((e) => e.path));
    const unknown = [...literals].filter((l) => !classified.has(l)).sort();
    assert.deepEqual(unknown, [],
        "新增 /api/ 端点必须先登记进共享契约 fixture（根仓 rules/kernel-endpoint-contract.json）");
});

// ── 3. 分发面 1:1：白名单 / case / fetch 字面量不得漂移 ──
test("kernel dispatcher whitelist, case labels and fetch literals stay 1:1", () => {
    const wlStart = indexSource.indexOf("private static KERNEL_ENDPOINTS = new Set([");
    assert.ok(wlStart > 0, "找不到 KERNEL_ENDPOINTS 锚点，门禁需同步更新");
    const whitelist = [...indexSource.slice(wlStart, indexSource.indexOf("]);", wlStart))
        .matchAll(/"(\/api\/[^"]+)"/g)].map((m) => m[1]);

    const fnStart = indexSource.indexOf("private async fetchKernelJson(");
    const fnEnd = indexSource.indexOf("// 拉取已打开的笔记本列表", fnStart);
    assert.ok(fnStart > 0 && fnEnd > fnStart, "找不到 fetchKernelJson 方法边界");
    const body = indexSource.slice(fnStart, fnEnd);
    const cases = [...body.matchAll(/case "(\/api\/[^"]+)":/g)].map((m) => m[1]);
    const fetches = [...body.matchAll(/fetch\("(\/api\/[^"]+)"/g)].map((m) => m[1]);

    assert.ok(whitelist.length >= 19 && cases.length === whitelist.length,
        "白名单或 case 数量异常，扫描可能失效");
    assert.deepEqual([...new Set(whitelist)].sort(), whitelist.slice().sort(),
        "白名单存在重复条目");
    assert.deepEqual(cases.sort(), whitelist.slice().sort(),
        "case 与白名单不一致（名单有分发无，或反之）");
    assert.deepEqual(fetches.sort(), whitelist.slice().sort(),
        "case 内 fetch 的字面量必须与 case 标签同名");
    for (const endpoint of whitelist) {
        assert.ok(byPath.has(endpoint), `${endpoint} 不在上游契约中（可能已改名或删除）`);
    }
});

// ── 4. 逐端点契约事实 ──
// body 取值为上游契约声明的请求体种类：json / none / legacyOptional。
// 显式写出，避免"所有端点都收 JSON"这类想当然的断言。
const CONTRACT_FACTS = [
    {
        path: "/api/query/sql",
        note: "请求字段是 stmt，不是 query（历史 16 处静默失败根因）；结果受 limit/truncated 约束。",
        body: "json",
        requestRequired: ["stmt"],
        requestOptional: ["mode"],
        dataKind: "array",
        successFieldsInclude: ["limit", "truncated"],
    },
    {
        path: "/api/storage/getRecentDocs",
        note: "官方最近文档条目字段，含 closedAt，可与 src/recent-closed.js 对齐。",
        body: "legacyOptional",
        dataKind: "array",
        itemFieldsInclude: ["rootID", "title", "viewedAt", "openAt", "closedAt", "icon"],
    },
    {
        path: "/api/filetree/listDocsByPath",
        note: "T-107 取证过的目录列表。",
        body: "json",
        requestRequired: ["notebook", "path"],
        requestOptional: ["maxListCount", "sort", "showHidden", "ignoreMaxListHint"],
        dataKind: "object",
        dataFieldsInclude: ["box", "files", "path"],
        fileFieldsInclude: ["id", "name", "path", "subFileCount", "childrenSortMode"],
    },
    {
        path: "/api/filetree/getPinnedDocs",
        note: "官方置顶文档条目；收藏夹与之重叠时以此为准。",
        body: "none",
        dataKind: "array",
        itemFieldsInclude: ["id", "notebook", "name", "path", "icon", "subFileCount", "unavailable"],
    },
    {
        path: "/api/network/forwardProxy",
        note: "生活组件与 ActivityWatch 的唯一出网通道，请求/响应字段均为私有形状。",
        body: "json",
        requestRequired: ["url"],
        requestOptional: ["method", "payload", "payloadEncoding", "headers", "timeout", "responseEncoding"],
        dataKind: "object",
        dataFieldsInclude: ["status", "body", "bodyEncoding", "headers", "contentType", "elapsed", "url"],
        errorCodesNonEmpty: true,
    },
    {
        path: "/api/av/renderAttributeView",
        note: "ADR 0058 有界投影的前置条件：库 ID 与块 ID 语义不同。",
        body: "json",
        requestRequired: ["id"],
        requestOptional: ["blockID", "pageSize", "page", "viewID", "query"],
    },
    {
        path: "/api/search/fullTextSearchBlock",
        note: "分层搜索第三层；分页与截断字段必须存在。",
        body: "json",
        requestOptional: ["query", "page", "pageSize", "method", "notebook", "paths", "types"],
        dataKind: "object",
        dataFieldsInclude: ["blocks", "pageCount", "matchedBlockCount", "docMode"],
    },
    {
        path: "/api/search/semanticSearchBlock",
        note: "语义搜索：未配置 embedding 时静默空，属能力探测面。",
        body: "json",
        requestOptional: ["query", "page", "pageSize", "method", "types"],
    },
    {
        path: "/api/asset/getMissingAssets",
        note: "见 MEASURED_DIVERGENCE：契约声明 path，实测响应不带。",
        body: "none",
        dataKind: "array",
        itemFieldsInclude: ["item", "name", "blockIDs"],
    },
];

for (const fact of CONTRACT_FACTS) {
    test(`contract facts hold for ${fact.path}`, () => {
        const entry = byPath.get(fact.path);
        assert.ok(entry, `${fact.path} 未进入契约 fixture`);
        assert.equal(entry.method, "POST", `${fact.path} 方法变化需同步 fetch 方式`);
        assert.equal(entry.body, fact.body,
            `${fact.path} 请求体种类变化（现为 ${entry.body}，登记为 ${fact.body}）`);
        for (const name of fact.requestRequired || []) {
            assert.ok(entry.request.required.includes(name),
                `${fact.path} 契约不再要求 ${name}：${fact.note}`);
        }
        for (const name of fact.requestOptional || []) {
            const prop = entry.request.properties[name];
            assert.ok(prop, `${fact.path} 契约不再接受 ${name}：${fact.note}`);
            assert.equal(prop.required, false, `${fact.path}.${name} 由可选变为必填`);
        }
        if (fact.dataKind) {
            assert.equal(entry.response.data.kind, fact.dataKind,
                `${fact.path} data 顶层类型变化（${entry.response.data.kind} → 期望 ${fact.dataKind}）：${fact.note}`);
        }
        const itemFields = fact.dataKind === "array"
            ? (entry.response.data.item.fields || []) : [];
        for (const name of fact.itemFieldsInclude || []) {
            assert.ok(itemFields.includes(name), `${fact.path} 条目缺少字段 ${name}：${fact.note}`);
        }
        for (const name of fact.itemFieldsExclude || []) {
            assert.ok(!itemFields.includes(name), `${fact.path} 条目新增了曾判定缺失的字段 ${name}`);
        }
        const dataFields = entry.response.data.fields || [];
        for (const name of fact.dataFieldsInclude || []) {
            assert.ok(dataFields.includes(name), `${fact.path} data 缺少字段 ${name}：${fact.note}`);
        }
        if (fact.fileFieldsInclude) {
            const files = entry.response.data.props && entry.response.data.props.files;
            assert.ok(files, `${fact.path} 不再返回 data.files`);
            for (const name of fact.fileFieldsInclude) {
                assert.ok((files.item.fields || []).includes(name),
                    `${fact.path} data.files 条目缺少 ${name}：${fact.note}`);
            }
        }
        for (const name of fact.successFieldsInclude || []) {
            assert.ok(entry.response.successTopFields.includes(name),
                `${fact.path} 成功响应不再携带 ${name}：${fact.note}`);
        }
        if (fact.errorCodesNonEmpty) {
            assert.ok(entry.response.errorCodes.length > 0,
                `${fact.path} 契约错误码分支丢失`);
        }
    });
}

// ── 5. 契约与真实宿主的分歧登记（上游一改就会失败，强制回来复核） ──
const MEASURED_DIVERGENCE = [
    {
        path: "/api/asset/getMissingAssets",
        contractField: "path",
        contractDeclares: true,
        runtime: "3.8.4 实测响应元素为 item|name|blockIDs，无 path",
        evidence: "docs/kernel-api-smoke-2026-09-19.md:39-42",
        pluginRule: "不得读取 data[].path；定位改用 blockIDs[0]（T-6471）",
    },
    {
        path: "/api/av/renderAttributeView",
        contractField: "id",
        contractDeclares: true,
        runtime: "传块 ID 时 rows 恒 0（含 pageSize/viewID）；须先经 getAttributeView 解析库 ID",
        evidence: "docs/kernel-api-smoke-2026-09-19.md:24-37；src/kernel-widget-model.js（T-6470）",
        pluginRule: "id 必须是库 ID，块 ID 走 getAttributeView 兜底",
    },
];

test("measured host divergences stay recorded against the contract", () => {
    for (const row of MEASURED_DIVERGENCE) {
        const entry = byPath.get(row.path);
        assert.ok(entry, `${row.path} 已从契约中消失，登记需重审`);
        const declared = Object.prototype.hasOwnProperty.call(entry.request.properties, row.contractField)
            || (entry.response.data.item && (entry.response.data.item.fields || []).includes(row.contractField))
            || (entry.response.data.fields || []).includes(row.contractField);
        assert.equal(declared, row.contractDeclares,
            `${row.path}.${row.contractField} 的契约声明状态已变化（${row.runtime}；${row.evidence}），`
            + `插件规则「${row.pluginRule}」需重新判定`);
    }
});

// ── 6. 共享契约 ↔ 3.9/4.0 上游 schema 字段级 diff ──
function shapeToSchema(shape) {
    if (!shape || typeof shape !== "object") return { type: "string" };
    if (shape.kind === "array") return { type: "array", items: shapeToSchema(shape.item || { kind: "object" }) };
    if (shape.kind === "object") {
        const props = {};
        const fields = Array.isArray(shape.fields) && shape.fields.length > 0
            ? shape.fields
            : Object.keys(shape.props || {}).sort();
        for (const field of fields) {
            props[field] = shape.props && shape.props[field] ? shapeToSchema(shape.props[field]) : { type: "string" };
        }
        if (shape.itemKind === "freeformMap") return { type: "object", properties: props, additionalProperties: true };
        return { type: "object", properties: props };
    }
    if (shape.enum) return { type: "string", enum: shape.enum };
    if (["string", "integer", "boolean", "null", "number"].includes(shape.kind)) return { type: shape.kind };
    return { type: "string" };
}

/** 由共享契约 fixture 合成"与 3.9 契约一致的"上游 kernel/apicontract/schema.json 形状。 */
function buildUpstreamSchemaFromContract(contract) {
    const endpoints = contract.endpoints.map((entry) => {
        const requestProps = {};
        for (const [name, meta] of Object.entries(entry.request?.properties || {})) {
            requestProps[name] = { type: String(meta?.type || "string").split("|")[0] || "string" };
        }
        const successProps = { code: { enum: [0] }, msg: { type: "string" } };
        for (const field of entry.response?.successTopFields || []) {
            if (field === "code" || field === "msg") continue;
            if (field === "data") {
                if (entry.response?.data) successProps.data = shapeToSchema(entry.response.data);
                continue;
            }
            const topShape = entry.response?.[`top:${field}`];
            successProps[field] = topShape ? shapeToSchema(topShape) : { type: "string" };
        }
        if (entry.response?.data && !successProps.data) successProps.data = shapeToSchema(entry.response.data);
        const anyOf = [
            {
                type: "object",
                required: Array.isArray(entry.response?.successRequired) ? entry.response.successRequired : [],
                properties: successProps,
            },
            { type: "object", properties: { code: { enum: [-1] }, msg: { type: "string" } } },
        ];
        return {
            path: entry.path,
            method: entry.method,
            body: entry.body,
            request: {
                type: "object",
                required: Array.isArray(entry.request?.required) ? entry.request.required : [],
                properties: requestProps,
            },
            response: { anyOf },
        };
    });
    return { $defs: {}, endpoints };
}

function successBranch(schema, endpointPath) {
    const endpoint = schema.endpoints.find((entry) => entry.path === endpointPath);
    assert.ok(endpoint, `missing endpoint ${endpointPath}`);
    const branch = endpoint.response.anyOf.find((item) => (item?.properties?.code?.enum || []).includes(0));
    assert.ok(branch, `missing success branch ${endpointPath}`);
    return branch;
}

test("shared contract matches synthetic 3.9 upstream schema on all 39 endpoints", async () => {
    const { probe, sharedContract } = await ready;
    const schema = buildUpstreamSchemaFromContract(sharedContract);
    const report = probe.compareKernelContractWithSchema(sharedContract, schema);
    assert.equal(report.ok, true, JSON.stringify(report.diffs.slice(0, 10)));
    assert.equal(report.schema, "xiaolv-kernel-contract-schema-diff/v1");
    assert.equal(report.mode, "kernel-contract-schema-diff");
    assert.equal(report.contract.endpoints, 39);
    assert.equal(report.contract.kernelVersion, "3.9.0");
    assert.equal(report.contract.subsetSha256, sharedContract.source.subsetSha256);
    assert.equal(report.upstream.endpointCount, 39);
    assert.equal(report.summary.contractEndpoints, 39);
    assert.equal(report.summary.comparedEndpoints, 39);
    assert.equal(report.summary.diffCount, 0);
    assert.deepEqual(report.summary.byKind, {});
    assert.equal(report.summary.upstreamOnlyEndpoints, 0);
    assert.deepEqual(report.diffs, []);
    assert.deepEqual(report.upstreamOnly, []);
});

test("4.0 schema field-level diff catches endpoint/method/body/required/request-field/response-kind/response-field", async () => {
    const { probe, sharedContract } = await ready;
    const schema = buildUpstreamSchemaFromContract(sharedContract);

    // 1) missing-endpoint
    const missing = structuredClone(schema);
    missing.endpoints = missing.endpoints.filter((entry) => entry.path !== "/api/system/getConf");
    const missingReport = probe.compareKernelContractWithSchema(sharedContract, missing);
    assert.equal(missingReport.ok, false);
    assert.ok(missingReport.diffs.some((diff) => diff.kind === "missing-endpoint" && diff.path === "/api/system/getConf"));
    assert.equal(missingReport.summary.comparedEndpoints, 38);

    // 2) method / body
    const muted = structuredClone(schema);
    muted.endpoints.find((entry) => entry.path === "/api/notebook/lsNotebooks").method = "GET";
    muted.endpoints.find((entry) => entry.path === "/api/filetree/listDocsByPath").body = "none";

    // 3) required + request-field
    const sqlEndpoint = muted.endpoints.find((entry) => entry.path === "/api/query/sql");
    sqlEndpoint.request.required = ["mode"];
    delete sqlEndpoint.request.properties.mode;
    delete sqlEndpoint.request.properties.stmt;

    // 4) response top field
    delete successBranch(muted, "/api/query/sql").properties.truncated;

    // 5) response-kind（object → string）
    successBranch(muted, "/api/filetree/getDoc").properties.data = { type: "string" };

    // 6) response-field scope=data（object data 丢字段）
    delete successBranch(muted, "/api/filetree/listDocsByPath").properties.data.properties.files;

    // 7) response-field scope=data[]（array item 丢字段）
    delete successBranch(muted, "/api/storage/getRecentDocs").properties.data.items.properties.title;

    // 8) 4.0 新增未使用端点只计入 upstreamOnly，不算 diff
    muted.endpoints.push({
        path: "/api/siyuan40/newEndpoint",
        method: "POST",
        body: "json",
        request: { type: "object", required: [], properties: {} },
        response: { anyOf: [{ type: "object", properties: { code: { enum: [0] }, msg: { type: "string" }, data: { type: "object" } } }] },
    });

    const bad = probe.compareKernelContractWithSchema(sharedContract, muted);
    assert.equal(bad.ok, false);
    const hasDiff = (kind, pathValue, field, extra = {}) => bad.diffs.some((diff) =>
        diff.kind === kind && diff.path === pathValue && (!field || diff.field === field)
        && Object.entries(extra).every(([key, value]) => diff[key] === value));
    assert.ok(hasDiff("method", "/api/notebook/lsNotebooks", "method"));
    assert.ok(hasDiff("body", "/api/filetree/listDocsByPath", "body"));
    assert.ok(hasDiff("required", "/api/query/sql", "mode", { expected: "optional", actual: "required" }));
    assert.ok(hasDiff("required", "/api/query/sql", "stmt", { expected: "required", actual: "optional" }));
    assert.ok(hasDiff("request-field", "/api/query/sql", "mode"));
    assert.ok(hasDiff("request-field", "/api/query/sql", "stmt"));
    assert.ok(hasDiff("response-field", "/api/query/sql", "truncated", { scope: "top" }));
    assert.ok(hasDiff("response-kind", "/api/filetree/getDoc", "data", { expected: "object", actual: "string" }));
    assert.ok(hasDiff("response-field", "/api/filetree/listDocsByPath", "files", { scope: "data" }));
    assert.ok(hasDiff("response-field", "/api/storage/getRecentDocs", "title", { scope: "data[]" }));
    assert.deepEqual(bad.upstreamOnly, ["/api/siyuan40/newEndpoint"]);
    assert.equal(bad.summary.upstreamOnlyEndpoints, 1);
    assert.ok(bad.summary.byKind.method >= 1);
    assert.ok(bad.summary.byKind.body >= 1);
    assert.ok(bad.summary.byKind.required >= 2);
    assert.ok(bad.summary.byKind["request-field"] >= 2);
    assert.ok(bad.summary.byKind["response-kind"] >= 1);
    assert.ok(bad.summary.byKind["response-field"] >= 3);
});
