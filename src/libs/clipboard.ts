/**
 * 剪贴板写入统一入口（移动端 WebView 安全降级）。
 *
 * 背景：思源 Android/iOS 客户端以 WebView 承载插件页面。局域网 http 地址不是
 * 安全上下文（`window.isSecureContext === false`），部分 WebView 也未向网页
 * 授予 `clipboard-write` 权限，`navigator.clipboard.writeText()` 会直接缺失或
 * 抛出 NotAllowedError。此时用临时 textarea + `document.execCommand("copy")`
 * 仍可在用户手势内完成写入（与思源原生复制同路径），无需申请任何宽泛权限。
 *
 * 约定：
 * 1. 返回结构化的写入结果，调用方只有拿到 `ok: true` 才展示成功回执；
 * 2. 两条通路都失败时按原因区分「环境不支持 / 权限被拒 / 其他失败」，
 *    由调用方给出「长按选中后手动复制」的准确文案，不再一律归咎于权限。
 */
export type ClipboardFailureReason = "unsupported" | "denied" | "failed";
export type ClipboardWriteMethod = "clipboard-api" | "exec-command" | "none";

export interface ClipboardWriteResult {
    ok: boolean;
    method: ClipboardWriteMethod;
    reason?: ClipboardFailureReason;
}

const FAILURE_I18N_KEYS: Record<ClipboardFailureReason, string> = {
    unsupported: "clipboardUnsupported",
    denied: "clipboardDenied",
    failed: "clipboardWriteFailed",
};

const FAILURE_DEFAULT_TEXT: Record<ClipboardFailureReason, string> = {
    unsupported: "当前环境不支持自动复制，请长按选中内容后手动复制",
    denied: "剪贴板写入被系统拒绝，请长按选中内容后手动复制",
    failed: "复制失败，请长按选中内容后手动复制",
};

function getClipboardApi(): Clipboard | null {
    try {
        if (typeof navigator === "undefined") return null;
        return navigator.clipboard || null;
    } catch {
        return null;
    }
}

function isSecureContextAvailable(): boolean {
    try {
        return typeof window === "undefined" || (window as any).isSecureContext !== false;
    } catch {
        return true;
    }
}

/**
 * textarea + execCommand 降级写入。必须在用户手势的同一任务链内调用。
 * 返回 true 表示浏览器确认写入成功。
 */
export function copyTextViaExecCommand(text: string): boolean {
    if (typeof document === "undefined") return false;
    const exec = (document as any).execCommand;
    if (typeof exec !== "function") return false;
    const body = document.body;
    if (!body || typeof document.createElement !== "function") return false;
    const value = String(text ?? "");
    const previousFocus = document.activeElement as HTMLElement | null;
    const scratch = document.createElement("textarea");
    scratch.value = value;
    scratch.setAttribute("readonly", "");
    scratch.setAttribute("aria-hidden", "true");
    scratch.setAttribute("tabindex", "-1");
    scratch.style.position = "fixed";
    scratch.style.top = "0";
    scratch.style.left = "0";
    scratch.style.width = "1px";
    scratch.style.height = "1px";
    scratch.style.padding = "0";
    scratch.style.border = "none";
    scratch.style.outline = "none";
    scratch.style.boxShadow = "none";
    scratch.style.background = "transparent";
    scratch.style.opacity = "0";
    scratch.style.pointerEvents = "none";
    let appended = false;
    try {
        body.appendChild(scratch);
        appended = true;
        try {
            scratch.focus({preventScroll: true});
        } catch {
            try {
                scratch.focus();
            } catch {
                /* 老 WebView 可能拒绝 focus，仍尝试 select */
            }
        }
        scratch.select();
        if (typeof scratch.setSelectionRange === "function") {
            try {
                scratch.setSelectionRange(0, value.length);
            } catch {
                /* 某些 WebView 对 readonly textarea 限制 setSelectionRange */
            }
        }
        return exec.call(document, "copy") === true;
    } catch {
        return false;
    } finally {
        try {
            if (appended && scratch.parentNode) scratch.parentNode.removeChild(scratch);
        } catch {
            /* 清理失败不改变写入结论 */
        }
        try {
            if (previousFocus && previousFocus !== scratch && previousFocus.isConnected !== false
                && typeof previousFocus.focus === "function") {
                previousFocus.focus({preventScroll: true});
            }
        } catch {
            /* 焦点恢复失败不改变写入结论 */
        }
    }
}

export function classifyClipboardError(error: unknown, hadClipboardApi: boolean): ClipboardFailureReason {
    if (!hadClipboardApi) return "unsupported";
    const name = String((error as any)?.name || "").toLowerCase();
    if (name.includes("notallowed") || name.includes("security")) return "denied";
    return "failed";
}

/** 先走 Clipboard API，失败或不可用时降级到 execCommand。 */
export async function copyTextToClipboard(text: string): Promise<ClipboardWriteResult> {
    const value = String(text ?? "");
    const clipboard = getClipboardApi();
    const canUseApi = !!clipboard && typeof clipboard.writeText === "function" && isSecureContextAvailable();
    let apiError: unknown = null;
    if (canUseApi) {
        try {
            await clipboard!.writeText(value);
            return {ok: true, method: "clipboard-api"};
        } catch (error) {
            apiError = error;
        }
    }
    if (copyTextViaExecCommand(value)) {
        return {ok: true, method: "exec-command"};
    }
    return {ok: false, method: "none", reason: classifyClipboardError(apiError, canUseApi)};
}

/** 失败原因的 i18n 键（调用方自行查表；缺失时回退到默认中文文案）。 */
export function clipboardFailureI18nKey(reason?: ClipboardFailureReason): string {
    return FAILURE_I18N_KEYS[reason || "failed"] || FAILURE_I18N_KEYS.failed;
}

export interface ClipboardFailureMessages {
    clipboardUnsupported?: string;
    clipboardDenied?: string;
    clipboardWriteFailed?: string;
}

/** 失败原因的用户可读文案：优先 i18n，缺键时回退到中性且可执行的说明。 */
export function resolveClipboardFailureMessage(reason: ClipboardFailureReason | undefined, i18n?: ClipboardFailureMessages | null): string {
    const fallbackReason: ClipboardFailureReason = reason || "failed";
    if (i18n) {
        const localized = reason === "unsupported"
            ? i18n.clipboardUnsupported
            : reason === "denied"
                ? i18n.clipboardDenied
                : i18n.clipboardWriteFailed;
        if (typeof localized === "string" && localized.trim()) return localized;
    }
    return FAILURE_DEFAULT_TEXT[fallbackReason] || FAILURE_DEFAULT_TEXT.failed;
}
