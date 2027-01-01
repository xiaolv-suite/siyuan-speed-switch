import {installLvSecretHost} from "./libs/lv-secret-host";

export const GIST_SECRET_SLOT = "lv_raikiri_gist_token";

const GIST_TOKEN_MAX = 512;

export interface GistSecretPluginHost {
    getSecret?: (name: string) => unknown;
}

export interface SecretItemEntry {
    name: string;
    value: string;
    allowedHosts?: string[] | null;
}

export function normalizeGistSecretValue(value: unknown): string {
    const candidate = typeof value === "string" ? value.trim() : "";
    if (!candidate || candidate.length > GIST_TOKEN_MAX || /\s|[\u0000-\u001f\u007f]/.test(candidate)) {
        return "";
    }
    return candidate;
}

export function readGistSecretFromHost(
    plugin?: GistSecretPluginHost | null,
    hostWindow?: any,
): string {
    if (plugin && typeof plugin.getSecret === "function") {
        try {
            const direct = normalizeGistSecretValue(plugin.getSecret(GIST_SECRET_SLOT));
            if (direct) return direct;
        } catch {
            // ignore and fall back to window.siyuan.config.secrets
        }
    }
    try {
        const w = hostWindow ?? (typeof window !== "undefined" ? (window as any) : (typeof globalThis !== "undefined" ? (globalThis as any).window : null));
        const items = w?.siyuan?.config?.secrets?.items;
        if (Array.isArray(items)) {
            const hit = items.find((it: any) => it && (it.name === GIST_SECRET_SLOT || it.key === GIST_SECRET_SLOT));
            if (hit) {
                const val = normalizeGistSecretValue(hit.value);
                if (val) return val;
            }
        }
    } catch {
        // ignore
    }
    return "";
}

export async function saveGistSecretToHost(
    value: string,
    options: {
        postKernel?: (endpoint: string, payload: Record<string, unknown>) => Promise<any>;
        fetchImpl?: typeof fetch;
        hostWindow?: any;
        timeoutMs?: number;
        allowedHosts?: string[];
    } = {},
): Promise<{ok: boolean; readOnlyFallback?: boolean; reason?: string}> {
    const trimmed = value === "" ? "" : normalizeGistSecretValue(value);
    if (value !== "" && !trimmed) {
        return {ok: false, reason: "invalid_token"};
    }

    const globalWin = typeof window !== "undefined" ? (window as any) : (typeof globalThis !== "undefined" ? (globalThis as any).window : null);
    const w = options.hostWindow ?? globalWin;
    const isReadOnly =
        w?.siyuan?.isReadOnly === true ||
        w?.isReadOnly === true ||
        w?.isAdmin === false;
    if (isReadOnly) {
        return {ok: false, readOnlyFallback: true, reason: "readonly_or_non_admin"};
    }

    let lastApiReason = "";
    let lastVerifiedItems: SecretItemEntry[] | null = null;
    let fetchAdapter: typeof fetch | null = null;
    if (typeof options.postKernel === "function") {
        const postKernel = options.postKernel;
        fetchAdapter = (async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = typeof input === "string" ? input : String(input);
            let payload: Record<string, unknown> = {};
            try {
                payload = init?.body ? JSON.parse(String(init.body)) : {};
            } catch {
                payload = {};
            }
            const res = await postKernel(url, payload);
            if (!res) {
                lastApiReason = "kernel_unavailable";
                return {
                    ok: false,
                    status: 503,
                    json: async () => ({code: -1, msg: "kernel_unavailable"}),
                } as Response;
            }
            if (typeof res.code === "number" && res.code !== 0) {
                lastApiReason = String(res.msg || `code_${res.code}`);
                return {
                    ok: true,
                    status: res.code === 401 || res.code === 403 ? res.code : 200,
                    json: async () => res,
                } as Response;
            }
            if (Array.isArray(res?.data?.items)) lastVerifiedItems = res.data.items;
            else if (Array.isArray(res?.data?.conf?.secrets?.items)) lastVerifiedItems = res.data.conf.secrets.items;
            return {
                ok: true,
                status: 200,
                json: async () => res,
            } as Response;
        }) as typeof fetch;
    } else {
        const rawFetch = options.fetchImpl ?? (typeof fetch === "function" ? fetch : null);
        if (!rawFetch) {
            return {ok: false, readOnlyFallback: true, reason: "fetch_unavailable"};
        }
        fetchAdapter = (async (input: RequestInfo | URL, init?: RequestInit) => {
            const resp = await rawFetch(input, init);
            if (resp.ok) {
                try {
                    const cloned = typeof resp.clone === "function" ? resp.clone() : resp;
                    const json: any = await cloned.json();
                    if (json && typeof json.code === "number" && json.code !== 0) {
                        lastApiReason = String(json.msg || `code_${json.code}`);
                    } else if (Array.isArray(json?.data?.items)) {
                        lastVerifiedItems = json.data.items;
                    } else if (Array.isArray(json?.data?.conf?.secrets?.items)) {
                        lastVerifiedItems = json.data.conf.secrets.items;
                    }
                } catch {
                    // 交由 lv-secret-host fail-closed 处理
                }
            }
            return resp;
        }) as typeof fetch;
    }

    // 统一委托 lv-secret-host：Web Locks / 同窗队列 + 锁内 /api/system/getConf 新鲜回读 + 槽位合并 + 写后核验。
    const session = installLvSecretHost({
        owner: "siyuan-speed-switch",
        allowedSlots: [GIST_SECRET_SLOT],
    });
    try {
        const result = await session.saveSlots(
            {[GIST_SECRET_SLOT]: trimmed},
            {
                fetch: fetchAdapter,
                readOnly: false,
                applyLocalCache: Boolean(globalWin && w === globalWin),
                source: "siyuan-speed-switch",
                purpose: "raikiri-gist-token",
                ...(Number.isFinite(options.timeoutMs) && (options.timeoutMs ?? 0) > 0 ? {timeoutMs: options.timeoutMs} : {}),
                ...(options.allowedHosts !== undefined ? {allowedHosts: options.allowedHosts} : {}),
            },
        );
        if (!result.ok) {
            return {
                ok: false,
                ...(result.readOnlyFallback ? {readOnlyFallback: true} : {}),
                reason: lastApiReason || result.reason || "setSecrets_error",
            };
        }
        if (lastVerifiedItems && w?.siyuan?.config) {
            if (!w.siyuan.config.secrets) w.siyuan.config.secrets = {items: []};
            w.siyuan.config.secrets.items = lastVerifiedItems.map((it) => ({...it}));
        }
        return {ok: true};
    } catch (err: any) {
        return {ok: false, reason: String(err?.message || "setSecrets_error")};
    } finally {
        session.dispose();
    }
}
