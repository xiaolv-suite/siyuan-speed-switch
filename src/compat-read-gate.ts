"use strict";

import {
    parseLvBoundaryJson,
    type LvBoundaryFailureCode,
    type LvBoundaryKind,
    type LvBoundaryParseResult,
    type LvBoundaryQuarantine,
    type LvSchema,
} from "./libs/core/lv-boundary-schema";

export interface CompatGateOptions {
    boundary?: LvBoundaryKind;
    source?: string;
    quarantine?: LvBoundaryQuarantine;
}

const obj = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
const msgOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function rawOf(v: unknown): string {
    if (typeof v === "string") return v;
    try {
        const s = JSON.stringify(v);
        return typeof s === "string" ? s : String(v);
    } catch {
        try { return String(v); } catch { return "[unserializable]"; }
    }
}

function fail(b: LvBoundaryKind, s: string, raw: string, code: LvBoundaryFailureCode, msg: string, reason: string, issues: any[], q?: LvBoundaryQuarantine): any {
    let quarantined = false, quarantinePath = "", quarantineError = "";
    if (typeof q === "function") {
        try {
            const r = q({boundary: b, source: s, raw, code, reason: msg, issues});
            quarantined = true;
            if (typeof r === "string") quarantinePath = r;
        } catch (e) { quarantineError = msgOf(e); }
    }
    return {ok: false, code, value: null, issues, error: msg, quarantined, quarantinePath, quarantineError, reason, originalRaw: raw, legacyShape: false, migrated: false};
}

function gate(raw: string, original: string, schema: LvSchema, compat: readonly number[], migrate: any, b: LvBoundaryKind, s: string, q?: LvBoundaryQuarantine): LvBoundaryParseResult<any> {
    return parseLvBoundaryJson(raw, {
        boundary: b, schema, source: s, expectedSchemaVersion: 1, compatVersions: compat, migrate,
        quarantine: typeof q === "function" ? (i) => q({...i, raw: original}) : undefined,
    });
}

// 1) floating-ball settings
export const FLOATING_BALL_SETTINGS_COMPAT_VERSIONS: readonly number[] = Object.freeze([0]);

const FB_SCHEMA: LvSchema = {
    type: "object",
    required: ["schemaVersion"],
    properties: {
        schemaVersion: {type: "literal", value: 1},
        quickActions: {type: "array"},
        floatingBall: {type: "object", properties: {schemaVersion: {type: "literal", value: 1}}, additionalProperties: true},
    },
    additionalProperties: true,
};

export function migrateFloatingBallSettingsV0ToV1(fromVersion: number, value: unknown): Record<string, unknown> {
    if (fromVersion !== 0) throw new Error(`unsupported floating-ball settings migration source version: ${fromVersion}`);
    if (!obj(value)) throw new Error("floating-ball settings migration requires an object");
    const next: Record<string, any> = {...value, schemaVersion: 1};
    if (obj(next.floatingBall)) {
        const ball = {...next.floatingBall};
        if (ball.schemaVersion === undefined || ball.schemaVersion === 0) ball.schemaVersion = 1;
        next.floatingBall = ball;
    }
    return next;
}

function fbReason(r: LvBoundaryParseResult<unknown>): string {
    if (r.code === "empty" || r.code === "invalid-json") return "invalid-json";
    const p = r.issues[0]?.path || "$";
    if (r.code === "schema-version-mismatch") return p === "$" ? "invalid-shape" : "invalid-schema";
    if (r.code === "schema-mismatch") {
        if (p.startsWith("$.quickActions")) return "invalid-actions";
        if (p === "$.floatingBall") return "invalid-floating-ball";
    }
    return "invalid-schema";
}

export function parseFloatingBallSettingsCompat(input: unknown, o: CompatGateOptions = {}): any {
    const b = o.boundary ?? "import-file", s = o.source ?? "floating-ball-settings", raw = rawOf(input);
    let parsed: any = input;
    if (typeof input === "string") {
        if (!input.trim()) return fail(b, s, raw, "invalid-json", "JSON parse failed: empty input", "invalid-json", [{path: "$", message: "invalid JSON"}], o.quarantine);
        try { parsed = JSON.parse(input); } catch {
            const r = gate(input, raw, FB_SCHEMA, FLOATING_BALL_SETTINGS_COMPAT_VERSIONS, migrateFloatingBallSettingsV0ToV1, b, s, o.quarantine);
            return {...r, reason: fbReason(r), originalRaw: raw, legacyShape: false, migrated: false};
        }
    } else {
        try { JSON.stringify(input); } catch (e) {
            const m = `value is not JSON-serializable: ${msgOf(e)}`;
            return fail(b, s, raw, "invalid-json", m, "invalid-shape", [{path: "$", message: m}], o.quarantine);
        }
    }
    let legacy = false, top = false, nested = false, norm: any = parsed;
    if (Array.isArray(parsed)) {
        legacy = top = true;
        norm = {schemaVersion: 0, quickActions: parsed};
    } else if (obj(parsed)) {
        const hasTop = has(parsed, "schemaVersion") && parsed.schemaVersion !== undefined;
        top = !hasTop || parsed.schemaVersion === 0;
        const next: any = {...parsed};
        if (!hasTop) next.schemaVersion = 0;
        if (has(parsed, "floatingBall")) {
            const ball = parsed.floatingBall;
            if (obj(ball)) {
                const copy: any = {...ball};
                if (!has(copy, "schemaVersion") || copy.schemaVersion === undefined || copy.schemaVersion === 0) {
                    copy.schemaVersion = 1;
                    nested = true;
                }
                next.floatingBall = copy;
            } else if (ball === undefined) next.floatingBall = null;
        }
        if (has(parsed, "quickActions") && parsed.quickActions === undefined) next.quickActions = null;
        norm = next;
    }
    let text: string;
    try {
        const t = JSON.stringify(norm);
        text = typeof t === "string" ? t : "null";
    } catch (e) {
        const m = `failed to serialize normalized payload: ${msgOf(e)}`;
        return fail(b, s, raw, "invalid-json", m, "invalid-shape", [{path: "$", message: m}], o.quarantine);
    }
    const r = gate(text, raw, FB_SCHEMA, FLOATING_BALL_SETTINGS_COMPAT_VERSIONS, migrateFloatingBallSettingsV0ToV1, b, s, o.quarantine);
    if (!r.ok) return {...r, reason: fbReason(r), originalRaw: raw, legacyShape: legacy, migrated: false};
    const migrated = top || nested;
    return {...r, reason: legacy ? "legacy-quick-actions" : migrated ? "migrated" : "imported", originalRaw: raw, legacyShape: legacy, migrated};
}

// 2) document sets
export const DOCUMENT_SETS_COMPAT_VERSIONS: readonly number[] = Object.freeze([0]);

const DS_SCHEMA: LvSchema = {
    type: "object",
    required: ["schemaVersion", "sets"],
    properties: {schemaVersion: {type: "literal", value: 1}, sets: {type: "array", items: {type: "unknown"}}},
    additionalProperties: true,
};

export function migrateDocumentSetsV0ToV1(fromVersion: number, value: unknown): Record<string, unknown> {
    if (fromVersion !== 0) throw new Error(`unsupported document sets migration source version: ${fromVersion}`);
    if (!obj(value)) throw new Error("document sets migration requires an object");
    return {...value, schemaVersion: 1, sets: Array.isArray(value.sets) ? value.sets : []};
}

const emptySets = (raw: string): any => ({
    ok: true, code: "ok", value: {schemaVersion: 1, sets: []}, issues: [], error: "", quarantined: false,
    quarantinePath: "", quarantineError: "", reason: "ok", originalRaw: raw, legacyShape: true, migrated: true,
});

export function parseDocumentSetsCompat(input: unknown, o: CompatGateOptions = {}): any {
    const b = o.boundary ?? "storage-load", s = o.source ?? "sw_document_sets";
    let raw = rawOf(input), parsed: any = input;
    if (typeof input === "string") {
        if (!input.trim()) return emptySets(raw);
        try { parsed = JSON.parse(input); } catch {
            const r = gate(input, raw, DS_SCHEMA, DOCUMENT_SETS_COMPAT_VERSIONS, migrateDocumentSetsV0ToV1, b, s, o.quarantine);
            return {...r, reason: r.code, originalRaw: raw, legacyShape: false, migrated: false};
        }
    } else {
        try {
            const t = JSON.stringify(input);
            raw = typeof t === "string" ? t : String(input);
        } catch (e) {
            const m = `value is not JSON-serializable: ${msgOf(e)}`;
            return fail(b, s, raw, "invalid-json", m, "invalid-json", [{path: "$", message: m}], o.quarantine);
        }
    }
    if (parsed === null || typeof parsed !== "object") return emptySets(raw);
    let legacy = false, migrated = false, norm: any;
    if (Array.isArray(parsed)) {
        legacy = migrated = true;
        norm = {schemaVersion: 0, sets: parsed};
    } else {
        const hasV = has(parsed, "schemaVersion") && parsed.schemaVersion !== undefined;
        if (!hasV && !Array.isArray(parsed.sets)) return emptySets(raw);
        if (!hasV) {
            legacy = migrated = true;
            norm = {...parsed, schemaVersion: 0};
        } else {
            norm = {...parsed};
            if (parsed.schemaVersion === 0) migrated = true;
        }
    }
    const r = gate(JSON.stringify(norm), raw, DS_SCHEMA, DOCUMENT_SETS_COMPAT_VERSIONS, migrateDocumentSetsV0ToV1, b, s, o.quarantine);
    if (!r.ok) return {...r, reason: r.code, originalRaw: raw, legacyShape: legacy, migrated: false};
    return {...r, reason: "ok", originalRaw: raw, legacyShape: legacy, migrated};
}

// 3) config pack
export const CONFIG_PACK_COMPAT_VERSIONS: readonly number[] = Object.freeze([]);

const CP_SCHEMA: LvSchema = {
    type: "object",
    required: ["schemaVersion", "app", "settings"],
    properties: {
        schemaVersion: {type: "literal", value: 1},
        app: {type: "literal", value: "siyuan-speed-switch"},
        settings: {type: "object", additionalProperties: true},
        documentSets: {type: "object", nullable: true, additionalProperties: true},
    },
    additionalProperties: true,
};

export function parseConfigPackCompat(input: unknown, o: CompatGateOptions = {}): any {
    const b = o.boundary ?? "import-file", s = o.source ?? "config-pack";
    let raw = rawOf(input), parsed: any = input;
    if (typeof input === "string") {
        if (!input.trim()) return fail(b, s, raw, "invalid-json", "empty input", "invalid", [{path: "$", message: "empty input"}], o.quarantine);
        try { parsed = JSON.parse(input); } catch {
            const r = gate(input, raw, CP_SCHEMA, CONFIG_PACK_COMPAT_VERSIONS, undefined, b, s, o.quarantine);
            return {...r, reason: "invalid", originalRaw: raw, legacyShape: false, migrated: false};
        }
    } else {
        try {
            const t = JSON.stringify(input);
            raw = typeof t === "string" ? t : String(input);
        } catch (e) {
            const m = `value is not JSON-serializable: ${msgOf(e)}`;
            return fail(b, s, raw, "invalid-json", m, "invalid", [{path: "$", message: m}], o.quarantine);
        }
    }
    if (!parsed || typeof parsed !== "object") return fail(b, s, raw, "schema-mismatch", "payload must be an object", "invalid", [{path: "$", message: "payload must be an object"}]);
    if (Array.isArray(parsed) || parsed.app !== "siyuan-speed-switch") return fail(b, s, raw, "schema-mismatch", "foreign config pack", "foreign", [{path: "$.app", message: "app mismatch"}]);
    const r = gate(raw, raw, CP_SCHEMA, CONFIG_PACK_COMPAT_VERSIONS, undefined, b, s, o.quarantine);
    if (!r.ok) {
        return {...r, reason: r.code === "schema-version-mismatch" || r.code === "schema-migration-failed" ? "unsupported-version" : "invalid", originalRaw: raw, legacyShape: false, migrated: false};
    }
    const value = {...r.value};
    if (has(value, "documentSets")) {
        const dsValue = value.documentSets;
        if (dsValue !== null && dsValue !== undefined) {
            if (!obj(dsValue)) return fail(b, s, raw, "schema-mismatch", "invalid documentSets", "invalid", [{path: "$.documentSets", message: "invalid documentSets"}]);
            const ds = parseDocumentSetsCompat(dsValue, {
                boundary: b === "storage-load" ? "storage-load" : "import-file",
                source: `${s}.documentSets`,
                quarantine: o.quarantine,
            });
            if (!ds.ok) return {...ds, reason: ds.code === "schema-version-mismatch" || ds.code === "schema-migration-failed" ? "unsupported-version" : "invalid", originalRaw: raw, legacyShape: false, migrated: false};
            if (!Array.isArray(dsValue.sets)) return fail(b, s, raw, "schema-mismatch", "documentSets.sets must be an array", "invalid", [{path: "$.documentSets.sets", message: "invalid sets"}]);
            value.documentSets = ds.value;
        } else value.documentSets = dsValue ?? null;
    }
    return {...r, reason: "ok", originalRaw: raw, legacyShape: false, migrated: false, value};
}

export {parseLvBoundaryJson};
