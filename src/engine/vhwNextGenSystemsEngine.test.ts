import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBiometricPpgSignal,
  runFullHardwareSelfCheck,
  runLidarSlamAndPath,
  runStorageCodecAndEcc,
} from './vhwNextGenSystemsEngine';

test('runLidarSlamAndPath casts 72 LiDAR beams and routes A* around solid walls', () => {
  const gridW = 24;
  const gridH = 16;
  const obs = new Uint8Array(gridW * gridH);
  // Build a wall down x=12 leaving an opening at the bottom
  for (let y = 0; y < 12; y++) obs[y * gridW + 12] = 1;

  const res = runLidarSlamAndPath(gridW, gridH, obs, { x: 4, y: 6 }, { x: 20, y: 6 }, 72, 18);
  assert.equal(res.rays.length, 72);
  assert.equal(res.pathFound, true);
  assert.ok(res.pathLengthCells > 16, 'Path must detour around wall');
  // Confirm no waypoint steps inside an obstacle cell
  for (const pt of res.path) {
    const gx = Math.floor(pt.x);
    const gy = Math.floor(pt.y);
    assert.equal(obs[gy * gridW + gx], 0, 'A* path waypoint must not collide with obstacle');
  }
});

test('analyzeBiometricPpgSignal extracts heart rate BPM accurately from noisy optical PPG and computes altitude', () => {
  const rep = analyzeBiometricPpgSignal({
    targetBpm: 82,
    motionArtifactAmp: 0.16,
    barometricHpa: 950,
  });
  assert.ok(rep.bpmError <= 2.5, `Expected BPM error <= 2.5, got ${rep.bpmError} (detected ${rep.detectedBpm})`);
  assert.ok(rep.barometricAltitudeM > 450 && rep.barometricAltitudeM < 620, '950 hPa should be ~540m altitude');
  assert.equal(rep.filteredSignal.length, 180);
});

test('runStorageCodecAndEcc compresses runs and self-heals 100% of injected Hamming(7,4) single-bit flips', () => {
  const text = 'VHW_LATTICE_0000000000000000_SUPERPOS_AAAAAAAAAAAAAAAA_SECURE';
  const rep = runStorageCodecAndEcc(text, 8);
  assert.equal(rep.integrityVerified, true, 'All corrupted codewords must self-heal losslessly');
  assert.equal(rep.correctedBitFlips, rep.injectedBitFlips);
  assert.ok(rep.compressionRatio > 1.3, 'RLE must compress repeated runs');
});

test('runFullHardwareSelfCheck certifies all 8 real VHW engines with 100% pass rate', () => {
  const cert = runFullHardwareSelfCheck();
  assert.equal(cert.totalCount, 8);
  assert.equal(cert.passedCount, 8, `Expected 8/8 checks passing, got ${cert.passedCount}: ${JSON.stringify(cert.checks.filter(c => !c.passed))}`);
  assert.equal(cert.overallScore, 100);
});
