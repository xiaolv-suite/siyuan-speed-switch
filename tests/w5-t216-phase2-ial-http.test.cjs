"use strict";

// T-W2-16 Phase 2：小驴雷切 IAL 统一走 lv-ial（转义回环 / 连续 IAL 合并守卫 / 模板去手写）。
const test = require("node:test");
const assert = require("node:assert/strict");
const {readSourceFile} = require("./source-scan.cjs");
const {attachXiaolvLifeLogIal} = require("../src/journal-actions.js");
const {formatIalLine, parseIalLine, hasConsecutiveIalLines} = require("../src/libs/core/lv-ial.ts");

test("T-W2-16 speed: palette-host 模板 IAL 统一由 lv-ial formatIalLine 生成且不再手写裸 IAL", () => {
    const source = readSourceFile("src/runtime/palette-host.ts");
    assert.match(source, /import \{formatIalLine\} from "\.\.\/libs\/core\/lv-ial"/);
    assert.ok(source.includes('formatIalLine({"custom-type": "meeting-brief", "custom-person": "联系人"})'));
    assert.ok(source.includes('formatIalLine({"custom-type": "exam-wrongbook"})'));
    assert.doesNotMatch(source, /`\{: custom-type=/);
    assert.equal(
        formatIalLine({"custom-type": "meeting-brief", "custom-person": "联系人"}),
        '{: custom-type="meeting-brief" custom-person="联系人" }',
    );
    assert.equal(formatIalLine({"custom-type": "exam-wrongbook"}), '{: custom-type="exam-wrongbook" }');
    assert.equal(hasConsecutiveIalLines(formatIalLine({"custom-type": "meeting-brief"})), false);
});

test("T-W2-16 speed: attachXiaolvLifeLogIal 值转义可回环且不产生连续 IAL", () => {
    const attrs = {
        "custom-lv-lifelog": "1",
        "custom-lv-source": 'A & B "quoted" <tag>\nline2',
    };
    const md = attachXiaolvLifeLogIal("测试内容\n\n", attrs);
    assert.match(md, /^测试内容\n\{: /);
    assert.equal(hasConsecutiveIalLines(md), false);
    const lines = md.split("\n");
    assert.equal(lines.length, 2, "输出必须只有正文与单行 IAL");
    assert.ok(md.includes("&amp;"), "& 必须转义为 &amp;");
    assert.ok(md.includes("&quot;"), "引号必须转义为 &quot;");
    assert.ok(md.includes("&lt;tag&gt;"), "< > 必须转义");
    assert.equal(md.includes('"quoted"'), false, "IAL 值内不得残留原始引号");
    const parsed = parseIalLine(lines[1]);
    assert.equal(parsed["custom-lv-lifelog"], "1");
    assert.equal(parsed["custom-lv-source"], 'A & B "quoted" <tag> line2');
});

test("T-W2-16 speed: attachXiaolvLifeLogIal 合并已有/连续 IAL 行并保留属性", () => {
    const existing = '### 1. 笔记\n\n{: custom-a="1" }\n{: custom-b="2" }';
    const md = attachXiaolvLifeLogIal(existing, {"custom-c": "3", "custom-empty": "", "custom-null": null});
    assert.equal((md.match(/\{:/g) || []).length, 1, "连续 IAL 必须折叠为单行");
    assert.equal(hasConsecutiveIalLines(md), false);
    const lastLine = md.split("\n").pop();
    assert.deepEqual(parseIalLine(lastLine), {"custom-a": "1", "custom-b": "2", "custom-c": "3"});
});

test("T-W2-16 speed: attachXiaolvLifeLogIal 保持空内容/空属性语义", () => {
    assert.equal(attachXiaolvLifeLogIal("", {"custom-a": "1"}), "");
    assert.equal(attachXiaolvLifeLogIal("正文\n\n", {}), "正文");
    assert.equal(attachXiaolvLifeLogIal("正文", {"custom-empty": "", "custom-null": null, "custom-undef": undefined}), "正文");
    assert.equal(attachXiaolvLifeLogIal("正文", {"custom-ok": 1}), '正文\n{: custom-ok="1" }');
});
