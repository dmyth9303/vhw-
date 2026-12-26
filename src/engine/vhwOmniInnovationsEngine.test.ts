import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acesFilmicToneMap,
  computeUwbSpatialRanging,
  encodeNfcNdefFrame,
  predictTouchLeadPoint,
  processDisplayHdrFrame,
  runVhwReflexOrchestrator,
  simulateThermalPidControl,
  synthesizeLraHapticWaveform,
} from './vhwOmniInnovationsEngine';

test('runVhwReflexOrchestrator allocates balanced Pareto power budgets across all 5 mission profiles', () => {
  const profiles = [
    'cinema-studio',
    'esports-200fps',
    'drone-mission',
    'ultra-battery',
    'fortress-privacy',
  ] as const;

  for (const profile of profiles) {
    const rep = runVhwReflexOrchestrator({
      profile,
      ambientTempC: 25,
      batterySocPct: 68,
      rfInterferencePct: 22,
      powerBudgetWatts: 10,
    });
    assert.equal(rep.allocations.length, 6);
    assert.ok(rep.synergyIndex >= 60 && rep.synergyIndex <= 99);
    assert.ok(rep.totalAllocatedWatts > 0 && rep.totalAllocatedWatts <= 10.5);
    assert.ok(rep.automatedActions.length === 3);
  }

  const eco = runVhwReflexOrchestrator({
    profile: 'ultra-battery',
    ambientTempC: 25,
    batterySocPct: 68,
    rfInterferencePct: 22,
    powerBudgetWatts: 10,
  });
  const esports = runVhwReflexOrchestrator({
    profile: 'esports-200fps',
    ambientTempC: 25,
    batterySocPct: 68,
    rfInterferencePct: 22,
    powerBudgetWatts: 10,
  });
  assert.ok(eco.estimatedRuntimeHours > esports.estimatedRuntimeHours, 'Ultra-battery must extend runtime');
});

test('ACES Filmic HDR tone-mapping and circadian blue-light filter transform RGBA pixels cleanly', () => {
  assert.ok(acesFilmicToneMap(0) === 0);
  assert.ok(acesFilmicToneMap(5.0) <= 1 && acesFilmicToneMap(5.0) > 0.85);

  const src = new Uint8ClampedArray([200, 180, 240, 255, 60, 120, 220, 255]);
  const sdr = processDisplayHdrFrame(src, {
    hdrExposure: 1.0,
    gamut: 'sRGB',
    localContrastPct: 0,
    blueLightFilterPct: 0,
    dcDimmingEnabled: false,
  });
  const warmHdr = processDisplayHdrFrame(src, {
    hdrExposure: 1.5,
    gamut: 'Display-P3',
    localContrastPct: 45,
    blueLightFilterPct: 65,
    dcDimmingEnabled: true,
  });
  assert.ok(warmHdr.out[2] < sdr.out[2], 'Blue-light filter must attenuate blue channel');
  assert.ok(warmHdr.metrics.flickerIndexPct < sdr.metrics.flickerIndexPct, 'DC dimming must slash flicker');
  assert.ok(warmHdr.metrics.effectivePeakNits > sdr.metrics.effectivePeakNits);
});

test('LRA haptics, 1000 Hz touch lead, PID thermal control, UWB ranging, and ISO-14443A NFC work accurately', () => {
  const click = synthesizeLraHapticWaveform('crisp-click', 175);
  assert.equal(click.samples.length, 96);
  assert.ok(click.ringingDampingPct > 90);

  const lead = predictTouchLeadPoint(100, 100, 112, 106, 8, 12);
  assert.ok(lead.predX > 112 && lead.predY > 106, 'Predictive lead must project ahead along velocity vector');
  assert.ok(lead.effectiveSampleHz >= 100);

  const thermal = simulateThermalPidControl({
    ambientC: 25,
    targetTempC: 44,
    workloadWatts: 12,
    kp: 1.4,
    ki: 0.12,
    kd: 0.4,
    steps: 40,
  });
  assert.ok(
    thermal.peakControlledC < thermal.peakUncontrolledC,
    `PID (${thermal.peakControlledC}C) must keep die cooler than uncontrolled (${thermal.peakUncontrolledC}C)`
  );
  assert.ok(thermal.tempReductionC > 3);

  const uwb = computeUwbSpatialRanging({
    targetX: 1.5,
    targetY: 2.0,
    channelGhz: 8.0,
    multipathJitterPs: 80,
  });
  assert.ok(Math.abs(uwb.trueDistanceM - 2.5) < 0.001);
  assert.ok(uwb.precisionCm < 5, 'UWB precision must be centimeter-level');

  const nfc = encodeNfcNdefFrame('VHW-KEY-01');
  assert.ok(nfc.byteLength === 17);
  assert.match(nfc.crc16Hex, /^0x[0-9A-F]{4}$/);
});
