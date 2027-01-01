const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'src');

// v0.17 契约层模块:独立存在、独立测试,但尚未决定接入生产 bundle。
// 任何模块进入本清单的生产闭包都必须先通过包体预算决策(D-216)。
// 归档硬上限已于 2026-09-15 由 320 KiB 上调至经审核的 512 KiB(D-353),
// 余量约 225 KiB,因此预算不再是"无声涌入"式的风险,但仍须逐次评审。
const UNWIRED_CONTRACT_MODULES = [
    'agent-workspace-capability-definitions',
    'agent-workspace-probe',
    // Wave 2 (方案 A): 彻底剔除工作台与小组件商店，绝不允许任何工作台/商店模块回潜入生产图。
    'second-panel-ui',
    'home-store-ui',
    'home-config-form',
    'home-model',
    'home-view',
    'home-controller',
    'home-panel',
    'home-runtime',
    'home-adapters',
    'home-layout-history',
    'home-source-model',
    'home-store-model',
    'widget-catalog',
    'home-external-adapters',
    'kernel-widget-model',
    'life-widget-model',
    'life-widget-network',
    'external-widget-model',
    'document-widget-model',
    'checkin-bridge-model',
    'av-board-model',
    'flashcard-review-model',
    'workbench-host',
    'workbench-adapters',
    'workbench-service',
    'workbench-surface',
];

const WIRED_SANITY_MODULES = [
    'agent-capabilities',
    'agent-document-context',
    'agent-workspace-diagnostics',
    'agent-workspace-runtime',
    'agent-workspace-actions',
    'settings-sections',
    'floating-ball-model',
    'floating-ball-ui',
    'doc-search-state',
    'doc-search-ui',
    'path-filter-model',
    'search-model',
    'storage-migration',
    'document-sets-host',
    'mobile-snippet-toggles',
    'floating-ball-actions',
    'floating-ball-panel',
    'platform-surface-model',
    'platform-dom',
    'selection-context-model',
];

function resolveModule(fromFile, spec) {
    const resolvedPath = path.resolve(path.dirname(fromFile), spec);
    for (const ext of ['', '.ts', '.js', '/index.ts', '/index.js']) {
        const candidate = resolvedPath + ext;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return path.relative(srcDir, candidate).replace(/\\/g, '/');
        }
    }
    return null;
}

function collectProductionGraph() {
    const seen = new Set();
    const queue = ['index.ts'];
    while (queue.length) {
        const module = queue.shift();
        if (seen.has(module)) continue;
        seen.add(module);
        const file = path.join(srcDir, module);
        if (!fs.existsSync(file)) continue;
        const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
        const pattern = /(?:require\(|from\s+|import\(\s*(?:\/\*[\s\S]*?\*\/\s*)?)["'](\.\.?\/[^"']+)["']/g;
        let match;
        while ((match = pattern.exec(source))) {
            const resolved = resolveModule(file, match[1]);
            if (resolved && !seen.has(resolved)) queue.push(resolved);
        }
    }
    return seen;
}

// The traversal stores resolved filenames, so keys carry their extension
// (e.g. "agent-workspace-runtime.js"). Both gates must resolve names the same
// way: an earlier version checked only the bare name and `${name}.ts` here
// while the sanity gate below also checked `${name}.js`, so every plain-`.js`
// contract module could enter the production graph undetected -- agent-document-
// context was in the graph while still listed as unwired and the leak assertion
// still reported nothing (see D-354).
function inGraph(graph, name) {
    for (const item of graph) {
        const base = path.basename(item, path.extname(item));
        if (base === name || item === name || item === `${name}.js` || item === `${name}.ts`) return true;
    }
    return false;
}

test('unwired agent contract modules stay out of the production import graph', () => {
    const graph = collectProductionGraph();
    const leaked = UNWIRED_CONTRACT_MODULES.filter((module) => inGraph(graph, module));
    assert.deepEqual(leaked, [],
        `contract modules reached the production graph without a bundle-budget decision: ${leaked.join(', ')}`);
});

test('production graph traversal reaches every wired runtime module', () => {
    const graph = collectProductionGraph();
    const missing = WIRED_SANITY_MODULES.filter((module) => !inGraph(graph, module));
    assert.deepEqual(missing, [],
        `traversal failed to reach wired modules (traversal regression): ${missing.join(', ')}`);
});

test('production graph size stays within the audited budget envelope', (t) => {
    const graph = collectProductionGraph();
    // 2026-09-16 T-6260（D-386 第二步）：storage-migration 演练快照入图，闭包 41→42。
    // 2026-09-17 T-6291（P1-1a）：mobile-switcher-ui 入图，闭包 44→45。
    // 2026-09-17 T-6294（P1-1b）：second-panel-ui 入图，闭包 45→46。
    // 2026-09-17 T-6298（ADR 0057）：checkin-bridge-model 入图，闭包 46→48。
    // 2026-09-18 T-6303：rss-model 入图（RSS/Atom 订阅组件），闭包 48→49。
    // 2026-09-18 T-6308：air-quality-model 入图（空气质量组件），闭包 49→50。
    // 2026-09-18 T-6321~6328：kernel-widget-model 入图（内核数据组件群投影），闭包 50→51。
    // 2026-09-18 T-6376~6383：document-widget-model 入图（收藏/文档集/指定文档纯投影），闭包 51→52。
    // 2026-09-20 T-6680（ADR 0063 宿主路线）：执行链六模块入图（plan/actions/registry/
    // host-actions/write-actions/document-set-actions，propose+execute 双能力），闭包 52→58。
    // T-6757/B0：floating-ball-ui 接入 index.ts，闭包 58→59；模型已由
    // settings-model 的版本化配置入口进入同一闭包。
    // T-6759/B2：floating-ball-actions 与 floating-ball-panel 接入 index.ts，闭包 59→61。
    // T-6760/B3：floating-ball-settings-model 接入设置页，闭包 61→62。
    // T-6764/B7：有界 floating-ball-layout 几何入图，实测 63；审计上限 64，见 ADR 0068。
    // T-6814（R5-A）：related-content-model 只读关联投影入图，实测 65；上限按
    // ADR 0076 口径随实测增量校准 64→66（数量类门禁仅作观测护栏，不阻挡合理功能）。
    // T-6869（P1-c，ADR 0079）：platform-surface-model 平台路由上下文纯模型入图，
    // 实测 67；上限按同口径校准 66→67（先例 T-6814），包体余量另行复核。
    // T-6871（RZ-1，ADR 0079）：platform-dom 平台原语 DOM 助手（徽标/kbd/分段/胶囊）
    // 入图，实测 68；上限按同口径校准 67→68，包体余量另行复核。
    // T-6950（2026-09-27 计划阶段 A）：doc-preview-find 预览内查找纯模块（DOM 安全
    // 命中标记/循环/滚动钳制）入图，实测 69；上限按同口径校准 68→69（先例 T-6814/
    // T-6869/T-6871），包体已同批复核（ADR 0089：压缩条目线 288→320 KiB）。
    // T-6951（2026-09-27 计划阶段 A）：settings-search-model 设置全局搜索索引纯模块
    // 入图，实测 70；上限按同口径校准 69→70，zip 余量 ~10 KiB 在案。
    // T-6953（2026-09-27 计划阶段 B）：home-layout-history 布局撤销/重做纯模块入图，
    // 实测 71；上限按同口径校准 70→71，zip 余量在案（成批后复核整包线）。
    // T-6967 S2（2026-09-29 第二批）：external-widget-model 入图——15 分钟心跳族清单
    // 上收为唯一登记处，second-panel-ui 与 home-store-ui 同源消费，实测 72；上限按
    // 同口径校准 71→72（先例 T-6814/T-6950），zip 余量随本批复核（见 release-readiness 快照）。
    // T-7025：snippet-recycle 经 storage-migration（主图）入图，实测 73；上限校准 72→73
    // （ADR 0100 数据层，记账于 dev-plan 审计批六）；T-6972 继续复用该已审计闭包。
    // T-7128：settings-control-dom 作为可复用的控件语义模块进入生产闭包，实测 74；
    // 上限按同口径校准 73→74，包体预算另由 release-readiness 快照审查（ADR 0148）。
    // T-7233：notebook-load-ui 将失败/空列表/重试回执从配置表单抽出，实测 75；
    // 上限按同口径校准 74→75，包体预算仍由 release-readiness 快照独立审查（ADR 0160）。
    // T-7260：request-service 收拢共享 deadline/去重/latest-wins，实测 76；
    // 上限随 ADR 0188 校准 75→76。
    // 2026-10-18 执行链复核：补齐实际缺失的 agent-workspace-actions 生产接线，
    // 使单目标 ids 经过归一化再进入 host handler；实测 77，上限按实际增量 76→77。
    // T-7334：path-acronym-model 路径首字母缩写纯模型入图（经 search-model 复用），
    // 实测 78；上限按同口径校准 77→78（先例 T-6814/T-6950/T-7260），包体预算由
    // release-readiness 快照独立审查。
    // T-7335：action-palette-model 次级动作画板模型入图（经 search-model 统一导出），
    // 实测 79；上限按同口径校准 78→79，包体预算由 release-readiness 快照独立审查。
    // T-7336：av-board-model 属性视图轻量只读看板模型入图（经 kernel-widget-model 复用），
    // 实测 80；上限按同口径校准 79→80，包体预算由 release-readiness 快照独立审查。
    // T-7337：flashcard-review-model 闪卡间隔重复复习模型入图（经 kernel-widget-model 复用），
    // 实测 81；上限按同口径校准 80→81，包体预算由 release-readiness 快照独立审查。
    // T-7338：penetration-search-model 深入穿透检索模型入图（经 search-model 统一再导出），
    // 实测 82；上限按同口径校准 81→82，包体预算由 release-readiness 快照独立审查。
    // T-7339：action-palette-navigation 键盘导航状态机入图（经 search-model 复用），
    // 实测 83；上限按同口径校准 82→83，包体预算由 release-readiness 快照独立审查。
    // T-7340：action-palette-panel 面板 DOM 模型层入图（经 search-model 统一再导出），
    // 实测 84；上限按同口径校准 83→84，包体预算由 release-readiness 快照独立审查。
    // T-7341：action-palette-ui 真实 DOM 装配层入图（经 index.ts 引入），
    // 实测 85；上限按同口径校准 84→85，包体预算由 release-readiness 快照独立审查。
    // T-7342：penetration-search-orchestration 运行时编排模型入图（经 search-model 复用），
    // 实测 86；上限按同口径校准 85→86，包体预算由 release-readiness 快照独立审查。
    // T-7690~T-7697（ADR 0503~0504）：platform-metrics-model 与 platform-metrics-ui 顶层响应式
    // 跨表面指标栏入图，实测 88；上限按同口径校准 86→88（先例 T-6869/T-6871），包体预算由 ADR 0521 独立审查。
    // TASK-20261031 / TASK-20261030: snippet-stack-model 连续切片暂存栈、5阶语义原子切片
    // 与选区特征感知纯模型入图（经 floating-ball-model / action-palette-model 复用），
    // 实测 89；上限按同口径校准 88→89（先例 T-6869/T-7335/T-7690）。
    // 2026-10-31 减法收口：撤除切换器与工作台首屏统计栏后，platform-metrics-ui 与
    // platform-metrics-model 退出生产依赖图（89→87），收紧上限至 87。
    // T-7866（断点消除战役）：selection-context-classifier 选区上下文纯函数分类器入图，
    // 实测 88；上限按同口径校准 87→88（先例 T-6814/T-7335/TASK-20261031）。
    // P2 架构演进（S8~S11 方案②终局）：模块拓扑下沉至 runtime/services/surfaces 子目录，
    // 闭包遍历支持跨目录与动态 chunk，S11 彻底消除 18k 行基类并拆分为 25 个内聚域模块，
    // 实测 178 个模块；上限校准 155→180（先例 T-6814/ADR 0076）。
    // Wave 2 (方案 A): 彻底剔除工作台与小组件商店（36 模块退出生产图），新增 document-sets-host 与 mobile-snippet-toggles，
    // 模块闭包大幅降至 <= 150。
    // topic#42 (v2026.12.6 方案 A+): 新增纯领域层级导航模型 src/hierarchy-nav-model.js 与宿主运行时
    // src/runtime/hierarchy-nav-host.ts（+2 模块），实测 151；按同口径校准观测上限 150→152。
    // topic#61 (小驴雷切左栏文档树): 新增纯模型 src/doc-tree-model.js 与宿主运行时
    // src/runtime/doc-tree-host.ts（+2 模块），实测 154；按同口径校准观测上限 152→154。
    // OPT-09 (v3 稳定版 L0, msg#13679): 领域 index 重导出桶（core/bridge、core/disposer、
    // core/storage、services/{actions,ball,navigation,search}、surfaces）共 8 个 shim 下线，
    // 入口与运行时改为直引具体实现模块；同时清理只被这些桶暴露的 3 个死文件
    // （core/storage/durable-json-io.ts、core/storage/storage-migration.ts、surfaces/types.ts）。
    // 实测 154→143；按"先做减法"口径把观测上限从 154 收紧到 145（保留 1 个模块余量，
    // 下一个功能仍须一进一出，禁止只调大这个数字）。
    // 2026-12-20 经批准 145→146：KIT-07/08 阶段1 新增共享 src/libs/lv-secret-host.ts 静态入图。
    // 2026-12-20 经孙堃批准 146→148：KIT-10 显式 install 在 src/runtime/lifecycle-commands.ts 新增静态引入 src/libs/lv-ai-gate.ts、src/libs/lv-ai-router.ts 两个共享模块，无自建新模块。
    // Wave 2 / T-W2-16：共享 src/libs/core/lv-ime.ts 静态入图（action-palette / doc-search / quick-actions / floating-ball 等统一 IME 守卫），实测 149；观测上限同口径 148→149。
    // T-W4-03（2026-12-30 经 lead 派单）：doc-search-ui.ts 拆出 doc-search-preview-pane.ts；snippet-studio-ui.ts 拆出 snippet-studio-style-settings.ts / snippet-studio-overlay.ts / snippet-studio-dialogs.ts 四个功能模块（+4，非桶垫片），实测 153；观测上限同口径 149→153。
    // W5-B1（2026-12-30 经 lead 派单）：接入根仓微核金丝雀 vendored 封装 src/libs/lv-kit-shim.ts + src/libs/wave4-canary-shim.ts 两个共享模块（+2，非桶垫片），实测 155；观测上限同口径 153→155。
    // W5-B3 Stage B（2026-12-31 经 lead 派单）：sync-kit generated=44 新增共享 core/lv-shared-slots.ts + core/lv-runtime-v2.ts 两个投影模块（+2，非桶垫片），实测 157；观测上限同口径 155→157。
    // T-W2-16 Phase 2（2027-01-01 经 lead 派单）：sync-kit generated 新增共享 core/lv-http.ts + core/lv-ial.ts 两个投影模块（+2，非桶垫片，统一 fetch 超时与 IAL 转义/合并），实测 159；观测上限同口径 157→159，bundle-budget.json 阈值未调整。
    // Wave 5 四原语第二批（2027-01-02）：兼容读门禁新增 src/compat-read-gate.ts + kit #99 投影 src/libs/core/lv-boundary-schema.ts 两个模块（+2），实测 161；观测上限同口径 159→161，bundle-budget.json 阈值未调整。
    t.diagnostic(`production import graph modules: ${graph.size}`);
    assert.ok(graph.size <= 161, `production graph grew to ${graph.size} modules; audited ceiling is 161`);
});
