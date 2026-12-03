// 小驴雷切 —— 移动端切换器 UI 链路（P1-1a 自 index.ts 原样搬移，ADR 0048）
// 本群以 this 参数模式运行：调用方式 renderMobileList.call(host, ...)。
// host 契约见 MobileSwitcherUiHost；群内互调在本模块内直接 .call(this)，
// 留宿主的成员保持 this.xxx。
// 注意：下列签名是从迁移前 index.ts 的类声明逐项同步而来，改宿主实现时此处须同步。
import {Dialog, Menu, getFrontend, getAllTabs} from "siyuan";
import {showMessage, lvNotify, lvLaunchpad} from "./libs/lv-notice-kit";
import type {IMenu} from "siyuan";
import {MESSAGE_DEFAULT_MS} from "./constants";
import type {TabGroupMode} from "./constants";
import {logger} from "./logger";
import {clampOversizedIcons} from "./util";
import {bindDocSearchFilter, disposeDocSearchSession, hasDocSearchFilter} from "./doc-search-ui";
import {groupTabsByMode} from "./util";
import {getSiyuan} from "./types";
import {resolveSearchNotebookId} from "./search-model";
import {encodeSurfaceFocusSource} from "./platform-surface-model";
import {FAB_HIDE_DELAY_MS, THUMB_BATCH_MOBILE} from "./constants";
import type {
    IFavoriteItem, IGroupedTab, IOverlayClose, ISwSettings, PlatformSurface, PlatformSurfaceChromeOptions, PlatformSurfaceContext, PlatformSurfaceLabels,
    ITabGroupRenderCtx, SortBy,
} from "./runtime/plugin-types";

type Tab = ReturnType<typeof getAllTabs>[number];

export interface MobileSwitcherUiHost {
    i18n: Record<string, string>;
    isMobile: boolean;
    groupCollapseState: Set<string>;
    rootIdOf(tab: Tab): string | null;
    applySearch(scrollElement: HTMLElement, searchInput: HTMLInputElement, onClose: IOverlayClose): void;
    bindSearchInputComposition(input: HTMLInputElement, onTrigger: () => void, scrollElement?: HTMLElement, onClose?: IOverlayClose): (() => void) | void;
    buildEmptyState(): HTMLElement;
    /** DL2 阶段3：空态吉祥物（mascot 偏好门控，关闭回退线性 emoji） */
    resolveLvMascotHtml(): string;
    buildMobileGroupGrid(settings: ISwSettings): HTMLElement;
    closeGroupTabs(items: IFavoriteItem[]): Promise<number>;
    createMobileSwitcherDialog(release: {fn: () => void}): Dialog;
    escapeAttr(text: string): string;
    getActiveTab(): Tab | undefined;
    getFavGroupRegistry(): string[];
    getFavorites(): IFavoriteItem[];
    getMobileActiveTabId(): string | undefined;
    getMru(): string[];
    getPinned(): string[];
    getSettings(): ISwSettings;
    loadNotebooks(): Promise<Array<{id: string, name: string}>>;
    loadUpdatedMap(tabs: Tab[]): Promise<{[rootId: string]: string}>;
    openGroupTabs(items: IFavoriteItem[]): Promise<number>;
    openJournal(preferredNotebook?: string): Promise<void>;
    openPlatformSurface?(surface: PlatformSurface, returnTo?: PlatformSurface, context?: PlatformSurfaceContext | null): void;
    openSetting(initialPanel?: string, returnTo?: PlatformSurface | null, returnContext?: PlatformSurfaceContext | null): void;
    getPlatformSurfaceLabels?(): PlatformSurfaceLabels;
    getAvailablePlatformSurfaces?(): PlatformSurface[];
    mountPlatformChrome?(root: HTMLElement, options: PlatformSurfaceChromeOptions): HTMLElement;
    openPlatformGuide?(surface?: PlatformSurface): void;
    openMobileSnippetToggles?(): void;
    pinKeyOf(tab: Tab): string;
    pruneThumbCache(tabs: Tab[]): void;
    registerSwitcherRefresh(callback: () => void): () => void;
    renderMobileCardsInGroup(grid: HTMLElement, ordered: IGroupedTab[], ctx: ITabGroupRenderCtx): IGroupedTab[];
    renderMobileSwitcherList(dialog: Dialog, scrollElement: HTMLDivElement,
        sortSelect: HTMLSelectElement, settings: ISwSettings): {renderMobileList: () => void};
    renderQuickActions(container: HTMLElement, surface: "desktop" | "sidebar" | "mobile",
        searchInput: HTMLInputElement | null, close: () => void, selector?: string): void;
    renderThumbnails(list: IGroupedTab[], scrollElement: HTMLElement, batch: number): void;
    scheduleAnimationFrame(callback: FrameRequestCallback): number;
    setupOpenHistoryDropdown(container: HTMLElement | null, onClose: IOverlayClose): () => void;
    setupSearchModeChips?(container: HTMLElement | null, searchInput: HTMLInputElement | null, onTrigger: () => void): () => void;
    showMobileFavSheet(dialog: Dialog, closeOverlay: IOverlayClose, onTabsChanged?: () => void, returnFocus?: HTMLElement | null): void;
    sortGroupItems(group: IGroupedTab[], sortBy: SortBy, mru: string[],
        pinned: Set<string>, updatedMap: {[rootId: string]: string}): IGroupedTab[];
    suspendFABForDialog(onDestroy?: () => void): () => void;
    updateSettings(patch: Partial<ISwSettings>): void;
    fabElement: HTMLElement | null;
    mobileSwitcherDialog: Dialog | null;
    notebookListCache: Array<{id: string; name: string}> | null;
    createdByIdCache: {[rootId: string]: string};
}

export function openMobileSwitcherDialog(this: MobileSwitcherUiHost, tabs: Tab[], focusSearch = false, returnTo: PlatformSurface = "switcher", context?: PlatformSurfaceContext | null) {
        const settings = this.getSettings();
        // 手机端当前页签高亮：MobileTabs 的 activeTabID（renderMobileList 仅读取其 id）
        const activeTab: Tab | undefined = this.isMobile
            ? ({id: this.getMobileActiveTabId()} as Tab)
            : this.getActiveTab();

        // T-6869 单例守卫：连点入口不再叠出多个移动切换器，先销毁旧实例再开新。
        if (this.mobileSwitcherDialog?.element.isConnected) this.mobileSwitcherDialog.destroy();

        // T-6481：destroyCallback 在构造期就要成型，而资源在后面才创建，故用 holder 传递；
        // FAB 恢复并入同一个释放入口，不再覆写 dialog.destroy。
        const switcherRelease: {fn: () => void} = {fn: () => undefined};
        const dialog = this.createMobileSwitcherDialog(switcherRelease);
        const releaseFab = this.suspendFABForDialog();
        switcherRelease.fn = () => { releaseFab(); };
        dialog.element.setAttribute("data-prevent-swipe", "true");
        dialog.element.classList.add("sw-dialog-host", "sw-dialog-host--mobile-switcher");
        dialog.element.querySelector<HTMLElement>(".b3-dialog__container")?.classList.add("sw-mobile-switcher-dialog");
        const mobileBody = dialog.element.querySelector<HTMLElement>(".sw__mobile");
        if (mobileBody) mobileBody.setAttribute("data-prevent-swipe", "true");
        if (mobileBody && this.mountPlatformChrome && this.getPlatformSurfaceLabels) {
            const navigatePlatformSurface = this.openPlatformSurface
                ? (surface: PlatformSurface) => {
                    if (!dialog.element.isConnected) return;
                    // T-7012：导航离开前捕获焦点来源，配合 query 透传供返回后恢复现场。
                    const focusSource = encodeSurfaceFocusSource(dialog.element.ownerDocument?.activeElement || null);
                    dialog.destroy();
                    this.openPlatformSurface?.(surface, returnTo, {
                        entry: "surface-nav", objectKind: context?.objectKind, objectId: context?.objectId,
                        query: context?.query, ...(focusSource ? {focusSource} : {}),
                    });
                }
                : undefined;
            this.mountPlatformChrome(mobileBody, {
                surface: "switcher",
                labels: this.getPlatformSurfaceLabels(),
                available: this.getAvailablePlatformSurfaces?.() || ["switcher"],
                context: context || null,
                status: {state: "ready", label: this.i18n.platformConnected || "Kernel connected"},
                onNavigate: navigatePlatformSurface,
                onHelp: () => this.openPlatformGuide?.("switcher"),
                helpLabel: this.i18n.platformGuideButton,
                onClose: () => dialog.destroy(),
                closeLabel: this.i18n.close,
                closeHint: this.i18n.platformCloseHint || "退出",
            });
        }
        let readyFrame: number | null = null;
        let readyFrameCancel: (() => void) | null = null;
        let revealCancelled = false;
        let rendered = false;
        let stableFrames = 0;
        let previousWidth = 0;
        let previousHeight = 0;
        const revealWhenReady = (attempt = 0) => {
            if (revealCancelled || !mobileBody?.isConnected) return;
            const bodyRect = mobileBody.getBoundingClientRect();
            const toolbar = mobileBody.querySelector<HTMLElement>(".sw__mobile-toolbar");
            const scroll = mobileBody.querySelector<HTMLElement>(".sw__scroll");
            const toolbarRect = toolbar?.getBoundingClientRect();
            const icon = mobileBody.querySelector<SVGElement>(".sw__search-icon");
            const iconRect = icon?.getBoundingClientRect();
            const toolbarStyle = toolbar ? getComputedStyle(toolbar) : null;
            const hasStableGeometry = rendered
                && bodyRect.width > 0 && bodyRect.height > 0
                && !!toolbarRect && toolbarRect.width > 0
                && toolbarStyle?.display === "flex"
                && !!iconRect && iconRect.width > 0 && iconRect.width <= 32
                && iconRect.height > 0 && iconRect.height <= 32
                && (!scroll || scroll.clientWidth > 0)
                && toolbarRect.width <= bodyRect.width + 2;
            if (hasStableGeometry && Math.abs(bodyRect.width - previousWidth) < 1 && Math.abs(bodyRect.height - previousHeight) < 1) {
                stableFrames += 1;
            } else {
                stableFrames = 0;
            }
            previousWidth = bodyRect.width;
            previousHeight = bodyRect.height;
            // Never reveal a zero-sized or structurally collapsed dialog.  The
            // bounded retry is only a last-resort guard for WebViews that do
            // not deliver a second animation frame; it still requires the
            // body/toolbar geometry to be usable.
            const hasFallbackGeometry = bodyRect.width > 0 && bodyRect.height > 0
                && !!toolbarRect && toolbarRect.width > 0
                && toolbarStyle?.display === "flex"
                && (!scroll || scroll.clientWidth > 0)
                && toolbarRect.width <= bodyRect.width + 2;
            if (stableFrames >= 1 || (attempt >= 30 && hasFallbackGeometry)) {
                // 图标尺寸兜底：symbol 有了 CARD_ICON_SPRITE 兜底，**尺寸**此前仍完全依赖
                // 插件 CSS。手机 WebView 首开（同步占用主线程时更慢）会让裸 <svg> 退回
                // 浏览器默认 300×150，把顶栏撑成"巨型图标 + 控件竖排"——即"刚进去出现
                // 大图标"。这里在可见前扫一遍容器，只修正实测已异常的图标，
                // 正常路径一个节点都不碰，因此不带来任何视觉回归。
                const clamped = clampOversizedIcons(mobileBody);
                if (clamped > 0) {
                    logger.warn("mobile switcher icon size fallback applied", {count: clamped});
                }
                mobileBody.classList.remove("sw__mobile--initializing");
                mobileBody.style.removeProperty("visibility");
                mobileBody.style.removeProperty("opacity");
                mobileBody.style.removeProperty("pointer-events");
                if (!hasStableGeometry && attempt >= 30) {
                    logger.warn("mobile switcher revealed after layout timeout", {width: bodyRect.width, height: bodyRect.height});
                }
                readyFrame = null;
                readyFrameCancel = null;
                return;
            }
            if (typeof requestAnimationFrame === "function") {
                const frame = requestAnimationFrame(() => revealWhenReady(attempt + 1));
                readyFrame = frame;
                readyFrameCancel = () => cancelAnimationFrame(frame);
            } else {
                const timer = window.setTimeout(() => revealWhenReady(attempt + 1), 16);
                readyFrame = timer;
                readyFrameCancel = () => window.clearTimeout(timer);
            }
        };
        if (typeof requestAnimationFrame === "function") {
            const frame = requestAnimationFrame(() => revealWhenReady());
            readyFrame = frame;
            readyFrameCancel = () => cancelAnimationFrame(frame);
        } else {
            const timer = window.setTimeout(() => revealWhenReady(), 16);
            readyFrame = timer;
            readyFrameCancel = () => window.clearTimeout(timer);
        }
        const searchInput = dialog.element.querySelector<HTMLInputElement>(".sw__search");
        const sortSelect = dialog.element.querySelector<HTMLSelectElement>(".sw__sort");
        const scrollElement = dialog.element.querySelector<HTMLDivElement>(".sw__scroll");
        // 关键修复：Dialog 先把元素挂到 DOM，b3-dialog--open 类要等 50ms 超时才补上，
        // 期间容器处于 transform: scale(.8) 过渡态；手机 WebView 中带 backdrop-filter 的
        // 子元素在该动画窗口内会渲染错乱（图标巨大/位置错位），动画结束又自愈——
        // 即"刚打开闪一下错乱"的根因。禁用动画让容器同步进入最终态，彻底消除该窗口
        const dialogBody = dialog.element.querySelector<HTMLElement>(".b3-dialog__body");
        if (dialogBody) {
            dialogBody.classList.add("sw-scroll-locked");
        }

        // 清理缩略图缓存中已无对应打开页签的孤儿条目
        this.pruneThumbCache(tabs);

        let unregisterRefresh: () => void = () => undefined;
        let disposeMobileToolbar: () => void = () => undefined;
        let disposeHistoryDropdown: () => void = () => undefined;
        let disposeModeChips: () => void = () => undefined;
        let disposeVisualViewport: () => void = () => undefined;
        if (typeof window !== "undefined" && window.visualViewport) {
            const baseViewportHeight = Math.max(window.innerHeight, window.visualViewport.height || 0);
            const handleViewportResize = () => {
                if (!dialog.element.isConnected || !mobileBody) return;
                const vv = window.visualViewport;
                if (!vv) return;
                const currentHeight = vv.height;
                if (Math.max(window.innerHeight, baseViewportHeight) - currentHeight > 150) {
                    dialog.element.style.setProperty("--sw-visual-viewport-h", `${currentHeight}px`);
                    dialog.element.style.setProperty("--sw-visual-viewport-top", `${Math.max(0, vv.offsetTop || 0)}px`);
                    mobileBody.classList.add("sw-keyboard-open");
                    if (document.activeElement === searchInput) {
                        try { (searchInput as any).scrollIntoView({block: "center"}); } catch (_) {}
                    }
                } else {
                    dialog.element.style.removeProperty("--sw-visual-viewport-h");
                    dialog.element.style.removeProperty("--sw-visual-viewport-top");
                    mobileBody.classList.remove("sw-keyboard-open");
                }
            };
            window.visualViewport.addEventListener("resize", handleViewportResize);
            window.visualViewport.addEventListener("scroll", handleViewportResize, {passive: true});
            disposeVisualViewport = () => {
                window.visualViewport?.removeEventListener("resize", handleViewportResize);
                window.visualViewport?.removeEventListener("scroll", handleViewportResize);
            };
        }
        // 释放入口：宿主 destroyCallback（Escape/点击外部/程序调用）统一收敛到这里。
        let mobileReleased = false;
        switcherRelease.fn = () => {
            if (mobileReleased) return;
            mobileReleased = true;
            revealCancelled = true;
            readyFrameCancel?.();
            readyFrame = null;
            readyFrameCancel = null;
            // Sorting is rendered in a body-level portal so it can escape the
            // host Dialog's clipping/stacking context.  Always tear that
            // portal down with its owner, including Escape and route changes.
            disposeMobileToolbar();
            disposeHistoryDropdown();
            disposeModeChips();
            disposeVisualViewport();
            unregisterRefresh();
            // 2026-11-21 走查修复：body 级分组操作 sheet 随切换器销毁级联收敛（原先滞留 body 层，可手动关闭但脱离宿主生命周期）
            if (typeof activeGroupSheetClosers !== "undefined") {
                for (const closer of [...activeGroupSheetClosers]) {
                    try { closer(); } catch { /* ignore */ }
                }
                activeGroupSheetClosers.clear();
            }
            if (scrollElement) {
                disposeDocSearchSession.call(this, scrollElement);
            }
            releaseFab();
        };
        const closeOverlay = () => dialog.destroy();

        // 装配工具栏与列表渲染
        if (!searchInput || !sortSelect || !scrollElement) {
            showMessage(this.i18n.mobileLayoutFailed, MESSAGE_DEFAULT_MS, "error");
            dialog.destroy();
            return;
        }
        // 先装配列表拿到 renderMobileList，再绑定工具栏（排序切换复用装配期 renderMobileList）；
        // 列表首渲染只依赖 sortSelect 值，不依赖工具栏绑定，对调安全
        sortSelect.value = settings.sortBy;
        const {renderMobileList} = this.renderMobileSwitcherList(dialog, scrollElement, sortSelect, settings);
        const refreshMobileSurface = () => {
            renderMobileList();
            if (searchInput.value.trim() !== "" || hasDocSearchFilter.call(this, scrollElement)) {
                this.applySearch(scrollElement, searchInput, closeOverlay);
            }
            this.renderQuickActions(dialog.element, "mobile", searchInput, closeOverlay);
        };
        unregisterRefresh = this.registerSwitcherRefresh(refreshMobileSurface);
        disposeMobileToolbar = bindMobileSwitcherToolbarActions.call(this, dialog, searchInput, sortSelect, scrollElement, closeOverlay, renderMobileList, context);
        disposeHistoryDropdown = this.setupOpenHistoryDropdown(dialog.element.querySelector<HTMLElement>(".sw__history-dd"), closeOverlay);
        const mobileModeBar = dialog.element.querySelector<HTMLElement>(".sw__mode-chips-bar");
        disposeModeChips = this.setupSearchModeChips
            ? this.setupSearchModeChips(mobileModeBar, searchInput, () => {
                if (searchInput) this.applySearch(scrollElement, searchInput, closeOverlay);
            })
            : () => undefined;
        this.renderQuickActions(dialog.element, "mobile", searchInput, closeOverlay);
        rendered = true;

        // Explicit search actions (for example from the floating ball) opt in
        // to focus. Ordinary mobile switcher opens deliberately leave focus
        // untouched so the WebView does not summon the keyboard immediately.
        if (context?.entry === "command" && searchInput) {
            searchInput.value = "> ";
            if (scrollElement) this.applySearch(scrollElement, searchInput, closeOverlay);
        }
        if ((focusSearch || context?.entry === "command") && searchInput) {
            searchInput.focus();
        }
        if (context?.entry === "command" && searchInput) {
            searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
        }

        // 把 FAB 关闭时的 FAB 恢复优先级插在 destroy 之后；保证打开收藏弹窗关闭后会回到列表
        dialog.element.querySelector(".sw__mobile-fav-btn")?.addEventListener("click", (event) => {
            this.showMobileFavSheet(dialog, closeOverlay, () => renderMobileList(), event.currentTarget as HTMLElement);
        });

        // 移动端单层合并底栏导航事件委托（refreshMobileSurface 重绘快捷栏后仍持续生效）
        const bottomBar = dialog.element.querySelector<HTMLElement>(".sw__quick-actions");
        bottomBar?.addEventListener("click", (event) => {
            const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(".sw__mobile-nav-item");
            if (!target) return;
            const nav = target.dataset.nav || "";
            lvLaunchpad.haptic(10);
            if (nav === "stack") {
                dialog.destroy();
                (this as any).openSnippetStackDialog?.();
            } else if (nav === "search") {
                searchInput?.focus();
                bottomBar.querySelectorAll(".sw__mobile-nav-item").forEach((el) => el.classList.remove("is-active"));
                target.classList.add("is-active");
            } else if (nav === "favorites") {
                this.showMobileFavSheet(dialog, closeOverlay, () => renderMobileList(), target);
            } else if (nav === "settings") {
                dialog.destroy();
                this.openSetting(undefined, "switcher");
            }
        });
        // 手机端不自动聚焦搜索框：避免一打开就弹出输入法，需要搜索时点击输入框
    }

    // 构造手机端切换器 Dialog（极简：搜索 + 排序 + 收藏 + 日记 + 设置 + 滚动区）

export function bindMobileSwitcherToolbarActions(this: MobileSwitcherUiHost, 
        dialog: Dialog,
        searchInput: HTMLInputElement,
        sortSelect: HTMLSelectElement,
        scrollElement: HTMLDivElement,
        closeOverlay: () => void,
        renderMobileList: () => void,
        context?: PlatformSurfaceContext | null,
    ): () => void {
        const disposeSearchFilter = bindDocSearchFilter.call(this, dialog.element, scrollElement, searchInput, closeOverlay);
        let activeSortOverlay: HTMLElement | null = null;
        const backgroundState = new Map<HTMLElement, {inert: string | null; hidden: string | null}>();
        const sortButton = dialog.element.querySelector<HTMLButtonElement>(".sw__sort-btn");
        // T-7176：关闭排序 sheet 后回焦触发按钮。
        let sortTrigger: HTMLElement | null = null;
        const closeSortOverlay = (restoreFocus = true) => {
            if (!activeSortOverlay) return;
            activeSortOverlay?.remove();
            activeSortOverlay = null;
            backgroundState.forEach(({inert, hidden}, element) => {
                if (inert === null) element.removeAttribute("inert"); else element.setAttribute("inert", inert);
                if (hidden === null) element.removeAttribute("aria-hidden"); else element.setAttribute("aria-hidden", hidden);
            });
            backgroundState.clear();
            sortButton?.setAttribute("aria-expanded", "false");
            const focusTarget = sortTrigger || sortButton;
            if (restoreFocus && focusTarget?.isConnected) focusTarget.focus({preventScroll: true});
            sortTrigger = null;
        };
        const sortFocusStops = () => activeSortOverlay
            ? Array.from(activeSortOverlay.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")).filter((button) => button.tabIndex >= 0)
            : [];
        const ownsSortLayer = () => !!activeSortOverlay?.isConnected && !activeSortOverlay.closest("[inert]");
        const onDocumentKeyDown = (event: KeyboardEvent) => {
            if (!ownsSortLayer()) return;
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopImmediatePropagation();
                closeSortOverlay();
            } else if (event.key === "Tab") {
                event.preventDefault();
                event.stopImmediatePropagation();
                const stops = sortFocusStops();
                const index = stops.indexOf(document.activeElement as HTMLButtonElement);
                const nextIndex = index < 0 ? (event.shiftKey ? stops.length - 1 : 0)
                    : (index + (event.shiftKey ? -1 : 1) + stops.length) % stops.length;
                stops[nextIndex]?.focus({preventScroll: true});
            } else if (!activeSortOverlay?.contains(event.target as Node)) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        };
        const onDocumentFocus = (event: FocusEvent) => {
            if (ownsSortLayer() && !activeSortOverlay?.contains(event.target as Node)) {
                sortFocusStops()[0]?.focus({preventScroll: true});
            }
        };
        const onDocumentPointer = (event: Event) => {
            if (!ownsSortLayer() || activeSortOverlay?.contains(event.target as Node)) return;
            event.preventDefault();
            event.stopImmediatePropagation();
        };
        document.addEventListener("keydown", onDocumentKeyDown, true);
        document.addEventListener("focusin", onDocumentFocus, true);
        document.addEventListener("pointerdown", onDocumentPointer, true);
        document.addEventListener("click", onDocumentPointer, true);
        // 隐藏 FAB 推迟到按钮 click 处是因为 openSetting 可能也关闭原 dialog
        dialog.element.querySelector(".sw__settings-btn")?.addEventListener("click", () => {
            const focusSource = encodeSurfaceFocusSource(dialog.element.ownerDocument?.activeElement || null);
            const query = searchInput.value.trim() || context?.query || "";
            dialog.destroy();
            // T-7012：设置从移动切换器打开，关闭后恢复切换器。
            this.openSetting(undefined, "switcher", {
                entry: "back", ...(context?.objectKind ? {objectKind: context.objectKind} : {}),
                ...(context?.objectId ? {objectId: context.objectId} : {}), ...(query ? {query} : {}),
                ...(focusSource ? {focusSource} : {}),
            });
        });
        dialog.element.querySelector(".sw__mobile-snippet-toggle-btn")?.addEventListener("click", () => {
            this.openMobileSnippetToggles?.();
        });
        dialog.element.querySelector(".sw__help-guide-btn")?.addEventListener("click", () => {
            this.openPlatformGuide?.("switcher");
        });
        dialog.element.querySelector(".sw__mobile-close-btn")?.addEventListener("click", () => dialog.destroy());
        // 顶栏日记按钮：打开/新建当日日记（关闭弹窗并恢复 FAB，未设默认日记本时首次点击弹出选择）
        dialog.element.querySelector(".sw__journal-btn")?.addEventListener("click", () => {
            dialog.destroy();
            this.fabElement?.classList.remove("sw__fab--hidden");
            this.openJournal();
        });
        const sortLabels: Record<string, string> = {
            mru: this.i18n.sortMru,
            layout: this.i18n.sortLayout,
            layoutDesc: this.i18n.sortLayoutDesc,
            updatedDesc: this.i18n.sortUpdatedDesc,
            titleAsc: this.i18n.sortTitleAsc,
            titleDesc: this.i18n.sortTitleDesc,
        };
        const updateSortButton = () => {
            if (!sortButton) return;
            const label = sortLabels[sortSelect.value] || this.i18n.sortMru;
            // 显式尺寸兜底：与 buildMobileSwitcherHtml 同因（样式未就绪时裸 svg 会退回 300×150）
            sortButton.innerHTML = '<svg width="18" height="18"><use xlink:href="#iconSort"></use></svg>';
            sortButton.title = label;
            sortButton.setAttribute("aria-label", `${this.i18n.setSortBy}: ${label}`);
        };
        updateSortButton();
        sortButton?.setAttribute("aria-haspopup", "dialog");
        sortButton?.setAttribute("aria-expanded", "false");
        sortButton?.addEventListener("click", () => {
            closeSortOverlay(false);
            sortTrigger = sortButton;
            const overlay = document.createElement("div");
            overlay.className = "sw__mobile-sort-overlay";
            // 2026-11-21 走查修复：层高收敛到样式表既有规范值（.sw__mobile-sort-overlay z-index:3100，
            // 高于宿主 Dialog stacking context、低于全局紧急菜单层）。原先内联 2147483647 兜底会连
            // 生态通知层（lv-notice-host z≈999）一并盖住，sheet 打开期间全局通知被吞。
            overlay.style.position = "fixed";
            overlay.style.inset = "0";
            const sheet = document.createElement("div");
            sheet.className = "sw__mobile-sort-sheet";
            sheet.setAttribute("role", "dialog");
            sheet.setAttribute("aria-modal", "true");
            const sheetLabel = this.i18n.mobileSortAndGroupTitle || `${this.i18n.setSortBy} / ${this.i18n.groupModeTitle}`;
            sheet.setAttribute("aria-label", sheetLabel);
            // Keep the close hint beside the heading instead of inside it.  A
            // heading's textContent is consumed by screen readers and tests as
            // the dialog name; including the visual "Esc 退出" hint there
            // makes the accessible name noisy and duplicates the hint.
            sheet.innerHTML = '<div class="sw__mobile-sheet-handle" aria-hidden="true"></div><div class="sw__mobile-sheet-title"><span class="sw__mobile-sheet-title-text"></span></div><span class="sw__mobile-sheet-close-hint" aria-label="Esc"></span>';
            sheet.querySelector<HTMLElement>(".sw__mobile-sheet-title-text")!.textContent = sheetLabel;
            const sortHint = sheet.querySelector<HTMLElement>(".sw__mobile-sheet-close-hint")!;
            sortHint.innerHTML = `<kbd>Esc</kbd><span>${this.i18n.platformCloseHint || "退出"}</span>`;
            sortHint.setAttribute("aria-label", `Esc ${this.i18n.platformCloseHint || "退出"}`);
            const list = document.createElement("div");
            list.className = "sw__mobile-sort-list";
            list.setAttribute("role", "menu");
            list.setAttribute("aria-label", this.i18n.setSortBy);
            // 分组方式区：与桌面一体化菜单同语义（分组在前，组内排序在后）
            const groupTitle = document.createElement("div");
            groupTitle.className = "sw__mobile-sheet-section";
            groupTitle.textContent = this.i18n.groupModeTitle;
            sheet.appendChild(groupTitle);
            const groupList = document.createElement("div");
            groupList.className = "sw__mobile-sort-list";
            groupList.setAttribute("role", "menu");
            groupList.setAttribute("aria-label", this.i18n.groupModeTitle);
            const groupOptions: Array<{value: TabGroupMode, label: string}> = [
                {value: "notebook", label: this.i18n.groupNotebook},
                {value: "path", label: this.i18n.groupPath || "按路径"},
                {value: "favorites", label: this.i18n.groupFavorites},
                {value: "createdMonth", label: this.i18n.groupCreatedMonth},
                {value: "none", label: this.i18n.groupNone},
            ];
            const currentGroup = this.getSettings().groupBy;
            groupOptions.forEach(({value, label}) => {
                const item = document.createElement("button");
                item.type = "button";
                item.className = "sw__mobile-sort-option";
                item.setAttribute("role", "menuitemradio");
                item.tabIndex = value === currentGroup ? 0 : -1;
                item.setAttribute("aria-checked", String(value === currentGroup));
                const textSpan = document.createElement("span");
                textSpan.textContent = label;
                item.appendChild(textSpan);
                if (value === currentGroup) {
                    const checkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                    checkSvg.innerHTML = '<use xlink:href="#iconCheck"></use>';
                    item.appendChild(checkSvg);
                }
                item.addEventListener("click", () => {
                    this.updateSettings({groupBy: value});
                    closeSortOverlay();
                    renderMobileList();
                    const searchEl = dialog.element.querySelector<HTMLInputElement>(".sw__search");
                    if (searchEl) {
                        this.applySearch(scrollElement, searchEl, closeOverlay);
                    }
                });
                // T-7176：分组选项方向键循环（与排序选项同模式）
                item.addEventListener("keydown", (event) => {
                    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                    event.preventDefault();
                    const options = Array.from(groupList.querySelectorAll<HTMLButtonElement>(".sw__mobile-sort-option"));
                    const index = options.indexOf(item);
                    const next = options[(index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length];
                    next.focus();
                });
                groupList.appendChild(item);
            });
            sheet.appendChild(groupList);
            const sortTitle = document.createElement("div");
            sortTitle.className = "sw__mobile-sheet-section";
            sortTitle.textContent = this.i18n.groupSortTitle;
            sheet.appendChild(sortTitle);
            Object.entries(sortLabels).forEach(([value, label]) => {
                const item = document.createElement("button");
                item.type = "button";
                item.className = "sw__mobile-sort-option";
                item.setAttribute("role", "menuitemradio");
                item.tabIndex = value === sortSelect.value ? 0 : -1;
                item.setAttribute("aria-checked", String(value === sortSelect.value));
                const textSpan = document.createElement("span");
                textSpan.textContent = label;
                item.appendChild(textSpan);
                if (value === sortSelect.value) {
                    const checkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                    checkSvg.innerHTML = '<use xlink:href="#iconCheck"></use>';
                    item.appendChild(checkSvg);
                }
                item.addEventListener("click", () => {
                    sortSelect.value = value;
                    closeSortOverlay();
                    sortSelect.dispatchEvent(new Event("change"));
                });
                list.appendChild(item);
            });
            [groupList, list].forEach((menu) => {
                const options = Array.from(menu.querySelectorAll<HTMLButtonElement>(".sw__mobile-sort-option"));
                if (!options.some((option) => option.tabIndex === 0)) options[0].tabIndex = 0;
                menu.addEventListener("keydown", (event) => {
                    const item = (event.target as HTMLElement).closest<HTMLButtonElement>(".sw__mobile-sort-option");
                    const index = item ? options.indexOf(item) : -1;
                    if (index < 0 || !["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                    event.preventDefault();
                    event.stopPropagation();
                    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
                        : (index + (["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1) + options.length) % options.length;
                    const next = options[nextIndex];
                    options.forEach((option) => option.tabIndex = option === next ? 0 : -1);
                    next.focus({preventScroll: true});
                });
            });
            sheet.appendChild(list);
            const closeButton = document.createElement("button");
            closeButton.type = "button";
            closeButton.className = "sw__mobile-sort-option sw__mobile-sort-close";
            closeButton.textContent = this.i18n.close;
            closeButton.addEventListener("click", () => closeSortOverlay());
            sheet.appendChild(closeButton);
            overlay.appendChild(sheet);
            document.body.appendChild(overlay);
            // T-7176：打开后入焦首个选项
            var first = overlay.querySelector("button");
            if (first) first.focus({preventScroll: true});
            activeSortOverlay = overlay;
            sortButton?.setAttribute("aria-expanded", "true");
            const focusSelection = () => sortFocusStops()[0]?.focus({preventScroll: true});
            focusSelection();
            Array.from(document.body.children).forEach((element) => {
                if (element === overlay || !(element instanceof HTMLElement)) return;
                backgroundState.set(element, {inert: element.getAttribute("inert"), hidden: element.getAttribute("aria-hidden")});
                element.setAttribute("inert", "");
                element.setAttribute("aria-hidden", "true");
            });
            let sortOverlayPointerActive = false;
            let sortOverlayPointerDown = false;
            overlay.addEventListener("pointerdown", (event) => {
                sortOverlayPointerActive = true;
                sortOverlayPointerDown = event.target === overlay;
            }, true);
            overlay.addEventListener("click", (event) => {
                event.stopPropagation();
                const upOnOverlay = event.target === overlay;
                const allow = sortOverlayPointerActive ? (sortOverlayPointerDown && upOnOverlay) : upOnOverlay;
                sortOverlayPointerActive = false;
                sortOverlayPointerDown = false;
                if (allow) closeSortOverlay();
            });
            // Android back/Escape should close only the transient sort sheet;
            // do not leave a body-level portal intercepting later taps.
            overlay.addEventListener("keydown", (event) => {
                event.stopPropagation();
                const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button");
                if (button && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    button.click();
                }
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    closeSortOverlay();
                    return;
                }
                // T-7176：Tab 循环约束——首/末回绕，焦点不逃逸 sheet
                if (event.key === "Tab") {
                    const focusables = Array.from(
                        overlay.querySelectorAll<HTMLElement>("button, input, [tabindex]:not([tabindex=\"-1\"])")
                    ).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
                    if (focusables.length === 0) return;
                    const first = focusables[0];
                    const last = focusables[focusables.length - 1];
                    if (event.shiftKey && document.activeElement === first) {
                        event.preventDefault();
                        last.focus({preventScroll: true});
                    } else if (!event.shiftKey && document.activeElement === last) {
                        event.preventDefault();
                        first.focus({preventScroll: true});
                    }
                }
            });
            this.scheduleAnimationFrame(() => {
                if (overlay.isConnected && !sheet.contains(document.activeElement)) focusSelection();
            });
            this.scheduleAnimationFrame(() => { if (sheet.isConnected) sheet.classList.add("sw__mobile-sort-sheet--open"); });
        });
        sortSelect.addEventListener("change", () => {
            sortSelect.size = 0;
            sortSelect.classList.add("fn__none");
            sortSelect.style.removeProperty("position");
            sortSelect.style.removeProperty("left");
            sortSelect.style.removeProperty("top");
            sortSelect.style.removeProperty("z-index");
            updateSortButton();
            this.updateSettings({sortBy: sortSelect.value as SortBy});
            // 排序切换：复用装配期 renderMobileList（重读最新列表 + 共享 updatedMap），保留当前搜索词重放筛选排序
            renderMobileList();
            this.applySearch(scrollElement, searchInput, closeOverlay);
        });
        const disposeSearchComposition = this.bindSearchInputComposition(searchInput, () => {
            this.applySearch(scrollElement, searchInput, closeOverlay);
        }, scrollElement, closeOverlay) || (() => undefined);
        return () => {
            disposeSearchComposition();
            disposeSearchFilter();
            document.removeEventListener("keydown", onDocumentKeyDown, true);
            document.removeEventListener("focusin", onDocumentFocus, true);
            document.removeEventListener("pointerdown", onDocumentPointer, true);
            document.removeEventListener("click", onDocumentPointer, true);
            closeSortOverlay(false);
        };
    }

    // 装配手机端列表渲染：返回 renderMobileList 函数以便收藏弹窗的 onTabsChanged 回调触发刷新

export function renderMobileList(this: MobileSwitcherUiHost, scrollElement: HTMLElement, tabs: Tab[], activeTab: Tab | undefined,
                             opts: {onOverlayClose: IOverlayClose, onTabsChanged: IOverlayClose},
                             sortBy: SortBy, updatedMap: {[rootId: string]: string} = {}) {
        // 复用旧卡片（同 renderList）：关闭页签/排序切换后重排不重建缩略图
        const reusable = new Map<string, HTMLElement>();
        scrollElement.querySelectorAll<HTMLElement>(".sw__card").forEach((card) => {
            if (card.dataset.tabId) {
                reusable.set(card.dataset.tabId, card);
            }
        });
        // T-7039：重绘现场保持——清空前捕获滚动与焦点卡片；焦点在滚动区外
        // （搜索框/打开中的 sheet，均在 body 层）不抢焦点、仅保滚动。
        // 异步 notebook/更新时间补全触发的整表重建不再跳顶丢焦点。
        const sceneActive = scrollElement.ownerDocument.activeElement;
        const sceneFocus = sceneActive && typeof (sceneActive as HTMLElement).closest === "function"
            ? sceneActive as HTMLElement : null;
        const focusInList = !!sceneFocus && scrollElement.contains(sceneFocus);
        const focusCardId = focusInList ? sceneFocus!.closest(".sw__card")?.getAttribute("data-tab-id") || null : null;
        const scrollTopBefore = scrollElement.scrollTop;
        scrollElement.innerHTML = "";
        const settings = this.getSettings();
        scrollElement.style.setProperty("--sw-thumb-height", `${settings.mobileThumbHeight}px`);

        const activeTabId = activeTab?.id;
        const mru = this.getMru();
        const pinned = new Set(this.getPinned());
        const favorites = new Set(this.getFavorites().map((item) => item.key));

        // 手机端不分窗口分组，全部扁平化
        const ctx: ITabGroupRenderCtx = {reusable, activeTabId, pinned, favorites, mru, settings, updatedMap, opts};
        const all: IGroupedTab[] = [];
        const groupMode = settings.groupBy;

        const renderMobileNamedGroup = (label: string, icon: string, key: string, count: number, ordered: IGroupedTab[]) => {
            const collapsed = this.groupCollapseState.has(key);
            const groupEl = document.createElement("div");
            groupEl.className = "sw__group sw__group--named" + (collapsed ? " sw__group--collapsed" : "");
            const header = document.createElement("button");
            header.type = "button";
            header.className = "sw__group-header";
            header.setAttribute("aria-expanded", collapsed ? "false" : "true");
            header.innerHTML = '<svg class="sw__group-chevron"><use xlink:href="#' + (collapsed ? "iconRight" : "iconDown") + '"></use></svg>'
                + '<svg class="sw__group-icon"><use xlink:href="#' + (icon || "iconFile") + '"></use></svg>'
                + '<span class="sw__group-title"></span>'
                + '<span class="sw__group-count">' + count + '</span>';
            header.querySelector<HTMLElement>(".sw__group-title")!.textContent = label;
            header.addEventListener("click", () => {
                const nextCollapsed = !this.groupCollapseState.has(key);
                if (nextCollapsed) this.groupCollapseState.add(key); else this.groupCollapseState.delete(key);
                groupEl.classList.toggle("sw__group--collapsed", nextCollapsed);
                header.setAttribute("aria-expanded", nextCollapsed ? "false" : "true");
                header.querySelector<SVGUseElement>(".sw__group-chevron use")?.setAttribute("xlink:href", "#" + (nextCollapsed ? "iconRight" : "iconDown"));
            });
            groupEl.appendChild(header);
            const groupGrid = this.buildMobileGroupGrid(settings);
            this.renderMobileCardsInGroup(groupGrid, ordered, ctx).forEach((item) => all.push(item));
            groupEl.appendChild(groupGrid);
            scrollElement.appendChild(groupEl);
        };

        if (tabs.length === 0) {
            const emptyEl = document.createElement("div");
            emptyEl.className = "sw__empty sw__mobile-empty";
            emptyEl.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 16px;text-align:center;gap:8px;color:var(--sw-color-text-subtle);";
            /* DL2 阶段3：空态吉祥物（mascot 偏好门控，关闭回退线性 emoji） */
            const mascotHtml = this.resolveLvMascotHtml();
            emptyEl.innerHTML = `${mascotHtml}<div style="font-size:14px;font-weight:600;color:var(--sw-color-text);">${this.i18n.noOpenedTabs || "暂无已打开页签"}</div><div style="font-size:12px;color:var(--sw-color-text-muted);">${this.i18n.noOpenedTabsHint || "输入关键词或点击下方药丸即可全库穿透检索"}</div>`;
            const pillsBar = document.createElement("div");
            pillsBar.className = "sw__empty-syntax-bar";
            pillsBar.setAttribute("role", "toolbar");
            pillsBar.setAttribute("aria-label", this.i18n.chipsLabel || "穿透检索快捷药丸");
            const mobileShortcuts: Array<{label: string; prefix: string; desc: string}> = [
                {label: `: ${this.i18n.searchModeHeading || "大纲"}`, prefix: ":", desc: "输入冒号搜索当前或全局大纲标题"},
                {label: `# ${this.i18n.searchModeTag || "标签"}`, prefix: "#", desc: "输入井号按标签检索笔记"},
                {label: `! ${this.i18n.searchModeBookmark || "书签"}`, prefix: "!", desc: "输入感叹号检索书签标记"},
                {label: `^ ${this.i18n.searchModeBlock || "正文"}`, prefix: "^", desc: "输入尖号深入检索段落/列表/代码块"},
                {label: `- ${this.i18n.searchModeTask || "待办"}`, prefix: "- ", desc: "输入短横线检索待办事项"},
                {label: `? ${this.i18n.searchModeHelp || "速查"}`, prefix: "?", desc: "查看全部穿透搜索模式语法技巧"},
            ];
            mobileShortcuts.forEach((sc) => {
                const pill = document.createElement("button");
                pill.type = "button";
                pill.className = "b3-button b3-button--text sw__empty-syntax-chip";
                pill.dataset.prefix = sc.prefix;
                pill.textContent = sc.label;
                pill.setAttribute("aria-label", `${sc.label} · ${sc.desc}`);
                pill.title = sc.desc;
                pill.addEventListener("click", () => {
                    const mobileRoot = scrollElement.closest(".sw__mobile");
                    const searchEl = mobileRoot?.querySelector<HTMLInputElement>(".sw__search")
                        || scrollElement.ownerDocument.querySelector<HTMLInputElement>(".sw__mobile .sw__search");
                    if (!searchEl) return;
                    searchEl.value = sc.prefix;
                    const clearBtn = mobileRoot?.querySelector<HTMLButtonElement>(".sw__search-clear");
                    if (clearBtn) clearBtn.classList.remove("fn__none");
                    this.applySearch(scrollElement, searchEl, opts.onOverlayClose);
                    searchEl.focus({preventScroll: true});
                });
                pillsBar.appendChild(pill);
            });
            emptyEl.appendChild(pillsBar);
            scrollElement.appendChild(emptyEl);
            return all;
        }

        if (groupMode === "none") {
            const items: IGroupedTab[] = tabs.map((tab) => ({tab}));
            const ordered = this.sortGroupItems(items, sortBy, mru, pinned, updatedMap);
            renderMobileNamedGroup("", "", "all", ordered.length, ordered);
        } else {
            const favoriteGroupByKey = new Map<string, string>();
            this.getFavorites().forEach((fav) => favoriteGroupByKey.set(fav.key, fav.group || ""));
            const notebookMap = new Map((this.notebookListCache || []).map((nb) => [nb.id, nb.name]));
            const defs = groupTabsByMode(tabs, groupMode, {
                pinKeyOf: (tab: Tab) => this.pinKeyOf(tab),
                isFavorite: (key: string) => favorites.has(key),
                favoriteGroupOf: (key: string) => favoriteGroupByKey.get(key) || "",
                favoriteGroupOrder: this.getFavGroupRegistry(),
                plugins: getSiyuan()?.ws?.app?.plugins,
                notebookIdOf: (tab: Tab) => resolveSearchNotebookId(tab as unknown) || "",
                pathOf: (tab: Tab) => {
                    const t = tab as unknown as {path?: string; hPath?: string; model?: {path?: string; hPath?: string; editor?: {protyle?: {path?: string}}}};
                    return t.path || t.hPath || t.model?.path || t.model?.hPath || t.model?.editor?.protyle?.path || "";
                },
                notebookNameOf: (id: string) => notebookMap.get(id) || "",
                notebookOrder: (this.notebookListCache || []).map((nb) => nb.id),
                createdOf: (key: string) => this.createdByIdCache[key] || "",
                labels: {
                    unknownNotebook: this.i18n.groupUnknownNotebook,
                    ungroupedFavorite: this.i18n.groupUngroupedFavorite,
                    unfavorited: this.i18n.groupUnfavorited,
                    unknownMonth: this.i18n.groupUnknownMonth,
                    rootPath: this.i18n.groupRootPath || "根目录",
                    pluginGroup: this.i18n.groupPluginPages,
                },
            });
            defs.forEach((def) => {
                const ordered = this.sortGroupItems(def.items.map((tab: Tab) => ({tab})), sortBy, mru, pinned, updatedMap);
                renderMobileNamedGroup(def.label, def.icon, def.key, ordered.length, ordered);
            });
            if (groupMode === "createdMonth" && tabs.some((tab) => {
                const rootId = this.rootIdOf(tab);
                return !!rootId && !(rootId in this.createdByIdCache);
            })) {
                void this.loadUpdatedMap(tabs).then(() => {
                    tabs.forEach((tab) => {
                        const rootId = this.rootIdOf(tab);
                        if (rootId && !(rootId in this.createdByIdCache)) this.createdByIdCache[rootId] = "";
                    });
                    if (scrollElement.isConnected) renderMobileList.call(this, scrollElement, tabs, activeTab, opts, sortBy, updatedMap);
                });
            } else if (groupMode === "notebook" && this.notebookListCache === null) {
                void this.loadNotebooks().then((notebooks) => {
                    this.notebookListCache = notebooks;
                    if (!scrollElement.isConnected || notebooks.length === 0) return;
                    renderMobileList.call(this, scrollElement, tabs, activeTab, opts, sortBy, updatedMap);
                });
            }
        }

        // T-7039：恢复现场——滚动按内容高度钳制复位（首帧 scrollTop 为 0 属无操作）；
        // 焦点卡片按 tabId 找回（DOM 复用移动的是同一元素），找不到诚实放弃不猜焦点。
        scrollElement.scrollTop = Math.min(scrollTopBefore, Math.max(0, scrollElement.scrollHeight - scrollElement.clientHeight));
        if (focusCardId) {
            const sceneCards = scrollElement.querySelectorAll<HTMLElement>(".sw__card[data-tab-id]");
            for (const card of sceneCards) {
                if (card.dataset.tabId === focusCardId) { card.focus({preventScroll: true}); break; }
            }
        }

        if (all.length === 0) {
            scrollElement.appendChild(this.buildEmptyState());
            return;
        }

        // 手机端缩略图：视口懒渲染 + 更保守的回源并发
        this.renderThumbnails(all, scrollElement, THUMB_BATCH_MOBILE);
    }

    // 构造手机端分组卡片网格：根据 settings.mobileColumns 决定单列/双列/自适应

/** body 级分组/收藏操作 sheet 的活跃关闭器注册表：切换器销毁（Esc/路由切换）时级联收敛（2026-11-21 走查修复） */
const activeGroupSheetClosers = new Set<() => void>();

export function registerMobileSheetCloser(closer: () => void): () => void {
    activeGroupSheetClosers.add(closer);
    return () => {
        activeGroupSheetClosers.delete(closer);
    };
}

export function openMobileGroupActions(this: MobileSwitcherUiHost, groupName: string, items: IFavoriteItem[], onChanged: () => void, returnFocus?: HTMLElement | null) {
        const overlay = document.createElement("div");
        overlay.className = "sw__mobile-sheet-overlay sw__mobile-sheet-overlay--nested";
        overlay.innerHTML = `<div class="sw__mobile-sheet" role="dialog" aria-modal="true" aria-label="${this.escapeAttr(groupName)}">
    <div class="sw__mobile-sheet-handle"></div>
    <div class="sw__mobile-sheet-title">
        <span>${this.escapeAttr(groupName)}</span>
        <span class="sw__mobile-sheet-close-hint" aria-label="Esc ${this.escapeAttr(this.i18n.platformCloseHint || "退出")}"><kbd>Esc</kbd><span>${this.escapeAttr(this.i18n.platformCloseHint || "退出")}</span></span>
        <button type="button" class="b3-button b3-button--text sw__mobile-sheet-close" aria-label="${this.escapeAttr(this.i18n.close)}" title="${this.escapeAttr(this.i18n.close)}">
            <svg><use xlink:href="#iconClose"></use></svg>
        </button>
    </div>
    <div class="sw__mobile-sheet-body"></div>
</div>`;
        document.body.appendChild(overlay);
        let forceCloseSheet: () => void = () => { overlay.remove(); };
        const unregisterGroupSheet = () => {
            if (typeof activeGroupSheetClosers !== "undefined") activeGroupSheetClosers.delete(forceCloseSheet);
        };

        const sheet = overlay.querySelector<HTMLElement>(".sw__mobile-sheet");
        const body = overlay.querySelector<HTMLElement>(".sw__mobile-sheet-body");
        if (!sheet || !body) {
            unregisterGroupSheet();
            overlay.remove();
            return;
        }
        overlay.tabIndex = -1;

        // 与收藏弹窗一致的下滑收起动画；销毁切换器时走 immediate 立即摘除 DOM 防遮罩锁屏
        const closeWithMode = (immediate: boolean) => {
            if (!overlay.isConnected || overlay.dataset.closing === "true") return;
            overlay.dataset.closing = "true";
            unregisterGroupSheet();
            if (immediate) {
                overlay.remove();
                return;
            }
            sheet.classList.remove("sw__mobile-sheet--open");
            overlay.style.opacity = "0";
            setTimeout(() => {
                overlay.remove();
                if (returnFocus?.isConnected) returnFocus.focus({preventScroll: true});
            }, FAB_HIDE_DELAY_MS);
        };
        const closeSelf = () => closeWithMode(false);
        forceCloseSheet = () => closeWithMode(true);
        if (typeof activeGroupSheetClosers !== "undefined") activeGroupSheetClosers.add(forceCloseSheet);

        const appendAction = (label: string, action: () => Promise<number>) => {
            const item = document.createElement("button");
            item.type = "button";
            item.className = "sw__mobile-sheet-item";
            item.textContent = label;
            item.addEventListener("click", async () => {
                if (overlay.dataset.busy === "true") {
                    return;
                }
                overlay.dataset.busy = "true";
                body.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
                    button.disabled = true;
                });
                try {
                    const count = await action();
                    closeSelf();
                    // 仅在确实发生变更时刷新背后的切换器列表
if (count > 0) {
                        onChanged();
                    }
                } catch (error) {
                    // A host operation can reject even when its normal path
                    // returns a bounded count. Keep the sheet usable and make
                    // the failure visible instead of creating an unhandled
                    // promise rejection with no feedback.
                    logger.warn("mobile group action failed", error);
                    showMessage(this.i18n.quickActionFailed, MESSAGE_DEFAULT_MS, "error");
                } finally {
                    delete overlay.dataset.busy;
                    if (overlay.isConnected) {
                        body.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
                            button.disabled = false;
                        });
                    }
                }
            });
            body.appendChild(item);
        };

        appendAction(this.i18n.openGroupTabs, () => this.openGroupTabs(items));
        appendAction(this.i18n.closeGroupTabs, () => this.closeGroupTabs(items));

        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "sw__mobile-sheet-item sw__mobile-sheet-item--cancel";
        cancel.textContent = this.i18n.cancel;
        cancel.addEventListener("click", closeSelf);
        body.appendChild(cancel);
        overlay.querySelector<HTMLButtonElement>(".sw__mobile-sheet-close")?.addEventListener("click", closeSelf);
        overlay.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                closeSelf();
                return;
            }
            if (event.key === "Home" || event.key === "End") {
                const buttons = Array.from(overlay.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
                if (buttons.length > 0) {
                    event.preventDefault();
                    event.stopPropagation();
                    const target = event.key === "Home" ? buttons[0] : buttons[buttons.length - 1];
                    target?.focus({preventScroll: true});
                    return;
                }
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                const buttons = Array.from(overlay.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
                const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
                if (idx >= 0) {
                    event.preventDefault();
                    event.stopPropagation();
                    const nextIndex = (idx + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
                    buttons[nextIndex]?.focus({preventScroll: true});
                    return;
                }
            }
            if (event.key === "Tab") {
                const buttons = Array.from(overlay.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
                if (buttons.length === 0) return;
                event.preventDefault();
                event.stopPropagation();
                const curIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
                const nextIndex = curIndex < 0 ? (event.shiftKey ? buttons.length - 1 : 0)
                    : (curIndex + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
                buttons[nextIndex]?.focus({preventScroll: true});
            }
        });

        // 动画：下一帧滑入
        this.scheduleAnimationFrame(() => {
            if (sheet.isConnected) sheet.classList.add("sw__mobile-sheet--open");
        });
        let sheetOverlayPointerActive = false;
        let sheetOverlayPointerDown = false;
        overlay.addEventListener("pointerdown", (e) => {
            sheetOverlayPointerActive = true;
            sheetOverlayPointerDown = e.target === overlay;
        }, true);
        overlay.addEventListener("click", (e) => {
            const upOnOverlay = e.target === overlay;
            const allow = sheetOverlayPointerActive ? (sheetOverlayPointerDown && upOnOverlay) : upOnOverlay;
            sheetOverlayPointerActive = false;
            sheetOverlayPointerDown = false;
            if (allow) {
                closeSelf();
            }
        });
        const firstActionBtn = body.querySelector<HTMLButtonElement>("button") || overlay.querySelector<HTMLButtonElement>(".sw__mobile-sheet-close");
        firstActionBtn?.focus({preventScroll: true});
    }

    // ==================== 手机端悬浮按钮（FAB）与顶栏入口 ====================

