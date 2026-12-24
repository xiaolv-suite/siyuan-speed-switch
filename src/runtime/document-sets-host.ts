import {openTab} from "siyuan";
import {logger} from "../logger";
import {normalizeDocumentSets, upsertDocumentSet, planDocumentSetRestore, summarizeDocumentSetRestore, runDocumentSetRestore, buildDocumentSetRestoreReport, pickNextDocumentSet, orderDocumentSetRestoreEntries, DOCUMENT_SET_ENTRY_MAX, DOCUMENT_SET_MAX} from "../document-sets";
import {openDocumentOnDesktop} from "../document-actions";
import {normalizeFloatingBallConfig, applyFloatingBallPreset} from "../floating-ball-model";
import {MESSAGE_DEFAULT_MS, DOCUMENT_SET_PROBE_CONCURRENCY, DOCUMENT_SET_PROBE_TIMEOUT_MS, BLOCK_ID_RE, DOCUMENT_SETS_KEY} from "../constants";
import {type ISpeedSwitchHost} from "./plugin-types";
import {showMessage} from "./runtime-notice";
import {openAsyncConfirmDialog} from "./confirm-dialog";

export interface DocumentSetsRuntime extends Omit<ISpeedSwitchHost, "restoreDocumentSetFromHome" | "snapshotCurrentDocumentSetBeforeSwitch" | "cycleDocumentSet" | "throwActiveDocToWindow" | "getDocumentSets" | "currentDocumentSetEntries" | "saveDocumentSet" | "probeDocumentSetEntries"> {}
export class DocumentSetsRuntime {
    // 文档集快速恢复（面板内直达）：复用设置的预检 + 确认 + 可取消执行链路
    private async restoreDocumentSetFromHome(setId: string) {
        const item = this.getDocumentSets().find((candidate: any) => candidate?.setId === setId);
        if (!item) return;
        this.snapshotCurrentDocumentSetBeforeSwitch(setId);
        const opened = new Set(this.currentDocumentSetEntries().map((entry) => entry.rootId));
        const plan = planDocumentSetRestore(item, opened, null);
        if (!plan.pending.length) {
            showMessage(this.i18n.documentSetRestoreNone);
            return;
        }
        const probe = await this.probeDocumentSetEntries(plan.pending);
        if (this.isUnloading) return;
        const candidates = [...probe.available, ...probe.unknown];
        if (!candidates.length) {
            showMessage(this.i18n.documentSetNoAvailable);
            return;
        }
        const confirmations: string[] = [];
        if (probe.missing.length > 0) confirmations.push(`${this.i18n.documentSetMissingConfirm} (${probe.missing.length})`);
        if (probe.unknown.length > 0) confirmations.push(`${this.i18n.documentSetUnknownConfirm} (${probe.unknown.length})`);
        const confirmation = confirmations.length > 0 ? confirmations.join("\n") : this.i18n.documentSetRestoreConfirm;
        if (!await openAsyncConfirmDialog(confirmation, {title: this.i18n.documentSetRestore, confirmText: this.i18n.confirm, cancelText: this.i18n.cancel})) return;
        if (this.isUnloading) return;
        const execution = await runDocumentSetRestore(orderDocumentSetRestoreEntries(candidates), async (rootId: string, entry: unknown) => {
            if (this.isUnloading) return false;
            const focusOnRestore = (entry as {active?: boolean} | undefined)?.active === true;
            return this.isMobile ? await this.mobileOpenDoc(rootId)
                : await openDocumentOnDesktop({rootId, app: this.app, openTab, logger, keepCursor: !focusOnRestore});
        });
        const summary = summarizeDocumentSetRestore(plan, probe, execution);
        let essentialsOutcome: {opened: number; failed: number; skipped: number} | null = null;
        if (summary.attempted > 0) {
            this.saveDocumentSet(item);
            this.updateSettings({documentSetsCurrentId: String(item.setId || "").slice(0, 64)});
            const presets = normalizeFloatingBallConfig(this.getSettings().floatingBall).presets;
            const presetMatch = (item.presetId ? presets.find((preset: {id: string}) => preset.id === item.presetId) : undefined)
                || presets.find((preset: {name: string}) => preset.name === item.name);
            if (presetMatch) {
                const applied = applyFloatingBallPreset(this.getSettings().floatingBall, presetMatch.id);
                if (applied.preset) {
                    this.updateSettings({floatingBall: applied.config});
                    item.presetId = String(applied.preset.id || "").slice(0, 96);
                }
            }
            essentialsOutcome = await this.openDocumentSetEssentials();
        }
        const report = buildDocumentSetRestoreReport(plan, probe, {...execution, cancelled: execution.cancelled}, {
            now: Date.now(),
            essentials: essentialsOutcome ?? undefined,
        });
        const counts = report.counts as typeof summary;
        let message = `${this.i18n.documentSetRestoreDone}: ${counts.succeeded}/${counts.attempted}`;
        if (counts.failed > 0) message += ` · ${this.i18n.documentSetRestoreFailed}: ${counts.failed}`;
        if (counts.skipped > 0) message += ` · ${this.i18n.documentSetRestoreSkipped}: ${counts.skipped}`;
        if (counts.missing > 0) message += ` · ${this.i18n.documentSetRestoreMissing}: ${counts.missing}`;
        if (counts.unknown > 0) message += ` · ${this.i18n.documentSetRestoreUnknown}: ${counts.unknown}`;
        if (counts.cancelled) message = `${this.i18n.documentSetRestoreCancelled}: ${message}`;
        if (essentialsOutcome && essentialsOutcome.opened + essentialsOutcome.failed > 0) {
            message += ` · ${this.i18n.documentSetEssentialsApplied}: +${essentialsOutcome.opened}`;
            if (essentialsOutcome.failed > 0) message += ` / ${this.i18n.documentSetRestoreFailed}: ${essentialsOutcome.failed}`;
        }
        showMessage(message);
    }

    private snapshotCurrentDocumentSetBeforeSwitch(targetSetId: string) {
        const settings = this.getSettings();
        if (settings.documentSetsAutoSave === false) return;
        const currentId = String(settings.documentSetsCurrentId || "");
        if (!currentId || currentId === targetSetId) return;
        const currentSet = this.getDocumentSets().find((candidate: any) => candidate?.setId === currentId);
        if (!currentSet) return;
        const entries = this.currentDocumentSetEntries();
        if (!entries.length) return;
        this.saveDocumentSet({setId: currentId, name: currentSet.name, entries});
    }

    private async cycleDocumentSet(): Promise<void> {
        const next = pickNextDocumentSet(this.getDocumentSets(), this.getSettings().documentSetsCurrentId);
        if (!next) {
            showMessage(this.i18n.documentSetCycleNone, MESSAGE_DEFAULT_MS, "error");
            return;
        }
        await this.restoreDocumentSetFromHome(next.setId);
    }

    private throwActiveDocToWindow(): boolean {
        if (this.isMobile) return false;
        const editor = this.resolveActiveHostEditor();
        const rootId = (editor?.protyle as unknown as {block?: {parentID?: string}})?.block?.parentID || "";
        if (!rootId || !BLOCK_ID_RE.test(rootId)) return false;
        const bridge = this as unknown as {openWindow?: (options: {doc: {id: string}}) => void};
        if (typeof bridge.openWindow !== "function") return false;
        bridge.openWindow.call(this, {doc: {id: rootId}});
        return true;
    }

    private getDocumentSets(): any[] {
        return this.readDataMemo(DOCUMENT_SETS_KEY, (raw) => normalizeDocumentSets(raw).sets);
    }

    private currentDocumentSetEntries() {
        const tabs = this.currentTabs();
        const seen = new Set<string>();
        let activeRootId = "";
        if (!this.isMobile) {
            try {
                const activeTab = this.getActiveTab();
                activeRootId = activeTab ? (this.rootIdOf(activeTab) || "") : "";
            } catch (_) { activeRootId = ""; }
        }
        return tabs.map((tab, index) => {
            const rootId = this.rootIdOf(tab);
            if (!rootId || !BLOCK_ID_RE.test(rootId) || seen.has(rootId)) return null;
            seen.add(rootId);
            return {rootId, title: this.titleOf(tab) || rootId, index, ...(rootId === activeRootId && activeRootId ? {active: true} : {})};
        }).filter((item): item is {rootId: string; title: string; index: number; active?: boolean} => Boolean(item));
    }

    private async saveDocumentSet(candidate: unknown) {
        if (typeof this.ensureTier2Loaded === "function") await this.ensureTier2Loaded();
        const result = upsertDocumentSet(this.data[DOCUMENT_SETS_KEY], candidate, {now: Date.now()});
        // M-13/SPEED-02：超 40 条页签或满 24 组时显式拒绝并保留原集，不再静默截断丢数据。
        if (result.rejected === "entries_limit") {
            const count = Array.isArray((candidate as {entries?: unknown[]})?.entries) ? (candidate as {entries: unknown[]}).entries.length : 0;
            showMessage(this.i18n.documentSetTooManyTabs.replace("{max}", String(result.limit || DOCUMENT_SET_ENTRY_MAX)).replace("{count}", String(count)), MESSAGE_DEFAULT_MS, "error");
            return false;
        }
        if (result.rejected === "sets_limit") {
            showMessage(this.i18n.documentSetTooManySets.replace("{x}", String(result.limit || DOCUMENT_SET_MAX)), MESSAGE_DEFAULT_MS, "error");
            return false;
        }
        if (!result.item) return false;
        this.data[DOCUMENT_SETS_KEY] = result.state;
        this.saveDataDebounced(DOCUMENT_SETS_KEY);
        return true;
    }

    private async probeDocumentSetEntries(entries: Array<{rootId: string; title: string}>, signal?: AbortSignal) {
        const queue = entries.slice(0, DOCUMENT_SET_ENTRY_MAX);
        const results: Array<"available" | "missing" | "unknown" | null> = new Array(queue.length).fill(null);
        let cursor = 0;
        const worker = async () => {
            while (cursor < queue.length) {
                const index = cursor++;
                const entry = queue[index];
                if (signal?.aborted) break;
                let timeoutHandle: number | null = null;
                const controller = typeof AbortController === "function" ? new AbortController() : null;
                const onOuterAbort = () => controller?.abort();
                if (signal?.aborted) controller?.abort();
                signal?.addEventListener?.("abort", onOuterAbort, {once: true});
                try {
                    const request = fetch("/api/filetree/getDoc", {
                        method: "POST",
                        headers: {"Content-Type": "application/json"},
                        body: JSON.stringify({id: entry.rootId, mode: 0, size: 1}),
                        ...(controller ? {signal: controller.signal} : {}),
                    });
                    const timeout = new Promise<null>((resolve) => {
                        timeoutHandle = window.setTimeout(() => {
                            controller?.abort();
                            resolve(null);
                        }, DOCUMENT_SET_PROBE_TIMEOUT_MS);
                    });
                    const response = await Promise.race([request, timeout]);
                    if (!response) {
                        results[index] = "unknown";
                        continue;
                    }
                    if (!response.ok) {
                        results[index] = response.status === 404 ? "missing" : "unknown";
                        continue;
                    }
                    // M-14/SPEED-01：getDoc 同样可能 HTTP 200 + 业务 code!==0（token/权限/内核忙）；
                    // 只有 code===0 才可信：data 存在 → available，明确为空 → missing，其余 → unknown。
                    let payload: {code?: unknown; data?: unknown} | null = null;
                    try { payload = await response.json(); } catch { payload = null; }
                    if (!payload || payload.code !== 0) results[index] = "unknown";
                    else results[index] = payload.data ? "available" : "missing";
                } catch (error) {
                    logger.warn("probe document set entry fail", error);
                    results[index] = "unknown";
                } finally {
                    if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
                    signal?.removeEventListener?.("abort", onOuterAbort);
                }
            }
        };
        const workers = Math.min(DOCUMENT_SET_PROBE_CONCURRENCY, queue.length);
        await Promise.all(Array.from({length: workers}, () => worker()));
        return {
            available: queue.filter((_entry, index) => results[index] === "available"),
            missing: queue.filter((_entry, index) => results[index] === "missing"),
            unknown: queue.filter((_entry, index) => results[index] === "unknown"),
        };
    }
}
