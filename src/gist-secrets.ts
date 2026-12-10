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

let gistSecretWriteQueue: Promise<unknown> = Promise.resolve();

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
    } = {},
): Promise<{ok: boolean; readOnlyFallback?: boolean; reason?: string}> {
    const trimmed = value === "" ? "" : normalizeGistSecretValue(value);
    if (value !== "" && !trimmed) {
        return {ok: false, reason: "invalid_token"};
    }

    const w = options.hostWindow ?? (typeof window !== "undefined" ? (window as any) : (typeof globalThis !== "undefined" ? (globalThis as any).window : null));
    const isReadOnly =
        w?.siyuan?.isReadOnly === true ||
        w?.isReadOnly === true ||
        w?.isAdmin === false;
    if (isReadOnly) {
        return {ok: false, readOnlyFallback: true, reason: "readonly_or_non_admin"};
    }

    const task: Promise<{ok: boolean; readOnlyFallback?: boolean; reason?: string}> = gistSecretWriteQueue
        .catch((): void => undefined)
        .then(async (): Promise<{ok: boolean; readOnlyFallback?: boolean; reason?: string}> => {
        try {
            const existingItems: SecretItemEntry[] = Array.isArray(w?.siyuan?.config?.secrets?.items)
                ? w.siyuan.config.secrets.items
                    .filter(Boolean)
                    .map((it: any) => ({
                        name: String(it.name || it.key || ""),
                        value: String(it.value ?? ""),
                        allowedHosts: it.allowedHosts ?? null,
                    }))
                    .filter((it: SecretItemEntry) => it.name.length > 0)
                : [];

            const idx = existingItems.findIndex((it) => it.name === GIST_SECRET_SLOT);
            const nextItems = existingItems.slice();
            if (!trimmed) {
                if (idx >= 0) nextItems.splice(idx, 1);
            } else {
                const nextEntry: SecretItemEntry = {
                    name: GIST_SECRET_SLOT,
                    value: trimmed,
                    allowedHosts: idx >= 0 ? existingItems[idx]?.allowedHosts ?? null : null,
                };
                if (idx >= 0) nextItems[idx] = nextEntry;
                else nextItems.push(nextEntry);
            }

            let res: any = null;
            if (typeof options.postKernel === "function") {
                res = await options.postKernel("/api/setting/setSecrets", {items: nextItems});
                if (!res || (typeof res.code === "number" && res.code !== 0)) {
                    return {ok: false, reason: String(res?.msg || (res ? `code_${res.code}` : "kernel_unavailable"))};
                }
            } else {
                const fetchFn = options.fetchImpl ?? (typeof fetch === "function" ? fetch : null);
                if (!fetchFn) {
                    return {ok: false, readOnlyFallback: true, reason: "fetch_unavailable"};
                }
                const resp = await fetchFn("/api/setting/setSecrets", {
                    method: "POST",
                    headers: {"Content-Type": "application/json"},
                    body: JSON.stringify({items: nextItems}),
                });
                if (resp.status === 401 || resp.status === 403) {
                    return {ok: false, readOnlyFallback: true, reason: `http_${resp.status}`};
                }
                if (!resp.ok) {
                    return {ok: false, reason: `http_${resp.status}`};
                }
                res = await resp.json().catch((): null => null);
                if (res && typeof res.code === "number" && res.code !== 0) {
                    return {ok: false, reason: String(res.msg || `code_${res.code}`)};
                }
            }

            if (w?.siyuan?.config) {
                if (!w.siyuan.config.secrets) w.siyuan.config.secrets = {items: []};
                w.siyuan.config.secrets.items = Array.isArray(res?.data?.items) ? res.data.items : nextItems;
            }
            return {ok: true};
        } catch (err: any) {
            return {ok: false, reason: String(err?.message || "setSecrets_error")};
        }
    });

    gistSecretWriteQueue = task;
    return task;
}
