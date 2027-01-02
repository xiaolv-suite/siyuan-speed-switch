/**
 * 3.9 加密本写入口回归（P1）：
 *
 * A. 热重载：capture-journal-host 的 gate 必须按 host 实例缓存（WeakMap）。
 *    插件重载后新 host 不得复用旧 host 的闭包与陈旧笔记本缓存；同 host 仍复用自身 gate。
 * B. Agent 三个受控写入口（toggleTask / createDocument / appendToJournal）必须在写前
 *    经过共享守卫：锁定与已解锁加密本都 0 写并返回中文提示；普通本正常写入。
 * C. 生产源码中守卫调用必须出现在写端点之前（防回调路径绕过）。
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const ts = require("typescript");

require("./ts-register.cjs");
const {readSourceFile} = require("./source-scan.cjs");

// capture-journal-host 在模块求值期 import "siyuan"；测试环境用最小桩替代。
const originalLoad = Module._load;
let guards;
let agentCapabilities;
let lvKit;
let journalActions;
let sanitizeImportedMarkdown;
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
    guards = require("../src/runtime/capture-journal-host.ts");
    agentCapabilities = require("../src/agent-capabilities.js");
    lvKit = require("../src/libs/lv-notice-kit.ts");
    journalActions = require("../src/journal-actions.js");
    sanitizeImportedMarkdown = require("../src/core/import-sanitize.ts").sanitizeImportedMarkdown;
} finally {
    Module._load = originalLoad;
}

const ENC = "20260101000000-enc0001";
const PLAIN = "20260101000000-pln0001";
const TASK = "20260101000000-tsk0001";
const JOURNAL_DOC = "20260101000000-jrn0001";

function makeGuardHost({notebooks, blockRows = []}) {
    const calls = {notebooks: 0, sql: []};
    return {
        calls,
        fetchKernelJsonOutcome: async (url, body) => {
            if (url === "/api/notebook/lsNotebooks") {
                calls.notebooks += 1;
                return {ok: true, value: {code: 0, data: {notebooks}}};
            }
            if (url === "/api/query/sql") {
                calls.sql.push(body?.stmt);
                return {ok: true, value: {code: 0, data: blockRows}};
            }
            return {ok: false, error: {kind: "not-allowlisted"}};
        },
    };
}

test("A: hot reload gives a new host its own gate instead of reusing the old closure/cache", async () => {
    const oldHost = makeGuardHost({
        notebooks: [{id: ENC, name: "加密本A", encrypted: true}],
    });
    // 模拟插件重载后的新宿主：同一 notebook ID 现在来自普通本。
    const newHost = makeGuardHost({
        notebooks: [{id: ENC, name: "重载后普通本"}],
    });

    const beforeReload = await guards.assertNotebookWritableForHost(oldHost, ENC);
    assert.equal(beforeReload.ok, false, "旧 host 上的加密本必须被拒绝");
    assert.match(beforeReload.message, /加密笔记本/);

    const afterReload = await guards.assertNotebookWritableForHost(newHost, ENC);
    assert.equal(afterReload.ok, true,
        "热重载后的新 host 必须新建 gate，不能复用旧 host 的闭包与缓存（旧单例下这里会误拦）");
    assert.equal(afterReload.message, "");

    // 旧 host 仍保持自身判定，不因新 host 的出现而改变。
    const beforeReloadAgain = await guards.assertNotebookWritableForHost(oldHost, ENC);
    assert.equal(beforeReloadAgain.ok, false);
    assert.equal(oldHost.calls.notebooks, 1, "同一 host 复用自身 gate 缓存，不重复拉清单");

    const afterReloadAgain = await guards.assertNotebookWritableForHost(newHost, ENC);
    assert.equal(afterReloadAgain.ok, true);
    assert.equal(newHost.calls.notebooks, 1, "新 host 的 gate 也必须缓存自己的清单");
});

function extractAgentWriteRegistrations() {
    const source = readSourceFile("src/runtime/lifecycle-commands.ts");
    const sourceFile = ts.createSourceFile("lifecycle-commands.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const runtimeClass = sourceFile.statements.find((node) => ts.isClassDeclaration(node) && node.name?.text === "LifecycleCommandsRuntime");
    assert.ok(runtimeClass, "LifecycleCommandsRuntime must exist");
    const onload = runtimeClass.members.find((node) => ts.isMethodDeclaration(node) && node.name?.getText(sourceFile) === "runPluginOnload");
    assert.ok(onload, "runPluginOnload must exist");
    const bodyText = onload.getText(sourceFile);

    const markers = [
        ["updateTask", "spec: AGENT_CAPABILITY_SPECS.updateTask"],
        ["createDocument", "spec: AGENT_CAPABILITY_SPECS.createDocument"],
        ["appendToJournal", "spec: AGENT_CAPABILITY_SPECS.appendToJournal"],
    ];
    const blocks = new Map();
    for (const [name, marker] of markers) {
        const markerIndex = bodyText.indexOf(marker);
        assert.ok(markerIndex > 0, `${name}: registration marker missing`);
        const start = bodyText.lastIndexOf("registerAgentActionCapability(pluginWithAgentAction, {", markerIndex);
        assert.ok(start > 0, `${name}: register call missing`);
        const endToken = "}, this.onAgentCapFail);";
        const end = bodyText.indexOf(endToken, start);
        assert.ok(end > start, `${name}: registration end missing`);
        blocks.set(name, bodyText.slice(start, end + endToken.length));
    }
    return {source, blocks};
}

const {source: lifecycleSource, blocks: registrationBlocks} = extractAgentWriteRegistrations();

test("C: every Agent write handler calls the shared guard before its write endpoint", () => {
    assert.match(lifecycleSource,
        /import\s*\{[^}]*assertBlocksWritableForHost[^}]*\}\s*from\s*["']\.\/capture-journal-host["']/,
        "lifecycle-commands must import the shared guards from capture-journal-host");
    assert.match(lifecycleSource,
        /import\s*\{[^}]*assertNotebookWritableForHost[^}]*\}\s*from\s*["']\.\/capture-journal-host["']/);

    const expectations = [
        ["updateTask", "assertBlocksWritableForHost", '"/api/block/updateBlock"'],
        ["createDocument", "assertNotebookWritableForHost", '"/api/filetree/createDocWithMd"'],
        ["appendToJournal", "assertNotebookWritableForHost", '"/api/block/insertBlock"'],
    ];
    for (const [name, guardName, endpoint] of expectations) {
        const block = registrationBlocks.get(name);
        const guardIndex = block.indexOf(guardName);
        const writeIndex = block.indexOf(endpoint);
        assert.ok(guardIndex > 0, `${name}: ${guardName} missing from handler`);
        assert.ok(writeIndex > guardIndex, `${name}: ${guardName} must precede ${endpoint}`);
    }
    const appendBlock = registrationBlocks.get("appendToJournal");
    assert.ok(appendBlock.indexOf("assertBlocksWritableForHost") > 0,
        "appendToJournal must also guard the resolved journal document block");
});

function agentMountSource() {
    const registrations = [...registrationBlocks.values()].join("\n");
    return ts.transpileModule(
        `function mountAgentWrites(pluginWithAgentAction) {\n${registrations}\n}\nreturn mountAgentWrites;`,
        {compilerOptions: {target: ts.ScriptTarget.ES2020}},
    ).outputText;
}

const mountAgentWrites = new Function(
    "registerAgentActionCapability", "AGENT_CAPABILITY_SPECS",
    "normalizeAgentDocumentId", "normalizeAgentNotebookId", "flipTaskMarkdown",
    "sanitizeJournalAppend", "sanitizeFileNameSegment", "sanitizeImportedMarkdown",
    "assertBlocksWritableForHost", "assertNotebookWritableForHost",
    "ensureXiaolvDiaryZone", "buildXiaolvLifeLogAttrs", "attachXiaolvLifeLogIal",
    "logger",
    agentMountSource(),
)(
    agentCapabilities.registerAgentActionCapability,
    agentCapabilities.AGENT_CAPABILITY_SPECS,
    agentCapabilities.normalizeAgentDocumentId,
    agentCapabilities.normalizeAgentNotebookId,
    agentCapabilities.flipTaskMarkdown,
    agentCapabilities.sanitizeJournalAppend,
    lvKit.sanitizeFileNameSegment,
    sanitizeImportedMarkdown,
    guards.assertBlocksWritableForHost,
    guards.assertNotebookWritableForHost,
    async () => ({
        ok: true,
        docId: JOURNAL_DOC,
        zoneHeadingId: "20260101000000-zone0001",
        anchorBlockId: "20260101000000-anch0001",
        insertPosition: "after",
        created: false,
        folded: true,
        headingLevel: 4,
    }),
    lvKit.buildXiaolvLifeLogAttrs,
    journalActions.attachXiaolvLifeLogIal,
    {warn() {}},
);

function mountAgentScenario({notebooks, journalNotebook = PLAIN, blockRows = [], taskRows = [{markdown: "- [ ] 待办", content: "待办"}]}) {
    const registered = new Map();
    const calls = {created: [], updated: [], inserted: [], ensured: []};
    const sqlRows = (stmt) => (/SELECT markdown, content/i.test(String(stmt)) ? taskRows : blockRows);
    const host = {
        onAgentCapFail: () => {},
        getSettings: () => ({journalNotebook}),
        loadNotebooks: async () => notebooks,
        fetchKernelJson: async (url, body) => {
            if (url === "/api/query/sql") return {code: 0, data: sqlRows(body?.stmt)};
            if (url === "/api/filetree/createDocWithMd") {
                calls.created.push(body);
                return {code: 0, data: "20260101000000-newdoc1"};
            }
            if (url === "/api/block/updateBlock") {
                calls.updated.push(body);
                return {code: 0};
            }
            if (url === "/api/block/insertBlock") {
                calls.inserted.push(body);
                return {code: 0};
            }
            return {code: 0, data: []};
        },
        fetchKernelJsonOutcome: async (url, body) => {
            if (url === "/api/notebook/lsNotebooks") {
                return {ok: true, value: {code: 0, data: {notebooks}}};
            }
            if (url === "/api/query/sql") {
                return {ok: true, value: {code: 0, data: sqlRows(body?.stmt)}};
            }
            return {ok: false, error: {kind: "not-allowlisted"}};
        },
        ensureTodayJournal: async (notebook) => {
            calls.ensured.push(notebook);
            return JOURNAL_DOC;
        },
        clampTaskWritePayload: (value) => value,
        agentContentResult: (content) => ({structuredContent: content, result: JSON.stringify(content)}),
        addAgentCapability: (definition) => {
            registered.set(definition.name, definition);
            return definition.name;
        },
    };
    mountAgentWrites.call(host, host);
    return {registered, calls};
}

const ENCRYPTED_CASES = [
    ["locked encrypted notebook", {id: ENC, name: "锁定加密本", state: "Locked", closed: true}],
    ["unlocked encrypted notebook", {id: ENC, name: "已解锁加密本", unlocked: true}],
];

for (const [label, notebook] of ENCRYPTED_CASES) {
    test(`B: toggleTask refuses ${label} with 0 writes and a Chinese message`, async () => {
        const {registered, calls} = mountAgentScenario({
            notebooks: [notebook],
            blockRows: [{id: TASK, box: ENC}],
        });
        const result = await registered.get("update-task-status").handler({id: TASK, done: true});
        assert.match(String(result.error), /加密笔记本/, `${label}: 必须返回中文加密本提示`);
        assert.match(String(result.error), /由 Agent 切换任务勾选状态/);
        assert.equal(calls.updated.length, 0, `${label}: 不得发 updateBlock`);
    });

    test(`B: createDocument refuses ${label} with 0 writes and a Chinese message`, async () => {
        const {registered, calls} = mountAgentScenario({notebooks: [notebook]});
        const result = await registered.get("create-document").handler({
            notebook: notebook.name, title: "新文档", markdown: "# 正文",
        });
        assert.match(String(result.error), /加密笔记本/, `${label}: 必须返回中文加密本提示`);
        assert.match(String(result.error), /由 Agent 创建文档/);
        assert.equal(calls.created.length, 0, `${label}: 不得发 createDocWithMd`);
    });

    test(`B: appendToJournal refuses ${label} before ensure with 0 writes and a Chinese message`, async () => {
        const {registered, calls} = mountAgentScenario({
            notebooks: [notebook],
            journalNotebook: ENC,
        });
        const result = await registered.get("append-to-journal").handler({content: "记录一条"});
        assert.match(String(result.error), /加密笔记本/, `${label}: 必须返回中文加密本提示`);
        assert.match(String(result.error), /由 Agent 写入今日日记/);
        assert.equal(calls.ensured.length, 0, `${label}: 不得进入日记创建`);
        assert.equal(calls.inserted.length, 0, `${label}: 不得发 insertBlock`);
    });
}

test("B: appendToJournal also guards the resolved journal document block", async () => {
    const {registered, calls} = mountAgentScenario({
        notebooks: [
            {id: PLAIN, name: "普通本"},
            {id: ENC, name: "已解锁加密本", unlocked: true},
        ],
        journalNotebook: PLAIN,
        blockRows: [{id: JOURNAL_DOC, box: ENC}],
    });
    const result = await registered.get("append-to-journal").handler({content: "记录一条"});
    assert.match(String(result.error), /加密笔记本/);
    assert.equal(calls.ensured.length, 1, "笔记本守卫通过后仍应解析今日日记");
    assert.equal(calls.inserted.length, 0, "落地文档位于加密本时不得发 insertBlock");
});

test("B: all three Agent writes still work on a plain notebook", async () => {
    const {registered, calls} = mountAgentScenario({
        notebooks: [
            {id: PLAIN, name: "普通本"},
            {id: ENC, name: "加密本A", encrypted: true},
        ],
        journalNotebook: PLAIN,
        blockRows: [{id: TASK, box: PLAIN}, {id: JOURNAL_DOC, box: PLAIN}],
    });

    const task = await registered.get("update-task-status").handler({id: TASK, done: true});
    assert.equal(task.structuredContent.ok, true);
    assert.equal(calls.updated.length, 1);

    const created = await registered.get("create-document").handler({
        notebook: PLAIN, title: "普通本文档", markdown: "# 正文",
    });
    assert.equal(created.structuredContent.ok, true);
    assert.equal(created.structuredContent.docId, "20260101000000-newdoc1");
    assert.equal(calls.created.length, 1);

    const appended = await registered.get("append-to-journal").handler({content: "记录一条"});
    assert.equal(appended.structuredContent.ok, true);
    assert.equal(appended.structuredContent.docId, JOURNAL_DOC);
    assert.equal(calls.ensured.length, 1);
    assert.equal(calls.inserted.length, 1);
    assert.match(String(calls.inserted[0].data), /custom-lv-lifelog="1"/);
});
