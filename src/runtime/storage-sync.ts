import {lvActivity, lvSnapshotVault, type LvVaultPluginAdapter} from "../libs/lv-notice-kit";
import {logger} from "../logger";
import {sanitizeFavorites, sanitizeOpenHistory, sanitizeStringList, normalizeThumbCache} from "../util";
import {normalizeClosedEntries} from "../recent-closed";
import {runStorageMigration, KEY_ORDER, STORAGE_SCHEMA_VERSION} from "../storage-migration";
import {sanitizeQuickActions, migrateQuickActionDefaults, QUICK_ACTION_DEFAULTS_VERSION} from "../quick-actions";
import {normalizeDocumentSets} from "../document-sets";
import {normalizeRelatedSwrStore} from "../related-content-model";
import {normalizeSnippetGroupStore} from "../snippet-groups";
import {normalizeRecycleStore} from "../snippet-recycle";
import {normalizeSnippetGistSettings} from "../settings-model";
import {readGistSecretFromHost, saveGistSecretToHost} from "../gist-secrets";
import {buildConfigPack, normalizeConfigPackImport} from "../config-pack-model";
import {exceedsJsonValueNestingDepth} from "../core/import-sanitize";
import {SAVE_DEBOUNCE_MS, MESSAGE_DEFAULT_MS, THUMB_CACHE_MAX, THUMB_HTML_MAX, THUMB_CACHE_MAX_MOBILE, THUMB_HTML_MAX_MOBILE, HISTORY_MAX, FAVORITES_MAX, PINNED_MAX, FAVORITE_GROUPS_MAX, HISTORY_KEY, CLOSED_HISTORY_KEY, PINNED_KEY, FAV_KEY, FAV_GROUPS_KEY, FAV_COLLAPSED_KEY, SETTINGS_KEY, THUMB_CACHE_KEY, RELATED_SWR_KEY, SNIPPET_GROUPS_KEY, SNIPPET_RECYCLE_KEY, QUICK_ACTIONS_KEY, QUICK_ACTIONS_DEFAULTS_KEY, HOME_STATE_KEY, DOCUMENT_SETS_KEY, QUICK_ACTIONS_MAX, PERSISTENT_KEYS, PERSISTENT_TIER1_KEYS, PERSISTENT_TIER2_KEYS, SCHEMA_VERSION_KEY} from "../constants";

// T-W1-12 勘误（msg#22771）：FAV_COLLAPSED_KEY 属本机折叠态小状态，已迁 localStorage，
// 不得列入 VAULT_CORE_KEYS，避免折叠一次侧栏同时写同步盘并触发全量快照。
const VAULT_CORE_KEYS = new Set([FAV_KEY, FAV_GROUPS_KEY, PINNED_KEY, QUICK_ACTIONS_KEY, DOCUMENT_SETS_KEY, HOME_STATE_KEY, SETTINGS_KEY, SNIPPET_GROUPS_KEY, SNIPPET_RECYCLE_KEY]);

/**
 * KIT-02：保留旧函数名兼容（storage-key-audit 白名单与迁移调用），改为递归无损副本。
 * 不再按字段名/文本模式剥离普通字段或密钥文本；Gist Token 仍由显式安全槽逻辑单独处理。
 */
function stripVaultSecrets(value: unknown): any {
    if (value == null) return value;
    if (Array.isArray(value)) return value.map((item) => stripVaultSecrets(item));
    if (typeof value === "object") {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            out[k] = stripVaultSecrets(v);
        }
        return out;
    }
    return value;
}

function mergeByKey<T>(base: T[], incoming: T[], keyOf: (item: T) => string, max: number): T[] {
    const out = base.slice();
    const seen = new Set(out.map(keyOf).filter(Boolean));
    for (const item of incoming) {
        const k = keyOf(item);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        out.push(item);
        if (out.length >= max) break;
    }
    return out.slice(0, max);
}
import {type IQuickAction, type ISpeedSwitchHost} from "./plugin-types";
import {showMessage} from "./runtime-notice";

export interface StorageSyncRuntime extends Omit<ISpeedSwitchHost, "readTier1Keys" | "readTier2Keys" | "loadPersistentKeys" | "initPersistentData" | "loadTier2Storage" | "stampStorageSchemaVersion" | "sanitizeTier1Data" | "sanitizeTier2Data" | "sanitizePersistentData" | "captureStorageMigrationSnapshot" | "runQuickActionDefaultsMigration" | "saveDataDebounced" | "queueSave" | "flushPendingSaves" | "readDataMemo" | "syncNow"> {}
export class StorageSyncRuntime {
    // 底层纯只读槽位加载原语：纯读取、零写盘、不触发任何数据清洗与迁移
    private async readTier1Keys(): Promise<void> {
        await Promise.all(PERSISTENT_TIER1_KEYS.map((key) => this.loadData(key)));
    }

    private async readTier2Keys(): Promise<void> {
        await Promise.all(PERSISTENT_TIER2_KEYS.map((key) => this.loadData(key)));
    }

    // 只读取持久化 key、不产生任何写入：onDataChanged 显式重读路径
    // 纯读取、零写盘；若 Tier 2 已就绪则显式重读 Tier 1 与 Tier 2 全部槽位以同步外部变更，
    // 未就绪则仅重读 Tier 1，杜绝回环与漏读。
    private async loadPersistentKeys(): Promise<void> {
        const pendingKeys = typeof this.storage?.getPendingKeys === "function"
            ? this.storage.getPendingKeys()
            : new Set<string>();
        const preTier1 = PERSISTENT_TIER1_KEYS
            .filter((k) => pendingKeys.has(k) && this.data?.[k] !== undefined)
            .map((k) => [k, this.data[k]] as const);
        await this.readTier1Keys();
        for (const [k, v] of preTier1) this.data[k] = v;
        this.hydrateRecentSearchQueries?.();
        if (this.tier2Ready) {
            const preTier2 = PERSISTENT_TIER2_KEYS
                .filter((k) => pendingKeys.has(k) && this.data?.[k] !== undefined)
                .map((k) => [k, this.data[k]] as const);
            await this.readTier2Keys();
            for (const [k, v] of preTier2) this.data[k] = v;
            if (this.data[RELATED_SWR_KEY]) {
                const relatedSwr = normalizeRelatedSwrStore(this.data[RELATED_SWR_KEY]);
                this.relatedSwrStore = new Map(relatedSwr.entries.map((entry) => [entry.rootId, entry]));
            }
        }
    }

    // 轨道 A 存储分级：启动关键路径仅读取 Tier 1（5 槽：settings/mru/pinned/quick-actions/floating-ball）
    public async loadTier1Keys(): Promise<void> {
        if (typeof performance !== "undefined" && typeof performance.mark === "function") {
            try { performance.mark("siyuan-speed-switch-tier1-start"); } catch { /* ignore */ }
        }
        await this.readTier1Keys();
        this.sanitizeTier1Data();
        this.runQuickActionDefaultsMigration();
        if (typeof performance !== "undefined" && typeof performance.mark === "function") {
            try {
                performance.mark("siyuan-speed-switch-tier1-end");
                if (typeof performance.measure === "function") {
                    performance.measure("siyuan-speed-switch-tier1-load", "siyuan-speed-switch-tier1-start", "siyuan-speed-switch-tier1-end");
                }
            } catch { /* ignore */ }
        }
    }

    // 预加载 Tier 1 持久化 key：loadData 写入 this.data，让 getMru 等能读到旧值
    private async initPersistentData() {
        await this.loadTier1Keys();
        this.hydrateRecentSearchQueries?.();
        // 加载期 sanitize：清理历史脏数据（0.16.5），仅在确实变化时回写，避免每次启动重写文件
        this.sanitizePersistentData();
        // 存储迁移演练快照（v0.20 数据连续性，D-386）：在宿主静默修复链之后运行
        // 同源演练管道，生成只读恢复报告存实例内存——不落盘、不重写数据。
        // 报告出现 cleaned/reset 即暴露宿主清洗缺口，是演练同源性的运行时验证。
        this.captureStorageMigrationSnapshot();
        this.runQuickActionDefaultsMigration();
        // 存储版本戳（D-401）：在全部加载期清洗与一次性迁移之后落戳——戳存在
        // 即代表"这份数据已经过当前版本的全部加载期处理"。仅在 onload 路径执行；
        // onDataChanged 钩子链禁写盘（写盘会再次广播形成回环），不做落戳。
        this.stampStorageSchemaVersion();
        // 收藏分组折叠状态：从持久化数据初始化（旧版本无此数据时为默认展开）
        this.initFavCollapsed();
        // 兼容平滑迁移：若旧版 sw_settings.snippetGist.token 存在明文 Token，
        // 一次性迁入思源宿主密钥安全槽 lv_raikiri_gist_token 并立即擦除 sw_settings 明文落盘
        await this.migrateLegacyGistToken();
    }

    public async migrateLegacyGistToken(): Promise<boolean> {
        const rawSettings = this.data?.[SETTINGS_KEY];
        if (!rawSettings || typeof rawSettings !== "object" || Array.isArray(rawSettings)) return false;
        const normalizedGist = normalizeSnippetGistSettings((rawSettings as Record<string, any>).snippetGist);
        if (!normalizedGist.token) return false;

        const hostToken = readGistSecretFromHost(this as any);
        if (!hostToken) {
            const postKernel = typeof this.fetchKernelJson === "function"
                ? (ep: string, body: Record<string, unknown>) => this.fetchKernelJson(ep, body)
                : undefined;
            if (!postKernel && typeof fetch !== "function") {
                return false;
            }
            const res = await saveGistSecretToHost(normalizedGist.token, {postKernel});
            if (!res.ok) {
                logger.warn("legacy gist credential migration to keychain deferred", res.reason);
                return false;
            }
        }

        const updatedSettings = {
            ...(rawSettings as Record<string, any>),
            snippetGist: {
                ...normalizedGist,
                token: "",
            },
        };
        this.data[SETTINGS_KEY] = updatedSettings;
        this.settingsCache = null;
        if (typeof this.queueSave === "function") {
            await this.queueSave(SETTINGS_KEY, updatedSettings);
        } else if (typeof this.saveDataDebounced === "function") {
            this.saveDataDebounced(SETTINGS_KEY);
        }
        return true;
    }

    public cancelTier2Schedule(): void {
        if (this.tier2ScheduledTimer !== undefined) {
            window.clearTimeout(this.tier2ScheduledTimer);
            this.tier2ScheduledTimer = undefined;
        }
        if (this.tier2IdleId !== undefined) {
            if (typeof window !== "undefined" && typeof (window as any).cancelIdleCallback === "function") {
                try {
                    (window as any).cancelIdleCallback(this.tier2IdleId);
                } catch { /* ignore */ }
            }
            this.tier2IdleId = undefined;
        }
    }

    public scheduleTier2Load(): void {
        if (this.tier2Ready || this.tier2LoadingPromise || this.isUnloading) return;
        this.cancelTier2Schedule();
        const executeLoad = () => {
            this.tier2ScheduledTimer = undefined;
            this.tier2IdleId = undefined;
            if (this.isUnloading || this.tier2Ready) return;
            void this.ensureTier2Loaded().then(() => {
                if (!this.isUnloading && this.notebookListCache === null && typeof this.loadNotebooks === "function" && typeof fetch === "function") {
                    void this.loadNotebooks().then((notebooks) => {
                        if (!this.isUnloading && this.notebookListCache === null && Array.isArray(notebooks) && notebooks.length > 0) {
                            this.notebookListCache = notebooks;
                        }
                    }).catch(() => {});
                }
            }).catch((err) => {
                logger.warn("[siyuan-speed-switch] Background Tier 2 load failed, retryable on-demand:", err);
            });
        };
        const scheduleIdle = () => {
            this.tier2ScheduledTimer = undefined;
            if (this.isUnloading || this.tier2Ready) return;
            if (typeof window !== "undefined" && typeof (window as any).requestIdleCallback === "function") {
                try {
                    this.tier2IdleId = (window as any).requestIdleCallback(() => executeLoad(), {timeout: 5000});
                    return;
                } catch { /* ignore and fallback */ }
            }
            executeLoad();
        };
        // 避开思源冷启动 10 秒窗口，延后至 11s + idle 错峰加载；打开切换器/工作台/实验室/设置时会由 ensureTier2Loaded() 立即按需读取
        this.tier2ScheduledTimer = window.setTimeout(scheduleIdle, 11000);
    }

    public ensureTier2Loaded(): Promise<void> {
        if (this.tier2Ready) return Promise.resolve();
        if (this.tier2LoadingPromise) return this.tier2LoadingPromise;
        this.cancelTier2Schedule();
        const generation = this.lifecycleGeneration;
        let flight: Promise<void>;
        flight = (async () => {
            try {
                await this.loadTier2Storage(generation);
            } catch (err) {
                if (this.lifecycleGeneration === generation && !this.isUnloading) {
                    this.tier2Ready = false;
                }
                throw err;
            } finally {
                if (this.tier2LoadingPromise === flight && this.lifecycleGeneration === generation) {
                    this.tier2LoadingPromise = undefined;
                }
            }
        })();
        this.tier2LoadingPromise = flight;
        return this.tier2LoadingPromise;
    }

    private async loadTier2Storage(generation: number): Promise<void> {
        if (this.isUnloading || this.lifecycleGeneration !== generation) return;
        if (typeof performance !== "undefined" && typeof performance.mark === "function") {
            try { performance.mark("siyuan-speed-switch-tier2-start"); } catch { /* ignore */ }
        }
        try {
            const pre = PERSISTENT_TIER2_KEYS.filter((k) => this.data?.[k] !== undefined).map((k) => [k, this.data[k]] as const);
            await this.readTier2Keys();
            if (this.isUnloading || this.lifecycleGeneration !== generation) return;
            for (const [k, v] of pre) this.data[k] = v;
            this.sanitizeTier2Data();
            this.tier2Ready = true;
        } catch (error) {
            if (this.lifecycleGeneration === generation && !this.isUnloading) {
                this.tier2Ready = false;
            }
            logger.warn("load Tier 2 data fail", error);
            throw error;
        } finally {
            if (typeof performance !== "undefined" && typeof performance.mark === "function") {
                try {
                    performance.mark("siyuan-speed-switch-tier2-end");
                    if (typeof performance.measure === "function") {
                        performance.measure("siyuan-speed-switch-tier2-load", "siyuan-speed-switch-tier2-start", "siyuan-speed-switch-tier2-end");
                    }
                } catch { /* ignore */ }
            }
        }
    }

    public getStartupPerformanceMetrics(): Record<string, number | undefined> {
        if (typeof performance === "undefined" || typeof performance.getEntriesByName !== "function") {
            return {};
        }
        const getMeasure = (name: string): number | undefined => {
            try {
                const entries = performance.getEntriesByName(name, "measure");
                if (entries && entries.length > 0) {
                    const duration = entries[entries.length - 1]?.duration;
                    return typeof duration === "number" && !Number.isNaN(duration) ? Math.round(duration * 100) / 100 : undefined;
                }
            } catch { /* ignore */ }
            return undefined;
        };
        return {
            onloadMs: getMeasure("siyuan-speed-switch-onload"),
            layoutReadyMs: getMeasure("siyuan-speed-switch-layoutready"),
            tier1LoadMs: getMeasure("siyuan-speed-switch-tier1-load"),
            tier2LoadMs: getMeasure("siyuan-speed-switch-tier2-load"),
        };
    }

    // 存储版本戳（D-401）：STORAGE_SCHEMA_VERSION 此前只存在于演练管道，
    // 无处持久化，因此无法识别"数据来自更新/更旧版本的插件"。
    // 语义：缺失或损坏 → 落当前版本；等于当前版本 → 幂等跳过（无写入）；
    // 小于当前版本 → 未来版本迁移入口，当前对齐后落戳；大于当前版本 →
    // 疑似降级：保留原值不覆写（抹掉会丢失证据），记录字段并告警。
    private applyStorageSchemaStamp() {
        const stored = this.data[SCHEMA_VERSION_KEY];
        if (stored === STORAGE_SCHEMA_VERSION) return;
        if (typeof stored === "number" && Number.isInteger(stored) && Number.isFinite(stored) && stored >= 1) {
            if (stored > STORAGE_SCHEMA_VERSION) {
                this.storageSchemaDowngradeFrom = stored;
                logger.warn("storage schema stamp is newer than the plugin (downgrade suspected); value preserved", {
                    stored,
                    current: STORAGE_SCHEMA_VERSION,
                });
                return;
            }
        }
        this.data[SCHEMA_VERSION_KEY] = STORAGE_SCHEMA_VERSION;
        this.saveDataDebounced(SCHEMA_VERSION_KEY);
    }

    private stampStorageSchemaVersion() {
        if (!this.tier2Ready) {
            this.pendingSchemaStamp = true;
            return;
        }
        this.pendingSchemaStamp = false;
        this.applyStorageSchemaStamp();
    }

    // 轨道 A 数据净化分级：Tier 1 数据净化（pinned、quick-actions）
    private sanitizeTier1Data() {
        const pinned = sanitizeStringList(this.data[PINNED_KEY], PINNED_MAX);
        if (pinned.changed) {
            this.data[PINNED_KEY] = pinned.items;
            this.saveDataDebounced(PINNED_KEY);
        }
        const quickActions = sanitizeQuickActions(this.data[QUICK_ACTIONS_KEY], QUICK_ACTIONS_MAX);
        if (quickActions.changed) {
            this.data[QUICK_ACTIONS_KEY] = quickActions.items;
            this.saveDataDebounced(QUICK_ACTIONS_KEY);
        }
    }

    // 轨道 A 数据净化分级：Tier 2 延迟载入后的数据净化、演练快照与版本落戳
    private sanitizeTier2Data() {
        const favorites = sanitizeFavorites(this.data[FAV_KEY], FAVORITES_MAX);
        if (favorites.changed) {
            this.data[FAV_KEY] = favorites.items;
            this.saveDataDebounced(FAV_KEY);
        }
        const groups = sanitizeStringList(this.data[FAV_GROUPS_KEY], FAVORITE_GROUPS_MAX);
        if (groups.changed) {
            this.data[FAV_GROUPS_KEY] = groups.items;
            this.saveDataDebounced(FAV_GROUPS_KEY);
        }
        const history = sanitizeOpenHistory(this.data[HISTORY_KEY], HISTORY_MAX);
        if (history.changed) {
            this.data[HISTORY_KEY] = history.items;
            this.saveDataDebounced(HISTORY_KEY);
        }
        const closedHistory = normalizeClosedEntries(this.data[CLOSED_HISTORY_KEY], HISTORY_MAX);
        if (closedHistory.changed) {
            this.data[CLOSED_HISTORY_KEY] = closedHistory.items;
            this.saveDataDebounced(CLOSED_HISTORY_KEY);
        }
        const documentSets = normalizeDocumentSets(this.data[DOCUMENT_SETS_KEY]);
        if (documentSets.ok === false) {
            // 兼容读门禁 fail-closed：未知/未来/畸形版本保留原文，不截断、不写盘。
            logger.warn("document sets rejected by compatibility gate; preserving original data", {
                reason: documentSets.reason,
                code: documentSets.code,
                quarantined: documentSets.quarantined === true,
            });
        } else if (documentSets.truncated) {
            // M-13/SPEED-02：加载发现超限数据只做内存截断并提示一次，不静默回写磁盘覆盖原始数据。
            logger.warn("document sets exceed limits; truncated in memory only", {droppedEntries: documentSets.droppedEntries, droppedSets: documentSets.droppedSets});
            this.data[DOCUMENT_SETS_KEY] = {schemaVersion: documentSets.schemaVersion, sets: documentSets.sets};
            if (!this.docSetTruncationNoticeShown) {
                this.docSetTruncationNoticeShown = true;
                showMessage(((this.i18n && this.i18n.documentSetTruncatedNotice) || "{x} document-set items exceed limits and were truncated (disk data kept)").replace("{x}", String((documentSets.droppedEntries || 0) + (documentSets.droppedSets || 0))));
            }
        } else {
            // 只持久化稳定字段 {schemaVersion, sets}，不写 changed/truncated/droppedEntries/droppedSets 等
            // 仅运行态派生字段；与已存内容等价时直接跳过，避免加载期无意义重写与同步 churn。
            const storedSets = this.data[DOCUMENT_SETS_KEY];
            const stableSets = {schemaVersion: documentSets.schemaVersion, sets: documentSets.sets};
            if (JSON.stringify(storedSets) !== JSON.stringify(stableSets)) {
                this.data[DOCUMENT_SETS_KEY] = stableSets;
                this.saveDataDebounced(DOCUMENT_SETS_KEY);
            }
        }
        const thumbCache = normalizeThumbCache(this.data[THUMB_CACHE_KEY], {
            max: this.isMobile ? THUMB_CACHE_MAX_MOBILE : THUMB_CACHE_MAX,
            htmlMax: this.isMobile ? THUMB_HTML_MAX_MOBILE : THUMB_HTML_MAX,
        });
        if (thumbCache.changed) {
            this.data[THUMB_CACHE_KEY] = thumbCache.cache;
            this.saveDataDebounced(THUMB_CACHE_KEY);
        }
        const relatedSwr = normalizeRelatedSwrStore(this.data[RELATED_SWR_KEY]);
        this.relatedSwrStore = new Map(relatedSwr.entries.map((entry) => [entry.rootId, entry]));
        if (relatedSwr.entries.length > 0 && JSON.stringify(this.data[RELATED_SWR_KEY]) !== JSON.stringify(relatedSwr)) {
            this.data[RELATED_SWR_KEY] = relatedSwr;
            this.saveDataDebounced(RELATED_SWR_KEY);
        }
        const snippetGroups = normalizeSnippetGroupStore(this.data[SNIPPET_GROUPS_KEY]);
        if (JSON.stringify(this.data[SNIPPET_GROUPS_KEY]) !== JSON.stringify(snippetGroups)) {
            this.data[SNIPPET_GROUPS_KEY] = snippetGroups;
            this.saveDataDebounced(SNIPPET_GROUPS_KEY);
        }
        this.captureStorageMigrationSnapshot();
        this.initFavCollapsed();
        if (this.pendingSchemaStamp) {
            this.pendingSchemaStamp = false;
            this.applyStorageSchemaStamp();
        }
    }

    // 加载期数据净化：收藏列表结构校验/按 key 去重，置顶与分组注册表过滤非法字符串
    private sanitizePersistentData() {
        this.sanitizeTier1Data();
        if (this.tier2Ready) {
            this.sanitizeTier2Data();
        }
    }

    // 存储迁移演练快照（D-386 第二步·保守桥接）：宿主静默修复链已执行完毕，
    // 此处用同源演练管道对 this.data 再做一次只读演练。理想情况下全部 kept；
    // 出现 cleaned/reset 即宿主清洗与演练管道存在缺口，报告即为发现机制。
    // 报告仅存实例内存（有界、无原始数据回显），不落盘、不重写 this.data。
    private captureStorageMigrationSnapshot() {
        const payloads: Record<string, unknown> = {};
        for (const key of KEY_ORDER) {
            payloads[key] = this.data[key];
        }
        const result = runStorageMigration(payloads, {
            // 端型上限必须与 sanitizePersistentData / setThumbCache 一致，否则演练会
            // 与宿主判级分叉：手机端缓存上限 30/80 KiB 比桌面 40/200 KiB 更紧，
            // 若演练恒用桌面上限，手机端宿主已清洗的 key 会在报告里显示为 kept，
            // 而 35 条缓存在手机端会显示 kept、实际宿主会 cleaned——报告就不再同源。
            limits: {
                thumbCache: this.isMobile ? THUMB_CACHE_MAX_MOBILE : THUMB_CACHE_MAX,
                thumbHtml: this.isMobile ? THUMB_HTML_MAX_MOBILE : THUMB_HTML_MAX,
            },
        });
        this.storageMigrationReport = result.report;
        const anomalies = result.report.keys.filter((entry) => entry.status === "cleaned" || entry.status === "reset" || entry.status === "migrated");
        if (anomalies.length > 0) {
            logger.warn("storage migration drill found gaps after host sanitize", {
                keys: anomalies.map((entry) => `${entry.key}:${entry.status}`).join(","),
            });
        }
    }

    // One-time migration: pre-marker quick-action bars were machine-written
    // from older default sets (auto-registered provider entries included).
    // Reset them to the current minimal defaults exactly once; from then on
    // the stored marker keeps user curation untouched.
    private runQuickActionDefaultsMigration() {
        const decision = migrateQuickActionDefaults(this.data[QUICK_ACTIONS_KEY], this.data[QUICK_ACTIONS_DEFAULTS_KEY]);
        if (!decision.migrated) return;
        this.data[QUICK_ACTIONS_KEY] = decision.items as IQuickAction[];
        this.saveDataDebounced(QUICK_ACTIONS_KEY);
        this.data[QUICK_ACTIONS_DEFAULTS_KEY] = QUICK_ACTION_DEFAULTS_VERSION;
        this.saveDataDebounced(QUICK_ACTIONS_DEFAULTS_KEY);
    }

    // T-6463 存储用量透明化：逐常量显式 loadData（存储 key 审计门禁要求首参为 *_KEY
    // 常量），测量近似 UTF-8 字节数；单 key 读取失败按 0 计，不拖垮整个报表。
    async measureStorageUsage(): Promise<Array<{key: string, bytes: number}>> {
        const encoder = new TextEncoder();
        const measure = async (key: string, value: Promise<unknown>): Promise<{key: string, bytes: number}> => {
            let bytes = 0;
            try {
                const data = await value;
                const json = data === undefined || data === null ? "" : JSON.stringify(data);
                bytes = encoder.encode(json).length;
            } catch {
                bytes = 0;
            }
            return {key, bytes};
        };
        return Promise.all(PERSISTENT_KEYS.map((key) => measure(key, this.loadData(key))));
    }

    // T-7004：存储结构健康（设置页存储标签消费）——stored=已落戳版本（缺失/损坏为
    // null），current=插件当前版本，downgradeFrom=检出「数据来自更新版本」的原始值
    // （D-401 降级保护证据，未覆写）。纯读取，不触发写入。
    getStorageSchemaHealth(): {stored: number | null; current: number; downgradeFrom: number | null} {
        const stored = this.data[SCHEMA_VERSION_KEY];
        const valid = typeof stored === "number" && Number.isInteger(stored) && Number.isFinite(stored) && stored >= 1;
        return {
            stored: valid ? stored : null,
            current: STORAGE_SCHEMA_VERSION,
            downgradeFrom: this.storageSchemaDowngradeFrom,
        };
    }

    private saveDataDebounced(key: string) {
        if (this.isUnloading) return;
        this.storage.saveDataDebounced(key, this.data[key], SAVE_DEBOUNCE_MS);
        if (!this.vaultSuppressAutoBackup && this.vaultCleaner && VAULT_CORE_KEYS.has(key)) {
            const now = Date.now();
            if (now - (this.lastVaultScheduleAt || 0) >= 2000) {
                this.lastVaultScheduleAt = now;
                lvSnapshotVault.scheduleAutoBackup("siyuan-speed-switch");
            }
        }
    }

    private queueSave(key: string, value: unknown): Promise<void> {
        return this.storage.queueSave(key, value);
    }

    // 立即落盘全部待写数据（卸载时调用，避免丢失最近一次去抖窗口内的改动）
    private flushPendingSaves(): Promise<void> {
        return this.storage.flush();
    }

    private readDataMemo<T>(key: string, sanitize: (raw: unknown) => T[]): T[] {
        const raw = this.data[key];
        const hit = this.dataMemos.get(key);
        if (hit && hit.raw === raw) return hit.items.slice() as T[];
        const items = sanitize(raw);
        this.dataMemos.set(key, {raw: this.data[key], items});
        return items.slice();
    }

    public async dumpData(): Promise<Record<string, unknown>> {
        if (typeof this.ensureTier2Loaded === "function") await this.ensureTier2Loaded();
        const currentSettings = this.getSettings();
        const sanitizedSettings = {
            ...currentSettings,
            snippetGist: {...currentSettings.snippetGist, token: ""},
        };
        const sanitizedHomeState = this.data[HOME_STATE_KEY] ? stripVaultSecrets(this.data[HOME_STATE_KEY]) : null;
        return {
            version: this.data[SCHEMA_VERSION_KEY] ?? 1,
            exportedAt: new Date().toISOString(),
            homeState: sanitizedHomeState,
            documentSets: this.data[DOCUMENT_SETS_KEY] ?? null,
            settings: sanitizedSettings,
            favorites: this.data[FAV_KEY] ?? null,
            favGroups: this.data[FAV_GROUPS_KEY] ?? null,
            pinned: this.data[PINNED_KEY] ?? null,
            quickActions: this.data[QUICK_ACTIONS_KEY] ?? null,
            snippetGroups: this.data[SNIPPET_GROUPS_KEY] ?? null,
        };
    }

    public async restoreData(data: Record<string, unknown>): Promise<boolean> {
        if (!data || typeof data !== "object") return false;
        // T-P0-12：快照/灾备恢复入口拒绝超深嵌套 JSON 对象。
        if (exceedsJsonValueNestingDepth(data)) return false;
        if (typeof this.ensureTier2Loaded === "function") await this.ensureTier2Loaded();
        try {
            if (data.settings && typeof data.settings === "object") {
                const incoming = {...(data.settings as Record<string, any>)};
                const existingToken = this.getSettings().snippetGist?.token || "";
                if (incoming.snippetGist && typeof incoming.snippetGist === "object" && !incoming.snippetGist.token && existingToken) {
                    incoming.snippetGist = {...incoming.snippetGist, token: existingToken};
                } else if (incoming.snippetGist && typeof incoming.snippetGist === "object") {
                    incoming.snippetGist = {...normalizeSnippetGistSettings(incoming.snippetGist), token: ""};
                }
                this.updateSettings(incoming as any);
            }
            if (data.homeState !== undefined && data.homeState !== null) {
                this.data[HOME_STATE_KEY] = stripVaultSecrets(data.homeState);
                this.saveDataDebounced(HOME_STATE_KEY);
            }
            if (data.documentSets !== undefined && data.documentSets !== null) {
                this.data[DOCUMENT_SETS_KEY] = data.documentSets;
                this.saveDataDebounced(DOCUMENT_SETS_KEY);
            }
            if (data.favorites !== undefined && data.favorites !== null) {
                this.data[FAV_KEY] = data.favorites;
                this.saveDataDebounced(FAV_KEY);
            }
            if (data.favGroups !== undefined && data.favGroups !== null) {
                this.data[FAV_GROUPS_KEY] = data.favGroups;
                this.saveDataDebounced(FAV_GROUPS_KEY);
            }
            if (data.pinned !== undefined && data.pinned !== null) {
                this.data[PINNED_KEY] = data.pinned;
                this.saveDataDebounced(PINNED_KEY);
            }
            if (data.quickActions !== undefined && data.quickActions !== null) {
                this.data[QUICK_ACTIONS_KEY] = data.quickActions;
                this.saveDataDebounced(QUICK_ACTIONS_KEY);
            }
            if (data.snippetGroups !== undefined && data.snippetGroups !== null) {
                this.data[SNIPPET_GROUPS_KEY] = data.snippetGroups;
                this.saveDataDebounced(SNIPPET_GROUPS_KEY);
            }
            if (this.storage || Object.prototype.hasOwnProperty.call(this, "flushPendingSaves")) {
                await this.flushPendingSaves();
            }
            this.scheduleSidebarRefresh();
            if (typeof lvActivity !== "undefined") {
                lvActivity.record({ source: "雷切", category: "note", title: "恢复全生态灾备配置与数据" });
            }
            return true;
        } catch (err) {
            logger.error("Failed to restore ecosystem backup", err);
            return false;
        }
    }

    public countSnapshotRecords(snapshot: Record<string, unknown>): number {
        if (!snapshot || typeof snapshot !== "object") return 0;
        const favCount = Array.isArray(snapshot.favorites) ? snapshot.favorites.length : 0;
        const qaCount = Array.isArray(snapshot.quickActions) ? snapshot.quickActions.length : 0;
        const dsRaw = snapshot.documentSets as {sets?: unknown[]} | unknown[] | undefined;
        const dsCount = Array.isArray(dsRaw) ? dsRaw.length : (Array.isArray(dsRaw?.sets) ? dsRaw.sets.length : 0);
        const hsRaw = snapshot.homeState as {instances?: unknown[]} | undefined;
        const homeCount = Array.isArray(hsRaw?.instances) ? hsRaw.instances.length : 0;
        return favCount + qaCount + dsCount + homeCount;
    }

    public async exportSnapshot(): Promise<Record<string, unknown>> {
        const base = await this.dumpData();
        return stripVaultSecrets({
            ...base,
            favCollapsed: this.data[FAV_COLLAPSED_KEY] ?? null,
            quickActionsDefaults: this.data[QUICK_ACTIONS_DEFAULTS_KEY] ?? null,
            snippetRecycle: this.data[SNIPPET_RECYCLE_KEY] ?? null,
        }) as Record<string, unknown>;
    }

    public async previewSnapshotDiff(incoming: Record<string, unknown>): Promise<{currentCount: number; incomingCount: number; summary: string}> {
        const current = await this.exportSnapshot();
        const curFav = Array.isArray(current.favorites) ? current.favorites.length : 0;
        const incFav = Array.isArray(incoming?.favorites) ? incoming.favorites.length : 0;
        const curQa = Array.isArray(current.quickActions) ? current.quickActions.length : 0;
        const incQa = Array.isArray(incoming?.quickActions) ? incoming.quickActions.length : 0;
        const dsLen = (v: unknown) => Array.isArray(v) ? v.length : (Array.isArray((v as any)?.sets) ? (v as any).sets.length : 0);
        const curDs = dsLen(current.documentSets);
        const incDs = dsLen(incoming?.documentSets);
        const hwLen = (v: unknown) => Array.isArray((v as any)?.instances) ? (v as any).instances.length : 0;
        const curHome = hwLen(current.homeState);
        const incHome = hwLen(incoming?.homeState);
        return {
            currentCount: curFav + curQa + curDs + curHome,
            incomingCount: incFav + incQa + incDs + incHome,
            summary: `收藏 ${curFav}→${incFav} · 快捷 ${curQa}→${incQa} · 文档集 ${curDs}→${incDs} · 组件 ${curHome}→${incHome}`,
        };
    }

    public async importSnapshotMerge(incoming: Record<string, unknown>): Promise<boolean> {
        if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return false;
        if (exceedsJsonValueNestingDepth(incoming)) return false;
        if (typeof this.ensureTier2Loaded === "function") await this.ensureTier2Loaded();
        this.vaultSuppressAutoBackup = true;
        try {
            if (incoming.favorites !== undefined && incoming.favorites !== null) {
                const cur = sanitizeFavorites(this.data[FAV_KEY], FAVORITES_MAX).items;
                const inc = sanitizeFavorites(incoming.favorites, FAVORITES_MAX).items;
                this.data[FAV_KEY] = sanitizeFavorites(mergeByKey(cur, inc, (it: any) => String(it?.key || ""), FAVORITES_MAX), FAVORITES_MAX).items;
                this.saveDataDebounced(FAV_KEY);
            }
            if (incoming.favGroups !== undefined && incoming.favGroups !== null) {
                const cur = sanitizeStringList(this.data[FAV_GROUPS_KEY], FAVORITE_GROUPS_MAX).items;
                const inc = sanitizeStringList(incoming.favGroups, FAVORITE_GROUPS_MAX).items;
                this.data[FAV_GROUPS_KEY] = sanitizeStringList(mergeByKey(cur, inc, (s) => s, FAVORITE_GROUPS_MAX), FAVORITE_GROUPS_MAX).items;
                this.saveDataDebounced(FAV_GROUPS_KEY);
            }
            if (incoming.favCollapsed !== undefined && incoming.favCollapsed !== null) {
                const cur = sanitizeStringList(this.data[FAV_COLLAPSED_KEY], FAVORITE_GROUPS_MAX).items;
                const inc = sanitizeStringList(incoming.favCollapsed, FAVORITE_GROUPS_MAX).items;
                this.data[FAV_COLLAPSED_KEY] = sanitizeStringList(mergeByKey(cur, inc, (s) => s, FAVORITE_GROUPS_MAX), FAVORITE_GROUPS_MAX).items;
                this.saveDataDebounced(FAV_COLLAPSED_KEY);
            }
            if (incoming.pinned !== undefined && incoming.pinned !== null) {
                const cur = sanitizeStringList(this.data[PINNED_KEY], PINNED_MAX).items;
                const inc = sanitizeStringList(incoming.pinned, PINNED_MAX).items;
                this.data[PINNED_KEY] = sanitizeStringList(mergeByKey(cur, inc, (s) => s, PINNED_MAX), PINNED_MAX).items;
                this.saveDataDebounced(PINNED_KEY);
            }
            if (incoming.quickActions !== undefined && incoming.quickActions !== null) {
                const cur = sanitizeQuickActions(this.data[QUICK_ACTIONS_KEY], QUICK_ACTIONS_MAX).items;
                const inc = sanitizeQuickActions(incoming.quickActions, QUICK_ACTIONS_MAX).items;
                this.data[QUICK_ACTIONS_KEY] = sanitizeQuickActions(mergeByKey(cur, inc, (it: any) => String(it?.id || ""), QUICK_ACTIONS_MAX), QUICK_ACTIONS_MAX).items;
                this.saveDataDebounced(QUICK_ACTIONS_KEY);
            }
            if (incoming.documentSets !== undefined && incoming.documentSets !== null) {
                const curState = normalizeDocumentSets(this.data[DOCUMENT_SETS_KEY]);
                const incState = normalizeDocumentSets(incoming.documentSets);
                if (curState.ok === false || incState.ok === false) {
                    logger.warn("merge skipped documentSets: compatibility gate rejected payload", {
                        current: curState.reason || "",
                        incoming: incState.reason || "",
                    });
                } else {
                    const cur = curState.sets as Array<{setId?: string}>;
                    const inc = incState.sets as Array<{setId?: string}>;
                    const merged = mergeByKey(cur, inc, (s) => String(s?.setId || ""), 24);
                    this.data[DOCUMENT_SETS_KEY] = normalizeDocumentSets({schemaVersion: 1, sets: merged});
                    this.saveDataDebounced(DOCUMENT_SETS_KEY);
                }
            }
            if (incoming.homeState !== undefined && incoming.homeState !== null) {
                this.data[HOME_STATE_KEY] = stripVaultSecrets(incoming.homeState);
                this.saveDataDebounced(HOME_STATE_KEY);
            }
            if (incoming.snippetGroups !== undefined && incoming.snippetGroups !== null) {
                const curSg = normalizeSnippetGroupStore(this.data[SNIPPET_GROUPS_KEY]);
                const incSg = normalizeSnippetGroupStore(incoming.snippetGroups);
                const mergedGroups = mergeByKey([...curSg.groups], [...incSg.groups], (g: any) => String(g?.id || ""), 64);
                const mergedAssignments = mergeByKey([...curSg.assignments], [...incSg.assignments], (a: any) => String(a?.snippetId || ""), 256);
                const mergedMeta = mergeByKey([...((curSg as any).metadata?.entries || [])], [...((incSg as any).metadata?.entries || [])], (m: any) => String(m?.snippetId || ""), 256);
                this.data[SNIPPET_GROUPS_KEY] = normalizeSnippetGroupStore({
                    version: 1,
                    groups: mergedGroups,
                    assignments: mergedAssignments,
                    view: curSg.groups.length > 0 ? curSg.view : incSg.view,
                    showUngrouped: curSg.groups.length > 0 ? curSg.showUngrouped : incSg.showUngrouped,
                    ...(mergedMeta.length > 0 ? {metadata: {version: 1, entries: mergedMeta}} : {}),
                });
                this.saveDataDebounced(SNIPPET_GROUPS_KEY);
            }
            if (incoming.snippetRecycle !== undefined && incoming.snippetRecycle !== null) {
                const curRec = normalizeRecycleStore(this.data[SNIPPET_RECYCLE_KEY]);
                const incRec = normalizeRecycleStore(incoming.snippetRecycle);
                this.data[SNIPPET_RECYCLE_KEY] = normalizeRecycleStore({
                    version: 1,
                    entries: mergeByKey([...curRec.entries], [...incRec.entries], (e: any) => String(e?.recId || ""), 50),
                });
                this.saveDataDebounced(SNIPPET_RECYCLE_KEY);
            }
            if (incoming.settings && typeof incoming.settings === "object" && !Array.isArray(incoming.settings)) {
                const sanitizedIncoming = stripVaultSecrets(incoming.settings) as Record<string, any>;
                const existingToken = this.getSettings().snippetGist?.token || "";
                if (sanitizedIncoming.snippetGist && typeof sanitizedIncoming.snippetGist === "object" && !sanitizedIncoming.snippetGist.token && existingToken) {
                    sanitizedIncoming.snippetGist = {...sanitizedIncoming.snippetGist, token: existingToken};
                } else if (sanitizedIncoming.snippetGist && typeof sanitizedIncoming.snippetGist === "object") {
                    sanitizedIncoming.snippetGist = {...normalizeSnippetGistSettings(sanitizedIncoming.snippetGist), token: ""};
                }
                this.updateSettings(sanitizedIncoming as any);
            }
            this.dataMemos?.clear?.();
            this.settingsCache = null;
            this.initFavCollapsed?.();
            if (this.storage || Object.prototype.hasOwnProperty.call(this, "flushPendingSaves")) {
                await this.flushPendingSaves();
            }
            this.scheduleSidebarRefresh?.();
            this.refreshOpenSwitchers?.();
            this.refreshFloatingBallPanels?.();
            return true;
        } catch (err) {
            logger.error("Failed to merge vault snapshot", err);
            return false;
        } finally {
            this.vaultSuppressAutoBackup = false;
        }
    }

    public createSnapshotVaultAdapter(): LvVaultPluginAdapter {
        return {
            pluginId: "siyuan-speed-switch",
            label: "小驴雷切",
            schemaVersion: 1,
            countRecords: (snapshot) => this.countSnapshotRecords(snapshot),
            exportSnapshot: () => this.exportSnapshot(),
            previewDiff: (incoming) => this.previewSnapshotDiff(incoming),
            importMerge: (incoming) => this.importSnapshotMerge(incoming),
        };
    }

    public exportConfigPack(): string {
        const pack = buildConfigPack(
            {settings: this.getSettings(), documentSets: this.data[DOCUMENT_SETS_KEY]},
            {now: Date.now()},
        );
        return JSON.stringify(pack, null, 2);
    }

    /**
     * 导入配置包：整体校验通过后才落盘（校验-提交两段式）。T-6961：支持组粒度
     * 应用（groups 缺省 = 全部可迁移组）；多 key 持久化非原子事务，写入异常如实
     * 回执已应用范围，不虚报全部成功。settings 深校验走既有 normalizeSettings；
     * documentSets 深校验走既有 normalizeDocumentSets 迁移门禁。
     */
    public importConfigPack(payload: unknown, options?: {groups?: string[]}): {ok: boolean; reason?: string; applied?: string[]; dropped?: number} {
        if (payload && typeof payload === "object" && exceedsJsonValueNestingDepth(payload)) {
            return {ok: false, reason: "invalid"};
        }
        const result = normalizeConfigPackImport(payload);
        if (!result.ok) return {ok: false, reason: result.reason};
        const requested = Array.isArray(options?.groups) && options.groups.length > 0
            ? options.groups
            : ["settings", ...(result.documentSets ? ["documentSets"] : [])];
        const selected = new Set(requested.filter((group) => group === "settings" || group === "documentSets"));
        let dsState: unknown = null;
        let dropped = 0;
        if (selected.has("documentSets") && result.documentSets) {
            const normalized = normalizeDocumentSets(result.documentSets);
            if (normalized.ok === false) {
                return {ok: false, reason: normalized.reason === "schema-version-mismatch" ? "unsupported-version" : "invalid"};
            }
            dsState = {schemaVersion: normalized.schemaVersion, sets: normalized.sets};
            dropped = (normalized.droppedEntries || 0) + (normalized.droppedSets || 0);
        }
        const applied: string[] = [];
        try {
            if (selected.has("settings")) {
                this.updateSettings(result.settings);
                applied.push("settings");
            }
            if (selected.has("documentSets") && result.documentSets) {
                this.data[DOCUMENT_SETS_KEY] = dsState;
                this.saveDataDebounced(DOCUMENT_SETS_KEY);
                applied.push("documentSets");
            }
        } catch (error) {
            logger.warn("config pack apply failed", error);
            return {ok: false, reason: "apply-failed", applied};
        }
        return dropped > 0 ? {ok: true, applied, dropped} : {ok: true, applied};
    }

    /**
     * T-6791 一键同步：直调内核 performSync（不走 globalCommand 的确认弹窗）。
     * 只读/发布模式与同步进行中的拒绝都来自内核（CheckReadonly/互斥），
     * 插件侧只区分完成与失败两种提示；大库同步放宽到 60s 超时。
     */
    private async syncNow(): Promise<void> {
        const payload = await this.fetchKernelJson("/api/sync/performSync", {}, 60000);
        if (!payload || payload.code !== 0) {
            logger.warn("sync failed", payload?.msg || "kernel unreachable");
            showMessage(this.i18n.syncNowFailed, MESSAGE_DEFAULT_MS, "error");
            return;
        }
        showMessage(this.i18n.syncNowCompleted, MESSAGE_DEFAULT_MS);
    }
}
