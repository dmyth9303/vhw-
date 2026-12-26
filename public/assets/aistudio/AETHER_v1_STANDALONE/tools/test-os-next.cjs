#!/usr/bin/env node
// End-to-end harness for AetherOS Next: boots the built HTML in a browser-like
// VM, then exercises the engine, convolution, LLM fusion and window manager.
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'os', 'AetherOS-Next.html');
let html = fs.readFileSync(target, 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
if (blocks.length !== 5) { console.error('expected 5 script blocks, got ' + blocks.length); process.exit(1); }

function elStub(id) {
  const qcache = {};
  const s = {
    id, style: { cssText: '' }, dataset: {}, className: '', textContent: '', innerHTML: '', value: '', disabled: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    children: [],
    appendChild(c) {
      this.children.push(c);
      if (c && c.innerHTML) this.innerHTML += String(c.innerHTML);
      else if (c && c.textContent) this.innerHTML += String(c.textContent);
      return c;
    },
    removeChild() {}, insertBefore(c) { return c; }, remove() {},
    addEventListener() {}, removeEventListener() {},
    setAttribute(k, v) { this._attrs = this._attrs || {}; this._attrs[k] = String(v); },
    getAttribute(k) { return (this._attrs || {})[k] || null; },
    querySelector(sel) { if (!qcache[sel]) qcache[sel] = elStub(id + sel); return qcache[sel]; }, querySelectorAll: () => [],
    focus() {}, click() {}, blur() {}, play() {}, pause() {}, setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 900, bottom: 600, width: 900, height: 600, x: 0, y: 0 }),
    getContext: () => ctxStub(), clientWidth: 900, clientHeight: 600, width: 600, height: 400,
  };
  return s;
}
function ctxStub() {
  const base = { canvas: null, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', globalAlpha: 1, shadowBlur: 0, shadowColor: '' };
  return new Proxy(base, { get(t, p) { if (p in t) return t[p]; return (a, b, c, d) => {
    if (p === 'createRadialGradient' || p === 'createLinearGradient') return { addColorStop() {} };
    if (p === 'measureText') return { width: 10 };
    return undefined;
  }; }, set(t, p, v) { t[p] = v; return true; } });
}
const elements = new Map();
function getById(id) { if (!elements.has(id)) elements.set(id, elStub(id)); return elements.get(id); }
const ctx = {
  console, performance, Date, Math, JSON, Promise, Map, Set, Float64Array, Float32Array, BigInt,
  String, Number, Boolean, Object, Array, RegExp, Error, Infinity, NaN, isNaN, parseInt, parseFloat,
  TextEncoder, TextDecoder, Blob, URL, WebAssembly, AbortController, crypto, atob, btoa, escape, unescape,
  setTimeout, clearTimeout, setInterval: () => 1, clearInterval, requestAnimationFrame: () => 1,
  addEventListener() {}, removeEventListener() {}, open() {}, alert() {}, confirm: () => true,
  innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
  document: {
    getElementById: getById,
    createElement: (t) => elStub('new-' + t),
    createTextNode: (t) => ({ textContent: String(t) }),
    addEventListener() {}, querySelectorAll: () => [], querySelector: () => elStub('qs'),
    head: { appendChild() {} }, documentElement: { setAttribute() {}, getAttribute: () => null },
    body: elStub('body'), title: '', readyState: 'complete',
  },
  navigator: { userAgent: 'os-harness', gpu: undefined },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {}, clear() {} },
  BroadcastChannel: function () { this.onmessage = null; this.postMessage = () => {}; },
  fetch: () => Promise.reject(new Error('OFFLINE')),
  MediaRecorder: undefined,
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
ctx.window.document = ctx.document; ctx.window.localStorage = ctx.localStorage;
vm.createContext(ctx);

(async () => {
  for (let i = 0; i < blocks.length; i++) {
    try { vm.runInContext(blocks[i], ctx, { filename: 'os-script-' + i + '.js', timeout: 60000 }); console.log('ran script[' + i + ']'); }
    catch (e) { console.error('script[' + i + '] ERROR: ' + (e && e.stack || e)); process.exit(1); }
  }
  const q = (s) => vm.runInContext(s, ctx);
  await new Promise((r) => setTimeout(r, 1200));

  await new Promise((resolve) => {
    q('__AETHER_OS__.loadEngine(function(){})');
    const t = setInterval(() => { if (q('__AETHER_OS__.engineLoaded()')) { clearInterval(t); resolve(); } }, 100);
    setTimeout(() => { clearInterval(t); resolve(); }, 60000);
  });

  const ev = (code) => q('AetherLang.run(' + JSON.stringify(code) + ')');
  const r1 = ev('presetNames()');
  const r2 = ev('convolve2D(testPattern(4,4),kernelPreset(1),"reflect",1,1)');
  const r3 = ev('convolve([1,2,3,4],[1,1])');
  q("__AETHER_OS__.launch('conv')");
  q("__AETHER_OS__.launch('d myth')");
  q("__AETHER_OS__.launch('apk')");
  const wins = q('Object.keys(__AETHER_OS__.WM.wins).join(",")');
  const chrome = q("__AETHER_OS__.WM.wins['apk'].el.innerHTML");
  const apkBody = q("__AETHER_OS__.WM.wins['apk'].body.innerHTML");
  const dmChrome = q("__AETHER_OS__.WM.wins['d myth'].el.innerHTML");
  q("__AETHER_OS__.applySnap('apk','left')");
  const snapped = q("parseFloat(__AETHER_OS__.WM.wins['apk'].el.style.width)");
  const snappedLeft = q("parseFloat(__AETHER_OS__.WM.wins['apk'].el.style.left)");
  q("__AETHER_OS__.applySnap('apk','restore')");
  q("__AETHER_OS__.WM.wins['apk'].el.style.left='5000px';__AETHER_OS__.WM.wins['apk'].el.style.top='5000px';__AETHER_OS__.WM.wins['apk'].el.style.width='2000px';__AETHER_OS__.clampWin(__AETHER_OS__.WM.wins['apk'].el)");
  const clampedW = q("parseFloat(__AETHER_OS__.WM.wins['apk'].el.style.width)");
  const clampedL = q("parseFloat(__AETHER_OS__.WM.wins['apk'].el.style.left)");
  await new Promise((r) => setTimeout(r, 300));
  q("__AETHER_OS__.WM.wins['apk'].body.querySelector('#aBuild2').onclick()");
  await new Promise((r) => setTimeout(r, 5000));
  const arts = q("__AETHER_OS__.WM.wins['apk'].body.querySelector('#aArts').innerHTML");
  const apkState = q("__AETHER_OS__.WM.wins['apk'].body.querySelector('#aState').textContent");
  q("__AETHER_OS__.closeWin('apk')");
  const apkClosed = q("!('apk' in __AETHER_OS__.WM.wins)");
  const st = q('__AETHER_OS__.engineStatus()');
  console.log('engine status: ' + JSON.stringify(st) + ' loaded=' + q('__AETHER_OS__.engineLoaded()'));

  const checks = [
    ['AetherLang present', q('typeof AetherLang') === 'object'],
    ['KÆ present', q('typeof KÆ') === 'object'],
    ['LIBRARY_AE embedded', q('typeof LIBRARY_AE') === 'string' && q('LIBRARY_AE.length') > 20000],
    ['ENGINE_SRC embedded', q('typeof ENGINE_SRC') === 'string' && q('ENGINE_SRC.length') > 30000],
    ['19 OS apps registered', q('__AETHER_OS__.APPS.length') >= 19],
    ['engine self-test all pass', st && st.total >= 40 && st.passed === st.total],
    ['kernel presets work', !!(r1 && r1.ok) && r1.result.length === 9],
    ['2D convolution works', !!(r2 && r2.ok)],
    ['LLM convolution kernel works', !!(r3 && r3.ok)],
    ['conv window launched', wins.includes('conv')],
    ['D-Myth window launched', wins.includes('d myth')],
    ['window has 5 controls (min/snap/max/close)', ['min', 'left', 'right', 'max', 'close'].every((a) => chrome.includes('data-a="' + a + '"'))],
    ['window has 8 resize handles', (chrome.match(/class="rz /g) || []).length === 8],
    ['APK console tabs present', ['1 SOURCE', '2 BUILD', '3 ARTIFACTS', '4 LOG'].every((s) => apkBody.includes(s))],
    ['APK console has source editor + stages', apkBody.includes('apkedit') && apkBody.includes('aStages')],
    ['D-Myth uses managed window', ['min', 'left', 'right', 'max', 'close'].every((a) => dmChrome.includes('data-a="' + a + '"'))],
    ['snap-left halves width', snapped > 400 && snapped < 470 && snappedLeft <= 10],
    ['clamp keeps window on screen', clampedW <= 900 && clampedL >= 0 && clampedL <= 12],
    ['APK pipeline produced artifacts', String(arts).includes('app.wasm') && String(arts).includes('AndroidManifest.xml')],
    ['APK pipeline completed', String(apkState).includes('built')],
    ['close removes window', apkClosed],
  ];

  ['sys', 'network', 'bluetooth', 'automation', 'editor', 'notes', 'chat', 'inspect', 'forge', 'agent', 'quantum', 'settings'].forEach((id) => q("__AETHER_OS__.launch('" + id + "')"));
  const launched = q('Object.keys(__AETHER_OS__.WM.wins).join(",")');
  const convBody = q("__AETHER_OS__.WM.wins['conv'].body.innerHTML");
  const btBody = q("__AETHER_OS__.WM.wins['bluetooth'].body.innerHTML");
  const setBody = q("__AETHER_OS__.WM.wins['settings'].body.innerHTML");
  const deskIcons = q("document.getElementById('icons').children.length");
  q("__AETHER_OS__.notify('harness','notification test')");
  const notifs = q('__AETHER_OS__.SYS.notifs.length');
  q("__AETHER_OS__.setTheme('light',true)");
  const themed = q("document.body.getAttribute('data-theme')");
  const session = JSON.parse(q("JSON.stringify(__AETHER_OS__.saveSession())"));
  q("__AETHER_OS__.Bus.emit('chat:message',{text:'x'})");
  const evtCount = q("__AETHER_OS__.SYS.events['chat:message']||0");
  q("__AETHER_OS__.SYS.net.connected=true;__AETHER_OS__.SYS.net.ssid='Mesh-Core';__AETHER_OS__.tick();true");
  const netBadge = q("document.getElementById('stNet').textContent");
  const vfsRoundtrip = q("__AETHER_OS__.VFS.write('/tests/harness.txt','hello');__AETHER_OS__.VFS.read('/tests/harness.txt')");
  q("__AETHER_OS__.SYS.cpu.load=95;__AETHER_OS__.SYS.rules.push({name:'harness',when:'cpu-high',action:'log',enabled:true});__AETHER_OS__.runRules();true");
  const autoLogged = q("__AETHER_OS__.SYS.logs.some(function(x){return x.m.indexOf('automation:')===0;})");
  checks.push(
    ['EventBus present', q('typeof __AETHER_OS__.Bus.emit') === 'function'],
    ['VHW devices populated', q('Object.keys(__AETHER_OS__.SYS.vhw).length') >= 15],
    ['VFS seeded and persistent', q('__AETHER_OS__.VFS.list().length') >= 4],
    ['start menu quick apps seeded', q('__AETHER_OS__.APPS.filter(function(a){return a.pin;}).length') >= 5],
    ['VHW/system app launched', launched.includes('sys')],
    ['network app launched', launched.includes('network')],
    ['bluetooth app launched', launched.includes('bluetooth')],
    ['automation app launched', launched.includes('automation')],
    ['editor app launched', launched.includes('editor')],
    ['notes app launched', launched.includes('notes')],
    ['network badge updates', netBadge === 'Mesh-Core'],
    ['VFS write/read roundtrip', vfsRoundtrip === 'hello'],
    ['automation rule fired', autoLogged === true],
    ['chat app launched', launched.includes('chat')],
    ['inspect app launched', launched.includes('inspect')],
    ['forge app launched', launched.includes('forge')],
    ['agent app launched', launched.includes('agent')],
    ['quantum app launched', launched.includes('quantum')],
    ['settings app launched', launched.includes('settings')],
    ['conv stride + image + advanced controls', ['cStride', 'cImg', 'cAdapt', 'cVol'].every((s) => String(convBody).includes(s))],
    ['real Bluetooth button present', String(btBody).includes('bReal')],
    ['theme controls present', String(setBody).includes('data-theme')],
    ['desktop icons rendered', deskIcons >= 5],
    ['notification recorded', notifs >= 1],
    ['theme switch applied', themed === 'light'],
    ['session saved with windows', !!session && Object.keys(session.wins || {}).length >= 8],
    ['EventBus cross-talk counted', evtCount >= 1]
  );
  let bad = 0;
  console.log('--- OS checks ---');
  for (const [n, ok] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) bad++; }
  process.exit(bad ? 1 : 0);
})();
