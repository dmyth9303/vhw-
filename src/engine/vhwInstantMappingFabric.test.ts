import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFastCrc32Hex,
  formatByteScale,
  formatThroughputScale,
  runInstantExaFabricPipeline,
} from './vhwInstantMappingFabric';

test('formatByteScale and formatThroughputScale format EB/PB/TB/GB/MB cleanly', () => {
  assert.equal(formatByteScale(1.5e18), '1.50 EB');
  assert.equal(formatByteScale(250e15), '250.00 PB');
  assert.equal(formatThroughputScale(1e18), '1.00 EB/s');
  assert.equal(formatThroughputScale(500e15), '500.00 PB/s');
});

test('computeFastCrc32Hex is deterministic and detects 1-byte mutation', () => {
  const a = new TextEncoder().encode('vhw-instant-mapping');
  const b = new TextEncoder().encode('vhw-instant-mappinh');
  const crcA1 = computeFastCrc32Hex(a);
  const crcA2 = computeFastCrc32Hex(a);
  const crcB = computeFastCrc32Hex(b);
  assert.equal(crcA1, crcA2);
  assert.notEqual(crcA1, crcB);
  assert.match(crcA1, /^0x[0-9A-F]{8}$/);
});

test('runInstantExaFabricPipeline executes all 6 real ops (WRITE, READ, SCAN, EXECUTE, ANALYZE, THINK)', () => {
  const report = runInstantExaFabricPipeline(
    'Calculate 42 * 137 + 19 and compute d/dx of 3*x^2 + 5*x.',
    '',
    { repoId: 'onnx-community/Qwen2.5-0.5B-Instruct', dtype: 'int8' }
  );

  assert.equal(report.allOpsVerified, true);
  assert.equal(report.ops.length, 6);
  assert.deepEqual(
    report.ops.map((o) => o.op),
    ['WRITE', 'READ', 'SCAN', 'EXECUTE', 'ANALYZE', 'THINK']
  );

  // Exact arithmetic & calculus grounding must be extracted in ANALYZE without false polynomial arithmetic
  assert.ok(report.grounding.verifiedFacts.some((f) => f.statement.includes('5773')));
  assert.ok(report.grounding.verifiedFacts.some((f) => f.solver === 'VHW Symbolic Calculus'));
  assert.equal(
    report.grounding.verifiedFacts.some((f) => f.statement.includes('2 + 5 = 7')),
    false
  );
  assert.ok(report.aetherStepsExecuted > 0);
  assert.ok(report.aggregateMappedEbPerSec > 0);
  assert.ok(report.ops.every((o) => o.elapsedUs > 0 && o.physicalMbPerSec > 0));
});

test('CoW deduplication triggers on repeated identical WRITE/READ mapping', () => {
  const prompt = 'Audit: db.query("SELECT * FROM users WHERE id=" + req.query.id); const API_KEY = "sk_live_abc1234567890";';
  const r1 = runInstantExaFabricPipeline(prompt, '', {
    repoId: 'onnx-community/SmolLM2-135M-Instruct-ONNX',
    dtype: 'int8',
  });
  const r2 = runInstantExaFabricPipeline(prompt, '', {
    repoId: 'onnx-community/SmolLM2-135M-Instruct-ONNX',
    dtype: 'int8',
  });
  assert.equal(r1.grounding.securityFindings.length >= 2, true);
  assert.equal(r2.virtualPageDescriptor.dedupBypassed, true);
  assert.equal(r1.virtualPageDescriptor.crc32Hex, r2.virtualPageDescriptor.crc32Hex);
});
