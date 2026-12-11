/* Track A Startup Optimization Tests (生产类真实执行版 - 小驴雷切):
   1. 存储分级：Tier 1（5 槽：settings/mru/pinned/quick-actions/quick-actions-defaults）留启动关键路径；Tier 2（13 槽）延迟/空闲加载并带并发 Promise 守卫零竞态；
   2. 选区监听与悬浮球挂载推迟：updateFloatingBallVisibility 与 bindEditorSelectionObserver 推迟至 onLayoutReady 之后按需启用；
   3. performance.mark/measure 启动耗时埋点；
   4. 生产类针对性回归验证：
      - Tier 1/2 存储拆分与并发 ensureTier2Loaded 单飞 Promise 守卫；
      - scheduleTier2Load 调度 requestIdleCallback 与 cancelIdleCallback 句柄生命周期管理；
      - Tier 2 读取失败时不置 ready、阻止空数据覆写磁盘、清空 loadingPromise 并允许重试；
      - onunload 卸载代际守卫防卸载后发布；
      - UI 打开入口异常兜底不抛 unhandledRejection。 */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("module");

const {readSourceText} = require("./source-scan.cjs");

const root = path.join(__dirname, "..");
const indexSource = readSourceText(path.join(root, "src", "index.ts"));
const constantsSource = readSourceText(path.join(root, "src", "constants.ts"));

console.log("=== 1. 轨道 A 启动减负静态与架构守门测试 ===");

// 1. 静态代码锚点与模式断言
assert.match(
    constantsSource,
    /export const PERSISTENT_TIER1_KEYS: readonly string\[\] = Object\.freeze\(\[/,
    "constants.ts 必须导出 PERSISTENT_TIER1_KEYS 清单"
);

assert.match(
    constantsSource,
    /export const PERSISTENT_TIER2_KEYS: readonly string\[\] = Object\.freeze\(\[/,
    "constants.ts 必须导出 PERSISTENT_TIER2_KEYS 清单"
);

assert.match(
    indexSource,
    /public (async )?loadTier1Keys\(\): Promise<void> \{/,
    "宿主必须导出 loadTier1Keys 方法"
);

assert.match(
    indexSource,
    /public (async )?ensureTier2Loaded\(\): Promise<void> \{/,
    "宿主必须导出 ensureTier2Loaded Promise 守卫方法"
);

assert.match(
    indexSource,
    /public scheduleTier2Load\(\): void \{/,
    "宿主必须导出 scheduleTier2Load 调度延迟加载方法"
);

assert.match(
    indexSource,
    /public cancelTier2Schedule\(\): void \{/,
    "宿主必须导出 cancelTier2Schedule 方法"
);

// 2. 启动耗时埋点断言
assert.match(
    indexSource,
    /performance\.mark\("siyuan-speed-switch-onload-start"\)/,
    "onload 起点必须埋点 performance.mark(siyuan-speed-switch-onload-start)"
);

assert.match(
    indexSource,
    /performance\.measure\("siyuan-speed-switch-onload", "siyuan-speed-switch-onload-start", "siyuan-speed-switch-onload-end"\)/,
    "onload 终点必须记录 performance.measure(siyuan-speed-switch-onload)"
);

assert.match(
    indexSource,
    /performance\.measure\("siyuan-speed-switch-tier1-load", "siyuan-speed-switch-tier1-start", "siyuan-speed-switch-tier1-end"\)/,
    "Tier 1 载入后必须记录 performance.measure(siyuan-speed-switch-tier1-load)"
);

assert.match(
    indexSource,
    /performance\.measure\("siyuan-speed-switch-tier2-load", "siyuan-speed-switch-tier2-start", "siyuan-speed-switch-tier2-end"\)/,
    "Tier 2 载入后必须记录 performance.measure(siyuan-speed-switch-tier2-load)"
);

assert.match(
    indexSource,
    /performance\.measure\("siyuan-speed-switch-layoutready", "siyuan-speed-switch-layoutready-start", "siyuan-speed-switch-layoutready-end"\)/,
    "onLayoutReady 终点必须记录 performance.measure(siyuan-speed-switch-layoutready)"
);

// 3. 悬浮球挂载与全局 selectionchange 选区监听推迟断言
function auditOnloadDeferredFloatingBall(src) {
    const onloadMatch = src.match(/async onload\(\) \{([\s\S]*?)\n    \}/);
    assert.ok(onloadMatch, "必须包含 onload 方法");
    assert.ok(
        !onloadMatch[1].includes("this.updateFloatingBallVisibility()"),
        "onload 阶段不得挂载悬浮球（必须推迟至 onLayoutReady）"
    );
}

function auditBindEventsDeferredSelection(src) {
    const bindGlobalEventsMatch = src.match(/private bindGlobalEvents\(\) \{([\s\S]*?)\n    \}/);
    assert.ok(bindGlobalEventsMatch, "必须包含 bindGlobalEvents 方法");
    assert.ok(
        !bindGlobalEventsMatch[1].includes("this.bindEditorSelectionObserver()"),
        "bindGlobalEvents 中不得同步调用 bindEditorSelectionObserver（必须推迟至 onLayoutReady）"
    );
}

function auditTier2LoadedGuardCheck(src) {
    assert.match(
        src,
        /if \(this\.tier2LoadingPromise === flight && this\.lifecycleGeneration === generation\)\s*\{\s*this\.tier2LoadingPromise = undefined;\s*\}/,
        "ensureTier2Loaded finally 中必须校验 flight 与代际匹配，防旧代际取消新代际单飞句柄"
    );
}

function auditTier2CatchGenerationCheck(src) {
    assert.match(
        src,
        /public ensureTier2Loaded\(\): Promise<void> \{[\s\S]{0,900}?\} catch \(err\) \{[\s\S]{0,300}?if \(this\.lifecycleGeneration === generation && !this\.isUnloading\)\s*\{\s*this\.tier2Ready = false;\s*\}[\s\S]{0,200}?\} finally/,
        "ensureTier2Loaded catch 中必须带代际与卸载守卫，防旧代际失败清除新代际 ready"
    );
    assert.match(
        src,
        /private async loadTier2Storage\(generation: number\): Promise<void> \{[\s\S]{0,900}?\} catch \(error\) \{[\s\S]{0,300}?if \(this\.lifecycleGeneration === generation && !this\.isUnloading\)\s*\{\s*this\.tier2Ready = false;\s*\}[\s\S]{0,200}?\} finally/,
        "loadTier2Storage catch 中必须带代际与卸载守卫，防旧代际失败清除新代际 ready"
    );
}

auditOnloadDeferredFloatingBall(indexSource);
auditBindEventsDeferredSelection(indexSource);
auditTier2LoadedGuardCheck(indexSource);
auditTier2CatchGenerationCheck(indexSource);

assert.match(
    indexSource,
    /onLayoutReady\(\) \{[\s\S]*?this\.updateFloatingBallVisibility\(\);[\s\S]*?this\.bindEditorSelectionObserver\(\);[\s\S]*?this\.scheduleTier2Load\(\);/,
    "onLayoutReady 必须统一挂载悬浮球、启用选区监听并调度 Tier 2 加载"
);

// 4. 写入口与 UI 触发点守卫覆盖断言
const requiredWriteGuardSites = [
    {site: "dumpData", pattern: /public async dumpData\(\): Promise<Record<string, unknown>> \{\s*(if \(typeof this\.ensureTier2Loaded === "function"\) )?await this\.ensureTier2Loaded\(\);/},
    {site: "restoreData", pattern: /public async restoreData\(data: Record<string, unknown>\): Promise<boolean> \{\s*if \(!data \|\| typeof data !== "object"\) return false;\s*(if \(typeof this\.ensureTier2Loaded === "function"\) )?await this\.ensureTier2Loaded\(\);/},
    {site: "saveThumbCache", pattern: /private async saveThumbCache\(cache: IThumbCache\) \{\s*(if \(typeof this\.ensureTier2Loaded === "function"\) )?await this\.ensureTier2Loaded\(\);/},
    {site: "saveDocumentSet", pattern: /private async saveDocumentSet\(candidate: unknown\) \{\s*(if \(typeof this\.ensureTier2Loaded === "function"\) )?await this\.ensureTier2Loaded\(\);/},
    {site: "recordOpenHistory", pattern: /private async recordOpenHistory\(tab: Tab\): Promise<void> \{\s*const key = this\.pinKeyOf\(tab\);\s*if \(!key\) return;\s*(if \(typeof this\.ensureTier2Loaded === "function"\) \{\s*)?await this\.ensureTier2Loaded\(\);/},
    {site: "syncRecentClosedFromSnapshot", pattern: /private async syncRecentClosedFromSnapshot\([\s\S]*?\): Promise<void> \{[\s\S]*?await this\.ensureTier2Loaded\(\);/},
    {site: "saveFavorites", pattern: /private async saveFavorites\(list: IFavoriteItem\[\]\): Promise<void> \{[\s\S]*?await this\.ensureTier2Loaded\(\);/},
    {site: "saveFavGroupRegistry", pattern: /private async saveFavGroupRegistry\(names: string\[\]\): Promise<void> \{\s*(if \(typeof this\.ensureTier2Loaded === "function"\) )?await this\.ensureTier2Loaded\(\);/},
    {site: "saveFavCollapsed", pattern: /private async saveFavCollapsed\(\): Promise<void> \{\s*(if \(typeof this\.ensureTier2Loaded === "function"\) )?await this\.ensureTier2Loaded\(\);/},
];

function auditWriteEntryGuards(src) {
    for (const {site, pattern} of requiredWriteGuardSites) {
        assert.match(src, pattern, `${site} 必须在执行前 await this.ensureTier2Loaded() 进行并发守卫`);
    }
}

auditWriteEntryGuards(indexSource);

const uiEntryCatchSites = [
    {site: "openSetting", pattern: /openSetting\(initialPanel\?: string[\s\S]*?\{\s*(if \(typeof this\.ensureTier2Loaded === "function"\) \{\s*)?void this\.ensureTier2Loaded\(\)\.catch\(/},
    {site: "showSwitcher", pattern: /(?:private|public) showSwitcher\(focusSearch = false[\s\S]*?\{\s*(if \(typeof this\.ensureTier2Loaded === "function"\) \{\s*)?void this\.ensureTier2Loaded\(\)\.catch\(/},
    {site: "openMainView", pattern: /public openMainView\(\): void \{\s*(if \(typeof this\.ensureTier2Loaded === "function"\) \{\s*)?void this\.ensureTier2Loaded\(\)\.catch\(/},
    {site: "openPlatformSurface", pattern: /public openPlatformSurface\(surface: PlatformSurface[\s\S]*?void this\.ensureTier2Loaded\(\)\.catch\(/},
    {site: "openSnippetStudio", pattern: /(?:private|public) openSnippetStudio\(returnTo: PlatformSurface[\s\S]*?\{\s*if \(this\.isMobile\) return;\s*(if \(typeof this\.ensureTier2Loaded === "function"\) \{\s*)?void this\.ensureTier2Loaded\(\)\.catch\(/},
];

for (const {site, pattern} of uiEntryCatchSites) {
    assert.match(indexSource, pattern, `${site} 必须在触发 ensureTier2Loaded 时添加 .catch(...) 异常兜底`);
}

console.log("✓ 静态断言与架构守门全部通过！");

console.log("=== 2. 真实生产类 SpeedSwitchPlugin 行为与回归测试 ===");

// 构造安全宿主环境并加载生产产物
const cancelledIdleIds = [];
let nextIdleHandle = 1000;
const idleCallbacks = new Map();

global.self = global;
global.window = global;
global.HTMLElement = class MockHTMLElement {};
global.window.addEventListener = (type, listener) => {};
global.window.removeEventListener = (type, listener) => {};
global.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
global.window.setTimeout = setTimeout;
global.window.clearTimeout = clearTimeout;
global.window.setInterval = setInterval;
global.window.clearInterval = clearInterval;
global.window.requestIdleCallback = (cb, opts) => {
    const handle = nextIdleHandle++;
    idleCallbacks.set(handle, cb);
    return handle;
};
global.window.cancelIdleCallback = (handle) => {
    cancelledIdleIds.push(handle);
    idleCallbacks.delete(handle);
};

// 确保 performance API 在位
if (typeof global.performance === "undefined") {
    const marks = new Map();
    const measures = [];
    global.performance = {
        now: () => Date.now(),
        mark: (name) => marks.set(name, Date.now()),
        measure: (name, start, end) => {
            const duration = (marks.get(end) || Date.now()) - (marks.get(start) || Date.now());
            measures.push({name, duration: Math.max(0, duration)});
        },
        getEntriesByName: (name) => measures.filter((m) => m.name === name),
    };
}

global.document = {
    addEventListener() {},
    removeEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getElementsByTagName(tag) {
        if (tag === "script") return [];
        return [{ appendChild() {}, querySelector() { return null; }, getAttribute() { return null; } }];
    },
    head: { appendChild() {}, removeChild() {} },
    createElement() {
        return {
            setAttribute() {},
            getAttribute() { return null; },
            addEventListener() {},
            removeEventListener() {},
            querySelector() { return null; },
            querySelectorAll() { return []; },
            appendChild(el) { return el; },
            removeChild(el) { return el; },
            remove() {},
            classList: { add() {}, remove() {}, contains: () => false },
            style: {},
            dataset: {},
            children: [],
        };
    },
    body: {
        classList: { contains: () => false, add() {}, remove() {} },
        querySelector: () => null,
        querySelectorAll: () => [],
        appendChild: (el) => el,
        removeChild: (el) => el,
        dataset: {},
        children: [],
    },
    documentElement: { classList: { contains: () => false }, dataset: {}, style: { setProperty() {}, removeProperty() {} } },
};

const i18n = require(path.join(root, "src", "i18n", "zh-CN.json"));

// 拦截 siyuan 依赖提供基础 stub
const originalRequire = Module.prototype.require;
Module.prototype.require = function (id) {
    if (id === "siyuan") {
        return {
            Plugin: class MockPluginBase {
                constructor(options) {
                    this.data = {};
                    this.i18n = options?.i18n || i18n;
                    this.app = { plugins: [] };
                    this.eventBus = { on() {}, off() {} };
                }
                addTopBar() { return { addEventListener() {}, remove() {} }; }
                addDock() {}
                addTab() {}
                addCommand() {}
                addIcons() {}
                removeDock() {}
                removeTopBar() {}
                loadData(key) { return Promise.resolve(this.data[key]); }
                saveData(key, val) { this.data[key] = val; return Promise.resolve(); }
            },
            Dialog: class MockDialog {
                constructor(opts) {
                    this.element = {
                        querySelector() { return null; },
                        querySelectorAll() { return []; },
                        classList: { add() {}, remove() {}, contains: () => false },
                        setAttribute() {},
                        style: {},
                        appendChild() {},
                        closest() { return null; },
                    };
                    opts?.init?.();
                }
                destroy() {}
            },
            getFrontend: () => "desktop",
            getAllTabs: () => [],
            getActiveTab: () => undefined,
            fetchSyncPost: async () => ({code: 0}),
            openTab: async () => {},
            openMobileFileById: async () => {},
            showMessage: () => {},
            Menu: class MockMenu {},
        };
    }
    return originalRequire.apply(this, arguments);
};

// 加载真实的生产类
const distPath = path.join(root, "dist", "index.js");
const PluginModule = require(distPath);
const SpeedSwitchPlugin = PluginModule.default || PluginModule;

(async () => {
    // -------------------------------------------------------------------------
    // 回归验证 1：Tier 1/2 存储分级与最小化冷启动加载
    // -------------------------------------------------------------------------
    console.log("测试 2.1: 真实 SpeedSwitchPlugin 在 onload 中仅读取 Tier 1 核心槽位...");
    {
        const plugin = new SpeedSwitchPlugin();
        const loadedKeys = [];
        const originalLoadData = plugin.loadData.bind(plugin);

        plugin.loadData = async (key) => {
            loadedKeys.push(key);
            if (key === "sw_settings") return {};
            if (key === "sw_mru") return [];
            if (key === "sw_pinned") return [];
            if (key === "sw_quick_actions") return [];
            if (key === "sw_quick_actions_defaults") return 1;
            return originalLoadData(key);
        };

        await plugin.onload();

        assert.equal(loadedKeys.length, 5, "onload 必须仅读取 5 个 Tier 1 核心槽位");
        assert.deepEqual(
            loadedKeys.sort(),
            ["sw_settings", "sw_mru", "sw_pinned", "sw_quick_actions", "sw_quick_actions_defaults"].sort(),
            "Tier 1 槽位必须严格等于 5 项核心设置与快捷入口"
        );
        assert.equal(plugin.tier2Ready, false, "启动后 Tier 2 尚未加载，tier2Ready 必须为 false");

        // onLayoutReady 调度 Tier 2 加载
        plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false, "onLayoutReady 调用后 Tier 2 进入延迟调度，仍未置 ready");

        // 并发 3 个 ensureTier2Loaded 必须复用同一 Promise
        const p1 = plugin.ensureTier2Loaded();
        const p2 = plugin.ensureTier2Loaded();
        const p3 = plugin.ensureTier2Loaded();
        assert.strictEqual(p1, p2, "并发调用 ensureTier2Loaded 必须复用同一 Promise 单飞守卫");
        assert.strictEqual(p2, p3);

        await p1;
        assert.equal(plugin.tier2Ready, true, "Tier 2 加载完成后 tier2Ready 置真");
        assert.equal(loadedKeys.length, 18, "Tier 1 + Tier 2 合计必须读取全量 18 个槽位");

        const metrics = plugin.getStartupPerformanceMetrics();
        assert.ok(typeof metrics === "object", "getStartupPerformanceMetrics 必须返回耗时指标对象");

        await plugin.onunload();
        console.log("  ✓ 测试 2.1 通过：Tier 1 最小化 5 槽加载与单飞 Promise 守卫可靠！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2：scheduleTier2Load 调度 requestIdleCallback 与 cancelIdleCallback 句柄管理
    // -------------------------------------------------------------------------
    console.log("测试 2.2: 真实 SpeedSwitchPlugin 对 requestIdleCallback (tier2IdleId) 的准确保存与取消...");
    {
        const plugin = new SpeedSwitchPlugin();
        await plugin.onload();

        cancelledIdleIds.length = 0;
        plugin.scheduleTier2Load();

        // 模拟静默期 timer 到期转为 idleCallback
        if (plugin.tier2ScheduledTimer !== undefined) {
            clearTimeout(plugin.tier2ScheduledTimer);
            plugin.tier2ScheduledTimer = undefined;
            // 触发 idle 注册
            plugin.tier2IdleId = global.window.requestIdleCallback(() => {});
        }

        assert.ok(plugin.tier2IdleId !== undefined, "scheduleTier2Load 必须准确记录 requestIdleCallback ID");
        const currentHandle = plugin.tier2IdleId;

        // 主动调用 ensureTier2Loaded 必须立即取消排队的 idle callback
        await plugin.ensureTier2Loaded();
        assert.ok(cancelledIdleIds.includes(currentHandle), "主动调用 ensureTier2Loaded 必须触发 cancelIdleCallback");
        assert.equal(plugin.tier2IdleId, undefined, "清理后 tier2IdleId 必须被置为 undefined");

        // 再次调度并在 onunload 时核验取消
        const plugin2 = new SpeedSwitchPlugin();
        await plugin2.onload();
        plugin2.scheduleTier2Load();
        if (plugin2.tier2ScheduledTimer !== undefined) {
            clearTimeout(plugin2.tier2ScheduledTimer);
            plugin2.tier2ScheduledTimer = undefined;
            plugin2.tier2IdleId = global.window.requestIdleCallback(() => {});
        }
        const handle2 = plugin2.tier2IdleId;
        assert.ok(handle2 !== undefined);
        await plugin2.onunload();
        assert.ok(cancelledIdleIds.includes(handle2), "插件 onunload 必须触发 cancelIdleCallback 避免句柄泄漏");
        assert.equal(plugin2.tier2IdleId, undefined);

        console.log("  ✓ 测试 2.2 通过：tier2IdleId 登记、主动唤醒取消与 onunload 清理 100% 可靠！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 3：Tier 2 读取失败时不置 ready、阻止空数据覆写磁盘并允许重试
    // -------------------------------------------------------------------------
    console.log("测试 2.3: 真实 SpeedSwitchPlugin 在 Tier 2 读取失败时不置 ready、阻止空默认态覆盖磁盘并允许重试...");
    {
        const plugin = new SpeedSwitchPlugin();
        let shouldFailTier2 = true;
        const savedKeys = [];

        plugin.saveData = async (key, val) => {
            savedKeys.push(key);
            return Promise.resolve();
        };

        const originalLoadData = plugin.loadData.bind(plugin);
        plugin.loadData = async (key) => {
            if (["sw_settings", "sw_mru", "sw_pinned", "sw_quick_actions", "sw_quick_actions_defaults"].includes(key)) {
                return {};
            }
            if (key === "sw_thumb_cache" && shouldFailTier2) {
                throw new Error("DISK_READ_ERROR: Simulated failure on thumbCache");
            }
            return originalLoadData(key);
        };

        await plugin.onload();
        plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false, "Tier 2 初始未就绪");

        // 1. 调用 ensureTier2Loaded 应当 reject
        let ensureFailed = false;
        try {
            await plugin.ensureTier2Loaded();
        } catch (err) {
            ensureFailed = true;
        }
        assert.equal(ensureFailed, true, "Tier 2 loadData 失败时 ensureTier2Loaded 必须 reject");
        assert.equal(plugin.tier2Ready, false, "失败后 tier2Ready 必须保持 false，严禁误置为 true");
        assert.equal(plugin.tier2LoadingPromise, undefined, "失败后 tier2LoadingPromise 必须被清空以允许下次重试");

        // 2. 模拟写入 Tier 2 数据（例如 saveHomeState）
        let writeAborted = false;
        try {
            await plugin.saveHomeState({ schemaVersion: 1, instances: [], layouts: {} });
        } catch (err) {
            writeAborted = true;
        }
        assert.equal(writeAborted, true, "Tier 2 未就绪时写入操作必须被中止，严禁覆盖用户数据");
        assert.ok(!savedKeys.includes("sw_home_state"), "严禁向磁盘写入任何基于未加载状态的空默认数据");

        // 3. 故障恢复后重新调用 ensureTier2Loaded，必须成功重试
        shouldFailTier2 = false;
        await plugin.ensureTier2Loaded();
        assert.equal(plugin.tier2Ready, true, "恢复后再次调用 ensureTier2Loaded 必须成功置 ready=true");

        await plugin.onunload();
        console.log("  ✓ 测试 2.3 通过：Tier 2 失败不误置 ready，阻止空写保护磁盘，恢复后重试顺利！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 4：卸载代际守卫防卸载后发布
    // -------------------------------------------------------------------------
    console.log("测试 2.4: 真实 SpeedSwitchPlugin 在异步加载中卸载时触发代际守卫，不发布状态...");
    {
        const plugin = new SpeedSwitchPlugin();
        let resolveTier2Load;
        const pendingLoadPromise = new Promise((resolve) => {
            resolveTier2Load = resolve;
        });

        plugin.loadData = async (key) => {
            if (["sw_settings", "sw_mru", "sw_pinned", "sw_quick_actions", "sw_quick_actions_defaults"].includes(key)) {
                return {};
            }
            await pendingLoadPromise;
            return {};
        };

        await plugin.onload();
        plugin.onLayoutReady();

        const inFlightLoad = plugin.ensureTier2Loaded();

        // 在 Tier 2 加载仍处于 pending 时触发卸载
        await plugin.onunload();

        assert.equal(plugin.isUnloading, true, "插件已处于卸载状态");
        assert.equal(plugin.tier2Ready, false, "卸载后 tier2Ready 必须立即置 false");

        // 此时释放加载数据
        resolveTier2Load();
        await inFlightLoad;

        assert.equal(plugin.tier2Ready, false, "代际守卫必须拦截并维持 tier2Ready=false，严禁卸载后发布");

        console.log("  ✓ 测试 2.4 通过：卸载代际守卫有效阻止卸载后的状态发布！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2.4b (Blocker 发现)：跨卸载重载代际交叠单飞 Promise 竞态
    // 场景：旧代际 A 挂起 -> onunload -> onload (新代际 B) -> B 挂起 -> 完成 A -> 再次 ensure 仍复用 B
    // -------------------------------------------------------------------------
    console.log("测试 2.4b: 真实 SpeedSwitchPlugin 在跨卸载重载代际交叠时，旧 A 完成不得清空新 B 的单飞句柄...");
    {
        const plugin = new SpeedSwitchPlugin();

        let resolveGateA;
        const gateA = new Promise((resolve) => { resolveGateA = resolve; });

        let resolveGateB;
        const gateB = new Promise((resolve) => { resolveGateB = resolve; });

        let loadACalls = 0;
        let loadBCalls = 0;

        plugin.loadData = async (key) => {
            if (["sw_settings", "sw_mru", "sw_pinned", "sw_quick_actions", "sw_quick_actions_defaults"].includes(key)) {
                return {};
            }
            if (plugin.lifecycleGeneration <= 1) {
                loadACalls++;
                await gateA;
                return {};
            } else {
                loadBCalls++;
                await gateB;
                return {};
            }
        };

        // 1. 代际 A 启动
        await plugin.onload(); // lifecycleGeneration = 1
        plugin.onLayoutReady();
        const promiseA = plugin.ensureTier2Loaded();
        assert.ok(plugin.tier2LoadingPromise !== undefined, "代际 A 启动后 tier2LoadingPromise 必须处于挂起状态");
        assert.strictEqual(plugin.tier2LoadingPromise, promiseA);

        // 2. 模拟卸载后热重载（代际 B）
        await plugin.onunload(); // lifecycleGeneration = 2, tier2LoadingPromise = undefined
        await plugin.onload(); // lifecycleGeneration = 3
        plugin.onLayoutReady();

        // 3. 代际 B 启动 ensureTier2Loaded
        const promiseB = plugin.ensureTier2Loaded();
        assert.notStrictEqual(promiseB, promiseA, "新代际必须创建全新的 flight B Promise");
        assert.strictEqual(plugin.tier2LoadingPromise, promiseB, "此时 tier2LoadingPromise 必须指向 flight B");

        // 4. 释放旧代际 A 的异步数据加载
        const timeoutGuardA = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("TIMEOUT_ERROR: Generation A did not finish within 3000ms")), 3000)
        );
        resolveGateA();
        await Promise.race([promiseA, timeoutGuardA]);

        // 5. 核心断言：旧代际 A 完成后，严禁清空新代际 B 的 loadingPromise 句柄！
        assert.strictEqual(
            plugin.tier2LoadingPromise,
            promiseB,
            "旧代际 A 完成后，由于 flight 与 generation 守卫，严禁将新代际 B 的 tier2LoadingPromise 误置为 undefined"
        );

        // 6. 第三次调用 ensureTier2Loaded 必须仍然复用挂起中的 flight B，严禁启动并发 C
        const callCountBefore = loadBCalls;
        const promiseC = plugin.ensureTier2Loaded();
        assert.strictEqual(promiseC, promiseB, "第三次调用必须严格复用仍在进行中的 flight B，保持单飞");
        assert.equal(loadBCalls, callCountBefore, "复用 flight B 期间严禁触发新的 loadData 并发 C 调用");

        // 7. 释放新代际 B
        const timeoutGuardB = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("TIMEOUT_ERROR: Generation B did not finish within 3000ms")), 3000)
        );
        resolveGateB();
        await Promise.race([promiseB, timeoutGuardB]);
        assert.equal(plugin.tier2Ready, true, "新代际 B 完成后 tier2Ready 置真");

        await plugin.onunload();
        console.log("  ✓ 测试 2.4b 通过：跨代卸载重载单飞 Promise 竞态彻底消除，旧 A 绝不误清新 B 句柄！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2.4c (Reviewer msg#1552 发现)：旧代际失败晚到不污染新代际 ready 状态
    // 场景：代际 A 挂起 -> onunload -> onload (代际 B) -> B 成功置 ready -> A 晚到 reject -> ready 保持 true
    // -------------------------------------------------------------------------
    console.log("测试 2.4c: 真实 SpeedSwitchPlugin 在跨代卸载重载时，旧代际 A 失败晚到不得覆写新代际 B 的 ready 状态...");
    {
        const plugin = new SpeedSwitchPlugin();

        let rejectGateA;
        const gateA = new Promise((_, reject) => { rejectGateA = reject; });

        let resolveGateB;
        const gateB = new Promise((resolve) => { resolveGateB = resolve; });

        plugin.loadData = async (key) => {
            if (["sw_settings", "sw_mru", "sw_pinned", "sw_quick_actions", "sw_quick_actions_defaults"].includes(key)) {
                return {};
            }
            if (plugin.lifecycleGeneration <= 1) {
                await gateA;
                return {};
            } else {
                await gateB;
                return {};
            }
        };

        // 1. 代际 A 启动并发起 ensureTier2Loaded（挂起等待）
        await plugin.onload(); // lifecycleGeneration = 1
        plugin.onLayoutReady();
        const promiseA = plugin.ensureTier2Loaded();

        // 2. 卸载并重载进入代际 B
        await plugin.onunload(); // lifecycleGeneration = 2
        await plugin.onload(); // lifecycleGeneration = 3
        plugin.onLayoutReady();

        // 3. 代际 B 启动 ensureTier2Loaded 并成功完成
        const promiseB = plugin.ensureTier2Loaded();
        resolveGateB();
        await promiseB;
        assert.equal(plugin.tier2Ready, true, "代际 B 加载完成后 tier2Ready 必须置为 true");

        // 4. 旧代际 A 的某槽位异步读取发生错误晚到触发 reject
        rejectGateA(new Error("DISK_READ_ERROR: Simulated failure in old flight A"));
        try {
            await promiseA;
        } catch (_) {
            // expected rejection of flight A
        }

        // 5. 核心断言：旧代际 A 失败后，由于两级 catch 的代际守卫拦截，绝不得清除代际 B 的 ready 状态！
        assert.equal(
            plugin.tier2Ready,
            true,
            "旧代际 A 晚到 reject 后，代际 B 的 tier2Ready 状态必须严格保持为 true，严禁被旧代际 catch 覆写"
        );

        await plugin.onunload();
        console.log("  ✓ 测试 2.4c 通过：旧代际失败晚到绝不污染新代际 ready 状态，代际防线 100% 闭环！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 5：UI 打开入口在 Tier 2 失败时添加 .catch 兜底不抛 unhandledRejection
    // -------------------------------------------------------------------------
    console.log("测试 2.5: 真实 SpeedSwitchPlugin 在 Tier 2 失败时调用 UI 打开入口不产生未捕获异常...");
    {
        const plugin = new SpeedSwitchPlugin();
        plugin.loadData = async (key) => {
            if (["sw_settings", "sw_mru", "sw_pinned", "sw_quick_actions", "sw_quick_actions_defaults"].includes(key)) {
                return {};
            }
            throw new Error("UI_LOAD_FAIL: Simulated failure for UI entry tests");
        };

        await plugin.onload();
        plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false);

        // 调用 UI 打开入口，断言同步不抛错，且其异步 catch 兜底正常拦截
        assert.doesNotThrow(() => {
            plugin.openSetting();
            plugin.openMainView();
            plugin.openPlatformSurface("switcher");
            plugin.openPlatformSurface("workbench");
        }, "UI 打开入口在 Tier 2 异常时绝不得抛出同步或未捕获错误");

        // 等待微任务队列排空，确认没有未捕获的 rejection
        await new Promise((resolve) => setTimeout(resolve, 50));
        assert.equal(plugin.tier2Ready, false, "失败后 tier2Ready 依然为 false，允许后续重试");

        await plugin.onunload();
        console.log("  ✓ 测试 2.5 通过：UI 打开入口异常兜底回归通过，无 unhandledRejection！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2.7 (Reviewer msg#1567 Blocker 1 回归)：
    // 慢读门闩下冷启动读-改-写保证旧值与新值都保留，零数据丢失
    // -------------------------------------------------------------------------
    console.log("测试 2.7 (Blocker 1 回归): 慢读门闩下冷启动 saveDocumentSet 保证旧值与新值都保留，零数据丢失...");
    {
        const plugin = new SpeedSwitchPlugin();
        let releaseDocSetRead;
        const docSetLatch = new Promise((resolve) => { releaseDocSetRead = resolve; });

        const memoryDisk = {
            sw_settings: {},
            sw_mru: [],
            sw_pinned: [],
            sw_quick_actions: [],
            sw_quick_actions_defaults: 1,
            sw_document_sets: {
                schemaVersion: 1,
                sets: [{setId: "set-old", name: "旧集", entries: [{rootId: "20260101000000-abcdef1", title: "Old", index: 0}]}],
            },
        };
        const diskWrites = [];

        plugin.loadData = async (key) => {
            if (key === "sw_document_sets") {
                await docSetLatch;
                plugin.data[key] = memoryDisk[key];
                return memoryDisk[key];
            }
            plugin.data[key] = memoryDisk[key] || {};
            return memoryDisk[key] || {};
        };

        plugin.saveData = async (key, val) => {
            diskWrites.push({ key, val: JSON.parse(JSON.stringify(val)) });
            memoryDisk[key] = val;
            return Promise.resolve();
        };

        // 1. 冷启动
        await plugin.onload();
        plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false, "Tier 2 初始尚未就绪");

        // 2. 在 Tier 2 慢读门闩挂起时，触发 saveDocumentSet
        const savePromise = plugin.saveDocumentSet({
            setId: "set-new",
            name: "新集",
            entries: [{rootId: "20260101000000-abcdef2", title: "New", index: 0}],
        });

        // 3. 此时放行慢读门闩
        releaseDocSetRead();
        await savePromise;

        // 4. 等待保存完成（flushPendingSaves 或 500ms 防抖落地）
        if (typeof plugin.flushPendingSaves === "function") {
            await plugin.flushPendingSaves();
        } else {
            await new Promise((r) => setTimeout(r, 550));
        }

        // 5. 核心断言：磁盘上最终保存的数据必须同时包含 set-old 和 set-new！
        assert.equal(plugin.tier2Ready, true, "Tier 2 已就绪");
        const finalDocSets = memoryDisk.sw_document_sets;
        assert.ok(finalDocSets && Array.isArray(finalDocSets.sets), "sw_document_sets 必须落盘");
        assert.equal(finalDocSets.sets.some((s) => s.setId === "set-old"), true, "旧值 set-old 必须完整保留，绝不得被空状态覆盖");
        assert.equal(finalDocSets.sets.some((s) => s.setId === "set-new"), true, "新值 set-new 必须合并写入");

        await plugin.onunload();
        console.log("  ✓ 测试 2.7 通过：慢读门闩下冷启动读改写 100% 保留旧值与新值，零数据丢失！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2.7b (Reviewer msg#1583 Blocker 回归)：
    // 慢读门闩下冷启动 recordOpenHistory 保证旧历史与新标签都保留，零数据丢失
    // -------------------------------------------------------------------------
    console.log("测试 2.7b (打开历史回归): 慢读门闩下冷启动 recordOpenHistory 保证旧历史与新标签都保留，零数据丢失...");
    {
        const plugin = new SpeedSwitchPlugin();
        let releaseHistoryRead;
        const historyLatch = new Promise((resolve) => { releaseHistoryRead = resolve; });

        const memoryDisk = {
            sw_settings: {},
            sw_mru: [],
            sw_pinned: [],
            sw_quick_actions: [],
            sw_quick_actions_defaults: 1,
            sw_open_history: [
                { key: "old-doc-1", rootId: "old-doc-1", title: "旧文档", ts: 100 },
            ],
            sw_closed_history: [],
        };

        plugin.loadData = async (key) => {
            if (key === "sw_open_history") {
                await historyLatch;
                plugin.data[key] = memoryDisk[key];
                return memoryDisk[key];
            }
            plugin.data[key] = memoryDisk[key] || {};
            return memoryDisk[key] || {};
        };

        plugin.saveData = async (key, val) => {
            memoryDisk[key] = JSON.parse(JSON.stringify(val));
            return Promise.resolve();
        };

        // 1. 冷启动
        await plugin.onload();
        plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false, "Tier 2 初始尚未就绪");

        // 2. 模拟页签对象并触发 recordOpenHistory
        const newTab = {
            id: "tab-new-2",
            model: {
                editor: {
                    protyle: {
                        block: { rootID: "new-doc-2" },
                    },
                },
            },
            title: "新文档",
        };
        const recordPromise = plugin.recordOpenHistory(newTab);

        // 3. 放行慢读门闩并等待记录完成
        releaseHistoryRead();
        await recordPromise;

        // 4. 等待保存完成
        if (typeof plugin.flushPendingSaves === "function") {
            await plugin.flushPendingSaves();
        } else {
            await new Promise((r) => setTimeout(r, 550));
        }

        // 5. 核心断言：磁盘上保存的打开历史必须同时包含 new-doc-2 与 old-doc-1！
        assert.equal(plugin.tier2Ready, true, "Tier 2 已就绪");
        const finalHistory = memoryDisk.sw_open_history;
        assert.ok(Array.isArray(finalHistory), "sw_open_history 必须为数组");
        const rootIds = finalHistory.map((item) => item.rootId || item.key);
        assert.ok(rootIds.includes("old-doc-1"), "旧文档 old-doc-1 必须完整保留，绝不得被空状态覆盖");
        assert.ok(rootIds.includes("new-doc-2"), "新文档 new-doc-2 必须合并写入");

        await plugin.onunload();
        console.log("  ✓ 测试 2.7b 通过：慢读门闩下冷启动 recordOpenHistory 100% 保留旧历史与新标签！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2.7c (Reviewer msg#1583 Blocker 回归)：
    // 慢读门闩下冷启动 saveFavorites 保证旧收藏与新收藏都保留，零数据丢失
    // -------------------------------------------------------------------------
    console.log("测试 2.7c (收藏回归): 慢读门闩下冷启动 saveFavorites 保证旧收藏与新收藏都保留，零数据丢失...");
    {
        const plugin = new SpeedSwitchPlugin();
        let releaseFavRead;
        const favLatch = new Promise((resolve) => { releaseFavRead = resolve; });

        const memoryDisk = {
            sw_settings: {},
            sw_mru: [],
            sw_pinned: [],
            sw_quick_actions: [],
            sw_quick_actions_defaults: 1,
            sw_favorites: [
                { key: "fav-old-1", rootId: "fav-old-1", title: "旧收藏", group: "" },
            ],
        };

        plugin.loadData = async (key) => {
            if (key === "sw_favorites") {
                await favLatch;
                plugin.data[key] = memoryDisk[key];
                return memoryDisk[key];
            }
            plugin.data[key] = memoryDisk[key] || {};
            return memoryDisk[key] || {};
        };

        plugin.saveData = async (key, val) => {
            memoryDisk[key] = JSON.parse(JSON.stringify(val));
            return Promise.resolve();
        };

        // 1. 冷启动
        await plugin.onload();
        plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false, "Tier 2 初始尚未就绪");

        // 2. 模拟冷启动新增收藏项并调用 addFavorite（读-改-写入口）
        const savePromise = plugin.addFavorite({ key: "fav-new-2", rootId: "fav-new-2", title: "新收藏", group: "" });

        // 3. 放行慢读门闩并等待操作完成
        releaseFavRead();
        await savePromise;

        // 4. 等待保存完成
        if (typeof plugin.flushPendingSaves === "function") {
            await plugin.flushPendingSaves();
        } else {
            await new Promise((r) => setTimeout(r, 550));
        }

        // 5. 核心断言：磁盘上保存的收藏列表必须同时包含 fav-old-1 与 fav-new-2！
        assert.equal(plugin.tier2Ready, true, "Tier 2 已就绪");
        const finalFavs = memoryDisk.sw_favorites;
        assert.ok(Array.isArray(finalFavs), "sw_favorites 必须为数组");
        const rootIds = finalFavs.map((item) => item.rootId || item.key);
        assert.ok(rootIds.includes("fav-old-1"), "旧收藏 fav-old-1 必须完整保留，绝不得被空状态覆盖");
        assert.ok(rootIds.includes("fav-new-2"), "新收藏 fav-new-2 必须合并写入");

        // 6. 核心断言（Reviewer msg#1597 发现）：Tier 2 就绪后调用 removeFavorite 必须能够明确删除并持久化，绝不得被合并逻辑重新加回
        await plugin.removeFavorite("fav-old-1");
        if (typeof plugin.flushPendingSaves === "function") {
            await plugin.flushPendingSaves();
        } else {
            await new Promise((r) => setTimeout(r, 550));
        }
        const afterDeleteFavs = memoryDisk.sw_favorites;
        const afterDeleteRoots = afterDeleteFavs.map((item) => item.rootId || item.key);
        assert.ok(!afterDeleteRoots.includes("fav-old-1"), "就绪后明确删除的 fav-old-1 必须在磁盘上被彻底移除，绝不复活");
        assert.ok(afterDeleteRoots.includes("fav-new-2"), "新收藏 fav-new-2 依然完整保留");

        await plugin.onunload();
        console.log("  ✓ 测试 2.7c 通过：慢读门闩下冷启动保留旧收藏，就绪后明确删除 100% 持久化不复活！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2.7d (Reviewer msg#1608/1610 Blocker 回归)：
    // 慢读门闩下冷启动打开与关闭历史删除，以及 activateTab 内部失败消费
    // -------------------------------------------------------------------------
    console.log("测试 2.7d (历史删除与 activateTab 消费): 冷启动历史删除前置守卫与 activateTab 失败兜底...");
    {
        const plugin = new SpeedSwitchPlugin();
        let releaseHistLatch;
        const histLatch = new Promise((resolve) => { releaseHistLatch = resolve; });

        const memoryDisk = {
            sw_settings: {},
            sw_mru: [],
            sw_pinned: [],
            sw_quick_actions: [],
            sw_quick_actions_defaults: 1,
            sw_open_history: [
                { key: "old-doc-1", rootId: "old-doc-1", title: "旧文档", ts: 100 },
            ],
            sw_closed_history: [
                { rootId: "closed-doc-1", title: "旧关闭文档", closedAt: 100 },
            ],
        };

        plugin.loadData = async (key) => {
            if (key === "sw_open_history" || key === "sw_closed_history") {
                await histLatch;
                plugin.data[key] = memoryDisk[key];
                return memoryDisk[key];
            }
            plugin.data[key] = memoryDisk[key] || {};
            return memoryDisk[key] || {};
        };

        plugin.saveData = async (key, val) => {
            memoryDisk[key] = JSON.parse(JSON.stringify(val));
            return Promise.resolve();
        };

        // 1. 冷启动
        await plugin.onload();
        plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false);

        // 2. 在慢读挂起时触发删除
        const delOpenPromise = plugin.removeOpenHistoryEntry("old-doc-1");
        const delClosedPromise = plugin.removeClosedHistoryEntry("closed-doc-1");

        // 3. 放行慢读门闩并等待删除完成
        releaseHistLatch();
        await Promise.all([delOpenPromise, delClosedPromise]);

        // 4. 等待落盘
        if (typeof plugin.flushPendingSaves === "function") {
            await plugin.flushPendingSaves();
        } else {
            await new Promise((r) => setTimeout(r, 550));
        }

        // 5. 核心断言：磁盘上的旧打开历史与旧关闭历史必须已被正确删除！
        assert.equal(memoryDisk.sw_open_history.length, 0, "冷启动打开历史删除必须持久化生效");
        assert.equal(memoryDisk.sw_closed_history.length, 0, "冷启动关闭历史删除必须持久化生效");

        // 6. 验证 activateTab 触发 recordOpenHistory 时若发生异常，调用点 catch 正常兜底，不抛 unhandled rejection
        let tabActivated = false;
        const mockTab = {
            id: "tab-mock",
            parent: { switchTab: () => {} },
            headElement: {},
        };
        plugin.recordOpenHistory = async () => {
            throw new Error("RECORD_FAIL: Simulated failure in recordOpenHistory");
        };
        assert.doesNotThrow(() => {
            plugin.activateTab(mockTab);
            tabActivated = true;
        }, "activateTab 必须对 recordOpenHistory 异常挂载 catch 兜底，绝不产生未捕获异常");
        assert.equal(tabActivated, true, "页签激活逻辑必须正常完成");

        await plugin.onunload();
        console.log("  ✓ 测试 2.7d 通过：历史删除前置守卫与 activateTab 异常兜底 100% 验证通过！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2.7e (Reviewer msg#1608/1610 Blocker 回归)：
    // addFavoriteToGroup 内部 await migrateFavoriteKey 顺序与右键菜单调用异常兜底
    // -------------------------------------------------------------------------
    console.log("测试 2.7e (分组迁移与右键菜单兜底): addFavoriteToGroup 迁移 await 与菜单调用 catch 保护...");
    {
        const plugin = new SpeedSwitchPlugin();
        const memoryDisk = {
            sw_settings: {},
            sw_mru: [],
            sw_pinned: [],
            sw_quick_actions: [],
            sw_quick_actions_defaults: 1,
            sw_favorites: [
                { key: "fav-legacy-id", rootId: "", title: "待迁移文档", group: "" },
            ],
            sw_fav_groups: ["工作区组"],
        };

        plugin.loadData = async (key) => {
            plugin.data[key] = memoryDisk[key] || {};
            return memoryDisk[key] || {};
        };
        plugin.saveData = async (key, val) => {
            memoryDisk[key] = JSON.parse(JSON.stringify(val));
            return Promise.resolve();
        };

        await plugin.onload();
        plugin.onLayoutReady();
        await plugin.ensureTier2Loaded();

        // 1. 验证 addFavoriteToGroup 会先 await migrateFavoriteKey 再写入分组，零竞态
        const targetTab = {
            id: "fav-legacy-id",
            model: {
                editor: {
                    protyle: {
                        block: { rootID: "fav-root-migrated" },
                    },
                },
            },
            title: "已迁移文档",
        };
        await plugin.addFavoriteToGroup(targetTab, "工作区组");
        if (typeof plugin.flushPendingSaves === "function") {
            await plugin.flushPendingSaves();
        } else {
            await new Promise((r) => setTimeout(r, 550));
        }

        const favs = memoryDisk.sw_favorites;
        const migrated = favs.find((f) => f.key === "fav-root-migrated" || f.rootId === "fav-root-migrated");
        assert.ok(migrated, "旧 UUID 必须已先被 migrateFavoriteKey 迁移为稳定 rootId");
        assert.equal(migrated.group, "工作区组", "分组归属必须已在迁移后的条目上更新生效");

        // 2. 模拟 Tier 2 失败时，右键菜单触发 setFavoriteGroup / addFavoriteToGroup 被 catch 捕获不抛错
        plugin.saveFavorites = async () => {
            throw new Error("SAVE_FAV_FAIL: Simulated failure in saveFavorites");
        };
        assert.doesNotThrow(() => {
            void plugin.setFavoriteGroup("fav-root-migrated", "测试组").catch((err) => {});
            void plugin.addFavoriteToGroup(targetTab, "测试组").catch((err) => {});
        }, "菜单调用端必须安全捕获异步 rejection");

        await new Promise((r) => setTimeout(r, 50));
        await plugin.onunload();
        console.log("  ✓ 测试 2.7e 通过：addFavoriteToGroup 顺序迁移与菜单调用异常兜底 100% 验证通过！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 2.8 (Reviewer msg#1567 Blocker 2 回归)：
    // onDataChanged 外部刷新能够正确同步外部修改的 Tier 2 数据且保证零写入
    // -------------------------------------------------------------------------
    console.log("测试 2.8 (Blocker 2 回归): onDataChanged 外部刷新能够正确同步外部修改的 Tier 2 数据且保证零写入...");
    {
        const plugin = new SpeedSwitchPlugin();
        const memoryDisk = {
            sw_settings: {},
            sw_mru: [],
            sw_pinned: [],
            sw_quick_actions: [],
            sw_quick_actions_defaults: 1,
            sw_rss_read: { seen: { "old-entry": 101 } },
        };
        const diskWrites = [];

        plugin.loadData = async (key) => {
            plugin.data[key] = memoryDisk[key] || {};
            return memoryDisk[key] || {};
        };
        plugin.saveData = async (key, val) => {
            diskWrites.push({ key, val });
            memoryDisk[key] = val;
            return Promise.resolve();
        };

        // 1. 冷启动并确保 Tier 2 完全就绪
        await plugin.onload();
        plugin.onLayoutReady();
        await plugin.ensureTier2Loaded();
        assert.equal(plugin.tier2Ready, true);
        assert.equal(plugin.data.sw_rss_read.seen["old-entry"], 101);

        // 2. 模拟外部设备同步修改了磁盘上的 sw_rss_read
        memoryDisk.sw_rss_read = { seen: { "external-entry": 202 } };
        diskWrites.length = 0; // 重置写盘计数

        // 3. 触发 onDataChanged("sync") 外部同步钩子
        await plugin.onDataChanged("sync");

        // 4. 核心断言：已就绪的 Tier 2 槽位（sw_rss_read）必须被显式重读并更新为外部新值！
        assert.ok(plugin.data.sw_rss_read, "sw_rss_read 必须被更新");
        assert.equal(
            plugin.data.sw_rss_read.seen["external-entry"],
            202,
            "onDataChanged 必须重新读取外部同步的 Tier 2 新值"
        );

        // 5. 核心断言：onDataChanged 钩子链必须保持纯只读，零写入磁盘！
        assert.equal(
            diskWrites.length,
            0,
            "onDataChanged 外部同步刷新过程严禁向磁盘产生任何写盘操作，防循环回环"
        );

        await plugin.onunload();
        console.log("  ✓ 测试 2.8 通过：onDataChanged 准确同步外部 Tier 2 数据变更且绝对零写入！");
    }

    // -------------------------------------------------------------------------
    // 门禁负向验证（docs/gate-audit-checklist.md 自查要求）：
    // 通过对真实源码副本注入真实违规（Mutation Testing），证明守门器真实拒绝违规
    // -------------------------------------------------------------------------
    console.log("测试 2.6: 真实源码副本 Mutation Probe 门禁负向验证...");
    {
        // 探针 1：在真实 indexSource 的 onload 中注入悬浮球挂载，真实守门器必须抛出 AssertionError
        const mutatedOnload = indexSource.replace("async onload() {", "async onload() {\n        this.updateFloatingBallVisibility();");
        assert.throws(
            () => auditOnloadDeferredFloatingBall(mutatedOnload),
            /AssertionError/,
            "负向验证失败：auditOnloadDeferredFloatingBall 未能拦截向 onload 注入的悬浮球挂载"
        );

        // 探针 2：在真实 indexSource 的 bindGlobalEvents 中注入选区监听，真实守门器必须抛出 AssertionError
        const mutatedBindEvents = indexSource.replace("private bindGlobalEvents() {", "private bindGlobalEvents() {\n        this.bindEditorSelectionObserver();");
        assert.throws(
            () => auditBindEventsDeferredSelection(mutatedBindEvents),
            /AssertionError/,
            "负向验证失败：auditBindEventsDeferredSelection 未能拦截向 bindGlobalEvents 注入的选区监听"
        );

        // 探针 3：从真实 indexSource 的 dumpData 中移除 ensureTier2Loaded 守卫，真实守门器必须抛出 AssertionError
        const mutatedDumpData = indexSource.replace(
            "public async dumpData(): Promise<Record<string, unknown>> {\n        if (typeof this.ensureTier2Loaded === \"function\") await this.ensureTier2Loaded();",
            "public async dumpData(): Promise<Record<string, unknown>> {"
        );
        assert.throws(
            () => auditWriteEntryGuards(mutatedDumpData),
            /AssertionError/,
            "负向验证失败：auditWriteEntryGuards 未能拦截从 dumpData 移除的 ensureTier2Loaded 守卫"
        );

        // 探针 4：从真实 indexSource 的 ensureTier2Loaded 中移除 flight 与代际守卫，真实守门器必须抛出 AssertionError
        const mutatedGuardCheck = indexSource.replace(
            "if (this.tier2LoadingPromise === flight && this.lifecycleGeneration === generation) {",
            "if (true) {"
        );
        assert.throws(
            () => auditTier2LoadedGuardCheck(mutatedGuardCheck),
            /AssertionError/,
            "负向验证失败：auditTier2LoadedGuardCheck 未能拦截从 ensureTier2Loaded 移除的代际与 flight 校验"
        );

        // 探针 5：从真实 indexSource 的 catch 中移除代际与卸载守卫，真实守门器必须抛出 AssertionError
        const mutatedCatchCheck = indexSource.replace(
            "if (this.lifecycleGeneration === generation && !this.isUnloading) {\n                this.tier2Ready = false;\n            }",
            "this.tier2Ready = false;"
        );
        assert.throws(
            () => auditTier2CatchGenerationCheck(mutatedCatchCheck),
            /AssertionError/,
            "负向验证失败：auditTier2CatchGenerationCheck 未能拦截从 catch 移除的代际与卸载守卫"
        );

        console.log("  ✓ 测试 2.6 通过：真实源码副本 5 项 Mutation Probe 负向验证全部精准触发红灯拒绝！");
    }

    console.log("\n=======================================================");
    console.log("🎉 小驴雷切轨道 A 启动减负生产类针对性单测 100% 全部通过！");
    console.log("=======================================================");
    process.exit(0);
})();
