import { isImeComposing } from "../libs/core/lv-ime";
import {Dialog} from "siyuan";
import {openDomConfirmDialog} from "../platform-dom";

export interface ConfirmDialogOptions {
    title?: string;
    confirmText?: string;
    cancelText?: string;
    danger?: boolean;
}

export function openAsyncConfirmDialog(message: string, options: ConfirmDialogOptions = {}, docOverride?: Document): Promise<boolean> {
    const doc = docOverride || (typeof document !== "undefined" ? document : null);
    if (!doc) return Promise.resolve(false);
    const active = doc.activeElement as HTMLElement | null;
    const opener = active && typeof active.focus === "function" ? active : null;
    if (typeof Dialog !== "function") {
        return openDomConfirmDialog(message, options, opener, doc);
    }
    return new Promise((resolve) => {
        let settled = false;
        const finish = (accepted: boolean) => {
            if (settled) return;
            settled = true;
            resolve(accepted);
        };
        const dialog = new Dialog({
            title: options.title || "Confirm",
            content: '<div class="sw-dialog-confirm" style="padding:16px;display:flex;flex-direction:column;gap:14px;"><p class="sw-dialog-confirm__msg" style="margin:0;line-height:1.55;white-space:pre-line;"></p><div class="sw-dialog-confirm__actions" style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;"><button type="button" class="b3-button b3-button--cancel"></button><button type="button" class="b3-button b3-button--text"></button></div></div>',
            width: "min(420px, 92vw)",
            destroyCallback: () => {
                finish(false);
                if (opener && opener.isConnected && typeof opener.focus === "function") {
                    try { opener.focus({preventScroll: true}); } catch (_) { opener.focus(); }
                }
            },
        });
        dialog.element.classList?.add?.("sw-dialog-host");
        const msgEl = dialog.element.querySelector<HTMLElement>(".sw-dialog-confirm__msg");
        if (msgEl) {
            msgEl.id = `sw-confirm-msg-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
            msgEl.textContent = message;
        }
        // S-04 可访问性：alertdialog + 描述关联；非危险/危险确认默认焦点都落在「取消」，
        // 避免 Enter 误确认不可逆动作；Tab 在取消/确定两颗按钮间闭环。
        dialog.element.setAttribute("role", "alertdialog");
        dialog.element.setAttribute("aria-modal", "true");
        if (msgEl) dialog.element.setAttribute("aria-describedby", msgEl.id);
        const btns = dialog.element.querySelectorAll<HTMLButtonElement>(".sw-dialog-confirm__actions button");
        const cancelBtn = btns[0];
        const okBtn = btns[1];
        if (cancelBtn) cancelBtn.textContent = options.cancelText || "Cancel";
        if (okBtn) {
            okBtn.textContent = options.confirmText || "OK";
            if (options.danger) okBtn.style.color = "var(--b3-card-error-color, #d93025)";
        }
        let scrimDown = false;
        dialog.element.addEventListener("pointerdown", (e) => {
            const target = e.target as HTMLElement | null;
            scrimDown = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
        });
        dialog.element.addEventListener("click", (e) => {
            const target = e.target as HTMLElement | null;
            const upOnScrim = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
            const startedOnScrim = scrimDown;
            scrimDown = false;
            if (startedOnScrim && upOnScrim) {
                finish(false);
                dialog.destroy();
            }
        });
        dialog.element.addEventListener("keydown", (e: KeyboardEvent) => {
            if (isImeComposing(e)) return;
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                finish(false);
                dialog.destroy();
                return;
            }
            if (e.key === "Tab") {
                const ring = [cancelBtn, okBtn].filter((btn): btn is HTMLButtonElement => Boolean(btn && !btn.disabled));
                if (!ring.length) return;
                e.preventDefault();
                const current = ring.indexOf(doc.activeElement as HTMLButtonElement);
                const step = e.shiftKey ? -1 : 1;
                ring[(current + step + ring.length) % ring.length].focus({preventScroll: true});
            }
        }, true);
        cancelBtn?.addEventListener("click", () => {
            finish(false);
            dialog.destroy();
        });
        okBtn?.addEventListener("click", () => {
            finish(true);
            dialog.destroy();
        });
        (cancelBtn || okBtn)?.focus({preventScroll: true});
    });
}

export function confirmWithDialog(
    message: string,
    onConfirmed: () => void,
    options: ConfirmDialogOptions = {},
    docOverride?: Document,
): void {
    void openAsyncConfirmDialog(message, options, docOverride).then((accepted) => {
        if (accepted) onConfirmed();
    });
}
