/** Raw kernel IO: a successful Plugin.loadData/saveData promise is not disk evidence. */
export type JsonRead<T = unknown> = {kind: "present"; value: T} | {kind: "missing"};
export class JsonFileError extends Error {
    public outcome: "not-sent" | "unknown";
    constructor(message: string, outcome: "not-sent" | "unknown" = "not-sent") {
        super(message);
        this.outcome = outcome;
    }
}
function isDurableSyncLock(err: unknown): boolean {
    if (!err) return false;
    const text = typeof err === "string"
        ? err
        : `${String((err as {msg?: unknown})?.msg || "")} ${String((err as {message?: unknown})?.message || "")}`;
    return /正在应用同步改动|同步过程中|同步中止|正在同步|database is locked|resource locked|file is locked|busy/i.test(text);
}

async function withDurableSyncRetry<T>(operation: () => Promise<T>, maxRetries = 2, baseDelayMs = 100): Promise<T> {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        try {
            return await operation();
        } catch (err) {
            lastErr = err;
            if (attempt < maxRetries && isDurableSyncLock(err)) {
                await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
                continue;
            }
            throw err;
        }
    }
    throw lastErr;
}

export function createDurableJsonIO(request: typeof fetch = fetch, retryBaseDelayMs = 100) {
    const validate = (path: string) => {
        if (!/^\/data\/storage\/petal\/(siyuan-speed-switch|siyuan-checkin)\/[A-Za-z0-9._/-]+$/.test(path) || path.includes("..")) throw new JsonFileError("invalid-private-path");
    };
    const readOnce = async <T = unknown>(path: string): Promise<JsonRead<T>> => {
        validate(path);
        let response: Response;
        try { response = await request("/api/file/getFile", {method: "POST", cache: "no-store", headers: {"Content-Type": "application/json"}, body: JSON.stringify({path})}); }
        catch (err) {
            if (isDurableSyncLock(err)) throw Object.assign(new JsonFileError("file-read-unavailable"), {syncLock: true, msg: (err as Error)?.message});
            throw new JsonFileError("file-read-unavailable");
        }
        if (response.status === 404) return {kind: "missing"};
        if (!response.ok) throw new JsonFileError("file-read-http-" + response.status);
        let value: T;
        try { value = JSON.parse(await response.text()) as T; } catch { throw new JsonFileError("file-json-invalid"); }
        if (value && typeof value === "object" && typeof (value as any).code === "number" && (value as any).code !== 0) {
            if ((value as any).code === -1 && isDurableSyncLock(value)) {
                throw Object.assign(new JsonFileError("file-read-kernel-error"), {syncLock: true, msg: String((value as any).msg || "")});
            }
            throw new JsonFileError("file-read-kernel-error");
        }
        return {kind: "present", value};
    };
    const read = <T = unknown>(path: string): Promise<JsonRead<T>> => withDurableSyncRetry(() => readOnce<T>(path), 2, retryBaseDelayMs);
    const write = async (path: string, value: unknown): Promise<void> => {
        validate(path);
        const text = JSON.stringify(value);
        if (typeof text !== "string") throw new JsonFileError("file-value-invalid");
        try {
            await withDurableSyncRetry(async () => {
                const form = new FormData();
                form.append("path", path); form.append("isDir", "false");
                form.append("file", new Blob([text], {type: "application/json"}), path.split("/").pop()!);
                const response = await request("/api/file/putFile", {method: "POST", body: form});
                if (!response.ok) throw new Error("file-write-rejected");
                const putJson = await response.json() as {code?: number; msg?: string};
                if (putJson?.code !== 0) {
                    if (putJson?.code === -1 && isDurableSyncLock(putJson)) {
                        throw Object.assign(new Error("file-write-sync-lock"), {syncLock: true, msg: String(putJson.msg || "")});
                    }
                    throw new Error("file-write-rejected");
                }
            }, 2, retryBaseDelayMs);
            const disk = await read(path);
            if (disk.kind !== "present" || JSON.stringify(disk.value) !== text) throw new Error("file-readback-mismatch");
        } catch { throw new JsonFileError("file-write-not-confirmed", "unknown"); }
    };
    return {read, write};
}
