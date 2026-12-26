// AETHER UNIFIED — core bridge to the proven language (aether.cjs).
// Single source of truth: ../aether.cjs stays the interpreter/compiler.
// This module shells out to it so lang behavior never drifts.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
export const AETHER_CJS = path.resolve(dir, '../../aether.cjs');
export const UNIFIED_ROOT = path.resolve(dir, '..');
export const VERSION = '1.1.0';

export function aetherEval(code, timeoutMs = 20000) {
  const r = spawnSync(process.execPath, [AETHER_CJS, 'eval', code], {
    timeout: timeoutMs, encoding: 'utf8',
  });
  return { status: r.status, stdout: (r.stdout || '').trim(), stderr: (r.stderr || '').trim() };
}

export function aetherRun(file, timeoutMs = 60000) {
  const r = spawnSync(process.execPath, [AETHER_CJS, 'run', file], {
    timeout: timeoutMs, encoding: 'utf8',
  });
  return { status: r.status, stdout: (r.stdout || '').trim(), stderr: (r.stderr || '').trim() };
}

export function aetherCompile(file, outWasm, timeoutMs = 60000) {
  const args = [AETHER_CJS, 'compile', file];
  if (outWasm) args.push('-o', outWasm);
  const r = spawnSync(process.execPath, args, { timeout: timeoutMs, encoding: 'utf8' });
  return { status: r.status, stdout: (r.stdout || '').trim(), stderr: (r.stderr || '').trim() };
}

export function aetherSelfTest(timeoutMs = 120000) {
  const r = spawnSync(process.execPath, [AETHER_CJS, 'self-test'], {
    timeout: timeoutMs, encoding: 'utf8',
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

export function readText(p) { return fs.readFileSync(p, 'utf8'); }
export function writeText(p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }
export function exists(p) { return fs.existsSync(p); }
