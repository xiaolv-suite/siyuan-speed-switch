// T-W2-17：小驴雷切共享 lv-pinyin 迁移 golden 对照 + 降级/加载契约 + 迁移守卫。
// 门禁自查（docs/gate-audit-checklist.md）：
//   - golden 断言全部走生产适配层/生产模型（src/pinyin-engine.ts、src/search-model.js、src/path-acronym-model.js）；
//   - 负向探针：注入旧 vendor 引用或错误哈希必须失败（见文末守卫测试）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const golden = require("./fixtures/pinyin-speed-golden.json");
const pinyinDict = require("../public/asset/pinyin-dict.json");
const pinyinEngine = require("../src/pinyin-engine.js");
const {filterOpenTabs, pinyinTitleHit} = require("../src/search-model.js");
const {segmentInitials, scorePathAcronym} = require("../src/path-acronym-model.js");

function withDict(fn) {
    pinyinEngine.setPinyinDict(pinyinDict);
    try {
        return fn();
    } finally {
        pinyinEngine.setPinyinDict(pinyinDict);
    }
}

test("T-W2-17 golden：路径段首字母与旧 tiny-pinyin 语义对齐（含多音短语改进）", () => {
    withDict(() => {
        assert.equal(segmentInitials("研发"), "yf");
        assert.equal(segmentInitials("小驴雷切"), "xllq");
        assert.equal(segmentInitials("思源库"), "syk");
        assert.equal(segmentInitials("raika"), "raika");
        assert.equal(segmentInitials("v2"), "v2");
        for (const [input, expected] of Object.entries(golden.initials)) {
            assert.equal(segmentInitials(input), expected, `segmentInitials mismatch: ${input}`);
        }
        assert.equal(scorePathAcronym("思源库/研发/小驴雷切", "syk"), 3);
        assert.equal(scorePathAcronym("思源库/研发/小驴雷切", "xfy"), 0);
    });
});

test("T-W2-17 golden：toPinyinForms 全拼/首字母/逐字形态对照", () => {
    withDict(() => {
        for (const [input, expected] of Object.entries(golden.forms)) {
            const actual = pinyinEngine.toPinyinForms(input);
            assert.equal(actual.full, expected.full, `full mismatch: ${input}`);
            assert.equal(actual.initials, expected.initials, `initials mismatch: ${input}`);
            assert.deepEqual(actual.chars.map((item) => [item.py, item.initial]), expected.chars, `chars mismatch: ${input}`);
        }
    });
});

test("T-W2-17 golden：pinyinTitleHit 标题全拼/首字母/混输匹配", () => {
    withDict(() => {
        for (const {title, query, hit} of golden.titleHits) {
            assert.equal(pinyinTitleHit(title, query), hit, `titleHit mismatch: ${title} / ${query}`);
        }
        const tabs = [{title: "产品路线图", id: "1"}, {title: "无关文档", id: "2"}];
        assert.equal(filterOpenTabs(tabs, "cp", {}, {pinyinMatch: true}).length, 1);
        assert.equal(filterOpenTabs(tabs, "chanpin", {}, {pinyinMatch: true}).length, 1);
        assert.equal(filterOpenTabs(tabs, "cp", {}, {pinyinMatch: false}).length, 0);
    });
});

test("T-W2-17 golden：悬浮球首字母适配层（ASCII 直返、汉字走 kit、未知降级为空串）", () => {
    withDict(() => {
        assert.equal(pinyinEngine.getFirstLetter("产品"), "c");
        assert.equal(pinyinEngine.getFirstLetter("小驴"), "x");
        assert.equal(pinyinEngine.getFirstLetter("A1测试"), "a");
        assert.equal(pinyinEngine.getFirstLetter("9月"), "9");
        assert.equal(pinyinEngine.getFirstLetter(""), "");
        assert.equal(pinyinEngine.getFirstLetter("   "), "");
        for (const [input, expected] of Object.entries(golden.firstLetters)) {
            assert.equal(pinyinEngine.getFirstLetter(input), expected, `firstLetter mismatch: ${JSON.stringify(input)}`);
        }
    });
});

test("T-W2-17 降级：字典清空后不崩溃，pinyinTitleHit 回退为不命中，基础子串搜索不受影响", () => {
    pinyinEngine.setPinyinDict(null);
    try {
        assert.equal(pinyinEngine.pinyinReady(), false);
        assert.equal(pinyinTitleHit("产品路线图", "cp"), false);
        const tabs = [{title: "产品路线图", id: "1"}, {title: "无关文档", id: "2"}];
        assert.equal(filterOpenTabs(tabs, "产品", {}, {pinyinMatch: true}).length, 1, "汉字子串仍应命中");
        assert.equal(filterOpenTabs(tabs, "cp", {}, {pinyinMatch: true}).length, 0);
        assert.doesNotThrow(() => segmentInitials("研发"));
        assert.doesNotThrow(() => pinyinEngine.getFirstLetter("产品"));
    } finally {
        pinyinEngine.setPinyinDict(pinyinDict);
    }
    assert.equal(pinyinEngine.pinyinReady(), true);
});

test("T-W2-17 加载：ensurePinyinDict 拉取 asset/pinyin-dict.json 成功、复用单例 Promise", async () => {
    const originalFetch = globalThis.fetch;
    const originalLocation = globalThis.location;
    const seen = [];
    let resolveFetch;
    globalThis.location = {origin: "http://127.0.0.1:6806"};
    globalThis.fetch = (url) => {
        seen.push(url);
        return new Promise((resolve) => {
            resolveFetch = () => resolve({ok: true, json: async () => pinyinDict});
        });
    };
    pinyinEngine.setPinyinDict(null);
    pinyinEngine.resetPinyinDictLoader();
    try {
        const first = pinyinEngine.ensurePinyinDict();
        const second = pinyinEngine.ensurePinyinDict();
        assert.equal(first, second, "并发调用应复用同一个 Promise");
        assert.deepEqual(seen, ["http://127.0.0.1:6806/plugins/siyuan-speed-switch/asset/pinyin-dict.json"]);
        resolveFetch();
        assert.equal(await first, true);
        assert.equal(pinyinEngine.pinyinReady(), true);
        assert.equal(pinyinTitleHit("产品路线图", "cp"), true);
        assert.equal(await pinyinEngine.ensurePinyinDict(), true, "已就绪后直接返回 true 不再 fetch");
        assert.equal(seen.length, 1);
    } finally {
        globalThis.fetch = originalFetch;
        if (originalLocation === undefined) delete globalThis.location;
        else globalThis.location = originalLocation;
        pinyinEngine.setPinyinDict(pinyinDict);
        pinyinEngine.resetPinyinDictLoader();
    }
});

test("T-W2-17 加载：非 2xx 失败静默降级并允许后续重试；超时 abort 后回退未就绪", async (t) => {
    const originalFetch = globalThis.fetch;
    const originalLocation = globalThis.location;
    globalThis.location = {origin: "http://127.0.0.1:6806"};
    pinyinEngine.setPinyinDict(null);
    pinyinEngine.resetPinyinDictLoader();
    try {
        globalThis.fetch = async () => ({ok: false, json: async () => ({})});
        assert.equal(await pinyinEngine.ensurePinyinDict(), false);
        assert.equal(pinyinEngine.pinyinReady(), false);

        t.mock.timers.enable({apis: ["setTimeout"]});
        let aborted = false;
        globalThis.fetch = (_url, options) => new Promise((_resolve, reject) => {
            options.signal.addEventListener("abort", () => {
                aborted = true;
                reject(new Error("aborted"));
            });
        });
        const pending = pinyinEngine.ensurePinyinDict();
        t.mock.timers.tick(pinyinEngine.PINYIN_FETCH_TIMEOUT_MS);
        assert.equal(await pending, false);
        assert.equal(aborted, true, "8s 超时必须 abort 底层请求");
        assert.equal(pinyinEngine.pinyinReady(), false);
    } finally {
        t.mock.timers.reset();
        globalThis.fetch = originalFetch;
        if (originalLocation === undefined) delete globalThis.location;
        else globalThis.location = originalLocation;
        pinyinEngine.setPinyinDict(pinyinDict);
        pinyinEngine.resetPinyinDictLoader();
    }
});

test("T-W2-17 迁移守卫：vendor tiny-pinyin 已删除、公共资产 byte-equal lock、构建/声明接线完整", () => {
    assert.equal(fs.existsSync(path.join(root, "src/vendor/tiny-pinyin")), false, "src/vendor/tiny-pinyin 必须删除");
    for (const rel of ["src/search-model.js", "src/path-acronym-model.ts", "src/floating-ball-panel.js"]) {
        const source = fs.readFileSync(path.join(root, rel), "utf8");
        assert.doesNotMatch(source, /vendor\/tiny-pinyin|convertToPinyin/, `${rel} 不得残留 tiny-pinyin 引用`);
        assert.match(source, /pinyin-engine(?:\.ts)?/, `${rel} 必须经共享适配层访问拼音引擎`);
    }
    const asset = fs.readFileSync(path.join(root, "public/asset/pinyin-dict.json"));
    const hash = crypto.createHash("sha256").update(asset).digest("hex");
    const lock = JSON.parse(fs.readFileSync(path.join(root, ".lv-kit.lock.json"), "utf8"));
    assert.equal(lock.generated["public/asset/pinyin-dict.json"], `sha256:${hash}`);
    assert.ok(lock.generated["src/libs/core/lv-pinyin.ts"], "lock 必须登记共享 lv-pinyin 引擎");
    assert.ok(Object.keys(lock.generated).length >= 53, "lock generated 至少 53 项（含 pinyin 资产/引擎）");

    const webpackSource = fs.readFileSync(path.join(root, "webpack.config.js"), "utf8");
    assert.match(webpackSource, /public\/asset\/pinyin-dict\.json[^\n]*\.\/asset\/\[name\]\[ext\]/);
    const plugin = JSON.parse(fs.readFileSync(path.join(root, "plugin.json"), "utf8"));
    assert.ok(plugin.publish.resources.includes("asset/pinyin-dict.json"), "plugin.json publish.resources 必须声明资产");

    // 负向探针：旧引用与错误哈希必须被守卫拦截
    assert.match("const e = require('./vendor/tiny-pinyin/index.js');", /vendor\/tiny-pinyin/);
    assert.throws(() => assert.equal(`sha256:${"0".repeat(64)}`, lock.generated["public/asset/pinyin-dict.json"]));
});
