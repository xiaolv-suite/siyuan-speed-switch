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
    // 复用 reusable-plugin-release.yml 后默认仅上传 package.zip 与 sidecar（2 项 <= 4）；
    // 此处校验 caller 未注入无界 extra-release-assets，并显式锁定 78 B sidecar 与包结构校验。
    const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'release.yml'), 'utf8');
    assert.match(workflow, /checksum-mode:\s*sidecar/);
    assert.match(workflow, /verify-archive-layout:\s*true/);
    assert.doesNotMatch(workflow, /^\s*extra-release-assets:/m,
        'caller must not widen uploaded release assets beyond package.zip + package.zip.sha256');
});
