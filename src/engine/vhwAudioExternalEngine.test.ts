import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeExternalDeviceLink,
  computeLogSpectrumBars,
  processAudioDspFrame,
  synthesizeTestAudioFrame,
} from './vhwAudioExternalEngine';

test('processAudioDspFrame reduces microphone noise floor, prevents clipping, and improves SNR', () => {
  const sampleRate = 44100;
  const { left, right } = synthesizeTestAudioFrame(1024, sampleRate, 0.25, 0.12);

  const bypass = processAudioDspFrame(left, right, sampleRate, {
    noiseReductionPct: 0,
    vocalMode: 'studio-clear',
    vocalEnhancePct: 0,
    autoMusicMaster: false,
    bassBoostDb: 0,
    clarityAirDb: 0,
    stereoWidth: 1.0,
    bypassVhw: true,
  });

  const enhanced = processAudioDspFrame(left, right, sampleRate, {
    noiseReductionPct: 85,
    vocalMode: 'studio-clear',
    vocalEnhancePct: 75,
    autoMusicMaster: true,
    bassBoostDb: 4,
    clarityAirDb: 4.5,
    stereoWidth: 1.35,
    bypassVhw: false,
  });

  assert.equal(bypass.metrics.noiseFloorReductionDb, 0);
  assert.ok(enhanced.metrics.noiseFloorReductionDb > 0, 'Noise floor reduction should be positive');
  assert.ok(enhanced.metrics.estimatedSnrGainDb > 0, 'SNR gain should be positive');
  assert.ok(enhanced.metrics.peakCeilingDbfs <= 0, 'Soft limiter must keep peak at or below 0 dBFS');
  assert.equal(enhanced.rawSpectrum.length, 24);
  assert.equal(enhanced.outSpectrum.length, 24);
});

test('Vocal modulation modes (warm-radio, pitch-up, pitch-down, cyber-vocoder) produce finite distinct waveforms', () => {
  const sampleRate = 44100;
  const { left, right } = synthesizeTestAudioFrame(512, sampleRate, 0.5, 0.04);
  const modes = ['studio-clear', 'warm-radio', 'pitch-up', 'pitch-down', 'cyber-vocoder'] as const;

  const outputs = modes.map((vocalMode) =>
    processAudioDspFrame(left, right, sampleRate, {
      noiseReductionPct: 60,
      vocalMode,
      vocalEnhancePct: 80,
      autoMusicMaster: true,
      bassBoostDb: 3,
      clarityAirDb: 3,
      stereoWidth: 1.25,
      bypassVhw: false,
    })
  );

  for (const res of outputs) {
    for (let i = 0; i < res.leftOut.length; i++) {
      assert.ok(Number.isFinite(res.leftOut[i]), 'DSP output sample must be finite');
    }
  }

  // Verify pitch-up differs from studio-clear
  let diffSum = 0;
  for (let i = 0; i < 256; i++) {
    diffSum += Math.abs(outputs[0].leftOut[i] - outputs[2].leftOut[i]);
  }
  assert.ok(diffSum > 1, 'Pitch-shifted output must differ substantially from unshifted vocal');

  const bars = computeLogSpectrumBars(outputs[0].leftOut, sampleRate, 24);
  assert.equal(bars.length, 24);
  assert.ok(bars.some((b) => b > 0.1), 'Spectrum should show non-zero energy');
});

test('External device link optimizer improves latency and packet loss across Drones, BT Speakers, Wi-Fi & Mesh', () => {
  const types = ['fpv-drone', 'bt-speaker', 'wifi-hotspot', 'mesh-relay'] as const;
  for (const deviceType of types) {
    const rep = analyzeExternalDeviceLink({
      deviceType,
      distanceMeters: deviceType === 'fpv-drone' ? 1200 : 18,
      interferencePct: 35,
      adaptiveFecEnabled: true,
      vhwDualBandMlo: true,
    });
    assert.ok(rep.vhwLatencyMs < rep.ordinaryLatencyMs, `${deviceType} VHW latency must beat ordinary`);
    assert.ok(rep.vhwPacketLossPct < rep.ordinaryPacketLossPct, `${deviceType} VHW loss must beat ordinary`);
    assert.ok(rep.latencyReductionPct > 30, `${deviceType} latency reduction should be substantial`);
    assert.ok(rep.linkHealthScore >= 50 && rep.linkHealthScore <= 99);
  }
});
