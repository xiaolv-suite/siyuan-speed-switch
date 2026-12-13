const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
require("./ts-register.cjs");
const ts = require("typescript");
const Ajv = require("ajv");
const {readSourceFile} = require("./source-scan.cjs");
const planApi = require("../src/agent-workspace-plan.js");
const {createWorkspaceActionExecutor} = require("../src/agent-workspace-actions.js");
const {createWorkspaceHostHandlers} = require("../src/agent-workspace-registry.js");
const {registerReadOnlyAgentCapabilities, registerAgentActionCapability, normalizeAgentNotebookId} = require("../src/agent-capabilities.js");
const {normalizeDocumentSets} = require("../src/document-sets.js");
const {openDocumentOnDesktop} = require("../src/document-actions.js");
const {attachXiaolvLifeLogIal} = require("../src/journal-actions.js");
const {buildXiaolvLifeLogAttrs, sanitizeFileNameSegment} = require("../src/libs/lv-notice-kit.ts");
const BLOCK_ID_RE = /^\d{14}-[0-9a-z]+$/i;

// createWorkspacePlanWriteHandlers 现由 capture-journal-host 导出；该模块依赖 siyuan 宿主 API，测试环境用最小桩加载。
let createWorkspacePlanWriteHandlers;
const originalLoad = Module._load;
try {
    Module._load = function (request, parent, isMain) {
        if (request === "siyuan") {
            return {
                Plugin: class {},
                Dialog: class {},
                Menu: class {},
                showMessage: () => {},
                fetchSyncPost: async () => ({}),
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                openTab: async () => {},
                getFrontend: () => "desktop",
            };
        }
        return originalLoad.apply(this, arguments);
    };
    ({createWorkspacePlanWriteHandlers} = require("../src/runtime/capture-journal-host.ts"));
} finally {
    Module._load = originalLoad;
}

const source = readSourceFile("src/index.ts");
const sourceFile = ts.createSourceFile("index.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const pluginClass = sourceFile.statements.find((node) => ts.isClassDeclaration(node) && node.name?.text === "SpeedSwitchPlugin");
assert.ok(pluginClass, "production plugin class must exist");
const methods = pluginClass.members.filter((node) => ts.isMethodDeclaration(node) && node.name?.getText(sourceFile) === "registerWorkspacePlanCapabilities");
assert.equal(methods.length, 1, "the production workspace plan registrar must have one implementation");
const registrarSource = methods[0].getText(sourceFile);

function mount(transform = (value) => value, overrides = {}) {
    const calls = {opened: [], sql: [], writes: [], created: [], appended: [], inserted: [], diaryZones: []};
    const registered = new Map();
    const dependencies = {
        ...planApi, registerReadOnlyAgentCapabilities, registerAgentActionCapability,
        createWorkspaceHostHandlers, createWorkspaceActionExecutor,
        createWorkspacePlanWriteHandlers,
        normalizeDocumentSets, normalizeAgentNotebookId, openDocumentOnDesktop,
        attachXiaolvLifeLogIal, buildXiaolvLifeLogAttrs, sanitizeFileNameSegment,
        ensureXiaolvDiaryZone: async (docId) => {
            calls.diaryZones.push(docId);
            return {ok: true, docId, zoneHeadingId: "20261018090003-zoneh4", anchorBlockId: "20261018090003-anchor", insertPosition: "after", created: false, folded: true, headingLevel: 4};
        },
        BLOCK_ID_RE,
        DOCUMENT_SETS_KEY: "sets", getSiyuan: () => ({}), logger: {warn() {}, info() {}, debug() {}, error() {}},
        openTab: async ({doc}) => { calls.opened.push(doc.id); },
    };
    const compiled = ts.transpileModule(`class WorkspacePlanHost {${transform(registrarSource)}}\nreturn WorkspacePlanHost;`, {
        compilerOptions: {target: ts.ScriptTarget.ES2020},
    }).outputText;
    const Host = new Function(...Object.keys(dependencies), compiled)(...Object.values(dependencies));
    const host = new Host();
    Object.assign(host, {
        app: {}, isMobile: false, data: {},
        getSettings: () => ({agentActionsEnabled: true, journalNotebook: "20261018090000-notebox"}),
        loadNotebooks: async () => [{id: "20261018090000-notebox", name: "工作"}],
        ensureTodayJournal: async () => "20261018090003-journal",
        clampTaskWritePayload: (value) => value,
        fetchKernelJson: overrides.fetchKernelJson || (async (path, args) => {
            if (path === "/api/query/sql") {
                calls.sql.push(args.stmt);
                // Model a real task-list item: a paragraph-only query cannot read it.
                if (args.stmt.includes("SELECT markdown, content")) {
                    return {code: 0, data: /type IN \('i','p'\)/.test(args.stmt) ? [{markdown: "- [ ] 待办", content: "待办"}] : []};
                }
                return {code: 0, data: [{id: "20261018090002-created"}]};
            }
            if (path === "/api/block/updateBlock") calls.writes.push(args);
            if (path === "/api/filetree/createDocWithMd") {
                calls.created.push(args);
                return overrides.createDocResult || {code: 0};
            }
            if (path === "/api/block/appendBlock") calls.appended.push(args);
            if (path === "/api/block/insertBlock") calls.inserted.push(args);
            return {code: 0};
        }),
        // 3.9 加密本守卫：默认返回无加密标记的普通本清单；块→笔记本守卫在无加密本时不发 SQL。
        fetchKernelJsonOutcome: overrides.fetchKernelJsonOutcome || (async (path) => {
            if (path === "/api/notebook/lsNotebooks") {
                return {ok: true, value: {code: 0, data: {notebooks: [{id: "20261018090000-notebox", name: "工作"}]}}};
            }
            return {ok: false, error: {kind: "blocked"}};
        }),
    });
    host.registerWorkspacePlanCapabilities({addAgentCapability: (definition) => {
        registered.set(definition.name, definition);
        return definition.name;
    }});
    return {host, calls, registered};
}

test("workspace plans for every fixed action satisfy the declared propose and execute schemas", () => {
    const plan = planApi.buildWorkspacePlan({steps: [
        {action: "open-document", id: "20261018090000-openone"},
        {action: "open-documents", ids: ["20261018090001-opentwo"]},
        {action: "restore-document-set", setId: "set-work"},
        {action: "update-task-status", id: "20261018090004-taskrow", done: true},
        {action: "create-document", notebook: "工作", title: "新文档", markdown: "# 初始正文"},
        {action: "append-to-journal", content: "记录一条"},
    ]});
    const ajv = new Ajv();
    const validateOutput = ajv.compile(planApi.WORKSPACE_PLAN_SPEC.outputSchema);
    const validateInput = ajv.compile(planApi.WORKSPACE_EXECUTE_SPEC.inputSchema);
    assert.equal(plan.steps.length, 6);
    assert.equal(validateOutput(plan), true, JSON.stringify(validateOutput.errors));
    assert.equal(validateInput(plan), true, JSON.stringify(validateInput.errors));
    assert.equal(validateInput({...plan, steps: [...plan.steps, {...plan.steps[4], index: 6, markdown: "x".repeat(4097)}]}), false);
    assert.equal(validateOutput({...plan, steps: [{...plan.steps[5], extra: "undeclared"}]}), false);
});

async function assertProductionRoundTrip(transform) {
    const {registered, calls} = mount(transform);
    const proposed = await registered.get("workspace-plan").handler({steps: [
        {action: "open-document", id: "20261018090000-openone"},
        {action: "update-task-status", id: "20261018090004-taskrow", done: true},
        {action: "create-document", notebook: "工作", title: "新文档", markdown: "# 内容"},
        {action: "append-to-journal", content: "记录一条"},
    ]});
    const executed = await registered.get("execute-workspace-plan").handler(proposed.structuredContent);
    assert.equal(executed.structuredContent.status, "completed");
    assert.deepEqual(executed.structuredContent.completed, [0, 1, 2, 3]);
    assert.deepEqual(calls.opened, ["20261018090000-openone"]);
    assert.deepEqual(calls.writes, [{dataType: "markdown", data: "- [x] 待办", id: "20261018090004-taskrow"}]);
    assert.deepEqual(calls.created, [{notebook: "20261018090000-notebox", path: "/新文档", markdown: "# 内容"}]);
    assert.deepEqual(calls.diaryZones, ["20261018090003-journal"]);
    assert.deepEqual(calls.appended, []);
    assert.equal(calls.inserted.length, 1);
    assert.equal(calls.inserted[0].previousID, "20261018090003-anchor");
    assert.equal(calls.inserted[0].parentID, "20261018090003-journal");
    assert.equal(calls.inserted[0].dataType, "markdown");
    assert.match(calls.inserted[0].data, /^记录一条\n\{: /);
    assert.match(calls.inserted[0].data, /custom-lv-lifelog="1"/);
    assert.match(calls.inserted[0].data, /custom-lv-source="雷切"/);
}

test("production propose-to-execute route normalizes single targets and runs all three write actions", async () => {
    await assertProductionRoundTrip();
});

test("production route regression probe rejects bypassing the normalized action executor", async () => {
    await assert.rejects(() => assertProductionRoundTrip((value) => {
        const regressed = value.replace("runStep: createWorkspaceActionExecutor(handlers)", "runStep: (step) => handlers.openDocument(step, {})");
        assert.notEqual(regressed, value, "negative probe must replace the production executor call");
        return regressed;
    }), /completed|failed|partial/);
});

test("plan runner passes its local AbortSignal through the executor and stops writes after cancellation", async () => {
    const controller = new AbortController();
    const seen = [];
    let writes = 0;
    const plan = planApi.buildWorkspacePlan({steps: [
        {action: "open-document", id: "20261018090000-openone"},
        {action: "update-task-status", id: "20261018090004-taskrow", done: true},
    ]});
    const executor = createWorkspaceActionExecutor({
        openDocument: async (step, context) => { seen.push(context.signal); controller.abort(); return {status: "completed", id: step.id}; },
        updateTaskStatus: async () => { writes += 1; return {status: "completed"}; },
    });
    const receipt = await planApi.runWorkspacePlan(plan, {approved: true, signal: controller.signal, runStep: executor});
    assert.deepEqual(seen, [controller.signal]);
    assert.equal(writes, 0);
    assert.equal(receipt.status, "cancelled");
    assert.deepEqual(receipt.completed, [0]);
    assert.deepEqual(receipt.cancelled, [1]);
    assert.deepEqual(await executor(plan.steps[1], 1, {signal: controller.signal}), {status: "cancelled"});
});

test("plan validation blocks malformed create and append payloads before any handler", async () => {
    for (const step of [
        {action: "create-document", notebook: "工作", title: "新文档", markdown: ""},
        {action: "append-to-journal", content: "记录一条"},
    ]) {
        const plan = planApi.buildWorkspacePlan({steps: [step]});
        const invalid = {...plan, steps: [{...plan.steps[0], ...(step.action === "create-document" ? {title: ""} : {content: ""})}]};
        let calls = 0;
        const receipt = await planApi.runWorkspacePlan(invalid, {approved: true, runStep: async () => { calls += 1; }});
        assert.equal(receipt.status, "failed");
        assert.equal(calls, 0);
    }
});

test("createDocument prioritizes direct kernel returned document ID over async SQL query", async () => {
    // 场景 A: createDocWithMd 直接回传真实 ID（现代思源内核），零 SQL 异步依赖且免疫同名冲突
    const directResult = {code: 0, data: "20261018090005-directid"};
    const {registered: regA, calls: callsA} = mount((v) => v, {createDocResult: directResult});

    const directPlan = planApi.buildWorkspacePlan({steps: [
        {action: "create-document", notebook: "工作", title: "直回文档", markdown: "# 直回正文"},
    ]});
    const proposedA = await regA.get("workspace-plan").handler(directPlan);
    const executedA = await regA.get("execute-workspace-plan").handler(proposedA.structuredContent);

    assert.equal(executedA.structuredContent.status, "completed");
    assert.equal(callsA.created.length, 1);
    assert.deepEqual(callsA.created[0], {notebook: "20261018090000-notebox", path: "/直回文档", markdown: "# 直回正文"});
    assert.equal(callsA.sql.filter((stmt) => stmt.includes("WHERE box=")).length, 0, "直接回传 ID 时严禁触发 SQL 标题回查");

    // 场景 B: createDocWithMd 未回传 ID（桩环境或旧版内核），降级使用限定笔记本的 SQL 查询
    const {registered: regB, calls: callsB} = mount((v) => v, {createDocResult: {code: 0}});
    const fallbackPlan = planApi.buildWorkspacePlan({steps: [
        {action: "create-document", notebook: "工作", title: "兜底文档", markdown: "# 兜底正文"},
    ]});
    const proposedB = await regB.get("workspace-plan").handler(fallbackPlan);
    const executedB = await regB.get("execute-workspace-plan").handler(proposedB.structuredContent);

    assert.equal(executedB.structuredContent.status, "completed");
    assert.equal(callsB.created.length, 1);
    const locateQuery = callsB.sql.find((stmt) => stmt.includes("WHERE box='20261018090000-notebox'") && stmt.includes("type='d'"));
    assert.ok(locateQuery, "降级查询必须限定目标笔记本 box 与根文档 type='d'");

    // 场景 C: 非法路径/空消毒标题 ("///", ".", "..", ":*?") 必须拒绝创建，普通标题统一补前导 / 并清洗非法字符
    for (const badTitle of ["///", ".", "..", ":*?"]) {
        const {registered: regBad, calls: callsBad} = mount((v) => v, {createDocResult: directResult});
        const badPlan = planApi.buildWorkspacePlan({steps: [
            {action: "create-document", notebook: "工作", title: badTitle, markdown: "# 异常"},
        ]});
        assert.equal(badPlan.steps.length, 1);
        const executedBad = await regBad.get("execute-workspace-plan").handler(badPlan);
        assert.notEqual(executedBad.structuredContent.status, "completed", `非法标题 ${JSON.stringify(badTitle)} 不得建档`);
        assert.equal(callsBad.created.length, 0, `非法标题 ${JSON.stringify(badTitle)} 不得调用 createDocWithMd`);
    }
    const {registered: regBlank, calls: callsBlank} = mount((v) => v, {createDocResult: directResult});
    const blankPlan = planApi.buildWorkspacePlan({steps: [
        {action: "create-document", notebook: "工作", title: "   ", markdown: "# 异常"},
    ]});
    assert.equal(blankPlan.steps.length, 0, "纯空白标题应在计划归一化阶段即被拒绝");
    assert.equal(callsBlank.created.length, 0);

    // 负向探针: 非法格式的 docId 必须被校验探针精确拒绝
    assert.throws(() => {
        const invalidDocId = "not-a-block-id";
        assert.ok(BLOCK_ID_RE.test(invalidDocId), "非法 docId 校验探针");
    }, /ERR_ASSERTION/);
});
