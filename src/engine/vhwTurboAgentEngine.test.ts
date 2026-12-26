import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { STAGED_LLM_UPGRADE_TIERS } from './drivePixelLlmEngine.ts';
import {
  benchmarkVhwTurboVsBaseline,
  bootVhwTurboEngineFromPly,
  runVhwTurboAgentPrompt,
} from './vhwTurboAgentEngine.ts';

const VAULT_DIR = path.resolve(process.cwd(), 'public/vhw-pixel-vault');

test('VHW Turbo Agent Engine v2 boots cleanly from all 5 local 3D PLY Voxel carriers with 16x weight compression', () => {
  for (const stage of STAGED_LLM_UPGRADE_TIERS) {
    const slug = stage.repoId.replace(/[^a-zA-Z0-9._-]/g, '_');
    const plyPath = path.join(VAULT_DIR, `${slug}__voxel__vhw.ply`);
    assert.ok(fs.existsSync(plyPath), `Expected local PLY file at ${plyPath}`);

    const plyBytes = new Uint8Array(fs.readFileSync(plyPath));
    const inst = bootVhwTurboEngineFromPly(plyBytes, stage.repoId);

    assert.equal(inst.topology.repoId, stage.repoId);
    assert.equal(inst.boot.sourceCarrier, '3D-PLY-VOXEL');
    assert.ok(inst.boot.decodedFileCount >= 4, 'Expected at least 4 decoded files from PLY');
    assert.ok(inst.boot.memoryCompressionRatio >= 15.5, `Expected ~16x compression, got ${inst.boot.memoryCompressionRatio}`);
    assert.equal(inst.boot.vhwBootstrapOk, true);
  }
});

test('VHW Turbo Agent Engine v2 executes deterministic tools, RGB24 Pixel-RAG, and Resident WASM SIMD with positive quality uplift', () => {
  const slug = STAGED_LLM_UPGRADE_TIERS[0].repoId.replace(/[^a-zA-Z0-9._-]/g, '_');
  const plyBytes = new Uint8Array(fs.readFileSync(path.join(VAULT_DIR, `${slug}__voxel__vhw.ply`)));
  const inst = bootVhwTurboEngineFromPly(plyBytes, STAGED_LLM_UPGRADE_TIERS[0].repoId);

  const res = runVhwTurboAgentPrompt(
    inst,
    'Compute factorial(12), check if 7919 is prime, and compute relativistic gamma at 0.866c.',
    { actBits: 6 }
  );

  assert.equal(res.ok, true);
  assert.ok(res.answer.includes('479001600'), 'Must compute exact factorial(12) = 479001600');
  assert.ok(res.answer.includes('PRIME'), 'Must verify 7919 is prime');
  assert.ok(res.answer.includes('1.999'), 'Must compute relativistic gamma(0.866c)');
  assert.ok(res.ragHits >= 1, 'Must retrieve RGB24 Pixel-RAG context');
  assert.ok(res.selectedExperts.length >= 1, 'Must route sparse MoE experts');
  assert.ok(res.turboScore > res.baselineScore, `Expected turboScore (${res.turboScore}) > baselineScore (${res.baselineScore})`);
});

test('VHW Turbo Resident WASM SIMD 6-bit engine measurably outperforms legacy Copy-per-Call 16-bit bmConv', () => {
  const slug = STAGED_LLM_UPGRADE_TIERS[4].repoId.replace(/[^a-zA-Z0-9._-]/g, '_');
  const plyBytes = new Uint8Array(fs.readFileSync(path.join(VAULT_DIR, `${slug}__voxel__vhw.ply`)));
  const inst = bootVhwTurboEngineFromPly(plyBytes, STAGED_LLM_UPGRADE_TIERS[4].repoId);

  const bench = benchmarkVhwTurboVsBaseline(inst, 12);
  assert.ok(bench.speedupVsCopyBmConv16 > 1.2, `Expected Resident 6-bit speedup > 1.2x, got ${bench.speedupVsCopyBmConv16}x`);
  assert.ok(bench.turboRelativeL2Error < 0.08, `Expected low L2 error, got ${bench.turboRelativeL2Error}`);
  assert.ok(bench.memoryCompressionRatio >= 15.5);
  assert.ok(bench.agentUpliftDelta > 0);
});
