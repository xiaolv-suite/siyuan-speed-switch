"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const {readSourceFile, readSourceText} = require("./source-scan.cjs");

const ROOT = path.resolve(__dirname, "..");

test("Wave1A-P1-3: 手机端片段开关 flagsShadow 防总开关回滚 + 异常返回 fail-closed + 保留无名片段", async () => {
    const {openMobileSnippetToggleSheet} = require("../src/mobile-snippet-toggles.ts");
    const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {url: "http://localhost/"});
    const prevWin = global.window;
    const prevDoc = global.document;
    global.window = dom.window;
    global.document = dom.window.document;

    try {
        // 1. 正常列表含无名有效 ID 片段，且宿主 siyuan.config.snippet 滞后
        let snippetsState = [
            {id: "s-unnamed", name: "", type: "css", enabled: true, content: "body{}", disabledInPublish: false},
            {id: "s-named", name: "Card", type: "css", enabled: false, content: ".card{}", disabledInPublish: false},
        ];
        const staleFlags = {enabledCSS: true, enabledJS: true};
        let writtenFlags = null;
        let corruptMode = false;
        let setSnippetCalls = 0;

        const handle = openMobileSnippetToggleSheet({
            doc: dom.window.document,
            getSnippetSettings: () => staleFlags,
            fetchImpl: async (url, init) => {
                const body = JSON.parse(init.body);
                if (url === "/api/snippet/getSnippet") {
                    if (corruptMode) return {ok: true, json: async () => ({code: 0, data: {snippets: null}})};
                    return {ok: true, json: async () => ({code: 0, data: {snippets: snippetsState}})};
                }
                if (url === "/api/snippet/setSnippet") {
                    setSnippetCalls++;
                    snippetsState = body.snippets;
                    return {ok: true, json: async () => ({code: 0})};
                }
                if (url === "/api/setting/setSnippet") {
                    writtenFlags = body;
                    return {ok: true, json: async () => ({code: 0})};
                }
                return {ok: false, status: 500, json: async () => ({code: -1})};
            },
        });

        await new Promise((r) => setTimeout(r, 30));
        const rows = dom.window.document.querySelectorAll(".sw-mobile-snippet-sheet__row");
        assert.equal(rows.length, 2, "合法 ID 无名片段必须保留展示");

        // 关闭 CSS 总开关，即使 getSnippetSettings 仍返回 enabledCSS: true
        const masterSwitches = dom.window.document.querySelectorAll('.sw-mobile-snippet-sheet__masters input[type="checkbox"]');
        masterSwitches[0].checked = false;
        masterSwitches[0].dispatchEvent(new dom.window.Event("change", {bubbles: true}));
        await new Promise((r) => setTimeout(r, 30));
        assert.equal(writtenFlags.enabledCSS, false);

        // 再切单条片段，不得回滚 enabledCSS 为 true，也不得删掉无名片段
        const rowSwitches = dom.window.document.querySelectorAll('.sw-mobile-snippet-sheet__row input[type="checkbox"]');
        rowSwitches[1].checked = true;
        rowSwitches[1].dispatchEvent(new dom.window.Event("change", {bubbles: true}));
        await new Promise((r) => setTimeout(r, 30));
        assert.equal(writtenFlags.enabledCSS, false, "flagsShadow 必须阻止总开关回滚为旧值");
        assert.equal(snippetsState.length, 2, "无名片段不得被整表误删");

        // 2. 接口返回非数组 snippets 时必须 fail-closed 中止写入
        corruptMode = true;
        const callsBeforeCorrupt = setSnippetCalls;
        rowSwitches[1].checked = false;
        rowSwitches[1].dispatchEvent(new dom.window.Event("change", {bubbles: true}));
        await new Promise((r) => setTimeout(r, 30));
        assert.equal(setSnippetCalls, callsBeforeCorrupt, "异常响应时禁止整表覆盖 setSnippet");

        handle.destroy();
    } finally {
        global.window = prevWin;
        global.document = prevDoc;
    }
});

test("Wave1A-P1-4: snippet-studio-host 列表写直接失败不打 writeLanded，UI 核对 type/enabled/disabledInPublish", async () => {
    const {createSnippetStore} = require("../src/snippet-studio-host.js");
    const uiSrc = readSourceFile("src/snippet-studio-ui.js");

    // 1. 直接 HTTP 500 报错不得标 writeLanded
    const baseline = {id: "s1", name: "Demo", type: "css", enabled: false, content: "a{}", disabledInPublish: false};
    const store = createSnippetStore({
        getSnippetSettings: () => ({enabledCSS: true, enabledJS: true}),
        fetchImpl: async (url) => {
            if (url === "/api/snippet/getSnippet") return {ok: true, json: async () => ({code: 0, data: {snippets: [baseline]}})};
            if (url === "/api/snippet/setSnippet") return {ok: false, status: 500, json: async () => ({code: -1})};
            return {ok: true, json: async () => ({code: 0})};
        },
    });
    await assert.rejects(
        store.mutate(baseline, "toggle", {...baseline, enabled: true}),
        (err) => err.message === "request_failed" && err.writeLanded !== true,
    );

    // 2. UI 回读核对校验 type/enabled/disabledInPublish
    assert.match(uiSrc, /landed\.type === input\.type\s*&&\s*landed\.enabled === input\.enabled\s*&&\s*Boolean\(landed\.disabledInPublish\) === Boolean\(input\.disabledInPublish\)/);
});

test("Wave1A-P1-5 & P2-11: Style Settings 单星号值、select 标签含 [/{、text 反转义与变量上限/默认值边界", () => {
    const model = require("../src/snippet-studio-model.js");

    // 1. 多变量场景下含单个 * 的值不得丢失
    const cssMulti = `/* ==UserStyle==
@name Demo
@var text calcExpr "表达式" "calc(100% * 2)"
@var text quoteExpr "引号" "hello \\"world\\""
@var select align "对齐 [左/中/右]" ["left", "center*", "right"]
==/UserStyle== */
.x { width: var(--calcExpr); }`;
    const schema = model.parseStyleSettingsSchema(cssMulti);
    assert.equal(schema.vars.find((v) => v.name === "quoteExpr").defaultValue, 'hello "world"');
    const alignVar = schema.vars.find((v) => v.name === "align");
    assert.equal(alignVar.label, "对齐 [左/中/右]");
    assert.equal(alignVar.options.length, 3);
    assert.equal(alignVar.defaultValue, "center");

    const persisted = model.applyStyleSettingsOverrides(cssMulti, {
        calcExpr: "calc(100% * 3)",
        align: "right",
    }, schema);
    const reread = model.parseStyleSettingsSchema(persisted).values;
    assert.equal(reread.calcExpr, "calc(100% * 3)", "含 * 的变量值在多变量块中不得被 metaRe 丢弃");
    assert.equal(reread.align, "right");

    // 2. 变量数量上限守卫（<= 64）与恶意默认值清洗
    const manyVars = Array.from({length: 80}, (_, i) => `@var text v${i} "L${i}" "ok"`).join("\n");
    const maliciousCss = `/* ==UserStyle==
@name Guard
@var text bad "Bad" "1; } body{display:none}"
${manyVars}
==/UserStyle== */`;
    const guarded = model.parseStyleSettingsSchema(maliciousCss);
    assert.equal(guarded.vars.length, 64, "变量数量必须受上限 64 守卫");
    assert.equal(guarded.vars[0].defaultValue, "", "含注入分号/大括号的默认值必须被清洗");
});

test("Wave1A-P1-6: 快速记录 selectionStart===0 用 ?? 保留行首插入，样式补全且无 288px 定高裁切", () => {
    const captureSrc = readSourceFile("src/runtime/capture-journal-host.ts");
    const mobileScss = readSourceFile("src/styles/_03-switcher-mobile.scss");

    assert.match(captureSrc, /const start = input\.selectionStart \?\? text\.length;/);
    assert.match(captureSrc, /const end = input\.selectionEnd \?\? text\.length;/);
    assert.equal(captureSrc.includes('height: this.isMobile ? "min(320px, 68vh)" : "288px"'), false);

    assert.match(mobileScss, /\.sw-quick-capture\s*\{/);
    assert.match(mobileScss, /\.sw__target--active\s*\{/);
    assert.match(mobileScss, /&__tags\s*\{/);
});

test("Wave1A-P1-7: setupFavDropdown 返回清理函数并接入弹窗与侧栏销毁链", () => {
    const favSrc = readSourceFile("src/runtime/favorites-host.ts");
    const dialogSrc = readSourceFile("src/runtime/switcher-dialog.ts");
    const sidebarSrc = readSourceFile("src/runtime/protyle-sidebar-host.ts");

    assert.match(favSrc, /private setupFavDropdown\([^\n]+:\s*\(\)\s*=>\s*void/);
    assert.match(dialogSrc, /disposeFavDropdown = this\.setupFavDropdown\(/);
    assert.match(dialogSrc, /disposeFavDropdown\(\);/);
    assert.match(sidebarSrc, /disposeFavDropdown = this\.setupFavDropdown\(/);
    assert.match(sidebarSrc, /disposeFavDropdown\(\);/);
});

test("Wave1A-P1-8: 大纲穿透补齐 preview:true、node.blocks 遍历与 : 前缀卡片短路", () => {
    const orch = require("../src/penetration-search-orchestration.js");
    const docSearchSrc = readSourceFile("src/doc-search-ui.ts");
    const cardsSrc = readSourceFile("src/runtime/switcher-cards.ts");

    const plan = orch.planPenetrationSearchRequest(":总结", {activeDocId: "20260101120000-doc1111"});
    assert.equal(plan.body.preview, true);

    const flat = orch.flattenOutlineTree([
        {
            id: "h1",
            content: "第一章",
            depth: 1,
            blocks: [{id: "h2", content: "1.1 小节", depth: 2}],
        },
    ]);
    assert.equal(flat.length, 2, "flattenOutlineTree 必须递归 node.blocks");
    assert.equal(flat[1].id, "h2");

    assert.match(docSearchSrc, /"\/api\/outline\/getDocOutline",\s*\{id:\s*targetId,\s*preview:\s*true\}/);
    assert.match(cardsSrc, /isPenetrationMode\s*=\s*\/\^[^/]*:\|：/);
});

test("Wave1A-P1-9: 动作画板 ⌘P 不被 ⌃P 拦截、⌘K 二次关闭且 ⌥C/⌥M/⌥S 零冲突", () => {
    const nav = require("../src/action-palette-navigation.js");
    const model = require("../src/action-palette-model.js");
    const uiSrc = readSourceFile("src/action-palette-ui.js");
    const cardsSrc = readSourceFile("src/runtime/switcher-cards.ts");

    const actions = model.getBuiltinActionDefinitions({});
    const state = nav.createPaletteNavigationState(actions, {isOpen: true, targetContext: {kind: "tab", rootId: "doc-1"}});

    // ⌘P (metaKey: true, ctrlKey: false) 必须直达 toggle-pin
    const cmdP = nav.dispatchPaletteKey(state, {key: "p", metaKey: true, ctrlKey: false});
    assert.equal(cmdP.intent, nav.PALETTE_KEY_ACTIONS.EXECUTE);
    assert.equal(cmdP.payload.action.id, "toggle-pin");

    // ⌃P (ctrlKey: true, metaKey: false) 仍保持上移光标
    const moved = nav.movePaletteSelection(state, 1);
    const ctrlP = nav.dispatchPaletteKey(moved, {key: "p", ctrlKey: true, metaKey: false});
    assert.equal(ctrlP.intent, nav.PALETTE_KEY_ACTIONS.NAVIGATE);

    // action-palette-ui 处理 PALETTE_KEY_ACTIONS.TOGGLE 关闭画板
    assert.match(uiSrc, /PALETTE_KEY_ACTIONS\.CLOSE\s*\|\|\s*\(res\.intent === PALETTE_KEY_ACTIONS\.TOGGLE/);

    // 动作画板模型快捷键零重复（⌥C / ⌥M / ⌥S 唯一归属）
    const shortcutOwners = new Map();
    for (const a of actions) {
        if (!a.shortcut) continue;
        if (["⌥C", "⌥M", "⌥S"].includes(a.shortcut)) {
            assert.equal(shortcutOwners.has(a.shortcut), false, `快捷键 ${a.shortcut} 重复绑定: ${shortcutOwners.get(a.shortcut)} vs ${a.id}`);
            shortcutOwners.set(a.shortcut, a.id);
        }
    }
    // 卡片区 Ctrl/Cmd+Shift+S 为 save-as-doc-set；连续切片暂存栈下线后 Alt+S 不再绑定切片动作
    assert.match(cardsSrc, /isCtrlOrCmd && event\.shiftKey && !event\.altKey && event\.key\.toLowerCase\(\) === "s"[\s\S]*?save-as-doc-set/);
    assert.doesNotMatch(cardsSrc, /stack-capture/);
});

test("Wave1A-P1-10 & P2-16: 解除药丸末项 Tab 焦点陷阱、手机命令光标在 focus 后定位、命令折叠排除与 Ctrl+F 优先", () => {
    const docSearchHostSrc = readSourceFile("src/runtime/doc-search-host.ts");
    const mobileUiSrc = readSourceFile("src/mobile-switcher-ui.ts");
    const kbNavSrc = readSourceFile("src/runtime/switcher-keyboard-nav.ts");

    // 药丸末项正向 Tab 不再 preventDefault 跳回 searchInput
    assert.match(docSearchHostSrc, /else if \(idx < chipButtons\.length - 1\)/);
    // 手机端命令模式 setSelectionRange 位于 focus() 之后
    const focusIdx = mobileUiSrc.indexOf("searchInput.focus();");
    const selIdx = mobileUiSrc.indexOf("searchInput.setSelectionRange(searchInput.value.length");
    assert.ok(focusIdx > -1 && selIdx > focusIdx, "setSelectionRange 必须在 focus() 之后执行");

    // 命令折叠隐藏组排除
    assert.match(docSearchHostSrc, /commandGroupList\.hidden = collapsed;/);
    assert.match(docSearchHostSrc, /!listWrap\.hidden && listWrap\.style\.display !== "none"/);

    // Ctrl/Cmd+F 处理在 button 早退之前
    const ctrlFIdx = kbNavSrc.indexOf('key.toLowerCase() === "f"');
    const btnGuardIdx = kbNavSrc.indexOf('target.closest("button, input, select, textarea, .sw__doc-preview-body")');
    assert.ok(ctrlFIdx > -1 && ctrlFIdx < btnGuardIdx, "Ctrl/Cmd+F 必须在 button 早退前处理");
});

test("Wave1A-P2-12..17: 工作室基线/缩放、JSON去重、折叠控件、悬浮球返回值/计时器、390px宽与midnight令牌", async () => {
    // P2-12
    const studioUiSrc = readSourceFile("src/snippet-studio-ui.js");
    assert.match(studioUiSrc, /let original = baseline \? baseline\.content : draft\.content;/);
    assert.match(studioUiSrc, /preview\.render\([^)]+\);\s*\n\s*applyPreviewZoom\(previewZoomLevel\);/);

    // P2-13
    const {planSnippetImport} = require("../src/snippet-import-plan.js");
    let seq = 0;
    const plan = planSnippetImport([], [
        {id: "dup-1", name: "A", content: "a{}", type: "css", enabled: true, disabledInPublish: true},
        {id: "dup-1", name: "B", content: "b{}", type: "css", enabled: false, disabledInPublish: false},
    ], {mode: "overwrite", idGenerator: () => `gen-${++seq}`});
    assert.equal(plan.list.length, 2);
    assert.notEqual(plan.list[0].id, plan.list[1].id, "overwrite 模式必须去重 ID");
    assert.equal(plan.list[0].disabledInPublish, true, "overwrite 模式必须保留 disabledInPublish");

    const mergePlan = planSnippetImport(
        [{id: "m1", name: "Old", content: "old", type: "css", enabled: true, disabledInPublish: false}],
        [{id: "m1", name: "New", content: "new", type: "css", enabled: false, disabledInPublish: true}],
        {mode: "merge"},
    );
    assert.equal(mergePlan.list[0].disabledInPublish, true, "merge 更新分支必须保留 disabledInPublish");

    // P2-14
    const studioScss = readSourceFile("src/styles/_snippet-studio.scss");
    assert.match(studioScss, /\.sw-studio__consent,/);
    assert.match(studioScss, /\.sw-studio__ai-context-guide,/);
    assert.match(studioScss, /\.sw-studio__ai-stale,/);
    assert.match(studioScss, />\s*\.sw-studio__button\.is-primary/);

    // P2-15
    const {executeFloatingBallAction} = require("../src/floating-ball-actions.js");
    const throwRes = await executeFloatingBallAction({kind: "builtin", value: "throw-window"}, {
        onThrowToWindow: () => ({ok: false, reason: "unavailable"}),
    });
    assert.deepEqual(throwRes, {ok: false, reason: "unavailable"});
    const closeRes = await executeFloatingBallAction({kind: "builtin", value: "close-tab"}, {
        onCloseTab: async () => ({ok: false, reason: "unavailable"}),
    });
    assert.deepEqual(closeRes, {ok: false, reason: "unavailable"});
    const fbHostSrc = readSourceFile("src/runtime/floating-ball-host.ts");
    const qaHostSrc = readSourceFile("src/runtime/quick-actions-host.ts");
    const fbUiSrc = readSourceFile("src/floating-ball-ui.ts");
    assert.match(fbHostSrc, /onCloseTab:\s*async \(\)\s*=>\s*\(await this\.closeActiveTabForAction\(\)\)/);
    assert.match(qaHostSrc, /onCloseTab:\s*async \(\)\s*=>\s*\(await this\.closeActiveTabForAction\(\)\)/);
    assert.match(fbUiSrc, /if \(restore\) \{\s*this\.clearPendingTapTimer\(\);\s*this\.lastTapAt = 0;/);

    // P2-17
    const r54Scss = readSourceFile("src/styles/_12-r54-surface-adapter.scss");
    const skinsScss = readSourceFile("src/styles/_10-skins.scss");
    assert.match(r54Scss, /\.sw__mobile-toolbar\s*\{\s*\n\s*flex-wrap:\s*wrap !important;/);
    assert.match(skinsScss, /\.sw-dialog-host,/);
    assert.match(skinsScss, /body\[data-sw-skin="midnight"\]\s*\{[\s\S]*?--sw-badge-recommend:/);
    assert.match(skinsScss, /body\[data-sw-skin="midnight"\]\s*\{[\s\S]*?--sw-color-accent-hover:/);
});

test("Wave1A-SecurityAndDirectory: Gist Token 零明文回退 + 局域网 HTTP 锁降级 + /08-小驴雷切 目录收敛 + onDataChanged", async () => {
    const settingsHostSrc = readSourceFile("src/runtime/settings-host.ts");
    const platformHostSrc = readSourceFile("src/runtime/platform-surface-host.ts");
    const lifecycleSrc = readSourceFile("src/runtime/lifecycle-commands.ts");
    const indexSrc = readSourceFile("src/index.ts");

    // 1. Gist Token 不得在无 fetchKernelJson / saveSnippetGistState 时写明文进 settings.json
    assert.equal(settingsHostSrc.includes("token: String(normalizedGist.token"), false);
    assert.match(platformHostSrc, /token:\s*""/);

    // 2. 局域网 HTTP 缺少 navigator.locks 时不再硬拒绝启动外部命令桥
    assert.equal(lifecycleSrc.includes("外部命令桥未启动"), false);
    const {createExternalCommandReceiver} = require("../src/api/external-command-receiver.ts");
    const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", {configurable: true, value: {}});
    try {
        const receiver = createExternalCommandReceiver({
            policy: () => ({enabled: true, allowWrites: false, token: "tok"}),
            load: async () => null,
            save: async () => {},
            publish: async () => {},
            execute: async () => ({ok: true}),
        });
        const receipt = await receiver.submit({v: 1, id: "req-1", op: "commands.list", token: "tok"});
        assert.ok(receipt && typeof receipt.status === "string");
        receiver.dispose();
    } finally {
        if (prevNavDesc) Object.defineProperty(globalThis, "navigator", prevNavDesc);
    }

    // 3. onDataChanged 覆盖
    assert.match(indexSrc, /async onDataChanged\(reason\?: TPluginDataChangeReason\)/);
});
