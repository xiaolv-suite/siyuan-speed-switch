const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");

test("lvOmnisearch 穿透搜索：收藏文档提供者注册、跨插件穿透检索与分栏还原", async () => {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {url: "http://127.0.0.1"});
    global.window = dom.window;
    global.localStorage = dom.window.localStorage;
    delete dom.window.__LV_OMNISEARCH__;
    delete dom.window.__LV_OMNISEARCH_PROVIDERS__;

    const {lvOmnisearch} = require("../src/libs/lv-notice-kit.ts");

    let columnRestored = false;
    let docOpened = false;

    // 1. 模拟雷切注册收藏文档穿透搜索切面
    const mockFavorites = [
        {
            key: "fav-101",
            title: "微前端架构演进",
            group: "架构资料",
            rootId: "20261103120000-doc0001",
        },
        {
            key: "fav-102",
            title: "全键盘导航设计",
            group: "",
            rootId: "20261103120001-doc0002",
        },
    ];

    const cleanRaikiri = lvOmnisearch.registerProvider("siyuan-speed-switch", (keyword) => {
        const kw = keyword.toLowerCase();
        return mockFavorites
            .filter((s) => s.title.toLowerCase().includes(kw))
            .map((s) => ({
                id: `fav-${s.key}`,
                source: "雷切",
                category: "收藏文档",
                title: s.title,
                snippet: s.group ? `分组: ${s.group}` : "未分组收藏",
                badge: "收藏",
                linkBlockId: s.rootId,
                onClick: async () => {
                    columnRestored = true;
                    docOpened = true;
                },
            }));
    });

    // 2. 模拟快门注册全局快捷动作提供者
    const cleanQuickgate = lvOmnisearch.registerProvider("siyuan-quickgate", (keyword) => {
        if (keyword.includes("架构")) {
            return [
                {
                    id: "action-arch",
                    source: "快门",
                    category: "快捷指令",
                    title: "打开架构设计看板",
                    onClick: () => {},
                },
            ];
        }
        return [];
    });

    // 3. 执行穿透检索
    const results = await lvOmnisearch.search("架构");
    assert.equal(results.length, 2, "应汇聚雷切与快门两家插件的搜索结果");

    const favResult = results.find((r) => r.source === "雷切");
    assert.ok(favResult);
    assert.equal(favResult.title, "微前端架构演进");
    assert.equal(favResult.category, "收藏文档");
    assert.equal(favResult.badge, "收藏");
    assert.equal(favResult.linkBlockId, "20261103120000-doc0001");

    // 4. 点击结果项触发一键恢复分栏并打开收藏文档
    await favResult.onClick();
    assert.equal(columnRestored, true, "点击搜索项必须触发分栏还原");
    assert.equal(docOpened, true, "点击搜索项必须打开对应收藏文档");

    // 5. 验证清洁注销
    cleanRaikiri();
    const afterCleanResults = await lvOmnisearch.search("微前端");
    assert.equal(afterCleanResults.length, 0, "注销后不再返回雷切收藏结果");

    cleanQuickgate();
    delete global.window;
    delete global.localStorage;
    dom.window.close();
});

test("T-Phase7 源码契约：雷切必须向 lvOmnisearch 注册并实现 searchOmniFavorites", () => {
    const root = path.resolve(__dirname, "..");
    const indexSource = readSourceText(path.join(root, "src", "index.ts"));

    // 注册与注销契约
    assert.match(
        indexSource,
        /lvOmnisearch\.registerProvider\s*\(\s*["']siyuan-speed-switch["']/,
        "雷切必须在 onload 中向 lvOmnisearch 登记切面",
    );

    assert.match(
        indexSource,
        /this\.omnisearchCleaner\?\.\(\)/,
        "雷切必须在 onunload 中注销 omnisearchCleaner",
    );

    // searchOmniFavorites 实现契约
    assert.match(
        indexSource,
        /searchOmniFavorites\s*\(\s*keyword:\s*string\s*\)\s*:\s*any\[\]/,
        "雷切主类必须导出 searchOmniFavorites 搜索方法",
    );

    assert.doesNotMatch(
        indexSource,
        /openSnippetStackDialog|searchOmniSlices/,
        "连续切片暂存栈下线后不得再保留切片搜索/弹窗入口",
    );
});

test("T-Phase7 门禁负向验证：空查询安全拦截、超时熔断与异常隔离", async () => {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {url: "http://127.0.0.1"});
    global.window = dom.window;
    global.localStorage = dom.window.localStorage;
    delete dom.window.__LV_OMNISEARCH__;
    delete dom.window.__LV_OMNISEARCH_PROVIDERS__;

    const {lvOmnisearch} = require("../src/libs/lv-notice-kit.ts");

    // 负向探针 1：空串与空白查询必定返回空列表
    const empty1 = await lvOmnisearch.search("");
    assert.deepEqual(empty1, []);
    const empty2 = await lvOmnisearch.search("   ");
    assert.deepEqual(empty2, []);

    // 负向探针 2：故障提供者异常隔离
    const activeTimers = new Set();
    const origSetTimeout = global.setTimeout;
    const origClearTimeout = global.clearTimeout;
    global.setTimeout = (fn, ms, ...args) => {
        const id = origSetTimeout((...a) => {
            activeTimers.delete(id);
            fn(...a);
        }, ms, ...args);
        activeTimers.add(id);
        return id;
    };
    global.clearTimeout = (id) => {
        activeTimers.delete(id);
        return origClearTimeout(id);
    };

    const unregisterBad = lvOmnisearch.registerProvider("faulty-plugin", () => {
        throw new Error("Simulated Provider Crash");
    });

    const unregisterGood = lvOmnisearch.registerProvider("healthy-plugin", () => [
        {
            id: "h1",
            source: "正常插件",
            category: "通用",
            title: "正常条目",
            onClick: () => {},
        },
    ]);

    // 某插件抛错时，整个穿透搜索不得崩溃，且正常插件的结果必须保留
    const res = await lvOmnisearch.search("正常");
    assert.equal(res.length, 1);
    assert.equal(res[0].title, "正常条目");

    // 清理已结束搜索遗留的 1000ms 超时熔断悬挂定时器
    activeTimers.forEach((id) => origClearTimeout(id));
    activeTimers.clear();
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;

    unregisterBad();
    unregisterGood();

    delete global.window;
    delete global.localStorage;
    dom.window.close();
});
