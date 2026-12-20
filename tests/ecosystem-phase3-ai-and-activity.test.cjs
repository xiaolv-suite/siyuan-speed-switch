const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {JSDOM} = require("jsdom");
const {readSourceText} = require("./source-scan.cjs");

test("lvActivity 生态流：广播活动、检索今日记录与格式化为 Markdown", () => {
    const dom = new JSDOM("<!doctype html><html><body></body></html>");
    global.window = dom.window;
    delete dom.window.__LV_ACTIVITY_STREAM__;

    const {lvActivity} = require("../src/libs/lv-notice-kit.ts");

    let receivedActivity = null;
    const unsub = lvActivity.onActivity((item) => {
        receivedActivity = item;
    });

    lvActivity.record({
        source: "雷切",
        category: "note",
        title: "保存切片集合「架构思考」",
        detail: "写入 5 条切片",
        linkBlockId: "20261103000000-block123",
    });

    assert.ok(receivedActivity, "活动订阅者必须收到广播事件");
    assert.equal(receivedActivity.source, "雷切");
    assert.equal(receivedActivity.title, "保存切片集合「架构思考」");

    const todayRecords = lvActivity.getTodayRecords();
    assert.equal(todayRecords.length, 1);
    assert.equal(todayRecords[0].title, "保存切片集合「架构思考」");

    const md = lvActivity.formatAsMarkdown();
    assert.match(md, /### 🐴 小驴全家桶 · 今日活动汇编/);
    assert.match(md, /\[雷切\] 💡 保存切片集合「架构思考」/);
    assert.match(md, /siyuan:\/\/blocks\/20261103000000-block123|\(\(20261103000000-block123(?:\s+"[^"]*")?\)\)/);

    unsub();
    delete global.window;
    dom.window.close();
});

test("lvAi 统一网关：配置共享凭据与未配置时的防护拦截", async () => {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {url: "http://127.0.0.1"});
    global.window = dom.window;
    global.document = dom.window.document;
    global.localStorage = dom.window.localStorage;
    delete dom.window.__LV_AI_GATEWAY__;
    delete dom.window.__LV_KIT_CHUNK_INSTANCES__;
    delete dom.window.__LV_KIT_CHUNK_PROMISES__;

    const {lvAi} = require("../src/libs/lv-notice-kit.ts");

    // 默认未配置时应拒绝并给出友好指引
    await assert.rejects(
        async () => {
            await lvAi.chat({
                source: "雷切",
                messages: [{role: "user", content: "hello"}],
            });
        },
        /未配置共享 API Key/,
        "未配置 Key 时应安全阻断",
    );

    const origFetch = globalThis.fetch;
    let setSecretsCalls = 0;
    let secretItems = [];
    globalThis.fetch = async (url, init = {}) => {
        if (String(url).includes("/api/system/getConf")) {
            return { ok: true, status: 200, json: async () => ({ code: 0, data: { conf: { secrets: { items: secretItems.map((it) => ({ ...it })) } } } }) };
        }
        if (String(url).includes("/api/setting/setSecrets")) {
            setSecretsCalls += 1;
            try {
                const body = typeof init.body === "string" ? JSON.parse(init.body) : null;
                if (body && Array.isArray(body.items)) secretItems = body.items.map((it) => ({ ...it }));
            } catch { /* ignore */ }
            return { ok: true, status: 200, json: async () => ({ code: 0, data: { items: secretItems.map((it) => ({ ...it })) } }) };
        }
        return { ok: true, status: 200, json: async () => ({ code: 0, data: {} }) };
    };
    try {
        // jsdom 测试环境按生产 IIFE 方式预载真实 public/lv-kit-ai-hub.js
        const aiHubChunkCode = require("node:fs").readFileSync(path.resolve(__dirname, "../public/lv-kit-ai-hub.js"), "utf8");
        new Function(aiHubChunkCode)();

        lvAi.setConfig({
            endpoint: "https://api.deepseek.com/v1",
            apiKey: "sk-test-token",
            model: "deepseek-chat",
        });
        await lvAi.waitForLegacyMigration();
        await new Promise((r) => setTimeout(r, 20));

        const cfg = lvAi.getConfig();
        assert.equal(setSecretsCalls, 1);
        assert.equal(cfg.apiKey, undefined);
        assert.equal(cfg.hasSecret, true);
        assert.equal(cfg.secretSlot, "lv_ai_secret_tier2_apikey");
        assert.equal(cfg.model, "deepseek-chat");
        assert.equal((dom.window.localStorage.getItem("lv_ai_shared_config") || "").includes("sk-test-token"), false);
    } finally {
        globalThis.fetch = origFetch;
        delete global.document;
        delete global.window;
        delete global.localStorage;
        dom.window.close();
    }
});

test("T-Phase3 源码契约：灾备恢复必须广播 lvActivity 活动记录，且保留活动流入口", () => {
    const root = path.resolve(__dirname, "..");
    const indexSource = readSourceText(path.join(root, "src", "index.ts"));

    assert.match(
        indexSource,
        /lvActivity\.record\s*\(\s*\{\s*source:\s*["']雷切["']\s*,\s*category:\s*["']note["']/,
        "雷切关键写操作必须广播 lvActivity 活动",
    );

    assert.match(
        indexSource,
        /openActivityStreamDialog\s*\(\s*\)/,
        "雷切必须提供 openActivityStreamDialog 预览弹窗入口",
    );
});

test("T-Phase3 门禁负向验证：未配置活动记录时 formatAsMarkdown 给出空态提示", () => {
    const dom = new JSDOM("<!doctype html><html><body></body></html>");
    global.window = dom.window;
    delete dom.window.__LV_ACTIVITY_STREAM__;

    const {lvActivity} = require("../src/libs/lv-notice-kit.ts");
    const emptyMd = lvActivity.formatAsMarkdown();
    assert.match(emptyMd, /今日暂无小驴生态活动记录/);

    delete global.window;
    dom.window.close();
});
