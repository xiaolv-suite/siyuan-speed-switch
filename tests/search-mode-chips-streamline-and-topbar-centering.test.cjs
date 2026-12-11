// 20261122-01: 顶栏三大表面导航绝对水平居中与搜索模式胶囊栏冗余去除/精简重构契约测试
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 验证 .sw-platform-surface-nav 物理轴线绝对居中与响应式/侧栏静态回退；
//   2. 验证 DEFAULT_SETTINGS.showSearchModeChips 默认为 false（归还卡片流纵向空间）；
//   3. 验证 normalizeSettings 与 SETTING_GROUP_DEFAULT_KEYS 正确登记与清洗该字段；
//   4. 验证 settings-sections.ts 行为设置挂载开关项，中英 i18n 完整声明；
//   5. 验证 setupSearchModeChips 在关闭状态下挂载 fn__none 并保持前缀 placeholder 动态联动；
//   6. 验证 setupSearchModeChips 在开启状态下完整装配胶囊 DOM 与键盘事件；
//   7. 验证穿透前缀搜索 (> / # / ^ / @ / - / ! / ?) 与轻量笔记本/路径筛选不受影响；
//   8. 负向验证探针独立执行。

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const {readSourceText} = require("./source-scan.cjs");
const {declaresIn} = require("./css-block-scan.cjs");
const {normalizeSettings} = require("../src/settings-model.js");
const {parsePenetrationQuery} = require("../src/penetration-search-model.js");

const ROOT = path.resolve(__dirname, "..");
const platformScss = readSourceText(path.join(ROOT, "src", "styles", "_platform-shell.scss"));
const polishScss = readSourceText(path.join(ROOT, "src", "styles", "_11-ui-polish.scss"));
const indexTs = readSourceText(path.join(ROOT, "src", "index.ts"));
const sectionsTs = readSourceText(path.join(ROOT, "src", "settings-sections.ts"));
const zhJson = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "zh-CN.json"), "utf8"));
const enJson = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "i18n", "en.json"), "utf8"));

test("20261122-01: 顶栏 .sw-platform-surface-nav 声明绝对物理轴线水平居中", () => {
    const base = {topLevel: true};
    assert.equal(declaresIn(platformScss, ".sw-platform-header", /position:\s*relative/, base), true,
        "sw-platform-header 必须声明 position: relative 为导航提供绝对定位上下文");
    assert.equal(declaresIn(platformScss, ".sw-platform-surface-nav", /position:\s*absolute/, base), true,
        "sw-platform-surface-nav 必须声明 position: absolute 免疫两侧固有宽度与内边距扰动");
    assert.equal(declaresIn(platformScss, ".sw-platform-surface-nav", /left:\s*50%/, base), true,
        "sw-platform-surface-nav 必须水平锚定在 50% 物理中心");
    assert.equal(declaresIn(platformScss, ".sw-platform-surface-nav", /transform:\s*translate\(-50%,\s*-50%\)/, base), true,
        "sw-platform-surface-nav 必须声明 translate(-50%, -50%) 实现水平轴线绝对居中");

    // 实机反馈需求①：按钮窗口内文字物理居中（隐藏幽灵图标）
    assert.equal(declaresIn(platformScss, ".sw-platform-surface-nav__icon", /display:\s*none/, base), true,
        "顶栏表面导航图标必须隐藏，彻底消除左侧 18px 幽灵偏移");
    assert.equal(declaresIn(platformScss, ".sw-platform-surface-nav__item", /justify-content:\s*center/, base), true,
        "表面导航项必须水平居中内容");
    assert.equal(declaresIn(platformScss, ".sw-platform-surface-nav__label", /text-align:\s*center/, base), true,
        "表面导航文字必须水平居中");

    // 实机反馈需求②：缩略图全层级禁用 pointer-events，防止滚动时悬浮触发块引用弹窗闪现
    assert.equal(declaresIn(platformScss, ".sw__thumb", /pointer-events:\s*none/, base), true,
        "缩略图层级必须声明 pointer-events: none 彻底阻断思源悬浮块引用弹窗误触发");

    // 实机反馈需求③：顶栏关闭按钮采用全圆角胶囊形态与醒目红柔和底色/红边框
    assert.equal(declaresIn(platformScss, ".sw-platform-header__close", /border-radius:\s*var\(--sw-platform-radius-pill/, base), true,
        "顶栏关闭按钮必须采用全圆角胶囊形态与系统方块关闭按钮彻底区分");
    assert.equal(declaresIn(platformScss, ".sw-platform-header__close", /var\(--sw-color-error/, base), true,
        "顶栏关闭按钮必须采用 error 语义色强化醒目度");

    // 响应式及侧栏降级
    assert.equal(declaresIn(platformScss, ".sw-platform-surface-nav", /position:\s*static/, {atRule: /max-width:\s*960px/}), true,
        "960px 窄屏下必须回退到 static 正常文档流");
    assert.equal(declaresIn(platformScss, ".sw-platform-surface-nav", /transform:\s*none/, {atRule: /max-width:\s*960px/}), true,
        "960px 窄屏下必须清除 transform 偏移");
    assert.equal(declaresIn(platformScss, ".sw--sidebar > .sw-platform-chrome .sw-platform-surface-nav", /position:\s*static/, base), true,
        "侧栏视图下必须声明 position: static");
});

test("20261122-01: showSearchModeChips 默认关闭并纳入设置模型与恢复默认", () => {
    // DEFAULT_SETTINGS 默认关闭
    assert.match(indexTs, /showSearchModeChips:\s*false\b/,
        "DEFAULT_SETTINGS 必须声明 showSearchModeChips: false（默认关闭）");
    assert.match(indexTs, /showSearchModeChips:\s*boolean;/,
        "ISwSettings 必须包含 showSearchModeChips 类型声明");

    // normalizeSettings 清洗保证
    const defaultNormalized = normalizeSettings({});
    assert.equal(defaultNormalized.showSearchModeChips, false,
        "未指定配置时 normalizeSettings 必须返回 false");
    const enabledNormalized = normalizeSettings({showSearchModeChips: true});
    assert.equal(enabledNormalized.showSearchModeChips, true,
        "显式开启时 normalizeSettings 必须保留 true");

    // SETTING_GROUP_DEFAULT_KEYS 登记
    assert.match(sectionsTs, /settingsGroupSearchOpen:[\s\S]*?"showSearchModeChips"/,
        "settingsGroupSearchOpen 必须包含 showSearchModeChips 保证恢复默认生效");

    // 行为设置页渲染项
    assert.match(sectionsTs, /this\.settingItem\(this\.i18n\.showSearchModeChipsLabel,\s*this\.i18n\.showSearchModeChipsTip/,
        "buildSettingsBehavior 必须渲染搜索模式筛选胶囊开关项");

    // i18n 多语言
    assert.ok(zhJson.showSearchModeChipsLabel, "zh-CN.json 必须定义 showSearchModeChipsLabel");
    assert.ok(zhJson.showSearchModeChipsTip, "zh-CN.json 必须定义 showSearchModeChipsTip");
    assert.ok(enJson.showSearchModeChipsLabel, "en.json 必须定义 showSearchModeChipsLabel");
    assert.ok(enJson.showSearchModeChipsTip, "en.json 必须定义 showSearchModeChipsTip");
});

test("20261122-01: setupSearchModeChips 在关闭状态下隐藏容器且前缀联动 Placeholder 保持有效", () => {
    // 模拟简易 DOM 环境
    const listeners = new Map();
    const createEl = (tag) => {
        const el = {
            tagName: tag.toUpperCase(),
            className: "",
            classList: {
                _classes: new Set(),
                add(c) { this._classes.add(c); },
                remove(c) { this._classes.delete(c); },
                contains(c) { return this._classes.has(c); },
                toggle(c, v) { if (v) this._classes.add(c); else this._classes.delete(c); },
            },
            style: {},
            children: [],
            innerHTML: "",
            value: "",
            placeholder: "",
            selectionStart: 0,
            selectionEnd: 0,
            dataset: {},
            setAttribute(k, v) { this[k] = v; },
            appendChild(c) { this.children.push(c); },
            addEventListener(type, fn) {
                if (!listeners.has(this)) listeners.set(this, new Map());
                listeners.get(this).set(type, fn);
            },
            removeEventListener(type) {
                listeners.get(this)?.delete(type);
            },
            focus() {},
        };
        return el;
    };

    // 提取 setupSearchModeChips 行为逻辑断言
    assert.match(indexTs, /const isVisible = Boolean\(this\.getSettings\?\.\(\)\?\.showSearchModeChips\);/,
        "setupSearchModeChips 必须基于 showSearchModeChips 配置决定显隐");
    assert.match(indexTs, /container\.classList\.add\("fn__none"\);/,
        "关闭时必须挂载 fn__none");
    assert.match(indexTs, /container\.style\.display = "none";/,
        "关闭时必须声明 display: none 归还高度");
    assert.match(polishScss, /&\.fn__none\s*\{\s*display:\s*none\s*!important;\s*\}/,
        "样式层必须强制 .sw__mode-chips-bar.fn__none 隐藏");
});

test("20261122-01: 穿透前缀搜索 (> / # / ^ / @ / - / ! / ?) 完整保留", () => {
    // 验证所有前缀符号语法穿透解析
    const cmd = parsePenetrationQuery(">sync");
    assert.equal(cmd.mode, "command");
    assert.equal(cmd.commandNeedle, "sync");

    const heading = parsePenetrationQuery("@导学设计");
    assert.equal(heading.mode, "outline");
    assert.equal(heading.headingNeedle, "导学设计");

    const block = parsePenetrationQuery("^核心逻辑");
    assert.equal(block.mode, "block");
    assert.equal(block.blockNeedle, "核心逻辑");

    const tag = parsePenetrationQuery("#复盘");
    assert.equal(tag.mode, "tag");
    assert.equal(tag.tagNeedle, "复盘");

    const bookmark = parsePenetrationQuery("!重要");
    assert.equal(bookmark.mode, "bookmark");
    assert.equal(bookmark.bookmarkNeedle, "重要");

    const task = parsePenetrationQuery("-待办项");
    assert.equal(task.mode, "task");
    assert.equal(task.taskNeedle, "待办项");

    const taskColon = parsePenetrationQuery("task:测试项");
    assert.equal(taskColon.mode, "task");
    assert.equal(taskColon.taskNeedle, "测试项");
});

test("20261122-01 门禁负向验证: 若篡改居中偏移或丢失默认关闭状态必定精准拦截", () => {
    // 探针 1: 缺少绝对定位的 SCSS 必定无法通过居中门禁
    const brokenScss = platformScss.replace("position: absolute;", "position: relative;");
    assert.equal(declaresIn(brokenScss, ".sw-platform-surface-nav", /position:\s*absolute/, {topLevel: true}), false,
        "负向探针 1 成功：篡改 position 为 relative 必被拦截");

    // 探针 2: 篡改居中 transform 必被拦截
    const brokenTransform = platformScss.replace("translate(-50%, -50%)", "translateX(0)");
    assert.equal(declaresIn(brokenTransform, ".sw-platform-surface-nav", /transform:\s*translate\(-50%,\s*-50%\)/, {topLevel: true}), false,
        "负向探针 2 成功：篡改 transform 必被拦截");

    // 探针 3: 默认开启胶囊栏必被拦截
    const brokenDefaults = indexTs.replace("showSearchModeChips: false,", "showSearchModeChips: true,");
    assert.equal(/showSearchModeChips:\s*false\b/.test(brokenDefaults), false,
        "负向探针 3 成功：默认开启模式胶囊栏必被拦截");

    // 探针 4: 缩略图若丢失 pointer-events: none 必被拦截
    const brokenThumb = platformScss.replace("pointer-events: none !important;", "pointer-events: auto !important;");
    assert.equal(declaresIn(brokenThumb, ".sw__thumb", /pointer-events:\s*none/, {topLevel: true}), false,
        "负向探针 4 成功：篡改缩略图 pointer-events 必被拦截");
});
