/**
 * 切换器三栏可拖拽布局纯函数（topic#174 / 2026.12.39 切换器专项）。
 * 左栏 200–360px，右预览 300–520px，中栏自适应且保底 420px；不足先折右 40px 轨。
 * 0 表示跟随视口默认比例：左 clamp(200,17vw,300)，右 clamp(300,28vw,460)。
 */
export interface SwitcherLayoutPrefs {
    leftWidth?: number;
    previewWidth?: number;
}

export interface SwitcherLayoutWidths {
    leftWidth: number;
    previewWidth: number;
}

export interface FittedSwitcherLayout extends SwitcherLayoutWidths {
    previewRail: boolean;
}

export const SWITCHER_LAYOUT_LIMITS = {
    leftMin: 200,
    leftMax: 360,
    previewMin: 300,
    previewMax: 520,
    mainMin: 420,
    previewRail: 40,
};

const clampInt = (value: number, min: number, max: number): number =>
    Math.min(max, Math.max(min, Math.round(value)));

function clampStored(value: unknown, min: number, max: number): number {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? clampInt(n, min, max) : 0;
}

export function normalizeSwitcherLayout(value: unknown): Required<SwitcherLayoutPrefs> {
    const src = value && typeof value === "object" && !Array.isArray(value) ? value as SwitcherLayoutPrefs : {};
    return {
        leftWidth: clampStored(src.leftWidth, SWITCHER_LAYOUT_LIMITS.leftMin, SWITCHER_LAYOUT_LIMITS.leftMax),
        previewWidth: clampStored(src.previewWidth, SWITCHER_LAYOUT_LIMITS.previewMin, SWITCHER_LAYOUT_LIMITS.previewMax),
    };
}

export function defaultSwitcherLayoutWidths(viewportWidth: number): SwitcherLayoutWidths {
    const vw = Math.max(0, Number(viewportWidth) || 0);
    return {
        leftWidth: clampInt(vw * 0.17 || 245, SWITCHER_LAYOUT_LIMITS.leftMin, 300),
        previewWidth: clampInt(vw * 0.28 || 403, SWITCHER_LAYOUT_LIMITS.previewMin, 460),
    };
}

export function resolveSwitcherLayoutWidths(prefs: unknown, viewportWidth: number): SwitcherLayoutWidths {
    const normalized = normalizeSwitcherLayout(prefs);
    const defaults = defaultSwitcherLayoutWidths(viewportWidth);
    return {
        leftWidth: normalized.leftWidth || defaults.leftWidth,
        previewWidth: normalized.previewWidth || defaults.previewWidth,
    };
}

export function fitSwitcherLayoutWidths(prefs: unknown, viewportWidth: number): FittedSwitcherLayout {
    const base = resolveSwitcherLayoutWidths(prefs, viewportWidth);
    const vw = Math.max(0, Number(viewportWidth) || 0);
    const previewRail = vw > 0 && vw - base.leftWidth - base.previewWidth < SWITCHER_LAYOUT_LIMITS.mainMin;
    return {
        leftWidth: base.leftWidth,
        previewWidth: previewRail ? SWITCHER_LAYOUT_LIMITS.previewRail : base.previewWidth,
        previewRail,
    };
}
