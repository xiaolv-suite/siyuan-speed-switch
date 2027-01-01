"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {saveGistSecretToHost} = require("../src/gist-secrets.ts");
const {
    createExternalCommandReceiver,
    trimExternalCommandJournal,
    EXTERNAL_COMMAND_JOURNAL_MAX_ENTRIES,
    EXTERNAL_COMMAND_JOURNAL_TTL_MS,
} = require("../src/api/external-command-receiver.ts");
const {buildAgentHomeDiagnostics} = require("../src/agent-capabilities.ts");
const rt = require("../src/agent-workspace-runtime.ts");
const audit = require("../src/agent-readonly-audit.ts");

const SOURCE_ROOT = path.join(__dirname, "..", "src");

function withGlobalWindow(value, fn) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
    if (value === undefined) delete globalThis.window;
    else Object.defineProperty(globalThis, "window", {configurable: true, writable: true, value});
    return Promise.resolve()
        .then(fn)
        .finally(() => {
            if (previous) Object.defineProperty(globalThis, "window", previous);
            else delete globalThis.window;
        });
}

async function fingerprintOf(op, args) {
    const encoded = new TextEncoder().encode(JSON.stringify({op, args}));
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
}

function makeCommand(id, op, args, createdAt, ttlMs = 60000) {
    return {v: 1, id, op, args, createdAt: new Date(createdAt).toISOString(), ttlMs};
}

function makeEntry(id, fingerprint, at, receipt = {}, extra = {}) {
    return {
        id,
        fingerprint,
        at,
        receipt: {
            v: 1,
            id,
            op: "commands.list",
            status: "recorded",
            finishedAt: new Date(at).toISOString(),
            elapsedMs: 1,
            ...receipt,
        },
        ...extra,
    };
}

test("four-primitives: saveGistSecretToHost uses shared isHostReadOnly while keeping readOnlyFallback", async () => {
    const hosts = [
        ["siyuan.isReadOnly", {siyuan: {isReadOnly: true}}],
        ["top isReadOnly", {isReadOnly: true}],
        ["top isAdmin=false", {isAdmin: false}],
        ["siyuan.isPublish", {siyuan: {isPublish: true}}],
        ["siyuan.isAdmin=false", {siyuan: {isAdmin: false}}],
        ["siyuan.config.readonly", {siyuan: {config: {readonly: true}}}],
        ["siyuan.config.isAdmin=false", {siyuan: {config: {isAdmin: false}}}],
    ];
    for (const [label, hostWindow] of hosts) {
        let kernelCalls = 0;
        const result = await saveGistSecretToHost("ghp_fourPrimitives1234", {
            hostWindow,
            postKernel: async () => {
                kernelCalls += 1;
                return {code: 0, msg: "", data: {items: []}};
            },
        });
        assert.equal(result.ok, false, label);
        assert.equal(result.readOnlyFallback, true, label);
        assert.equal(result.reason, "readonly_or_non_admin", label);
        assert.equal(kernelCalls, 0, `${label} must not call kernel`);
    }
});

test("four-primitives: external receiver rejects checkin.record under host readonly before journal/execute, reads/nav stay allowed", async () => {
    const fixed = 1_800_000_000_000;
    await withGlobalWindow({siyuan: {isPublish: true}}, async () => {
        let loadCalls = 0;
        let saveCalls = 0;
        let executeCalls = 0;
        const receiver = createExternalCommandReceiver({
            policy: () => ({enabled: true, allowNavigation: true, allowWrites: true}),
            load: async () => {
                loadCalls += 1;
                return [];
            },
            save: async () => {
                saveCalls += 1;
            },
            publish: async () => {},
            execute: async (op) => {
                executeCalls += 1;
                return {ok: true, op};
            },
            now: () => fixed,
        });
        try {
            const writeReceipt = await receiver.submit(makeCommand("req-host-ro", "checkin.record", {itemId: "habit-1", value: 1, unit: "count"}, fixed));
            assert.equal(writeReceipt.status, "rejected");
            assert.equal(writeReceipt.message, "host-readonly");
            assert.equal(writeReceipt.v, 1);
            assert.equal(writeReceipt.id, "req-host-ro");
            assert.equal(writeReceipt.op, "checkin.record");
            assert.equal(Number.isFinite(writeReceipt.elapsedMs), true);
            assert.equal(loadCalls, 0, "readonly write rejection must not load journal");
            assert.equal(saveCalls, 0, "readonly write rejection must not persist journal reservation");
            assert.equal(executeCalls, 0, "readonly write rejection must not execute checkin.record");

            const readReceipt = await receiver.submit(makeCommand("req-host-read", "commands.list", {}, fixed));
            assert.equal(readReceipt.status, "recorded");
            const navReceipt = await receiver.submit(makeCommand("req-host-nav", "doc.open", {id: "20260101120000-abc1234"}, fixed));
            assert.equal(navReceipt.status, "recorded");
            assert.equal(executeCalls, 2);
        } finally {
            receiver.dispose();
        }
    });
});

test("four-primitives: journal trimming keeps exact 24h boundary and newest 512 entries", () => {
    const fixed = 1_800_000_000_000;
    const exactBoundary = makeEntry("exact-24h", "fp", fixed - EXTERNAL_COMMAND_JOURNAL_TTL_MS);
    const justInside = makeEntry("just-inside", "fp", fixed - EXTERNAL_COMMAND_JOURNAL_TTL_MS + 1);
    const expired = makeEntry("expired", "fp", fixed - EXTERNAL_COMMAND_JOURNAL_TTL_MS - 1);
    const fresh = makeEntry("fresh", "fp", fixed);
    const trimmed = trimExternalCommandJournal([expired, exactBoundary, justInside, fresh], fixed);
    assert.deepEqual(trimmed.map((entry) => entry.id), ["just-inside", "fresh"]);

    const many = Array.from({length: EXTERNAL_COMMAND_JOURNAL_MAX_ENTRIES + 3}, (_, index) =>
        makeEntry(`id-${index}`, "fp", fixed - 10000 + index));
    const capped = trimExternalCommandJournal(many, fixed);
    assert.equal(capped.length, EXTERNAL_COMMAND_JOURNAL_MAX_ENTRIES);
    assert.equal(capped[0].id, "id-3");
    assert.equal(capped[capped.length - 1].id, `id-${EXTERNAL_COMMAND_JOURNAL_MAX_ENTRIES + 2}`);
});

test("four-primitives: journal trimming protects unconfirmed reservations and leaves malformed journals intact", () => {
    const fixed = 1_800_000_000_000;
    const reservation = makeEntry("pending-reservation", "fp-pending", fixed - 5000, {
        status: "unknown",
        message: "reserved-result-not-confirmed",
    });
    const confirmed = Array.from({length: 512}, (_, index) =>
        makeEntry(`confirmed-${index}`, "fp", fixed - 1000 + index));
    const capped = trimExternalCommandJournal([reservation, ...confirmed], fixed);
    assert.equal(capped.length, 512);
    assert.ok(capped.some((entry) => entry.id === "pending-reservation"), "unconfirmed reservation must be retained");
    assert.equal(capped.some((entry) => entry.id === "confirmed-0"), false, "oldest confirmed entry is evicted first");
    assert.equal(capped.filter((entry) => entry.id.startsWith("confirmed-")).length, 511);

    const malformed = [{id: "broken"}];
    assert.deepEqual(trimExternalCommandJournal(malformed, fixed), malformed, "invalid entries must stay for receiver journal-invalid");
});

test("four-primitives: receiver load uses shared journal trimming, keeps id dedup and rejects invalid journals", async () => {
    const fixed = 1_800_000_000_000;
    const args = {limit: 10};
    const fingerprint = await fingerprintOf("commands.list", args);
    const expired = makeEntry("req-expired", fingerprint, fixed - EXTERNAL_COMMAND_JOURNAL_TTL_MS);
    const kept = makeEntry("req-kept", fingerprint, fixed - 1000, {data: {cached: true}});
    const created = new Date(fixed - 1000).toISOString();

    let saveCalls = 0;
    let executeCalls = 0;
    const receiver = createExternalCommandReceiver({
        policy: () => ({enabled: true, allowNavigation: true, allowWrites: false}),
        load: async () => [expired, kept],
        save: async () => {
            saveCalls += 1;
        },
        publish: async () => {},
        execute: async () => {
            executeCalls += 1;
            return {ok: true};
        },
        now: () => fixed,
    });
    try {
        const duplicate = await receiver.submit(makeCommand("req-kept", "commands.list", args, fixed - 1000));
        assert.equal(duplicate.status, "recorded");
        assert.deepEqual(duplicate.data, {cached: true});
        assert.equal(saveCalls, 0, "dedup hit must not write journal");
        assert.equal(executeCalls, 0, "dedup hit must not replay side effects");

        const expiredReplay = await receiver.submit(makeCommand("req-expired", "commands.list", args, fixed - 1000));
        assert.equal(expiredReplay.status, "recorded");
        assert.equal(executeCalls, 1, "expired exact-24h entry is evicted, allowing a fresh request");
        assert.equal(saveCalls, 2, "fresh request persists reservation and result");
    } finally {
        receiver.dispose();
    }

    const invalidReceiver = createExternalCommandReceiver({
        policy: () => ({enabled: true, allowNavigation: false, allowWrites: false}),
        load: async () => [{id: "broken"}],
        save: async () => {},
        publish: async () => {},
        execute: async () => ({ok: true}),
        now: () => fixed,
    });
    try {
        const invalid = await invalidReceiver.submit(makeCommand("req-invalid", "commands.list", {}, fixed));
        assert.equal(invalid.status, "rejected");
        assert.equal(invalid.message, "journal-invalid");
    } finally {
        invalidReceiver.dispose();
    }
});

test("four-primitives: lifecycle journal load/save share the bounded journal trim helper", () => {
    const source = fs.readFileSync(path.join(SOURCE_ROOT, "runtime", "lifecycle-commands.ts"), "utf8");
    assert.match(source, /trimExternalCommandJournal\(disk\.value, Date\.now\(\)\)/);
    assert.match(source, /trimExternalCommandJournal\(entries, Date\.now\(\)\)/);
    const receiverSource = fs.readFileSync(path.join(SOURCE_ROOT, "api", "external-command-receiver.ts"), "utf8");
    assert.match(receiverSource, /trimBoundedLogEntries/);
});

test("four-primitives: agent home diagnostics are trimmed/sorted through bounded log helper", () => {
    const now = 1_800_000_000_000;
    const items = [
        {type: "cache", moduleId: "recent-documents", device: "desktop", at: now - 300000},
        {type: "timeout", moduleId: "today-tasks", device: "mobile", at: now - 100000},
        {type: "empty", moduleId: "old-widget", device: "sidebar", at: now - 200000},
        {type: "failed", moduleId: "too-old", device: "desktop", at: now - 3600001},
    ];
    const result = buildAgentHomeDiagnostics(items, 2, 60, now);
    assert.deepEqual(result.diagnostics.map((item) => item.moduleId), ["old-widget", "today-tasks"]);
    assert.deepEqual(result.diagnostics.map((item) => item.at), [now - 200000, now - 100000]);
    assert.equal(result.summary.total, 3);
});

test("four-primitives: workspace runtime event queues and registry history retain newest sequences", () => {
    const queue = rt.createWorkspaceCapabilityEventQueue(4);
    for (let i = 0; i < 6; i += 1) queue.push([{type: "plans", delta: 1}]);
    const batch = queue.readSince(0, 4);
    assert.deepEqual(batch.events.map((entry) => entry.sequence), [3, 4, 5, 6]);
    assert.equal(batch.cursor, 6);
    assert.equal(batch.truncated, true);
    assert.deepEqual(queue.read(), Array.from({length: 4}, () => ({type: "plans", delta: 1})));
    assert.equal(queue.status().cursor, 6);

    const registry = rt.createWorkspaceCapabilityRuntimeSessionRegistry();
    const diffQueue = rt.createWorkspaceCapabilityRuntimeRegistryDiffQueue(4);
    try {
        for (let i = 0; i < 6; i += 1) {
            const session = registry.create(4);
            registry.remove(session.sessionId);
            diffQueue.push([{type: "created", sessionId: "ws-12345678"}]);
        }
        assert.equal(registry.events().length, 8);
        assert.equal(registry.eventCursor(), 12);
        assert.equal(registry.eventsSince(3).truncated, true);
        assert.equal(registry.eventsSince(4).truncated, false);
        assert.equal(registry.eventsSince(4).events[0].sequence, 5);
        assert.equal(diffQueue.readSince(0, 4).events.length, 4);
        assert.equal(diffQueue.readSince(0, 4).events[0].sequence, 3);
    } finally {
        registry.dispose();
        diffQueue.dispose();
    }
});

test("four-primitives: agent readonly audit history keeps newest sequences and cursor semantics", () => {
    const history = audit.createAgentReadOnlyAuditHistory(3);
    for (let i = 0; i < 6; i += 1) {
        const recorded = history.record({device: i % 2 === 0 ? "desktop" : "mobile", status: "ready"});
        assert.equal(recorded.sequence, i + 1);
    }
    assert.deepEqual(history.list().map((entry) => entry.sequence), [4, 5, 6]);
    assert.deepEqual(history.since(4).map((entry) => entry.sequence), [5, 6]);
    assert.deepEqual(history.events().map((event) => event.sequence), [4, 5, 6]);
    assert.deepEqual(history.events(5).map((event) => event.sequence), [6]);
    assert.equal(history.status().latestSequence, 6);
});
