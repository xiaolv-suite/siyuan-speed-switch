const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const {JSDOM} = require("jsdom");
const {findTodayJournalOutcome, ensureTodayJournalOutcome} = require("../src/journal-actions.js");
const {readSourceFile} = require("./source-scan.cjs");

function withSiyuanStub(t) {
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class { constructor() { this.element = global.document ? global.document.createElement("div") : {}; } destroy() {} },
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                getFrontend: () => "desktop",
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                openTab: async () => {},
                fetchSyncPost: async () => ({code: 0, data: null}),
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => { Module._load = origLoad; });
}

function todayCompactYmd() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

function withCompassChunkEnv(fn) {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {url: "http://localhost/"});
    const origWindow = global.window;
    const origDocument = global.document;
    global.window = dom.window;
    global.document = dom.window.document;
    // W5-B3 Stage B：compass 内部经 host.window.__LV_KIT_CHUNKS__ 查找 daily 子分包，共享同一注册表。
    dom.window.__LV_KIT_CHUNKS__ = globalThis.__LV_KIT_CHUNKS__ || {};
    delete dom.window.__LV_DAILY_NOTE_PROMISE_LOCK__;
    delete dom.window.__LV_KIT_CHUNK_INSTANCES__;
    delete dom.window.__LV_KIT_CHUNK_PROMISES__;
    delete require.cache[require.resolve("../public/lv-kit-compass.js")];
    require("../public/lv-kit-compass.js");
    return Promise.resolve()
        .then(() => fn(dom))
        .finally(() => {
            if (origWindow === undefined) delete global.window; else global.window = origWindow;
            if (origDocument === undefined) delete global.document; else global.document = origDocument;
            dom.window.close();
        });
}

test("P1-1: findTodayJournalOutcome 移除 b.content LIKE 模糊匹配并支持委托 lv-kit 探针", async () => {
    let capturedStmt = "";
    await findTodayJournalOutcome({
        notebook: "20260906120000-aaaaaaa",
        now: new Date("2026-10-04T12:00:00"),
        fetchImpl: async (_endpoint, options) => {
            capturedStmt = JSON.parse(options.body).stmt;
            return {ok: true, json: async () => ({code: 0, data: []})};
        },
    });
    assert.doesNotMatch(capturedStmt, /b\.content\s+LIKE/i, "禁止按 b.content LIKE 日期前缀误命中普通笔记");
    assert.match(capturedStmt, /custom-dailynote-20261004/);
    assert.match(capturedStmt, /b\.hpath LIKE '%\/2026-10-04'/);

    const probeResult = await findTodayJournalOutcome({
        notebook: "20260906120000-aaaaaaa",
        now: new Date("2026-10-04T12:00:00"),
        probeTodayDailyNote: async () => ({status: "unknown", reason: "sql-failed"}),
    });
    assert.equal(probeResult.ok, false, "探针 unknown 时必须 fail-closed");
});

test("P1-2: AgentHostRuntime workspace-context 使用精确探针且在 HTTP 200 code!==0 时返回 unavailable", async (t) => {
    withSiyuanStub(t);
    await withCompassChunkEnv(async () => {
        const prevLogEnabled = global.__LOG_ENABLED__;
        global.__LOG_ENABLED__ = false;
        try {
            const {AgentHostRuntime} = require("../src/runtime/agent-host.ts");
            const {AGENT_CAPABILITY_SPECS} = require("../src/agent-capabilities.js");
            const registered = new Map();
            const sqlStatements = [];
            const host = Object.assign(Object.create(AgentHostRuntime.prototype), {
                isMobile: false,
                syncing: false,
                storageMigrationReport: null,
                currentTabs: () => [],
                getActiveTab: () => undefined,
                getMobileActiveTabId: () => "",
                getSettings: () => ({journalNotebook: "20260906120000-nb00001", quickActions: []}),
                getClosedHistory: () => [],
                getDocumentSets: () => [],
                rootIdOf: () => "",
                titleOf: () => "",
                agentReadOnlyAuditHistory: {record: () => {}},
                onAgentCapFail: () => {},
                agentContentResult: (c) => ({structuredContent: c, result: JSON.stringify(c)}),
                addAgentCapability: (def) => {
                    registered.set(def.name, def);
                    return def.name;
                },
                fetchKernelJson: async (url, body) => {
                    if (url === "/api/notebook/lsNotebooks") {
                        return {code: 0, msg: "", data: {notebooks: [{id: "20260906120000-nb00001", name: "DailyNote", closed: false}]}};
                    }
                    if (body?.stmt) sqlStatements.push(body.stmt);
                    // HTTP 200 但 code !== 0
                    return {code: -1, msg: "sql busy", data: null};
                },
            });
            host.registerAgentCapabilities();
            const handler = registered.get(AGENT_CAPABILITY_SPECS.workspaceContext.name).handler;
            const res = await handler({limit: 5});
            assert.equal(res.structuredContent.todayJournal.status, "unavailable", "HTTP 200 code !== 0 必须 fail-closed 返回 unavailable 而非 missing");
            for (const stmt of sqlStatements) {
                assert.doesNotMatch(stmt, /content LIKE '\d{4}-\d{2}-\d{2}%'/i, "不得再使用 content LIKE 前缀模糊匹配");
            }
        } finally {
            global.__LOG_ENABLED__ = prevLogEnabled;
        }
    });
});

test("P1-3: ensureTodayJournalOutcome 对接 lv-kit 单飞锁，已存在今日日记时不再创建", async (t) => {
    withSiyuanStub(t);
    await withCompassChunkEnv(async () => {
        const {withDailyNoteLock, findOrCreateTodayDailyNoteDocId, invalidateTodayDailyNoteCache} = require("../src/libs/lv-notice-kit.ts");
        const todayDocId = `${todayCompactYmd()}120000-exist01`;
        let lockUsed = false;
        let createCalls = 0;
        const wrappedLock = async (key, task) => {
            lockUsed = true;
            return withDailyNoteLock(key, task);
        };
        const ensured = await ensureTodayJournalOutcome({
            notebook: "20260906120000-aaaaaaa",
            withDailyNoteLock: wrappedLock,
            findOrCreateTodayDailyNoteDocId,
            requestJson: async (endpoint, body) => {
                if (endpoint === "/api/notebook/lsNotebooks") {
                    return {ok: true, value: {code: 0, data: {notebooks: [{id: "20260906120000-aaaaaaa", name: "DailyNote", closed: false}]}}, attempts: 1, outcome: "success"};
                }
                if (endpoint === "/api/query/sql") {
                    const stmt = String(body?.stmt || "");
                    if (/count\(1\)\s+as\s+cnt/i.test(stmt)) {
                        return {ok: true, value: {code: 0, data: [{cnt: 1}]}, attempts: 1, outcome: "success"};
                    }
                    return {ok: true, value: {code: 0, data: [{id: todayDocId}]}, attempts: 1, outcome: "success"};
                }
                if (endpoint === "/api/filetree/createDailyNote") {
                    createCalls += 1;
                }
                return {ok: true, value: {code: 0, data: {id: `${todayCompactYmd()}120000-newdoc1`}}, attempts: 1, outcome: "success"};
            },
        });
        assert.equal(lockUsed, true, "ensureTodayJournalOutcome 必须接入 lv-kit withDailyNoteLock");
        assert.equal(ensured.ok, true, `ensured failed: ${JSON.stringify(ensured)}`);
        assert.equal(ensured.id, todayDocId);
        assert.equal(createCalls, 0, "全库/本本已存在今日日记时不得再创建");
    });
});

test("P1-4: lifecycle-commands create-document 经 sanitizeFileNameSegment 清洗标题、拒绝空消毒并补前导 /", async () => {
    const ts = require("typescript");
    const lifecycleSource = readSourceFile("src/runtime/lifecycle-commands.ts");
    const indexSource = readSourceFile("src/index.ts");
    assert.match(lifecycleSource, /sanitizeFileNameSegment\(/);
    assert.match(lifecycleSource, /path:\s*`\/\$\{title\}`/);
    assert.match(indexSource, /sanitizeFileNameSegment\(/);
    assert.match(indexSource, /path:\s*`\/\$\{cleanTitle\}`/);

    const {AGENT_CAPABILITY_SPECS, normalizeAgentNotebookId, registerAgentActionCapability} = require("../src/agent-capabilities.js");
    const {sanitizeFileNameSegment} = require("../src/libs/lv-notice-kit.ts");
    const {sanitizeImportedMarkdown} = require("../src/util.ts");
    const sourceFile = ts.createSourceFile("lifecycle-commands.ts", lifecycleSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const runtimeClass = sourceFile.statements.find((n) => ts.isClassDeclaration(n) && n.name?.text === "LifecycleCommandsRuntime");
    const onLayout = runtimeClass.members.find((n) => ts.isMethodDeclaration(n) && n.name?.getText(sourceFile) === "runPluginOnload");
    const bodyText = onLayout.getText(sourceFile);
    const marker = "spec: AGENT_CAPABILITY_SPECS.createDocument";
    const startIdx = bodyText.indexOf("registerAgentActionCapability(pluginWithAgentAction, {\n", bodyText.indexOf(marker) - 120);
    const endIdx = bodyText.indexOf("}, this.onAgentCapFail);", startIdx);
    assert.ok(startIdx > 0 && endIdx > startIdx, "必须能定位 createDocument 注册块");
    const callSnippet = bodyText.slice(startIdx, endIdx + "}, this.onAgentCapFail);".length);
    const compiled = ts.transpileModule(
        `function mountCreateDoc(pluginWithAgentAction) { ${callSnippet} } return mountCreateDoc;`,
        {compilerOptions: {target: ts.ScriptTarget.ES2020}},
    ).outputText;

    const registered = new Map();
    const createdCalls = [];
    const host = {
        onAgentCapFail: () => {},
        loadNotebooks: async () => [{id: "20260906120000-nb00001", name: "工作"}],
        fetchKernelJson: async (url, body) => {
            if (url === "/api/filetree/createDocWithMd") {
                createdCalls.push(body);
                return {code: 0, data: "20261004120000-newdoc1"};
            }
            return {code: 0, data: []};
        },
        agentContentResult: (c) => ({structuredContent: c, result: JSON.stringify(c)}),
        addAgentCapability: (def) => {
            registered.set(def.name, def);
            return def.name;
        },
    };
    const mountFn = new Function(
        "registerAgentActionCapability", "AGENT_CAPABILITY_SPECS", "normalizeAgentNotebookId", "sanitizeFileNameSegment", "sanitizeImportedMarkdown", "logger",
        "assertNotebookWritableForHost",
        compiled,
    )(registerAgentActionCapability, AGENT_CAPABILITY_SPECS, normalizeAgentNotebookId, sanitizeFileNameSegment, sanitizeImportedMarkdown, {warn() {}},
        async () => ({ok: true, message: ""}));
    mountFn.call(host, host);

    const createHandler = registered.get("create-document").handler;
    for (const bad of ["///", ".", "..", ":*?\"<>|", "   "]) {
        const errRes = await createHandler({notebook: "工作", title: bad, markdown: "# body"});
        assert.equal(errRes.error, "notebook and title are required", `非法标题 ${bad} 必须被拒绝`);
    }
    assert.equal(createdCalls.length, 0);

    const okRes = await createHandler({notebook: "工作", title: "  周报/第一周  ", markdown: "# body"});
    assert.equal(okRes.structuredContent.ok, true);
    assert.equal(createdCalls.length, 1);
    assert.equal(createdCalls[0].path, "/周报 第一周");
});
