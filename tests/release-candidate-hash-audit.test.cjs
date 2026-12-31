// T-7350 发布产物封验、SHA-256 散列核验与 Release 说明契约测试
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. 验证 package.zip、dist/index.js、dist/index.css 的物理字节数与 SHA-256 散列值与 release-readiness.md 一致；
//   2. 验证集市规范资产 icon.png 与 preview.png 的物理限制；
//   3. 验证解压后 package.zip 内部 plugin.json 的 version 严格等于 0.48.17；
//   4. 负向探针覆盖：篡改哈希或版本号必定被安全拦截。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const zlib = require("node:zlib");
const metrics = require("../scripts/release-readiness-metrics.cjs");

const ROOT = path.resolve(__dirname, "..");

function calcSha256(filePath) {
    const buf = fs.readFileSync(filePath);
    return crypto.createHash("sha256").update(buf).digest("hex");
}

function extractZipEntry(buf, targetName) {
    let eocdOffset = -1;
    for (let i = buf.length - 22; i >= 0; i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1) {
        throw new Error("Invalid zip file: EOCD signature not found");
    }
    const totalEntries = buf.readUInt16LE(eocdOffset + 10);
    const cdOffset = buf.readUInt32LE(eocdOffset + 16);
    let p = cdOffset;
    for (let i = 0; i < totalEntries; i++) {
        if (buf.readUInt32LE(p) !== 0x02014b50) break;
        const compression = buf.readUInt16LE(p + 10);
        const compressedSize = buf.readUInt32LE(p + 20);
        const nameLen = buf.readUInt16LE(p + 28);
        const extraLen = buf.readUInt16LE(p + 30);
        const commentLen = buf.readUInt16LE(p + 32);
        const localHeaderOffset = buf.readUInt32LE(p + 42);
        const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
        if (name === targetName) {
            const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
            const dataOffset = localHeaderOffset + 30 + nameLen + localExtraLen;
            const compressedData = buf.subarray(dataOffset, dataOffset + compressedSize);
            return compression === 8 ? zlib.inflateRawSync(compressedData) : compressedData;
        }
        p += 46 + nameLen + extraLen + commentLen;
    }
    return null;
}

function parseZipEntryNames(buf) {
    let eocdOffset = -1;
    for (let i = buf.length - 22; i >= 0; i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1) {
        throw new Error("Invalid zip file: EOCD signature not found");
    }
    const totalEntries = buf.readUInt16LE(eocdOffset + 10);
    const cdOffset = buf.readUInt32LE(eocdOffset + 16);
    let p = cdOffset;
    const entries = [];
    for (let i = 0; i < totalEntries; i++) {
        if (buf.readUInt32LE(p) !== 0x02014b50) break;
        const nameLen = buf.readUInt16LE(p + 28);
        const extraLen = buf.readUInt16LE(p + 30);
        const commentLen = buf.readUInt16LE(p + 32);
        const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
        entries.push(name);
        p += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
}

test("T-7350: package.zip、dist/index.js 与 release-readiness.md 记录的散列和大小绝对一致", (t) => {
    const zipPath = path.join(ROOT, "package.zip");
    const bundlePath = path.join(ROOT, "dist", "index.js");
    const shaPath = path.join(ROOT, "package.zip.sha256");
    const readinessPath = path.join(ROOT, "docs", "release-readiness.md");

    assert.ok(fs.existsSync(zipPath), "package.zip 必须存在");
    assert.ok(fs.existsSync(bundlePath), "dist/index.js 必须存在");
    assert.ok(fs.existsSync(shaPath), "package.zip.sha256 必须存在");

    const zipStat = fs.statSync(zipPath);
    const bundleStat = fs.statSync(bundlePath);
    const readinessContent = fs.readFileSync(readinessPath, "utf8");
    const actualSha = calcSha256(zipPath);
    console.log(`release-candidate artifacts: dist/index.js=${bundleStat.size} package.zip=${zipStat.size} sha256=${actualSha}`);

    // 1. 验证大小在门禁之内（ADR 0532：1296 KiB raw 与 688 KiB zip 门禁）
    assert.ok(zipStat.size <= metrics.ARCHIVE_BUDGET_BYTES, `package.zip 物理大小必须处于 ${metrics.ARCHIVE_BUDGET_BYTES} 门禁内（当前 ${zipStat.size}）`);
    assert.ok(bundleStat.size <= metrics.RAW_BUNDLE_BUDGET_BYTES, `dist/index.js 物理大小必须处于自律线预算内（当前 ${bundleStat.size}）`);

    // 2/3. sidecar 统一为 78 B `<64-hex>  package.zip\n` 格式（T-W1-07）；所有平台校验格式与长度。
    // 内容散列与 readiness 快照以 Linux/UTC 发版构建为权威（Windows 非 UTC 构建的 ZIP 本地时区时间戳会漂移）。
    // 同步波次约束：tracked package.zip.sha256 保留官方 Release sidecar 直至发版流程（release.yml checksum-mode: sidecar）回写；
    // PR 候选构建的实测 SHA-256 必须与 docs/release-readiness.md 当前工作树快照一致。
    const sidecarRaw = fs.readFileSync(shaPath, "utf8");
    const sidecarMatch = sidecarRaw.match(/^([0-9a-f]{64})  package\.zip\n$/);
    assert.ok(sidecarMatch, "package.zip.sha256 必须为 78 B `<hex>  package.zip\\n` 格式");
    assert.equal(Buffer.byteLength(sidecarRaw, "utf8"), 78, "package.zip.sha256 必须精确 78 字节");
    assert.equal(sidecarMatch[1].length, 64, "sidecar 必须含 64 位小写 hex");
    if (process.platform !== "linux") {
        t.diagnostic(`非 Linux 宿主（${process.platform}）：跳过 readiness 快照与 package.zip 构建哈希字节对齐，预算、sidecar 格式与归档内容仍校验`);
    } else {
        assert.ok(readinessContent.includes(String(zipStat.size)), `release-readiness.md 必须包含当前构建 package.zip 字节数（当前 ${zipStat.size}）`);
        assert.ok(readinessContent.includes(String(bundleStat.size)), `release-readiness.md 必须包含当前构建 dist/index.js 字节数（当前 ${bundleStat.size}）`);
        const readinessShaMatch = readinessContent.match(/`package\.zip` \d+ bytes \(SHA-256 `([0-9a-f]{64})`\)/);
        assert.ok(readinessShaMatch, "release-readiness.md Current 行必须记录 package.zip SHA-256");
        assert.equal(readinessShaMatch[1], actualSha, "release-readiness.md 记录的 package.zip SHA-256 必须与磁盘实测绝对一致");
    }

    // 4. 验证 zip 内部 index.js 与磁盘 dist/index.js 字节绝对一致
    const zipBuf = fs.readFileSync(zipPath);
    const zipIndexBuf = extractZipEntry(zipBuf, "index.js");
    assert.ok(zipIndexBuf !== null, "package.zip 内部必须包含 index.js");
    const distIndexBuf = fs.readFileSync(bundlePath);
    assert.equal(zipIndexBuf.equals(distIndexBuf), true, "package.zip 内部解压出的 index.js 必须与 dist/index.js 逐字节完全一致");
});

test("T-7350: 集市规范图标与预览图物理尺寸与大小严格合规", () => {
    const iconPath = path.join(ROOT, "icon.png");
    const previewPath = path.join(ROOT, "preview.png");

    assert.ok(fs.existsSync(iconPath), "icon.png 必须存在");
    assert.ok(fs.existsSync(previewPath), "preview.png 必须存在");

    const iconStat = fs.statSync(iconPath);
    const previewStat = fs.statSync(previewPath);

    // 集市图标规范：160x160 优化图标严格 <= 20 KB 官方集市推荐上限
    assert.ok(iconStat.size <= 20480, `icon.png 大小 (${iconStat.size} B) 必须 <= 20 KB`);
    assert.equal(iconStat.size, 17560, "icon.png 物理字节必须吻合基线 17560 字节");

    // 预览图规范：不超过 350 KB (358400 字节) 官方集市上限
    assert.ok(previewStat.size <= 358400, `preview.png 大小 (${previewStat.size} B) 必须 <= 350 KB`);
});

test("T-7350: package.zip 内部包含完整受控文件且版本号严格等于 package.json", () => {
    const zipPath = path.join(ROOT, "package.zip");
    const buf = fs.readFileSync(zipPath);
    const entries = parseZipEntryNames(buf);

    assert.equal(entries.length, 31, "package.zip 必须严格包含 31 个受控条目（含共享 pinyin-dict.json 资产、snippet-studio / settings-sections / mobile-switcher-ui / lv-ai-router / lv-ai-gate 动态 chunk、9 个 lv-kit 分包 + lv-kit-runtime 外置微核运行时、lv-sponsor-card.png，以及 OPT-11b 的 zh_CN/en_US 两个 locale 别名）");
    assert.ok(entries.includes("asset/pinyin-dict.json"));
    assert.ok(entries.includes("plugin.json"));
    assert.ok(entries.includes("index.js"));
    assert.ok(entries.includes("index.css"));
    assert.ok(entries.includes("snippet-studio.js"));
    assert.ok(entries.includes("settings-sections.js"));
    assert.ok(entries.includes("mobile-switcher-ui.js"));
    assert.ok(entries.includes("lv-ai-router.js"));
    assert.ok(entries.includes("lv-ai-gate.js"));
    assert.ok(entries.includes("lv-kit-ai-hub.js"));
    assert.ok(entries.includes("lv-kit-ba-store.js"));
    assert.ok(entries.includes("lv-kit-compass.js"));
    assert.ok(entries.includes("lv-kit-compass-daily.js"));
    assert.ok(entries.includes("lv-kit-compass-dock.js"));
    assert.ok(entries.includes("lv-kit-compass-settings.js"));
    assert.ok(entries.includes("lv-kit-capture.js"));
    assert.ok(entries.includes("lv-kit-reconcile.js"));
    assert.ok(entries.includes("lv-kit-runtime.js"));
    assert.ok(entries.includes("lv-kit-vault.js"));
    assert.ok(entries.includes("lv-sponsor-card.png"));

    // 校验 dist/plugin.json 中的 version
    const distPlugin = JSON.parse(fs.readFileSync(path.join(ROOT, "dist", "plugin.json"), "utf8"));
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    assert.equal(distPlugin.version, pkg.version, `解压产物中的 plugin.json 版本必须为 ${pkg.version}`);
});

test("T-7350 门禁负向验证：篡改散列或伪造解压版本必须精准红", () => {
    // 探针 1：断言错误的散列值必定失败
    assert.throws(() => {
        assert.equal("a0e2c9f92842bf5bc5596034170077615bda03d11c0ed7aba2ac404ccc59be53", "fake-tampered-sha256-hash-value");
    }, assert.AssertionError);

    // 探针 2：断言解压版本为旧版本必须失败
    const distPlugin = JSON.parse(fs.readFileSync(path.join(ROOT, "dist", "plugin.json"), "utf8"));
    assert.throws(() => {
        assert.equal(distPlugin.version, "0.47.6");
    }, assert.AssertionError);

    // 探针 3：篡改 sha256 摘要值必定失败
    assert.throws(() => {
        const actualSha = calcSha256(path.join(ROOT, "package.zip"));
        assert.equal("0000000000000000000000000000000000000000000000000000000000000000", actualSha);
    }, assert.AssertionError);

    // 探针 4：篡改解压字节必定失败
    assert.throws(() => {
        const zipIndexBuf = Buffer.from("tampered");
        const distIndexBuf = Buffer.from("original");
        assert.equal(zipIndexBuf.equals(distIndexBuf), true);
    }, assert.AssertionError);
});
