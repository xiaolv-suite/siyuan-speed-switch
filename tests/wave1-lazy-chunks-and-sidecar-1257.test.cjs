// T-W1-07：主包懒拆 lv-ai-router / mobile-switcher-ui（保持稳定发布路径与受控归档），
// bundle-budget.json 单一事实源，以及 78 B `<hex>  package.zip\n` sidecar 格式契约。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const {readSourceText, stripComments} = require("./source-scan.cjs");
const {listZipEntryNames} = require("./host/lib/zip.cjs");

const ROOT = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "plugin.json"), "utf8"));
const bundleBudget = JSON.parse(fs.readFileSync(path.join(ROOT, "bundle-budget.json"), "utf8"));

test("T-W1-07: lv-ai-router 与 mobile-switcher-ui 通过 webpackChunkName 懒加载，不再静态进主入口", () => {
    const lifecycleRaw = fs.readFileSync(path.join(ROOT, "src", "runtime", "lifecycle-commands.ts"), "utf8").replace(/\r\n/g, "\n");
    const mobileHostRaw = fs.readFileSync(path.join(ROOT, "src", "runtime", "mobile-switcher-host.ts"), "utf8").replace(/\r\n/g, "\n");
    const lifecycleCode = readSourceText(path.join(ROOT, "src", "runtime", "lifecycle-commands.ts"));
    const mobileHostCode = readSourceText(path.join(ROOT, "src", "runtime", "mobile-switcher-host.ts"));

    assert.match(lifecycleRaw, /webpackChunkName:\s*"lv-ai-router"/, "lv-ai-router chunk 名必须由魔法注释显式钉住");
    assert.match(mobileHostRaw, /webpackChunkName:\s*"mobile-switcher-ui"/, "mobile-switcher-ui chunk 名必须由魔法注释显式钉住");
    assert.doesNotMatch(stripComments(lifecycleRaw), /webpackChunkName:\s*"lv-ai-router"/, "魔法注释必属注释本体，剥注释后即消失");
    assert.doesNotMatch(stripComments(mobileHostRaw), /webpackChunkName:\s*"mobile-switcher-ui"/, "魔法注释必属注释本体，剥注释后即消失");
    assert.doesNotMatch(lifecycleCode, /from\s+["']\.\.\/libs\/lv-ai-router["']/, "lv-ai-router 不得重新静态 import 进主入口");
    assert.doesNotMatch(mobileHostCode, /from\s+["']\.\.\/mobile-switcher-ui["']/, "mobile-switcher-ui 不得重新静态 import 进主入口");
    assert.ok(manifest.publish?.resources?.includes("lv-ai-router.js"), "plugin.json publish.resources 必须声明 lv-ai-router.js");
    assert.ok(manifest.publish?.resources?.includes("mobile-switcher-ui.js"), "plugin.json publish.resources 必须声明 mobile-switcher-ui.js");
});

test("T-W1-07: 构建产物含懒分包、主包 gzip 远离黄线，且受控归档携带两个分包", () => {
    const bundlePath = path.join(ROOT, "dist", "index.js");
    const routerChunk = path.join(ROOT, "dist", "lv-ai-router.js");
    const mobileChunk = path.join(ROOT, "dist", "mobile-switcher-ui.js");
    if (!fs.existsSync(bundlePath)) return;
    assert.ok(fs.existsSync(routerChunk), "dist/lv-ai-router.js 懒分包必须产出");
    assert.ok(fs.existsSync(mobileChunk), "dist/mobile-switcher-ui.js 懒分包必须产出");
    const mainSource = fs.readFileSync(bundlePath, "utf8");
    const gzipBytes = zlib.gzipSync(fs.readFileSync(bundlePath), {level: 6}).length;
    assert.ok(gzipBytes <= bundleBudget.warnAtBytes - 20 * 1024,
        `主包 gzip ${gzipBytes} B 必须远离 ${bundleBudget.warnAtBytes} B 黄线（至少 20KB 余量）`);
    assert.equal(mainSource.includes("LV_AI_ROUTER_PROTOCOL_ID"), false, "lv-ai-router 协议常量不得残留在主包");
    assert.equal(mainSource.includes("bindMobileSwitcherToolbarActions"), false, "mobile-switcher-ui 独有实现不得残留在主包");
    assert.equal(fs.readFileSync(mobileChunk, "utf8").includes("bindMobileSwitcherToolbarActions"), true, "移动端 UI 实现必须位于懒分包");
    const zipPath = path.join(ROOT, "package.zip");
    if (fs.existsSync(zipPath)) {
        const entries = listZipEntryNames(fs.readFileSync(zipPath));
        assert.ok(entries.includes("lv-ai-router.js"));
        assert.ok(entries.includes("mobile-switcher-ui.js"));
    }
});

test("T-W1-07: package.zip.sha256 统一为 78 B `<64-hex>  package.zip\\n` 格式", () => {
    const sidecarPath = path.join(ROOT, "package.zip.sha256");
    assert.ok(fs.existsSync(sidecarPath), "package.zip.sha256 必须存在");
    const raw = fs.readFileSync(sidecarPath, "utf8");
    assert.equal(Buffer.byteLength(raw, "utf8"), 78, "sidecar 必须精确 78 字节");
    assert.match(raw, /^[0-9a-f]{64}  package\.zip\n$/, "sidecar 必须为 `<hex>  package.zip\\n`（两空格、LF 结尾）");
    const releaseWorkflow = fs.readFileSync(path.join(ROOT, ".github", "workflows", "release.yml"), "utf8");
    assert.match(releaseWorkflow, /checksum-mode:\s*sidecar/, "release.yml 必须使用模板 sidecar 模式生成 78B 文件");
    // 负向探针：旧 bare-hex 格式与错误空格格式必须被拒绝
    assert.throws(() => assert.match(`${"a".repeat(64)}\n`, /^[0-9a-f]{64}  package\.zip\n$/), assert.AssertionError);
    assert.throws(() => assert.match(`${"a".repeat(64)} package.zip\n`, /^[0-9a-f]{64}  package\.zip\n$/), assert.AssertionError);
});
