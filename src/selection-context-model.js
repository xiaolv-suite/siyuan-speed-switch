"use strict";

/**
 * 选区上下文特征识别与推荐动作排序（借鉴 Rubick Super Panel）。
 * 纯领域模型：零 DOM、零网络、零宿主状态耦合，所有外部输入统一有界清洗。
 */

const SELECTION_KINDS = Object.freeze([
    "none",
    "long-paragraph",
    "url",
    "task-list",
    "code-block",
    "short-text",
]);
const SELECTION_LONG_PARAGRAPH_THRESHOLD = 200;
const SELECTION_TEXT_MAX = 2400;
const SELECTION_TITLE_MAX = 120;
const SELECTION_ID_MAX = 64;

const BLOCK_ID_RE = /^\d{14}-[0-9a-z]{7}$/i;
const SAFE_ATTR_TOKEN_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const URL_DETECT_RE = /https?:\/\/[^\s<>")]+/i;
const TASK_LIST_DETECT_RE = /(?:^|\n)\s*(?:[-*+]|\d+\.)\s*\[[ xX]\]\s+\S/m;
const FENCED_CODE_DETECT_RE = /(?:^|\n)\s*(?:```|~~~)[\s\S]*?(?:```|~~~)/m;

function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanSingleLine(value, max) {
    if (typeof value !== "string") return "";
    return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanMultiline(value, max) {
    if (typeof value !== "string") return "";
    return value
        .replace(/\r\n?/g, "\n")
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
        .trim()
        .slice(0, max);
}

function cleanSafeId(value, max = SELECTION_ID_MAX) {
    if (typeof value !== "string" || !value.trim()) return "";
    const trimmed = value.trim();
    if (/\s/.test(trimmed)) return "";
    if (BLOCK_ID_RE.test(trimmed) || SAFE_ATTR_TOKEN_RE.test(trimmed)) return trimmed.slice(0, max);
    return "";
}

/**
 * 选区上下文特征识别（借鉴 Rubick Super Panel）。
 * 识别长段落（>200 字）、URL、任务列表 `- [ ]`、代码块、短文本或空白。
 * 并给出对应动作入口与动效，供推荐区渲染。
 */
function analyzeSelectionContext(input) {
    const record = typeof input === "string"
        ? {text: input}
        : (isRecord(input) ? input : {});
    const rawText = typeof record.text === "string" ? record.text : "";
    const trimmed = cleanMultiline(rawText, SELECTION_TEXT_MAX * 2);
    const charCount = Array.from(trimmed).length;
    const sourceBlockId = cleanSafeId(record.blockId || record.sourceBlockId || "");
    const sourceDocId = cleanSafeId(record.rootId || record.sourceDocId || "");
    const sourceTitle = cleanSingleLine(record.docTitle || record.sourceTitle || "", SELECTION_TITLE_MAX);

    if (charCount === 0) {
        return {
            kind: "none",
            charCount: 0,
            hasUrl: false,
            hasTaskList: false,
            isCodeBlock: false,
            isLongParagraph: false,
            text: "",
            sourceBlockId,
            sourceDocId,
            sourceTitle,
            recommendedFloatingBallActionIds: [],
            recommendedPaletteActionIds: [],
        };
    }

    const hasTaskList = Boolean(record.hasTaskMarker) || TASK_LIST_DETECT_RE.test(trimmed);
    const urlMatch = trimmed.match(URL_DETECT_RE);
    const hasUrl = Boolean(urlMatch);
    const isCodeBlock = Boolean(record.isCodeBlock) || FENCED_CODE_DETECT_RE.test(trimmed);
    const isLongParagraph = charCount > SELECTION_LONG_PARAGRAPH_THRESHOLD;

    let kind = "short-text";
    let recommendedFloatingBallActionIds = ["quick-capture", "search"];
    let recommendedPaletteActionIds = ["copy-block-link", "open-active"];

    if (hasTaskList) {
        kind = "task-list";
        recommendedFloatingBallActionIds = ["quick-capture", "journal"];
        recommendedPaletteActionIds = ["task-horizon-today", "copy-block-link"];
    } else if (hasUrl) {
        kind = "url";
        recommendedFloatingBallActionIds = ["glean-keep-roaming", "quick-capture"];
        recommendedPaletteActionIds = ["glean-keep-roaming", "copy-markdown-link"];
    } else if (isCodeBlock) {
        kind = "code-block";
        recommendedFloatingBallActionIds = ["snippet-studio", "clipboard"];
        recommendedPaletteActionIds = ["copy-block-link", "open-preview"];
    } else if (isLongParagraph) {
        kind = "long-paragraph";
        recommendedFloatingBallActionIds = ["quick-capture", "snippet-studio"];
        recommendedPaletteActionIds = ["glean-keep-roaming", "copy-block-link"];
    }

    return {
        kind,
        charCount,
        hasUrl,
        extractedUrl: urlMatch ? urlMatch[0].slice(0, 512) : "",
        hasTaskList,
        isCodeBlock,
        isLongParagraph,
        text: trimmed.slice(0, SELECTION_TEXT_MAX),
        sourceBlockId,
        sourceDocId,
        sourceTitle,
        recommendedFloatingBallActionIds,
        recommendedPaletteActionIds,
    };
}

function resolveActionIdentifier(action) {
    if (!isRecord(action)) return "";
    const id = action.actionId ?? action.id ?? action.value;
    return typeof id === "string" ? id.trim() : "";
}

/**
 * 按选区上下文的建议匹配度推荐动作，并优先排序（保持其它动作原有顺序）。
 * 当选区 kind === "none" 时原样返回，不做任何副作用。
 */
function rankActionsBySelectionContext(actions, selectionInput, options = {}) {
    if (!Array.isArray(actions)) return [];
    const context = isRecord(selectionInput) && SELECTION_KINDS.includes(selectionInput.kind)
        ? selectionInput
        : analyzeSelectionContext(selectionInput);

    if (context.kind === "none") {
        return actions.slice();
    }

    const target = options.target === "palette" ? "palette" : "floating-ball";
    const recommendedIds = target === "palette"
        ? context.recommendedPaletteActionIds
        : context.recommendedFloatingBallActionIds;
    if (!Array.isArray(recommendedIds) || recommendedIds.length === 0) {
        return actions.slice();
    }

    const rankMap = new Map();
    recommendedIds.forEach((id, idx) => {
        if (id && !rankMap.has(id)) rankMap.set(id, idx);
    });

    const promoted = [];
    const rest = [];
    for (const action of actions) {
        if (!isRecord(action)) continue;
        const id = resolveActionIdentifier(action);
        const value = typeof action.value === "string" ? action.value.trim() : "";
        const rank = rankMap.has(id) ? rankMap.get(id) : (rankMap.has(value) ? rankMap.get(value) : -1);
        if (rank >= 0) {
            promoted.push({
                item: {
                    ...action,
                    recommended: true,
                    recommendReason: context.kind,
                },
                rank,
            });
        } else {
            rest.push(action);
        }
    }
    promoted.sort((a, b) => a.rank - b.rank);
    return [...promoted.map((entry) => entry.item), ...rest];
}

module.exports = {
    SELECTION_KINDS,
    SELECTION_LONG_PARAGRAPH_THRESHOLD,
    SELECTION_TEXT_MAX,
    isRecord,
    analyzeSelectionContext,
    rankActionsBySelectionContext,
};
