import test from 'node:test';
import assert from 'node:assert/strict';
import {
  differentiatePolynomial,
  dispatchRealAetherTools,
  evaluateCompetitiveResponse,
  integratePolynomial,
  solveQuadraticEquation,
} from './aetherRealToolRouter.ts';

test('differentiates and integrates polynomials symbolically and solves quadratic equations', () => {
  const d1 = differentiatePolynomial('5x^4 - 3x^2 + 7x - 2');
  assert.ok(d1, 'Expected non-null derivative');
  assert.ok(d1.includes('20x^3'), `Expected 20x^3 in ${d1}`);
  assert.ok(d1.includes('- 6x'), `Expected - 6x in ${d1}`);
  assert.ok(d1.includes('+ 7'), `Expected + 7 in ${d1}`);

  const d2 = differentiatePolynomial('x^3 + 2x^2 - 9');
  assert.equal(d2, '3x^2 + 4x');

  const i1 = integratePolynomial('6x^2 - 4x + 5');
  assert.equal(i1, '2x^3 - 2x^2 + 5x + C');

  const qReal = solveQuadraticEquation('2x^2 - 5x - 3 = 0');
  assert.ok(qReal);
  assert.equal(qReal.discriminant, 49);
  assert.ok(qReal.rootsSummary.includes('3') && qReal.rootsSummary.includes('-0.5'));

  const qComplex = solveQuadraticEquation('x^2 + 2x + 5 = 0');
  assert.ok(qComplex);
  assert.equal(qComplex.discriminant, -16);
  assert.ok(qComplex.rootsSummary.includes('2i'));
});

test('computes arbitrary factorials, prime factorizations, derivatives, and Lorentz factors dynamically', () => {
  const res = dispatchRealAetherTools(
    'Compute 20!, prime-factor 999983, differentiate 5x^4 - 3x^2 + 7x - 2, and calculate Lorentz gamma at 0.866c.'
  );
  assert.ok(res.toolsInvoked.length > 0);
  const joined = res.allFacts.join('\n');
  assert.ok(joined.includes('2432902008176640000'), `Missing 20! in:\n${joined}`);
  assert.ok(joined.includes('999983'), `Missing 999983 prime analysis in:\n${joined}`);
  assert.ok(joined.includes('20x^3'), `Missing symbolic derivative in:\n${joined}`);
  assert.match(joined, /1\.99\d+|2\.00\d+/);
});

test('dispatches real Quantum Grover, Post-Quantum Ring-LWE, Schnorr ZK, Audio DSP, and LiDAR SLAM engines', () => {
  const res = dispatchRealAetherTools(
    'Run a 4-qubit Grover search, Ring-LWE post-quantum KEM, Schnorr zero-knowledge proof, Audio DSP noise reduction, and LiDAR SLAM pathfinding.'
  );
  const domains = res.toolsInvoked.map((t) => t.domain).join(' | ');
  assert.ok(domains.includes('Scientific & Quantum'));
  assert.ok(domains.includes('Cryptography & Systems'));
  assert.ok(domains.includes('Audio DSP'));
  assert.ok(domains.includes('Hardware, RF, SLAM'));
  const joined = res.allFacts.join('\n');
  assert.ok(joined.includes('Quantum Grover Search'));
  assert.ok(joined.includes('exact match=true'));
  assert.ok(joined.includes('verified=true'));
  assert.ok(joined.includes('Live Audio DSP Engine'));
  assert.ok(joined.includes('LiDAR SLAM'));
});

test('ranks a tool-grounded live neural response competitively higher than a weak ungrounded stub', () => {
  const dispatch = dispatchRealAetherTools('Run a 4-qubit Grover search verification.');
  const strong = evaluateCompetitiveResponse({
    prompt: 'Explain quantum entanglement and run a 4-qubit Grover search verification.',
    content: `Quantum entanglement links two qubits so measuring one determines the other.\n\n- ${dispatch.allFacts.join('\n- ')}`,
    thoughtProcess: 'Verified 4-qubit Grover statevector simulation + live neural synthesis.',
    totalMs: 420,
    verifiedFactsCount: dispatch.allFacts.length,
    usedLiveNeural: true,
    sandboxExecuted: false,
    ragHits: 1,
  });
  const weak = evaluateCompetitiveResponse({
    prompt: 'Explain quantum entanglement and run a 4-qubit Grover search verification.',
    content: 'OK.',
    thoughtProcess: null,
    totalMs: 420,
    verifiedFactsCount: 0,
    usedLiveNeural: false,
    sandboxExecuted: false,
    ragHits: 0,
  });
  assert.ok(strong.total > weak.total + 25, `Expected strong (${strong.total}) > weak (${weak.total}) + 25`);
  assert.ok(strong.total <= 100);
  assert.ok(strong.grounding > weak.grounding);
});

test('does not trigger Quantum Grover on post-quantum prompts and synthesizes runnable JS Fibonacci snippet', () => {
  const pqc = dispatchRealAetherTools(
    'Run a Ring-LWE post-quantum key exchange and 1536-bit Schnorr zero-knowledge proof, then explain why lattices resist Shor’s algorithm.'
  );
  const pqcFacts = pqc.allFacts.join('\n');
  assert.ok(pqcFacts.includes('Ring-LWE Post-Quantum KEM'));
  assert.ok(pqcFacts.includes('1536-bit Schnorr NIZK Proof'));
  assert.ok(!pqcFacts.includes('Quantum Grover Search'), 'post-quantum should not trigger Grover Search');

  const fib = dispatchRealAetherTools(
    'Write a JavaScript snippet that computes the first 10 Fibonacci numbers and calls console.log on the array.'
  );
  const synthTool = fib.toolsInvoked.find((t) => t.toolId === 'code-synthesis-verified');
  assert.ok(synthTool && synthTool.codeBlock, 'Expected synthesized codeBlock');
  assert.equal(synthTool.codeBlock.lang, 'javascript');
  assert.ok(synthTool.codeBlock.code.includes('console.log'));
  assert.equal(synthTool.codeOutput, '[0,1,1,2,3,5,8,13,21,34]');
});

