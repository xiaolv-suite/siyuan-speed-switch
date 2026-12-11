"use strict";

const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const tmpE2eDir = path.join(repoRoot, ".tmp", "e2e");
const DEFAULT_MIN_AGE_MS = 5 * 60 * 1000;
const ACTIVE_LOCK_NAMES = new Set([".lock", "lock", "sandbox.lock", "running.pid", ".pid"]);

function normalizeForCompare(p) {
    const resolved = path.resolve(p);
    return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isStrictlyInside(parentDir, childDir) {
    const parentNorm = normalizeForCompare(parentDir);
    const childNorm = normalizeForCompare(childDir);
    const rel = path.relative(parentNorm, childNorm);
    return Boolean(rel) && !rel.startsWith("..") && !path.isAbsolute(rel);
}

function isContainedInRoot(rootDir, targetDir) {
    if (!isStrictlyInside(rootDir, targetDir)) return false;

    const resolvedRoot = path.resolve(rootDir);
    const resolvedTarget = path.resolve(targetDir);
    const rel = path.relative(resolvedRoot, resolvedTarget);
    const segments = rel.split(path.sep).filter(Boolean);
    if (segments.length === 0) return false;

    // 1. 逐级检查祖先目录（含 .tmp 与 .tmp/e2e），拦截任何 symlink / Windows junction 重解析点
    let cursor = resolvedRoot;
    for (const seg of segments) {
        cursor = path.join(cursor, seg);
        let st;
        try {
            st = fs.lstatSync(cursor);
        } catch (_) {
            return false;
        }
        if (st.isSymbolicLink()) {
            return false;
        }
    }

    // 2. Canonical realpath 双重围栏：解析后的真实物理路径必须严格位于真实仓根之内
    try {
        const realpath = typeof fs.realpathSync.native === "function"
            ? fs.realpathSync.native
            : fs.realpathSync;
        const realRoot = realpath(resolvedRoot);
        const realTarget = realpath(resolvedTarget);
        if (!isStrictlyInside(realRoot, realTarget)) {
            return false;
        }
    } catch (_) {
        return false;
    }

    return true;
}

function cleanupDirectoryRecursive(dirPath, now, minAgeMs, stats, isTopLevel) {
    let dirStat;
    try {
        dirStat = fs.lstatSync(dirPath);
    } catch (_) {
        return false;
    }
    if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
        return false;
    }

    let entries;
    try {
        entries = fs.readdirSync(dirPath);
    } catch (_) {
        return false;
    }

    // 若目录内存在显式锁/PID 标记，说明仍有已登记沙箱在活动期，整棵跳过
    for (const name of entries) {
        const lower = name.toLowerCase();
        if (ACTIVE_LOCK_NAMES.has(lower) || lower.endsWith(".lock") || lower.endsWith(".pid")) {
            return false;
        }
    }

    for (const name of entries) {
        const fullPath = path.join(dirPath, name);
        let st;
        try {
            st = fs.lstatSync(fullPath);
        } catch (_) {
            continue;
        }
        if (st.isSymbolicLink()) {
            continue;
        }
        if (st.isDirectory()) {
            cleanupDirectoryRecursive(fullPath, now, minAgeMs, stats, false);
        } else if (st.isFile()) {
            // 仅清理已过静默期且为空（0 字节）的遗留暂存文件，绝不误删非空数据或活动产物
            if (st.size === 0 && (now - st.mtimeMs) >= minAgeMs) {
                try {
                    fs.unlinkSync(fullPath);
                    stats.removedFiles += 1;
                } catch (_) {}
            }
        }
    }

    // 自底向上：仅当子目录已彻底为空且超过静默期时移除
    if (!isTopLevel) {
        try {
            const remaining = fs.readdirSync(dirPath);
            if (remaining.length === 0 && (now - dirStat.mtimeMs) >= minAgeMs) {
                fs.rmdirSync(dirPath);
                stats.removedDirs += 1;
                return true;
            }
        } catch (_) {}
    }
    return false;
}

function cleanupTmpE2eDir(options = {}) {
    const rootDir = options.rootDir || repoRoot;
    const targetDir = options.targetDir || path.join(path.resolve(rootDir), ".tmp", "e2e");
    const now = Number.isFinite(options.now) ? options.now : Date.now();
    const minAgeMs = Number.isFinite(options.minAgeMs) && options.minAgeMs >= 0 ? options.minAgeMs : DEFAULT_MIN_AGE_MS;
    const stats = {removedFiles: 0, removedDirs: 0, skipped: false};

    if (!fs.existsSync(targetDir)) {
        return stats;
    }
    if (!isContainedInRoot(rootDir, targetDir)) {
        stats.skipped = true;
        return stats;
    }
    try {
        cleanupDirectoryRecursive(path.resolve(targetDir), now, minAgeMs, stats, true);
    } catch (_) {}
    return stats;
}

if (require.main === module) {
    cleanupTmpE2eDir();
}

module.exports = {
    DEFAULT_MIN_AGE_MS,
    isStrictlyInside,
    isContainedInRoot,
    cleanupTmpE2eDir,
};
