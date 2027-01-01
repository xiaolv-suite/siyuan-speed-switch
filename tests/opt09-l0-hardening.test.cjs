/**
 * OPT-09（doc#161 v3 · Wave 1a）小驴雷切 L0 止血回归：
 *
 * A. 生产模块图 ≤157，且领域重导出垫片（8 个 index 桶 + 3 个只被桶暴露的死文件）已下线。
 *    2026-12-20 经批准 145→146：KIT-07/08 阶段1 新增共享 src/libs/lv-secret-host.ts 静态入图。
 *    2026-12-20 经孙堃批准 146→148：KIT-10 显式 install 在 src/runtime/lifecycle-commands.ts 新增静态引入 src/libs/lv-ai-gate.ts、src/libs/lv-ai-router.ts 两个共享模块，无自建新模块。
 *    2026-12-30 T-W4-03 经 lead 派单 149→153：doc-search-ui.ts 拆出 doc-search-preview-pane.ts；snippet-studio-ui.ts 拆出 snippet-studio-style-settings.ts / snippet-studio-overlay.ts / snippet-studio-dialogs.ts 四个功能模块（非桶垫片，全部静态入图）。
 *    2026-12-30 W5-B1 经 lead 派单 153→155：接入根仓微核金丝雀 vendored 封装 src/libs/lv-kit-shim.ts + src/libs/wave4-canary-shim.ts 两个共享模块（T-W4-01 全生态 6 仓扩面统一口径；非桶垫片，全部静态入图）。
 *    2026-12-31 W5-B3 Stage B 经 lead 派单 155→157：sync-kit generated=44 新增共享 core/lv-shared-slots.ts 与 core/lv-runtime-v2.ts 两个投影模块静态入图（非桶垫片，全部静态入图）。
 * B. 旧版持久化的 secondPanel:"⌥⇧P" 在 fixLegacyHotkey() 加载时被清空，热键位归还
 *    思源原生命令面板；用户自绑的其他组合键不受影响。
 * C. 移动端预览内查找输入框在小屏补 16px（防 iOS 聚焦自动放大）。
 * D. Agent 写入口：执行回执携带写前摘要（有界、无正文），并能通过声明的 outputSchema。
 * E. createDocument 的 SQL 回查对 box / content 统一做单引号转义。
 * F. 侧栏卸载清理 80ms 缩略图缓存防抖定时器（PRO-243）。
 * G. 文档结果加密本徽标带渲染代数守卫（旧一代在途回包不得给新一代条目挂标）。
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");

require("./ts-register.cjs");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const readSource = (relative) => fs.readFileSync(path.join(ROOT, relative), "utf8");

const originalLoad = Module._load;
let hotkeyPatchCalls = [];
const siyuanStub = {
    Plugin: class {},
    Dialog: class {},
    Menu: class {},
    showMessage: () => {},
    fetchSyncPost: async (url, payload) => {
        hotkeyPatchCalls.push({url, payload: JSON.parse(JSON.stringify(payload || {}))});
        return {code: 0};
    },
    getAllTabs: () => [],
    getActiveTab: () => undefined,
    openTab: async () => {},
    getFrontend: () => "desktop",
};
let captured;
try {
    Module._load = function (request, parent, isMain) {
        if (request === "siyuan") return siyuanStub;
        return originalLoad.apply(this, arguments);
    };
    global.__LOG_ENABLED__ = false;
    captured = {
        planApi: require("../src/agent-workspace-plan.js"),
        capture: require("../src/runtime/capture-journal-host.ts"),
        settings: require("../src/runtime/settings-host.ts"),
        sidebar: require("../src/runtime/protyle-sidebar-host.ts"),
    };
} finally {
    Module._load = originalLoad;
}

// ---------- A. 生产模块图 ----------
function resolveModule(fromFile, spec) {
    const resolvedPath = path.resolve(path.dirname(fromFile), spec);
    for (const ext of ["", ".ts", ".js", "/index.ts", "/index.js"]) {
        const candidate = resolvedPath + ext;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return path.relative(SRC, candidate).replace(/\\/g, "/");
        }
    }
    return null;
}

function collectProductionGraph() {
    const seen = new Set();
    const queue = ["index.ts"];
    while (queue.length) {
        const module = queue.shift();
        if (seen.has(module)) continue;
        seen.add(module);
        const file = path.join(SRC, module);
        if (!fs.existsSync(file)) continue;
        const source = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
        const pattern = /(?:require\(|from\s+|import\(\s*(?:\/\*[\s\S]*?\*\/\s*)?)["'](\.\.?\/[^"']+)["']/g;
        let match;
        while ((match = pattern.exec(source))) {
            const resolved = resolveModule(file, match[1]);
            if (resolved && !seen.has(resolved)) queue.push(resolved);
        }
    }
    return seen;
}

test("OPT-09 A: 生产模块图 ≤161，领域重导出垫片不再占名额", () => {
    const graph = collectProductionGraph();
    assert.ok(graph.size <= 161, `production graph grew to ${graph.size} modules; OPT-09 ceiling is 161 (149 + T-W4-03 four feature split modules + W5-B1 two shim modules + W5-B3 Stage B two core kit modules + T-W2-16 Phase 2 two core kit modules + Wave 5 compat-read two modules)`);
    const retired = [
        "core/bridge/index.ts",
        "core/disposer/index.ts",
        "core/storage/index.ts",
        "core/storage/durable-json-io.ts",
        "core/storage/storage-migration.ts",
        "services/actions/index.ts",
        "services/ball/index.ts",
        "services/navigation/index.ts",
        "services/search/index.ts",
        "surfaces/index.ts",
        "surfaces/types.ts",
    ];
    const survivors = retired.filter((file) => fs.existsSync(path.join(SRC, file)));
    assert.deepEqual(survivors, [], `retired re-export shims must not come back: ${survivors.join(", ")}`);
    // 入口只引具体实现模块；再出现 "from \"./core/bridge\"" 这类桶引用即视为垫片回潮。
    const indexSource = readSource("src/index.ts");
    assert.doesNotMatch(indexSource, /from "\.\/(core\/(bridge|disposer|storage)|services\/(actions|ball|navigation|search)|surfaces)"/,
        "src/index.ts must import concrete domain modules instead of domain barrels");
});

// ---------- B. 遗留 secondPanel 快捷键 ----------
test("OPT-09 B: 旧版 secondPanel:⌥⇧P 被清空且不覆盖用户自绑键", async () => {
    const pluginName = "siyuan-speed-switch";
    const makeHost = () => Object.create(captured.settings.SettingsHostRuntime.prototype);
    const installSiyuan = (custom, switchCustom = "⇧⌥S") => {
        global.window = {
            siyuan: {config: {keymap: {plugin: {[pluginName]: {secondPanel: {custom}, switchTabs: {custom: switchCustom}}}}}},
        };
    };
    try {
        // 场景 1：旧版持久化的 ⌥⇧P 必须清空，同时旧 switchTabs 顺序仍迁移到 D5 新默认 ⌥⇧R
        hotkeyPatchCalls = [];
        installSiyuan("⌥⇧P");
        const host = makeHost();
        host.name = pluginName;
        await host.fixLegacyHotkey();
        const keymap = global.window.siyuan.config.keymap.plugin[pluginName];
        assert.equal(keymap.secondPanel.custom, "", "legacy secondPanel hotkey must be released to the command palette");
        assert.equal(keymap.switchTabs.custom, "⌥⇧R", "legacy switchTabs order migration must move to the new default");
        assert.equal(keymap.switchTabs.default, "⌥⇧R", "migrated default must match the D5 new default");
        assert.equal(hotkeyPatchCalls.length, 1, "legacy migration must persist via /api/setting/patch");
        assert.equal(hotkeyPatchCalls[0].url, "/api/setting/patch");
        const patch = hotkeyPatchCalls[0].payload.keymap.plugin[pluginName];
        assert.equal(patch.switchTabs.custom, "⌥⇧R", "persisted keymap must carry migrated switcher hotkey");
        assert.equal(patch.switchTabs.default, "⌥⇧R");
        assert.equal(patch.secondPanel.custom, "", "persisted keymap must release legacy secondPanel hotkey");

        // 场景 1b（D5）：旧默认 ⌥⇧S 迁移到 ⌥⇧R，把 ⌥⇧S 归还常用“保存当前块”
        hotkeyPatchCalls = [];
        installSiyuan("⌥⇧P", "⌥⇧S");
        const d5Host = makeHost();
        d5Host.name = pluginName;
        await d5Host.fixLegacyHotkey();
        assert.equal(global.window.siyuan.config.keymap.plugin[pluginName].switchTabs.custom, "⌥⇧R",
            "previous default ⌥⇧S must migrate to the new switcher default");
        assert.equal(hotkeyPatchCalls.length, 1, "D5 previous-default migration must persist via /api/setting/patch");
        assert.equal(hotkeyPatchCalls[0].payload.keymap.plugin[pluginName].switchTabs.custom, "⌥⇧R");

        // 场景 2：用户自绑的其他组合键保持不动（含 secondPanel 与 switchTabs 自定义键）
        hotkeyPatchCalls = [];
        installSiyuan("⌥⇧Y", "⌥⇧T");
        const customHost = makeHost();
        customHost.name = pluginName;
        await customHost.fixLegacyHotkey();
        assert.equal(global.window.siyuan.config.keymap.plugin[pluginName].secondPanel.custom, "⌥⇧Y",
            "non-legacy user bindings must be preserved");
        assert.equal(global.window.siyuan.config.keymap.plugin[pluginName].switchTabs.custom, "⌥⇧T",
            "user-customized switcher hotkey must be preserved");
        assert.equal(hotkeyPatchCalls.length, 0, "preserved user bindings must not trigger keymap writes");

        // 场景 2b：只清 legacy secondPanel 时持久化补丁不得覆盖用户自定义的切换器键位
        hotkeyPatchCalls = [];
        installSiyuan("⌥⇧P", "⌥⇧T");
        const mixedHost = makeHost();
        mixedHost.name = pluginName;
        await mixedHost.fixLegacyHotkey();
        assert.equal(global.window.siyuan.config.keymap.plugin[pluginName].switchTabs.custom, "⌥⇧T",
            "custom switcher hotkey must survive secondPanel-only migration");
        assert.equal(hotkeyPatchCalls.length, 1);
        assert.equal(hotkeyPatchCalls[0].payload.keymap.plugin[pluginName].secondPanel.custom, "");
        assert.equal(hotkeyPatchCalls[0].payload.keymap.plugin[pluginName].switchTabs, undefined,
            "secondPanel-only patch must not rewrite the user's switcher keymap entry");

        // 场景 3：空/缺失配置不抛错
        hotkeyPatchCalls = [];
        global.window = {siyuan: {}};
        const bareHost = makeHost();
        bareHost.name = pluginName;
        await assert.doesNotReject(async () => { await bareHost.fixLegacyHotkey(); });
        assert.equal(hotkeyPatchCalls.length, 0, "bare config must not write keymap");

        const lifecycleSource = readSource("src/runtime/lifecycle-commands.ts");
        assert.match(lifecycleSource, /await this\.fixLegacyHotkey\(\);/,
            "onload must await the persisted migration before SiYuan refreshes settings from kernel");
    } finally {
        delete global.window;
    }
});

// ---------- C. iOS 16px ----------
test("OPT-09 C: 移动端预览查找输入框小屏补 16px 防 iOS 聚焦缩放", () => {
    const sass = require("sass");
    const css = sass.compile(path.join(SRC, "styles", "_03-switcher-mobile.scss"), {
        style: "expanded",
        loadPaths: [SRC, path.join(SRC, "styles")],
    }).css;
    const mobileBlock = /@media \(max-width: 640px\)\s*\{[\s\S]*?\.sw__doc-preview-find-input\s*\{[^}]*font-size:\s*16px/;
    assert.match(css, mobileBlock, "the find input must get a scoped 16px rule under the 640px media query");
    assert.match(css, /\.sw__doc-preview-find-input\s*\{[^}]*font-size:\s*var\(--sw-font-sm, 12px\)/,
        "desktop keeps the compact 12px input");
});

// ---------- D. Agent 写前摘要回执 ----------
test("OPT-09 D: 写前摘要回执有界、无正文且符合 outputSchema", () => {
    const {buildWorkspacePlan, buildWorkspaceReceipt, WORKSPACE_PLAN_RECEIPT_SCHEMA} = captured.planApi;
    const Ajv = require("ajv");
    const plan = buildWorkspacePlan({steps: [
        {action: "open-document", id: "20261018090000-openone"},
        {action: "update-task-status", id: "20261018090004-taskrow", done: true},
        {action: "create-document", notebook: "工作", title: "新文档", markdown: "# 机密正文不要外泄"},
        {action: "append-to-journal", content: "日记正文也不要外泄"},
    ]});
    const receipt = buildWorkspaceReceipt(plan, [], Date.now(), "denied");
    assert.equal(receipt.writeSummary.writeStepCount, 3);
    assert.equal(receipt.writeSummary.readOnly, false);
    assert.deepEqual(receipt.writeSummary.actions.map((item) => item.action),
        ["update-task-status", "create-document", "append-to-journal"]);
    assert.ok(receipt.writeSummary.digest.length <= captured.planApi.MAX_SUMMARY_CHARS);
    // 摘要只带目标标识与长度，不得出现正文原文
    const serialized = JSON.stringify(receipt.writeSummary);
    assert.ok(!serialized.includes("机密正文"), "write summary must never echo create-document markdown");
    assert.ok(!serialized.includes("日记正文"), "write summary must never echo journal content");
    assert.match(serialized, /20261018090004-taskrow/, "task target id must stay auditable");
    const validate = new Ajv().compile(WORKSPACE_PLAN_RECEIPT_SCHEMA);
    assert.equal(validate(receipt), true, JSON.stringify(validate.errors));

    // 纯只读计划：摘要标记 readOnly 且零写步骤
    const readOnlyPlan = buildWorkspacePlan({steps: [{action: "open-document", id: "20261018090000-openone"}]});
    const readOnlyReceipt = buildWorkspaceReceipt(readOnlyPlan, [], Date.now(), "completed");
    assert.equal(readOnlyReceipt.writeSummary.readOnly, true);
    assert.equal(readOnlyReceipt.writeSummary.writeStepCount, 0);
    assert.equal(validate(readOnlyReceipt), true);
});

// ---------- E. SQL 转义 ----------
test("OPT-09 E: createDocument 的 SQL 回查统一转义单引号", async () => {
    const {createWorkspacePlanWriteHandlers} = captured.capture;
    const statements = [];
    const host = {
        getSettings: () => ({journalNotebook: ""}),
        loadNotebooks: async () => [{id: "20261018090000-notebox", name: "工作"}],
        fetchKernelJson: async (endpoint, args) => {
            if (endpoint === "/api/query/sql") {
                statements.push(args.stmt);
                return {code: 0, data: []};
            }
            if (endpoint === "/api/filetree/createDocWithMd") return {code: 0};
            return {code: 0};
        },
        fetchKernelJsonOutcome: async (endpoint) => endpoint === "/api/notebook/lsNotebooks"
            ? {ok: true, value: {code: 0, data: {notebooks: [{id: "20261018090000-notebox", name: "工作"}]}}}
            : {ok: false, error: {kind: "blocked"}},
        clampTaskWritePayload: (value) => value,
    };
    const handlers = createWorkspacePlanWriteHandlers(host, {
        ensureXiaolvDiaryZone: async () => ({ok: true}),
        attachXiaolvLifeLogIal: (value) => value,
        buildXiaolvLifeLogAttrs: () => ({}),
        sanitizeFileNameSegment: (value) => value,
        BLOCK_ID_RE: /^\d{14}-[0-9a-z]+$/i,
    });
    await handlers.createDocument({notebook: "20261018090000-notebox", title: "O'Brien 的文档", markdown: "# x"});
    const locate = statements.find((stmt) => stmt.includes("type='d'"));
    assert.ok(locate, "the fallback locate query must run when the kernel returns no doc id");
    assert.ok(locate.includes("content='O''Brien 的文档'"), `single quotes must be doubled: ${locate}`);
    assert.ok(locate.includes("box='20261018090000-notebox'"), "box must be quoted through the same escaper");
    assert.ok(!locate.includes("O'Brien 的文档"), "raw single quote must never reach the statement");
});

// ---------- F. 卸载清防抖定时器 ----------
test("OPT-09 F: 侧栏缩略图缓存防抖定时器随卸载清理", () => {
    assert.equal(typeof captured.sidebar.clearThumbCacheDebounceTimers, "function");
    assert.equal(typeof captured.sidebar.ProtyleSidebarRuntime.prototype.disposeThumbCacheDebounce, "function");
    assert.doesNotThrow(() => captured.sidebar.clearThumbCacheDebounceTimers({}));
    const sidebarSource = readSource("src/runtime/protyle-sidebar-host.ts");
    assert.match(sidebarSource, /export function clearThumbCacheDebounceTimers\(host: object\): void \{[\s\S]*?pendingThumbCacheTimers\.delete\(host\);[\s\S]*?pendingThumbCacheWrites\.delete\(host\);[\s\S]*?\n\}/,
        "the cleanup helper must clear both the timer handle and the pending batch");
    const lifecycleSource = readSource("src/runtime/lifecycle-commands.ts");
    assert.match(lifecycleSource, /thumbApiControllers\.clear\(\);[\s\S]{0,200}this\.disposeThumbCacheDebounce\(\);/,
        "cleanupRuntimeOnUnload must dispose the thumb cache debounce timer");
});

// ---------- G. 加密本徽标代数守卫 ----------
test("OPT-09 G: 加密本徽标带渲染代数守卫", () => {
    const ui = readSource("src/doc-search-ui.ts");
    assert.match(ui, /const docResultsRenderGenerations = new WeakMap<HTMLElement, number>\(\)/);
    assert.match(ui, /const renderGeneration = \(docResultsRenderGenerations\.get\(scrollElement\) \|\| 0\) \+ 1;\s*\n\s*docResultsRenderGenerations\.set\(scrollElement, renderGeneration\);/,
        "every results render must advance the generation");
    assert.match(ui, /markEncryptedNotebookSources\(this, grid, plan\.items\.map\(\(item\) => item\.doc\), scrollElement, renderGeneration\)/,
        "the async badge pass must carry its render generation");
    assert.match(ui, /if \(!isCurrentRender\(\)\) return;/, "a stale badge pass must bail after awaiting the kernel");
});
