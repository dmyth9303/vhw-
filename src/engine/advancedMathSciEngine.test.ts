import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeControlSystem,
  analyzeInformationTheory,
  choleskyDecomposition,
  jacobiSymmetricEigen,
  optimizeMultivariateBfgs,
  qrDecomposition,
  runDepolarizingNoiseAnalysis,
  runGroverSearch,
  solveFemTrussBridge,
  solveHeatPde1D,
  solveLinearSystemVerified,
  solveLorenzRk45,
} from './advancedMathSciEngine';

test('QR, Jacobi Symmetric Eigen, Cholesky & Verified Linear Solve satisfy strict numerical residual bounds', () => {
  const A = [
    [6, 2, 1],
    [2, 5, 2],
    [1, 2, 4],
  ];
  const qr = qrDecomposition(A);
  assert.ok(qr.orthogonalityError < 1e-9, `Expected Q^T Q = I, got err ${qr.orthogonalityError}`);
  assert.ok(qr.reconstructionError < 1e-9, `Expected QR = A, got err ${qr.reconstructionError}`);

  const eig = jacobiSymmetricEigen(A);
  assert.equal(eig.eigenvalues.length, 3);
  assert.equal(eig.isPositiveDefinite, true);
  assert.ok(eig.maxResidualNorm < 1e-8, `Eigen residual too large: ${eig.maxResidualNorm}`);
  // Trace(A) = 6 + 5 + 4 = 15 == sum(eigenvalues)
  const eigSum = eig.eigenvalues.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(eigSum - 15) < 1e-5);

  const chol = choleskyDecomposition(A);
  assert.equal(chol.positiveDefinite, true);
  assert.ok(chol.reconstructionError < 1e-9);

  const lin = solveLinearSystemVerified(A, [9, 9, 7]);
  assert.ok(lin.residualNormL2 < 1e-7);
  assert.ok(Math.abs(lin.x[0] - 1) < 1e-6);
  assert.ok(Math.abs(lin.x[1] - 1) < 1e-6);
  assert.ok(Math.abs(lin.x[2] - 1) < 1e-6);
});

test('Dormand-Prince RK45 Lorenz chaos & Crank-Nicolson 1D Heat PDE satisfy stability and physics', () => {
  const lor = solveLorenzRk45({ tEnd: 12, tol: 1e-6 });
  assert.ok(lor.acceptedSteps > 50);
  assert.ok(lor.points.length > 50);
  assert.ok(lor.estimatedLyapunov > 0.3 && lor.estimatedLyapunov < 2.0);

  const cn = solveHeatPde1D({ method: 'crank-nicolson', nx: 40, steps: 80, dt: 0.01 });
  assert.equal(cn.stable, true);
  assert.ok(cn.peakFinal < cn.peakInitial);
  assert.ok(cn.totalThermalEnergyFinal < cn.totalThermalEnergyInitial);
  assert.ok(cn.maxAbsValue <= 1.0001);

  // Explicit FTCS with large CFL r > 0.5 flags instability accurately
  const ftcsUnstable = solveHeatPde1D({ method: 'ftcs', nx: 40, steps: 20, dt: 0.02, alpha: 0.05 });
  assert.equal(ftcsUnstable.stable, false);
  assert.ok(ftcsUnstable.cflNumber > 0.5);
});

test('BFGS Quasi-Newton optimizer converges to Rosenbrock (1, 1) and ill-conditioned quadratic (2, -3)', () => {
  const ros = optimizeMultivariateBfgs('rosenbrock', [-1.2, 1.0], 120, 1e-7);
  assert.equal(ros.converged, true);
  assert.ok(Math.abs(ros.xStar[0] - 1.0) < 1e-4, `Expected x=1, got ${ros.xStar[0]}`);
  assert.ok(Math.abs(ros.xStar[1] - 1.0) < 1e-4, `Expected y=1, got ${ros.xStar[1]}`);

  const quad = optimizeMultivariateBfgs('quadratic_ill', [-5, 7], 80, 1e-8);
  assert.equal(quad.converged, true);
  assert.ok(Math.abs(quad.xStar[0] - 2.0) < 1e-5);
  assert.ok(Math.abs(quad.xStar[1] + 3.0) < 1e-5);
});

test('Information Theory computes exact Shannon entropy, KL-divergence and Mutual Information', () => {
  const info = analyzeInformationTheory([0.5, 0.25, 0.125, 0.125], [0.25, 0.25, 0.25, 0.25]);
  assert.ok(Math.abs(info.shannonEntropyBits - 1.75) < 1e-4);
  assert.ok(Math.abs(info.klDivergenceBits - 0.25) < 1e-4);
  assert.ok(info.jsDivergenceBits > 0 && info.jsDivergenceBits < 1);
  assert.ok(info.mutualInformationBits > 0.35);
});

test('4-qubit Grover Search amplifies marked state > 95% and depolarizing noise checks surface-code threshold', () => {
  const g = runGroverSearch(4, 11);
  assert.equal(g.markedBitstring, '1011');
  assert.equal(g.optimalIterations, 3);
  assert.ok(g.markedProbability > 0.96, `Expected >96%, got ${g.markedProbability}`);

  const lowNoise = runDepolarizingNoiseAnalysis(4, 0.004);
  assert.equal(lowNoise.belowFaultTolerantThreshold, true);
  assert.ok(lowNoise.stateFidelity > 0.99);

  const highNoise = runDepolarizingNoiseAnalysis(4, 0.05);
  assert.equal(highNoise.belowFaultTolerantThreshold, false);
});

test('State-Space Control PID/Bode & 2D 5-Bar FEM Truss K*u=F match exact engineering mechanics', () => {
  const ctrl = analyzeControlSystem({
    massKg: 1.2,
    dampingNsM: 1.8,
    stiffnessNM: 12.0,
    kp: 24.0,
    ki: 18.0,
    kd: 5.5,
  });
  assert.equal(ctrl.controllable, true);
  assert.equal(ctrl.stable, true);
  assert.ok(ctrl.phaseMarginDeg > 35);
  assert.ok(ctrl.steadyStateError < 0.05);

  const fem = solveFemTrussBridge({ spanM: 6.0, heightM: 2.2, loadKn: 80, youngsGpa: 200, areaCm2: 16 });
  assert.ok(fem.residualNorm < 1e-6);
  // Vertical hanger V1 carries full 80 kN tension in a symmetric king-post / 5-bar truss!
  const hanger = fem.members.find((m) => m.id.startsWith('V1'));
  assert.ok(hanger);
  assert.ok(Math.abs(hanger.axialForceKn - 80) < 0.05, `Expected V1=80 kN, got ${hanger.axialForceKn}`);
  assert.equal(hanger.state, 'TENSION');
  // Diagonals D1 and D2 are symmetric and in compression
  const d1 = fem.members.find((m) => m.id.startsWith('D1'));
  const d2 = fem.members.find((m) => m.id.startsWith('D2'));
  assert.ok(d1 && d2);
  assert.equal(d1.state, 'COMPRESSION');
  assert.ok(Math.abs(d1.axialForceKn - d2.axialForceKn) < 0.01);
});
