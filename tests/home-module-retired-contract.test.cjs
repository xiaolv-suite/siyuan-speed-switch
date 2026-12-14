// 跨插件 P1 回归：工作台表面退役后，registerHomeModule 必须显式拒绝，
// 不得再返回空函数让提供方（小驴人脉等）误判注册成功。
// 门禁自查（docs/gate-audit-checklist.md）：直接调用生产策略实现，不重写算法；
// 负向注入由交付记录给出（把 handler 改回空函数时期望本条精准变红）。
const test = require("node:test");
const assert = require("node:assert/strict");
const {readSourceFile} = require("./source-scan.cjs");

test("Home Module 注册：工作台退役后显式抛 HOME_SURFACE_RETIRED，不返回空句柄", () => {
    const {rejectRetiredHomeModule, HOME_MODULE_RETIRED_CODE} = require("../src/home-module-surface.ts");
    let thrown = null;
    assert.throws(
        () => rejectRetiredHomeModule({moduleId: "contacts-upcoming", title: "人脉动态"}),
        (error) => {
            thrown = error;
            return true;
        },
    );
    assert.equal(thrown.code, HOME_MODULE_RETIRED_CODE);
    assert.equal(thrown.moduleId, "contacts-upcoming");
    assert.match(thrown.message, /小驴罗盘/);

    // 合法形状也必须被拒绝：拒绝与参数合法性无关，只与表面是否存在有关。
    assert.throws(() => rejectRetiredHomeModule({moduleId: "another-valid-module"}));
    // 空/非法 moduleId 仍要给出稳定 code，不能退化成静默 no-op。
    assert.throws(() => rejectRetiredHomeModule(null), (error) => error.code === HOME_MODULE_RETIRED_CODE);
});

test("宿主接线：registerHomeModule 不得再是空实现", () => {
    const source = readSourceFile("src/runtime/lifecycle-commands.ts");
    assert.doesNotMatch(source, /registerHomeModule:\s*\(\)\s*=>\s*\(\)\s*=>\s*undefined/);
    assert.match(source, /registerHomeModule:\s*\(options\)\s*=>\s*rejectRetiredHomeModule\(options\)/);
});

test("能力声明：退役后不再声明 registerHomeModule，改报 homeModule.retired", () => {
    const {RAIKIRI_CAPABILITIES} = require("../src/api/external-bridge.ts");
    const {HOME_MODULE_CAPABILITY, HOME_MODULE_RETIRED_CAPABILITY} = require("../src/home-module-surface.ts");
    assert.equal(HOME_MODULE_CAPABILITY, "registerHomeModule");
    assert.equal(HOME_MODULE_RETIRED_CAPABILITY, "homeModule.retired");
    assert.equal(
        RAIKIRI_CAPABILITIES.includes(HOME_MODULE_CAPABILITY),
        false,
        "退役后不得继续向提供方声明 registerHomeModule 能力",
    );
    assert.equal(
        RAIKIRI_CAPABILITIES.includes(HOME_MODULE_RETIRED_CAPABILITY),
        true,
        "必须显式声明 homeModule.retired，供提供方先协商再决定",
    );
});

test("能力探测：hasCapability 对已退役能力返回 false，对退役标记返回 true", () => {
    const {mountRaikiriBridge} = require("../src/api/external-bridge.ts");
    const {HOME_MODULE_CAPABILITY, HOME_MODULE_RETIRED_CAPABILITY, rejectRetiredHomeModule} = require("../src/home-module-surface.ts");
    const originalWindow = global.window;
    global.window = {};
    try {
        const dispose = mountRaikiriBridge({
            openSwitcher: () => {},
            openStudio: () => {},
            getNavigationContext: () => ({device: "desktop", openTabs: [], closedTabs: [], documentSets: [], availableSurfaces: ["switcher"], syncing: false}),
            getWorkspaceStats: () => ({openTabCount: 0, closedTabCount: 0, documentSetCount: 0, availableSurfaces: ["switcher"], isMobile: false}),
            searchDocuments: async () => ({}),
            registerHomeModule: (options) => rejectRetiredHomeModule(options),
        });
        const bridge = global.window.siyuanSpeedSwitch;
        assert.equal(bridge.hasCapability(HOME_MODULE_CAPABILITY), false);
        assert.equal(bridge.hasCapability(HOME_MODULE_RETIRED_CAPABILITY), true);
        assert.throws(() => bridge.registerHomeModule({moduleId: "contacts-upcoming"}), (error) => error.code === "HOME_SURFACE_RETIRED");
        dispose();
        assert.equal(global.window.siyuanSpeedSwitch, undefined);
    } finally {
        global.window = originalWindow;
    }
});
