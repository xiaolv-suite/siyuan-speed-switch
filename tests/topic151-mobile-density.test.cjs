// topic#151 移动端空间与密度 v1（雷切）静态契约：
// 1) 文档集说明改原生 details/summary，桌面默认展开、手机默认折叠（window.innerWidth > 560）；
// 2) 手机覆盖块位于 src/index.scss @use 之后，仅 ≤560 生效，且保留既有 44px / hidden / r54 原声明；
// 3) 不新增 JS/SCSS 模块（模块图保持 ≤148）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");

test("topic#151 雷切：文档集说明 details/summary 默认开合与 i18n 复用", () => {
    const src = read("src/settings-sections.ts");
    const fn = src.slice(src.indexOf("export function buildSettingsDocumentSets"));
    assert.match(fn, /makeSettingEl\("details"\)/);
    assert.match(fn, /guide\.toggleAttribute\("open",\s*window\.innerWidth > 560\)/);
    assert.match(fn, /makeSettingEl\("summary"\)/);
    assert.match(fn, /guideTitle\.textContent = this\.i18n\.documentSetsGuideTitle/);
    assert.doesNotMatch(fn.slice(0, fn.indexOf("const guidePurpose")), /makeSettingEl\("section"\)|makeSettingEl\("strong"\)/);
});

test("topic#151 雷切：手机覆盖块在 @use 之后且保留旧契约原文", () => {
    const scss = read("src/index.scss");
    const start = scss.indexOf("/* ===== topic#151 移动端空间与密度 v1（雷切）=====");
    assert.ok(start > 0, "缺少 topic#151 覆盖块");
    const lastUse = scss.lastIndexOf("@use ");
    assert.ok(lastUse < start, "覆盖块必须位于全部 @use 之后");
    const block = scss.slice(start);
    const base = block.slice(0, block.indexOf("@media"));
    assert.match(base, /\.sw-settings \.sw-document-set-guide > summary \{[\s\S]*?list-style: none;[\s\S]*?font-weight: 700;/);
    assert.match(base, /summary::-webkit-details-marker \{ display: none; \}/);
    assert.match(base, /summary::marker \{ content: ""; display: none; \}/);
    assert.match(block, /@media \(max-width: 560px\)/);
    assert.match(block, /\.sw-settings \.sw-settings__tab::after \{[\s\S]*?inset: -8px 0;/);
    assert.match(block, /\.sw-settings__statusbar \{[\s\S]*?min-height: 44px;[\s\S]*?height: 44px;/);
    assert.match(block, /\.sw-settings__undo \{[\s\S]*?min-height: 44px;[\s\S]*?height: 44px;/);
    assert.match(block, /\.sw-settings \.sw-document-set-guide > summary \{[\s\S]*?min-height: 44px;/);
    assert.match(block, /\.sw-settings \.sw-setting__document-set-form \{[\s\S]*?grid-template-columns: 1\.4fr 1fr 1fr;/);

    const settings = read("src/styles/_02-settings.scss");
    assert.match(settings, /\.sw-settings__tab \{[\s\S]*?min-height:\s*44px[\s\S]*?touch-action:\s*manipulation/);
    assert.match(settings, /\.sw-settings__statusbar \{[\s\S]*?&\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
    const r54 = read("src/styles/_12-r54-surface-adapter.scss");
    assert.match(r54, /max-width:\s*100%\s*!important/);
});
