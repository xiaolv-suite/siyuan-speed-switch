/**
 * W5-B2 路径 A spike（只读设计验证，不合并；未接入生产调用点）。
 *
 * 消费端双轨包装：
 * - 托管命中：从 canonical runtime 状态树 Symbol.for("xiaolv.runtime.v2").moduleHost 解析
 *   ecosystem-bridge-kit（capability=module-host/v1，protocol=1），返回 runtime 托管 API；
 * - 回退：runtime 未加载/特性开关关闭/版本或能力不兼容/句柄过期（Leader 切换、core 升级、卸载）
 *   时回退到内联 ecosystem-bridge-kit；
 * - 严禁在模块求值期绑定：所有解析都在调用期（或 await bootstrapLvKitShim 之后）发生。
 */
const RUNTIME_SYMBOL_KEY = "xiaolv.runtime.v2";
export const LV_HOSTED_BRIDGE_NAME = "ecosystem-bridge-kit";
export const LV_HOSTED_BRIDGE_RANGE = "^1.0.0";
export const LV_HOSTED_BRIDGE_REQUIRED_CAPS = Object.freeze(["bridge/v1"]);

type Host = Record<PropertyKey, unknown>;

interface HostedModuleHandle {
    ok: true;
    name: string;
    version: string;
    api: Record<string, unknown>;
    leaderEpoch: number;
    coreEpoch: number;
    isActive: () => boolean;
    release: () => void;
}

interface HostedModuleError {
    ok: false;
    reason: string;
    detail?: string;
}

interface ModuleHostLike {
    protocol: number;
    capability: string;
    acquire: (name: string, options?: Record<string, unknown>) => HostedModuleHandle | HostedModuleError;
}

export interface HostedBridgeDualOptions {
    useHosted?: boolean;
    autoReacquire?: boolean;
    host?: Host;
    pluginId?: string;
}

export interface DualTrackBridge<T extends object> {
    resolve: () => T;
    status: () => {
        hosted: boolean;
        version: string | null;
        leaderEpoch: number | null;
        coreEpoch: number | null;
        reason: string;
    };
    getBridgeSafely: (target: string) => unknown;
    dispose: () => void;
}

export function getRuntimeModuleHost(host?: Host): ModuleHostLike | null {
    const target = host ?? (typeof globalThis !== "undefined" ? (globalThis as unknown as Host) : null);
    if (!target) return null;
    try {
        const state = target[Symbol.for(RUNTIME_SYMBOL_KEY)] as Record<PropertyKey, unknown> | undefined;
        if (!state || state.protocol !== 200 || state.abiMajor !== 2) return null;
        const moduleHost = state.moduleHost as Partial<ModuleHostLike> | undefined;
        if (
            !moduleHost ||
            moduleHost.protocol !== 1 ||
            moduleHost.capability !== "module-host/v1" ||
            typeof moduleHost.acquire !== "function"
        ) {
            return null;
        }
        return moduleHost as ModuleHostLike;
    } catch {
        return null;
    }
}

export function createDualTrackBridge<T extends object>(
    inlineBridge: T,
    options: HostedBridgeDualOptions = {}
): DualTrackBridge<T> {
    const host = options.host;
    const useHosted = options.useHosted !== false;
    const autoReacquire = options.autoReacquire !== false;
    let cached: HostedModuleHandle | null = null;
    const held = new Set<HostedModuleHandle>();
    let lastReason = "inline";

    const acquire = (): HostedModuleHandle | null => {
        const moduleHost = getRuntimeModuleHost(host);
        if (!moduleHost) {
            lastReason = "module_host_unavailable";
            return null;
        }
        if (cached && cached.isActive()) return cached;
        if (cached && !autoReacquire) {
            lastReason = "hosted_handle_stale";
            return null;
        }
        const result = moduleHost.acquire(LV_HOSTED_BRIDGE_NAME, {
            versionRange: LV_HOSTED_BRIDGE_RANGE,
            requiredCapabilities: LV_HOSTED_BRIDGE_REQUIRED_CAPS,
            caller: { pluginId: options.pluginId || "unknown" },
        });
        if (!result) {
            lastReason = "module_acquire_failed";
            return null;
        }
        if (!result.ok) {
            lastReason = ("reason" in result && result.reason) || "module_acquire_failed";
            return null;
        }
        if (!result.isActive()) {
            lastReason = "hosted_handle_inactive";
            return null;
        }
        cached = result;
        held.add(result);
        return result;
    };

    const resolveEntry = (): { api: T; hosted: boolean; handle: HostedModuleHandle | null } => {
        if (!useHosted) {
            lastReason = "feature_flag_off";
            return { api: inlineBridge, hosted: false, handle: null };
        }
        const handle = acquire();
        if (!handle) return { api: inlineBridge, hosted: false, handle: null };
        lastReason = "hosted";
        return { api: handle.api as unknown as T, hosted: true, handle };
    };

    return {
        resolve: () => resolveEntry().api,
        status: () => {
            const entry = resolveEntry();
            return {
                hosted: entry.hosted,
                version: entry.handle?.version ?? null,
                leaderEpoch: entry.handle?.leaderEpoch ?? null,
                coreEpoch: entry.handle?.coreEpoch ?? null,
                reason: lastReason,
            };
        },
        getBridgeSafely(target: string) {
            const api = resolveEntry().api as unknown as { getBridgeSafely?: (t: string) => unknown };
            return typeof api.getBridgeSafely === "function" ? api.getBridgeSafely(target) : undefined;
        },
        dispose() {
            for (const h of held) h.release();
            held.clear();
            cached = null;
        },
    };
}

/** 模拟 bootstrapLvKitShim 的异步引导：先 await loadRuntime，再返回双轨包装（加载失败静默回退内联）。 */
export async function bootstrapHostedBridge<T extends object>(
    inlineBridge: T,
    loadRuntime: (host: Host) => Promise<void> | void,
    options: HostedBridgeDualOptions = {}
): Promise<DualTrackBridge<T>> {
    try {
        await loadRuntime((options.host ?? globalThis) as Host);
    } catch {
        // 加载失败由双轨包装回退内联实现
    }
    return createDualTrackBridge(inlineBridge, options);
}
