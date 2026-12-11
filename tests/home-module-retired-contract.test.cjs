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
