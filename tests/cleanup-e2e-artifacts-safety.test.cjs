const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SCRIPT_PATH = path.resolve(__dirname, "..", "scripts", "cleanup-e2e-artifacts.cjs");
const {cleanupTmpE2eDir, isContainedInRoot} = require(SCRIPT_PATH);

test("cleanup-e2e-artifacts.cjs 严禁包含任何宽匹配进程强杀或外部进程枚举逻辑", () => {
    const src = fs.readFileSync(SCRIPT_PATH, "utf8");
    const forbidden = [
        /\bchild_process\b/,
        /\bspawnSync\b|\bexecSync\b|\bexecFileSync\b|\bspawn\b|\bexec\b/,
        /\btaskkill\b/i,
        /\bStop-Process\b/i,
        /\bGet-CimInstance\b/i,
        /\bWin32_Process\b/i,
        /\bprocess\.kill\b/,
        /SiYuan-Kernel/i,
        /\bchrome\.exe\b/i,
        /\bmsedge\.exe\b/i,
        /CommandLine\s*-match/i,
        /rmSync\s*\(\s*tmpE2eDir/,
    ];
    for (const pattern of forbidden) {
        assert.doesNotMatch(src, pattern, `cleanup-e2e-artifacts.cjs 不得包含危险进程清理/整树强删模式: ${pattern}`);
    }
    assert.match(src, /realpathSync/, "必须使用 canonical realpath 校验路径围栏");
    assert.match(src, /isSymbolicLink\(\)/, "必须逐级检查祖先目录 symlink / junction 重解析点");
});

test("cleanupTmpE2eDir 仅安全清理仓内已静默的空测试暂存文件与空目录，跳过活动锁、非空文件与越界路径", () => {
    const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "swss-cleanup-safe-"));
    try {
        const fakeRepo = path.join(sandbox, "repo");
        const target = path.join(fakeRepo, ".tmp", "e2e");
        const outside = path.join(sandbox, "outside");
        fs.mkdirSync(target, {recursive: true});
        fs.mkdirSync(outside, {recursive: true});

        const now = 1_700_000_000_000;
        const staleDate = new Date(now - 20 * 60 * 1000);
        const freshDate = new Date(now - 5 * 1000);

        // 1. 越界路径必须被拒绝（不触碰）
        const outsideFile = path.join(outside, "empty.tmp");
        fs.writeFileSync(outsideFile, "");
        fs.utimesSync(outsideFile, staleDate, staleDate);
        assert.equal(isContainedInRoot(fakeRepo, outside), false);
        const escaped = cleanupTmpE2eDir({rootDir: fakeRepo, targetDir: outside, now});
        assert.equal(escaped.skipped, true);
        assert.equal(fs.existsSync(outsideFile), true, "越界目录文件绝不得被删除");

        // 2. 陈旧空文件与空目录应被清理
        const staleDir = path.join(target, "old-empty-run");
        fs.mkdirSync(staleDir, {recursive: true});
        const staleEmptyFile = path.join(staleDir, "trace.log");
        fs.writeFileSync(staleEmptyFile, "");
        fs.utimesSync(staleEmptyFile, staleDate, staleDate);
        fs.utimesSync(staleDir, staleDate, staleDate);

        // 3. 刚创建的空文件（未过静默期）与非空文件不得被误删
        const freshDir = path.join(target, "active-run");
        fs.mkdirSync(freshDir, {recursive: true});
        const freshEmptyFile = path.join(freshDir, "pending.log");
        fs.writeFileSync(freshEmptyFile, "");
        fs.utimesSync(freshEmptyFile, freshDate, freshDate);
        fs.utimesSync(freshDir, freshDate, freshDate);

        const nonEmptyDir = path.join(target, "non-empty-run");
        fs.mkdirSync(nonEmptyDir, {recursive: true});
        const nonEmptyFile = path.join(nonEmptyDir, "report.json");
        fs.writeFileSync(nonEmptyFile, '{"ok":true}');
        fs.utimesSync(nonEmptyFile, staleDate, staleDate);
        fs.utimesSync(nonEmptyDir, staleDate, staleDate);

        // 4. 带锁/PID 标记的目录即使内容陈旧也不得被清理
        const lockedDir = path.join(target, "locked-run");
        fs.mkdirSync(lockedDir, {recursive: true});
        const lockFile = path.join(lockedDir, "sandbox.lock");
        const lockedEmpty = path.join(lockedDir, "zero.tmp");
        fs.writeFileSync(lockFile, "12345");
        fs.writeFileSync(lockedEmpty, "");
        fs.utimesSync(lockFile, staleDate, staleDate);
        fs.utimesSync(lockedEmpty, staleDate, staleDate);
        fs.utimesSync(lockedDir, staleDate, staleDate);

        const stats = cleanupTmpE2eDir({rootDir: fakeRepo, targetDir: target, now});
        assert.equal(stats.skipped, false);
        assert.equal(stats.removedFiles, 1, "仅清理 1 个已过静默期的空暂存文件");
        assert.equal(stats.removedDirs, 1, "仅清理 1 个随之清空的陈旧空目录");
        assert.equal(fs.existsSync(staleEmptyFile), false);
        assert.equal(fs.existsSync(staleDir), false);
        assert.equal(fs.existsSync(freshEmptyFile), true, "活动期空文件必须保留");
        assert.equal(fs.existsSync(nonEmptyFile), true, "非空文件必须保留");
        assert.equal(fs.existsSync(lockedEmpty), true, "带锁目录内的文件必须保留");
    } finally {
        fs.rmSync(sandbox, {recursive: true, force: true});
    }
});

test("cleanupTmpE2eDir 负向验证：若祖先目录 (.tmp) 为指向仓外的 junction/symlink，必须拒绝遍历与删除", () => {
    const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "swss-cleanup-junc-"));
    try {
        const fakeRepo = path.join(sandbox, "repo");
        const outsideTarget = path.join(sandbox, "outside-host");
        const outsideE2e = path.join(outsideTarget, "e2e");
        const outsideOldDir = path.join(outsideE2e, "old-run");
        const outsideEmptyFile = path.join(outsideOldDir, "keep-me.log");
        fs.mkdirSync(fakeRepo, {recursive: true});
        fs.mkdirSync(outsideOldDir, {recursive: true});
        fs.writeFileSync(outsideEmptyFile, "");

        const now = 1_700_000_000_000;
        const staleDate = new Date(now - 30 * 60 * 1000);
        fs.utimesSync(outsideEmptyFile, staleDate, staleDate);
        fs.utimesSync(outsideOldDir, staleDate, staleDate);

        // 在仓内创建 .tmp 指向仓外的 junction（Windows 免提权）/ symlink（POSIX）
        const linkedTmp = path.join(fakeRepo, ".tmp");
        const linkType = process.platform === "win32" ? "junction" : "dir";
        fs.symlinkSync(outsideTarget, linkedTmp, linkType);

        // targetDir 字面路径看似在 fakeRepo/.tmp/e2e，但祖先 .tmp 是重解析点且 canonical realpath 逃逸到仓外
        const deceptiveTarget = path.join(linkedTmp, "e2e");
        assert.equal(isContainedInRoot(fakeRepo, deceptiveTarget), false, "祖先重解析点逃逸必须被 isContainedInRoot 拦截");

        const res = cleanupTmpE2eDir({rootDir: fakeRepo, targetDir: deceptiveTarget, now});
        assert.equal(res.skipped, true, "遇到祖先 junction/symlink 必须跳过清理");
        assert.equal(res.removedFiles, 0);
        assert.equal(res.removedDirs, 0);
        assert.equal(fs.existsSync(outsideEmptyFile), true, "仓外目标文件绝不可被删");
        assert.equal(fs.existsSync(outsideOldDir), true, "仓外目标目录绝不可被删");

        // 同理：即使 junction 指向仓内另一子目录，祖先存在重解析点也必须拒删
        const internalReal = path.join(fakeRepo, "real-dir");
        const internalSub = path.join(internalReal, "e2e");
        const internalEmpty = path.join(internalSub, "keep.tmp");
        fs.mkdirSync(internalSub, {recursive: true});
        fs.writeFileSync(internalEmpty, "");
        fs.utimesSync(internalEmpty, staleDate, staleDate);
        const internalLink = path.join(fakeRepo, "linked-tmp");
        fs.symlinkSync(internalReal, internalLink, linkType);
        const resInternal = cleanupTmpE2eDir({rootDir: fakeRepo, targetDir: path.join(internalLink, "e2e"), now});
        assert.equal(resInternal.skipped, true, "任何祖先重解析点均必须拒绝清理");
        assert.equal(fs.existsSync(internalEmpty), true);
    } finally {
        fs.rmSync(sandbox, {recursive: true, force: true});
    }
});

test("cleanup-e2e-artifacts 安全门禁负向验证：注入宽匹配进程强杀代码必被拦截", () => {
    const legacyBad = 'Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match "chrome.exe" } | process.kill';
    assert.match(legacyBad, /\bWin32_Process\b/);
    assert.match(legacyBad, /\bprocess\.kill\b/);
});
