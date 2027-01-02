/**
 * 导入安全净化与上限守卫（T-P0-12，对齐思源 v3.9.2-beta.1 安全公告）：
 * - 外部 Markdown / 配置包 / 快照 / 剪贴板 / 工作区计划里的 `{{//!js ...}}`
 *   必须惰性化（转成行内代码保留原文，绝不落成可执行 JS 查询嵌入）；
 *   普通合法查询嵌入（如 `{{select 1}}` / `{{SELECT ...}}`）保持原样。
 * - 原始 HTML 标签（`<mark>` / `<span data-type>` / `<img onerror>` / `<icon>` 等）
 *   转义为文本，避免导入文档经 Lute 渲染后执行脚本或污染 DOM。
 * - 引用块 callout 标记（`> [!NOTE]`）转义，避免 callout icon/title 注入。
 * - 违背上限的输入（超大 / 嵌套过深）在 parse / compose 入口直接拒绝。
 */

export const IMPORT_SECURITY_LIMITS = {
    /** 单个导入文件/字段文本上限（8 MiB，对齐内核 BlockDOM 解析上限口径） */
    maxInputChars: 8 * 1024 * 1024,
    /** Markdown / HTML / 括号嵌套深度上限 */
    maxNestingDepth: 64,
} as const;

/** 把文本包成惰性行内代码：即使正文里出现反引号也选择更长围栏。 */
function toInertInlineCode(text: string): string {
    const normalized = text.replace(/\s*\r?\n\s*/g, " ").trim();
    let fence = "`";
    while (normalized.includes(fence)) fence += "`";
    const pad = normalized.startsWith("`") || normalized.endsWith("`") ? " " : "";
    return `${fence}${pad}${normalized}${pad}${fence}`;
}

/**
 * 中和 JS 查询嵌入：`{{//!js ...}}`（允许花括号内空白）→ 惰性行内代码。
 * 普通 SQL 查询嵌入（如 `{{select 1}}`、`{{SELECT ...}}`）不受影响。
 */
export function neutralizeJsQueryEmbeds(markdown: string): string {
    if (!markdown || !markdown.includes("{{")) return markdown;
    return markdown.replace(/\{\{\s*\/\/!js\b([\s\S]*?)\}\}/gi, (_m, body: string) => {
        return toInertInlineCode(`//!js${body}`);
    });
}

/** 转义原始 HTML 标签起始（`<tag`/`</tag`/`<!--`/`<?`/`<!`），保留普通大小比较文本与行内代码内容。 */
export function escapeImportedInlineHtml(markdown: string): string {
    if (!markdown || !markdown.includes("<")) return markdown;
    const escape = (chunk: string) => chunk.replace(/<(?=[A-Za-z/!?])/g, "&lt;");
    let out = "";
    let i = 0;
    while (i < markdown.length) {
        if (markdown[i] === "`") {
            let run = 1;
            while (markdown[i + run] === "`") run++;
            const fence = "`".repeat(run);
            const close = markdown.indexOf(fence, i + run);
            if (close !== -1) {
                out += markdown.slice(i, close + run);
                i = close + run;
                continue;
            }
        }
        const next = markdown.indexOf("`", i + 1);
        const end = next === -1 ? markdown.length : next;
        out += escape(markdown.slice(i, end));
        i = end;
    }
    return out;
}

/** 转义引用块中的 callout 头标记 `> [!NOTE]` → `> \[!NOTE]`，不影响普通引用文本。 */
export function neutralizeCalloutSyntax(markdown: string): string {
    if (!markdown || !markdown.includes("[!")) return markdown;
    return markdown.replace(/^([ \t]*(?:>[ \t]*)+)\[!/gm, "$1\\[!");
}

/** 转义外部文本里会破坏段落/注入超级块的围栏行（保留合法 IAL 属性行）。 */
export function neutralizeSuperblockFences(markdown: string): string {
    if (!markdown) return markdown;
    return markdown
        .split("\n")
        .map((line) => {
            if (/^[ \t]*(\{\{\{|\}\}\})/.test(line)) {
                return line.replace(/^([ \t]*)(\{\{\{|\}\}\})/, "$1\\$2");
            }
            return line;
        })
        .join("\n");
}

/** 将围栏代码块（``` / ~~~）原样保留，仅对块外文本执行净化。 */
function mapOutsideFencedCode(markdown: string, transform: (text: string) => string): string {
    const lines = markdown.split("\n");
    const out: string[] = [];
    let outside: string[] = [];
    let inside: string[] = [];
    let fenceChar = "";
    let fenceLen = 0;
    const flushOutside = () => {
        if (outside.length) {
            out.push(transform(outside.join("\n")));
            outside = [];
        }
    };
    const flushInside = () => {
        if (inside.length) {
            out.push(inside.join("\n"));
            inside = [];
        }
    };
    for (const line of lines) {
        if (!fenceChar) {
            const open = line.match(/^ {0,3}(`{3,}|~{3,})/);
            if (open) {
                flushOutside();
                fenceChar = open[1]![0]!;
                fenceLen = open[1]!.length;
                inside.push(line);
            } else {
                outside.push(line);
            }
        } else {
            inside.push(line);
            if (new RegExp(`^ {0,3}${fenceChar === "`" ? "`" : "~"}{${fenceLen},}\\s*$`).test(line)) {
                flushInside();
                fenceChar = "";
                fenceLen = 0;
            }
        }
    }
    if (fenceChar) flushInside();
    else flushOutside();
    return out.join("\n");
}

/** 导入 Markdown 统一净化：JS 查询惰性化 → HTML 转义 → callout/超级块围栏转义；围栏代码块原样保留。 */
export function sanitizeImportedMarkdown(markdown: string): string {
    const input = String(markdown ?? "");
    return mapOutsideFencedCode(input, (chunk) => {
        let out = neutralizeJsQueryEmbeds(chunk);
        out = escapeImportedInlineHtml(out);
        out = neutralizeCalloutSyntax(out);
        out = neutralizeSuperblockFences(out);
        return out;
    });
}

/** 单行短文本：去换行后走同一净化。 */
export function sanitizeImportedText(text: string): string {
    const normalized = String(text ?? "").replace(/\s+/g, " ").trim();
    return sanitizeImportedMarkdown(normalized);
}

/** 扫描 Markdown 的括号 / HTML 标签 / 引用块嵌套深度是否超限。 */
export function exceedsMarkdownNestingDepth(markdown: string, maxDepth: number = IMPORT_SECURITY_LIMITS.maxNestingDepth): boolean {
    const input = String(markdown ?? "");
    let bracketDepth = 0;
    for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "(" || ch === "[" || ch === "{") {
            bracketDepth++;
            if (bracketDepth > maxDepth) return true;
        } else if (ch === ")" || ch === "]" || ch === "}") {
            if (bracketDepth > 0) bracketDepth--;
        }
    }

    let htmlDepth = 0;
    const tagRe = /<(\/?)([A-Za-z][\w:-]*)([^<>]*)>/g;
    const voidTags = new Set([
        "area", "base", "br", "col", "embed", "hr", "img", "input",
        "link", "meta", "param", "source", "track", "wbr",
    ]);
    let match: RegExpExecArray | null;
    while ((match = tagRe.exec(input)) !== null) {
        const closing = match[1] === "/";
        const tag = match[2]!.toLowerCase();
        const selfClosing = /\/\s*$/.test(match[3] ?? "");
        if (closing) {
            if (htmlDepth > 0) htmlDepth--;
        } else if (!selfClosing && !voidTags.has(tag)) {
            htmlDepth++;
            if (htmlDepth > maxDepth) return true;
        }
    }

    for (const line of input.split(/\r?\n/)) {
        const quoteMatch = line.match(/^[ \t]*(?:>[ \t]*)+/);
        if (!quoteMatch) continue;
        const markers = (quoteMatch[0].match(/>/g) ?? []).length;
        if (markers > maxDepth) return true;
    }
    return false;
}

/** 扫描 JSON 文本的结构嵌套深度（字符串内的括号不计），用于 JSON.parse 之前。 */
export function exceedsJsonNestingDepth(raw: string, maxDepth: number = IMPORT_SECURITY_LIMITS.maxNestingDepth): boolean {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (inString) {
            if (escaped) {
                escaped = false;
            } else if (ch === "\\") {
                escaped = true;
            } else if (ch === '"') {
                inString = false;
            }
            continue;
        }
        if (ch === '"') {
            inString = true;
        } else if (ch === "{" || ch === "[") {
            depth++;
            if (depth > maxDepth) return true;
        } else if (ch === "}" || ch === "]") {
            if (depth > 0) depth--;
        }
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
    if (input.length > maxChars) {
        throw new Error(`${label} exceeds size limit (max ${maxChars} chars); import aborted`);
    }
    if (exceedsMarkdownNestingDepth(input, maxDepth)) {
        throw new Error(`${label} nesting depth exceeds limit (max ${maxDepth}); import aborted`);
    }
}
