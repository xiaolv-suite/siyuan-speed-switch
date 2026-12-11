const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadChunkWithRetry } = require("../src/core/chunk-loader");

test("S10: loadChunkWithRetry immediate success and transient retry", async () => {
    // 1. Immediate success
    let calls = 0;
    const res1 = await loadChunkWithRetry(async () => {
        calls++;
        return "loaded";
    });
    assert.equal(res1, "loaded");
    assert.equal(calls, 1);

    // 2. Transient failure then success
    let attempts = 0;
    const res2 = await loadChunkWithRetry(async () => {
        attempts++;
        if (attempts === 1) throw new Error("network transient");
        return "recovered";
    }, 2, 10);
    assert.equal(res2, "recovered");
    assert.equal(attempts, 2);
});

test("S10 Negative probe: persistent failure throws after max retries", async () => {
    let attempts = 0;
    await assert.rejects(
        async () => {
            await loadChunkWithRetry(async () => {
                attempts++;
                throw new Error("persistent 404");
            }, 2, 5);
        },
        /persistent 404/
    );
    assert.equal(attempts, 3, "Initial attempt plus 2 retries = 3 attempts total");
});
