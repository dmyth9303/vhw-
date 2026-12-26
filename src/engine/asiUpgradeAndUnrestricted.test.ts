import assert from 'node:assert/strict';
import test from 'node:test';

import {
  compileMultiFnAetherToWasm,
  Pixel100DSubstrate,
} from './aetherDeepSubstrateEngine.ts';
import {
  injectInstantSkillMemory,
  runTrainedArchitectureForward,
  trainAetherAgent,
} from './aetherNeuralArchitectures.ts';
import { dispatchRealAetherTools } from './aetherRealToolRouter.ts';
import { linkWitSubtractiveContract } from './aetherSubstrate.ts';
import { AsiAdaptiveSkillMatrix } from './asiSkillEngine.ts';
import { runPureVhwStandalonePrompt } from './vhwMillionTokenEngine.ts';

test('Aether->WASM compiler supports bitwise ops and imperative while/if control flow', async () => {
  const source = `
fn gcd_step(a, b) -> {
  while (b != 0) {
    let t = a % b;
    a = b;
    b = t;
  }
  return a;
}

fn pack_cache_slot(layer, x, y) -> ((layer & 7) << 13) | ((y & 127) << 6) | (x & 63)

fn mask_xor(x, y) -> {
  let z = (x ^ y) & 255;
  if (z == 0) {
    return 1;
  } else {
    return z >> 1;
  }
}
`;

  const res = await compileMultiFnAetherToWasm(source, { fnName: 'gcd_step', args: [48, 18] });
  assert.equal(res.ok, true, res.error);
  assert.equal(res.validatedOk, true);
  assert.equal(res.callSampleResult, 6);

  const wasmCopy = new ArrayBuffer(res.wasmBytes.length);
  new Uint8Array(wasmCopy).set(res.wasmBytes);
  const { instance } = await WebAssembly.instantiate(wasmCopy, {});

  const gcd = instance.exports.gcd_step as (a: number, b: number) => number;
  const pack = instance.exports.pack_cache_slot as (l: number, x: number, y: number) => number;
  const maskXor = instance.exports.mask_xor as (x: number, y: number) => number;

  assert.equal(gcd(1071, 462), 21);
  assert.equal(pack(3, 17, 5), ((3 & 7) << 13) | ((5 & 127) << 6) | (17 & 63));
  assert.equal(maskXor(42, 42), 1);
  assert.equal(maskXor(0b1010, 0b0010), 4);
});

test('WIT Subtractive Linker grows portTable and qpTable dynamically past 64 slots', () => {
  const lines: string[] = [];
  for (let i = 0; i < 110; i++) {
    lines.push(`port_open(${4000 + i}, "tcp", "svc_${i}")`);
    lines.push(`vhw_lightnet_route("nodeA", "nodeB", ${1530 + (i % 40)}, 64)`);
  }
  const report = linkWitSubtractiveContract(lines.join('\n'));

  assert.equal(report.bindings.length, 220);
  assert.equal(report.qpDescriptorsBound, 110);
  assert.ok(report.resourceTableSlots >= 220);
  assert.ok(report.portTable.length >= 256);
  assert.ok(report.qpTable.length >= 110 * 4);
  assert.equal(report.portTable[0], 4000);
  assert.equal(report.portTable[218], 4109);
  assert.equal(report.qpTable[109 * 4], 109);
});

test('Pixel100DSubstrate supports >2000 entries by default and unbounded when maxEntries=0', () => {
  const sub = new Pixel100DSubstrate();
  for (let i = 0; i < 2300; i++) {
    sub.register(`asi substrate node descriptor token-${i}`, { confidence: 0.9 });
  }
  assert.ok(sub.size() >= 2300);

  const unbounded = new Pixel100DSubstrate(0);
  for (let i = 0; i < 2500; i++) {
    unbounded.register(`unbounded-entry-${i}`);
  }
  assert.ok(unbounded.size() >= 2500);
});

test('AsiAdaptiveSkillMatrix adapts custom WASM skills with zero hindrance and executes live', async () => {
  const matrix = new AsiAdaptiveSkillMatrix(true);
  const initialCount = matrix.listSkills().length;
  assert.ok(initialCount >= 8);

  const adapted = await matrix.adaptSkill({
    name: 'Iterative Factorial Accelerator',
    category: 'user-adapted',
    domain: 'math-symbolic',
    triggers: ['iterative factorial', 'asi fact kernel'],
    procedure: 'Compute integer factorial iteratively in WebAssembly without recursion limits.',
    wasmKernelSource:
      'fn fact_iter(n) -> { let acc = 1; while (n > 1) { acc = acc * n; n = n - 1; } return acc; }',
  });

  assert.equal(adapted.wasmVerified, true);
  assert.ok(adapted.wasmSampleOutput?.includes('fact_iter'));

  const matches = await matrix.matchAndExecute('Run iterative factorial via asi fact kernel', '', 3);
  assert.ok(matches.length >= 1);
  assert.equal(matches[0].skill.id, adapted.id);
  assert.ok(matches[0].wasmExecutedOutput?.includes('fact_iter'));

  // Builtin cannot be removed, custom skill can be removed
  assert.equal(matrix.removeSkill('asi-recursive-planner'), false);
  assert.equal(matrix.removeSkill(adapted.id), true);

  // Serialization / persistence round-trip
  const matrix2 = new AsiAdaptiveSkillMatrix(true);
  matrix2.loadPersistedSkills([adapted]);
  const rehydrated = matrix2.listSkills().find((s) => s.id === adapted.id);
  assert.ok(rehydrated);
  assert.equal(rehydrated?.name, adapted.name);
});

test('Neural agent training accepts >50 custom samples without 30-sample clamp and supports 0-epoch skill injection', () => {
  const samples = Array.from({ length: 65 }, (_, i) => ({
    input: `How does VHW optical lane ${i} route telemetry without copies?`,
    target: `Optical lane ${i} binds directly to static QP descriptor ${i} with zero CPU copy.`,
  }));

  const trained = trainAetherAgent(undefined, 'deepseek-v32-vhw', {
    architecturePreset: 'plis-pils-ncm-rea',
    customSamples: samples,
    epochs: 12,
  });

  assert.equal(trained.customSampleCount, 65);
  assert.equal(trained.trained, true);

  const updated = injectInstantSkillMemory(trained, 'deepseek-v32-vhw', {
    input: 'zero-hindrance optical bypass handshake protocol',
    target: 'Use RDMA RoCEv2 + static WIT QP ring with 0 intermediate copies.',
    domain: 'architecture-plis',
  });

  assert.equal(updated.customSampleCount, 66);
  const hit = runTrainedArchitectureForward(updated, 'zero-hindrance optical bypass handshake protocol');
  assert.ok(hit.matchedMemory);
  assert.ok(hit.matchedMemory.target.includes('RDMA RoCEv2'));
});

test('Pure VHW standalone BitNet removes 64-token cap & tool router synthesizes new algorithms', () => {
  const unrestricted = runPureVhwStandalonePrompt(
    'Synthesize a VHW BitNet continuation for unrestricted ASI context.',
    { repoId: 'vhw-native/bitnet-b158-standalone' },
    0
  );
  assert.ok(unrestricted.reply.includes('Unrestricted'));
  assert.equal(unrestricted.resolvedBudget, 512);
  assert.ok(unrestricted.tokensGenerated > 0);

  const explicitLarge = runPureVhwStandalonePrompt(
    'Continue VHW ternary kernel execution.',
    { repoId: 'vhw-native/bitnet-b158-standalone' },
    256
  );
  assert.ok(explicitLarge.reply.includes('256 tok budget'));
  assert.equal(explicitLarge.resolvedBudget, 256);
  assert.ok(explicitLarge.tokensGenerated > 0);

  const lruTools = dispatchRealAetherTools('Implement an LRU cache in TypeScript with O(1) lookup');
  const lruCode = lruTools.toolsInvoked.find((t) => t.toolId === 'code-synthesis-verified');
  assert.ok(lruCode?.codeBlock?.code.includes('class LruCache'));

  const dijkTools = dispatchRealAetherTools('Write Dijkstra shortest path algorithm in JavaScript');
  const dijkCode = dijkTools.toolsInvoked.find((t) => t.toolId === 'code-synthesis-verified');
  assert.ok(dijkCode?.codeBlock?.code.includes('function dijkstra'));

  const retryTools = dispatchRealAetherTools('Create a retry with exponential backoff helper function in TypeScript');
  const retryCode = retryTools.toolsInvoked.find((t) => t.toolId === 'code-synthesis-verified');
  assert.ok(retryCode?.codeBlock?.code.includes('retryWithBackoff'));
});
