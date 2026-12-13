const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const {
    OWNER_MARKER_FILE,
    assertManagedSandboxWorkspace,
    assertSafeManagedTargetPath,
    safeRemoveManagedWorkspace,
    verifyOwnedKernelProcess,
    writeOwnerMarker,
} = require("../scripts/lib/isolated-sandbox-guard.cjs");
const {
    SERVE_OWNER,
    MARKER_FILE,
    stopLiveInstance,
    tryReuseLiveInstance,
    prepareFreshWorkspace,
    copyDistToWorkspace,
    writePetalsConfig,
    writeWorkspaceConf,
    openKernelLog,
    readWorkspaceToken,
    seedWorkspaceContent,
} = require("../scripts/serve-isolated.cjs");

const tempDirs = [];

// 进程归属探针仅在 win32 上受支持，其它平台产品侧 fail-closed；下面的用例用注入 deps 模拟 win32 语义，
// 但 path.basename/path.resolve 仍按宿主平台解析。POSIX 宿主不把反斜杠当分隔符，Windows 风格内核路径
// 会先命中 executable_mismatch，测不到 workspace/命令行判据，因此按宿主平台取等价的内核路径。
const HOST_KERNEL_PATH = process.platform === "win32"
    ? "D:\\RJ\\SiYuan\\resources\\kernel\\SiYuan-Kernel.exe"
    : "/opt/siyuan/resources/kernel/SiYuan-Kernel.exe";

function makeTempRoot(prefix = "swss-guard-test-") {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
}

function seedServeWorkspace(ws, { port = 43928, pid = 51234, kernelPath = "D:\\RJ\\SiYuan\\resources\\kernel\\SiYuan-Kernel.exe", createdAtMs = 1764000000000, managedRoots } = {}) {
    fs.mkdirSync(ws, { recursive: true });
    fs.writeFileSync(path.join(ws, MARKER_FILE), JSON.stringify({
        createdBy: SERVE_OWNER,
        createdAt: new Date(createdAtMs).toISOString(),
        workspace: ws,
    }, null, 2));
    writeOwnerMarker(ws, {
        owner: SERVE_OWNER,
        workspace: ws,
        port,
        pid: process.pid,
        kernelPid: pid,
        kernelCreatedAtMs: createdAtMs,
        processCreationDate: new Date(createdAtMs).toISOString(),
        startedAt: new Date(createdAtMs).toISOString(),
        kernelPath,
    }, { managedRoots, allowExactManagedRoot: false });
}

test.afterEach(() => {
    for (const d of tempDirs.splice(0)) {
        try { fs.rmSync(d, { recursive: true, force: true }); } catch {}
    }
});

test("serve-isolated 负例：拒绝外部未托管路径与 Junction/Symlink 到达 --fresh 递归删除", () => {
    const root = makeTempRoot();
    assert.throws(
        () => prepareFreshWorkspace("D:\\SIYUAN", { isFresh: true, managedRoots: [root], allowExactManagedRoot: false }),
        /SANDBOX-SECURITY/,
    );
    assert.throws(
        () => prepareFreshWorkspace("C:\\Users\\Admin\\Documents", { isFresh: true, managedRoots: [root], allowExactManagedRoot: false }),
        /SANDBOX-SECURITY/,
    );

    const realTarget = path.join(root, "real-notes");
    const junc = path.join(root, "junc-ws");
    fs.mkdirSync(realTarget, { recursive: true });
    fs.writeFileSync(path.join(realTarget, "important.txt"), "keep-me");
    fs.symlinkSync(realTarget, junc, "junction");
    assert.throws(
        () => prepareFreshWorkspace(junc, { isFresh: true, managedRoots: [root], allowExactManagedRoot: false }),
        /SANDBOX-SECURITY/,
    );
    assert.equal(fs.existsSync(path.join(realTarget, "important.txt")), true);

    const unmanagedDir = path.join(root, "no-marker-ws");
    fs.mkdirSync(unmanagedDir, { recursive: true });
    fs.writeFileSync(path.join(unmanagedDir, "keep.txt"), "data");
    assert.throws(
        () => prepareFreshWorkspace(unmanagedDir, { isFresh: true, managedRoots: [root], allowExactManagedRoot: false }),
        /SANDBOX-MARKER/,
    );
    assert.equal(fs.existsSync(path.join(unmanagedDir, "keep.txt")), true);
});

test("serve-isolated 负例：停机与复用先验全部归属，失败时绝不先发 /api/system/exit 或写入", async () => {
    const root = makeTempRoot();
    const ws = path.join(root, "preview-ws");
    const port = 43928;
    const pid = 61234;
    const kernelPath = HOST_KERNEL_PATH;
    const createdAtMs = 1764000000000;
    seedServeWorkspace(ws, { port, pid, kernelPath, createdAtMs, managedRoots: [root] });

    const recordPath = path.join(root, ".last-live-instance.json");
    fs.writeFileSync(recordPath, JSON.stringify({
        owner: SERVE_OWNER,
        pid,
        port,
        workspace: ws,
        kernelPath,
        kernelCreatedAtMs: createdAtMs,
    }));

    let fetchCalls = 0;
    let killCalls = 0;
    let seedCalls = 0;
    const baseDeps = {
        managedRoots: [root],
        allowExactManagedRoot: false,
        instanceRecordPath: recordPath,
        platform: "win32",
        fetchImpl: async () => { fetchCalls += 1; return { ok: true }; },
        probeFn: async () => { fetchCalls += 1; return { data: "3.8.6" }; },
        seedFn: async () => { seedCalls += 1; },
        killFn: () => { killCalls += 1; },
    };

    // 1. 端口换主（另一 PID 监听）-> stopLiveInstance 与 tryReuseLiveInstance 必须绝不发请求
    const hijackDeps = {
        ...baseDeps,
        portProbeFn: () => `  TCP    127.0.0.1:${port}    0.0.0.0:0    LISTENING    99991\n`,
        processInspectorFn: () => ({
            pid,
            name: "SiYuan-Kernel.exe",
            executablePath: kernelPath,
            creationTimeMs: createdAtMs,
            commandLine: `"${kernelPath}" serve --workspace "${ws}" --port ${port}`,
        }),
    };
    const stopHijack = await stopLiveInstance(hijackDeps);
    assert.equal(stopHijack.refused, true);
    assert.equal(fetchCalls, 0, "归属未通过前绝不发 /api/system/exit");
    assert.equal(killCalls, 0);

    const reuseHijack = await tryReuseLiveInstance(hijackDeps);
    assert.equal(reuseHijack.refused, true);
    assert.equal(fetchCalls, 0);
    assert.equal(seedCalls, 0);

    // 2. PID 重用（CreationDate 偏差）
    const pidReusedDeps = {
        ...baseDeps,
        portProbeFn: () => `  TCP    127.0.0.1:${port}    0.0.0.0:0    LISTENING    ${pid}\n`,
        processInspectorFn: () => ({
            pid,
            name: "SiYuan-Kernel.exe",
            executablePath: kernelPath,
            creationTimeMs: createdAtMs + 120_000,
            commandLine: `"${kernelPath}" serve --workspace "${ws}" --port ${port}`,
        }),
    };
    assert.equal((await stopLiveInstance(pidReusedDeps)).refused, true);
    assert.equal(fetchCalls, 0);
    assert.equal(killCalls, 0);

    // 3. 非受支持平台 fail-closed 拒绝
    const linuxDeps = {
        ...baseDeps,
        platform: "linux",
        portProbeFn: () => `  TCP    127.0.0.1:${port}    0.0.0.0:0    LISTENING    ${pid}\n`,
        processInspectorFn: () => ({
            pid,
            name: "SiYuan-Kernel.exe",
            executablePath: kernelPath,
            creationTimeMs: createdAtMs,
            commandLine: `"${kernelPath}" serve --workspace "${ws}" --port ${port}`,
        }),
    };
    assert.equal((await stopLiveInstance(linuxDeps)).refused, true);
    assert.equal(fetchCalls, 0);
    assert.equal(killCalls, 0);

    // 4. 正例：完整校验通过才允许发送 /api/system/exit 与回收
    const okDeps = {
        ...baseDeps,
        portProbeFn: () => `  TCP    127.0.0.1:${port}    0.0.0.0:0    LISTENING    ${pid}\n`,
        processInspectorFn: () => ({
            pid,
            name: "SiYuan-Kernel.exe",
            executablePath: kernelPath,
            creationTimeMs: createdAtMs,
            commandLine: `"${kernelPath}" serve --workspace "${ws}" --port ${port}`,
        }),
    };
    const reuseOk = await tryReuseLiveInstance(okDeps);
    assert.equal(reuseOk.reused, true);
    assert.equal(seedCalls, 1);

    const stopOk = await stopLiveInstance(okDeps);
    assert.equal(stopOk.stopped, true);
    assert.equal(stopOk.httpExitSent, true);
    assert.equal(killCalls, 1);
});

test("background-orchestrator 负例：陈旧 target.json、错工作区、PID 重用、端口换主时零 /api/system/exit 与零强杀", async () => {
    const mod = await import(pathToFileURL(path.resolve(__dirname, "../scripts/e2e/background-orchestrator.mjs")).href);
    const root = makeTempRoot("swss-bg-guard-");
    const ws = path.join(root, "job-1");
    const artifactDir = path.join(root, "artifacts");
    fs.mkdirSync(ws, { recursive: true });
    fs.mkdirSync(artifactDir, { recursive: true });

    const port = 32501;
    const pid = 71234;
    const kernelPath = HOST_KERNEL_PATH;
    const createdAtMs = 1764000000000;

    fs.writeFileSync(path.join(artifactDir, "target.json"), JSON.stringify({
        baseURL: `http://127.0.0.1:${port}`,
        token: "tok",
        kernelPid: pid,
        port,
        workspace: ws,
        kernelPath,
        kernelCreatedAtMs: createdAtMs,
    }));

    let fetchCalls = 0;
    let killCalls = 0;

    // 1. 错工作区拒绝
    const wrongWs = await mod.requestKernelExit(artifactDir, path.join(root, "other-job"), port, {
        managedRoots: [root],
        platform: "win32",
        fetchImpl: async () => { fetchCalls += 1; return { ok: true }; },
        killFn: () => { killCalls += 1; },
        portProbeFn: () => `  TCP    127.0.0.1:${port}    0.0.0.0:0    LISTENING    ${pid}\n`,
        processInspectorFn: () => ({
            pid,
            name: "SiYuan-Kernel.exe",
            executablePath: kernelPath,
            creationTimeMs: createdAtMs,
            commandLine: `"${kernelPath}" serve --workspace "${ws}" --port ${port}`,
        }),
    });
    assert.equal(wrongWs.refused, true);
    assert.equal(fetchCalls, 0);
    assert.equal(killCalls, 0);

    // 2. 子进程 PID 重用拒绝
    const reusedChild = await mod.verifyAndTerminateChildProcess(88991, createdAtMs, {
        platform: "win32",
        processInspectorFn: () => ({
            pid: 88991,
            name: "node.exe",
            executablePath: process.execPath,
            creationTimeMs: createdAtMs + 90_000,
            commandLine: "node unrelated.js",
        }),
        killFn: () => { killCalls += 1; },
    });
    assert.equal(reusedChild.refused, true);
    assert.equal(killCalls, 0);

    // 3. 命令行伪装子串（例如 D:\ws-evil 包含 D:\ws 前缀）精确拒绝
    const prefixSpoof = verifyOwnedKernelProcess({
        pid,
        expectedPort: port,
        expectedWorkspace: ws,
        expectedKernelPath: kernelPath,
        expectedCreatedAtMs: createdAtMs,
        managedRoots: [root],
        platform: "win32",
        portProbeFn: () => `  TCP    127.0.0.1:${port}    0.0.0.0:0    LISTENING    ${pid}\n`,
        processInspectorFn: () => ({
            pid,
            name: "SiYuan-Kernel.exe",
            executablePath: kernelPath,
            creationTimeMs: createdAtMs,
            commandLine: `"${kernelPath}" serve --workspace "${ws}-evil" --port ${port}`,
        }),
    });
    assert.equal(prefixSpoof.owned, false);
    assert.match(prefixSpoof.reason, /cmdline_workspace_mismatch/);

    // 4. 正例：完全核验通过后允许安全发 exit 与终止
    const okExit = await mod.requestKernelExit(artifactDir, ws, port, {
        managedRoots: [root],
        platform: "win32",
        fetchImpl: async () => { fetchCalls += 1; return { ok: true }; },
        killFn: () => { killCalls += 1; },
        portProbeFn: () => `  TCP    127.0.0.1:${port}    0.0.0.0:0    LISTENING    ${pid}\n`,
        processInspectorFn: () => ({
            pid,
            name: "SiYuan-Kernel.exe",
            executablePath: kernelPath,
            creationTimeMs: createdAtMs,
            commandLine: `"${kernelPath}" serve --workspace "${ws}" --port ${port}`,
        }),
    });
    assert.equal(okExit.refused, false);
    assert.equal(okExit.httpExitSent, true);
    assert.equal(fetchCalls, 1);
    assert.equal(killCalls, 1);

    // 5. --workspace-root 传入受保护目录时 parseArgs 拒绝
    assert.throws(
        () => mod.parseArgs(["--workspace-root", "D:\\SIYUAN"]),
        /SANDBOX-SECURITY/,
    );
});

function createInMemoryFsMock({ root, ws, symlinks = {}, dirs = new Set(), files = {} }) {
    const norm = (p) => path.resolve(p).toLowerCase().replace(/\\/g, "/");
    const writes = [];
    const deletes = [];
    const lstats = [];

    const allDirs = new Set([norm(os.tmpdir()), norm(root), norm(ws), ...[...dirs].map(norm)]);
    const fileMap = new Map();
    for (const [k, v] of Object.entries(files)) {
        fileMap.set(norm(k), String(v));
    }
    const symlinkMap = new Map();
    for (const [k, v] of Object.entries(symlinks)) {
        symlinkMap.set(norm(k), String(v));
    }

    function existsSync(p) {
        const key = norm(p);
        return allDirs.has(key) || fileMap.has(key) || symlinkMap.has(key);
    }

    function lstatSync(p) {
        const resolved = path.resolve(p);
        lstats.push(resolved);
        const key = norm(resolved);
        if (symlinkMap.has(key)) {
            return {
                isSymbolicLink: () => true,
                isDirectory: () => false,
                isFile: () => false,
            };
        }
        if (allDirs.has(key)) {
            return {
                isSymbolicLink: () => false,
                isDirectory: () => true,
                isFile: () => false,
            };
        }
        if (fileMap.has(key)) {
            return {
                isSymbolicLink: () => false,
                isDirectory: () => false,
                isFile: () => true,
            };
        }
        const err = new Error(`ENOENT: no such file or directory, lstat '${resolved}'`);
        err.code = "ENOENT";
        throw err;
    }

    function realpathSync(p) {
        const resolved = path.resolve(p);
        const key = norm(resolved);
        if (symlinkMap.has(key)) return symlinkMap.get(key);
        for (const [linkKey, target] of symlinkMap.entries()) {
            if (key.startsWith(`${linkKey}/`)) {
                const suffix = key.slice(linkKey.length);
                return path.join(target, suffix);
            }
        }
        return resolved;
    }

    function readdirSync(p) {
        const key = norm(p);
        if (!allDirs.has(key) && !symlinkMap.has(key)) {
            const err = new Error(`ENOENT: no such directory '${p}'`);
            err.code = "ENOENT";
            throw err;
        }
        const prefix = `${key}/`;
        const names = new Set();
        for (const candidate of [...allDirs, ...fileMap.keys(), ...symlinkMap.keys()]) {
            if (candidate.startsWith(prefix)) {
                const rest = candidate.slice(prefix.length);
                if (rest && !rest.includes("/")) {
                    names.add(rest);
                }
            }
        }
        return [...names];
    }

    return {
        writes,
        deletes,
        lstats,
        existsSync,
        lstatSync,
        realpathSync,
        readdirSync,
        readFileSync(p) {
            const key = norm(p);
            if (!fileMap.has(key)) {
                const err = new Error(`ENOENT: '${p}'`);
                err.code = "ENOENT";
                throw err;
            }
            return fileMap.get(key);
        },
        mkdirSync(p) {
            writes.push({ op: "mkdirSync", path: path.resolve(p) });
            allDirs.add(norm(p));
        },
        writeFileSync(p, data) {
            writes.push({ op: "writeFileSync", path: path.resolve(p) });
            fileMap.set(norm(p), String(data));
        },
        rmSync(p) {
            deletes.push({ op: "rmSync", path: path.resolve(p) });
        },
        cpSync(src, dst) {
            writes.push({ op: "cpSync", path: path.resolve(dst), src: path.resolve(src) });
        },
        copyFileSync(src, dst) {
            writes.push({ op: "copyFileSync", path: path.resolve(dst), src: path.resolve(src) });
        },
        openSync(p, flags) {
            writes.push({ op: "openSync", path: path.resolve(p), flags });
            return 99;
        },
    };
}

test("serve-isolated 纯 mock 负例：合法 workspace + 合法 owner，子目录 conf 或 data/plugins 为越界 junction/symlink 时 0 写 0 删", async () => {
    const root = path.join(os.tmpdir(), "swss-pure-mock-root");
    const ws = path.join(root, "preview-ws");
    const baseFiles = {
        [path.join(ws, OWNER_MARKER_FILE)]: JSON.stringify({
            owner: SERVE_OWNER,
            workspace: ws,
            port: 43928,
            pid: process.pid,
        }),
        [path.join(ws, MARKER_FILE)]: JSON.stringify({
            createdBy: SERVE_OWNER,
            workspace: ws,
        }),
    };

    // 1. 子目录 conf 为越界 junction -> prepareFreshWorkspace (非 fresh 与 fresh)、conf.json 读写全部拦截且 0 写 0 删
    const confMock = createInMemoryFsMock({
        root,
        ws,
        symlinks: {
            [path.join(ws, "conf")]: "D:\\SIYUAN\\conf",
        },
        files: baseFiles,
    });

    assert.throws(
        () => prepareFreshWorkspace(ws, { isFresh: false, managedRoots: [root], allowExactManagedRoot: false, fsOps: confMock }),
        /SANDBOX-SECURITY/,
    );
    assert.equal(confMock.writes.length, 0);
    assert.equal(confMock.deletes.length, 0);
    assert.ok(confMock.lstats.some((p) => p.toLowerCase().endsWith("\\conf") || p.toLowerCase().endsWith("/conf")));

    assert.throws(
        () => prepareFreshWorkspace(ws, { isFresh: true, managedRoots: [root], allowExactManagedRoot: false, fsOps: confMock }),
        /SANDBOX-SECURITY/,
    );
    assert.equal(confMock.writes.length, 0);
    assert.equal(confMock.deletes.length, 0);

    assert.throws(
        () => writeWorkspaceConf(ws, { managedRoots: [root], allowExactManagedRoot: false, fsOps: confMock }),
        /SANDBOX-SECURITY/,
    );
    assert.equal(confMock.writes.length, 0);

    assert.throws(
        () => readWorkspaceToken(ws, { managedRoots: [root], allowExactManagedRoot: false, fsOps: confMock }),
        /SANDBOX-SECURITY/,
    );

    // 2. 子目录 data/plugins 为越界 junction -> prepareFreshWorkspace 与 copyDistToWorkspace 拦截且 0 写 0 删
    const pluginsMock = createInMemoryFsMock({
        root,
        ws,
        dirs: new Set([path.join(ws, "data")]),
        symlinks: {
            [path.join(ws, "data", "plugins")]: "D:\\SIYUAN\\data\\plugins",
        },
        files: baseFiles,
    });

    assert.throws(
        () => prepareFreshWorkspace(ws, { isFresh: false, managedRoots: [root], allowExactManagedRoot: false, fsOps: pluginsMock }),
        /SANDBOX-SECURITY/,
    );
    assert.throws(
        () => copyDistToWorkspace(ws, { managedRoots: [root], allowExactManagedRoot: false, skipBuild: true, fsOps: pluginsMock }),
        /SANDBOX-SECURITY/,
    );
    assert.equal(pluginsMock.writes.length, 0);
    assert.equal(pluginsMock.deletes.length, 0);

    // 3. 已存在插件目录内部子树含重解析点 (data/plugins/siyuan-speed-switch/i18n -> 外部) -> 递归校验拦截且 0 写 0 删
    const nestedTreeMock = createInMemoryFsMock({
        root,
        ws,
        dirs: new Set([
            path.join(ws, "data"),
            path.join(ws, "data", "plugins"),
            path.join(ws, "data", "plugins", "siyuan-speed-switch"),
        ]),
        symlinks: {
            [path.join(ws, "data", "plugins", "siyuan-speed-switch", "i18n")]: "D:\\SIYUAN\\i18n",
        },
        files: baseFiles,
    });
    assert.throws(
        () => copyDistToWorkspace(ws, { managedRoots: [root], allowExactManagedRoot: false, skipBuild: true, fsOps: nestedTreeMock }),
        /SANDBOX-SECURITY/,
    );
    assert.equal(nestedTreeMock.writes.length, 0);
    assert.equal(nestedTreeMock.deletes.length, 0);

    // 4. data/storage/petal 为越界 junction -> writePetalsConfig 与 seedWorkspaceContent 拦截，0 写 0 删 0 HTTP
    const petalMock = createInMemoryFsMock({
        root,
        ws,
        dirs: new Set([path.join(ws, "data"), path.join(ws, "data", "storage")]),
        symlinks: {
            [path.join(ws, "data", "storage", "petal")]: "D:\\SIYUAN\\data\\storage\\petal",
        },
        files: baseFiles,
    });
    assert.throws(
        () => writePetalsConfig(ws, { managedRoots: [root], allowExactManagedRoot: false, fsOps: petalMock }),
        /SANDBOX-SECURITY/,
    );
    let seedFetchCalls = 0;
    await assert.rejects(
        () => seedWorkspaceContent("http://127.0.0.1:43928", "tok", ws, 43928, {
            managedRoots: [root],
            allowExactManagedRoot: false,
            fsOps: petalMock,
            fetchImpl: async () => { seedFetchCalls += 1; return { json: async () => ({ code: 0, data: {} }) }; },
        }),
        /SANDBOX-SECURITY/,
    );
    assert.equal(seedFetchCalls, 0);
    assert.equal(petalMock.writes.length, 0);
    assert.equal(petalMock.deletes.length, 0);

    // 5. kernel.log 为 symlink -> openKernelLog 拦截且 0 open/write
    const logMock = createInMemoryFsMock({
        root,
        ws,
        symlinks: {
            [path.join(ws, "kernel.log")]: "D:\\SIYUAN\\kernel.log",
        },
        files: baseFiles,
    });
    assert.throws(
        () => openKernelLog(ws, { managedRoots: [root], allowExactManagedRoot: false, fsOps: logMock }),
        /SANDBOX-SECURITY/,
    );
    assert.equal(logMock.writes.length, 0);

    // 6. 正例：干净受管工作区下 assertSafeManagedTargetPath 允许合规目标路径
    const cleanMock = createInMemoryFsMock({
        root,
        ws,
        dirs: new Set([path.join(ws, "conf"), path.join(ws, "data"), path.join(ws, "data", "plugins")]),
        files: baseFiles,
    });
    const safeConf = assertSafeManagedTargetPath(path.join(ws, "conf", "conf.json"), ws, { fsOps: cleanMock });
    assert.equal(safeConf, path.resolve(ws, "conf", "conf.json"));
    assert.throws(
        () => assertSafeManagedTargetPath(ws, ws, { fsOps: cleanMock }),
        /SANDBOX-SECURITY/,
    );
});
