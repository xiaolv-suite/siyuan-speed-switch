const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

test('release dry-run contract names reusable release template, sidecar checksum, and generated notes', () => {
    const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'release.yml'), 'utf8');
    assert.match(workflow, /uses:\s*xiaolv-suite\/\.github\/\.github\/workflows\/reusable-plugin-release\.yml@main/);
    assert.match(workflow, /checksum-mode:\s*sidecar/);
    assert.match(workflow, /release-notes-mode:\s*generated/);
    assert.match(workflow, /tags:[\s\S]{0,40}["']?v\*["']?/);
    assert.match(workflow, /dry-run:\s*\$\{\{\s*github\.event_name\s*==\s*'workflow_dispatch'\s*\}\}/);
    assert.doesNotMatch(workflow, /^concurrency:/m);
});

test('dry-run validates release inputs without invoking upload commands', () => {
    const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'release.yml'), 'utf8');
    assert.doesNotMatch(workflow, /gh\s+release\s+upload/);
    assert.match(workflow, /^\s*pnpm\s+verify:release\s*$/m);
});

test('release workflow delegates local gates to verify:release exactly once', () => {
    const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'release.yml'), 'utf8');
    const completeGateRuns = workflow.match(/^\s*pnpm\s+verify:release\s*$/gm) || [];
    assert.equal(completeGateRuns.length, 1, 'release workflow must have one complete local gate');
    assert.doesNotMatch(workflow, /^\s*(?:run:\s+)?pnpm\s+(?:exec\s+tsc|repro:audit|test|test:smoke)\s*$/gm,
        'release workflow must not drift into a partial duplicate gate');
});

test('release workflow provisions Chromium wrapper and CJK font parity via reusable template', () => {
    const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'release.yml'), 'utf8');
    assert.match(workflow, /browser-mode:\s*playwright/);
    assert.match(workflow, /chromium-wrapper:\s*true/);
    assert.match(workflow, /install-cjk-fonts:\s*true/);
    assert.match(workflow, /cjk-evidence-script:\s*scripts\/gh5-font-evidence\.cjs/);
});

test('release browser setup runs before the complete gate and package gate', () => {
    const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'release.yml'), 'utf8');
    const browserSetup = workflow.indexOf('browser-mode: playwright');
    const completeGate = workflow.indexOf('verify-commands:');
    const packageGate = workflow.indexOf('post-verify-commands:');
    assert.ok(browserSetup >= 0, 'release workflow must enable Playwright browser setup');
    assert.ok(completeGate > browserSetup, 'browser setup must be configured before verify-commands');
    assert.ok(packageGate > completeGate, 'package integrity must remain after verify-commands');
    assert.match(workflow, /post-verify-commands:[\s\S]*SW_REQUIRE_PACKAGE=1[\s\S]*package-integrity\.test\.cjs[\s\S]*final-package-audit\.test\.cjs/);
});

test('dry-run asset list remains bounded and explicit', () => {
    // 复用 reusable-plugin-release.yml 后默认上传 package.zip 与 sidecar（2 项）；
    // run-provenance 接入后显式追加 dist/index.js、dist/index.css、plugin.json 三项（共 5 项有界白名单），
    // 此处校验 caller 使用精确白名单、未注入通配符或无界 extra-release-assets，并锁定 78 B sidecar 与包结构口径。
    const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'release.yml'), 'utf8');
    assert.match(workflow, /checksum-mode:\s*sidecar/);
    // 本仓包内含 asset/pinyin-dict.json（运行时加载），模板 O1 方案 A 用 allow-asset-dir: true 放行顶层 asset/；
    // preflight 仍做包根必要文件/dot 检查，故此处锁定 verify-archive-layout + allow-asset-dir 与说明注释。
    assert.match(workflow, /verify-archive-layout:\s*true/);
    assert.doesNotMatch(workflow, /verify-archive-layout:\s*false/);
    assert.match(workflow, /allow-asset-dir:\s*true/);
    assert.match(workflow, /asset\/pinyin-dict\.json/);
    assert.match(workflow, /^\s*run-provenance:\s*true\s*$/m, 'release must enable run-provenance for .artifacts/release-provenance.json');
    assert.match(workflow, /^\s*extra-release-assets:\s*dist\/index\.js,dist\/index\.css,plugin\.json\s*$/m,
        'caller extra-release-assets must stay the bounded explicit provenance list');
    assert.doesNotMatch(workflow, /^\s*extra-release-assets:.*\*/m, 'caller must not use wildcard release assets');
});
