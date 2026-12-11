"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    SIDE_MODES,
    notebookNodeKey,
    docNodeKey,
    makeNotebookNode,
    makeDocNode,
    buildDocTreeRows,
    resolveDocTreeTabFocus,
    planDocTreePathExpansion,
    moveDocTreeFocus,
    isDocTreeOpenIntent,
    mergeDocTreeExpansion,
    setDocTreeManualExpansion,
} = require("../src/doc-tree-model.js");

function fixture() {
    const nodes = new Map();
    const add = (node) => {
        nodes.set(node.key, node);
        return node;
    };
    const nb = add(makeNotebookNode({id: "nb-1", name: "工作笔记"}));
    const other = add(makeNotebookNode({id: "nb-2", name: "生活"}));
    const root = add(makeDocNode({
        id: "20261201000001-root001",
        notebookId: "nb-1",
        title: "常规工作",
        path: "/20261201000001-root001.sy",
        subFileCount: 2,
    }));
    const child = add(makeDocNode({
        id: "20261201000002-child01",
        notebookId: "nb-1",
        title: "部门会议",
        path: "/20261201000001-root001/20261201000002-child01.sy",
        subFileCount: 0,
    }));
    const sibling = add(makeDocNode({
        id: "20261201000003-sib0001",
        notebookId: "nb-1",
        title: "项目计划",
        path: "/20261201000003-sib0001.sy",
        subFileCount: 0,
    }));
    const daily = add(makeDocNode({
        id: "20261201000004-daily01",
        notebookId: "nb-2",
        title: "DailyNote · 12-01",
        path: "/20261201000004-daily01.sy",
        subFileCount: 0,
    }));
    nb.children = [root.key, sibling.key];
    other.children = [daily.key];
    root.children = [child.key];
    root.loaded = true;
    other.loaded = true;
    return {nodes, notebooks: [nb.key, other.key], nb, other, root, child, sibling, daily};
}

test("SIDE_MODES 固定为 tree / panel，默认树由调用方决定", () => {
    assert.deepEqual({...SIDE_MODES}, {TREE: "tree", PANEL: "panel"});
});

test("buildDocTreeRows：折叠时只显示根，展开后深度与选中/速览标记正确", () => {
    const f = fixture();
    const collapsed = buildDocTreeRows({
        notebooks: f.notebooks,
        nodes: f.nodes,
        expanded: new Set([f.nb.key]),
        filter: "",
        selectedKey: f.sibling.key,
        previewKey: f.child.key,
    });
    assert.deepEqual(collapsed.map((r) => r.node.title), ["工作笔记", "常规工作", "项目计划", "生活"]);
    assert.equal(collapsed[1].depth, 1);
    assert.equal(collapsed[1].hasChildren, true);
    assert.equal(collapsed[1].expanded, false);
    assert.equal(collapsed[2].selected, true);

    const expanded = buildDocTreeRows({
        notebooks: f.notebooks,
        nodes: f.nodes,
        expanded: new Set([f.nb.key, f.root.key]),
        filter: "",
        selectedKey: f.child.key,
        previewKey: f.child.key,
    });
    assert.deepEqual(expanded.map((r) => r.node.title), ["工作笔记", "常规工作", "部门会议", "项目计划", "生活"]);
    assert.equal(expanded[2].depth, 2);
    assert.equal(expanded[2].selected, true);
    assert.equal(expanded[2].previewing, true);
});

test("buildDocTreeRows：筛选保留祖先链、自动展开匹配分支，不铺开未命中的子级", () => {
    const f = fixture();
    // 未展开部门会议的父级，也要能从筛选直接看到它和祖先
    const rows = buildDocTreeRows({
        notebooks: f.notebooks,
        nodes: f.nodes,
        expanded: new Set(),
        filter: "会议",
        selectedKey: "",
        previewKey: "",
    });
    assert.deepEqual(rows.map((r) => r.node.title), ["工作笔记", "常规工作", "部门会议"]);
    assert.equal(rows[2].depth, 2);
    assert.equal(rows[1].expanded, true);

    const none = buildDocTreeRows({
        notebooks: f.notebooks,
        nodes: f.nodes,
        expanded: new Set([f.nb.key]),
        filter: "不存在的标题",
        selectedKey: "",
        previewKey: "",
    });
    assert.equal(none.length, 0);
});

test("buildDocTreeRows：未加载的笔记本仍有展开箭头，加载后无子级则收起箭头", () => {
    const nodes = new Map();
    const nb = makeNotebookNode({id: "nb-9", name: "空笔记本"});
    nodes.set(nb.key, nb);
    const before = buildDocTreeRows({
        notebooks: [nb.key],
        nodes,
        expanded: new Set(),
        filter: "",
        selectedKey: "",
        previewKey: "",
    });
    assert.equal(before.length, 1);
    assert.equal(before[0].hasChildren, true);
    assert.equal(before[0].expanded, false);

    nb.loaded = true;
    nb.children = [];
    nb.hasChildren = false;
    const after = buildDocTreeRows({
        notebooks: [nb.key],
        nodes,
        expanded: new Set([nb.key]),
        filter: "",
        selectedKey: "",
        previewKey: "",
    });
    assert.equal(after[0].hasChildren, false);
});

test("mergeDocTreeExpansion：换目标自动收起旧 auto 分支，manual 节点始终保留", () => {
    const manual = new Set(["n:nb-1"]);
    const first = mergeDocTreeExpansion(manual, new Set(), [
        "n:nb-1",
        "d:nb-1:20261201000001-root001",
    ]);
    assert.deepEqual([...first.autoExpanded], ["d:nb-1:20261201000001-root001"]);
    assert.deepEqual([...first.expanded].sort(), [
        "d:nb-1:20261201000001-root001",
        "n:nb-1",
    ]);

    // 新目标来自另一笔记本：旧 auto 分支整体退出，手动展开的 nb-1 保留
    const second = mergeDocTreeExpansion(first.manualExpanded, first.autoExpanded, [
        "n:nb-2",
        "d:nb-2:20261201000009-other01",
    ]);
    assert.deepEqual([...second.autoExpanded].sort(), [
        "d:nb-2:20261201000009-other01",
        "n:nb-2",
    ]);
    assert.equal(second.manualExpanded.has("n:nb-1"), true);
    assert.equal(second.expanded.has("d:nb-1:20261201000001-root001"), false);
});

test("setDocTreeManualExpansion：手动展开/收起与 auto 集合互斥", () => {
    const initial = mergeDocTreeExpansion(new Set(), new Set(), ["n:nb-1", "d:nb-1:a"]);
    const manualExpand = setDocTreeManualExpansion(initial.manualExpanded, initial.autoExpanded, "d:nb-1:a", true);
    assert.equal(manualExpand.manualExpanded.has("d:nb-1:a"), true);
    assert.equal(manualExpand.autoExpanded.has("d:nb-1:a"), false);
    assert.equal(manualExpand.expanded.has("d:nb-1:a"), true);

    const manualCollapse = setDocTreeManualExpansion(manualExpand.manualExpanded, manualExpand.autoExpanded, "n:nb-1", false);
    assert.equal(manualCollapse.expanded.has("n:nb-1"), false);
    assert.equal(manualCollapse.expanded.has("d:nb-1:a"), true);

    // 下一轮联动只清 auto，不碰 manual 展开的 a
    const next = mergeDocTreeExpansion(manualCollapse.manualExpanded, manualCollapse.autoExpanded, ["n:nb-2"]);
    assert.equal(next.expanded.has("d:nb-1:a"), true);
    assert.equal(next.expanded.has("n:nb-2"), true);
});

test("resolveDocTreeTabFocus：文档页签给目标，插件页签保持上次定位", () => {
    assert.deepEqual(resolveDocTreeTabFocus({rootId: "20261201000002-child01"}), {
        kind: "doc",
        keepLast: false,
        rootId: "20261201000002-child01",
        title: "",
        notebookId: "",
        path: "",
    });
    const plugin = resolveDocTreeTabFocus({rootId: "", title: "小驴人脉"});
    assert.equal(plugin.kind, "plugin");
    assert.equal(plugin.keepLast, true);
    assert.equal(plugin.rootId, "");
    assert.equal(resolveDocTreeTabFocus(null).kind, "plugin");
});

test("planDocTreePathExpansion：只请求根目录 + 祖先目录 + 目标父目录，并给出展开链", () => {
    const parsed = {
        valid: true,
        notebookId: "nb-1",
        docId: "20261201000003-leaf003",
        parentListPath: "/20261201000001-top001.sy/20261201000002-mid002.sy",
        selfListPath: "/20261201000001-top001.sy/20261201000002-mid002.sy/20261201000003-leaf003.sy",
        ancestors: [
            {id: "20261201000001-top001", parentListPath: "/"},
            {id: "20261201000002-mid002", parentListPath: "/20261201000001-top001.sy"},
        ],
    };
    const plan = planDocTreePathExpansion(parsed);
    assert.deepEqual(plan.listPaths, [
        "/",
        "/20261201000001-top001.sy",
        "/20261201000001-top001.sy/20261201000002-mid002.sy",
    ]);
    assert.deepEqual(plan.expandKeys, [
        notebookNodeKey("nb-1"),
        docNodeKey("nb-1", "20261201000001-top001"),
        docNodeKey("nb-1", "20261201000002-mid002"),
    ]);
    assert.equal(plan.selectedKey, docNodeKey("nb-1", "20261201000003-leaf003"));
    assert.equal(planDocTreePathExpansion({valid: false}), null);
});

test("moveDocTreeFocus：方向键/Home/End 与展开收起动作表驱动", () => {
    const f = fixture();
    const rows = buildDocTreeRows({
        notebooks: f.notebooks,
        nodes: f.nodes,
        expanded: new Set([f.nb.key]),
        filter: "",
        selectedKey: "",
        previewKey: "",
    });
    const keys = rows.map((r) => r.key);
    const cases = [
        {current: keys[0], key: "ArrowDown", next: keys[1], toggle: ""},
        {current: keys[1], key: "ArrowUp", next: keys[0], toggle: ""},
        {current: keys[0], key: "ArrowRight", next: keys[1], toggle: ""},
        {current: keys[1], key: "ArrowRight", next: keys[1], toggle: "expand"},
        {current: keys[1], key: "ArrowLeft", next: keys[0], toggle: ""},
        {current: keys[2], key: "ArrowLeft", next: keys[0], toggle: ""},
        {current: keys[2], key: "Home", next: keys[0], toggle: ""},
        {current: keys[0], key: "End", next: keys[keys.length - 1], toggle: ""},
        {current: "", key: "ArrowDown", next: keys[0], toggle: ""},
    ];
    for (const entry of cases) {
        assert.deepEqual(
            moveDocTreeFocus(rows, entry.current, entry.key),
            {key: entry.next, toggle: entry.toggle},
            `${entry.key} from ${entry.current}`,
        );
    }

    const collapsedRows = buildDocTreeRows({
        notebooks: f.notebooks,
        nodes: f.nodes,
        expanded: new Set(),
        filter: "",
        selectedKey: "",
        previewKey: "",
    });
    const notebookRow = collapsedRows[0];
    assert.deepEqual(moveDocTreeFocus(collapsedRows, notebookRow.key, "ArrowRight"), {
        key: notebookRow.key,
        toggle: "expand",
    });
    assert.deepEqual(moveDocTreeFocus(rows, notebookRow.key, "ArrowLeft"), {
        key: notebookRow.key,
        toggle: "collapse",
    });

    const expandedRows = buildDocTreeRows({
        notebooks: f.notebooks,
        nodes: f.nodes,
        expanded: new Set([f.nb.key, f.root.key]),
        filter: "",
        selectedKey: "",
        previewKey: "",
    });
    const rootRow = expandedRows.find((r) => r.node.title === "常规工作");
    assert.deepEqual(moveDocTreeFocus(expandedRows, rootRow.key, "ArrowRight"), {
        key: expandedRows[expandedRows.indexOf(rootRow) + 1].key,
        toggle: "",
    });
    assert.deepEqual(moveDocTreeFocus(expandedRows, rootRow.key, "ArrowLeft"), {
        key: rootRow.key,
        toggle: "collapse",
    });
});

test("isDocTreeOpenIntent：Ctrl/Cmd/双击才打开，单击与普通按键只速览", () => {
    assert.equal(isDocTreeOpenIntent({ctrlKey: true}), true);
    assert.equal(isDocTreeOpenIntent({metaKey: true}), true);
    assert.equal(isDocTreeOpenIntent({detail: 2}), true);
    assert.equal(isDocTreeOpenIntent({detail: 1}), false);
    assert.equal(isDocTreeOpenIntent({}), false);
    assert.equal(isDocTreeOpenIntent(null), false);
});
