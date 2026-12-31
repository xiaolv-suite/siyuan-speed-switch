/**
 * W5-B2 路径 A spike（speed 消费端；只读设计验证，不合并/未接入生产 import）。
 * 验证：
 * - runtime 未加载或 feature flag 关闭 -> 内联 ecosystem-bridge-kit fallback；
 * - runtime 托管 moduleHost 可用 -> 命中 hosted API；
 * - 句柄过期（Leader/core epoch 变化）-> fallback 或按需重新 acquire；
 * - await bootstrap 后从 inline 切换到 hosted；解析不在模块求值期发生；
 * - 不新增任何 __LV_*__ 全局键。
 */
require("./ts-register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    bootstrapHostedBridge,
    createDualTrackBridge,
    getRuntimeModuleHost,
    LV_HOSTED_BRIDGE_NAME,
    LV_HOSTED_BRIDGE_RANGE,
    LV_HOSTED_BRIDGE_REQUIRED_CAPS,
} = require("../src/runtime/hosted-bridge-spike.ts");
const inlineBridge = require("../src/api/ecosystem-bridge-kit.ts");

const RUNTIME_SYMBOL = Symbol.for("xiaolv.runtime.v2");

function withWindow(fn) {
    const previous = global.window;
    global.window = { xiaolvCards: { marker: "inline-cards" } };
    const restore = () => {
        if (previous === undefined) delete global.window;
        else global.window = previous;
    };
    let result;
    try {
        result = fn();
    } catch (err) {
        restore();
        throw err;
    }
    if (result && typeof result.then === "function") {
        return Promise.resolve(result).finally(restore);
    }
    restore();
    return result;
}

function makeFakeRuntimeHost() {
    const host = {};
    let leaderEpoch = 1;
    let coreEpoch = 1;
    let active = true;
    let acquireCalls = 0;
    const handleApi = {
        getBridgeSafely: (target) => ({ marker: "hosted-cards", target, rev: "hosted-runtime" }),
    };
    const moduleHost = {
        protocol: 1,
        capability: "module-host/v1",
        acquire(name, opts) {
            acquireCalls += 1;
            assert.equal(name, LV_HOSTED_BRIDGE_NAME);
            assert.equal(opts.versionRange, LV_HOSTED_BRIDGE_RANGE);
            assert.deepEqual([...opts.requiredCapabilities], [...LV_HOSTED_BRIDGE_REQUIRED_CAPS]);
            const boundLeader = leaderEpoch;
            const boundCore = coreEpoch;
            const isActive = () => active && boundLeader === leaderEpoch && boundCore === coreEpoch;
            return {
                ok: true,
                name,
                version: "1.0.0",
                api: handleApi,
                leaderEpoch: boundLeader,
                coreEpoch: boundCore,
                isActive,
                release() {},
            };
        },
    };
    host[RUNTIME_SYMBOL] = { protocol: 200, abiMajor: 2, moduleHost };
    return {
        host,
        moduleHost,
        get acquireCalls() { return acquireCalls; },
        setActive(v) { active = v; },
        bumpLeaderEpoch() { leaderEpoch += 1; },
    };
}

test("W5-B2-PATHA-SPEED-01 runtime 未加载：双轨包装回退内联 ecosystem-bridge-kit", () => {
    withWindow(() => {
        const host = {};
        const legacyBefore = Object.keys(globalThis).filter((k) => k.startsWith("__LV_")).sort();
        assert.equal(getRuntimeModuleHost(host), null);
        const dual = createDualTrackBridge(inlineBridge, { host });
        const bridge = dual.getBridgeSafely("cards");
        assert.equal(bridge.marker, "inline-cards");
        assert.equal(dual.status().hosted, false);
        assert.equal(dual.status().reason, "module_host_unavailable");
        assert.deepEqual(Object.keys(globalThis).filter((k) => k.startsWith("__LV_")).sort(), legacyBefore);
        dual.dispose();
    });
});

test("W5-B2-PATHA-SPEED-02 feature flag 关闭 / 打开：inline 与 hosted 双轨切换且无全局泄漏", () => {
    withWindow(() => {
        const fake = makeFakeRuntimeHost();
        const hostKeysBefore = Object.keys(fake.host).sort();
        assert.ok(getRuntimeModuleHost(fake.host));

        const off = createDualTrackBridge(inlineBridge, { host: fake.host, useHosted: false });
        assert.equal(off.getBridgeSafely("cards").marker, "inline-cards");
        assert.equal(off.status().reason, "feature_flag_off");

        const on = createDualTrackBridge(inlineBridge, { host: fake.host, useHosted: true });
        const hosted = on.getBridgeSafely("cards");
        assert.equal(hosted.marker, "hosted-cards");
        assert.equal(hosted.rev, "hosted-runtime");
        assert.equal(on.status().hosted, true);
        assert.equal(on.status().version, "1.0.0");
        assert.equal(fake.acquireCalls, 1, "active cached handle reused");
        on.getBridgeSafely("contacts");
        assert.equal(fake.acquireCalls, 1);
        assert.deepEqual(Object.keys(fake.host).sort(), hostKeysBefore, "host owns only canonical Symbol state");
        off.dispose();
        on.dispose();
    });
});

test("W5-B2-PATHA-SPEED-03 句柄过期：Leader/core epoch 变化后自动重取或回退 inline", () => {
    withWindow(() => {
        const fake = makeFakeRuntimeHost();
        const cached = createDualTrackBridge(inlineBridge, { host: fake.host, autoReacquire: false });
        assert.equal(cached.getBridgeSafely("cards").marker, "hosted-cards");
        fake.bumpLeaderEpoch();
        assert.equal(cached.getBridgeSafely("cards").marker, "inline-cards", "stale cached handle falls back inline");
        assert.equal(cached.status().reason, "hosted_handle_stale");
        cached.dispose();

        const reacquire = createDualTrackBridge(inlineBridge, { host: fake.host, autoReacquire: true });
        assert.equal(reacquire.getBridgeSafely("cards").marker, "hosted-cards");
        fake.bumpLeaderEpoch();
        assert.equal(reacquire.getBridgeSafely("cards").marker, "hosted-cards", "reacquire new epoch handle");
        assert.equal(reacquire.status().leaderEpoch, 3);
        reacquire.dispose();
    });
});

test("W5-B2-PATHA-SPEED-04 异步 bootstrap 时序：加载前求值拿不到 moduleHost，await 后切到 hosted", async () => {
    await withWindow(async () => {
        const fake = makeFakeRuntimeHost();
        const unloadedHost = {};
        // 模块求值期一次性读取：加载前为 null，且不会因后续加载而“自动变活”。
        const evaluatedBeforeLoad = getRuntimeModuleHost(unloadedHost);
        assert.equal(evaluatedBeforeLoad, null);

        let loadCalls = 0;
        const dual = await bootstrapHostedBridge(
            inlineBridge,
            async (host) => {
                loadCalls += 1;
                await Promise.resolve();
                host[RUNTIME_SYMBOL] = fake.host[RUNTIME_SYMBOL];
            },
            { host: unloadedHost }
        );
        assert.equal(loadCalls, 1);
        assert.equal(evaluatedBeforeLoad, null);
        assert.equal(dual.getBridgeSafely("cards").marker, "hosted-cards");
        assert.equal(dual.status().hosted, true);
        assert.equal(getRuntimeModuleHost(unloadedHost).protocol, 1);
        dual.dispose();

        // 加载失败：静默回退 inline，不抛错。
        const failed = await bootstrapHostedBridge(
            inlineBridge,
            async () => { throw new Error("runtime_script_load_failed"); },
            { host: {} }
        );
        assert.equal(failed.getBridgeSafely("cards").marker, "inline-cards");
        assert.equal(failed.status().reason, "module_host_unavailable");
        failed.dispose();
    });
});
