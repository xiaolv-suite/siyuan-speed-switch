import type { ITieredStorageEngine } from "../types";

export interface IStorageDriver {
    loadData: (key: string) => Promise<any>;
    saveData: (key: string, data: any) => Promise<void>;
}

export interface ITieredStorageOptions {
    driver: IStorageDriver;
    defaultDebounceMs?: number;
    tier2Loader?: () => Promise<Record<string, any>>;
    beforeSave?: (key: string) => Promise<void>;
    onSaveStatusChange?: (key: string, status: "pending" | "ok" | "failed", error?: any) => void;
    getPendingData?: (key: string) => any;
}

// T-W1-12：默认 3–10s 防抖区间（5s），避免短时间抖动把思源同步盘唤醒。
export const DEFAULT_STORAGE_DEBOUNCE_MS = 5000;

/** 稳定序列化（对象键排序、递归处理）+ 双 32-bit 内容哈希，用于无变更短路。 */
export function hashStorageContent(value: any): string {
    const serialize = (input: any): string => {
        try {
            if (input === undefined) return "undefined";
            const seen = new WeakSet<object>();
            const walk = (node: any): any => {
                if (node === null || typeof node !== "object") {
                    if (typeof node === "number" && !Number.isFinite(node)) return String(node);
                    if (typeof node === "bigint") return `${node}n`;
                    if (typeof node === "function" || typeof node === "symbol") return undefined;
                    return node;
                }
                if (seen.has(node)) return "[Circular]";
                seen.add(node);
                if (Array.isArray(node)) {
                    return node.map((item) => {
                        const normalized = walk(item);
                        return normalized === undefined ? null : normalized;
                    });
                }
                if (node instanceof Date) return node.toISOString();
                const out: Record<string, any> = {};
                for (const key of Object.keys(node).sort()) {
                    const normalized = walk(node[key]);
                    if (normalized !== undefined) out[key] = normalized;
                }
                return out;
            };
            const json = JSON.stringify(walk(input));
            return json === undefined ? String(input) : json;
        } catch {
            try { return String(input); } catch { return "[unserializable]"; }
        }
    };
    const serialized = serialize(value);
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < serialized.length; i += 1) {
        const code = serialized.charCodeAt(i);
        h1 ^= code;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= code + i;
        h2 = Math.imul(h2, 0x85ebca6b);
        h2 ^= h2 >>> 13;
    }
    return `${serialized.length}:${(h1 >>> 0).toString(16)}:${(h2 >>> 0).toString(16)}`;
}

export class TieredStorageEngine implements ITieredStorageEngine {
    private readonly driver: IStorageDriver;
    private readonly defaultDebounceMs: number;
    private readonly tier2Loader?: () => Promise<Record<string, any>>;
    private readonly beforeSave?: (key: string) => Promise<void>;
    private readonly onSaveStatusChange?: (key: string, status: "pending" | "ok" | "failed", error?: any) => void;
    private readonly getPendingData?: (key: string) => any;

    private readonly tier1Cache = new Map<string, any>();
    private readonly tier2Cache = new Map<string, any>();
    private tier2Loaded = false;
    private tier2LoadingPromise?: Promise<void>;

    private readonly pendingData = new Map<string, any>();
    private readonly pendingHashes = new Map<string, string>();
    private readonly lastSavedHashes = new Map<string, string>();
    private readonly saveTimers = new Map<string, any>();
    private readonly saveChains = new Map<string, Promise<void>>();

    private _isFlushing = false;

    constructor(options: ITieredStorageOptions) {
        this.driver = options.driver;
        this.defaultDebounceMs = options.defaultDebounceMs ?? DEFAULT_STORAGE_DEBOUNCE_MS;
        this.tier2Loader = options.tier2Loader;
        this.beforeSave = options.beforeSave;
        this.onSaveStatusChange = options.onSaveStatusChange;
        this.getPendingData = options.getPendingData;
    }

    /** 以「已从磁盘加载」的内容为基线，启动期同内容重复保存可直接短路，不再触发同步写盘。 */
    public noteLoaded(key: string, value: any): void {
        if (value === undefined) return;
        if (this.pendingData.has(key) || this.saveTimers.has(key) || this.saveChains.has(key)) return;
        this.lastSavedHashes.set(key, hashStorageContent(value));
    }

    public get isFlushing(): boolean {
        return this._isFlushing;
    }

    public get activeTimersCount(): number {
        return this.saveTimers.size;
    }

    public get activeChainsCount(): number {
        return this.saveChains.size;
    }

    public hasPendingTimer(key: string): boolean {
        return this.saveTimers.has(key);
    }

    public hasActiveChain(key: string): boolean {
        return this.saveChains.has(key);
    }

    public getTier1<T = any>(key: string, defaultValue?: T): T {
        if (this.tier1Cache.has(key)) {
            return this.tier1Cache.get(key);
        }
        return defaultValue as T;
    }

    public setTier1<T = any>(key: string, value: T, debounceMs?: number): void {
        this.tier1Cache.set(key, value);
        this.saveDataDebounced(key, value, debounceMs);
    }

    public async ensureTier2Loaded(): Promise<void> {
        if (this.tier2Loaded) return;
        if (this.tier2LoadingPromise) return this.tier2LoadingPromise;

        this.tier2LoadingPromise = (async () => {
            if (this.tier2Loader) {
                const data = await this.tier2Loader();
                if (data && typeof data === "object") {
                    for (const [k, v] of Object.entries(data)) {
                        this.tier2Cache.set(k, v);
                        this.noteLoaded(k, v);
                    }
                }
            }
            this.tier2Loaded = true;
        })().finally(() => {
            this.tier2LoadingPromise = undefined;
        });

        return this.tier2LoadingPromise;
    }

    public isTier2Loaded(): boolean {
        return this.tier2Loaded;
    }

    public setTier2Sync<T = any>(key: string, value: T, debounceMs?: number): void {
        this.tier2Cache.set(key, value);
        this.saveDataDebounced(key, value, debounceMs);
    }

    public peekTier2<T = any>(key: string, defaultValue?: T): T {
        if (this.tier2Cache.has(key)) {
            return this.tier2Cache.get(key);
        }
        return defaultValue as T;
    }

    public async getTier2<T = any>(key: string, defaultValue?: T): Promise<T> {
        if (!this.tier2Loaded) await this.ensureTier2Loaded();
        if (this.tier2Cache.has(key)) {
            return this.tier2Cache.get(key);
        }
        return defaultValue as T;
    }

    public async setTier2<T = any>(key: string, value: T, debounceMs?: number): Promise<void> {
        if (!this.tier2Loaded) await this.ensureTier2Loaded();
        this.tier2Cache.set(key, value);
        this.saveDataDebounced(key, value, debounceMs);
    }

    public saveDataDebounced(key: string, data?: any, delayMs?: number): void {
        let value = data;
        if (value === undefined) {
            if (this.getPendingData) {
                const externalData = this.getPendingData(key);
                if (externalData !== undefined) value = externalData;
            }
            if (value === undefined && this.tier1Cache.has(key)) value = this.tier1Cache.get(key);
            if (value === undefined && this.tier2Cache.has(key)) value = this.tier2Cache.get(key);
        }

        const contentHash = hashStorageContent(value);
        // 序列化内容哈希短路：与最近一次已落盘内容完全一致时，连防抖定时器都不创建，
        // 无真变更绝不触发 driver.saveData，也绝不唤醒思源同步。
        if (this.lastSavedHashes.get(key) === contentHash) {
            const existingTimer = this.saveTimers.get(key);
            if (existingTimer !== undefined) {
                clearTimeout(existingTimer);
                this.saveTimers.delete(key);
            }
            this.pendingData.delete(key);
            this.pendingHashes.delete(key);
            return;
        }
        // 已在防抖窗口内等待同一内容：保持原定时器与截止时间，不因重复调用重置防抖。
        if (this.saveTimers.has(key) && this.pendingHashes.get(key) === contentHash) {
            return;
        }

        this.pendingData.set(key, value);
        this.pendingHashes.set(key, contentHash);

        const existingTimer = this.saveTimers.get(key);
        if (existingTimer !== undefined) {
            clearTimeout(existingTimer);
        }

        const waitMs = delayMs ?? this.defaultDebounceMs;
        const timer = setTimeout(() => {
            this.saveTimers.delete(key);
            const pendingHash = this.pendingHashes.get(key);
            let val = this.pendingData.get(key);
            if (val === undefined && this.getPendingData) {
                val = this.getPendingData(key);
            }
            this.pendingData.delete(key);
            this.pendingHashes.delete(key);
            if (pendingHash !== undefined && this.lastSavedHashes.get(key) === pendingHash) return;
            void this.queueSave(key, val, pendingHash);
        }, waitMs);

        this.saveTimers.set(key, timer);
    }

    public getPendingKeys(): Set<string> {
        const pending = new Set<string>();
        for (const k of this.saveTimers.keys()) pending.add(k);
        for (const k of this.pendingData.keys()) pending.add(k);
        for (const k of this.saveChains.keys()) pending.add(k);
        return pending;
    }

    public queueSave(key: string, value: any, precomputedHash?: string): Promise<void> {
        const contentHash = precomputedHash ?? hashStorageContent(value);
        if (this.lastSavedHashes.get(key) === contentHash && !this.saveChains.has(key)) {
            return Promise.resolve();
        }
        this.onSaveStatusChange?.(key, "pending");

        const previousChain = this.saveChains.get(key) || Promise.resolve();
        const guardPromise = this.beforeSave ? this.beforeSave(key) : Promise.resolve();

        const currentSave = Promise.all([previousChain.catch(() => {}), guardPromise])
            .then(() => this.driver.saveData(key, value))
            .then(() => {
                this.lastSavedHashes.set(key, contentHash);
                this.onSaveStatusChange?.(key, "ok");
            })
            .catch((err) => {
                this.onSaveStatusChange?.(key, "failed", err);
                throw err;
            });

        this.saveChains.set(key, currentSave);

        // Clean up completed chain without unhandled rejection
        void currentSave
            .catch(() => {})
            .finally(() => {
                if (this.saveChains.get(key) === currentSave) {
                    this.saveChains.delete(key);
                }
            });

        return currentSave;
    }

    public async flush(): Promise<void> {
        this._isFlushing = true;
        const flushErrors: any[] = [];
        try {
            let rounds = 0;
            // 循环排空保护：覆盖 flush 执行期间产生的新排队链/新去抖写竞态
            while ((this.saveTimers.size > 0 || this.saveChains.size > 0) && rounds < 50) {
                rounds++;
                // 1. 立即清空并触发所有待写定时器
                for (const [key, timer] of Array.from(this.saveTimers.entries())) {
                    clearTimeout(timer);
                    this.saveTimers.delete(key);
                    let data = this.pendingData.get(key);
                    if (data === undefined && this.getPendingData) {
                        data = this.getPendingData(key);
                    }
                    this.pendingData.delete(key);
                    this.pendingHashes.delete(key);
                    void this.queueSave(key, data);
                }

                // 2. allSettled 等待当前全部在途写链全部结算，失败不中断排空、慢链不遗漏
                const activeChains = Array.from(this.saveChains.values());
                if (activeChains.length > 0) {
                    const results = await Promise.allSettled(activeChains);
                    for (const res of results) {
                        if (res.status === "rejected") {
                            flushErrors.push(res.reason);
                        }
                    }
                }
            }

            if (this.saveTimers.size > 0 || this.saveChains.size > 0) {
                const unhandledKeys = [...this.saveTimers.keys(), ...this.saveChains.keys()];
                throw new Error(`Flush failed to drain within 50 rounds: remaining keys [${unhandledKeys.join(", ")}]`);
            }

            if (flushErrors.length > 0) {
                const firstErr = flushErrors[0];
                throw Object.assign(firstErr instanceof Error ? firstErr : new Error(String(firstErr)), {
                    flushErrors,
                });
            }
        } finally {
            this._isFlushing = false;
        }
    }
}

export function createTieredStorageEngine(options: ITieredStorageOptions): TieredStorageEngine {
    return new TieredStorageEngine(options);
}
