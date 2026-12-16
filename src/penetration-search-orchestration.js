'use strict';

// ==================== T-7342 深入穿透检索运行时编排模型 ====================
// 目标：将 T-7338 语法解析模型转译为确定的思源内核端点请求描述与响应聚合。
// 架构契约：
//   - 纯领域模型：零 DOM、零网络依赖、纯数据映射；
//   - 端点请求规划：输出结构化的 { endpoint, body, method, meta }，杜绝把未经转义的语法原样塞入内核；
//   - 防注入 SQL 生成：严格单引号转义、剔除危险字符（分号/注释）、强制 SELECT、固定 ORDER 与有界 LIMIT；
//   - 结果聚合归一化：将大纲节点树或 SQL 数据行统一映射为切换器展示项。

const {
    SEARCH_MODES,
    parsePenetrationQuery,
    filterOutlineHeadings,
    normalizePenetrationBlockResult,
    stripSiYuanInlineMarkup,
} = require("./penetration-search-model.js");

const MAX_SQL_NEEDLE_LENGTH = 0; // SPEED-04：已取消 64 字静默截断（保留导出兼容旧消费方）
const DEFAULT_BLOCK_LIMIT = 20;
const MAX_BLOCK_LIMIT = 40;
const BLOCK_ID_RE = /^\d{14}-[0-9a-z]+$/i;

/**
 * 安全转义 SQL 字符串字面量：单引号双写、剔除换行/制表符/分号/注释。
 * SPEED-04：不再静默截断长关键词，避免用户输入被悄悄改变语义。
 *
 * @param {string} value 待转义的原始搜索词
 * @returns {string} 安全的 SQL 字面量内容（不包含外层单引号）
 */
function escapeSqlLiteral(value) {
    if (typeof value !== "string") return "";
    return value
        .replace(/[\u0000-\u001f\u007f;]/g, " ")
        .replace(/--/g, "")
        .replace(/'/g, "''")
        .trim();
}

/**
 * SPEED-04：LIKE 模式转义——先按字面量转义引号/控制符，再转义 \ % _ 三个通配/转义字符，
 * 配合 `LIKE '...' ESCAPE '\'` 使用，搜索 "100%" / "a_b" 时按字面匹配而非通配全库。
 */
function escapeSqlLike(value) {
    return escapeSqlLiteral(value).replace(/[\\%_]/g, (ch) => "\\" + ch);
}

/**
 * 构造用于块级深入检索的安全只读 SQL 语句。
 *
 * 加密本来源标记不在此处选择 `box`：既有 SQL 契约测试（block/task 精确断言）
 * 锁定列清单，来源标记由 doc-search-ui 渲染后用统一 gate 的块→笔记本查询补齐。
 *
 * @param {string} needle 块搜索关键词
 * @param {object} [options] 包含 notebookId, limit 等
 * @returns {string} 安全的 SELECT SQL 语句
 */
function buildBlockSearchSql(needle, options = {}) {
    const escaped = escapeSqlLike(needle);
    const limit = Number.isFinite(options.limit) && options.limit > 0
        ? Math.min(Math.floor(options.limit), MAX_BLOCK_LIMIT)
        : DEFAULT_BLOCK_LIMIT;

    const cleanNotebookId = options.notebookId && typeof options.notebookId === "string" ? options.notebookId.trim() : "";
    const notebookFilter = cleanNotebookId
        ? ` AND box = '${escapeSqlLiteral(cleanNotebookId)}'`
        : "";

    // 仅检索正文块（排除纯根文档块 type='d'），按更新时间倒序排序
    return `SELECT id, root_id, content, type, sub_type, updated FROM blocks WHERE content LIKE '%${escaped}%' ESCAPE '\\' AND type NOT IN ('d')${notebookFilter} ORDER BY updated DESC LIMIT ${limit}`;
}

/**
 * 构造用于待办任务深入穿透检索的只读 SQL 语句（type='i' AND subtype='t'）。
 */
function buildTaskSearchSql(needle, options = {}) {
    const escaped = escapeSqlLike(needle);
    const limit = Number.isFinite(options.limit) && options.limit > 0
        ? Math.min(Math.floor(options.limit), MAX_BLOCK_LIMIT)
        : DEFAULT_BLOCK_LIMIT;

    const cleanNotebookId = options.notebookId && typeof options.notebookId === "string" ? options.notebookId.trim() : "";
    const notebookFilter = cleanNotebookId
        ? ` AND box = '${escapeSqlLiteral(cleanNotebookId)}'`
        : "";

    const contentFilter = escaped ? ` AND content LIKE '%${escaped}%' ESCAPE '\\'` : "";
    return `SELECT id, root_id, content, markdown, updated FROM blocks WHERE type='i' AND subtype='t'${contentFilter}${notebookFilter} ORDER BY updated DESC LIMIT ${limit}`;
}

/**
 * 针对当前用户输入的搜索查询，规划对应的内核端点请求描述。
 *
 * @param {string} rawQuery 用户输入
 * @param {object} [context] 包含 activeDocId, activeDocTitle, notebookId
 * @param {object} [options] 额外配置（limit 等）
 * @returns {object} 结构化的请求计划
 */
function planPenetrationSearchRequest(rawQuery, context = {}, options = {}) {
    const parsed = parsePenetrationQuery(rawQuery);
    const safeCtx = context && typeof context === "object" ? context : {};

    // 1. 普通文档搜索模式
    if (parsed.mode === SEARCH_MODES.DOC) {
        return {
            mode: SEARCH_MODES.DOC,
            isPenetration: false,
            endpoint: "/api/filetree/searchDocs",
            body: {k: parsed.cleanKernelQuery},
            method: "doc",
            query: parsed.cleanKernelQuery,
        };
    }

    // 2. 块级深入检索模式（^关键词）
    if (parsed.mode === SEARCH_MODES.BLOCK) {
        if (!parsed.blockNeedle) {
            return {
                mode: SEARCH_MODES.BLOCK,
                isPenetration: true,
                empty: true,
                hint: "请输入块级搜索关键词",
            };
        }
        const sql = buildBlockSearchSql(parsed.blockNeedle, {
            ...options,
            notebookId: safeCtx.notebookId,
        });
        return {
            mode: SEARCH_MODES.BLOCK,
            isPenetration: true,
            endpoint: "/api/query/sql",
            body: {stmt: sql},
            method: "block",
            blockNeedle: parsed.blockNeedle,
        };
    }

    // 3. 大纲穿透模式（:标题 或 文档名:标题）
    if (parsed.mode === SEARCH_MODES.OUTLINE) {
        if (parsed.isCurrentDoc) {
            // 当前活动文档穿透
            const activeId = safeCtx.activeDocId && BLOCK_ID_RE.test(String(safeCtx.activeDocId))
                ? String(safeCtx.activeDocId)
                : "";
            if (!activeId) {
                return {
                    mode: SEARCH_MODES.OUTLINE,
                    isPenetration: true,
                    error: "no_active_doc",
                    hint: "请先在思源中打开或聚焦一篇文档",
                };
            }
            return {
                mode: SEARCH_MODES.OUTLINE,
                isPenetration: true,
                isCurrentDoc: true,
                endpoint: "/api/outline/getDocOutline",
                body: {id: activeId, preview: true},
                method: "outline-current",
                headingNeedle: parsed.headingNeedle,
                activeDocId: activeId,
                activeDocTitle: String(safeCtx.activeDocTitle || "当前文档"),
            };
        }

        // 跨文档指定穿透（文档名:标题）：先解析匹配的文档
        return {
            mode: SEARCH_MODES.OUTLINE,
            isPenetration: true,
            isCurrentDoc: false,
            endpoint: "/api/filetree/searchDocs",
            body: {k: parsed.cleanKernelQuery},
            method: "outline-cross-doc",
            docNeedle: parsed.docNeedle,
            headingNeedle: parsed.headingNeedle,
        };
    }

    // 4. 标签检索模式（#标签）
    if (parsed.mode === SEARCH_MODES.TAG) {
        return {
            mode: SEARCH_MODES.TAG,
            isPenetration: true,
            endpoint: "/api/tag/getTag",
            body: {},
            method: "tag",
            tagNeedle: parsed.tagNeedle,
            badge: parsed.badge,
        };
    }

    // 5. 书签检索模式（!书签）
    if (parsed.mode === SEARCH_MODES.BOOKMARK) {
        return {
            mode: SEARCH_MODES.BOOKMARK,
            isPenetration: true,
            endpoint: "/api/bookmark/getBookmark",
            body: {},
            method: "bookmark",
            bookmarkNeedle: parsed.bookmarkNeedle,
            badge: parsed.badge,
        };
    }

    // 6. 命令模式（>命令）
    if (parsed.mode === SEARCH_MODES.COMMAND) {
        return {
            mode: SEARCH_MODES.COMMAND,
            isPenetration: true,
            method: "command",
            commandNeedle: parsed.commandNeedle,
            badge: parsed.badge,
            localOnly: true,
        };
    }

    // 6.5 快捷与符号指引模式（?帮助）
    if (parsed.mode === SEARCH_MODES.HELP) {
        return {
            mode: SEARCH_MODES.HELP,
            isPenetration: true,
            method: "help",
            badge: parsed.badge,
            localOnly: true,
        };
    }

    // 6.6 待办任务模式（-待办 / task:待办）
    if (parsed.mode === SEARCH_MODES.TASK) {
        const sql = buildTaskSearchSql(parsed.taskNeedle || "", {
            ...options,
            notebookId: safeCtx.notebookId,
        });
        return {
            mode: SEARCH_MODES.TASK,
            isPenetration: true,
            endpoint: "/api/query/sql",
            body: {stmt: sql},
            method: "task",
            taskNeedle: parsed.taskNeedle || "",
            query: parsed.taskNeedle || "",
            badge: parsed.badge,
        };
    }

    // 兜底回退
    return {
        mode: SEARCH_MODES.DOC,
        isPenetration: false,
        endpoint: "/api/filetree/searchDocs",
        body: {k: parsed.cleanKernelQuery},
        method: "doc",
        query: parsed.cleanKernelQuery,
    };
}

/**
 * 递归展开思源内核大纲树节点（/api/outline/getDocOutline 返回的树结构）。
 *
 * @param {Array<object>} nodes 大纲树根节点数组
 * @param {number} [depth] 当前层级
 * @returns {Array<object>} 扁平化的标题节点列表 [{id, content, depth, subType}]
 */
const MAX_OUTLINE_DEPTH = 16;

function flattenOutlineTree(nodes, depth = 1) {
    if (!Array.isArray(nodes) || depth > MAX_OUTLINE_DEPTH) return [];
    const flattened = [];
    nodes.forEach((node) => {
        if (!node || typeof node !== "object") return;
        const id = String(node.id || node.blockId || "");
        const content = stripSiYuanInlineMarkup(node.content || node.name || node.text || "");
        const currentDepth = Number.isFinite(node.depth) ? Number(node.depth) : depth;
        if (id && content) {
            flattened.push({
                id,
                content,
                depth: Math.min(6, Math.max(1, currentDepth)),
                subType: String(node.subType || `h${currentDepth}`),
            });
        }
        const childNodes = Array.isArray(node.blocks) && node.blocks.length > 0
            ? node.blocks
            : (Array.isArray(node.children) ? node.children : []);
        if (childNodes.length > 0 && depth < MAX_OUTLINE_DEPTH) {
            const subNodes = flattenOutlineTree(childNodes, depth + 1);
            for (let i = 0; i < subNodes.length; i++) {
                flattened.push(subNodes[i]);
            }
        }
    });
    return flattened;
}

/**
 * 将内核返回的原始响应聚合为切换器可展示的标准条目结构。
 *
 * @param {object} plan planPenetrationSearchRequest 输出的计划对象
 * @param {object|Array} rawResponse 内核端点返回的原始响应 JSON
 * @param {object} [context] 包含 activeDocId, activeDocTitle 等
 * @returns {Array<object>} 归一化后的搜索条目列表
 */
function aggregatePenetrationResults(plan, rawResponse, context = {}) {
    if (!plan || !plan.isPenetration || !rawResponse) return [];
    const safeCtx = context && typeof context === "object" ? context : {};

    // 1. 大纲响应聚合
    if (plan.mode === SEARCH_MODES.OUTLINE) {
        // 思源 /api/outline/getDocOutline 返回数据在 data 字段中
        const tree = Array.isArray(rawResponse.data)
            ? rawResponse.data
            : (Array.isArray(rawResponse) ? rawResponse : []);
        const flattened = flattenOutlineTree(tree);
        const filtered = filterOutlineHeadings(flattened, plan.headingNeedle);

        return filtered.map((heading) => ({
            id: heading.id,
            rootId: String(plan.activeDocId || safeCtx.activeDocId || heading.id),
            blockId: heading.id,
            title: heading.content,
            subTitle: `${stripSiYuanInlineMarkup(plan.activeDocTitle || safeCtx.activeDocTitle || "") || "文档"} · H${heading.depth} 标题`,
            icon: "iconAlignLeft",
            kind: "heading",
            depth: heading.depth,
        }));
    }

    // 2. 块搜索响应聚合
    if (plan.mode === SEARCH_MODES.BLOCK) {
        // 思源 /api/query/sql 返回行数组在 data 字段中
        const rows = Array.isArray(rawResponse.data)
            ? rawResponse.data
            : (Array.isArray(rawResponse) ? rawResponse : []);

        const results = [];
        rows.forEach((row) => {
            const isCurrentDoc = Boolean(row && safeCtx.activeDocId && (row.root_id === safeCtx.activeDocId || row.rootId === safeCtx.activeDocId));
            const normalized = normalizePenetrationBlockResult(row, isCurrentDoc ? {
                rootId: safeCtx.activeDocId,
                title: safeCtx.activeDocTitle,
            } : {});
            if (normalized) {
                results.push({
                    id: normalized.blockId,
                    rootId: normalized.rootId,
                    blockId: normalized.blockId,
                    title: normalized.content,
                    subTitle: normalized.docTitle ? `${normalized.docTitle} · 正文块` : "正文块",
                    icon: "iconParagraph",
                    kind: "block",
                    subType: normalized.subType,
                });
            }
        });
        return results;
    }

    // 3. 标签响应聚合（#标签）
    if (plan.mode === SEARCH_MODES.TAG) {
        const rawTags = Array.isArray(rawResponse.data)
            ? rawResponse.data
            : (Array.isArray(rawResponse) ? rawResponse : (rawResponse?.data ? [rawResponse.data] : []));
        const needle = (plan.tagNeedle || "").toLowerCase();
        const results = [];

        function extractTags(nodes, depth = 0) {
            if (!Array.isArray(nodes) || depth > 16) return;
            for (const item of nodes) {
                if (!item || typeof item !== "object") continue;
                const label = String(item.label || item.tag || item.name || item.title || "");
                const blockId = String(item.blockId || item.id || item.rootId || "");
                const count = Number(item.count || item.subFileCount || 1);
                if (label && (!needle || label.toLowerCase().includes(needle))) {
                    results.push({
                        id: blockId || `tag-${label}`,
                        rootId: String(item.rootId || blockId || ""),
                        blockId: blockId,
                        title: `#${label.replace(/^#/, "")}`,
                        subTitle: `标签 · ${count} 处引用`,
                        icon: "iconTag",
                        kind: "tag",
                        tag: label,
                    });
                }
                if (Array.isArray(item.children)) {
                    extractTags(item.children, depth + 1);
                }
            }
        }
        extractTags(rawTags);
        return results.slice(0, 30);
    }

    // 4. 书签响应聚合（!书签）
    if (plan.mode === SEARCH_MODES.BOOKMARK) {
        const rawBookmarks = Array.isArray(rawResponse.data)
            ? rawResponse.data
            : (Array.isArray(rawResponse) ? rawResponse : (rawResponse?.data ? [rawResponse.data] : []));
        const needle = (plan.bookmarkNeedle || "").toLowerCase();
        const results = [];

        function extractBookmarks(nodes, depth = 0) {
            if (!Array.isArray(nodes) || depth > 16) return;
            for (const item of nodes) {
                if (!item || typeof item !== "object") continue;
                const label = String(item.label || item.bookmark || item.name || item.title || "");
                const firstBlock = Array.isArray(item.blocks) ? item.blocks.find((b) => b && typeof b === "object") : null;
                const blockId = String(item.blockId || item.id || item.rootId || firstBlock?.id || firstBlock?.blockId || firstBlock?.blockID || firstBlock?.block_id || "");
                const rootId = String(item.rootId || firstBlock?.rootID || firstBlock?.rootId || firstBlock?.root_id || blockId || "");
                const count = Number(item.count || (Array.isArray(item.blocks) ? item.blocks.length : 0) || item.subFileCount || 1);
                if (label && (!needle || label.toLowerCase().includes(needle))) {
                    results.push({
                        id: blockId || `bookmark-${label}`,
                        rootId,
                        blockId: blockId,
                        title: `!${label.replace(/^!/, "")}`,
                        subTitle: `书签 · ${count} 处标记`,
                        icon: "iconBookmark",
                        kind: "bookmark",
                        bookmark: label,
                    });
                }
                if (Array.isArray(item.children)) {
                    extractBookmarks(item.children, depth + 1);
                }
            }
        }
        extractBookmarks(rawBookmarks);
        return results.slice(0, 30);
    }

    // 5. 快捷与符号指引模式（?指引）
    if (plan.mode === SEARCH_MODES.HELP) {
        return [
            {id: "help-task", rootId: "", blockId: "", title: "-待办 或 task:关键词", subTitle: "待办穿透 · 全库快速检索待办任务并直达文档块", icon: "iconCheck", kind: "task"},
            {id: "help-outline", rootId: "", blockId: "", title: "@标题 或 :标题", subTitle: "大纲穿透 · 检索当前或指定文档的 H1~H6 标题", icon: "iconAlignLeft", kind: "heading"},
            {id: "help-tag", rootId: "", blockId: "", title: "#标签名", subTitle: "标签检索 · 跨文档快速过滤标签及引用", icon: "iconTag", kind: "tag"},
            {id: "help-bookmark", rootId: "", blockId: "", title: "!书签名", subTitle: "书签直达 · 秒级检索定位重要书签", icon: "iconBookmark", kind: "bookmark"},
            {id: "help-block", rootId: "", blockId: "", title: "^正文关键词", subTitle: "深入穿透 · 检索段落、列表、代码块正文", icon: "iconParagraph", kind: "block"},
            {id: "help-palette", rootId: "", blockId: "", title: "⌘K / Ctrl+K 动作画板", subTitle: "次级面板 · 分屏、预览、复制与管理动作", icon: "iconSparkles", kind: "heading"},
            {id: "help-undo", rootId: "", blockId: "", title: "Ctrl+Shift+T 撤销关闭", subTitle: "工作区恢复 · 快速重开最后一次关闭的页签", icon: "iconHistory", kind: "heading"},
            {id: "help-docset", rootId: "", blockId: "", title: "⌘⇧S 保存文档集", subTitle: "会话保护 · 将当前所有打开页签固化为快照", icon: "iconFolder", kind: "heading"},
            {id: "help-ecosystem", rootId: "", blockId: "", title: "Alt+R 思阅 · Alt+V 思播", subTitle: "生态联动 · 单键直达电子书阅读或媒体播放", icon: "iconVideo", kind: "heading"},
        ];
    }

    // 6. 待办任务响应聚合（-待办 / task:待办）
    if (plan.mode === SEARCH_MODES.TASK) {
        const rows = Array.isArray(rawResponse && rawResponse.data)
            ? rawResponse.data
            : (Array.isArray(rawResponse) ? rawResponse : []);
        return rows.map((row) => {
            const isDone = row.markdown ? /\[x\]/i.test(row.markdown) : false;
            const cleanTitle = stripSiYuanInlineMarkup(row.content || "");
            return {
                id: row.id,
                rootId: row.root_id || safeCtx.activeDocId || row.id,
                blockId: row.id,
                title: (cleanTitle || "未命名待办").slice(0, 120),
                subTitle: isDone ? "待办 · 已完成" : "待办 · 待处理",
                icon: "iconCheck",
                kind: "task",
                done: isDone,
                source: "task",
            };
        });
    }

    return [];
}

module.exports = {
    MAX_SQL_NEEDLE_LENGTH,
    DEFAULT_BLOCK_LIMIT,
    MAX_BLOCK_LIMIT,
    escapeSqlLiteral,
    escapeSqlLike,
    buildBlockSearchSql,
    buildTaskSearchSql,
    planPenetrationSearchRequest,
    flattenOutlineTree,
    aggregatePenetrationResults,
};
