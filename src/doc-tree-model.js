"use strict";

// 小驴雷切 · 左栏文档树纯领域模型
// 只负责“树如何组织、如何筛选、键盘如何移动、页签如何定位”等可测逻辑；
// DOM、网络、内核调用全部留在 runtime/doc-tree-host.ts，便于表驱动回归。

const SIDE_MODES = Object.freeze({TREE: "tree", PANEL: "panel"});
const DOC_TREE_FILTER_MAX = 128;
const DOC_TREE_MAX_NODES = 4000;

function normalizeDocTreeText(value, maxLength = 160) {
    if (typeof value !== "string") return "";
    return Array.from(value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
        .slice(0, Math.max(1, Math.trunc(Number(maxLength) || 160)))
        .join("");
}

function notebookNodeKey(notebookId) {
    const id = normalizeDocTreeText(notebookId, 64);
    return id ? `n:${id}` : "";
}

function docNodeKey(notebookId, docId) {
    const box = normalizeDocTreeText(notebookId, 64);
    const id = normalizeDocTreeText(docId, 64);
    return box && id ? `d:${box}:${id}` : "";
}

function makeNotebookNode(notebook) {
    const id = normalizeDocTreeText(notebook?.id, 64);
    if (!id) return null;
    return {
        key: notebookNodeKey(id),
        kind: "notebook",
        id,
        notebookId: id,
        title: normalizeDocTreeText(notebook?.name, 160) || id,
        listPath: "/",
        hasChildren: true,
        subFileCount: 0,
        loaded: false,
        loading: false,
        children: [],
    };
}

function makeDocNode(entry) {
    const notebookId = normalizeDocTreeText(entry?.notebookId, 64);
    const id = normalizeDocTreeText(entry?.id, 64);
    if (!notebookId || !id) return null;
    const subFileCount = Number.isFinite(Number(entry?.subFileCount))
        ? Math.max(0, Math.trunc(Number(entry.subFileCount)))
        : 0;
    return {
        key: docNodeKey(notebookId, id),
        kind: "doc",
        id,
        notebookId,
        title: normalizeDocTreeText(entry?.title, 160) || id,
        listPath: normalizeDocTreeText(entry?.path, 1024) || "",
        hasChildren: entry?.hasChildren === true || subFileCount > 0,
        subFileCount,
        loaded: false,
        loading: false,
        children: [],
    };
}

function normalizeDocTreeFilter(filter) {
    return normalizeDocTreeText(filter, DOC_TREE_FILTER_MAX).toLowerCase();
}

function docTreeTitleMatches(title, filter) {
    const q = normalizeDocTreeFilter(filter);
    if (!q) return true;
    return String(title || "").toLowerCase().includes(q);
}

/**
 * 把节点表 + 展开集合渲染成扁平可见行。
 * - 无筛选：尊重 expanded；加载中的文件夹保持展开状态。
 * - 有筛选：只保留命中节点及其祖先链，并自动展开命中分支；
 *   命中节点自身的子级若未命中，不再向下铺开，避免结果噪声。
 */
function buildDocTreeRows(input) {
    const notebooks = Array.isArray(input?.notebooks) ? input.notebooks : [];
    const nodes = input?.nodes instanceof Map ? input.nodes : new Map();
    const expanded = input?.expanded instanceof Set ? input.expanded : new Set();
    const filter = normalizeDocTreeFilter(input?.filter);
    const selectedKey = typeof input?.selectedKey === "string" ? input.selectedKey : "";
    const previewKey = typeof input?.previewKey === "string" ? input.previewKey : "";
    const filtering = filter !== "";
    const subtreeMatch = new Map();
    let visited = 0;

    const matches = (node) => {
        if (!node) return false;
        if (!filtering) return true;
        if (subtreeMatch.has(node.key)) return subtreeMatch.get(node.key);
        visited += 1;
        if (visited > DOC_TREE_MAX_NODES) {
            subtreeMatch.set(node.key, false);
            return false;
        }
        let hit = docTreeTitleMatches(node.title, filter);
        for (const childKey of node.children || []) {
            if (matches(nodes.get(childKey))) hit = true;
        }
        subtreeMatch.set(node.key, hit);
        return hit;
    };

    const rows = [];
    const walk = (key, depth) => {
        const node = nodes.get(key);
        if (!node) return;
        if (filtering && !matches(node)) return;
        let hasChildren = (node.children || []).some((childKey) => {
            const child = nodes.get(childKey);
            return child && (!filtering || matches(child));
        });
        // 未加载但有子级的文件夹/笔记本仍需展开箭头；筛选状态只对已加载内容生效。
        if (!hasChildren && !filtering && node.children.length === 0 && node.hasChildren && !node.loaded) {
            hasChildren = true;
        }
        const isExpanded = filtering ? hasChildren : expanded.has(key);
        rows.push({
            key: node.key,
            kind: node.kind,
            depth,
            node,
            hasChildren,
            expanded: isExpanded,
            selected: node.key === selectedKey,
            previewing: node.key === previewKey,
        });
        if (!hasChildren || !isExpanded) return;
        for (const childKey of node.children || []) walk(childKey, depth + 1);
    };

    for (const key of notebooks) {
        const node = nodes.get(key);
        if (!node || node.kind !== "notebook") continue;
        walk(node.key, 0);
    }
    return rows;
}

/**
 * 中栏当前页签 → 左树焦点意图。
 * 插件页签（无文档 rootId）绝不改变上次文档定位，只给旁路提示。
 */
function resolveDocTreeTabFocus(target) {
    const rootId = normalizeDocTreeText(target?.rootId, 64);
    if (!rootId) return {kind: "plugin", keepLast: true, rootId: ""};
    return {
        kind: "doc",
        keepLast: false,
        rootId,
        title: normalizeDocTreeText(target?.title, 160),
        notebookId: normalizeDocTreeText(target?.notebookId, 64),
        path: normalizeDocTreeText(target?.path, 1024),
    };
}

/**
 * 根据 parseHierarchyDocPath 的结果规划“只展开目标路径”所需的最小目录请求。
 * 不扫描整库：只请求根目录 + 每个祖先所在父目录 + 目标自身父目录。
 */
function planDocTreePathExpansion(parsed) {
    if (!parsed || parsed.valid !== true) return null;
    const notebookId = normalizeDocTreeText(parsed.notebookId, 64);
    const docId = normalizeDocTreeText(parsed.docId, 64);
    if (!notebookId || !docId) return null;
    const listPaths = [];
    const pushPath = (path) => {
        const value = normalizeDocTreeText(path, 1024) || "/";
        if (!listPaths.includes(value)) listPaths.push(value);
    };
    pushPath("/");
    const expandKeys = [notebookNodeKey(notebookId)];
    const ancestors = Array.isArray(parsed.ancestors) ? parsed.ancestors : [];
    for (const ancestor of ancestors) {
        const id = normalizeDocTreeText(ancestor?.id, 64);
        if (!id) continue;
        pushPath(ancestor?.parentListPath || "/");
        expandKeys.push(docNodeKey(notebookId, id));
    }
    pushPath(parsed.parentListPath || "/");
    return {
        notebookId,
        docId,
        listPaths,
        expandKeys,
        selectedKey: docNodeKey(notebookId, docId),
    };
}

/**
 * 树内键盘导航（roving focus）。rows 为当前已展开/已筛选的可见行。
 * 返回目标行 key 与可选展开/收起动作，不直接改 DOM。
 */
function moveDocTreeFocus(rows, currentKey, key) {
    const list = Array.isArray(rows) ? rows : [];
    if (list.length === 0) return {key: "", toggle: ""};
    const index = list.findIndex((row) => row.key === currentKey);
    const current = index >= 0 ? list[index] : null;
    const at = (target) => ({key: list[target]?.key || "", toggle: ""});

    if (key === "Home") return at(0);
    if (key === "End") return at(list.length - 1);
    if (key === "ArrowDown") return index < 0 ? at(0) : at(Math.min(list.length - 1, index + 1));
    if (key === "ArrowUp") return index < 0 ? at(0) : at(Math.max(0, index - 1));

    if (key === "ArrowRight" && current) {
        if (current.hasChildren && !current.expanded) return {key: current.key, toggle: "expand"};
        if (current.hasChildren && current.expanded) return at(index + 1);
        return {key: current.key, toggle: ""};
    }

    if (key === "ArrowLeft" && current) {
        if (current.hasChildren && current.expanded) return {key: current.key, toggle: "collapse"};
        for (let i = index - 1; i >= 0; i -= 1) {
            if (list[i].depth < current.depth) return at(i);
        }
        return {key: current.key, toggle: ""};
    }
    return {key: current?.key || "", toggle: ""};
}

/**
 * 双击/点“打开”前的轻量门禁：单击只速览，只有明确的打开意图才允许开页签。
 * modifiers 来自键盘事件或点击事件。
 */
function isDocTreeOpenIntent(modifiers) {
    if (!modifiers || typeof modifiers !== "object") return false;
    return modifiers.ctrlKey === true || modifiers.metaKey === true || modifiers.detail >= 2;
}

/**
 * 合并“手动展开”和“联动自动展开”：
 * - 用户手动展开的节点绝不因自动路径切换而收起；
 * - 上一轮仅由联动展开的 auto 节点在新目标到来时整体让位；
 * - 下一轮 auto 集合中若与 manual 重叠，归 manual 所有。
 */
function mergeDocTreeExpansion(manualExpanded, autoExpanded, nextAutoKeys) {
    const manual = manualExpanded instanceof Set ? new Set(manualExpanded) : new Set();
    const nextAuto = new Set();
    for (const key of Array.isArray(nextAutoKeys) ? nextAutoKeys : []) {
        if (typeof key !== "string" || !key) continue;
        if (!manual.has(key)) nextAuto.add(key);
    }
    return {
        manualExpanded: manual,
        autoExpanded: nextAuto,
        expanded: new Set([...manual, ...nextAuto]),
    };
}

/**
 * 用户手动展开/收起一个节点：同步更新 manual 集合，并从 auto 集合移除，
 * 避免下一轮联动把它当临时分支收起。
 */
function setDocTreeManualExpansion(manualExpanded, autoExpanded, key, expand) {
    const manual = manualExpanded instanceof Set ? new Set(manualExpanded) : new Set();
    const auto = autoExpanded instanceof Set ? new Set(autoExpanded) : new Set();
    if (typeof key === "string" && key) {
        if (expand) {
            manual.add(key);
            auto.delete(key);
        } else {
            manual.delete(key);
            auto.delete(key);
        }
    }
    return {
        manualExpanded: manual,
        autoExpanded: auto,
        expanded: new Set([...manual, ...auto]),
    };
}

module.exports = {
    SIDE_MODES,
    DOC_TREE_FILTER_MAX,
    normalizeDocTreeText,
    notebookNodeKey,
    docNodeKey,
    makeNotebookNode,
    makeDocNode,
    normalizeDocTreeFilter,
    docTreeTitleMatches,
    buildDocTreeRows,
    resolveDocTreeTabFocus,
    planDocTreePathExpansion,
    moveDocTreeFocus,
    isDocTreeOpenIntent,
    mergeDocTreeExpansion,
    setDocTreeManualExpansion,
};
