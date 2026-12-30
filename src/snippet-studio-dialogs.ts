// 小驴雷切 —— 片段工作室通用确认/分组命名对话框（从 snippet-studio-ui.js 按功能拆出）
import {isImeComposing} from "./libs/core/lv-ime";
import {mountPlatformDialogCloseHint, mountPlatformDialogTitleWrap} from "./platform-dom.js";

export interface SnippetDialogHost {
    Dialog: any;
    doc: Document;
    win: any;
    t(key: string): string;
    node(tag: string, className?: string, text?: string): any;
    locale: any;
    isDisposed(): boolean;
    overlayDisposables: Set<() => void>;
    getGroupNameDialog(): any;
    setGroupNameDialog(dialog: any): void;
}

export function createSnippetDialogs(host: SnippetDialogHost) {
    const {Dialog, doc, win, t, node} = host;

    function promptSnippetGroupName(title, current = "", onConfirm?: (value: string) => void) {
        if (host.isDisposed()) return;
        host.getGroupNameDialog()?.destroy?.();
        const opener: any = doc.activeElement instanceof win.HTMLElement ? doc.activeElement : null;
        const dialog = new Dialog({
            title,
            content: '<div class="sw-studio__leave sw-studio__group-prompt"></div>',
            width: "min(420px, 92vw)",
            destroyCallback: () => {
                if (host.getGroupNameDialog() === dialog) host.setGroupNameDialog(null);
                if (opener && opener.isConnected && typeof opener.focus === "function") {
                    try { opener.focus({preventScroll: true}); } catch (_) { opener.focus(); }
                }
            },
        });
        host.setGroupNameDialog(dialog);
        mountPlatformDialogTitleWrap(dialog.element, title, "", "iconCode");
        mountPlatformDialogCloseHint(dialog.element, host.locale.i18n.platformCloseHint || "to close");
        const box = dialog.element.querySelector(".sw-studio__group-prompt");
        if (!box) { dialog.destroy(); return; }
        const message = node("p", "sw-studio__leave-message", t("snippetGroupNamePrompt"));
        const input = node("input", "b3-text-field sw-studio__input sw-studio__group-prompt-input");
        input.type = "text";
        input.value = current || "";
        input.setAttribute("aria-label", t("snippetGroupNamePrompt"));
        const actions = node("div", "sw-studio__leave-actions");
        const cancelBtn = node("button", "b3-button b3-button--cancel", t("cancel"));
        cancelBtn.type = "button";
        const confirmBtn = node("button", "b3-button b3-button--text", t("confirm"));
        confirmBtn.type = "button";
        const submit = () => {
            const value = input.value;
            dialog.destroy();
            onConfirm?.(value);
        };
        cancelBtn.addEventListener("click", () => dialog.destroy());
        confirmBtn.addEventListener("click", submit);
        input.addEventListener("keydown", (event) => {
            if (isImeComposing(event)) return;
            if (event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                submit();
            }
        });
        dialog.element.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                if (isImeComposing(event)) return;
                event.preventDefault();
                event.stopPropagation();
                dialog.destroy();
            }
        });
        actions.append(cancelBtn, confirmBtn);
        box.append(message, input, actions);
        try {
            input.focus({preventScroll: true});
            input.select?.();
        } catch (_) {
            input.focus?.();
        }
    }

    function confirmStudioDialog(title: string, messageText: string): Promise<boolean> {
        if (host.isDisposed()) return Promise.resolve(false);
        return new Promise((resolve) => {
            let settled = false;
            const finish = (accepted: boolean) => {
                if (settled) return;
                settled = true;
                host.overlayDisposables.delete(release);
                resolve(accepted);
            };
            const release = () => {
                finish(false);
                dialog.destroy();
            };
            const opener: any = doc.activeElement instanceof win.HTMLElement ? doc.activeElement : null;
            const dialog = new Dialog({
                title: title || t("confirm"),
                content: '<div class="sw-studio__leave sw-studio__confirm-dialog"></div>',
                width: "min(420px, 92vw)",
                destroyCallback: () => {
                    finish(false);
                    if (opener && opener.isConnected && typeof opener.focus === "function") {
                        try { opener.focus({preventScroll: true}); } catch (_) { opener.focus(); }
                    }
                },
            });
            host.overlayDisposables.add(release);
            mountPlatformDialogTitleWrap(dialog.element, title || t("confirm"), "", "iconCode");
            mountPlatformDialogCloseHint(dialog.element, host.locale.i18n.platformCloseHint || "to close");
            const box = dialog.element.querySelector(".sw-studio__confirm-dialog");
            if (!box) { release(); return; }
            const msgEl = node("p", "sw-studio__leave-message", messageText || "");
            const actions = node("div", "sw-studio__leave-actions");
            const cancelBtn = node("button", "b3-button b3-button--cancel", t("cancel"));
            cancelBtn.type = "button";
            const confirmBtn = node("button", "b3-button b3-button--text", t("confirm"));
            confirmBtn.type = "button";
            cancelBtn.addEventListener("click", () => {
                finish(false);
                dialog.destroy();
            });
            confirmBtn.addEventListener("click", () => {
                finish(true);
                dialog.destroy();
            });
            let studioConfirmScrimDown = false;
            dialog.element.addEventListener("pointerdown", (event) => {
                const target = event.target;
                studioConfirmScrimDown = target === dialog.element || Boolean(target?.classList?.contains?.("b3-dialog__scrim"));
            });
            dialog.element.addEventListener("click", (event) => {
                const target = event.target;
                const upOnScrim = target === dialog.element || Boolean(target?.classList?.contains?.("b3-dialog__scrim"));
                const started = studioConfirmScrimDown;
                studioConfirmScrimDown = false;
                if (started && upOnScrim) {
                    finish(false);
                    dialog.destroy();
                }
            });
            dialog.element.addEventListener("keydown", (event) => {
                if (isImeComposing(event)) return;
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    cancelBtn.click();
                    return;
                }
                if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                    const buttons = [cancelBtn, confirmBtn].filter((b) => !b.disabled);
                    const idx = buttons.indexOf(doc.activeElement);
                    if (idx >= 0) {
                        event.preventDefault();
                        const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
                        buttons[nextIdx]?.focus({preventScroll: true});
                    }
                }
            });
            actions.append(cancelBtn, confirmBtn);
            box.append(msgEl, actions);
            try { cancelBtn.focus({preventScroll: true}); } catch (_) { cancelBtn.focus?.(); }
        });
    }

    return {promptSnippetGroupName, confirmStudioDialog};
}
