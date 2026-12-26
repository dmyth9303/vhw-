#!/usr/bin/env node
// AETHER v1.1 STANDALONE — full verification of every subsystem.
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const root = path.resolve(__dirname, '..');
const node = process.execPath;
const steps = [
  ['VHW 100D standalone', [node, 'tools/check-vhw100d.cjs']],
  ['language engine self-test', [node, 'aether.cjs', 'self-test']],
  ['v2 unified stdlib (40 primitives)', [node, 'aether.cjs', 'run', 'aether-unified/tests/v2-selftest.ae']],
  ['all-domain unified suite', [node, 'aether-unified/tests/unified.test.mjs']],
  ['full-language example', [node, 'aether.cjs', 'run', 'examples/showcase.ae']],
  ['APK pipeline (real .ae -> .wasm)', [node, 'aether-unified/bin/aether-unified.mjs', 'apk-build', 'examples/fib_wasm.ae', '--out', 'apk/dist', '--app', 'AetherDemo']],
  ['build flagship HTML', [node, 'tools/build-nexus.cjs']],
  ['verify embedded scripts', [node, 'tools/verify-html.cjs']],
  ['browser VM end-to-end', [node, 'tools/test-nexus.cjs']],
  ['cross-domain modern-demo', [node, 'aether-unified/bin/aether-unified.mjs', 'modern-demo']],
  ['extract adaptive convolution engine', [node, 'tools/extract-engine.cjs']],
  ['adaptive engine in-language self-test (41)', [node, 'tools/engine-selftest.cjs']],
  ['build AetherOS Next', [node, 'tools/build-os-next.cjs']],
  ['AetherOS Next browser VM end-to-end', [node, 'tools/test-os-next.cjs']],
];
let pass = 0, fail = 0;
for (const [name, argv] of steps) {
  process.stdout.write('... ' + name + '\n');
  const r = spawnSync(argv[0], argv.slice(1), { cwd: root, encoding: 'utf8', timeout: 180000, maxBuffer: 32 * 1024 * 1024 });
  const ok = r.status === 0;
  if (ok) { pass++; console.log('  PASS ' + name); }
  else {
    fail++; console.log('  FAIL ' + name + ' (exit ' + r.status + ')');
    const tail = ((r.stdout || '') + '\n' + (r.stderr || '')).trim().split('\n').slice(-12).join('\n');
    console.log(tail.split('\n').map((l) => '      ' + l).join('\n'));
  }
}
console.log('\n════════════════════════════════════════');
console.log('STANDALONE VERIFY: ' + pass + ' passed · ' + fail + ' failed');
console.log('════════════════════════════════════════');
process.exit(fail ? 1 : 0);
