// 手机端（390×844）极简片段开关列表：仅提供 CSS/JS 片段与总开关的启停切换，
// 绝不引入桌面端重型代码编辑器、预览 iframe 或 diff/lint 依赖。
import {isLvSyncLockError, lvSurfaceStack, lvWithSyncRetry} from "./libs/lv-notice-kit";

export interface MobileSnippetRow {
    id: string;
    name: string;
    type: "css" | "js";
    enabled: boolean;
    content: string;
    disabledInPublish?: boolean;
}

export interface MobileSnippetTogglesOptions {
    doc?: Document;
    i18n?: Record<string, string>;
    fetchImpl?: typeof fetch;
    getSnippetSettings?: () => {enabledCSS?: boolean; enabledJS?: boolean} | undefined;
    onNotify?: (message: string, type?: "info" | "error") => void;
    onClose?: () => void;
}

function normalizeSnippetRows(raw: unknown): MobileSnippetRow[] {
    if (!raw || typeof raw !== "object" || !Array.isArray((raw as any)?.data?.snippets)) {
        throw new Error("invalid_snippet_response");
    }
    const list = (raw as any).data.snippets;
    const seen = new Set<string>();
    const out: MobileSnippetRow[] = [];
    for (const row of list) {
        if (!row || typeof row !== "object") continue;
        const id = typeof (row as any).id === "string" ? (row as any).id.trim() : "";
        const name = typeof (row as any).name === "string" ? (row as any).name.trim() : "";
        const type = (row as any).type === "js" ? "js" : (row as any).type === "css" ? "css" : "";
        if (!id || !type || seen.has(id)) continue;
        seen.add(id);
        out.push({
            id,
            name,
            type,
            enabled: (row as any).enabled === true,
            content: typeof (row as any).content === "string" ? (row as any).content : "",
            disabledInPublish: (row as any).disabledInPublish === true,
        });
    }
    return out;
}

function syncCssElements(doc: Document, rows: MobileSnippetRow[], enabledCSS: boolean): void {
    const keep = new Set<string>();
    if (enabledCSS) {
        for (const row of rows) {
            if (row.type !== "css" || !row.enabled) continue;
            const styleId = `snippetCSS${row.id}`;
            keep.add(styleId);
            let styleEl = doc.getElementById(styleId);
            if (!styleEl) {
                styleEl = doc.createElement("style");
                styleEl.id = styleId;
                doc.head?.appendChild(styleEl);
            }
            if (styleEl.textContent !== row.content) styleEl.textContent = row.content;
        }
    }
    doc.querySelectorAll('style[id^="snippetCSS"]').forEach((el) => {
        if (!keep.has(el.id)) el.remove();
    });
}

export function openMobileSnippetToggleSheet(options: MobileSnippetTogglesOptions = {}): {destroy: () => void} {
    const doc = options.doc || document;
    const win = doc.defaultView || window;
    const fetchImpl = options.fetchImpl || fetch;
    const i18n = options.i18n || {};
    let flagsShadow: {enabledCSS: boolean; enabledJS: boolean} | null = null;
    const getSnippetFlags = () => {
        if (flagsShadow) return {...flagsShadow};
        const raw = options.getSnippetSettings?.() ?? (win as any)?.siyuan?.config?.snippet;
        return {
            enabledCSS: raw?.enabledCSS !== false,
            enabledJS: raw?.enabledJS !== false,
        };
    };

    const existing = doc.querySelector<HTMLElement>(".sw-mobile-snippet-overlay");
    if (existing) existing.remove();

    const overlay = doc.createElement("div");
    overlay.className = "sw__mobile-sheet-overlay sw-mobile-snippet-overlay";

    const sheet = doc.createElement("div");
    sheet.className = "sw__mobile-sheet sw-mobile-snippet-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    const sheetTitle = i18n.mobileSnippetTogglesTitle || "代码片段开关";
    sheet.setAttribute("aria-label", sheetTitle);

    const handle = doc.createElement("div");
    handle.className = "sw__mobile-sheet-handle";
    handle.setAttribute("aria-hidden", "true");

    const titleBar = doc.createElement("div");
    titleBar.className = "sw__mobile-sheet-title";
    const titleText = doc.createElement("span");
    titleText.className = "sw__mobile-sheet-title-text";
    titleText.textContent = sheetTitle;
    const closeBtn = doc.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "b3-button b3-button--text sw__mobile-sheet-close";
    closeBtn.setAttribute("aria-label", i18n.close || "关闭");
    closeBtn.innerHTML = '<svg width="16" height="16"><use xlink:href="#iconClose"></use></svg>';
    titleBar.append(titleText, closeBtn);

    const body = doc.createElement("div");
    body.className = "sw__mobile-sheet-body sw-mobile-snippet-sheet__body";

    const masterRow = doc.createElement("div");
    masterRow.className = "sw-mobile-snippet-sheet__masters";

    const listHost = doc.createElement("div");
    listHost.className = "sw__mobile-sheet-list sw-mobile-snippet-sheet__list";
    body.append(masterRow, listHost);

    sheet.append(handle, titleBar, body);
    overlay.appendChild(sheet);
    doc.body.appendChild(overlay);
    if (typeof win.requestAnimationFrame === "function") {
        win.requestAnimationFrame(() => {
            if (!disposed && sheet.isConnected) sheet.classList.add("sw__mobile-sheet--open");
        });
    } else {
        sheet.classList.add("sw__mobile-sheet--open");
    }

    let disposed = false;
    let queue: Promise<void> = Promise.resolve();
    const controllers = new Set<AbortController>();
    let cachedRows: MobileSnippetRow[] = [];
    let flags = getSnippetFlags();
    let releaseSurfaceStack: (() => void) | null = null;

    const destroy = () => {
        if (disposed) return;
        disposed = true;
        releaseSurfaceStack?.();
        releaseSurfaceStack = null;
        doc.removeEventListener("keydown", onKeyDown, true);
        controllers.forEach((c) => { try { c.abort(); } catch { /* ignore */ } });
        controllers.clear();
        overlay.remove();
        options.onClose?.();
    };

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            destroy();
        }
    };
    if (typeof lvSurfaceStack?.push === "function") {
        releaseSurfaceStack = lvSurfaceStack.push({
            id: "sw-mobile-snippet-toggles",
            layer: "sheet",
            dismiss: () => {
                if (disposed) return false;
                destroy();
                return true;
            },
        });
    }
    doc.addEventListener("keydown", onKeyDown, true);
    let overlayPointerActive = false;
    let overlayPointerDown = false;
    overlay.addEventListener("pointerdown", (event) => {
        overlayPointerActive = true;
        overlayPointerDown = event.target === overlay;
    }, true);
    overlay.addEventListener("click", (event) => {
        const upOnOverlay = event.target === overlay;
        const allow = overlayPointerActive ? (overlayPointerDown && upOnOverlay) : upOnOverlay;
        overlayPointerActive = false;
        overlayPointerDown = false;
        if (allow) destroy();
    });
    closeBtn.addEventListener("click", destroy);

    const postSnippet = async (endpoint: string, payload: Record<string, unknown>) => {
        return lvWithSyncRetry(async () => {
            if (disposed) throw new Error("disposed");
            const controller = typeof AbortController === "function" ? new AbortController() : null;
            if (controller) controllers.add(controller);
            try {
                const response = await fetchImpl(endpoint, {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {"Content-Type": "application/json"},
                    body: JSON.stringify(payload),
                    ...(controller ? {signal: controller.signal} : {}),
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const json = await response.json();
                if (json?.code !== 0) {
                    const err = Object.assign(new Error(json?.msg || "request_failed"), {code: json?.code, msg: json?.msg});
                    if (isLvSyncLockError(err)) throw err;
                    throw err;
                }
                return json;
            } finally {
                if (controller) controllers.delete(controller);
            }
        }, {maxRetries: 2, baseDelayMs: 150});
    };

    const renderMasters = () => {
        masterRow.textContent = "";
        (["css", "js"] as const).forEach((kind) => {
            const wrap = doc.createElement("label");
            wrap.className = "sw-mobile-snippet-sheet__master-chip";
            const input = doc.createElement("input");
            input.type = "checkbox";
            input.className = "b3-switch";
            input.checked = kind === "css" ? flags.enabledCSS : flags.enabledJS;
            const span = doc.createElement("span");
            span.textContent = kind === "css" ? (i18n.mobileSnippetMasterCss || "CSS 总开关") : (i18n.mobileSnippetMasterJs || "JS 总开关");
            input.addEventListener("change", () => {
                const nextEnabled = input.checked;
                input.disabled = true;
                queue = queue.catch((): void => undefined).then(async (): Promise<void> => {
                    if (disposed) return;
                    const nextFlags = {
                        ...getSnippetFlags(),
                        [kind === "css" ? "enabledCSS" : "enabledJS"]: nextEnabled,
                    };
                    await postSnippet("/api/setting/setSnippet", nextFlags);
                    flagsShadow = {...nextFlags};
                    flags = nextFlags;
                    if (kind === "css") syncCssElements(doc, cachedRows, flags.enabledCSS);
                }).catch(() => {
                    input.checked = !nextEnabled;
                    options.onNotify?.(i18n.mobileSnippetToggleFailed || "片段切换失败，请重试", "error");
                }).finally(() => {
                    if (!disposed) {
                        input.disabled = false;
                        renderMasters();
                    }
                });
            });
            wrap.append(span, input);
            masterRow.appendChild(wrap);
        });
    };

    const renderList = (state: "loading" | "ready" | "error"): void => {
        listHost.textContent = "";
        if (state === "loading") {
            const loadingEl = doc.createElement("div");
            loadingEl.className = "sw__mobile-sheet-empty";
            loadingEl.textContent = i18n.snippetLoading || "正在读取代码片段…";
            listHost.appendChild(loadingEl);
            return;
        }
        if (state === "error") {
            const errEl = doc.createElement("div");
            errEl.className = "sw__mobile-sheet-empty";
            errEl.textContent = i18n.snippetFailed || "加载代码片段失败";
            const retryBtn = doc.createElement("button");
            retryBtn.type = "button";
            retryBtn.className = "b3-button b3-button--outline";
            retryBtn.textContent = i18n.homeRetry || "重试";
            retryBtn.addEventListener("click", () => { void loadSnippets(); });
            listHost.append(errEl, retryBtn);
            return;
        }
        if (cachedRows.length === 0) {
            const emptyEl = doc.createElement("div");
            emptyEl.className = "sw__mobile-sheet-empty";
            emptyEl.textContent = i18n.mobileSnippetEmpty || "当前暂无已保存的代码片段";
            listHost.appendChild(emptyEl);
            return;
        }
        cachedRows.forEach((row) => {
            const item = doc.createElement("label");
            item.className = "sw__mobile-sheet-item sw-mobile-snippet-sheet__row";
            item.dataset.snippetId = row.id;

            const badge = doc.createElement("span");
            badge.className = `sw-mobile-snippet-sheet__type is-${row.type}`;
            badge.textContent = row.type.toUpperCase();

            const displayLabel = row.name || (i18n.snippetUnnamed || "未命名片段");
            const name = doc.createElement("span");
            name.className = "sw-mobile-snippet-sheet__name";
            name.textContent = displayLabel;

            const toggle = doc.createElement("input");
            toggle.type = "checkbox";
            toggle.className = "b3-switch";
            toggle.checked = row.enabled;
            toggle.setAttribute("aria-label", `${displayLabel} (${row.type.toUpperCase()})`);
            toggle.addEventListener("change", () => {
                const targetEnabled = toggle.checked;
                toggle.disabled = true;
                queue = queue.catch((): void => undefined).then(async (): Promise<void> => {
                    if (disposed) return;
                    const latestPayload = await postSnippet("/api/snippet/getSnippet", {type: "all", enabled: 2});
                    if (disposed) return;
                    const latestRows = normalizeSnippetRows(latestPayload);
                    const nextRows = latestRows.map((entry) => entry.id === row.id ? {...entry, enabled: targetEnabled} : entry);
                    await postSnippet("/api/snippet/setSnippet", {
                        snippets: nextRows.map((entry) => ({
                            id: entry.id,
                            name: entry.name,
                            type: entry.type,
                            enabled: entry.enabled,
                            content: entry.content,
                            disabledInPublish: Boolean(entry.disabledInPublish),
                        })),
                    });
                    const latestFlags = getSnippetFlags();
                    await postSnippet("/api/setting/setSnippet", latestFlags);
                    flagsShadow = {...latestFlags};
                    cachedRows = nextRows;
                    flags = latestFlags;
                    if (row.type === "css") syncCssElements(doc, cachedRows, flags.enabledCSS);
                    options.onNotify?.(
                        `${displayLabel} ${targetEnabled ? (i18n.snippetEnabledShort || "已启用") : (i18n.mobileSnippetDisabled || "已停用")}`,
                        "info",
                    );
                }).catch(() => {
                    toggle.checked = !targetEnabled;
                    options.onNotify?.(i18n.mobileSnippetToggleFailed || "片段切换失败，请重试", "error");
                }).finally(() => {
                    if (!disposed) toggle.disabled = false;
                });
            });

            item.append(badge, name, toggle);
            listHost.appendChild(item);
        });
    };

    const loadSnippets = async (): Promise<void> => {
        renderMasters();
        renderList("loading");
        try {
            const payload = await postSnippet("/api/snippet/getSnippet", {type: "all", enabled: 2});
            if (disposed) return;
            cachedRows = normalizeSnippetRows(payload);
            flags = getSnippetFlags();
            renderMasters();
            renderList("ready");
        } catch {
            if (!disposed) renderList("error");
        }
    };

    void loadSnippets();
    return {destroy};
}
