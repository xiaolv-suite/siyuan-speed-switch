"use strict";

import {isImeComposing} from "./libs/core/lv-ime";
// T-6871 平台 UI 原语 DOM 构造助手（RZ-1，ADR 0079）。
// 只产出 sw-platform-* class 的元素（样式见 _platform-shell.scss），不持有业务状态；
// document 由调用方注入（缺省取全局 document），便于 jsdom 单测与宿主装配模块复用。

const PLATFORM_STATUS_STATES = Object.freeze(["ready", "loading", "stale", "dirty", "blocked", "error"]);

function normalizePlatformStatusState(value) {
    return PLATFORM_STATUS_STATES.includes(value) ? value : "";
}

function createPlatformElement(doc, tag, className, text = undefined) {
    const element = (doc || document).createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = text;
    return element;
}

/**
 * 六态状态徽标（ready/loading/stale/dirty/blocked/error）。
 * 非法状态回落中性徽标——不猜测为 ready（诚实呈现受限/未知）。
 */
function createPlatformStatus(doc, state, label) {
    const status = createPlatformElement(doc, "span", "sw-platform-status");
    const normalized = normalizePlatformStatusState(state);
    if (normalized) status.dataset.state = normalized;
    if (label !== undefined && label !== null) status.textContent = String(label);
    return status;
}

/** 键位提示芯片（如 Tab / 1-9 / Enter）。 */
function createPlatformKbd(doc, text) {
    return createPlatformElement(doc, "span", "sw-platform-kbd", text === undefined || text === null ? "" : String(text));
}

/**
 * 分段控件：items = [{value, label}]，仅合法（非空字符串 value）项入列；
 * active 命中才高亮（非法 active 无高亮项，不猜默认值）。点击切换高亮并回调
 * onChange(value)；同值重复点击不重复回调。aria=radiogroup/radio/aria-checked。
 */
function createPlatformSegmented(doc, options: any = {}) {
    const seg = createPlatformElement(doc, "div", "sw-platform-seg");
    seg.setAttribute("role", "radiogroup");
    if (options.ariaLabel) seg.setAttribute("aria-label", String(options.ariaLabel));
    const items = Array.isArray(options.items) ? options.items : [];
    let active = typeof options.active === "string" ? options.active : "";
    const buttons = [];
    items.forEach((item) => {
        if (!item || typeof item.value !== "string" || !item.value) return;
        const button = createPlatformElement(doc, "button", "sw-platform-seg__item", item.label === undefined || item.label === null ? item.value : String(item.label));
        button.type = "button";
        button.dataset.value = item.value;
        button.setAttribute("role", "radio");
        button.setAttribute("aria-checked", String(item.value === active));
        if (item.value === active) button.classList.add("is-active");
        // T-7175：radiogroup 键盘合同——roving tabindex（单 Tab 停靠）+ 方向键循环选择。
        button.addEventListener("keydown", (event) => {
            const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
            const backward = event.key === "ArrowLeft" || event.key === "ArrowUp";
            if (!forward && !backward) return;
            event.preventDefault();
            const currentIndex = buttons.indexOf(event.currentTarget);
            if (currentIndex < 0 || buttons.length === 0) return;
            const next = buttons[(currentIndex + (forward ? 1 : -1) + buttons.length) % buttons.length];
            next.focus();
            next.click();
        });
        button.addEventListener("click", () => {
            if (active === item.value) return;
            active = item.value;
            buttons.forEach((candidate) => {
                const on = candidate.dataset.value === active;
                candidate.classList.toggle("is-active", on);
                candidate.setAttribute("aria-checked", String(on));
            });
            applyRovingTabindex();
            if (typeof options.onChange === "function") options.onChange(item.value);
        });
        buttons.push(button);
        seg.appendChild(button);
    });
    // T-7175：单 Tab 停靠——选中项（或无选中时首项）保留 Tab 序，其余 -1。
    const applyRovingTabindex = () => {
        const hasActive = buttons.some((candidate) => candidate.dataset.value === active);
        buttons.forEach((candidate, index) => {
            candidate.tabIndex = (candidate.dataset.value === active || (!hasActive && index === 0)) ? 0 : -1;
        });
    };
    applyRovingTabindex();
    return seg;
}

/**
 * 胶囊动作按钮：soft=true 为次级（主色软底），默认主色实底；
 * onClick 缺省时仍产出可用按钮（调用方自行绑定）。
 */
function createPlatformPillAction(doc, options: any = {}) {
    const button = createPlatformElement(doc, "button", "sw-platform-action sw-platform-action--pill", options.label === undefined || options.label === null ? "" : String(options.label));
    button.type = "button";
    if (options.soft) button.classList.add("sw-platform-action--soft");
    if (typeof options.onClick === "function") button.addEventListener("click", options.onClick);
    return button;
}

/**
 * 给思源原生 Dialog 标题栏补一枚轻量 Esc 提示。
 * Dialog 自带关闭按钮与 Escape 行为，这个助手只补可发现性，不接管销毁流程。
 * 重复调用保持幂等，便于不同宿主在 Dialog 初始化后统一挂载。
 */
function markSwDialogHostElement(root) {
    if (!root || !root.classList) return;
    if (root.classList.contains("b3-dialog")) {
        root.classList.add("sw-dialog-host");
        return;
    }
    const dialogRoot = root.closest ? root.closest(".b3-dialog") : null;
    if (dialogRoot && dialogRoot.classList) dialogRoot.classList.add("sw-dialog-host");
}

/** 为弹窗根与 role=dialog 容器补可访问名称（已有 aria-label/aria-labelledby 时保留调用方语义）。 */
function applySwDialogAccessibleName(root, titleText) {
    const name = String(titleText || "").trim();
    if (!name || !root) return;
    const container = (root.querySelector && root.querySelector(".b3-dialog__container"))
        || (root.closest && root.closest(".b3-dialog__container"))
        || root;
    for (const el of [root, container]) {
        if (!el || typeof el.setAttribute !== "function" || typeof el.getAttribute !== "function") continue;
        if (!el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby")) {
            el.setAttribute("aria-label", name);
        }
    }
}

function markSwMobileCloseContainers(root, header) {
    if (header && header.classList) header.classList.add("sw-dialog--has-mobile-close");
    const container = (header && header.closest ? header.closest(".b3-dialog__container") : null)
        || (root && root.closest ? root.closest(".b3-dialog__container") : null)
        || (root && root.querySelector ? root.querySelector(".b3-dialog__container") : null);
    if (container && container.classList) container.classList.add("sw-dialog--has-mobile-close");
}

function mountPlatformDialogCloseHint(dialogElement, label = "to close", doc = undefined) {
    const root = dialogElement && typeof dialogElement.querySelector === "function" ? dialogElement : null;
    if (!root) return null;
    markSwDialogHostElement(root);
    const header = root.querySelector(".b3-dialog__header");
    const close = header && header.querySelector(".b3-dialog__close");
    if (!header || !close) return null;
    const existing = header.querySelector(".sw-platform-dialog__close-hint");
    if (existing) return existing;
    header.classList.add("sw-platform-dialog__header");
    close.classList.add("sw-platform-dialog__close-button");
    const hint = createPlatformElement(doc || root.ownerDocument || document, "span", "sw-platform-dialog__close-hint");
    const normalizedLabel = label === undefined || label === null || String(label).trim() === ""
        ? "to close"
        : String(label).trim();
    hint.setAttribute("aria-label", `Esc ${normalizedLabel}`);
    hint.appendChild(createPlatformKbd(doc || root.ownerDocument || document, "Esc"));
    const text = createPlatformElement(doc || root.ownerDocument || document, "span", "sw-platform-dialog__close-hint-label", normalizedLabel);
    hint.appendChild(text);
    header.insertBefore(hint, close);
    return hint;
}

/**
 * 为弹窗容器注入轻量 WAI-ARIA 焦点循环守卫（Focus Trap）。
 * 拦截 Tab 与 Shift+Tab，防止焦点溢出至底层背景页面。
 */
function trapDialogFocus(dialogElement) {
    const root = dialogElement && typeof dialogElement.querySelector === "function" ? dialogElement : null;
    if (!root) return () => {};
    if (root.dataset && root.dataset.swFocusTrapAttached === "true") {
        return typeof root.__swFocusTrapCleanup === "function" ? root.__swFocusTrapCleanup : () => {};
    }
    if (root.dataset) root.dataset.swFocusTrapAttached = "true";

    const focusableSelector = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

    // 记录打开弹窗前前台的聚焦元素，用于弹窗销毁后安全归还焦点
    const previousActive = root.ownerDocument?.activeElement;

    const onKeydown = (event) => {
        if (isImeComposing(event) || event.defaultPrevented) return;
        const doc = root.ownerDocument || (typeof document !== "undefined" ? document : null);
        const commonMenu = doc?.getElementById ? doc.getElementById("commonMenu") : null;
        if (commonMenu && !commonMenu.classList?.contains?.("fn__none")) return;
        if (event.key === "Escape") {
            const target = event.target;
            if (target && typeof target.closest === "function") {
                const innerDialog = target.closest(".sw-platform-dialog");
                if (innerDialog && innerDialog !== root && root.contains(innerDialog)) return;
            }
            const closeBtn = root.querySelector(".sw-platform-header__close, .sw-platform-dialog__close-button, button.b3-dialog__close, .b3-dialog__close");
            if (closeBtn) {
                event.preventDefault();
                event.stopPropagation();
                if (typeof closeBtn.click === "function") {
                    closeBtn.click();
                } else if (typeof closeBtn.dispatchEvent === "function") {
                    closeBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
                }
                return;
            }
            return;
        }
        if (event.key !== "Tab") return;
        const target = event.target;
        if (target && typeof target.closest === "function") {
            const innerDialog = target.closest(".sw-platform-dialog");
            if (innerDialog && innerDialog !== root && root.contains(innerDialog)) return;
        }
        const focusables: any[] = Array.from(root.querySelectorAll(focusableSelector))
            .filter((el: any) => {
                if (typeof el.closest === "function") {
                    if (el.closest(".fn__none") || el.closest("[inert]")) return false;
                    const scopeDialog = el.closest(".sw-platform-dialog");
                    if (scopeDialog && scopeDialog !== root && root.contains(scopeDialog)) return false;
                }
                const style = el.ownerDocument?.defaultView?.getComputedStyle(el);
                return style ? style.display !== "none" && style.visibility !== "hidden" : true;
            });
        if (focusables.length === 0) {
            event.preventDefault();
            return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = doc?.activeElement;
        if (active && typeof active.closest === "function" && active.closest('.b3-menu, #commonMenu, .protyle-hint, [role="menu"]')) return;

        if (event.shiftKey) {
            if (active === first || !root.contains(active)) {
                event.preventDefault();
                try { last.focus({preventScroll: true}); } catch (_) { last.focus(); }
            }
        } else {
            if (active === last || !root.contains(active)) {
                event.preventDefault();
                try { first.focus({preventScroll: true}); } catch (_) { first.focus(); }
            }
        }
    };

    root.addEventListener("keydown", onKeydown);
    let observer = null;
    let cleaned = false;
    const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        root.removeEventListener("keydown", onKeydown);
        if (observer) {
            try { observer.disconnect(); } catch (_) {}
            observer = null;
        }
        if (root.dataset) delete root.dataset.swFocusTrapAttached;
        if (root.__swFocusTrapCleanup === cleanup) {
            try { delete root.__swFocusTrapCleanup; } catch (_) { root.__swFocusTrapCleanup = null; }
        }
        if (previousActive && typeof previousActive.focus === "function" && previousActive.isConnected) {
            try { previousActive.focus({preventScroll: true}); } catch (_) {}
        }
    };
    try { root.__swFocusTrapCleanup = cleanup; } catch (_) {}
    // 销毁回调兜底：Dialog.destroy()/element.remove() 摘除节点后自动摘除 keydown 监听并归还焦点，
    // 避免 trapDialogFocus 的 cleanup 被丢弃后残留监听与闭包泄漏。
    const watchTarget = root.ownerDocument?.body || root.parentNode;
    const MutationObserverCtor = root.ownerDocument?.defaultView?.MutationObserver
        || (typeof MutationObserver === "function" ? MutationObserver : null);
    if (watchTarget && MutationObserverCtor) {
        observer = new MutationObserverCtor(() => {
            if (root.isConnected === false) cleanup();
        });
        try { observer.observe(watchTarget, {childList: true, subtree: true}); } catch (_) { observer = null; }
    }
    return cleanup;
}

/**
 * 显式释放由 mountPlatformDialogTitleWrap 自动挂载的焦点陷阱（供 destroyCallback 提前调用）。
 */
function releasePlatformDialogFocusTrap(dialogElement) {
    const root = dialogElement && typeof dialogElement.querySelector === "function" ? dialogElement : null;
    const container = root && root.closest ? root.closest(".b3-dialog__container") || root : root;
    if (container && typeof container.__swFocusTrapCleanup === "function") {
        container.__swFocusTrapCleanup();
    }
}

// ==================== 动态浮层层级（R-02） ====================
// 高值硬编码收敛：按宿主 window.siyuan.zIndex 栈顺序分配层级，
// 上界 1349，低于全生态统一确认层令牌 --lv-z-confirm(1350)。
const DYNAMIC_OVERLAY_Z_BASE = 200;
const DYNAMIC_OVERLAY_Z_MAX = 1349;

function resolveDynamicOverlayZIndex(hostWin) {
    const w = hostWin && typeof hostWin === "object" ? hostWin : (typeof window !== "undefined" ? window : null);
    const siyuan = w && w.siyuan ? w.siyuan : null;
    const current = Number(siyuan?.zIndex);
    const base = Number.isFinite(current) && current >= 0 ? Math.max(current, DYNAMIC_OVERLAY_Z_BASE) : DYNAMIC_OVERLAY_Z_BASE;
    const next = Math.min(base + 1, DYNAMIC_OVERLAY_Z_MAX);
    if (siyuan) {
        try { siyuan.zIndex = Math.max(current || 0, next); } catch (_) {}
    }
    return next;
}

function applyDynamicOverlayLayer(el, hostWin = undefined) {
    if (!el || !el.style) return 0;
    const z = resolveDynamicOverlayZIndex(hostWin);
    try { el.style.zIndex = String(z); } catch (_) {}
    return z;
}

function checkIsMobileFrontend(doc) {
    if (typeof window !== "undefined") {
        const w = window;
        if (w.siyuan?.config?.system?.container === "ios" || w.siyuan?.config?.system?.container === "android") return true;
        if (typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return true;
        if (typeof w.innerWidth === "number" && w.innerWidth <= 768) return true;
    }
    const d = doc || (typeof document !== "undefined" ? document : null);
    const html = d ? d.documentElement : null;
    if (html && (html.classList.contains("body--mobile") || html.classList.contains("neo-mobile") || html.getAttribute("data-theme-mode") === "mobile")) return true;
    return false;
}

/**
 * 显式装配弹窗移动端关闭按钮（直连 dialog.destroy()），确保移动端 100% 具备可触控关闭出口。
 */
function mountPlatformDialogMobileClose(dialogElement, onClose, doc = undefined) {
    const root = dialogElement && typeof dialogElement.querySelector === "function" ? dialogElement : null;
    if (!root) return null;
    markSwDialogHostElement(root);
    const header = root.querySelector(".b3-dialog__header");
    if (!header) return null;
    let btn = header.querySelector(".sw-dialog__mobile-close-btn");
    const d = doc || root.ownerDocument || document;
    if (!btn) {
        btn = createPlatformElement(d, "button", "b3-button b3-button--text sw-dialog__mobile-close-btn");
        btn.type = "button";
        btn.setAttribute("aria-label", "Close");
        btn.setAttribute("title", "Close");
        btn.innerHTML = '<svg width="18" height="18" aria-hidden="true"><use xlink:href="#iconClose"></use></svg>';
        header.appendChild(btn);
    }
    markSwMobileCloseContainers(root, header);
    if (typeof onClose === "function") {
        btn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            onClose();
        };
    }
    return btn;
}

/**
 * 给思源原生 Dialog 标题栏装配统一的品牌标题栏规范（.lv-dialog-title-wrap）。
 * 包含 22×22 紫底白标 + 标题 + 版本胶囊，重复调用保持幂等。
 */
function mountPlatformDialogTitleWrap(dialogElement, titleText, badgeText, iconName = "iconLvSpeedSwitch", doc = undefined) {
    const root = dialogElement && typeof dialogElement.querySelector === "function" ? dialogElement : null;
    if (!root) return null;
    markSwDialogHostElement(root);
    applySwDialogAccessibleName(root, titleText);
    const header = root.querySelector(".b3-dialog__header");
    const titleEl = header && (header.querySelector(".b3-dialog__title") || (header.textContent && header.textContent.trim() ? header : null));
    if (!header || !titleEl) return null;
    const existing = header.querySelector(".lv-dialog-title-wrap");
    if (existing) {
        if (header.querySelector(".sw-dialog__mobile-close-btn")) {
            markSwMobileCloseContainers(root, header);
        }
        return existing;
    }
    const container = root.closest ? root.closest(".b3-dialog__container") || root : root;
    if (container && container.classList) container.classList.add("sw-platform-dialog");
    if (container && typeof container.setAttribute === "function") {
        if (!container.getAttribute("role")) container.setAttribute("role", "dialog");
        if (!container.getAttribute("aria-modal")) container.setAttribute("aria-modal", "true");
    }
    // T-7576: 自动装配无障碍焦点捕获循环
    trapDialogFocus(container);
    const d = doc || root.ownerDocument || document;
    const wrap = createPlatformElement(d, "div", "lv-dialog-title-wrap");
    const iconSpan = createPlatformElement(d, "span", "lv-dialog-title-icon");
    const safeDialogIcon = /^[A-Za-z][A-Za-z0-9_-]*$/.test(String(iconName || "")) ? String(iconName) : "iconLvSpeedSwitch";
    iconSpan.innerHTML = `<svg aria-hidden="true"><use xlink:href="#${safeDialogIcon}"></use></svg>`;
    const titleSpan = createPlatformElement(d, "span", "lv-dialog-title-text", titleText || "");
    wrap.append(iconSpan, titleSpan);
    if (badgeText) {
        const badgeSpan = createPlatformElement(d, "span", "lv-dialog-title-badge", badgeText);
        wrap.appendChild(badgeSpan);
    }
    if (titleEl === header) {
        Array.from(header.childNodes as any).forEach((node: any) => {
            if (node.nodeType === 3 || (node.classList && !node.classList.contains("b3-dialog__close") && !node.classList.contains("sw-platform-dialog__close-hint"))) {
                node.remove();
            }
        });
        header.insertBefore(wrap, header.firstChild || null);
    } else {
        titleEl.textContent = "";
        titleEl.appendChild(wrap);
    }
    const outerClose = root.querySelector && root.querySelector(".b3-dialog__container > .b3-dialog__close");
    if (outerClose && outerClose.style) {
        outerClose.style.setProperty("display", "none", "important");
    }
    // 为所有带标题栏的 Dialog 统一装配右上角 ✕ 关闭按钮（直连宿主关闭回调或 Esc 通道）
    if (!header.querySelector(".sw-dialog__mobile-close-btn")) {
        const mobileClose = createPlatformElement(d, "button", "b3-button b3-button--text sw-dialog__mobile-close-btn");
        mobileClose.type = "button";
        mobileClose.setAttribute("aria-label", "Close");
        mobileClose.setAttribute("title", "Close");
        mobileClose.innerHTML = '<svg width="18" height="18" aria-hidden="true"><use xlink:href="#iconClose"></use></svg>';
        mobileClose.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const nativeClose = root.querySelector(".b3-dialog__close:not(.sw-dialog__mobile-close-btn)");
            if (nativeClose && nativeClose !== mobileClose) {
                if (typeof nativeClose.click === "function") {
                    nativeClose.click();
                    return;
                }
                if (typeof nativeClose.dispatchEvent === "function") {
                    nativeClose.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
                    return;
                }
            }
            const escEvent = new KeyboardEvent("keydown", {
                key: "Escape",
                code: "Escape",
                keyCode: 27,
                which: 27,
                bubbles: true,
                cancelable: true,
            });
            root.dispatchEvent(escEvent);
            if (root.ownerDocument?.defaultView) {
                root.ownerDocument.defaultView.dispatchEvent(escEvent);
            }
        });
        header.appendChild(mobileClose);
    }
    markSwMobileCloseContainers(root, header);
    return wrap;
}

/**
 * OPT-11a：无边框 Electron 窗口的「窗口按钮避让」判定。
 *
 * 旧实现先嗅 UA（`/Electron/i.test(navigator.userAgent)`）再探 DOM；UA 是粗代理，
 * 在思源移动端容器/浏览器里同样可能命中 "Electron" 字样，导致避让类被误加。
 * 现在只认**能力事实**：思源无边框窗口自带的窗口按钮是否真的在 DOM 里
 * （`#minWindow/#maxWindow/#closeWindow/.toolbar__window`）。按钮在 = 需要避让，
 * 按钮不在 = 不需要，判定更准且与 UA 无关。
 *
 * 思源 3.9+ Windows 改用 Electron Window Controls Overlay，按钮由宿主原生绘制、
 * 不再有上述 DOM；这类宿主由 `_platform-shell.scss` 的
 * `html.window-controls-overlay` + `--b3-window-controls-width` 规则单独避让，
 * 不要在这里补 DOM 选择器给 `.sw-dialog--frameless-avoidance` 叠加固定 140px。
 */
function isFramelessWindowHost() {
    if (typeof document === "undefined" || !document) return false;
    try {
        return Boolean(document.querySelector("#minWindow, #maxWindow, #closeWindow, .toolbar__window"));
    } catch {
        return false;
    }
}

// R-01：不依赖 siyuan.Dialog 的自建 DOM 确认框兜底。
// 无原生 confirm/prompt/alert、不阻塞 Electron；alertdialog + 默认焦点落在取消 + Tab 闭环 + Esc/遮罩取消。
function openDomConfirmDialog(message, options: any = {}, opener = null, doc = null) {
    const d = doc || (typeof document !== "undefined" ? document : null);
    return new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (accepted) => {
            if (settled) return;
            settled = true;
            resolve(accepted);
        };
        const root = d ? (d.body || d.documentElement) : null;
        if (!d || !root) {
            finish(false);
            return;
        }
        const overlay = d.createElement("div");
        overlay.className = "sw-dialog-confirm-overlay";
        overlay.style.cssText = "position:fixed;inset:0;z-index:var(--lv-z-confirm,1350);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:rgba(0,0,0,.32);";
        const box = d.createElement("div");
        box.className = "sw-dialog-confirm sw-dialog-confirm--dom";
        box.setAttribute("role", "alertdialog");
        box.setAttribute("aria-modal", "true");
        box.style.cssText = "width:min(420px,92vw);max-height:86vh;overflow:auto;box-sizing:border-box;padding:16px;border-radius:8px;background:var(--b3-theme-background,#fff);color:var(--b3-theme-on-background,#222);box-shadow:0 8px 32px rgba(0,0,0,.24);display:flex;flex-direction:column;gap:14px;";
        const titleEl = d.createElement("div");
        titleEl.className = "sw-dialog-confirm__title";
        titleEl.style.cssText = "font-weight:600;line-height:1.4;";
        titleEl.textContent = options.title || "Confirm";
        titleEl.id = `sw-confirm-title-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const msgEl = d.createElement("p");
        msgEl.className = "sw-dialog-confirm__msg";
        msgEl.style.cssText = "margin:0;line-height:1.55;white-space:pre-line;";
        msgEl.textContent = message;
        msgEl.id = `sw-confirm-msg-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        box.setAttribute("aria-labelledby", titleEl.id);
        box.setAttribute("aria-describedby", msgEl.id);
        const actions = d.createElement("div");
        actions.className = "sw-dialog-confirm__actions";
        actions.style.cssText = "display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;";
        const cancelBtn = d.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "b3-button b3-button--cancel";
        cancelBtn.textContent = options.cancelText || "Cancel";
        const okBtn = d.createElement("button");
        okBtn.type = "button";
        okBtn.className = "b3-button b3-button--text";
        okBtn.textContent = options.confirmText || "OK";
        if (options.danger) okBtn.style.color = "var(--b3-card-error-color, #d93025)";
        actions.append(cancelBtn, okBtn);
        box.append(titleEl, msgEl, actions);
        overlay.appendChild(box);
        const cleanup = () => {
            d.removeEventListener("keydown", onKeydown, true);
            overlay.remove();
            if (opener && opener.isConnected && typeof opener.focus === "function") {
                try { opener.focus({preventScroll: true}); } catch (_) { opener.focus(); }
            }
        };
        const close = (accepted) => {
            if (settled) return;
            finish(accepted);
            cleanup();
        };
        const onKeydown = (e) => {
            if (isImeComposing(e)) return;
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                close(false);
                return;
            }
            if (e.key === "Tab") {
                const ring = [cancelBtn, okBtn].filter((btn) => !btn.disabled);
                if (!ring.length) return;
                e.preventDefault();
                const current = ring.indexOf(d.activeElement);
                const step = e.shiftKey ? -1 : 1;
                ring[(current + step + ring.length) % ring.length].focus({preventScroll: true});
            }
        };
        let scrimDown = false;
        overlay.addEventListener("pointerdown", (e) => {
            scrimDown = e.target === overlay;
        });
        overlay.addEventListener("click", (e) => {
            const upOnScrim = e.target === overlay;
            const startedOnScrim = scrimDown;
            scrimDown = false;
            if (startedOnScrim && upOnScrim) close(false);
        });
        cancelBtn.addEventListener("click", () => close(false));
        okBtn.addEventListener("click", () => close(true));
        d.addEventListener("keydown", onKeydown, true);
        root.appendChild(overlay);
        (cancelBtn || okBtn).focus({preventScroll: true});
    });
}

export {
    PLATFORM_STATUS_STATES,
    normalizePlatformStatusState,
    createPlatformStatus,
    createPlatformKbd,
    createPlatformSegmented,
    createPlatformPillAction,
    mountPlatformDialogCloseHint,
    mountPlatformDialogMobileClose,
    mountPlatformDialogTitleWrap,
    trapDialogFocus,
    releasePlatformDialogFocusTrap,
    resolveDynamicOverlayZIndex,
    applyDynamicOverlayLayer,
    openDomConfirmDialog,
    isFramelessWindowHost,
};