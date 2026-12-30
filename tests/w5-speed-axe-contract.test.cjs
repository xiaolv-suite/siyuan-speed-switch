/* W5-A2 契约守门：speed 浏览器 smoke 必须保留真实 axe-core critical/serious=0 门禁。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const smoke = fs.readFileSync(path.join(root, "tests", "chromium-style-smoke.cjs"), "utf8");
const ci = fs.readFileSync(path.join(root, ".github", "workflows", "ci.yml"), "utf8");

assert.equal(pkg.devDependencies?.["axe-core"], "^4.14.1", "axe-core must stay a devDependency at ^4.14.1");
assert.equal(Boolean(pkg.dependencies?.["axe-core"]), false, "axe-core must not ship as a runtime dependency");
assert.match(pkg.scripts?.["test:smoke:browser"] || "", /node tests\/chromium-style-smoke\.cjs/, "test:smoke:browser must keep the Chromium style smoke");
assert.match(smoke, /require\.resolve\("axe-core\/axe\.min\.js"\)/, "Chromium smoke must load the local axe-core bundle");
assert.match(smoke, /AXE_BLOCKING_IMPACTS = new Set\(\["critical", "serious"\]\)/, "only critical and serious axe impacts may block");
assert.match(smoke, /window\.axe\.run\(stage, \{resultTypes: \[\"violations\"\]\}\)/, "Chromium smoke must run axe-core on the rendered fixture");
assert.match(smoke, /axeScanned === passes\.length/, "both light and dark 390 smoke passes must be scanned");
assert.match(ci, /post-test-commands:[\s\S]*?\n\s*pnpm test:smoke:browser/, "CI post-test job must run test:smoke:browser");

console.log("W5-A2 speed axe contract checks passed.");
