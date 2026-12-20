"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {JSDOM} = require("jsdom");
const {readSourceFile} = require("./source-scan.cjs");

test("Wave1B-Speed-2: 轻量共享内核校验与阴影层 (snippet-kernel-core) 统一桌面与手机端防回滚/防误删基线", () => {
    const core = require("../src/snippet-kernel-core.js");
    const studioHostSrc = readSourceFile("src/snippet-studio-host.js");
    const mobileTogglesSrc = readSourceFile("src/mobile-snippet-toggles.ts");
    const coreSrc = readSourceFile("src/snippet-kernel-core.js");

    // 1. 源码轻量与单一事实源校验：桌面与手机端共用 ./snippet-kernel-core.js，无编辑器重依赖
    assert.match(studioHostSrc, /require\(["']\.\/snippet-kernel-core\.js["']\)/);
    assert.match(mobileTogglesSrc, /from ["']\.\/snippet-kernel-core\.js["']/);
    assert.doesNotMatch(coreSrc, /snippet-studio-ui|snippet-studio-preview|snippet-diff|snippet-formatter|snippet-lint|snippet-studio-model/);
    assert.doesNotMatch(mobileTogglesSrc, /snippet-studio-model|snippet-studio-ui|snippet-studio-preview/);

    // 2. createSnippetFlagsShadow 防回滚与严/宽模式契约
    let hostFlags = {enabledCSS: true, enabledJS: true};
    const strictShadow = core.createSnippetFlagsShadow({getSnippetSettings: () => hostFlags, allowDefaultFlags: false});
    assert.deepEqual(strictShadow.readFlags(), {enabledCSS: true, enabledJS: true});
    strictShadow.commitFlags({enabledCSS: false, enabledJS: true});
    assert.deepEqual(strictShadow.readFlags(), {enabledCSS: false, enabledJS: true}, "shadow 必须阻止滞后的 hostFlags 回滚 enabledCSS");

    const missingShadow = core.createSnippetFlagsShadow({getSnippetSettings: () => undefined, allowDefaultFlags: false});
    assert.throws(() => missingShadow.readFlags(), /snippet-config-unavailable/);

    const mobileShadow = core.createSnippetFlagsShadow({getSnippetSettings: () => undefined, allowDefaultFlags: true});
    assert.deepEqual(mobileShadow.readFlags(), {enabledCSS: true, enabledJS: true});
    mobileShadow.commitFlags({enabledCSS: false, enabledJS: false});
    assert.deepEqual(mobileShadow.readFlags(), {enabledCSS: false, enabledJS: false});

    // 3. readNativeSnippetResponse 严格 fail-closed + 保留无名合法片段 + 负向探针
    const valid = core.readNativeSnippetResponse({
        code: 0,
        data: {snippets: [{id: "s-unnamed", name: "", type: "css", enabled: true, content: "a{}"}]},
    });
    assert.equal(valid.length, 1);
    assert.equal(valid[0].id, "s-unnamed");
    assert.throws(() => core.readNativeSnippetResponse({code: 0, data: {snippets: null}}), /snippet-invalid-data/);
    assert.throws(() => core.readNativeSnippetResponse({code: -1, data: {snippets: []}}), /snippet-read-failed/);
    assert.throws(() => core.readNativeSnippetResponse({
        code: 0,
        data: {snippets: [{id: "dup", name: "1", type: "css", enabled: true, content: "a"}, {id: "dup", name: "2", type: "css", enabled: false, content: "b"}]},
    }), /snippet-duplicate-id/);
});

test("Wave1B-Speed-3a: Style Settings /*[[var]]*/ 一键安全原位转写 var(--name, default)（含预览与可撤销）", async (t) => {
    const model = require("../src/snippet-studio-model.js");

    const userStyleCss = [
        "/* ==UserStyle==",
        "@name DemoUserStyle",
        "@var color accent \"强调色\" #3575f0",
        "@var text note \"备注\" \"\"",
        "==/UserStyle== */",
        ".card { color: /*[[accent]]*/; content: \"/*[[accent]]*/\"; /*[[unknownVar]]*/ }",
        ".note { font-family: /*[[note]]*/; }",
    ].join("\n");

    const schema = model.parseStyleSettingsSchema(userStyleCss);
    const detected = model.findUsercssPlaceholders(userStyleCss, schema);
    assert.equal(detected.count, 2, "仅命中正文非字符串内且已声明的 2 处占位符");
    assert.deepEqual(detected.varNames, ["accent", "note"]);
    assert.equal(detected.previewPairs[0].before, "/*[[accent]]*/");
    assert.equal(detected.previewPairs[0].after, "var(--accent, #3575f0)");
    assert.equal(detected.previewPairs[1].after, "var(--note)");

    const converted = model.convertUsercssPlaceholdersToCssVars(userStyleCss, schema);
    assert.equal(converted.convertedCount, 2);
    assert.ok(converted.text.includes("color: var(--accent, #3575f0);"));
    assert.ok(converted.text.includes('content: "/*[[accent]]*/";'), "CSS 字符串字面量内不得被误替换");
    assert.ok(converted.text.includes("/*[[unknownVar]]*/"), "未声明变量注释必须原样保留");
    assert.ok(converted.text.includes("font-family: var(--note);"));
    assert.ok(model.hasUsercssHeader(converted.text), "转换后必须保留 ==UserStyle== 头部");

    // 真实挂载 mountSnippetStudio 验证 UI 预览、转写与撤销闭环
    const dom = new JSDOM("<!doctype html><body><div id=\"root\"></div></body>", {url: "https://localhost"});
    const prevNavDesc = Object.getOwnPropertyDescriptor(global, "navigator");
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    Object.defineProperty(global, "navigator", {configurable: true, value: dom.window.navigator});
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
    const Module = require("node:module");
    const originalLoad = Module._load;
    Module._load = function (request) {
        if (request === "siyuan") {
            return {
                Dialog: class {
                    constructor(opts = {}) {
                        this.element = dom.window.document.createElement("div");
                        this.element.innerHTML = opts.content || "";
                        dom.window.document.body.appendChild(this.element);
                    }
                    destroy() { this.element.remove(); }
                },
                showMessage: () => {},
            };
        }
        return originalLoad.apply(this, arguments);
    };
    t.after(() => {
        Module._load = originalLoad;
        delete global.window;
        delete global.document;
        delete global.HTMLElement;
        if (prevNavDesc) Object.defineProperty(global, "navigator", prevNavDesc);
        delete global.requestAnimationFrame;
        dom.window.close();
    });

    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");
    const initialSnippet = {
        id: "s-usercss",
        name: "UserStyle",
        type: "css",
        enabled: true,
        content: userStyleCss,
        disabledInPublish: false,
    };
    const store = {
        read: async () => [{...initialSnippet}],
        readSettings: () => ({enabledCSS: true, enabledJS: true}),
        mutate: async () => [{...initialSnippet}],
        dispose: () => {},
    };
    const controller = mountSnippetStudio(dom.window.document.getElementById("root"), {
        i18n,
        store,
        session: {draft: {...initialSnippet}, baseline: {...initialSnippet}},
        getConfig: () => ({snippet: {enabledCSS: true, enabledJS: true}}),
    });
    await controller.ready;

    const banner = dom.window.document.querySelector(".sw-studio__style-placeholder-banner");
    const previewCode = dom.window.document.querySelector(".sw-studio__style-placeholder-preview");
    const convertBtn = dom.window.document.querySelector('[data-action="convert-usercss-placeholders"]');
    const undoBtn = dom.window.document.querySelector('[data-action="undo-usercss-placeholders"]');
    const editor = dom.window.document.querySelector(".sw-studio__editor");

    assert.equal(banner.hidden, false, "含 /*[[var]]*/ 占位符时必须展示转写引导横幅");
    assert.ok(previewCode.textContent.includes("/*[[accent]]*/ → var(--accent, #3575f0)"));
    assert.equal(convertBtn.hidden, false);
    assert.equal(undoBtn.hidden, true);

    convertBtn.click();
    assert.ok(editor.value.includes("color: var(--accent, #3575f0);"));
    assert.equal(convertBtn.hidden, true);
    assert.equal(undoBtn.hidden, false, "转写后必须提供一键撤销转写按钮");

    undoBtn.click();
    assert.equal(editor.value, userStyleCss, "点击撤销转写必须 100% 恢复转写前原文");
    assert.equal(convertBtn.hidden, false);
    controller.dispose();
});

test("Wave1B-Speed-3b: 动作画板与卡片快捷键单一事实源静态无冲突门禁（含死代码检测与负向破坏性探针）", () => {
    const model = require("../src/action-palette-model.js");
    const nav = require("../src/action-palette-navigation.js");
    const navSrc = readSourceFile("src/action-palette-navigation.js");
    const cardsSrc = readSourceFile("src/runtime/switcher-cards.ts");

    // 1. 注册表无重复、无保留键冲突、无跨区无效绑定
    const regResult = model.validateActionShortcutRegistry();
    assert.equal(regResult.ok, true, `快捷键注册表存在冲突: ${regResult.errors.join("; ")}`);

    // 2. action-palette-navigation.js 不再硬编码热键分派表，统一走 resolvePaletteDirectAction
    assert.match(navSrc, /resolvePaletteDirectAction\(state\.filteredActions,\s*event\)/);
    assert.equal(navSrc.includes('directActionId = "export-tabs-mindmap"'), false);

    // 3. switcher-cards.ts 全部卡片直达快捷键均受 resolveCardDirectAction 门控且与 model cardShortcut 1:1 对齐
    assert.match(cardsSrc, /resolveCardDirectAction\(/);
    const defs = model.getBuiltinActionDefinitions({});
    const cardDefs = defs.filter((d) => Boolean(d.cardShortcut));
    for (const def of cardDefs) {
        assert.ok(
            cardsSrc.includes(`ssotCardActionId === "${def.id}"`),
            `switcher-cards.ts 缺失卡片快捷键 SSOT 门控分支: ${def.id}`,
        );
        const combo = model.parseShortcutCombo(def.cardShortcut);
        const resolved = model.resolveCardDirectAction({
            key: combo.key,
            altKey: combo.alt,
            ctrlKey: combo.ctrl || (combo.cmd && !combo.ctrl),
            metaKey: combo.cmd,
            shiftKey: combo.shift,
        });
        assert.equal(resolved, def.id, `cardShortcut ${def.cardShortcut} 必须精确解析到 ${def.id}`);
    }

    // 4. 画板全量 shortcut 零死代码门禁：每条含 shortcut 的动作均可由 dispatchPaletteKey 真实触达
    const allActions = model.getBuiltinActionDefinitions({});
    const navState = nav.createPaletteNavigationState(allActions, {isOpen: true, targetContext: {kind: "tab", rootId: "doc-1"}});
    for (const def of allActions) {
        if (!def.shortcut || def.shortcut === "↵") continue;
        const combo = model.parseShortcutCombo(def.shortcut);
        assert.ok(combo, `快捷键 ${def.shortcut} 必须可解析`);
        const ev = {
            key: combo.key,
            altKey: combo.alt,
            ctrlKey: combo.ctrl,
            metaKey: combo.cmd,
            shiftKey: combo.shift,
        };
        const res = nav.dispatchPaletteKey(navState, ev);
        assert.equal(res.intent, nav.PALETTE_KEY_ACTIONS.EXECUTE, `快捷键 ${def.shortcut} (${def.id}) 不可达（死代码）`);
        assert.equal(res.payload.action.id, def.id, `快捷键 ${def.shortcut} 实际触发 ${res.payload.action.id} 而非 ${def.id}`);
    }

    // 5. 负向破坏性探针（门禁自查：注入重复/越权热键必须精准红）
    const dupPaletteAudit = model.validateActionShortcutRegistry([
        ...defs,
        {id: "fake-dup", supportedKinds: ["tab"], shortcut: "⌥M"},
    ]);
    assert.equal(dupPaletteAudit.ok, false, "负向探针 1：注入重复画板快捷键 ⌥M 必须失败");
    assert.ok(dupPaletteAudit.errors.some((e) => e.includes("duplicate palette shortcut")));

    const dupCardAudit = model.validateActionShortcutRegistry([
        ...defs,
        {id: "fake-card-dup", supportedKinds: ["tab"], cardShortcut: "⌥C"},
    ]);
    assert.equal(dupCardAudit.ok, false, "负向探针 2：注入重复卡片快捷键 ⌥C 必须失败");
    assert.ok(dupCardAudit.errors.some((e) => e.includes("duplicate cardShortcut")));

    const navCollisionAudit = model.validateActionShortcutRegistry([
        ...defs,
        {id: "fake-ctrl-p", supportedKinds: ["tab"], shortcut: "⌃P"},
    ]);
    assert.equal(navCollisionAudit.ok, false, "负向探针 3：注入保留导航键 ⌃P 冲突必须失败");
    assert.ok(navCollisionAudit.errors.some((e) => e.includes("reserved navigation key")));
});

test("Wave1B-Speed-4: doc#59 去双弹 + createScopedShowMessage('小驴雷切') 统一来源 + registerHostApi 补传 openMobileFileById", () => {
    const indexSrc = readSourceFile("src/index.ts");
    const runtimeNoticeSrc = readSourceFile("src/runtime/runtime-notice.ts");
    const docSearchSrc = readSourceFile("src/doc-search-ui.ts");
    const paletteHostSrc = readSourceFile("src/runtime/palette-host.ts");
    const mobileHostSrc = readSourceFile("src/runtime/mobile-switcher-host.ts");
    const lifecycleSrc = readSourceFile("src/runtime/lifecycle-commands.ts");

    // 1. 统一通知来源为 "小驴雷切"
    assert.match(indexSrc, /createScopedShowMessage\("小驴雷切"\)/);
    assert.match(runtimeNoticeSrc, /createScopedShowMessage\("小驴雷切"\)/);

    // 2. doc-search-ui 保留 lvNotify.inline 并消除紧随的 showMessage 双弹
    assert.match(docSearchSrc, /lvNotify\.inline\(targetEl,\s*this\.i18n\.snippetCopied \|\| "已复制到剪贴板"\);\s*\}\)\.catch/);

    // 3. palette-host 3 处未安装降级走静默剪贴板/静默 TaskHorizon，仅外层弹单条胶囊
    assert.match(paletteHostSrc, /copyToClipboardWithNotice\(template,\s*\(this\.i18n && this\.i18n\.paletteContactsMissingTemplate\) \|\| "未安装小驴人脉插件，已复制交往记录模板到剪贴板"\)/);
    assert.match(paletteHostSrc, /this\.executeTaskHorizonTodayQuiet\(destroySwitcher\)/);
    assert.match(paletteHostSrc, /copyToClipboardWithNotice\(template,\s*\(this\.i18n && this\.i18n\.paletteExamMissingTemplate\) \|\| "未安装小驴考试插件，已复制错题复盘卡模板到剪贴板"\)/);

    // 4. mobileOpenDoc 不再在 retryOk 内重复触发 onFailure showMessage
    assert.equal(mobileHostSrc.includes("onFailure: () => showMessage(this.i18n.openDocFailed)"), false);

    // 5. registerHostApi 补传 openMobileFileById 与 fetchSyncPost
    assert.match(lifecycleSrc, /lvLaunchpad\.registerHostApi\(\{[\s\S]*?openMobileFileById:[\s\S]*?fetchSyncPost/);
});

