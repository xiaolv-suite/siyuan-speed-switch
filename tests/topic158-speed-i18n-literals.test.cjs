"use strict";

// topic#158 WP4：雷切用户可见中文字面量扫描 + 只降不增基线门禁 + 本批双语键接线回归。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {spawnSync} = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const scanner = require("../scripts/check-i18n-literals.cjs");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const zh = JSON.parse(read("src/i18n/zh-CN.json"));
const en = JSON.parse(read("src/i18n/en.json"));
const BASELINE = path.join(ROOT, "tests", "fixtures", "i18n-literals-baseline.json");

const NEW_KEYS = {
    searchEncryptedLockedNotice: {
        zh: "{x} 个加密笔记本已锁定，未参与全库检索",
        en: "{x} encrypted notebook(s) locked and excluded from full-library search",
    },
    searchTaskUntitled: {zh: "未命名任务", en: "Untitled task"},
    searchTodayTaskView: {zh: "今日任务视界", en: "Today's task view"},
    searchTaskPriorityHigh: {zh: "🔥高优", en: "🔥High priority"},
    mobileViewAllUnsupported: {
        zh: "手机端暂不支持原生搜索页签，请直接使用上方筛选缩窄结果",
        en: "Native search tabs are not supported on mobile; use the filters above to narrow results.",
    },
    mobileEntryModeSwitched: {zh: "已切换至: {x}", en: "Switched to: {x}"},
};

test("topic#158 雷切：中文字面量基线快照存在且只降不增（总数与逐文件均不得超过基线）", () => {
    assert.ok(fs.existsSync(BASELINE), "缺少 tests/fixtures/i18n-literals-baseline.json，请运行 node scripts/check-i18n-literals.cjs --write-baseline");
    const baseline = JSON.parse(fs.readFileSync(BASELINE, "utf8"));
    assert.equal(baseline.version, 1);
    assert.ok(baseline.total > 0 && Object.keys(baseline.files || {}).length > 0, "基线不能为空");
    const current = scanner.scan();
    const result = scanner.compareWithBaseline(current, baseline);
    assert.deepEqual(result.increased, [], "以下文件新增了中文硬编码字面量：\n" + result.increased.map((x) => `${x.file}: ${x.before} -> ${x.after}`).join("\n"));
    assert.ok(current.total <= baseline.total, `当前 ${current.total} 处超过基线 ${baseline.total} 处`);
    // 基线快照必须与当前实际一致（防止只改代码不更新基线，或基线伪造得过松）。
    assert.equal(current.total, baseline.total, "代码已减少中文硬编码字面量时，请用 --write-baseline 同步收紧基线");
});

test("topic#158 雷切：扫描器口径自测（AST 跳过注释/日志/import/URL/纯符号，保留文案/模板片段）", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sw-i18n-scan-"));
    const file = path.join(dir, "sample.ts");
    fs.writeFileSync(file, [
        '// 行注释里的中文不计入',
        '/* 块注释里的中文也不计入 */',
        'import { x } from "模块路径";',
        'console.log("日志中文");',
        'logger.warn("告警中文");',
        'const a = "用户文案";',
        'const b = `模板前缀 ${x} 模板后缀`;',
        'const url = "https://example.com/中文路径";',
        'const pureSymbol = "：、";',
        'const obj = { name: "设置标签" };',
    ].join("\n"), "utf8");
    try {
        const hits = scanner.collectFileHits(file);
        const texts = hits.map((h) => h.text).sort();
        assert.deepEqual(texts, ["模板前缀", "模板后缀", "用户文案", "设置标签"].sort());
        assert.equal(hits.length, 4);
    } finally {
        fs.rmSync(dir, {recursive: true, force: true});
    }
});

test("topic#158 雷切：本批 6 个新双语键齐全、占位符一致、en 无 CJK；旧硬编码已换为 this.i18n 引用", () => {
    assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort(), "zh-CN 与 en key 集合必须一致");
    const placeholders = (s) => (s.match(/\{[a-zA-Z0-9_]+\}/g) || []).sort();
    for (const [key, expected] of Object.entries(NEW_KEYS)) {
        assert.equal(zh[key], expected.zh, `zh.${key} 值不符`);
        assert.equal(en[key], expected.en, `en.${key} 值不符`);
        assert.doesNotMatch(en[key], /[\u3400-\u9fff]/, `en.${key} 不得含中文`);
        assert.deepEqual(placeholders(zh[key]), placeholders(en[key]), `${key} 中英占位符不一致`);
    }

    const docSearch = read("src/doc-search-ui.ts");
    for (const key of ["searchEncryptedLockedNotice", "searchTaskUntitled", "searchTodayTaskView", "searchTaskPriorityHigh", "mobileViewAllUnsupported", "searchModeTask"]) {
        assert.ok(docSearch.includes(`this.i18n.${key}`), `doc-search-ui.ts 缺少 this.i18n.${key}`);
    }
    for (const removed of [
        "个加密笔记本已锁定，未参与全库检索",
        't.title || "未命名任务"',
        "今日任务视界 · ${",
        '"🔥高优" : "待办"',
        'mobileViewAllUnsupported || "手机端暂不支持原生搜索页签',
        'docSearchPreviewMetaTitle || "文档概览与快捷操作"',
        'docSearchPreviewWordCount || "字数约 {n}"',
        'docSearchPreviewBlockCount || "块数 {n}"',
        'docSearchCopyBlockRef || "复制块引用"',
        'docSearchCopyLink || "复制超链接"',
        'docSearchCopyLinkDone || "已复制思源协议超链接"',
        'docSearchNoValidNotebookDoc || "未检测到有效的文档笔记本关联"',
    ]) {
        assert.ok(!docSearch.includes(removed), `doc-search-ui.ts 仍含旧硬编码/回退：${removed}`);
    }
    const settings = read("src/settings-sections.ts");
    assert.ok(settings.includes("this.i18n.mobileEntryModeSwitched"), "settings-sections.ts 未接入 mobileEntryModeSwitched");
    assert.ok(!settings.includes("`已切换至: ${"), "settings-sections.ts 仍硬编码切换提示");
});

test("topic#158 雷切：CLI 门禁退出码与 --json 输出可用", () => {
    const run = spawnSync(process.execPath, [path.join(ROOT, "scripts", "check-i18n-literals.cjs"), "--json"], {
        cwd: ROOT,
        encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    const payload = JSON.parse(run.stdout);
    assert.equal(payload.ok, true);
    assert.equal(payload.total, payload.baselineTotal);
    assert.deepEqual(payload.increased, []);
});
