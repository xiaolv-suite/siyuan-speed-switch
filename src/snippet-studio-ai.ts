"use strict";

// 宿主 3.8.5 的编辑 AI 只返回内容，不启动 Agent 工具会话或自动应用片段。
import {SNIPPET_AI_POLICY_VERSION, getSnippetAIPolicy} from "./snippet-ai-policy";
const SNIPPET_AI_MAX_BYTES = 64 * 1024;
// 空闲/首包超时：30s 没有收到任何事件就收口为 timeout。收到事件会重置该计时，
// 因此正常的长时间流式生成不会被误杀，而挂死的连接最多等 30s 就会退出等待态。
const SNIPPET_AI_TIMEOUT_MS = 30000;
const MAX_EVENT_BYTES = SNIPPET_AI_MAX_BYTES * 8;
const SNIPPET_AI_HISTORY_MAX_MESSAGES = 8;
const SNIPPET_AI_HISTORY_MAX_BYTES = SNIPPET_AI_MAX_BYTES;
const SNIPPET_AI_MODES = Object.freeze(["generate", "optimize", "explain", "iterate"]);
const ERROR_CODES = new Set(["unsupported", "ai_unavailable", "timeout", "cancelled", "invalid_output", "request_failed", "permission_denied", "context_too_large"]);

function newTaskID() {
    if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
    return `swss-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function aiError(code) {
    const error: any = new Error(code);
    error.code = code;
    return error;
}

// 思源未配置 AI 时 /api/ai/editor/chat 仍回 HTTP 200，用业务码 -1 + msg 表达失败；
// 个别宿主还会把它包进 text/event-stream（data:/event: error）。这些都不是 404/405，
// 必须按业务失败收口成 ai_unavailable，否则客户端会把一次立即失败当成流式响应等到超时。
const SNIPPET_AI_UNCONFIGURED_MSG = /未配置|未设置|未启用|人工智能|not\s+configured|no\s+(?:available\s+)?(?:ai|model|provider)/i;

function snippetAIFailureCode(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return "";
    const raw = payload.code;
    const numeric = typeof raw === "number" ? raw : (typeof raw === "string" && raw.trim() ? Number(raw) : NaN);
    if (Number.isFinite(numeric) && numeric !== 0) return "ai_unavailable";
    const message = [payload.msg, payload.message].filter((value) => typeof value === "string" && value.trim()).join(" ");
    return message && SNIPPET_AI_UNCONFIGURED_MSG.test(message) ? "ai_unavailable" : "";
}

function bytes(value) {
    return new TextEncoder().encode(value).byteLength;
}

function selectSnippetAIContext({content = "", history = [], includeCode = false, includeHistory = false}: any = {}) {
    const selectedContent = includeCode === true ? content : "";
    if (typeof selectedContent !== "string") throw aiError("invalid_output");
    if (includeHistory === true && Array.isArray(history) && history.length <= SNIPPET_AI_HISTORY_MAX_MESSAGES
        && history.every((message) => typeof message?.content === "string")
        && bytes(JSON.stringify(history)) > SNIPPET_AI_HISTORY_MAX_BYTES) throw aiError("context_too_large");
    const selectedHistory = includeHistory === true ? normalizeSnippetAIHistory(history) : [];
    const byteLength = bytes(selectedContent) + bytes(JSON.stringify(selectedHistory));
    if (byteLength > SNIPPET_AI_MAX_BYTES) throw aiError("context_too_large");
    return {content: selectedContent, history: selectedHistory, byteLength};
}

function normalizeSnippetAIHistory(history) {
    if (history == null) return [];
    if (!Array.isArray(history) || history.length > SNIPPET_AI_HISTORY_MAX_MESSAGES) throw aiError("invalid_output");
    let totalBytes = 2;
    const normalized = history.map((message) => {
        if (!message || typeof message !== "object" || Array.isArray(message)
            || !["user", "assistant"].includes(message.role)
            || typeof message.content !== "string" || !message.content.trim()) {
            throw aiError("invalid_output");
        }
        const item = {role: message.role, content: message.content};
        totalBytes += bytes(JSON.stringify(item));
        if (bytes(item.content) > SNIPPET_AI_MAX_BYTES || totalBytes > SNIPPET_AI_HISTORY_MAX_BYTES) {
            throw aiError("invalid_output");
        }
        return item;
    });
    return normalized;
}

function snippetAIAction(type, mode) {
    const language = type === "css" ? "CSS" : "JavaScript";
    const policy = `${getSnippetAIPolicy(type)} Policy version: ${SNIPPET_AI_POLICY_VERSION}. `;
    if (mode === "explain") {
        return policy + "Explain the selected " + language + " snippet for a user reviewing it. "
            + "Return concise plain text only: describe its purpose, important behavior, risks, and likely side effects. "
            + "Do not return a code block, HTML wrapper, alternative implementation, or a claim that it was tested.";
    }
    if (mode === "iterate") {
        return policy + "Continue the iterative optimization of the selected " + language + " snippet using the prior conversation as review context. "
            + "Return exactly one complete " + language + " snippet as plain code, or one fenced code block. "
            + "No explanations, HTML wrappers, alternatives, or partial changes. Preserve existing behavior unless the request changes it. "
            + "Use SiYuan theme variables where applicable. The result is a draft for manual review, so do not claim it has been applied or tested.";
    }
    if (mode === "optimize") {
        return policy + "Optimize the selected " + language + " snippet according to the request. "
            + "Return exactly one complete " + language + " snippet as plain code, or one fenced code block. "
            + "No explanations, HTML wrappers, alternatives, or partial changes. Preserve existing behavior unless the request changes it. "
            + "Use SiYuan theme variables where applicable. The result is a draft for manual review, so do not claim it has been applied or tested.";
    }
    return policy + "Create a complete " + language + " code snippet according to the request. "
        + "Return exactly one complete " + language + " snippet as plain code, or one fenced code block. "
        + "No explanations, HTML wrappers, alternatives, or partial changes. Use SiYuan theme variables where applicable. "
        + "The result is a draft for manual review, so do not claim it has been applied or tested.";
}

function buildSnippetAIRequest({type, content = "", instruction, mode = "generate", taskID = newTaskID(), history = []}: any = {}) {
    if (type !== "css" && type !== "js") throw aiError("unsupported");
    if (typeof instruction !== "string" || !instruction.trim() || typeof content !== "string"
        || typeof taskID !== "string" || !taskID.trim()
        || !SNIPPET_AI_MODES.includes(mode) || (["optimize", "explain", "iterate"].includes(mode) && !content.trim())
        || bytes(content) > SNIPPET_AI_MAX_BYTES || bytes(instruction) > SNIPPET_AI_MAX_BYTES) {
        throw aiError("invalid_output");
    }
    const normalizedHistory = normalizeSnippetAIHistory(history);
    return {
        taskID: taskID.trim(),
        ids: [],
        history: normalizedHistory,
        input: JSON.stringify({policyVersion: SNIPPET_AI_POLICY_VERSION, mode, language: type, instruction: instruction.trim(), currentCode: content}),
        action: snippetAIAction(type, mode),
    };
}

function parseSnippetAIExplanation(output, type) {
    if (type !== "css" && type !== "js") throw aiError("unsupported");
    if (typeof output !== "string") throw aiError("invalid_output");
    const content = output.trim();
    if (!content || bytes(content) > SNIPPET_AI_MAX_BYTES || content.includes("```")) throw aiError("invalid_output");
    return {content, type, mode: "explain"};
}

function parseSnippetAIOutput(output, type, mode: any = "generate") {
    if (type !== "css" && type !== "js") throw aiError("unsupported");
    if (typeof mode === "object") mode = mode?.mode || "generate";
    if (mode === "explain") return parseSnippetAIExplanation(output, type);
    if (!["generate", "optimize", "iterate"].includes(mode)) throw aiError("invalid_output");
    if (typeof output !== "string") throw aiError("invalid_output");
    let content = output.trim();
    if (content.includes("```")) {
        const match = /^```([a-z]*)[\t ]*\r?\n([\s\S]*?)\r?\n```$/i.exec(content);
        const language = match?.[1]?.toLowerCase();
        if (!match || match[2].includes("```") || (language && language !== type
            && !(type === "js" && language === "javascript"))) throw aiError("invalid_output");
        content = match[2].trim();
    }
    if (!content || bytes(content) > SNIPPET_AI_MAX_BYTES) throw aiError("invalid_output");
    return {content, type};
}

function createSnippetAIClient({fetchImpl = globalThis.fetch}: any = {}) {
    let active = null;
    let generation = 0;
    let disposed = false;

    function stop(code = "cancelled") {
        const run = active;
        if (!run) return;
        active = null;
        run.failure = code;
        run.controller.abort();
        run.reject(aiError(code));
    }

    async function generate(options: any = {}) {
        if (disposed) throw aiError("cancelled");
        if (typeof fetchImpl !== "function" || typeof AbortController !== "function") throw aiError("unsupported");
        const body = buildSnippetAIRequest(options);
        if (options.signal?.aborted) throw aiError("cancelled");
        stop();
        const run = {id: ++generation, controller: new AbortController(), failure: "", reject: null};
        const interrupted = new Promise((_resolve, reject) => { run.reject = reject; });
        active = run;
        const abort = () => { if (active === run) stop(); };
        let timer = null;
        const armTimer = () => {
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => { if (active === run) stop("timeout"); }, SNIPPET_AI_TIMEOUT_MS);
        };
        armTimer();
        options.signal?.addEventListener("abort", abort, {once: true});
        const assertCurrent = () => {
            if (disposed || active !== run || run.id !== generation || run.controller.signal.aborted) {
                throw aiError(run.failure || "cancelled");
            }
        };
        let reader = null;
        const request = async () => {
            assertCurrent(); ((globalThis as any).__LV_AI_GATE__ || (typeof window !== "undefined" ? (window as any).__LV_AI_GATE__ : null))?.assertLvAiChannelAllowed?.({pluginId: "siyuan-speed-switch", channel: "siyuan_editor", url: "/api/ai/editor/chat"});
            const response = await fetchImpl("/api/ai/editor/chat", {
                method: "POST",
                credentials: "same-origin",
                headers: {"Content-Type": "application/json", "Accept": "text/event-stream"},
                body: JSON.stringify(body),
                signal: run.controller.signal,
            });
            assertCurrent();
            if (response.status === 404 || response.status === 405) throw aiError("unsupported");
            if (response.status === 401 || response.status === 403) throw aiError("permission_denied");
            if (!response.ok) {
                let payload = null;
                try { payload = await response.json(); } catch (_error) { payload = null; }
                assertCurrent();
                throw aiError(snippetAIFailureCode(payload) || "request_failed");
            }
            if (!(response.headers.get("Content-Type") || "").toLowerCase().includes("text/event-stream")) {
                let payload = null;
                try { payload = await response.json(); } catch (_error) { throw aiError("request_failed"); }
                assertCurrent();
                throw aiError(snippetAIFailureCode(payload) || "request_failed");
            }
            if (!response.body?.getReader) throw aiError("request_failed");
            reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8", {fatal: true});
            let buffer = "";
            let eventName = "";
            let data = [];
            let eventBytes = 0;
            let output = "";
            let done = false;
            const dispatch = () => {
                assertCurrent();
                if (!data.length) { eventName = ""; eventBytes = 0; return; }
                let value;
                try { value = JSON.parse(data.join("\n")); } catch (_error) { throw aiError("invalid_output"); }
                if (!value || typeof value !== "object" || Array.isArray(value)) throw aiError("invalid_output");
                if (eventName === "content") {
                    if (typeof value.token !== "string") throw aiError("invalid_output");
                    output += value.token;
                    // fence 元数据留少量余量；最终代码仍严格按 UTF-8 64 KiB 校验。
                    if (bytes(output) > SNIPPET_AI_MAX_BYTES + 64) throw aiError("invalid_output");
                    if (typeof options.onToken === "function") options.onToken(value.token);
                    assertCurrent();
                } else if (eventName === "truncated") {
                    throw aiError("invalid_output");
                } else if (eventName === "error") {
                    throw aiError(snippetAIFailureCode(value) || "request_failed");
                } else if (eventName === "done") {
                    if (value.finishReason !== "stop") throw aiError("invalid_output");
                    done = true;
                } else {
                    // 无事件名（或宿主自定义事件）里携带业务失败码时同样是失败，不能当空事件忽略。
                    const failure = snippetAIFailureCode(value);
                    if (failure) throw aiError(failure);
                }
                // 任何有效事件都证明通道仍在工作，重置空闲计时，避免长生成被 30s 误杀。
                if (active === run) armTimer();
                eventName = "";
                data = [];
                eventBytes = 0;
            };
            const line = (value) => {
                if (!value) { dispatch(); return; }
                if (value.startsWith(":")) return;
                // 宿主把 200 业务失败直接写成 JSON 体、却仍声明 text/event-stream 时，
                // 这一行既不是合法 SSE 字段也不会等来 done；就地收口，不必等到 EOF。
                if (value.startsWith("{")) {
                    let payload = null;
                    try { payload = JSON.parse(value); } catch (_error) { payload = null; }
                    const failure = snippetAIFailureCode(payload);
                    if (failure) throw aiError(failure);
                }
                eventBytes += bytes(value);
                if (eventBytes > MAX_EVENT_BYTES) throw aiError("invalid_output");
                const colon = value.indexOf(":");
                const field = colon < 0 ? value : value.slice(0, colon);
                let fieldValue = colon < 0 ? "" : value.slice(colon + 1);
                if (fieldValue.startsWith(" ")) fieldValue = fieldValue.slice(1);
                if (field === "event") eventName = fieldValue;
                if (field === "data") data.push(fieldValue);
            };
            const consume = (final = false) => {
                while (!done) {
                    const index = buffer.search(/[\r\n]/);
                    if (index < 0) break;
                    if (!final && buffer[index] === "\r" && index === buffer.length - 1) break;
                    const width = buffer[index] === "\r" && buffer[index + 1] === "\n" ? 2 : 1;
                    const nextLine = buffer.slice(0, index);
                    buffer = buffer.slice(index + width);
                    line(nextLine);
                }
                if (bytes(buffer) > MAX_EVENT_BYTES) throw aiError("invalid_output");
                if (final && !done) {
                    if (buffer) line(buffer);
                    dispatch();
                }
            };
            while (!done) {
                const chunk = await reader.read();
                assertCurrent();
                if (chunk.done) {
                    buffer += decoder.decode();
                    consume(true);
                    break;
                }
                buffer += decoder.decode(chunk.value, {stream: true});
                consume();
            }
            assertCurrent();
            if (!done) throw aiError("request_failed");
            return parseSnippetAIOutput(output, options.type, options.mode);
        };
        try {
            return await Promise.race([request(), interrupted]);
        } catch (error) {
            if (run.failure) throw aiError(run.failure);
            if (error?.name === "LvAiPolicyBlockedError") throw error;
            if (ERROR_CODES.has(error?.code)) throw error;
            throw aiError(error?.name === "AbortError" ? "cancelled" : "request_failed");
        } finally {
            clearTimeout(timer);
            options.signal?.removeEventListener("abort", abort);
            if (active === run) active = null;
            run.controller.abort();
            if (reader) {
                try { Promise.resolve(reader.cancel()).catch(() => {}); } catch (_error) { /* 流已关闭。 */ }
            }
        }
    }

    return {generate, cancel: () => stop(), dispose: () => { disposed = true; stop(); }};
}

export {SNIPPET_AI_MAX_BYTES, SNIPPET_AI_TIMEOUT_MS, SNIPPET_AI_HISTORY_MAX_MESSAGES, SNIPPET_AI_HISTORY_MAX_BYTES, SNIPPET_AI_MODES, SNIPPET_AI_POLICY_VERSION, buildSnippetAIRequest, normalizeSnippetAIHistory, parseSnippetAIExplanation, parseSnippetAIOutput, createSnippetAIClient, selectSnippetAIContext};
