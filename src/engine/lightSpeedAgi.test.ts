import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearWasmCache,
  compileMultiFnAetherToWasm,
  getWasmCacheStats,
  Pixel100DSubstrate,
} from './aetherDeepSubstrateEngine.ts';
import { AsiAdaptiveSkillMatrix } from './asiSkillEngine.ts';
import { Aether10TPlyManifold } from './aetherPly10TManifold.ts';
import {
  benchmarkVhwsSlabVsJson,
  decodeVhwsSlab,
  encodeVhwsSlab,
} from './lightSpeedBinarySlab.ts';
import { AgiUnifiedMemoryGraph } from './agiUnifiedMemoryGraph.ts';
import { runAutonomousAsiExecutive } from './asiAutonomousExecutive.ts';
import {
  buildSovereignCartridge,
  decodeCartridgeFromVhwsSlab,
  encodeCartridgeToVhwsSlab,
} from './sovereignCartridge.ts';

describe('Light-Speed AGI/ASI Engine Suite', () => {
  it('caches compiled WebAssembly modules in LRU cache for sub-ms repeat calls', async () => {
    clearWasmCache();
    const src = 'fn fast_hash(x, y) -> i32 { return (x * 17) + (y ^ 9); }';
    const first = await compileMultiFnAetherToWasm(src);
    assert.equal(first.ok, true);
    assert.equal(first.validatedOk, true);

    const second = await compileMultiFnAetherToWasm(src);
    assert.equal(second.ok, true);
    assert.equal(second.instantiationUs, 0);
    assert.equal(second.callSampleLabel, first.callSampleLabel);

    const stats = getWasmCacheStats();
    assert.ok(stats.hits >= 1, `Expected at least 1 cache hit, got ${stats.hits}`);
    assert.ok(stats.entries >= 1);
  });

  it('retrieves vectors cleanly from contiguous Float32Array slab + 4-band SimHash LSH', () => {
    const substrate = new Pixel100DSubstrate(640);
    for (let i = 0; i < 600; i++) {
      substrate.register(`quantum lattice photonic routing node ${i % 40}`);
    }
    const needleText = 'unique crystalline photonic resonator stabilizer matrix';
    const entry = substrate.register(needleText);
    const hits = substrate.cosineSearch(needleText, 5);
    assert.ok(hits.length > 0);
    assert.equal(hits[0].key, entry.key);
  });

  it('routes adapted skills via inverted trigger index across 80+ skills', async () => {
    const matrix = new AsiAdaptiveSkillMatrix();
    for (let i = 0; i < 80; i++) {
      await matrix.adaptSkill({
        id: `bulk-skill-${i}`,
        name: `Bulk Skill ${i}`,
        category: 'systems-synthesis',
        domain: 'general-reasoning',
        triggers: [`hypertrigger_${i}`, `module_${i}`],
        procedure: `Execute fast path procedure ${i}.`,
      });
    }
    const matched = await matrix.matchAndExecute('activate hypertrigger_73 immediately', '', 3);
    assert.ok(matched.length >= 1);
    assert.equal(matched[0].skill.id, 'bulk-skill-73');
  });

  it('indexes and recalls 3D PLY attractors via inverted token index', () => {
    const manifold = new Aether10TPlyManifold();
    manifold.compileConceptBatch([
      {
        prompt: 'What is zero-copy VHWS binary slab framing?',
        target: 'VHWS aligns Float32Array and Uint32Array views with CRC32 integrity.',
        domain: 'architecture-plis',
        source: 'custom',
      },
      {
        prompt: 'Explain Grover amplitude amplification speedup',
        target: 'Grover achieves quadratic O(sqrt(N)) unstructured search speedup.',
        domain: 'quantum-science',
        source: 'pre-pixel',
      },
    ]);
    const trace = manifold.instantDecodePrompt('Explain Grover amplitude amplification speedup', 6);
    assert.ok(trace.matchedAttractor !== null);
    assert.ok(trace.matchedAttractor.target.includes('quadratic'));
  });

  it('encodes/decodes VHWS zero-copy binary slabs and rejects CRC32 tampering', () => {
    const vectors = new Float32Array([1.5, -2.25, 3.75, 0.5, -0.5, 4.0]);
    const indices = new Uint32Array([11, 22, 33]);
    const payload = new Uint8Array([9, 8, 7, 6]);
    const slab = encodeVhwsSlab({
      vectors,
      vectorDim: 3,
      indices,
      metadata: { label: 'test-slab' },
      rawPayload: payload,
    });
    const decoded = decodeVhwsSlab<{ label: string }>(slab);
    assert.equal(decoded.vectorCount, 2);
    assert.equal(decoded.vectorDim, 3);
    assert.equal(decoded.zeroCopyViews, true);
    assert.equal(decoded.metadata?.label, 'test-slab');
    assert.deepEqual(Array.from(decoded.indices), [11, 22, 33]);
    assert.deepEqual(Array.from(decoded.rawPayload), [9, 8, 7, 6]);
    assert.equal(decoded.vectors[2], 3.75);

    // Tamper check
    const tampered = slab.slice();
    tampered[tampered.length - 1] ^= 0xff;
    assert.throws(() => decodeVhwsSlab(tampered), /CRC32/);

    const bench = benchmarkVhwsSlabVsJson(128, 32);
    assert.equal(bench.crcVerified, true);
    assert.ok(bench.slabBytes < bench.jsonBytes);
  });

  it('records causal episodes, recalls subgraphs, and auto-distills rules in Unified AGI Memory Graph', () => {
    const graph = new AgiUnifiedMemoryGraph();
    graph.recordEpisode({
      prompt: 'Zero-copy DMA photonic slab bypass proof',
      outcome: 'Verified 12x speedup with CRC32 match across 64KB buffer.',
      agentId: 'aether-10t-ply',
      score: 0.96,
      proofHash: 'deadbeef12345678',
    });
    const hits = graph.querySubgraph('photonic slab bypass proof', 3);
    assert.ok(hits.length >= 1);
    const report = graph.runClosedLoopSelfImproveCheck();
    assert.ok(report.newlyDistilledRuleIds.length >= 1);
    assert.ok(report.recallHitRate >= 0.75);

    // Multi-hop causal chain traversal across proof <-> episode <-> distilled rule
    const chain = graph.traceCausalChain('proof-deadbeef1234', 3);
    assert.ok(chain.length >= 2, `Expected multi-hop chain, got ${chain.length}`);
    assert.equal(chain[0].depth, 0);
    assert.ok(chain.some((step) => step.node.kind === 'episode'));
    assert.ok(chain.some((step) => step.node.kind === 'rule'));
    const uniqueIds = new Set(chain.map((c) => c.node.id));
    assert.equal(uniqueIds.size, chain.length, 'Causal chain traversal must be cycle-free');
  });

  it('runs parallel ASI executive DAG with AGI memory graph and asiShortcutEngine wiring', async () => {
    const stagesSeen: string[] = [];
    const report = await runAutonomousAsiExecutive({
      prompt: 'Run a zero-copy sd_to_screen hardware bypass benchmark and verify fn add2(a, b) -> i32 { return a + b; }',
      agentId: 'deepseek-v41-vhw',
      onStage: (s) => stagesSeen.push(s.stage),
    });
    assert.equal(report.dagStages.length, 5);
    assert.equal(stagesSeen.length, 5);
    assert.ok(report.shortcutSummary && report.shortcutSummary.includes('Hardware Bypass'));
    assert.ok(report.compiledWasm && report.compiledWasm.validatedOk);
    assert.ok(report.verifiedFactsCount >= 2);
  });

  it('round-trips SovereignBrainCartridge + AGI Memory Graph in CRC32-verified .vhws slab', () => {
    const graph = new AgiUnifiedMemoryGraph();
    graph.recordEpisode({
      prompt: 'Persist VHWS cartridge binary graph test',
      outcome: 'Verified zero-copy CRC32 reload.',
      agentId: 'aether-10t-ply',
      score: 0.94,
    });
    const cart = buildSovereignCartridge({
      sourceLabel: 'VHWS Test Node',
      skills: [],
      plisMemories: [
        {
          agentId: 'aether-10t-ply',
          prompt: 'vhws slab key',
          target: 'aligned float32 payload',
          domain: 'architecture-plis',
        },
      ],
      knowledgeRecords: [],
      agiGraphSnapshot: graph.exportSnapshot(),
    });
    const slab = encodeCartridgeToVhwsSlab(cart);
    const decoded = decodeCartridgeFromVhwsSlab(slab);
    assert.equal(decoded.ok, true);
    assert.equal(decoded.cartridge?.crc32Hex, cart.crc32Hex);
    assert.equal(decoded.cartridge?.plisMemories.length, 1);
    assert.ok((decoded.cartridge?.agiGraphSnapshot?.nodes.length ?? 0) >= 5);

    const restoredGraph = new AgiUnifiedMemoryGraph();
    const count = restoredGraph.importSnapshot(decoded.cartridge!.agiGraphSnapshot!);
    assert.ok(count >= 5);
    assert.ok(restoredGraph.querySubgraph('cartridge binary graph', 2).length >= 1);

    // Flip a byte and verify tamper rejection
    const corrupted = slab.slice();
    corrupted[corrupted.length - 1] ^= 0xaa;
    const bad = decodeCartridgeFromVhwsSlab(corrupted);
    assert.equal(bad.ok, false);
    assert.match(bad.error || '', /CRC32/);
  });
});
