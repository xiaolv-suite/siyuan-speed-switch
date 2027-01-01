// T-W4-03: pure-JS type-blindspot containment.
// Core util/search-model migrated to TypeScript in batch 3 and stay inside the
// TypeScript program (with @ts-check retained), while the legacy plain-JS
// surface must not grow as split/type work proceeds.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function walkJs(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walkJs(full));
        else if (entry.isFile() && entry.name.endsWith(".js")) out.push(full);
    }
    return out;
}

const CORE_CHECKED_FILES = ["src/util.ts", "src/search-model.ts"];

test("T-W4-03 核心 util/search-model 纳入 TypeScript 工程并声明 @ts-check", () => {
    const tsconfig = JSON.parse(read("tsconfig.json"));
    assert.ok(Array.isArray(tsconfig.include) && tsconfig.include.includes("src/**/*.ts"), "tsconfig.include must include src/**/*.ts");
    for (const rel of CORE_CHECKED_FILES) {
        assert.ok(fs.existsSync(path.join(ROOT, rel)), `${rel} must exist as TypeScript source`);
        assert.ok(!fs.existsSync(path.join(ROOT, rel.replace(/\.ts$/, ".js"))), `${rel} must not keep a legacy .js twin`);
        const source = read(rel);
        const head = source.split(/\r?\n/, 4).join("\n");
        assert.match(head, /^\s*\/\/\s*@ts-check\b/m, `${rel} must declare // @ts-check in its file header`);
        assert.doesNotMatch(source, /\/\/\s*@ts-(?:ignore|nocheck)\b/, `${rel} must not hide type errors behind @ts-ignore/@ts-nocheck`);
    }
});

test("T-W4-03 纯 JS 类型盲区清单不再增长（<=70，核心两文件已迁移 TS）", () => {
    const allJs = walkJs(path.join(ROOT, "src"));
    assert.ok(allJs.length <= 70, `plain-JS surface grew past the 70-file baseline: ${allJs.length}`);
    const jsRel = new Set(allJs.map((file) => path.relative(ROOT, file).replace(/\\/g, "/")));
    for (const rel of CORE_CHECKED_FILES) {
        assert.ok(!jsRel.has(rel.replace(/\.ts$/, ".js")), `${rel} must no longer be part of the plain-JS surface`);
    }
});
