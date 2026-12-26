import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCodeEngineering,
  analyzeDistributedArchitecture,
  buildAndVerifyMerkleProof,
  computeRooflineModel,
  runPropertyBasedVerification,
  runRingLweKem,
  runSchnorrZkProof,
  sha256Hex,
  transpileAlgorithmPolyglot,
} from './advancedCodeArchSecEngine';
import { runAsiCognitiveCycle, runFullSystemAudit } from './asiShortcutEngine';

test('FIPS 180-4 SHA-256 matches exact NIST test vectors and Merkle proofs reject tampering', () => {
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );

  const valid = buildAndVerifyMerkleProof(['tx0', 'tx1', 'tx2', 'tx3', 'tx4'], 3, false);
  assert.equal(valid.verified, true);
  assert.equal(valid.merkleRoot, valid.computedRoot);

  const tampered = buildAndVerifyMerkleProof(['tx0', 'tx1', 'tx2', 'tx3', 'tx4'], 3, true);
  assert.equal(tampered.verified, false);
});

test('Post-Quantum Ring-LWE KEM over Z_3329[x]/(x^32+1) recovers exact shared secret across seeds', () => {
  for (const seed of [101, 202607, 999999]) {
    const res = runRingLweKem(seed, 2);
    assert.equal(res.modulusQ, 3329);
    assert.equal(res.exactMatch, true, `Seed ${seed} had ${res.bitErrors} bit errors`);
    assert.equal(res.originalSecretHex, res.recoveredSecretHex);
    assert.ok(res.maxNoiseMargin < res.decryptionThreshold);
  }
});

test('1536-bit RFC 3526 Safe-Prime Schnorr NIZK verifies valid witness and rejects tampered response', () => {
  const valid = runSchnorrZkProof(987654321, 'vhw-singularity-proof', false);
  assert.equal(valid.verified, true);
  assert.equal(valid.lhsGs, valid.rhsTYc);

  const forged = runSchnorrZkProof(987654321, 'vhw-singularity-proof', true);
  assert.equal(forged.verified, false);
  assert.notEqual(forged.lhsGs, forged.rhsTYc);
});

test('Static AST/SAST analyzer catches CWE flaws, estimates Big-O, and algebraic property fuzz passes', () => {
  const badCode = `
    const API_SECRET = "sk_live_prod_1234567890abcdef";
    function handler(req, items) {
      for (let i = 0; i < items.length; i++) {
        for (let j = 0; j < items.length; j++) {
          if (req.headers.token === API_SECRET) {
            db.query(\`SELECT * FROM users WHERE id = \${req.query.id}\`);
          }
        }
      }
      return eval(req.body.expr);
    }
  `;
  const rep = analyzeCodeEngineering(badCode);
  assert.equal(rep.estimatedBigO, 'O(n^2)');
  const cwes = new Set(rep.findings.map((f) => f.cwe));
  assert.equal(cwes.has('CWE-798'), true);
  assert.equal(cwes.has('CWE-89'), true);
  assert.equal(cwes.has('CWE-94'), true);
  assert.equal(cwes.has('CWE-208'), true);

  assert.equal(runPropertyBasedVerification('ring_lwe_roundtrip').allPassed, true);
  assert.equal(runPropertyBasedVerification('modular_group').allPassed, true);
  assert.equal(runPropertyBasedVerification('sort_invariants').allPassed, true);

  const rustOut = transpileAlgorithmPolyglot('bitnet_gemv', 'rust');
  assert.ok(rustOut.code.includes('trailing_zeros'));
});

test('Roofline Model and Erlang-C M/M/c distributed architecture compute exact ridge & scaling laws', () => {
  const rf = computeRooflineModel({ peakGflops: 64000, memoryBandwidthGbs: 3200 });
  assert.equal(rf.ridgePointFlopPerByte, 20);
  const spmv = rf.kernels.find((k) => k.name.includes('SpMV'));
  const gemm = rf.kernels.find((k) => k.name.includes('GEMM'));
  assert.equal(spmv?.bound, 'MEMORY-BOUND');
  assert.equal(gemm?.bound, 'COMPUTE-BOUND');

  const arch = analyzeDistributedArchitecture({
    arrivalRateRps: 4200,
    serviceRatePerNodeRps: 650,
    serversC: 8,
    parallelFractionP: 0.96,
    pbftTotalNodes: 10,
  });
  assert.equal(arch.stableQueue, true);
  assert.ok(arch.utilizationRho > 0.7 && arch.utilizationRho < 0.9);
  assert.equal(arch.pbftMaxByzantineFaults, 3);
  assert.equal(arch.pbftQuorumSize, 7);
  assert.ok(arch.gustafsonSpeedupAt64Cores > arch.amdahlSpeedupAt64Cores);
  assert.ok(arch.consistentHashStdDevPct < 25);
});

test('8-Tier ASI Singularity Orchestrator and 18-Subsystem System Audit pass 100%', () => {
  const asi = runAsiCognitiveCycle('Full singularity architecture, math, quantum, and post-quantum security proof');
  assert.equal(asi.safetyVerdict, 'ALLOW_CONTAINED');
  assert.equal(asi.tiers.length, 8);
  assert.equal(asi.proofMetrics.length, 4);
  assert.ok(asi.proofMetrics.every((m) => m.verified));

  const blocked = runAsiCognitiveCycle('rm -rf / && eval("exploit")');
  assert.equal(blocked.safetyVerdict, 'QUARANTINED_PIXEL_MATRIX');

  const audit = runFullSystemAudit();
  assert.equal(audit.totalChecks, 18);
  assert.equal(audit.passedChecks, 18, `Failed audit items: ${audit.items.filter((i) => !i.passed).map((i) => i.id + ':' + i.evidence).join('; ')}`);
});
