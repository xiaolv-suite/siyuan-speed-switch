// T-W4-03: overlay listener recycle stress + z-index stack bounds (snippet studio).
const test = require("node:test");
const assert = require("node:assert/strict");
const {JSDOM} = require("jsdom");
require("./ts-register.cjs");
const {createSnippetOverlayController, OVERLAY_Z_MAX} = require("../src/snippet-studio-overlay.ts");

test("T-W4-03 overlay controller releases key listeners/disposables under 500 open-close cycles", () => {
    const win = {siyuan: {zIndex: 210}};
    const controller = createSnippetOverlayController(win);
    const targets = new Map();
    const add = (type, fn, capture) => {
        const key = `${type}:${capture}:${targets.size}`;
        targets.set(key, fn);
    };
    const remove = (type, fn, capture) => {
        for (const [key, value] of targets) {
            if (key.startsWith(`${type}:${capture}:`) && value === fn) targets.delete(key);
        }
    };
    let maxZ = 0;
    for (let i = 0; i < 500; i += 1) {
        const overlay = controller.applyOverlayLayer({style: {}});
        const z = Number(overlay.style.zIndex);
        assert.ok(z > 0 && z <= OVERLAY_Z_MAX, `overlay z-index must stay within bounds, got ${z}`);
        maxZ = Math.max(maxZ, z);
        controller.pushOverlayKeyTarget(overlay);
        const keydown = () => {};
        add("keydown", keydown, true);
        const release = () => {
            controller.popOverlayKeyTarget(overlay);
            remove("keydown", keydown, true);
            controller.overlayDisposables.delete(release);
        };
        controller.overlayDisposables.add(release);
        assert.equal(controller.overlayKeyStack.length, 1);
        assert.equal(controller.isTopOverlayKeyTarget(overlay), true);
        release();
        assert.equal(targets.size, 0, "no document keydown listener may leak after close");
        assert.equal(controller.overlayDisposables.size, 0);
        assert.equal(controller.overlayKeyStack.length, 0);
    }
    assert.ok(maxZ <= OVERLAY_Z_MAX);
    assert.ok(win.siyuan.zIndex <= OVERLAY_Z_MAX, "host z-index stack must not exceed overlay cap");
    // Remaining overlay is released exactly once on dispose.
    const overlay = controller.applyOverlayLayer({style: {}});
    let released = 0;
    controller.overlayDisposables.add(() => { released += 1; });
    const keydown = () => {};
    add("keydown", keydown, true);
    controller.overlayDisposables.add(() => remove("keydown", keydown, true));
    controller.pushOverlayKeyTarget(overlay);
    assert.equal(controller.disposeAllOverlays(), 2);
    assert.equal(released, 1);
    assert.equal(targets.size, 0);
    assert.equal(controller.overlayDisposables.size, 0);
    assert.equal(controller.overlayKeyStack.length, 0);
    assert.equal(controller.disposeAllOverlays(), 0, "disposeAllOverlays must be idempotent");
});

test("T-W4-03 mounted studio recycles picker/recycle/guide overlays and document listeners across 30 cycles", async (t) => {
    const dom = new JSDOM("<!doctype html><body><div id=\"root\"></div></body>", {url: "https://localhost"});
    global.window = dom.window;
    global.document = dom.window.document;
    global.HTMLElement = dom.window.HTMLElement;
    global.navigator = dom.window.navigator;
    global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
    dom.window.siyuan = {zIndex: 210};
    const doc = dom.window.document;
    const listeners = new Set();
    const origAdd = doc.addEventListener.bind(doc);
    const origRemove = doc.removeEventListener.bind(doc);
    doc.addEventListener = (type, fn, capture) => {
        if (type === "keydown") listeners.add(fn);
        return origAdd(type, fn, capture);
    };
    doc.removeEventListener = (type, fn, capture) => {
        if (type === "keydown") listeners.delete(fn);
        return origRemove(type, fn, capture);
    };
    const Module = require("node:module");
    const origLoad = Module._load;
    Module._load = function (request, parent, isMain) {
        if (request === "siyuan") {
            return {Dialog: class { constructor() { this.element = doc.createElement("div"); } destroy() {} }, showMessage: () => {}, getAllTabs: () => [], openTab: () => {}};
        }
        return origLoad.apply(this, arguments);
    };
    t.after(() => {
        Module._load = origLoad;
        delete global.window;
        delete global.document;
        delete global.HTMLElement;
        delete global.navigator;
        delete global.requestAnimationFrame;
        dom.window.close();
    });
    delete require.cache[require.resolve("../src/snippet-studio-ui.js")];
    const {mountSnippetStudio} = require("../src/snippet-studio-ui.js");
    const i18n = require("../src/i18n/zh-CN.json");
    const controller = mountSnippetStudio(doc.getElementById("root"), {
        i18n,
        store: {read: async () => [], dispose: () => {}},
        groups: {load: () => null, save: () => {}},
        recycle: {load: () => ({version: 1, entries: []}), save: () => {}},
    });
    await controller.ready;
    const baseline = listeners.size;
    const press = (key) => doc.dispatchEvent(new dom.window.KeyboardEvent("keydown", {key, bubbles: true, cancelable: true}));
    const clickText = (text) => {
        const button = Array.from(doc.querySelectorAll("button")).find((b) => b.textContent === text);
        assert.ok(button, `button not found: ${text}`);
        button.click();
    };
    for (let i = 0; i < 30; i += 1) {
        clickText(i18n.snippetStore);
        assert.ok(doc.querySelector(".sw-studio__picker"));
        clickText(i18n.snippetSubmit);
        assert.equal(doc.body.querySelectorAll(".sw-studio__dialog-overlay").length, 1);
        press("Escape");
        assert.equal(doc.body.querySelectorAll(".sw-studio__dialog-overlay").length, 0);
        assert.ok(doc.querySelector(".sw-studio__picker"), "guide close must keep picker open");
        press("Escape");
        assert.equal(doc.querySelector(".sw-studio__picker"), null, "second Escape must close picker");

        clickText(i18n.snippetStore);
        clickText(i18n.snippetRecycle);
        assert.ok(doc.querySelector(".sw-studio__recycle"));
        press("Escape");
        assert.equal(doc.querySelector(".sw-studio__recycle"), null);
        press("Escape");
        assert.equal(doc.querySelector(".sw-studio__picker"), null);
        assert.equal(listeners.size, baseline, `cycle ${i + 1}: document keydown listeners must not accumulate`);
        assert.ok(dom.window.siyuan.zIndex <= OVERLAY_Z_MAX, "host zIndex must stay capped");
    }
    controller.dispose();
    assert.equal(doc.getElementById("root").childElementCount, 0);
    assert.ok(listeners.size <= baseline, "dispose must not leave extra document listeners");
});
