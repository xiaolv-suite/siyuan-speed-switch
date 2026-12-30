"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fc = require("fast-check");

const {
    splitPathSegments,
    isAcronymQuery,
    scorePathAcronym,
    rankByPathAcronym,
    MAX_SEGMENTS,
} = require("../src/path-acronym-model.js");
const {
    BLOCK_ID_RE,
    normalizeHierarchyTreePath,
    parseHierarchyDocPath,
    buildHierarchyListRequest,
    normalizeHierarchyFiles,
} = require("../src/hierarchy-nav-model.js");
const {
    normalizeSearchQuery,
    normalizeSearchFilters,
    normalizeSearchLimits,
    buildSearchCacheKey,
    canUseTitleSearch,
} = require("../src/search-model.js");

/**
 * W5-A3b fast-check 属性回归（固定 seed，可复现）：
 * - path-acronym-model：路径切分上限/归一、缩写查询判定、打分上界与重排守恒
 * - hierarchy-nav-model：路径归一幂等、解析出祖先链/父子关系、文件列表 fail-closed
 * - search-model：查询/过滤/上限归一幂等与边界钳制、缓存键确定性、标题搜索判定
 */
const FC_SEED = 20261231;
const FC_RUNS = 200;
const FC_OPTS = { seed: FC_SEED, numRuns: FC_RUNS };

const alnum = (minLength, maxLength) => fc.stringMatching(new RegExp(`^[A-Za-z0-9]{${minLength},${maxLength}}$`));
const blockIdArb = fc.tuple(
    fc.integer({ min: 2000, max: 2099 }),
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 28 }),
    fc.integer({ min: 0, max: 23 }),
    fc.integer({ min: 0, max: 59 }),
    fc.integer({ min: 0, max: 59 }),
    alnum(4, 10),
).map(([y, mo, d, h, mi, s, suffix]) => {
    const p = (n) => String(n).padStart(2, "0");
    return `${y}${p(mo)}${p(d)}${p(h)}${p(mi)}${p(s)}-${suffix.toLowerCase()}`;
});

test("W5-A3b path-acronym：splitPathSegments 去空/去 .sy/首尾空白并受 MAX_SEGMENTS 限制", () => {
    fc.assert(
        fc.property(
            fc.array(alnum(1, 8), { minLength: 0, maxLength: 12 }),
            fc.constantFrom("/", "\\"),
            (parts, sep) => {
                const path = parts.map((part, index) => (index % 2 === 0 ? `${part}.sy` : ` ${part} `)).join(sep);
                const segments = splitPathSegments(path);
                assert.deepEqual(segments, parts.slice(0, MAX_SEGMENTS));
                assert.ok(segments.length <= MAX_SEGMENTS);
                for (const segment of segments) {
                    assert.equal(segment.trim(), segment);
                    assert.ok(segment.length > 0);
                    assert.equal(/\.sy$/i.test(segment), false);
                }
            },
        ),
        FC_OPTS,
    );
    assert.deepEqual(splitPathSegments(""), []);
    assert.deepEqual(splitPathSegments("///"), []);
});

test("W5-A3b path-acronym：isAcronymQuery 仅接受去空白小写后 2~6 位纯 ASCII 字母数字", () => {
    fc.assert(
        fc.property(fc.string({ maxLength: 24 }), (raw) => {
            const expected = /^[a-z0-9]{2,6}$/.test(raw.trim().toLowerCase());
            assert.equal(isAcronymQuery(raw), expected);
        }),
        FC_OPTS,
    );
});

test("W5-A3b path-acronym：scorePathAcronym 逐段消费上界正确，rankByPathAcronym 重排守恒不修改入参", () => {
    const segmentsArb = fc.array(alnum(2, 6), { minLength: 1, maxLength: 4 });
    fc.assert(
        fc.property(segmentsArb, (segments) => {
            const path = `/${segments.join("/")}`;
            const query = segments.map((s) => s[0]).join("").slice(0, 6).toLowerCase();
            const score = scorePathAcronym(path, query);
            assert.ok(score >= 0 && score <= query.length);
            if (isAcronymQuery(query)) assert.equal(score, query.length, `expected full consumption for ${path} with ${query}`);
            else assert.equal(score, 0);
        }),
        FC_OPTS,
    );

    const docArb = fc.record({
        id: alnum(1, 6),
        path: fc.array(alnum(1, 4), { minLength: 1, maxLength: 4 }).map((parts) => `/${parts.join("/")}`),
    });
    fc.assert(
        fc.property(
            fc.array(docArb, { maxLength: 10 }),
            fc.constantFrom("ab", "abc", "zz"),
            (docs, query) => {
                const snapshot = docs.map((doc) => doc.id);
                const result = rankByPathAcronym(docs, query);
                assert.equal(result.length, docs.length);
                assert.deepEqual(docs.map((doc) => doc.id), snapshot, "input docs must not be mutated");
                assert.deepEqual([...result.map((doc) => doc.id)].sort(), [...snapshot].sort());
                const originalIndex = new Map(docs.map((doc, index) => [doc, index]));
                const scored = result.map((doc, index) => ({
                    score: scorePathAcronym(doc.path, query),
                    index: originalIndex.get(doc),
                    resultIndex: index,
                }));
                for (let i = 0; i < scored.length; i += 1) {
                    for (let j = i + 1; j < scored.length; j += 1) {
                        assert.ok(scored[i].score >= scored[j].score, "higher score must stay before lower score");
                        if (scored[i].score === scored[j].score) {
                            assert.ok(scored[i].index < scored[j].index, "same score must keep original order (stable)");
                        }
                    }
                }
            },
        ),
        FC_OPTS,
    );
    assert.deepEqual(rankByPathAcronym(null, "ab"), []);
});

test("W5-A3b hierarchy-nav：normalizeHierarchyTreePath 归一幂等，parseHierarchyDocPath 还原祖先链", () => {
    fc.assert(
        fc.property(fc.array(blockIdArb, { minLength: 1, maxLength: 5 }), (ids) => {
            const raw = `/${ids.map((id, index) => (index < ids.length - 1 && index % 2 === 0 ? `${id}.sy` : index === ids.length - 1 ? `${id}.sy` : id)).join("/")}`;
            const normalized = normalizeHierarchyTreePath(raw);
            const expected = `/${ids.join("/")}.sy`;
            assert.equal(normalized, expected);
            assert.equal(normalizeHierarchyTreePath(normalized), normalized, "normalization must be idempotent");

            const parsed = parseHierarchyDocPath(normalized, "notebook-1", "");
            assert.equal(parsed.valid, true);
            assert.equal(parsed.notebookId, "notebook-1");
            assert.equal(parsed.docId, ids[ids.length - 1]);
            assert.deepEqual(parsed.segments, ids);
            assert.equal(parsed.path, expected);
            assert.equal(parsed.selfListPath, expected);
            assert.equal(parsed.parentDocId, ids.length > 1 ? ids[ids.length - 2] : "");
            assert.equal(parsed.parentListPath, ids.length > 1 ? `/${ids.slice(0, -1).join("/")}.sy` : "/");
            assert.equal(parsed.ancestors.length, ids.length - 1);
            parsed.ancestors.forEach((ancestor, index) => {
                assert.equal(ancestor.id, ids[index]);
                assert.equal(ancestor.path, `/${ids.slice(0, index + 1).join("/")}.sy`);
                assert.equal(ancestor.parentListPath, index === 0 ? "/" : `/${ids.slice(0, index).join("/")}.sy`);
            });

            const request = buildHierarchyListRequest("notebook-1", normalized);
            assert.deepEqual(request, {
                endpoint: "/api/filetree/listDocsByPath",
                body: { notebook: "notebook-1", path: expected, maxListCount: 0, ignoreMaxListHint: true },
            });
        }),
        FC_OPTS,
    );

    fc.assert(
        fc.property(fc.string({ maxLength: 80 }), (raw) => {
            const normalized = normalizeHierarchyTreePath(raw);
            if (normalized !== "" && normalized !== "/") {
                assert.equal(normalizeHierarchyTreePath(normalized), normalized);
                assert.ok(normalized.startsWith("/"));
                assert.equal(normalized.endsWith(".sy"), true);
            } else {
                assert.ok(normalized === "" || normalized === "/");
            }
        }),
        FC_OPTS,
    );
    assert.equal(BLOCK_ID_RE.test("20261231000000-abcdefg"), true);
    assert.equal(normalizeHierarchyTreePath("/no-id.sy"), "");
    assert.equal(parseHierarchyDocPath("bad", "notebook-1").valid, false);
});

test("W5-A3b hierarchy-nav：normalizeHierarchyFiles 保持顺序/去重/过滤非法项，错配 fail-closed", () => {
    const fileArb = fc.record({
        id: blockIdArb,
        name: fc.string({ maxLength: 40 }),
        subFileCount: fc.oneof(fc.integer({ min: -5, max: 10 }), fc.constant(undefined)),
        icon: fc.string({ maxLength: 12 }),
        bad: fc.boolean(),
    });
    fc.assert(
        fc.property(fc.string({ minLength: 1, maxLength: 16 }), fc.array(fileArb, { maxLength: 8 }), (notebookId, files) => {
            const cleanBox = notebookId.replace(/[^A-Za-z0-9_-]/g, "");
            fc.pre(cleanBox.length > 0);
            const listPath = "/20261231000000-parent.sy";
            const payloadFiles = files.map((file) => {
                if (file.bad) return { id: "not-an-id", name: "bad", path: "/bad" };
                const id = file.id;
                return {
                    id,
                    name: file.name,
                    path: `/${id}.sy`,
                    subFileCount: file.subFileCount,
                    icon: file.icon,
                };
            });
            const out = normalizeHierarchyFiles({ code: 0, data: { box: cleanBox, path: "/", files: payloadFiles } }, cleanBox, "/");
            assert.ok(Array.isArray(out));
            const seen = new Set();
            const expectedIds = [];
            for (const file of files) {
                if (!file.bad && !seen.has(file.id)) {
                    seen.add(file.id);
                    expectedIds.push(file.id);
                }
            }
            assert.deepEqual(out.map((item) => item.id), expectedIds);
            for (const item of out) {
                assert.equal(item.notebookId, cleanBox);
                assert.ok(item.title.length > 0);
                assert.ok(Number.isInteger(item.subFileCount) && item.subFileCount >= 0);
                assert.equal(item.hasChildren, item.subFileCount > 0);
                assert.equal(normalizeHierarchyTreePath(item.path), item.path);
                assert.notEqual(item.id, "not-an-id");
            }
            assert.equal(normalizeHierarchyFiles({ code: 1, data: { files: [] } }, cleanBox, "/"), null);
            assert.equal(normalizeHierarchyFiles({ code: 0, data: { box: "other", files: [] } }, cleanBox, "/"), null);
            assert.equal(normalizeHierarchyFiles(null, cleanBox, "/"), null);
        }),
        FC_OPTS,
    );
});

test("W5-A3b search-model：normalizeSearchQuery/Filters/Limits 幂等与边界钳制", () => {
    fc.assert(
        fc.property(fc.string({ maxLength: 60 }), (raw) => {
            const normalized = normalizeSearchQuery(raw);
            assert.equal(normalized, normalizeSearchQuery(normalized), "query normalization must be idempotent");
            assert.equal(normalized.includes("\u0000"), false);
            assert.equal(normalized, normalized.trim());
            assert.equal(/\s{2,}/.test(normalized), false);
        }),
        FC_OPTS,
    );
    fc.assert(
        fc.property(
            fc.record({
                documents: fc.oneof(fc.integer({ min: -200, max: 200 }), fc.constant(undefined)),
                snippets: fc.oneof(fc.integer({ min: -200, max: 200 }), fc.constant(undefined)),
                blockIds: fc.oneof(fc.integer({ min: -200, max: 200 }), fc.constant(undefined)),
            }),
            (limits) => {
                const out = normalizeSearchLimits(limits);
                assert.ok(Number.isInteger(out.documents) && out.documents >= 0 && out.documents <= 100);
                assert.ok(Number.isInteger(out.snippets) && out.snippets >= 0 && out.snippets <= 20);
                assert.ok(Number.isInteger(out.blockIds) && out.blockIds >= 0 && out.blockIds <= 200);
                assert.deepEqual(normalizeSearchLimits(out), out);
            },
        ),
        FC_OPTS,
    );
    const filterArb = fc.dictionary(
        fc.constantFrom("notebook", "paths", "method", "tag", "title", "status"),
        fc.oneof(fc.string({ maxLength: 20 }), fc.boolean(), fc.integer({ min: -5, max: 5 }), fc.constant(null)),
        { maxKeys: 4 },
    );
    fc.assert(
        fc.property(fc.string({ maxLength: 30 }), filterArb, (query, filters) => {
            const normalizedFilters = normalizeSearchFilters(filters);
            assert.deepEqual(normalizeSearchFilters(normalizedFilters), normalizedFilters, "filter normalization must be idempotent");
            const key1 = buildSearchCacheKey({ query, filters, scope: "global" });
            const key2 = buildSearchCacheKey({ query, filters, scope: "global" });
            assert.equal(key1, key2, "cache key must be deterministic");
            const parsedKey = JSON.parse(key1);
            assert.equal(parsedKey.v, 1);
            assert.equal(parsedKey.query, normalizeSearchQuery(query));
            const bool = canUseTitleSearch(filters);
            assert.equal(typeof bool, "boolean");
            assert.equal(canUseTitleSearch({}), true);
            assert.equal(canUseTitleSearch({ notebook: "notebook-1", paths: ["/a"] }), true);
            assert.equal(canUseTitleSearch({ tag: "x" }), false);
        }),
        FC_OPTS,
    );
});
