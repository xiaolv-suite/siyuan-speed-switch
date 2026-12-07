"use strict";

// 轻量片段内核读写校验与标志位阴影共享层（桌面工作室与手机端极简开关共用）。
// 严禁引入编辑器、iframe 预览、diff/lint 或内置样式库等重型依赖。

function failKernel(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value)
        && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

/** Clone JSON values without dropping unknown host fields or invoking setters. */
function cloneJson(value, ancestors = new Set()) {
    if (value === null || typeof value === "string" || typeof value === "boolean") return value;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if ((!isRecord(value) && !Array.isArray(value)) || ancestors.has(value)) failKernel("snippet-invalid-data");
    ancestors.add(value);
    const clone = Array.isArray(value)
        ? value.map((item) => cloneJson(item, ancestors))
        : Object.fromEntries(Object.keys(value).map((key) => [key, cloneJson(value[key], ancestors)]));
    ancestors.delete(value);
    return clone;
}

function assertNativeSnippet(snippet) {
    if (!isRecord(snippet)
        || typeof snippet.id !== "string" || snippet.id.length === 0 || /[\u0000-\u001f\u007f]/.test(snippet.id)
        || typeof snippet.name !== "string" || typeof snippet.content !== "string"
        || (snippet.type !== "css" && snippet.type !== "js") || typeof snippet.enabled !== "boolean"
        || (Object.hasOwn(snippet, "disabledInPublish") && typeof snippet.disabledInPublish !== "boolean")) {
        failKernel("snippet-invalid-data");
    }
}

function projectSnippetForWire(snippet) {
    assertNativeSnippet(snippet);
    return {
        id: snippet.id,
        name: snippet.name,
        type: snippet.type,
        content: snippet.content,
        enabled: snippet.enabled,
        disabledInPublish: typeof snippet.disabledInPublish === "boolean" ? snippet.disabledInPublish : false,
    };
}

function projectSnippetListForWire(snippets) {
    if (!Array.isArray(snippets)) failKernel("snippet-invalid-data");
    return snippets.map(projectSnippetForWire);
}

function cloneNativeList(list) {
    if (!Array.isArray(list)) failKernel("snippet-invalid-data");
    const seen = new Set();
    for (const snippet of list) {
        assertNativeSnippet(snippet);
        if (seen.has(snippet.id)) failKernel("snippet-duplicate-id");
        seen.add(snippet.id);
    }
    return cloneJson(list);
}

function normalizeSnippetSettings(settings) {
    if (!isRecord(settings)
        || typeof settings.enabledCSS !== "boolean"
        || typeof settings.enabledJS !== "boolean") {
        failKernel("snippet-settings-invalid");
    }
    return {enabledCSS: settings.enabledCSS, enabledJS: settings.enabledJS};
}

/** Malformed/error responses must never be treated as an empty native store. */
function readNativeSnippetResponse(response) {
    if (!isRecord(response) || response.code !== 0 || !isRecord(response.data)) {
        failKernel("snippet-read-failed");
    }
    return cloneNativeList(response.data.snippets);
}

function isSnippetSyncLockError(err) {
    if (!err) return false;
    const text = typeof err === "string"
        ? err
        : `${String(err.msg || "")} ${String(err.message || "")}`;
    return /正在应用同步改动|同步过程中|同步中止|正在同步|database is locked|resource locked|file is locked|busy/i.test(text);
}

/**
 * 片段总开关（enabledCSS / enabledJS）本地阴影缓存：
 * 防止在内核广播刷新 window.siyuan.config.snippet 前的窗口期内，
 * 后续整表保存或单条启停把刚改过的总开关状态静默回滚。
 */
function createSnippetFlagsShadow({
    getSnippetSettings = () => globalThis.window?.siyuan?.config?.snippet,
    allowDefaultFlags = false,
} = {}) {
    let shadow = null;

    function readFlags() {
        const settings = typeof getSnippetSettings === "function" ? getSnippetSettings() : undefined;
        if (allowDefaultFlags) {
            if (shadow) return {...shadow};
            return {
                enabledCSS: settings?.enabledCSS !== false,
                enabledJS: settings?.enabledJS !== false,
            };
        }
        if (typeof settings?.enabledCSS !== "boolean" || typeof settings?.enabledJS !== "boolean") {
            if (shadow) return {...shadow};
            throw new Error("snippet-config-unavailable");
        }
        return shadow
            ? {...settings, ...shadow}
            : {enabledCSS: settings.enabledCSS, enabledJS: settings.enabledJS};
    }

    function commitFlags(flags) {
        if (!flags || typeof flags !== "object") {
            failKernel("snippet-settings-invalid");
        }
        shadow = {
            ...flags,
            enabledCSS: Boolean(flags.enabledCSS),
            enabledJS: Boolean(flags.enabledJS),
        };
        return {...shadow};
    }

    function getShadow() {
        return shadow ? {...shadow} : null;
    }

    function resetShadow() {
        shadow = null;
    }

    return {
        readFlags,
        commitFlags,
        getShadow,
        resetShadow,
    };
}

module.exports = {
    isRecord,
    cloneJson,
    assertNativeSnippet,
    projectSnippetForWire,
    projectSnippetListForWire,
    cloneNativeList,
    normalizeSnippetSettings,
    readNativeSnippetResponse,
    isSnippetSyncLockError,
    createSnippetFlagsShadow,
};
