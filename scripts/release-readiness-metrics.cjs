// T-W1-07：release-readiness 的所有体积预算统一从 bundle-budget.json 单一事实源读取，
// 消除历史硬编码（如旧 705 KiB 压缩入口线 / 2295 KiB raw / 1360 KiB archive）与现行门禁漂移。
const fs = require("node:fs");
const path = require("node:path");

const BUNDLE_BUDGET_PATH = path.join(__dirname, "..", "bundle-budget.json");

function loadBundleBudget() {
    const raw = fs.readFileSync(BUNDLE_BUDGET_PATH, "utf8");
    const config = JSON.parse(raw);
    const readPositiveInt = (value, field) => {
        if (!Number.isInteger(value) || value <= 0) {
            throw new Error(`bundle-budget.json ${field} must be a positive integer`);
        }
        return value;
    };
    return {
        hardMaxBytes: readPositiveInt(config.hardMaxBytes, "hardMaxBytes"),
        rawBundleBudgetBytes: readPositiveInt(config.rawBundleBudgetBytes, "rawBundleBudgetBytes"),
        rawBundleBudgetAdr: typeof config.rawBundleBudgetAdr === "string" && config.rawBundleBudgetAdr
            ? config.rawBundleBudgetAdr
            : "0573",
        archiveBudgetBytes: readPositiveInt(config.archiveBudgetBytes, "archiveBudgetBytes"),
    };
}

const bundleBudget = loadBundleBudget();

const RAW_BUNDLE_BUDGET_BYTES = bundleBudget.rawBundleBudgetBytes;
const RAW_BUNDLE_BUDGET_ADR = bundleBudget.rawBundleBudgetAdr;
const ARCHIVE_BUDGET_BYTES = bundleBudget.archiveBudgetBytes;
// 压缩入口（dist/index.js gzip）预算直接复用 bundle-budget.json 的 hardMaxBytes，与 CI 同一门禁。
const COMPRESSED_ENTRY_BUDGET_BYTES = bundleBudget.hardMaxBytes;
const ARCHIVE_DRIFT_TOLERANCE_BYTES = 1024;

function parseArtifactSnapshot(text) {
    const currentLine = String(text).split(/\r?\n/).find((line) => line.startsWith("Current working-tree snapshot"));
    if (!currentLine) return null;
    const bundleMatch = currentLine.match(/`dist\/index\.js` (\d+) bytes/);
    const archiveMatch = currentLine.match(/`package\.zip` (\d+) bytes/);
    if (!bundleMatch || !archiveMatch) return null;
    return {
        bundle: Number(bundleMatch[1]),
        archive: Number(archiveMatch[1]),
    };
}

function headroom(budget, actual) {
    return budget - actual;
}

function withinDrift(documented, actual, tolerance = ARCHIVE_DRIFT_TOLERANCE_BYTES) {
    return Math.abs(documented - actual) <= tolerance;
}

module.exports = {
    RAW_BUNDLE_BUDGET_BYTES,
    RAW_BUNDLE_BUDGET_ADR,
    ARCHIVE_BUDGET_BYTES,
    COMPRESSED_ENTRY_BUDGET_BYTES,
    ARCHIVE_DRIFT_TOLERANCE_BYTES,
    parseArtifactSnapshot,
    headroom,
    withinDrift,
};
