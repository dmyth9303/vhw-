import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGED_LLM_UPGRADE_TIERS,
  buildLlmPackageFiles,
  encodeAndVerifyLosslessPixelArchive,
  encodeAndVerifyTriCarrierBundle,
  runAgenticUpgradeFromDecodedPixels,
} from './drivePixelLlmEngine.ts';
import { runFullVhwSingularitySuite } from './frontierSingularityBench.ts';

test('STAGED_LLM_UPGRADE_TIERS starts with small live agentic LLMs before Kimi-K3, DeepSeek-V4.1, and GLM-4.7', () => {
  assert.equal(STAGED_LLM_UPGRADE_TIERS.length, 5);
  assert.equal(STAGED_LLM_UPGRADE_TIERS[0].tier, 'SMALL_AGENTIC_LIVE');
  assert.match(STAGED_LLM_UPGRADE_TIERS[0].repoId, /SmolLM2-135M/i);
  assert.equal(STAGED_LLM_UPGRADE_TIERS[1].tier, 'SMALL_AGENTIC_LIVE');
  const frontierIds = STAGED_LLM_UPGRADE_TIERS.slice(2).map((s) => s.repoId);
  assert.ok(frontierIds.some((id) => /GLM-4\.7/i.test(id)));
  assert.ok(frontierIds.some((id) => /DeepSeek-V4\.1/i.test(id)));
  assert.ok(frontierIds.some((id) => /Kimi-K3/i.test(id)));
});

test('encodeAndVerifyLosslessPixelArchive achieves 100% zero-data-loss round-trip byte integrity on LLM packages', async () => {
  const stage1 = STAGED_LLM_UPGRADE_TIERS[0];
  const files = buildLlmPackageFiles(stage1, null, [
    {
      path: 'sample_weights_slice.bin',
      bytes: new Uint8Array([0, 1, 2, 127, 128, 254, 255, 42, 99, 17, 88, 200]),
      mime: 'application/octet-stream',
    },
  ]);

  const proof = await encodeAndVerifyLosslessPixelArchive(
    'smollm2-135m-vhw.png',
    stage1.repoId,
    stage1.id,
    files,
    'ecc-parity'
  );

  assert.equal(proof.ok, true);
  assert.equal(proof.zeroDataLossVerified, true);
  assert.equal(proof.mismatchedFiles.length, 0);
  assert.equal(proof.decodedFileCount, files.length);
  assert.ok(proof.width > 0 && proof.height > 0);
  assert.equal(proof.bundleSha256.length, 64);
});

test('encodeAndVerifyTriCarrierBundle verifies 2D Pixel PNG, 3D Binary PLY Voxel Cube, and VPX Reel with 0 bytes lost', async () => {
  const kimiStage = STAGED_LLM_UPGRADE_TIERS[4];
  const files = buildLlmPackageFiles(kimiStage, null, [
    {
      path: 'kimi_k3_q5_weights.bin',
      bytes: Uint8Array.from({ length: 512 }, (_, i) => (i * 53 + 7) & 0xff),
      mime: 'application/octet-stream',
    },
  ]);

  const tri = await encodeAndVerifyTriCarrierBundle(kimiStage.repoId, kimiStage.id, files, 'ecc-parity');

  assert.equal(tri.allThreeCarriersVerified, true);
  assert.equal(tri.pngBytes[0], 137);
  assert.equal(tri.pngBytes[1], 80); // P
  assert.equal(tri.pngBytes[2], 78); // N
  assert.equal(tri.pngBytes[3], 71); // G
  assert.equal(tri.plyZeroLossVerified, true);
  assert.equal(tri.vpxZeroLossVerified, true);
  assert.ok(tri.voxelCube.usedVoxels > 100);
  assert.ok(tri.plyBytes.length > 1000);
});

test('runAgenticUpgradeFromDecodedPixels decodes VHW script, grounds via RGB24 Pixel-RAG, and beats raw baseline', async () => {
  const stage1 = STAGED_LLM_UPGRADE_TIERS[0];
  const files = buildLlmPackageFiles(stage1, null);
  const proof = await encodeAndVerifyLosslessPixelArchive(
    'smollm2-135m-vhw.png',
    stage1.repoId,
    stage1.id,
    files,
    'ecc-parity'
  );

  const run = await runAgenticUpgradeFromDecodedPixels(
    stage1.repoId,
    proof.bundleSha256,
    proof.files,
    'Compute factorial(10) and explain VHW lossless pixel storage'
  );

  assert.equal(run.ok, true);
  assert.equal(run.decodedFromPixels, true);
  assert.equal(run.decodedFileCount, files.length);
  assert.ok(run.vhwOutputLines.some((l) => l.includes('MOUNTED_PIXEL_MODEL=')));
  assert.ok(run.upgradedScore >= run.baselineScore);
  assert.match(run.upgradedAnswer, /3628800/);
});

test('VHW Frontier Singularity Lab passes all 9 Formal Oracle Suites (including Pixel/PLY/VPX) at 100% with 0 hallucinations', () => {
  const summary = runFullVhwSingularitySuite();
  assert.equal(summary.totalTasks, 9);
  assert.equal(summary.passedTasks, 9);
  assert.equal(summary.passRatePct, 100);
  assert.equal(summary.totalHallucinations, 0);
  assert.ok(summary.meanDeltaVsRefPct >= 50);
  const pixSuite = summary.results.find((r) => r.taskId === 'pixel-ply-voxel-lossless');
  assert.ok(pixSuite && pixSuite.passed && pixSuite.score === 100);
});
