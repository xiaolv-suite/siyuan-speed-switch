#!/usr/bin/env node
/**
 * topic#158 WP4：雷切用户可见中文字符串字面量扫描 + 只降不增基线门禁。
 *
 * 口径：
 *  - 扫描 src/**\/*.{ts,js}（源码字符串字面量/模板字符串片段；AST 解析，天然跳过注释与正则）；
 *  - 排除：src/i18n/**（词典本体）、src/libs/**（共享 kit 另行治理）、src/vendor/**（第三方）、
 *    历史已豁免的片段演示内容文件（snippet-studio-model.js / snippet-studio-preview.js）、
 *    import/export 模块路径、console/logger 日志调用、纯 URL、无 CJK 的纯符号/样式串；
 *  - 统计「含中文字符的字面量片段」出现次数（同一字面量内多处中文记 1 次）；
 *  - 基线快照默认在 tests/fixtures/i18n-literals-baseline.json；门禁：总数与逐文件计数均不得超过基线（只降不增）。
 *
 * 用法：
 *   node scripts/check-i18n-literals.cjs
 *   node scripts/check-i18n-literals.cjs --json
 *   node scripts/check-i18n-literals.cjs --list
 *   node scripts/check-i18n-literals.cjs --write-baseline
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const DEFAULT_BASELINE = path.join(ROOT, "tests", "fixtures", "i18n-literals-baseline.json");

const EXCLUDED_PATHS = [
    "src/i18n/",
    "src/libs/",
    "src/vendor/",
    // 共享 kit 副本（留在共享 kit 源治理，不计入本仓自有 UI 字面量）
    "src/api/ecosystem-bridge-kit.ts",
    // 既有审计豁免：片段内容/预览演示文件（内含 Html/CSS 演示内容与内置片段数据）
    "src/snippet-studio-model.js",
    "src/snippet-studio-preview.js",
];

const CJK_RE = /[\u3400-\u9fff]/;
const LOG_CALL_RE = /^(?:console|logger)\.(?:log|debug|info|warn|error|trace|table|dir|group|groupCollapsed|groupEnd|time|timeEnd|assert|count)$/;
const URL_RE = /^(?:https?|siyuan|data|file|ftp):\/\//i;

function toRel(file) {
    return path.relative(ROOT, file).replace(/\\/g, "/");
}

function isExcludedFile(rel) {
    return EXCLUDED_PATHS.some((p) => (p.endsWith("/") ? rel.startsWith(p) : rel === p));
}

function walkSourceFiles(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkSourceFiles(full, out);
        else if (/\.(ts|js)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) out.push(full);
    }
    return out;
}

function isLogCall(node, sf) {
    if (!ts.isCallExpression(node)) return false;
    const expr = node.expression;
    const text = expr.getText(sf).replace(/\s+/g, "");
    return LOG_CALL_RE.test(text);
}

function isExcludedLiteral(node, value) {
    const text = value.trim();
    if (!text || !CJK_RE.test(text)) return true;
    if (URL_RE.test(text)) return true;
    // 纯 URL / 路径片段中夹带中文路径但不是 UI 文案（不含空白与常见 UI 标点/模板）
    if (/^[^\s<>"']*:\/\/[^\s<>"']*$/.test(text)) return true;
    // CSS / HTML 属性值类纯技术串（没有任何空白且以 . # -- 开头，通常非文案）
    if (/^(?:[.#][\w-]+|--[\w-]+)$/.test(text)) return true;
    // 当前节点若为 import/export 模块说明符由访问器跳过
    return false;
}

function collectFileHits(file) {
    const sourceText = fs.readFileSync(file, "utf8");
    const kind = file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    const sf = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, kind);
    const hits = [];

    function record(node, rawText) {
        if (isExcludedLiteral(node, rawText)) return;
        const start = node.getStart(sf);
        const pos = sf.getLineAndCharacterOfPosition(start);
        hits.push({
            file: toRel(file),
            line: pos.line + 1,
            column: pos.character + 1,
            text: rawText.replace(/\s+/g, " ").trim().slice(0, 160),
        });
    }

    function visit(node) {
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
        if (ts.isImportEqualsDeclaration(node)) return;
        if (isLogCall(node, sf)) return;
        if (
            ts.isStringLiteral(node) ||
            ts.isNoSubstitutionTemplateLiteral(node) ||
            ts.isTemplateHead(node) ||
            ts.isTemplateMiddle(node) ||
            ts.isTemplateTail(node)
        ) {
            record(node, node.text);
        }
        ts.forEachChild(node, visit);
    }
    visit(sf);
    return hits;
}

function scan() {
    const hits = [];
    for (const file of walkSourceFiles(SRC_DIR).sort()) {
        const rel = toRel(file);
        if (isExcludedFile(rel)) continue;
        hits.push(...collectFileHits(file));
    }
    const files = {};
    for (const h of hits) files[h.file] = (files[h.file] || 0) + 1;
    const sortedFiles = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
    return { total: hits.length, files: sortedFiles, hits };
}

function compareWithBaseline(current, baseline) {
    const increased = [];
    const fileEntries = new Set([...Object.keys(current.files), ...Object.keys(baseline.files || {})]);
    for (const file of [...fileEntries].sort()) {
        const before = (baseline.files && baseline.files[file]) || 0;
        const after = current.files[file] || 0;
        if (after > before) increased.push({ file, before, after, delta: after - before });
    }
    const totalBefore = Number(baseline.total) || 0;
    const ok = current.total <= totalBefore && increased.length === 0;
    return { ok, totalBefore, totalAfter: current.total, delta: current.total - totalBefore, increased };
}

function writeBaseline(current, target) {
    const payload = {
        version: 1,
        generatedBy: "scripts/check-i18n-literals.cjs --write-baseline",
        rules: {
            scope: "src/**/*.{ts,js}",
            excludes: EXCLUDED_PATHS,
            excludedLiterals: ["comments via AST", "import/export specifiers", "console/logger call arguments", "URL-only strings", "pure symbols/non-CJK"],
            unit: "occurrences of string/template literal segments containing CJK",
        },
        total: current.total,
        files: current.files,
    };
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

function main(argv) {
    const opts = { json: false, list: false, writeBaseline: false, baseline: DEFAULT_BASELINE };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === "--json") opts.json = true;
        else if (a === "--list") opts.list = true;
        else if (a === "--write-baseline") opts.writeBaseline = true;
        else if (a === "--baseline") { opts.baseline = path.resolve(argv[++i] || ""); }
        else if (a === "--help" || a === "-h") {
            console.log("usage: node scripts/check-i18n-literals.cjs [--json] [--list] [--baseline <file>] [--write-baseline]");
            process.exit(0);
        } else {
            console.error(`未知参数：${a}`);
            process.exit(2);
        }
    }

    const current = scan();
    if (opts.writeBaseline) {
        writeBaseline(current, opts.baseline);
        console.log(`[i18n-literals] 基线已写入 ${toRel(opts.baseline)}：总数 ${current.total}（${Object.keys(current.files).length} 文件）`);
        process.exit(0);
    }
    if (opts.list) {
        for (const h of current.hits) console.log(`${h.file}:${h.line}:${h.column}  ${h.text}`);
        process.exit(0);
    }
    if (!fs.existsSync(opts.baseline)) {
        console.error(`[i18n-literals] 缺少基线 ${toRel(opts.baseline)}；先运行：node scripts/check-i18n-literals.cjs --write-baseline`);
        process.exit(1);
    }
    const baseline = JSON.parse(fs.readFileSync(opts.baseline, "utf8"));
    const result = compareWithBaseline(current, baseline);
    if (opts.json) {
        console.log(JSON.stringify({
            ok: result.ok,
            total: result.totalAfter,
            baselineTotal: result.totalBefore,
            delta: result.delta,
            increased: result.increased,
            files: current.files,
        }, null, 2));
    } else if (result.ok) {
        console.log(`[i18n-literals] PASS：${result.totalAfter} 处（基线 ${result.totalBefore}，变化 ${result.delta >= 0 ? "+" : ""}${result.delta}；只降不增）`);
    } else {
        console.error(`[i18n-literals] FAIL：${result.totalAfter} 处（基线 ${result.totalBefore}，变化 ${result.delta >= 0 ? "+" : ""}${result.delta}）`);
        for (const inc of result.increased) {
            console.error(`  - ${inc.file}: ${inc.before} -> ${inc.after} (+${inc.delta})`);
        }
        console.error("  请将新增中文文案接入 src/i18n/zh-CN.json 与 en.json，并使用现有 this.i18n.KEY 引用；或移除多余硬编码回退。");
    }
    process.exit(result.ok ? 0 : 1);
}

module.exports = { EXCLUDED_PATHS, CJK_RE, scan, collectFileHits, compareWithBaseline };

if (require.main === module) main(process.argv.slice(2));
