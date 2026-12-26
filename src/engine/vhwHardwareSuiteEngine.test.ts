import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeIrNecFrame,
  analyzeWirelessSystems,
  analyzeBatteryPowerGovernor,
  analyzeSystemResourceHarmony,
  stepGyroStabilizer,
  processCameraIspFrame,
  createKalmanPositionState,
  stepKalmanPosition,
  computeWifiCsiTomography,
  analyzeSignalLatencyWindow,
} from './vhwHardwareSuiteEngine';

test('Wireless systems engine computes valid RF link budget, WPT coupling decay, and NEC IR frame', () => {
  const ir = encodeIrNecFrame(0x04, 0x08);
  assert.equal(ir.frameHex, '0x04FB08F7');
  assert.equal(ir.pulseCount, 67);

  const near = analyzeWirelessSystems({
    bandGhz: 6.0,
    bandwidthMhz: 160,
    mimoStreams: 4,
    txPowerDbm: 22,
    distanceMeters: 4,
    wallCount: 0,
    wptCoilGapMm: 3,
    irAddress: 0x04,
    irCommand: 0x08,
  });
  const far = analyzeWirelessSystems({
    bandGhz: 6.0,
    bandwidthMhz: 160,
    mimoStreams: 4,
    txPowerDbm: 22,
    distanceMeters: 28,
    wallCount: 3,
    wptCoilGapMm: 18,
    irAddress: 0x04,
    irCommand: 0x08,
  });

  assert.ok(near.shannonDownlinkMbps > far.shannonDownlinkMbps);
  assert.ok(near.wptEfficiencyPct > far.wptEfficiencyPct);
  assert.equal(near.linkVerdict, 'OPTIMAL');
});

test('Battery CC-CV governor models thermal taper and VHW low-footprint runtime extension', () => {
  const baseline = analyzeBatteryPowerGovernor({
    socPct: 50,
    batteryCapacityMah: 5000,
    nominalVoltageV: 3.88,
    chargerMaxWatts: 65,
    cellTempC: 31,
    vhwLowFootprintEnabled: false,
  });
  const vhw = analyzeBatteryPowerGovernor({
    socPct: 50,
    batteryCapacityMah: 5000,
    nominalVoltageV: 3.88,
    chargerMaxWatts: 65,
    cellTempC: 31,
    vhwLowFootprintEnabled: true,
  });
  const hot = analyzeBatteryPowerGovernor({
    socPct: 50,
    batteryCapacityMah: 5000,
    nominalVoltageV: 3.88,
    chargerMaxWatts: 65,
    cellTempC: 46,
    vhwLowFootprintEnabled: true,
  });

  assert.ok(vhw.vhwRuntimeHours > baseline.baselineRuntimeHours);
  assert.ok(vhw.powerSavingsPct > 30);
  assert.equal(hot.chargePhase, 'THERMAL-TAPER');
  assert.ok(hot.effectiveChargeWatts < vhw.effectiveChargeWatts);
});

test('CPU/RAM/ROM harmony optimizer and Real-Time Camera ISP denoise + EIS work accurately', () => {
  const harmony = analyzeSystemResourceHarmony({
    cpuCores: 8,
    ramGb: 8,
    romGb: 256,
    dramBandwidthGbs: 68,
    nvmeReadGbs: 6.5,
    bitMatrixCompressionRatio: 10.1,
    cowDedupFactor: 2.5,
  });
  assert.ok(harmony.effectiveLogicalRamGb > 40);
  assert.ok(harmony.harmonyIndex >= 75);

  const g1 = stepGyroStabilizer({ rawX: 0, rawY: 0, smoothX: 0, smoothY: 0, compX: 0, compY: 0, shakeReductionPct: 0 }, 12, -8);
  assert.ok(g1.shakeReductionPct > 80);

  // Build noisy synthetic 48x32 frame and verify grain eliminator reduces noise std
  const w = 48;
  const h = 32;
  const src = new Uint8ClampedArray(w * h * 4);
  let seed = 12345;
  for (let i = 0; i < w * h; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const noise = (seed % 40) - 20;
    src[i * 4] = 120 + noise;
    src[i * 4 + 1] = 120 + noise;
    src[i * 4 + 2] = 120 + noise;
    src[i * 4 + 3] = 255;
  }
  const isp = processCameraIspFrame(src, w, h, {
    zoomFactor: 1.5,
    denoiseStrength: 0.9,
    eisStabilization: true,
    artMode: 'clean',
    simulatedNoiseLevel: 20,
  });
  assert.ok(isp.metrics.outputNoiseStd < isp.metrics.inputNoiseStd, 'Grain eliminator should lower noise std');
  assert.ok(isp.metrics.psnrGainDb > 2.0);
});

test('GPS 2D Kalman filter converges, Wi-Fi CSI tomography detects targets, and Signal Sync enforces causality', () => {
  let kf = createKalmanPositionState(0, 0);
  for (let i = 1; i <= 10; i++) {
    const res = stepKalmanPosition(kf, i * 2 + (i % 2 === 0 ? 1.5 : -1.5), i * 1.5, 0.25);
    kf = res.next;
  }
  assert.ok(kf.x > 10 && kf.pPos < 16);

  const csi = computeWifiCsiTomography([{ id: 'subject-1', x: 0.5, y: 0.5, radius: 0.14, reflectivity: 0.95 }], 5.0);
  assert.equal(csi.detectedClusters, 1);
  assert.equal(csi.wavelengthMm, 60);
  const centerVal = csi.intensities[Math.floor(csi.gridH / 2) * csi.gridW + Math.floor(csi.gridW / 2)];
  assert.ok(centerVal > 0.7);

  const sync = analyzeSignalLatencyWindow(7.5, 24);
  assert.equal(sync.broadcastDelayMs, 7500);
  assert.ok(sync.causalityGuardNote.toLowerCase().includes('causality'));
});
