const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {isReleaseTag} = require('../../scripts/release-version-contract.cjs');

const root = path.resolve(__dirname, '..', '..');

test('release documentation consistently names package.zip and tag format', () => {
    for (const file of ['README.md', 'ROADMAP.md']) {
        const text = fs.readFileSync(path.join(root, file), 'utf8');
        assert.match(text, /package\.zip/);
        assert.match(text, /v(?:\*|\d+\.\d+\.\d+)/);
    }
    const workflow = fs.readFileSync(path.join(root, '.github/workflows/release.yml'), 'utf8');
    assert.match(workflow, /uses:\s*xiaolv-suite\/\.github\/\.github\/workflows\/reusable-plugin-release\.yml@main/);
    assert.match(workflow, /checksum-mode:\s*bare-hex/);
    assert.match(workflow, /v(?:\*|\d+\.\d+\.\d+)/);
});

test('release tag preflight rejects unsafe or mismatched tag shapes', () => {
    assert.equal(isReleaseTag('v0.16.11'), true);
    for (const invalid of ['0.16.11', 'version-0.16.11', 'v0.16', 'v0.16.11-beta']) {
        assert.equal(isReleaseTag(invalid), false);
    }
});

test('documentation does not present browser emulation as Android acceptance', () => {
    const readme = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8');
    assert.match(readme, /browser emulation is a structural smoke test, not Android acceptance/i);
});
