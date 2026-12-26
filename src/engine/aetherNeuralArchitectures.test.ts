import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_AETHER_AGENT_IDS,
  ARCHITECTURE_PRESETS,
  activateZeroTrainingArchitecture,
  createDefaultAgentRegistry,
  createUntrainedAgentState,
  runTrainedArchitectureForward,
  trainAetherAgent,
  trainAllAetherAgents,
} from './aetherNeuralArchitectures.ts';
import {
  harvestPrePixelDatasetsFromDisk,
  parseUserPrePixelDataset,
  runTrainBeforePixelPipeline,
} from './aetherPrePixelTrainer.ts';

test('All 4 Zero-Training Powerhouses activate in 0 epochs with instant PLIS & Modern Hopfield recall', () => {
  const zeroPresets = ARCHITECTURE_PRESETS.filter((p) => p.trainingMode === 'training-free');
  assert.equal(zeroPresets.length, 4, 'Expected 4 zero-training powerhouse presets');

  const customQ = 'What is the zero-training PLIS crystal code for Reactor 9?';
  const customA = 'CRYSTAL-ZERO-991 (0 backprop epochs, O(1) Hopfield lock)';

  for (const preset of zeroPresets) {
    const activated = activateZeroTrainingArchitecture('frontier-9-oracle', preset.id, [
      { input: customQ, target: customA, domain: 'architecture-plis', memoryType: 'custom' },
    ]);

    assert.equal(activated.trainingMode, 'training-free');
    assert.equal(activated.trained, true);
    assert.equal(activated.epochsTrained, 0, `${preset.id} must require 0 gradient epochs`);
    assert.ok(activated.afterAccuracyPct >= 88, `Expected analytical accuracy >= 88% on ${preset.id}`);
    assert.ok(activated.plisSlots.length >= 20, `Expected PLIS/Hopfield slots populated on ${preset.id}`);

    const trace = runTrainedArchitectureForward(activated, customQ);
    assert.equal(trace.trainingMode, 'training-free');
    assert.equal(trace.epochsTrained, 0);
    assert.equal(trace.plisInstantHit, true, `Expected O(1) PLIS instant hit on ${preset.id}`);
    assert.equal(trace.matchedMemory?.target, customA);
    assert.ok(Number.isFinite(trace.hopfieldEnergy), 'Expected finite Modern Hopfield energy');
  }
});

test('PLIS+PILS+NCM+JEPA+REA trainable stack strictly decreases loss, shrinks PILS residual, and increases Jev accuracy', () => {
  const untrained = createUntrainedAgentState('deepseek-v41-vhw', 'plis-pils-ncm-rea');
  assert.equal(untrained.trained, false);
  assert.equal(untrained.trainingMode, 'trainable');

  const trained = trainAetherAgent(untrained, 'deepseek-v41-vhw', {
    architecturePreset: 'plis-pils-ncm-rea',
    epochs: 28,
    learningRate: 0.24,
  });

  assert.equal(trained.trained, true);
  assert.equal(trained.epochsTrained, 28);
  assert.ok(
    trained.afterLoss < trained.beforeLoss,
    `Expected afterLoss (${trained.afterLoss}) < beforeLoss (${trained.beforeLoss})`
  );
  assert.ok(
    trained.afterPilsResidual < trained.beforePilsResidual,
    `Expected afterPilsResidual (${trained.afterPilsResidual}) < beforePilsResidual (${trained.beforePilsResidual})`
  );
  assert.ok(
    trained.afterAccuracyPct > trained.beforeAccuracyPct,
    `Expected afterAccuracyPct (${trained.afterAccuracyPct}) > beforeAccuracyPct (${trained.beforeAccuracyPct})`
  );
  assert.ok(
    trained.afterAccuracyPct >= 88,
    `Expected trained Jev accuracy >= 88%, got ${trained.afterAccuracyPct}%`
  );
  assert.ok(trained.history.length >= 2, 'Expected epoch loss history points');
  assert.ok(trained.plisSlots.length >= 20, 'Expected PLIS Instant Mapping slots populated');
});

test('Custom user training knowledge is immediately recalled via PLIS Instant Mapping & System 0 REA routing', () => {
  const customPrompt = 'What is the internal codename of Aether Substrate Node 7?';
  const customAnswer = 'Obsidian Hyper-Lattice v9 (zero-friction PLIS crystal)';

  const trained = trainAetherAgent(undefined, 'kimi-k3-vhw', {
    architecturePreset: 'ptwm-jepa-jev-thm',
    epochs: 24,
    customSamples: [{ input: customPrompt, target: customAnswer }],
  });

  const trace = runTrainedArchitectureForward(trained, customPrompt);
  assert.equal(trace.trained, true);
  assert.equal(trace.plisInstantHit, true);
  assert.ok(trace.matchedMemory, 'Expected matched PLIS custom memory');
  assert.equal(trace.matchedMemory?.target, customAnswer);
  assert.equal(trace.matchedMemory?.memoryType, 'custom');
  assert.equal(trace.reaTier, 'System 0 (Cerebellum)');
  assert.ok(trace.thoughtLines.length >= 5, 'Expected full 5-stage architecture trace lines');
});

test('All 8 architecture presets (4 zero-training + 4 trainable) and all 10 Aether agents operate cleanly via trainAllAetherAgents', () => {
  assert.equal(ARCHITECTURE_PRESETS.length, 8);
  for (const preset of ARCHITECTURE_PRESETS) {
    const reg = createDefaultAgentRegistry();
    const res = trainAllAetherAgents(reg, {
      architecturePreset: preset.id,
      epochs: 12,
    });
    assert.equal(res.summaries.length, ALL_AETHER_AGENT_IDS.length);
    for (const s of res.summaries) {
      assert.equal(s.trained, true);
      assert.equal(s.architecturePreset, preset.id);
      if (preset.trainingMode === 'training-free') {
        assert.equal(s.epochsTrained, 0, `Zero-training preset ${preset.id} must stay at 0 epochs`);
        assert.ok(s.afterAccuracyPct >= 88);
      } else {
        assert.equal(s.epochsTrained, 12);
        assert.ok(s.afterLoss < s.beforeLoss, `Loss must drop for ${s.agentId} on ${preset.id}`);
        assert.ok(s.afterPilsResidual < s.beforePilsResidual, `PILS residual must drop for ${s.agentId}`);
      }
    }
  }
});

test('Pre-Pixel Dataset Harvester & Train-Before-Pixel -> Lossless PLY/VPX Pipeline verifies 0 bytes lost', () => {
  const publicVaultDir = path.resolve(process.cwd(), 'public', 'vhw-pixel-vault');
  const llmCacheDir = path.resolve(process.cwd(), '.vhw-llm-cache');

  // Verify JSONL user dataset parser
  const extraJsonl = [
    JSON.stringify({
      prompt: 'What is the pre-pixel compression ratio of Aether Voxel Vault Alpha?',
      completion: '38.4x ternary BitNet + 0-byte-loss RGB24 PLY packing.',
    }),
    JSON.stringify({
      input: 'Which architectures require zero training epochs in Aether?',
      output: '#75 PLIS, #80 HLIR + #98 CIG + #104 MALS + #107 TIS, and #83 EDLF + #53 Modern Hopfield + #90 kNN.',
    }),
  ].join('\n');

  const parsedUser = parseUserPrePixelDataset(extraJsonl, 'custom-prepixel.jsonl');
  assert.equal(parsedUser.length, 2);

  // Verify real harvest from disk
  const harvest = harvestPrePixelDatasetsFromDisk({
    publicVaultDir,
    llmCacheDir,
    extraDatasetText: extraJsonl,
    extraDatasetName: 'custom-prepixel.jsonl',
  });
  assert.ok(harvest.totalSourceCount >= 5, `Expected >= 5 harvested sources, got ${harvest.totalSourceCount}`);
  assert.ok(harvest.samples.length >= 10, `Expected >= 10 harvested pre-pixel samples, got ${harvest.samples.length}`);

  // Verify per-agent respective pixel datasets (DeepSeek text_config, Kimi-K3 Python, 73nz ONNX, 9-Oracle)
  assert.ok(
    (harvest.agentSamplesMap['deepseek-v41-vhw']?.length ?? 0) >= 4,
    'Expected dedicated pixel samples for deepseek-v41-vhw'
  );
  assert.ok(
    !harvest.agentSamplesMap['deepseek-v41-vhw'].some((s) => s.target.includes('hidden_size=N/A')),
    'Expected unwrapped text_config hidden_size for DeepSeek-V4.1'
  );
  assert.ok(
    harvest.agentSamplesMap['kimi-k3-vhw']?.some((s) => s.target.includes('KimiLinearConfig') || s.target.includes('Kimi-K3')),
    'Expected pixel-decoded KimiLinearConfig / Kimi-K3 specs'
  );
  assert.ok(
    harvest.agentSamplesMap['local-onnx-smollm2']?.some((s) => s.target.includes('73nz') || s.target.includes('SmolLM2')),
    'Expected 73nz local ONNX weights/tokenizer samples for local-onnx-smollm2'
  );

  // Run full Stage 1 (Harvest) -> Stage 2 (Dual-Mode Train + Zero-Train) -> Stage 3 (Lossless PLY/VPX)
  const initialRegistry = createDefaultAgentRegistry();
  const { registry, report } = runTrainBeforePixelPipeline({
    registry: initialRegistry,
    publicVaultDir,
    llmCacheDir,
    epochs: 12,
    restoreOptimalPresets: true,
    preserveAgentPresets: true,
    extraDatasetText: extraJsonl,
    extraDatasetName: 'custom-prepixel.jsonl',
  });

  assert.equal(report.ok, true);
  assert.ok(report.trainableAgentsTrained >= 4, 'Expected >= 4 trainable agents trained');
  assert.ok(report.zeroTrainingAgentsActivated >= 3, 'Expected >= 3 zero-training agents activated');
  assert.equal(report.pixelEncoding.zeroLossVerified, true, 'PLY round-trip SHA-256 verification must prove 0 bytes lost');
  assert.ok(report.pixelEncoding.plyBytes > 1024, 'Expected non-trivial encoded PLY carrier');
  assert.ok(report.pixelEncoding.vpxBytes > 512, 'Expected non-trivial encoded VPX reel');

  for (const agentId of ALL_AETHER_AGENT_IDS) {
    assert.ok(
      registry[agentId]?.prePixelProvenance?.respectiveDatasetLabel,
      `Expected respectiveDatasetLabel for ${agentId}`
    );
    assert.ok(
      (registry[agentId]?.prePixelProvenance?.respectiveSampleCount ?? 0) >= 4,
      `Expected >= 4 respective pixel samples for ${agentId}`
    );
  }

  // Verify zero-training agent stayed 0 epochs and trained agent kept pre-pixel provenance + instant recall
  const zeroAgent = registry['frontier-9-oracle'];
  assert.equal(zeroAgent.trainingMode, 'training-free');
  assert.equal(zeroAgent.epochsTrained, 0);

  const trainedAgent = registry['deepseek-v41-vhw'];
  assert.equal(trainedAgent.trainingMode, 'trainable');
  assert.equal(trainedAgent.epochsTrained, 12);
  assert.equal(trainedAgent.prePixelProvenance?.trainedBeforePixelEncoding, true);
  assert.equal(trainedAgent.prePixelProvenance?.pixelZeroLossVerified, true);

  const trace = runTrainedArchitectureForward(
    trainedAgent,
    'What is the pre-pixel compression ratio of Aether Voxel Vault Alpha?'
  );
  assert.equal(trace.plisInstantHit, true);
  assert.ok(trace.matchedMemory?.target.includes('38.4x'));
  assert.equal(trace.plyElimination10T?.totalExperts, 5000);
  assert.equal(trace.plyElimination10T?.totalManifoldLabel, '10.00T');
  assert.ok((report.manifold10T?.expertCount ?? 0) === 5000);
});
