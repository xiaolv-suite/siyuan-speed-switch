// wave2 2026-12-16 小驴雷切回归：
//   SPEED-01/M-14  笔记本业务失败 code!==0 不得当空列表成功；文档集预检校验 code
//   SPEED-02/M-13  文档集 40/24 上限可见契约：超限拒绝保存并保留原集、加载截断不静默回写
//   SPEED-03       片段 merge 不覆盖本地 disabledInPublish 保护
//   SPEED-06       块引用标题转义（引号/换行/长度/空值）
//   SPEED-04       块/待办 SQL LIKE 转义 % _ \ 且不静默截断关键词
//   sync P1        设备本地缓存（MRU/打开历史/关闭历史/缩略图）迁出同步目录并一次性迁移
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const {readSourceFile} = require("./source-scan.cjs");

function stubSiyuan(t) {
    global.__LOG_ENABLED__ = false;
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request && String(request).endsWith(".scss")) return {};
        if (request === "siyuan") {
            return {
                Plugin: class {},
                Dialog: class {},
                Menu: class { addItem() {} open() {} },
                showMessage: () => {},
                getFrontend: () => "desktop",
                getAllTabs: () => [],
                getActiveTab: () => undefined,
                openTab: async () => {},
                openMobileFileById: async () => {},
                fetchSyncPost: async () => ({code: 0}),
            };
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => { Module._load = origLoad; });
}

function withBrowserGlobals(t) {
    const hadWindow = Object.prototype.hasOwnProperty.call(global, "window");
    const prevWindow = global.window;
    const prevFetch = global.fetch;
    global.window = global;
    t.after(() => {
        global.fetch = prevFetch;
        if (hadWindow) global.window = prevWindow;
        else delete global.window;
    });
}

test("SPEED-01/M-14: loadNotebooksDetailed 拒绝业务失败并保留上次成功缓存", async (t) => {
    stubSiyuan(t);
    withBrowserGlobals(t);
    const {KernelHostRuntime} = require("../src/runtime/kernel-host.ts");
    const host = Object.create(KernelHostRuntime.prototype);
    const notebooks = [{id: "20260101000000-nb00001", name: "笔记", closed: 0, encrypted: true, unlocked: false}];
    let mode = "ok";
    global.fetch = async () => {
        if (mode === "ok") return {ok: true, status: 200, json: async () => ({code: 0, msg: "", data: {notebooks}})};
        if (mode === "biz") return {ok: true, status: 200, json: async () => ({code: -1, msg: "token expired", data: null})};
        if (mode === "malformed") return {ok: true, status: 200, json: async () => ({code: 0, msg: "", data: {}})};
        if (mode === "notArray") return {ok: true, status: 200, json: async () => ({code: 0, msg: "", data: {notebooks: "bad"}})};
        if (mode === "badjson") return {ok: true, status: 200, json: async () => { throw new SyntaxError("bad json"); }};
        return {ok: false, status: 500, json: async () => ({})};
    };
    const first = await host.loadNotebooksDetailed();
    assert.deepEqual(first, {notebooks: [{id: "20260101000000-nb00001", name: "笔记"}], failed: false});
    for (const next of ["biz", "malformed", "notArray", "badjson", "http"]) {
        mode = next;
        const result = await host.loadNotebooksDetailed();
        assert.equal(result.failed, true, `${next}: 业务失败/畸形响应必须 failed=true`);
        assert.deepEqual(result.notebooks, [{id: "20260101000000-nb00001", name: "笔记"}],
            `${next}: 失败时必须保留上次成功缓存而不是清空`);
    }
    const options = host.annotateNotebooksForSelect([{id: "20260101000000-nb00001", name: "笔记"}], "journal");
    assert.equal(options[0].disabled, true, "失败不得清空加密态留档：未解锁加密本仍应禁用");
});

test("SPEED-01: 文档集预检校验 json.code===0，业务失败归为 unknown 而非 available", async (t) => {
    stubSiyuan(t);
    withBrowserGlobals(t);
    const {DocumentSetsRuntime} = require("../src/runtime/document-sets-host.ts");
    const host = Object.create(DocumentSetsRuntime.prototype);
    const entries = [
        {rootId: "20260101000000-doc0001", title: "ok"},
        {rootId: "20260101000000-doc0002", title: "biz-fail"},
        {rootId: "20260101000000-doc0003", title: "http-404"},
        {rootId: "20260101000000-doc0004", title: "bad-json"},
        {rootId: "20260101000000-doc0005", title: "code-zero-null"},
    ];
    global.fetch = async (_url, init) => {
        const id = JSON.parse(init.body).id;
        if (id.endsWith("doc0001")) return {ok: true, status: 200, json: async () => ({code: 0, data: {id, content: "<p>x</p>"}})};
        if (id.endsWith("doc0002")) return {ok: true, status: 200, json: async () => ({code: -1, msg: "token expired", data: null})};
        if (id.endsWith("doc0003")) return {ok: false, status: 404, json: async () => ({code: 404, msg: "not found"})};
        if (id.endsWith("doc0004")) return {ok: true, status: 200, json: async () => { throw new SyntaxError("bad"); }};
        return {ok: true, status: 200, json: async () => ({code: 0, data: null})};
    };
    const probe = await host.probeDocumentSetEntries(entries);
    assert.deepEqual(probe.available.map((e) => e.rootId), ["20260101000000-doc0001"]);
    assert.deepEqual(probe.missing.map((e) => e.rootId).sort(), ["20260101000000-doc0003", "20260101000000-doc0005"]);
    assert.deepEqual(probe.unknown.map((e) => e.rootId).sort(), ["20260101000000-doc0002", "20260101000000-doc0004"]);
});

test("SPEED-02/M-13: 文档集超 40/24 上限显式拒绝并保留原集，截断可观测", async (t) => {
    stubSiyuan(t);
    const sets = require("../src/document-sets.js");
    const {DOCUMENT_SET_ENTRY_MAX, DOCUMENT_SET_MAX, upsertDocumentSet, normalizeDocumentSets, mergeDocumentSets} = sets;
    const many = Array.from({length: DOCUMENT_SET_ENTRY_MAX + 5}, (_, i) => ({
        rootId: `20260101000000-doc${String(i).padStart(4, "0")}`,
        title: `Doc ${i}`,
    }));
    const base = {schemaVersion: 1, sets: [{setId: "keep", name: "Keep", entries: [{rootId: "20260101000000-keep000"}]}]};
    const refused = upsertDocumentSet(base, {setId: "keep", name: "Big", entries: many}, {now: 100});
    assert.equal(refused.rejected, "entries_limit", "超 40 条必须拒绝保存");
    assert.equal(refused.changed, false);
    assert.equal(refused.dropped, 5);
    assert.equal(refused.state.sets[0].name, "Keep", "拒绝保存时必须保留原集内容");
    assert.equal(refused.state.sets[0].entries.length, 1);

    const overEntries = normalizeDocumentSets([{setId: "x", name: "X", entries: many}]);
    assert.equal(overEntries.sets[0].entries.length, DOCUMENT_SET_ENTRY_MAX);
    assert.equal(overEntries.truncated, true, "截断必须可观测");
    assert.equal(overEntries.droppedEntries, 5);

    const manySets = Array.from({length: DOCUMENT_SET_MAX + 2}, (_, i) => ({
        setId: `s-${i}`, name: `S${i}`, entries: [{rootId: `20260101000000-s${String(i).padStart(6, "0")}`}],
    }));
    const overSets = normalizeDocumentSets(manySets);
    assert.equal(overSets.sets.length, DOCUMENT_SET_MAX);
    assert.equal(overSets.truncated, true);
    assert.equal(overSets.droppedSets, 2);

    const full = {schemaVersion: 1, sets: overSets.sets};
    const refusedNew = upsertDocumentSet(full, {setId: "new-set", name: "New", entries: [{rootId: "20260101000000-new0000"}]}, {now: 100});
    assert.equal(refusedNew.rejected, "sets_limit", "满 24 组时新增必须拒绝而不是静默挤掉旧组");
    assert.equal(refusedNew.state.sets.length, DOCUMENT_SET_MAX);
    assert.equal(refusedNew.changed, false);

    const merged = mergeDocumentSets({schemaVersion: 1, sets: [{setId: "a", name: "A", entries: [{rootId: "20260101000000-aaaaaaa"}]}]},
        {schemaVersion: 1, sets: [{setId: "b", name: "B", entries: [{rootId: "20260101000000-bbbbbbb"}]}, {setId: "c", name: "C", entries: [{rootId: "20260101000000-ccccccc"}]}]}, {now: 1, max: 2});
    assert.equal(merged.state.sets.length, 2);
    assert.equal(merged.droppedSets, 1, "导入合并超限必须返回丢弃组数");

    const {DocumentSetsRuntime} = require("../src/runtime/document-sets-host.ts");
    const {DOCUMENT_SETS_KEY} = require("../src/constants.ts");
    const host = Object.create(DocumentSetsRuntime.prototype);
    host.i18n = {documentSetTooManyTabs: "too many {count}/{max}", documentSetTooManySets: "too many sets {x}"};
    host.data = {[DOCUMENT_SETS_KEY]: base};
    host.tier2Ready = true;
    host.ensureTier2Loaded = async () => {};
    let saves = 0;
    host.saveDataDebounced = () => { saves += 1; };
    const ok = await host.saveDocumentSet({setId: "keep", name: "Big", entries: many});
    assert.equal(ok, false, "超限保存必须返回 false");
    assert.equal(saves, 0, "超限保存不得写盘");
    assert.equal(host.data[DOCUMENT_SETS_KEY].sets[0].name, "Keep", "内存原集不得被覆盖");

    const storageSource = readSourceFile("src/runtime/storage-sync.ts");
    assert.match(storageSource, /documentSets\.truncated/, "加载期截断回写必须区分 truncated，不得无感回写");
    const settingsSource = readSourceFile("src/settings-sections.ts");
    assert.match(settingsSource, /await this\.saveDocumentSet\(candidate\)/, "保存后必须等待并检查保存结果");
    const historySource = readSourceFile("src/runtime/history-host.ts");
    assert.match(historySource, /entries\.length > DOCUMENT_SET_ENTRY_MAX/, "快捷保存文档集也必须显式提示超限");
});

test("UI 宽卡: 缩略图缩放封顶 + 显式 2 列横向宽卡/路径摘要（390 普通比例不变）", () => {
    const {computeThumbScale, MAX_THUMB_SCALE} = require("../src/services/navigation/thumbnail-engine.ts");
    assert.ok(MAX_THUMB_SCALE <= 0.5, "宽卡缩放上限必须封顶");
    assert.ok(Math.abs(computeThumbScale(280) - 280 / 800) < 1e-9, "普通 3 列卡片比例不变");
    assert.ok(Math.abs(computeThumbScale(350) - 350 / 800) < 1e-9, "390 移动卡片比例不变");
    assert.equal(computeThumbScale(680), MAX_THUMB_SCALE, "600px+ 宽卡不得等比放大成巨型标题");
    assert.equal(computeThumbScale(0), 0);
    const cards = readSourceFile("src/runtime/switcher-cards.ts");
    assert.match(cards, /settings\.columns === 2\) grid\.classList\.add\("sw__grid--wide-cards"\)/);
    assert.match(cards, /className = "sw__card-path"/);
    const css = readSourceFile("src/styles/_13-doc-tree.scss");
    assert.match(css, /\.sw__grid--wide-cards\s*\{/);
    assert.match(css, /grid-template-areas:\s*"thumb meta"/);
    assert.match(css, /\.sw__card \.sw__card-path\s*\{[\s\S]*?display:\s*block/);
    // 长文档缩略图克隆仅 transform 缩放、不缩布局盒；宽卡 thumb 必须固定 112px 盒高并裁切，
    // 不能 height:auto 被 800×1500 内容撑成数百 px 的空白大卡。
    const wideThumb = css.match(/\.sw__grid--wide-cards[\s\S]*?\.sw__card \.sw__thumb\s*\{([\s\S]*?)\}/);
    assert.ok(wideThumb, "宽卡必须声明 .sw__thumb 固定高度规则");
    assert.doesNotMatch(wideThumb[1], /height:\s*auto\b/, "宽卡 thumb 不得使用 height:auto 让长文档撑高卡片");
    assert.match(wideThumb[1], /(?:^|[\s;])height:\s*112px\s*;/, "宽卡 thumb 盒高固定 112px");
    assert.match(wideThumb[1], /max-height:\s*112px\s*;/, "宽卡 thumb 最大高度锁定 112px");
    assert.match(wideThumb[1], /min-height:\s*112px\s*;/, "宽卡 thumb 最小高度锁定 112px");
});

test("UI 移动卡片: 长标题两行截断不横向溢出（390 浅/深一致）", () => {
    const css = readSourceFile("src/styles/_13-doc-tree.scss");
    const mobileTitle = css.match(/\.speed-switch \.sw__mobile-card \.sw__meta \.sw__title\s*\{([\s\S]*?)\}/);
    assert.ok(mobileTitle, "390 移动卡片必须存在受控标题规则");
    assert.match(mobileTitle[1], /-webkit-line-clamp:\s*2\b/, "移动卡片标题限制两行");
    assert.match(mobileTitle[1], /white-space:\s*normal\b/, "长标题必须换行而非单行溢出");
    assert.match(mobileTitle[1], /overflow-wrap:\s*anywhere\b/, "超长连续字符也不得撑破标题宽度");
    assert.match(mobileTitle[1], /overflow:\s*hidden\b/, "超出两行由受控截断隐藏");
    assert.match(mobileTitle[1], /text-overflow:\s*ellipsis\b/, "截断保留省略号");
    // 桌面宽卡规则保持单行高度受控（F5 titleNotGiant <=32），不被移动端多行规则影响
    assert.match(css, /\.sw__grid--wide-cards[\s\S]*?\.sw__card \.sw__card-path\s*\{[\s\S]*?display:\s*block/);
});

test("S-01/S-04: 结果卡命中标签去重 + 确认框安全默认焦点/Tab 闭环/alertdialog", () => {
    const zh = require("../src/i18n/zh-CN.json");
    const en = require("../src/i18n/en.json");
    assert.equal(zh.docSearchSourceTitle, "标题命中");
    assert.equal(en.docSearchSourceTitle, "Title match");
    const confirmSource = readSourceFile("src/runtime/confirm-dialog.ts");
    assert.match(confirmSource, /role", "alertdialog"/, "确认框必须声明 alertdialog");
    assert.match(confirmSource, /aria-describedby/, "确认框必须关联描述文本");
    assert.match(confirmSource, /\(cancelBtn \|\| okBtn\)\?\.focus/, "安全默认焦点必须落在取消键");
    assert.match(confirmSource, /e\.key === "Tab"/, "Tab 必须在取消/确定间闭环");
});

test("D5: 切换器默认键位 ⌥⇧R，旧默认迁移文案双语文案就绪", () => {
    const constants = require("../src/constants.ts");
    assert.equal(constants.DEFAULT_HOTKEY, "⌥⇧R");
    assert.equal(constants.PREVIOUS_DEFAULT_HOTKEY, "⌥⇧S");
    assert.equal(constants.LEGACY_HOTKEY, "⇧⌥S");
    const zh = require("../src/i18n/zh-CN.json");
    const en = require("../src/i18n/en.json");
    assert.match(zh.shortcutBindingsTip, /⌥⇧R/);
    assert.match(en.shortcutBindingsTip, /⌥⇧R/);
    assert.match(zh.hotkeyChangedNotice, /\{x\}/);
    assert.match(en.hotkeyChangedNotice, /\{x\}/);
});

test("SPEED-03: 片段 merge 不覆盖本地 disabledInPublish 发布保护", () => {
    const {planSnippetImport} = require("../src/snippet-import-plan.js");
    const local = [{id: "m1", name: "Old", content: "old", type: "css", enabled: true, disabledInPublish: true}];
    const omitted = planSnippetImport(local, [{id: "m1", name: "New", content: "new", type: "css", enabled: false}], {mode: "merge"});
    assert.equal(omitted.list[0].disabledInPublish, true, "外来条目省略字段时不得清掉本地发布保护");
    const explicitFalse = planSnippetImport(local, [{id: "m1", name: "New", content: "new", type: "css", enabled: false, disabledInPublish: false}], {mode: "merge"});
    assert.equal(explicitFalse.list[0].disabledInPublish, true, "外来 false 不得清掉本地发布保护");
    const explicitTrue = planSnippetImport([{...local[0], disabledInPublish: false}], [{id: "m1", name: "New", content: "new", type: "css", enabled: false, disabledInPublish: true}], {mode: "merge"});
    assert.equal(explicitTrue.list[0].disabledInPublish, true, "外来 true 必须生效（保护只增不减）");
});

test("SPEED-06: escapeBlockRefAnchor 清洗引号/换行/长度并在块引用复制处使用", () => {
    const {escapeBlockRefAnchor} = require("../src/util.js");
    assert.equal(typeof escapeBlockRefAnchor, "function");
    assert.equal(escapeBlockRefAnchor('He said "hi"\nline2'), "He said hi line2");
    assert.equal(escapeBlockRefAnchor("  a\r\nb  "), "a b");
    assert.equal(escapeBlockRefAnchor("emoji 😀 标题"), "emoji 😀 标题");
    assert.equal(escapeBlockRefAnchor(""), "");
    assert.equal(escapeBlockRefAnchor(null), "");
    assert.ok(escapeBlockRefAnchor("x".repeat(500)).length <= 120, "标题必须限长");
    const source = readSourceFile("src/doc-search-ui.ts");
    assert.match(source, /escapeBlockRefAnchor\(title\)/, "预览复制块引用必须走共享转义函数");
    assert.doesNotMatch(source, /copyToClip\(`\(\(\$\{currentRootId\} "\$\{title\}"\)\)`/, "不得再直接拼接未转义标题");
});

test("SPEED-04: 块/待办 SQL LIKE 转义 % _ \\ 且不静默截断关键词", () => {
    const {escapeSqlLike, buildBlockSearchSql, buildTaskSearchSql} = require("../src/penetration-search-orchestration.js");
    assert.equal(typeof escapeSqlLike, "function");
    assert.equal(escapeSqlLike("100%"), "100\\%");
    assert.equal(escapeSqlLike("a_b"), "a\\_b");
    assert.equal(escapeSqlLike("a\\b"), "a\\\\b");
    assert.equal(escapeSqlLike("O'Reilly"), "O''Reilly");
    const blockSql = buildBlockSearchSql("100%_a\\b", {limit: 5});
    assert.ok(blockSql.includes("content LIKE '%100\\%\\_a\\\\b%' ESCAPE '\\'"), blockSql);
    const taskSql = buildTaskSearchSql("50%", {notebookId: "box1", limit: 5});
    assert.ok(taskSql.includes("content LIKE '%50\\%%' ESCAPE '\\'"), taskSql);
    const longNeedle = "a".repeat(80);
    assert.ok(buildBlockSearchSql(longNeedle).includes(longNeedle), "关键词不得静默截断为 64 字");
    const filterSql = buildBlockSearchSql("needle", {notebookId: "box_main"});
    assert.ok(filterSql.includes("box = 'box_main'"), "笔记本 ID 过滤保持字面等值（不按 LIKE 转义）");
});

test("T-W1-12: L0a 小状态写 localStorage（≤50KB）、旧 petal 一次性迁移并清理，大缓存不进 localStorage", async (t) => {
    const store = require("../src/util.js");
    const {MRU_KEY, HISTORY_KEY, CLOSED_HISTORY_KEY, FAV_COLLAPSED_KEY, THUMB_CACHE_KEY, RELATED_SWR_KEY, SETTINGS_KEY} = require("../src/constants.ts");
    assert.deepEqual([...store.DEVICE_LOCAL_KEYS].sort(), [MRU_KEY, HISTORY_KEY, CLOSED_HISTORY_KEY, FAV_COLLAPSED_KEY].sort());
    assert.deepEqual([...store.INDEXEDDB_CACHE_KEYS].sort(), [THUMB_CACHE_KEY, RELATED_SWR_KEY].sort());
    assert.equal(store.isDeviceLocalKey(THUMB_CACHE_KEY), false, "缩略图大缓存严禁归入 localStorage L0a");
    assert.equal(store.isIndexedDbCacheKey(THUMB_CACHE_KEY), true, "缩略图大缓存必须归入 IndexedDB L0b");
    assert.equal(store.isIndexedDbCacheKey(RELATED_SWR_KEY), true, "关联 SWR 大缓存必须归入 IndexedDB L0b");
    const mem = new Map();
    const prevWindow = global.window;
    global.window = {localStorage: {
        getItem: (k) => (mem.has(k) ? mem.get(k) : null),
        setItem: (k, v) => { mem.set(k, String(v)); },
        removeItem: (k) => { mem.delete(k); },
    }};
    t.after(() => { if (prevWindow === undefined) delete global.window; else global.window = prevWindow; });
    const calls = {load: [], save: [], remove: []};
    const legacy = {};
    const hooks = {
        legacyLoad: async (key) => { calls.load.push(key); return Object.prototype.hasOwnProperty.call(legacy, key) ? legacy[key] : null; },
        legacySave: async (key, val) => { calls.save.push(key); legacy[key] = val; },
        legacyRemove: async (key) => { calls.remove.push(key); delete legacy[key]; },
    };
    await store.saveWithDeviceLocal(MRU_KEY, ["a"], hooks);
    assert.deepEqual(calls.save, [], "小状态 key 不得再写同步 petal 目录");
    assert.deepEqual(await store.loadWithDeviceLocal(MRU_KEY, hooks), ["a"]);
    assert.deepEqual(calls.load, [], "本地命中时不得读取或回退同步文件");

    legacy[HISTORY_KEY] = [{key: "20260101000000-aaaaaaa", rootId: "20260101000000-aaaaaaa", title: "Old", ts: 1}];
    const migrated = await store.loadWithDeviceLocal(HISTORY_KEY, hooks);
    assert.equal(migrated.length, 1, "旧同步文件必须一次性迁移");
    assert.deepEqual(calls.remove, [HISTORY_KEY], "迁移成功后必须清理旧同步文件");
    calls.load.length = 0;
    const reloaded = await store.loadWithDeviceLocal(HISTORY_KEY, hooks);
    assert.equal(reloaded.length, 1, "迁移后第二次读取来自 localStorage");
    assert.deepEqual(calls.load, [], "迁移完成后不再读旧同步文件");

    // 收藏折叠态也属小状态：迁移旧 petal 到 localStorage 并清理同步文件
    legacy[FAV_COLLAPSED_KEY] = ["研究"];
    assert.deepEqual(await store.loadWithDeviceLocal(FAV_COLLAPSED_KEY, hooks), ["研究"]);
    assert.ok(calls.remove.includes(FAV_COLLAPSED_KEY), "收藏折叠态旧 petal 文件迁移后必须清理");

    await store.saveWithDeviceLocal(SETTINGS_KEY, {a: 1}, hooks);
    assert.deepEqual(calls.save, [SETTINGS_KEY], "非本机分级 key 继续走同步存储");
    assert.deepEqual(await store.loadWithDeviceLocal(SETTINGS_KEY, hooks), {a: 1}, "非本机分级 key 走 legacyLoad");

    // localStorage 50KB 总限额：单值超限时拒绝写 localStorage 并回落同步存储避免丢数据
    const beforeSaveCount = calls.save.length;
    const oversized = "x".repeat(50 * 1024 + 1);
    const favLocalBefore = mem.get(`siyuan-speed-switch:local:${FAV_COLLAPSED_KEY}`);
    await store.saveWithDeviceLocal(FAV_COLLAPSED_KEY, [oversized], hooks);
    assert.equal(calls.save.length, beforeSaveCount + 1, "超出 50KB 限额时回落同步存储");
    assert.equal(mem.get(`siyuan-speed-switch:local:${FAV_COLLAPSED_KEY}`), favLocalBefore, "超限值不得覆盖 localStorage 已有小状态");
    global.window = {localStorage: {
        getItem: () => null,
        setItem: () => { throw new Error("QuotaExceededError"); },
    }};
    legacy[HISTORY_KEY] = [{key: "20260101000000-bbbbbbb", rootId: "20260101000000-bbbbbbb", title: "Old2", ts: 1}];
    const removeHistoryCountBefore = calls.remove.filter((key) => key === HISTORY_KEY).length;
    const fallback = await store.loadWithDeviceLocal(HISTORY_KEY, hooks);
    assert.equal(fallback[0].title, "Old2", "本地写入失败时保留旧文件读取");
    assert.equal(calls.remove.filter((key) => key === HISTORY_KEY).length, removeHistoryCountBefore,
        "本地写入失败不得删除旧同步文件");
    await store.saveWithDeviceLocal(HISTORY_KEY, [], hooks);
    assert.deepEqual(calls.save.slice(-1), [HISTORY_KEY], "本地不可写时回落同步存储");

    const indexSource = readSourceFile("src/index.ts");
    assert.match(indexSource, /public async loadData\(key: string\): Promise<any>\s*\{[\s\S]*?loadWithDeviceLocal\(/, "入口必须覆盖 loadData 走本机分级存储");
    assert.match(indexSource, /public async saveData\(key: string, data: any\)[\s\S]*?saveWithDeviceLocal\(/, "入口必须覆盖 saveData 走本机分级存储");
});

test("T-W1-12 回归：loadData 缺失（null/undefined）不得把 this.data[key] 写成 null", async () => {
    const indexSource = readSourceFile("src/index.ts");
    assert.match(indexSource, /if \(\(\(isDeviceLocalKey\(key\) && hasDeviceLocalStorage\(\)\) \|\| \(isIndexedDbCacheKey\(key\) && hasIndexedDbCache\(\)\)\) && this\.data && value !== null && value !== undefined\) this\.data\[key\] = value;/,
        "缺失值/存储不可用时必须跳过 this.data 写入，避免迁移演练误报 sw_mru:reset");
    assert.doesNotMatch(indexSource, /if \(isDeviceLocalKey\(key\) && hasDeviceLocalStorage\(\) && this\.data\) this\.data\[key\] = value;/,
        "旧的无值守卫写入形态不得回潮");
    assert.match(indexSource, /this\.storage\?\.noteLoaded\?\.\(key, value\)/, "加载完成必须把已落盘内容登记为哈希基线");
    const smokeSource = readSourceFile("tests/surface-switch-browser-smoke.cjs");
    assert.match(smokeSource, /define:\s*\{__LOG_ENABLED__:\s*"false"\}/, "冒烟 esbuild 必须补日志闸 define");
    const {loadWithDeviceLocal} = require("../src/util.js");
    const {HISTORY_KEY} = require("../src/constants.ts");
    const prevWindow = global.window;
    global.window = {localStorage: {getItem: () => null, setItem: () => {}, removeItem: () => {}}};
    try {
        const value = await loadWithDeviceLocal(HISTORY_KEY, {
            legacyLoad: async () => null,
            legacyRemove: async () => { throw new Error("must not remove when missing"); },
        });
        assert.equal(value, null, "设备本地 key 缺失时返回 null 供调用方跳过写入");
    } finally {
        if (prevWindow === undefined) delete global.window; else global.window = prevWindow;
    }
});
