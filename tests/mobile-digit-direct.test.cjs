const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const {JSDOM} = require('jsdom');
const {readSourceFile} = require('./source-scan.cjs');
const {isImeComposing} = require('../src/libs/core/lv-ime.ts');

// MC-SPEED-01：移动端搜索结果 1–9 数字角标此前没有键盘通路（仅桌面 SwitcherKeyboardNavRuntime
// 绑定 .sw__scroll）。移动工具栏绑定后：滚动区/结果行聚焦按 1–9 直达并关闭；搜索框内输入数字
// 不被拦截；无文档命中时回退页签卡数字直达。
const source = readSourceFile('src/mobile-switcher-ui.ts');
const ast = ts.createSourceFile('mobile-switcher-ui.ts', source, ts.ScriptTarget.Latest, true);
const functions = ast.statements.filter((node) => ts.isFunctionDeclaration(node) && node.name?.text === 'bindMobileSwitcherToolbarActions');
assert.equal(functions.length, 1, 'the fixture must execute the production bindMobileSwitcherToolbarActions');
const compiled = ts.transpileModule(functions[0].getText(ast).replace(/^export\s+/, ''), {
    compilerOptions: {target: ts.ScriptTarget.ES2020},
}).outputText;

function fixture({docHit = true, cardHit = true} = {}) {
    const dom = new JSDOM('<!doctype html><body></body>');
    const document = dom.window.document;
    const root = document.createElement('div');
    root.innerHTML = '<div class="b3-dialog__container"><div class="sw__mobile"><div class="sw__mobile-toolbar">'
        + '<input class="sw__search"><button class="sw__sort-btn">Sort</button>'
        + '<select class="sw__sort"><option value="mru">MRU</option><option value="layout">Layout</option></select>'
        + '<button class="sw__mobile-close-btn">Close</button></div>'
        + '<div class="sw__scroll" tabindex="0">'
        + '<div class="sw__group"><div class="sw__card" data-tab-id="tab-1" data-sw-digit="1" tabindex="0">Tab card</div></div>'
        + '<div class="sw__doc-results"><div class="sw__doc-grid">'
        + '<button class="sw__doc-item" data-sw-doc-key="doc-1" data-sw-digit="1">First doc</button>'
        + '<button class="sw__doc-item" data-sw-doc-key="doc-2" data-sw-digit="2">Second doc</button>'
        + '</div></div></div></div></div>';
    document.body.appendChild(root);
    const scroll = root.querySelector('.sw__scroll');
    const input = root.querySelector('.sw__search');
    const select = root.querySelector('.sw__sort');
    const card = root.querySelector('.sw__card');
    const calls = {docDigit: [], cardActivate: [], closed: 0, disposedFilter: 0};
    const dialog = {element: root, destroy: () => {calls.closed++;}};
    const closeOverlay = () => dialog.destroy();
    const host = {
        i18n: {setSortBy: 'Sort', sortMru: 'Recent', sortLayout: 'Layout', sortLayoutDesc: 'Layout desc', sortUpdatedDesc: 'Updated', sortTitleAsc: 'A-Z', sortTitleDesc: 'Z-A', close: 'Close'},
        isMobile: true,
        applySearch: () => {},
        bindSearchInputComposition: () => {},
        scheduleAnimationFrame: () => 0,
        activateDocItemByDigit: (scrollEl, key, close) => {
            if (!docHit) return false;
            const row = Array.from(scrollEl.querySelectorAll('.sw__doc-item')).find((el) => el.dataset.swDigit === key);
            if (!row) return false;
            calls.docDigit.push({key, row: row.dataset.swDocKey, close});
            close();
            return true;
        },
        activateCardByElement: (target, close) => {
            if (!cardHit || !target) return;
            calls.cardActivate.push({tabId: target.dataset.tabId, close});
            close();
        },
    };
    const api = new Function('document', 'window', 'HTMLElement', 'Event', 'bindDocSearchFilter', 'requestAnimationFrame', 'cancelAnimationFrame', 'disposeDocSearchSession', 'hasDocSearchFilter', 'FAB_HIDE_DELAY_MS', 'MESSAGE_DEFAULT_MS', 'logger', 'showMessage', 'getComputedStyle', 'isImeComposing', compiled + '\nreturn {bindMobileSwitcherToolbarActions};')(
        document, dom.window, dom.window.HTMLElement, dom.window.Event,
        () => () => {calls.disposedFilter++;},
        () => 0, () => {}, () => {}, () => false,
        200, 5000, {warn() {}}, () => {},
        dom.window.getComputedStyle,
        isImeComposing,
    );
    scroll.dataset.swDocSearchQuery = 'de';
    const dispose = api.bindMobileSwitcherToolbarActions.call(host, dialog, input, select, scroll, closeOverlay, () => {});
    const key = (k, opts = {}, target = document.activeElement) => {
        const event = new dom.window.KeyboardEvent('keydown', {key: k, bubbles: true, cancelable: true, ...opts});
        target.dispatchEvent(event);
        return event;
    };
    return {dom, document, root, scroll, input, card, calls, dispose, key, host};
}

test('mobile digit direct: focused scroll area / result row activates the numbered doc result and closes', () => {
    const f = fixture();
    try {
        f.scroll.focus();
        const event = f.key('1');
        assert.equal(event.defaultPrevented, true, 'digit should be consumed by the scroll area handler');
        assert.deepEqual(f.calls.docDigit.map((c) => [c.key, c.row]), [['1', 'doc-1']]);
        assert.equal(f.calls.closed, 1);
        assert.equal(f.calls.cardActivate.length, 0, 'doc results win over tab cards while a query is active');

        // 聚焦到具体结果行（button.sw__doc-item）同样直达
        const second = f.scroll.querySelector('[data-sw-digit="2"]');
        second.focus();
        const event2 = f.key('2', {}, second);
        assert.equal(event2.defaultPrevented, true);
        assert.deepEqual(f.calls.docDigit.map((c) => [c.key, c.row]), [['1', 'doc-1'], ['2', 'doc-2']]);
    } finally {f.dispose(); f.dom.window.close();}
});

test('mobile digit direct: typing digits inside the search input is never intercepted', () => {
    const f = fixture();
    try {
        f.input.focus();
        const event = f.key('1', {}, f.input);
        assert.equal(event.defaultPrevented, false, 'input keeps native digit typing');
        assert.equal(f.calls.docDigit.length, 0);
        assert.equal(f.calls.cardActivate.length, 0);
        assert.equal(f.calls.closed, 0);
    } finally {f.dispose(); f.dom.window.close();}
});

test('mobile digit direct: falls back to the numbered tab card when no doc result matches, skipping hidden cards', () => {
    const f = fixture({docHit: false});
    try {
        f.scroll.focus();
        // 隐藏/折叠的卡不触发
        f.card.closest('.sw__group').classList.add('sw__group--collapsed');
        const hidden = f.key('1');
        assert.equal(hidden.defaultPrevented, false);
        assert.equal(f.calls.cardActivate.length, 0);
        f.card.closest('.sw__group').classList.remove('sw__group--collapsed');
        f.card.classList.add('fn__none');
        const gone = f.key('1');
        assert.equal(gone.defaultPrevented, false);
        f.card.classList.remove('fn__none');
        const event = f.key('1');
        assert.equal(event.defaultPrevented, true);
        assert.deepEqual(f.calls.cardActivate.map((c) => c.tabId), ['tab-1']);
        assert.equal(f.calls.closed, 1);
        // 未编号的数字不处理
        const none = f.key('9');
        assert.equal(none.defaultPrevented, false);
        assert.equal(f.calls.cardActivate.length, 1);
    } finally {f.dispose(); f.dom.window.close();}
});

test('mobile digit direct: modifiers, IME composition and non-digit keys are ignored; disposer detaches listener', () => {
    const f = fixture();
    try {
        f.scroll.focus();
        assert.equal(f.key('1', {ctrlKey: true}).defaultPrevented, false);
        assert.equal(f.key('1', {metaKey: true}).defaultPrevented, false);
        assert.equal(f.key('1', {altKey: true}).defaultPrevented, false);
        assert.equal(f.key('!', {shiftKey: true}).defaultPrevented, false);
        const composing = new f.dom.window.KeyboardEvent('keydown', {key: '1', bubbles: true, cancelable: true});
        Object.defineProperty(composing, 'isComposing', {value: true});
        f.scroll.dispatchEvent(composing);
        assert.equal(composing.defaultPrevented, false);
        assert.equal(f.key('0').defaultPrevented, false);
        assert.equal(f.calls.docDigit.length, 0);

        f.dispose();
        assert.equal(f.key('1').defaultPrevented, false, 'listener removed with toolbar disposer');
        assert.equal(f.calls.docDigit.length, 0);
    } finally {f.dom.window.close();}
});
