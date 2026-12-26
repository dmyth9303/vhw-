import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileMultiFnAetherToWasm,
  O0VirtualInstantCache,
  Pixel100DSubstrate,
  projectToInfiniteD,
} from './aetherDeepSubstrateEngine.ts';
import { aotCompileAether } from './aetherCompiler.ts';

test('compileMultiFnAetherToWasm compiles recursive fact, fib, and ternary functions to real executable WASM', async () => {
  const src = `
fn fact(n) -> n <= 1 ? 1 : n * fact(n - 1)
fn fib(n) -> n < 2 ? n : fib(n - 1) + fib(n - 2)
fn mul(a, b) -> a * b
`;
  const res = await compileMultiFnAetherToWasm(src, { fnName: 'fact', args: [7] });
  assert.equal(res.ok, true);
  assert.equal(res.validatedOk, true);
  assert.equal(res.wasmBytes[0], 0x00);
  assert.equal(res.wasmBytes[1], 0x61); // 'a'
  assert.equal(res.wasmBytes[2], 0x73); // 's'
  assert.equal(res.wasmBytes[3], 0x6d); // 'm'
  assert.equal(res.callSampleResult, 5040);

  // Also test fib and mul by instantiating the emitted wasmBytes directly
  const ab = new ArrayBuffer(res.wasmBytes.length);
  new Uint8Array(ab).set(res.wasmBytes);
  const { instance } = await WebAssembly.instantiate(ab, {});
  const fibFn = instance.exports.fib as (n: number) => number;
  const mulFn = instance.exports.mul as (a: number, b: number) => number;
  assert.equal(fibFn(10), 55);
  assert.equal(mulFn(13, 7), 91);
});

test('aotCompileAether wasm target supports recursive arrow kernels seamlessly', async () => {
  const res = await aotCompileAether('fn fib(n) -> n < 2 ? n : fib(n - 1) + fib(n - 2)', 'wasm');
  assert.equal(res.wasmVerifiedOk, true);
  assert.match(res.wasmSampleResult || '', /fib\(5\) => 5/);
});

test('projectToInfiniteD, Pixel100DSubstrate, and O0VirtualInstantCache provide deterministic addressing, vector recall, and O(0) memoization', () => {
  const p1 = projectToInfiniteD('vhw');
  const p2 = projectToInfiniteD('vhw');
  const pLong = projectToInfiniteD('A'.repeat(120));
  assert.equal(p1.mode, 'prime-harmonic');
  assert.equal(p1.coordinateHex, p2.coordinateHex);
  assert.equal(pLong.mode, 'fnv128-folded');

  const substrate = new Pixel100DSubstrate(100);
  substrate.register('5G SA Core UPF sovereign optical routing', { pinnedSide: true, ts: 100 });
  substrate.register('Self-hosting WebAssembly ternary recursive compiler', { ts: 110 });
  const hits = substrate.cosineSearch('sovereign optical routing', 2);
  assert.equal(hits.length, 2);
  assert.match(hits[0].text, /sovereign optical routing/i);

  const cache = new O0VirtualInstantCache();
  const cold = cache.evaluate('(17 + 23) * 3');
  assert.equal(cold.value, 120);
  assert.equal(cold.o0Hit, false);

  const hot = cache.evaluate('(17 + 23) * 3');
  assert.equal(hot.value, 120);
  assert.equal(hot.o0Hit, true);
  assert.equal(cache.stats().hits, 1);
});
