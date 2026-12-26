/**
 * Advanced Mathematical Engineering, Numerical ODE/PDE, Optimization,
 * Information Theory, Multi-Qubit Quantum Algorithms, Control Systems,
 * and Finite-Element Structural Engineering Engine.
 *
 * 100% pure deterministic TypeScript (Node + Browser compatible, zero mocks).
 */

import {
  type Matrix2D,
  QuantumStatevector,
  matDet,
  matMul,
  matSolve,
  matTranspose,
} from './universalComputeEngine.ts';

// ─── 1. Advanced Linear Algebra (QR, Jacobi Eigen, Cholesky, Verified Solve) ─

export interface QrResult {
  Q: Matrix2D;
  R: Matrix2D;
  orthogonalityError: number;
  reconstructionError: number;
}

function frobeniusNorm(M: Matrix2D): number {
  let sum = 0;
  for (let i = 0; i < M.length; i++) {
    for (let j = 0; j < M[i].length; j++) {
      sum += M[i][j] * M[i][j];
    }
  }
  return Math.sqrt(sum);
}

function matSub(A: Matrix2D, B: Matrix2D): Matrix2D {
  return A.map((row, i) => row.map((v, j) => v - B[i][j]));
}

function identityMatrix(n: number): Matrix2D {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );
}

/**
 * Modified Gram-Schmidt QR Factorization for real m x n matrices (m >= n).
 */
export function qrDecomposition(A: Matrix2D): QrResult {
  const m = A.length;
  if (!m) throw new Error('Matrix must be non-empty');
  const n = A[0].length;
  if (m < n) throw new Error('QR requires rows >= cols');

  const V: number[][] = Array.from({ length: n }, (_, j) =>
    Array.from({ length: m }, (_, i) => A[i][j])
  );
  const Qcols: number[][] = Array.from({ length: n }, () => new Array<number>(m).fill(0));
  const R: Matrix2D = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < j; i++) {
      let dot = 0;
      for (let k = 0; k < m; k++) dot += Qcols[i][k] * V[j][k];
      R[i][j] = dot;
      for (let k = 0; k < m; k++) V[j][k] -= dot * Qcols[i][k];
    }
    let norm = 0;
    for (let k = 0; k < m; k++) norm += V[j][k] * V[j][k];
    norm = Math.sqrt(norm);
    R[j][j] = norm;
    if (norm < 1e-14) {
      throw new Error('Matrix is rank-deficient during QR decomposition');
    }
    for (let k = 0; k < m; k++) Qcols[j][k] = V[j][k] / norm;
  }

  const Q: Matrix2D = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) => Qcols[j][i])
  );

  const qtq = matMul(matTranspose(Q), Q);
  const qr = matMul(Q, R);
  const orthogonalityError = frobeniusNorm(matSub(qtq, identityMatrix(n)));
  const reconstructionError = frobeniusNorm(matSub(qr, A));

  return {
    Q: Q.map((row) => row.map((v) => Number(v.toFixed(8)))),
    R: R.map((row) => row.map((v) => Number(v.toFixed(8)))),
    orthogonalityError: Number(orthogonalityError.toExponential(4)),
    reconstructionError: Number(reconstructionError.toExponential(4)),
  };
}

export interface JacobiEigenResult {
  eigenvalues: number[];
  eigenvectors: Matrix2D; // columns are eigenvectors
  maxResidualNorm: number;
  spectralRadius: number;
  conditionNumber: number;
  sweeps: number;
  isPositiveDefinite: boolean;
}

/**
 * Exact cyclic Jacobi eigenvalue algorithm for real symmetric NxN matrices.
 */
export function jacobiSymmetricEigen(A: Matrix2D, maxSweeps = 64): JacobiEigenResult {
  const n = A.length;
  if (!n || A.some((r) => r.length !== n)) {
    throw new Error('Jacobi eigen solver requires a square matrix');
  }
  // Symmetrize input defensively
  const S: Matrix2D = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => 0.5 * (A[i][j] + A[j][i]))
  );
  const V: Matrix2D = identityMatrix(n);

  let sweeps = 0;
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    sweeps = sweep + 1;
    let maxOff = 0;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = S[p][q];
        if (Math.abs(apq) > maxOff) maxOff = Math.abs(apq);
        if (Math.abs(apq) < 1e-13) continue;

        const tau = (S[q][q] - S[p][p]) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        const app = S[p][p];
        const aqq = S[q][q];
        S[p][p] = app - t * apq;
        S[q][q] = aqq + t * apq;
        S[p][q] = 0;
        S[q][p] = 0;

        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue;
          const arp = S[r][p];
          const arq = S[r][q];
          S[r][p] = c * arp - s * arq;
          S[p][r] = S[r][p];
          S[r][q] = s * arp + c * arq;
          S[q][r] = S[r][q];
        }
        for (let r = 0; r < n; r++) {
          const vrp = V[r][p];
          const vrq = V[r][q];
          V[r][p] = c * vrp - s * vrq;
          V[r][q] = s * vrp + c * vrq;
        }
      }
    }
    if (maxOff < 1e-12) break;
  }

  // Sort eigenpairs by descending eigenvalue
  const pairs = Array.from({ length: n }, (_, i) => ({
    val: S[i][i],
    vec: Array.from({ length: n }, (__, r) => V[r][i]),
  })).sort((a, b) => b.val - a.val);

  const eigenvalues = pairs.map((p) => p.val);
  const eigenvectors: Matrix2D = Array.from({ length: n }, (_, r) =>
    pairs.map((p) => p.vec[r])
  );

  // Verify ||A v_i - lambda_i v_i||_2
  let maxRes = 0;
  for (let k = 0; k < n; k++) {
    const lam = eigenvalues[k];
    const v = pairs[k].vec;
    let sq = 0;
    for (let i = 0; i < n; i++) {
      let av = 0;
      for (let j = 0; j < n; j++) av += 0.5 * (A[i][j] + A[j][i]) * v[j];
      const diff = av - lam * v[i];
      sq += diff * diff;
    }
    const norm = Math.sqrt(sq);
    if (norm > maxRes) maxRes = norm;
  }

  const absVals = eigenvalues.map((v) => Math.abs(v));
  const maxAbs = Math.max(...absVals);
  const minAbs = Math.min(...absVals);
  const conditionNumber = minAbs > 1e-12 ? maxAbs / minAbs : Infinity;

  return {
    eigenvalues: eigenvalues.map((v) => Number(v.toFixed(8))),
    eigenvectors: eigenvectors.map((r) => r.map((v) => Number(v.toFixed(6)))),
    maxResidualNorm: Number(maxRes.toExponential(4)),
    spectralRadius: Number(maxAbs.toFixed(8)),
    conditionNumber: Number.isFinite(conditionNumber) ? Number(conditionNumber.toFixed(4)) : 1e12,
    sweeps,
    isPositiveDefinite: eigenvalues.every((v) => v > 1e-10),
  };
}

export interface CholeskyResult {
  L: Matrix2D;
  reconstructionError: number;
  positiveDefinite: boolean;
}

/**
 * Cholesky factorization A = L * L^T for symmetric positive-definite matrices.
 */
export function choleskyDecomposition(A: Matrix2D): CholeskyResult {
  const n = A.length;
  if (!n || A.some((r) => r.length !== n)) {
    throw new Error('Cholesky requires a square matrix');
  }
  const L: Matrix2D = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];
      if (i === j) {
        const diag = A[i][i] - sum;
        if (diag <= 1e-12) {
          return { L, reconstructionError: Infinity, positiveDefinite: false };
        }
        L[i][j] = Math.sqrt(diag);
      } else {
        L[i][j] = (A[i][j] - sum) / L[j][j];
      }
    }
  }
  const llt = matMul(L, matTranspose(L));
  const err = frobeniusNorm(matSub(llt, A));
  return {
    L: L.map((r) => r.map((v) => Number(v.toFixed(8)))),
    reconstructionError: Number(err.toExponential(4)),
    positiveDefinite: true,
  };
}

export interface VerifiedLinearSolveResult {
  x: number[];
  determinant: number;
  residualNormL2: number;
  relativeBackwardError: number;
}

export function solveLinearSystemVerified(A: Matrix2D, b: number[]): VerifiedLinearSolveResult {
  const n = A.length;
  if (!n || b.length !== n || A.some((r) => r.length !== n)) {
    throw new Error('Linear solver requires NxN matrix A and length-N vector b');
  }
  const M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(M[r][i]) > Math.abs(M[pivot][i])) pivot = r;
    }
    if (Math.abs(M[pivot][i]) < 1e-14) throw new Error('System is singular or underdetermined');
    if (pivot !== i) [M[i], M[pivot]] = [M[pivot], M[i]];
    for (let r = i + 1; r < n; r++) {
      const f = M[r][i] / M[i][i];
      for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let c = i + 1; c < n; c++) s -= M[i][c] * x[c];
    x[i] = s / M[i][i];
  }

  const det = matDet(A);
  let resSq = 0;
  let bSq = 0;
  for (let i = 0; i < n; i++) {
    let ax = 0;
    for (let j = 0; j < n; j++) ax += A[i][j] * x[j];
    const diff = ax - b[i];
    resSq += diff * diff;
    bSq += b[i] * b[i];
  }
  const resNorm = Math.sqrt(resSq);
  const relErr = resNorm / Math.max(1e-12, Math.sqrt(bSq));
  return {
    x,
    determinant: det,
    residualNormL2: Number(resNorm.toExponential(4)),
    relativeBackwardError: Number(relErr.toExponential(4)),
  };
}

// ─── 2. Adaptive RK45 (Dormand-Prince) Chaotic ODE & 1D Heat PDE Solver ──────

export interface LorenzRk45Params {
  sigma?: number;
  rho?: number;
  beta?: number;
  x0?: number;
  y0?: number;
  z0?: number;
  tEnd?: number;
  tol?: number;
}

export interface LorenzRk45Result {
  points: Array<{ t: number; x: number; y: number; z: number }>;
  acceptedSteps: number;
  rejectedSteps: number;
  minStep: number;
  maxStep: number;
  estimatedLyapunov: number;
  finalState: [number, number, number];
}

/**
 * Real Dormand-Prince RK45 (5th/4th-order embedded adaptive integrator) on the Lorenz chaotic system
 * plus a shadow perturbed trajectory to compute finite-time maximal Lyapunov exponent (MLE).
 */
export function solveLorenzRk45(params: LorenzRk45Params = {}): LorenzRk45Result {
  const sigma = params.sigma ?? 10;
  const rho = params.rho ?? 28;
  const beta = params.beta ?? 8 / 3;
  const tEnd = Math.max(1, Math.min(40, params.tEnd ?? 18));
  const tol = Math.max(1e-9, Math.min(1e-2, params.tol ?? 1e-6));

  const deriv = (s: [number, number, number]): [number, number, number] => [
    sigma * (s[1] - s[0]),
    s[0] * (rho - s[2]) - s[1],
    s[0] * s[1] - beta * s[2],
  ];

  // Dormand-Prince Butcher tableau coefficients
  const a21 = 1 / 5;
  const a31 = 3 / 40, a32 = 9 / 40;
  const a41 = 44 / 45, a42 = -56 / 15, a43 = 32 / 9;
  const a51 = 19372 / 6561, a52 = -25360 / 2187, a53 = 64448 / 6561, a54 = -212 / 729;
  const a61 = 9017 / 3168, a62 = -355 / 33, a63 = 46732 / 5247, a64 = 49 / 176, a65 = -5103 / 18656;

  const b1 = 35 / 384, b3 = 500 / 1113, b4 = 125 / 192, b5 = -2187 / 6784, b6 = 11 / 84;
  const e1 = 71 / 57600, e3 = -71 / 16695, e4 = 71 / 1920, e5 = -17253 / 339200, e6 = 22 / 525, e7 = -1 / 40;

  let y: [number, number, number] = [params.x0 ?? -8.0, params.y0 ?? 7.0, params.z0 ?? 27.0];
  // Exact linearized tangent vector v for Benettin Maximal Lyapunov Exponent: dv/dt = J(y)*v
  let tan: [number, number, number] = [1.0, 0.0, 0.0];
  let lyapSum = 0;
  let lyapTime = 0;

  let t = 0;
  let h = 0.01;
  let acceptedSteps = 0;
  let rejectedSteps = 0;
  let minStep = h;
  let maxStep = h;

  const points: Array<{ t: number; x: number; y: number; z: number }> = [
    { t: 0, x: y[0], y: y[1], z: y[2] },
  ];

  const jacMul = (st: [number, number, number], v: [number, number, number]): [number, number, number] => [
    sigma * (v[1] - v[0]),
    (rho - st[2]) * v[0] - v[1] - st[0] * v[2],
    st[1] * v[0] + st[0] * v[1] - beta * v[2],
  ];

  const rk4Tangent = (
    st0: [number, number, number],
    st1: [number, number, number],
    v: [number, number, number],
    dt: number
  ): [number, number, number] => {
    const stMid: [number, number, number] = [
      0.5 * (st0[0] + st1[0]),
      0.5 * (st0[1] + st1[1]),
      0.5 * (st0[2] + st1[2]),
    ];
    const k1 = jacMul(st0, v);
    const k2 = jacMul(stMid, [v[0] + 0.5 * dt * k1[0], v[1] + 0.5 * dt * k1[1], v[2] + 0.5 * dt * k1[2]]);
    const k3 = jacMul(stMid, [v[0] + 0.5 * dt * k2[0], v[1] + 0.5 * dt * k2[1], v[2] + 0.5 * dt * k2[2]]);
    const k4 = jacMul(st1, [v[0] + dt * k3[0], v[1] + dt * k3[1], v[2] + dt * k3[2]]);
    return [
      v[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      v[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
      v[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
    ];
  };

  let guard = 0;
  while (t < tEnd - 1e-12 && guard < 12000) {
    guard++;
    if (t + h > tEnd) h = tEnd - t;

    const k1 = deriv(y);
    const k2 = deriv([y[0] + h * a21 * k1[0], y[1] + h * a21 * k1[1], y[2] + h * a21 * k1[2]]);
    const k3 = deriv([
      y[0] + h * (a31 * k1[0] + a32 * k2[0]),
      y[1] + h * (a31 * k1[1] + a32 * k2[1]),
      y[2] + h * (a31 * k1[2] + a32 * k2[2]),
    ]);
    const k4 = deriv([
      y[0] + h * (a41 * k1[0] + a42 * k2[0] + a43 * k3[0]),
      y[1] + h * (a41 * k1[1] + a42 * k2[1] + a43 * k3[1]),
      y[2] + h * (a41 * k1[2] + a42 * k2[2] + a43 * k3[2]),
    ]);
    const k5 = deriv([
      y[0] + h * (a51 * k1[0] + a52 * k2[0] + a53 * k3[0] + a54 * k4[0]),
      y[1] + h * (a51 * k1[1] + a52 * k2[1] + a53 * k3[1] + a54 * k4[1]),
      y[2] + h * (a51 * k1[2] + a52 * k2[2] + a53 * k3[2] + a54 * k4[2]),
    ]);
    const k6 = deriv([
      y[0] + h * (a61 * k1[0] + a62 * k2[0] + a63 * k3[0] + a64 * k4[0] + a65 * k5[0]),
      y[1] + h * (a61 * k1[1] + a62 * k2[1] + a63 * k3[1] + a64 * k4[1] + a65 * k5[1]),
      y[2] + h * (a61 * k1[2] + a62 * k2[2] + a63 * k3[2] + a64 * k4[2] + a65 * k5[2]),
    ]);

    const yNext: [number, number, number] = [
      y[0] + h * (b1 * k1[0] + b3 * k3[0] + b4 * k4[0] + b5 * k5[0] + b6 * k6[0]),
      y[1] + h * (b1 * k1[1] + b3 * k3[1] + b4 * k4[1] + b5 * k5[1] + b6 * k6[1]),
      y[2] + h * (b1 * k1[2] + b3 * k3[2] + b4 * k4[2] + b5 * k5[2] + b6 * k6[2]),
    ];
    const k7 = deriv(yNext);

    let errNorm = 0;
    for (let i = 0; i < 3; i++) {
      const ei = h * (e1 * k1[i] + e3 * k3[i] + e4 * k4[i] + e5 * k5[i] + e6 * k6[i] + e7 * k7[i]);
      const sc = tol + tol * Math.max(Math.abs(y[i]), Math.abs(yNext[i]));
      errNorm += (ei / sc) * (ei / sc);
    }
    errNorm = Math.sqrt(errNorm / 3);

    if (errNorm <= 1.0) {
      const yPrev = y;
      t += h;
      y = yNext;
      acceptedSteps++;
      if (h < minStep) minStep = h;
      if (h > maxStep) maxStep = h;

      // Advance linearized tangent vector and accumulate Benettin growth after initial 1.5s alignment
      tan = rk4Tangent(yPrev, yNext, tan, h);
      const tNorm = Math.hypot(tan[0], tan[1], tan[2]);
      if (tNorm > 1e-15) {
        if (t > 1.5) {
          lyapSum += Math.log(tNorm);
          lyapTime += h;
        }
        tan = [tan[0] / tNorm, tan[1] / tNorm, tan[2] / tNorm];
      }

      if (points.length < 900 || t >= tEnd - 1e-9) {
        points.push({
          t: Number(t.toFixed(4)),
          x: Number(y[0].toFixed(4)),
          y: Number(y[1].toFixed(4)),
          z: Number(y[2].toFixed(4)),
        });
      }
    } else {
      rejectedSteps++;
    }

    const factor = Math.max(0.2, Math.min(4.0, 0.9 * Math.pow(Math.max(errNorm, 1e-12), -0.2)));
    h = Math.max(1e-5, Math.min(0.15, h * factor));
  }

  return {
    points,
    acceptedSteps,
    rejectedSteps,
    minStep: Number(minStep.toExponential(3)),
    maxStep: Number(maxStep.toExponential(3)),
    estimatedLyapunov: Number((lyapSum / Math.max(1e-6, lyapTime || t)).toFixed(4)),
    finalState: [Number(y[0].toFixed(4)), Number(y[1].toFixed(4)), Number(y[2].toFixed(4))],
  };
}

export interface HeatPde1DParams {
  length?: number;
  alpha?: number;
  nx?: number;
  steps?: number;
  dt?: number;
  method?: 'crank-nicolson' | 'ftcs';
  initialProfile?: 'gaussian' | 'step' | 'sine';
}

export interface HeatPde1DResult {
  method: 'crank-nicolson' | 'ftcs';
  cflNumber: number;
  stable: boolean;
  dx: number;
  xGrid: number[];
  initialU: number[];
  finalU: number[];
  midU: number[];
  peakInitial: number;
  peakFinal: number;
  totalThermalEnergyInitial: number;
  totalThermalEnergyFinal: number;
  maxAbsValue: number;
}

/**
 * Solves 1D Heat/Diffusion PDE u_t = alpha * u_xx on [0, L] with Dirichlet u(0)=u(L)=0
 * using either unconditionally stable Crank-Nicolson (Thomas tridiagonal solver) or explicit FTCS.
 */
export function solveHeatPde1D(params: HeatPde1DParams = {}): HeatPde1DResult {
  const L = Math.max(0.1, params.length ?? 1.0);
  const alpha = Math.max(1e-5, params.alpha ?? 0.02);
  const nx = Math.max(12, Math.min(128, Math.trunc(params.nx ?? 48)));
  const steps = Math.max(5, Math.min(400, Math.trunc(params.steps ?? 80)));
  const dx = L / (nx - 1);
  const dt = Math.max(1e-5, params.dt ?? 0.004);
  const method = params.method ?? 'crank-nicolson';
  const profile = params.initialProfile ?? 'gaussian';

  const r = (alpha * dt) / (dx * dx);
  const stable = method === 'crank-nicolson' ? true : r <= 0.5;

  const xGrid = Array.from({ length: nx }, (_, i) => Number((i * dx).toFixed(5)));
  let u = new Float64Array(nx);
  for (let i = 1; i < nx - 1; i++) {
    const x = i * dx;
    if (profile === 'sine') {
      u[i] = Math.sin((Math.PI * x) / L) + 0.35 * Math.sin((3 * Math.PI * x) / L);
    } else if (profile === 'step') {
      u[i] = x >= 0.3 * L && x <= 0.7 * L ? 1.0 : 0.0;
    } else {
      const z = (x - 0.5 * L) / (0.12 * L);
      u[i] = Math.exp(-0.5 * z * z);
    }
  }
  const initialU = Array.from(u, (v) => Number(v.toFixed(6)));
  let midU = initialU.slice();
  const midStep = Math.floor(steps / 2);

  // Thomas tridiagonal solver for Crank-Nicolson: A * u^{n+1} = rhs
  const solveTridiag = (a: number, b: number, c: number, d: Float64Array): Float64Array => {
    const m = d.length;
    const cp = new Float64Array(m);
    const dp = new Float64Array(m);
    cp[0] = c / b;
    dp[0] = d[0] / b;
    for (let i = 1; i < m; i++) {
      const denom = b - a * cp[i - 1];
      cp[i] = i < m - 1 ? c / denom : 0;
      dp[i] = (d[i] - a * dp[i - 1]) / denom;
    }
    const sol = new Float64Array(m);
    sol[m - 1] = dp[m - 1];
    for (let i = m - 2; i >= 0; i--) {
      sol[i] = dp[i] - cp[i] * sol[i + 1];
    }
    return sol;
  };

  const innerN = nx - 2;
  for (let s = 1; s <= steps; s++) {
    if (method === 'ftcs') {
      const next = new Float64Array(nx);
      for (let i = 1; i < nx - 1; i++) {
        next[i] = u[i] + r * (u[i - 1] - 2 * u[i] + u[i + 1]);
      }
      u = next;
    } else {
      const halfR = 0.5 * r;
      const rhs = new Float64Array(innerN);
      for (let i = 0; i < innerN; i++) {
        const idx = i + 1;
        rhs[i] = halfR * u[idx - 1] + (1 - r) * u[idx] + halfR * u[idx + 1];
      }
      const sol = solveTridiag(-halfR, 1 + r, -halfR, rhs);
      const next = new Float64Array(nx);
      for (let i = 0; i < innerN; i++) next[i + 1] = sol[i];
      u = next;
    }
    if (s === midStep) {
      midU = Array.from(u, (v) => Number(v.toFixed(6)));
    }
  }

  const finalU = Array.from(u, (v) => Number(v.toFixed(6)));
  const sumE = (arr: number[]) => arr.reduce((acc, v) => acc + v * dx, 0);
  const maxAbsValue = Math.max(...finalU.map((v) => Math.abs(v)));

  return {
    method,
    cflNumber: Number(r.toFixed(4)),
    stable,
    dx: Number(dx.toFixed(5)),
    xGrid,
    initialU,
    midU,
    finalU,
    peakInitial: Number(Math.max(...initialU).toFixed(5)),
    peakFinal: Number(Math.max(...finalU).toFixed(5)),
    totalThermalEnergyInitial: Number(sumE(initialU).toFixed(5)),
    totalThermalEnergyFinal: Number(sumE(finalU).toFixed(5)),
    maxAbsValue: Number(maxAbsValue.toFixed(5)),
  };
}

// ─── 3. Multivariate Quasi-Newton BFGS Optimizer ─────────────────────────────

export type BfgsObjectiveId = 'rosenbrock' | 'himmelblau' | 'quadratic_ill';

export interface BfgsResult {
  objectiveId: BfgsObjectiveId;
  converged: boolean;
  iterations: number;
  xStar: [number, number];
  fStar: number;
  gradNorm: number;
  history: Array<{ iter: number; f: number; gradNorm: number; x: number; y: number }>;
}

/**
 * Real Quasi-Newton BFGS with inverse-Hessian secant updates & Armijo backtracking line search.
 */
export function optimizeMultivariateBfgs(
  objectiveId: BfgsObjectiveId = 'rosenbrock',
  x0: [number, number] = [-1.2, 1.0],
  maxIters = 120,
  tol = 1e-7
): BfgsResult {
  const evalObj = (x: number, y: number): { f: number; g: [number, number] } => {
    if (objectiveId === 'himmelblau') {
      const a = x * x + y - 11;
      const b = x + y * y - 7;
      return {
        f: a * a + b * b,
        g: [4 * x * a + 2 * b, 2 * a + 4 * y * b],
      };
    }
    if (objectiveId === 'quadratic_ill') {
      // Ill-conditioned bowl kappa = 100: f(x,y) = 50*(x-2)^2 + 0.5*(y+3)^2
      return {
        f: 50 * (x - 2) * (x - 2) + 0.5 * (y + 3) * (y + 3),
        g: [100 * (x - 2), y + 3],
      };
    }
    // Rosenbrock banana valley: f(x,y) = (1-x)^2 + 100*(y - x^2)^2, global min at (1, 1)
    const t1 = 1 - x;
    const t2 = y - x * x;
    return {
      f: t1 * t1 + 100 * t2 * t2,
      g: [-2 * t1 - 400 * x * t2, 200 * t2],
    };
  };

  let x = x0[0];
  let y = x0[1];
  // Inverse Hessian approximation H_0 = I
  let h00 = 1, h01 = 0, h10 = 0, h11 = 1;
  let { f, g } = evalObj(x, y);

  const history: BfgsResult['history'] = [
    { iter: 0, f: Number(f.toExponential(4)), gradNorm: Number(Math.hypot(g[0], g[1]).toExponential(4)), x, y },
  ];

  let iter = 0;
  for (iter = 1; iter <= maxIters; iter++) {
    const gNorm = Math.hypot(g[0], g[1]);
    if (gNorm < tol) break;

    // Search direction p = -H * g
    let px = -(h00 * g[0] + h01 * g[1]);
    let py = -(h10 * g[0] + h11 * g[1]);
    let slope = g[0] * px + g[1] * py;
    if (slope >= 0) {
      // Reset to steepest descent if numerical drift broke descent
      h00 = 1; h01 = 0; h10 = 0; h11 = 1;
      px = -g[0];
      py = -g[1];
      slope = -(g[0] * g[0] + g[1] * g[1]);
    }

    // Armijo backtracking line search
    let alpha = 1.0;
    const c1 = 1e-4;
    let next = evalObj(x + alpha * px, y + alpha * py);
    for (let ls = 0; ls < 30 && next.f > f + c1 * alpha * slope; ls++) {
      alpha *= 0.5;
      next = evalObj(x + alpha * px, y + alpha * py);
    }

    const sx = alpha * px;
    const sy = alpha * py;
    const yx = next.g[0] - g[0];
    const yy = next.g[1] - g[1];
    const sty = sx * yx + sy * yy;

    x += sx;
    y += sy;
    f = next.f;
    g = next.g;

    if (sty > 1e-14) {
      const rho = 1 / sty;
      // BFGS inverse Hessian update: H_{k+1} = (I - rho s y^T) H (I - rho y s^T) + rho s s^T
      const hyx = h00 * yx + h01 * yy;
      const hyy = h10 * yx + h11 * yy;
      const yhy = yx * hyx + yy * hyy;
      const coef = (1 + rho * yhy) * rho;
      h00 = h00 - rho * (sx * hyx + hyx * sx) + coef * sx * sx;
      h01 = h01 - rho * (sx * hyy + hyx * sy) + coef * sx * sy;
      h10 = h10 - rho * (sy * hyx + hyy * sx) + coef * sy * sx;
      h11 = h11 - rho * (sy * hyy + hyy * sy) + coef * sy * sy;
    }

    const newGNorm = Math.hypot(g[0], g[1]);
    history.push({
      iter,
      f: Number(f.toExponential(4)),
      gradNorm: Number(newGNorm.toExponential(4)),
      x: Number(x.toFixed(6)),
      y: Number(y.toFixed(6)),
    });
    if (newGNorm < tol) break;
  }

  const finalGrad = Math.hypot(g[0], g[1]);
  return {
    objectiveId,
    converged: finalGrad < tol * 10,
    iterations: history.length - 1,
    xStar: [Number(x.toFixed(6)), Number(y.toFixed(6))],
    fStar: Number(f.toExponential(4)),
    gradNorm: Number(finalGrad.toExponential(4)),
    history,
  };
}

// ─── 4. Information Theory Analyzer ──────────────────────────────────────────

export interface InformationTheoryResult {
  shannonEntropyBits: number;
  maxEntropyBits: number;
  efficiencyPct: number;
  crossEntropyBits: number;
  klDivergenceBits: number;
  jsDivergenceBits: number;
  mutualInformationBits: number;
}

export function analyzeInformationTheory(
  pRaw: number[],
  qRaw: number[],
  jointRaw?: number[][]
): InformationTheoryResult {
  const norm = (arr: number[]) => {
    const clean = arr.map((v) => Math.max(0, Number(v) || 0));
    const s = clean.reduce((a, b) => a + b, 0) || 1;
    return clean.map((v) => v / s);
  };
  const p = norm(pRaw.length ? pRaw : [0.5, 0.25, 0.125, 0.125]);
  const q = norm(qRaw.length === p.length ? qRaw : p.map(() => 1 / p.length));

  let hP = 0;
  let cross = 0;
  let kl = 0;
  let js = 0;
  for (let i = 0; i < p.length; i++) {
    const pi = p[i];
    const qi = Math.max(1e-12, q[i]);
    const mi = 0.5 * (pi + qi);
    if (pi > 1e-12) {
      hP -= pi * Math.log2(pi);
      cross -= pi * Math.log2(qi);
      kl += pi * Math.log2(pi / qi);
      js += 0.5 * pi * Math.log2(pi / mi);
    }
    if (qi > 1e-12) {
      js += 0.5 * qi * Math.log2(qi / mi);
    }
  }
  const maxEnt = Math.log2(Math.max(2, p.length));

  // Mutual information I(X;Y) = sum P(x,y) log2(P(x,y)/(P(x)P(y)))
  let miBits = 0;
  const joint =
    jointRaw && jointRaw.length > 0
      ? jointRaw
      : [
          [0.42, 0.08],
          [0.06, 0.44],
        ];
  const jSum = joint.flat().reduce((a, b) => a + Math.max(0, b), 0) || 1;
  const rows = joint.length;
  const cols = joint[0].length;
  const px = new Array<number>(rows).fill(0);
  const py = new Array<number>(cols).fill(0);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pxy = Math.max(0, joint[r][c]) / jSum;
      px[r] += pxy;
      py[c] += pxy;
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pxy = Math.max(0, joint[r][c]) / jSum;
      if (pxy > 1e-12 && px[r] > 1e-12 && py[c] > 1e-12) {
        miBits += pxy * Math.log2(pxy / (px[r] * py[c]));
      }
    }
  }

  return {
    shannonEntropyBits: Number(hP.toFixed(5)),
    maxEntropyBits: Number(maxEnt.toFixed(5)),
    efficiencyPct: Number(((hP / maxEnt) * 100).toFixed(2)),
    crossEntropyBits: Number(cross.toFixed(5)),
    klDivergenceBits: Number(Math.max(0, kl).toFixed(5)),
    jsDivergenceBits: Number(Math.max(0, js).toFixed(5)),
    mutualInformationBits: Number(Math.max(0, miBits).toFixed(5)),
  };
}

// ─── 5. Advanced Multi-Qubit Quantum (Grover Search & Depolarizing Noise) ───

export interface GroverSearchResult {
  qubits: number;
  dim: number;
  markedState: number;
  markedBitstring: string;
  optimalIterations: number;
  iterationsRun: number;
  markedProbability: number;
  amplificationCurve: Array<{ iter: number; prob: number }>;
  probabilities: Array<{ basis: string; prob: number; re: number; im: number }>;
}

/**
 * Exact statevector Grover's Search amplitude amplification for 2..6 qubits (up to 64 states).
 */
export function runGroverSearch(
  qubits = 4,
  markedState = 11,
  iterations?: number
): GroverSearchResult {
  const n = Math.max(2, Math.min(6, Math.trunc(qubits)));
  const dim = 1 << n;
  const target = Math.max(0, Math.min(dim - 1, Math.trunc(markedState)));
  const optimal = Math.max(1, Math.floor((Math.PI / 4) * Math.sqrt(dim)));
  const iters = Math.max(1, Math.min(12, Math.trunc(iterations ?? optimal)));

  const q = new QuantumStatevector(n);
  for (let i = 0; i < n; i++) q.h(i);

  const curve: Array<{ iter: number; prob: number }> = [
    { iter: 0, prob: Number((q.re[target] * q.re[target] + q.im[target] * q.im[target]).toFixed(6)) },
  ];

  for (let it = 1; it <= iters; it++) {
    // 1. Oracle O|target> = -|target>
    q.re[target] = -q.re[target];
    q.im[target] = -q.im[target];

    // 2. Grover Diffusion D = 2|s><s| - I (exact inversion about mean)
    let meanRe = 0;
    let meanIm = 0;
    for (let i = 0; i < dim; i++) {
      meanRe += q.re[i];
      meanIm += q.im[i];
    }
    meanRe /= dim;
    meanIm /= dim;
    for (let i = 0; i < dim; i++) {
      q.re[i] = 2 * meanRe - q.re[i];
      q.im[i] = 2 * meanIm - q.im[i];
    }

    const pTarget = q.re[target] * q.re[target] + q.im[target] * q.im[target];
    curve.push({ iter: it, prob: Number(pTarget.toFixed(6)) });
  }

  const summary = q.summarize(1024, `${n}-Qubit Grover Search for |${target.toString(2).padStart(n, '0')}⟩`);
  return {
    qubits: n,
    dim,
    markedState: target,
    markedBitstring: target.toString(2).padStart(n, '0'),
    optimalIterations: optimal,
    iterationsRun: iters,
    markedProbability: Number(
      (q.re[target] * q.re[target] + q.im[target] * q.im[target]).toFixed(6)
    ),
    amplificationCurve: curve,
    probabilities: summary.probabilities,
  };
}

export interface QuantumNoiseReport {
  qubits: number;
  dim: number;
  depolarizingP: number;
  stateFidelity: number;
  purity: number;
  vonNeumannEntropyBits: number;
  surfaceCodeThreshold: number;
  belowFaultTolerantThreshold: boolean;
  logicalErrorRateDistance7: number;
}

/**
 * Exact global depolarizing noise channel rho' = (1-p)|psi><psi| + (p/d)I
 * plus Surface Code distance-d logical error suppression estimate.
 */
export function runDepolarizingNoiseAnalysis(
  qubits = 3,
  depolarizingP = 0.006
): QuantumNoiseReport {
  const n = Math.max(1, Math.min(8, Math.trunc(qubits)));
  const d = 1 << n;
  const p = Math.max(0, Math.min(1, depolarizingP));

  // Eigenvalues of rho' = (1-p)|psi><psi| + (p/d)I:
  // lambda_1 = 1 - p + p/d (multiplicity 1), lambda_rest = p/d (multiplicity d-1)
  const lam1 = 1 - p + p / d;
  const lamRest = p / d;
  const fidelity = lam1;
  const purity = lam1 * lam1 + (d - 1) * lamRest * lamRest;

  const h = (x: number) => (x > 1e-15 ? -x * Math.log2(x) : 0);
  const entropy = h(lam1) + (d - 1) * h(lamRest);

  const pTh = 0.01; // ~1% planar surface code circuit-level threshold
  // Logical error rate p_L ~ 0.1 * (p / p_th)^((dist + 1)/2) for code distance 7
  const pLogical = Math.min(0.5, 0.1 * Math.pow(p / pTh, 4));

  return {
    qubits: n,
    dim: d,
    depolarizingP: Number(p.toFixed(5)),
    stateFidelity: Number(fidelity.toFixed(6)),
    purity: Number(purity.toFixed(6)),
    vonNeumannEntropyBits: Number(entropy.toFixed(5)),
    surfaceCodeThreshold: pTh,
    belowFaultTolerantThreshold: p < pTh,
    logicalErrorRateDistance7: Number(pLogical.toExponential(3)),
  };
}

// ─── 6. Control Systems Engineering (State-Space, PID, Bode Margins) ─────────

export interface ControlSystemParams {
  massKg?: number;
  dampingNsM?: number;
  stiffnessNM?: number;
  kp?: number;
  ki?: number;
  kd?: number;
  durationSec?: number;
}

export interface ControlSystemResult {
  naturalFreqRadS: number;
  dampingRatio: number;
  controllabilityDet: number;
  controllable: boolean;
  closedLoopPoles: Array<{ re: number; im: number }>;
  stable: boolean;
  riseTimeSec: number;
  overshootPct: number;
  settlingTimeSec: number;
  steadyStateError: number;
  gainMarginDb: number;
  phaseMarginDeg: number;
  stepResponse: Array<{ t: number; y: number; u: number }>;
  bodeSweep: Array<{ freqRadS: number; magDb: number; phaseDeg: number }>;
}

/**
 * State-Space 2nd-order mechanical/actuated plant G(s) = 1/(m s^2 + c s + k)
 * with closed-loop PID controller, Kalman controllability rank/det, RK4 step response,
 * and open-loop Bode frequency response (Gain Margin & Phase Margin).
 */
export function analyzeControlSystem(params: ControlSystemParams = {}): ControlSystemResult {
  const m = Math.max(0.05, params.massKg ?? 1.2);
  const c = Math.max(0, params.dampingNsM ?? 1.8);
  const k = Math.max(0.1, params.stiffnessNM ?? 12.0);
  const kp = params.kp ?? 24.0;
  const ki = params.ki ?? 18.0;
  const kd = params.kd ?? 5.5;
  const duration = Math.max(2, Math.min(20, params.durationSec ?? 8));

  // State space: x1 = pos, x2 = vel; A = [[0, 1], [-k/m, -c/m]], B = [0, 1/m]^T
  // Controllability matrix C = [B, A*B] = [[0, 1/m], [1/m, -c/m^2]] => det = -1/m^2
  const controllabilityDet = -1 / (m * m);
  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));

  // Closed-loop effective PD poles (for exact 2nd order + Routh check with Ki):
  // Characteristic polynomial: m s^3 + (c + kd) s^2 + (k + kp) s + ki = 0
  const a3 = m;
  const a2 = c + kd;
  const a1 = k + kp;
  const a0 = ki;
  const routhStable = a3 > 0 && a2 > 0 && a1 > 0 && a0 >= 0 && a2 * a1 > a3 * a0;

  // Approximate dominant 2nd-order poles of m s^2 + (c+kd) s + (k+kp) = 0
  const disc = a2 * a2 - 4 * a3 * a1;
  const closedLoopPoles: Array<{ re: number; im: number }> =
    disc >= 0
      ? [
          { re: Number(((-a2 + Math.sqrt(disc)) / (2 * a3)).toFixed(4)), im: 0 },
          { re: Number(((-a2 - Math.sqrt(disc)) / (2 * a3)).toFixed(4)), im: 0 },
        ]
      : [
          { re: Number((-a2 / (2 * a3)).toFixed(4)), im: Number((Math.sqrt(-disc) / (2 * a3)).toFixed(4)) },
          { re: Number((-a2 / (2 * a3)).toFixed(4)), im: Number((-Math.sqrt(-disc) / (2 * a3)).toFixed(4)) },
        ];

  // RK4 closed-loop unit step response (reference r = 1.0)
  const dt = 0.01;
  const steps = Math.trunc(duration / dt);
  let pos = 0;
  let vel = 0;
  let intErr = 0;
  let maxY = 0;
  let riseTime = duration;
  let riseFound = false;
  let settleTime = 0;
  const stepResponse: Array<{ t: number; y: number; u: number }> = [];
  const stride = Math.max(1, Math.floor(steps / 140));

  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const err = 1.0 - pos;
    const u = kp * err + ki * intErr - kd * vel;
    if (i % stride === 0 || i === steps) {
      stepResponse.push({
        t: Number(t.toFixed(3)),
        y: Number(pos.toFixed(5)),
        u: Number(u.toFixed(3)),
      });
    }
    if (pos > maxY) maxY = pos;
    if (!riseFound && pos >= 0.9) {
      riseTime = t;
      riseFound = true;
    }
    if (Math.abs(1.0 - pos) > 0.02) {
      settleTime = t;
    }

    const rhs = (p: number, v: number, ie: number): [number, number, number] => {
      const e = 1.0 - p;
      const ctrl = kp * e + ki * ie - kd * v;
      return [v, (ctrl - c * v - k * p) / m, e];
    };
    const [k1p, k1v, k1i] = rhs(pos, vel, intErr);
    const [k2p, k2v, k2i] = rhs(pos + 0.5 * dt * k1p, vel + 0.5 * dt * k1v, intErr + 0.5 * dt * k1i);
    const [k3p, k3v, k3i] = rhs(pos + 0.5 * dt * k2p, vel + 0.5 * dt * k2v, intErr + 0.5 * dt * k2i);
    const [k4p, k4v, k4i] = rhs(pos + dt * k3p, vel + dt * k3v, intErr + dt * k3i);

    pos += (dt / 6) * (k1p + 2 * k2p + 2 * k3p + k4p);
    vel += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    intErr += (dt / 6) * (k1i + 2 * k2i + 2 * k3i + k4i);
    if (!Number.isFinite(pos) || Math.abs(pos) > 1e5) break;
  }

  // Open-loop frequency response L(jw) = C(jw) * G(jw)
  // C(jw) = kp + j(w*kd - ki/w), G(jw) = 1 / ((k - m*w^2) + j*c*w)
  const bodeSweep: Array<{ freqRadS: number; magDb: number; phaseDeg: number }> = [];
  let phaseMarginDeg = 180;
  let gainMarginDb = 60;
  let prevMagDb: number | null = null;
  let prevPhase: number | null = null;

  const nFreq = 80;
  for (let i = 0; i < nFreq; i++) {
    const w = Math.pow(10, -1 + (3 * i) / (nFreq - 1)); // 0.1 to 100 rad/s
    const cRe = kp;
    const cIm = w * kd - ki / w;
    const gDenRe = k - m * w * w;
    const gDenIm = c * w;
    const gDenSq = gDenRe * gDenRe + gDenIm * gDenIm || 1e-12;
    const gRe = gDenRe / gDenSq;
    const gIm = -gDenIm / gDenSq;
    const lRe = cRe * gRe - cIm * gIm;
    const lIm = cRe * gIm + cIm * gRe;
    const mag = Math.hypot(lRe, lIm);
    const magDb = 20 * Math.log10(Math.max(1e-9, mag));
    let phaseDeg = (Math.atan2(lIm, lRe) * 180) / Math.PI;
    if (phaseDeg > 90) phaseDeg -= 360;

    if (prevMagDb !== null && prevMagDb >= 0 && magDb < 0) {
      phaseMarginDeg = 180 + phaseDeg;
    }
    if (prevPhase !== null && prevPhase > -180 && phaseDeg <= -180) {
      gainMarginDb = -magDb;
    }
    prevMagDb = magDb;
    prevPhase = phaseDeg;

    bodeSweep.push({
      freqRadS: Number(w.toFixed(4)),
      magDb: Number(magDb.toFixed(2)),
      phaseDeg: Number(phaseDeg.toFixed(2)),
    });
  }

  return {
    naturalFreqRadS: Number(wn.toFixed(4)),
    dampingRatio: Number(zeta.toFixed(4)),
    controllabilityDet: Number(controllabilityDet.toFixed(6)),
    controllable: Math.abs(controllabilityDet) > 1e-10,
    closedLoopPoles,
    stable: routhStable && Math.abs(pos) < 50,
    riseTimeSec: Number(riseTime.toFixed(3)),
    overshootPct: Number((Math.max(0, maxY - 1.0) * 100).toFixed(2)),
    settlingTimeSec: Number(settleTime.toFixed(3)),
    steadyStateError: Number(Math.abs(1.0 - pos).toFixed(5)),
    gainMarginDb: Number(gainMarginDb.toFixed(2)),
    phaseMarginDeg: Number(phaseMarginDeg.toFixed(2)),
    stepResponse,
    bodeSweep,
  };
}

// ─── 7. 2D Finite-Element Truss Stiffness Solver (K * u = F) ─────────────────

export interface FemTrussParams {
  spanM?: number;
  heightM?: number;
  loadKn?: number;
  youngsGpa?: number;
  areaCm2?: number;
}

export interface FemTrussMemberResult {
  id: string;
  nodes: [number, number];
  lengthM: number;
  axialForceKn: number;
  stressMpa: number;
  state: 'TENSION' | 'COMPRESSION' | 'ZERO';
}

export interface FemTrussResult {
  nodes: Array<{ id: number; x: number; y: number; uxMm: number; uyMm: number }>;
  members: FemTrussMemberResult[];
  maxDisplacementMm: number;
  maxStressMpa: number;
  safetyFactorYield250Mpa: number;
  residualNorm: number;
}

/**
 * Exact 2D Finite-Element Direct Stiffness Matrix (K*u = F) solver for a 4-node, 5-bar
 * triangular/Warren bridge truss (Node 0 pin @ (0,0), Node 2 roller @ (L,0), Node 1 @ (L/2,0) loaded -P, Node 3 apex @ (L/2,H)).
 */
export function solveFemTrussBridge(params: FemTrussParams = {}): FemTrussResult {
  const L = Math.max(1, params.spanM ?? 6.0);
  const H = Math.max(0.5, params.heightM ?? 2.2);
  const loadN = Math.max(100, (params.loadKn ?? 80) * 1000);
  const E = Math.max(10, params.youngsGpa ?? 200) * 1e9; // Pa
  const A = Math.max(1, params.areaCm2 ?? 16) * 1e-4; // m^2

  const coords: Array<[number, number]> = [
    [0, 0], // 0: left pin (ux=0, uy=0)
    [L / 2, 0], // 1: bottom midspan (vertical load -P)
    [L, 0], // 2: right roller (uy=0)
    [L / 2, H], // 3: top apex
  ];

  const elemDefs: Array<{ id: string; nodes: [number, number] }> = [
    { id: 'B1 (Left Chord)', nodes: [0, 1] },
    { id: 'B2 (Right Chord)', nodes: [1, 2] },
    { id: 'D1 (Left Diagonal)', nodes: [0, 3] },
    { id: 'D2 (Right Diagonal)', nodes: [2, 3] },
    { id: 'V1 (Center Hanger)', nodes: [1, 3] },
  ];

  const ndof = 8; // 4 nodes * 2 DOFs
  const K: Matrix2D = Array.from({ length: ndof }, () => new Array<number>(ndof).fill(0));

  for (const el of elemDefs) {
    const [n1, n2] = el.nodes;
    const dx = coords[n2][0] - coords[n1][0];
    const dy = coords[n2][1] - coords[n1][1];
    const len = Math.hypot(dx, dy);
    const c = dx / len;
    const s = dy / len;
    const kLocal = (E * A) / len;
    const dofs = [2 * n1, 2 * n1 + 1, 2 * n2, 2 * n2 + 1];
    const ke = [
      [c * c, c * s, -c * c, -c * s],
      [c * s, s * s, -c * s, -s * s],
      [-c * c, -c * s, c * c, c * s],
      [-c * s, -s * s, c * s, s * s],
    ];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        K[dofs[i]][dofs[j]] += kLocal * ke[i][j];
      }
    }
  }

  // Free DOFs: 2 (u1x), 3 (u1y), 4 (u2x), 6 (u3x), 7 (u3y). Fixed: 0, 1, 5.
  const freeDofs = [2, 3, 4, 6, 7];
  const Kff: Matrix2D = freeDofs.map((r) => freeDofs.map((c) => K[r][c]));
  const Ff = freeDofs.map((d) => (d === 3 ? -loadN : 0));

  const solved = solveLinearSystemVerified(Kff, Ff);
  const u = new Array<number>(ndof).fill(0);
  freeDofs.forEach((d, idx) => {
    u[d] = solved.x[idx];
  });

  const members: FemTrussMemberResult[] = elemDefs.map((el) => {
    const [n1, n2] = el.nodes;
    const dx = coords[n2][0] - coords[n1][0];
    const dy = coords[n2][1] - coords[n1][1];
    const len = Math.hypot(dx, dy);
    const c = dx / len;
    const s = dy / len;
    const deltaL = (u[2 * n2] - u[2 * n1]) * c + (u[2 * n2 + 1] - u[2 * n1 + 1]) * s;
    const forceN = ((E * A) / len) * deltaL;
    const stressMpa = forceN / A / 1e6;
    const state: FemTrussMemberResult['state'] =
      Math.abs(forceN) < 1e-2 ? 'ZERO' : forceN > 0 ? 'TENSION' : 'COMPRESSION';
    return {
      id: el.id,
      nodes: el.nodes,
      lengthM: Number(len.toFixed(3)),
      axialForceKn: Number((forceN / 1000).toFixed(3)),
      stressMpa: Number(stressMpa.toFixed(3)),
      state,
    };
  });

  const nodes = coords.map(([x, y], id) => ({
    id,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    uxMm: Number((u[2 * id] * 1000).toFixed(4)),
    uyMm: Number((u[2 * id + 1] * 1000).toFixed(4)),
  }));

  const maxDisp = Math.max(...nodes.map((nd) => Math.hypot(nd.uxMm, nd.uyMm)));
  const maxStress = Math.max(...members.map((m) => Math.abs(m.stressMpa)));

  return {
    nodes,
    members,
    maxDisplacementMm: Number(maxDisp.toFixed(4)),
    maxStressMpa: Number(maxStress.toFixed(3)),
    safetyFactorYield250Mpa: Number((250 / Math.max(1e-4, maxStress)).toFixed(2)),
    residualNorm: solved.residualNormL2,
  };
}
