// 小驴雷切 —— 片段工作室浮层层级与全局监听回收控制器（从 snippet-studio-ui.js 按功能拆出）
// Q-01：浮层统一上界 1349（低于确认框 1350）；优先占用宿主 zIndex 栈，无宿主时从 901 起单调递增。
const OVERLAY_Z_MAX = 1349;
const OVERLAY_Z_FALLBACK_BASE = 900;

export interface SnippetOverlayController {
    overlayDisposables: Set<() => void>;
    overlayKeyStack: any[];
    nextOverlayZIndex(): number;
    applyOverlayLayer<T>(el: T): T;
    popOverlayKeyTarget(target: any): void;
    pushOverlayKeyTarget(target: any): void;
    isTopOverlayKeyTarget(target: any): boolean;
    disposeAllOverlays(): number;
}

export function createSnippetOverlayController(win: any): SnippetOverlayController {
    const overlayDisposables = new Set<() => void>();
    const overlayKeyStack: any[] = [];
    let overlayZCounter = 0;
    // 片段工坊的浮层不再写死 10001：优先占用宿主 zIndex 栈，保证后开的浮层
    // （投稿指南、原生确认框/菜单）始终高于先开的商店/回收站；宿主未提供
    // zIndex 时才使用内部单调递增回退，避免测试/旧宿主退化成固定层级。
    const nextOverlayZIndex = () => {
        try {
            const host = win?.siyuan;
            const current = Number(host?.zIndex);
            if (host && Number.isFinite(current) && current >= 0) {
                const next = Math.min(OVERLAY_Z_MAX, Math.max(current, 200) + 1);
                if (next > current) host.zIndex = next;
                return next;
            }
        } catch (_) { /* ignore host stack access */ }
        overlayZCounter += 1;
        return Math.min(OVERLAY_Z_MAX, OVERLAY_Z_FALLBACK_BASE + overlayZCounter);
    };
    const applyOverlayLayer = (el) => {
        try { el.style.zIndex = String(nextOverlayZIndex()); } catch (_) { /* ignore */ }
        return el;
    };
    const popOverlayKeyTarget = (target) => {
        const index = overlayKeyStack.indexOf(target);
        if (index >= 0) overlayKeyStack.splice(index, 1);
    };
    const pushOverlayKeyTarget = (target) => {
        popOverlayKeyTarget(target);
        overlayKeyStack.push(target);
    };
    const isTopOverlayKeyTarget = (target) => overlayKeyStack[overlayKeyStack.length - 1] === target;
    const disposeAllOverlays = () => {
        let released = 0;
        for (const release of Array.from(overlayDisposables)) {
            try { release(); } finally { released += 1; }
        }
        overlayDisposables.clear();
        overlayKeyStack.length = 0;
        return released;
    };
    return {
        overlayDisposables,
        overlayKeyStack,
        nextOverlayZIndex,
        applyOverlayLayer,
        popOverlayKeyTarget,
        pushOverlayKeyTarget,
        isTopOverlayKeyTarget,
        disposeAllOverlays,
    };
}

export { OVERLAY_Z_MAX, OVERLAY_Z_FALLBACK_BASE };
