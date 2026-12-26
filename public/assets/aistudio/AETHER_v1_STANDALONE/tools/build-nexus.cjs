#!/usr/bin/env node
// Build the standalone flagship HTML by embedding the FULL Aether runtime
// (RUNTIME_SCRIPT) and self-hosting library (LIBRARY_AE) from aether.cjs.
// Result: studio/Aether-Nexus.html — one file, zero external dependencies.
'use strict';
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const root = path.resolve(dir, '..');
const enginePath = path.join(root, 'aether.cjs');
const templatePath = path.join(dir, 'nexus-template.html');
const outPath = path.join(root, 'studio', 'Aether-Nexus.html');

function extractString(src, name) {
  const marker = 'const ' + name + ' = ';
  const i = src.indexOf(marker);
  if (i < 0) throw new Error('missing ' + name + ' in aether.cjs');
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
function safeForScript(s) { return s.replace(/<\/script/gi, '<\\/script'); }

const engine = fs.readFileSync(enginePath, 'utf8');
const runtime = extractString(engine, 'RUNTIME_SCRIPT');
const library = extractString(engine, 'LIBRARY_AE');
let html = fs.readFileSync(templatePath, 'utf8');
if (!html.includes('/*__RUNTIME_SCRIPT__*/') || !html.includes('/*__LIBRARY_AE__*/')) {
  throw new Error('template placeholders missing');
}
html = html.replace('/*__RUNTIME_SCRIPT__*/', () => safeForScript(runtime));
html = html.replace('/*__LIBRARY_AE__*/', () => 'const LIBRARY_AE = ' + safeForScript(JSON.stringify(library)) + ';');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, html);
console.log('WROTE', outPath);
console.log('  runtime', runtime.length, 'bytes · library', library.length, 'bytes · total', html.length, 'bytes');
