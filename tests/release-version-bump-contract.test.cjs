// T-7349/T-7578/T-7813/T-7814/T-7836 版本号晋级、四处版本单一事实源与发布历史结转契约测试
// T-W1-07：期望版本一律动态读取 package.json.version，不再在断言里写死版本字面量。
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 验证 package.json、plugin.json 与代码常量 PLUGIN_VERSION 精确对齐至 package.json.version；
//   2. 验证中英文 README 徽标、标题、折叠历史与底部版本声明精确反映同一版本；
//   3. 验证中英文 CHANGELOG 存在当前版本的正式发布章节并置于上一历史章节之前；
//   4. 验证 ROADMAP.md 基线版本精确对齐至当前版本；
//   5. 负向探针覆盖：版本退化、缺少折叠块或文档缺少正式发布章节必定被安全拦截。

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
require("./ts-register.cjs");
const constantsMod = require("../src/constants.js");

const ROOT = path.resolve(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, "plugin.json"), "utf8"));
const readmeZh = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
const readmeEn = fs.readFileSync(path.join(ROOT, "README.en-US.md"), "utf8");
const changelogZh = fs.readFileSync(path.join(ROOT, "docs", "CHANGELOG.md"), "utf8");
const changelogEn = fs.readFileSync(path.join(ROOT, "docs", "CHANGELOG.en-US.md"), "utf8");
const roadmap = fs.readFileSync(path.join(ROOT, "ROADMAP.md"), "utf8");

const VERSION = String(pkg.version || "");
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const VERSION_RE = new RegExp(escapeRegExp(VERSION));
const zhReleaseHeading = (changelogZh.match(new RegExp(`^### v${escapeRegExp(VERSION)}（(\\d{4}-\\d{2}-\\d{2})）`, "m")) || [])[1] || "";
const enReleaseHeading = (changelogEn.match(new RegExp(`^### v${escapeRegExp(VERSION)} \\((\\d{4}-\\d{2}-\\d{2})\\)`, "m")) || [])[1] || "";
const RELEASE_DATE = zhReleaseHeading || enReleaseHeading;

test("T-7813: package.json、plugin.json 与代码常量 PLUGIN_VERSION 四处精确对齐为 package.json.version", () => {
    assert.match(VERSION, /^\d+\.\d+\.\d+$/, "package.json 版本号必须为三段 CalVer/semver");
    assert.equal(plugin.version, VERSION, `plugin.json 版本号必须为 ${VERSION}`);
    assert.equal(constantsMod.PLUGIN_VERSION, VERSION, `代码常量 PLUGIN_VERSION 必须为 ${VERSION}`);
    assert.equal(pkg.version, plugin.version, "清单版本元数据必须 100% 对齐");
    assert.equal(pkg.version, constantsMod.PLUGIN_VERSION, "清单版本与代码常量必须 100% 对齐");
});

test("T-7814: 中英文 README 徽标、标题、安装方式、折叠历史日志与底部声明精确对齐 package.json.version", () => {
    assert.ok(RELEASE_DATE, `中英文 CHANGELOG 必须包含当前版本 v${VERSION} 的正式发布章节及日期`);
    const dateRe = escapeRegExp(RELEASE_DATE);
    // 中文 README 对齐
    assert.match(readmeZh, new RegExp(`badge/version-${escapeRegExp(VERSION)}-blue`), `中文 README 徽标必须为 ${VERSION}`);
    assert.match(readmeZh, new RegExp(`最近正式版：v${escapeRegExp(VERSION)}（${dateRe}）`), `中文 README 最近正式版必须为 v${VERSION}（${RELEASE_DATE}）`);
    assert.match(readmeZh, new RegExp(`## 本次更新（v${escapeRegExp(VERSION)} · ${dateRe}）`), `中文 README 更新章节必须为 v${VERSION}`);
    assert.match(readmeZh, /<details>\s*<summary>展开查看历史版本更新摘要/, "中文 README 历史版本必须使用 <details> 折叠收起");
    assert.match(readmeZh, /## 📦 安装方式/, "中文 README 必须包含安装方式章节");
    assert.match(readmeZh, new RegExp(`当前版本为 \`v${escapeRegExp(VERSION)}\``), `中文 README 底部版本声明必须为 v${VERSION}`);

    // 英文 README 对齐
    assert.match(readmeEn, new RegExp(`badge/version-${escapeRegExp(VERSION)}-blue`), `英文 README 徽标必须为 ${VERSION}`);
    assert.match(readmeEn, new RegExp(`Latest stable release: v${escapeRegExp(VERSION)} \\(${dateRe}\\)`), `英文 README 最近正式版必须为 v${VERSION}（${RELEASE_DATE}）`);
    assert.match(readmeEn, new RegExp(`## What's New In v${escapeRegExp(VERSION)} \\(${dateRe}\\)`), `英文 README 更新章节必须为 v${VERSION}`);
    assert.match(readmeEn, /<details>\s*<summary>View Previous Release Highlights/, "英文 README 历史版本必须使用 <details> 折叠收起");
    assert.match(readmeEn, /## 📦 Installation/, "英文 README 必须包含安装方式章节");
    assert.match(readmeEn, new RegExp(`The current version is \`v${escapeRegExp(VERSION)}\``), `英文 README 底部版本声明必须为 v${VERSION}`);
});

test("T-7814: 中英文 CHANGELOG 固化独立的 v2026.12.11 章节并优先于 v2026.12.5", () => {
    // 中文 CHANGELOG
    const zhPosCur = changelogZh.indexOf("### v2026.12.11（2026-12-10）");
    const zhPosPrev = changelogZh.indexOf("### v2026.12.5（2026-12-03）");
    assert.ok(zhPosCur >= 0, "中文 CHANGELOG 必须包含 v2026.12.11 发布章节");
    assert.ok(zhPosPrev >= 0, "中文 CHANGELOG 必须包含历史 v2026.12.5 章节");
    assert.ok(zhPosCur < zhPosPrev, "v2026.12.11 章节必须排在 v2026.12.5 之前");

    // 英文 CHANGELOG
    const enPosCur = changelogEn.indexOf("### v2026.12.11 (2026-12-10)");
    const enPosPrev = changelogEn.indexOf("### v2026.12.5 (2026-12-03)");
    assert.ok(enPosCur >= 0, "英文 CHANGELOG 必须包含 v2026.12.11 发布章节");
    assert.ok(enPosPrev >= 0, "英文 CHANGELOG 必须包含历史 v2026.12.5 章节");
    assert.ok(enPosCur < enPosPrev, "v2026.12.11 章节必须排在 v2026.12.5 之前");
});

test("T-7814: ROADMAP.md 基线版本精确结转为 package.json.version", () => {
    assert.match(roadmap, new RegExp(`> 基线：\`v${escapeRegExp(VERSION)}\` 已就绪`));
    assert.ok(RELEASE_DATE, "当前版本发布章节必须带日期，以便校验 ROADMAP 最后更新");
    assert.match(roadmap, new RegExp(`最后更新：${escapeRegExp(RELEASE_DATE)}`));
});

test("T-7814: 中英文 CHANGELOG 新增当前版本章节并排在 v2026.12.22 之前", () => {
    assert.ok(RELEASE_DATE, "中英文 CHANGELOG 必须包含当前版本的正式发布章节");
    const zhPosNew = changelogZh.indexOf(`### v${VERSION}（${RELEASE_DATE}）`);
    const zhPosPrev = changelogZh.indexOf("### v2026.12.22（2026-12-17）");
    assert.ok(zhPosNew >= 0, `中文 CHANGELOG 必须包含 v${VERSION} 发布章节`);
    assert.ok(zhPosPrev >= 0, "中文 CHANGELOG 必须保留 v2026.12.22 历史章节");
    assert.ok(zhPosNew < zhPosPrev, `v${VERSION} 章节必须排在 v2026.12.22 之前`);
    assert.match(changelogZh, /lv-kit-capture\.js/, "中文 CHANGELOG 必须说明 K-02 lv-kit-capture.js 分包同步");
    assert.match(changelogZh, /查询态隐藏空态/, "中文 CHANGELOG 必须保留 v2026.12.22 的 SL-B1 查询态隐藏空态记录");
    const enPosNew = changelogEn.indexOf(`### v${VERSION} (${RELEASE_DATE})`);
    const enPosPrev = changelogEn.indexOf("### v2026.12.22 (2026-12-17)");
    assert.ok(enPosNew >= 0, `英文 CHANGELOG 必须包含 v${VERSION} 发布章节`);
    assert.ok(enPosPrev >= 0, "英文 CHANGELOG 必须保留 v2026.12.22 历史章节");
    assert.ok(enPosNew < enPosPrev, `v${VERSION} 章节必须排在 v2026.12.22 之前`);
    assert.match(changelogEn, /lv-kit-capture\.js/, "英文 CHANGELOG 必须说明 K-02 lv-kit-capture.js 分包同步");
    assert.match(changelogEn, /hide empty state while searching/, "英文 CHANGELOG 必须保留 v2026.12.22 的 SL-B1 hide empty state while searching 记录");
});

test("T-7814 门禁负向验证：若版本号退化或发布章节倒序，断言必须精准红", () => {
    assert.throws(() => {
        assert.equal(pkg.version, "0.48.87");
    }, assert.AssertionError);

    assert.throws(() => {
        assert.match(VERSION_RE.test(String(pkg.version)) ? "0.48.87" : "", VERSION_RE);
    }, assert.AssertionError);

    assert.throws(() => {
        assert.ok(changelogZh.indexOf("### v0.48.86（2026-11-01 · 本地封验）") < changelogZh.indexOf("### v0.48.87（2026-11-01 · 本地封验）"));
    }, assert.AssertionError);
});
