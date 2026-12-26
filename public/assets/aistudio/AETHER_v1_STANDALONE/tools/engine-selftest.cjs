#!/usr/bin/env node
// Prove the extracted ASI engine loads and its in-language self-test passes.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const engine = fs.readFileSync(path.join(root, 'apps', 'asi-adaptive-convolution.ae'), 'utf8');
const test = '\nlet __R = engineTest()\nprint "ENGINE_TEST checks=" + str(len(__R)) + " passed=" + str(sum(map(__R, x => x ? 1 : 0)))\n';
const tmp = path.join(root, 'apps', '_engine_selftest.ae');
fs.writeFileSync(tmp, engine + test);
const r = spawnSync(process.execPath, [path.join(root, 'aether.cjs'), 'run', tmp], { cwd: root, encoding: 'utf8', timeout: 180000, maxBuffer: 32 * 1024 * 1024 });
const line = ((r.stdout || '') + (r.stderr || '')).split('\n').find((l) => l.startsWith('ENGINE_TEST'));
console.log(line || 'ENGINE_TEST not found');
if (r.status !== 0) console.log(((r.stdout || '') + (r.stderr || '')).split('\n').slice(-8).join('\n'));
fs.unlinkSync(tmp);
const m = line && line.match(/checks=(\d+) passed=(\d+)/);
process.exit(r.status === 0 && m && Number(m[1]) >= 40 && m[1] === m[2] ? 0 : 1);
