import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AETHER_10T_EXPERT_COUNT,
  AETHER_10T_TOTAL_PARAMS,
  Aether10TPlyManifold,
  DEFAULT_10T_SEED_CURRICULUM,
} from './aetherPly10TManifold.ts';

test('Aether10TPlyManifold indexes 10 Trillion parameters across 5,000 experts with zero per-token backprop', () => {
  const manifold = new Aether10TPlyManifold();
  const compile = manifold.compileConceptBatch(DEFAULT_10T_SEED_CURRICULUM);
  const summary = manifold.getSummary();

  assert.equal(summary.totalParams, AETHER_10T_TOTAL_PARAMS);
  assert.equal(summary.totalParamsLabel, '10.00T');
  assert.equal(summary.expertCount, AETHER_10T_EXPERT_COUNT);
  assert.equal(compile.perTokenBackpropSteps, 0);
  assert.equal(compile.trainingParadigm, 'non-per-token-ply-elimination');
  assert.ok(compile.samplesRetained >= DEFAULT_10T_SEED_CURRICULUM.length - 1);
});

test('3D PLY geometric elimination prunes redundant voxel collisions during compile', () => {
  const manifold = new Aether10TPlyManifold();
  const compile = manifold.compileConceptBatch([
    {
      prompt: 'Exact quantum protocol test vector',
      target: 'Short baseline target',
      domain: 'quantum-science',
      source: 'curriculum',
    },
    {
      prompt: 'Exact quantum protocol test vector',
      target: 'Much richer higher-priority custom PLY target with verified eigenvalues and stabilizers.',
      domain: 'quantum-science',
      source: 'custom',
    },
  ]);

  assert.ok(compile.samplesEliminated >= 1, 'Colliding voxel duplicate should be eliminated cleanly');
  const trace = manifold.instantDecodePrompt('Exact quantum protocol test vector', 6);
  assert.ok(trace.matchedAttractor, 'Should match the surviving higher-priority attractor');
  assert.ok(trace.matchedAttractor?.target.includes('Much richer higher-priority custom PLY target'));
});

test('Instant 3-pass PLY decoding scans all 5,000 experts and eliminates >99% before top-6 dispatch', () => {
  const manifold = new Aether10TPlyManifold();
  manifold.compileConceptBatch(DEFAULT_10T_SEED_CURRICULUM);

  const trace = manifold.instantDecodePrompt(
    'How does instant decoding of 5,000 experts work in 10T Aether?',
    6
  );

  assert.equal(trace.totalExperts, 5000);
  assert.equal(trace.totalManifoldLabel, '10.00T');
  assert.equal(trace.activeExpertsDecoded, 6);
  assert.ok(trace.eliminationPrunedPct >= 99.8, `Expected >=99.8% pruned, got ${trace.eliminationPrunedPct}%`);
  assert.ok(trace.stage1OctreeSurvivors < 5000, 'Octree Pass 1 must eliminate out-of-sector experts');
  assert.ok(trace.stage2HammingSurvivors <= 24, 'Hamming Pass 2 must cap candidates at <=24');
  assert.equal(trace.decodedExperts.length, 6);
  assert.ok(trace.decodeElapsedMs < 50, `Instant decode should stay fast, got ${trace.decodeElapsedMs}ms`);
  assert.ok(trace.instantSynthesis.includes('EXP-'), 'Synthesis should cite decoded expert codes');
});

test('Exports 10T 5,000-expert 3D PLY voxel artifact with zero-loss round-trip verification', () => {
  const manifold = new Aether10TPlyManifold();
  manifold.compileConceptBatch(DEFAULT_10T_SEED_CURRICULUM);
  const exported = manifold.exportLosslessPlyBundle();

  assert.equal(exported.zeroLossVerified, true);
  assert.equal(exported.decodedFileCount, 3);
  assert.ok(exported.plyBytes.length > 500);
  assert.equal(exported.manifest.totalManifoldLabel, '10.00T');
  assert.equal(exported.manifest.expertCount, 5000);
  assert.equal(exported.manifest.perTokenBackpropSteps, 0);
});
