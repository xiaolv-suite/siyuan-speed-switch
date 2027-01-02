// 批量关闭页签守卫：保护含未保存表单改动的插件/自定义页签，避免批关误杀用户输入。

const DIRTY_SELECTOR = '[data-dirty="true"], [data-unsaved="true"], [aria-dirty="true"], .is-dirty, .sw--dirty';
const SEARCH_INPUT_SELECTOR = 'input[type="search"], [role="searchbox"], .sw__search, .b3-text-field--search';
const NON_VALUE_INPUT_TYPES = new Set(["search", "button", "submit", "reset", "hidden", "image"]);

function isHiddenElement(el: any): boolean {
    if (!el || typeof el !== "object") return false;
    let cur = el;
    while (cur && typeof cur === "object") {
        if (cur.hidden === true) return true;
        if (typeof cur.classList?.contains === "function" && cur.classList.contains("fn__none")) return true;
        cur = cur.parentElement;
    }
    return false;
}

function matchesOrHasVisibleDirtyMarker(root: any): boolean {
    if (!root || typeof root !== "object") return false;
    if (typeof root.matches === "function" && root.matches(DIRTY_SELECTOR) && !isHiddenElement(root)) {
        return true;
    }
    if (typeof root.querySelectorAll !== "function") return false;
    const nodes = root.querySelectorAll(DIRTY_SELECTOR);
    for (const node of nodes) {
        if (!isHiddenElement(node)) return true;
    }
    return false;
}

function isDocumentEditorTab(tab: any): boolean {
    const panel = tab?.panelElement;
    if (panel && typeof panel.querySelector === "function" && panel.querySelector(".protyle-wysiwyg")) {
        return true;
    }
    return false;
}

/** 判断页签是否为插件/自定义非文档页签（普通思源文档编辑页签返回 false）。 */
export function isPluginOrCustomTab(tab: any): boolean {
    if (!tab || typeof tab !== "object") return false;
    if (Boolean(tab?.model?.custom)) return true;
    if (isDocumentEditorTab(tab)) return false;
    const panel = tab?.panelElement;
    if (panel && typeof panel.querySelector === "function") {
        if (panel.querySelector("[data-type='custom'], .sw-snippet-studio-host, .sw-platform-surface, .sw-settings, form, input, textarea, select")) {
            return true;
        }
    }
    const rootId = tab?.model?.rootId || tab?.rootId || "";
    return !rootId && Boolean(panel || tab?.headElement);
}

function hasModifiedFormControl(panel: any): boolean {
    if (!panel || typeof panel.querySelectorAll !== "function") return false;
    const controls = panel.querySelectorAll('input, textarea, select, [contenteditable="true"]');
    for (const el of controls) {
        if (!el || isHiddenElement(el)) continue;
        if (el.disabled === true || el.readOnly === true) continue;
        if (typeof el.matches === "function" && el.matches(SEARCH_INPUT_SELECTOR)) continue;
        const tag = String(el.tagName || "").toLowerCase();
        if (tag === "input") {
            const inputType = String(el.type || "text").toLowerCase();
            if (NON_VALUE_INPUT_TYPES.has(inputType)) continue;
            if (inputType === "checkbox" || inputType === "radio") {
                if (typeof el.defaultChecked === "boolean" && Boolean(el.checked) !== el.defaultChecked) {
                    return true;
                }
                continue;
            }
            if (typeof el.defaultValue === "string" && String(el.value ?? "") !== el.defaultValue) {
                return true;
            }
            continue;
        }
        if (tag === "textarea") {
            if (typeof el.defaultValue === "string" && String(el.value ?? "") !== el.defaultValue) {
                return true;
            }
            continue;
        }
        if (tag === "select") {
            const options = Array.from(el.options || []) as any[];
            if (options.some((opt) => opt && opt.defaultSelected === true)) {
                if (options.some((opt) => opt && Boolean(opt.selected) !== Boolean(opt.defaultSelected))) {
                    return true;
                }
            }
            continue;
        }
        if (el.dataset?.dirty === "true" || el.dataset?.unsaved === "true") {
            return true;
        }
    }
    return false;
}

/** 检测插件/自定义页签是否存在未保存表单或显式脏状态。 */
export function isDirtyPluginTab(tab: any): boolean {
    if (!isPluginOrCustomTab(tab)) return false;
    if (
        tab?.dirty === true
        || tab?.isDirty === true
        || tab?.model?.dirty === true
        || tab?.model?.isDirty === true
        || tab?.model?.hasUnsavedChanges === true
    ) {
        return true;
    }
    if (matchesOrHasVisibleDirtyMarker(tab?.headElement) || matchesOrHasVisibleDirtyMarker(tab?.panelElement)) {
        return true;
    }
    return hasModifiedFormControl(tab?.panelElement);
}

/** 将批量关闭目标切分为可安全关闭集合与需保护的脏表单插件页签集合。 */
export function partitionTabsForBatchClose<T>(tabs: readonly T[]): {
    closable: T[];
    protectedDirty: T[];
} {
    const closable: T[] = [];
    const protectedDirty: T[] = [];
    for (const tab of Array.isArray(tabs) ? tabs : []) {
        if (isDirtyPluginTab(tab)) {
            protectedDirty.push(tab);
        } else {
            closable.push(tab);
        }
    }
    return {closable, protectedDirty};
}
