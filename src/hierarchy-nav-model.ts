"use strict";

// 小驴雷切 —— 纯领域文档层级导航引擎（方案 A+，100% 独立实现，零 DOM / 零 SQL / 零网络依赖）
// 设计原则：
//   1. 严格不传 `sort` 给 `/api/filetree/listDocsByPath`，100% 继承思源四级排序解析与 `.siyuan/sort.json` 拖拽顺序；
//   2. 传入 `maxListCount: 0, ignoreMaxListHint: true` 绕过内核单页截断与提示吐司；
//   3. 目录级 30 秒 TTL 缓存 + `ws-main` 变更事件精准失效，连续翻篇零重复请求；
//   4. 显式计算面包屑、父文档、同级上/下一篇、子文档列表及「真·原地替换页签」决策（绝不误关固定页签）。

const BLOCK_ID_RE = /^\d{14}-[0-9a-z]+$/i;
const NOTEBOOK_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const HIERARCHY_CACHE_TTL_MS = 30_000;
const HIERARCHY_CACHE_MAX = 128;
const DEFAULT_CHILDREN_PREVIEW_LIMIT = 5;
const DEFAULT_CHILDREN_RENDER_BATCH = 24;

const HIERARCHY_INVALIDATE_WS_CMDS = new Set([
    "create",
    "remove",
    "removeDoc",
    "move",
    "moveDoc",
    "moveDocs",
    "rename",
    "sort",
    "setDocSort",
    "reloadFiletree",
    "heading2doc",
    "doc2heading",
    "duplicateDoc",
]);

function safeHierarchyText(value, maxLength = 128) {
    if (typeof value !== "string") return "";
    return Array.from(value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
        .slice(0, maxLength)
        .join("");
}

function normalizeHierarchyTreePath(rawPath) {
    const cleaned = safeHierarchyText(rawPath || "/", 1024).replace(/\\/g, "/");
    if (cleaned === "/") return "/";
    if (!cleaned.startsWith("/") || cleaned.endsWith("/") || cleaned.includes("//")) return "";
    const parts = cleaned.slice(1).split("/");
    if (parts.length === 0) return "";
    const last = parts[parts.length - 1];
    if (!last.toLowerCase().endsWith(".sy") || !BLOCK_ID_RE.test(last.slice(0, -3))) {
        return "";
    }
    for (let i = 0; i < parts.length - 1; i += 1) {
        const seg = parts[i].toLowerCase().endsWith(".sy") ? parts[i].slice(0, -3) : parts[i];
        if (!BLOCK_ID_RE.test(seg)) return "";
    }
    const normalizedParts = parts.map((part, idx) => {
        if (idx === parts.length - 1) return part;
        return part.toLowerCase().endsWith(".sy") ? part.slice(0, -3) : part;
    });
    return `/${normalizedParts.join("/")}`;
}

function stripSyExt(name) {
    return typeof name === "string" ? name.replace(/\.sy$/i, "") : "";
}

/**
 * 解析思源文档树路径（例如 `/2026...-p/2026...-c.sy`），输出父目录请求路径、父文档 ID 与各级祖先列表。
 */
function parseHierarchyDocPath(rawPath, notebookId = "", rootId = "") {
    const normalizedPath = normalizeHierarchyTreePath(rawPath);
    const cleanBox = NOTEBOOK_ID_RE.test(safeHierarchyText(notebookId, 64)) ? safeHierarchyText(notebookId, 64) : "";
    const cleanRoot = BLOCK_ID_RE.test(safeHierarchyText(rootId, 64)) ? safeHierarchyText(rootId, 64) : "";

    if (!normalizedPath || normalizedPath === "/") {
        const docId = cleanRoot;
        return {
            valid: Boolean(cleanBox && docId),
            notebookId: cleanBox,
            docId,
            path: docId ? `/${docId}.sy` : "",
            segments: docId ? [docId] : [],
            parentDocId: "",
            parentListPath: "/",
            selfListPath: docId ? `/${docId}.sy` : "",
            ancestors: [],
        };
    }

    const parts = normalizedPath.slice(1).split("/");
    const segments = parts.map((part, idx) => (idx === parts.length - 1 ? part.slice(0, -3) : part));
    const docId = cleanRoot || segments[segments.length - 1] || "";
    const parentSegments = segments.slice(0, -1);
    const parentDocId = parentSegments.length > 0 ? parentSegments[parentSegments.length - 1] : "";
    const parentListPath = parentSegments.length > 0 ? `/${parentSegments.join("/")}.sy` : "/";
    const selfListPath = normalizedPath;
    const ancestors = parentSegments.map((id, idx) => ({
        id,
        path: `/${segments.slice(0, idx + 1).join("/")}.sy`,
        parentListPath: idx === 0 ? "/" : `/${segments.slice(0, idx).join("/")}.sy`,
    }));

    return {
        valid: Boolean(cleanBox && docId),
        notebookId: cleanBox,
        docId,
        path: normalizedPath,
        segments,
        parentDocId,
        parentListPath,
        selfListPath,
        ancestors,
    };
}

/**
 * 构造 `/api/filetree/listDocsByPath` 请求描述。
 * 刻意不传 `sort` 以触发思源内核 `ResolveDocTreeSortMode` 4 级优先级排序与 `.siyuan/sort.json` 自定义顺序，
 * 并设 `maxListCount: 0, ignoreMaxListHint: true` 绕过截断与提示吐司。
 */
function buildHierarchyListRequest(notebookId, listPath = "/") {
    const cleanBox = safeHierarchyText(notebookId, 64);
    const cleanPath = normalizeHierarchyTreePath(listPath || "/");
    if (!NOTEBOOK_ID_RE.test(cleanBox) || !cleanPath) return null;
    return {
        endpoint: "/api/filetree/listDocsByPath",
        body: {
            notebook: cleanBox,
            path: cleanPath,
            maxListCount: 0,
            ignoreMaxListHint: true,
        },
    };
}

/**
 * 归一化 `/api/filetree/listDocsByPath` 返回列表：严格保持内核返回顺序，绝不二次重排。
 */
function normalizeHierarchyFiles(payload, notebookId, expectedListPath = "/") {
    const cleanBox = safeHierarchyText(notebookId, 64);
    const cleanExpected = normalizeHierarchyTreePath(expectedListPath || "/");
    if (!NOTEBOOK_ID_RE.test(cleanBox) || !cleanExpected) return null;
    if (!payload || typeof payload !== "object") return null;
    if (Object.prototype.hasOwnProperty.call(payload, "code") && Number(payload.code) !== 0) {
        return null;
    }
    const data = payload.data && typeof payload.data === "object" ? payload.data : payload;
    if (!data || typeof data !== "object" || !Array.isArray(data.files)) return null;
    if (typeof data.box === "string" && data.box && data.box !== cleanBox) return null;
    if (typeof data.path === "string" && data.path && normalizeHierarchyTreePath(data.path) !== cleanExpected) {
        return null;
    }

    const out = [];
    const seen = new Set();
    for (const file of data.files) {
        if (!file || typeof file !== "object") continue;
        const id = safeHierarchyText(file.id, 64);
        const docPath = normalizeHierarchyTreePath(file.path);
        if (!BLOCK_ID_RE.test(id) || !docPath || seen.has(id)) continue;
        seen.add(id);
        const rawTitle = stripSyExt(safeHierarchyText(file.name, 160));
        const subFileCount = Number.isFinite(Number(file.subFileCount)) ? Math.max(0, Math.trunc(Number(file.subFileCount))) : 0;
        out.push({
            id,
            title: rawTitle || id,
            path: docPath,
            notebookId: cleanBox,
            subFileCount,
            hasChildren: subFileCount > 0,
            icon: safeHierarchyText(file.icon, 64),
        });
    }
    return out;
}

function isHierarchyInvalidationWsCmd(cmd) {
    if (typeof cmd !== "string" || !cmd) return false;
    if (HIERARCHY_INVALIDATE_WS_CMDS.has(cmd)) return true;
    return /^(?:create|removeDoc|moveDoc|rename|sort|reloadFiletree)/i.test(cmd);
}

/**
 * 创建 30 秒 TTL 目录级缓存，支持按 `notebookId + listPath` 或 `ws-main` 事件精准失效。
 */
function createHierarchyDirCache(options: any = {}) {
    const ttlMs = Number.isFinite(options.ttlMs) && options.ttlMs > 0 ? options.ttlMs : HIERARCHY_CACHE_TTL_MS;
    const maxEntries = Number.isFinite(options.maxEntries) && options.maxEntries > 0 ? Math.trunc(options.maxEntries) : HIERARCHY_CACHE_MAX;
    const now = typeof options.now === "function" ? options.now : () => Date.now();
    const store = new Map();

    function makeKey(notebookId, listPath) {
        const box = safeHierarchyText(notebookId, 64);
        const path = normalizeHierarchyTreePath(listPath || "/");
        if (!box || !path) return "";
        return `${box}::${path}`;
    }

    return {
        get(notebookId, listPath) {
            const key = makeKey(notebookId, listPath);
            if (!key) return null;
            const entry = store.get(key);
            if (!entry) return null;
            if (now() - entry.ts >= ttlMs) {
                store.delete(key);
                return null;
            }
            // LRU 刷新
            store.delete(key);
            store.set(key, entry);
            return entry.files.map((f) => ({...f}));
        },
        set(notebookId, listPath, files) {
            const key = makeKey(notebookId, listPath);
            if (!key || !Array.isArray(files)) return false;
            store.delete(key);
            store.set(key, {ts: now(), files: files.map((f) => ({...f}))});
            while (store.size > maxEntries) {
                const oldest = store.keys().next().value;
                if (!oldest) break;
                store.delete(oldest);
            }
            return true;
        },
        invalidate(scope: any = {}) {
            const box = safeHierarchyText(scope.notebookId || "", 64);
            const paths = Array.isArray(scope.paths) ? scope.paths.map((p) => normalizeHierarchyTreePath(p)).filter(Boolean) : [];
            if (!box && paths.length === 0) {
                const count = store.size;
                store.clear();
                return count;
            }
            let removed = 0;
            if (box && paths.length > 0) {
                for (const p of paths) {
                    const key = `${box}::${p}`;
                    if (store.delete(key)) removed += 1;
                }
                return removed;
            }
            for (const key of Array.from(store.keys())) {
                if (box && key.startsWith(`${box}::`)) {
                    store.delete(key);
                    removed += 1;
                } else if (!box && paths.some((p) => key.endsWith(`::${p}`))) {
                    store.delete(key);
                    removed += 1;
                }
            }
            return removed;
        },
        clear() {
            store.clear();
        },
        size() {
            return store.size;
        },
    };
}

/**
 * 基于已排序的同级目录与子目录列表，投影完整层级导航快照（面包屑、父级、上下篇、子文档、边界标记）。
 */
function resolveHierarchySnapshot(input: any = {}) {
    const parsed = parseHierarchyDocPath(input.path, input.notebookId, input.docId || input.rootId);
    const siblings = Array.isArray(input.siblings) ? input.siblings.map((item) => ({...item})) : [];
    const children = Array.isArray(input.children) ? input.children.map((item) => ({...item})) : [];
    const ancestorTitles = input.ancestorTitles && typeof input.ancestorTitles === "object" ? input.ancestorTitles : {};

    const selfInSiblings = parsed.docId ? siblings.find((s) => s.id === parsed.docId) : null;
    const currentIndex = parsed.docId ? siblings.findIndex((s) => s.id === parsed.docId) : -1;
    const docTitle = safeHierarchyText(input.title, 160) || selfInSiblings?.title || parsed.docId || "";
    const notebookName = safeHierarchyText(input.notebookName, 128) || parsed.notebookId;

    const breadcrumbs = [];
    if (parsed.notebookId) {
        breadcrumbs.push({
            kind: "notebook",
            id: parsed.notebookId,
            title: notebookName,
            listPath: "/",
            notebookId: parsed.notebookId,
            clickable: false,
        });
    }
    for (const anc of parsed.ancestors) {
        const ancTitle = safeHierarchyText(ancestorTitles[anc.id], 160) || anc.id;
        breadcrumbs.push({
            kind: "doc",
            id: anc.id,
            title: ancTitle,
            path: anc.path,
            notebookId: parsed.notebookId,
            clickable: true,
        });
    }
    if (parsed.docId) {
        breadcrumbs.push({
            kind: "doc",
            id: parsed.docId,
            title: docTitle,
            path: parsed.path,
            notebookId: parsed.notebookId,
            current: true,
            clickable: false,
        });
    }

    const parent = parsed.parentDocId
        ? {
            id: parsed.parentDocId,
            title: safeHierarchyText(ancestorTitles[parsed.parentDocId], 160) || parsed.parentDocId,
            path: parsed.parentListPath,
            notebookId: parsed.notebookId,
        }
        : null;

    const prevSibling = currentIndex > 0 ? siblings[currentIndex - 1] : null;
    const nextSibling = currentIndex >= 0 && currentIndex < siblings.length - 1 ? siblings[currentIndex + 1] : null;
    const firstChild = children.length > 0 ? children[0] : null;

    return {
        valid: parsed.valid,
        docId: parsed.docId,
        title: docTitle,
        path: parsed.path,
        notebookId: parsed.notebookId,
        notebookName,
        parentListPath: parsed.parentListPath,
        selfListPath: parsed.selfListPath,
        breadcrumbs,
        parent,
        siblings,
        currentIndex,
        prevSibling,
        nextSibling,
        children,
        firstChild,
        hasParent: Boolean(parent),
        hasPrev: Boolean(prevSibling),
        hasNext: Boolean(nextSibling),
        hasChildren: children.length > 0,
    };
}

/**
 * 规划子文档渲染批次：折叠态只取预览上限；展开态按固定批大小分次返回，
 * 供 UI 用同步首帧 + 异步小批次追加，避免千篇大目录切换时一次性阻塞主线程。
 */
function planHierarchyChildrenRender(children, options: any = {}) {
    const list = Array.isArray(children) ? children : [];
    const previewLimitRaw = Number(options.previewLimit);
    const previewLimit = Number.isFinite(previewLimitRaw) && previewLimitRaw >= 0
        ? Math.trunc(previewLimitRaw)
        : DEFAULT_CHILDREN_PREVIEW_LIMIT;
    const batchSizeRaw = Number(options.batchSize);
    const batchSize = Number.isFinite(batchSizeRaw) && batchSizeRaw > 0
        ? Math.trunc(batchSizeRaw)
        : DEFAULT_CHILDREN_RENDER_BATCH;
    const expanded = options.expanded === true;
    const total = expanded ? list.length : Math.min(list.length, previewLimit);
    const renderedRaw = Number(options.rendered);
    const rendered = Number.isFinite(renderedRaw) && renderedRaw > 0
        ? Math.min(total, Math.trunc(renderedRaw))
        : 0;
    const next = Math.min(total, rendered + batchSize);
    return {
        items: list.slice(rendered, next),
        rendered,
        next,
        total,
        hasMore: next < total,
    };
}

/**
 * 判断页签是否处于固定（pinned）态：固定页签在原地替换翻篇时绝不可误关闭。
 */
function isTabPinned(tab) {
    if (!tab || typeof tab !== "object") return false;
    if (tab.isPinned === true || tab.pinned === true) return true;
    const head = tab.headElement;
    if (head && typeof head.classList?.contains === "function") {
        return head.classList.contains("item--pin");
    }
    return false;
}

/**
 * 判定原地翻篇替换旧页签是否安全：
 * 只有当原页签存在、ID 与新激活页签不同且未固定（`.item--pin`）时才允许移除旧页签。
 */
function shouldRemovePreviousTab(prevTab, newTabId) {
    if (!prevTab || typeof prevTab !== "object") return false;
    const prevId = typeof prevTab.id === "string" ? prevTab.id.trim() : "";
    if (!prevId) return false;
    if (typeof newTabId === "string" && newTabId && prevId === newTabId) return false;
    if (isTabPinned(prevTab)) return false;
    return true;
}

/**
 * 为切换器 `~` 层级脉络模式按关键词过滤父级/同级/子文档列表。
 */
function filterHierarchyEntries(entries, needle) {
    const list = Array.isArray(entries) ? entries : [];
    const q = safeHierarchyText(needle || "", 128).toLowerCase();
    if (!q) return list;
    return list.filter((entry) => {
        if (!entry || typeof entry !== "object") return false;
        return String(entry.title || "").toLowerCase().includes(q)
            || String(entry.id || "").toLowerCase().includes(q);
    });
}

export {
    BLOCK_ID_RE,
    NOTEBOOK_ID_RE,
    HIERARCHY_CACHE_TTL_MS,
    HIERARCHY_CACHE_MAX,
    DEFAULT_CHILDREN_PREVIEW_LIMIT,
    DEFAULT_CHILDREN_RENDER_BATCH,
    HIERARCHY_INVALIDATE_WS_CMDS,
    normalizeHierarchyTreePath,
    parseHierarchyDocPath,
    buildHierarchyListRequest,
    normalizeHierarchyFiles,
    isHierarchyInvalidationWsCmd,
    createHierarchyDirCache,
    resolveHierarchySnapshot,
    planHierarchyChildrenRender,
    isTabPinned,
    shouldRemovePreviousTab,
    filterHierarchyEntries,
};
