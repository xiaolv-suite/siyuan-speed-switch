// T-P1-12：顶栏 ≥4 图标自动提示收拢到小驴罗盘。
// 共享 lv-kit（lv-notice-kit + lv-kit-compass 分包）已在 launchpad 注册 ≥3 项时弹欢迎卡，
// 并在顶栏活跃项 ≥2 时触发收敛引导卡；≥4 图标自然覆盖。雷切只需保持 launchpad 注册，
// 不再重复弹第二张提示卡（避免双卡打扰，也守住 W1-1257 主包 gzip 22B 余量）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {readSourceFile} = require("./source-scan.cjs");

const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("T-P1-12 speed: 雷切注册 launchpad 入口，共享 lv-kit 在 ≥4 图标时自动提示收罗盘", () => {
    const lifecycle = readSourceFile("src/runtime/lifecycle-commands.ts");
    assert.match(lifecycle, /lvLaunchpad\.register\(\{[\s\S]*?id:\s*"siyuan-speed-switch"/);

    const kit = read("src/libs/lv-notice-kit.ts");
    assert.match(kit, /register\(item: LvLaunchpadItem\)[\s\S]*?maybeShowOnboardingCard\(\)[\s\S]*?scheduleTopBarConvergence\(/);
    assert.match(kit, /function maybeShowOnboardingCard\(\): void \{[\s\S]*?loadLvKitChunk\(CK_CMP\)\.then\(\(c\) => c\.maybeShowOnboardingCard\?\.\(\)\)/);
    assert.match(kit, /activeItems\.length >= 2[\s\S]{0,220}maybeShowDesktopConvergenceOnboarding\(activeItems\.length\)/);

    const compassChunk = read("public/lv-kit-compass.js");
    assert.match(compassChunk, /maybeShowOnboardingCard:La/);
    assert.match(compassChunk, /maybeShowDesktopConvergenceOnboarding:Ta/);
    assert.match(compassChunk, /e\.length<3\|\|/);
});
