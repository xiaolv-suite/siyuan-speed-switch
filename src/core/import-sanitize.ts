/**
 * 导入安全净化与上限守卫（T-P0-12，对齐思源 v3.9.2-beta.1 安全公告）：
 * - 外部 Markdown 里的 `{{//!js ...}}` 惰性化为行内代码，普通合法查询嵌入（如 `{{select 1}}`）保持原样。
 * - 原始 HTML 标签转义为文本；引用块 callout 标记与超级块围栏转义；围栏代码块原样保留。
 * - 违背上限的输入（超大 / 嵌套过深）在 parse / compose 入口直接拒绝。
 */

export const IMPORT_SECURITY_LIMITS = {
    /** 单个导入文件/字段文本上限（8 MiB，对齐内核 BlockDOM 解析上限口径） */
    maxInputChars: 8 * 1024 * 1024,
    /** Markdown / HTML / 括号嵌套深度上限 */
    maxNestingDepth: 64,
} as const;

function inertCode(text: string): string {
    let fence = "`";
    while (text.includes(fence)) fence += "`";
    return text.startsWith("`") || text.endsWith("`") ? `${fence} ${text} ${fence}` : `${fence}${text}${fence}`;
}

/** 中和 JS 查询嵌入：`{{//!js ...}}` → 惰性行内代码；合法 SQL 查询保持原样。 */
export function neutralizeJsQueryEmbeds(markdown: string): string {
    return markdown ? markdown.replace(/\{\{\s*\/\/!js\b([\s\S]*?)\}\}/gi, (_m, body: string) =>
        inertCode((`//!js${body}`).replace(/\s*\r?\n\s*/g, " ").trim())) : markdown;
}

/** 转义原始 HTML 标签起始，保留普通大小比较文本与行内代码内容。 */
export function escapeImportedInlineHtml(markdown: string): string {
    return markdown ? markdown.replace(/(`+)[\s\S]*?\1|<(?=[A-Za-z/!?])/g, (m) => (m[0] === "`" ? m : "&lt;")) : markdown;
}

/** 转义引用块中的 callout 头标记 `> [!NOTE]` → `> \[!NOTE]`。 */
export function neutralizeCalloutSyntax(markdown: string): string {
    return markdown ? markdown.replace(/^([ \t]*(?:>[ \t]*)+)\[!/gm, "$1\\[!") : markdown;
}

/** 转义外部文本里会破坏段落/注入超级块的围栏行（保留合法 IAL 属性行）。 */
export function neutralizeSuperblockFences(markdown: string): string {
    return markdown ? markdown.replace(/^([ \t]*)(\{\{\{|\}\}\})/gm, "$1\\$2") : markdown;
}

const cleanChunk = (chunk: string) =>
    neutralizeSuperblockFences(neutralizeCalloutSyntax(escapeImportedInlineHtml(neutralizeJsQueryEmbeds(chunk))));

/** 导入 Markdown 统一净化：围栏代码块原样保留，仅净化块外文本。 */
export function sanitizeImportedMarkdown(markdown: string): string {
    const s = String(markdown ?? "");
    return s.split(/(^ {0,3}(?:`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}(?:`{3,}|~{3,})[`~]*[ \t]*$)/m)
        .map((part, i) => (i % 2 ? part : cleanChunk(part)))
        .join("");
}

/** 单行短文本：去换行后走同一净化。 */
export function sanitizeImportedText(text: string): string {
    return sanitizeImportedMarkdown(String(text ?? "").replace(/\s+/g, " ").trim());
}

/** 扫描 Markdown 的括号 / HTML 标签 / 引用块嵌套深度是否超限。 */
export function exceedsMarkdownNestingDepth(markdown: string, maxDepth: number = IMPORT_SECURITY_LIMITS.maxNestingDepth): boolean {
    const s = String(markdown ?? "");
    let d = 0;
    for (const c of s) {
        if ("([{".includes(c) && ++d > maxDepth) return true;
        if (")]}".includes(c) && d > 0) d--;
    }
    for (const line of s.split(/\r?\n/)) {
        if (((line.match(/^[ \t]*(?:>[ \t]*)+/) || [""])[0].match(/>/g) || []).length > maxDepth) return true;
    }
    d = 0;
    for (const m of s.matchAll(/<(\/?)([A-Za-z][\w:-]*)([^<>]*)>/g)) {
        if (m[1]) {
            if (d > 0) d--;
        } else if (!/\/\s*$/.test(m[3] ?? "") && !" area base br col embed hr img input link meta param source track wbr ".includes(` ${m[2]!.toLowerCase()} `) && ++d > maxDepth) {
            return true;
        }
    }
    return false;
}

/** 扫描 JSON 文本的结构嵌套深度（字符串内的括号不计），用于 JSON.parse 之前。 */
export function exceedsJsonNestingDepth(raw: string, maxDepth: number = IMPORT_SECURITY_LIMITS.maxNestingDepth): boolean {
    let d = 0;
    let str = false;
    let esc = false;
    for (const c of raw) {
        if (str) {
            if (esc) esc = false;
            else if (c === "\\") esc = true;
            else if (c === '"') str = false;
        } else if (c === '"') str = true;
        else if (c === "{" || c === "[") {
            if (++d > maxDepth) return true;
        } else if ((c === "}" || c === "]") && d > 0) d--;
    }
    return false;
}

/** 扫描任意值序列化后的结构嵌套深度（用于已解析对象在落盘前补校验）。 */
export function exceedsJsonValueNestingDepth(value: unknown, maxDepth: number = IMPORT_SECURITY_LIMITS.maxNestingDepth): boolean {
    try {
        const raw = JSON.stringify(value);
        return typeof raw === "string" && exceedsJsonNestingDepth(raw, maxDepth);
    } catch {
        return true;
    }
}

/** 校验导入文本大小与嵌套深度；超限直接抛错（调用方展示错误，不进入解析/写库）。 */
export function assertImportTextWithinLimits(
    text: string,
    label = "import",
    limits: { maxChars?: number; maxDepth?: number } = {},
): void {
    const maxChars = limits.maxChars ?? IMPORT_SECURITY_LIMITS.maxInputChars;
    const maxDepth = limits.maxDepth ?? IMPORT_SECURITY_LIMITS.maxNestingDepth;
    const input = String(text ?? "");
    if (input.length > maxChars) throw new Error(`${label} exceeds size limit (max ${maxChars})`);
    if (exceedsMarkdownNestingDepth(input, maxDepth)) throw new Error(`${label} nesting depth exceeds limit (max ${maxDepth})`);
}
