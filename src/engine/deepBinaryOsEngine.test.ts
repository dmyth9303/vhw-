import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sha256BytesHex,
  computeSlidingEntropy,
  analyzeBinaryForensics,
  buildAdvancedSampleBinary,
  executeWasmExport,
  createVirtualOsKernel,
  execOsCommand,
  translateVirtualAddress4Level,
} from './deepBinaryOsEngine';

test('sha256BytesHex matches FIPS-180-4 empty & abc test vectors', () => {
  assert.equal(
    sha256BytesHex(new Uint8Array(0)),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
  assert.equal(
    sha256BytesHex(new TextEncoder().encode('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

test('APK forensic analyzer parses DEX 039 header, OWASP MASVS risks, and packed entropy spike', () => {
  const sample = buildAdvancedSampleBinary('apk-sec-audit');
  const report = analyzeBinaryForensics(sample.name, sample.bytes);
  assert.equal(report.format, 'apk');
  assert.ok(report.dexHeader, 'Expected parsed Dalvik DEX header');
  assert.equal(report.dexHeader?.version, '039');
  assert.equal(report.dexHeader?.methodIds, 318);
  assert.ok(report.detectedPermissions.some((p) => p.permission === 'BIND_ACCESSIBILITY_SERVICE'));
  assert.ok(report.suspiciousApis.some((a) => a.signature === 'DexClassLoader'));
  assert.ok(report.peakEntropy > 6.5, `Expected high entropy packed asset, got ${report.peakEntropy}`);
  assert.ok(report.securityScore < 70, `Risky APK should score < 70, got ${report.securityScore}`);
});

test('ELF64 forensic analyzer distinguishes hardened (PIE+NX+RELRO+Canary) vs vulnerable binary', () => {
  const good = buildAdvancedSampleBinary('elf64-hardened');
  const bad = buildAdvancedSampleBinary('elf64-vulnerable');
  const goodReport = analyzeBinaryForensics(good.name, good.bytes);
  const badReport = analyzeBinaryForensics(bad.name, bad.bytes);

  assert.equal(goodReport.format, 'elf64');
  assert.equal(goodReport.hardeningChecks.every((c) => c.status === 'PASS'), true);
  assert.equal(goodReport.securityScore, 100);

  assert.equal(badReport.format, 'elf64');
  assert.ok(badReport.hardeningChecks.filter((c) => c.status === 'FAIL').length >= 3);
  assert.ok(badReport.securityScore < 50);
});

test('Real WASM binary executes fib(12)=144, gcd(1071,462)=21, dot4(2,3,4,5)=54 natively', async () => {
  const wasm = buildAdvancedSampleBinary('wasm-compute');
  const report = analyzeBinaryForensics(wasm.name, wasm.bytes);
  assert.equal(report.format, 'wasm');
  assert.ok(report.wasmExports.some((e) => e.startsWith('fib')));
  assert.ok(report.wasmExports.some((e) => e.startsWith('gcd')));

  const fib12 = await executeWasmExport(wasm.bytes, 'fib', [12]);
  assert.equal(fib12.ok, true);
  assert.equal(fib12.result, 144);

  const gcdRes = await executeWasmExport(wasm.bytes, 'gcd', [1071, 462]);
  assert.equal(gcdRes.ok, true);
  assert.equal(gcdRes.result, 21);

  const dotRes = await executeWasmExport(wasm.bytes, 'dot4', [2, 3, 4, 5]);
  assert.equal(dotRes.ok, true);
  assert.equal(dotRes.result, 54);
});

test('Stateful Virtual OS Microkernel executes POSIX VFS, CFS scheduler ticks, and 4-Level MMU walks', () => {
  let k = createVirtualOsKernel();

  // Stateful file write & read + SHA-256
  let res = execOsCommand(k, 'mkdir /home/root/lab');
  k = res.nextState;
  res = execOsCommand(k, 'echo singularity-ready > /home/root/lab/state.txt');
  k = res.nextState;
  res = execOsCommand(k, 'cat /home/root/lab/state.txt');
  assert.equal(res.output[0], 'singularity-ready');

  res = execOsCommand(k, 'sha256sum /home/root/lab/state.txt');
  assert.ok(res.output[0].includes('/home/root/lab/state.txt'));

  // Spawn high-priority process and step CFS scheduler
  res = execOsCommand(k, 'spawn neural-daemon -8');
  k = res.nextState;
  const spawned = k.processes.find((p) => p.name === 'neural-daemon');
  assert.ok(spawned);
  assert.equal(spawned?.nice, -8);

  const prevTick = k.tick;
  res = execOsCommand(k, 'tick 6');
  k = res.nextState;
  assert.equal(k.tick, prevTick + 6);
  assert.ok(k.ganttHistory.length > 5);

  // 4-level MMU translation: TLB hit on seeded stack addr, then demand-paging page fault on new addr
  const walk1 = translateVirtualAddress4Level(k, '0x7fff0012a400');
  assert.equal(walk1.result.canonicalValid, true);
  assert.equal(walk1.result.pageOffset, 0x400);
  assert.equal(walk1.result.tlbHit, true);

  const walk2 = translateVirtualAddress4Level(walk1.nextState, '0x000012345678');
  assert.equal(walk2.result.pageFaultHandled, true);
  assert.equal(walk2.nextState.pageFaults, walk1.nextState.pageFaults + 1);

  // Sliding entropy sanity
  const ent = computeSlidingEntropy(new Uint8Array(512).fill(0x41));
  assert.equal(ent.overallEntropy, 0);
});
