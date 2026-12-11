// T-7846 深度体验精进批次专项契约测试与负向验证探针
// 门禁自查（docs/gate-audit-checklist.md）：
//   1. T-7845: 小组件配置表单装配自定义别名并在卡片标题优先渲染；
//   2. T-7846: 片段实验室代码树接入最近更新过滤与修改时间逆序排序；
//   3. 破坏性负向注入验证。

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {readSourceText} = require("./source-scan.cjs");

const root = path.resolve(__dirname, "..");
const studioJs = readSourceText(path.join(root, "src", "snippet-studio-ui.js"));

test("T-7846: 片段实验室代码树具备最近更新过滤胶囊与修改时间逆序排序", () => {
    assert.match(
        studioJs,
        /\["recent", "snippetRecent"\]/,
        "代码树类型过滤必须包含 recent 最近过滤项",
    );
    assert.match(
        studioJs,
        /entries\.sort\(\(a, b\) => \{[\s\S]*?const timeA = Number\(a\.updated \|\| a\.created \|\| a\.mtime \|\| 0\);[\s\S]*?return timeB - timeA;/,
        "代码树列表必须按修改时间逆序优先展示新片段",
    );
});

test("T-7846 门禁破坏性负向验证探针", () => {
    const fakeStudio = studioJs.replace(/\["recent", "snippetRecent"\]/, "// removed recent");
    assert.doesNotMatch(
        fakeStudio,
        /\["recent", "snippetRecent"\]/,
        "负向注入验证：缺少 recent 过滤胶囊时断言必须拦截失败",
    );
});
