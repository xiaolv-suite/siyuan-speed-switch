import {Dialog} from "siyuan";
import {lvNotify, lvSurfaceStack, lvActivity, lvLaunchpad} from "../libs/lv-notice-kit";
import {logger} from "../logger";
import {mountPlatformDialogCloseHint, mountPlatformDialogTitleWrap, mountPlatformDialogMobileClose} from "../platform-dom";
import {getBridgeSafely} from "../api/ecosystem-bridge-kit";
import {analyzeSelectionContext} from "../selection-context-model";
import {BLOCK_ID_RE} from "../constants";
import {type ISpeedSwitchHost} from "./plugin-types";
import {showMessage} from "./runtime-notice";
import {copyTextToClipboard, resolveClipboardFailureMessage} from "../libs/clipboard";

export interface SelectionActionsRuntime extends Omit<ISpeedSwitchHost, "bindEditorSelectionObserver" | "executeKeepRoaming" | "executeTaskHorizonToday" | "executeTaskHorizonTodayQuiet"> {}
export class SelectionActionsRuntime {
    public searchOmniFavorites(keyword: string): any[] {
        const kw = (keyword || "").trim().toLowerCase();
        if (!kw) return [];
        const results: any[] = [];

        // 2. 手机端高频实体：收藏文档
        const favorites = this.getFavorites() || [];
        favorites.filter((fav) => (fav.title || "").toLowerCase().includes(kw)).slice(0, 8).forEach((fav) => {
            results.push({
                id: `fav-${fav.key}`,
                source: "雷切",
                category: "收藏文档",
                title: fav.title || "",
                snippet: fav.group ? `分组: ${fav.group}` : "未分组收藏",
                badge: "收藏",
                linkBlockId: fav.rootId,
                onClick: async () => {
                    if (this.isMobile) {
                        void this.mobileOpenDoc(fav.rootId);
                    } else {
                        void this.jumpToFavorite(fav, () => undefined);
                    }
                    lvLaunchpad.haptic(10);
                },
            });
        });

        return results;
    }

    private bindEditorSelectionObserver(): void {
        if (typeof document === "undefined" || this.disposeSelectionObserver) return;
        let timer = 0;
        const onSelectionChange = () => {
            if (timer) window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                timer = 0;
                if (this.isUnloading || typeof window === "undefined") return;
                const selection = window.getSelection ? window.getSelection() : null;
                const anchor = selection?.anchorNode || null;
                const anchorEl = anchor
                    ? (anchor instanceof HTMLElement ? anchor : anchor.parentElement)
                    : null;
                const inPluginUi = Boolean(anchorEl?.closest(".sw-platform-dialog, .sw__floating-ball-portal, .speed-switch, .sw-home"));
                if (inPluginUi) return;
                const wysiwyg = anchorEl?.closest(".protyle-wysiwyg") as HTMLElement | null;
                const text = selection ? selection.toString().trim() : "";
                if (wysiwyg && text) {
                    const blockEl = anchorEl?.closest("[data-node-id]") as HTMLElement | null;
                    const protyleRoot = wysiwyg.closest(".protyle") as HTMLElement | null;
                    const titleEl = protyleRoot?.querySelector(".protyle-title") || document.querySelector(".layout__wnd--active .protyle-title");
                    const editor = this.resolveActiveHostEditor() as any;
                    const rootId = String(
                        protyleRoot?.querySelector<HTMLElement>(".protyle-title[data-node-id]")?.dataset.nodeId
                        || editor?.protyle?.block?.rootID
                        || editor?.protyle?.block?.parentID
                        || "",
                    );
                    const blockId = String(blockEl?.dataset.nodeId || editor?.protyle?.block?.id || "");
                    this.lastEditorSelection = {
                        text,
                        blockId,
                        rootId,
                        docTitle: titleEl?.textContent?.trim() || "",
                        capturedAt: Date.now(),
                    };
                } else if (wysiwyg && !text) {
                    this.lastEditorSelection = null;
                }
            }, 60);
        };
        document.addEventListener("selectionchange", onSelectionChange);
        this.disposeSelectionObserver = () => {
            if (timer) window.clearTimeout(timer);
            document.removeEventListener("selectionchange", onSelectionChange);
        };
        this.disposer.registerFn(() => {
            if (this.disposeSelectionObserver) {
                this.disposeSelectionObserver();
                this.disposeSelectionObserver = null;
            }
        });
    }

    public resolveActiveSelectionContext(): any {
        let text = "";
        let blockId = "";
        let rootId = "";
        let docTitle = "";

        if (typeof window !== "undefined") {
            const selection = window.getSelection ? window.getSelection() : null;
            const anchor = selection?.anchorNode || null;
            const anchorEl = anchor
                ? (anchor instanceof HTMLElement ? anchor : anchor.parentElement)
                : null;
            const inPluginUi = Boolean(anchorEl?.closest(".sw-platform-dialog, .sw__floating-ball-portal, .speed-switch, .sw-home"));
            if (!inPluginUi && selection && selection.toString) {
                text = selection.toString().trim();
                if (text && anchorEl) {
                    const nodeBlock = anchorEl.closest("[data-node-id]") as HTMLElement | null;
                    if (nodeBlock?.dataset.nodeId) blockId = nodeBlock.dataset.nodeId;
                }
            }
            if (typeof document !== "undefined") {
                const activeWnd = document.querySelector(".layout__wnd--active");
                const selectedBlock = activeWnd?.querySelector(".protyle-wysiwyg--select") || document.querySelector(".protyle-wysiwyg--select");
                if (selectedBlock instanceof HTMLElement) {
                    if (!blockId) {
                        blockId = selectedBlock.dataset.nodeId || selectedBlock.dataset.blockId || "";
                    }
                    if (!text) {
                        text = selectedBlock.textContent?.trim() || "";
                    }
                }
                const titleEl = activeWnd?.querySelector(".protyle-title") || document.querySelector(".protyle-title");
                docTitle = titleEl?.textContent?.trim() || "";
            }
        }

        const editor = this.resolveActiveHostEditor() as any;
        if (editor?.protyle?.block) {
            rootId = String(editor.protyle.block.rootID || editor.protyle.block.parentID || "");
            if (!blockId && editor.protyle.block.id) {
                blockId = String(editor.protyle.block.id);
            }
        }

        // 若焦点已切入悬浮球或切换器弹窗导致实时选区为空，回退使用 60s 内捕获的思源编辑区选区快照
        if (!text && this.lastEditorSelection && Date.now() - this.lastEditorSelection.capturedAt <= 60000) {
            text = this.lastEditorSelection.text;
            blockId = blockId || this.lastEditorSelection.blockId;
            rootId = rootId || this.lastEditorSelection.rootId;
            docTitle = docTitle || this.lastEditorSelection.docTitle;
        }

        return analyzeSelectionContext({
            text,
            blockId,
            rootId,
            docTitle,
        });
    }

    public openActivityStreamDialog(): void {
        const records = typeof lvActivity !== "undefined" ? lvActivity.getTodayRecords() : [];
        const markdown = typeof lvActivity !== "undefined" ? lvActivity.formatAsMarkdown() : "";
        let handleEscape: ((event: KeyboardEvent) => void) | null = null;
    let unpopStack: (() => void) | null = null;
        const releaseFab = this.suspendFABForDialog();
        const esc = (v: unknown) => this.escapeAttr(String(v ?? ""));
        const title = this.i18n.homeActivityStreamTitle || "";
        const titleText = esc(title);
        const copyLabel = esc(this.i18n.homeActivityStreamCopy || "");
        const dialog = new Dialog({
            title,
            content: `
                <div class="sw-activity-stream-dialog b3-dialog__content">
                    <div class="sw-activity-stream-meta">
                        <span class="sw-activity-stream-count">今日共沉淀 <strong>${records.length}</strong> 条生态记录</span>
                        <button type="button" class="b3-button b3-button--primary sw-activity-stream-copy-btn">
                            ${copyLabel}
                        </button>
                    </div>
                    <div class="sw-activity-stream-list">
                        ${records.length === 0 ? `<div class="sw-activity-stream-empty">今日暂无生态沉淀</div>` : records.map((r: any) => {
                            const safeTime = esc(r?.timeStr);
                            const safeSource = esc(r?.source);
                            const safeTitle = esc(r?.title);
                            const rawLinkId = typeof r?.linkBlockId === "string" ? r.linkBlockId.trim() : "";
                            const safeLinkId = BLOCK_ID_RE.test(rawLinkId) ? esc(rawLinkId) : "";
                            return `
                            <div class="sw-activity-stream-item">
                                <span class="sw-activity-stream-time">${safeTime}</span>
                                <span class="sw-activity-stream-source">${safeSource}</span>
                                <span class="sw-activity-stream-title">${safeTitle}</span>
                                ${safeLinkId ? `<a href="siyuan://blocks/${safeLinkId}" class="b3-link sw-activity-stream-link">定位</a>` : ""}
                            </div>
                        `;
                        }).join("")}
                    </div>
                </div>
            `,
            width: this.isMobile ? "92vw" : "min(540px, 90vw)",
            destroyCallback: () => {
                unpopStack?.();
                unpopStack = null;
                this.activeDialogs.delete(dialog);
                releaseFab();
                if (handleEscape) {
                    window.removeEventListener("keydown", handleEscape, true);
                    handleEscape = null;
                }
            },
        });
        this.activeDialogs.add(dialog);
        unpopStack = lvSurfaceStack.push({
            id: "raikiri-activity-stream",
            type: "dialog",
            dismiss: () => {
                dialog.destroy();
                return true;
            },
        });
        dialog.element.querySelector<HTMLElement>(".b3-dialog__container")?.classList.add("sw-platform-dialog");
        mountPlatformDialogTitleWrap(dialog.element, titleText, "", "iconSparkles");
        mountPlatformDialogCloseHint(dialog.element, this.i18n.platformCloseHint || "");
        mountPlatformDialogMobileClose(dialog.element, () => dialog.destroy());

        handleEscape = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            dialog.destroy();
        };
        window.addEventListener("keydown", handleEscape, true);

        dialog.element.querySelector(".sw-activity-stream-copy-btn")?.addEventListener("click", async (e) => {
            try {
                const copyResult = await copyTextToClipboard(markdown);
                if (!copyResult.ok) {
                    showMessage(resolveClipboardFailureMessage(copyResult.reason, this.i18n), 3000, "error");
                    return;
                }
                lvNotify.inline(e.currentTarget as HTMLElement, "已复制汇编");
            } catch (err) {
                logger.warn("activity stream clipboard write fail", err);
                showMessage(resolveClipboardFailureMessage("failed", this.i18n), 3000, "error");
            }
        });
    }

    // T-7394: 小驴拾遗「继续漫游 (Keep Roaming)」生态极速切入动作（ADR 0291）
    private async executeKeepRoaming(onDestroy?: () => void): Promise<boolean> {
        try {
            const bridge = (getBridgeSafely("glean") || (window as any).siyuanGlean || (window as any).lvGlean) as any;
            if (!bridge) {
                showMessage(this.i18n.keepRoamingNoPlugin);
                return false;
            }
            let targetClip: any = null;
            const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 800));
            const fetchPromise = (async () => {
                if (typeof bridge.getNextRoamingClip === "function") {
                    try { return await bridge.getNextRoamingClip(); } catch (_) { return null; }
                }
                if (typeof bridge.listClips === "function") {
                    try {
                        const reading = await bridge.listClips({status: "reading", limit: 1});
                        if (Array.isArray(reading) && reading.length > 0) return reading[0];
                        const later = await bridge.listClips({status: "later", limit: 1});
                        if (Array.isArray(later) && later.length > 0) return later[0];
                    } catch (_) { return null; }
                }
                return null;
            })();
            targetClip = await Promise.race([fetchPromise, timeoutPromise]);
            if (!targetClip || !targetClip.id) {
                showMessage(this.i18n.keepRoamingNoClips);
                return false;
            }
            if (typeof onDestroy === "function") onDestroy();
            if (this.isMobile) {
                void this.mobileOpenDoc(targetClip.id);
            } else {
                void this.bridge.openTab({app: this.app, doc: {id: targetClip.id}});
            }
            const title = targetClip.title || targetClip.id;
            const tpl = this.i18n.keepRoamingSuccess || "";
            showMessage(tpl.replace("{title}", title));
            return true;
        } catch (err) {
            logger.warn("executeKeepRoaming failed", err);
            return false;
        }
    }

    private async executeTaskHorizonToday(onDestroy?: () => void): Promise<boolean> {
        return this.runTaskHorizonToday(onDestroy, false);
    }

    private async executeTaskHorizonTodayQuiet(onDestroy?: () => void): Promise<boolean> {
        return this.runTaskHorizonToday(onDestroy, true);
    }

    private async runTaskHorizonToday(onDestroy?: () => void, silent = false): Promise<boolean> {
        try {
            const bridge: any = getBridgeSafely("taskHorizon") || (typeof window !== "undefined" ? (window as any).TaskHorizon : null);
            if (!bridge) {
                if (!silent) showMessage(this.i18n.taskHorizonNoPlugin);
                return false;
            }
            if (typeof bridge.openView === "function") {
                if (typeof onDestroy === "function") onDestroy();
                await bridge.openView("checklist");
                return true;
            }
            if (typeof bridge.getTodayTasks === "function") {
                const timeoutPromise = new Promise<any[]>((resolve) => setTimeout(() => resolve([]), 800));
                const tasks = await Promise.race([bridge.getTodayTasks().catch((): any[] => []), timeoutPromise]);
                if (Array.isArray(tasks) && tasks.length > 0) {
                    const firstTask = tasks[0];
                    const blockId = String(firstTask.blockId || firstTask.id || "");
                    const taskRootId = String(firstTask.rootId || firstTask.docId || "");
                    if (blockId && BLOCK_ID_RE.test(blockId)) {
                        if (typeof onDestroy === "function") onDestroy();
                        if (this.isMobile) {
                            void this.mobileOpenDoc(taskRootId || blockId);
                        } else if (taskRootId && typeof this.activateTabForReuse === "function" && this.activateTabForReuse(taskRootId)) {
                            // T-P0-09 / R-雷切-02：同文档 cb-get-scroll 跳转复用既有页签原位滚动，避免重复页签
                            void this.bridge.openTab({app: this.app, doc: {id: blockId, action: ["cb-get-scroll"]}, removeCurrentTab: true});
                        } else {
                            void this.bridge.openTab({app: this.app, doc: {id: blockId, action: ["cb-get-scroll"]}});
                        }
                        if (!silent) showMessage((this.i18n.taskHorizonOpened).replace("{title}", firstTask.title || ""));
                        return true;
                    }
                }
                if (!silent) showMessage(this.i18n.taskHorizonNoTasks || "");
                return true;
            }
            return false;
        } catch (err) {
            logger.warn("executeTaskHorizonToday failed", err);
            return false;
        }
    }

    /**
     * 选区上下文智能置顶生态动作执行器：
     * url -> 🔖 收录拾遗；code -> 🔤 存入常用；concept -> 🎴 生成闪卡；general -> ✨ 快速记录。
     * 若目标插件未安装或调用失败，自动静默降级为复制选区到剪贴板 + 微胶囊提示，绝不抛错。
     */
    public async executeContextPromotionAction(actionId: string, textOverride?: string): Promise<boolean> {
        const selectionContext = this.resolveActiveSelectionContext();
        const text = (textOverride || selectionContext?.text || this.lastEditorSelection?.text || "").trim();
        const copyFallback = async (reasonNote: string) => {
            const copyResult = text
                ? await copyTextToClipboard(text)
                : {ok: false, method: "none" as const, reason: "unsupported" as const};
            lvLaunchpad.haptic(8);
            if (copyResult.ok) {
                showMessage(reasonNote
                    ? ((this.i18n && this.i18n.selectionCopiedWithReason) || "{reason}; selection copied to clipboard").replace("{reason}", reasonNote)
                    : ((this.i18n && this.i18n.selectionCopiedToClipboard) || "Selection copied to clipboard"), 3000, "info");
            } else {
                showMessage(reasonNote
                    ? `${reasonNote}，${resolveClipboardFailureMessage(copyResult.reason, this.i18n)}`
                    : resolveClipboardFailureMessage(copyResult.reason, this.i18n), 3000, "error");
            }
            return true;
        };

        if (!text) {
            showMessage((this.i18n && this.i18n.selectionNoValidText) || "No valid selected text detected", 2000, "info");
            return false;
        }

        try {
            if (actionId === "glean-clip") {
                const bridge = (getBridgeSafely("glean") || (window as any).siyuanGlean || (window as any).lvGlean) as any;
                const docId = selectionContext?.rootId || this.lastEditorSelection?.rootId || "";
                const blockId = selectionContext?.blockId || this.lastEditorSelection?.blockId || "";
                const docTitle = selectionContext?.docTitle || this.lastEditorSelection?.docTitle || "";
                const firstLine = text.split(/\r?\n/)[0].trim();
                const isUrl = /^https?:\/\/\S+$/i.test(text);
                if (bridge && typeof bridge.ingestClip === "function") {
                    const res = await Promise.resolve(bridge.ingestClip({
                        title: docTitle || firstLine.slice(0, 60) || "",
                        ...(docId ? { docId } : {}),
                        ...(blockId ? { blockId } : {}),
                        summary: text,
                        ...(isUrl ? { url: text } : {}),
                        tags: ["雷切划选"],
                    }));
                    if (res && typeof res === "object" && res.ok === false) {
                        return await copyFallback("小驴拾遗收录未确认");
                    }
                    lvLaunchpad.haptic(8);
                    showMessage((this.i18n && this.i18n.selectionGleanClipped) || "Saved to Lv Glean 🔖", 2000, "info");
                    return true;
                }
                return await copyFallback("未检测到小驴拾遗插件");
            }

            if (actionId === "common-snippet") {
                const bridge = (getBridgeSafely("common") || (window as any).xiaolvCommon || (window as any).lvCommon) as any;
                const docId = selectionContext?.rootId || this.lastEditorSelection?.rootId || "";
                const blockId = selectionContext?.blockId || this.lastEditorSelection?.blockId || "";
                const docTitle = selectionContext?.docTitle || this.lastEditorSelection?.docTitle || "";
                if (bridge && typeof bridge.captureQuote === "function") {
                    const res = await Promise.resolve(bridge.captureQuote({
                        quote: text,
                        ...(docId ? { sourceDocId: docId } : {}),
                        ...(blockId ? { sourceBlockId: blockId } : {}),
                        sourceTitle: docTitle || text.split(/\r?\n/)[0].slice(0, 40) || "",
                        category: "代码",
                        tags: ["雷切划选"],
                    }));
                    if (res && typeof res === "object" && res.ok === false) {
                        return await copyFallback("小驴常用存入未确认");
                    }
                    lvLaunchpad.haptic(8);
                    showMessage((this.i18n && this.i18n.selectionCommonSaved) || "Saved to Lv Common 🔤", 2000, "info");
                    return true;
                }
                return await copyFallback("未检测到小驴常用插件");
            }

            if (actionId === "cards-create") {
                const bridge = (getBridgeSafely("cards") || (window as any).xiaolvCards || (window as any).lvCards) as any;
                const docId = selectionContext?.rootId || this.lastEditorSelection?.rootId || "";
                const blockId = selectionContext?.blockId || this.lastEditorSelection?.blockId || "";
                const lines = text.split(/\r?\n/).map((line: string) => line.trim()).filter(Boolean);
                const front = (lines.length > 1 ? lines[0] : text.slice(0, 60)).slice(0, 120) || "";
                const back = text;
                if (bridge && (typeof bridge.createCard === "function" || typeof bridge.openReview === "function")) {
                    if (typeof bridge.createCard === "function") {
                        const res = await Promise.resolve(bridge.createCard({
                            front,
                            back,
                            ...(blockId ? { sourceBlockId: blockId } : {}),
                            ...(docId ? { sourceDocId: docId } : {}),
                            tags: ["雷切划选", "概念卡"],
                        }));
                        if (res && typeof res === "object" && (res.ok === false || res.data === false)) {
                            return await copyFallback("小驴闪卡制卡未确认");
                        }
                    } else if (typeof bridge.openReview === "function") {
                        await Promise.resolve(bridge.openReview({ text }));
                    }
                    lvLaunchpad.haptic(8);
                    showMessage((this.i18n && this.i18n.selectionCardsCreated) || "Memory flashcard created 🎴", 2000, "info");
                    return true;
                }
                return await copyFallback("未检测到小驴闪卡插件");
            }

        } catch (error) {
            logger.warn("executeContextPromotionAction bridge call failed, falling back to copy", error);
            return await copyFallback("跨插件协同异常");
        }

        return await copyFallback("");
    }
}
