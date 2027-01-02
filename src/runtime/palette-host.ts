import {Menu, getAllTabs, getActiveTab, openTab} from "siyuan";
import {showDocTreeNativeMenu, toggleNativeDock} from "../libs/lv-notice-kit";
import {logger} from "../logger";
import {extractActionContext, getAvailableActions} from "../search-model";
import {mountActionPalette} from "../action-palette-ui";
import {getBridgeSafely} from "../api/ecosystem-bridge-kit";
import {MESSAGE_DEFAULT_MS, BLOCK_ID_RE} from "../constants";
import {type Tab, type CardMenuHandlers, type IActionPaletteHandle, type ISpeedSwitchHost} from "./plugin-types";
import {showMessage} from "./runtime-notice";
import {confirmWithDialog} from "./confirm-dialog";
import {applyDynamicOverlayLayer} from "../platform-dom";
import {classifyClipboardError, copyTextViaExecCommand, resolveClipboardFailureMessage} from "../libs/clipboard";
import {formatIalLine} from "../libs/core/lv-ial";

// 批量关闭页签守卫：保护含未保存表单改动的插件/自定义页签，避免批关误杀用户输入。
// 内联于 palette-host.ts 以保持 OPT-09 生产模块图上限 161 不增。
const DIRTY_TAB_SELECTOR = '[data-dirty="true"], [data-unsaved="true"], [aria-dirty="true"], .is-dirty, .sw--dirty';
const SEARCH_INPUT_SELECTOR = 'input[type="search"], [role="searchbox"], .sw__search, .b3-text-field--search';
const NON_VALUE_INPUT_TYPES = new Set(["search", "button", "submit", "reset", "hidden", "image"]);

function isHiddenTabEl(el: any): boolean {
    let cur = el;
    while (cur && typeof cur === "object") {
        if (cur.hidden === true) return true;
        if (typeof cur.classList?.contains === "function" && cur.classList.contains("fn__none")) return true;
        cur = cur.parentElement;
    }
    return false;
}

function hasVisibleDirtyMarker(root: any): boolean {
    if (!root || typeof root !== "object") return false;
    if (typeof root.matches === "function" && root.matches(DIRTY_TAB_SELECTOR) && !isHiddenTabEl(root)) return true;
    if (typeof root.querySelectorAll !== "function") return false;
    for (const node of root.querySelectorAll(DIRTY_TAB_SELECTOR)) {
        if (!isHiddenTabEl(node)) return true;
    }
    return false;
}

/** 判断页签是否为插件/自定义非文档页签（普通思源文档编辑页签返回 false）。 */
export function isPluginOrCustomTab(tab: any): boolean {
    if (!tab || typeof tab !== "object") return false;
    if (Boolean(tab?.model?.custom)) return true;
    const panel = tab?.panelElement;
    if (panel && typeof panel.querySelector === "function") {
        if (panel.querySelector(".protyle-wysiwyg")) return false;
        if (panel.querySelector("[data-type='custom'], .sw-snippet-studio-host, .sw-platform-surface, .sw-settings, form, input, textarea, select")) return true;
    }
    const rootId = tab?.model?.rootId || tab?.rootId || "";
    return !rootId && Boolean(panel || tab?.headElement);
}

function hasModifiedFormControl(panel: any): boolean {
    if (!panel || typeof panel.querySelectorAll !== "function") return false;
    for (const el of panel.querySelectorAll('input, textarea, select, [contenteditable="true"]')) {
        if (!el || isHiddenTabEl(el) || el.disabled === true || el.readOnly === true) continue;
        if (typeof el.matches === "function" && el.matches(SEARCH_INPUT_SELECTOR)) continue;
        const tag = String(el.tagName || "").toLowerCase();
        if (tag === "input") {
            const inputType = String(el.type || "text").toLowerCase();
            if (NON_VALUE_INPUT_TYPES.has(inputType)) continue;
            if (inputType === "checkbox" || inputType === "radio") {
                if (typeof el.defaultChecked === "boolean" && Boolean(el.checked) !== el.defaultChecked) return true;
                continue;
            }
            if (typeof el.defaultValue === "string" && String(el.value ?? "") !== el.defaultValue) return true;
            continue;
        }
        if (tag === "textarea") {
            if (typeof el.defaultValue === "string" && String(el.value ?? "") !== el.defaultValue) return true;
            continue;
        }
        if (tag === "select") {
            const options = Array.from(el.options || []) as any[];
            if (options.some((opt) => opt && opt.defaultSelected === true)
                && options.some((opt) => opt && Boolean(opt.selected) !== Boolean(opt.defaultSelected))) {
                return true;
            }
            continue;
        }
        if (el.dataset?.dirty === "true" || el.dataset?.unsaved === "true") return true;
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
    if (hasVisibleDirtyMarker(tab?.headElement) || hasVisibleDirtyMarker(tab?.panelElement)) return true;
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
        if (isDirtyPluginTab(tab)) protectedDirty.push(tab);
        else closable.push(tab);
    }
    return {closable, protectedDirty};
}

export interface PaletteHostRuntime extends Omit<ISpeedSwitchHost, "openCardActionPalette" | "openCardMenu"> {}
export class PaletteHostRuntime {
    private mountPaletteBackdrop(opts: {
        actions: any[];
        title: string;
        context: any;
        returnFocusElement?: HTMLElement;
        onRestoreFocus: () => void;
        onExecute: (action: {id: string}, ctx: any) => void;
    }): IActionPaletteHandle {
        const backdrop = document.createElement("div");
        backdrop.className = "sw__palette-backdrop";
        if (typeof applyDynamicOverlayLayer === "function") applyDynamicOverlayLayer(backdrop);
        backdrop.setAttribute("role", "presentation");
        document.body.appendChild(backdrop);

        const releaseFab = this.suspendFABForDialog();
        let handle: IActionPaletteHandle | null = null;
        let closed = false;
        let unregisterDisposer: () => void = () => {};
        const closeOverlay = () => {
            if (closed) return;
            closed = true;
            unregisterDisposer();
            releaseFab();
            if (handle && !handle.isDisposed()) handle.dispose();
            if (backdrop.parentElement) backdrop.parentElement.removeChild(backdrop);
            opts.onRestoreFocus();
        };
        unregisterDisposer = this.disposer.registerFn(closeOverlay);

        let backdropPointerActive = false;
        let backdropPointerDown = false;
        backdrop.addEventListener("pointerdown", (e) => {
            backdropPointerActive = true;
            backdropPointerDown = e.target === backdrop;
        }, true);
        backdrop.addEventListener("click", (e) => {
            const upOnBackdrop = e.target === backdrop;
            const allow = backdropPointerActive ? (backdropPointerDown && upOnBackdrop) : upOnBackdrop;
            backdropPointerActive = false;
            backdropPointerDown = false;
            if (allow) {
                e.preventDefault();
                e.stopPropagation();
                closeOverlay();
            }
        });

        const {actions} = opts;
        handle = mountActionPalette(backdrop, actions, {
            platform: this.isMobile ? "mobile" : "desktop",
            title: opts.title,
            targetContext: opts.context,
            recentActionIds: this.recentPaletteActions,
            selectionContext: this.resolveActiveSelectionContext(),
            isPluginInstalled: (pluginId: string) => Boolean(getBridgeSafely(pluginId as any)),
            returnFocusElement: opts.returnFocusElement,
            onClose: closeOverlay,
            onExecute: (action: {id: string}, ctx: any) => {
                closeOverlay();
                opts.onExecute(action, ctx);
            },
        }) as unknown as IActionPaletteHandle;

        return handle;
    }

    // T-7344：文档搜索结果行次级动作画板（⌘K 唤出）
    openActionPaletteForDoc(doc: any, item?: HTMLElement): IActionPaletteHandle | null {
        if (!doc) return null;
        const rootId = String(doc.rootId || doc.id || "");
        const blockId = String(doc.blockId || doc.hitId || "");
        const title = String(doc.title || doc.name || doc.subTitle || rootId || "");
        // WALK-LEIQIE P1-1：标签/书签聚合项可能是纯标签名（id=tag-xxx）而不指向任何文档块，
        // 此时不应弹出“看起来能开文档”的画板；给一次明确回执，避免 Ctrl+K 静默无响应。
        if (!BLOCK_ID_RE.test(rootId)) {
            showMessage(this.i18n.actionPaletteEmpty || "", MESSAGE_DEFAULT_MS, "info");
            return null;
        }
        // WALK-LEIQIE P1-2：文档结果没有 Tab 对象，收藏状态必须直接按 rootId 判断，
        // 否则画板永远显示“收藏”而不是“取消收藏”。
        const isFaved = this.getFavorites().some((favorite) =>
            (favorite.rootId && favorite.rootId === rootId) || favorite.key === rootId);
        const context = extractActionContext({
            kind: doc.kind || "doc",
            rootId,
            blockId,
            title,
            path: doc.path || "",
            hPath: doc.hPath || "",
            notebookId: doc.notebookId || "",
            isFaved,
        });

        const actions = getAvailableActions(context, {
            platform: this.isMobile ? "mobile" : "desktop",
            i18n: this.i18n,
        });

        if (!actions || actions.length === 0) return null;
        return this.mountPaletteBackdrop({
            actions,
            title,
            context,
            returnFocusElement: item,
            onRestoreFocus: () => {
                if (item && item.isConnected) {
                    try { item.focus({preventScroll: true}); } catch (_) { item.focus(); }
                }
            },
            onExecute: (action, ctx) => {
                this.executePaletteAction(action.id, null, item, undefined, ctx || context);
            },
        });
    }

    // T-7344：卡片次级动作画板（Tab / ⌘K / 右键菜单"更多动作"唤出）
    private openCardActionPalette(tab: Tab, card?: HTMLElement, handlers?: CardMenuHandlers): IActionPaletteHandle | null {
        if (!tab) return null;
        const rootId = this.rootIdOf(tab);
        const title = this.titleOf(tab) || rootId || "";
        const isPinned = card ? card.classList.contains("sw__pinned") : false;
        const isFaved = card ? (card.classList.contains("sw__faved") || card.classList.contains("sw__fav")) : false;

        const context = extractActionContext({
            tab,
            card,
            rootId,
            title,
            isPinned,
            isFaved,
        });

        const actions = getAvailableActions(context, {
            platform: this.isMobile ? "mobile" : "desktop",
            i18n: this.i18n,
        });

        if (!actions || actions.length === 0) {
            return null;
        }
        return this.mountPaletteBackdrop({
            actions,
            title,
            context,
            returnFocusElement: card,
            onRestoreFocus: () => {
                if (card && card.isConnected) {
                    try { card.focus({preventScroll: true}); } catch (_) { card.focus(); }
                }
            },
            onExecute: (action, ctx) => {
                this.executePaletteAction(action.id, tab, card, handlers, ctx);
            },
        });
    }

    executePaletteAction(
        actionId: string,
        tab?: Tab | null,
        card?: HTMLElement,
        handlers?: CardMenuHandlers,
        _ctx?: any
    ): void {
        const rootId = (tab ? this.rootIdOf(tab) : _ctx?.rootId) || _ctx?.rootId || "";
        const blockId = _ctx?.blockId || "";
        const title = (tab ? this.titleOf(tab) : _ctx?.title) || _ctx?.title || rootId;
        const effectiveHandlers = handlers || (card ? this.cardMenuHandlers.get(card) : undefined);
        const destroySwitcher = () => {
            if (this.platformSwitcherDialog) {
                this.platformSwitcherDialog.destroy();
                this.platformSwitcherDialog = null;
            }
            if (this.mobileSwitcherDialog) {
                this.mobileSwitcherDialog.destroy();
                this.mobileSwitcherDialog = null;
            }
        };
        const batchCloseTabsWithReport = (targets: Tab[], receiptTemplate: string, confirmTitle: string) => {
            if (!Array.isArray(targets) || targets.length === 0) return;
            // T-P0-09：批关前保护含未保存表单的插件/自定义页签，避免误杀用户输入
            const {closable, protectedDirty} = partitionTabsForBatchClose(targets);
            const skippedDirtyCount = protectedDirty.length;
            if (closable.length === 0) {
                const onlyMsg = (this.i18n.skippedDirtyPluginTabsOnly || "Protected and skipped {s} plugin tab(s) with unsaved form changes; no tabs were closed.")
                    .replace("{s}", String(skippedDirtyCount));
                showMessage(onlyMsg, MESSAGE_DEFAULT_MS, "info");
                return;
            }
            const confirmMessage = skippedDirtyCount > 0
                ? (this.i18n.closeTabsConfirmDirtySkipped || "Skipping {s} plugin tab(s) with unsaved form changes. Close the remaining {n} tabs? You can undo them all within 8 seconds.")
                    .replace("{s}", String(skippedDirtyCount))
                    .replace("{n}", String(closable.length))
                : (this.i18n.closeTabsConfirm || "Close these {n} tabs? You can undo within 8 seconds.")
                    .replace("{n}", String(closable.length));
            confirmWithDialog(confirmMessage, () => {
                void (async () => {
                    let closedCount = 0;
                    const closedEntries: Array<{rootId: string; title: string}> = [];
                    for (const target of closable) {
                        try {
                            if (await this.closeTabQuietly(target)) {
                                closedCount++;
                                const rootId = this.rootIdOf(target);
                                if (rootId) closedEntries.push({rootId, title: this.titleOf(target) || rootId});
                            }
                        } catch (error) {
                            logger.warn("batch close tab item failed", error);
                        }
                    }
                    if (closedCount > 0) {
                        if (closedEntries.length > 1) this.navigation?.markBatchClosedTabs?.(closedEntries);
                        const baseReceipt = receiptTemplate.replace("{x}", String(closedCount));
                        const finalReceipt = skippedDirtyCount > 0
                            ? baseReceipt + (this.i18n.closeTabsDirtySkippedSuffix || " (skipped {s} plugin tab(s) with unsaved form changes)").replace("{s}", String(skippedDirtyCount))
                            : baseReceipt;
                        showMessage(finalReceipt);
                        if (this.platformSwitcherDialog?.element.isConnected) {
                            const scrollElement = this.platformSwitcherDialog.element.querySelector<HTMLElement>(".sw__scroll");
                            const searchInput = this.platformSwitcherDialog.element.querySelector<HTMLInputElement>(".sw__search");
                            if (scrollElement) {
                                this.renderList(scrollElement, this.bridge.getAllTabs(), this.bridge.getActiveTab(), {
                                    onOverlayClose: () => this.platformSwitcherDialog?.destroy(),
                                    onTabsChanged: () => undefined,
                                }, this.getSettings().sortBy, {});
                                if (searchInput && searchInput.value.trim()) {
                                    this.applySearch(scrollElement, searchInput, () => this.platformSwitcherDialog?.destroy());
                                }
                                const focusTarget = scrollElement.querySelector<HTMLElement>(".sw__card:not(.fn__none)");
                                if (focusTarget) {
                                    try {
                                        focusTarget.focus({preventScroll: true});
                                    } catch (_) {
                                        focusTarget.focus();
                                    }
                                } else if (searchInput) {
                                    searchInput.focus({preventScroll: true});
                                }
                            }
                        } else if (this.mobileSwitcherDialog?.element.isConnected) {
                            this.mobileSwitcherDialog.destroy();
                            this.showMobileSwitcher();
                        } else if (this.sidebarElement?.isConnected) {
                            this.refreshSidebar();
                            const focusTarget = this.sidebarElement.querySelector<HTMLElement>(".sw__card:not(.fn__none)");
                            focusTarget?.focus({preventScroll: true});
                        }
                    }
                })();
            }, {
                title: confirmTitle || this.i18n.confirm,
                confirmText: this.i18n.confirm,
                cancelText: this.i18n.cancel,
                danger: true,
            });
        };
        const copyToClipboard = (text: string) => {
            if (navigator?.clipboard?.writeText) {
                navigator.clipboard.writeText(text).then(() => {
                    showMessage(this.i18n.snippetCopied || "");
                }).catch((err) => {
                    logger.warn("clipboard write fail", err);
                    if (copyTextViaExecCommand(text)) {
                        showMessage(this.i18n.snippetCopied || "");
                        return;
                    }
                    showMessage(resolveClipboardFailureMessage(classifyClipboardError(err, true), this.i18n), MESSAGE_DEFAULT_MS, "error");
                });
            } else {
                if (copyTextViaExecCommand(text)) {
                    showMessage(this.i18n.snippetCopied || "");
                    return;
                }
                showMessage(resolveClipboardFailureMessage("unsupported", this.i18n), MESSAGE_DEFAULT_MS, "error");
            }
        };
        const copyToClipboardWithNotice = (text: string, successMessage: string) => {
            if (navigator?.clipboard?.writeText) {
                navigator.clipboard.writeText(text).then(() => {
                    showMessage(successMessage, 3000, "info");
                }).catch((err) => {
                    logger.warn("clipboard write fail", err);
                    if (copyTextViaExecCommand(text)) {
                        showMessage(successMessage, 3000, "info");
                        return;
                    }
                    showMessage(resolveClipboardFailureMessage(classifyClipboardError(err, true), this.i18n), MESSAGE_DEFAULT_MS, "error");
                });
            } else {
                if (copyTextViaExecCommand(text)) {
                    showMessage(successMessage, 3000, "info");
                    return;
                }
                showMessage(resolveClipboardFailureMessage("unsupported", this.i18n), MESSAGE_DEFAULT_MS, "error");
            }
        };

        if (actionId) {
            this.recentPaletteActions = [actionId, ...this.recentPaletteActions.filter((id) => id !== actionId)].slice(0, 5);
        }

        const openTargetDoc = (docOpts: {position?: "right" | "bottom"; mode?: "preview"} = {}) => {
            if (!rootId) return;
            destroySwitcher();
            if (this.isMobile) void this.mobileOpenDoc(rootId);
            else if (!docOpts.position && !docOpts.mode && blockId && blockId !== rootId && typeof this.activateTabForReuse === "function" && this.activateTabForReuse(rootId)) {
                void this.bridge.openTab({app: this.app, doc: {id: blockId, action: ["cb-get-scroll"]}, removeCurrentTab: true});
            } else void this.bridge.openTab({app: this.app, doc: {id: blockId || rootId, ...(docOpts.mode ? {mode: docOpts.mode} : {})}, ...(docOpts.position ? {position: docOpts.position} : {})});
        };
        const openExternalBridgeOrDefault = (
            target: any,
            isActive: boolean,
            invoke: () => void,
            successTpl: string,
        ) => {
            if (!rootId) return;
            destroySwitcher();
            const openDefault = () => {
                if (this.isMobile) void this.mobileOpenDoc(rootId);
                else void this.bridge.openTab({app: this.app, doc: {id: rootId}});
                showMessage((this.i18n.openedInDefaultEditorReceipt || "").replace("{x}", title));
            };
            if (isActive && target) {
                try {
                    invoke();
                    showMessage(successTpl.replace("{x}", title));
                } catch {
                    openDefault();
                }
            } else {
                openDefault();
            }
        };

        switch (actionId) {
            case "open-active":
                if (effectiveHandlers?.onActivate && tab) {
                    effectiveHandlers.onActivate(tab);
                } else {
                    openTargetDoc();
                }
                break;
            case "open-right":
                openTargetDoc({position: "right"});
                break;
            case "open-bottom":
                openTargetDoc({position: "bottom"});
                break;
            case "open-preview":
                openTargetDoc({mode: "preview"});
                break;
            case "view-hierarchy":
                if (rootId) {
                    const dialogEl = this.platformSwitcherDialog?.element;
                    const searchInput = dialogEl?.isConnected ? dialogEl.querySelector<HTMLInputElement>(".sw__search") : null;
                    const scrollElement = dialogEl?.isConnected ? dialogEl.querySelector<HTMLElement>(".sw__scroll") : null;
                    if (searchInput && scrollElement) {
                        scrollElement.dataset.swHierarchyAnchorId = rootId;
                        searchInput.value = "~";
                        this.applySearch(scrollElement, searchInput, destroySwitcher);
                        searchInput.focus({preventScroll: true});
                    } else {
                        this.showSwitcher(true, "switcher", {entry: "command", objectKind: "content", objectId: rootId, query: "~"});
                    }
                }
                break;
            case "toggle-pin":
                if (card && effectiveHandlers?.onTogglePin && tab) {
                    effectiveHandlers.onTogglePin(tab, card);
                }
                break;
            case "toggle-fav":
                if (tab && card && effectiveHandlers?.onToggleFav) {
                    effectiveHandlers.onToggleFav(tab, card);
                } else if (_ctx && BLOCK_ID_RE.test(rootId)) {
                    // WALK-LEIQIE P1-2：文档搜索结果没有页签对象，按 rootId 直接收藏/取消收藏，
                    // 不能让“收藏”动作静默空转。
                    void this.toggleFavoriteForDoc(rootId, title);
                }
                break;
            case "close-tab":
                if (card && effectiveHandlers?.onCloseTab && tab) {
                    effectiveHandlers.onCloseTab(tab, card);
                }
                break;
            case "close-other-tabs":
                if (tab) {
                    const allTabs = this.currentTabs();
                    const targets = allTabs.filter((t) => t.id !== tab.id);
                    if (targets.length === 0) {
                        showMessage(this.i18n.noOtherTabsToClose || "");
                        break;
                    }
                    void batchCloseTabsWithReport(targets, this.i18n.closedOtherTabsReceipt, this.i18n.actionPaletteCloseOtherTabs);
                }
                break;
            case "close-tabs-after":
                if (tab) {
                    const allTabs = this.currentTabs();
                    const currentIndex = allTabs.findIndex((t) => t.id === tab.id);
                    if (currentIndex === -1 || currentIndex === allTabs.length - 1) {
                        showMessage(this.i18n.noTabsAfterToClose || "");
                        break;
                    }
                    const targets = allTabs.slice(currentIndex + 1);
                    void batchCloseTabsWithReport(targets, this.i18n.closedTabsAfterReceipt, this.i18n.actionPaletteCloseTabsAfter);
                }
                break;
            case "close-unpinned-tabs":
                {
                    const allTabs = this.currentTabs();
                    const pinned = new Set(this.getPinned());
                    const targets = allTabs.filter((t) => !pinned.has(this.pinKeyOf(t)));
                    if (targets.length === 0) {
                        showMessage(this.i18n.noUnpinnedTabsToClose || "");
                        break;
                    }
                    void batchCloseTabsWithReport(targets, this.i18n.closedUnpinnedTabsReceipt, this.i18n.actionPaletteCloseUnpinnedTabs);
                }
                break;
            case "copy-block-link":
                if (rootId) copyToClipboard(`siyuan://blocks/${blockId || rootId}`);
                break;
            case "copy-markdown-link":
                if (rootId) {
                    const safeTitle = (title || "").replace(/[\r\n]+/g, " ").replace(/([\\\[\]])/g, "\\$1");
                    copyToClipboard(`[${safeTitle}](siyuan://blocks/${blockId || rootId})`);
                }
                break;
            case "copy-id":
                if (rootId) copyToClipboard(blockId || rootId);
                break;
            case "copy-path":
                {
                    const docPath = _ctx?.path || _ctx?.hPath || (tab as any)?.doc?.path || (tab as any)?.path || rootId;
                    if (docPath) copyToClipboard(String(docPath));
                }
                break;
            case "open-in-reader": {
                const sireader = (getBridgeSafely("sireader") || (window as any).sireader) as any;
                const isReaderActive = !!(sireader && typeof sireader.openDoc === "function");
                openExternalBridgeOrDefault(sireader, isReaderActive, () => { sireader.openDoc(rootId); }, this.i18n.openedInReaderReceipt || "");
                break;
            }
            case "open-in-media": {
                const player = (getBridgeSafely("simedia") || (window as any).siyuanMediaPlayer) as any;
                const isMediaActive = !!(player?.controller && typeof player.controller.play === "function");
                openExternalBridgeOrDefault(player, isMediaActive, () => { player.controller.play(rootId); }, this.i18n.openedInMediaReceipt || "");
                break;
            }
            case "save-as-doc-set":
                this.saveCurrentTabsAsDocSet();
                break;
            case "export-tabs-mindmap":
                this.exportTabsAsMindmap();
                break;
            case "undo-closed-tab":
                this.undoLastClosedTab(destroySwitcher);
                break;
            case "glean-keep-roaming":
                void this.executeKeepRoaming(destroySwitcher);
                break;
            case "task-horizon-today":
                void this.executeTaskHorizonToday(destroySwitcher);
                break;
            case "xlc-checkin-quick":
                {
                    destroySwitcher();
                    const checkin = (getBridgeSafely("checkin") || (window as any).siyuanCheckin) as any;
                    if (checkin && (typeof checkin.openDefaultEntry === "function" || typeof checkin.open === "function")) {
                        const fn = checkin.openDefaultEntry || checkin.open;
                        try {
                            fn.call(checkin);
                            showMessage((this.i18n && this.i18n.paletteCheckinOpened) || "", 2000, "info");
                            break;
                        } catch (_) {}
                    }
                    void this.openJournal();
                    showMessage((this.i18n && this.i18n.paletteCheckinMissingJournal) || "", 3000, "info");
                }
                break;
            case "xlc-contacts-interaction":
                {
                    destroySwitcher();
                    const contacts = (getBridgeSafely("contacts") || (window as any).LvContacts || (window as any).siyuanContacts) as any;
                    if (contacts && (typeof contacts.openQuickInteraction === "function" || typeof contacts.open === "function")) {
                        const fn = contacts.openQuickInteraction || contacts.open;
                        try {
                            fn.call(contacts);
                            showMessage((this.i18n && this.i18n.paletteContactsOpened) || "", 2000, "info");
                            break;
                        } catch (_) {}
                    }
                    const template = `> 🤝 **与联系人的会面交往备忘 · ${new Date().toLocaleDateString()}**\n` +
                        `> 圈层: **核心圈** · 关系温度: **🟢 密切**\n` +
                        `>\n` +
                        `> - 💬 **谈资/要点**: \n` +
                        `> - ❤️ **喜好习惯**: \n` +
                        `> - ⚠️ **敏感雷区**: \n` +
                        `> - 📌 **后续跟进**: \n` +
                        `${formatIalLine({"custom-type": "meeting-brief", "custom-person": "联系人"})}\n`;
                    copyToClipboardWithNotice(template, (this.i18n && this.i18n.paletteContactsMissingTemplate) || "");
                }
                break;
            case "xlc-cards-review":
                {
                    destroySwitcher();
                    const cards = (getBridgeSafely("cards") || (window as any).xiaolvCards || (window as any).lvCards) as any;
                    if (cards && (typeof cards.openReview === "function" || typeof cards.openHub === "function")) {
                        const fn = cards.openReview || cards.openHub;
                        try {
                            void fn.call(cards);
                            showMessage((this.i18n && this.i18n.paletteCardsReviewOpened) || "", 2000, "info");
                            break;
                        } catch (_) {}
                    }
                    try {
                        const globalCommand = (window as any).siyuan?.globalCommand;
                        if (globalCommand?.riffCard) {
                            globalCommand.riffCard();
                            showMessage((this.i18n && this.i18n.paletteCardsMissingNativeReview) || "", 3000, "info");
                            break;
                        }
                    } catch (_) {}
                    showMessage((this.i18n && this.i18n.paletteCardsMissingHub) || "", 3000, "info");
                }
                break;
            case "xlc-home-expiry":
                {
                    destroySwitcher();
                    const home = (getBridgeSafely("home") || (window as any).LvHome || (window as any).siyuanHome || (window as any).xiaolvHome || (window as any).lvHome) as any;
                    if (home && (typeof home.openReminders === "function" || typeof home.openButler === "function")) {
                        const fn = home.openReminders || home.openButler;
                        try {
                            fn.call(home);
                            showMessage((this.i18n && this.i18n.paletteHomeOpened) || "", 2000, "info");
                            break;
                        } catch (_) {}
                    }
                    if (typeof this.executeTaskHorizonTodayQuiet === "function") {
                        void this.executeTaskHorizonTodayQuiet(destroySwitcher).then((ok) => {
                            showMessage(
                                ok ? ((this.i18n && this.i18n.paletteHomeMissingShownToday) || "") : ((this.i18n && this.i18n.paletteHomeMissingInstallHint) || ""),
                                3000,
                                "info",
                            );
                        });
                    } else {
                        void this.executeTaskHorizonToday(destroySwitcher);
                    }
                }
                break;
            case "xlc-exam-wrongbook":
                {
                    destroySwitcher();
                    const exam = (getBridgeSafely("exam") || (window as any).LvExam || (window as any).siyuanExam) as any;
                    if (exam && (typeof exam.wrongbook === "function" || typeof exam.practice === "function")) {
                        const fn = exam.wrongbook || exam.practice;
                        try {
                            fn.call(exam);
                            showMessage((this.i18n && this.i18n.paletteExamWrongbookOpened) || "", 2000, "info");
                            break;
                        } catch (_) {}
                    }
                    const template = `> 📝 **错题复盘与攻坚练习 · ${new Date().toLocaleDateString()}**\n` +
                        `> 待订正题目数: **0** 项 · 记忆周期: **加权复练**\n` +
                        `>\n` +
                        `> - [ ] 错题 1 —— 考点: \`核心概念\` | 易错陷阱: \`混淆概念\`\n` +
                        `${formatIalLine({"custom-type": "exam-wrongbook"})}\n`;
                    copyToClipboardWithNotice(template, (this.i18n && this.i18n.paletteExamMissingTemplate) || "");
                }
                break;
            case "glean-clip":
            case "common-snippet":
            case "cards-create":
                void this.executeContextPromotionAction(actionId);
                break;
            case "native-doctree-menu":
                {
                    destroySwitcher();
                    void (async () => {
                        let nbId = _ctx?.notebookId || (tab as any)?.doc?.box || (tab as any)?.box || "";
                        if (!nbId && rootId) {
                            try {
                                const res = await this.fetchKernelJson("/api/query/sql", {
                                    stmt: `SELECT box FROM blocks WHERE id = '${rootId.replace(/'/g, "''")}' LIMIT 1`
                                });
                                const rows = res?.data || res;
                                if (Array.isArray(rows) && rows[0]?.box) {
                                    nbId = rows[0].box;
                                }
                            } catch {}
                        }
                        if (nbId && rootId) {
                            void showDocTreeNativeMenu({ notebookId: nbId, docId: rootId });
                        } else {
                            showMessage((this.i18n && this.i18n.paletteNoNotebookDoc) || "", 2000, "info");
                        }
                    })();
                }
                break;
            case "toggle-left-dock":
                destroySwitcher();
                toggleNativeDock("Left");
                break;
            case "toggle-right-dock":
                destroySwitcher();
                toggleNativeDock("Right");
                break;
            case "toggle-bottom-dock":
                destroySwitcher();
                toggleNativeDock("Bottom");
                break;
            default:
                break;
        }
    }

    // WALK-LEIQIE P1-2：无页签对象的文档结果收藏切换。
    // 复用 favorites-host 的持久化入口，按 rootId 作为稳定 key；成功后刷新收藏下拉。
    private async toggleFavoriteForDoc(rootId: string, title: string): Promise<void> {
        if (!BLOCK_ID_RE.test(rootId)) return;
        try {
            const existing = this.getFavorites().find((favorite) =>
                (favorite.rootId && favorite.rootId === rootId) || favorite.key === rootId);
            if (existing) {
                await this.removeFavorite(existing.key);
                this.refreshFavSelects();
                showMessage(this.i18n.unfavoriteTab || "", MESSAGE_DEFAULT_MS, "info");
                return;
            }
            await this.addFavorite({key: rootId, title: title || rootId, rootId, group: ""});
            this.refreshFavSelects();
            showMessage(this.i18n.favoriteTab || "", MESSAGE_DEFAULT_MS, "info");
        } catch (error) {
            logger.warn("toggleFavoriteForDoc fail", error);
            showMessage(this.i18n.quickActionFailed || "", MESSAGE_DEFAULT_MS, "error");
        }
    }

    // 卡片操作菜单（桌面右键 / 手机长按共用）：置顶 / 收藏 / 分组 / 关闭
    private openCardMenu(tab: Tab, card: HTMLElement,
                         handlers: {
                             onActivate: (tab: Tab) => void,
                             onTogglePin: (tab: Tab, card: HTMLElement) => void,
                             onToggleFav: (tab: Tab, card: HTMLElement) => void,
                             onCloseTab: (tab: Tab, card: HTMLElement) => void,
                         }, x: number, y: number) {
        const menu = new Menu("swCardMenu");
        const nowPinned = card.classList.contains("sw__pinned");
        const nowFaved = card.classList.contains("sw__faved");
        menu.addItem({
            label: nowPinned ? this.i18n.unpinTab : this.i18n.pinTab,
            icon: nowPinned ? "iconUnpin" : "iconPin",
            click: () => handlers.onTogglePin(tab, card),
        });
        menu.addItem({
            label: nowFaved ? this.i18n.unfavoriteTab : this.i18n.favoriteTab,
            icon: "iconStar",
            click: () => handlers.onToggleFav(tab, card),
        });
        // 分组管理：已收藏时快速移动至分组（子菜单，当前分组勾选）+ 新建分组并移动；
        // 未收藏时收进收藏并选择分组
        if (nowFaved) {
            const key = this.pinKeyOf(tab);
            const favorite = this.getFavorites().find((item) => item.key === key);
            const moveSub = [{checked: !favorite?.group, label: this.escapeAttr(this.i18n.ungrouped),
                click: () => { this.setFavoriteGroup(key, ""); this.refreshCardFavState(tab, card); }}];
            this.getFavoriteGroupNames().forEach((name) => {
                moveSub.push({checked: favorite?.group === name, label: this.escapeAttr(name),
                    click: () => { this.setFavoriteGroup(key, name); this.refreshCardFavState(tab, card); }});
            });
            menu.addItem({type: "submenu", label: this.i18n.moveToGroup, icon: "iconFolder", submenu: moveSub});
            menu.addItem({
                label: this.i18n.newGroupFav,
                icon: "iconAdd",
                click: () => this.openGroupDialog(tab, card),
            });
        } else {
            menu.addItem({
                label: this.i18n.newGroupFav,
                icon: "iconFolder",
                click: () => this.openGroupDialog(tab, card),
            });
        }
        // T-7344：次级动作画板（Tab / ⌘K 统一动作入口，提供分屏、复制链接、关闭等聚合操作）
        menu.addItem({
            label: `${this.i18n.actionPaletteTitle || ""} (⌘K)`,
            icon: "iconSparkles",
            click: () => {
                this.openCardActionPalette(tab, card, handlers);
            },
        });
        menu.addItem({
            label: this.i18n.close,
            icon: "iconClose",
            click: () => handlers.onCloseTab(tab, card),
        });
        menu.addItem({
            label: this.i18n.actionPaletteCloseOtherTabs || "",
            icon: "iconClose",
            click: () => this.executePaletteAction("close-other-tabs", tab, card, handlers),
        });
        menu.addItem({
            label: this.i18n.actionPaletteCloseTabsAfter || "",
            icon: "iconClose",
            click: () => this.executePaletteAction("close-tabs-after", tab, card, handlers),
        });
        menu.addItem({
            label: this.i18n.actionPaletteCloseUnpinnedTabs || "",
            icon: "iconClose",
            click: () => this.executePaletteAction("close-unpinned-tabs", tab, card, handlers),
        });
        menu.open({x, y});
    }
}
