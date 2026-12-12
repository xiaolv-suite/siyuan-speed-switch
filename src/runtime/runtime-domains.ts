import {LifecycleCommandsRuntime} from "./lifecycle-commands";
import {StorageSyncRuntime} from "./storage-sync";
import {KernelHostRuntime} from "./kernel-host";
import {AgentHostRuntime} from "./agent-host";
import {SettingsHostRuntime} from "./settings-host";
import {CaptureJournalRuntime} from "./capture-journal-host";
import {PlatformSurfaceRuntime} from "./platform-surface-host";
import {SwitcherDialogRuntime} from "./switcher-dialog";
import {SwitcherCardsRuntime} from "./switcher-cards";
import {SwitcherKeyboardNavRuntime} from "./switcher-keyboard-nav";
import {DocSearchHostRuntime} from "./doc-search-host";
import {PaletteHostRuntime} from "./palette-host";
import {QuickActionsHostRuntime} from "./quick-actions-host";
import {SelectionActionsRuntime} from "./selection-actions-host";
import {DocumentSetsRuntime} from "./document-sets-host";
import {FavoritesHostRuntime} from "./favorites-host";
import {HistoryHostRuntime} from "./history-host";
import {MobileSwitcherRuntime} from "./mobile-switcher-host";
import {FloatingBallHostRuntime} from "./floating-ball-host";
import {ProtyleSidebarRuntime} from "./protyle-sidebar-host";
import {HierarchyNavRuntime} from "./hierarchy-nav-host";
import {DocTreeRuntime} from "./doc-tree-host";

export interface RuntimeDomainConstructor {
    prototype: object;
}

export function bindRuntimeDomains<T extends object>(
    host: T,
    domains: readonly RuntimeDomainConstructor[],
): void {
    const target = host as Record<string, unknown>;
    for (const Domain of domains) {
        const proto = Domain.prototype as Record<string, unknown>;
        for (const key of Object.getOwnPropertyNames(proto)) {
            if (key === "constructor") continue;
            const descriptor = Object.getOwnPropertyDescriptor(proto, key);
            if (!descriptor || typeof descriptor.value !== "function") continue;
            if (typeof target[key] !== "function") {
                target[key] = (descriptor.value as (...args: unknown[]) => unknown).bind(host);
            }
        }
    }
}

export const RUNTIME_DOMAINS: readonly RuntimeDomainConstructor[] = [
    LifecycleCommandsRuntime, StorageSyncRuntime, KernelHostRuntime, AgentHostRuntime,
    SettingsHostRuntime, CaptureJournalRuntime, PlatformSurfaceRuntime, SwitcherDialogRuntime,
    SwitcherCardsRuntime, SwitcherKeyboardNavRuntime, DocSearchHostRuntime, PaletteHostRuntime,
    QuickActionsHostRuntime, SelectionActionsRuntime, DocumentSetsRuntime,
    FavoritesHostRuntime, HistoryHostRuntime, MobileSwitcherRuntime, FloatingBallHostRuntime,
    ProtyleSidebarRuntime, HierarchyNavRuntime, DocTreeRuntime,
];
