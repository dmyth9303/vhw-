#!/usr/bin/env node
// Build AetherOS Next: full language + adaptive convolution engine + desktop.
'use strict';
const fs = require('fs');
const path = require('path');
const dir = __dirname, root = path.resolve(dir, '..');
const engineSrc = fs.readFileSync(path.join(root, 'aether.cjs'), 'utf8');
const v2 = fs.readFileSync(path.join(root, 'studio', 'Aether-Nexus-V2.html'), 'utf8');

function extractString(src, marker) {
  const i = src.indexOf(marker);
  if (i < 0) throw new Error('missing marker: ' + marker);
  const q = src.indexOf('"', i + marker.length);
  let out = '', j = q + 1;
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') { out += c + src[j + 1]; j += 2; continue; }
    if (c === '"') break;
    out += c; j++;
  }
  return eval('"' + out + '"');
}
function safe(s) { return s.replace(/<\/script/gi, '<\\/script'); }

const runtime = extractString(engineSrc, 'const RUNTIME_SCRIPT = ');
const library = extractString(engineSrc, 'const LIBRARY_AE = ');
const adaptive = extractString(v2, 'const ENGINE_SRC = ');
let html = fs.readFileSync(path.join(dir, 'os-next-template.html'), 'utf8');
for (const p of ['/*__RUNTIME_SCRIPT__*/', '/*__LIBRARY_AE__*/', '/*__ENGINE_SRC__*/']) {
  if (!html.includes(p)) throw new Error('placeholder missing: ' + p);
}
html = html.replace('/*__RUNTIME_SCRIPT__*/', () => safe(runtime));
html = html.replace('/*__LIBRARY_AE__*/', () => 'const LIBRARY_AE = ' + safe(JSON.stringify(library)) + ';');
html = html.replace('/*__ENGINE_SRC__*/', () => 'const ENGINE_SRC = ' + safe(JSON.stringify(adaptive)) + ';');
const out = path.join(root, 'os', 'AetherOS-Next.html');
fs.writeFileSync(out, html);
console.log('WROTE', out);
console.log('  runtime', runtime.length, '· library', library.length, '· adaptive engine', adaptive.length, '· total', html.length);
