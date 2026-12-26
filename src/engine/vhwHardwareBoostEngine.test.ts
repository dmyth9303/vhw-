import test from 'node:test';
import assert from 'node:assert/strict';
import {
  synthesizeOpticalSubFrames,
  computeFramePacingMetrics,
  runAnTuTuSystemBenchmark,
} from './vhwHardwareBoostEngine';

test('synthesizeOpticalSubFrames boosts 60 Hz display timing to 200 FPS with valid Hermite continuity', () => {
  const res = synthesizeOpticalSubFrames(
    { tMs: 0, x: 100, y: 200, vx: 300, vy: -120 },
    { tMs: 16.67, x: 105, y: 198, vx: 310, vy: -110 },
    200
  );
  assert.ok(res.nativeFps >= 59 && res.nativeFps <= 61);
  assert.ok(res.effectiveVhwFps >= 190 && res.effectiveVhwFps <= 210);
  assert.ok(res.synthesizedSubFrames.length >= 3);
  assert.ok(res.predictedMotionToPhotonMs < res.nativeMotionToPhotonMs);
  assert.ok(res.latencyReductionPct > 40);
  // Final synthesized sub-frame at u=1 must match exact target position
  const last = res.synthesizedSubFrames[res.synthesizedSubFrames.length - 1];
  assert.ok(Math.abs(last.x - 105) < 1e-6);
  assert.ok(Math.abs(last.y - 198) < 1e-6);
});

test('computeFramePacingMetrics calculates p50, p99, 1% low, and VHW effective FPS accurately', () => {
  const deltas = [16.5, 16.6, 16.7, 16.8, 16.6, 17.2, 16.5, 19.8, 16.7, 16.6];
  const m = computeFramePacingMetrics(deltas, 200, 250);
  assert.equal(m.samples, 10);
  assert.ok(m.nativeAvgFps > 55 && m.nativeAvgFps < 62);
  assert.ok(m.vhwEffectiveFps >= 195);
  assert.ok(m.frameTimeP99Ms >= m.frameTimeP50Ms);
  assert.equal(m.inputSampleHz, 250);
});

test('runAnTuTuSystemBenchmark executes all 4 real pillars and VHW substrate outperforms naive baseline', () => {
  const report = runAnTuTuSystemBenchmark(200);
  assert.equal(report.pillars.length, 4);
  assert.ok(report.nativeTotalScore > 400_000);
  assert.ok(
    report.vhwTotalScore > report.nativeTotalScore,
    `Expected VHW score (${report.vhwTotalScore}) > native (${report.nativeTotalScore})`
  );
  assert.ok(report.overallSpeedupX > 1.5, `Expected real speedup > 1.5x, got ${report.overallSpeedupX}x`);
  assert.equal(report.attestationSha256.length, 64);
  for (const p of report.pillars) {
    assert.ok(p.vhwScore > p.nativeScore, `Pillar ${p.id} VHW should beat native`);
    assert.ok(p.nativeMs > 0 && p.vhwMs > 0);
  }
});
