// 小驴雷切 —— 预览窗格内查找（T-6950，2026-09-27 计划阶段 A）。
// 只在本窗格已渲染的有界正文中做纯文本定位：不重新取全文、不支持正则、
// 不拼接任何 HTML——命中一律用 DOM 文本节点切分 + <mark> 包裹实现，清除后
// normalize() 可完整复原原文结构。故意的约定：大小写不敏感（CJK 无影响）。
"use strict";

const HIT_CLASS = "sw__doc-preview-hit";
// 小写化在个别 Unicode 字符上会改变长度（如 İ）；按节点整体小写后用 indexOf
// 定位是务实标准做法，长度漂移仅影响该极端字符附近的切点，属可接受误差。
function isBlank(query) {
    return typeof query !== "string" || query.trim() === "";
}

// 在 root 内高亮全部命中，返回命中总数；查询为空/空白时只清除并返回 0。
// 拼接所有文本节点作为逻辑文本，可匹配被行内标签（strong/em/span 等）切开的连续短语；
// 命中时仍在各原文本节点内分别插入 <mark>，清除后借助 normalize() 完整复原结构。
function applyPreviewFind(root, rawQuery) {
    if (!root) return 0;
    clearPreviewFind(root);
    if (isBlank(rawQuery)) return 0;
    const query = rawQuery.trim();
    const needle = query.toLocaleLowerCase();
    const doc = root.ownerDocument;
    const walker = doc.createTreeWalker(root, 4 /* SHOW_TEXT */, {
        acceptNode: (node) => (node.nodeValue && node.nodeValue.length > 0
            ? 1 /* FILTER_ACCEPT */
            : 2 /* FILTER_REJECT */),
    });
    const textNodes = [];
    let current = walker.nextNode();
    while (current) {
        textNodes.push(current);
        current = walker.nextNode();
    }
    const nodeInfo = [];
    let offset = 0;
    let haystack = "";
    for (const node of textNodes) {
        const text = node.nodeValue;
        const lower = text.toLocaleLowerCase();
        nodeInfo.push({node, start: offset});
        haystack += lower;
        offset += lower.length;
    }
    const matches = [];
    let pos = haystack.indexOf(needle);
    while (pos >= 0) {
        matches.push([pos, pos + needle.length]);
        pos = haystack.indexOf(needle, pos + needle.length);
    }
    if (matches.length === 0) return 0;
    const intervalsByNode = new Map();
    matches.forEach(([start, end], matchIndex) => {
        for (const info of nodeInfo) {
            const nodeEnd = info.start + info.node.nodeValue.length;
            if (nodeEnd <= start) continue;
            if (info.start >= end) break;
            const localStart = Math.max(start, info.start) - info.start;
            const localEnd = Math.min(end, nodeEnd) - info.start;
            if (localEnd <= localStart) continue;
            const list = intervalsByNode.get(info.node) || [];
            list.push({start: localStart, end: localEnd, matchIndex});
            intervalsByNode.set(info.node, list);
        }
    });
    for (const info of nodeInfo) {
        const intervals = intervalsByNode.get(info.node);
        if (!intervals || intervals.length === 0) continue;
        const text = info.node.nodeValue;
        const fragment = doc.createDocumentFragment();
        let cursor = 0;
        for (const interval of intervals) {
            if (interval.start > cursor) fragment.appendChild(doc.createTextNode(text.slice(cursor, interval.start)));
            const mark = doc.createElement("mark");
            mark.className = HIT_CLASS;
            mark.dataset.swHitIndex = String(interval.matchIndex);
            mark.textContent = text.slice(interval.start, interval.end);
            fragment.appendChild(mark);
            cursor = interval.end;
        }
        if (cursor < text.length) fragment.appendChild(doc.createTextNode(text.slice(cursor)));
        info.node.parentNode.replaceChild(fragment, info.node);
    }
    return matches.length;
}

// 清除全部命中标记并合并相邻文本节点，恢复原文结构（元素树不变）。
function clearPreviewFind(root) {
    if (!root) return;
    const marks = root.querySelectorAll(`mark.${HIT_CLASS}`);
    marks.forEach((mark) => {
        const parent = mark.parentNode;
        if (!parent) return;
        parent.replaceChild(root.ownerDocument.createTextNode(mark.textContent || ""), mark);
        parent.normalize();
    });
}

// 命中循环：上一处/下一处越界回绕；无命中时恒为 0。
function nextHitIndex(total, current, delta) {
    if (!Number.isInteger(total) || total <= 0) return 0;
    const base = Number.isInteger(current) ? current : 0;
    return ((base + delta) % total + total) % total;
}

// 命中滚入正文视口的目标 scrollTop：尽量居中，夹在 [0, 可滚动最大值]。
function clampScrollTop(value, maxScrollTop) {
    const max = Number.isFinite(maxScrollTop) && maxScrollTop > 0 ? maxScrollTop : 0;
    const target = Number.isFinite(value) ? value : 0;
    return Math.min(Math.max(target, 0), max);
}

module.exports = {HIT_CLASS, applyPreviewFind, clearPreviewFind, nextHitIndex, clampScrollTop};
