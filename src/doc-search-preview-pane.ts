// 小驴雷切 —— 文档搜索结果常驻预览窗格（从 doc-search-ui.ts 按功能拆出）
// 包含：预览窗格挂载、查找条、固定/折叠、大纲与正文 LRU 缓存、层级速览预览与结果打开动作。
// 以 this 参数模式被 doc-search-ui.ts / runtime hosts 调用，host 契约见 DocSearchUiHost。
import {isImeComposing} from "./libs/core/lv-ime";
import {Dialog, Menu, getAllTabs, openTab} from "siyuan";
import {showMessage, lvNotify, safeDocTitleFromHPath, showDocTreeNativeMenu} from "./libs/lv-notice-kit";
import {createEncryptedNotebookGate, createBlockNotebookLookup, type EncryptedNotebookGate, type NotebookAccessLike} from "./libs/lv-encrypted-notebook";
import {classifyClipboardError, copyTextViaExecCommand, resolveClipboardFailureMessage} from "./libs/clipboard";
import {confirmWithDialog} from "./runtime/confirm-dialog";
import type {IMenu} from "siyuan";
import {BLOCK_ID_RE, DOC_RESULT_LIMIT, DOC_SEARCH_CACHE_LIMIT, DOC_SEARCH_FETCH_LIMIT} from "./constants";
import {createSearchSession, cacheSearchResult, disposeSearchSession} from "./search-session";
import {aggregateSearchResults, buildDocPreviewSnapshot, buildFullTextSearchRequest, buildKeywordHighlightSegments, buildNativeSearchTabConfig, buildOpenedDocumentSearchRequests, buildSearchCacheKey, buildSearchHealthSnapshot, canUseTitleSearch, extractSearchRecords, filterSearchDocuments as filterNativeSearchDocuments, matchesParsedQuery, normalizeSearchResult, normalizeTitleSearchDocuments, pickDocViewportAnchor, planDocResultsPage, planDocViewportRestore, rankDocumentsByPathAcronym, resolveDocSearchResultId, resolveSearchNotebookId, SAVED_SEARCH_NAME_MAX, SAVED_SEARCH_QUERY_MAX, buildSavedSearchReplayFilters, planPenetrationSearchRequest, aggregatePenetrationResults, SEARCH_MODES, stripSiYuanInlineMarkup} from "./search-model";
import {MAX_PATH_ITEMS, buildPathFilterListRequest, normalizePathFilterProbeOutcome} from "./path-filter-model";
import {openDocumentOnDesktop} from "./document-actions";
import {DEFAULT_CHILDREN_PREVIEW_LIMIT, DEFAULT_CHILDREN_RENDER_BATCH, planHierarchyChildrenRender} from "./hierarchy-nav-model";
import {applyPreviewFind, clampScrollTop, clearPreviewFind, HIT_CLASS, nextHitIndex} from "./doc-preview-find";
import {logger} from "./logger";
import {escapeBlockRefAnchor, getVisibleSwitcherCards} from "./util";
import {createPlatformStatus, mountPlatformDialogCloseHint, mountPlatformDialogTitleWrap} from "./platform-dom";
import type {DocSearchUiHost} from "./doc-search-ui";
import type {HierarchySnapshot} from "./runtime/hierarchy-nav-host";
import type {IDocSearchFilters, IDocSearchResult, IPenetrationSearchPlan, ISearchSession, DocSearchRenderState, IOverlayClose} from "./runtime/plugin-types";

type Tab = ReturnType<typeof getAllTabs>[number];
type DocSearchPathProbe = Awaited<ReturnType<typeof normalizePathFilterProbeOutcome>>;

const DOC_PREVIEW_DEBOUNCE_MS = 300;
const DOC_PREVIEW_MIN_WIDTH = 680;
export const docPreviewPanes = new WeakMap<HTMLElement, HTMLElement>();
const docPreviewTimers = new WeakMap<HTMLElement, number>();
// T-7165：预览在途请求控制器——cancelDocPreview 真正 abort，不再只递增代际。
const docPreviewControllers = new WeakMap<HTMLElement, AbortController>();
// T-7191：路径筛选在途请求控制器。
const docPreviewGenerations = new WeakMap<HTMLElement, number>();
// LQ1：预览也按「检索轮次」隔离——换词后旧正文与在途回包都不得留在新结果旁。
export const docPreviewQueryKeys = new WeakMap<HTMLElement, string>();
export const docPreviewQueryEpochs = new WeakMap<HTMLElement, number>();
// T-6949：会话级固定预览。以 scrollElement 为键——界面会话销毁即随 WeakMap 释放；
// 窄容器只隐藏窗格不销毁会话，同一会话恢复显示时固定对象仍在。
export const docPreviewPins = new WeakMap<HTMLElement, {rootId: string; title: string}>();
export const docPreviewPinnedCurrent = new WeakMap<HTMLElement, {rootId: string; title: string}>();
// topic#139：速览栏会话级折叠/展开偏好（不持久化、不新增设置项）。
// 插件/系统页聚焦时自动折叠为 40px 窄轨；用户显式展开后本会话保持展开；
// 显式折叠后仍在聚焦文档卡时展开预览，回到插件卡再折叠。固定（pin）永不被折叠。
const docPreviewRailUserExpanded = new WeakSet<HTMLElement>();
const docPreviewRailUserCollapsed = new WeakSet<HTMLElement>();
export const docPreviewLastItems = new WeakMap<HTMLElement, HTMLElement>();
const docPreviewScrollElements = new WeakMap<HTMLElement, HTMLElement>();
const docPreviewHierarchyControllers = new WeakMap<HTMLElement, AbortController>();
const docPreviewHierarchyCache = new Map<string, {snapshot: HierarchySnapshot; ts: number}>();
const DOC_PREVIEW_HIERARCHY_TTL_MS = 30_000;
// T-6950：窗格内查找状态（键=pane，与窗格同生命周期）；open/query 跨内容轮换保留，
// total/current 随每次渲染或查询重算。
const docPreviewFindStates = new WeakMap<HTMLElement, {open: boolean; query: string; total: number; current: number; composing?: boolean}>();

// T-6951/20261118-01：大纲正文预览 LRU 内存缓存加速，命中直接 0 延迟秒填
interface IDocPreviewCacheEntry {
    outlinePayload: any;
    docPayload: any;
    timestamp: number;
    /** 填充时文档的内核 updated 指纹：命中后异步复核，文档变更即刻失效（2026-11-21 走查修复） */
    docUpdated?: string;
}
const DOC_PREVIEW_CACHE_MAX = 50;
const DOC_PREVIEW_CACHE_TTL_MS = 60_000;
const docPreviewLRUCache = new Map<string, IDocPreviewCacheEntry>();

const docPreviewGetCache = (rootId: string): IDocPreviewCacheEntry | undefined => {
    if (!rootId) return undefined;
    const entry = docPreviewLRUCache.get(rootId);
    if (!entry) return undefined;
    if (Date.now() - entry.timestamp > DOC_PREVIEW_CACHE_TTL_MS) {
        docPreviewLRUCache.delete(rootId);
        return undefined;
    }
    docPreviewLRUCache.delete(rootId);
    docPreviewLRUCache.set(rootId, entry);
    return entry;
};

const docPreviewSetCache = (rootId: string, entry: IDocPreviewCacheEntry): void => {
    if (!rootId) return;
    if (docPreviewLRUCache.has(rootId)) {
        docPreviewLRUCache.delete(rootId);
    } else if (docPreviewLRUCache.size >= DOC_PREVIEW_CACHE_MAX) {
        const oldestKey = docPreviewLRUCache.keys().next().value;
        if (oldestKey) docPreviewLRUCache.delete(oldestKey);
    }
    docPreviewLRUCache.set(rootId, entry);
};

export const clearDocPreviewHierarchyCache = (notebookId?: string): void => {
    const targetBox = typeof notebookId === "string" ? notebookId.trim() : "";
    if (!targetBox) {
        docPreviewHierarchyCache.clear();
        return;
    }
    for (const [docId, entry] of docPreviewHierarchyCache.entries()) {
        if (!entry.snapshot?.notebookId || entry.snapshot.notebookId === targetBox) {
            docPreviewHierarchyCache.delete(docId);
        }
    }
};

export const docPreviewClearCache = (): void => {
    docPreviewLRUCache.clear();
    docPreviewHierarchyCache.clear();
};

const docPreviewFetchUpdated = async (
    host: DocSearchUiHost,
    rootId: string,
    signal?: AbortSignal,
): Promise<string> => {
    if (!BLOCK_ID_RE.test(rootId) || typeof host?.fetchKernelJson !== "function") return "";
    try {
        const res = await host.fetchKernelJson(
            "/api/query/sql",
            {stmt: `SELECT updated FROM blocks WHERE id='${rootId}' LIMIT 1`},
            {signal},
        );
        const updated = res?.code === 0 && Array.isArray(res.data) ? res.data[0]?.updated : undefined;
        return typeof updated === "string" ? updated.trim() : (typeof updated === "number" ? String(updated) : "");
    } catch {
        return "";
    }
};

const docPreviewExtractUpdated = (docPayload: any, item?: HTMLElement): string => {
    const direct = docPayload?.data?.updated;
    if (typeof direct === "string" && direct.trim()) return direct.trim();
    if (typeof direct === "number") return String(direct);
    const ial = docPayload?.data?.ial;
    if (typeof ial === "string") {
        const match = ial.match(/\bupdated="(\d+)"/);
        if (match?.[1]) return match[1];
    }
    const ds = item?.dataset?.updated;
    return typeof ds === "string" ? ds.trim() : "";
};

const docPreviewVerifyFreshness = (
    host: DocSearchUiHost,
    scrollElement: HTMLElement,
    pane: HTMLElement,
    rootId: string,
    title: string,
    cached: IDocPreviewCacheEntry,
): void => {
    if (!cached.docUpdated) return;
    const queryEpoch = docPreviewQueryEpochs.get(scrollElement) || 0;
    const verifyController = typeof AbortController === "function" ? new AbortController() : null;
    if (verifyController) docPreviewControllers.set(scrollElement, verifyController);
    void (async () => {
        try {
            const liveUpdated = await docPreviewFetchUpdated(host, rootId, verifyController?.signal);
            if (!pane.isConnected) return;
            if ((docPreviewQueryEpochs.get(scrollElement) || 0) !== queryEpoch) return;
            const wantedItem = docPreviewLastItems.get(scrollElement);
            const wantedRootId = docPreviewPinnedCurrent.get(scrollElement)?.rootId
                || (wantedItem ? String(wantedItem.dataset?.swDocKey || wantedItem.dataset?.rootId || "") : "");
            if (wantedRootId && wantedRootId !== rootId) return;
            if (!liveUpdated || liveUpdated === cached.docUpdated) return;
            docPreviewLRUCache.delete(rootId);
            const [outlinePayload, docPayload] = await Promise.all([
                host.fetchKernelJson("/api/outline/getDocOutline", {id: rootId, preview: true}, {signal: verifyController?.signal}),
                host.fetchKernelJson("/api/filetree/getDoc", {id: rootId, mode: 0, size: 12}, {signal: verifyController?.signal}),
            ].map((request: Promise<any>): Promise<any> => request.catch((): null => null)));
            if (!pane.isConnected) return;
            if ((docPreviewQueryEpochs.get(scrollElement) || 0) !== queryEpoch) return;
            const latestItem = docPreviewLastItems.get(scrollElement);
            const latestWanted = docPreviewPinnedCurrent.get(scrollElement)?.rootId
                || (latestItem ? String(latestItem.dataset?.swDocKey || latestItem.dataset?.rootId || "") : "");
            if (latestWanted && latestWanted !== rootId) return;
            const failed = !outlinePayload || outlinePayload.code !== 0 || !Array.isArray(outlinePayload.data)
                || !docPayload || docPayload.code !== 0 || typeof docPayload.data?.content !== "string";
            if (!failed) {
                const freshUpdated = docPreviewExtractUpdated(docPayload, latestItem) || liveUpdated;
                docPreviewSetCache(rootId, {
                    outlinePayload,
                    docPayload,
                    timestamp: Date.now(),
                    ...(freshUpdated ? {docUpdated: freshUpdated} : {}),
                });
                docPreviewRenderContent.call(host, pane, rootId, title, outlinePayload, docPayload, false);
            }
        } finally {
            if (docPreviewControllers.get(scrollElement) === verifyController) {
                docPreviewControllers.delete(scrollElement);
            }
        }
    })();
};

function createDocPreviewBody(): HTMLElement {
        const body = document.createElement("div");
        body.className = "sw__doc-preview-body";
        body.tabIndex = 0;
        return body;
    }

// T-6950：查找条（输入 + 计数 + 上一处/下一处/关闭）；hidden 起步，由头部查找开关展开。
// Ctrl/Cmd+F 仅在焦点位于本窗格时接管，不抢占宿主全局查找快捷键。
function buildDocPreviewFindBar(this: DocSearchUiHost, pane: HTMLElement): HTMLElement {
        const doc = pane.ownerDocument || document;
        const bar = doc.createElement("div");
        bar.className = "sw__doc-preview-find";
        bar.hidden = true;
        const input = doc.createElement("input");
        input.type = "text";
        input.className = "sw__doc-preview-find-input";
        input.placeholder = `${this.i18n.docSearchPreviewFind} · ${this.i18n.docSearchPreviewFindScope}`;
        input.setAttribute("aria-label", `${this.i18n.docSearchPreviewFind} · ${this.i18n.docSearchPreviewFindScope}`);
        const count = doc.createElement("span");
        count.className = "sw__doc-preview-find-count";
        count.setAttribute("aria-live", "polite");
        const prev = doc.createElement("button");
        prev.type = "button";
        prev.className = "sw__doc-preview-find-prev";
        prev.textContent = "‹";
        prev.setAttribute("aria-label", this.i18n.docSearchPreviewFindPrevious);
        prev.addEventListener("click", () => moveDocPreviewHit.call(this, pane, -1));
        const next = doc.createElement("button");
        next.type = "button";
        next.className = "sw__doc-preview-find-next";
        next.textContent = "›";
        next.setAttribute("aria-label", this.i18n.docSearchPreviewFindNext);
        next.addEventListener("click", () => moveDocPreviewHit.call(this, pane, 1));
        const close = doc.createElement("button");
        close.type = "button";
        close.className = "sw__doc-preview-find-close";
        close.textContent = "✕";
        close.setAttribute("aria-label", this.i18n.docSearchPreviewFindClose);
        close.addEventListener("click", () => setDocPreviewFindOpen.call(this, pane, false));
        let composing = false;
        let committedValue: string | null = null;
        input.addEventListener("focus", () => {
            if (input.value) input.select();
        });
        input.addEventListener("compositionstart", () => {
            composing = true;
            committedValue = null;
            const state = docPreviewFindStates.get(pane);
            if (state) state.composing = true;
        });
        input.addEventListener("compositionend", () => {
            composing = false;
            const state = docPreviewFindStates.get(pane);
            if (state) state.composing = false;
            committedValue = input.value;
            runDocPreviewFind.call(this, pane);
        });
        let findDebounceTimer: number | null = null;
        input.addEventListener("input", (event) => {
            if (composing || isImeComposing(event as any)) return;
            const alreadyCommitted = committedValue !== null && committedValue === input.value;
            committedValue = null;
            if (alreadyCommitted) return;
            if (findDebounceTimer !== null) window.clearTimeout(findDebounceTimer);
            if ((event as any).isTrusted === false) {
                runDocPreviewFind.call(this, pane);
                return;
            }
            findDebounceTimer = window.setTimeout(() => {
                findDebounceTimer = null;
                runDocPreviewFind.call(this, pane);
            }, 120);
        });
        input.addEventListener("keydown", (event) => {
            if (composing || isImeComposing(event)) {
                event.stopPropagation();
                return;
            }
            if (event.key === "Enter") {
                event.preventDefault();
                moveDocPreviewHit.call(this, pane, event.shiftKey ? -1 : 1);
            } else if (event.key === "Escape") {
                event.preventDefault();
                if (input.value) {
                    input.value = "";
                    runDocPreviewFind.call(this, pane);
                } else {
                    setDocPreviewFindOpen.call(this, pane, false);
                }
            }
        });
        bar.append(input, count, prev, next, close);
        pane.addEventListener("keydown", (event) => {
            if (composing || isImeComposing(event)) return;
            if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "f") {
                event.preventDefault();
                setDocPreviewFindOpen.call(this, pane, true);
            }
        });
        return bar;
    }

function docPreviewFindToggleOf(pane: HTMLElement): HTMLButtonElement | null {
        return pane.querySelector<HTMLButtonElement>(".sw__doc-preview-find-toggle");
    }

function setDocPreviewFindOpen(this: DocSearchUiHost, pane: HTMLElement, open: boolean): void {
        const state = docPreviewFindStates.get(pane) || {open: false, query: "", total: 0, current: 0};
        state.open = open;
        docPreviewFindStates.set(pane, state);
        const bar = pane.querySelector<HTMLElement>(".sw__doc-preview-find");
        const toggle = docPreviewFindToggleOf(pane);
        if (!bar) return;
        bar.hidden = !open;
        toggle?.setAttribute("aria-expanded", String(open));
        const input = bar.querySelector<HTMLInputElement>(".sw__doc-preview-find-input");
        if (!open) {
            clearPreviewFind(previewBodyOf(pane));
            state.total = 0;
            state.current = 0;
            updateDocPreviewFindCount.call(this, pane);
            if (toggle?.isConnected) {
                try {
                    toggle.focus({preventScroll: true});
                } catch (_) {
                    toggle.focus();
                }
            }
            return;
        }
        if (input) {
            if (state.query) input.value = state.query;
            input.focus({preventScroll: true});
        }
        runDocPreviewFind.call(this, pane);
    }

function runDocPreviewFind(this: DocSearchUiHost, pane: HTMLElement): void {
        const state = docPreviewFindStates.get(pane);
        const input = pane.querySelector<HTMLInputElement>(".sw__doc-preview-find-input");
        if (!state || !input || state.composing) return;
        state.query = input.value;
        state.total = applyPreviewFind(previewBodyOf(pane), state.query);
        state.current = 0;
        updateDocPreviewFindCount.call(this, pane);
        focusDocPreviewHit(previewBodyOf(pane), state.current, state.total > 0);
    }

function moveDocPreviewHit(this: DocSearchUiHost, pane: HTMLElement, delta: number): void {
        const state = docPreviewFindStates.get(pane);
        if (!state || state.total <= 0) return;
        state.current = nextHitIndex(state.total, state.current, delta);
        updateDocPreviewFindCount.call(this, pane);
        focusDocPreviewHit(previewBodyOf(pane), state.current, true);
    }

function updateDocPreviewFindCount(this: DocSearchUiHost, pane: HTMLElement): void {
        const state = docPreviewFindStates.get(pane);
        const count = pane.querySelector<HTMLElement>(".sw__doc-preview-find-count");
        if (!state || !count) return;
        count.textContent = !state.query.trim() ? ""
            : state.total > 0 ? `${state.current + 1}/${state.total}`
            : this.i18n.docSearchPreviewFindNoResults;
    }

// 当前命中滚入正文视口：手动改 body.scrollTop（居中夹取），避免 scrollIntoView
// 连带滚动祖先结果列表（T-6950 验收红线）。
function focusDocPreviewHit(body: HTMLElement, index: number, markCurrent: boolean): void {
        const marks = Array.from(body.querySelectorAll<HTMLElement>(`mark.${HIT_CLASS}`));
        const matchIndexOf = (mark: HTMLElement, fallback: number): number => {
            const raw = mark.dataset.swHitIndex;
            const parsed = raw === undefined ? NaN : Number(raw);
            return Number.isFinite(parsed) ? parsed : fallback;
        };
        if (markCurrent) marks.forEach((mark, i) => mark.classList.toggle("is-current", matchIndexOf(mark, i) === index));
        const el = marks.find((mark, i) => matchIndexOf(mark, i) === index);
        if (!el) return;
        const bodyRect = body.getBoundingClientRect();
        const markRect = el.getBoundingClientRect();
        const target = body.scrollTop + (markRect.top - bodyRect.top) - bodyRect.height / 2 + markRect.height / 2;
        body.scrollTop = clampScrollTop(target, body.scrollHeight - body.clientHeight);
    }

// 复位查找（内容轮换/目标切换后调用）：清除标记与计数；rerunIfOpen 时按原查询对新内容重跑。
function resetDocPreviewFind(this: DocSearchUiHost, pane: HTMLElement, rerunIfOpen = false): void {
        const state = docPreviewFindStates.get(pane);
        if (!state) return;
        state.total = 0;
        state.current = 0;
        clearPreviewFind(previewBodyOf(pane));
        updateDocPreviewFindCount.call(this, pane);
        if (rerunIfOpen && state.open && state.query.trim()) runDocPreviewFind.call(this, pane);
    }

function docPreviewItemTitle(item: HTMLElement): string {
        return item.dataset.title || item.querySelector<HTMLElement>(".sw__doc-title, .sw__title")?.textContent?.trim() || "";
    }

function docPreviewPinButtonOf(pane: HTMLElement): HTMLButtonElement | null {
        return pane.querySelector<HTMLButtonElement>(".sw__doc-preview-pin");
    }

// 只读判定：供文档树等后台同步路径在调用 previewHierarchyDocInPane 前避让用户固定的预览。
export function isDocPreviewPinned(scrollElement: HTMLElement): boolean {
        return docPreviewPins.has(scrollElement);
    }

// topic#139：重排时保留用户显式展开的速览栏偏好。
export function isDocPreviewRailUserExpanded(scrollElement: HTMLElement): boolean {
        return docPreviewRailUserExpanded.has(scrollElement);
    }

// 按会话状态同步固定按钮与头部标签（固定中显示「已固定 · 文档名」）；窗格重建后也走这里恢复。
function syncDocPreviewPin(this: DocSearchUiHost, scrollElement: HTMLElement): void {
        const pane = docPreviewPanes.get(scrollElement);
        const pin = pane ? docPreviewPinButtonOf(pane) : null;
        const label = pane?.querySelector<HTMLElement>(".sw__doc-preview-header-label");
        if (!pin || !label) return;
        const pinned = docPreviewPins.get(scrollElement);
        const current = docPreviewPinnedCurrent.get(scrollElement);
        const activeId = (pinned?.rootId || current?.rootId || pane?.dataset.rootId || "").trim();
        const hasTarget = BLOCK_ID_RE.test(activeId);
        pin.disabled = !pinned && !current;
        pin.setAttribute("aria-disabled", String(pin.disabled));
        pin.setAttribute("aria-pressed", String(Boolean(pinned)));
        pin.textContent = pinned ? this.i18n.docSearchPreviewUnpin : this.i18n.docSearchPreviewPin;
        const pinTitle = pinned
            ? `${this.i18n.docSearchPreviewUnpin}${pinned.title ? ` · ${pinned.title}` : ""}`
            : this.i18n.docSearchPreviewPin;
        pin.title = pinTitle;
        pin.setAttribute("aria-label", pinTitle);
        label.textContent = pinned
            ? this.i18n.docSearchPreviewPinned.replace("{x}", pinned.title || this.i18n.docSearchPreview)
            : this.i18n.docSearchPreview;
        const openBtn = pane?.querySelector<HTMLButtonElement>(".sw__doc-preview-open");
        if (openBtn) {
            openBtn.disabled = !hasTarget;
            openBtn.setAttribute("aria-disabled", String(openBtn.disabled));
        }
        const findToggle = pane?.querySelector<HTMLButtonElement>(".sw__doc-preview-find-toggle");
        if (findToggle) {
            findToggle.disabled = !hasTarget;
            findToggle.setAttribute("aria-disabled", String(findToggle.disabled));
        }
        const railToggle = pane?.querySelector<HTMLButtonElement>(".sw__doc-preview-rail-toggle");
        const hostBox = pane?.parentElement;
        if (railToggle && hostBox) {
            const collapsed = hostBox.classList.contains("sw--preview-collapsed");
            const railLabel = collapsed
                ? (this.i18n.docSearchPreviewExpandRail || "")
                : (this.i18n.docSearchPreviewCollapseRail || "");
            railToggle.setAttribute("aria-expanded", String(!collapsed));
            railToggle.setAttribute("aria-label", railLabel);
            railToggle.title = railLabel;
            railToggle.querySelector("use")?.setAttribute("xlink:href", collapsed ? "#iconLeft" : "#iconRight");
            const railText = railToggle.querySelector<HTMLElement>(".sw__doc-preview-rail-label");
            if (railText) railText.textContent = collapsed
                ? (this.i18n.docSearchPreviewRailTitle || this.i18n.docSearchPreview || "")
                : "";
        }
    }

// 固定捕获「当前预览对象」（无对象时按钮已禁用）；解除后回随最后悬停/聚焦的有效对象，
// 元素已断开则回到空态提示。固定只改变呈现跟随，不新增取数、不持久化任何内容。
function toggleDocPreviewPin(this: DocSearchUiHost, scrollElement: HTMLElement): void {
        const pane = docPreviewPanes.get(scrollElement);
        if (!pane?.isConnected) return;
        const pin = pane ? docPreviewPinButtonOf(pane) : null;
        if (docPreviewPins.has(scrollElement)) {
            docPreviewPins.delete(scrollElement);
            syncDocPreviewPin.call(this, scrollElement);
            if (typeof lvNotify !== "undefined" && pin) lvNotify.inline(pin, this.i18n.docSearchPreviewUnpin || "");
            const last = docPreviewLastItems.get(scrollElement);
            if (last?.isConnected) {
                previewTabOrDoc.call(this, scrollElement, last);
            } else {
                pane.querySelector(".sw-platform-status")?.remove();
                setDocPreviewHint.call(this, pane, this.i18n.docSearchPreviewEmpty);
            }
            return;
        }
        const current = docPreviewPinnedCurrent.get(scrollElement);
        if (!current) return;
        docPreviewPins.set(scrollElement, {...current});
        pane.parentElement?.classList.remove("sw--preview-collapsed");
        syncDocPreviewPin.call(this, scrollElement);
        if (typeof lvNotify !== "undefined" && pin) lvNotify.inline(pin, this.i18n.docSearchPreviewPinned?.replace("{x}", current.title) || "");
    }

export function mountDocPreviewPane(this: DocSearchUiHost, box: HTMLElement, scrollElement: HTMLElement, knownWidth = 0, available = true): void {
        const resolveWidth = () => {
            const measuredWidth = scrollElement.clientWidth || scrollElement.parentElement?.clientWidth || window.innerWidth || 0;
            return measuredWidth;
        };
        // topic#139：当前列表没有任何可预览文档卡时不挂预览窗格，也不加 sw--with-preview，
        // 让 .sw__tab-content 拿回整行宽度；重排/清查询后重新出现文档卡时再正常挂载。
        if (available === false) {
            box.classList.remove("sw--with-preview", "sw--preview-collapsed");
            box.querySelectorAll<HTMLElement>(":scope > .sw__doc-preview").forEach((el) => el.remove());
            docPreviewPanes.delete(scrollElement);
            docPreviewPins.delete(scrollElement);
            docPreviewPinnedCurrent.delete(scrollElement);
            return;
        }
        const measuredWidth = knownWidth > 0 ? knownWidth : resolveWidth();
        if (this.isMobile || measuredWidth < DOC_PREVIEW_MIN_WIDTH) {
            return;
        }
        let pane = docPreviewPanes.get(scrollElement);
        if (!pane) {
            // 审查轮 P-C：常驻标题头 + 独立 body（内容轮换不清掉头部），min-height 防碎片感
            pane = document.createElement("aside");
            pane.className = "sw__doc-preview";
            pane.setAttribute("aria-label", this.i18n.docSearchPreview);
            const header = document.createElement("div");
            header.className = "sw__doc-preview-header";
            const label = document.createElement("span");
            label.className = "sw__doc-preview-header-label";
            label.textContent = this.i18n.docSearchPreview;
            // T-6949：会话级固定开关；状态由 syncDocPreviewPin 统一同步
            const pin = document.createElement("button");
            pin.type = "button";
            pin.className = "sw__doc-preview-pin";
            pin.setAttribute("aria-pressed", "false");
            pin.setAttribute("aria-disabled", "true");
            pin.addEventListener("click", () => {
                toggleDocPreviewPin.call(this, scrollElement);
            });
            // T-6950：窗格内查找开关（按需展开查找条；Ctrl/Cmd+F 仅在窗格内接管）
            const findToggle = document.createElement("button");
            findToggle.type = "button";
            findToggle.className = "sw__doc-preview-find-toggle";
            findToggle.textContent = this.i18n.docSearchPreviewFind;
            findToggle.setAttribute("aria-expanded", "false");
            findToggle.setAttribute("aria-disabled", "true");
            findToggle.disabled = true;
            findToggle.setAttribute("aria-label", `${this.i18n.docSearchPreviewFind} · ${this.i18n.docSearchPreviewFindScope}`);
            findToggle.addEventListener("click", () => {
                setDocPreviewFindOpen.call(this, pane, docPreviewFindStates.get(pane)?.open !== true);
            });
            const openCurrentBtn = document.createElement("button");
            openCurrentBtn.type = "button";
            openCurrentBtn.className = "sw__doc-preview-open";
            openCurrentBtn.textContent = `↗ ${this.i18n.hierarchyOpenBtn}`;
            openCurrentBtn.title = this.i18n.hierarchyOpenPreviewTip;
            openCurrentBtn.setAttribute("aria-label", this.i18n.hierarchyOpenPreviewTip || "");
            openCurrentBtn.disabled = true;
            openCurrentBtn.setAttribute("aria-disabled", "true");
            openCurrentBtn.addEventListener("click", (ev) => {
                const targetId = (pane?.dataset.rootId || docPreviewPinnedCurrent.get(scrollElement)?.rootId || "").trim();
                const targetTitle = pane?.querySelector<HTMLElement>(".sw__doc-preview-title")?.textContent || "";
                if (!BLOCK_ID_RE.test(targetId)) return;
                openPreviewHierarchyTarget.call(this, pane!, targetId, targetTitle, ev.shiftKey);
            });
            // topic#139：速览栏会话级折叠/展开入口；折叠态只保留 40px 窄轨上的这一个按钮。
            const railToggle = document.createElement("button");
            railToggle.type = "button";
            railToggle.className = "sw__doc-preview-rail-toggle";
            railToggle.setAttribute("aria-expanded", "true");
            railToggle.innerHTML = '<svg aria-hidden="true"><use xlink:href="#iconRight"></use></svg><span class="sw__doc-preview-rail-label"></span>';
            railToggle.addEventListener("click", () => {
                const currentPane = docPreviewPanes.get(scrollElement);
                const host = currentPane?.parentElement || box;
                if (!host?.classList.contains("sw--with-preview")) return;
                if (host.classList.contains("sw--preview-collapsed")) {
                    docPreviewRailUserExpanded.add(scrollElement);
                    docPreviewRailUserCollapsed.delete(scrollElement);
                    host.classList.remove("sw--preview-collapsed");
                } else {
                    docPreviewRailUserCollapsed.add(scrollElement);
                    docPreviewRailUserExpanded.delete(scrollElement);
                    host.classList.add("sw--preview-collapsed");
                }
                syncDocPreviewPin.call(this, scrollElement);
            });
            header.append(label, openCurrentBtn, pin, findToggle, railToggle);
            pane.append(header, buildDocPreviewFindBar.call(this, pane), createDocPreviewBody());
            pane.addEventListener("dblclick", (event: MouseEvent) => {
                const target = event.target as HTMLElement | null;
                if (!target?.closest(".sw__doc-preview-hierarchy, .sw__doc-preview-children")) return;
                const recent = docPreviewLastPenetrations.get(pane!);
                if (recent && Date.now() - recent.at < 450) {
                    event.preventDefault();
                    event.stopPropagation();
                    openPreviewHierarchyTarget.call(this, pane!, recent.id, recent.title, event.shiftKey);
                }
            });
            pane.addEventListener("keydown", (event: KeyboardEvent) => {
                if (event.key === "Escape") {
                    const findBar = pane.querySelector<HTMLElement>(".sw__doc-preview-find");
                    if (findBar && !findBar.hidden) return;
                    event.preventDefault();
                    event.stopPropagation();
                    const lastItem = docPreviewLastItems.get(scrollElement);
                    if (lastItem?.isConnected) {
                        try {
                            lastItem.focus({preventScroll: true});
                        } catch (_) {
                            lastItem.focus();
                        }
                    } else {
                        scrollElement.querySelector<HTMLElement>(".sw__card, .sw__doc-item")?.focus({preventScroll: true});
                    }
                }
            });
            setDocPreviewHint.call(this, pane, this.i18n.docSearchPreviewEmpty);
            docPreviewPanes.set(scrollElement, pane);
            docPreviewScrollElements.set(pane, scrollElement);
        } else {
            docPreviewScrollElements.set(pane, scrollElement);
        }
        syncDocPreviewPin.call(this, scrollElement);
        // T-7821：同一容器已挂载且钩子就绪时走 O(1) 快路径，避免每次悬停/移动焦点重复全树扫描与网格类名震荡
        if (pane.parentElement !== box || !box.classList.contains("sw--with-preview")) {
            // T-7383/T-7384/T-7402 全表面与全视口单例强互斥：从当前宿主直到顶层弹窗与文档根彻底清除所有非当前单例的孤儿/残留预览窗格，杜绝双预览框
            const surfaceScope = scrollElement.closest<HTMLElement>(".speed-switch")
                || scrollElement.closest<HTMLElement>(".b3-dialog__container")
                || scrollElement.closest<HTMLElement>(".sw-platform-surface")
                || scrollElement.parentElement
                || scrollElement;
            const allPreviews = Array.from(surfaceScope.querySelectorAll<HTMLElement>(".sw__doc-preview"));
            allPreviews.forEach((existing) => {
                if (existing !== pane) {
                    existing.remove();
                }
            });
            surfaceScope.querySelectorAll<HTMLElement>(".sw--with-preview").forEach((el) => {
                if (el !== box) el.classList.remove("sw--with-preview");
            });
            if (pane.parentElement && pane.parentElement !== box) {
                pane.parentElement.classList.remove("sw--with-preview");
            }
            box.classList.add("sw--with-preview");
            if (pane.parentElement !== box) {
                box.appendChild(pane);
            }
        }
        if (box.dataset.swPreviewHook !== "1") {
            box.dataset.swPreviewHook = "1";
            box.addEventListener("focusin", (event) => {
                const item = (event.target as HTMLElement).closest?.(".sw__doc-grid .sw__doc-item, .sw__tab-content .sw__card");
                // 与 mouseover 同口径的跨项守卫：同一张卡片反复获得焦点（重渲染回焦、
                // 键盘导航回扫）不得重复调度预览——每次调度都会 cancelDocPreview 抬升代际，
                // 把在途的成功回包打成"被取代"并让骨架屏空转（2026-11-20 用户实测根因）。
                if (item && docPreviewLastItems.get(scrollElement) !== item) {
                    previewTabOrDoc.call(this, scrollElement, item as HTMLElement);
                }
            });
            // T-6843/T-7821 悬停触发：同一张卡片/结果行内指针掠过子节点时 O(1) 短路，仅跨项变化时调度预览
            box.addEventListener("mouseover", (event) => {
                const item = (event.target as HTMLElement).closest?.(".sw__doc-grid .sw__doc-item, .sw__tab-content .sw__card");
                if (item && docPreviewLastItems.get(scrollElement) !== item) {
                    previewTabOrDoc.call(this, scrollElement, item as HTMLElement);
                }
            });
        }
    }

export function previewTabOrDoc(this: DocSearchUiHost, scrollElement: HTMLElement, item: HTMLElement, immediate = false): void {
        const box = item.closest<HTMLElement>(".sw__tab-preview, .sw__doc-results");
        let previewAvailable = true;
        if (box?.classList.contains("sw__tab-preview")) {
            // topic#139：无任何合法 rootId 文档卡时，任何 focus/hover/键盘路径都不得重挂预览或窄轨；
            // 以 DOM 卡片事实为准并同步 dataset，避免关闭最后一张文档卡后默认 available=true 覆盖。
            previewAvailable = box.dataset.swPreviewAvailable !== "0"
                && Array.from(box.querySelectorAll<HTMLElement>(".sw__tab-content .sw__card"))
                    .some((card) => !card.classList.contains("fn__none") && BLOCK_ID_RE.test(card.dataset.rootId || ""));
            if (!previewAvailable) {
                box.dataset.swPreviewAvailable = "0";
                box.classList.remove("sw--preview-collapsed");
                mountDocPreviewPane.call(this, box, scrollElement, 0, false);
                return;
            }
            box.dataset.swPreviewAvailable = "1";
        }
        if (box) mountDocPreviewPane.call(this, box, scrollElement, 0, previewAvailable);
        // 记住最后目标，解除固定时回随它（元素已断开则回空态）
        docPreviewLastItems.set(scrollElement, item);
        if (docPreviewPins.has(scrollElement)) {
            // T-6949：固定中不跟随悬停/焦点/列表重建；窗格已随 mount 挂回，正文保持固定对象
            item.closest<HTMLElement>(".sw__tab-preview")?.classList.remove("sw--preview-collapsed");
            syncDocPreviewPin.call(this, scrollElement);
            return;
        }
        const rootId = item.dataset.swDocKey || item.dataset.rootId || "";
        const tabPreviewBox = item.closest<HTMLElement>(".sw__tab-preview");
        if (tabPreviewBox && tabPreviewBox.classList.contains("sw--with-preview")) {
            // topic#139：插件/系统页聚焦时折叠为 40px 窄轨；文档卡聚焦恢复展开；
            // 用户显式展开优先，显式折叠只在非文档焦点/再次折叠时保持。
            const collapsed = !BLOCK_ID_RE.test(rootId) && !docPreviewRailUserExpanded.has(scrollElement);
            tabPreviewBox.classList.toggle("sw--preview-collapsed", collapsed);
        }
        if (BLOCK_ID_RE.test(rootId)) {
            // 同目标重触发（重渲染回焦/重复 focusin）不得掐断在途的同文档预览请求：
            // headers 已 200 后 abort 会让 body 读取中断、载荷变 null 被按"未完整加载"渲染。
            // 仅换目标时才真正 abort；同目标保留在途请求，其回包经 wantedRootId 校验收货。
            const previousWanted = docPreviewPinnedCurrent.get(scrollElement)?.rootId || "";
            const sameTarget = previousWanted === rootId;
            docPreviewPinnedCurrent.set(scrollElement, {rootId, title: docPreviewItemTitle(item)});
            syncDocPreviewPin.call(this, scrollElement);
            scheduleDocPreview.call(this, scrollElement, item, immediate, sameTarget);
            return;
        }
        docPreviewPinnedCurrent.delete(scrollElement);
        cancelDocPreview(scrollElement);
        const pane = docPreviewPanes.get(scrollElement);
        if (pane?.isConnected) {
            // topic#139 中性空态：仅保留一条 role=status 提示，不再渲染红色 blocked 状态徽标；
            // 打开/固定/查找由 syncDocPreviewPin 按无当前对象禁用。
            pane.querySelector(".sw-platform-status")?.remove();
            delete pane.dataset.rootId;
            setDocPreviewHint.call(this, pane, this.i18n.docSearchPreviewUnavailable);
        }
        syncDocPreviewPin.call(this, scrollElement);
    }

function previewBodyOf(pane: HTMLElement): HTMLElement {
        return pane.querySelector<HTMLElement>(".sw__doc-preview-body") || pane;
    }

function extractDocPreviewBlocks(html: unknown): Array<{content: string; kind: string; checked?: boolean}> {
        if (typeof html !== "string" || !html) return [];
        // Template content stays detached: read text from host block markup, never mount its HTML.
        const template = document.createElement("template");
        template.innerHTML = html.slice(0, 128000);
        const blocks: Array<{content: string; kind: string; checked?: boolean}> = [];
        const add = (node: Element | null, kind: string, checked?: boolean) => {
            const content = node?.textContent?.replace(/\u200b/g, "").trim() || "";
            if (content) blocks.push(kind === "task" ? {content, kind, checked: checked === true} : {content, kind});
        };
        const kinds: Record<string, string> = {NodeHeading: "heading", NodeParagraph: "paragraph",
            NodeCodeBlock: "code", NodeBlockquote: "quote"};
        for (const node of template.content.children) {
            if (blocks.length >= 12) break;
            const kind = kinds[node.getAttribute("data-type") || ""];
            if (kind) add(node.querySelector('[contenteditable="true"]') || node, kind);
            else if (node.getAttribute("data-type") === "NodeList") {
                node.querySelectorAll('[data-type="NodeListItem"], [data-type="NodeTaskListItem"]').forEach((item) => {
                    if (blocks.length >= 12) return;
                    const textNode = item.querySelector('[contenteditable="true"]') || item;
                    const task = node.getAttribute("data-subtype") === "t"
                        || item.getAttribute("data-subtype") === "t"
                        || item.getAttribute("data-type") === "NodeTaskListItem";
                    if (!task) { add(textNode, "list"); return; }
                    const marker = item.getAttribute("data-task") ?? item.getAttribute("data-done")
                        ?? item.getAttribute("data-marker");
                    const prefix = textNode?.textContent?.trim().match(/^\[([ xX])\]\s*/);
                    const checked = marker !== null
                        ? /^(?:x|true|1|\[x\])$/i.test(marker.trim())
                        : item.querySelector('input[type="checkbox"]')?.hasAttribute("checked") === true
                            || prefix?.[1]?.toLowerCase() === "x";
                    const text = textNode?.textContent?.replace(/^\s*\[[ xX]\]\s*/, "") || "";
                    if (text.trim()) blocks.push({content: text.trim(), kind: "task", checked});
                });
            }
        }
        return blocks;
    }

function setDocPreviewHint(this: DocSearchUiHost, pane: HTMLElement, text: string): void {
        const body = previewBodyOf(pane);
        body.textContent = "";
        // 提示态即正文轮换：查找标记与计数一并复位（T-6950）
        resetDocPreviewFind.call(this, pane);
        // topic#139：空态/不支持态复用中性空态卡，单条 role=status 供读屏感知，不再出现 error 胶囊。
        const card = document.createElement("div");
        card.className = "sw__doc-preview-empty-card";
        const hint = document.createElement("div");
        hint.className = "sw__doc-preview-hint sw__doc-preview-empty-text";
        hint.setAttribute("role", "status");
        hint.setAttribute("aria-live", "polite");
        hint.textContent = text;
        card.appendChild(hint);
        body.appendChild(card);
    }

// T-6873（RZ-3）：预览窗格头部状态徽标（loading→ready，六态徽标语言）。
// 每次整体替换徽标元素——状态只有两个且由调用方按序推进，无需 diff。
function setDocPreviewStatus(pane: HTMLElement, state: "loading" | "ready" | "error" | "blocked", label: string): void {
        const header = pane.querySelector<HTMLElement>(".sw__doc-preview-header");
        if (!header) return;
        header.querySelector(".sw-platform-status")?.remove();
        const badge = createPlatformStatus(header.ownerDocument || document, state, label);
        badge.classList.add("sw__doc-preview-status");
        // 正文会在同一窗格内异步替换，状态徽标提供短小且唯一的播报回执；
        // 正文保持普通内容区，避免读屏重复朗读整篇预览。
        badge.setAttribute("role", "status");
        badge.setAttribute("aria-live", "polite");
        badge.setAttribute("aria-atomic", "true");
        header.appendChild(badge);
    }

export function cancelDocPreview(scrollElement: HTMLElement, keepInFlight = false): number {
        const previous = docPreviewTimers.get(scrollElement);
        if (previous !== undefined) window.clearTimeout(previous);
        docPreviewTimers.delete(scrollElement);
        // T-7165：中止在途的 outline/getDoc 请求（代际校验仍是最后防线）。
        // keepInFlight：同目标冗余重触发时保留在途请求——headers 已 200 后掐断 body
        // 读取只会把成功载荷变 null；其回包由 loadDocPreview 的 wantedRootId 校验收货。
        const inflight = docPreviewControllers.get(scrollElement);
        if (inflight) {
            if (!keepInFlight) {
                docPreviewControllers.delete(scrollElement);
                try { inflight.abort(); } catch { /* 无 AbortController 环境忽略 */ }
            }
        }
        const generation = (docPreviewGenerations.get(scrollElement) || 0) + 1;
        docPreviewGenerations.set(scrollElement, generation);
        return generation;
    }

// LQ1：检索词切换＝新的结果轮次。旧查询的预览正文、跟随目标与在途回包都属于上一轮，
// 必须随当前查询退场，否则新结果的角标/计数旁会继续挂着旧文档。
// 用户显式固定的预览（docPreviewPins）是刻意冻结的对象，不随查询变化。
export function syncDocPreviewQuery(this: DocSearchUiHost, scrollElement: HTMLElement): void {
        const queryKey = String(scrollElement.dataset.swDocSearchQuery || "").trim().toLowerCase();
        const previous = docPreviewQueryKeys.get(scrollElement);
        if (previous === queryKey) return;
        docPreviewQueryKeys.set(scrollElement, queryKey);
        if (previous === undefined) return;
        if (docPreviewPins.has(scrollElement)) {
            syncDocPreviewPin.call(this, scrollElement);
            return;
        }
        docPreviewQueryEpochs.set(scrollElement, (docPreviewQueryEpochs.get(scrollElement) || 0) + 1);
        docPreviewLastItems.delete(scrollElement);
        docPreviewPinnedCurrent.delete(scrollElement);
        const pane = docPreviewPanes.get(scrollElement);
        if (!pane?.isConnected) return;
        cancelDocPreview(scrollElement);
        delete pane.dataset.rootId;
        pane.querySelector(".sw-platform-status")?.remove();
        setDocPreviewHint.call(this, pane, this.i18n.docSearchPreviewEmpty);
        syncDocPreviewPin.call(this, scrollElement);
    }

function scheduleDocPreview(this: DocSearchUiHost, scrollElement: HTMLElement, item: HTMLElement, immediate = false, keepInFlight = false): void {
        const rootId = String(item.dataset.swDocKey || item.dataset.rootId || "");
        if (!BLOCK_ID_RE.test(rootId)) return;
        const generation = cancelDocPreview(scrollElement, keepInFlight);

        // 内存缓存命中：直接 0 延迟同步秒填，并异步复核内核 updated 时间戳防陈旧缓存
        const cached = docPreviewGetCache(rootId);
        const itemUpdated = typeof item.dataset?.updated === "string" ? item.dataset.updated.trim() : "";
        if (cached && (!itemUpdated || !cached.docUpdated || itemUpdated === cached.docUpdated)) {
            const pane = docPreviewPanes.get(scrollElement);
            if (pane?.isConnected) {
                const title = docPreviewItemTitle(item);
                docPreviewRenderContent.call(this, pane, rootId, title, cached.outlinePayload, cached.docPayload, false);
                docPreviewVerifyFreshness(this, scrollElement, pane, rootId, title, cached);
                return;
            }
        } else if (cached && itemUpdated && cached.docUpdated && itemUpdated !== cached.docUpdated) {
            docPreviewLRUCache.delete(rootId);
        }

        if (immediate) {
            const run = () => {
                if (!item.isConnected) return;
                const title = docPreviewItemTitle(item);
                void loadDocPreview.call(this, scrollElement, rootId, generation, title);
            };
            if (typeof queueMicrotask === "function") {
                queueMicrotask(run);
            } else {
                window.setTimeout(run, 0);
            }
            return;
        }

        docPreviewTimers.set(scrollElement, window.setTimeout(() => {
            docPreviewTimers.delete(scrollElement);
            if (!item.isConnected) return;
            const title = docPreviewItemTitle(item);
            void loadDocPreview.call(this, scrollElement, rootId, generation, title);
        }, DOC_PREVIEW_DEBOUNCE_MS));
    }

const docPreviewRenderSkeleton = function(this: DocSearchUiHost, pane: HTMLElement, title: string): void {
        const body = previewBodyOf(pane);
        body.textContent = "";
        resetDocPreviewFind.call(this, pane);
        if (title) {
            const documentTitle = document.createElement("h3");
            documentTitle.className = "sw__doc-preview-title";
            documentTitle.textContent = title;
            body.appendChild(documentTitle);
        }
        const status = document.createElement("div");
        status.className = "sw__doc-status sw__doc-status--loading";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        status.innerHTML = '<svg class="sw__spin" aria-hidden="true"><use xlink:href="#iconRefresh"></use></svg>';
        const copy = document.createElement("div");
        copy.className = "sw__doc-status-copy";
        const titleEl = document.createElement("strong");
        titleEl.className = "sw__doc-status-title";
        titleEl.textContent = this.i18n.docSearchPreviewLoading || "";
        const hintEl = document.createElement("span");
        hintEl.className = "sw__doc-status-hint";
        hintEl.textContent = this.i18n.docSearchPreviewStreaming;
        copy.append(titleEl, hintEl);
        status.appendChild(copy);
        const skeleton = document.createElement("div");
        skeleton.className = "sw__doc-status-skeleton";
        skeleton.setAttribute("aria-hidden", "true");
        ["is-wide", "is-medium", "is-short", "is-wide"].forEach((variant) => {
            const line = document.createElement("span");
            line.className = `sw__doc-status-skeleton-line ${variant}`;
            skeleton.appendChild(line);
        });
        status.appendChild(skeleton);
        body.appendChild(status);
    };

function closePreviewOwnerSwitcher(host: DocSearchUiHost, pane: HTMLElement): void {
        const hostAny = host as any;
        if (hostAny?.platformSwitcherDialog?.element?.contains(pane)) {
            hostAny.platformSwitcherDialog.destroy();
        } else {
            const closeBtn = pane.closest<HTMLElement>(".sw-platform-dialog")?.querySelector<HTMLElement>(".sw-platform-header__close");
            closeBtn?.click();
        }
    }

function openPreviewHierarchyTarget(
        this: DocSearchUiHost,
        pane: HTMLElement,
        targetId: string,
        targetTitle: string,
        shiftKey = false,
    ): void {
        if (!BLOCK_ID_RE.test(targetId)) return;
        closePreviewOwnerSwitcher(this, pane);
        if (typeof this.openHierarchyTargetDoc === "function") {
            void this.openHierarchyTargetDoc({id: targetId, title: targetTitle}, shiftKey ? {position: "right"} : {});
            return;
        }
        if (typeof openDocSearchResult === "function") {
            void openDocSearchResult.call(this, targetId, null, shiftKey ? "right" : undefined);
        }
    }

const docPreviewLastPenetrations = new WeakMap<HTMLElement, {id: string; title: string; at: number}>();

export function previewHierarchyDocInPane(
        this: DocSearchUiHost,
        scrollElement: HTMLElement,
        targetRootId: string,
        targetTitle: string,
    ): void {
        if (!BLOCK_ID_RE.test(targetRootId)) return;
        const pane = docPreviewPanes.get(scrollElement);
        if (!pane || !pane.isConnected) return;
        docPreviewLastPenetrations.set(pane, {id: targetRootId, title: targetTitle, at: Date.now()});
        docPreviewPinnedCurrent.set(scrollElement, {rootId: targetRootId, title: targetTitle});
        if (docPreviewPins.has(scrollElement)) {
            docPreviewPins.set(scrollElement, {rootId: targetRootId, title: targetTitle});
        }
        syncDocPreviewPin.call(this, scrollElement);
        const generation = cancelDocPreview(scrollElement, false);
        void loadDocPreview.call(this, scrollElement, targetRootId, generation, targetTitle);
    }

function renderPreviewHierarchyIntoBody(
        this: DocSearchUiHost,
        pane: HTMLElement,
        rootId: string,
        snapshot: HierarchySnapshot,
    ): void {
        if (!pane.isConnected || pane.dataset.rootId !== rootId) return;
        const body = previewBodyOf(pane);
        const scrollElement = docPreviewScrollElements.get(pane);
        body.querySelector(".sw__doc-preview-hierarchy")?.remove();
        body.querySelector(".sw__doc-preview-children")?.remove();

        const titleEl = body.querySelector<HTMLElement>(".sw__doc-preview-title");
        const navWrap = document.createElement("div");
        navWrap.className = "sw__doc-preview-hierarchy";
        navWrap.setAttribute("role", "navigation");
        navWrap.setAttribute("aria-label", this.i18n.hierarchyNavLabel);

        // 行 1：面包屑路径（笔记本 › 父文档 › 当前文档）
        const crumbsEl = document.createElement("div");
        crumbsEl.className = "sw__doc-preview-breadcrumbs";
        snapshot.breadcrumbs.forEach((crumb, idx) => {
            if (idx > 0) {
                const sep = document.createElement("span");
                sep.className = "sw__doc-preview-crumb-sep";
                sep.textContent = "›";
                sep.setAttribute("aria-hidden", "true");
                crumbsEl.appendChild(sep);
            }
            if (crumb.kind === "doc" && crumb.clickable && BLOCK_ID_RE.test(crumb.id)) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "sw__doc-preview-crumb sw__doc-preview-crumb--link";
                btn.dataset.docId = crumb.id;
                btn.textContent = crumb.title;
                btn.title = `${crumb.title}（${this.i18n.hierarchyClickPreviewTip || ""}）`;
                btn.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    if (ev.shiftKey) {
                        openPreviewHierarchyTarget.call(this, pane, crumb.id, crumb.title, true);
                        return;
                    }
                    if (scrollElement) {
                        previewHierarchyDocInPane.call(this, scrollElement, crumb.id, crumb.title);
                    }
                });
                btn.addEventListener("dblclick", (ev) => {
                    ev.stopPropagation();
                    openPreviewHierarchyTarget.call(this, pane, crumb.id, crumb.title, ev.shiftKey);
                });
                crumbsEl.appendChild(btn);
            } else {
                const span = document.createElement("span");
                span.className = `sw__doc-preview-crumb ${crumb.current ? "sw__doc-preview-crumb--current" : "sw__doc-preview-crumb--box"}`;
                span.textContent = crumb.title;
                span.title = crumb.title;
                crumbsEl.appendChild(span);
            }
        });
        navWrap.appendChild(crumbsEl);

        // 行 2：三键直达（↑ 父文档 | ‹ 上一篇 | 下一篇 ›）
        const barEl = document.createElement("div");
        barEl.className = "sw__doc-preview-nav-bar";
        const navDefs: Array<{key: "parent" | "prev" | "next"; label: string; target: {id: string; title: string} | null; emptyHint: string}> = [
            {
                key: "parent",
                label: `↑ ${this.i18n.hierarchyParent || ""}`,
                target: snapshot.parent,
                emptyHint: this.i18n.hierarchyAtRoot || "",
            },
            {
                key: "prev",
                label: `‹ ${this.i18n.hierarchyPrev || ""}`,
                target: snapshot.prevSibling,
                emptyHint: this.i18n.hierarchyAtFirst || "",
            },
            {
                key: "next",
                label: `${this.i18n.hierarchyNext || ""} ›`,
                target: snapshot.nextSibling,
                emptyHint: this.i18n.hierarchyAtLast || "",
            },
        ];
        navDefs.forEach(({key, label, target, emptyHint}) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "sw__doc-preview-nav-btn";
            btn.dataset.hnav = key;
            btn.textContent = label;
            if (!target) {
                btn.disabled = true;
                btn.title = emptyHint;
            } else {
                btn.dataset.docId = target.id;
                btn.title = `${target.title}（${this.i18n.hierarchyClickPreviewTip || ""}）`;
                btn.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    if (ev.shiftKey) {
                        openPreviewHierarchyTarget.call(this, pane, target.id, target.title, true);
                        return;
                    }
                    if (scrollElement) {
                        previewHierarchyDocInPane.call(this, scrollElement, target.id, target.title);
                    }
                });
                btn.addEventListener("dblclick", (ev) => {
                    ev.stopPropagation();
                    openPreviewHierarchyTarget.call(this, pane, target.id, target.title, ev.shiftKey);
                });
            }
            barEl.appendChild(btn);
        });
        navWrap.appendChild(barEl);

        if (titleEl && titleEl.nextSibling) {
            body.insertBefore(navWrap, titleEl.nextSibling);
        } else if (titleEl) {
            body.appendChild(navWrap);
        } else {
            body.prepend(navWrap);
        }

        // 下部子文档区块：紧贴文档大纲下方、元信息卡片上方；无子文档时自动收起不占空间
        if (snapshot.children.length > 0) {
            const childSection = document.createElement("section");
            childSection.className = "sw__doc-preview-section sw__doc-preview-children";
            const childHeading = document.createElement("h4");
            childHeading.className = "sw__doc-preview-section-title";
            childHeading.textContent = `${this.i18n.hierarchyChildren || ""} (${snapshot.children.length})`;
            const childList = document.createElement("ul");
            childList.className = "sw__doc-preview-children-list";

            let expanded = false;
            let renderGeneration = 0;
            let pendingBatchTimer: ReturnType<typeof setTimeout> | null = null;
            const appendChildRow = (child: any) => {
                const row = document.createElement("li");
                row.className = "sw__doc-preview-child-row";

                const mainBtn = document.createElement("button");
                mainBtn.type = "button";
                mainBtn.className = "sw__doc-preview-child-btn";
                mainBtn.dataset.docId = child.id;
                mainBtn.title = `${child.title}（${this.i18n.hierarchyClickPreviewTip || ""}）`;
                const titleSpan = document.createElement("span");
                titleSpan.className = "sw__doc-preview-child-title";
                titleSpan.textContent = child.title;
                mainBtn.appendChild(titleSpan);
                if (child.subFileCount > 0) {
                    const countSpan = document.createElement("span");
                    countSpan.className = "sw__doc-preview-child-count";
                    countSpan.textContent = String(child.subFileCount);
                    mainBtn.appendChild(countSpan);
                }
                mainBtn.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    if (ev.shiftKey) {
                        openPreviewHierarchyTarget.call(this, pane, child.id, child.title, true);
                        return;
                    }
                    if (scrollElement) {
                        previewHierarchyDocInPane.call(this, scrollElement, child.id, child.title);
                    }
                });
                mainBtn.addEventListener("dblclick", (ev) => {
                    ev.stopPropagation();
                    openPreviewHierarchyTarget.call(this, pane, child.id, child.title, ev.shiftKey);
                });

                const openIconBtn = document.createElement("button");
                openIconBtn.type = "button";
                openIconBtn.className = "sw__doc-preview-child-open";
                openIconBtn.textContent = "↗";
                openIconBtn.setAttribute("aria-label", `${this.i18n.hierarchyOpenBtn || ""} ${child.title}`);
                openIconBtn.title = this.i18n.hierarchyOpenChildTip || "";
                openIconBtn.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    openPreviewHierarchyTarget.call(this, pane, child.id, child.title, ev.shiftKey);
                });

                row.append(mainBtn, openIconBtn);
                childList.appendChild(row);
            };
            const renderChildItems = () => {
                const generation = ++renderGeneration;
                if (pendingBatchTimer !== null) {
                    clearTimeout(pendingBatchTimer);
                    pendingBatchTimer = null;
                }
                childList.textContent = "";
                let rendered = 0;
                const appendNextBatch = (syncFirst = false) => {
                    if (generation !== renderGeneration) return;
                    if (!syncFirst && !childList.isConnected) return;
                    const batch = planHierarchyChildrenRender(snapshot.children, {
                        expanded,
                        previewLimit: DEFAULT_CHILDREN_PREVIEW_LIMIT,
                        batchSize: DEFAULT_CHILDREN_RENDER_BATCH,
                        rendered,
                    });
                    batch.items.forEach(appendChildRow);
                    rendered = batch.next;
                    childList.dataset.renderTotal = String(batch.total);
                    childList.dataset.renderDone = String(!batch.hasMore);
                    if (batch.hasMore) {
                        childList.dataset.renderPending = "1";
                        pendingBatchTimer = setTimeout(() => {
                            pendingBatchTimer = null;
                            appendNextBatch();
                        }, 0);
                    } else {
                        delete childList.dataset.renderPending;
                    }
                };
                appendNextBatch(true);
            };
            renderChildItems();
            childSection.append(childHeading, childList);

            if (snapshot.children.length > DEFAULT_CHILDREN_PREVIEW_LIMIT) {
                const toggleBtn = document.createElement("button");
                toggleBtn.type = "button";
                toggleBtn.className = "sw__doc-preview-children-more";
                const updateToggleText = () => {
                    toggleBtn.textContent = expanded
                        ? (this.i18n.hierarchyCollapseChildren || "")
                        : (this.i18n.hierarchyExpandChildren || "").replace("{x}", String(snapshot.children.length));
                };
                updateToggleText();
                toggleBtn.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    expanded = !expanded;
                    renderChildItems();
                    updateToggleText();
                });
                childSection.appendChild(toggleBtn);
            }

            const metaEl = body.querySelector<HTMLElement>(".sw__doc-preview-meta");
            if (metaEl) {
                body.insertBefore(childSection, metaEl);
            } else {
                body.appendChild(childSection);
            }
        }
    }

function hydratePreviewHierarchy(
        this: DocSearchUiHost,
        pane: HTMLElement,
        rootId: string,
        title: string,
        docPayload: any,
    ): void {
        if (!BLOCK_ID_RE.test(rootId) || typeof this.loadDocHierarchyContext !== "function") return;
        const cached = docPreviewHierarchyCache.get(rootId);
        if (cached && Date.now() - cached.ts < DOC_PREVIEW_HIERARCHY_TTL_MS) {
            renderPreviewHierarchyIntoBody.call(this, pane, rootId, cached.snapshot);
            return;
        }
        const prevCtrl = docPreviewHierarchyControllers.get(pane);
        if (prevCtrl) {
            try { prevCtrl.abort(); } catch { /* ignore */ }
        }
        const controller = typeof AbortController === "function" ? new AbortController() : null;
        if (controller) docPreviewHierarchyControllers.set(pane, controller);
        const notebookId = typeof docPayload?.data?.box === "string" ? docPayload.data.box.trim() : "";
        const docPath = typeof docPayload?.data?.path === "string" ? docPayload.data.path.trim() : "";
        void this.loadDocHierarchyContext({
            rootId,
            title,
            ...(notebookId ? {notebookId} : {}),
            ...(docPath ? {path: docPath} : {}),
            signal: controller?.signal,
        }).then((snapshot) => {
            if (!snapshot || !snapshot.valid) return;
            docPreviewHierarchyCache.set(rootId, {snapshot, ts: Date.now()});
            if (docPreviewHierarchyCache.size > DOC_PREVIEW_CACHE_MAX) {
                const oldest = docPreviewHierarchyCache.keys().next().value;
                if (oldest) docPreviewHierarchyCache.delete(oldest);
            }
            if (!pane.isConnected || pane.dataset.rootId !== rootId) return;
            renderPreviewHierarchyIntoBody.call(this, pane, rootId, snapshot);
        }).catch((): undefined => undefined).finally(() => {
            if (docPreviewHierarchyControllers.get(pane) === controller) {
                docPreviewHierarchyControllers.delete(pane);
            }
        });
    }

const docPreviewRenderContent = function(this: DocSearchUiHost, pane: HTMLElement, rootId: string, title: string, outlinePayload: any, docPayload: any, failed: boolean): void {
        pane.dataset.rootId = rootId;
        const ownerScroll = docPreviewScrollElements.get(pane);
        if (ownerScroll) syncDocPreviewPin.call(this, ownerScroll);
        setDocPreviewStatus(pane, failed ? "error" : "ready", failed
            ? this.i18n.docSearchPreviewFailed : this.i18n.docSearchPreviewStatusReady);
        const outline = Array.isArray(outlinePayload?.data) ? outlinePayload.data : [];
        const rows = extractDocPreviewBlocks(docPayload?.data?.content);
        const snapshot = buildDocPreviewSnapshot(outline, rows);
        const body = previewBodyOf(pane);
        body.textContent = "";
        const documentTitle = document.createElement("h3");
        documentTitle.className = "sw__doc-preview-title";
        documentTitle.textContent = title || this.i18n.docSearchPreview;
        body.appendChild(documentTitle);

        if (snapshot.empty) {
            const emptyCard = document.createElement("div");
            emptyCard.className = "sw__doc-preview-empty-card";
            emptyCard.innerHTML = `<div class="sw__doc-preview-empty-text">${failed ? this.i18n.docSearchPreviewFailed : (this.i18n.docSearchPreviewNoContent || "")}</div>`
                + `<div class="sw__doc-preview-empty-sub">${this.i18n.docSearchPreviewEmptyHint}</div>`;
            body.appendChild(emptyCard);
        } else if (snapshot.items.length > 0) {
            const section = document.createElement("section");
            section.className = "sw__doc-preview-section";
            const label = document.createElement("h4");
            label.className = "sw__doc-preview-section-title";
            label.textContent = this.i18n.docSearchPreviewContent;
            section.appendChild(label);
            snapshot.items.forEach((item: {kind: string; text: string; checked?: boolean}) => {
                if (item.kind === "list" || item.kind === "task") {
                    let list = section.lastElementChild;
                    if (!list?.classList.contains("sw__doc-preview-content-list")) {
                        list = document.createElement("ul");
                        list.className = "sw__doc-preview-content-list";
                        section.appendChild(list);
                    }
                    const line = document.createElement("li");
                    if (item.kind === "task") {
                        line.className = "sw__doc-preview-task";
                        const checkbox = document.createElement("input");
                        checkbox.type = "checkbox";
                        checkbox.disabled = true;
                        checkbox.checked = item.checked === true;
                        checkbox.setAttribute("aria-label", item.text);
                        const copy = document.createElement("span");
                        copy.textContent = item.text;
                        if (checkbox.checked) copy.className = "sw__doc-preview-task--done";
                        line.append(checkbox, copy);
                    } else {
                        line.textContent = item.text;
                    }
                    list.appendChild(line);
                    return;
                }
                const tag = item.kind === "heading" ? "h5" : item.kind === "quote" ? "blockquote"
                    : item.kind === "code" ? "pre" : "p";
                const block = document.createElement(tag);
                block.className = `sw__doc-preview-block sw__doc-preview-block--${item.kind}`;
                if (item.kind === "paragraph") block.classList.add("sw__doc-preview-excerpt");
                block.textContent = item.text;
                section.appendChild(block);
            });
            body.appendChild(section);
        }
        const cleanOutlineText = (buildDocPreviewSnapshot as unknown as {stripInlineMarkup?: typeof stripSiYuanInlineMarkup}).stripInlineMarkup
            ?? ((raw: unknown) => stripSiYuanInlineMarkup(raw));
        const outlineIdsByKey = new Map<string, string[]>();
        const collectOutlineIds = (nodes: any[], depth = 0): void => {
            if (!Array.isArray(nodes)) return;
            for (const node of nodes) {
                if (!node || typeof node !== "object") continue;
                const rawName = cleanOutlineText(node.name || node.content || "");
                const nodeId = typeof node.id === "string" ? node.id.trim() : "";
                const isSyntheticDocRoot = nodeId === rootId;
                if (rawName && BLOCK_ID_RE.test(nodeId) && !isSyntheticDocRoot) {
                    let level = Number.isFinite(node.depth) ? Math.trunc(node.depth) + 1 : 0;
                    if (level < 1 || level > 6) {
                        const shape = String(node.nodeType || node.type || node.subType || "").toLowerCase();
                        level = /^h[1-6]$/.test(shape) ? Number(shape[1]) : Math.min(6, Math.max(1, depth + 1));
                    }
                    const key = `${level}:${rawName}`;
                    const queue = outlineIdsByKey.get(key) || [];
                    queue.push(nodeId);
                    outlineIdsByKey.set(key, queue);
                }
                collectOutlineIds(node.blocks || node.children, depth + 1);
            }
        };
        collectOutlineIds(outline);
        const headings = snapshot.outline.filter((entry: {name: string; blockId?: string}, index: number) =>
            entry.blockId ? entry.blockId !== rootId : (index !== 0 || entry.name !== title || snapshot.outline.length === 1));
        if (headings.length > 0) {
            const section = document.createElement("section");
            section.className = "sw__doc-preview-section";
            const label = document.createElement("h4");
            label.className = "sw__doc-preview-section-title";
            label.textContent = this.i18n.docSearchPreviewOutline;
            const list = document.createElement("ul");
            list.className = "sw__doc-preview-outline";
            headings.forEach((entry: {name: string; level: number; blockId?: string}) => {
                const line = document.createElement("li");
                line.className = "sw__doc-preview-heading";
                line.style.paddingLeft = `${(entry.level - 1) * 10}px`;
                const entryBlockId = typeof entry.blockId === "string" && BLOCK_ID_RE.test(entry.blockId) && entry.blockId !== rootId ? entry.blockId : "";
                const queue = outlineIdsByKey.get(`${entry.level}:${entry.name}`);
                const headingId = entryBlockId || (queue && queue.length > 0 ? (queue.shift() || "") : "");
                if (headingId) {
                    const jumpBtn = document.createElement("button");
                    jumpBtn.type = "button";
                    jumpBtn.className = "sw__doc-preview-heading-btn";
                    jumpBtn.dataset.blockId = headingId;
                    jumpBtn.textContent = entry.name;
                    jumpBtn.title = `${entry.name}`;
                    jumpBtn.addEventListener("click", () => {
                        const hostAny = this as any;
                        if (hostAny?.platformSwitcherDialog?.element?.contains(pane)) {
                            hostAny.platformSwitcherDialog.destroy();
                        } else {
                            const closeBtn = pane.closest<HTMLElement>(".sw-platform-dialog")?.querySelector<HTMLElement>(".sw-platform-header__close");
                            closeBtn?.click();
                        }
                        if (typeof openDocSearchResult === "function") {
                            void openDocSearchResult.call(this, rootId, headingId);
                        }
                    });
                    line.appendChild(jumpBtn);
                } else {
                    line.textContent = entry.name;
                }
                list.appendChild(line);
            });
            section.append(label, list);
            body.appendChild(section);
        }
        // 底部元信息与快捷操作：充实短文档下部空间，保持克制排版
        const metaSection = document.createElement("section");
        metaSection.className = "sw__doc-preview-section sw__doc-preview-meta";
        const metaTitle = document.createElement("h4");
        metaTitle.className = "sw__doc-preview-section-title";
        metaTitle.textContent = this.i18n.docSearchPreviewMetaTitle;
        const metaGrid = document.createElement("div");
        metaGrid.className = "sw__doc-preview-meta-grid";
        const wordCount = (docPayload?.data?.content || "").replace(/<[^>]+>/g, "").trim().length;
        const blockCount = rows.length;
        metaGrid.innerHTML = `<span class="sw__doc-preview-meta-pill">${(this.i18n.docSearchPreviewWordCount || "").replace("{n}", String(wordCount))}</span>`
            + `<span class="sw__doc-preview-meta-pill">${(this.i18n.docSearchPreviewBlockCount || "").replace("{n}", String(blockCount))}</span>`;

        const actionsDiv = document.createElement("div");
        actionsDiv.className = "sw__doc-preview-actions";
        const copyToClip = (text: string, msg: string): void => {
            if (text && typeof navigator !== "undefined" && navigator.clipboard) {
                navigator.clipboard.writeText(text).then((): void => {
                    showMessage(msg);
                }).catch((err): void => {
                    logger.warn("clipboard write fail", err);
                    if (copyTextViaExecCommand(text)) {
                        showMessage(msg);
                        return;
                    }
                    showMessage(resolveClipboardFailureMessage(classifyClipboardError(err, true), this.i18n), 3000, "error");
                });
            } else {
                if (copyTextViaExecCommand(text)) {
                    showMessage(msg);
                    return;
                }
                showMessage(resolveClipboardFailureMessage("unsupported", this.i18n), 3000, "error");
            }
        };
        const currentRootId = pane.dataset.rootId || rootId || "";
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "sw__doc-preview-act-btn";
        copyBtn.textContent = this.i18n.docSearchCopyBlockRef;
        copyBtn.addEventListener("click", (): void => copyToClip(`((${currentRootId} "${escapeBlockRefAnchor(title) || currentRootId}"))`, this.i18n.docSearchCopyBlockRefDone));
        const copyLinkBtn = document.createElement("button");
        copyLinkBtn.type = "button";
        copyLinkBtn.className = "sw__doc-preview-act-btn";
        copyLinkBtn.textContent = this.i18n.docSearchCopyLink;
        copyLinkBtn.addEventListener("click", (): void => copyToClip(`siyuan://blocks/${currentRootId}`, this.i18n.docSearchCopyLinkDone));
        actionsDiv.append(copyBtn, copyLinkBtn);
        metaSection.append(metaTitle, metaGrid, actionsDiv);
        body.appendChild(metaSection);
        // 方案 A+：预览窗层级脉络条与子文档区块（异步无阻塞挂载，受 pane.dataset.rootId 代际守卫）
        if (typeof this.loadDocHierarchyContext === "function" && typeof hydratePreviewHierarchy === "function") {
            hydratePreviewHierarchy.call(this, pane, rootId, title, docPayload);
        }
        // 内容渲染完成：若查找条展开且带查询，对新内容重跑（T-6950 目标切换约定）
        resetDocPreviewFind.call(this, pane, true);
    };

async function loadDocPreview(this: DocSearchUiHost, scrollElement: HTMLElement, rootId: string, generation: number, title: string): Promise<void> {
        const pane = docPreviewPanes.get(scrollElement);
        if (!pane || !pane.isConnected) return;
        const queryEpoch = docPreviewQueryEpochs.get(scrollElement) || 0;

        // 1. 优先命中 LRU 内存缓存：0 延迟秒填，同时异步校验内核 updated 时间戳防陈旧缓存
        const cached = docPreviewGetCache(rootId);
        if (cached) {
            docPreviewRenderContent.call(this, pane, rootId, title, cached.outlinePayload, cached.docPayload, false);
            docPreviewVerifyFreshness(this, scrollElement, pane, rootId, title, cached);
            return;
        }

        // 2. 未命中缓存：骨架屏 + 提示过渡
        setDocPreviewStatus(pane, "loading", this.i18n.docSearchPreviewStatusLoading);
        docPreviewRenderSkeleton.call(this, pane, title);

        // 3. 两个白名单端点并行取数；fetchKernelJson 自带超时与非 2xx → null。
        // T-7165：携带取消 signal——换目标/收起/关闭窗格时 abort 在途请求。
        const controller = typeof AbortController === "function" ? new AbortController() : null;
        if (controller) docPreviewControllers.set(scrollElement, controller);
        let outlinePayload: any = null;
        let docPayload: any = null;
        try {
            [outlinePayload, docPayload] = await Promise.all([
                // 审查轮 P-D 实证：preview:false 恒返回空，true 才携带嵌套大纲树
                this.fetchKernelJson("/api/outline/getDocOutline", {id: rootId, preview: true}, {signal: controller?.signal}),
                this.fetchKernelJson("/api/filetree/getDoc", {id: rootId, mode: 0, size: 12}, {signal: controller?.signal}),
            ].map((request: Promise<any>): Promise<any> => request.catch((): null => null)));
        } finally {
            if (docPreviewControllers.get(scrollElement) === controller) docPreviewControllers.delete(scrollElement);
        }
        if (!pane.isConnected) return;
        // LQ1：换词后旧查询的在途预览直接作废（同查询的冗余取消仍照常收货）。
        if ((docPreviewQueryEpochs.get(scrollElement) || 0) !== queryEpoch) return;
        // 代际守卫精确化（用户实测"预览永远卡在加载中"根因）：
        // 列表异步富化（笔记本名回源/updatedMap 等）重跑 renderList 时会无条件
        // cancelDocPreview 抬升代际，却不附带新的预览调度——成功回包被此处旧校验
        // 整批丢弃，骨架屏永久滞留。真正该丢弃的只有"已被其他文档的预览请求取代"
        // 一种情形（新目标自己的 load 会渲染）；同目标的冗余取消照常收货并重新对齐代际。
        const wantedItem = docPreviewLastItems.get(scrollElement);
        const wantedRootId = docPreviewPinnedCurrent.get(scrollElement)?.rootId
            || (wantedItem ? String(wantedItem.dataset?.swDocKey || wantedItem.dataset?.rootId || "") : "");
        if (wantedRootId && wantedRootId !== rootId) return;
        docPreviewGenerations.set(scrollElement, generation);

        const failed = !outlinePayload || outlinePayload.code !== 0 || !Array.isArray(outlinePayload.data)
            || !docPayload || docPayload.code !== 0 || typeof docPayload.data?.content !== "string";
        if (!failed) {
            const docUpdated = docPreviewExtractUpdated(docPayload, wantedItem);
            docPreviewSetCache(rootId, {
                outlinePayload,
                docPayload,
                timestamp: Date.now(),
                ...(docUpdated ? {docUpdated} : {}),
            });
        }
        docPreviewRenderContent.call(this, pane, rootId, title, outlinePayload, docPayload, failed);
    }

export async function openDocSearchResult(this: DocSearchUiHost, rootId: string, hitId: string | null, position?: "right",
        options?: {preview?: boolean; newTab?: boolean}): Promise<boolean> {
        const safeHitId = typeof hitId === "string" && BLOCK_ID_RE.test(hitId) && hitId !== rootId ? hitId : null;
        const isElementVisible = (node: HTMLElement | null): boolean => {
            if (!node) return false;
            return !node.closest(".fn__none, [hidden]");
        };
        const matchesTargetProtyle = (protyleRoot: HTMLElement, expectedRootId: string): boolean => {
            if (!expectedRootId) return true;
            const titleEl = protyleRoot.querySelector<HTMLElement>(".protyle-title[data-node-id]");
            if (titleEl) return titleEl.getAttribute("data-node-id") === expectedRootId;
            const bgEl = protyleRoot.querySelector<HTMLElement>(".protyle-background[data-node-id]");
            if (bgEl) return bgEl.getAttribute("data-node-id") === expectedRootId;
            const wysiwygEl = protyleRoot.querySelector<HTMLElement>(".protyle-wysiwyg[data-node-id]");
            if (wysiwygEl) return wysiwygEl.getAttribute("data-node-id") === expectedRootId;
            return true;
        };
        const scrollBlockIntoViewIfPresent = (blockId: string | null): boolean => {
            if (!blockId || typeof document === "undefined") return false;
            const scopedCandidates = Array.from(
                document.querySelectorAll<HTMLElement>(`.protyle:not(.fn__none) .protyle-wysiwyg:not(.fn__none) [data-node-id="${blockId}"]`),
            );
            const candidates = scopedCandidates.length > 0
                ? scopedCandidates
                : Array.from(document.querySelectorAll<HTMLElement>(`.protyle-wysiwyg:not(.fn__none) [data-node-id="${blockId}"]`));
            const el = candidates.find((candidate) => {
                if (!isElementVisible(candidate)) return false;
                if (candidate.closest(".sy__backlink, .backlinkMList, .search__preview")) return false;
                const protyleRoot = candidate.closest<HTMLElement>(".protyle");
                if (protyleRoot && !matchesTargetProtyle(protyleRoot, rootId)) return false;
                return true;
            });
            if (el && typeof el.scrollIntoView === "function") {
                el.scrollIntoView({block: "center"});
                return true;
            }
            return false;
        };
        const focusBlockOnMobile = async (targetRoot: string, blockId: string | null): Promise<void> => {
            if (!blockId) return;
            // 先尝试 DOM 精准滚动，未挂载时回退 openTab({ doc: { id: blockId, action: ["cb-get-scroll"] } }) 并短重试 DOM 定位
            if (scrollBlockIntoViewIfPresent(blockId)) return;
            if (typeof openTab === "function") {
                try {
                    await openTab({app: this.app, doc: {id: blockId, action: ["cb-get-scroll"]}});
                } catch (_) {
                    // 移动端部分版本忽略 openTab，继续尝试 DOM 定位
                }
            }
            if (scrollBlockIntoViewIfPresent(blockId)) return;
            if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
                for (let attempt = 0; attempt < 5; attempt++) {
                    await new Promise<void>((resolve) => window.setTimeout(resolve, 60));
                    if (scrollBlockIntoViewIfPresent(blockId)) break;
                }
            }
            void targetRoot;
        };
        // T-6830 打开策略：开启复用且该文档已打开时，聚焦既有页签而非新开（防重复页签）。
        // 若带有命中块 ID（如预览大纲标题跳转），在聚焦既有页签后以 removeCurrentTab 原位跳转到目标块，不新增重复页签。
        // T-6816：preview 选项时跳过复用（用户明确要一个预览页签）；position 指定分栏打开时走分栏。
        if (!position && !(options?.preview) && !(options?.newTab) && this.reuseOpenTabsEnabled() && this.activateTabForReuse(rootId)) {
            if (safeHitId) {
                if (this.isMobile) {
                    await focusBlockOnMobile(rootId, safeHitId);
                } else {
                    await openDocumentOnDesktop({
                        rootId,
                        hitId: safeHitId,
                        app: this.app,
                        openTab,
                        logger,
                        removeCurrentTab: true,
                    });
                    scrollBlockIntoViewIfPresent(safeHitId);
                }
            }
            return true;
        }
        if (this.isMobile) {
            // MobileTabs only accepts a root document ID. Resolve rootID when the search
            // hit identifier is a heading/block/task/bookmark block ID.
            let targetRoot = rootId;
            if (BLOCK_ID_RE.test(rootId) && typeof this.fetchKernelJson === "function") {
                try {
                    const rowJson = await this.fetchKernelJson("/api/query/sql", {
                        stmt: `SELECT root_id FROM blocks WHERE id='${rootId.replace(/'/g, "''")}' LIMIT 1`,
                    });
                    const resolvedRoot = (rowJson?.data || [])[0]?.root_id;
                    if (typeof resolvedRoot === "string" && resolvedRoot) {
                        targetRoot = resolvedRoot;
                    }
                } catch (_) {}
            }
            const mobileHitId = safeHitId || (targetRoot !== rootId && BLOCK_ID_RE.test(rootId) ? rootId : null);
            const mobileOpened = await this.mobileOpenDoc(targetRoot);
            if (mobileOpened && mobileHitId) {
                // 定位命中块属于锦上添花：失败不能把「已打开」误报成失败，否则会保留旧浮层。
                try {
                    await focusBlockOnMobile(targetRoot, mobileHitId);
                } catch (_) {}
            }
            return mobileOpened;
        }
        const opened = await openDocumentOnDesktop({
            rootId,
            hitId: safeHitId,
            app: this.app,
            openTab,
            logger,
            ...(position ? {position} : {}),
            ...(options?.preview ? {mode: "preview" as const} : {}),
        });
        if (!opened) showMessage(this.i18n.openDocFailed);
        return opened;
    }
