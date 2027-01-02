const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const tokens = fs.readFileSync(path.join(root, "src/styles/_00-tokens.scss"), "utf8");

test("topic#75：雷切只接入同名移动 token，不改现有 36/44 与字号数值", () => {
    const expected = {
        "--lv-m-text-body": "14.5px",
        "--lv-m-text-body-strong": "15px",
        "--lv-m-text-secondary": "12.5px",
        "--lv-m-text-title": "17px",
        "--lv-m-text-section": "15px",
        "--lv-m-text-display": "18px",
        "--lv-m-text-reading": "16px",
        "--lv-m-control-sm": "36px",
        "--lv-m-control": "40px",
        "--lv-m-row-1": "48px",
        "--lv-m-row-2": "56px",
        "--lv-m-gap-1": "4px",
        "--lv-m-gap-2": "8px",
        "--lv-m-gap-3": "12px",
        "--lv-m-gap-4": "16px",
        "--lv-m-card-pad": "12px",
    };
    for (const [name, value] of Object.entries(expected)) {
        assert.match(tokens, new RegExp(`${name}:\\s*${value.replace(".", "\\.")};`), `${name} 必须按规范声明`);
    }
    // topic#158：全仓 0 引用的死 token --lv-m-text-caption（11.5px）已删除，不得重新声明。
    assert.doesNotMatch(tokens, /--lv-m-text-caption(?:-line)?\s*:/, "未使用 caption token 不得残留");
    // 现有移动端最紧凑字号/控件值不得被抬高。
    // T-P1-12：字号刻度随宿主 --b3-font-size 缩放，16px 时 0.8125×=13px、0.9375×=15px。
    assert.match(tokens, /--sw-font-md:\s*(?:13px|calc\(var\(--sfs\) \* \.8125\));/);
    assert.match(tokens, /--sw-font-lg:\s*(?:15px|calc\(var\(--sfs\) \* \.9375\));/);
});
