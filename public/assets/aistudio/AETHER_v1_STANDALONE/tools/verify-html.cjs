#!/usr/bin/env node
// Deterministic syntax check: compile the template's scripts and the two
// engine strings that get injected into the flagship HTML.
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.resolve(__dirname, '..');
const tpl = fs.readFileSync(path.join(__dirname, 'nexus-template.html'), 'utf8');
const engine = fs.readFileSync(path.join(root, 'aether.cjs'), 'utf8');

function extractString(src, name) {
  const marker = 'const ' + name + ' = ';
  const i = src.indexOf(marker);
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
let count = 0, bad = 0;
function check(name, code) {
  try { new vm.Script(code, { filename: name }); console.log('  OK  ' + name + ' (' + code.length + ' chars)'); count++; }
  catch (e) { console.log('  FAIL ' + name + ': ' + e.message); bad++; }
}
const blocks = [...tpl.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
blocks.forEach((b, i) => { if (!b.includes('/*__RUNTIME_SCRIPT__*/') && !b.includes('/*__LIBRARY_AE__*/')) check('template-script-' + i, b); });
check('RUNTIME_SCRIPT (full language engine)', extractString(engine, 'RUNTIME_SCRIPT'));
check('LIBRARY_AE (self-hosting compiler)', 'const LIBRARY_AE = ' + JSON.stringify(extractString(engine, 'LIBRARY_AE')) + ';');

const built = fs.readFileSync(path.join(root, 'studio', 'Aether-Nexus.html'), 'utf8');
const escapes = (built.match(/<\\\/script/gi) || []).length;
const rawCloses = (built.match(/<\/script>/gi) || []).length;
console.log('  built HTML: ' + rawCloses + ' </script> closers, ' + escapes + ' safely escaped runtime occurrences');
console.log('VERIFY: ' + count + ' compiled, ' + bad + ' failed');
process.exitCode = bad ? 1 : 0;
