const test = require("node:test");
const assert = require("node:assert/strict");
const {
    LV_FOOTPRINT_ATTR,
    LV_FOOTPRINT_DATE_ATTR,
    LV_FOOTPRINT_HASH_ATTR,
    hashFootprintManagedLines,
    materializeLegacyBodyMarkdown,
    parseFootprintCalloutMarkdown,
    upsertDiaryFootprint,
} = require("../src/libs/core/lv-diary-callout.ts");

test("T-P1-10 diary callout 投影原语：同日跨仓聚合 1 个折叠 Callout、模板头零覆写、手改 fail-closed", async () => {
    const docs = new Map();
    let seq = 0;
    const find = (id) => { for (const blocks of docs.values()) { const b = blocks.find((x) => x.id === id); if (b) return b; } return null; };
    const transport = {
        async getChildBlocks(docId) { return (docs.get(docId) || []).map((b) => ({ id: b.id, type: "b", markdown: b.markdown, ial: "" })); },
        async getBlockAttrs(id) { const b = find(id); return b ? { ...b.attrs } : null; },
        async setBlockAttrs(id, attrs) { const b = find(id); for (const [k, v] of Object.entries(attrs)) { if (v === null) delete b.attrs[k]; else b.attrs[k] = String(v); } },
        async getBlockKramdown(id) { return find(id)?.markdown ?? null; },
        async appendBlock(parentID, data) { const id = `blk-${++seq}`; docs.get(parentID).push({ id, markdown: data, attrs: {} }); return [{ doOperations: [{ id }] }]; },
        async updateBlock(id, data) { find(id).markdown = data; return { ok: true }; },
    };
    docs.set("doc-diary", [{ id: "tpl-head", markdown: "# 2027-01-02 模板头", attrs: {} }]);
    const e1 = { eventId: "e1", date: "2027-01-02", time: "08:30", source: "siyuan-speed-switch", sourceLabel: "雷切", icon: "⚡", text: "闪念速记" };
    const r1 = await upsertDiaryFootprint(transport, { docId: "doc-diary", date: "2027-01-02", entries: [e1] });
    assert.equal(r1.ok, true);
    assert.equal(r1.created, true);
    const doc = docs.get("doc-diary");
    assert.equal(doc.length, 2);
    assert.equal(doc[0].markdown, "# 2027-01-02 模板头");
    const callout = doc[1];
    assert.equal(callout.attrs[LV_FOOTPRINT_ATTR], "1");
    assert.equal(callout.attrs[LV_FOOTPRINT_DATE_ATTR], "2027-01-02");
    assert.equal(callout.attrs.fold, "1");
    assert.equal((callout.markdown.match(/\[!info\]/g) || []).length, 1);
    const r2 = await upsertDiaryFootprint(transport, { docId: "doc-diary", date: "2027-01-02", entries: [e1, { eventId: "e2", date: "2027-01-02", time: "09:00", source: "siyuan-home", sourceLabel: "管家", text: "水电费" }] });
    assert.equal(r2.updated, true);
    assert.equal(doc.length, 2);
    assert.equal(callout.attrs[LV_FOOTPRINT_HASH_ATTR], hashFootprintManagedLines(parseFootprintCalloutMarkdown(callout.markdown).managedLines));
    callout.markdown = callout.markdown.replace("闪念速记", "闪念速记（手改）");
    const r3 = await upsertDiaryFootprint(transport, { docId: "doc-diary", date: "2027-01-02", entries: [{ eventId: "e3", date: "2027-01-02", time: "10:00", source: "siyuan-speed-switch", text: "新条目" }] });
    assert.equal(r3.skippedUserEdited, true);
    assert.ok(callout.markdown.includes("闪念速记（手改）"));
    assert.equal(callout.markdown.includes("新条目"), false);
    const mat = materializeLegacyBodyMarkdown("原正文", { "custom-card-memo": "助记 <script>x</script>" });
    assert.ok(mat.markdown.includes("助记"));
    assert.equal(mat.markdown.includes("<"), false);
    assert.equal(materializeLegacyBodyMarkdown(mat.markdown, { "custom-card-memo": "助记" }).appendedFields.length, 0);
});
