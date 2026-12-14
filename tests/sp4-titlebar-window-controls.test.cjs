// SP4: 全屏平台顶栏必须避让思源 3.9 的 Window Controls Overlay（WCO）窗口按钮。
//
// 回归背景：3.9 起 Windows 版思源用 Electron titleBarOverlay 绘制最小化/最大化/关闭，
// 页面上不再有 #minWindow/#maxWindow/#closeWindow DOM；旧 isFramelessWindowHost()
// 因此判不出宿主按钮，固定 140px 的 .sw-dialog--frameless-avoidance 避让失效，
// 全屏切换器红胶囊 × 与宿主关闭 × 在右上角重叠（孙堃 12.14 截图）。
// 修法用思源公开的 html.window-controls-overlay + --b3-window-controls-width
// 给顶栏右侧留安全区，不再依赖 UA 或旧 DOM。
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {readSourceText} = require('./source-scan.cjs');
const {declaresIn} = require('./css-block-scan.cjs');

const root = path.resolve(__dirname, '..');
const css = readSourceText(path.join(root, 'src', 'styles', '_platform-shell.scss'));

const wcoHeader = /^html\.window-controls-overlay :is\(\.sw-platform-surface, \.sw-studio, \.sw-home, \.speed-switch\):not\(\.sw--sidebar\) \.sw-platform-chrome \.sw-platform-header$/;
const wcoRule = /padding-right:\s*max\(var\(--sw-platform-space-4,\s*16px\),\s*calc\(var\(--b3-window-controls-width,\s*0px\)\s*-\s*\(100vw\s*-\s*100%\)\s*\/\s*2\s*\+\s*var\(--sw-platform-space-4,\s*16px\)\)\)\s*!important/;
const wcoActionMarginReset = /margin-right:\s*0/;

test('SP4: WCO header reserves the host window-controls width', () => {
    assert.equal(declaresIn(css, wcoHeader, wcoRule), true,
        '平台顶栏必须在 html.window-controls-overlay 下按 --b3-window-controls-width 预留右侧安全区（含默认铺满但不带全屏类的面板）');

    // 覆盖旧版固定 140px 的 actions margin 规则：WCO 已由 header padding 统一避让，
    // 不能再叠加一层，否则动作区会被二次左移。
    assert.equal(declaresIn(css, /^html\.window-controls-overlay .*\.sw-platform-header__actions$/, wcoActionMarginReset), false,
        'WCO 避让由 header 统一负责，不得再对 actions 叠加 margin-right');

    // 旧版 DOM 窗口按钮（#minWindow 等）的固定 140px 规则必须保留给 3.8.x 宿主。
    assert.match(css, /\.sw-dialog--frameless-avoidance[\s\S]*?\.sw-platform-header__actions\s*\{\s*margin-right:\s*140px;\s*\}/);

    // 移动端/无 WCO 环境不得触发：规则必须以 html.window-controls-overlay 为前置。
    const withoutWco = css.replaceAll('html.window-controls-overlay', 'html:not(.window-controls-overlay)');
    assert.equal(declaresIn(withoutWco, wcoHeader, wcoRule), false,
        '负向探针：去掉 WCO 能力判定后，安全区规则不得再命中平台顶栏');
});

test('SP4: WCO padding never drops below 16px and excludes the sidebar', () => {
    // 宽屏默认弹窗/窄弹窗/自定义 900 居中弹窗的 (100vw - 100%) / 2 会大于安全区；
    // 下限必须是 16px，否则 max(0px) 会把右内边距清零，关闭按钮贴边。
    assert.match(css, /padding-right:\s*max\(var\(--sw-platform-space-4,\s*16px\),\s*calc\(/);
    assert.doesNotMatch(css, /padding-right:\s*max\(0px,\s*calc\(var\(--b3-window-controls-width/);

    // 侧栏在宿主顶栏下方，不与 WCO 重叠，必须排除并保留自身 10px 右内边距。
    assert.match(css, /:is\([^)]*\):not\(\.sw--sidebar\)[^{]*\.sw-platform-header/);
});

test('SP4: WCO padding keeps the 44px touch target and compact overrides intact', () => {
    const compact560 = {atRule: /max-width:\s*560px/};
    assert.equal(declaresIn(css, '.sw-platform-header__close', /min-width:\s*44px/, compact560), true,
        '390 窄屏关闭按钮仍须 44px 触控目标');
    assert.equal(declaresIn(css, '.sw-platform-header__icon-action', /min-width:\s*44px/, compact560), true,
        '390 窄屏顶栏图标按钮仍须 44px 触控目标');

    // 旧版 frameless 兜底与移动端 actions 归零规则仍在，避免只修 WCO 打断其它宿主。
    assert.match(css, /:is\(body\.body--mobile, \[data-is-mobile="true"\]\)[\s\S]*?\.sw-platform-header__actions\s*\{\s*margin-right:\s*0;\s*\}/);
});
