import {
    fitSwitcherLayoutWidths,
    normalizeSwitcherLayout,
    SWITCHER_LAYOUT_LIMITS,
} from "../switcher-layout";

type SplitterSide = "left" | "preview";

const cleanups = new WeakMap<Element, () => void>();

export function disposeSwitcherLayout(element: Element | null | undefined): void {
    if (!element) return;
    const fn = cleanups.get(element);
    if (!fn) return;
    cleanups.delete(element);
    try { fn(); } catch { /* soft */ }
}

/**
 * 绑定切换器桌面三栏拖拽分隔条（4=左栏，5=预览）：
 * pointer capture + rAF 只更新 CSS 变量；键盘/双击/持久化/窄屏折轨；不改动数据流。
 */
export function mountSwitcherLayout(host: any, dialog: any): () => void {
    const element: HTMLElement | undefined = dialog?.element;
    const root = element?.querySelector<HTMLElement>(".speed-switch");
    const scroll = element?.querySelector<HTMLElement>(".sw__scroll");
    if (!element || !root || !scroll) return () => undefined;

    const limits = SWITCHER_LAYOUT_LIMITS;
    const leftSplitter = element.querySelector<HTMLElement>(".sw__splitter--left");
    let previewSplitter: HTMLElement | null = null;
    let badge: HTMLElement | null = null;
    let active: SplitterSide | null = null;
    let dragStartX = 0;
    let dragStartWidth = 0;
    let rafId = 0;
    let dragRafId = 0;
    let pendingDrag: { side: SplitterSide; clientX: number; clientY: number } | null = null;
    let observer: MutationObserver | null = null;
    let resizeTimer: number | null = null;
    const rafFn = typeof window.requestAnimationFrame === "function"
        ? window.requestAnimationFrame.bind(window)
        : (cb: FrameRequestCallback) => window.setTimeout(() => cb(Date.now()), 0);
    const cancelRafFn = (id: number) => {
        if (!id) return;
        if (typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(id);
        else window.clearTimeout(id);
    };

    const getViewportWidth = () => Math.max(0, Number(window.innerWidth) || 0);
    const currentPrefs = () => normalizeSwitcherLayout(host.getSettings?.()?.switcherLayout);
    const setVars = (prefs?: any) => {
        const fit = fitSwitcherLayoutWidths(prefs || currentPrefs(), getViewportWidth());
        root.style.setProperty("--sw-left-width", `${fit.leftWidth}px`);
        root.style.setProperty("--sw-preview-width", `${fit.previewWidth}px`);
        root.classList.toggle("sw--layout-rail", fit.previewRail);
        return fit;
    };
    const updateAria = (side: SplitterSide, width: number) => {
        const el = side === "left" ? leftSplitter : previewSplitter;
        if (!el) return;
        const min = side === "left" ? limits.leftMin : limits.previewMin;
        const max = side === "left" ? limits.leftMax : limits.previewMax;
        el.setAttribute("aria-valuemin", String(min));
        el.setAttribute("aria-valuemax", String(max));
        el.setAttribute("aria-valuenow", String(width));
        el.setAttribute("aria-valuetext", `${width}px`);
    };
    const showBadge = (x: number, y: number, width: number) => {
        if (!badge) {
            badge = document.createElement("div");
            badge.className = "sw__layout-badge";
            badge.setAttribute("aria-hidden", "true");
            element.appendChild(badge);
        }
        badge.textContent = `${width}px`;
        badge.style.left = `${Math.round(x)}px`;
        badge.style.top = `${Math.round(y)}px`;
        badge.classList.add("is-visible");
    };
    const hideBadge = () => badge?.classList.remove("is-visible");
    const clampSide = (side: SplitterSide, width: number) => side === "left"
        ? Math.min(limits.leftMax, Math.max(limits.leftMin, Math.round(width)))
        : Math.min(limits.previewMax, Math.max(limits.previewMin, Math.round(width)));
    const persist = (side: SplitterSide, width: number) => {
        const next = normalizeSwitcherLayout({
            ...currentPrefs(),
            [side === "left" ? "leftWidth" : "previewWidth"]: width > 0 ? clampSide(side, width) : 0,
        });
        const fit = setVars(next);
        updateAria(side, side === "left" ? fit.leftWidth : fit.previewWidth);
        host.updateSettings?.({switcherLayout: next});
    };
    const applyLive = (side: SplitterSide, width: number) => {
        const clamped = clampSide(side, width);
        const prefs = normalizeSwitcherLayout({
            ...currentPrefs(),
            [side === "left" ? "leftWidth" : "previewWidth"]: clamped,
        });
        const fit = setVars(prefs);
        updateAria(side, side === "left" ? fit.leftWidth : fit.previewWidth);
        return { width: clamped, fit };
    };

    const bindSplitter = (el: HTMLElement, side: SplitterSide) => {
        const onPointerDown = (event: PointerEvent) => {
            if (event.button !== 0 || active) return;
            if (side === "preview" && root.classList.contains("sw--layout-rail")) return;
            event.preventDefault();
            active = side;
            dragStartX = event.clientX;
            const fit = setVars();
            dragStartWidth = side === "left" ? fit.leftWidth : fit.previewWidth;
            root.classList.add("sw--resizing");
            try { el.setPointerCapture?.(event.pointerId); } catch { /* soft */ }
            showBadge(event.clientX, event.clientY, dragStartWidth);
        };
        const flushDrag = () => {
            dragRafId = 0;
            const snap = pendingDrag;
            pendingDrag = null;
            if (!snap || active !== snap.side) return;
            const delta = snap.clientX - dragStartX;
            const raw = snap.side === "left" ? dragStartWidth + delta : dragStartWidth - delta;
            const { width } = applyLive(snap.side, raw);
            showBadge(snap.clientX, snap.clientY, width);
        };
        const onPointerMove = (event: PointerEvent) => {
            if (active !== side) return;
            event.preventDefault();
            pendingDrag = { side, clientX: event.clientX, clientY: event.clientY };
            if (!dragRafId) dragRafId = rafFn(flushDrag);
        };
        const finish = (event: PointerEvent) => {
            if (active !== side) return;
            cancelRafFn(dragRafId);
            dragRafId = 0;
            pendingDrag = null;
            active = null;
            root.classList.remove("sw--resizing");
            hideBadge();
            try { el.releasePointerCapture?.(event.pointerId); } catch { /* soft */ }
            const delta = event.clientX - dragStartX;
            const raw = side === "left" ? dragStartWidth + delta : dragStartWidth - delta;
            persist(side, raw);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            const step = event.shiftKey ? 48 : 16;
            const fit = setVars();
            const current = side === "left" ? fit.leftWidth : fit.previewWidth;
            const min = side === "left" ? limits.leftMin : limits.previewMin;
            const max = side === "left" ? limits.leftMax : limits.previewMax;
            let next: number | null = null;
            if (event.key === "Home") next = min;
            else if (event.key === "End") next = max;
            else if (event.key === "ArrowLeft") next = side === "left" ? current - step : current + step;
            else if (event.key === "ArrowRight") next = side === "left" ? current + step : current - step;
            if (next === null) return;
            event.preventDefault();
            event.stopPropagation();
            persist(side, next);
        };
        const onDoubleClick = (event: MouseEvent) => {
            event.preventDefault();
            persist(side, 0);
        };
        el.addEventListener("pointerdown", onPointerDown);
        el.addEventListener("pointermove", onPointerMove);
        el.addEventListener("pointerup", finish);
        el.addEventListener("pointercancel", finish);
        el.addEventListener("keydown", onKeyDown);
        el.addEventListener("dblclick", onDoubleClick);
        return () => {
            el.removeEventListener("pointerdown", onPointerDown);
            el.removeEventListener("pointermove", onPointerMove);
            el.removeEventListener("pointerup", finish);
            el.removeEventListener("pointercancel", finish);
            el.removeEventListener("keydown", onKeyDown);
            el.removeEventListener("dblclick", onDoubleClick);
        };
    };

    const disposers: Array<() => void> = [];
    if (leftSplitter) {
        leftSplitter.setAttribute("aria-label", host.i18n?.switcherResizeTree || "Resize document tree");
        disposers.push(bindSplitter(leftSplitter, "left"));
    }

    const ensurePreviewSplitter = () => {
        const box = Array.from(scroll.querySelectorAll<HTMLElement>(".sw--with-preview"))
            .find((el) => el.isConnected) || null;
        root.classList.toggle("sw--has-preview", Boolean(box));
        if (!box) {
            previewSplitter?.classList.add("fn__none");
            return;
        }
        if (!previewSplitter) {
            previewSplitter = document.createElement("div");
            previewSplitter.className = "sw__splitter sw__splitter--preview";
            previewSplitter.setAttribute("role", "separator");
            previewSplitter.setAttribute("aria-orientation", "vertical");
            previewSplitter.setAttribute("aria-label", (host.i18n && host.i18n.switcherResizePreview) || "Resize preview");
            previewSplitter.tabIndex = 0;
            previewSplitter.dataset.swSplitter = "preview";
            disposers.push(bindSplitter(previewSplitter, "preview"));
        }
        previewSplitter.classList.toggle("fn__none", root.classList.contains("sw--layout-rail"));
        if (previewSplitter.parentElement !== box) box.appendChild(previewSplitter);
        const fit = fitSwitcherLayoutWidths(currentPrefs(), getViewportWidth());
        previewSplitter.classList.toggle("fn__none", fit.previewRail || box.classList.contains("sw--preview-collapsed"));
        updateAria("preview", fit.previewWidth);
    };

    const schedulePreviewSync = () => {
        if (rafId) return;
        const raf = typeof window.requestAnimationFrame === "function"
            ? window.requestAnimationFrame.bind(window)
            : (cb: FrameRequestCallback) => window.setTimeout(() => cb(Date.now()), 0);
        rafId = raf(() => {
            rafId = 0;
            ensurePreviewSplitter();
        });
    };

    const onResize = () => {
        if (resizeTimer !== null) window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
            resizeTimer = null;
            const fit = setVars();
            if (leftSplitter) updateAria("left", fit.leftWidth);
            ensurePreviewSplitter();
        }, 60);
    };

    if (typeof MutationObserver === "function") {
        observer = new MutationObserver(schedulePreviewSync);
        observer.observe(scroll, {childList: true, subtree: true});
    }
    window.addEventListener("resize", onResize);
    const initial = setVars();
    if (leftSplitter) updateAria("left", initial.leftWidth);
    ensurePreviewSplitter();
    schedulePreviewSync();

    const cleanup = () => {
        observer?.disconnect();
        observer = null;
        window.removeEventListener("resize", onResize);
        if (resizeTimer !== null) window.clearTimeout(resizeTimer);
        cancelRafFn(rafId);
        cancelRafFn(dragRafId);
        pendingDrag = null;
        disposers.forEach((dispose) => { try { dispose(); } catch { /* soft */ } });
        previewSplitter?.remove();
        badge?.remove();
        root.classList.remove("sw--resizing", "sw--layout-rail", "sw--has-preview");
        root.style.removeProperty("--sw-left-width");
        root.style.removeProperty("--sw-preview-width");
    };
    cleanups.set(element, cleanup);
    return cleanup;
}
