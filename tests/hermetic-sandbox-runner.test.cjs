const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

async function loadRunner() {
    return await import("../scripts/e2e/hermetic-sandbox-runner.mjs");
}

function createFakeSharedSandbox({
    chromePid = 44551,
    ownershipOk = true,
    ownershipPredicate = null,
    cleanupBrowserReleased = true,
    kernelInspectNullAfterStop = true,
    portFreeAfterStop = true,
} = {}) {
    let deleteCalls = 0;
    let kernelStopCalls = 0;
    const browserCleanupCalls = [];
    const emergencyCalls = [];

    const shared = {
        CHROME_PATH,
        assertValidPort(p) {
            if (!Number.isInteger(p) || p < 32000 || p > 32999) throw new Error(`Invalid port ${p}`);
        },
        getListeningPids() {
            return new Set();
        },
        captureHostConfigHashes() {
            return { workspaceJson: "ws-sha-fixed", portJson: "port-sha-fixed" };
        },
        assertHostUnchanged(before) {
            return { ok: true, before, after: before };
        },
        createSandboxRun({ runsRoot, runId, port }) {
            const root = runsRoot || fs.mkdtempSync(path.join(os.tmpdir(), "lvsw-guard-test-"));
            const runDir = path.join(root, runId);
            const wsDir = path.join(runDir, "ws");
            const homeDir = path.join(runDir, "home");
            const tmpDir = path.join(runDir, "tmp");
            const browserProfileDir = path.join(runDir, "browser-profile");
            fs.mkdirSync(wsDir, { recursive: true });
            fs.mkdirSync(homeDir, { recursive: true });
            fs.mkdirSync(tmpDir, { recursive: true });
            fs.mkdirSync(browserProfileDir, { recursive: true });
            fs.writeFileSync(path.join(runDir, ".xiaolv-sandbox.json"), JSON.stringify({ runId, port }), "utf8");
            return { runId, port, runDir, wsDir, homeDir, tmpDir, browserProfileDir, baseURL: `http://127.0.0.1:${port}` };
        },
        async startIsolatedKernel({ run, onSpawn }) {
            const handle = { pid: 99100, port: run.port, expectedMarker: { kernelPid: 99100 } };
            onSpawn?.(handle);
            return handle;
        },
        inspectProcessIdentity(pid) {
            if (pid === 99100) {
                return kernelInspectNullAfterStop ? null : { pid: 99100 };
            }
            if (pid === chromePid || pid === 44552) {
                return {
                    pid,
                    name: "chrome.exe",
                    executablePath: CHROME_PATH,
                    creationTimeMs: 1700000000000,
                    commandLine: `"${CHROME_PATH}" --user-data-dir="mock"`,
                };
            }
            return null;
        },
        verifyBrowserProcessOwnership(proc) {
            if (typeof ownershipPredicate === "function") {
                return ownershipPredicate(proc);
            }
            return ownershipOk
                ? { owned: true, reason: "verified_chrome_profile_and_creation" }
                : { owned: false, reason: "browser_user_data_dir_mismatch:wrong-profile" };
        },
        async cleanupVerifiedBrowserPids(entries) {
            browserCleanupCalls.push([...entries]);
            return entries.map((e) => ({ pid: e.pid, released: cleanupBrowserReleased }));
        },
        async stopIsolatedKernel() {
            kernelStopCalls += 1;
            return { httpExitSent: true, probeError: null };
        },
        async waitForPortFree() {
            return portFreeAfterStop;
        },
        emergencyCleanupSandbox({ run, spawned, browserEntries }) {
            emergencyCalls.push({ runDir: run.runDir, port: run.port, spawnedPid: spawned?.pid, browserEntries: [...browserEntries] });
            const deleted = Boolean(run.runDir);
            if (deleted) {
                deleteCalls += 1;
                fs.rmSync(run.runDir, { recursive: true, force: true });
            }
            return { dirDeleted: deleted, preservedForDoctor: !deleted };
        },
        safeDeleteSandboxRun(run) {
            deleteCalls += 1;
            fs.rmSync(run.runDir, { recursive: true, force: true });
            return true;
        },
    };

    return {
        shared,
        stats: () => ({ deleteCalls, kernelStopCalls, browserCleanupCalls, emergencyCalls }),
    };
}

test("Wave 0-B 浏览器漏登记反例 1: findChromePidsForProfile 探针异常 fail-closed 并准确区分主/子进程", async () => {
    const { findChromePidsForProfile } = await loadRunner();
    assert.throws(
        () =>
            findChromePidsForProfile("C:\\Temp\\sbx\\browser-profile", {
                execSyncFn: () => {
                    throw new Error("CIM unavailable");
                },
            }),
        /SANDBOX-BROWSER-PROBE-FAILED/,
    );

    const profile = "C:\\Temp\\sbx-1\\browser-profile";
    const fakeOutput = JSON.stringify([
        { pid: 1001, exe: CHROME_PATH, cmd: `"${CHROME_PATH}" --user-data-dir="C:\\Other\\profile"` },
        { pid: 1002, exe: "C:\\Windows\\notepad.exe", cmd: `--user-data-dir="${profile}"` },
        { pid: 2001, exe: CHROME_PATH, cmd: `"${CHROME_PATH}" --headless --user-data-dir="${profile}"` },
        { pid: 2002, exe: CHROME_PATH, cmd: `"${CHROME_PATH}" --type=gpu-process --user-data-dir="${profile}"` },
    ]);
    const res = findChromePidsForProfile(profile, {
        chromePath: CHROME_PATH,
        execSyncFn: () => fakeOutput,
    });
    assert.deepEqual(res.mainPids, [2001]);
    assert.deepEqual(res.allPids, [2001, 2002]);
});

test("Wave 0-B 浏览器漏登记与上下文防泄漏反例 2: 0 PID / 探针抛错 / 归属拒绝时关闭已启 ctx 且保留沙箱目录", async () => {
    if (!fs.existsSync(CHROME_PATH)) return;
    const { launchVerifiedSandboxBrowser, runInVerifiedHermeticSandbox } = await loadRunner();
    const runsRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lvsw-ebg-zero-"));
    try {
        // 2A: 0 PID 校验失败时，helper 内部必须关闭已创建的 ctx，严禁导航并保留沙箱目录
        const { shared: sharedZero, stats: statsZero } = createFakeSharedSandbox();
        let navigatedZero = false;
        let closedZero = 0;
        let runDirZero = "";

        await assert.rejects(
            runInVerifiedHermeticSandbox(
                { port: 32611, runsRoot, runId: "case-zero-pid", shared: sharedZero, registerSignals: false },
                async ({ run, markBrowserLaunchStarted, markBrowserUnverified, markBrowserCloseError, registerBrowserPid }) => {
                    runDirZero = run.runDir;
                    await launchVerifiedSandboxBrowser({
                        run,
                        shared: sharedZero,
                        chromium: { launchPersistentContext: async () => ({ close: async () => { closedZero += 1; } }) },
                        markBrowserLaunchStarted,
                        markBrowserUnverified,
                        markBrowserCloseError,
                        registerBrowserPid,
                        findPids: () => ({ allPids: [], mainPids: [] }),
                    });
                    navigatedZero = true;
                },
            ),
            /SANDBOX-BROWSER-UNVERIFIED/,
        );

        assert.equal(closedZero, 1, "校验失败时 helper 内部必须关闭已创建的 ctx");
        assert.equal(navigatedZero, false);
        assert.equal(statsZero().deleteCalls, 0);
        assert.equal(fs.existsSync(runDirZero), true);

        // 2A-2: 仅有 --type= 子进程（0 个主进程）或超过 1 个主进程均必须拒绝并关闭 ctx
        for (const [label, findOut] of [
            ["only-child-0-main", { allPids: [44552], mainPids: [] }],
            ["multi-main", { allPids: [44551, 44552], mainPids: [44551, 44552] }],
        ]) {
            const { shared: sCase, stats: stCase } = createFakeSharedSandbox();
            let closedCase = 0;
            let runDirCase = "";
            await assert.rejects(
                runInVerifiedHermeticSandbox(
                    { port: label === "only-child-0-main" ? 32617 : 32618, runsRoot, runId: `case-${label}`, shared: sCase, registerSignals: false },
                    async ({ run, markBrowserLaunchStarted, markBrowserUnverified, markBrowserCloseError, registerBrowserPid }) => {
                        runDirCase = run.runDir;
                        await launchVerifiedSandboxBrowser({
                            run,
                            shared: sCase,
                            chromium: { launchPersistentContext: async () => ({ close: async () => { closedCase += 1; } }) },
                            markBrowserLaunchStarted,
                            markBrowserUnverified,
                            markBrowserCloseError,
                            registerBrowserPid,
                            findPids: () => findOut,
                        });
                    },
                ),
                /SANDBOX-BROWSER-UNVERIFIED/,
            );
            assert.equal(closedCase, 1, `${label}: 必须关闭已启动 ctx`);
            assert.equal(stCase().deleteCalls, 0, `${label}: 必须保留沙箱目录`);
            assert.equal(fs.existsSync(runDirCase), true);
        }

        // 2B: findPids 探针抛错且 close 也失败时，AggregateError 保留双错并保留沙箱目录
        const { shared: sharedProbe, stats: statsProbe } = createFakeSharedSandbox();
        let runDirProbe = "";
        let capturedErr = null;
        try {
            await runInVerifiedHermeticSandbox(
                { port: 32615, runsRoot, runId: "case-probe-and-close-fail", shared: sharedProbe, registerSignals: false },
                async ({ run, markBrowserLaunchStarted, markBrowserUnverified, markBrowserCloseError, registerBrowserPid }) => {
                    runDirProbe = run.runDir;
                    await launchVerifiedSandboxBrowser({
                        run,
                        shared: sharedProbe,
                        chromium: {
                            launchPersistentContext: async () => ({
                                close: async () => { throw new Error("close_after_probe_failed"); },
                            }),
                        },
                        markBrowserLaunchStarted,
                        markBrowserUnverified,
                        markBrowserCloseError,
                        registerBrowserPid,
                        findPids: () => { throw new Error("probe_exploded"); },
                    });
                },
            );
        } catch (err) {
            capturedErr = err;
        }
        assert.ok(capturedErr instanceof AggregateError, "探针与关窗双失败必须抛 AggregateError");
        assert.match(capturedErr.message, /probe_exploded/);
        assert.match(capturedErr.message, /close_after_probe_failed/);
        assert.equal(statsProbe().deleteCalls, 0);
        assert.equal(fs.existsSync(runDirProbe), true);
    } finally {
        fs.rmSync(runsRoot, { recursive: true, force: true });
    }
});

test("Wave 0-B 关窗与双错反例 3: ctx.close() 失败及 body+close 双错绝不吞错且保留沙箱目录", async () => {
    if (!fs.existsSync(CHROME_PATH)) return;
    const { launchVerifiedSandboxBrowser, runInVerifiedHermeticSandbox } = await loadRunner();
    const runsRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lvsw-ebg-close-"));
    try {
        // 3A: 主体成功仅 ctx.close() 失败
        const { shared, stats } = createFakeSharedSandbox({ chromePid: 44551, ownershipOk: true });
        let capturedRunDir = "";

        await assert.rejects(
            runInVerifiedHermeticSandbox(
                { port: 32612, runsRoot, runId: "case-close-fail", shared, registerSignals: false },
                async ({
                    run,
                    markBrowserLaunchStarted,
                    markBrowserRegistrationComplete,
                    markBrowserUnverified,
                    markBrowserCloseError,
                    registerBrowserPid,
                }) => {
                    capturedRunDir = run.runDir;
                    const { ctx } = await launchVerifiedSandboxBrowser({
                        run,
                        shared,
                        chromium: {
                            launchPersistentContext: async () => ({
                                close: async () => {
                                    throw new Error("模拟 Chrome close 超时失败");
                                },
                            }),
                        },
                        markBrowserLaunchStarted,
                        markBrowserRegistrationComplete,
                        markBrowserUnverified,
                        markBrowserCloseError,
                        registerBrowserPid,
                        findPids: () => ({ allPids: [44551], mainPids: [44551] }),
                    });
                    try {
                        await ctx.close();
                    } catch (closeErr) {
                        markBrowserCloseError(closeErr);
                        throw closeErr;
                    }
                },
            ),
            /模拟 Chrome close 超时失败/,
        );

        assert.equal(stats().deleteCalls, 0);
        assert.equal(fs.existsSync(capturedRunDir), true);

        // 3B: 真实 ctx.close() 抛错自动触发 markBrowserCloseError（不手动调用）+ body 抛错触发 AggregateError 保留双错
        const { shared: sharedDual, stats: statsDual } = createFakeSharedSandbox({ chromePid: 44551, ownershipOk: true });
        let dualRunDir = "";
        let dualErr = null;
        try {
            await runInVerifiedHermeticSandbox(
                { port: 32616, runsRoot, runId: "case-dual-error", shared: sharedDual, registerSignals: false },
                async ({
                    run,
                    markBrowserLaunchStarted,
                    markBrowserRegistrationComplete,
                    markBrowserUnverified,
                    markBrowserCloseError,
                    registerBrowserPid,
                }) => {
                    dualRunDir = run.runDir;
                    const { ctx } = await launchVerifiedSandboxBrowser({
                        run,
                        shared: sharedDual,
                        chromium: {
                            launchPersistentContext: async () => ({
                                close: async () => { throw new Error("close_boom_secondary"); },
                            }),
                        },
                        markBrowserLaunchStarted,
                        markBrowserRegistrationComplete,
                        markBrowserUnverified,
                        markBrowserCloseError,
                        registerBrowserPid,
                        findPids: () => ({ allPids: [44551], mainPids: [44551] }),
                    });
                    let bodyErr = null;
                    try {
                        throw new Error("body_boom_primary");
                    } catch (err) {
                        bodyErr = err;
                        throw err;
                    } finally {
                        try {
                            await ctx.close();
                        } catch (closeErr) {
                            if (bodyErr) {
                                throw new AggregateError([bodyErr, closeErr], `${bodyErr.message} | ${closeErr.message}`);
                            }
                            throw closeErr;
                        }
                    }
                },
            );
        } catch (err) {
            dualErr = err;
        }
        assert.ok(dualErr instanceof AggregateError, "body+close 双失败必须聚合为 AggregateError");
        assert.match(dualErr.message, /body_boom_primary/);
        assert.match(dualErr.message, /close_boom_secondary/);
        assert.equal(statsDual().deleteCalls, 0);
        assert.equal(fs.existsSync(dualRunDir), true);
    } finally {
        fs.rmSync(runsRoot, { recursive: true, force: true });
    }
});

test("Wave 0-B 5路信号与异常中断反例 4: SIGINT/SIGBREAK/SIGTERM/uncaughtException/unhandledRejection 均 Fail-Closed 保留目录", async () => {
    const { runInVerifiedHermeticSandbox } = await loadRunner();
    const cases = [
        { signal: "SIGINT", expectedExit: 130, throwsSync: false },
        { signal: "SIGBREAK", expectedExit: 131, throwsSync: false },
        { signal: "SIGTERM", expectedExit: 143, throwsSync: false },
        { signal: "uncaughtException", expectedExit: null, throwsSync: true },
        { signal: "unhandledRejection", expectedExit: null, throwsSync: true },
    ];

    for (let i = 0; i < cases.length; i++) {
        const spec = cases[i];
        const runsRoot = fs.mkdtempSync(path.join(os.tmpdir(), `lvsw-ebg-${spec.signal}-`));
        try {
            const { shared, stats } = createFakeSharedSandbox({ chromePid: 44551, ownershipOk: true });
            let emergencyOut = null;
            let exitCode = null;
            let capturedRunDir = "";

            const prevListeners = process.listeners(spec.signal);
            process.removeAllListeners(spec.signal);
            try {
                await assert.rejects(
                    runInVerifiedHermeticSandbox(
                        {
                            port: 32620 + i,
                            runsRoot,
                            runId: `case-${spec.signal}`,
                            shared,
                            registerSignals: true,
                            onEmergencyCleanup: (out) => { emergencyOut = out; },
                            exitFn: (code) => { exitCode = code; },
                        },
                        async ({ run, markBrowserLaunchStarted }) => {
                            capturedRunDir = run.runDir;
                            markBrowserLaunchStarted();
                            if (spec.throwsSync) {
                                process.emit(spec.signal, new Error(`simulated_${spec.signal}`));
                            } else {
                                process.emit(spec.signal);
                            }
                        },
                    ),
                    spec.throwsSync ? new RegExp(`simulated_${spec.signal}`) : /SANDBOX-CLEANUP-UNVERIFIED/,
                );
            } finally {
                for (const fn of prevListeners) process.on(spec.signal, fn);
            }

            if (spec.expectedExit !== null) {
                assert.equal(exitCode, spec.expectedExit, `${spec.signal} 必须退出码 ${spec.expectedExit}`);
            }
            assert.equal(emergencyOut?.dirDeleted, false, `${spec.signal} 紧急清理严禁删除目录`);
            assert.equal(emergencyOut?.preservedForDoctor, true, `${spec.signal} 必须保留 doctor 恢复现场`);
            assert.equal(stats().emergencyCalls.length, 1);
            assert.equal(stats().emergencyCalls[0].runDir, "");
            assert.equal(stats().emergencyCalls[0].spawnedPid, 99100);
            assert.equal(fs.existsSync(capturedRunDir), true);
            assert.equal(fs.existsSync(path.join(capturedRunDir, ".xiaolv-sandbox.json")), true);
        } finally {
            fs.rmSync(runsRoot, { recursive: true, force: true });
        }
    }
});

test("Wave 0-B 正例: 全流程核验通过（PID 登记 + 关窗 + 清核 + 端口释放）安全删除沙箱", async () => {
    if (!fs.existsSync(CHROME_PATH)) return;
    const { launchVerifiedSandboxBrowser, runInVerifiedHermeticSandbox } = await loadRunner();
    const runsRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lvsw-ebg-ok-"));
    try {
        const { shared, stats } = createFakeSharedSandbox({ chromePid: 44551, ownershipOk: true });
        let capturedRunDir = "";

        const res = await runInVerifiedHermeticSandbox(
            { port: 32614, runsRoot, runId: "case-verified-ok", shared, registerSignals: false },
            async ({
                run,
                markBrowserLaunchStarted,
                markBrowserRegistrationComplete,
                markBrowserUnverified,
                markBrowserCloseError,
                registerBrowserPid,
            }) => {
                capturedRunDir = run.runDir;
                const { ctx, mainPid, allPids } = await launchVerifiedSandboxBrowser({
                    run,
                    shared,
                    chromium: { launchPersistentContext: async () => ({ close: async () => {} }) },
                    markBrowserLaunchStarted,
                    markBrowserRegistrationComplete,
                    markBrowserUnverified,
                    markBrowserCloseError,
                    registerBrowserPid,
                    findPids: () => ({ allPids: [44551, 44552], mainPids: [44551] }),
                });
                assert.equal(mainPid, 44551);
                assert.deepEqual(allPids, [44551, 44552]);
                try {
                    await ctx.close();
                } catch (closeErr) {
                    markBrowserCloseError(closeErr);
                    throw closeErr;
                }
                return "ok";
            },
        );

        assert.equal(res.result, "ok");
        assert.equal(stats().deleteCalls, 1);
        assert.equal(fs.existsSync(capturedRunDir), false);
    } finally {
        fs.rmSync(runsRoot, { recursive: true, force: true });
    }
});
