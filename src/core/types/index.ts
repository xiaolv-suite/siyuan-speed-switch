/**
 * 核心类型单文件（EN-wire 模块图预算的「一进一出」）。
 *
 * 原先 `core/types/` 拆成 disposer / bridge / storage / context 四个纯类型文件，
 * 加上本桶共 5 个模块；它们 0 运行时导出（全被 tsc/webpack 擦除），却各自占一个
 * 生产模块图名额。EN-wire 底座入图 +3 后把这里并成一个文件，图从 146 回到 142，
 * **零运行时字节变化**：合并后仍只有类型声明，`export type` 语义与逐个 import 等价。
 */

export interface IDisposable {
    dispose(): void;
}

export interface IDisposableRegistry extends IDisposable {
    readonly isDisposed: boolean;
    register<T extends IDisposable>(disposable: T): T;
    registerFn(cleanup: () => void): () => void;
    trackListener(
        target: EventTarget,
        event: string,
        handler: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions
    ): () => void;
    trackTimer(timerId: any): () => void;
    createChild(): IDisposableRegistry;
}

export interface IKernelRequestOptions {
    timeoutMs?: number;
    signal?: AbortSignal;
}

export interface IHostBridge {
    fetchKernelJson<T = any>(endpoint: string, payload?: any, options?: IKernelRequestOptions): Promise<T>;
    withDocLock<T>(docId: string, action: () => Promise<T>): Promise<T>;
    getAllTabs(): any[];
    getActiveTab(): any | null;
    openTab(options: any): Promise<any>;
    closeTab(tabId: string): Promise<boolean>;
    emitEcosystemEvent(event: string, detail?: any): void;
    subscribeEcosystemEvent(event: string, handler: (detail: any) => void): () => void;
    showNotice(message: string, timeoutMs?: number, icon?: "info" | "error"): void;
}

export interface ITieredStorageEngine {
    getTier1<T = any>(key: string, defaultValue?: T): T;
    setTier1<T = any>(key: string, value: T): void;
    getTier2<T = any>(key: string, defaultValue?: T): Promise<T>;
    setTier2<T = any>(key: string, value: T): Promise<void>;
    peekTier2?<T = any>(key: string, defaultValue?: T): T;
    isTier2Loaded?(): boolean;
    setTier2Sync?<T = any>(key: string, value: T, debounceMs?: number): void;
    ensureTier2Loaded?(): Promise<void>;
    saveDataDebounced(key: string, data: any, delayMs?: number): void;
    noteLoaded?(key: string, value: any): void;
    flush(): Promise<void>;
    readonly isFlushing: boolean;
}

export interface IPluginContext {
    readonly appId: string;
    readonly bridge: IHostBridge;
    readonly storage: ITieredStorageEngine;
    readonly disposer: IDisposableRegistry;
}
