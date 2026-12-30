// 小驴雷切 —— 文档搜索 UI 链路（R5b 自 index.ts 原样搬移，D-383）
// 搜索方法群以 this 参数模式运行：调用方式 renderDocResults.call(host, ...)。
// host 契约见 DocSearchUiHost；群内互调在本模块内直接 .call(this)，
// 状态对象（sessions/filters/...）由 host.docSearchState 持有（R5a，D-381）。
import { isImeComposing } from "./libs/core/lv-ime";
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
import type {DocSearchState} from "./doc-search-state";
import type {HierarchySnapshot} from "./runtime/hierarchy-nav-host";
import type {IDocSearchFilters, IDocSearchResult, IPenetrationSearchPlan, ISearchSession, DocSearchRenderState, IOverlayClose} from "./runtime/plugin-types";
import {mountDocPreviewPane, cancelDocPreview, syncDocPreviewQuery, openDocSearchResult, docPreviewPanes, docPreviewPins, docPreviewPinnedCurrent, docPreviewLastItems, docPreviewQueryKeys, docPreviewQueryEpochs} from "./doc-search-preview-pane";
export {clearDocPreviewHierarchyCache, docPreviewClearCache, isDocPreviewPinned, isDocPreviewRailUserExpanded, mountDocPreviewPane, previewTabOrDoc, cancelDocPreview, syncDocPreviewQuery, previewHierarchyDocInPane, openDocSearchResult} from "./doc-search-preview-pane";

type Tab = ReturnType<typeof getAllTabs>[number];

// strictBindCallApply is off: .call(this) erases return types, so callers that rely on
// inference get explicit annotations (result payloads / nullable DOM lookups).
type DocSearchPathProbe = Awaited<ReturnType<typeof normalizePathFilterProbeOutcome>>;

const docSearchSurfaceRequestIds = new WeakMap<HTMLElement, number>();
let nextDocSearchSurfaceRequestId = 0;

// OPT-09：文档结果渲染代数（按 scrollElement 计）。加密本徽标是异步补写的，
// 等待内核期间结果区可能已被下一次渲染整体重建；旧一代的回包只能落在旧 DOM 上，
// 若不加守卫就会给新一代同名 docKey 的条目错挂「🔒加密本」。
const docResultsRenderGenerations = new WeakMap<HTMLElement, number>();
const pathFilterControllers = new WeakMap<HTMLElement, AbortController>();

// ==================== 3.9 加密本来源标记 ====================
// 只读标记，不改变任何检索/打开路径：命中加密本（含已解锁）的结果追加
// 「🔒加密本」来源徽标；锁定的加密本不会出现在全库结果里，改由笔记本筛选菜单
// 明确提示。统一判断交给 lv-encrypted-notebook 契约 A，3.8 无标记时 fail-open。
const ENCRYPTED_NOTEBOOK_BADGE = "🔒加密本";
const docSearchNotebookGates = new WeakMap<DocSearchUiHost, EncryptedNotebookGate>();

function docSearchNotebookGate(host: DocSearchUiHost): EncryptedNotebookGate {
    let gate = docSearchNotebookGates.get(host);
    if (gate) return gate;
    const lookup = createBlockNotebookLookup(async (stmt) => {
        const outcome = await host.requestKernelJsonOutcome("/api/query/sql", {stmt}, {dedupe: true});
        if (!outcome.ok) throw new Error(outcome.error?.kind || "query_failed");
        const value = outcome.value as {code?: number; data?: Array<{id?: string; box?: string}>} | undefined;
        if (value && typeof value.code === "number" && value.code !== 0) throw new Error("query_failed");
        return Array.isArray(value?.data) ? value.data : [];
    });
    gate = createEncryptedNotebookGate({
        // 3.9 加密本：lsNotebooks 已纳入宿主 KERNEL_ENDPOINTS，走统一传输（5s 超时/去重/单次重试）。
        listNotebooks: async () => {
            const outcome = await host.requestKernelJsonOutcome("/api/notebook/lsNotebooks", {}, {dedupe: true});
            if (!outcome.ok) throw new Error(outcome.error?.kind || "notebooks_failed");
            const value = outcome.value as {code?: number; data?: {notebooks?: unknown[]}} | undefined;
            if (value && typeof value.code === "number" && value.code !== 0) throw new Error("notebooks_failed");
            const notebooks = value?.data?.notebooks;
            if (!Array.isArray(notebooks)) throw new Error("notebooks_invalid_response");
            return notebooks as NotebookAccessLike[];
        },
        blockNotebooks: (blockIDs) => lookup.lookup(blockIDs),
    });
    docSearchNotebookGates.set(host, gate);
    return gate;
}

/** 菜单标注不阻塞首个筛选菜单：最多等待 300ms，超时则用已缓存结果，后台继续预热。 */
function settleWithin<T>(promise: Promise<T>, ms = 300): Promise<T | null> {
    return new Promise((resolve) => {
        let settled = false;
        const timer = window.setTimeout(() => {
            if (settled) return;
            settled = true;
            resolve(null);
        }, ms);
        promise.then(
            (value) => { if (settled) return; settled = true; window.clearTimeout(timer); resolve(value); },
            () => { if (settled) return; settled = true; window.clearTimeout(timer); resolve(null); },
        );
    });
}

async function markEncryptedNotebookSources(host: DocSearchUiHost, grid: HTMLElement, docs: IDocSearchResult[], scrollElement?: HTMLElement, generation?: number): Promise<void> {
    if (typeof (host as {requestKernelJsonOutcome?: unknown}).requestKernelJsonOutcome !== "function") return;
    const isCurrentRender = () => {
        if (scrollElement === undefined || generation === undefined) return true;
        return docResultsRenderGenerations.get(scrollElement) === generation;
    };
    const notebookIDs = new Set<string>();
    const blockIDs = new Set<string>();
    const docNotebook = new Map<string, string>();
    const docBlock = new Map<string, string>();
    for (const doc of docs) {
        const key = resolveDocSearchResultId(doc);
        if (!key) continue;
        const notebookID = String(doc.notebookId || (doc as {box?: string}).box || "").trim();
        if (notebookID) {
            notebookIDs.add(notebookID);
            docNotebook.set(key, notebookID);
            continue;
        }
        const blockID = String(doc.blockId || doc.id || "").trim();
        if (BLOCK_ID_RE.test(blockID)) {
            blockIDs.add(blockID);
            docBlock.set(key, blockID);
        }
    }
    if (notebookIDs.size === 0 && blockIDs.size === 0) return;
    const gate = docSearchNotebookGate(host);
    const [notebookVerdict, blockVerdict] = await Promise.all([
        notebookIDs.size > 0 ? gate.checkNotebooks([...notebookIDs]) : Promise.resolve(null),
        blockIDs.size > 0 ? gate.checkBlocks([...blockIDs]) : Promise.resolve(null),
    ]);
    if (!grid.isConnected) return;
    // OPT-09：代数守卫——等待内核期间结果区已被重建时，旧一代回包整体丢弃。
    if (!isCurrentRender()) return;
    const encryptedNotebooks = new Set(notebookVerdict?.notebookIDs || []);
    const encryptedBlocks = new Set(blockVerdict?.blockedBlockIDs || []);
    grid.querySelectorAll<HTMLElement>(".sw__doc-item").forEach((item) => {
        if (item.dataset.swEncryptedSource === "1") return;
        const key = item.dataset.swDocKey || "";
        const notebookID = docNotebook.get(key) || "";
        const blockID = docBlock.get(key) || "";
        if (!(notebookID && encryptedNotebooks.has(notebookID)) && !(blockID && encryptedBlocks.has(blockID))) return;
        item.dataset.swEncryptedSource = "1";
        const sourceElement = item.querySelector<HTMLElement>(".sw__doc-source");
        if (sourceElement && !String(sourceElement.textContent || "").includes(ENCRYPTED_NOTEBOOK_BADGE)) {
            sourceElement.textContent = `${sourceElement.textContent || ""}${sourceElement.textContent ? " · " : ""}${ENCRYPTED_NOTEBOOK_BADGE}`;
        }
        if (item.title && !item.title.includes(ENCRYPTED_NOTEBOOK_BADGE)) {
            item.title = `${item.title} · ${ENCRYPTED_NOTEBOOK_BADGE}`;
            item.setAttribute("aria-label", item.title);
        }
    });
}

function docSearchRequestScope(scrollElement: HTMLElement): string {
    let id = docSearchSurfaceRequestIds.get(scrollElement);
    if (!id) {
        id = ++nextDocSearchSurfaceRequestId;
        docSearchSurfaceRequestIds.set(scrollElement, id);
    }
    return `doc-search:${id}`;
}

export interface DocSearchUiHost {
    docSearchState: DocSearchState;
    i18n: Record<string, string>;
    app: import("siyuan").App;
    isMobile: boolean;
    fetchKernelJson(url: string, body: Record<string, unknown>, options?: {signal?: AbortSignal}): Promise<any | null>;
    loadNotebooks(): Promise<Array<{id: string, name: string}>>;
    loadNotebooksDetailed?: () => Promise<{notebooks: Array<{id: string, name: string}>; failed: boolean}>;
    escapeAttr(text: string): string;
    applySearch(scrollElement: HTMLElement, searchInput: HTMLInputElement, onClose: IOverlayClose): void;
    filterCards(scrollElement: HTMLElement, keyword: string, contentRoots: Set<string>, filters: IDocSearchFilters): number;
    isSemanticSearchAvailable(): boolean;
    getMobileTabs(): Tab[];
    getActiveTab?: () => Tab | undefined;
    rootIdOf(tab: Tab): string | null;
    titleOf?: (tab: Tab) => string;
    mobileOpenDoc(rootId: string): Promise<boolean>;
    lastPickedByQuery: Map<string, string>;
    /** T-6827 保存的搜索 */
    getSavedSearches(): Array<{id: string; name: string; query: string; notebook?: string}>;
    saveCurrentSearch(query: string, filters: IDocSearchFilters): void;
    /** T-6952 编辑保存的搜索：保 ID 归一更新，失败（不存在/空查询）返回 false */
    updateSavedSearch(id: string, patch: {name?: string; query?: string; notebook?: string}): boolean;
    updateSettings(patch: Record<string, unknown>): void;
    applySavedSearch(scrollElement: HTMLElement, saved: {id: string; query: string; notebook?: string}, onClose: IOverlayClose): void;
    /** T-6830 打开策略：复用已开页签 */
    reuseOpenTabsEnabled(): boolean;
    activateTabForReuse(rootId: string, onClose?: IOverlayClose): boolean;
    openActionPaletteForDoc?(doc: IDocSearchResult, item?: HTMLElement): void;
    loadDocHierarchyContext?: (options?: {rootId?: string; notebookId?: string; path?: string; title?: string; signal?: AbortSignal}) => Promise<HierarchySnapshot | null>;
    openHierarchyTargetDoc?: (target: {id: string; title?: string}, options?: {position?: "right" | "bottom"; replaceCurrent?: boolean; closeOverlay?: () => void}) => Promise<boolean>;
    /** Shared kernel transport; extracted UI must not create a second request policy. */
    requestKernelJsonOutcome(url: string, body: Record<string, unknown>, options?: {signal?: AbortSignal; latestKey?: string; dedupe?: boolean}): Promise<{ok: boolean; value?: unknown; error?: {kind: string}}>;
}

async function boundedSearchRequest(this: DocSearchUiHost, endpoint: string, body: Record<string, unknown>, signal: AbortSignal | undefined, latestKey: string) {
    const result = await this.requestKernelJsonOutcome(endpoint, body, {signal, latestKey: latestKey || undefined});
    if (!result.ok) {
        const error = new Error(result.error?.kind || "search unavailable");
        if (result.error?.kind === "aborted") error.name = "AbortError";
        throw error;
    }
    return {ok: true, json: async () => result.value};
}

export async function loadDocSearchPathChildren(this: DocSearchUiHost, notebook: string, path: string, generation: number, scrollElement: HTMLElement) {
        const input = {notebook, path, limit: MAX_PATH_ITEMS};
        const request = buildPathFilterListRequest(input);
        const cancelled = () => normalizePathFilterProbeOutcome({kind: "cancelled"}, input);
        if (!request) return normalizePathFilterProbeOutcome({kind: "response", payload: null}, input);
        // T-7043：代际按 scrollElement（surface/session）比对——全局单值会让桌面/
        // 侧栏/移动互相对方的在途路径请求作废
        if (generation !== this.docSearchState.pathGenerations.get(scrollElement)) return cancelled();
        let payload: unknown = null;
        // T-7191：路径筛选请求可被底层取消（换路径/关面板时 abort 旧请求）。
        const controller = typeof AbortController === "function" ? new AbortController() : null;
        if (controller) pathFilterControllers.set(scrollElement, controller);
        try {
            payload = await this.fetchKernelJson("/api/filetree/listDocsByPath", request.body, {signal: controller?.signal});
        } catch (_) {
            payload = null;
        } finally {
            if (pathFilterControllers.get(scrollElement) === controller) pathFilterControllers.delete(scrollElement);
        }
        if (generation !== this.docSearchState.pathGenerations.get(scrollElement)) return cancelled();
        if (payload === null || payload === undefined) {
            return normalizePathFilterProbeOutcome({kind: "unavailable"}, input);
        }
        return normalizePathFilterProbeOutcome({kind: "response", payload}, input);
    }

export function bindDocSearchFilter(this: DocSearchUiHost,
        container: HTMLElement,
        scrollElement: HTMLElement,
        searchInput: HTMLInputElement,
        onClose: IOverlayClose,
    ): () => void {
        const button = container.querySelector<HTMLButtonElement>(".sw__search-filter-btn");
        if (!button) return () => undefined;
        let activeMenu: Menu | null = null;
        const onMenuKeyDown = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || !activeMenu) return;
            window.setTimeout(() => {
                if (button.isConnected && !button.disabled) {
                    try {
                        button.focus({preventScroll: true});
                    } catch (_) {
                        button.focus();
                    }
                }
            }, 0);
        };
        document.addEventListener("keydown", onMenuKeyDown, true);

        const updateButton = () => {
            const filters = this.docSearchState.filters.get(scrollElement) || {};
            const count = getDocSearchFilterCount.call(this, filters);
            const label = count > 0
                ? this.i18n.searchFiltersActive.replace("{x}", String(count))
                : this.i18n.searchFilters;
            const summary = getDocSearchFilterSummary.call(this, filters, scrollElement);
            const accessibleLabel = summary ? `${label}: ${summary}` : label;
            button.classList.toggle("sw__active", count > 0);
            button.dataset.filterCount = count > 0 ? String(Math.min(9, count)) : "";
            button.setAttribute("aria-pressed", String(count > 0));
            button.setAttribute("aria-label", accessibleLabel);
            button.title = accessibleLabel;
        };
        // T-6827：外部路径（保存的搜索应用）改筛选后同步按钮徽标
        this.docSearchState.filterButtonSync.set(scrollElement, updateButton);
        const commitFilters = (change: (next: IDocSearchFilters) => void) => {
            const next: IDocSearchFilters = {...(this.docSearchState.filters.get(scrollElement) || {})};
            change(next);
            if (next.types && Object.keys(next.types).length === 0) delete next.types;
            if (next.subTypes && Object.keys(next.subTypes).length === 0) delete next.subTypes;
            this.docSearchState.filters.set(scrollElement, Object.freeze(next));
            updateButton();
            this.applySearch(scrollElement, searchInput, onClose);
            searchInput.focus({preventScroll: true});
        };
        // v0.18 路径筛选（T-103）：逐级浏览目录并选择路径前缀（含 30s 短期缓存，避免深层目录往返重复查核）。
        // 每次打开自增代际标记，使在途请求作废（内核辅助函数不接受外部 signal）。
        const PATH_CACHE_TTL_MS = 30_000;
        const PATH_CACHE_MAX = 64;
        const openPathMenu = (notebook: string, path: string, bypassCache = false) => {
            // T-7043：代际按 scrollElement（surface/session）自增——只作废本表面的在途请求
            const previousGeneration = this.docSearchState.pathGenerations.get(scrollElement) || 0;
            const generation = previousGeneration + 1;
            this.docSearchState.pathGenerations.set(scrollElement, generation);
            // T-7191：换路径/换查询时中止旧 listDocsByPath（代际校验仍是最后防线）。
            const stalePathController = pathFilterControllers.get(scrollElement);
            if (stalePathController) {
                pathFilterControllers.delete(scrollElement);
                try { stalePathController.abort(); } catch { /* 无 AbortController 环境忽略 */ }
            }
            const rect = button.getBoundingClientRect();
            const position = {x: rect.left, y: rect.bottom};
            const openAsMenu = (items: IMenu[]) => {
                const menu = new Menu("swSearchPath");
                items.forEach((item) => menu.addItem(item));
                activeMenu?.close();
                activeMenu = menu;
                menu.open(position);
            };
            const renderPathResult = (result: DocSearchPathProbe) => {
                if (!button.isConnected || generation !== this.docSearchState.pathGenerations.get(scrollElement)) return;
                const items: IMenu[] = [];
                if (!result.ok) {
                    items.push({
                        label: result.reason === "unavailable"
                            ? this.i18n.searchPathUnavailable
                            : this.i18n.searchPathFailed,
                        disabled: true,
                    });
                    items.push({
                        label: this.i18n.homeRetry,
                        icon: "iconRefresh",
                        click: () => openPathMenu(notebook, path, true),
                    });
                    openAsMenu(items);
                    return;
                }
                const titles = this.docSearchState.pathTitles.get(scrollElement) || new Map<string, string>();
                result.items.forEach((item) => titles.set(item.path, item.title));
                this.docSearchState.pathTitles.set(scrollElement, titles);
                if (path !== "/") {
                    const parent = path.slice(0, path.lastIndexOf("/")) || "/";
                    items.push({
                        label: this.i18n.searchPathUp,
                        icon: "iconUp",
                        click: () => openPathMenu(notebook, parent),
                    });
                }
                items.push({
                    label: this.i18n.searchPathHere,
                    icon: "iconFilter",
                    click: () => commitFilters((next) => {
                        const list = next.paths || [];
                        if (!list.includes(path)) next.paths = [...list, path];
                    }),
                });
                items.push({type: "separator"});
                if (result.items.length === 0) {
                    items.push({label: this.i18n.searchNoPaths, disabled: true});
                }
                result.items.forEach((item) => {
                    const pick = () => commitFilters((next) => {
                        const list = next.paths || [];
                        if (!list.includes(item.path)) next.paths = [...list, item.path];
                    });
                    if (item.hasChildren) {
                        items.push({
                            label: item.title,
                            icon: "iconFolder",
                            submenu: [
                                {label: this.i18n.searchPathHere, icon: "iconFilter", click: pick},
                                {type: "separator"},
                                {label: this.i18n.searchPathBrowse, icon: "iconFolder", click: () => openPathMenu(notebook, item.path)},
                            ],
                        });
                    } else {
                        items.push({label: item.title, icon: "iconFiles", click: pick});
                    }
                });
                if (result.truncated) items.push({label: this.i18n.searchPathTruncated, disabled: true});
                openAsMenu(items);
            };
            const cacheKey = `${notebook}::${path}`;
            const pathCache = this.docSearchState.pathCache;
            const cached = !bypassCache && pathCache ? pathCache.get(cacheKey) : undefined;
            if (cached && Date.now() - cached.ts < PATH_CACHE_TTL_MS) {
                renderPathResult(cached.result as DocSearchPathProbe);
                return;
            }
            if (cached && pathCache) pathCache.delete(cacheKey);
            openAsMenu([{label: this.i18n.searchPathLoading, disabled: true}]);
            void loadDocSearchPathChildren.call(this, notebook, path, generation, scrollElement).then((result: DocSearchPathProbe) => {
                if (result.ok && pathCache) {
                    pathCache.delete(cacheKey);
                    pathCache.set(cacheKey, {ts: Date.now(), result});
                    while (pathCache.size > PATH_CACHE_MAX) {
                        const oldestKey = pathCache.keys().next().value;
                        if (!oldestKey) break;
                        pathCache.delete(oldestKey);
                    }
                }
                renderPathResult(result);
            });
        };
        const onClick = async (event: MouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
            if (button.disabled) return;
            activeMenu?.close();
            activeMenu = null;
            button.disabled = true;
            button.setAttribute("aria-busy", "true");
            let notebooks: Array<{id: string; name: string}> = [];
            let notebooksFailed = false;
            try {
                if (this.loadNotebooksDetailed) {
                    const detailed = await this.loadNotebooksDetailed();
                    notebooks = detailed.notebooks;
                    notebooksFailed = detailed.failed;
                } else {
                    notebooks = await this.loadNotebooks();
                }
            } catch (error) {
                // Keep the filter menu usable even if a host adapter throws
                // outside loadNotebooks' own guarded fetch path.
                logger.warn("load search filter notebooks fail", error);
                notebooksFailed = true;
            } finally {
                if (button.isConnected) {
                    button.disabled = false;
                    button.removeAttribute("aria-busy");
                }
            }
            if (!button.isConnected) return;

            this.docSearchState.notebookNames.set(scrollElement, new Map(
                notebooks
                    .filter((notebook) => typeof notebook?.id === "string" && typeof notebook?.name === "string")
                    .map((notebook) => [notebook.id, notebook.name.slice(0, 64)]),
            ));
            updateButton();

            // 3.9 加密本：可写/可检索的加密本在菜单内直接标源；锁定的加密本
            // 被宿主 loadNotebooks 过滤掉，改以一条禁用提示说明其未参与检索。
            let encryptedNotebooks = new Set<string>();
            let lockedEncryptedCount = 0;
            try {
                const gate = docSearchNotebookGate(this);
                const notebookIDs = notebooks.map((notebook) => notebook.id);
                // 空清单也探测一次，确保「全部加密本都已锁定」的提示可见；超时走缓存。
                const verdict = await settleWithin(gate.checkNotebooks(notebookIDs.length > 0 ? notebookIDs : ["__encrypted_notebook_probe__"]));
                encryptedNotebooks = new Set(verdict?.notebookIDs || []);
                lockedEncryptedCount = gate.encryptedNotebookIDs()
                    .filter((id) => !notebooks.some((notebook) => notebook.id === id)).length;
            } catch (_) {
                encryptedNotebooks = new Set();
                lockedEncryptedCount = 0;
            }

            const current = this.docSearchState.filters.get(scrollElement) || {};
            const notebookSub: IMenu[] = [{
                label: this.i18n.searchAllNotebooks,
                icon: "iconGlobalGraph",
                checked: !current.notebook,
                click: () => commitFilters((next) => delete next.notebook),
            }];
            if (notebooks.length > 0) {
                notebookSub.push({type: "separator"});
                notebooks.forEach((notebook) => notebookSub.push({
                    label: `${this.escapeAttr(notebook.name)}${encryptedNotebooks.has(notebook.id) ? ` · ${ENCRYPTED_NOTEBOOK_BADGE}` : ""}`,
                    icon: encryptedNotebooks.has(notebook.id) ? "iconLock" : "iconFiles",
                    checked: current.notebook === notebook.id,
                    click: () => commitFilters((next) => { next.notebook = notebook.id; delete next.paths; }),
                }));
            } else if (notebooksFailed) {
                notebookSub.push({label: this.i18n.notebookLoadFailed, disabled: true});
                notebookSub.push({label: this.i18n.homeRetry, icon: "iconRefresh", click: () => button.click()});
            } else {
                notebookSub.push({label: this.i18n.searchNoNotebooks, disabled: true});
            }
            if (lockedEncryptedCount > 0) {
                notebookSub.push({type: "separator"});
                notebookSub.push({
                    label: (this.i18n.searchEncryptedLockedNotice || "").replace("{x}", String(lockedEncryptedCount)),
                    icon: "iconLock",
                    disabled: true,
                });
            }
            const selectedType = Object.keys(current.types || {}).find((key) => current.types?.[key]) || "";
            const selectedSubType = Object.keys(current.subTypes || {}).find((key) => current.subTypes?.[key]) || "";
            const typeOptions: Array<{value: string; label: string}> = [
                {value: "", label: this.i18n.searchTypeAll},
                {value: "document", label: this.i18n.searchTypeDocument},
                {value: "heading", label: this.i18n.searchTypeHeading},
                {value: "paragraph", label: this.i18n.searchTypeParagraph},
                {value: "codeBlock", label: this.i18n.searchTypeCodeBlock},
            ];
            const subTypeOptions: Array<{value: string; label: string}> = [
                {value: "", label: this.i18n.searchSubTypeAll},
                {value: "h1", label: this.i18n.searchSubTypeH1},
                {value: "h2", label: this.i18n.searchSubTypeH2},
                {value: "h3", label: this.i18n.searchSubTypeH3},
                {value: "h4", label: this.i18n.searchSubTypeH4},
                {value: "h5", label: this.i18n.searchSubTypeH5},
                {value: "h6", label: this.i18n.searchSubTypeH6},
                {value: "o", label: this.i18n.searchSubTypeOrdered},
                {value: "u", label: this.i18n.searchSubTypeUnordered},
                {value: "t", label: this.i18n.searchSubTypeTask},
            ];
            const methodOptions: Array<{value: IDocSearchFilters["method"]; label: string}> = [
                {value: "keyword", label: this.i18n.searchMethodKeyword},
                {value: "query", label: this.i18n.searchMethodQuery},
                {value: "regexp", label: this.i18n.searchMethodRegexp},
            ];
            // 语义搜索（P3-3）：仅当宿主能力明确支持（AI embedding 已配置）时提供；
            // 未配置时内核静默返回空，宁缺毋滥不展示。已选中的残留 method 由
            // buildFullTextSearchRequest 静默降级为 keyword。
            if (this.isSemanticSearchAvailable()) {
                methodOptions.push({value: "semantic", label: this.i18n.searchMethodSemantic});
            }
            const orderOptions: Array<{value: IDocSearchFilters["orderBy"]; label: string}> = [
                {value: "relevanceDesc", label: this.i18n.searchOrderRelevance},
                {value: "updatedDesc", label: this.i18n.searchOrderUpdated},
                {value: "createdDesc", label: this.i18n.searchOrderCreated},
                {value: "content", label: this.i18n.searchOrderContent},
            ];
            const menu = new Menu("swSearchFilter");
            activeMenu = menu;
            menu.addItem({type: "submenu", label: this.i18n.searchFilterNotebook, icon: "iconFiles", submenu: notebookSub});
            // v0.18 路径筛选（T-103）：路径前缀依赖笔记本，故紧随其后；
            // 未选笔记本时给明确前置提示，而非隐藏入口。
            const currentNotebook = typeof current.notebook === "string" ? current.notebook : "";
            const currentPaths = current.paths || [];
            const pathSub: IMenu[] = [];
            if (!currentNotebook) {
                pathSub.push({label: this.i18n.searchPathPickNotebook, disabled: true});
            } else {
                pathSub.push({
                    label: this.i18n.searchAllPaths,
                    icon: "iconGlobalGraph",
                    checked: currentPaths.length === 0,
                    click: () => commitFilters((next) => delete next.paths),
                });
                const pathTitles = this.docSearchState.pathTitles.get(scrollElement);
                currentPaths.forEach((value) => {
                    const fallback = safeDocTitleFromHPath(value, value);
                    pathSub.push({
                        label: (pathTitles?.get(value) || fallback).slice(0, 40),
                        icon: "iconTrashcan",
                        click: () => commitFilters((next) => {
                            const rest = (next.paths || []).filter((entry) => entry !== value);
                            if (rest.length > 0) next.paths = rest;
                            else delete next.paths;
                        }),
                    });
                });
                pathSub.push({type: "separator"});
                pathSub.push({
                    label: this.i18n.searchPathBrowse,
                    icon: "iconFolder",
                    click: () => openPathMenu(currentNotebook, "/"),
                });
            }
            menu.addItem({type: "submenu", label: this.i18n.searchFilterPath, icon: "iconFolder", submenu: pathSub});
            menu.addItem({
                type: "submenu",
                label: this.i18n.searchContentType,
                icon: "iconFilter",
                submenu: typeOptions.map(({value, label}) => ({
                    label,
                    checked: selectedType === value,
                    click: () => commitFilters((next) => {
                        if (value) {
                            next.types = Object.freeze({[value]: true});
                            delete next.subTypes;
                        } else delete next.types;
                    }),
                })),
            });
            menu.addItem({
                type: "submenu",
                label: this.i18n.searchSubType,
                icon: "iconHeading",
                submenu: subTypeOptions.map(({value, label}) => ({
                    label,
                    checked: selectedSubType === value,
                    click: () => commitFilters((next) => {
                        if (value) {
                            next.subTypes = Object.freeze({[value]: true});
                            delete next.types;
                        } else delete next.subTypes;
                    }),
                })),
            });
            menu.addItem({
                type: "submenu",
                label: this.i18n.searchMethod,
                icon: "iconSearch",
                submenu: methodOptions.map(({value, label}) => ({
                    label,
                    checked: (current.method || "keyword") === value,
                    click: () => commitFilters((next) => {
                        if (value && value !== "keyword") next.method = value;
                        else delete next.method;
                    }),
                })),
            });
            menu.addItem({
                type: "submenu",
                label: this.i18n.searchResultOrder,
                icon: "iconSort",
                submenu: orderOptions.map(({value, label}) => ({
                    label,
                    checked: (current.orderBy || "relevanceDesc") === value,
                    click: () => commitFilters((next) => {
                        if (value && value !== "relevanceDesc") next.orderBy = value;
                        else delete next.orderBy;
                    }),
                })),
            });
            // T-6827 保存的搜索：已有保存项时提供快速应用子菜单
            // T-6952：每条展开为 应用 / 编辑 / 删除——编辑保持原 ID，悬浮球固定槽照常回读
            const savedList = this.getSavedSearches();
            if (savedList.length > 0) {
                menu.addItem({
                    type: "submenu",
                    label: this.i18n.workbenchSaved,
                    icon: "iconBookmark",
                    submenu: savedList.map((saved) => ({
                        label: saved.name,
                        icon: "iconSearch",
                        submenu: [
                            {
                                label: this.i18n.searchSavedApply,
                                icon: "iconPlay",
                                click: () => this.applySavedSearch(scrollElement, saved, onClose),
                            },
                            {
                                label: this.i18n.searchSavedEdit,
                                icon: "iconEdit",
                                click: () => openSavedSearchEditor.call(this, saved.id),
                            },
                            {
                                label: this.i18n.searchSavedDelete,
                                icon: "iconTrash",
                                click: () => {
                                    confirmWithDialog(
                                        String(this.i18n.searchSavedDeleteConfirm).replace("{x}", String(saved.name || "")),
                                        () => {
                                            this.updateSettings({
                                                savedSearches: this.getSavedSearches().filter((item) => item?.id !== saved.id),
                                            });
                                        },
                                        {title: this.i18n.searchSavedDelete, confirmText: this.i18n.confirm, cancelText: this.i18n.cancel, danger: true},
                                    );
                                },
                            },
                        ],
                    })),
                });
            }
            menu.addSeparator();
            // 有查询时才可保存（空查询没有可固化的语义）
            if (searchInput.value.trim()) {
                menu.addItem({
                    label: this.i18n.searchSaveCurrent,
                    icon: "iconAdd",
                    click: () => this.saveCurrentSearch(searchInput.value, this.docSearchState.filters.get(scrollElement) || {}),
                });
            }
            menu.addItem({
                label: this.i18n.searchResetFilters,
                icon: "iconRefresh",
                disabled: getDocSearchFilterCount.call(this, current) === 0,
                click: () => commitFilters((next) => {
                    Object.keys(next).forEach((key) => delete next[key as keyof IDocSearchFilters]);
                }),
            });
            const rect = button.getBoundingClientRect();
            menu.open({x: rect.left, y: rect.bottom});
        };

        updateButton();
        button.addEventListener("click", onClick);
        return () => {
            button.removeEventListener("click", onClick);
            document.removeEventListener("keydown", onMenuKeyDown, true);
            activeMenu?.close();
            activeMenu = null;
            this.docSearchState.filterButtonSync.delete(scrollElement);
        };
    }

    /**
     * T-6827：应用一条保存的搜索——查询写回输入框、笔记本筛选覆盖、
     * 筛选按钮徽标同步并立即执行一次搜索。工作台 chips 与菜单共用。
     */
export function applySavedSearchFilters(this: DocSearchUiHost, scrollElement: HTMLElement,
        searchInput: HTMLInputElement,
        saved: {id?: string; name?: string; query: string; notebook?: string},
        onClose: IOverlayClose,
    ) {
        const query = typeof saved?.query === "string" ? saved.query : "";
        if (!query) return;
        // T-7162：保存项只承诺查询词与笔记本——回放即完整回放，未保存字段（路径/类型/
        // 子类型/方法/排序）不继承当前现场，同一保存项任何现场回放得到同一条件。
        const filters: IDocSearchFilters = buildSavedSearchReplayFilters(saved);
        this.docSearchState.filters.set(scrollElement, Object.freeze(filters));
        this.docSearchState.filterButtonSync.get(scrollElement)?.();
        searchInput.value = query;
        this.applySearch(scrollElement, searchInput, onClose);
        searchInput.focus({preventScroll: true});
    }

/**
 * T-6952：编辑保存的搜索——名称/查询/笔记本约束三字段；保存走宿主
 * updateSavedSearch（纯模型归一，原 ID 恒不变），取消/Esc 零写入。
 * 空查询禁用保存并提示；名称/查询超长显示截断提示（模型层仍按上限裁剪）。
 */
export function openSavedSearchEditor(this: DocSearchUiHost, id: string): void {
        const saved = this.getSavedSearches().find((item) => item?.id === id);
        if (!saved) return;
        const dialog = new Dialog({
            title: this.i18n.searchSavedEditTitle,
            content: '<div class="sw-saved-search-editor"></div>',
            width: this.isMobile ? "min(480px, 92vw)" : "420px",
            destroyCallback: () => {
                (this as any).activeDialogs?.delete(dialog);
            },
        });
        (this as any).activeDialogs?.add(dialog);
        mountPlatformDialogTitleWrap(dialog.element, this.i18n.searchSavedEditTitle, "", "iconFilter");
        mountPlatformDialogCloseHint(dialog.element, this.i18n.platformCloseHint || "to close");
        const root = dialog.element.querySelector<HTMLElement>(".sw-saved-search-editor");
        if (!root) {
            dialog.destroy();
            return;
        }
        const buildField = (label: string, value: string) => {
            const wrap = document.createElement("div");
            wrap.className = "sw-saved-search-editor__field";
            const labelEl = document.createElement("span");
            labelEl.className = "sw-saved-search-editor__label";
            labelEl.textContent = label;
            const input = document.createElement("input");
            input.type = "text";
            input.className = "b3-text-field";
            input.value = value;
            input.setAttribute("aria-label", label);
            wrap.append(labelEl, input);
            return {wrap, input};
        };
        const nameField = buildField(this.i18n.searchSavedEditName, saved.name || "");
        const queryField = buildField(this.i18n.searchSavedEditQuery, saved.query || "");
        const notebookRow = document.createElement("div");
        notebookRow.className = "sw-saved-search-editor__field";
        const notebookLabel = document.createElement("span");
        notebookLabel.className = "sw-saved-search-editor__label";
        notebookLabel.textContent = this.i18n.searchSavedEditNotebook;
        const notebookSelect = document.createElement("select");
        notebookSelect.className = "b3-select";
        notebookSelect.setAttribute("aria-label", this.i18n.searchSavedEditNotebook);
        const anyOption = document.createElement("option");
        anyOption.value = "";
        anyOption.textContent = this.i18n.searchSavedEditNotebookAny;
        notebookSelect.appendChild(anyOption);
        // 先保留已保存的 notebook ID。宿主清单可能暂时加载失败，或该
        // 笔记本已被删除；若 select 没有对应 option，编辑名称/查询后
        // 保存会把原有范围静默改成“不限”，造成不可见的数据丢失。
        const savedNotebook = typeof saved.notebook === "string" ? saved.notebook.trim() : "";
        if (savedNotebook) {
            const cachedNotebookName = ((this as unknown as {notebookListCache?: Array<{id: string; name: string}> | null}).notebookListCache || [])
                .find((nb) => nb.id === savedNotebook)?.name;
            const fallbackOption = document.createElement("option");
            fallbackOption.value = savedNotebook;
            fallbackOption.textContent = cachedNotebookName || this.i18n.searchSavedEditNotebookSaved || this.i18n.groupUnknownNotebook || "";
            fallbackOption.dataset.swSavedNotebookFallback = "true";
            notebookSelect.appendChild(fallbackOption);
            notebookSelect.value = savedNotebook;
        }
        notebookRow.append(notebookLabel, notebookSelect);
        // 笔记本选项异步填充；加载失败保留「不限」+ 现值，编辑不因枚举失败而不可用
        void this.loadNotebooks().then((notebooks) => {
            if (!notebookSelect.isConnected) return;
            notebooks.forEach((notebook) => {
                const existing = Array.from(notebookSelect.options).find((option) => option.value === notebook.id);
                if (existing) {
                    existing.textContent = notebook.name;
                    delete existing.dataset.swSavedNotebookFallback;
                    return;
                }
                const option = document.createElement("option");
                option.value = notebook.id;
                option.textContent = notebook.name;
                notebookSelect.appendChild(option);
            });
            notebookSelect.value = savedNotebook;
        }).catch((): undefined => undefined);

        const hint = document.createElement("div");
        hint.className = "sw-saved-search-editor__hint";
        hint.setAttribute("role", "status");
        hint.setAttribute("aria-live", "polite");
        const actions = document.createElement("div");
        actions.className = "sw-saved-search-editor__actions";
        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "b3-button b3-button--cancel";
        cancelBtn.textContent = this.i18n.cancel;
        cancelBtn.addEventListener("click", () => dialog.destroy());
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "b3-button b3-button--text";
        saveBtn.textContent = this.i18n.searchSavedSave;
        const validate = () => {
            const query = queryField.input.value.trim();
            saveBtn.disabled = !query;
            const notes: string[] = [];
            if (!query) notes.push(this.i18n.searchSavedEditEmptyQuery);
            if (query.length > SAVED_SEARCH_QUERY_MAX) {
                notes.push(this.i18n.searchSavedEditTruncated.replace("{x}", String(SAVED_SEARCH_QUERY_MAX)));
            }
            if (nameField.input.value.trim().length > SAVED_SEARCH_NAME_MAX) {
                notes.push(this.i18n.searchSavedEditTruncated.replace("{x}", String(SAVED_SEARCH_NAME_MAX)));
            }
            hint.textContent = notes.join(" ");
        };
        saveBtn.addEventListener("click", () => {
            const ok = this.updateSavedSearch(id, {
                name: nameField.input.value,
                query: queryField.input.value,
                notebook: notebookSelect.value,
            });
            if (ok) {
                showMessage(this.i18n.searchSavedUpdated);
                dialog.destroy();
            }
        });
        queryField.input.addEventListener("input", validate);
        nameField.input.addEventListener("input", validate);
        const onFieldKeydown = (e: KeyboardEvent) => {
            if (e.key === "Enter" && !saveBtn.disabled && !isImeComposing(e)) {
                e.preventDefault();
                saveBtn.click();
            }
        };
        [nameField.input, queryField.input].forEach((field) => {
            field.addEventListener("focus", () => {
                if (field.value) field.select();
            });
            field.addEventListener("keydown", onFieldKeydown);
        });
        actions.append(cancelBtn, saveBtn);
        root.append(nameField.wrap, queryField.wrap, notebookRow, hint, actions);
        validate();
        try {
            queryField.input.focus({preventScroll: true});
        } catch (_) {
            queryField.input.focus();
        }
    }

export function getDocSearchFilterCount(this: DocSearchUiHost, filters: IDocSearchFilters = {}): number {        return Number(Boolean(filters.notebook))
            + Number(Boolean(filters.paths?.length))
            + Number(Boolean(filters.types && Object.keys(filters.types).length))
            + Number(Boolean(filters.subTypes && Object.keys(filters.subTypes).length))
            + Number(Boolean(filters.method && filters.method !== "keyword"))
            + Number(Boolean(filters.orderBy && filters.orderBy !== "relevanceDesc"));
    }

export function getDocSearchFilterSummary(this: DocSearchUiHost, filters: IDocSearchFilters = {}, scrollElement?: HTMLElement): string {
        const parts: string[] = [];
        const notebookId = typeof filters.notebook === "string" ? filters.notebook.trim() : "";
        if (notebookId) {
            const notebookName = scrollElement ? this.docSearchState.notebookNames.get(scrollElement)?.get(notebookId) : "";
            const encryptedMark = docSearchNotebookGates.get(this)?.isEncryptedNotebookID(notebookId)
                ? ` · ${ENCRYPTED_NOTEBOOK_BADGE}`
                : "";
            parts.push(`${this.i18n.searchFilterNotebook}: ${(notebookName || notebookId).slice(0, 32)}${encryptedMark}`);
        }
        const pathCount = filters.paths?.length || 0;
        if (pathCount > 0) parts.push(`${this.i18n.searchFilterPath}: ${pathCount}`);
        const typeLabels: Record<string, string> = {
            document: this.i18n.searchTypeDocument,
            heading: this.i18n.searchTypeHeading,
            paragraph: this.i18n.searchTypeParagraph,
            codeBlock: this.i18n.searchTypeCodeBlock,
        };
        const type = Object.keys(filters.types || {}).find((key) => filters.types?.[key]);
        if (type) parts.push(`${this.i18n.searchContentType}: ${typeLabels[type] || type}`);
        const subTypeLabels: Record<string, string> = {
            h1: this.i18n.searchSubTypeH1,
            h2: this.i18n.searchSubTypeH2,
            h3: this.i18n.searchSubTypeH3,
            h4: this.i18n.searchSubTypeH4,
            h5: this.i18n.searchSubTypeH5,
            h6: this.i18n.searchSubTypeH6,
            o: this.i18n.searchSubTypeOrdered,
            u: this.i18n.searchSubTypeUnordered,
            t: this.i18n.searchSubTypeTask,
        };
        const subType = Object.keys(filters.subTypes || {}).find((key) => filters.subTypes?.[key]);
        if (subType) parts.push(`${this.i18n.searchSubType}: ${subTypeLabels[subType] || subType}`);
        if (filters.method && filters.method !== "keyword") {
            const methodLabels = {query: this.i18n.searchMethodQuery, regexp: this.i18n.searchMethodRegexp, semantic: this.i18n.searchMethodSemantic};
            parts.push(`${this.i18n.searchMethod}: ${methodLabels[filters.method] || filters.method}`);
        }
        if (filters.orderBy && filters.orderBy !== "relevanceDesc") {
            const orderLabels = {
                updatedDesc: this.i18n.searchOrderUpdated,
                createdDesc: this.i18n.searchOrderCreated,
                content: this.i18n.searchOrderContent,
            };
            parts.push(`${this.i18n.searchResultOrder}: ${orderLabels[filters.orderBy] || filters.orderBy}`);
        }
        return parts.join(" · ");
    }

export function hasDocSearchFilter(this: DocSearchUiHost, scrollElement: HTMLElement): boolean {
        return getDocSearchFilterCount.call(this, this.docSearchState.filters.get(scrollElement)) > 0;
    }

export function getDocSearchSession(this: DocSearchUiHost, scrollElement: HTMLElement): ISearchSession<IDocSearchResult[]> {
        if (!this.docSearchState.filters.has(scrollElement)) {
            this.docSearchState.filters.set(scrollElement, Object.freeze({}));
        }
        let session = this.docSearchState.sessions.get(scrollElement);
        if (!session) {
            session = createSearchSession<IDocSearchResult[]>(DOC_SEARCH_CACHE_LIMIT);
            this.docSearchState.sessions.set(scrollElement, session);
            this.docSearchState.activeSessions.add(session);
        }
        return session;
    }

export function updateDocSearchHealth(this: DocSearchUiHost, scrollElement: HTMLElement,
        options: Record<string, any> = {}, reset = false) {
    const previous = reset ? undefined : this.docSearchState.health.get(scrollElement);
    const sources: Record<string, {key: string; status: string; count: number; latencyMs: number}> = {};
    for (const source of previous?.sources || []) sources[source.key] = source;
    const snapshot = buildSearchHealthSnapshot({
        ...previous,
        ...options,
        query: scrollElement.dataset.swDocSearchQuery || "",
        counts: {...previous?.counts, ...options.counts},
        sources: {...sources, ...options.sources},
    });
    this.docSearchState.health.set(scrollElement, snapshot);
    // Only coarse diagnostic labels enter DOM; contents stay in the session.
    scrollElement.dataset.swSearchState = snapshot.state;
    scrollElement.dataset.swSearchReasons = snapshot.reasons.join(" ");
    // Cache hits and late source reports update health without rebuilding results.
    const label = scrollElement.querySelector<HTMLElement>(".sw__doc-results > .sw__window-label");
    if (label) appendDocSearchHealthBadge.call(this, label, scrollElement);
    return snapshot;
}

export function disposeDocSearchSession(this: DocSearchUiHost, scrollElement: HTMLElement) {
        cancelDocPreview(scrollElement);
        // T-6949：会话销毁释放固定状态（WeakMap 键本会随元素回收，这里显式清理长生命周期滚动容器）
        docPreviewPins.delete(scrollElement);
        docPreviewPinnedCurrent.delete(scrollElement);
        docPreviewLastItems.delete(scrollElement);
        // LQ1：检索轮次标记随会话一起释放，重开同一容器从当前词重新计轮。
        docPreviewQueryKeys.delete(scrollElement);
        docPreviewQueryEpochs.delete(scrollElement);
        this.docSearchState.health.delete(scrollElement);
        delete scrollElement.dataset.swSearchState;
        delete scrollElement.dataset.swSearchReasons;
        const session = this.docSearchState.sessions.get(scrollElement);
        if (!session) {
            this.docSearchState.filters.delete(scrollElement);
            this.docSearchState.notebookNames.delete(scrollElement);
            return;
        }
        disposeSearchSession(session);
        this.docSearchState.activeSessions.delete(session);
        this.docSearchState.sessions.delete(scrollElement);
        this.docSearchState.filters.delete(scrollElement);
        this.docSearchState.notebookNames.delete(scrollElement);
    }

    // 全库文档搜索远程请求：带取消、防过期、AbortController 复用 searchSeq
export async function runDocSearchFetch(this: DocSearchUiHost,
        scrollElement: HTMLElement,
        searchInput: HTMLInputElement,
        keyword: string,
        version: number,
        onClose: IOverlayClose,
        filters: IDocSearchFilters = {},
        cacheKey = buildSearchCacheKey({scope: "global", query: keyword, filters}),
        fetchQuery?: string,
    ) {
        const fetchText = typeof fetchQuery === "string" ? fetchQuery : keyword;
        const session = getDocSearchSession.call(this, scrollElement);
        const current = () => version === session.version && scrollElement.isConnected
            && searchInput.value.trim() === keyword;
        if (!current()) {
            if (!scrollElement.isConnected) disposeDocSearchSession.call(this, scrollElement);
            return;
        }
        if (!fetchText) {
            renderDocResults.call(this, scrollElement, null, onClose);
            return;
        }
        const startedAt = performance.now();
        const elapsed = () => Math.max(0, performance.now() - startedAt);
        const report = (options: Record<string, unknown>) => {
            if (current()) updateDocSearchHealth.call(this, scrollElement, options);
        };
        let controller: AbortController | null = null;
        let openedPromise: Promise<Set<string>> | null = null;
        if (searchInput && typeof searchInput.setAttribute === "function") searchInput.setAttribute("aria-busy", "true");
        try {
            controller = typeof AbortController === "function" ? new AbortController() : null;
            session.controller = controller;
            const signal = controller?.signal;
            // Keep local content probing independent of the global fast path,
            // including cache hits. Report failures separately from zero hits.
            const requestScope = docSearchRequestScope(scrollElement);
            if (signal) (signal as AbortSignal & {__swDocSearchScope?: string}).__swDocSearchScope = requestScope;

            let activeDocId = "";
            let activeDocTitle = "";
            try {
                const activeTab = this.getActiveTab ? this.getActiveTab() : undefined;
                if (activeTab) {
                    activeDocId = (this.rootIdOf ? this.rootIdOf(activeTab) : "") || (activeTab as unknown as {id?: string})?.id || "";
                    activeDocTitle = (this.titleOf ? this.titleOf(activeTab) : "") || (activeTab as unknown as {title?: string})?.title || "";
                }
            } catch (_) {}

            const penetrationPlan = planPenetrationSearchRequest(fetchText, {
                activeDocId,
                activeDocTitle,
                notebookId: filters.notebook,
            }) as IPenetrationSearchPlan;

            if (penetrationPlan.isPenetration) {
                if (penetrationPlan.empty || penetrationPlan.error) {
                    report({state: "ready", counts: {global: 0}, totalLatencyMs: elapsed(),
                        sources: {global: {status: "empty"}}});
                    renderDocResults.call(this, scrollElement, [], onClose, "empty");
                    return;
                }

                const cached = session.cache.get(cacheKey);
                if (cached) {
                    report({state: "ready", cacheHit: true, totalLatencyMs: elapsed(),
                        counts: {global: cached.length}, sources: {global: {status: cached.length ? "ready" : "empty"}}});
                    renderDocResults.call(this, scrollElement, cached, onClose);
                    return;
                }

                let docs: IDocSearchResult[] = [];
                if (penetrationPlan.mode === SEARCH_MODES.BLOCK || penetrationPlan.mode === SEARCH_MODES.TASK || penetrationPlan.mode === SEARCH_MODES.TAG || penetrationPlan.mode === SEARCH_MODES.BOOKMARK) {
                    const response = await boundedSearchRequest.call(this, penetrationPlan.endpoint, penetrationPlan.body, signal,
                        `${requestScope}:penetration-${penetrationPlan.mode}`);
                    if (!response.ok) throw new Error(`${penetrationPlan.mode}Search unavailable`);
                    const json = await response.json();
                    if (!current()) return;
                    docs = aggregatePenetrationResults(penetrationPlan, json, {
                        activeDocId,
                        activeDocTitle,
                    }) as IDocSearchResult[];
                    if (penetrationPlan.mode === SEARCH_MODES.TASK) {
                        const th = (typeof window !== "undefined") ? (window as any).TaskHorizon : null;
                        if (th?.protocol === "task-horizon" && typeof th.getTodayTasks === "function") {
                            try {
                                const tasks = await th.getTodayTasks();
                                if (Array.isArray(tasks) && tasks.length > 0) {
                                    const needle = String((penetrationPlan as any).taskNeedle || "").toLowerCase();
                                    const matched = tasks
                                        .filter((t: any) => !needle || String(t.title || "").toLowerCase().includes(needle))
                                        .map((t: any) => ({
                                            id: t.blockId || t.id,
                                            rootId: t.blockId || t.id,
                                            blockId: t.blockId || t.id,
                                            title: String(t.title || this.i18n.searchTaskUntitled || ""),
                                            subTitle: `${this.i18n.searchTodayTaskView || ""} · ${t.priority === "high" ? (this.i18n.searchTaskPriorityHigh || "") : (this.i18n.searchModeTask || "")}`,
                                            icon: "iconCheck",
                                            kind: "task",
                                            done: Boolean(t.done),
                                            source: "task-horizon",
                                        }));
                                    const seen = new Set(matched.map((t: any) => t.id));
                                    docs = (matched as any[]).concat(docs.filter((d: any) => !seen.has(d.id))) as IDocSearchResult[];
                                }
                            } catch (_) {}
                        }
                    }
                } else if (penetrationPlan.mode === SEARCH_MODES.HELP) {
                    docs = aggregatePenetrationResults(penetrationPlan, {}, {}) as IDocSearchResult[];
                } else if (penetrationPlan.mode === SEARCH_MODES.OUTLINE) {
                    if (penetrationPlan.isCurrentDoc) {
                        const response = await boundedSearchRequest.call(this, penetrationPlan.endpoint, penetrationPlan.body, signal,
                            `${requestScope}:penetration-outline`);
                        if (!response.ok) throw new Error("outline unavailable");
                        const json = await response.json();
                        if (!current()) return;
                        docs = aggregatePenetrationResults(penetrationPlan, json, {
                            activeDocId,
                            activeDocTitle,
                        }) as IDocSearchResult[];
                    } else {
                        const docResp = await boundedSearchRequest.call(this, penetrationPlan.endpoint, penetrationPlan.body, signal,
                            `${requestScope}:penetration-cross-doc`);
                        if (!docResp.ok) throw new Error("searchDocs unavailable");
                        const docJson = await docResp.json();
                        if (!current()) return;
                        const matchedDocs = Array.isArray(docJson?.data) ? docJson.data : [];
                        if (matchedDocs.length > 0) {
                            const targetDoc = matchedDocs[0];
                            const targetId = resolveDocSearchResultId(targetDoc);
                            const targetTitle = typeof safeDocTitleFromHPath === "function"
                                ? safeDocTitleFromHPath(targetDoc, targetId)
                                : (targetDoc?.title || targetDoc?.name || targetId);
                            if (targetId && BLOCK_ID_RE.test(targetId)) {
                                const outlineResp = await boundedSearchRequest.call(this, "/api/outline/getDocOutline", {id: targetId, preview: true}, signal,
                                    `${requestScope}:penetration-cross-outline`);
                                if (outlineResp.ok) {
                                    const outlineJson = await outlineResp.json();
                                    if (!current()) return;
                                    docs = aggregatePenetrationResults({
                                        ...penetrationPlan,
                                        activeDocId: targetId,
                                        activeDocTitle: targetTitle,
                                    }, outlineJson, {
                                        activeDocId: targetId,
                                        activeDocTitle: targetTitle,
                                    }) as IDocSearchResult[];
                                }
                            }
                        }
                    }
                }
                if (!current()) return;
                cacheSearchResult(session, cacheKey, docs);
                report({state: "ready", counts: {global: docs.length}, totalLatencyMs: elapsed(),
                    fallbackUsed: false, sources: {global: {status: docs.length ? "ready" : "empty", latencyMs: elapsed()}}});
                renderDocResults.call(this, scrollElement, docs, onClose);
                return;
            }

            openedPromise = runOpenedDocumentContentSearch.call(this, fetchText, signal, filters,
                (source: {status: string; count: number; latencyMs: number}) => {
                    report({counts: {opened: source.count}, sources: {opened: source}});
                }, requestScope);
            openedPromise = openedPromise.then((roots) => {
                if (current()) {
                    const visible = this.filterCards(scrollElement, keyword, roots, filters);
                    report({counts: {tabs: visible}});
                }
                return roots;
            }).catch((error: unknown) => {
                if ((error as DOMException)?.name !== "AbortError") {
                    report({sources: {opened: {status: "error", latencyMs: elapsed()}}});
                    logger.warn("opened document search unavailable", error);
                }
                return new Set<string>();
            });

            const cached = session.cache.get(cacheKey);
            if (cached) {
                report({state: "ready", cacheHit: true, totalLatencyMs: elapsed(),
                    counts: {global: cached.length}, sources: {global: {status: cached.length ? "ready" : "empty"}}});
                return;
            }
            let docs: IDocSearchResult[] = [];
            let fallbackUsed = !canUseTitleSearch(filters);
            if (!fallbackUsed) {
                try {
                    const response = await boundedSearchRequest.call(this, "/api/filetree/searchDocs", {k: fetchText}, signal,
                        `${requestScope}:title`);
                    if (!response.ok) throw new Error("searchDocs unavailable");
                    const json = await response.json();
                    if (!current()) return;
                    if (json?.code !== undefined && json.code !== 0) throw new Error("searchDocs failed");
                    if (!Array.isArray(json?.data)) throw new Error("searchDocs invalid response");
                    const rawDocs = json.data.filter((doc: unknown): doc is IDocSearchResult => Boolean(doc) && typeof doc === "object");
                    docs = filterDocSearchResults.call(this, normalizeTitleSearchDocuments(rawDocs) as IDocSearchResult[], filters);
                } catch (error) {
                    if ((error as DOMException)?.name === "AbortError") throw error;
                    if (!current()) return;
                    report({fallbackReason: "title-unavailable"});
                    logger.warn("title search unavailable; trying compatible fallbacks", error);
                }
                fallbackUsed = docs.length === 0;
            }
            if (!current()) return;
            if (fallbackUsed) {
                report({fallbackUsed: true});
                const fallbackDocs: IDocSearchResult[] | null = await runFullTextSearchFallback.call(this,
                    fetchText, signal, filters, DOC_SEARCH_FETCH_LIMIT);
                // WebViews without AbortController still reject stale results
                // before cache writes, diagnostics, errors or DOM changes.
                if (!current()) return;
                if (fallbackDocs === null) {
                    await openedPromise;
                    if (!current()) return;
                    report({state: "error", counts: {global: 0}, totalLatencyMs: elapsed(),
                        sources: {global: {status: "error", latencyMs: elapsed()}}});
                    // 页签层已经由 filterCards 更新；全库层失败时保留它并追加错误回执，
                    // 不再因命中本地内容而静默移除整个远程结果区。
                    renderDocResults.call(this, scrollElement, [], onClose, "error", undefined,
                        () => this.applySearch(scrollElement, searchInput, onClose));
                    return;
                }
                docs = fallbackDocs;
            }
            if (!current()) return;
            // T-7334：路径首字母缩写加速——只对返回结果重排，不改变集合。
            // 缓存写入也用重排后的顺序，保证回放与首次输入一致。
            docs = rankDocumentsByPathAcronym(docs, keyword) as IDocSearchResult[];
            cacheSearchResult(session, cacheKey, docs);
            report({state: "ready", counts: {global: docs.length}, totalLatencyMs: elapsed(),
                fallbackUsed, sources: {global: {status: docs.length ? "ready" : "empty", latencyMs: elapsed()}}});
            renderDocResults.call(this, scrollElement, docs, onClose);
        } catch (error) {
            if ((error as DOMException)?.name !== "AbortError" && current()) {
                report({state: "error", totalLatencyMs: elapsed(), sources: {global: {status: "error"}}});
                logger.warn("search docs fail", error);
                renderDocResults.call(this, scrollElement, [], onClose, "error", undefined,
                    () => this.applySearch(scrollElement, searchInput, onClose));
            }
        } finally {
            if (searchInput && typeof searchInput.removeAttribute === "function") searchInput.removeAttribute("aria-busy");
            // Results render immediately; retain cancellation until the slower
            // parallel probe settles. It must not overwrite a newer controller.
            if (openedPromise) await openedPromise;
            if (controller && session.controller === controller) session.controller = null;
            if (!scrollElement.isConnected) disposeDocSearchSession.call(this, scrollElement);
        }
    }

export async function runOpenedDocumentContentSearch(this: DocSearchUiHost,
        keyword: string,
        signal?: AbortSignal,
        filters: IDocSearchFilters = {},
        report?: (source: {status: string; count: number; latencyMs: number}) => void,
        latestScope = "doc-search:opened",
    ): Promise<Set<string>> {
        const startedAt = performance.now();
        const tabs = (this.isMobile ? this.getMobileTabs() : getAllTabs()).filter((tab) =>
            !filters.notebook || resolveSearchNotebookId(tab as unknown) === filters.notebook);
        const requests = buildOpenedDocumentSearchRequests(tabs, keyword, {
            capabilities: {semanticSearch: this.isSemanticSearchAvailable()},
            maxDocuments: 6,
            pageSize: 8,
            method: filters.method,
            orderBy: filters.orderBy,
            types: filters.types,
            subTypes: filters.subTypes,
            filters,
        });
        const roots = new Set<string>();
        if (requests.length === 0) {
            report?.({status: "skipped", count: 0, latencyMs: 0});
            return roots;
        }
        const results = new Array<boolean>(requests.length).fill(false);
        let failures = 0;
        let nextIndex = 0;
        const worker = async () => {
            while (nextIndex < requests.length) {
                const index = nextIndex++;
                const request = requests[index];
                try {
                    // 端点为固定两个字面量之一（安全扫描要求 fetch 处无变量 URL）
                    const response = await boundedSearchRequest.call(this, request.endpoint, request.body, signal,
                        `${latestScope}:opened:${request.scope.rootId}`);
                    if (!response.ok) { failures++; continue; }
                    const payload = await response.json();
                    if (payload?.code !== undefined && payload.code !== 0) { failures++; continue; }
                    results[index] = extractSearchRecords(payload)
                        .some((record) => Boolean(normalizeSearchResult(record, "opened")));
                } catch (error) {
                    if ((error as DOMException)?.name === "AbortError") throw error;
                    failures++;
                }
            }
        };
        await Promise.all(Array.from({length: Math.min(3, requests.length)}, () => worker()));
        results.forEach((matched, index) => {
            if (matched) roots.add(requests[index].scope.rootId);
        });
        report?.({status: failures > 0 ? "unavailable" : roots.size ? "ready" : "empty",
            count: roots.size, latencyMs: Math.max(0, performance.now() - startedAt)});
        return roots;
    }

export function filterDocSearchResults(this: DocSearchUiHost, docs: IDocSearchResult[], filters: IDocSearchFilters): IDocSearchResult[] {
        return filterNativeSearchDocuments(docs, filters) as IDocSearchResult[];
    }

export async function runFullTextSearchFallback(this: DocSearchUiHost,
        keyword: string,
        signal?: AbortSignal,
        filters: IDocSearchFilters = {},
        documents = DOC_RESULT_LIMIT,
        latestScope = "doc-search:fulltext",
    ): Promise<IDocSearchResult[] | null> {
        // Keep one overflow card available for Agent callers to report a
        // truthful `truncated` flag. UI callers still pass DOC_RESULT_LIMIT.
        const documentLimit = Math.min(DOC_SEARCH_FETCH_LIMIT, Math.max(1, Math.floor(Number(documents) || DOC_RESULT_LIMIT)));
        const request = buildFullTextSearchRequest({
            query: keyword,
            method: filters.method || "keyword",
            capabilities: {semanticSearch: this.isSemanticSearchAvailable()},
            orderBy: filters.orderBy || "relevanceDesc",
            groupBy: "document",
            pageSize: Math.max(documentLimit * 2, 24),
            filters,
        });
        if (!request) {
            return null;
        }
        try {
            // 端点为固定两个字面量之一（安全扫描要求 fetch 处无变量 URL）
            const scopedLatestKey = signal
                ? String((signal as AbortSignal & {__swDocSearchScope?: string}).__swDocSearchScope || latestScope)
                : latestScope;
            const response = await boundedSearchRequest.call(this, request.endpoint, request.body, signal, `${scopedLatestKey}:fulltext`);
            if (!response.ok) {
                throw new Error(`full text search HTTP ${response.status}`);
            }
            const payload = await response.json();
            if (payload?.code !== undefined && payload.code !== 0) throw new Error("full text search failed");
            const aggregate = aggregateSearchResults(extractSearchRecords(payload), {
                source: "global",
                documents: documentLimit,
                snippets: 2,
                blockIds: 8,
            });
            const mapped = aggregate.cards.map((card) => ({
                id: card.rootId,
                rootId: card.rootId,
                name: card.title,
                title: card.title,
                path: card.path,
                hPath: card.path,
                notebookId: card.notebookId,
                blockIds: card.blockIds,
                snippets: card.snippets,
                source: "fulltext",
            }));
            const scoped = filterDocSearchResults.call(this, mapped, filters);
            return scoped.slice(0, documentLimit);
        } catch (error) {
            if ((error as DOMException)?.name === "AbortError") {
                throw error;
            }
            // Full-text search is optional. Older SiYuan versions keep the
            // title-search empty state when this endpoint is unavailable.
            logger.warn("full text search fallback unavailable", error);
            return null;
        }
    }

    // T-6825 视口锚定：以滚动容器上沿为原点，收集当前文档条目的稳定 key 与视口偏移
    function captureDocItemTops(scrollElement: HTMLElement): Array<{key: string; top: number}> {
        const items = scrollElement.querySelectorAll<HTMLElement>(".sw__doc-item[data-sw-doc-key]");
        if (!items.length) return [];
        const containerTop = scrollElement.getBoundingClientRect().top;
        const result: Array<{key: string; top: number}> = [];
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const key = item.dataset.swDocKey;
            if (key) {
                result.push({key, top: item.getBoundingClientRect().top - containerTop});
            }
        }
        return result;
    }

export function renderDocResults(this: DocSearchUiHost,
        scrollElement: HTMLElement,
        docs: IDocSearchResult[] | null,
        onClose: IOverlayClose,
        state: DocSearchRenderState = "results",
        expandedCount = DOC_RESULT_LIMIT,
        onRetry?: () => void,
    ) {
        // OPT-09：任何一次结果区重建（含 loading/empty）都推进渲染代数，
        // 使上一代在途的加密本徽标回包自动失效。
        const renderGeneration = (docResultsRenderGenerations.get(scrollElement) || 0) + 1;
        docResultsRenderGenerations.set(scrollElement, renderGeneration);
        // T-6825（fzf --track 语义）：任何重建前先记录视口内首个文档条目。
        // loading 清空期间锚点暂存，结果回来后按同一条目恢复视口位置。
        const anchor = pickDocViewportAnchor(captureDocItemTops(scrollElement), scrollElement.clientHeight);
        const box: HTMLElement | null = ensureDocResultsBox.call(this, scrollElement, docs);
        if (!box) {
            this.docSearchState.docAnchors.delete(scrollElement);
            return;
        }
        box.setAttribute("aria-busy", state === "loading" ? "true" : "false");
        if (state !== "results") {
            this.docSearchState.docAnchors.set(scrollElement, anchor);
            appendDocSearchStatus.call(this, box, state, scrollElement, onClose, onRetry);
            return;
        }
        // 排除当前已打开的文档（上半部分已有对应卡片）；深入穿透检索针对正文块、大纲、待办、标签与书签，不排除已打开文档
        const isPenetration = (docs || []).some((doc) => doc.kind === "heading" || doc.kind === "block" || doc.kind === "task" || doc.kind === "tag" || doc.kind === "bookmark");
        // T-6802：运算符客户端预过滤（排除项剔除 / 短语必须命中），以及
        // "上次选择置顶"——同一查询下用户上次选中的结果优先展示。
        // R9：穿透检索与 `-待办` 任务穿透模式不得把 `-待办` 当作排除词过滤掉命中的任务条目。
        const parsedQuery = this.docSearchState.parsedQueries.get(scrollElement);
        let effectiveDocs = docs;
        if (!isPenetration && parsedQuery && !(parsedQuery as {taskQuery?: string}).taskQuery && (parsedQuery.phrases.length > 0 || parsedQuery.excludes.length > 0)) {
            effectiveDocs = docs.filter((doc) => matchesParsedQuery(
                `${String(doc.title || "")} ${String(doc.hPath || "")}`,
                parsedQuery,
            ));
        }
        const openRootIds = isPenetration ? new Set<string>() : collectOpenRootIds.call(this);
        const queryKey = (scrollElement.dataset.swDocSearchQuery || "").trim().toLowerCase();
        const promoteId = queryKey ? this.lastPickedByQuery.get(queryKey) : undefined;

        if (effectiveDocs.length === 0) {
            this.docSearchState.docAnchors.delete(scrollElement);
            appendDocResultsEmpty.call(this, box, scrollElement, onClose);
            return;
        }

        // T-6257（D-384）增量展开：切片/去重/已打开排除/是否还有余量
        // 全部由纯模型 planDocResultsPage 决策（可单元测试），
        // 本层只负责 DOM 装配与按钮接线。
        const plan = planDocResultsPage(effectiveDocs, openRootIds, expandedCount, promoteId);
        const grid = document.createElement("div");
        grid.className = "sw__doc-grid";
        plan.items.forEach(({doc, id}) => {
            grid.appendChild(buildDocResultItem.call(this, doc, id, onClose, queryKey));
        });
        // T-6837 键序直达第二片：仅在无可见页签卡时给前 9 条文档结果写 1-9 角标。
        // SS-P0-1：查询态页签卡与全库结果同时可见时，数字角标只归页签卡，
        // 文档结果不得再写同号 data-sw-digit（否则屏幕出现两套 1-9，数字键还抢开文档）。
        const hasVisibleCards = (getVisibleSwitcherCards(scrollElement) as HTMLElement[]).length > 0;
        Array.from(grid.children).forEach((child, index) => {
            const element = child as HTMLElement;
            if (!hasVisibleCards && index < 9) element.dataset.swDigit = String(index + 1);
            else delete element.dataset.swDigit;
        });
        if (grid.childElementCount === 0) {
            this.docSearchState.docAnchors.delete(scrollElement);
            appendDocResultsEmpty.call(this, box, scrollElement, onClose);
            return;
        }
        const label = box.querySelector<HTMLElement>(".sw__window-label");
        if (label) {
            label.textContent = `${this.i18n.docSearchResults} · ${grid.childElementCount}`;
            appendDocSearchHealthBadge.call(this, label, scrollElement);
        }
        box.appendChild(grid);
        // 3.9 加密本来源标记：异步补徽标，不阻塞首屏渲染（读失败静默保持无标记）。
        void markEncryptedNotebookSources(this, grid, plan.items.map((item) => item.doc), scrollElement, renderGeneration).catch((): undefined => undefined);
        // T-6839：常驻预览窗格随结果区重挂（桌面且容器足够宽时）
        mountDocPreviewPane.call(this, box, scrollElement);
        if (plan.hasMore) {
            appendDocResultsLoadMore.call(this, box, scrollElement, docs, onClose, expandedCount);
        } else if (docs.length > DOC_RESULT_LIMIT) {
            appendDocResultsViewAll.call(this, box, scrollElement, onClose);
        }
        // T-6825：内容装配完成后按同一条目把视口钉回原位；
        // 锚点缺失（结果集变化/文档区不在视口）时保持现状，不猜测位置。
        const stashedAnchor = this.docSearchState.docAnchors.get(scrollElement) || null;
        this.docSearchState.docAnchors.delete(scrollElement);
        const restoreScrollTop = planDocViewportRestore(
            anchor || stashedAnchor,
            captureDocItemTops(scrollElement),
            scrollElement.scrollTop,
        );
        if (restoreScrollTop !== null) {
            scrollElement.scrollTop = restoreScrollTop;
        }
    }

    // 「加载更多」：增量展开已取回结果（纯客户端，不换缓存 key、不发新请求），
    // 重渲染后恢复焦点到新按钮（或尽头时的原生出口），保持键盘连续性。
export function appendDocResultsLoadMore(this: DocSearchUiHost,
        box: HTMLElement,
        scrollElement: HTMLElement,
        docs: IDocSearchResult[],
        onClose: IOverlayClose,
        expandedCount: number,
    ) {
        const action = document.createElement("button");
        action.type = "button";
        action.className = "sw__doc-load-more sw__doc-view-all b3-button b3-button--text";
        action.textContent = this.i18n.docSearchLoadMore;
        action.setAttribute("aria-label", this.i18n.docSearchLoadMore);
        action.addEventListener("click", () => {
            renderDocResults.call(this, scrollElement, docs, onClose, "results", expandedCount + DOC_RESULT_LIMIT);
            const next = scrollElement.querySelector<HTMLElement>(".sw__doc-load-more")
                || scrollElement.querySelector<HTMLElement>(".sw__doc-view-all");
            try {
                next?.focus({preventScroll: true});
            } catch (_) {
                next?.focus();
            }
        });
        box.appendChild(action);
    }

    // 复用现有 .sw__doc-results 容器；docs===null 时直接移除并返回 null
export function ensureDocResultsBox(this: DocSearchUiHost, scrollElement: HTMLElement, docs: IDocSearchResult[] | null): HTMLElement | null {
        // LQ1：结果容器重建前先让上一轮检索词的预览退场（同一检索词重绘不打断预览）。
        syncDocPreviewQuery.call(this, scrollElement);
        // keepInFlight：结果区重建属同目标冗余取消，在途预览回包由 wantedRootId 校验收货
        cancelDocPreview(scrollElement, true);
        let box = scrollElement.querySelector<HTMLElement>(".sw__doc-results");
        if (docs === null) {
            box?.remove();
            return null;
        }
        if (!box) {
            box = document.createElement("div");
            box.className = "sw__doc-results sw__group";
            scrollElement.appendChild(box);
        }
        // 兜底移除可能残留的隐藏类（历史 bug 防御），确保文档区始终可见
        box.classList.remove("fn__none");

        // 关键优化：安全暂存已挂载的常驻预览窗格，杜绝直接丢弃导致的重复创建与全屏回流
        const existingPreview = box.querySelector<HTMLElement>(".sw__doc-preview");
        if (existingPreview) existingPreview.remove();

        const label = document.createElement("div");
        label.className = "sw__window-label";
        label.textContent = this.i18n.docSearchResults;
        appendDocSearchHealthBadge.call(this, label, scrollElement);
        box.innerHTML = "";
        box.appendChild(label);
        if (existingPreview) {
            docPreviewPanes.set(scrollElement, existingPreview);
        }
        return box;
    }

    // 当前已打开页签的 rootId 集合（去重）；手机端走 MobileTabs，桌面端走 getAllTabs
export function collectOpenRootIds(this: DocSearchUiHost): Set<string> {
        const opened = this.isMobile ? this.getMobileTabs() : getAllTabs();
        return new Set(
            opened.map((tab) => this.rootIdOf(tab)).filter(Boolean) as string[],
        );
    }

    // ==================== T-6839 常驻预览窗格 ====================
    // 桌面端：文档结果区右分栏，行焦点（↑/↓/Tab）同步预览（大纲 ≤12 + 正文 ≤900 字）。
    // 零新增端点：getDocOutline 与 getDoc 均在 KERNEL_ENDPOINTS 白名单；
    // 300ms debounce（Raycast/Spotlight 谱系共识）+ 代际计数丢弃过期回包；
    // 全库结果与已开页签共用窗格；手机端与窄容器不挂载。
    // rootId 经 BLOCK_ID_RE 锚定校验（^[0-9]{14}-[0-9a-z]+$）后才可请求内核文档。

function appendDocStatusCopy(status: HTMLElement, titleText: string, hintText: string): void {
        const copy = document.createElement("div");
        copy.className = "sw__doc-status-copy";
        const title = document.createElement("strong");
        title.className = "sw__doc-status-title";
        title.textContent = titleText;
        const hint = document.createElement("span");
        hint.className = "sw__doc-status-hint";
        hint.textContent = hintText;
        copy.append(title, hint);
        status.appendChild(copy);
    }

function appendDocSearchHealthBadge(this: DocSearchUiHost, label: HTMLElement, scrollElement: HTMLElement): void {
        const health = this.docSearchState.health.get(scrollElement);
        const state = !health?.remote ? ""
            : health.state === "error" ? "error" : health.state === "loading" ? "loading" : "";
        const fallbackUsed = Boolean(health?.fallbackUsed || health?.fallbackReason);
        const statusState = state || (fallbackUsed ? "stale" : "");
        const existing = label.querySelector<HTMLElement>(".sw__doc-health-status");
        if (statusState) {
            if (existing?.dataset.state !== statusState) {
                existing?.remove();
                const text = state === "error"
                    ? this.i18n.docSearchHealthUnavailable
                    : state === "loading"
                        ? this.i18n.docSearchHealthLoading
                        : this.i18n.docSearchHealthFallback;
                const badge = createPlatformStatus(label.ownerDocument || document, statusState, text);
                badge.classList.add("sw__doc-health-status");
                badge.setAttribute("aria-live", statusState === "error" ? "assertive" : "polite");
                label.appendChild(badge);
            }
        } else {
            existing?.remove();
        }
        label.querySelector(".sw__doc-scope-summary")?.remove();
        const filters = this.docSearchState.filters?.get(scrollElement) || {};
        const scopeParts: string[] = [];
        if (filters.notebook) {
            const name = this.docSearchState.notebookNames?.get(scrollElement)?.get(filters.notebook);
            scopeParts.push(`${this.i18n.searchFilterNotebook}: ${(name || filters.notebook).slice(0, 32)}`);
        }
        if (Array.isArray(filters.paths) && filters.paths.length > 0) {
            const titles = this.docSearchState.pathTitles?.get(scrollElement);
            const paths = filters.paths.slice(0, 2).map((path: string) => titles?.get(path) || safeDocTitleFromHPath(path, path));
            const suffix = filters.paths.length > 2 ? ` +${filters.paths.length - 2}` : "";
            scopeParts.push(`${this.i18n.searchFilterPath}: ${paths.join(", ")}${suffix}`);
        }
        // Title/path is already shown on each result card. Keep the header
        // quiet for the default scope; only the meaningful degraded method
        // change needs a persistent summary here.
        const methodLabel = fallbackUsed ? this.i18n.docSearchScopeFullText : "";
        if (methodLabel) scopeParts.push(methodLabel);
        if (scopeParts.length > 0) {
            const scope = (label.ownerDocument || document).createElement("span");
            scope.className = "sw__doc-scope-summary";
            scope.textContent = ` · ${scopeParts.join(" · ")}`;
            label.appendChild(scope);
        }
    }

    // 空态：无可显示的搜索结果；保留原生搜索出口，避免死路。
export function appendDocResultsEmpty(this: DocSearchUiHost,
        box: HTMLElement,
        scrollElement: HTMLElement,
        onClose: IOverlayClose,
    ) {
        const empty = document.createElement("div");
        empty.className = "sw__doc-status sw__doc-status--empty";
        empty.setAttribute("role", "status");
        empty.setAttribute("aria-live", "polite");
        appendDocStatusCopy(empty, this.i18n.noDocResults, this.i18n.docSearchEmptyHint);

        const q = (scrollElement.dataset.swDocSearchQuery || "").trim();
        if (q && !/^[@^#!>?]/.test(q)) {
            const bar = document.createElement("div");
            bar.className = "sw__search-empty-hints";
            const lbl = document.createElement("span");
            lbl.className = "sw__search-empty-hints-label";
            lbl.textContent = this.i18n.searchTryPenetration;
            bar.appendChild(lbl);
            ([["^", this.i18n.searchModeBlock], ["@", this.i18n.searchModeHeading], ["#", this.i18n.searchModeTag]] as const).forEach(([p, name]) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "b3-button b3-button--text sw__search-empty-chip";
                btn.textContent = `${name} (${p}${q})`;
                btn.onclick = () => {
                    const input = scrollElement.closest(".speed-switch")?.querySelector<HTMLInputElement>("input.sw__search");
                    if (input) {
                        input.value = `${p}${q}`;
                        input.dispatchEvent(new (input.ownerDocument.defaultView || window).Event("input", {bubbles: true}));
                        input.focus();
                    }
                };
                bar.appendChild(btn);
            });
            empty.appendChild(bar);
        }
        // SS-UX-02：无结果空态始终提供显式「清空关键词」按钮（普通检索与运算符检索一致）；
        // 回车不再自愈清词，键盘用户可 Tab 到这两个按钮（清空关键词 / 在思源搜索中查看全部）。
        if (q) {
            const clearBar = document.createElement("div");
            clearBar.className = "sw__search-empty-clear-bar";
            const clearBtn = document.createElement("button");
            clearBtn.type = "button";
            clearBtn.className = "b3-button b3-button--text sw__search-empty-clear";
            clearBtn.textContent = this.i18n.settingsSearchClear || "";
            clearBtn.setAttribute("aria-label", this.i18n.settingsSearchClear || "");
            clearBtn.onclick = () => {
                const input = scrollElement.closest(".speed-switch")?.querySelector<HTMLInputElement>("input.sw__search");
                if (input) {
                    input.value = "";
                    input.dispatchEvent(new (input.ownerDocument.defaultView || window).Event("input", {bubbles: true}));
                    input.focus();
                }
            };
            clearBar.appendChild(clearBtn);
            empty.appendChild(clearBar);
        }

        box.appendChild(empty);
        appendDocResultsViewAll.call(this, box, scrollElement, onClose);
    }

export function appendDocResultsViewAll(this: DocSearchUiHost, box: HTMLElement, scrollElement: HTMLElement, onClose: IOverlayClose) {
        const query = String(scrollElement.dataset.swDocSearchQuery || "").trim();
        const filters = this.docSearchState.filters.get(scrollElement) || {};
        const search = buildNativeSearchTabConfig({query, filters, capabilities: {semanticSearch: this.isSemanticSearchAvailable()}});
        if (!search) return;
        const action = document.createElement("button");
        action.type = "button";
        action.className = "sw__doc-view-all b3-button b3-button--text";
        action.textContent = this.i18n.docSearchViewAll;
        action.setAttribute("aria-label", this.i18n.docSearchViewAll);
        action.addEventListener("click", () => {
            if (this.isMobile) {
                showMessage(this.i18n.mobileViewAllUnsupported || "");
                return;
            }
            onClose();
            void openTab({app: this.app, search: search.config as any}).catch((error) => {
                logger.warn("open native search tab fail", error);
                showMessage(this.i18n.docSearchFailed);
            });
        });
        box.appendChild(action);
    }

export function appendDocSearchStatus(this: DocSearchUiHost,
        box: HTMLElement,
        state: Exclude<DocSearchRenderState, "results">,
        scrollElement: HTMLElement,
        onClose: IOverlayClose,
        onRetry?: () => void,
    ) {
        const status = document.createElement("div");
        status.className = `sw__doc-status sw__doc-status--${state}`;
        status.setAttribute("role", state === "error" ? "alert" : "status");
        status.setAttribute("aria-live", state === "error" ? "assertive" : "polite");
        if (state === "loading") {
            status.innerHTML = '<svg class="sw__spin" aria-hidden="true"><use xlink:href="#iconRefresh"></use></svg>';
            appendDocStatusCopy(status, this.i18n.docSearchLoading, this.i18n.docSearchLoadingHint);
            const skeleton = document.createElement("div");
            skeleton.className = "sw__doc-status-skeleton";
            skeleton.setAttribute("aria-hidden", "true");
            ["is-wide", "is-medium", "is-short"].forEach((variant) => {
                const line = document.createElement("span");
                line.className = `sw__doc-status-skeleton-line ${variant}`;
                skeleton.appendChild(line);
            });
            status.appendChild(skeleton);
        } else {
            appendDocStatusCopy(status, this.i18n.docSearchFailed, this.i18n.docSearchErrorHint);
        }
        box.appendChild(status);
        if (state === "error") {
            if (onRetry) {
                const retry = document.createElement("button");
                retry.type = "button";
                retry.className = "sw__doc-retry b3-button b3-button--text";
                retry.textContent = this.i18n.docSearchRetry;
                retry.setAttribute("aria-label", this.i18n.docSearchRetry);
                retry.addEventListener("click", onRetry);
                box.appendChild(retry);
            }
            appendDocResultsViewAll.call(this, box, scrollElement, onClose);
        }
    }

export function docSearchResultId(this: DocSearchUiHost, doc: IDocSearchResult): string {
        // T-6257（D-384）：id 推导规则收敛到 search-model.resolveDocSearchResultId（单一事实来源）。
        return resolveDocSearchResultId(doc);
    }

    /**
     * Return one safe block target from a card. The root document remains the
     * fallback because older search responses may only contain document IDs.
     */
export function docSearchHitId(this: DocSearchUiHost, doc: IDocSearchResult, rootId: string): string | null {
        if (doc.blockId && BLOCK_ID_RE.test(String(doc.blockId)) && String(doc.blockId) !== rootId) {
            return String(doc.blockId);
        }
        const candidates = [
            ...(Array.isArray(doc.blockIds) ? doc.blockIds : []),
            ...(Array.isArray(doc.snippets) ? doc.snippets.map((snippet) => snippet?.blockId || "") : []),
        ];
        const hit = candidates.find((value) => {
            const id = String(value || "");
            return BLOCK_ID_RE.test(id) && id !== rootId;
        });
        return hit ? String(hit) : null;
    }

    // 单个文档搜索结果按钮（图标 + 标题 + 路径）；点击直开文档（手机端走 MobileTabs.open）
export function buildDocResultItem(this: DocSearchUiHost, doc: IDocSearchResult, id: string, onClose: IOverlayClose, query = ""): HTMLButtonElement {
        const appendHighlightedSegments = (target: HTMLElement, text: string, kw: string): void => {
            for (const segment of buildKeywordHighlightSegments(text, kw)) {
                if (!segment.text) continue;
                if (segment.hit) {
                    const mark = document.createElement("mark");
                    mark.className = "sw__search-mark";
                    mark.textContent = segment.text;
                    target.appendChild(mark);
                } else {
                    target.appendChild(document.createTextNode(segment.text));
                }
            }
        };
        const openNativeDocMenuAt = async (position: {x: number; y: number}): Promise<void> => {
            let nbId = (doc as any).box || (doc as any).notebookId || "";
            if (!nbId && id) {
                try {
                    const res = await (this as any).fetchKernelJson?.("/api/query/sql", {
                        stmt: `SELECT box FROM blocks WHERE id = '${id.replace(/'/g, "''")}' LIMIT 1`,
                    });
                    const rows = res?.data || res;
                    if (Array.isArray(rows) && rows[0]?.box) nbId = rows[0].box;
                } catch {}
            }
            if (nbId) {
                void showDocTreeNativeMenu({notebookId: nbId, docId: id, position});
            } else {
                showMessage(this.i18n.docSearchNoValidNotebookDoc, 2000, "info");
            }
        };
        const writeBlockLinkClipboard = (targetEl: HTMLElement, textToCopy: string): void => {
            if (typeof navigator !== "undefined" && navigator?.clipboard?.writeText) {
                navigator.clipboard.writeText(textToCopy).then(() => {
                    lvNotify.inline(targetEl, this.i18n.snippetCopied || "");
                }).catch((err) => {
                    logger.warn("clipboard write fail", err);
                    if (copyTextViaExecCommand(textToCopy)) {
                        lvNotify.inline(targetEl, this.i18n.snippetCopied || "");
                        return;
                    }
                    showMessage(resolveClipboardFailureMessage(classifyClipboardError(err, true), this.i18n), 3000, "error");
                });
            } else {
                if (copyTextViaExecCommand(textToCopy)) {
                    lvNotify.inline(targetEl, this.i18n.snippetCopied || "");
                    return;
                }
                showMessage(resolveClipboardFailureMessage("unsupported", this.i18n), 3000, "error");
            }
        };
        const item = document.createElement("button");
        item.type = "button";
        item.className = "sw__doc-item";
        // T-6825 视口锚定依赖的稳定条目身份
        const docRootKey = String(doc.rootId || id);
        // T-6825 视口锚定依赖的稳定条目身份（接线锁要求此处原样为 id）
        item.dataset.swDocKey = id;
        const icon = document.createElement("span");
        icon.className = "sw__doc-icon";
        const iconHref = doc.kind === "heading"
            ? "#iconAlignLeft"
            : doc.kind === "block"
                ? "#iconParagraph"
                : "#iconFile";
        icon.innerHTML = `<svg aria-hidden="true"><use xlink:href="${iconHref}"></use></svg>`;
        const copy = document.createElement("span");
        copy.className = "sw__doc-copy";
        const title = document.createElement("span");
        title.className = "sw__doc-title";
        const hPath = String(doc.hPath || "");
        const docTitle = doc.title || doc.name || safeDocTitleFromHPath(hPath, id);
        // T-6834 关键词高亮：查询词条命中段包 <mark>（分段 textContent 装配，零 innerHTML）
        appendHighlightedSegments(title, docTitle, query);
        const source = document.createElement("span");
        source.className = "sw__doc-source" + (doc.kind ? ` is-${doc.kind}` : "");
        if (doc.kind === "heading" || doc.kind === "block" || doc.kind === "task" || doc.kind === "tag" || doc.kind === "bookmark") {
            source.textContent = doc.subTitle || (doc.kind === "heading" ? (this.i18n.searchModeHeading || "") : (doc.kind === "task" ? (this.i18n.searchModeTask || "") : (doc.kind === "block" ? (this.i18n.searchModeBlock || "") : "")));
        } else {
            source.textContent = doc.source === "opened"
                ? this.i18n.docSearchSourceOpened
                : doc.source === "title"
                    ? this.i18n.docSearchSourceTitle
                    : this.i18n.docSearchSourceFullText;
        }
        let snippetElement: HTMLSpanElement | null = null;
        const snippets = Array.isArray(doc.snippets)
            ? doc.snippets.map((snippet) => String(snippet?.text || "").trim()).filter(Boolean).join(" · ")
            : "";
        if (snippets) {
            snippetElement = document.createElement("span");
            snippetElement.className = "sw__doc-snippet";
            // T-6835 片段行关键词高亮：与标题共用分段器（模型层已剥内核 <mark> 包裹）
            appendHighlightedSegments(snippetElement, snippets, query);
        }
        const path = document.createElement("span");
        path.className = "sw__doc-path";
        path.textContent = hPath || (doc.kind ? (doc.subTitle || "") : docTitle);
        copy.appendChild(title);
        copy.appendChild(source);
        if (snippetElement) copy.appendChild(snippetElement);
        copy.appendChild(path);
        item.appendChild(icon);
        item.appendChild(copy);
        item.title = hPath || (doc.kind ? `${docTitle} (${source.textContent})` : docTitle);
        item.setAttribute("aria-label", item.title);
        // T-6837 块级锚定随行持久化：点击与数字直达共用同一命中块，行为一致
        const hitId = docSearchHitId.call(this, doc, docRootKey);
        item.dataset.swDocHit = hitId || "";
        item.addEventListener("click", (event) => {
            // T-6837：激活路径单一化（点击与数字直达共用 activateDocResultItem；
            // T-6802 上次选择置顶记账、T-6816 Alt 预览语义均在入口内；
            // T-6924：Ctrl+点击/Ctrl+Enter（按钮原生 click 携带修饰键）= 右侧分屏，
            // 给 T-6810 的右键分屏补键盘等价物）。
            activateDocResultItem.call(this, item, onClose, {
                query,
                preview: event.altKey && !this.isMobile,
                split: event.ctrlKey && !this.isMobile && !event.altKey,
            });
        });
        // T-6810 并排打开：右键结果在右侧分屏打开（桌面）；Shift+右键呼出思源原生文档树菜单；T-6816 Alt+点击预览打开
        if (!this.isMobile) {
            item.title = (item.title ? item.title + " · " : "") + this.i18n.docSearchSplitHint
                + " · " + this.i18n.docSearchPreviewHint
                + " · " + (this.i18n.actionPaletteCopyBlockLink || "") + " (Alt+C)"
                + " · " + (this.i18n.docSearchNativeMenuHint || "")
                + " · ⌘K " + (this.i18n.actionPaletteTitle || "");
            item.addEventListener("contextmenu", (event) => {
                event.preventDefault();
                if (event.shiftKey) {
                    void openNativeDocMenuAt({x: event.clientX, y: event.clientY});
                    return;
                }
                onClose();
                void openDocSearchResult.call(this, id, hitId, "right");
            });
            item.addEventListener("keydown", (event) => {
                if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
                    event.preventDefault();
                    event.stopPropagation();
                    const rect = item.getBoundingClientRect();
                    void openNativeDocMenuAt({x: rect.left + rect.width / 2, y: rect.top + rect.height / 2});
                    return;
                }
                const isCtrlOrCmd = event.ctrlKey || event.metaKey;
                // ⌘K / Ctrl+K 呼出动作画板
                if (isCtrlOrCmd && event.key.toLowerCase() === "k") {
                    event.preventDefault();
                    event.stopPropagation();
                    this.openActionPaletteForDoc?.(doc, item);
                    return;
                }
                // T-7424: ⌘C 复制块超链接与 ⌘⇧C 复制 Markdown 链接（与画板动作完全对齐）
                if (isCtrlOrCmd && !event.altKey && event.key.toLowerCase() === "c") {
                    event.preventDefault();
                    event.stopPropagation();
                    const copyTargetId = hitId || docRootKey;
                    if (copyTargetId) {
                        writeBlockLinkClipboard(item, event.shiftKey ? `[${docTitle}](siyuan://blocks/${copyTargetId})` : `siyuan://blocks/${copyTargetId}`);
                    }
                    return;
                }
                if (event.altKey && !isCtrlOrCmd && !event.shiftKey && event.key.toLowerCase() === "c") {
                    event.preventDefault();
                    event.stopPropagation();
                    const copyTargetId = hitId || docRootKey;
                    if (copyTargetId) {
                        writeBlockLinkClipboard(item, `siyuan://blocks/${copyTargetId}`);
                    }
                }
            });
        }
        return item;
    }

// T-6837 键序直达第二片：文档结果行激活的单一入口（点击/数字直达共用）。
// 行身份取 data-sw-doc-key（rootId），块级锚定取 data-sw-doc-hit（命中块）；
// T-6802 上次选择置顶记账（该查询 → 选中结果，会话内 FIFO ≤32）内置于此；
// T-6924：split 选项走 openDocSearchResult 的右侧分屏位。
export function activateDocResultItem(this: DocSearchUiHost, item: HTMLElement | undefined, onClose: IOverlayClose, options: {query?: string; preview?: boolean; split?: boolean; newTab?: boolean} = {}): void {
    const id = String(item?.dataset.swDocKey || "");
    if (!item || !id) return;
    if (id.startsWith("tag-") || id.startsWith("bookmark-")) {
        const dockType = id.startsWith("tag-") ? "tag" : "bookmark";
        const hostAny = this as any;
        const dock = typeof hostAny.getDockByType === "function" ? hostAny.getDockByType(dockType) : null;
        if (dock?.toggleModel) {
            try {
                dock.toggleModel(dockType, true);
            } catch (_) {}
        }
        onClose();
        return;
    }
    if (id.startsWith("help-")) {
        const rootContainer = item.closest(".sw-platform-dialog, .sw-platform-surface, .sw__body, .sw-mobile-switcher-dialog") || item.ownerDocument?.body;
        const searchInput = rootContainer?.querySelector<HTMLInputElement>("input.sw__search");
        const scrollElement = rootContainer?.querySelector<HTMLElement>(".sw__scroll");
        const setPrefixAndTrigger = (prefix: string) => {
            if (searchInput) {
                searchInput.value = prefix;
                try {
                    searchInput.focus();
                    searchInput.setSelectionRange?.(prefix.length, prefix.length);
                } catch (_) {
                    searchInput.focus();
                }
                if (scrollElement && typeof this.applySearch === "function") {
                    this.applySearch(scrollElement, searchInput, onClose);
                }
            }
        };
        if (id === "help-task") {
            setPrefixAndTrigger("-");
            return;
        }
        if (id === "help-outline") {
            setPrefixAndTrigger(":");
            return;
        }
        if (id === "help-tag") {
            setPrefixAndTrigger("#");
            return;
        }
        if (id === "help-bookmark") {
            setPrefixAndTrigger("!");
            return;
        }
        if (id === "help-block") {
            setPrefixAndTrigger("^");
            return;
        }
        if (id === "help-undo") {
            onClose();
            const hostAny = this as any;
            if (typeof hostAny.undoLastClosedTab === "function") {
                hostAny.undoLastClosedTab(onClose);
            }
            return;
        }
        showMessage(item.getAttribute("aria-label") || item.title || this.i18n.symbolGuideSelected || "");
        return;
    }
    const query = String(options.query || "");
    if (query) {
        const map = this.lastPickedByQuery;
        map.delete(query);
        map.set(query, id);
        while (map.size > 32) {
            const oldest = map.keys().next().value;
            if (oldest === undefined) break;
            map.delete(oldest);
        }
    }
    // LQ1：手机端打开失败必须保留检索面与当前查询/选中项，用户可原地重试。
    // 桌面端维持原有的「先关浮层再 openTab」顺序（避免关闭时抢回宿主焦点）。
    const startOpen = (): Promise<boolean> => openDocSearchResult.call(this, id, item.dataset.swDocHit || null,
        options.split ? "right" : undefined, {preview: Boolean(options.preview), newTab: Boolean(options.newTab)});
    if (!this.isMobile) {
        onClose();
        void startOpen();
        return;
    }
    const restoreSelection = () => {
        if (!item.isConnected) return;
        try {
            item.focus({preventScroll: true});
        } catch (_) {
            item.focus();
        }
        item.scrollIntoView?.({block: "nearest"});
    };
    void startOpen().then((opened) => {
        if (opened) {
            onClose();
            return;
        }
        restoreSelection();
    }).catch(restoreSelection);
}
