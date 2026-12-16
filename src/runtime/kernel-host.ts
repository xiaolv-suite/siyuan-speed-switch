import {logger} from "../logger";
import {sanitizeDocIds, normalizeSqlResult} from "../util";
import {buildRequestKey} from "../request-service";
import {isLvSyncLockError} from "../libs/lv-notice-kit";
import {annotateNotebookOptions} from "../libs/lv-encrypted-notebook";
import {isSemanticEmbeddingConfigured} from "../search-model";
import {UPDATED_CACHE_MS, NOTEBOOK_FETCH_TIMEOUT_MS, BLOCK_ID_RE} from "../constants";
import {getSiyuan} from "../types";
import {type Tab, type KernelRequestOutcome, type ISpeedSwitchHost} from "./plugin-types";

export interface KernelHostRuntime extends Omit<ISpeedSwitchHost, "isSemanticSearchAvailable" | "fetchKernelJson" | "fetchKernelJsonOutcome" | "loadNotebooks" | "loadUpdatedMap" | "loadRootNotebookMap"> {}
export class KernelHostRuntime {
    // 内核 HTTP POST 共用逻辑：端点白名单 + 5s 超时 + 非 2xx 抛错 + 失败返回 null
    private static KERNEL_ENDPOINTS = new Set([
        "/api/query/sql", "/api/tag/getTag", "/api/bookmark/getBookmark",
        "/api/filetree/getDoc", "/api/filetree/createDocWithMd", "/api/filetree/createDailyNote",
        "/api/filetree/searchDocs", "/api/search/semanticSearchBlock", "/api/search/fullTextSearchBlock",
        "/api/block/updateBlock", "/api/block/insertBlock", "/api/block/appendBlock",
        // 3.9 兼容层只把「快速卡」映射回旧 /api/riff/*；3.9 原生多块/挖空等新卡不计入。
        // 原「闪卡复习」工作台角标已随 W2 移除（de30e27d），当前 src 无调用方；恢复角标时
        // V2 激活改用 /api/flashcard/listEntities + summarizeReviewSets，Legacy 保持本端点。
        // 新增 V2 端点须同步重生成 tests/fixtures/siyuan-api-contract.json（契约门禁 1:1）。
        "/api/outline/getDocOutline", "/api/riff/getNotebookRiffDueCards",
        // v0.18 路径筛选（T-103）：只读列目录，用于搜索筛选选择路径前缀。
        // 真实宿主证据见 docs/path-filter-host-evidence.md（D-365）。
        "/api/filetree/listDocsByPath",
        // 3.9 加密本准入（WO-08）：只读笔记本清单，含 encrypted/unlocked/state。
        "/api/notebook/lsNotebooks",
        // v3.8.x 内核数据组件群（T-6321~T-6325）：全部只读端点。
        "/api/filetree/getPinnedDocs",
        "/api/inbox/getShorthands",
        "/api/block/getRecentUpdatedBlocks",
        "/api/asset/getMissingAssets",
        // T-6814 关联内容（D3）：官方反链/提及一次性查询，只读。
        "/api/ref/getBacklink2",
        "/api/storage/getRecentDocs",
        "/api/storage/getCriteria",
        // v3.8.x 数据库只读渲染（T-6330 / ADR 0058）。
        "/api/av/renderAttributeView",
        // T-6470：数据库表格两级取数——renderAttributeView 0 行时经 getAttributeView
        // 解析真实库 ID（data.av.id）重试（嵌入/镜像库块 ID ≠ 库 ID）。
        "/api/av/getAttributeView",
        // T-6791 一键同步：写端点，CheckAdminRole+CheckReadonly（只读/发布模式）
        // 由内核侧拒绝；同步进行中的互斥也由内核处理。
        "/api/sync/performSync",
        // T-6792 插入模板：manage 列清单，render 渲染为 HTML 后经 protyle.insert
        // 写入光标处；render 的 path 校验（必须在 <data>/templates/ 内）由内核负责。
        "/api/template/manage",
        "/api/template/render",
        // T-6878 跨表面对象第一批：原生片段清单只读查询（零态工作台的片段对象投影）。
        "/api/snippet/getSnippet",
        // 思源宿主加密密钥库：存储 Gist Token（不以明文落入 sw_settings）
        "/api/setting/setSecrets",
    ]);

    private static KERNEL_READ_ENDPOINTS = new Set([
        "/api/tag/getTag", "/api/bookmark/getBookmark", "/api/filetree/getDoc",
        "/api/filetree/searchDocs", "/api/search/semanticSearchBlock", "/api/search/fullTextSearchBlock",
        "/api/outline/getDocOutline", "/api/riff/getNotebookRiffDueCards",
        "/api/filetree/listDocsByPath", "/api/filetree/getPinnedDocs",
        "/api/notebook/lsNotebooks",
        "/api/inbox/getShorthands", "/api/block/getRecentUpdatedBlocks",
        "/api/asset/getMissingAssets", "/api/ref/getBacklink2",
        "/api/storage/getRecentDocs", "/api/storage/getCriteria",
        "/api/av/renderAttributeView", "/api/av/getAttributeView", "/api/snippet/getSnippet",
    ]);

    /**
     * 语义搜索能力判定（P3-3）：读取宿主 AI embedding 配置，与内核
     * isEmbeddingEnabled 镜像一致。实时读取不缓存——用户中途启用 AI 配置
     * 后无需重载插件即可生效；未配置时语义选项不出现且请求静默走 keyword。
     */
    private isSemanticSearchAvailable(): boolean {
        try {
            return isSemanticEmbeddingConfigured(getSiyuan()?.config);
        } catch (_) {
            return false;
        }
    }

    private async fetchKernelJson(
        url: string,
        body: Record<string, unknown>,
        timeoutOrOptions: number | {signal?: AbortSignal; dedupe?: boolean; latestKey?: string; timeoutMs?: number} = 5000,
        options?: {signal?: AbortSignal; dedupe?: boolean; latestKey?: string; timeoutMs?: number},
    ): Promise<any | null> {
        return await this.bridge.fetchKernelJson(url, body, timeoutOrOptions, options);
    }

    /** Shared transport bridge for extracted search UI modules. */
    public requestKernelJsonOutcome(
        url: string,
        body: Record<string, unknown>,
        options: {signal?: AbortSignal; dedupe?: boolean; latestKey?: string; timeoutMs?: number} = {},
    ): Promise<KernelRequestOutcome> {
        return this.fetchKernelJsonOutcome(url, body, options);
    }

    /** Structured result for flows that must distinguish failed from unknown writes. */
    private async fetchKernelJsonOutcome(
        url: string,
        body: Record<string, unknown>,
        timeoutOrOptions: number | {signal?: AbortSignal; dedupe?: boolean; latestKey?: string; timeoutMs?: number} = 5000,
        options?: {signal?: AbortSignal; dedupe?: boolean; latestKey?: string; timeoutMs?: number},
    ): Promise<KernelRequestOutcome> {
        // 安全守卫（纵深防御）：仅允许同源、硬编码的思源内核相对路径。
        // - 必须以 "/" 开头（相对路径 → 同源），拒绝任何绝对 URL 与外部 host；
        // - 必须命中端点白名单，杜绝把请求指向任意地址（SSRF）。
        if (typeof url !== "string" || !url.startsWith("/") || url.startsWith("//") || !KernelHostRuntime.KERNEL_ENDPOINTS.has(url)) {
            logger.warn("blocked non-whitelisted kernel endpoint", url);
            return {ok: false, error: {kind: "blocked"}, attempts: 0, outcome: "failed"};
        }
        // Callers in extracted UI modules pass the cancellation options as the
        // third argument, while older host-side callers pass a numeric timeout
        // followed by options.  Treating the object as `setTimeout`'s delay
        // coerces it to zero and aborts every request immediately (the preview
        // pane then only shows the incomplete-load state).  Normalize both
        // forms at the boundary so one host contract serves both paths.
        const timeoutMs = typeof timeoutOrOptions === "number" ? timeoutOrOptions
            : Number.isFinite(timeoutOrOptions.timeoutMs) ? Math.max(1, Math.min(120000, Math.trunc(timeoutOrOptions.timeoutMs!))) : 5000;
        const requestOptions = typeof timeoutOrOptions === "number" ? options : timeoutOrOptions;
        const externalSignal = requestOptions?.signal;
        const latestKey = typeof requestOptions?.latestKey === "string" ? requestOptions.latestKey : "";
        const key = buildRequestKey(url, body);
        const sqlRead = url === "/api/query/sql" && /^\s*SELECT\b/i.test(String(body?.stmt || ""));
        const retrySafe = KernelHostRuntime.KERNEL_READ_ENDPOINTS.has(url) || sqlRead;
        const result = await this.requestService.request({
            key,
            dedupe: retrySafe || requestOptions?.dedupe === true,
            latestKey,
            signal: externalSignal,
            timeoutMs,
            maxRetries: retrySafe ? 1 : 0,
            execute: async (signal: AbortSignal | undefined) => {
            // 每个端点的 fetch 都使用字面量 URL（安全扫描要求：不存在变量 URL 请求）
            const init = {
                method: "POST" as const,
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify(body),
                ...(signal ? {signal} : {}),
            };
            for (let syncTry = 0; syncTry <= 2; syncTry += 1) {
                let response: Response;
                switch (url) {
                    case "/api/query/sql":
                        response = await fetch("/api/query/sql", init);
                        break;
                    case "/api/tag/getTag":
                        response = await fetch("/api/tag/getTag", init);
                        break;
                    case "/api/bookmark/getBookmark":
                        response = await fetch("/api/bookmark/getBookmark", init);
                        break;
                    case "/api/filetree/getDoc":
                        response = await fetch("/api/filetree/getDoc", init);
                        break;
                    case "/api/filetree/searchDocs":
                        response = await fetch("/api/filetree/searchDocs", init);
                        break;
                    case "/api/search/semanticSearchBlock":
                        response = await fetch("/api/search/semanticSearchBlock", init);
                        break;
                    case "/api/search/fullTextSearchBlock":
                        response = await fetch("/api/search/fullTextSearchBlock", init);
                        break;
                    case "/api/filetree/createDocWithMd":
                        response = await fetch("/api/filetree/createDocWithMd", init);
                        break;
                    case "/api/filetree/createDailyNote":
                        response = await fetch("/api/filetree/createDailyNote", init);
                        break;
                    case "/api/block/updateBlock":
                        response = await fetch("/api/block/updateBlock", init);
                        break;
                    case "/api/block/insertBlock":
                        response = await fetch("/api/block/insertBlock", init);
                        break;
                    case "/api/block/appendBlock":
                        response = await fetch("/api/block/appendBlock", init);
                        break;
                    case "/api/outline/getDocOutline":
                        response = await fetch("/api/outline/getDocOutline", init);
                        break;
                    case "/api/riff/getNotebookRiffDueCards":
                        response = await fetch("/api/riff/getNotebookRiffDueCards", init);
                        break;
                    case "/api/filetree/listDocsByPath":
                        response = await fetch("/api/filetree/listDocsByPath", init);
                        break;
                    case "/api/notebook/lsNotebooks":
                        response = await fetch("/api/notebook/lsNotebooks", init);
                        break;
                    case "/api/filetree/getPinnedDocs":
                        response = await fetch("/api/filetree/getPinnedDocs", init);
                        break;
                    case "/api/inbox/getShorthands":
                        response = await fetch("/api/inbox/getShorthands", init);
                        break;
                    case "/api/block/getRecentUpdatedBlocks":
                        response = await fetch("/api/block/getRecentUpdatedBlocks", init);
                        break;
                    case "/api/asset/getMissingAssets":
                        response = await fetch("/api/asset/getMissingAssets", init);
                        break;
                    case "/api/ref/getBacklink2":
                        response = await fetch("/api/ref/getBacklink2", init);
                        break;
                    case "/api/storage/getRecentDocs":
                        response = await fetch("/api/storage/getRecentDocs", init);
                        break;
                    case "/api/storage/getCriteria":
                        response = await fetch("/api/storage/getCriteria", init);
                        break;
                    case "/api/av/renderAttributeView":
                        response = await fetch("/api/av/renderAttributeView", init);
                        break;
                    case "/api/av/getAttributeView":
                        response = await fetch("/api/av/getAttributeView", init);
                        break;
                    case "/api/sync/performSync":
                        response = await fetch("/api/sync/performSync", init);
                        break;
                    case "/api/template/manage":
                        response = await fetch("/api/template/manage", init);
                        break;
                    case "/api/template/render":
                        response = await fetch("/api/template/render", init);
                        break;
                    case "/api/snippet/getSnippet":
                        response = await fetch("/api/snippet/getSnippet", init);
                        break;
                    case "/api/setting/setSecrets":
                        response = await fetch("/api/setting/setSecrets", init);
                        break;
                    default:
                        logger.warn("blocked non-whitelisted kernel endpoint", url);
                        return null;
                }
                if (!response.ok) throw Object.assign(new Error("http_error"), {status: response.status});
                const json = await response.json();
                if (json && typeof json === "object" && (json as {code?: unknown}).code === -1 && isLvSyncLockError(json) && syncTry < 2) {
                    const delayMs = 150 * 2 ** syncTry;
                    await new Promise<void>((resolve, reject) => {
                        const timer = setTimeout(() => {
                            signal?.removeEventListener("abort", onAbort);
                            resolve();
                        }, delayMs);
                        const onAbort = () => {
                            clearTimeout(timer);
                            reject(Object.assign(new Error("aborted"), {name: "AbortError"}));
                        };
                        if (signal?.aborted) onAbort();
                        else signal?.addEventListener("abort", onAbort, {once: true});
                    });
                    continue;
                }
                return json;
            }
            return null;
            },
        });
        if (!result.ok) {
            logger.warn("kernel request fail", url, result.error.kind, result.error.status || "");
            const uncertainWrite = !retrySafe && result.attempts > 0
                && ["aborted", "timeout", "network", "server", "invalid_response", "failed"].includes(result.error.kind);
            return {...result, outcome: uncertainWrite ? "unknown" : "failed"};
        }
        return {...result, outcome: "success"};
    }

    // 拉取已打开的笔记本列表（id + name），用于默认日记笔记本下拉
    private notebooksInFlight: Promise<{notebooks: Array<{id: string, name: string}>, failed: boolean}> | null = null;
    private lastGoodNotebooks: Array<{id: string, name: string}> = [];

    /** EN-wire（EN-04）：最近一次 lsNotebooks 的加密态三字段（id → 加密/已解锁/四态）。 */
    private notebookAccessById = new Map<string, {encrypted?: boolean, unlocked?: boolean, state?: string}>();

    // T-7185：失败可区分的笔记本加载——failed=true 时调用方展示失败回执/重试，
    // 不再与「真空笔记本」同形；合并并发调用，避免弹窗打开期重复请求内核。
    async loadNotebooksDetailed(): Promise<{notebooks: Array<{id: string, name: string}>, failed: boolean}> {
        if (this.notebooksInFlight) return this.notebooksInFlight;
        const run = (async () => {
    // 内核无响应时超时中断请求，避免设置页下拉一直停在加载中
        const controller = typeof AbortController === "function" ? new AbortController() : null;
        let timer: number | null = null;
        const timeoutPromise = new Promise<Response>((_, reject) => {
            timer = window.setTimeout(() => {
                controller?.abort();
                reject(new Error("timeout"));
            }, NOTEBOOK_FETCH_TIMEOUT_MS);
        });
        try {
            const request = fetch("/api/notebook/lsNotebooks", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: "{}",
                ...(controller ? {signal: controller.signal} : {}),
            });
            const response = await Promise.race([request, timeoutPromise]);
            if (!response.ok) {
                throw new Error(`lsNotebooks HTTP ${response.status}`);
            }
            const json = await response.json();
            // M-14/SPEED-01：HTTP 200 但业务 code!==0（token 失效/只读/权限/内核忙）或数据结构
            // 畸形都不得当成「空笔记本列表成功」；保留上次成功结果与加密态留档供后续调用/重试。
            const rawNotebooks = json && typeof json === "object" && json.code === 0 && Array.isArray(json.data?.notebooks)
                ? json.data.notebooks
                : null;
            if (!rawNotebooks) {
                logger.warn("load notebooks business fail", json && typeof json === "object" ? json.code : "malformed");
                return {notebooks: this.lastGoodNotebooks || [], failed: true};
            }
            // EN-wire（EN-04）：加密态三字段单独留档（不改 T-7185 的 id/name 返回契约），
            // 供默认日记本下拉用共享 annotateNotebookOptions 标灰加密本。
            const notebooks = rawNotebooks as Array<{id: string, name: string, closed?: number, encrypted?: boolean, unlocked?: boolean, state?: string}>;
            const access = new Map<string, {encrypted?: boolean, unlocked?: boolean, state?: string}>();
            for (const nb of notebooks) {
                if (!nb?.id || nb.closed) continue;
                access.set(nb.id, {encrypted: nb.encrypted === true, unlocked: nb.unlocked === true, state: typeof nb.state === "string" ? nb.state : undefined});
            }
            this.notebookAccessById = access;
            const result = notebooks
                .filter((nb) => nb && nb.id && !nb.closed)
                .map((nb) => ({id: nb.id, name: nb.name}));
            this.lastGoodNotebooks = result;
            return {notebooks: result, failed: false};
        } catch (e) {
            logger.warn("load notebooks fail", e);
            return {notebooks: this.lastGoodNotebooks || [], failed: true};
        } finally {
            window.clearTimeout(timer);
        }
        })();
        this.notebooksInFlight = run;
        try {
            return await run;
        } finally {
            if (this.notebooksInFlight === run) this.notebooksInFlight = null;
        }
    }

    private async loadNotebooks(): Promise<Array<{id: string, name: string}>> {
        return (await this.loadNotebooksDetailed()).notebooks;
    }

    /**
     * EN-wire（EN-04）：把已加载的笔记本清单与留档的加密态合起来交给共享
     * `annotateNotebookOptions`，加密本（含已解锁/四态）直接 `disabled` + 中文原因。
     * 取不到加密态时按普通本处理（fail-open，不误伤 3.8 与旧内核）。
     */
    annotateNotebooksForSelect(notebooks: Array<{id: string, name: string}>, action: string): Array<{value: string, label: string, disabled: boolean, disabledReason: string}> {
        return annotateNotebookOptions(
            (Array.isArray(notebooks) ? notebooks : []).map((nb) => ({...nb, ...(this.notebookAccessById.get(nb.id) ?? {})})),
            {action},
        ).map((nb) => ({value: nb.value, label: nb.label, disabled: nb.disabled, disabledReason: nb.disabledReason}));
    }

    // 查询当前打开文档的更新时间（用于「最近编辑」排序），返回 rootID → updated 映射
    private async loadUpdatedMap(tabs: Tab[]): Promise<{[rootId: string]: string}> {
        // 白名单净化：仅保留标准文档 ID（时间戳-7位）并去重，非法值不进入 SQL（防注入/阻断结构破坏）
        const ids = sanitizeDocIds(tabs.map((tab) => this.rootIdOf(tab)));
        if (ids.length === 0) {
            return {};
        }
        // 打开的文档集合没变且缓存未过期时直接复用（返回副本防外部误改）
        const key = [...ids].sort().join(",");
        if (this.updatedMapCache && this.updatedMapCache.key === key
            && Date.now() - this.updatedMapCache.ts < UPDATED_CACHE_MS) {
            return {...this.updatedMapCache.map};
        }
        try {
            // T-6478：改走统一分发（同源白名单 + 5s 超时 + 失败归一），并显式给出外层 LIMIT。
            // 缺外层 LIMIT 时内核按 search.limit（默认 64、下限 32）截断，打开页签多于该数
            // 会静默缺更新时间、令「最近编辑」排序错乱；ids 已由 sanitizeDocIds 去重净化。
            const json = await this.fetchKernelJson("/api/query/sql", {
                stmt: `SELECT root_id, updated, created FROM blocks WHERE type='d' AND root_id IN ('${ids.join("','")}') LIMIT ${ids.length}`,
            });
            if (!json) {
                // 失败不写缓存：下一次重渲染再取，避免把空映射固化 UPDATED_CACHE_MS。
                return {};
            }
            const map: {[rootId: string]: string} = {};
            normalizeSqlResult(json).rows.forEach((row: any) => {
                map[row.root_id] = row.updated;
                // created 顺带回填缓存（YYYYMMDDHHmmss），供按创建月份分组使用
                if (typeof row.created === "string" && row.created) {
                    this.createdByIdCache[row.root_id] = row.created;
                }
            });
            this.updatedMapCache = {key, ts: Date.now(), map};
            return map;
        } catch (e) {
            logger.warn("query updated fail", e);
            return {};
        }
    }

    // T-6475：按 rootId 批量恢复真实笔记本 ID（blocks.box），有界 32 个/请求；
    // 非法 ID 过滤，响应字段校验后落缓存。
    private async loadRootNotebookMap(rootIds: string[]) {
        const valid = rootIds.filter((id) => BLOCK_ID_RE.test(id)).slice(0, 32);
        if (valid.length === 0) return;
        const list = valid.map((id) => `'${id}'`).join(",");
        const json = await this.fetchKernelJson("/api/query/sql", {
            stmt: `SELECT id, box FROM blocks WHERE type='d' AND id IN (${list}) LIMIT 64`,
        });
        const rows = Array.isArray(json?.data) ? json.data : [];
        rows.forEach((row: {id?: unknown; box?: unknown}) => {
            const id = typeof row?.id === "string" ? row.id : "";
            const box = typeof row?.box === "string" ? row.box : "";
            if (id && BLOCK_ID_RE.test(id)) this.rootNotebookCache[id] = BLOCK_ID_RE.test(box) ? box : "";
        });
    }
}
