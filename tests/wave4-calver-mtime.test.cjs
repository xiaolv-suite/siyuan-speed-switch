/*
 * Wave 4（topic#202）speed-switch CalVer 确定性 zip mtime 单调公式回归：
 * 31/32/60/61/100+、短月、跨年、SOURCE_DATE_EPOCH 优先、非 CalVer git 回退/兜底。
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(root, "webpack.config.js"), "utf8");

const fnMatch = source.match(/function resolveReleaseZipMtime\(\) \{[\s\S]*?\n\}/);
assert.ok(fnMatch, "webpack.config.js must define resolveReleaseZipMtime()");

function loadResolver(options = {}) {
    const context = {
        Date,
        process: {env: {}},
        pluginManifest: {version: "2026.12.61"},
        require: () => ({
            execSync: () => {
                if (options.gitThrows) throw new Error("git unavailable");
                return options.gitEpoch ?? "1700000000\n";
            },
        }),
    };
    vm.createContext(context);
    const resolver = vm.runInContext(`${fnMatch[0]}\nresolveReleaseZipMtime`, context);
    return {resolver, context};
}

const {resolver, context} = loadResolver();
const at = (version, epoch) => {
    context.pluginManifest.version = version;
    context.process.env.SOURCE_DATE_EPOCH = epoch;
    return resolver().toISOString();
};

assert.equal(at("2026.12.31", ""), "2026-12-31T12:00:00.000Z", "patch <= lastDay lands on day at 12:00Z");
assert.equal(at("2026.12.32", ""), "2026-12-31T12:00:02.000Z", "overflow steps +2s from last day");
assert.equal(at("2026.12.60", ""), "2026-12-31T12:00:58.000Z");
assert.equal(at("2026.12.61", ""), "2026-12-31T12:01:00.000Z", "2026.12.61 stays in 2026-12");
assert.equal(at("2026.12.100", ""), "2026-12-31T12:02:18.000Z", "100+ patch supported by \\d{1,3}");
assert.equal(at("2026.11.61", ""), "2026-11-30T12:01:02.000Z", "30-day month anchored to last day");
assert.equal(at("2026.2.100", ""), "2026-02-28T12:02:24.000Z", "28-day month anchored to last day");
assert.equal(at("2027.1.1", ""), "2027-01-01T12:00:00.000Z", "new year patch 1");
assert.equal(at("2026.12.61", "1700000000"), "2023-11-14T22:13:20.000Z", "SOURCE_DATE_EPOCH takes priority");
assert.equal(at("2026.12.61", ""), "2026-12-31T12:01:00.000Z");
assert.equal(at("2026.12.60", ""), "2026-12-31T12:00:58.000Z");
assert.ok(resolver().getTime() > new Date("2026-12-31T12:00:00.000Z").getTime(), "monotonic within month");

const git = loadResolver({gitEpoch: "1700000000\n"});
git.context.pluginManifest.version = "0.48.100";
assert.equal(git.resolver().toISOString(), "2023-11-14T22:13:20.000Z", "non-CalVer falls back to last commit time");
const noGit = loadResolver({gitThrows: true});
noGit.context.pluginManifest.version = "0.48.100";
assert.equal(noGit.resolver().getFullYear(), 2026, "git unavailable falls back to stable 2026 date");

assert.ok(!source.includes("Math.min(30, lastDay)"), "old min(30,lastDay) clamp must be retired");
assert.match(source, /\\d\{1,3\}/, "CalVer regex must allow 3-digit patch");
assert.match(source, /const extraSeconds = \(patch - lastDay\) \* 2;/, "must use DOS 2s monotonic steps");
assert.match(source, /mtime:\s*RELEASE_ZIP_MTIME/, "zip entries must use resolved deterministic mtime");
assert.ok(!/mtime:\s*new Date\(\)/.test(source), "no wall-clock mtime");
assert.match(source, /function resolveReleaseZipMtime\(\)/);
assert.match(source, /git log -1 --format=%ct/);
assert.match(source, /new Date\(2026,\s*0,\s*1,\s*0,\s*0,\s*0,\s*0\)/, "stable fallback kept for no-git environments");

console.log("Wave 4 speed-switch CalVer monotonic mtime regression passed.");
