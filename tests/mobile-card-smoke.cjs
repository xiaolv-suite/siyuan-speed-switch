// UI 烟雾测试：加载 SiYuan 移动端 base CSS + 插件 dist CSS + litheness sprite，
// 验证 .sw__pin / .sw__fav-btn / .sw__close 的计算样式仍是 28×28px，
// 且透明扩展区域保留可命中的触控热区。
// 在 dist/index.css 重新生成后跑一次，发现按钮被异常放大即可立刻定位。
//
// 用法: npm run test:smoke   （前提：已经 npm run build）

const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
require('./ts-register.cjs');
const {readCompiledCssContracts} = require('./compiled-css-contracts.cjs');
const { isDocumentOpenSuccess, openDocumentOnMobile, openDocumentOnDesktop } = require('../src/document-actions.ts');
const { ensureTodayJournal } = require('../src/journal-actions.ts');

const REPO = path.resolve(__dirname, '..');
const distCss = process.env.SWSS_SMOKE_CSS_PATH || path.join(REPO, 'dist', 'index.css');
const baseCssPath = process.env.SIYUAN_BASE_CSS || path.join(__dirname, 'fixtures', 'siyuan-mobile-base.css');

if (!fs.existsSync(distCss)) {
    console.error('❌ dist/index.css not found. Run `npm run build` first.');
    process.exit(1);
}
if (!fs.existsSync(baseCssPath)) {
    console.error(`❌ SiYuan CSS fixture not found at: ${baseCssPath}`);
    process.exit(1);
}
const pluginCss = fs.readFileSync(distCss, 'utf-8');
const baseCss = fs.readFileSync(baseCssPath, 'utf-8');
const sprite = '<svg aria-hidden="true" style="display:none"><symbol id="iconPin" viewBox="0 0 24 24"><path d="M12 2v20"/></symbol><symbol id="iconStar" viewBox="0 0 24 24"><path d="M12 2l3 7h7l-6 5 2 8-6-4-6 4 2-8-6-5h7z"/></symbol><symbol id="iconClose" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol></svg>';

const html = `<!DOCTYPE html><html><body>${sprite}
<div class="speed-switch sw__body sw__mobile">
  <div class="sw__grid sw__mobile-grid">
    <div class="sw__card sw__mobile-card">
      <div class="sw__thumb"></div>
      <div class="sw__meta">
        <span class="sw__icon"><svg><use xlink:href="#iconFile"></use></svg></span>
        <span class="sw__title">Test doc</span>
      </div>
      <div class="sw__actions">
        <button type="button" class="sw__pin"><svg><use xlink:href="#iconPin"></use></svg></button>
        <button type="button" class="sw__fav-btn"><svg><use xlink:href="#iconStar"></use></svg></button>
        <button type="button" class="sw__close"><svg><use xlink:href="#iconClose"></use></svg></button>
      </div>
    </div>
  </div>
</div>
<div class="b3-dialog"><div class="sw-settings__item">
  <div class="sw-settings__item-main"><div class="sw-settings__item-title">Setting</div></div>
  <div class="sw-settings__item-action"><label class="b3-switch sw-switch"><input type="checkbox"><span></span></label></div>
</div></div>
<style>${baseCss}</style>
<style>${pluginCss}</style>
<style>
  /* Simulate a theme loaded after the plugin with broad tooltip rules. */
  .b3-tooltips { width: 100%; height: 88px; min-width: 100%; padding: 20px; line-height: 4; }
</style>
</body></html>`;

const dom = new JSDOM(html, {pretendToBeVisual: true});
const doc = dom.window.document;

const card = doc.querySelector('.sw__mobile-card');
const pin = doc.querySelector('.sw__pin');
const fav = doc.querySelector('.sw__fav-btn');
const close = doc.querySelector('.sw__close');

function rect(el) {
    // jsdom 不做 layout，使用 inline class 规则 + 内联样式来推断
    const cs = dom.window.getComputedStyle(el);
    return {
        width: cs.width,
        height: cs.height,
        position: cs.position,
        bottom: cs.bottom,
        right: cs.right,
        display: cs.display,
        pointerEvents: cs.pointerEvents,
    };
}

const expected = '28px';
const actionTargets = [
    ['sw__pin', pin],
    ['sw__fav-btn', fav],
    ['sw__close', close],
];
let allPassed = true;
for (const [name, el] of actionTargets) {
    const r = rect(el);
    const passed = el.tagName === 'BUTTON' && !el.classList.contains('b3-tooltips')
        && r.width === expected && r.height === expected && r.position === 'absolute'
        && r.pointerEvents !== 'none';
    console.log(`${passed ? '✅' : '❌'} action ${name}: ${r.width}x${r.height} ${r.position} pointer-events=${r.pointerEvents}`);
    if (!passed) allPassed = false;
}

// 图标：min-width/height 防御 SVG 加载失败导致塌陷
const icon = doc.querySelector('.sw__icon');
const iconR = rect(icon);
const iconOk = iconR.width !== '0px' && iconR.height !== '0px' && iconR.display !== 'none';
console.log(`${iconOk ? '✅' : '❌'} icon .sw__icon: ${iconR.width}x${iconR.height} display=${iconR.display}`);
if (!iconOk) allPassed = false;

// 卡片整体存在且可见（jsdom 不计算 layout，只检查 display/visibility 而非像素尺寸）
const cardR = rect(card);
const cardOk = card !== null && cardR.display !== 'none';
console.log(`${cardOk ? '✅' : '❌'} card .sw__mobile-card: ${cardR.width}x${cardR.height} display=${cardR.display}`);
if (!cardOk) allPassed = false;

// 网格：手机端默认单列（grid-template-columns 应只有一列）
const grid = doc.querySelector('.sw__mobile-grid');
const gridCs = dom.window.getComputedStyle(grid);
const gridCols = (gridCs.gridTemplateColumns || '').split(' ').filter((s) => s && s !== 'none').length;
const gridOk = gridCols === 1;
console.log(`${gridOk ? '✅' : '❌'} mobile grid columns: ${gridCols} (expected 1)`);
if (!gridOk) allPassed = false;

// 缩略图占位：必须存在（即便内容为空也是渲染的入口）
const thumb = doc.querySelector('.sw__thumb');
const thumbR = rect(thumb);
const thumbOk = thumb !== null;
console.log(`${thumbOk ? '✅' : '❌'} thumb .sw__thumb present: ${thumbR.width}x${thumbR.height}`);
if (!thumbOk) allPassed = false;

console.log(`\n${allPassed ? '✅ mobile card smoke passed' : '❌ mobile card smoke failed'}`);
const settingSwitch = doc.querySelector('.sw-settings__item-action .sw-switch');
const switchCs = dom.window.getComputedStyle(settingSwitch);
const switchOk = switchCs.width === '42px' && switchCs.height === '24px' && switchCs.position === 'relative';
console.log(`${switchOk ? 'PASS' : 'FAIL'} settings switch: ${switchCs.width}x${switchCs.height} ${switchCs.position}`);
if (!switchOk) allPassed = false;
// Visual language contract: switcher, studio and mobile surface must
// ship the shared lavender + blue-grey tokens, elevated cards and safe-area
// spacing.  This catches accidental removal of the redesign during refactors
// without asserting browser-specific color interpolation values.
const visualTokensOk = pluginCss.includes('--sw-accent-soft')
    && pluginCss.includes('--sw-page-bg')
    && pluginCss.includes('--sw-radius-panel')
    && pluginCss.includes('--sw-float-shadow')
    && pluginCss.includes('env(safe-area-inset-bottom');
console.log(`${visualTokensOk ? 'PASS' : 'FAIL'} shared lavender/blue-grey visual tokens`);
if (!visualTokensOk) allPassed = false;
// Source-contract checks should be independent of the checkout's line-ending
// policy (Windows commonly materializes CRLF while CI uses LF).
const {readSourceText}=require('./source-scan.cjs');
// T-6281：读取迁移到 readSourceText（剥注释 + CRLF 归一），与全仓源码扫描口径一致。
const readSource = (file) => readSourceText('src/' + file);
const source = readSource('index.ts');
// P1-1a / S9：移动端切换器模板已迁入 surfaces/mobile/mobile-switcher-surface.ts。
const mobileSwitcherSurfaceSource = readSource('surfaces/mobile/mobile-switcher-surface.ts');
const switcherSurfaceSource = readSource('surfaces/switcher/switcher-surface.ts');
const mobileSwitcherSource = readSource('mobile-switcher-ui.ts');
const mobileTemplate = mobileSwitcherSurfaceSource;
const mobileToolbarSemanticsOk = mobileTemplate.includes('<button type="button" class="b3-button b3-button--text sw__icon-btn sw__mobile-fav-btn"')
    && mobileTemplate.includes('<button type="button" class="b3-button b3-button--text sw__icon-btn sw__settings-btn"')
    && mobileTemplate.includes('<button type="button" class="b3-button b3-button--text sw__icon-btn sw__journal-btn"')
    && mobileTemplate.includes('<button type="button" class="b3-button b3-button--text sw__icon-btn sw__mobile-close-btn"');
console.log(`${mobileToolbarSemanticsOk ? 'PASS' : 'FAIL'} mobile toolbar controls use button semantics`);
if (!mobileToolbarSemanticsOk) allPassed = false;
const mobileJournalPathOk = mobileSwitcherSource.includes('querySelector(".sw__journal-btn")')
    && mobileSwitcherSource.includes('this.openJournal();');
console.log(`${mobileJournalPathOk ? 'PASS' : 'FAIL'} mobile journal entry has a live handler path`);
if (!mobileJournalPathOk) allPassed = false;
const documentActionsSource = readSource('document-actions.ts');
const agentSource = readSource('agent-capabilities.ts');
const documentSetSource = readSource('document-sets.ts');
// R4 重构（D-376）：设置页“文档集/快捷动作”分节的 UI 构建在 settings-sections.ts。
const sectionsSource = readSource('settings-sections.ts');
// R5b 重构（D-383）：文档搜索方法群（筛选菜单/取数/渲染）外迁至 doc-search-ui.ts。
const docSearchUiSource = readSource('doc-search-ui.ts');
const documentSetContractOk = source.includes('"documentSets"')
    && source.includes('buildSettingsDocumentSets')
    && source.includes('createDocumentSet')
    && source.includes('planDocumentSetRestore')
    && source.includes('documentSetRestoreConfirm')
    && source.includes('probeDocumentSetEntries')
    && source.includes('/api/filetree/getDoc')
    && source.includes('mobileOpenDoc(entry.rootId)')
    && sectionsSource.includes('restoreController.abort()')
    && sectionsSource.includes('documentSetRestoreCancelled')
    && sectionsSource.includes('documentSetRestoreSkipped')
    && sectionsSource.includes('documentSetRestoreMissing')
    && sectionsSource.includes('!restore.isConnected')
    && sectionsSource.includes('this.isUnloading || !restore.isConnected')
    && source.includes('activeDocumentSetRestoreControllers')
    && source.includes('this.activeDocumentSetRestoreControllers.forEach((controller) => controller.abort())')
    && source.includes('const workers = Math.min(DOCUMENT_SET_PROBE_CONCURRENCY, queue.length)')
    && source.includes('await Promise.all(Array.from({length: workers}, () => worker()))')
    && source.includes('DOCUMENT_SET_PROBE_TIMEOUT_MS')
    && source.includes('fetchWithTimeout("/api/filetree/getDoc"')
    && source.includes('timeoutMs: DOCUMENT_SET_PROBE_TIMEOUT_MS')
    && source.includes('isLvFetchTimeoutError(error)')
    && sectionsSource.includes('DOCUMENT_SET_IMPORT_MAX_BYTES')
    && sectionsSource.includes('file.size > DOCUMENT_SET_IMPORT_MAX_BYTES')
    && sectionsSource.includes('documentSetImportFailed')
    && sectionsSource.includes('documentSetImportConfirm')
    && source.includes('documentSetUnknownConfirm')
    && sectionsSource.includes('importButton.setAttribute("aria-busy", "true")')
    && sectionsSource.includes('importButton.removeAttribute("aria-busy")')
    && sectionsSource.includes('siyuan-speed-switch-document-sets.json')
    && sectionsSource.includes('editingSetId')
    && source.includes('event.key === "Enter"')
    && source.includes('event.key === "Escape"')
    && sectionsSource.includes('data-document-set-rename')
    && sectionsSource.includes('focusRenameAction')
    && source.includes('mergeDocumentSets')
    && documentSetSource.includes('DOCUMENT_SET_SCHEMA_VERSION')
    // v0.20 文档集增强：恢复报告必须由纯函数产出、由恢复完成处接线，且默认禁用
    && documentSetSource.includes('DOCUMENT_SET_RESTORE_REPORT_VERSION')
    && documentSetSource.includes('buildDocumentSetRestoreReport')
    && documentSetSource.includes('DOCUMENT_SET_RESTORE_STATUS')
    && sectionsSource.includes('buildDocumentSetRestoreReport(plan, probe, {...execution, cancelled}')
    && sectionsSource.includes('exportReport.disabled = false')
    && sectionsSource.includes('exportReport.disabled = true')
    && sectionsSource.includes('siyuan-speed-switch-restore-report-')
    && sectionsSource.includes('documentSetRestoreReportNone')
    && sectionsSource.includes('documentSetRestoreReportExported');
console.log(`${documentSetContractOk ? 'PASS' : 'FAIL'} document-set settings and restore preview contract`);
if (!documentSetContractOk) allPassed = false;
const searchSubTypeContractOk = docSearchUiSource.includes('const subTypeOptions')
    && docSearchUiSource.includes('label: this.i18n.searchSubType')
    && docSearchUiSource.includes('next.subTypes = Object.freeze({[value]: true})')
    && docSearchUiSource.includes('delete next.types');
console.log(`${searchSubTypeContractOk ? 'PASS' : 'FAIL'} search subtype filter contract`);
if (!searchSubTypeContractOk) allPassed = false;
const searchFilterSummaryContractOk = docSearchUiSource.includes('getDocSearchFilterSummary.call(this, filters, scrollElement)')
    && docSearchUiSource.includes('button.setAttribute("aria-label", accessibleLabel)')
    && docSearchUiSource.includes('this.i18n.searchFilterNotebook')
    && docSearchUiSource.includes('this.i18n.searchSubType');
console.log(`${searchFilterSummaryContractOk ? 'PASS' : 'FAIL'} search filter summary contract`);
if (!searchFilterSummaryContractOk) allPassed = false;
const searchFilterBadgeContractOk = docSearchUiSource.includes('button.dataset.filterCount = count > 0 ? String(Math.min(9, count)) : "";')
    && (pluginCss.includes('content: attr(data-filter-count)') || pluginCss.includes('content:attr(data-filter-count)'))
    && (pluginCss.includes('border: 2px solid var(--sw-color-surface)') || pluginCss.includes('border:2px solid var(--sw-color-surface)'));
console.log(`${searchFilterBadgeContractOk ? 'PASS' : 'FAIL'} search filter count badge contract`);
if (!searchFilterBadgeContractOk) allPassed = false;
const searchFilterFocusContractOk = docSearchUiSource.includes('const onMenuKeyDown = (event: KeyboardEvent)')
    && docSearchUiSource.includes('button.focus({preventScroll: true})')
    && docSearchUiSource.includes('document.addEventListener("keydown", onMenuKeyDown, true)')
    && docSearchUiSource.includes('document.removeEventListener("keydown", onMenuKeyDown, true)');
console.log(`${searchFilterFocusContractOk ? 'PASS' : 'FAIL'} search filter focus recovery contract`);
if (!searchFilterFocusContractOk) allPassed = false;
const settingsTabScrollContractOk = source.includes('const ensureTabVisible = (key: string, behavior: ScrollBehavior = "auto")')
    && source.includes('tabs.scrollTo({left: nextLeft, behavior: scrollBehavior})')
    && source.includes('window.matchMedia("(prefers-reduced-motion: reduce)")')
    && source.includes('ensureTabVisible(key, persist ? "smooth" : "auto")')
    && source.includes('tabs.setAttribute("aria-label", this.i18n.settings)')
    && source.includes('tabs.setAttribute("aria-orientation", horizontalTabs ? "horizontal" : "vertical")')
    && source.includes('window.addEventListener("resize", onSettingsResize)')
    && source.includes('window.removeEventListener("resize", onSettingsResize)')
    && source.includes('p.hidden = !active')
    && source.includes('p.setAttribute("aria-hidden", active ? "false" : "true")')
    && pluginCss.includes('.sw-settings__tab:focus-visible')
    && (pluginCss.includes('touch-action: pan-x') || pluginCss.includes('touch-action:pan-x'))
    && (pluginCss.includes('scroll-snap-type: x proximity') || pluginCss.includes('scroll-snap-type:x proximity'));
console.log(`${settingsTabScrollContractOk ? 'PASS' : 'FAIL'} settings tab scroll visibility contract`);
if (!settingsTabScrollContractOk) allPassed = false;
const responsiveRulesOk = pluginCss.includes('.sw__quick-actions--icons')
    && pluginCss.includes('.sw__quick-actions--hidden')
    && pluginCss.includes('.sw-settings-dialog')
    && pluginCss.includes('.sw__mobile-toolbar')
    && pluginCss.includes('--sw-radius-control')
    && pluginCss.includes('.sw__history-section-title')
    && readCompiledCssContracts(pluginCss).safeArea
    && readCompiledCssContracts(pluginCss).reducedMotion
    && /z-index:\s*var\(--lv-z-modal/.test(pluginCss)
    // 排序按钮图标自带显式尺寸：裸 <svg> 在插件样式未就绪时会退回浏览器默认
    // 300×150，顶栏错乱首帧（详见 tests/mobile-icon-fallback-contract.test.cjs）
    && mobileSwitcherSource.includes("sortButton.innerHTML = '<svg width=\"18\" height=\"18\"><use xlink:href=\"#iconSort\"></use></svg>'");
console.log(`${responsiveRulesOk ? 'PASS' : 'FAIL'} responsive quick actions, mobile settings, and icon sort rules`);
if (!responsiveRulesOk) allPassed = false;

const stateSemanticsOk = pluginCss.includes('.sw__empty-title')
    && pluginCss.includes('.sw__doc-status--error')
    && readCompiledCssContracts(pluginCss).errorMix
    && pluginCss.includes('.sw__mobile-sheet-empty')
    && docSearchUiSource.includes('empty.setAttribute("role", "status")')
    && docSearchUiSource.includes('empty.setAttribute("aria-live", "polite")')
    && docSearchUiSource.includes('status.setAttribute("role", state === "error" ? "alert" : "status")')
    && source.includes('loading.setAttribute("role", "status")')
    && docSearchUiSource.includes('box.setAttribute("aria-busy", state === "loading" ? "true" : "false")');
console.log(`${stateSemanticsOk ? 'PASS' : 'FAIL'} shared empty/loading/error state semantics`);
if (!stateSemanticsOk) allPassed = false;

const filterLifecycleOk = docSearchUiSource.includes('let notebooks: Array<{id: string; name: string}> = [];')
    && docSearchUiSource.includes('logger.warn("load search filter notebooks fail", error)')
    && docSearchUiSource.includes('if (button.isConnected) {')
    && docSearchUiSource.includes('button.removeAttribute("aria-busy");');
console.log(`${filterLifecycleOk ? 'PASS' : 'FAIL'} search filter host-error lifecycle recovery`);
if (!filterLifecycleOk) allPassed = false;

const globalEventLifecycleOk = source.includes('globalEventHandlers:')
    && source.includes('if (this.globalEventHandlers) return;')
    && source.includes('this.eventBus.off("switch-protyle", this.globalEventHandlers.switchProtyle)')
    && source.includes('this.eventBus.off("loaded-protyle-static", this.globalEventHandlers.loadedProtyle)')
    && source.includes('this.eventBus.off("destroy-protyle", this.globalEventHandlers.destroyProtyle)');
console.log(`${globalEventLifecycleOk ? 'PASS' : 'FAIL'} host event listener lifecycle cleanup`);
if (!globalEventLifecycleOk) allPassed = false;
const switcherRefreshFallbackOk = source.includes('host.switcherRefreshFrameCancel = null')
    && source.includes('if (typeof requestAnimationFrame === "function")')
    && source.includes('this.switcherRefreshFrameCancel = () => window.clearTimeout(timer);')
    && source.includes('this.switcherRefreshFrameCancel?.();');
console.log(`${switcherRefreshFallbackOk ? 'PASS' : 'FAIL'} switcher refresh frame fallback`);
if (!switcherRefreshFallbackOk) allPassed = false;

const searchSourceUiOk = pluginCss.includes('.sw__doc-source')
    && docSearchUiSource.includes('this.i18n.docSearchSourceOpened')
    && docSearchUiSource.includes('this.i18n.docSearchSourceTitle')
    && docSearchUiSource.includes('this.i18n.docSearchSourceFullText')
    && docSearchUiSource.includes('docSearchHitId')
    && documentActionsSource.includes('cb-get-scroll')
    && docSearchUiSource.includes('openDocumentOnDesktop');
console.log(`${searchSourceUiOk ? 'PASS' : 'FAIL'} search result source labels`);
if (!searchSourceUiOk) allPassed = false;

const searchViewAllOk = docSearchUiSource.includes('buildNativeSearchTabConfig')
    && docSearchUiSource.includes('this.i18n.docSearchViewAll')
    && docSearchUiSource.includes('className = "sw__doc-view-all')
    && docSearchUiSource.includes('search: search.config')
    && pluginCss.includes('.sw__doc-view-all');
console.log(`${searchViewAllOk ? 'PASS' : 'FAIL'} native search view-all escape hatch`);
if (!searchViewAllOk) allPassed = false;

// Sort is presented by a body-level sheet on touch devices. Keep a structural
// guard for the six native sort values and the owner-lifecycle cleanup so a
// host Dialog cannot leave a stale, lower-layer portal behind.
const sortLifecycleOk = [
    'mru: this.i18n.sortMru',
    'layout: this.i18n.sortLayout',
    'layoutDesc: this.i18n.sortLayoutDesc',
    'updatedDesc: this.i18n.sortUpdatedDesc',
    'titleAsc: this.i18n.sortTitleAsc',
    'titleDesc: this.i18n.sortTitleDesc',
].every((line) => source.includes(line))
    && mobileSwitcherSource.includes('document.addEventListener("keydown", onDocumentKeyDown, true)')
    && mobileSwitcherSource.includes('document.removeEventListener("keydown", onDocumentKeyDown, true)')
    && mobileSwitcherSource.includes('list.setAttribute("role", "menu")')
    && mobileSwitcherSource.includes('item.setAttribute("role", "menuitemradio")')
    && mobileSwitcherSource.includes('item.tabIndex = value === sortSelect.value ? 0 : -1')
    && mobileSwitcherSource.includes('["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)')
    && source.includes('overlay.addEventListener("click", (event) =>')
    && source.includes('return () => {');
console.log(`${sortLifecycleOk ? 'PASS' : 'FAIL'} mobile sort options and lifecycle cleanup`);
if (!sortLifecycleOk) allPassed = false;

const mobileTabMetadataOk = source.includes("notebookId: t.current!.notebookID")
    && source.includes("path: t.current!.path");
console.log(`${mobileTabMetadataOk ? 'PASS' : 'FAIL'} SiYuan 3.8.3 MobileTabs search metadata`);
if (!mobileTabMetadataOk) allPassed = false;

const searchFilterUiOk = ((source + switcherSurfaceSource + mobileSwitcherSurfaceSource).match(/class="sw__search-filter-btn/g) || []).length === 3
    && docSearchUiSource.includes('new Menu("swSearchFilter")')
    && docSearchUiSource.includes('label: this.i18n.searchContentType')
    && docSearchUiSource.includes('label: this.i18n.searchMethod')
    && docSearchUiSource.includes('label: this.i18n.searchResultOrder')
    && docSearchUiSource.includes('label: this.i18n.searchResetFilters')
    && docSearchUiSource.includes('this.docSearchState.filters.set(scrollElement, Object.freeze(next))')
    && docSearchUiSource.includes('!canUseTitleSearch(filters)')
    && docSearchUiSource.includes('runOpenedDocumentContentSearch.call(this, fetchText, signal, filters')
    && source.includes('card.dataset.notebookId = resolveSearchNotebookId(tab as unknown)')
    && pluginCss.includes('.sw__search-filter-btn')
    && pluginCss.includes('.sw__search-filter-btn.sw__active');
console.log(`${searchFilterUiOk ? 'PASS' : 'FAIL'} shared notebook search filter`);
if (!searchFilterUiOk) allPassed = false;

// T-300/T-314：三端搜索框与收藏分组输入必须带显式 aria-label（读屏不依赖 placeholder）。
const ariaLabelsOk = ((source + switcherSurfaceSource + mobileSwitcherSurfaceSource).match(/class="b3-text-field sw__search" placeholder="[^"]*" aria-label="\$\{i18n\.searchTabs\}|this\.i18n\.searchTabs/g) || []).length >= 2
    && (source.match(/aria-label="\$\{this\.i18n\.groupName\}"/g) || []).length >= 2;
console.log(`${ariaLabelsOk ? 'PASS' : 'FAIL'} search and group inputs expose explicit aria-labels`);
if (!ariaLabelsOk) allPassed = false;

// T-359/D-224：三端搜索触发必须经 IME 守卫（composition 期间不发请求）。
const imeGuardOk = source.includes('private bindSearchInputComposition(input: HTMLInputElement, onTrigger: () => void)')
    && source.includes('addEventListener("compositionstart"')
    && source.includes('addEventListener("compositionend"')
    // P1-1a：调用点已按端到端归属分流（宿主 + mobile-switcher-ui），合计仍需为 3。
    && ((source.match(/this\.bindSearchInputComposition\(searchInput/g) || []).length
        + (mobileSwitcherSource.match(/this\.bindSearchInputComposition\(searchInput/g) || []).length) === 3;
console.log(`${imeGuardOk ? 'PASS' : 'FAIL'} search triggers are gated by IME composition guard on all three surfaces`);
if (!imeGuardOk) allPassed = false;

const agentSubtypeContractOk = agentSource.includes('normalizeAgentSearchSubType')
    && agentSource.includes('subType: {type: "string", enum: SEARCH_SUBTYPES}')
    && source.includes('const subType = normalizeAgentSearchSubType(args.subType)')
    && source.includes('filters.subTypes = {[subType]: true};');
console.log(`${agentSubtypeContractOk ? 'PASS' : 'FAIL'} Agent subtype filter contract`);
if (!agentSubtypeContractOk) allPassed = false;
const searchFilterMenuLifecycleOk = docSearchUiSource.includes('let activeMenu: Menu | null = null;')
    && docSearchUiSource.includes('activeMenu?.close();')
    && docSearchUiSource.includes('activeMenu = menu;')
    && docSearchUiSource.includes('activeMenu = null;');
console.log(`${searchFilterMenuLifecycleOk ? 'PASS' : 'FAIL'} search filter menu lifecycle cleanup`);
if (!searchFilterMenuLifecycleOk) allPassed = false;
const notebookAbortFallbackOk = source.includes('fetchWithTimeout("/api/notebook/lsNotebooks"')
    && source.includes('timeoutMs: NOTEBOOK_FETCH_TIMEOUT_MS')
    && source.includes('if (!response.ok) {')
    && source.includes('throw new Error(`lsNotebooks HTTP ${response.status}`);');
console.log(`${notebookAbortFallbackOk ? 'PASS' : 'FAIL'} notebook request abort fallback`);
if (!notebookAbortFallbackOk) allPassed = false;
const searchAbortFallbackOk = source.includes('controller = typeof AbortController === "function" ? new AbortController() : null;')
    && docSearchUiSource.includes('export async function runOpenedDocumentContentSearch(this: DocSearchUiHost,\n        keyword: string,\n        signal?: AbortSignal,')
    && docSearchUiSource.includes('export async function runFullTextSearchFallback(this: DocSearchUiHost,\n        keyword: string,\n        signal?: AbortSignal,')
    && source.includes('...(signal ? {signal} : {})')
    && source.includes('const signal = controller?.signal;')
    && source.includes('createLinkedTimeoutSignal(signal, NOTEBOOK_FETCH_TIMEOUT_MS')
    && source.includes('if (controller) this.activeAgentSearchControllers.add(controller);')
    && source.includes('if (controller) this.activeAgentSearchControllers.delete(controller);');
console.log(`${searchAbortFallbackOk ? 'PASS' : 'FAIL'} search and Agent AbortController fallback`);
if (!searchAbortFallbackOk) allPassed = false;

const recentClosedUiOk = source.includes('CLOSED_HISTORY_KEY')
    && source.includes('scheduleRecentClosedSync()')
    && source.includes('syncRecentClosedFromSnapshot(')
    && source.includes('this.eventBus.on("destroy-protyle"')
    && source.includes('entry.source === "closed"')
    && source.includes('this.i18n.clearClosedHistory');
const recentHistorySurfacesOk = ((source + switcherSurfaceSource + mobileSwitcherSurfaceSource).match(/class="sw__history-dd/g) || []).length >= 3
    && source.includes('setupOpenHistoryDropdown(dialog.element.querySelector<HTMLElement>(".sw__history-dd"), closeOverlay)')
    && source.includes('this.setupOpenHistoryDropdown(element.querySelector<HTMLElement>(".sw__history-dd"), refresh)')
    && pluginCss.includes('.sw__history-dd--icon');
if (!recentHistorySurfacesOk) allPassed = false;
console.log(`${recentClosedUiOk ? 'PASS' : 'FAIL'} recent-closed event and recovery wiring`);
if (!recentClosedUiOk) allPassed = false;
const recentClosedLifecycleOk = source.includes('host.lifecycleGeneration = 0')
    && source.includes('this.lifecycleGeneration += 1;')
    && source.includes('const generation = this.lifecycleGeneration;')
    && source.includes('if (generation !== this.lifecycleGeneration) return;')
    && source.includes('this.syncRecentClosedFromSnapshot(generation);');
console.log(`${recentClosedLifecycleOk ? 'PASS' : 'FAIL'} recent-closed delayed lifecycle guard`);
if (!recentClosedLifecycleOk) allPassed = false;
console.log(`${recentHistorySurfacesOk ? 'PASS' : 'FAIL'} recent history shared across three surfaces`);

const recentHistoryActionsOk = source.includes('swHistoryItemMenu')
    && source.includes('historyOpenAction')
    && source.includes('historyRemove')
    && source.includes('item.addEventListener("contextmenu"')
    && source.includes('item.addEventListener("touchstart"')
    && source.includes('this.removeClosedHistoryEntry(entry.rootId || entry.key)');
console.log(`${recentHistoryActionsOk ? 'PASS' : 'FAIL'} recent history right-click and long-press actions`);
if (!recentHistoryActionsOk) allPassed = false;
const recentHistoryMenuLifecycleOk = source.includes('host.activeHistoryMenu = null')
    && source.includes('this.closeHistoryMenu();')
    && source.includes('this.activeHistoryMenu = menu;')
    && source.includes('private closeHistoryMenu()')
    && source.includes('host.historyDropdownClosers = new WeakMap')
    && source.includes('host.historyDropdownCloseSet = new Set')
    && source.includes('this.historyDropdownCloseSet.forEach((close) => close());')
    && source.includes('const previous = this.historyDropdownClosers.get(container);')
    && source.includes('this.historyDropdownClosers.set(container, {close, dispose});')
    && source.includes('this.historyDropdownClosers.get(container)?.close();');
console.log(`${recentHistoryMenuLifecycleOk ? 'PASS' : 'FAIL'} recent history menu lifecycle cleanup`);
if (!recentHistoryMenuLifecycleOk) allPassed = false;
/* 侧栏宿主已迁到 runtime/protyle-sidebar-host.ts；断言跟随符号所在文件。 */
const sidebarHostSource = readSource('runtime/protyle-sidebar-host.ts');
const sidebarHistoryDisposeOk = sidebarHostSource.includes('this.sidebarHistoryDropdownDispose = null')
    && sidebarHostSource.includes('this.sidebarHistoryDropdownDispose?.();')
    && sidebarHostSource.includes('this.sidebarHistoryDropdownDispose = this.bindSidebarToolbarEvents(element, scrollElement, refresh);')
    && sidebarHostSource.includes('const rawDisposeHistoryDropdown = this.setupOpenHistoryDropdown(element.querySelector<HTMLElement>(".sw__history-dd"), refresh);');
console.log(`${sidebarHistoryDisposeOk ? 'PASS' : 'FAIL'} sidebar history dropdown disposal`);
if (!sidebarHistoryDisposeOk) allPassed = false;
const saveUnloadGuardOk = source.includes('host.isUnloading = false')
    && source.includes('this.isUnloading = true;')
    && source.includes('if (this.isUnloading) return;')
    && source.includes('this.isUnloading = false;');
console.log(`${saveUnloadGuardOk ? 'PASS' : 'FAIL'} persistence unload write guard`);
if (!saveUnloadGuardOk) allPassed = false;
const resizeObserverFallbackOk = source.includes('if (typeof ResizeObserver !== "function") {')
    && source.includes('this.sidebarResizeObserver = null;')
    && source.includes('this.sidebarResizeObserver = new ResizeObserver');
console.log(`${resizeObserverFallbackOk ? 'PASS' : 'FAIL'} sidebar ResizeObserver fallback`);
if (!resizeObserverFallbackOk) allPassed = false;
const mutationObserverFallbackOk = source.includes('const observer = typeof MutationObserver === "function" ? new MutationObserver')
    && source.includes('observer?.disconnect();')
    && source.includes('observe(obsTarget');
console.log(`${mutationObserverFallbackOk ? 'PASS' : 'FAIL'} favorite MutationObserver fallback`);
if (!mutationObserverFallbackOk) allPassed = false;
const mobileFirstFrameFallbackOk = mobileSwitcherSource.includes('let readyFrameCancel: (() => void) | null = null;')
    && mobileSwitcherSource.includes('if (typeof requestAnimationFrame === "function") {')
    && mobileSwitcherSource.includes('readyFrameCancel = () => window.clearTimeout(timer);')
    && mobileSwitcherSource.includes('readyFrameCancel?.();');
console.log(`${mobileFirstFrameFallbackOk ? 'PASS' : 'FAIL'} mobile first-frame scheduler fallback`);
if (!mobileFirstFrameFallbackOk) allPassed = false;
const animationFrameHelperOk = source.includes('private scheduleAnimationFrame(callback: FrameRequestCallback): number')
    && source.includes('return window.setTimeout(() => callback(Date.now()), 16);')
    && mobileSwitcherSource.includes('if (overlay.isConnected && !sheet.contains(document.activeElement)) focusSelection()')
    && mobileSwitcherSource.includes('if (sheet.isConnected) sheet.classList.add("sw__mobile-sheet--open")');
console.log(`${animationFrameHelperOk ? 'PASS' : 'FAIL'} mobile transient animation fallback`);
if (!animationFrameHelperOk) allPassed = false;
const documentActionsContractOk = source.includes('openDocumentOnMobile({')
    && source.includes('openDocumentOnDesktop({')
    && fs.existsSync(path.join(REPO, 'src', 'document-actions.ts'));
console.log(`${documentActionsContractOk ? 'PASS' : 'FAIL'} shared document-open command adapter`);
if (!documentActionsContractOk) allPassed = false;
const journalActionContractOk = source.includes('ensureTodayJournalOutcomeAction({')
    && documentActionsSource.includes('openDocumentOnDesktop')
    && fs.existsSync(path.join(REPO, 'src', 'journal-actions.ts'));
console.log(`${journalActionContractOk ? 'PASS' : 'FAIL'} shared journal creation command adapter`);
if (!journalActionContractOk) allPassed = false;
const portalUnloadCleanupOk = source.includes('document.querySelectorAll<HTMLElement>(".sw__mobile-sort-overlay, .sw__mobile-sheet-overlay, .sw-quick-icon-picker-overlay")')
    && source.includes(').forEach((overlay) => overlay.remove());');
console.log(`${portalUnloadCleanupOk ? 'PASS' : 'FAIL'} transient portal unload cleanup`);
if (!portalUnloadCleanupOk) allPassed = false;
const intersectionObserverFallbackOk = source.includes('if (typeof IntersectionObserver !== "function") {')
    && source.includes('this.renderThumbBatch(list, batch);')
    && source.includes('const observer = new IntersectionObserver');
console.log(`${intersectionObserverFallbackOk ? 'PASS' : 'FAIL'} thumbnail IntersectionObserver fallback`);
if (!intersectionObserverFallbackOk) allPassed = false;

Promise.resolve().then(async () => {
    const opened = [];
    const openResultCompat = isDocumentOpenSuccess(undefined)
        && isDocumentOpenSuccess(true)
        && isDocumentOpenSuccess('success')
        && !isDocumentOpenSuccess('cancelled');
    const logger = {warn: (...args) => opened.push(args[0])};
    const mobileOk = await openDocumentOnMobile({
        rootId: '20260906120000-aaaaaaa',
        tabs: {open: async () => 'success'},
        openTab: async () => { throw new Error('fallback must not run'); },
        logger,
    });
    const fallbackOk = await openDocumentOnMobile({
        rootId: '20260906120001-bbbbbbb',
        tabs: {},
        openTab: async () => undefined,
        logger,
    });
    const desktopOk = await openDocumentOnDesktop({
        rootId: '20260906120002-ccccccc',
        openTab: async () => undefined,
        logger,
    });
    const desktopCalls = [];
    const desktopHitFallback = await openDocumentOnDesktop({
        rootId: '20260906120004-eeeeeee',
        hitId: '20260906120005-fffffff',
        openTab: async (options) => {
            desktopCalls.push(options.doc);
            if (desktopCalls.length === 1) throw new Error('stale hit');
        },
        logger,
    });
    const rejected = await openDocumentOnMobile({
        rootId: '20260906120003-ddddddd',
        tabs: {open: async () => 'cancelled'},
        openTab: async () => { throw new Error('fallback must not run'); },
        logger,
    });
    const journalId = await ensureTodayJournal({
        notebook: 'box-a',
        fetchImpl: async (endpoint, options) => ({
            ok: endpoint === '/api/filetree/createDailyNote'
                && options?.body === JSON.stringify({notebook: 'box-a'}),
            json: async () => ({code: 0, data: {id: '20260906120006-ggggggg'}}),
        }),
        logger,
    });
    const journalFailure = await ensureTodayJournal({
        notebook: 'box-a',
        fetchImpl: async () => { throw new Error('offline'); },
        logger,
    });
const documentActionsOk = openResultCompat && mobileOk && fallbackOk && desktopOk && desktopHitFallback
        && desktopCalls[0]?.id === '20260906120005-fffffff'
        && desktopCalls[0]?.action?.[0] === 'cb-get-scroll'
        && desktopCalls[1]?.id === '20260906120004-eeeeeee'
        && !rejected;
    const journalActionOk = journalId === '20260906120006-ggggggg' && journalFailure === null;
    console.log(`${documentActionsOk ? 'PASS' : 'FAIL'} document-open command behavior`);
    console.log(`${journalActionOk ? 'PASS' : 'FAIL'} journal creation command behavior`);
    process.exit(allPassed && documentActionsOk && journalActionOk ? 0 : 1);
}).catch((error) => {
    console.error('FAIL document-open command behavior', error);
    process.exit(1);
});
