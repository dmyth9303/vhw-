#!/usr/bin/env node
// Extract the ASI Adaptive Convolution engine (written in Aether) from V2.
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const v2 = path.join(root, 'studio', 'Aether-Nexus-V2.html');
const src = fs.readFileSync(v2, 'utf8');
const marker = 'const ENGINE_SRC = ';
const i = src.indexOf(marker);
if (i < 0) throw new Error('ENGINE_SRC not found in V2');
const q = src.indexOf('"', i + marker.length);
let buf = '', j = q + 1;
while (j < src.length) {
  const c = src[j];
  if (c === '\\') { buf += c + src[j + 1]; j += 2; continue; }
  if (c === '"') break;
  buf += c; j++;
}
const engine = eval('"' + buf + '"');
const out = path.join(root, 'apps', 'asi-adaptive-convolution.ae');
fs.writeFileSync(out, engine);
console.log('WROTE', out, engine.length, 'bytes', engine.split('\n').length, 'lines');
console.log('has engineTest:', engine.includes('fn engineTest'));
