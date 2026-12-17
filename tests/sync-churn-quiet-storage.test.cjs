// topic#133 同步 churn 收敛：
// 1) registerQuickAction 重复注册同一动作（每次插件启动/手机端加载）不得重写 sw_quick_actions；
//    仅当 label/icon/targets 实际变化时才落盘。
// 2) sw_document_sets 持久化只写稳定字段 {schemaVersion, sets}，不带 changed/truncated 等运行态派生字段；
//    内容等价（含旧版带派生字段的存量数据首次归一后）不再重复写盘。
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

function createQuickActionsHost(initialActions) {
    const {QuickActionsHostRuntime} = require("../src/runtime/quick-actions-host.ts");
    const saves = [];
    const host = Object.assign(Object.create(QuickActionsHostRuntime.prototype), {
        data: {sw_quick_actions: structuredClone(initialActions)},
        i18n: {floatingBallImportFailed: "import failed"},
        actions: {
            registerQuickAction: () => () => {},
            providers: new Map(),
        },
        getSettings: () => ({floatingBall: {}}),
        saveDataDebounced: (key) => { saves.push(key); },
        refreshOpenSwitchers: () => {},
        refreshSidebar: () => {},
        refreshFloatingBallPanels: () => {},
    });
    return {host, saves};
}

const EXISTING_ACTION = {
    id: "xiaolv-checkin-open",
    label: "小驴打卡",
    icon: "iconCalendar",
    kind: "adapter",
    value: "xiaolv-checkin-open",
    targets: ["desktop", "sidebar", "mobile"],
    order: 10,
    enabled: true,
};

test("churn-quick-actions: 重复注册等价动作时不调用 saveQuickActions / saveDataDebounced", () => {
    const {host, saves} = createQuickActionsHost([EXISTING_ACTION]);
    const register = () => host.registerQuickAction({
        id: "xiaolv-checkin-open",
        label: "小驴打卡",
        icon: "iconCalendar",
        targets: ["desktop", "sidebar", "mobile"],
        handler: () => {},
    });
    const unmounts = [];
    for (let i = 0; i < 3; i++) unmounts.push(register());
    assert.deepEqual(saves, [], "等价重复注册不得写 sw_quick_actions");
    assert.deepEqual(host.data.sw_quick_actions, [EXISTING_ACTION], "内存中的快捷动作保持不变");
    unmounts.forEach((fn) => fn());
});

test("churn-quick-actions: label/icon/targets 实际变化时才写盘，新动作不自动插入已存配置", () => {
    const {host, saves} = createQuickActionsHost([EXISTING_ACTION]);
    // label 变化（净化后落盘形态上限 4 字）：与旧值不同 → 写一次
    host.registerQuickAction({
        id: "xiaolv-checkin-open",
        label: "打卡",
        icon: "iconCalendar",
        targets: ["desktop", "sidebar", "mobile"],
        handler: () => {},
    });
    assert.deepEqual(saves, ["sw_quick_actions"], "label 变化必须落盘");
    assert.equal(host.data.sw_quick_actions[0].label, "打卡");
    // 以相同净化学值再次注册 → 不再写
    host.registerQuickAction({
        id: "xiaolv-checkin-open",
        label: "打卡",
        icon: "iconCalendar",
        targets: ["desktop", "sidebar", "mobile"],
        handler: () => {},
    });
    assert.equal(saves.length, 1, "相同 label 再次注册不得重复落盘");

    // icon 变化 → 写
    host.registerQuickAction({
        id: "xiaolv-checkin-open",
        label: "打卡",
        icon: "iconTask",
        targets: ["desktop", "sidebar", "mobile"],
        handler: () => {},
    });
    assert.equal(saves.length, 2, "icon 变化必须落盘");

    // targets 变化 → 写
    host.registerQuickAction({
        id: "xiaolv-checkin-open",
        label: "打卡",
        icon: "iconTask",
        targets: ["mobile"],
        handler: () => {},
    });
    assert.equal(saves.length, 3, "targets 变化必须落盘");
    assert.deepEqual(host.data.sw_quick_actions[0].targets, ["mobile"]);

    // 全新动作（未被用户放入快捷栏）只注册 provider，不自动写入 sw_quick_actions
    host.registerQuickAction({
        id: "other-plugin-act",
        label: "其它动作",
        icon: "iconPlugin",
        targets: ["desktop"],
        handler: () => {},
    });
    assert.equal(saves.length, 3, "新动作只进 picker 候选，不应写入已保存配置");
    assert.equal(host.data.sw_quick_actions.length, 1);
});

function createStorageHost(initialData) {
    const {StorageSyncRuntime} = require("../src/runtime/storage-sync.ts");
    const saves = [];
    const host = Object.assign(Object.create(StorageSyncRuntime.prototype), {
        isUnloading: false,
        tier2Ready: true,
        isMobile: false,
        pendingSchemaStamp: false,
        data: structuredClone(initialData),
        i18n: {},
        saveDataDebounced: (key) => { saves.push(key); },
        captureStorageMigrationSnapshot: () => {},
        initFavCollapsed: () => {},
    });
    return {host, saves};
}

const STORED_SET = {
    schemaVersion: 1,
    sets: [{
        setId: "set-work",
        name: "工作",
        entries: [{rootId: "20260101000000-docwork", title: "工作文档", group: "", index: 0}],
        createdAt: 100,
        updatedAt: 100,
        versions: [],
    }],
};

test("churn-document-sets: 规范化后的存量数据加载时不重写 sw_document_sets", () => {
    const {host, saves} = createStorageHost({
        sw_document_sets: STORED_SET,
        sw_schema_version: 1,
    });
    host.sanitizeTier2Data();
    assert.equal(saves.includes("sw_document_sets"), false, "等价文档集数据不得在加载期重写");
    assert.deepEqual(host.data.sw_document_sets, STORED_SET);
});

test("churn-document-sets: 旧版带派生字段/数组形态持久化时只写 {schemaVersion, sets}，再次加载不再写", () => {
    // 1) 存量 live 形态：sets: [] 但带派生 changed:true
    const legacy = {schemaVersion: 1, sets: [], changed: true};
    const first = createStorageHost({sw_document_sets: legacy, sw_schema_version: 1});
    first.host.sanitizeTier2Data();
    assert.equal(first.saves.filter((key) => key === "sw_document_sets").length, 1, "旧派生字段应一次性归一落盘");
    assert.deepEqual(first.host.data.sw_document_sets, {schemaVersion: 1, sets: []});
    assert.deepEqual(Object.keys(first.host.data.sw_document_sets), ["schemaVersion", "sets"], "不得保存派生字段");

    // 归一后的数据再次加载 → 零写盘
    const second = createStorageHost({sw_document_sets: structuredClone(first.host.data.sw_document_sets), sw_schema_version: 1});
    second.host.sanitizeTier2Data();
    assert.equal(second.saves.includes("sw_document_sets"), false, "归一后再次加载不得重写");

    // 2) 数组形态 + 需清洗的集合：保存结果仍只含稳定字段，无 changed/truncated/dropped*
    const third = createStorageHost({
        sw_document_sets: [{setId: "set-a", name: "A", entries: [{rootId: "20260101000000-doca"}]}],
        sw_schema_version: 1,
    });
    third.host.sanitizeTier2Data();
    assert.equal(third.saves.filter((key) => key === "sw_document_sets").length, 1, "需要规范化的数据结构应落盘一次");
    const saved = third.host.data.sw_document_sets;
    assert.deepEqual(Object.keys(saved), ["schemaVersion", "sets"], "只持久化 schemaVersion 与 sets");
    for (const derived of ["changed", "truncated", "droppedEntries", "droppedSets"]) {
        assert.equal(derived in saved, false, `不得持久化派生字段 ${derived}`);
    }
    assert.equal(saved.sets.length, 1);
    assert.equal(saved.sets[0].setId, "set-a");
});

test("churn-css: 移动端缩略图链接单行省略与底栏安全区下限 16px 契约", () => {
    const mobileScss = readSourceText(path.join(ROOT, "src", "styles", "_03-switcher-mobile.scss"));
    const polishScss = readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss"));
    // 长 URL 单行省略只作用于移动端缩略图内部，不改桌面宽卡
    assert.match(
        mobileScss,
        /&\.sw__mobile\s*\{[\s\S]*?\.sw__thumb-content\s+:is\(\[data-type~="a"\],\s*a\)\s*\{[^}]*display:\s*inline-block;[^}]*max-width:\s*100%;[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;/,
        "移动端缩略图链接必须单行省略",
    );
    assert.match(
        mobileScss,
        /padding-bottom:\s*max\(calc\(var\(--sw-space-sm,\s*6px\)\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\),\s*16px\);/,
        "_03 底栏 padding-bottom 必须有 16px 下限且保留 env(safe-area-inset-bottom)",
    );
    assert.match(
        polishScss,
        /&?\.sw__mobile\s*\{[\s\S]*?\.sw__quick-actions\s*\{[^}]*padding-bottom:\s*max\(calc\(var\(--sw-space-sm,\s*6px\)\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\),\s*16px\);/,
        "_11 底栏 padding-bottom 必须有 16px 下限且保留 env(safe-area-inset-bottom)",
    );
});
