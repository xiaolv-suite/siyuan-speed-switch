const test = require("node:test");
const assert = require("node:assert/strict");
const {readSourceFile} = require("./source-scan.cjs");
const {declaresIn} = require("./css-block-scan.cjs");

const styles = readSourceFile("src/styles/_12-r54-surface-adapter.scss");

function assertAdapter(source) {
    const base = {topLevel: true};
    assert.equal(declaresIn(source, ".speed-switch .sw__toolbar", /min-height:\s*64px/, base), true);
    assert.equal(declaresIn(source, ".speed-switch .sw__scroll", /background:\s*var\(--sw-r54-canvas\)/, base), true);
    assert.equal(declaresIn(source, ".sw-studio__header", /min-height:\s*64px/, base), true);
    assert.equal(declaresIn(source, ".sw-studio__button", /min-height:\s*40px/, base), true);
    assert.equal(declaresIn(source, ".sw-platform-surface", /container-type:\s*inline-size/, base), true);
}

test("T-7242 R54 surface adapter keeps switcher and studio on one visual contract", () => {
    assertAdapter(styles);
});

test("T-7242 adapter contract has a discriminating negative probe", () => {
    const injected = styles.replace("min-height: 64px;", "min-height: 12px;");
    assert.throws(() => assertAdapter(injected), /true|strict equal/i,
        "removing the toolbar min-height must fail the adapter contract");
});
