// 日记宿主动作：只负责调用思源日记 API，UI 选择与打开由调用方管理。
// T-7263：创建是写入，必须把“明确失败”和“结果待核实”分开；查询则复用
// 共享 deadline/去重/有限重试，避免每个入口各自维护一套 fetch 计时器。
const {buildRequestKey, createRequestService} = require("./request-service.js");

const journalRequests = createRequestService();
const DEFAULT_TIMEOUT_MS = 5000;
const UNKNOWN_WRITE_KINDS = new Set(["aborted", "timeout", "network", "server", "invalid_response", "failed"]);

/** Normalize a host-provided document id before it crosses into open commands. */
function normalizeJournalDocumentId(value) {
    const id = typeof value === "string" ? value.trim() : "";
    return /^\d{14}-[0-9a-z]{7}$/i.test(id) ? id : "";
}

function validNotebook(value) {
    return typeof value === "string" && /^[0-9]{14}-[0-9a-z]+$/i.test(value.trim());
}

function requestOutcome(result, {write = false} = {}) {
    if (result?.ok) return {ok: true, value: result.value, attempts: result.attempts};
    const kind = result?.error?.kind || "failed";
    return {
        ok: false,
        error: result?.error || {kind},
        attempts: result?.attempts || 0,
        // A write may already have reached the host before its response was lost.
        outcome: write && UNKNOWN_WRITE_KINDS.has(kind) ? "unknown" : "failed",
    };
}

function parseJournalCreate(value, logger) {
    if (!value || typeof value !== "object" || typeof value.code !== "number") {
        logger?.warn?.("createDailyNote returned an invalid result", value);
        return {ok: false, error: {kind: "invalid_response"}, outcome: "unknown"};
    }
    if (value.code !== 0) {
        logger?.warn?.("createDailyNote returned a host error", value);
        return {ok: false, error: {kind: "server"}, outcome: "failed"};
    }
    const id = normalizeJournalDocumentId(value?.data?.id);
    if (id) return {ok: true, id};
    logger?.warn?.("createDailyNote returned an invalid result", value);
    return {ok: false, error: {kind: "invalid_response"}, outcome: "unknown"};
}

function parseJournalRows(value) {
    if (value?.code !== 0 || !Array.isArray(value?.data)) return {ok: false, error: {kind: "invalid_response"}, outcome: "failed"};
    for (const row of value.data) {
        const id = normalizeJournalDocumentId(row?.id);
        if (id) return {ok: true, id};
    }
    return {ok: true, id: null, empty: true};
}

/**
 * Structured create result used by write-capable callers.
 * `assertNotebookWritable` is an optional fail-closed admission hook: when it
 * resolves `{ok:false}` the journal write is rejected before any kernel
 * createDailyNote request (SiYuan 3.9 encrypted notebooks).
 * @param {{notebook: string, fetchImpl?: typeof fetch, logger?: {warn?: (...args: unknown[]) => void}, timeoutMs?: number, signal?: AbortSignal, requestJson?: (endpoint: string, body: Record<string, unknown>, options: {dedupe?: boolean, latestKey?: string, signal?: AbortSignal, timeoutMs?: number}) => Promise<unknown>, withDailyNoteLock?: Function, findOrCreateTodayDailyNoteDocId?: Function, fallbackPost?: Function, assertNotebookWritable?: (notebookID: string) => Promise<{ok: boolean, message?: string}>}} options
 */
async function ensureTodayJournalOutcome({
    notebook,
    fetchImpl = globalThis.fetch,
    logger,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal,
    requestJson,
    withDailyNoteLock,
    findOrCreateTodayDailyNoteDocId,
    fallbackPost,
    assertNotebookWritable,
} = {}) {
    const trimmedNb = typeof notebook === "string" ? notebook.trim() : "";
    if (!trimmedNb || typeof fetchImpl !== "function") {
        return {ok: false, error: {kind: "invalid_input"}, attempts: 0, outcome: "failed"};
    }
    // 3.9 加密本 fail-closed：明确命中加密本时一个写端点都不发（读失败沿用 gate 的 fail-open）。
    if (typeof assertNotebookWritable === "function") {
        let verdict = null;
        try {
            verdict = await assertNotebookWritable(trimmedNb);
        } catch (error) {
            logger?.warn?.("journal notebook guard failed open", error);
        }
        if (verdict && verdict.ok === false) {
            logger?.warn?.("journal notebook write blocked", verdict.message);
            return {
                ok: false,
                error: {kind: "encrypted_notebook", message: verdict.message},
                attempts: 0,
                outcome: "failed",
            };
        }
    }
    const runSingleCreate = async () => {
        const body = {notebook: trimmedNb};
        const result = await runJournalRequest({
            endpoint: "/api/filetree/createDailyNote", body, fetchImpl, requestJson,
            key: buildRequestKey("/api/filetree/createDailyNote", body), dedupe: true,
            signal, timeoutMs, maxRetries: 0,
        });
        const classified = requestOutcome(result, {write: true});
        if (!classified.ok) {
            logger?.warn?.("createDailyNote request failed", classified.error);
            return classified;
        }
        return parseJournalCreate(classified.value, logger);
    };
    const executeLocked = async () => {
        if (typeof findOrCreateTodayDailyNoteDocId === "function") {
            let lastFailure = null;
            const postFn = async (endpoint, payload) => {
                const isWrite = endpoint === "/api/filetree/createDailyNote";
                const isKernelAllowlisted = endpoint === "/api/query/sql" || isWrite;
                if (!isKernelAllowlisted && typeof fallbackPost === "function") {
                    return fallbackPost(endpoint, payload || {});
                }
                const res = await runJournalRequest({
                    endpoint,
                    body: payload || {},
                    fetchImpl,
                    requestJson: (isKernelAllowlisted || typeof fallbackPost !== "function") ? requestJson : undefined,
                    key: buildRequestKey(endpoint, payload || {}),
                    dedupe: !isWrite,
                    signal,
                    timeoutMs,
                    maxRetries: isWrite ? 0 : 1,
                });
                const classified = requestOutcome(res, {write: isWrite});
                if (!classified.ok) {
                    lastFailure = classified;
                    throw Object.assign(new Error(classified.error?.kind || "request_failed"), {classified});
                }
                const val = classified.value;
                if (val && typeof val === "object" && typeof val.code === "number" && val.code !== 0) {
                    lastFailure = {
                        ok: false,
                        error: {kind: "server", msg: val.msg},
                        attempts: classified.attempts || 1,
                        outcome: isWrite ? "failed" : "unknown",
                    };
                }
                return val;
            };
            try {
                const docId = await findOrCreateTodayDailyNoteDocId(trimmedNb, {postFn});
                const validId = normalizeJournalDocumentId(docId);
                if (validId) return {ok: true, id: validId};
                if (lastFailure) return lastFailure;
                return {ok: false, error: {kind: "probe_unknown"}, attempts: 1, outcome: "unknown"};
            } catch (err) {
                if (lastFailure) return lastFailure;
                logger?.warn?.("findOrCreateTodayDailyNoteDocId failed", err);
                return {ok: false, error: {kind: "probe_unknown"}, attempts: 1, outcome: "unknown"};
            }
        }
        return runSingleCreate();
    };
    if (typeof withDailyNoteLock === "function") {
        return withDailyNoteLock(`daily-note:${trimmedNb}`, executeLocked);
    }
    return executeLocked();
}

async function runJournalRequest({endpoint, body, fetchImpl, requestJson: sharedRequest, key, dedupe, latestKey = "", signal, timeoutMs, maxRetries}) {
    if (typeof sharedRequest === "function") {
        return sharedRequest(endpoint, body, {dedupe, latestKey, signal, timeoutMs});
    }
    return journalRequests.request({
        key, dedupe, latestKey, signal, timeoutMs, maxRetries,
        execute: async (requestSignal) => {
            const response = await fetchImpl(endpoint, {
                method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body),
                ...(requestSignal ? {signal: requestSignal} : {}),
            });
            if (!response?.ok) throw Object.assign(new Error("journal_request_http"), {status: response?.status});
            return response.json();
        },
    });
}

/**
 * Create or reuse today's journal document in a notebook.
 * @param {{notebook: string, fetchImpl?: Function, logger?: {warn?: (...args: unknown[]) => void}, assertNotebookWritable?: (notebookID: string) => Promise<{ok: boolean, message?: string}>}}
 * @returns {Promise<string|null>}
 */
async function ensureTodayJournal({notebook, fetchImpl = globalThis.fetch, logger, requestJson, withDailyNoteLock, findOrCreateTodayDailyNoteDocId, fallbackPost, assertNotebookWritable}) {
    const result = await ensureTodayJournalOutcome({notebook, fetchImpl, logger, requestJson, withDailyNoteLock, findOrCreateTodayDailyNoteDocId, fallbackPost, assertNotebookWritable});
    return result.ok ? result.id : null;
}

/**
 * Structured read result used by callers that need an actionable error kind.
 * @param {{notebook: string, fetchImpl?: typeof fetch, logger?: {warn?: (...args: unknown[]) => void}, now?: Date, timeoutMs?: number, signal?: AbortSignal, requestJson?: (endpoint: string, body: Record<string, unknown>, options: {dedupe?: boolean, latestKey?: string, signal?: AbortSignal, timeoutMs?: number}) => Promise<unknown>, probeTodayDailyNote?: Function, strictNotebook?: boolean, fallbackPost?: Function}} options
 */
async function findTodayJournalOutcome({
    notebook,
    fetchImpl = globalThis.fetch,
    logger,
    now = new Date(),
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal,
    requestJson,
    probeTodayDailyNote,
    strictNotebook = false,
    fallbackPost,
} = {}) {
    if (!validNotebook(notebook) || typeof fetchImpl !== "function") {
        return {ok: false, error: {kind: "invalid_input"}, attempts: 0, outcome: "failed"};
    }
    const date = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
    const yyyy = String(date.getFullYear());
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    const ymd = `${yyyy}-${mm}-${dd}`;
    const attribute = `custom-dailynote-${ymd.replace(/-/g, "")}`;
    const compactYmd = ymd.replace(/-/g, "");
    const safeNb = notebook.trim().replace(/'/g, "''");

    if (typeof probeTodayDailyNote === "function") {
        let lastFailure = null;
        const postFn = async (endpoint, payload) => {
            const isSql = endpoint === "/api/query/sql";
            if (!isSql && typeof fallbackPost === "function") {
                return fallbackPost(endpoint, payload || {});
            }
            const res = await runJournalRequest({
                endpoint,
                body: payload || {},
                fetchImpl,
                requestJson: (isSql || typeof fallbackPost !== "function") ? requestJson : undefined,
                key: buildRequestKey(endpoint, payload || {}),
                dedupe: true,
                latestKey: `journal:${safeNb}:${ymd}`,
                signal,
                timeoutMs,
                maxRetries: 1,
            });
            const classified = requestOutcome(res);
            if (!classified.ok) {
                lastFailure = classified;
                throw Object.assign(new Error(classified.error?.kind || "request_failed"), {classified});
            }
            const val = classified.value;
            if (val && typeof val === "object" && typeof val.code === "number" && val.code !== 0) {
                lastFailure = {ok: false, error: {kind: "server", msg: val.msg}, attempts: classified.attempts || 1, outcome: "failed"};
            }
            return val;
        };
        try {
            const probe = await probeTodayDailyNote(safeNb, {date, postFn, ...(strictNotebook ? {strictNotebook: true} : {})});
            if (probe?.status === "found") {
                const validId = normalizeJournalDocumentId(probe.docId);
                if (validId) return {ok: true, id: validId};
            }
            if (probe?.status === "confirmed-missing") {
                return {ok: true, id: null, empty: true};
            }
            if (lastFailure) return lastFailure;
            logger?.warn?.("find today's journal probe returned unknown", probe?.reason);
            return {ok: false, error: {kind: "probe_unknown", reason: probe?.reason || "unknown"}, attempts: 1, outcome: "failed"};
        } catch (err) {
            if (lastFailure) return lastFailure;
            logger?.warn?.("find today's journal probe failed", err);
            return {ok: false, error: {kind: "probe_unknown"}, attempts: 1, outcome: "failed"};
        }
    }

    const notConflict = "AND b.content NOT LIKE '%(冲突%' AND b.content NOT LIKE '%conflict%' AND b.content NOT LIKE '%(Conflicted%' AND b.hpath NOT LIKE '%(冲突%' AND b.hpath NOT LIKE '%conflict%' AND b.hpath NOT LIKE '%(Conflicted%'";
    const dateMatch = `(a.name IS NOT NULL OR b.ial LIKE '%custom-dailynote-${compactYmd}%' OR b.ial LIKE '%custom-dailynote-${ymd}%' OR b.hpath LIKE '%/${ymd}' OR b.hpath LIKE '%/${compactYmd}' OR b.hpath LIKE '%/${yyyy}/${mm}/${dd}' OR b.hpath LIKE '%/${yyyy}/${mm}/${ymd}')`;
    const stmt = `SELECT b.id FROM blocks AS b LEFT JOIN attributes AS a ON a.block_id=b.id AND a.name='${attribute}' WHERE b.type='d' AND b.box='${safeNb}' AND ${dateMatch} ${notConflict} ORDER BY b.created ASC, b.id ASC LIMIT 1`;
    const body = {stmt};
    const result = await runJournalRequest({
        endpoint: "/api/query/sql", body, fetchImpl, requestJson,
        key: buildRequestKey("/api/query/sql", body), dedupe: true,
        latestKey: `journal:${notebook}:${ymd}`, signal, timeoutMs, maxRetries: 1,
    });
    const classified = requestOutcome(result);
    if (!classified.ok) {
        logger?.warn?.("find today's journal request failed", classified.error);
        return classified;
    }
    return parseJournalRows(classified.value);
}

/**
 * Find today's journal without creating a document.
 * @param {{notebook: string, fetchImpl?: Function, logger?: {warn?: (...args: unknown[]) => void}, now?: Date}}
 * @returns {Promise<string|null>}
 */
async function findTodayJournal({notebook, fetchImpl = globalThis.fetch, logger, now = new Date(), requestJson, probeTodayDailyNote, strictNotebook, fallbackPost}) {
    const result = await findTodayJournalOutcome({notebook, fetchImpl, logger, now, requestJson, probeTodayDailyNote, strictNotebook, fallbackPost});
    return result.ok ? result.id : null;
}

function escapeLifeLogIalValue(value) {
    return String(value ?? "").replace(/[\r\n]+/g, " ").replace(/"/g, "&quot;");
}

function attachXiaolvLifeLogIal(markdown, attrs) {
    const clean = String(markdown || "").trimEnd();
    if (!clean) return "";
    const entries = Object.entries(attrs || {}).filter(([, v]) => v !== undefined && v !== null && String(v) !== "");
    if (entries.length === 0) return clean;
    const ialPairs = entries
        .map(([k, v]) => `${k}="${escapeLifeLogIalValue(v)}"`)
        .join(" ");
    if (/\{:[^}]*\}\s*$/.test(clean)) {
        return clean.replace(/\{:([^}]*)\}\s*$/, (_match, existing) => {
            const body = String(existing || "").trim();
            return body ? `{: ${body} ${ialPairs} }` : `{: ${ialPairs} }`;
        });
    }
    return `${clean}\n{: ${ialPairs} }`;
}

module.exports = {normalizeJournalDocumentId, ensureTodayJournal, ensureTodayJournalOutcome, findTodayJournal, findTodayJournalOutcome, attachXiaolvLifeLogIal};
