import {getActiveEditor, openTab} from "siyuan";
import {logger} from "../logger";
import {openDocumentOnDesktop} from "../document-actions";
import {clearDocPreviewHierarchyCache, ensureDocResultsBox, mountDocPreviewPane, previewTabOrDoc} from "../doc-search-ui";
import {BLOCK_ID_RE} from "../constants";
import {
    buildHierarchyListRequest,
    createHierarchyDirCache,
    filterHierarchyEntries,
    isHierarchyInvalidationWsCmd,
    normalizeHierarchyFiles,
    parseHierarchyDocPath,
    resolveHierarchySnapshot,
    shouldRemovePreviousTab,
} from "../hierarchy-nav-model";
import {showMessage} from "./runtime-notice";
import {type IOverlayClose, type ISpeedSwitchHost, type Tab} from "./plugin-types";

// 层级脉络渲染代际：慢请求（getDoc + 多次 listDocsByPath）返回时必须丢弃旧快照，
// 否则后返回的旧结果会覆盖新 anchor 的分组，点击却按新 anchor 导航。
// 用 WeakMap 保存每个宿主实例的代际与在途 AbortController（本类以 mixin 方式挂到宿主原型）。
const hierarchyRenderSeq = new WeakMap<object, number>();
const hierarchyInFlight = new WeakMap<object, AbortController>();

export interface HierarchyDocEntry {
    id: string;
    title: string;
    path: string;
    notebookId: string;
    subFileCount: number;
    hasChildren: boolean;
    icon?: string;
}

export interface HierarchyBreadcrumbItem {
    kind: "notebook" | "doc";
    id: string;
    title: string;
    path?: string;
    listPath?: string;
    notebookId: string;
    current?: boolean;
    clickable: boolean;
}

export interface HierarchySnapshot {
    valid: boolean;
    docId: string;
    title: string;
    path: string;
    notebookId: string;
    notebookName: string;
    parentListPath: string;
    selfListPath: string;
    breadcrumbs: HierarchyBreadcrumbItem[];
    parent: {id: string; title: string; path: string; notebookId: string} | null;
    siblings: HierarchyDocEntry[];
    currentIndex: number;
    prevSibling: HierarchyDocEntry | null;
    nextSibling: HierarchyDocEntry | null;
    children: HierarchyDocEntry[];
    firstChild: HierarchyDocEntry | null;
    hasParent: boolean;
    hasPrev: boolean;
    hasNext: boolean;
    hasChildren: boolean;
}

export interface HierarchyNavRuntime extends Omit<
    ISpeedSwitchHost,
    | "resolveActiveHierarchyLocation"
    | "fetchHierarchyDirectory"
    | "loadDocHierarchyContext"
    | "openHierarchyTargetDoc"
    | "jumpHierarchyDirection"
    | "invalidateHierarchyCache"
    | "refreshSidebarHierarchyStrip"
    | "renderHierarchySearchMode"
> {}

export class HierarchyNavRuntime {
    private ensureHierarchyDirCache() {
        if (!this.hierarchyDirCache) {
            this.hierarchyDirCache = createHierarchyDirCache();
        }
        return this.hierarchyDirCache;
    }

    public resolveActiveHierarchyLocation(): {rootId: string; notebookId: string; path: string; title: string} {
        try {
            const editor = (typeof getActiveEditor === "function" ? (getActiveEditor(true) || getActiveEditor(false)) : null) as any;
            const protyle = editor?.protyle;
            const rootId = typeof protyle?.block?.rootID === "string" ? protyle.block.rootID.trim() : "";
            const notebookId = typeof protyle?.notebookId === "string" ? protyle.notebookId.trim() : "";
            const path = typeof protyle?.path === "string" ? protyle.path.trim() : "";
            const title = typeof protyle?.title?.editElement?.textContent === "string"
                ? protyle.title.editElement.textContent.trim()
                : "";
            if (BLOCK_ID_RE.test(rootId)) {
                return {rootId, notebookId, path, title};
            }
        } catch (err) {
            logger.warn("resolveActiveHierarchyLocation editor fail", err);
        }

        const activeTab = this.isMobile
            ? this.getMobileTabs().find((t) => t.id === this.getMobileActiveTabId())
            : this.getActiveTab();
        if (activeTab) {
            const rootId = this.rootIdOf(activeTab) || "";
            const protyle = (activeTab as any)?.model?.editor?.protyle;
            const notebookId = String(protyle?.notebookId || (activeTab as any)?.notebookId || "").trim();
            const path = String(protyle?.path || (activeTab as any)?.doc?.path || (activeTab as any)?.path || "").trim();
            const title = this.titleOf(activeTab) || "";
            if (BLOCK_ID_RE.test(rootId)) {
                return {rootId, notebookId, path, title};
            }
        }
        return {rootId: "", notebookId: "", path: "", title: ""};
    }

    public async fetchHierarchyDirectory(
        notebookId: string,
        listPath: string,
        options: {signal?: AbortSignal; bypassCache?: boolean} = {},
    ): Promise<HierarchyDocEntry[]> {
        const req = buildHierarchyListRequest(notebookId, listPath);
        if (!req) return [];
        const cache = this.ensureHierarchyDirCache();
        if (!options.bypassCache) {
            const cached = cache.get(req.body.notebook, req.body.path);
            if (cached) return cached;
        }
        try {
            const payload = await this.fetchKernelJson(req.endpoint, req.body, {
                signal: options.signal,
            });
            const normalized = normalizeHierarchyFiles(payload, req.body.notebook, req.body.path);
            if (normalized) {
                cache.set(req.body.notebook, req.body.path, normalized);
                return normalized;
            }
        } catch (err) {
            logger.warn("fetchHierarchyDirectory fail", err);
        }
        return [];
    }

    public async loadDocHierarchyContext(options: {
        rootId?: string;
        notebookId?: string;
        path?: string;
        title?: string;
        signal?: AbortSignal;
    } = {}): Promise<HierarchySnapshot | null> {
        let rootId = typeof options.rootId === "string" ? options.rootId.trim() : "";
        let notebookId = typeof options.notebookId === "string" ? options.notebookId.trim() : "";
        let docPath = typeof options.path === "string" ? options.path.trim() : "";
        let title = typeof options.title === "string" ? options.title.trim() : "";

        if (!rootId) {
            const active = this.resolveActiveHierarchyLocation();
            rootId = active.rootId;
            if (!notebookId) notebookId = active.notebookId;
            if (!docPath) docPath = active.path;
            if (!title) title = active.title;
        }
        if (!BLOCK_ID_RE.test(rootId)) return null;

        if (!notebookId || !docPath) {
            try {
                const docResp = await this.fetchKernelJson("/api/filetree/getDoc", {
                    id: rootId,
                    mode: 0,
                    size: 1,
                }, {signal: options.signal});
                const data = docResp?.data;
                if (data && typeof data === "object") {
                    if (!notebookId && typeof data.box === "string") notebookId = data.box.trim();
                    if (!docPath && typeof data.path === "string") docPath = data.path.trim();
                    if (!title && typeof data.docInfo?.name === "string") title = data.docInfo.name.trim();
                }
            } catch (err) {
                logger.warn("loadDocHierarchyContext getDoc fail", err);
            }
        }

        if (!notebookId || !docPath) return null;
        const parsed = parseHierarchyDocPath(docPath, notebookId, rootId);
        if (!parsed.valid) return null;

        const uniqueAncestorDirs = Array.from(new Set(parsed.ancestors.map((a) => a.parentListPath)));
        const [notebooks, siblings, children, ...ancestorDirLists] = await Promise.all([
            this.loadNotebooks().catch(() => [] as Array<{id: string; name: string}>),
            this.fetchHierarchyDirectory(notebookId, parsed.parentListPath, {signal: options.signal}),
            this.fetchHierarchyDirectory(notebookId, parsed.selfListPath, {signal: options.signal}),
            ...uniqueAncestorDirs.map((dirPath) =>
                this.fetchHierarchyDirectory(notebookId, dirPath, {signal: options.signal}),
            ),
        ]);

        const ancestorTitles: Record<string, string> = {};
        ancestorDirLists.forEach((list) => {
            list.forEach((entry) => {
                ancestorTitles[entry.id] = entry.title;
            });
        });
        const notebookName = notebooks.find((nb) => nb.id === notebookId)?.name || notebookId;

        return resolveHierarchySnapshot({
            docId: parsed.docId,
            title,
            path: parsed.path,
            notebookId,
            notebookName,
            siblings,
            children,
            ancestorTitles,
        }) as HierarchySnapshot;
    }

    public async openHierarchyTargetDoc(
        target: {id: string; title?: string},
        options: {position?: "right" | "bottom"; replaceCurrent?: boolean; closeOverlay?: () => void} = {},
    ): Promise<boolean> {
        const targetId = typeof target?.id === "string" ? target.id.trim() : "";
        if (!BLOCK_ID_RE.test(targetId)) return false;

        const useReplace = !options.position && (options.replaceCurrent ?? this.getSettings().hierarchyReplaceCurrentTab === true);
        const prevTab: Tab | undefined = !this.isMobile && useReplace ? this.getActiveTab() : undefined;

        if (typeof options.closeOverlay === "function") {
            try {
                options.closeOverlay();
            } catch { /* ignore */ }
        }

        let opened = false;
        if (this.isMobile) {
            opened = await this.mobileOpenDoc(targetId);
        } else {
            opened = await openDocumentOnDesktop({
                rootId: targetId,
                app: this.app,
                openTab,
                logger,
                ...(options.position ? {position: options.position} : {}),
            });
        }

        if (opened && prevTab && !this.isMobile) {
            try {
                const afterTab = this.getActiveTab();
                if (shouldRemovePreviousTab(prevTab, afterTab?.id)) {
                    (prevTab as any).parent?.removeTab?.(prevTab.id, false, false);
                }
            } catch (err) {
                logger.warn("replace current tab removeTab fail", err);
            }
        }

        if (opened) {
            void this.refreshSidebarHierarchyStrip();
        }
        return opened;
    }

    public async jumpHierarchyDirection(
        direction: "parent" | "prev" | "next" | "child",
        options: {position?: "right" | "bottom"; replaceCurrent?: boolean; closeOverlay?: () => void} = {},
    ): Promise<boolean> {
        const ctx = await this.loadDocHierarchyContext();
        if (!ctx || !ctx.valid) {
            showMessage(this.i18n.hierarchyNoActiveDoc || "请先在思源中打开一篇文档", 2200, "info");
            return false;
        }
        let target: {id: string; title?: string} | null = null;
        let boundaryMsg = "";
        if (direction === "parent") {
            target = ctx.parent;
            boundaryMsg = this.i18n.hierarchyAtRoot || "当前已是顶层文档（无父文档）";
        } else if (direction === "prev") {
            target = ctx.prevSibling;
            boundaryMsg = this.i18n.hierarchyAtFirst || "当前已是同级第一篇文档";
        } else if (direction === "next") {
            target = ctx.nextSibling;
            boundaryMsg = this.i18n.hierarchyAtLast || "当前已是同级最后一篇文档";
        } else if (direction === "child") {
            target = ctx.firstChild;
            boundaryMsg = this.i18n.hierarchyNoChildren || "当前文档暂无子文档";
        }
        if (!target) {
            showMessage(boundaryMsg, 2200, "info");
            return false;
        }
        return await this.openHierarchyTargetDoc(target, options);
    }

    public invalidateHierarchyCache(detail?: {cmd?: string; data?: any}): void {
        const cache = this.ensureHierarchyDirCache();
        if (!detail || !detail.cmd) {
            cache.clear();
            clearDocPreviewHierarchyCache();
            void this.refreshSidebarHierarchyStrip();
            return;
        }
        if (!isHierarchyInvalidationWsCmd(detail.cmd)) return;
        const notebookId = String(detail.data?.box || detail.data?.notebook || "").trim();
        cache.invalidate(notebookId ? {notebookId} : {});
        clearDocPreviewHierarchyCache(notebookId || undefined);
        void this.refreshSidebarHierarchyStrip();
    }

    public async refreshSidebarHierarchyStrip(container?: HTMLElement | null): Promise<void> {
        const root = container || this.sidebarElement;
        if (!root || !root.isConnected || this.isMobile || this.isUnloading) return;
        const strip = root.querySelector<HTMLElement>(".sw__sidebar-hierarchy-strip");
        if (!strip) return;

        const generation = (this.sidebarHierarchyGeneration || 0) + 1;
        this.sidebarHierarchyGeneration = generation;

        const ctx = await this.loadDocHierarchyContext().catch((): null => null);
        if (!strip.isConnected || generation !== this.sidebarHierarchyGeneration) return;

        const parentBtn = strip.querySelector<HTMLButtonElement>('[data-hnav="parent"]');
        const prevBtn = strip.querySelector<HTMLButtonElement>('[data-hnav="prev"]');
        const nextBtn = strip.querySelector<HTMLButtonElement>('[data-hnav="next"]');
        if (!parentBtn || !prevBtn || !nextBtn) return;

        if (!ctx || !ctx.valid) {
            strip.classList.add("fn__none");
            parentBtn.disabled = true;
            prevBtn.disabled = true;
            nextBtn.disabled = true;
            return;
        }
        strip.classList.remove("fn__none");

        parentBtn.disabled = !ctx.parent;
        parentBtn.title = ctx.parent
            ? `${this.i18n.hierarchyParent || "父文档"}: ${ctx.parent.title}`
            : (this.i18n.hierarchyAtRoot || "已是顶层文档");

        prevBtn.disabled = !ctx.prevSibling;
        prevBtn.title = ctx.prevSibling
            ? `${this.i18n.hierarchyPrev || "上一篇"}: ${ctx.prevSibling.title}`
            : (this.i18n.hierarchyAtFirst || "已是同级第一篇");

        nextBtn.disabled = !ctx.nextSibling;
        nextBtn.title = ctx.nextSibling
            ? `${this.i18n.hierarchyNext || "下一篇"}: ${ctx.nextSibling.title}`
            : (this.i18n.hierarchyAtLast || "已是同级最后一篇");
    }

    public async renderHierarchySearchMode(
        scrollElement: HTMLElement,
        searchInput: HTMLInputElement,
        needle: string,
        onClose: IOverlayClose,
    ): Promise<void> {
        const seq = (hierarchyRenderSeq.get(this) || 0) + 1;
        hierarchyRenderSeq.set(this, seq);
        const prevController = hierarchyInFlight.get(this);
        if (prevController) prevController.abort();
        const controller = new AbortController();
        hierarchyInFlight.set(this, controller);

        const box = ensureDocResultsBox.call(this, scrollElement, []);
        if (!box) return;
        const headerLabel = box.querySelector(".sw__window-label") as HTMLElement | null;
        if (headerLabel) headerLabel.textContent = `${this.i18n.hierarchyModeTitle || "层级脉络"} · ~`;
        const loadingEl = document.createElement("div");
        loadingEl.className = "sw__doc-status sw__doc-status--loading";
        loadingEl.textContent = this.i18n.docSearchPreviewLoading || "加载层级脉络中…";
        box.appendChild(loadingEl);
        mountDocPreviewPane.call(this, box, scrollElement);

        const rawAnchor = scrollElement.dataset.swHierarchyAnchorId || "";
        const anchorId = BLOCK_ID_RE.test(rawAnchor)
            ? rawAnchor
            : this.resolveActiveHierarchyLocation().rootId;
        const snapshot = anchorId
            ? await this.loadDocHierarchyContext({rootId: anchorId, signal: controller.signal}).catch((): null => null)
            : null;
        // 代际守卫：期间若又发起了新的层级脉络渲染（连按/长按下钻），旧快照直接丢弃。
        if (seq !== (hierarchyRenderSeq.get(this) || 0)) {
            loadingEl.remove();
            return;
        }
        if (!scrollElement.isConnected || !box.isConnected) return;
        const curKw = (searchInput.value || "").trim();
        if (!curKw.startsWith("~") && !curKw.startsWith("～")) return;

        loadingEl.remove();
        box.querySelector(".sw__hierarchy-groups")?.remove();
        box.querySelector(".sw__doc-status")?.remove();

        if (!snapshot || !snapshot.valid) {
            const empty = document.createElement("div");
            empty.className = "sw__doc-status sw__doc-status--empty";
            empty.textContent = this.i18n.hierarchyNoActiveDoc || "请先打开一篇文档，或在搜索结果按 Ctrl+K 查看层级脉络";
            box.appendChild(empty);
            return;
        }

        if (headerLabel) {
            const crumbNames = snapshot.breadcrumbs.map((b: {title: string}) => b.title).slice(-3).join(" › ");
            headerLabel.textContent = `${this.i18n.hierarchyModeTitle || "层级脉络"} · ${crumbNames}`;
        }

        const groupsWrap = document.createElement("div");
        groupsWrap.className = "sw__hierarchy-groups sw__doc-grid";
        let digitIdx = 0;
        let currentRowEl: HTMLElement | null = null;
        let firstRowEl: HTMLElement | null = null;

        const appendRow = (
            parentContainer: HTMLElement,
            entry: {id: string; title: string; hasChildren?: boolean; subFileCount?: number},
            roleTag: string,
            isCurrent = false,
        ) => {
            const row = document.createElement("button");
            row.type = "button";
            row.className = `sw__doc-item sw__hierarchy-row${isCurrent ? " is-current" : ""}`;
            row.dataset.rootId = entry.id;
            row.dataset.swDocKey = entry.id;
            row.dataset.title = entry.title;
            row.dataset.hasChildren = entry.hasChildren ? "1" : "0";
            if (digitIdx < 9) {
                digitIdx += 1;
                row.dataset.swDigit = String(digitIdx);
            }
            const titleEl = document.createElement("span");
            titleEl.className = "sw__doc-title";
            titleEl.textContent = entry.title;
            const metaEl = document.createElement("span");
            metaEl.className = "sw__doc-path sw__hierarchy-tag";
            metaEl.textContent = roleTag + (entry.subFileCount && entry.subFileCount > 0 ? ` · ${entry.subFileCount} 子篇` : "");
            row.append(titleEl, metaEl);
            row.addEventListener("click", (ev) => {
                void this.openHierarchyTargetDoc(
                    {id: entry.id, title: entry.title},
                    ev.shiftKey ? {position: "right", closeOverlay: onClose} : {closeOverlay: onClose},
                );
            });
            row.addEventListener("keydown", (ev) => {
                if (ev.key === "ArrowLeft" && snapshot.parent?.id) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    scrollElement.dataset.swHierarchyAnchorId = snapshot.parent.id;
                    searchInput.value = "~";
                    void this.renderHierarchySearchMode(scrollElement, searchInput, "", onClose);
                } else if (ev.key === "ArrowRight" && (entry.hasChildren || entry.id !== snapshot.docId)) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    scrollElement.dataset.swHierarchyAnchorId = entry.id;
                    searchInput.value = "~";
                    void this.renderHierarchySearchMode(scrollElement, searchInput, "", onClose);
                } else if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    void this.openHierarchyTargetDoc({id: entry.id, title: entry.title}, {position: "right", closeOverlay: onClose});
                }
            });
            parentContainer.appendChild(row);
            if (!firstRowEl) firstRowEl = row;
            if (isCurrent) currentRowEl = row;
        };

        const addSection = (sectionTitle: string, rows: Array<{entry: any; tag: string; current?: boolean}>) => {
            if (rows.length === 0) return;
            const secTitle = document.createElement("div");
            secTitle.className = "sw__window-label sw__hierarchy-section-label";
            secTitle.textContent = sectionTitle;
            groupsWrap.appendChild(secTitle);
            rows.forEach((r) => appendRow(groupsWrap, r.entry, r.tag, Boolean(r.current)));
        };

        const parentList = snapshot.parent ? filterHierarchyEntries([snapshot.parent], needle) : [];
        addSection(`↑ ${this.i18n.hierarchyParent || "父文档"}`, parentList.map((entry: any) => ({entry, tag: "父级"})));

        const siblingList = filterHierarchyEntries(snapshot.siblings, needle);
        addSection(
            `${this.i18n.hierarchySiblings || "同级文档"} (${siblingList.length})`,
            siblingList.map((entry: any) => ({
                entry,
                tag: entry.id === snapshot.docId
                    ? "当前"
                    : entry.id === snapshot.prevSibling?.id
                        ? "上一篇"
                        : entry.id === snapshot.nextSibling?.id
                            ? "下一篇"
                            : "同级",
                current: entry.id === snapshot.docId,
            })),
        );

        const childList = filterHierarchyEntries(snapshot.children, needle);
        addSection(
            `↓ ${this.i18n.hierarchyChildren || "子文档"} (${childList.length})`,
            childList.map((entry: any) => ({entry, tag: "子文档"})),
        );

        if (!firstRowEl) {
            const empty = document.createElement("div");
            empty.className = "sw__doc-status sw__doc-status--empty";
            empty.textContent = this.i18n.hierarchyNoMatch || "无匹配的层级文档";
            box.appendChild(empty);
            return;
        }
        box.appendChild(groupsWrap);
        mountDocPreviewPane.call(this, box, scrollElement);
        const previewTarget = currentRowEl || firstRowEl;
        if (previewTarget) {
            previewTabOrDoc.call(this, scrollElement, previewTarget, true);
        }
    }
}
