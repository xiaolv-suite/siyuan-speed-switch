const {test} = require('node:test');
const assert = require('node:assert/strict');
require('./ts-register.cjs');
const {normalizeJournalDocumentId, ensureTodayJournal, ensureTodayJournalOutcome, findTodayJournal, findTodayJournalOutcome} = require('../src/journal-actions.js');
const {createEncryptedNotebookGate, formatEncryptedNotebookBlocked} = require('../src/libs/lv-encrypted-notebook');

const ENCRYPTED_NOTEBOOK = '20260906120000-enc0001';
const PLAIN_NOTEBOOK = '20260906120000-pln0001';
const LEGACY_38_NOTEBOOK = '20260906120000-leg0001';
const LOCKED_NOTEBOOK = '20260906120000-lck0001';

function journalCreateResponse(id) {
    return {ok: true, json: async () => ({code: 0, data: {id}})};
}

/** 用仓内契约 A gate 生成真实准入回调：覆盖 3.9 加密/解锁与 3.8 无标记。 */
function notebookGuard(notebooks) {
    const gate = createEncryptedNotebookGate({
        listNotebooks: async () => notebooks,
        blockNotebooks: async () => new Map(),
    });
    return async (notebookID) => {
        const verdict = await gate.checkNotebook(notebookID);
        return {
            ok: verdict.ok,
            message: formatEncryptedNotebookBlocked(verdict.names.filter(Boolean)[0] || '', {action: '创建、写入日记与快速记录'}),
        };
    };
}

test('journal action id normalization accepts document ids and rejects unsafe values', () => {
    assert.equal(normalizeJournalDocumentId(' 20260906120006-ggggggg '), '20260906120006-ggggggg');
    assert.equal(normalizeJournalDocumentId('tab-uuid'), '');
    assert.equal(normalizeJournalDocumentId('20260906120006-unsafe!'), '');
    assert.equal(normalizeJournalDocumentId(null), '');
});

test('journal action rejects a successful response with an unsafe document id', async () => {
    const result = await ensureTodayJournal({
        notebook: 'box-a',
        fetchImpl: async () => ({ok: true, json: async () => ({code: 0, data: {id: 'tab-uuid'}})}),
    });
    assert.equal(result, null);
});

test('journal lookup returns an existing today journal without using the create endpoint', async () => {
    const calls = [];
    const result = await findTodayJournal({
        notebook: '20260906120000-aaaaaaa',
        now: new Date('2026-10-04T12:00:00'),
        fetchImpl: async (endpoint, options) => {
            calls.push({endpoint, options});
            return {ok: true, json: async () => ({code: 0, data: [{id: '20261004120000-bbbbbbb'}]})};
        },
    });
    assert.equal(result, '20261004120000-bbbbbbb');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].endpoint, '/api/query/sql');
    const statement = JSON.parse(calls[0].options.body).stmt;
    assert.match(statement, /custom-dailynote-20261004/);
    assert.match(statement, /2026-10-04/);
    assert.match(statement, /box='20260906120000-aaaaaaa'/);
    assert.doesNotMatch(statement, /createDailyNote/);
});

test('journal lookup returns null for no result, unsafe ids, invalid notebooks, and query failures', async () => {
    let calls = 0;
    const fetchImpl = async () => {
        calls += 1;
        return {ok: true, json: async () => ({code: 0, data: [{id: 'unsafe-id'}]})};
    };
    assert.equal(await findTodayJournal({notebook: '20260906120000-aaaaaaa', fetchImpl}), null);
    assert.equal(await findTodayJournal({notebook: 'notebook\' OR 1=1 --', fetchImpl}), null);
    assert.equal(calls, 1, 'invalid notebook input must not reach the kernel');
    assert.equal(await findTodayJournal({notebook: '20260906120000-aaaaaaa', fetchImpl: async () => ({ok: true, json: async () => ({code: 0, data: []})})}), null);
    assert.equal(await findTodayJournal({notebook: '20260906120000-aaaaaaa', fetchImpl: async () => { throw new Error('offline'); }}), null);
});

test('journal create has a deadline, never retries a write, and reports an uncertain result', async () => {
    let calls = 0;
    let wasAborted = false;
    const result = await ensureTodayJournalOutcome({
        notebook: '20260906120000-aaaaaaa', timeoutMs: 5,
        fetchImpl: (_endpoint, options) => {
            calls += 1;
            options.signal.addEventListener('abort', () => { wasAborted = true; });
            return new Promise(() => {});
        },
    });
    assert.deepEqual({kind: result.error?.kind, outcome: result.outcome, attempts: result.attempts}, {kind: 'timeout', outcome: 'unknown', attempts: 1});
    assert.equal(calls, 1, 'write timeout must not be automatically retried');
    assert.equal(wasAborted, true, 'deadline must cancel the underlying fetch');
});

test('concurrent identical journal creates share one in-flight write', async () => {
    let calls = 0;
    const fetchImpl = async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return {ok: true, json: async () => ({code: 0, data: {id: '20261004120000-bbbbbbb'}})};
    };
    const [first, second] = await Promise.all([
        ensureTodayJournalOutcome({notebook: '20260906120000-aaaaaaa', fetchImpl}),
        ensureTodayJournalOutcome({notebook: '20260906120000-aaaaaaa', fetchImpl}),
    ]);
    assert.equal(calls, 1);
    assert.deepEqual(first, second);
    assert.equal(first.id, '20261004120000-bbbbbbb');
});

test('journal create distinguishes explicit authorization failure from unknown transport outcome', async () => {
    const result = await ensureTodayJournalOutcome({
        notebook: '20260906120000-aaaaaaa',
        fetchImpl: async () => ({ok: false, status: 401}),
    });
    assert.deepEqual({kind: result.error?.kind, outcome: result.outcome}, {kind: 'unauthorized', outcome: 'failed'});
});

test('journal actions use the injected shared request transport when available', async () => {
    const calls = [];
    const requestJson = async (endpoint, body, options) => {
        calls.push({endpoint, body, options});
        return {ok: true, value: endpoint.includes('createDailyNote')
            ? {code: 0, data: {id: '20261004120000-bbbbbbb'}}
            : {code: 0, data: []}, attempts: 1, outcome: 'success'};
    };
    assert.equal((await ensureTodayJournalOutcome({notebook: '20260906120000-aaaaaaa', requestJson})).id, '20261004120000-bbbbbbb');
    const found = await findTodayJournalOutcome({notebook: '20260906120000-aaaaaaa', now: new Date('2026-10-04T12:00:00'), requestJson});
    assert.deepEqual({ok: found.ok, id: found.id, empty: found.empty}, {ok: true, id: null, empty: true});
    assert.equal(calls.length, 2);
    assert.equal(calls[0].endpoint, '/api/filetree/createDailyNote');
    assert.equal(calls[0].options.dedupe, true);
    assert.equal(calls[1].endpoint, '/api/query/sql');
    assert.equal(calls[1].options.latestKey, 'journal:20260906120000-aaaaaaa:2026-10-04');
});

test('WO-08: journal create fails closed on an encrypted notebook without sending any write', async () => {
    let writes = 0;
    const result = await ensureTodayJournalOutcome({
        notebook: ENCRYPTED_NOTEBOOK,
        fetchImpl: async () => {
            writes += 1;
            return journalCreateResponse('20260906120000-day0001');
        },
        assertNotebookWritable: notebookGuard([{id: ENCRYPTED_NOTEBOOK, name: '加密本A', encrypted: true}]),
    });
    assert.equal(result.ok, false);
    assert.equal(result.error.kind, 'encrypted_notebook');
    assert.match(String(result.error.message), /加密笔记本/);
    assert.equal(writes, 0, 'encrypted notebook must not reach createDailyNote');
});

test('WO-08: journal create stays allowed on a plain 3.9 notebook', async () => {
    const endpoints = [];
    const result = await ensureTodayJournalOutcome({
        notebook: PLAIN_NOTEBOOK,
        fetchImpl: async (endpoint) => {
            endpoints.push(endpoint);
            return journalCreateResponse('20260906120000-day0002');
        },
        assertNotebookWritable: notebookGuard([{id: PLAIN_NOTEBOOK, name: '普通本'}]),
    });
    assert.equal(result.ok, true);
    assert.equal(result.id, '20260906120000-day0002');
    assert.deepEqual(endpoints, ['/api/filetree/createDailyNote']);
});

test('WO-08: 3.8 lsNotebooks without encrypted flags stays fail-open', async () => {
    const endpoints = [];
    const result = await ensureTodayJournalOutcome({
        notebook: LEGACY_38_NOTEBOOK,
        fetchImpl: async (endpoint) => {
            endpoints.push(endpoint);
            return journalCreateResponse('20260906120000-day0003');
        },
        // 3.8 只有 closed，没有 encrypted/unlocked/state：closed=true 也不得被当成加密本。
        assertNotebookWritable: notebookGuard([{id: LEGACY_38_NOTEBOOK, name: '3.8 普通本', closed: true}]),
    });
    assert.equal(result.ok, true);
    assert.equal(result.id, '20260906120000-day0003');
    assert.deepEqual(endpoints, ['/api/filetree/createDailyNote']);
});

test('WO-08: locked encrypted notebook is rejected before any write', async () => {
    let writes = 0;
    const result = await ensureTodayJournalOutcome({
        notebook: LOCKED_NOTEBOOK,
        fetchImpl: async () => {
            writes += 1;
            return journalCreateResponse('20260906120000-day0004');
        },
        assertNotebookWritable: notebookGuard([{id: LOCKED_NOTEBOOK, name: '锁定加密本', state: 'Locked', closed: true}]),
    });
    assert.equal(result.ok, false);
    assert.equal(result.error.kind, 'encrypted_notebook');
    assert.equal(writes, 0);
});
