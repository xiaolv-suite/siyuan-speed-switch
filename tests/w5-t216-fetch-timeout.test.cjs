"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");

const {
    mountExternalCommandTransport,
    publishExternalReceipt,
    EXTERNAL_COMMAND_FETCH_TIMEOUT_MS,
} = require("../src/api/external-command-receiver.ts");
const { createHostBridge, DEFAULT_HOST_BRIDGE_TIMEOUT_MS } = require("../src/core/bridge/host-bridge.ts");
const { isLvFetchTimeoutError } = require("../src/libs/core/lv-http.ts");
const {
    openMobileSnippetToggleSheet,
    MOBILE_SNIPPET_FETCH_TIMEOUT_MS,
} = require("../src/mobile-snippet-toggles.ts");

function withHangingFetch(fn) {
    const originalFetch = globalThis.fetch;
    let aborted = false;
    let capturedSignal = null;
    globalThis.fetch = (_url, init) => {
        capturedSignal = init && init.signal ? init.signal : null;
        return new Promise((_resolve, reject) => {
            if (!capturedSignal) return;
            capturedSignal.addEventListener("abort", () => {
                aborted = true;
                reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
            });
        });
    };
    return Promise.resolve()
        .then(() => fn({
            wasAborted: () => aborted,
            signal: () => capturedSignal,
        }))
        .finally(() => {
            globalThis.fetch = originalFetch;
        });
}

test("T-W2-16 raikiri: 常量默认超时为有界正数", () => {
    assert.ok(EXTERNAL_COMMAND_FETCH_TIMEOUT_MS > 0);
    assert.ok(DEFAULT_HOST_BRIDGE_TIMEOUT_MS > 0);
    assert.ok(MOBILE_SNIPPET_FETCH_TIMEOUT_MS > 0);
});

test("T-W2-16 raikiri: publishExternalReceipt 超时 abort 底层 fetch", async () => {
    await withHangingFetch(async ({ wasAborted, signal }) => {
        const started = Date.now();
        await assert.rejects(
            () => publishExternalReceipt({
                v: 1, id: "r1", op: "doc.open", status: "ok", finishedAt: new Date().toISOString(), elapsedMs: 1,
            }, { timeoutMs: 20 }),
            (err) => isLvFetchTimeoutError(err) && err.timeoutMs === 20,
        );
        assert.equal(wasAborted(), true, "超时必须 abort 底层 fetch");
        assert.ok(signal() instanceof AbortSignal);
        assert.ok(Date.now() - started < 1000);
    });
});

test("T-W2-16 raikiri: mountExternalCommandTransport 轮询 getFile 超时 abort", async () => {
    await withHangingFetch(async ({ wasAborted, signal }) => {
        const receiver = { submit: async () => {}, dispose: () => {} };
        const stop = mountExternalCommandTransport(receiver, () => true, { timeoutMs: 20 });
        try {
            const started = Date.now();
            while (!wasAborted() && Date.now() - started < 1000) {
                await new Promise((resolve) => setTimeout(resolve, 10));
            }
            assert.equal(wasAborted(), true, "轮询 getFile 超时必须 abort 底层 fetch");
            assert.ok(signal() instanceof AbortSignal);
        } finally {
            stop();
        }
    });
});

test("T-W2-16 raikiri: HostBridge 默认 fallback fetch 超时 abort", async () => {
    await withHangingFetch(async ({ wasAborted, signal }) => {
        const bridge = createHostBridge();
        const started = Date.now();
        await assert.rejects(
            () => bridge.fetchKernelJson("/api/system/version", {}, { timeoutMs: 20 }),
            (err) => isLvFetchTimeoutError(err) && err.timeoutMs === 20,
        );
        assert.equal(wasAborted(), true, "HostBridge fallback 超时必须 abort 底层 fetch");
        assert.ok(signal() instanceof AbortSignal);
        assert.ok(Date.now() - started < 1000);
    });
});

test("T-W2-16 raikiri: mobile-snippet-toggles postSnippet 超时 abort", async () => {
    const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "http://localhost/" });
    const prevWindow = global.window;
    const prevDocument = global.document;
    global.window = dom.window;
    global.document = dom.window.document;
    let aborted = false;
    let capturedSignal = null;
    let resolveAbort;
    const abortedPromise = new Promise((resolve) => { resolveAbort = resolve; });
    try {
        const handle = openMobileSnippetToggleSheet({
            doc: dom.window.document,
            fetchTimeoutMs: 20,
            i18n: { mobileSnippetTogglesTitle: "T", close: "x" },
            getSnippetSettings: () => ({ enabledCSS: true, enabledJS: false }),
            fetchImpl: (_url, init) => {
                capturedSignal = init && init.signal ? init.signal : null;
                return new Promise((_resolve, reject) => {
                    if (!capturedSignal) return;
                    capturedSignal.addEventListener("abort", () => {
                        aborted = true;
                        resolveAbort();
                        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
                    });
                });
            },
        });
        try {
            await Promise.race([
                abortedPromise,
                new Promise((_, reject) => setTimeout(() => reject(new Error("postSnippet timeout not aborted")), 500)),
            ]);
            assert.equal(aborted, true, "postSnippet 超时必须 abort 底层 fetch");
            assert.ok(capturedSignal instanceof AbortSignal);
        } finally {
            handle.destroy();
        }
    } finally {
        if (prevWindow === undefined) delete global.window; else global.window = prevWindow;
        if (prevDocument === undefined) delete global.document; else global.document = prevDocument;
    }
});
