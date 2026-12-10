'use strict';

// T-7335 Raycast 式次级动作画板模型：纯领域模型，零 DOM/网络依赖。
// 文案回退与 i18n 完整交由调用方在 actions 渲染前注入（见 src/i18n/*.json），
// 模型本体不内嵌回退字符串，以控制 zip 体积。

const {analyzeSelectionContext, rankActionsBySelectionContext} = require("./selection-context-model.js");
const {classifySelectionContext, rankActionsWithSelectionPromotion} = require("./selection-context-classifier.js");

const ACTION_MAX_QUERY_LENGTH = 64;
const ACTION_MAX_RESULTS = 24;

const ACTION_SECTION_MAP = Object.freeze({
    RECOMMENDED: "recommended",
    OPEN: "open",
    COPY: "copy",
    MANAGE: "manage",
});

// 穿透检索的命中条目（标题/正文块/待办/标签/书签）在动作语义上都是“文档内容目标”：
// 它们与普通文档共用 rootId/blockId，动作画板应当与 doc 条目提供同一组可用动作。
// 若原样保留这些 kind，getAvailableActions 会因 supportedKinds 不含它们而返回空列表，
// Ctrl+K 表现为“无响应”（WALK-LEIQIE P1-1）。该别名仅用于 getAvailableActions 的
// supportedKinds 筛选，extractActionContext 仍原样保留 kind，供上下文无损透传。
const ACTION_CONTEXT_KIND_ALIASES = Object.freeze({
    heading: "doc",
    block: "doc",
    task: "doc",
    tag: "doc",
    bookmark: "doc",
});

/**
 * 从不同类型的原始切换器条目中统一提取标准化动作上下文。
 * @param {object} item 原始数据对象（Tab 卡片、文档结果、收藏、历史、文档集）
 * @returns {object} 标准化动作上下文
 */
function extractActionContext(item) {
    if (!item || typeof item !== "object") {
        return {
            kind: "unknown",
            rootId: "",
            blockId: "",
            title: "",
            path: "",
            hPath: "",
            notebookId: "",
            isPinned: false,
            isFaved: false,
            setId: "",
            entryCount: 0,
        };
    }
    const kind = typeof item.kind === "string" && item.kind
        ? item.kind
        : (item.setId ? "doc-set" : (item.tab ? "tab" : "doc"));
    const rootId = String(item.rootId || item.root_id || item.id || item.docId || item.documentId || "");
    const blockId = String(item.blockId || item.block_id || "");
    const title = String(item.title || item.name || item.label || item.key || rootId || "Untitled");
    const path = String(item.path || item.rootPath || item.root_path || "");
    const hPath = String(item.hPath || item.path || "");
    const notebookId = String(item.notebookId || item.notebookID || item.box || "");
    return {
        kind,
        rootId,
        blockId,
        title,
        path,
        hPath,
        notebookId,
        isPinned: Boolean(item.isPinned || item.pinned),
        isFaved: Boolean(item.isFaved || item.faved || item.isFavorite),
        setId: String(item.setId || ""),
        entryCount: Number.isFinite(item.entryCount) ? Math.max(0, Math.floor(item.entryCount)) : 0,
    };
}

/**
 * 生成预设动作清单。
 * @param {object} i18n 多语言标签映射（可选）
 * @returns {Array<object>} 动作定义字典
 */
function getBuiltinActionDefinitions(i18n) {
    const t = i18n && typeof i18n === "object" ? i18n : {};
    const ALL_PLATFORMS = ["desktop", "mobile", "sidebar"];
    const DESKTOP_ONLY = ["desktop"];
    const ALL_KINDS = ["tab", "doc", "favorite", "closed"];
    const s = ACTION_SECTION_MAP;
    const lk = (k, defaultLabel) => {
        const keyWithPrefix = "actionPalette" + k.charAt(0).toUpperCase() + k.slice(1);
        return t[keyWithPrefix] || t[k] || defaultLabel || k;
    };
    return [
        {id: "open-active", section: s.OPEN, label: lk("openInActive", t.openActive), icon: "iconFile", shortcut: "↵", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "open-right", section: s.OPEN, label: lk("openInRight", t.openRight), icon: "iconLayoutRight", shortcut: "⌘↵", cardShortcut: "⌘↵", supportedKinds: ALL_KINDS, platforms: DESKTOP_ONLY},
        {id: "open-bottom", section: s.OPEN, label: lk("openInBottom", t.openBottom), icon: "iconLayoutBottom", shortcut: "⌥↵", cardShortcut: "⌥↵", supportedKinds: ALL_KINDS, platforms: DESKTOP_ONLY},
        {id: "open-preview", section: s.OPEN, label: lk("openInPreview", t.openPreview), icon: "iconEye", shortcut: "⇧↵", supportedKinds: ["doc", "favorite", "closed"], platforms: DESKTOP_ONLY},
        {id: "view-hierarchy", section: s.OPEN, label: lk("viewHierarchy", "查看层级脉络"), icon: "iconFolder", shortcut: "⌥L", supportedKinds: ALL_KINDS, platforms: DESKTOP_ONLY},
        {id: "open-in-reader", section: s.OPEN, label: lk("openInReader"), icon: "iconBook", shortcut: "⌥R", cardShortcut: "⌥R", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "open-in-media", section: s.OPEN, label: lk("openInMedia"), icon: "iconVideo", shortcut: "⌥V", cardShortcut: "⌥V", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "glean-clip", section: s.RECOMMENDED, label: lk("gleanClip"), icon: "iconBook", shortcut: "⌥G", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "common-snippet", section: s.RECOMMENDED, label: lk("commonSnippet"), icon: "iconCode", shortcut: "⌥⇧C", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "cards-create", section: s.RECOMMENDED, label: lk("cardsCreate"), icon: "iconSparkles", shortcut: "⌥K", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "glean-keep-roaming", section: s.OPEN, label: lk("keepRoaming"), icon: "iconBook", shortcut: "⌥M", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "task-horizon-today", section: s.OPEN, label: lk("taskHorizon"), icon: "iconCheck", shortcut: "⌥H", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        // 8 大插件生态动作直通弹射契约 (Ecosystem Direct Launcher Actions)
        {id: "xlc-checkin-quick", section: s.RECOMMENDED, label: lk("checkinQuick", "小驴打卡 · 习惯打卡与里程碑"), icon: "iconCheck", shortcut: "⌥1", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "xlc-contacts-interaction", section: s.RECOMMENDED, label: lk("contactsInteraction", "小驴人脉 · 记一笔交往互动"), icon: "iconUser", shortcut: "⌥2", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "xlc-cards-review", section: s.RECOMMENDED, label: lk("cardsReview", "小驴闪卡 · 开始今日复习"), icon: "iconRiff", shortcut: "⌥3", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "xlc-home-expiry", section: s.RECOMMENDED, label: lk("homeExpiry", "小驴管家 · 到期资产与周期家务"), icon: "iconLayoutHome", shortcut: "⌥4", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "xlc-exam-wrongbook", section: s.RECOMMENDED, label: lk("examWrongbook", "小驴考试 · 错题曲线加权复练"), icon: "iconSparkles", shortcut: "⌥5", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "restore-doc-set", section: s.OPEN, label: lk("restoreDocSet"), icon: "iconHistory", shortcut: "↵", supportedKinds: ["doc-set"], platforms: ALL_PLATFORMS},
        {id: "copy-block-link", section: s.COPY, label: lk("copyBlockLink"), icon: "iconLink", shortcut: "⌘C", cardShortcut: "⌥C", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "copy-markdown-link", section: s.COPY, label: lk("copyMarkdownLink"), icon: "iconRef", shortcut: "⌘⇧C", cardShortcut: "⌥M", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "copy-id", section: s.COPY, label: lk("copyId"), icon: "iconCopy", shortcut: "⌥C", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "copy-path", section: s.COPY, label: lk("copyPath"), icon: "iconFolder", shortcut: "⌃C", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "save-as-doc-set", section: s.MANAGE, label: lk("saveAsDocSet"), icon: "iconFolder", shortcut: "⌘⇧S", cardShortcut: "⌘⇧S", supportedKinds: ["tab", "doc"], platforms: ALL_PLATFORMS},
        {id: "export-tabs-mindmap", section: s.MANAGE, label: lk("exportTabs"), icon: "iconLayout", shortcut: "⌥⇧M", supportedKinds: ["tab", "doc"], platforms: ALL_PLATFORMS},
        {id: "undo-closed-tab", section: s.MANAGE, label: lk("undoClosedTab"), icon: "iconHistory", shortcut: "⌘⇧T", cardShortcut: "⌥T", supportedKinds: ALL_KINDS, platforms: ALL_PLATFORMS},
        {id: "toggle-pin", section: s.MANAGE, label: (ctx) => lk(ctx.isPinned ? "unpinTab" : "pinTab"), icon: (ctx) => ctx.isPinned ? "iconUnpin" : "iconPin", shortcut: "⌘P", cardShortcut: "⌥P", supportedKinds: ["tab"], platforms: ALL_PLATFORMS},
        {id: "toggle-fav", section: s.MANAGE, label: (ctx) => lk(ctx.isFaved ? "unfavoriteTab" : "favoriteTab"), icon: "iconStar", shortcut: "⌘D", cardShortcut: "⌥D", supportedKinds: ["tab", "doc", "closed"], platforms: ALL_PLATFORMS},
        {id: "close-tab", section: s.MANAGE, label: lk("closeTab"), icon: "iconClose", shortcut: "⌘W", supportedKinds: ["tab"], platforms: ALL_PLATFORMS, isDestructive: true},
        {id: "close-other-tabs", section: s.MANAGE, label: lk("closeOtherTabs"), icon: "iconClose", shortcut: "⌥⌘T", supportedKinds: ["tab"], platforms: ALL_PLATFORMS, isDestructive: true},
        {id: "close-tabs-after", section: s.MANAGE, label: lk("closeTabsAfter"), icon: "iconClose", shortcut: "⌥⌘→", supportedKinds: ["tab"], platforms: ALL_PLATFORMS, isDestructive: true},
        {id: "close-unpinned-tabs", section: s.MANAGE, label: lk("closeUnpinnedTabs"), icon: "iconClose", shortcut: "⌥⌘U", supportedKinds: ["tab"], platforms: ALL_PLATFORMS, isDestructive: true},
        {id: "native-doctree-menu", section: s.MANAGE, label: lk("nativeDocTreeMenu", "思源原生 · 文档树上下文菜单"), icon: "iconMenu", shortcut: "⌥/", supportedKinds: ["tab", "doc"], platforms: ALL_PLATFORMS},
        {id: "toggle-left-dock", section: s.MANAGE, label: lk("toggleLeftDock", "侧栏 · 切换左停靠栏"), icon: "iconLayoutLeft", shortcut: "⌥[", supportedKinds: ALL_KINDS, platforms: DESKTOP_ONLY},
        {id: "toggle-right-dock", section: s.MANAGE, label: lk("toggleRightDock", "侧栏 · 切换右停靠栏"), icon: "iconLayoutRight", shortcut: "⌥]", supportedKinds: ALL_KINDS, platforms: DESKTOP_ONLY},
        {id: "toggle-bottom-dock", section: s.MANAGE, label: lk("toggleBottomDock", "侧栏 · 切换底停靠栏"), icon: "iconLayoutBottom", shortcut: "⌥\\", supportedKinds: ALL_KINDS, platforms: DESKTOP_ONLY},
    ];
}

/**
 * 根据条目上下文与当前运行端侧，筛选当前可用的动作列表。
 */
function getAvailableActions(context, options = {}) {
    const safeCtx = context && typeof context === "object" ? context : extractActionContext(null);
    // 穿透命中（heading/block/task/tag/bookmark）保留原始 kind 以便上下文无损透传，
    // 但可用动作按 doc 语义筛选（同一 rootId/blockId 文档内容目标）。只在此处归一，
    // 不改变 extractActionContext 的上下文契约。
    const actionKind = ACTION_CONTEXT_KIND_ALIASES[safeCtx.kind] || safeCtx.kind;
    const platform = typeof options.platform === "string" && options.platform ? options.platform : "desktop";
    const i18n = options.i18n && typeof options.i18n === "object" ? options.i18n : {};
    const builtinDefs = getBuiltinActionDefinitions(i18n);
    const customDefs = Array.isArray(options.customActions) ? options.customActions : [];
    const allDefs = builtinDefs.concat(customDefs);

    const available = [];
    for (const def of allDefs) {
        if (!def || typeof def !== "object" || !def.id) continue;
        if (Array.isArray(def.supportedKinds) && def.supportedKinds.indexOf(actionKind) === -1) continue;
        if (Array.isArray(def.platforms) && def.platforms.indexOf(platform) === -1) continue;
        available.push({
            id: def.id,
            section: def.section || ACTION_SECTION_MAP.MANAGE,
            label: typeof def.label === "function" ? def.label(safeCtx) : String(def.label || def.id),
            icon: typeof def.icon === "function" ? def.icon(safeCtx) : String(def.icon || "iconFile"),
            shortcut: String(def.shortcut || ""),
            ...(def.cardShortcut ? {cardShortcut: String(def.cardShortcut)} : {}),
            isDestructive: Boolean(def.isDestructive),
        });
    }
    return available;
}

/**
 * 根据最近使用动作历史（MRU）对动作列表排序。
 * 保持不同 section（open / copy / manage）的既有分布，在同分区内部将高频/近期使用的动作前置。
 *
 * @param {Array<object>} actions 待排序动作列表
 * @param {Array<string>} [recentActionIds] 最近使用的动作 ID 列表（最近在前）
 * @returns {Array<object>} 排序后的动作列表副本
 */
function sortPaletteActionsByMru(actions, recentActionIds = []) {
    if (!Array.isArray(actions)) return [];
    if (!Array.isArray(recentActionIds) || recentActionIds.length === 0) return actions.slice();
    const rankMap = new Map();
    for (let i = 0; i < recentActionIds.length; i++) {
        const id = String(recentActionIds[i]);
        if (id && !rankMap.has(id)) {
            rankMap.set(id, i);
        }
    }
    const cloned = actions.slice();
    cloned.sort((a, b) => {
        const secA = a.section || "";
        const secB = b.section || "";
        if (secA !== secB) return 0;
        const rA = rankMap.has(a.id) ? rankMap.get(a.id) : 999;
        const rB = rankMap.has(b.id) ? rankMap.get(b.id) : 999;
        return rA - rB;
    });
    return cloned;
}

function isApplePlatform(platformHint) {
    if (typeof platformHint === "string" && platformHint) {
        return /^(?:mac|darwin|apple|ios)/i.test(platformHint.trim());
    }
    if (typeof navigator !== "undefined") {
        const raw = `${navigator.platform || ""} ${navigator.userAgent || ""}`;
        if (raw.trim()) return /Mac|iPhone|iPad|iPod|Darwin/i.test(raw);
    }
    if (typeof process !== "undefined" && process.platform) {
        return process.platform === "darwin";
    }
    return false;
}

function formatShortcutForPlatform(shortcut, platformHint) {
    if (typeof shortcut !== "string" || !shortcut) return "";
    if (isApplePlatform(platformHint)) return shortcut;
    return shortcut
        .replace(/⌥/g, "Alt+")
        .replace(/⌃/g, "Ctrl+")
        .replace(/⌘/g, "Ctrl+")
        .replace(/⇧/g, "Shift+")
        .replace(/\+\+/g, "+");
}

/**
 * 在动作画板内针对输入的查询过滤动作项（支持标签、ID、快捷键匹配与 MRU 偏好）。
 */
function filterPaletteActions(actions, query, options = {}) {
    if (!Array.isArray(actions)) return [];
    const recentActionIds = Array.isArray(options.recentActionIds) ? options.recentActionIds : [];
    const mruSorted = recentActionIds.length > 0
        ? sortPaletteActionsByMru(actions, recentActionIds)
        : actions;
    const selectionCtx = options.selectionContext ? analyzeSelectionContext(options.selectionContext) : null;
    const selectionText = typeof options.selectionContext === "string"
        ? options.selectionContext
        : (options.selectionContext?.text || "");

    let sourceActions = mruSorted;
    if (selectionText && selectionText.trim()) {
        sourceActions = rankActionsWithSelectionPromotion(mruSorted, selectionText, {
            isPluginInstalled: options.isPluginInstalled,
        }).map((item) => (
            item.recommended ? {...item, section: ACTION_SECTION_MAP.RECOMMENDED} : item
        ));
    } else if (selectionCtx && selectionCtx.kind !== "none") {
        sourceActions = rankActionsBySelectionContext(mruSorted, selectionCtx, {target: "palette"}).map((item) => (
            item.recommended ? {...item, section: ACTION_SECTION_MAP.RECOMMENDED} : item
        ));
    }

    const rawNeedle = typeof query === "string" ? query.trim().toLowerCase() : "";
    const limit = Number.isFinite(options.limit) && options.limit > 0
        ? Math.floor(options.limit)
        : Math.max(ACTION_MAX_RESULTS, sourceActions.length);

    if (!rawNeedle) {
        return sourceActions.slice(0, limit);
    }

    const needle = rawNeedle.slice(0, ACTION_MAX_QUERY_LENGTH);
    const scored = [];
    for (let i = 0; i < sourceActions.length; i++) {
        const action = sourceActions[i];
        if (!action || typeof action !== "object") continue;
        const label = String(action.label || "").toLowerCase();
        const id = String(action.id || "").toLowerCase();
        const shortcut = String(action.shortcut || "").toLowerCase();
        const platformShortcut = formatShortcutForPlatform(action.shortcut || "", "win").toLowerCase();

        let score = 0;
        if (label === needle || id === needle) score = 100;
        else if (label.startsWith(needle) || id.startsWith(needle)) score = 60;
        else if (label.indexOf(needle) >= 0 || id.indexOf(needle) >= 0) score = 30;
        else if ((shortcut && shortcut.indexOf(needle) >= 0) || (platformShortcut && platformShortcut.indexOf(needle) >= 0)) score = 10;
        if (score > 0) scored.push({action, score, index: i});
    }
    scored.sort((a, b) => (b.score - a.score) || (a.index - b.index));
    return scored.slice(0, limit).map((item) => item.action);
}

/**
 * 构造统一格式的操作执行回执。
 */
function createActionExecutionReceipt(actionId, context, success, message) {
    const safeCtx = context && typeof context === "object" ? context : extractActionContext(null);
    return {
        actionId: String(actionId || "unknown"),
        kind: safeCtx.kind,
        targetId: safeCtx.blockId || safeCtx.rootId || safeCtx.setId || "",
        title: safeCtx.title,
        success: Boolean(success),
        message: typeof message === "string" ? message : "",
        timestamp: Date.now(),
    };
}

const PALETTE_RESERVED_NAVIGATION_SHORTCUTS = Object.freeze([
    "⌃N", "⌃P", "⌘K", "⌃K", "Tab", "⇧Tab", "Esc", "Home", "End", "↑", "↓",
]);
const CARD_RESERVED_SHORTCUTS = Object.freeze(["⌘K"]);

function parseShortcutCombo(shortcut) {
    if (typeof shortcut !== "string") return null;
    let rest = shortcut.trim();
    if (!rest) return null;
    let alt = false;
    let cmd = false;
    let ctrl = false;
    let shift = false;
    while (rest.length > 0) {
        if (rest.startsWith("⌥")) { alt = true; rest = rest.slice(1); continue; }
        if (rest.startsWith("⌘")) { cmd = true; rest = rest.slice(1); continue; }
        if (rest.startsWith("⌃")) { ctrl = true; rest = rest.slice(1); continue; }
        if (rest.startsWith("⇧")) { shift = true; rest = rest.slice(1); continue; }
        break;
    }
    if (!rest) return null;
    let key = rest;
    if (key === "↵") key = "Enter";
    else if (key === "→") key = "ArrowRight";
    else if (key === "←") key = "ArrowLeft";
    else if (key === "↑") key = "ArrowUp";
    else if (key === "↓") key = "ArrowDown";
    else if (key === "Esc") key = "Escape";
    else if (/^[A-Za-z]$/.test(key)) key = key.toLowerCase();

    const signature = [
        alt ? "alt" : "",
        ctrl ? "ctrl" : "",
        cmd ? "cmd" : "",
        shift ? "shift" : "",
        key.toLowerCase(),
    ].filter(Boolean).join("+");

    return {alt, cmd, ctrl, shift, key, signature};
}

function matchesShortcutEvent(shortcut, event, options = {}) {
    if (!event || typeof event !== "object" || typeof event.key !== "string") return false;
    const combo = typeof shortcut === "string" ? parseShortcutCombo(shortcut) : shortcut;
    if (!combo) return false;
    const evKey = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (evKey !== combo.key) return false;

    const evAlt = Boolean(event.altKey);
    const evCtrl = Boolean(event.ctrlKey);
    const evMeta = Boolean(event.metaKey);
    const evShift = Boolean(event.shiftKey);
    if (evAlt !== combo.alt || evShift !== combo.shift) return false;

    if (combo.ctrl && !combo.cmd) {
        return evCtrl && !evMeta;
    }
    if (combo.cmd && !combo.ctrl) {
        if (options.strictMeta) return evMeta && !evCtrl;
        return evCtrl || evMeta;
    }
    if (combo.cmd && combo.ctrl) {
        return evCtrl && evMeta;
    }
    return !evCtrl && !evMeta;
}

/**
 * 画板快捷键单一事实源解析：优先精确匹配显式 ⌃ 组合，再匹配 ⌘/⌥/⇧ 组合。
 * 忽略无修饰的裸 Enter（由选中项执行逻辑接管）。
 */
function resolvePaletteDirectAction(actions, event) {
    if (!Array.isArray(actions) || !event || typeof event.key !== "string") return null;
    for (const action of actions) {
        if (!action || typeof action.shortcut !== "string") continue;
        const combo = parseShortcutCombo(action.shortcut);
        if (!combo || combo.signature === "enter") continue;
        if (combo.ctrl && !combo.cmd && matchesShortcutEvent(combo, event)) {
            return action;
        }
    }
    for (const action of actions) {
        if (!action || typeof action.shortcut !== "string") continue;
        const combo = parseShortcutCombo(action.shortcut);
        if (!combo || combo.signature === "enter") continue;
        if (!(combo.ctrl && !combo.cmd) && matchesShortcutEvent(combo, event)) {
            return action;
        }
    }
    return null;
}

/**
 * 卡片快捷键单一事实源解析：从 getBuiltinActionDefinitions().cardShortcut 解析直达动作 ID。
 */
function resolveCardDirectAction(event, definitions = getBuiltinActionDefinitions()) {
    if (!Array.isArray(definitions) || !event || typeof event.key !== "string") return null;
    for (const def of definitions) {
        if (!def || typeof def.cardShortcut !== "string") continue;
        if (matchesShortcutEvent(def.cardShortcut, event)) {
            return def.id;
        }
    }
    return null;
}

/**
 * 静态无冲突门禁校验：检查画板区、卡片区与导航保留热键之间是否存在重复或死绑。
 */
function validateActionShortcutRegistry(definitions = getBuiltinActionDefinitions()) {
    const errors = [];
    const paletteMap = new Map();
    const cardMap = new Map();
    const reservedPalette = new Set(PALETTE_RESERVED_NAVIGATION_SHORTCUTS.map((s) => parseShortcutCombo(s)?.signature).filter(Boolean));
    const reservedCard = new Set(CARD_RESERVED_SHORTCUTS.map((s) => parseShortcutCombo(s)?.signature).filter(Boolean));

    for (const def of definitions) {
        if (!def || !def.id) continue;
        if (def.shortcut) {
            const combo = parseShortcutCombo(def.shortcut);
            if (!combo) {
                errors.push(`invalid palette shortcut "${def.shortcut}" on ${def.id}`);
            } else {
                if (reservedPalette.has(combo.signature)) {
                    errors.push(`palette shortcut ${def.shortcut} on ${def.id} collides with reserved navigation key`);
                }
                const existing = paletteMap.get(combo.signature) || [];
                const kinds = Array.isArray(def.supportedKinds) ? def.supportedKinds : ["*"];
                for (const prev of existing) {
                    const overlap = prev.kinds.includes("*") || kinds.includes("*") || prev.kinds.some((k) => kinds.includes(k));
                    if (overlap) {
                        errors.push(`duplicate palette shortcut ${def.shortcut}: ${prev.id} vs ${def.id}`);
                    }
                }
                existing.push({id: def.id, kinds});
                paletteMap.set(combo.signature, existing);
            }
        }
        if (def.cardShortcut) {
            const combo = parseShortcutCombo(def.cardShortcut);
            if (!combo) {
                errors.push(`invalid cardShortcut "${def.cardShortcut}" on ${def.id}`);
            } else {
                if (reservedCard.has(combo.signature)) {
                    errors.push(`cardShortcut ${def.cardShortcut} on ${def.id} collides with reserved card key`);
                }
                if (Array.isArray(def.supportedKinds) && !def.supportedKinds.includes("tab")) {
                    errors.push(`cardShortcut ${def.cardShortcut} on ${def.id} does not support "tab" kind`);
                }
                if (cardMap.has(combo.signature)) {
                    errors.push(`duplicate cardShortcut ${def.cardShortcut}: ${cardMap.get(combo.signature)} vs ${def.id}`);
                } else {
                    cardMap.set(combo.signature, def.id);
                }
            }
        }
    }

    return {
        ok: errors.length === 0,
        errors,
        paletteCount: paletteMap.size,
        cardCount: cardMap.size,
    };
}

module.exports = {
    ACTION_SECTIONS: ACTION_SECTION_MAP,
    ACTION_MAX_QUERY_LENGTH,
    ACTION_MAX_RESULTS,
    PALETTE_RESERVED_NAVIGATION_SHORTCUTS,
    CARD_RESERVED_SHORTCUTS,
    extractActionContext,
    getBuiltinActionDefinitions,
    getAvailableActions,
    sortPaletteActionsByMru,
    filterPaletteActions,
    parseShortcutCombo,
    isApplePlatform,
    formatShortcutForPlatform,
    matchesShortcutEvent,
    resolvePaletteDirectAction,
    resolveCardDirectAction,
    validateActionShortcutRegistry,
    createActionExecutionReceipt,
    analyzeSelectionContext,
    classifySelectionContext,
    rankActionsWithSelectionPromotion,
    rankPaletteActionsBySelection: (actions, selectionInput) => rankActionsBySelectionContext(actions, selectionInput, {target: "palette"}),
};
