// Loads front-end scripts (written for the Electron renderer) into a Node VM
// with a minimal browser-like environment, so their functions can be tested.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');

function createContext(extra = {}) {
    const noop = () => {};
    const storage = new Map();
    const elementStub = () => ({
        style: {}, classList: { add: noop, remove: noop, contains: () => false },
        appendChild: noop, addEventListener: noop, setAttribute: noop, querySelector: () => null,
        querySelectorAll: () => [], getContext: () => null, remove: noop,
    });
    const ctx = {
        console: { log: noop, info: noop, warn: noop, error: noop, debug: noop },
        atob, btoa, Blob, TextEncoder, TextDecoder, setTimeout, clearTimeout,
        navigator: { userAgent: 'node-test' },
        localStorage: {
            getItem: k => (storage.has(k) ? storage.get(k) : null),
            setItem: (k, v) => storage.set(k, String(v)),
            removeItem: k => storage.delete(k),
        },
        sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
        document: {
            createElement: elementStub, getElementById: () => null, querySelector: () => null,
            querySelectorAll: () => [], addEventListener: noop,
            head: { appendChild: noop }, body: { appendChild: noop },
        },
        notify: { success: noop, error: noop, warning: noop, info: noop },
        ...extra,
    };
    ctx.window = ctx;
    ctx.addEventListener = noop;
    vm.createContext(ctx);
    return ctx;
}

function loadScript(ctx, relativePath) {
    const file = path.join(ROOT, relativePath);
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
}

module.exports = { ROOT, createContext, loadScript };
