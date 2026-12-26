#!/usr/bin/env node
// End-to-end harness: execute the built HTML's real script blocks in a Node VM
// with a browser-like environment, then prove Aether code actually ran.
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'studio', 'Aether-Nexus.html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
if (blocks.length !== 4) { console.error('expected 4 script blocks, got ' + blocks.length); process.exit(1); }

const outLog = [];
function elStub(id) {
  const s = {
    id, style: {}, dataset: {}, className: '', textContent: '', innerHTML: '', value: '', disabled: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild(c) { if (c && c._txt) outLog.push(c._txt); return c; },
    removeChild() {}, insertBefore(c) { return c; }, remove() {},
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute: () => null,
    querySelector: () => elStub(id + '-q'), querySelectorAll: () => [],
    focus() {}, click() {}, blur() {}, scrollTo() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 800, bottom: 500, width: 800, height: 500, x: 0, y: 0 }),
    getContext: () => ctxStub(),
    play() {}, pause() {}, setPointerCapture() {},
  };
  return s;
}
function ctxStub() {
  const base = { canvas: null, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', globalAlpha: 1, shadowBlur: 0, shadowColor: '' };
  return new Proxy(base, { get(t, p) { if (p in t) return t[p]; return () => undefined; }, set(t, p, v) { t[p] = v; return true; } });
}
const elements = new Map();
function getById(id) { if (!elements.has(id)) elements.set(id, elStub(id)); return elements.get(id); }

const ctx = {
  console, performance, Date, Math, JSON, Promise, Map, Set, Float64Array, Float32Array, BigInt,
  String, Number, Boolean, Object, Array, RegExp, Error, Infinity, NaN, isNaN, parseInt, parseFloat,
  TextEncoder, TextDecoder, Blob, URL, WebAssembly, AbortController, crypto, atob, btoa, escape, unescape,
  setTimeout, clearTimeout, setInterval: () => 1, clearInterval,
  requestAnimationFrame: () => 1,
  document: {
    getElementById: getById,
    createElement: (t) => { const e = elStub('new-' + t); if (t === 'div') { Object.defineProperty(e, '_txt', { get() { return e.textContent; } }); } return e; },
    createTextNode: (t) => ({ _txt: String(t) }),
    addEventListener() {}, querySelectorAll: () => [], querySelector: () => elStub('qs'),
    head: { appendChild() {} }, documentElement: { setAttribute() {}, getAttribute: () => null },
    body: elStub('body'), title: '', readyState: 'complete',
  },
  navigator: { userAgent: 'nexus-harness', gpu: undefined },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {}, clear() {} },
  BroadcastChannel: function () { this.onmessage = null; this.postMessage = () => {}; },
  fetch: () => Promise.reject(new Error('OFFLINE')),
  MediaRecorder: undefined,
  addEventListener() {}, removeEventListener() {},
  open() {}, alert() {}, confirm: () => true, prompt: () => '',
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
ctx.window.document = ctx.document; ctx.window.localStorage = ctx.localStorage;
ctx.innerWidth = 1200; ctx.innerHeight = 800;
vm.createContext(ctx);

(async () => {
  for (let i = 0; i < blocks.length; i++) {
    try { vm.runInContext(blocks[i], ctx, { filename: 'nexus-' + i + '.js', timeout: 40000 }); console.log('ran script[' + i + ']'); }
    catch (e) { console.error('script[' + i + '] ERROR: ' + (e && e.stack || e)); process.exit(1); }
  }
  await new Promise((r) => setTimeout(r, 2500));
  const q = (s) => vm.runInContext(s, ctx);
  const code = 'fn fib(n) -> n < 2 ? n : fib(n - 1) + fib(n - 2)\nprint "HARNESS_OK " + str(convolve([1,2,3,4],[1,1]))\nprint "FIB " + str(fib(12))';
  const r = q('AetherLang.run(' + JSON.stringify(code) + ')');
  const out = ((r && r.output) || []).join('\n');
  console.log('--- in-browser interpreter result ---\n' + out);
  const checks = [
    ['AetherLang defined', q('typeof AetherLang') === 'object'],
    ['KÆ defined', q('typeof KÆ') === 'object'],
    ['browser interpreter ran', !!(r && r.ok)],
    ['convolve builtin works', /HARNESS_OK \[3,\s*5,\s*7\]/.test(out)],
    ['fib computed in browser', out.includes('FIB 144')],
    ['LIBRARY_AE embedded', q('typeof LIBRARY_AE') === 'string' && q('LIBRARY_AE.length') > 20000],
  ];
  let bad = 0;
  for (const [name, ok] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) bad++; }
  process.exit(bad ? 1 : 0);
})();
