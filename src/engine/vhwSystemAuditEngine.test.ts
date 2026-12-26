import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateEdgeReadiness,
  GROUNDED_BENCHMARK_CLAIMS,
  verifyStandaloneBundleIntegrity,
  VHW_MODULE_PROVENANCE_REGISTRY,
} from './vhwSystemAuditEngine';
import { generateAngelAetherSystemHtml } from './angelAetherGenerator';
import { generateStandaloneVhwHtml } from './standaloneHtmlGenerator';
import { buildDeviceAdaptationProfile } from './deviceFabric';

test('VHW_MODULE_PROVENANCE_REGISTRY explicitly classifies Live API, Physics Model, and Simulated modules', () => {
  const live = VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'LIVE_API');
  const physics = VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'PHYSICS_MODEL');
  const sim = VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'SIMULATED');

  assert.ok(live.length >= 5, 'Must tag Live Browser/Runtime API modules');
  assert.ok(physics.length >= 6, 'Must tag Deterministic Math/Physics modules');
  assert.ok(sim.length >= 1, 'Must explicitly tag Simulated virtualization modules');
  assert.ok(GROUNDED_BENCHMARK_CLAIMS.length >= 4);
});

test('verifyStandaloneBundleIntegrity verifies both exported offline HTML bundles have zero external CDN deps', () => {
  const aetherRep = verifyStandaloneBundleIntegrity(
    'ANGEL_AETHER_FULL_SYSTEM.html',
    generateAngelAetherSystemHtml()
  );
  const vhwRep = verifyStandaloneBundleIntegrity(
    'VHW_FINAL_EDITION.html',
    generateStandaloneVhwHtml()
  );

  assert.equal(aetherRep.offlineSelfContained, true, `Aether bundle warnings: ${aetherRep.warnings.join('; ')}`);
  assert.equal(vhwRep.offlineSelfContained, true, `VHW bundle warnings: ${vhwRep.warnings.join('; ')}`);
  assert.equal(aetherRep.externalScriptRefs, 0);
  assert.equal(vhwRep.externalScriptRefs, 0);

  // Confirm negative test catches external script dependency
  const bad = verifyStandaloneBundleIntegrity(
    'broken.html',
    '<!DOCTYPE html><html><script src="https://cdn.example.com/lib.js"></script></html>'
  );
  assert.equal(bad.offlineSelfContained, false);
  assert.equal(bad.externalScriptRefs, 1);
});

test('evaluateEdgeReadiness enforces low-RAM and mobile-edge constraints accurately', () => {
  const lowRamProfile = buildDeviceAdaptationProfile(null, 'low-ram');
  const report = evaluateEdgeReadiness(lowRamProfile, 64);

  assert.equal(report.lowFootprintActive, true);
  assert.equal(report.canvasDprCap, 1);
  assert.equal(report.recommendedCanvasFps, 24);
  assert.equal(report.chunkSliceMb, 1);
  assert.equal(report.memoryPressureStatus, 'SAFE');
});
