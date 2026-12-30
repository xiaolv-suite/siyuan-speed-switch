const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');

const repo = path.resolve(__dirname, '..');
const pluginCssPath = path.join(repo, 'dist', 'index.css');
const baseCssPath = process.env.SIYUAN_BASE_CSS || path.join(__dirname, 'fixtures', 'siyuan-mobile-base.css');
const themeCssPaths = (process.env.SIYUAN_THEME_CSS || '').split(path.delimiter).filter(Boolean);
const screenshotPath = process.env.SMOKE_SCREENSHOT ? path.resolve(process.env.SMOKE_SCREENSHOT) : '';
// 浏览器解析统一收口到 support/browser.cjs：本机 Edge 会触发 0x1A 蓝屏，自动化只走 Chrome
const {resolveBrowserExecutable} = require('./support/browser.cjs');
const browserPaths = [resolveBrowserExecutable()];
const cssPaths = [baseCssPath, pluginCssPath, ...themeCssPaths];
const AXE_PATH = require.resolve("axe-core/axe.min.js");
const AXE_BLOCKING_IMPACTS = new Set(["critical", "serious"]);

for (const cssPath of cssPaths) {
    if (!fs.existsSync(cssPath)) {
        console.error(`CSS file not found: ${cssPath}`);
        process.exit(1);
    }
}

const baseTmpE2eDir = path.join(repo, '.tmp', 'e2e', 'chromium-style-smoke');
const tempDir = path.join(baseTmpE2eDir, 'work');
try { fs.rmSync(baseTmpE2eDir, {recursive: true, force: true}); } catch (_) {}
fs.mkdirSync(tempDir, {recursive: true});
const profileDir = path.join(tempDir, 'profile');
const htmlPath = path.join(tempDir, 'index.html');
const links = cssPaths.map((cssPath) => `<link rel="stylesheet" href="${pathToFileURL(cssPath).href}">`).join('\n');
const buildHtml = (dark) => `<!doctype html>
<html class="neo-mobile${dark ? " neo-mode-dark" : ""}" data-theme-mode="${dark ? "dark" : "light"}">
<head>
<meta charset="utf-8">
${links}
<style>
.b3-tooltips{width:100%;height:88px;min-width:100%;padding:20px;line-height:4}
.smoke-layout{display:grid;gap:24px;padding:16px;max-width:358px}
</style>
</head>
<body class="neo-mobile${dark ? " neo-mode-dark" : ""}">
<div class="smoke-layout">
<div class="speed-switch sw__body sw__mobile">
  <div class="sw__grid sw__mobile-grid">
    <div class="sw__card sw__mobile-card">
      <div class="sw__thumb"></div>
      <div class="sw__meta"><span class="sw__icon">A</span><span class="sw__title">Test doc</span></div>
      <div class="sw__actions">
        <button type="button" class="sw__pin" aria-label="Pin"><svg viewBox="0 0 24 24"><path d="M12 2v20" stroke="currentColor"/></svg></button>
        <button type="button" class="sw__fav-btn" aria-label="Favorite"><svg viewBox="0 0 24 24"><path d="M12 2l3 7h7l-6 5 2 8-6-4-6 4 2-8-6-5h7z" fill="none" stroke="currentColor"/></svg></button>
        <button type="button" class="sw__close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor"/></svg></button>
      </div>
    </div>
  </div>
  <div class="sw__doc-results sw__group">
    <div class="sw__window-label">Workspace documents · 1</div>
    <div class="sw__doc-grid">
      <button type="button" class="sw__doc-item">
        <span class="sw__doc-icon"><svg><use href="#iconFile"></use></svg></span>
        <span class="sw__doc-copy">
          <span class="sw__doc-title">A long document title that can wrap across lines</span>
          <span class="sw__doc-path">/Notebook/Projects/A long document title</span>
        </span>
      </button>
    </div>
  </div>
</div>
<div class="b3-dialog"><div class="b3-dialog__container"><div class="b3-dialog__body"><div class="sw-settings__item">
  <div class="sw-settings__item-main"><div class="sw-settings__item-title">Setting</div></div>
  <div class="sw-settings__item-action"><label class="b3-switch sw-switch"><input type="checkbox" aria-label="Setting"><span></span></label></div>
</div></div>
<div class="speed-switch sw-platform-shell" id="platform-primitives">
  <span class="sw-platform-status" data-state="ready">Kernel ready</span>
  <span class="sw-platform-status" data-state="stale">Cached · 3 min</span>
  <span class="sw-platform-status" data-state="error">Sync failed</span>
  <span class="sw-platform-kbd">Tab</span>
  <div class="sw-platform-seg" role="radiogroup" aria-label="View"><button type="button" role="radio" tabindex="0" class="sw-platform-seg__item is-active" aria-checked="true">Grid</button><button type="button" role="radio" tabindex="-1" class="sw-platform-seg__item" aria-checked="false">List</button></div>
</div>
<div class="speed-switch sw-mobile-snippet-sheet">
  <div class="sw-mobile-snippet-sheet__head"><span class="sw-mobile-snippet-sheet__title">代码片段</span></div>
  <div class="sw-mobile-snippet-sheet__list">
    <label class="sw-mobile-snippet-sheet__row"><span class="sw-mobile-snippet-sheet__name">Clean Table</span><input type="checkbox" class="b3-switch" checked></label>
  </div>
</div>
</div>
<script>
window.addEventListener('load', () => {
  const measure = (selector) => {
    const element = document.querySelector(selector);
    const style = getComputedStyle(element);
    return {tag: element.tagName, width: style.width, height: style.height, minHeight: style.minHeight, position: style.position, display: style.display, visibility: style.visibility, opacity: style.opacity};
  };
  const result = {
    pin: measure('.sw__pin'),
    favorite: measure('.sw__fav-btn'),
    close: measure('.sw__close'),
    settingSwitch: measure('.sw-switch'),
    docGrid: measure('.sw__doc-grid'),
    docItem: measure('.sw__doc-item'),
    docTitleClamp: getComputedStyle(document.querySelector('.sw__doc-title')).webkitLineClamp,
    snippetSheet: measure('.sw-mobile-snippet-sheet'),
    snippetRow: measure('.sw-mobile-snippet-sheet__row'),
    contrast: (() => {
      const parseColor = (value) => {
        if (typeof value !== "string") return null;
        const srgb = value.match(/^color\\(srgb\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)(?:\\s*\\/\\s*([\\d.]+))?\\)$/);
        if (srgb) {
          const rgb = [Number(srgb[1]), Number(srgb[2]), Number(srgb[3])].map((v) => Math.round(v * 255));
          return {r: rgb[0], g: rgb[1], b: rgb[2], a: srgb[4] !== undefined ? Number(srgb[4]) : 1};
        }
        const open = value.indexOf("(");
        const close = value.indexOf(")");
        if (open < 0 || close < open) return null;
        const parts = value.slice(open + 1, close).split(/[,\s]+/).filter(Boolean).map(Number);
        if (!parts.length || parts.some((part) => !Number.isFinite(part))) return null;
        return {r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1};
      };
      const luminance = (color) => {
        const channel = (value) => {
          const v = value / 255;
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
      };
      const effectiveBackground = (element) => {
        let node = element;
        while (node) {
          const bg = parseColor(getComputedStyle(node).backgroundColor);
          if (bg && bg.a > 0.9) return bg;
          node = node.parentElement;
        }
        return {r: 255, g: 255, b: 255, a: 1};
      };
      const contrastRatio = (foreground, background) => {
        const l1 = luminance(foreground);
        const l2 = luminance(background);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const contrastOf = (element) => {
        const fg = parseColor(getComputedStyle(element).color);
        if (!fg) return 0;
        const bg = effectiveBackground(element);
        return Math.round(contrastRatio(fg, bg) * 100) / 100;
      };
      const samples = {
        docTitle: '.sw__doc-title',
        settingsTitle: '.sw-settings__item-title',
        windowLabel: '.sw__window-label',
        docPath: '.sw__doc-path',
        snippetSheetTitle: '.sw-mobile-snippet-sheet__title',
        snippetRowName: '.sw-mobile-snippet-sheet__name',
        platformStatusReady: '.sw-platform-status[data-state="ready"]',
        platformStatusStale: '.sw-platform-status[data-state="stale"]',
        platformStatusError: '.sw-platform-status[data-state="error"]',
        platformKbd: '.sw-platform-kbd',
        platformSegActive: '.sw-platform-seg__item.is-active',
      };
      const ratios = {};
      for (const [name, selector] of Object.entries(samples)) {
        const element = document.querySelector(selector);
        ratios[name] = element ? contrastOf(element) : 0;
      }
      return ratios;
    })(),
  };
  document.body.dataset.result = btoa(unescape(encodeURIComponent(JSON.stringify(result))));
});
</script>
</body>
</html>`;

const passes = [
    {name: "dark", html: buildHtml(true)},
    {name: "light", html: buildHtml(false)},
];
let contrastAllOk = true;
let structuralAllOk = true;
let axeAllOk = true;
let axeBlockedSurfaces = 0;
let axeScanned = 0;

(async () => {
try {
    const {chromium} = require("@playwright/test");
    const browser = await chromium.launch({
        executablePath: resolveBrowserExecutable(),
        headless: true,
        args: ["--no-sandbox", "--disable-dev-shm-usage", "--allow-file-access-from-files", "--disable-gpu"],
    });
    try {
        for (const pass of passes) {
            fs.writeFileSync(htmlPath, pass.html, 'utf8');
            const page = await browser.newPage({viewport: {width: 390, height: 844}});
            let rawResult;
            let axeResult;
            try {
                await page.goto(pathToFileURL(htmlPath).href, {waitUntil: "domcontentloaded"});
                await page.waitForFunction(() => Boolean(document.body.dataset.result), undefined, {timeout: 20000});
                await page.addScriptTag({path: AXE_PATH});
                axeResult = await page.evaluate(async () => {
                    const stage = document.querySelector(".smoke-layout");
                    if (!stage) return {fatal: "no .smoke-layout root", violations: []};
                    if (!window.axe || typeof window.axe.run !== "function") {
                        return {fatal: "axe-core was not loaded", violations: []};
                    }
                    const result = await window.axe.run(stage, {resultTypes: ["violations"]});
                    return {
                        violations: result.violations.map((violation) => ({
                            id: violation.id,
                            impact: violation.impact || "unknown",
                            help: violation.help,
                            helpUrl: violation.helpUrl,
                            nodes: violation.nodes.map((node) => ({
                                target: Array.isArray(node.target) ? node.target.join(" ") : String(node.target || ""),
                                html: String(node.html || "").slice(0, 240),
                                failureSummary: String(node.failureSummary || "").slice(0, 400),
                            })),
                        })),
                    };
                });
                if (axeResult.fatal) throw new Error(`axe audit failed on ${pass.name}: ${axeResult.fatal}`);
                axeScanned++;
                rawResult = await page.evaluate(() => document.body.dataset.result);
                if (screenshotPath) {
                    await page.screenshot({path: screenshotPath});
                }
            } finally {
                await page.close();
            }
            const result = JSON.parse(Buffer.from(rawResult, 'base64').toString('utf8'));
    const actionOk = ['pin', 'favorite', 'close'].every((key) => {
        const item = result[key];
        return item.tag === 'BUTTON' && item.width === '28px' && item.height === '28px'
            && item.position === 'absolute' && item.display === 'flex'
            && item.visibility === 'visible' && item.opacity !== '0';
    });
    const switchOk = result.settingSwitch.width === '42px'
        && result.settingSwitch.height === '24px'
        && result.settingSwitch.position === 'relative';
    const docCardsOk = result.docGrid.display === 'grid'
        && result.docItem.tag === 'BUTTON'
        && result.docItem.display === 'grid'
        && result.docItem.minHeight === '84px'
        && result.docTitleClamp === '2';
    const snippetSheetOk = result.snippetSheet.visibility === 'visible'
        && result.snippetRow.display === 'flex'
        && parseFloat(result.snippetRow.minHeight) >= 44;
        // T-6697/B2 对比度采样（WCAG AA）：普通文本 >=4.5:1，大字号/徽章/辅助文本 >=3:1。
        const contrastEntries = Object.entries(result.contrast || {});
        for (const [name, ratio] of contrastEntries) {
            console.log("[" + pass.name + "] contrast " + name + ": " + ratio);
        }
        const normalTextOk = ["docTitle", "settingsTitle", "docPath", "windowLabel", "snippetSheetTitle", "snippetRowName"].every((name) => (result.contrast[name] || 0) >= 4.5);
        const platformBadgeOk = ["platformStatusReady", "platformStatusStale", "platformStatusError"].every((name) => (result.contrast[name] || 0) >= 3);
        const platformTextOk = ["platformKbd", "platformSegActive"].every((name) => (result.contrast[name] || 0) >= 4.5);
        console.log("[" + pass.name + "] " + (normalTextOk && platformBadgeOk && platformTextOk ? "PASS" : "FAIL") + " contrast ratios meet WCAG AA on the sampled surfaces");
        if (!(normalTextOk && platformBadgeOk && platformTextOk)) contrastAllOk = false;
        console.log(JSON.stringify(result, null, 2));
        console.log("[" + pass.name + "] " + (actionOk ? 'PASS' : 'FAIL') + " Chromium mobile card actions");
        console.log("[" + pass.name + "] " + (switchOk ? 'PASS' : 'FAIL') + " Chromium settings switch");
        console.log("[" + pass.name + "] " + (docCardsOk ? 'PASS' : 'FAIL') + " Chromium document search cards");
        console.log("[" + pass.name + "] " + (snippetSheetOk ? 'PASS' : 'FAIL') + " Chromium mobile snippet toggle sheet");
        const axeBlocking = axeResult.violations.filter((violation) => AXE_BLOCKING_IMPACTS.has(violation.impact));
        const axeNonBlocking = axeResult.violations.filter((violation) => !AXE_BLOCKING_IMPACTS.has(violation.impact));
        const axeOk = axeBlocking.length === 0;
        console.log("[" + pass.name + "] " + (axeOk ? 'PASS' : 'FAIL') + ` axe-core critical/serious=0 (non-blocking ${axeNonBlocking.length})`);
        for (const violation of axeBlocking) {
            console.log(`  [axe:${violation.impact}] ${violation.id}: ${violation.help} (${violation.nodes.length} node(s))`);
            for (const node of violation.nodes.slice(0, 4)) {
                console.log(`      target: ${node.target}`);
                console.log(`      html: ${node.html.slice(0, 160)}`);
            }
        }
        if (!axeOk) {
            axeAllOk = false;
            axeBlockedSurfaces++;
        }
        structuralAllOk = structuralAllOk && actionOk && switchOk && docCardsOk && snippetSheetOk;
    }
    console.log(`axe-core audit: ${axeBlockedSurfaces} blocked surface(s), ${axeScanned}/${passes.length} surfaces scanned (critical/serious must be 0)`);
    process.exitCode = contrastAllOk && structuralAllOk && axeAllOk && axeScanned === passes.length ? 0 : 1;
    } finally {
        await browser.close();
    }
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
} finally {
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            fs.rmSync(baseTmpE2eDir, {recursive: true, force: true});
            break;
        } catch (error) {
            if (attempt === 2) {
                console.warn(`smoke temp dir left behind: ${baseTmpE2eDir} (${error.message})`);
            } else {
                Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
            }
        }
    }
}
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
