import {Dialog} from "siyuan";
import {logger} from "../logger";
import {BLOCK_ID_RE} from "../constants";
import {parseHierarchyDocPath} from "../hierarchy-nav-model";
import {
    buildDocTreeRows,
    docNodeKey,
    isDocTreeOpenIntent,
    makeDocNode,
    makeNotebookNode,
    mergeDocTreeExpansion,
    moveDocTreeFocus,
    notebookNodeKey,
    planDocTreePathExpansion,
    setDocTreeManualExpansion,
    SIDE_MODES,
} from "../doc-tree-model";
import {isDocPreviewPinned, mountDocPreviewPane, previewHierarchyDocInPane} from "../doc-search-ui";
import {type ISwSettings, type ISpeedSwitchHost, type Tab} from "./plugin-types";

type SideMode = "tree" | "panel";

interface DocTreeRowNode {
    key: string;
    kind: "notebook" | "doc";
    id: string;
    notebookId: string;
    title: string;
    listPath: string;
    hasChildren: boolean;
    subFileCount: number;
    loaded: boolean;
    loading: boolean;
    children: string[];
}

interface DocTreeFocusInfo {
    rootId: string;
    notebookId: string;
    title: string;
    path: string;
    notebookName?: string;
}

interface DocTreeSyncTarget {
    rootId: string;
    title?: string;
    notebookId?: string;
}

interface DocTreeState {
    dialog: Dialog;
    dock: HTMLElement;
    scrollElement: HTMLElement | null;
    treeEl: HTMLElement | null;
    listEl: HTMLElement | null;
    statusEl: HTMLElement | null;
    noticeEl: HTMLElement | null;
    filterInput: HTMLInputElement | null;
    mode: SideMode;
    notebooksLoaded: boolean;
    notebooksLoading: boolean;
    notebooksPromise: Promise<void> | null;
    notebooks: string[];
    nodes: Map<string, DocTreeRowNode>;
    expanded: Set<string>;
    manualExpanded: Set<string>;
    autoExpanded: Set<string>;
    selectedKey: string;
    previewKey: string;
    filter: string;
    focusRootId: string;
    focusTitle: string;
    lastDoc: DocTreeFocusInfo | null;
    syncSeq: number;
    syncTimer: number | null;
    syncAbort: AbortController | null;
    treeTakeover: boolean;
    treeInteractionBound: boolean;
    disposed: boolean;
    controllers: Map<string, AbortController>;
    loadSeq: Map<string, number>;
    openSeq: number;
    statusText: string;
}

// 会话内记住「文档树 / 面板」选择：切页签不覆盖用户手选，重开切换器仍保留。
let preferredSideMode: SideMode = SIDE_MODES.TREE as SideMode;

const states = new WeakMap<Dialog, DocTreeState>();

function escapeHtml(value: unknown): string {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function lastPathSegment(listPath: string): string {
    const parts = String(listPath || "/").split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    return last.toLowerCase().endsWith(".sy") ? last.slice(0, -3) : last;
}

function buildState(dialog: Dialog, dock: HTMLElement, scrollElement: HTMLElement | null): DocTreeState {
    return {
        dialog,
        dock,
        scrollElement,
        treeEl: null,
        listEl: null,
        statusEl: null,
        noticeEl: null,
        filterInput: null,
        mode: preferredSideMode,
        notebooksLoaded: false,
        notebooksLoading: false,
        notebooksPromise: null,
        notebooks: [],
        nodes: new Map(),
        expanded: new Set(),
        manualExpanded: new Set(),
        autoExpanded: new Set(),
        selectedKey: "",
        previewKey: "",
        filter: "",
        focusRootId: "",
        focusTitle: "",
        lastDoc: null,
        syncSeq: 0,
        syncTimer: null,
        syncAbort: null,
        treeTakeover: false,
        treeInteractionBound: false,
        disposed: false,
        controllers: new Map(),
        loadSeq: new Map(),
        openSeq: 0,
        statusText: "",
    };
}

function ensureCollapseToggle(host: ISpeedSwitchHost, state: DocTreeState): void {
    let toggle = state.dock.querySelector<HTMLButtonElement>(".sw__dock-toggle");
    if (!toggle) {
        toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "sw__dock-toggle b3-tooltips b3-tooltips__e";
        state.dock.insertBefore(toggle, state.dock.firstChild);
        toggle.addEventListener("click", () => {
            const collapsed = !state.dock.classList.contains("sw__dock--collapsed");
            state.dock.classList.toggle("sw__dock--collapsed", collapsed);
            syncToggleState(host, toggle!, collapsed);
        });
    }
    syncToggleState(host, toggle, state.dock.classList.contains("sw__dock--collapsed"));
}

function syncToggleState(host: ISpeedSwitchHost, toggle: HTMLButtonElement, collapsed: boolean): void {
    toggle.setAttribute("aria-label", collapsed
        ? (host.i18n.expandDock || "展开侧栏")
        : (host.i18n.collapseDock || "收起侧栏"));
    toggle.innerHTML = `<svg><use xlink:href="#${collapsed ? "iconRight" : "iconLeft"}"></use></svg>`;
}

function ensureModeSwitch(host: ISpeedSwitchHost, state: DocTreeState): HTMLElement {
    let bar = state.dock.querySelector<HTMLElement>(".sw__side-mode");
    if (bar) return bar;
    bar = document.createElement("div");
    bar.className = "sw__side-mode";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", host.i18n.docTreeSideViews || "左栏视图");

    const makeButton = (mode: SideMode, label: string, icon: string): HTMLButtonElement => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sw__side-mode-btn";
        btn.dataset.sideMode = mode;
        btn.setAttribute("aria-pressed", "false");
        btn.innerHTML = `<svg aria-hidden="true"><use xlink:href="#${icon}"></use></svg><span>${escapeHtml(label)}</span>`;
        btn.addEventListener("click", () => {
            if (mode === SIDE_MODES.PANEL && state.dock.querySelectorAll(".sw__dock-item").length === 0) {
                state.statusText = host.i18n.docTreePanelEmpty || "当前没有可用面板，已保留文档树";
                renderStatus(host, state);
                return;
            }
            preferredSideMode = mode;
            state.mode = mode;
            applySideMode(host, state);
        });
        return btn;
    };

    bar.append(
        makeButton(SIDE_MODES.TREE as SideMode, host.i18n.docTreeSideTree || "文档树", "iconFolder"),
        makeButton(SIDE_MODES.PANEL as SideMode, host.i18n.docTreeSidePanel || "面板", "iconDock"),
    );
    state.dock.insertBefore(bar, state.dock.firstChild);
    return bar;
}

function applySideMode(host: ISpeedSwitchHost, state: DocTreeState): void {
    const isTree = state.mode === SIDE_MODES.TREE;
    state.dock.classList.toggle("sw__dock--tree", isTree);
    state.dock.querySelectorAll<HTMLButtonElement>(".sw__side-mode-btn").forEach((btn) => {
        const selected = btn.dataset.sideMode === state.mode;
        btn.setAttribute("aria-pressed", selected ? "true" : "false");
        btn.tabIndex = 0;
    });
    if (state.treeEl) state.treeEl.classList.toggle("fn__none", !isTree);
    if (!isTree) {
        state.statusText = "";
        renderStatus(host, state);
    } else if (!state.notebooksLoaded) {
        void loadNotebooks(host, state, false);
    }
}

function ensureTreeDom(host: ISpeedSwitchHost, state: DocTreeState): void {
    if (state.treeEl && state.dock.contains(state.treeEl)) return;
    let rail = state.dock.querySelector<HTMLButtonElement>(".sw__doc-tree-rail");
    if (!rail) {
        rail = document.createElement("button");
        rail.type = "button";
        rail.className = "sw__doc-tree-rail";
        rail.setAttribute("aria-label", host.i18n.docTreeExpandNode || "展开文档树");
        rail.innerHTML = `<svg aria-hidden="true"><use xlink:href="#iconFolder"></use></svg><span>${escapeHtml(host.i18n.docTreeSideTree || "文档树")}</span>`;
        rail.addEventListener("click", () => {
            const toggle = state.dock.querySelector<HTMLButtonElement>(".sw__dock-toggle");
            if (state.dock.classList.contains("sw__dock--collapsed")) toggle?.click();
        });
        state.dock.appendChild(rail);
    }
    const tree = document.createElement("div");
    tree.className = "sw__doc-tree";
    tree.setAttribute("data-sw-doc-tree", "1");

    const searchWrap = document.createElement("div");
    searchWrap.className = "sw__doc-tree-search";
    const searchIcon = document.createElement("svg");
    searchIcon.setAttribute("aria-hidden", "true");
    searchIcon.innerHTML = '<use xlink:href="#iconSearch"></use>';
    const input = document.createElement("input");
    input.type = "search";
    input.className = "b3-text-field sw__doc-tree-filter";
    input.placeholder = host.i18n.docTreeFilterPlaceholder || "筛选已展开的文档";
    input.setAttribute("aria-label", host.i18n.docTreeFilterPlaceholder || "筛选已展开的文档");
    input.autocomplete = "off";
    input.spellcheck = false;
    input.addEventListener("input", () => {
        state.filter = input.value;
        renderTree(host, state);
    });
    input.addEventListener("keydown", (event: KeyboardEvent) => {
        if (event.isComposing || event.keyCode === 229) return;
        if (event.key === "Escape" && input.value) {
            event.preventDefault();
            event.stopPropagation();
            input.value = "";
            state.filter = "";
            renderTree(host, state);
            return;
        }
        if (event.key === "Enter") {
            const first = state.listEl?.querySelector<HTMLElement>(".sw__doc-tree-row");
            if (first) {
                event.preventDefault();
                selectRow(host, state, first.dataset.key || "");
            }
        }
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "sw__doc-tree-filter-clear fn__none";
    clear.setAttribute("aria-label", host.i18n.cancel || "清除");
    clear.innerHTML = '<svg><use xlink:href="#iconClose"></use></svg>';
    clear.addEventListener("click", () => {
        input.value = "";
        state.filter = "";
        clear.classList.add("fn__none");
        renderTree(host, state);
        input.focus();
    });
    input.addEventListener("input", () => {
        clear.classList.toggle("fn__none", input.value === "");
    });
    searchWrap.append(searchIcon, input, clear);

    const list = document.createElement("div");
    list.className = "sw__doc-tree-list";
    list.setAttribute("role", "tree");
    list.setAttribute("aria-label", host.i18n.docTreeAria || "文档树");

    const notice = document.createElement("div");
    notice.className = "sw__doc-tree-notice fn__none";
    notice.setAttribute("role", "status");

    const status = document.createElement("div");
    status.className = "sw__doc-tree-status fn__none";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    tree.append(searchWrap, list, notice, status);
    state.dock.appendChild(tree);
    state.treeEl = tree;
    state.listEl = list;
    state.noticeEl = notice;
    state.statusEl = status;
    state.filterInput = input;
}

function setNotice(host: ISpeedSwitchHost, state: DocTreeState, text: string): void {
    if (!state.noticeEl) return;
    state.noticeEl.textContent = text;
    state.noticeEl.classList.toggle("fn__none", !text);
}

function renderStatus(host: ISpeedSwitchHost, state: DocTreeState): void {
    if (!state.statusEl) return;
    state.statusEl.textContent = state.statusText;
    state.statusEl.classList.toggle("fn__none", !state.statusText);
}

function nodeLabel(host: ISpeedSwitchHost, node: DocTreeRowNode): string {
    return node.kind === "notebook"
        ? (host.i18n.docTreeNotebook || "笔记本")
        : (host.i18n.docTreeDoc || "文档");
}

function renderTree(host: ISpeedSwitchHost, state: DocTreeState): void {
    if (!state.listEl || state.disposed) return;
    const rows = buildDocTreeRows({
        notebooks: state.notebooks,
        nodes: state.nodes,
        expanded: state.expanded,
        filter: state.filter,
        selectedKey: state.selectedKey,
        previewKey: state.previewKey,
    });
    state.listEl.textContent = "";

    if (rows.length === 0) {
        const empty = document.createElement("div");
        empty.className = "sw__doc-tree-empty";
        empty.textContent = state.filter
            ? (host.i18n.docTreeNoMatch || "没有匹配的文档")
            : (host.i18n.docTreeEmpty || "暂无文档");
        state.listEl.appendChild(empty);
        renderStatus(host, state);
        return;
    }

    const fragment = document.createDocumentFragment();
    for (const row of rows) {
        fragment.appendChild(createRow(host, state, row));
    }
    state.listEl.appendChild(fragment);
    renderStatus(host, state);
    if (!state.listEl.querySelector<HTMLElement>('.sw__doc-tree-row[tabindex="0"]')) {
        const first = state.listEl.querySelector<HTMLElement>(".sw__doc-tree-row");
        if (first) first.tabIndex = 0;
    }
    queueMicrotask(() => {
        if (!state.listEl || state.disposed || !state.selectedKey) return;
        const active = findRow(state, state.selectedKey);
        if (active && typeof (active as any).scrollIntoView === "function") {
            (active as any).scrollIntoView({block: "nearest"});
        }
    });
}

function findRow(state: DocTreeState, key: string): HTMLElement | null {
    if (!state.listEl) return null;
    return Array.from(state.listEl.querySelectorAll<HTMLElement>(".sw__doc-tree-row"))
        .find((row) => row.dataset.key === key) || null;
}

function focusedRowKey(state: DocTreeState): string {
    const doc = state.dialog.element.ownerDocument;
    const active = doc?.activeElement as HTMLElement | null;
    if (!active || !state.listEl?.contains(active)) return "";
    return active.closest<HTMLElement>(".sw__doc-tree-row")?.dataset.key || "";
}

function restoreTreeFocus(state: DocTreeState, key: string): void {
    if (!key) return;
    const doc = state.dialog.element.ownerDocument;
    const active = doc?.activeElement;
    if (active && active !== doc.body && !state.listEl?.contains(active)) return;
    findRow(state, key)?.focus({preventScroll: true});
}

function createRow(host: ISpeedSwitchHost, state: DocTreeState, row: any): HTMLElement {
    const node = row.node as DocTreeRowNode;
    const el = document.createElement("div");
    el.className = "sw__doc-tree-row";
    el.classList.toggle("is-selected", row.selected === true);
    el.classList.toggle("is-previewing", row.previewing === true);
    el.classList.toggle("is-loading", node.loading === true);
    el.dataset.key = node.key;
    el.dataset.kind = node.kind;
    el.dataset.depth = String(row.depth);
    el.style.setProperty("--sw-doc-tree-depth", String(Math.min(row.depth, 8)));
    el.setAttribute("role", "treeitem");
    el.setAttribute("aria-level", String(row.depth + 1));
    el.setAttribute("aria-selected", row.selected ? "true" : "false");
    if (node.hasChildren) el.setAttribute("aria-expanded", row.expanded ? "true" : "false");
    el.tabIndex = row.selected ? 0 : -1;

    if (node.hasChildren) {
        const twisty = document.createElement("button");
        twisty.type = "button";
        twisty.className = "sw__doc-tree-twisty";
        twisty.tabIndex = -1;
        twisty.setAttribute("aria-label", `${row.expanded ? (host.i18n.docTreeCollapseNode || "收起") : (host.i18n.docTreeExpandNode || "展开")} ${node.title}`);
        twisty.innerHTML = `<svg aria-hidden="true"><use xlink:href="#${row.expanded ? "iconDown" : "iconRight"}"></use></svg>`;
        twisty.addEventListener("click", (event) => {
            event.stopPropagation();
            toggleNode(host, state, node.key);
        });
        el.appendChild(twisty);
    } else {
        const spacer = document.createElement("span");
        spacer.className = "sw__doc-tree-twisty sw__doc-tree-twisty--empty";
        spacer.setAttribute("aria-hidden", "true");
        el.appendChild(spacer);
    }

    const icon = document.createElement("span");
    icon.className = "sw__doc-tree-icon";
    icon.innerHTML = `<svg aria-hidden="true"><use xlink:href="#${node.kind === "notebook" ? "iconNotebook" : "iconFile"}"></use></svg>`;
    const title = document.createElement("span");
    title.className = "sw__doc-tree-title";
    title.textContent = node.title;
    title.title = node.title;
    const meta = document.createElement("span");
    meta.className = "sw__doc-tree-meta";
    if (row.previewing) {
        const badge = document.createElement("span");
        badge.className = "sw__doc-tree-badge";
        badge.textContent = host.i18n.docTreePreviewing || "速览";
        meta.appendChild(badge);
    } else if (node.loading) {
        const badge = document.createElement("span");
        badge.className = "sw__doc-tree-loading";
        badge.innerHTML = '<svg aria-hidden="true" class="sw__spin"><use xlink:href="#iconRefresh"></use></svg>';
        meta.appendChild(badge);
    } else if (node.kind === "doc" && node.subFileCount > 0) {
        const count = document.createElement("span");
        count.className = "sw__doc-tree-count";
        count.textContent = String(node.subFileCount);
        meta.appendChild(count);
    }
    el.append(icon, title, meta);
    el.setAttribute("aria-label", `${nodeLabel(host, node)} ${node.title}`);

    el.addEventListener("click", (event) => {
        if ((event.target as HTMLElement)?.closest(".sw__doc-tree-twisty")) return;
        if (node.kind === "notebook") {
            toggleNode(host, state, node.key);
            return;
        }
        selectRow(host, state, node.key);
        if (event.ctrlKey || event.metaKey) {
            openNode(host, state, node);
        }
    });
    el.addEventListener("dblclick", (event) => {
        if ((event.target as HTMLElement)?.closest(".sw__doc-tree-twisty")) return;
        if (node.kind !== "doc") return;
        event.preventDefault();
        openNode(host, state, node);
    });
    el.addEventListener("keydown", (event: KeyboardEvent) => {
        if (event.isComposing || event.keyCode === 229) return;
        if (event.key === "Enter") {
            event.preventDefault();
            if (node.kind === "notebook") {
                toggleNode(host, state, node.key);
            } else if (isDocTreeOpenIntent(event)) {
                openNode(host, state, node);
            } else {
                selectRow(host, state, node.key);
            }
            return;
        }
        if (event.key === " ") {
            event.preventDefault();
            toggleNode(host, state, node.key);
            return;
        }
        const rows = state.listEl
            ? Array.from(state.listEl.querySelectorAll<HTMLElement>(".sw__doc-tree-row")).map((rowEl) => ({
                key: rowEl.dataset.key || "",
                depth: Number(rowEl.dataset.depth) || 0,
                hasChildren: rowEl.getAttribute("aria-expanded") !== null,
                expanded: rowEl.getAttribute("aria-expanded") === "true",
            }))
            : [];
        if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = moveDocTreeFocus(rows, node.key, event.key);
        if (next.toggle === "expand") {
            expandNode(host, state, node.key);
        } else if (next.toggle === "collapse") {
            collapseNode(host, state, node.key);
        }
        if (next.key && next.key !== node.key) {
            focusRow(state, next.key);
        }
    });
    return el;
}

function focusRow(state: DocTreeState, key: string): void {
    const el = findRow(state, key);
    el?.focus({preventScroll: true});
}

function applyDocTreeExpansion(state: DocTreeState, result: ReturnType<typeof mergeDocTreeExpansion>): void {
    state.manualExpanded = result.manualExpanded;
    state.autoExpanded = result.autoExpanded;
    state.expanded = result.expanded;
}

function clearDocTreeSyncTimer(state: DocTreeState): void {
    if (state.syncTimer !== null) {
        window.clearTimeout(state.syncTimer);
        state.syncTimer = null;
    }
}

function abortDocTreeSync(state: DocTreeState): void {
    if (state.syncAbort) {
        try { state.syncAbort.abort(); } catch { /* ignore */ }
        state.syncAbort = null;
    }
}

function toggleNode(host: ISpeedSwitchHost, state: DocTreeState, key: string): void {
    if (state.expanded.has(key)) collapseNode(host, state, key);
    else expandNode(host, state, key);
}

function collapseNode(host: ISpeedSwitchHost, state: DocTreeState, key: string): void {
    applyDocTreeExpansion(state, setDocTreeManualExpansion(state.manualExpanded, state.autoExpanded, key, false));
    renderTree(host, state);
    focusRow(state, key);
}

function expandNode(host: ISpeedSwitchHost, state: DocTreeState, key: string): void {
    const node = state.nodes.get(key);
    if (!node) return;
    applyDocTreeExpansion(state, setDocTreeManualExpansion(state.manualExpanded, state.autoExpanded, key, true));
    renderTree(host, state);
    focusRow(state, key);
    if (!node.loaded && !node.loading) {
        void loadDirectory(host, state, node);
    }
}

function selectRow(host: ISpeedSwitchHost, state: DocTreeState, key: string): void {
    const node = state.nodes.get(key);
    if (!node || node.kind !== "doc") return;
    state.selectedKey = key;
    state.previewKey = key;
    state.statusText = "";
    markSelection(host, state, key);
    focusRow(state, key);
    previewNode(host, state, node);
}

function markSelection(host: ISpeedSwitchHost, state: DocTreeState, key: string): void {
    if (!state.listEl) return;
    state.listEl.querySelectorAll<HTMLElement>(".sw__doc-tree-row").forEach((row) => {
        const selected = row.dataset.key === key;
        row.classList.toggle("is-selected", selected);
        row.classList.toggle("is-previewing", selected);
        row.setAttribute("aria-selected", selected ? "true" : "false");
        row.tabIndex = selected ? 0 : -1;
        const meta = row.querySelector<HTMLElement>(".sw__doc-tree-meta");
        if (!meta) return;
        meta.querySelector(".sw__doc-tree-badge")?.remove();
        if (selected) {
            const badge = document.createElement("span");
            badge.className = "sw__doc-tree-badge";
            badge.textContent = host.i18n?.docTreePreviewing || "速览";
            meta.appendChild(badge);
        }
    });
}

function openNode(host: ISpeedSwitchHost, state: DocTreeState, node: DocTreeRowNode): void {
    if (node.kind !== "doc" || !BLOCK_ID_RE.test(node.id)) return;
    const seq = ++state.openSeq;
    state.selectedKey = node.key;
    state.previewKey = node.key;
    renderTree(host, state);
    void host.openHierarchyTargetDoc({id: node.id, title: node.title}, {
        closeOverlay: () => {
            if (state.openSeq === seq && state.dialog.element.isConnected) state.dialog.destroy();
        },
    }).catch((err) => logger.warn("doc tree open fail", err));
}

function previewNode(host: ISpeedSwitchHost, state: DocTreeState, node: DocTreeRowNode): void {
    if (!state.scrollElement || !BLOCK_ID_RE.test(node.id)) return;
    const box = state.scrollElement.querySelector<HTMLElement>(".sw__tab-preview, .sw__doc-results");
    if (!box) {
        state.statusText = host.i18n.docTreePreviewUnavailable || "窗口较窄，速览仅在宽屏显示";
        renderStatus(host, state);
        return;
    }
    const measured = state.scrollElement.clientWidth
        || state.scrollElement.parentElement?.clientWidth
        || window.innerWidth
        || 0;
    if (measured < 600) {
        state.statusText = host.i18n.docTreePreviewUnavailable || "窗口较窄，速览仅在宽屏显示";
        renderStatus(host, state);
        return;
    }
    try {
        // 左树占用一列后内容区略窄于 680；宽度足够时仍按三栏展示，速览列由 CSS 自适应。
        mountDocPreviewPane.call(host as any, box, state.scrollElement, Math.max(measured, 720));
        previewHierarchyDocInPane.call(host as any, state.scrollElement, node.id, node.title);
    } catch (err) {
        logger.warn("doc tree preview fail", err);
        state.statusText = host.i18n.docTreePreviewFailed || "速览加载失败，可直接双击打开";
        renderStatus(host, state);
    }
}

function loadNotebooks(host: ISpeedSwitchHost, state: DocTreeState, rerender = true): Promise<void> {
    if (state.notebooksLoaded || state.disposed) return Promise.resolve();
    if (state.notebooksPromise) return state.notebooksPromise;
    state.notebooksLoading = true;
    state.statusText = host.i18n.docTreeLoading || "正在加载…";
    renderStatus(host, state);
    const task = (async () => {
        try {
            const notebooks = await host.loadNotebooks();
            if (state.disposed) return;
            state.nodes.clear();
            state.notebooks = [];
            for (const notebook of notebooks) {
                const node = makeNotebookNode(notebook) as DocTreeRowNode | null;
                if (!node) continue;
                state.nodes.set(node.key, node);
                state.notebooks.push(node.key);
            }
            state.notebooksLoaded = true;
            state.statusText = state.notebooks.length === 0
                ? (host.i18n.docTreeEmpty || "暂无文档")
                : "";
            if (rerender) renderTree(host, state);
            else renderStatus(host, state);
        } catch (err) {
            logger.warn("doc tree load notebooks fail", err);
            state.statusText = host.i18n.docTreeLoadFailed || "目录加载失败";
            renderStatus(host, state);
        } finally {
            state.notebooksLoading = false;
            state.notebooksPromise = null;
        }
    })();
    state.notebooksPromise = task;
    return task;
}

async function loadDirectory(host: ISpeedSwitchHost, state: DocTreeState, node: DocTreeRowNode, externalSignal?: AbortSignal): Promise<void> {
    if (state.disposed || node.kind === "doc" && !node.listPath) return;
    const loadKey = node.key;
    const seq = (state.loadSeq.get(loadKey) || 0) + 1;
    state.loadSeq.set(loadKey, seq);
    const previous = state.controllers.get(loadKey);
    if (previous) previous.abort();
    const controller = new AbortController();
    if (externalSignal) {
        if (externalSignal.aborted) controller.abort();
        else externalSignal.addEventListener("abort", () => controller.abort(), {once: true});
    }
    state.controllers.set(loadKey, controller);
    const focusKey = focusedRowKey(state);
    node.loading = true;
    renderTree(host, state);
    restoreTreeFocus(state, focusKey);
    try {
        const listPath = node.kind === "notebook" ? "/" : node.listPath;
        const entries = await host.fetchHierarchyDirectory(node.notebookId, listPath, {signal: controller.signal});
        if (state.disposed || state.loadSeq.get(loadKey) !== seq) return;
        const keys: string[] = [];
        for (const entry of entries || []) {
            const child = makeDocNode(entry) as DocTreeRowNode | null;
            if (!child) continue;
            const existing = state.nodes.get(child.key);
            if (existing) {
                existing.title = child.title;
                existing.listPath = child.listPath;
                existing.hasChildren = child.hasChildren;
                existing.subFileCount = child.subFileCount;
            } else {
                state.nodes.set(child.key, child);
            }
            keys.push(child.key);
        }
        node.children = keys;
        node.loaded = true;
        node.loading = false;
        state.controllers.delete(loadKey);
        renderTree(host, state);
        restoreTreeFocus(state, focusKey);
    } catch (err: any) {
        if (state.disposed || state.loadSeq.get(loadKey) !== seq) return;
        node.loading = false;
        if (err?.name === "AbortError") {
            renderTree(host, state);
            restoreTreeFocus(state, focusKey);
            return;
        }
        state.statusText = host.i18n.docTreeLoadFailed || "目录加载失败";
        renderStatus(host, state);
        renderTree(host, state);
        restoreTreeFocus(state, focusKey);
        if (err?.name !== "AbortError") logger.warn("doc tree load directory fail", err);
    }
}

async function ensureDirectoryFor(
    host: ISpeedSwitchHost,
    state: DocTreeState,
    notebookId: string,
    listPath: string,
    parentKey: string,
    token: number,
    signal?: AbortSignal,
): Promise<void> {
    const parent = state.nodes.get(parentKey);
    if (!parent) return;
    if (parent.loaded) return;
    await loadDirectory(host, state, parent, signal);
    if (state.disposed || state.syncSeq !== token) return;
}

async function focusDoc(
    host: ISpeedSwitchHost,
    state: DocTreeState,
    info: DocTreeFocusInfo,
    token: number,
    signal?: AbortSignal,
    previewSelection = true,
): Promise<void> {
    if (!info.rootId || !info.notebookId || !info.path) return;
    const parsed = parseHierarchyDocPath(info.path, info.notebookId, info.rootId);
    if (!parsed || !parsed.valid) return;
    const plan = planDocTreePathExpansion(parsed);
    if (!plan) return;

    if (!state.notebooks.find((key) => key === notebookNodeKey(plan.notebookId))) {
        const node = makeNotebookNode({id: plan.notebookId, name: info.notebookName || plan.notebookId}) as DocTreeRowNode | null;
        if (node) {
            state.nodes.set(node.key, node);
            state.notebooks.push(node.key);
        }
    }
    const notebookKey = notebookNodeKey(plan.notebookId);
    const notebook = state.nodes.get(notebookKey);
    if (!notebook) return;
    if (!notebook.loaded) {
        await loadDirectory(host, state, notebook, signal);
        if (state.disposed || state.syncSeq !== token) return;
    }
    for (const listPath of plan.listPaths) {
        if (listPath === "/") continue;
        const parentId = lastPathSegment(listPath);
        const parentKey = docNodeKey(plan.notebookId, parentId);
        await ensureDirectoryFor(host, state, plan.notebookId, listPath, parentKey, token, signal);
        if (state.disposed || state.syncSeq !== token) return;
    }
    const targetKey = plan.selectedKey;
    if (!state.nodes.has(targetKey)) {
        const target = makeDocNode({
            id: plan.docId,
            notebookId: plan.notebookId,
            title: info.title || plan.docId,
            path: parsed.selfListPath,
            subFileCount: 0,
        }) as DocTreeRowNode | null;
        if (target) state.nodes.set(target.key, target);
    }
    applyDocTreeExpansion(state, mergeDocTreeExpansion(
        state.manualExpanded,
        state.autoExpanded,
        [notebookKey, ...plan.expandKeys],
    ));
    state.selectedKey = targetKey;
    state.focusRootId = info.rootId;
    state.focusTitle = info.title;
    state.lastDoc = {...info};
    state.statusText = "";
    renderTree(host, state);
    const target = state.nodes.get(targetKey);
    // 中栏卡片联动只同步左树，右栏速览由 previewTabOrDoc 单一主链路负责；
    // 页签同步等后台定位也不得覆盖用户已固定的预览窗格。
    if (target && previewSelection && !isDocPreviewPinned(state.scrollElement)) previewNode(host, state, target);
}

async function focusDocTreeTarget(
    host: ISpeedSwitchHost,
    state: DocTreeState,
    token: number,
    target: DocTreeSyncTarget,
    previewSelection = true,
): Promise<void> {
    abortDocTreeSync(state);
    const controller = new AbortController();
    state.syncAbort = controller;
    let info: DocTreeFocusInfo | null = null;
    try {
        const active = host.resolveActiveHierarchyLocation();
        if (active.rootId === target.rootId && active.path && active.notebookId) {
            info = {
                rootId: active.rootId,
                notebookId: active.notebookId,
                title: active.title,
                path: active.path,
            };
        } else {
            const snapshot = await host.loadDocHierarchyContext({rootId: target.rootId, signal: controller.signal});
            if (snapshot?.valid) {
                info = {
                    rootId: snapshot.docId,
                    notebookId: snapshot.notebookId,
                    title: snapshot.title,
                    path: snapshot.path,
                    notebookName: snapshot.notebookName,
                };
            }
        }
    } catch (err: any) {
        if (err?.name !== "AbortError") logger.warn("doc tree resolve active doc fail", err);
    }
    if (state.disposed || state.syncSeq !== token || !info) return;
    if (target.title) info.title = target.title;
    if (!info.notebookId && target.notebookId) info.notebookId = target.notebookId;
    if (!state.notebooksLoaded) await loadNotebooks(host, state);
    if (state.disposed || state.syncSeq !== token) return;
    await focusDoc(host, state, info, token, controller.signal, previewSelection);
}

/**
 * 挂载左栏文档树：文档树为默认，保留原面板列表与原收起图标条。
 */
export class DocTreeRuntime {
    public mountSwitcherDocTree(this: ISpeedSwitchHost, dialog: Dialog, settings: ISwSettings, activeTab: Tab | undefined): void {
        const dock = dialog.element.querySelector<HTMLElement>(".sw__dock");
        if (!dock) return;
        if (settings?.dockDisplay === "hidden") return;
        const scrollElement = dialog.element.querySelector<HTMLElement>(".sw__scroll");
        let state = states.get(dialog);
        if (!state) {
            state = buildState(dialog, dock, scrollElement);
            states.set(dialog, state);
        } else {
            state.dock = dock;
            state.scrollElement = scrollElement;
        }
        dock.classList.remove("fn__none");
        ensureCollapseToggle(this, state);
        ensureModeSwitch(this, state);
        ensureTreeDom(this, state);
        if (state.mode === SIDE_MODES.PANEL && dock.querySelectorAll(".sw__dock-item").length === 0) {
            state.mode = preferredSideMode = SIDE_MODES.TREE as SideMode;
        }
        applySideMode(this, state);
        if (!state.treeInteractionBound) {
            const noteInteraction = () => this.noteSwitcherDocTreeInteraction(dialog);
            state.dock.addEventListener("mouseenter", noteInteraction);
            state.dock.addEventListener("focusin", noteInteraction);
            state.treeInteractionBound = true;
        }
        void loadNotebooks(this, state).then(() => {
            if (state.disposed) return;
            this.syncSwitcherDocTree(dialog, activeTab);
        });
    }

    /**
     * 中栏页签 → 左树同步：文档页签只展开目标路径；插件页签保持上次定位。
     */
    public syncSwitcherDocTree(this: ISpeedSwitchHost, dialog: Dialog, activeTab: Tab | undefined): void {
        const state = states.get(dialog);
        if (!state || state.disposed) return;
        clearDocTreeSyncTimer(state);
        state.treeTakeover = false;
        const targetRootId = activeTab ? (this.rootIdOf(activeTab) || "") : "";
        this.previewSwitcherDocTree(dialog, targetRootId ? {rootId: targetRootId} : null, {debounce: false});
    }

    /**
     * 中栏卡片悬停 / 键盘聚焦 → 左树同源联动。
     * 键盘（domFocus=true）立即同步；鼠标悬停走 140ms 防抖，快速划过只保留最后一篇。
     */
    public previewSwitcherDocTreeFromCard(this: ISpeedSwitchHost, card: HTMLElement | null | undefined, domFocus: boolean): void {
        const dialog = this.platformSwitcherDialog;
        if (!dialog || !card) return;
        const state = states.get(dialog);
        if (!state || state.disposed) return;
        if (state.mode !== SIDE_MODES.TREE) {
            clearDocTreeSyncTimer(state);
            abortDocTreeSync(state);
            state.syncSeq += 1;
            return;
        }
        const rootId = card.dataset.rootId || "";
        const target = rootId
            ? {rootId, title: card.dataset.title || "", notebookId: card.dataset.notebookId || ""}
            : null;
        this.previewSwitcherDocTree(dialog, target, {debounce: !domFocus, preview: false});
    }

    /** 左树接管：进入左栏或操作树节点时，取消悬停定时器并使在途联动失效。 */
    public noteSwitcherDocTreeInteraction(this: ISpeedSwitchHost, dialog: Dialog): void {
        const state = states.get(dialog);
        if (!state || state.disposed) return;
        state.treeTakeover = true;
        clearDocTreeSyncTimer(state);
        abortDocTreeSync(state);
        state.syncSeq += 1;
    }

    /** 统一的联动入口：null 目标表示插件页签，保位并给温和提示。 */
    public previewSwitcherDocTree(
        this: ISpeedSwitchHost,
        dialog: Dialog,
        target: DocTreeSyncTarget | null,
        options: {debounce?: boolean; preview?: boolean} = {},
    ): void {
        const state = states.get(dialog);
        if (!state || state.disposed) return;
        state.treeTakeover = false;
        // 插件卡片/同根短路也必须先让旧异步联动失效：清防抖、abort 在途请求、
        // 递增代际，否则 A→B→A（或 A→插件页签）时 B 的旧请求完成后会覆盖当前树。
        clearDocTreeSyncTimer(state);
        abortDocTreeSync(state);
        state.syncSeq += 1;
        const rootId = target?.rootId || "";
        if (!rootId) {
            setNotice(this, state, this.i18n.docTreePluginNotice || "当前为插件页签，文档树保留上次定位");
            return;
        }
        setNotice(this, state, "");
        if (state.focusRootId === rootId && state.selectedKey) return;

        const token = state.syncSeq;
        const run = () => {
            state.syncTimer = null;
            if (state.disposed || state.syncSeq !== token) return;
            void focusDocTreeTarget(this, state, token, target as DocTreeSyncTarget, options.preview !== false);
        };
        if (options.debounce) {
            state.syncTimer = window.setTimeout(run, 140);
        } else {
            run();
        }
    }

    public disposeSwitcherDocTree(this: ISpeedSwitchHost, dialog: Dialog): void {
        const state = states.get(dialog);
        if (!state) return;
        state.disposed = true;
        clearDocTreeSyncTimer(state);
        abortDocTreeSync(state);
        state.controllers.forEach((controller) => {
            try { controller.abort(); } catch { /* ignore */ }
        });
        state.controllers.clear();
        states.delete(dialog);
    }
}
