const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createDisposerRegistry, DisposerRegistry } = require("../src/core/disposer/disposer-registry");
const { toDisposable } = require("../src/core/disposer/disposable");

test("DisposerRegistry: LIFO reverse order execution contract", () => {
    const registry = createDisposerRegistry();
    const order = [];

    registry.registerFn(() => order.push(1));
    registry.registerFn(() => order.push(2));
    registry.registerFn(() => order.push(3));

    registry.dispose();

    // 严格 LIFO: 3, 2, 1
    assert.deepEqual(order, [3, 2, 1]);
});

test("DisposerRegistry: tree cascade disposal in reverse order", () => {
    const parent = createDisposerRegistry();
    const child1 = parent.createChild();
    const child2 = parent.createChild();
    const order = [];

    parent.registerFn(() => order.push("parent"));
    child1.registerFn(() => order.push("child1"));
    child2.registerFn(() => order.push("child2"));

    parent.dispose();

    // Children are disposed before parent, and child2 before child1 (LIFO)
    assert.deepEqual(order, ["child2", "child1", "parent"]);
    assert.equal(child1.isDisposed, true);
    assert.equal(child2.isDisposed, true);
    assert.equal(parent.isDisposed, true);
});

test("DisposerRegistry: Set deduplication contract", () => {
    const registry = createDisposerRegistry();
    let count = 0;
    const disposable = {
        dispose: () => { count++; }
    };

    registry.register(disposable);
    registry.register(disposable); // Duplicate registration
    registry.register(disposable); // Duplicate registration

    registry.dispose();

    // Only disposed once
    assert.equal(count, 1);
});

test("DisposerRegistry: exception isolation ensures all cleanups run", () => {
    const registry = createDisposerRegistry();
    const executed = [];

    registry.registerFn(() => {
        executed.push("first");
    });

    registry.registerFn(() => {
        executed.push("failing");
        throw new Error("disposal error");
    });

    registry.registerFn(() => {
        executed.push("third");
    });

    // Should not throw and must run all other disposables
    assert.doesNotThrow(() => {
        registry.dispose();
    });

    assert.deepEqual(executed, ["third", "failing", "first"]);
});

test("DisposerRegistry: multiple dispose calls are idempotent", () => {
    const registry = createDisposerRegistry();
    let count = 0;

    registry.registerFn(() => {
        count++;
    });

    assert.equal(registry.isDisposed, false);
    registry.dispose();
    assert.equal(registry.isDisposed, true);
    assert.equal(count, 1);

    // Repeated dispose has zero side effects
    registry.dispose();
    registry.dispose();
    assert.equal(count, 1);
});

test("DisposerRegistry: registering onto disposed registry executes immediately", () => {
    const registry = createDisposerRegistry();
    registry.dispose();

    let executed = false;
    registry.registerFn(() => {
        executed = true;
    });

    assert.equal(executed, true);
});

test("DisposerRegistry: trackListener cleans up event listeners", () => {
    const registry = createDisposerRegistry();
    let listenerCalled = 0;
    const handler = () => { listenerCalled++; };

    class MockTarget {
        constructor() { this.listeners = new Map(); }
        addEventListener(evt, fn) {
            const list = this.listeners.get(evt) || [];
            list.push(fn);
            this.listeners.set(evt, list);
        }
        removeEventListener(evt, fn) {
            const list = this.listeners.get(evt) || [];
            const idx = list.indexOf(fn);
            if (idx >= 0) list.splice(idx, 1);
        }
        dispatch(evt) {
            const list = this.listeners.get(evt) || [];
            for (const fn of list) fn();
        }
    }

    const target = new MockTarget();
    registry.trackListener(target, "click", handler);

    target.dispatch("click");
    assert.equal(listenerCalled, 1);

    registry.dispose();

    target.dispatch("click");
    assert.equal(listenerCalled, 1); // Not called after dispose
});

test("DisposerRegistry: trackTimer cancels active timers", async () => {
    const registry = createDisposerRegistry();
    let timerFired = false;

    const timerId = setTimeout(() => {
        timerFired = true;
    }, 50);

    registry.trackTimer(timerId);
    registry.dispose();

    await new Promise((resolve) => setTimeout(resolve, 80));
    assert.equal(timerFired, false);
});
