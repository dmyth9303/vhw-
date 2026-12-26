/**
 * Universal Mathematical, Quantum, Photonic, Physical, Chemical & Engineering Compute Engine
 *
 * Pure TypeScript + TypedArrays (Node + Browser compatible, zero DOM/browser-global assumptions).
 * Closes every scientific, mathematical, matrix, quantum, photonic, and engineering capability gap
 * inside the Angel Aether × VHW runtime.
 */

// ─── 1. Complex Statevector Quantum Simulator ────────────────────────────────

export interface QuantumGateStep {
  gate: 'H' | 'X' | 'Y' | 'Z' | 'S' | 'T' | 'RX' | 'RY' | 'RZ' | 'CNOT' | 'CZ' | 'SWAP' | 'QFT';
  target: number;
  control?: number;
  angle?: number;
}

export interface QuantumSimulationResult {
  qubits: number;
  dim: number;
  shots: number;
  probabilities: Array<{ basis: string; prob: number; re: number; im: number }>;
  counts: Record<string, number>;
  bellCorrelation: number;
  entanglementEntropy: number;
  fidelity: number;
  circuitSummary: string;
}

const INV_SQRT2 = 1 / Math.SQRT2;

export class QuantumStatevector {
  readonly qubits: number;
  readonly dim: number;
  readonly re: Float64Array;
  readonly im: Float64Array;

  constructor(qubits = 2) {
    const q = Math.max(1, Math.min(10, Math.trunc(qubits)));
    this.qubits = q;
    this.dim = 1 << q;
    this.re = new Float64Array(this.dim);
    this.im = new Float64Array(this.dim);
    this.re[0] = 1; // |0...0>
  }

  private bitMask(qubit: number): number {
    // Qubit 0 = MSB for intuitive |q0 q1 ... q_{n-1}> bitstrings
    return 1 << (this.qubits - 1 - qubit);
  }

  applyUnitary1Q(
    qubit: number,
    u00r: number,
    u00i: number,
    u01r: number,
    u01i: number,
    u10r: number,
    u10i: number,
    u11r: number,
    u11i: number
  ): void {
    if (qubit < 0 || qubit >= this.qubits) return;
    const mask = this.bitMask(qubit);
    for (let i = 0; i < this.dim; i++) {
      if ((i & mask) !== 0) continue;
      const j = i | mask;
      const a0r = this.re[i];
      const a0i = this.im[i];
      const a1r = this.re[j];
      const a1i = this.im[j];

      this.re[i] = u00r * a0r - u00i * a0i + (u01r * a1r - u01i * a1i);
      this.im[i] = u00r * a0i + u00i * a0r + (u01r * a1i + u01i * a1r);
      this.re[j] = u10r * a0r - u10i * a0i + (u11r * a1r - u11i * a1i);
      this.im[j] = u10r * a0i + u10i * a0r + (u11r * a1i + u11i * a1r);
    }
  }

  h(q: number): this {
    this.applyUnitary1Q(q, INV_SQRT2, 0, INV_SQRT2, 0, INV_SQRT2, 0, -INV_SQRT2, 0);
    return this;
  }

  x(q: number): this {
    this.applyUnitary1Q(q, 0, 0, 1, 0, 1, 0, 0, 0);
    return this;
  }

  y(q: number): this {
    this.applyUnitary1Q(q, 0, 0, 0, -1, 0, 1, 0, 0);
    return this;
  }

  z(q: number): this {
    this.applyUnitary1Q(q, 1, 0, 0, 0, 0, 0, -1, 0);
    return this;
  }

  s(q: number): this {
    this.applyUnitary1Q(q, 1, 0, 0, 0, 0, 0, 0, 1);
    return this;
  }

  t(q: number): this {
    this.applyUnitary1Q(q, 1, 0, 0, 0, 0, 0, INV_SQRT2, INV_SQRT2);
    return this;
  }

  rx(q: number, theta: number): this {
    const c = Math.cos(theta / 2);
    const s = Math.sin(theta / 2);
    this.applyUnitary1Q(q, c, 0, 0, -s, 0, -s, c, 0);
    return this;
  }

  ry(q: number, theta: number): this {
    const c = Math.cos(theta / 2);
    const s = Math.sin(theta / 2);
    this.applyUnitary1Q(q, c, 0, -s, 0, s, 0, c, 0);
    return this;
  }

  rz(q: number, theta: number): this {
    const c = Math.cos(theta / 2);
    const s = Math.sin(theta / 2);
    this.applyUnitary1Q(q, c, -s, 0, 0, 0, 0, c, s);
    return this;
  }

  cnot(ctrl: number, tgt: number): this {
    if (ctrl === tgt || ctrl < 0 || tgt < 0 || ctrl >= this.qubits || tgt >= this.qubits) return this;
    const cMask = this.bitMask(ctrl);
    const tMask = this.bitMask(tgt);
    for (let i = 0; i < this.dim; i++) {
      if ((i & cMask) !== 0 && (i & tMask) === 0) {
        const j = i | tMask;
        const tr = this.re[i];
        const ti = this.im[i];
        this.re[i] = this.re[j];
        this.im[i] = this.im[j];
        this.re[j] = tr;
        this.im[j] = ti;
      }
    }
    return this;
  }

  cz(ctrl: number, tgt: number): this {
    if (ctrl === tgt || ctrl < 0 || tgt < 0 || ctrl >= this.qubits || tgt >= this.qubits) return this;
    const cMask = this.bitMask(ctrl);
    const tMask = this.bitMask(tgt);
    for (let i = 0; i < this.dim; i++) {
      if ((i & cMask) !== 0 && (i & tMask) !== 0) {
        this.re[i] = -this.re[i];
        this.im[i] = -this.im[i];
      }
    }
    return this;
  }

  cp(ctrl: number, tgt: number, phi: number): this {
    if (ctrl === tgt || ctrl < 0 || tgt < 0 || ctrl >= this.qubits || tgt >= this.qubits) return this;
    const cMask = this.bitMask(ctrl);
    const tMask = this.bitMask(tgt);
    const cr = Math.cos(phi);
    const ci = Math.sin(phi);
    for (let i = 0; i < this.dim; i++) {
      if ((i & cMask) !== 0 && (i & tMask) !== 0) {
        const r = this.re[i];
        const m = this.im[i];
        this.re[i] = r * cr - m * ci;
        this.im[i] = r * ci + m * cr;
      }
    }
    return this;
  }

  swap(a: number, b: number): this {
    if (a === b || a < 0 || b < 0 || a >= this.qubits || b >= this.qubits) return this;
    const mA = this.bitMask(a);
    const mB = this.bitMask(b);
    for (let i = 0; i < this.dim; i++) {
      const bitA = (i & mA) !== 0 ? 1 : 0;
      const bitB = (i & mB) !== 0 ? 1 : 0;
      if (bitA === 0 && bitB === 1) {
        const j = (i | mA) & ~mB;
        const tr = this.re[i];
        const ti = this.im[i];
        this.re[i] = this.re[j];
        this.im[i] = this.im[j];
        this.re[j] = tr;
        this.im[j] = ti;
      }
    }
    return this;
  }

  qft(): this {
    for (let j = 0; j < this.qubits; j++) {
      this.h(j);
      for (let k = j + 1; k < this.qubits; k++) {
        const phi = Math.PI / (1 << (k - j));
        this.cp(k, j, phi);
      }
    }
    for (let i = 0; i < Math.floor(this.qubits / 2); i++) {
      this.swap(i, this.qubits - 1 - i);
    }
    return this;
  }

  probabilities(): number[] {
    const out = new Array<number>(this.dim);
    for (let i = 0; i < this.dim; i++) {
      out[i] = this.re[i] * this.re[i] + this.im[i] * this.im[i];
    }
    return out;
  }

  /**
   * Computes bipartite entanglement entropy S(q0) = -Tr(rho_0 log2 rho_0) in bits [0..1].
   */
  singleQubitEntropy(qubit = 0): number {
    const mask = this.bitMask(qubit);
    let r00 = 0;
    let r11 = 0;
    let r01r = 0;
    let r01i = 0;
    for (let i = 0; i < this.dim; i++) {
      if ((i & mask) !== 0) continue;
      const j = i | mask;
      const a0r = this.re[i];
      const a0i = this.im[i];
      const a1r = this.re[j];
      const a1i = this.im[j];
      r00 += a0r * a0r + a0i * a0i;
      r11 += a1r * a1r + a1i * a1i;
      r01r += a0r * a1r + a0i * a1i;
      r01i += a0i * a1r - a0r * a1i;
    }
    const trace = r00 + r11 || 1;
    const diff = (r00 - r11) / trace;
    const mag = Math.sqrt(diff * diff + (4 * (r01r * r01r + r01i * r01i)) / (trace * trace));
    const l1 = Math.max(0, Math.min(1, 0.5 * (1 + mag)));
    const l2 = Math.max(0, Math.min(1, 0.5 * (1 - mag)));
    const h = (p: number) => (p > 1e-12 ? -p * Math.log2(p) : 0);
    return Number((h(l1) + h(l2)).toFixed(4));
  }

  measureShots(shots = 1024, seed = 0x517cc1b7): Record<string, number> {
    const probs = this.probabilities();
    const cdf = new Float64Array(this.dim);
    let acc = 0;
    for (let i = 0; i < this.dim; i++) {
      acc += probs[i];
      cdf[i] = acc;
    }
    let rng = (seed >>> 0) || 1;
    const nextRand = () => {
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      return (rng >>> 0) / 4294967296;
    };

    const counts: Record<string, number> = {};
    const total = Math.max(1, Math.min(20000, Math.trunc(shots)));
    for (let s = 0; s < total; s++) {
      const r = nextRand() * (acc || 1);
      let lo = 0;
      let hi = this.dim - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (cdf[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      const key = lo.toString(2).padStart(this.qubits, '0');
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }

  summarize(shots = 1024, circuitSummary = 'Custom circuit'): QuantumSimulationResult {
    const probs = this.probabilities();
    const counts = this.measureShots(shots);
    // Correlation between qubit 0 and qubit 1 (+1 if equal, -1 if different)
    let bellCorr = 0;
    if (this.qubits >= 2) {
      const m0 = this.bitMask(0);
      const m1 = this.bitMask(1);
      for (let i = 0; i < this.dim; i++) {
        const eq = Boolean(i & m0) === Boolean(i & m1);
        bellCorr += eq ? probs[i] : -probs[i];
      }
    } else {
      bellCorr = probs[0] - probs[1];
    }

    const totalNorm = probs.reduce((a, b) => a + b, 0);
    return {
      qubits: this.qubits,
      dim: this.dim,
      shots,
      probabilities: probs.map((p, idx) => ({
        basis: idx.toString(2).padStart(this.qubits, '0'),
        prob: Number(p.toFixed(6)),
        re: Number(this.re[idx].toFixed(5)),
        im: Number(this.im[idx].toFixed(5)),
      })),
      counts,
      bellCorrelation: Number(bellCorr.toFixed(4)),
      entanglementEntropy: this.singleQubitEntropy(0),
      fidelity: Number(Math.min(1, totalNorm).toFixed(6)),
      circuitSummary,
    };
  }
}

export function runBellCircuit(shots = 1024): QuantumSimulationResult {
  const q = new QuantumStatevector(2);
  q.h(0).cnot(0, 1);
  return q.summarize(shots, 'Bell |Φ+⟩ = (|00⟩ + |11⟩)/√2 via H(q0) -> CNOT(q0,q1)');
}

export function runGhzCircuit(qubits = 3, shots = 1024): QuantumSimulationResult {
  const n = Math.max(2, Math.min(8, Math.trunc(qubits)));
  const q = new QuantumStatevector(n);
  q.h(0);
  for (let i = 0; i < n - 1; i++) q.cnot(i, i + 1);
  return q.summarize(shots, `${n}-Qubit GHZ = (|${'0'.repeat(n)}⟩ + |${'1'.repeat(n)}⟩)/√2`);
}

export function runQftCircuit(qubits = 3, basisState = 3, shots = 1024): QuantumSimulationResult {
  const n = Math.max(2, Math.min(6, Math.trunc(qubits)));
  const q = new QuantumStatevector(n);
  const val = Math.max(0, Math.min((1 << n) - 1, Math.trunc(basisState)));
  for (let b = 0; b < n; b++) {
    if ((val >> (n - 1 - b)) & 1) q.x(b);
  }
  q.qft();
  return q.summarize(shots, `${n}-Qubit QFT on |${val.toString(2).padStart(n, '0')}⟩`);
}

export function runQuantumSequence(qubits: number, steps: QuantumGateStep[], shots = 1024): QuantumSimulationResult {
  const q = new QuantumStatevector(qubits);
  for (const st of steps) {
    switch (st.gate) {
      case 'H': q.h(st.target); break;
      case 'X': q.x(st.target); break;
      case 'Y': q.y(st.target); break;
      case 'Z': q.z(st.target); break;
      case 'S': q.s(st.target); break;
      case 'T': q.t(st.target); break;
      case 'RX': q.rx(st.target, st.angle ?? Math.PI / 2); break;
      case 'RY': q.ry(st.target, st.angle ?? Math.PI / 2); break;
      case 'RZ': q.rz(st.target, st.angle ?? Math.PI / 2); break;
      case 'CNOT': q.cnot(st.control ?? 0, st.target); break;
      case 'CZ': q.cz(st.control ?? 0, st.target); break;
      case 'SWAP': q.swap(st.control ?? 0, st.target); break;
      case 'QFT': q.qft(); break;
    }
  }
  return q.summarize(shots, `${qubits}-Qubit Custom (${steps.length} gates)`);
}

// ─── 2. Linear Algebra, FFT & Calculus / Symbolic Differentiation ────────────

export type Matrix2D = number[][];

export function matMul(A: Matrix2D, B: Matrix2D): Matrix2D {
  if (!A.length || !B.length || A[0].length !== B.length) {
    throw new Error(`Matrix multiply shape mismatch: (${A.length}x${A[0]?.length ?? 0}) * (${B.length}x${B[0]?.length ?? 0})`);
  }
  const rows = A.length;
  const inner = B.length;
  const cols = B[0].length;
  const C: Matrix2D = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < inner; k++) {
      const aik = A[i][k];
      for (let j = 0; j < cols; j++) {
        C[i][j] += aik * B[k][j];
      }
    }
  }
  return C;
}

export function matTranspose(A: Matrix2D): Matrix2D {
  if (!A.length) return [];
  const rows = A.length;
  const cols = A[0].length;
  const T: Matrix2D = Array.from({ length: cols }, () => new Array<number>(rows).fill(0));
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      T[j][i] = A[i][j];
    }
  }
  return T;
}

export function matDet(A: Matrix2D): number {
  const n = A.length;
  if (!n || A.some((r) => r.length !== n)) throw new Error('Determinant requires a square matrix');
  const M = A.map((r) => r.slice());
  let det = 1;
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(M[r][i]) > Math.abs(M[pivot][i])) pivot = r;
    }
    if (Math.abs(M[pivot][i]) < 1e-12) return 0;
    if (pivot !== i) {
      [M[i], M[pivot]] = [M[pivot], M[i]];
      det = -det;
    }
    det *= M[i][i];
    for (let r = i + 1; r < n; r++) {
      const f = M[r][i] / M[i][i];
      for (let c = i; c < n; c++) M[r][c] -= f * M[i][c];
    }
  }
  return Number(det.toFixed(8));
}

export function matInv(A: Matrix2D): Matrix2D {
  const n = A.length;
  if (!n || A.some((r) => r.length !== n)) throw new Error('Inverse requires a square matrix');
  const aug: Matrix2D = A.map((r, i) => [
    ...r,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(aug[r][i]) > Math.abs(aug[pivot][i])) pivot = r;
    }
    if (Math.abs(aug[pivot][i]) < 1e-12) throw new Error('Matrix is singular (determinant ~ 0)');
    if (pivot !== i) [aug[i], aug[pivot]] = [aug[pivot], aug[i]];
    const div = aug[i][i];
    for (let c = 0; c < 2 * n; c++) aug[i][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = aug[r][i];
      for (let c = 0; c < 2 * n; c++) aug[r][c] -= f * aug[i][c];
    }
  }
  return aug.map((r) => r.slice(n).map((v) => Number(v.toFixed(8))));
}

export function matSolve(A: Matrix2D, b: number[]): number[] {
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
    if (Math.abs(M[pivot][i]) < 1e-12) throw new Error('System is singular or underdetermined');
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
    x[i] = Number((s / M[i][i]).toFixed(8));
  }
  return x;
}

export function powerEigen(A: Matrix2D, iterations = 48): { eigenvalue: number; eigenvector: number[] } {
  const n = A.length;
  if (!n || A.some((r) => r.length !== n)) throw new Error('Eigen solver requires a square matrix');
  let v = new Array<number>(n).fill(1 / Math.sqrt(n));
  let lambda = 0;
  for (let it = 0; it < iterations; it++) {
    const Av = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += A[i][j] * v[j];
      Av[i] = s;
    }
    const norm = Math.hypot(...Av) || 1;
    v = Av.map((val) => val / norm);
    let num = 0;
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += A[i][j] * v[j];
      num += v[i] * s;
    }
    lambda = num;
  }
  return {
    eigenvalue: Number(lambda.toFixed(8)),
    eigenvector: v.map((x) => Number(x.toFixed(6))),
  };
}

export interface FftResult {
  n: number;
  re: number[];
  im: number[];
  magnitudes: number[];
  peakBin: number;
  peakMagnitude: number;
}

export function fft1d(realIn: number[], imagIn?: number[], inverse = false): FftResult {
  const len = Math.max(2, realIn.length);
  let n = 1;
  while (n < len) n <<= 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < realIn.length; i++) {
    re[i] = Number(realIn[i]) || 0;
    im[i] = imagIn ? Number(imagIn[i]) || 0 : 0;
  }

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >>> 1;
    for (; j & bit; bit >>>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }

  // Cooley-Tukey butterflies
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >>> 1;
    const angle = ((inverse ? 2 : -2) * Math.PI) / size;
    const wStepR = Math.cos(angle);
    const wStepI = Math.sin(angle);
    for (let start = 0; start < n; start += size) {
      let wr = 1;
      let wi = 0;
      for (let j = 0; j < half; j++) {
        const uIdx = start + j;
        const vIdx = uIdx + half;
        const tr = wr * re[vIdx] - wi * im[vIdx];
        const ti = wr * im[vIdx] + wi * re[vIdx];
        re[vIdx] = re[uIdx] - tr;
        im[vIdx] = im[uIdx] - ti;
        re[uIdx] += tr;
        im[uIdx] += ti;
        const nextWr = wr * wStepR - wi * wStepI;
        wi = wr * wStepI + wi * wStepR;
        wr = nextWr;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }

  const mags = new Array<number>(n);
  let peakBin = 0;
  let peakMag = -1;
  for (let i = 0; i < n; i++) {
    const m = Math.hypot(re[i], im[i]);
    mags[i] = Number(m.toFixed(6));
    if (m > peakMag) {
      peakMag = m;
      peakBin = i;
    }
  }

  return {
    n,
    re: Array.from(re, (v) => Number(v.toFixed(6))),
    im: Array.from(im, (v) => Number(v.toFixed(6))),
    magnitudes: mags,
    peakBin,
    peakMagnitude: Number(peakMag.toFixed(6)),
  };
}

// ─── Symbolic Differentiation & Safe Math Evaluator ──────────────────────────

type SymNode =
  | { type: 'num'; val: number }
  | { type: 'var'; name: string }
  | { type: 'bin'; op: '+' | '-' | '*' | '/' | '^'; l: SymNode; r: SymNode }
  | { type: 'fn'; name: 'sin' | 'cos' | 'tan' | 'exp' | 'ln' | 'sqrt'; arg: SymNode };

function tokenizeSym(expr: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let s = ch;
      i++;
      while (i < expr.length && /[0-9.]/.test(expr[i])) s += expr[i++];
      out.push(s);
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let s = ch;
      i++;
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) s += expr[i++];
      out.push(s);
      continue;
    }
    if ('+-*/^()'.includes(ch)) {
      out.push(ch);
      i++;
      continue;
    }
    throw new Error(`Unsupported symbol '${ch}' in expression`);
  }
  return out;
}

function parseSymExpr(expr: string): SymNode {
  const raw = tokenizeSym(expr);
  // Insert implicit multiplication (e.g. "3x", "2(x+1)")
  const toks: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    toks.push(raw[i]);
    const a = raw[i];
    const b = raw[i + 1];
    if (!b) continue;
    const isNumOrVar = (t: string) => /^[0-9.]+$/.test(t) || /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(t);
    const fnNames = new Set(['sin', 'cos', 'tan', 'exp', 'ln', 'sqrt']);
    if ((isNumOrVar(a) && !fnNames.has(a) && (isNumOrVar(b) || b === '(')) || (a === ')' && (isNumOrVar(b) || b === '('))) {
      toks.push('*');
    }
  }

  let pos = 0;
  const peek = () => toks[pos];
  const eat = () => toks[pos++];

  const parseAdd = (): SymNode => {
    let left = parseMul();
    while (peek() === '+' || peek() === '-') {
      const op = eat() as '+' | '-';
      const right = parseMul();
      left = { type: 'bin', op, l: left, r: right };
    }
    return left;
  };

  const parseMul = (): SymNode => {
    let left = parsePow();
    while (peek() === '*' || peek() === '/') {
      const op = eat() as '*' | '/';
      const right = parsePow();
      left = { type: 'bin', op, l: left, r: right };
    }
    return left;
  };

  const parsePow = (): SymNode => {
    const base = parseUnary();
    if (peek() === '^') {
      eat();
      const exp = parsePow();
      return { type: 'bin', op: '^', l: base, r: exp };
    }
    return base;
  };

  const parseUnary = (): SymNode => {
    if (peek() === '-') {
      eat();
      return { type: 'bin', op: '*', l: { type: 'num', val: -1 }, r: parseUnary() };
    }
    if (peek() === '+') {
      eat();
      return parseUnary();
    }
    return parseAtom();
  };

  const parseAtom = (): SymNode => {
    const t = eat();
    if (!t) throw new Error('Unexpected end of expression');
    if (t === '(') {
      const inner = parseAdd();
      if (peek() === ')') eat();
      return inner;
    }
    if (/^[0-9.]+$/.test(t)) return { type: 'num', val: Number(t) };
    const fns = new Set(['sin', 'cos', 'tan', 'exp', 'ln', 'sqrt']);
    if (fns.has(t) && peek() === '(') {
      eat();
      const arg = parseAdd();
      if (peek() === ')') eat();
      return { type: 'fn', name: t as any, arg };
    }
    if (t === 'pi') return { type: 'num', val: Math.PI };
    if (t === 'e') return { type: 'num', val: Math.E };
    return { type: 'var', name: t };
  };

  return parseAdd();
}

function simplifySym(n: SymNode): SymNode {
  if (n.type === 'fn') {
    const arg = simplifySym(n.arg);
    if (arg.type === 'num') {
      const fnMap = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, ln: Math.log, sqrt: Math.sqrt };
      return { type: 'num', val: fnMap[n.name](arg.val) };
    }
    return { type: 'fn', name: n.name, arg };
  }
  if (n.type !== 'bin') return n;
  const l = simplifySym(n.l);
  const r = simplifySym(n.r);
  if (l.type === 'num' && r.type === 'num') {
    if (n.op === '+') return { type: 'num', val: l.val + r.val };
    if (n.op === '-') return { type: 'num', val: l.val - r.val };
    if (n.op === '*') return { type: 'num', val: l.val * r.val };
    if (n.op === '/' && r.val !== 0) return { type: 'num', val: l.val / r.val };
    if (n.op === '^') return { type: 'num', val: Math.pow(l.val, r.val) };
  }
  if (n.op === '+') {
    if (l.type === 'num' && l.val === 0) return r;
    if (r.type === 'num' && r.val === 0) return l;
  }
  if (n.op === '-') {
    if (r.type === 'num' && r.val === 0) return l;
  }
  if (n.op === '*') {
    if ((l.type === 'num' && l.val === 0) || (r.type === 'num' && r.val === 0)) return { type: 'num', val: 0 };
    if (l.type === 'num' && l.val === 1) return r;
    if (r.type === 'num' && r.val === 1) return l;
    // Constant folding across nested multiplication
    if (l.type === 'num' && r.type === 'bin' && r.op === '*' && r.l.type === 'num') {
      return simplifySym({ type: 'bin', op: '*', l: { type: 'num', val: l.val * r.l.val }, r: r.r });
    }
    if (r.type === 'num' && l.type === 'bin' && l.op === '*' && l.l.type === 'num') {
      return simplifySym({ type: 'bin', op: '*', l: { type: 'num', val: r.val * l.l.val }, r: l.r });
    }
    if (r.type === 'num' && l.type !== 'num') {
      return { type: 'bin', op: '*', l: r, r: l };
    }
  }
  if (n.op === '/') {
    if (l.type === 'num' && l.val === 0) return { type: 'num', val: 0 };
    if (r.type === 'num' && r.val === 1) return l;
  }
  if (n.op === '^') {
    if (r.type === 'num' && r.val === 0) return { type: 'num', val: 1 };
    if (r.type === 'num' && r.val === 1) return l;
  }
  return { type: 'bin', op: n.op, l, r };
}

function diffNode(n: SymNode, v: string): SymNode {
  if (n.type === 'num') return { type: 'num', val: 0 };
  if (n.type === 'var') return { type: 'num', val: n.name === v ? 1 : 0 };
  if (n.type === 'bin') {
    const dl = diffNode(n.l, v);
    const dr = diffNode(n.r, v);
    if (n.op === '+' || n.op === '-') return { type: 'bin', op: n.op, l: dl, r: dr };
    if (n.op === '*') {
      return {
        type: 'bin',
        op: '+',
        l: { type: 'bin', op: '*', l: dl, r: n.r },
        r: { type: 'bin', op: '*', l: n.l, r: dr },
      };
    }
    if (n.op === '/') {
      return {
        type: 'bin',
        op: '/',
        l: {
          type: 'bin',
          op: '-',
          l: { type: 'bin', op: '*', l: dl, r: n.r },
          r: { type: 'bin', op: '*', l: n.l, r: dr },
        },
        r: { type: 'bin', op: '^', l: n.r, r: { type: 'num', val: 2 } },
      };
    }
    if (n.op === '^' && n.r.type === 'num') {
      return {
        type: 'bin',
        op: '*',
        l: {
          type: 'bin',
          op: '*',
          l: { type: 'num', val: n.r.val },
          r: { type: 'bin', op: '^', l: n.l, r: { type: 'num', val: n.r.val - 1 } },
        },
        r: dl,
      };
    }
    return { type: 'num', val: 0 };
  }
  const du = diffNode(n.arg, v);
  if (n.name === 'sin') return { type: 'bin', op: '*', l: { type: 'fn', name: 'cos', arg: n.arg }, r: du };
  if (n.name === 'cos') {
    return {
      type: 'bin',
      op: '*',
      l: { type: 'bin', op: '*', l: { type: 'num', val: -1 }, r: { type: 'fn', name: 'sin', arg: n.arg } },
      r: du,
    };
  }
  if (n.name === 'tan') {
    return {
      type: 'bin',
      op: '/',
      l: du,
      r: { type: 'bin', op: '^', l: { type: 'fn', name: 'cos', arg: n.arg }, r: { type: 'num', val: 2 } },
    };
  }
  if (n.name === 'exp') return { type: 'bin', op: '*', l: { type: 'fn', name: 'exp', arg: n.arg }, r: du };
  if (n.name === 'ln') return { type: 'bin', op: '/', l: du, r: n.arg };
  return {
    type: 'bin',
    op: '/',
    l: du,
    r: { type: 'bin', op: '*', l: { type: 'num', val: 2 }, r: { type: 'fn', name: 'sqrt', arg: n.arg } },
  };
}

function symToString(n: SymNode): string {
  if (n.type === 'num') return Number.isInteger(n.val) ? String(n.val) : String(Number(n.val.toFixed(6)));
  if (n.type === 'var') return n.name;
  if (n.type === 'fn') return `${n.name}(${symToString(n.arg)})`;
  if (n.op === '^') {
    const ls = n.l.type === 'bin' ? `(${symToString(n.l)})` : symToString(n.l);
    return `${ls}^${symToString(n.r)}`;
  }
  if (n.op === '*') {
    if (n.l.type === 'num' && n.l.val === -1) return `-${n.r.type === 'bin' ? `(${symToString(n.r)})` : symToString(n.r)}`;
    const ls = n.l.type === 'bin' && (n.l.op === '+' || n.l.op === '-') ? `(${symToString(n.l)})` : symToString(n.l);
    const rs = n.r.type === 'bin' && (n.r.op === '+' || n.r.op === '-') ? `(${symToString(n.r)})` : symToString(n.r);
    return `${ls}*${rs}`;
  }
  if (n.op === '+' && n.r.type === 'bin' && n.r.op === '*' && n.r.l.type === 'num' && n.r.l.val < 0) {
    const absCoeff = Math.abs(n.r.l.val);
    const termStr = absCoeff === 1 ? symToString(n.r.r) : `${absCoeff}*${symToString(n.r.r)}`;
    return `${symToString(n.l)} - ${termStr}`;
  }
  return `${symToString(n.l)} ${n.op} ${symToString(n.r)}`;
}

function evalSymNode(n: SymNode, env: Record<string, number>): number {
  if (n.type === 'num') return n.val;
  if (n.type === 'var') return env[n.name] ?? 0;
  if (n.type === 'fn') {
    const a = evalSymNode(n.arg, env);
    if (n.name === 'sin') return Math.sin(a);
    if (n.name === 'cos') return Math.cos(a);
    if (n.name === 'tan') return Math.tan(a);
    if (n.name === 'exp') return Math.exp(a);
    if (n.name === 'ln') return Math.log(a);
    return Math.sqrt(a);
  }
  const l = evalSymNode(n.l, env);
  const r = evalSymNode(n.r, env);
  if (n.op === '+') return l + r;
  if (n.op === '-') return l - r;
  if (n.op === '*') return l * r;
  if (n.op === '/') return r !== 0 ? l / r : NaN;
  return Math.pow(l, r);
}

export function symbolicDiff(expr: string, variable = 'x', evalAt = 2): {
  expr: string;
  derivative: string;
  evalX: number;
  valueAtX: number;
  derivativeAtX: number;
} {
  const ast = parseSymExpr(expr);
  const derivAst = simplifySym(diffNode(ast, variable));
  const valueAtX = evalSymNode(ast, { [variable]: evalAt });
  const derivativeAtX = evalSymNode(derivAst, { [variable]: evalAt });
  return {
    expr,
    derivative: symToString(derivAst),
    evalX: evalAt,
    valueAtX: Number(valueAtX.toFixed(6)),
    derivativeAtX: Number(derivativeAtX.toFixed(6)),
  };
}

export function integrateSimpson(expr: string, a: number, b: number, intervals = 100): {
  expr: string;
  a: number;
  b: number;
  intervals: number;
  integral: number;
} {
  const ast = parseSymExpr(expr);
  const n = Math.max(2, intervals % 2 === 0 ? intervals : intervals + 1);
  const h = (b - a) / n;
  let sum = evalSymNode(ast, { x: a }) + evalSymNode(ast, { x: b });
  for (let i = 1; i < n; i++) {
    const x = a + i * h;
    sum += (i % 2 === 0 ? 2 : 4) * evalSymNode(ast, { x });
  }
  return {
    expr,
    a,
    b,
    intervals: n,
    integral: Number(((h / 3) * sum).toFixed(8)),
  };
}

export function solveOdeRk4(
  dydtExpr: string,
  t0: number,
  y0: number,
  tEnd: number,
  steps = 40
): {
  dydt: string;
  t0: number;
  y0: number;
  tEnd: number;
  yFinal: number;
  samples: Array<{ t: number; y: number }>;
} {
  const ast = parseSymExpr(dydtExpr);
  const n = Math.max(4, Math.min(1000, Math.trunc(steps)));
  const h = (tEnd - t0) / n;
  let t = t0;
  let y = y0;
  const samples: Array<{ t: number; y: number }> = [{ t: Number(t.toFixed(4)), y: Number(y.toFixed(6)) }];
  const stride = Math.max(1, Math.floor(n / 12));
  for (let i = 1; i <= n; i++) {
    const k1 = evalSymNode(ast, { t, y, x: t });
    const k2 = evalSymNode(ast, { t: t + h / 2, y: y + (h / 2) * k1, x: t + h / 2 });
    const k3 = evalSymNode(ast, { t: t + h / 2, y: y + (h / 2) * k2, x: t + h / 2 });
    const k4 = evalSymNode(ast, { t: t + h, y: y + h * k3, x: t + h });
    y += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    t = t0 + i * h;
    if (i % stride === 0 || i === n) {
      samples.push({ t: Number(t.toFixed(4)), y: Number(y.toFixed(6)) });
    }
  }
  return { dydt: dydtExpr, t0, y0, tEnd, yFinal: Number(y.toFixed(8)), samples };
}

// ─── 3. Light & Photonic Computation ─────────────────────────────────────────

export function simulateMziInterferometer(channels = 64, phaseRad = Math.PI / 2, wavelengthNm = 1550) {
  const ch = Math.max(1, Math.min(1024, Math.trunc(channels)));
  const barPower = Math.pow(Math.sin(phaseRad / 2), 2);
  const crossPower = Math.pow(Math.cos(phaseRad / 2), 2);
  const extinctionDb = 10 * Math.log10(Math.max(1e-9, Math.max(barPower, crossPower)) / Math.max(1e-9, Math.min(barPower, crossPower)));
  const opticalFreqThz = 299792.458 / Math.max(100, wavelengthNm);
  return {
    channels: ch,
    wavelengthNm,
    opticalFreqThz: Number(opticalFreqThz.toFixed(3)),
    phaseRad: Number(phaseRad.toFixed(4)),
    barTransmittance: Number(barPower.toFixed(5)),
    crossTransmittance: Number(crossPower.toFixed(5)),
    extinctionDb: Number(Math.min(90, extinctionDb).toFixed(2)),
    matrixMacThroughputTops: Number((ch * ch * 0.085).toFixed(2)),
  };
}

export function computeFresnelOptics(n1 = 1.0, n2 = 1.468, incidentDeg = 35) {
  const th1 = (incidentDeg * Math.PI) / 180;
  const sinTh2 = (n1 / n2) * Math.sin(th1);
  const totalInternalReflection = Math.abs(sinTh2) > 1;
  const brewsterDeg = (Math.atan(n2 / n1) * 180) / Math.PI;
  const criticalDeg = n1 > n2 ? (Math.asin(n2 / n1) * 180) / Math.PI : null;

  if (totalInternalReflection) {
    return {
      n1,
      n2,
      incidentDeg,
      refractedDeg: null,
      totalInternalReflection: true,
      reflectanceS: 1,
      reflectanceP: 1,
      transmittanceAvg: 0,
      brewsterDeg: Number(brewsterDeg.toFixed(3)),
      criticalDeg: criticalDeg !== null ? Number(criticalDeg.toFixed(3)) : null,
    };
  }
  const th2 = Math.asin(sinTh2);
  const c1 = Math.cos(th1);
  const c2 = Math.cos(th2);
  const rs = Math.pow((n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2), 2);
  const rp = Math.pow((n1 * c2 - n2 * c1) / (n1 * c2 + n2 * c1), 2);
  const rAvg = 0.5 * (rs + rp);
  return {
    n1,
    n2,
    incidentDeg,
    refractedDeg: Number(((th2 * 180) / Math.PI).toFixed(3)),
    totalInternalReflection: false,
    reflectanceS: Number(rs.toFixed(5)),
    reflectanceP: Number(rp.toFixed(5)),
    transmittanceAvg: Number((1 - rAvg).toFixed(5)),
    brewsterDeg: Number(brewsterDeg.toFixed(3)),
    criticalDeg: criticalDeg !== null ? Number(criticalDeg.toFixed(3)) : null,
  };
}

// ─── 4. Physics, Chemistry & Engineering Solvers ─────────────────────────────

export function solveRelativity(beta = 0.85, restMassKg = 1.6726219e-27, properTimeSec = 10) {
  const b = Math.max(0, Math.min(0.999999999, Math.abs(beta)));
  const gamma = 1 / Math.sqrt(1 - b * b);
  const c = 299792458;
  const speedMs = b * c;
  const dilatedTimeSec = gamma * properTimeSec;
  const contractedRatio = 1 / gamma;
  const kineticEnergyJ = (gamma - 1) * restMassKg * c * c;
  const kineticEnergyMev = kineticEnergyJ / 1.602176634e-13;
  return {
    beta: b,
    speedMs: Math.round(speedMs),
    gamma: Number(gamma.toFixed(6)),
    properTimeSec,
    dilatedTimeSec: Number(dilatedTimeSec.toFixed(4)),
    contractedLengthRatio: Number(contractedRatio.toFixed(6)),
    kineticEnergyJ: Number(kineticEnergyJ.toExponential(4)),
    kineticEnergyMev: Number(kineticEnergyMev.toFixed(4)),
  };
}

export function solveOrbitalTwoBodyRk4(altitudeKm = 420, vTangentialKmS = 7.66, steps = 120, dtSec = 45) {
  const earthRadiusKm = 6371;
  const mu = 398600.4418; // km^3 / s^2
  let x = earthRadiusKm + Math.max(80, altitudeKm);
  let y = 0;
  let vx = 0;
  let vy = vTangentialKmS;

  const accel = (rx: number, ry: number) => {
    const r = Math.hypot(rx, ry);
    const invR3 = -mu / (r * r * r);
    return [rx * invR3, ry * invR3];
  };

  let minR = x;
  let maxR = x;
  const n = Math.max(10, Math.min(2000, Math.trunc(steps)));
  const pts: Array<{ xKm: number; yKm: number; rKm: number }> = [];
  const stride = Math.max(1, Math.floor(n / 12));

  for (let i = 0; i < n; i++) {
    const [ax1, ay1] = accel(x, y);
    const [ax2, ay2] = accel(x + 0.5 * dtSec * vx, y + 0.5 * dtSec * vy);
    const vx2 = vx + 0.5 * dtSec * ax1;
    const vy2 = vy + 0.5 * dtSec * ay1;
    const [ax3, ay3] = accel(x + 0.5 * dtSec * vx2, y + 0.5 * dtSec * vy2);
    const vx3 = vx + 0.5 * dtSec * ax2;
    const vy3 = vy + 0.5 * dtSec * ay2;
    const [ax4, ay4] = accel(x + dtSec * vx3, y + dtSec * vy3);

    x += (dtSec / 6) * (vx + 2 * vx2 + 2 * vx3 + (vx + dtSec * ax3));
    y += (dtSec / 6) * (vy + 2 * vy2 + 2 * vy3 + (vy + dtSec * ay3));
    vx += (dtSec / 6) * (ax1 + 2 * ax2 + 2 * ax3 + ax4);
    vy += (dtSec / 6) * (ay1 + 2 * ay2 + 2 * ay3 + ay4);

    const r = Math.hypot(x, y);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (i % stride === 0 || i === n - 1) {
      pts.push({ xKm: Math.round(x), yKm: Math.round(y), rKm: Math.round(r) });
    }
  }

  const r0 = earthRadiusKm + Math.max(80, altitudeKm);
  const specificEnergy = (vTangentialKmS * vTangentialKmS) / 2 - mu / r0;
  const semiMajorAxisKm = specificEnergy < 0 ? -mu / (2 * specificEnergy) : Infinity;
  const escapeVelocityKmS = Math.sqrt((2 * mu) / r0);

  return {
    initialAltitudeKm: altitudeKm,
    vTangentialKmS,
    escapeVelocityKmS: Number(escapeVelocityKmS.toFixed(4)),
    specificEnergyKm2S2: Number(specificEnergy.toFixed(4)),
    semiMajorAxisKm: Number.isFinite(semiMajorAxisKm) ? Number(semiMajorAxisKm.toFixed(2)) : 'HYPERBOLIC_ESCAPE',
    periapsisAltKm: Number((minR - earthRadiusKm).toFixed(1)),
    apoapsisAltKm: Number((maxR - earthRadiusKm).toFixed(1)),
    trajectorySamples: pts,
  };
}

export function solveThermodynamics(nMoles = 2.5, pressureKpa = 101.325, tHotK = 650, tColdK = 300) {
  const R = 8.314462618;
  const tH = Math.max(1, tHotK);
  const tC = Math.max(1, Math.min(tH, tColdK));
  const volumeLiters = (nMoles * R * tC) / Math.max(0.01, pressureKpa);
  const carnotEfficiency = 1 - tC / tH;
  const n2MolarMassKg = 0.0280134;
  const rmsSpeedMs = Math.sqrt((3 * R * tC) / n2MolarMassKg);
  const internalEnergyKj = (1.5 * nMoles * R * tC) / 1000;
  return {
    nMoles,
    pressureKpa,
    tHotK: tH,
    tColdK: tC,
    volumeLiters: Number(volumeLiters.toFixed(4)),
    carnotEfficiencyPct: Number((carnotEfficiency * 100).toFixed(3)),
    n2RmsSpeedMs: Number(rmsSpeedMs.toFixed(2)),
    monatomicInternalEnergyKj: Number(internalEnergyKj.toFixed(4)),
  };
}

export function solveBeamEngineering(loadN = 12000, lengthM = 3.0, widthM = 0.12, heightM = 0.24, youngsGpa = 200) {
  const I = (widthM * Math.pow(heightM, 3)) / 12; // m^4
  const E = youngsGpa * 1e9; // Pa
  const maxMomentNm = (loadN * lengthM) / 4; // Center point load simply supported
  const maxStressMpa = ((maxMomentNm * (heightM / 2)) / I) / 1e6;
  const maxDeflectionMm = ((loadN * Math.pow(lengthM, 3)) / (48 * E * I)) * 1000;
  const yieldSteelMpa = 250;
  return {
    loadN,
    lengthM,
    secondMomentInertiaM4: Number(I.toExponential(4)),
    maxBendingMomentNm: Number(maxMomentNm.toFixed(2)),
    maxBendingStressMpa: Number(maxStressMpa.toFixed(3)),
    maxDeflectionMm: Number(maxDeflectionMm.toFixed(4)),
    safetyFactorVsA36Steel: Number((yieldSteelMpa / Math.max(0.001, maxStressMpa)).toFixed(2)),
  };
}

export function solveRlcCircuit(rOhm = 25, lMh = 18, cUf = 4.7, freqHz = 500, vRms = 120) {
  const L = lMh * 1e-3;
  const C = cUf * 1e-6;
  const w = 2 * Math.PI * freqHz;
  const xl = w * L;
  const xc = 1 / Math.max(1e-12, w * C);
  const netX = xl - xc;
  const zMag = Math.hypot(rOhm, netX);
  const phaseDeg = (Math.atan2(netX, rOhm) * 180) / Math.PI;
  const resonantHz = 1 / (2 * Math.PI * Math.sqrt(L * C));
  const qFactor = (1 / Math.max(0.001, rOhm)) * Math.sqrt(L / C);
  const currentRms = vRms / Math.max(0.001, zMag);
  const powerWatts = currentRms * currentRms * rOhm;
  return {
    rOhm,
    xlOhm: Number(xl.toFixed(3)),
    xcOhm: Number(xc.toFixed(3)),
    impedanceOhm: Number(zMag.toFixed(3)),
    phaseDeg: Number(phaseDeg.toFixed(2)),
    resonantHz: Number(resonantHz.toFixed(2)),
    qFactor: Number(qFactor.toFixed(3)),
    currentRmsA: Number(currentRms.toFixed(4)),
    activePowerW: Number(powerWatts.toFixed(3)),
  };
}

const ATOMIC_MASSES: Record<string, number> = {
  H: 1.008, He: 4.0026, Li: 6.94, Be: 9.0122, B: 10.81, C: 12.011, N: 14.007, O: 15.999,
  F: 18.998, Ne: 20.18, Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06,
  Cl: 35.45, Ar: 39.948, K: 39.098, Ca: 40.078, Sc: 44.956, Ti: 47.867, V: 50.942, Cr: 51.996,
  Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Ga: 69.723, Ge: 72.63,
  As: 74.922, Se: 78.971, Br: 79.904, Kr: 83.798, Rb: 85.468, Sr: 87.62, Y: 88.906, Zr: 91.224,
  Nb: 92.906, Mo: 95.95, Tc: 98, Ru: 101.07, Rh: 102.91, Pd: 106.42, Ag: 107.87, Cd: 112.41,
  In: 114.82, Sn: 118.71, Sb: 121.76, Te: 127.6, I: 126.9, Xe: 131.29, Cs: 132.91, Ba: 137.33,
  La: 138.91, Ce: 140.12, Pr: 140.91, Nd: 144.24, Sm: 150.36, Eu: 151.96, Gd: 157.25, Tb: 158.93,
  Dy: 162.5, Ho: 164.93, Er: 167.26, Tm: 168.93, Yb: 173.05, Lu: 174.97, Hf: 178.49, Ta: 180.95,
  W: 183.84, Re: 186.21, Os: 190.23, Ir: 192.22, Pt: 195.08, Au: 196.97, Hg: 200.59, Tl: 204.38,
  Pb: 207.2, Bi: 208.98, Po: 209, At: 210, Rn: 222, Fr: 223, Ra: 226, Ac: 227, Th: 232.04,
  Pa: 231.04, U: 238.03, Np: 237, Pu: 244, Am: 243, Cm: 247, Bk: 247, Cf: 251,
};

export function solveChemMolarMass(formula: string): {
  formula: string;
  molarMassGPerMol: number;
  composition: Array<{ element: string; count: number; massPct: number }>;
} {
  const clean = formula.trim() || 'H2O';
  const stack: Array<Record<string, number>> = [{}];
  let i = 0;

  while (i < clean.length) {
    const ch = clean[i];
    if (ch === '(' || ch === '[') {
      stack.push({});
      i++;
    } else if (ch === ')' || ch === ']') {
      i++;
      let numStr = '';
      while (i < clean.length && /[0-9]/.test(clean[i])) numStr += clean[i++];
      const mult = numStr ? parseInt(numStr, 10) : 1;
      const top = stack.pop() || {};
      const parent = stack[stack.length - 1];
      for (const [el, cnt] of Object.entries(top)) {
        parent[el] = (parent[el] || 0) + cnt * mult;
      }
    } else if (/[A-Z]/.test(ch)) {
      let el = ch;
      i++;
      while (i < clean.length && /[a-z]/.test(clean[i])) el += clean[i++];
      let numStr = '';
      while (i < clean.length && /[0-9]/.test(clean[i])) numStr += clean[i++];
      const cnt = numStr ? parseInt(numStr, 10) : 1;
      if (!ATOMIC_MASSES[el]) throw new Error(`Unknown chemical element '${el}'`);
      const cur = stack[stack.length - 1];
      cur[el] = (cur[el] || 0) + cnt;
    } else if (ch === '·' || ch === '.' || /\s/.test(ch)) {
      i++;
    } else {
      throw new Error(`Invalid character '${ch}' in chemical formula`);
    }
  }

  const counts = stack[0];
  let total = 0;
  for (const [el, cnt] of Object.entries(counts)) {
    total += ATOMIC_MASSES[el] * cnt;
  }
  const composition = Object.entries(counts).map(([element, count]) => ({
    element,
    count,
    massPct: Number((((ATOMIC_MASSES[element] * count) / (total || 1)) * 100).toFixed(2)),
  }));

  return {
    formula: clean,
    molarMassGPerMol: Number(total.toFixed(4)),
    composition,
  };
}

// ─── 5. Bioinformatics, Climate Physics, BigInt Math, ML & PBFT Consensus ──────

const CODON_TABLE: Record<string, string> = {
  AUG: 'Met', UUU: 'Phe', UUC: 'Phe', UUA: 'Leu', UUG: 'Leu',
  UCU: 'Ser', UCC: 'Ser', UCA: 'Ser', UCG: 'Ser', UAU: 'Tyr', UAC: 'Tyr',
  UAA: 'STOP', UAG: 'STOP', UGU: 'Cys', UGC: 'Cys', UGA: 'STOP', UGG: 'Trp',
  CUU: 'Leu', CUC: 'Leu', CUA: 'Leu', CUG: 'Leu', CCU: 'Pro', CCC: 'Pro',
  CCA: 'Pro', CCG: 'Pro', CAU: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln',
  CGU: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg', AUU: 'Ile', AUC: 'Ile',
  AUA: 'Ile', ACU: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr', AAU: 'Asn',
  AAC: 'Asn', AAA: 'Lys', AAG: 'Lys', AGU: 'Ser', AGC: 'Ser', AGA: 'Arg',
  AGG: 'Arg', GUU: 'Val', GUC: 'Val', GUA: 'Val', GUG: 'Val', GCU: 'Ala',
  GCC: 'Ala', GCA: 'Ala', GCG: 'Ala', GAU: 'Asp', GAC: 'Asp', GAA: 'Glu',
  GAG: 'Glu', GGU: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly',
};

export function bioComplement(dna: string): string {
  const map: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C' };
  return dna
    .toUpperCase()
    .replace(/[^ATCG]/g, '')
    .split('')
    .map((b) => map[b] || b)
    .join('');
}

export function bioTranscribeRna(dna: string): string {
  return dna.toUpperCase().replace(/[^ATCG]/g, '').replace(/T/g, 'U');
}

export function bioTranslateProtein(rna: string): {
  rna: string;
  aminoAcids: string[];
  proteinChain: string;
  stopReached: boolean;
} {
  const clean = rna.toUpperCase().replace(/T/g, 'U').replace(/[^AUCG]/g, '');
  const aminoAcids: string[] = [];
  let stopReached = false;
  for (let i = 0; i + 2 < clean.length; i += 3) {
    const codon = clean.slice(i, i + 3);
    const aa = CODON_TABLE[codon] || 'Xaa';
    if (aa === 'STOP') {
      stopReached = true;
      break;
    }
    aminoAcids.push(aa);
  }
  return { rna: clean, aminoAcids, proteinChain: aminoAcids.join('-'), stopReached };
}

export function bioGcContent(seq: string): number {
  const clean = seq.toUpperCase().replace(/[^ATCGU]/g, '');
  if (!clean.length) return 0;
  let gc = 0;
  for (const ch of clean) if (ch === 'G' || ch === 'C') gc++;
  return Number(((gc / clean.length) * 100).toFixed(2));
}

export function solveClimateForcing(co2Ppm = 425, years = 100) {
  const baselineCo2 = 280; // Pre-industrial ppm
  const c = Math.max(100, co2Ppm);
  const yrs = Math.max(1, Math.min(1000, Math.trunc(years)));
  // IPCC Myhre et al. radiative forcing formula ΔF = 5.35 * ln(C / C0) W/m^2
  const forcingWm2 = 5.35 * Math.log(c / baselineCo2);
  // Climate sensitivity ~0.8 C / (W/m^2) modulated by ocean thermal inertia relaxation
  const eqTempDeltaC = forcingWm2 * 0.8;
  const responseFactor = 1 - Math.exp(-yrs / 65);
  const projectedTempDeltaC = eqTempDeltaC * responseFactor;
  const globalMeanTempC = 13.9 + projectedTempDeltaC;
  const seaLevelRiseCm = projectedTempDeltaC * 24.5;
  return {
    co2Ppm: c,
    years: yrs,
    radiativeForcingWm2: Number(forcingWm2.toFixed(4)),
    projectedTempDeltaC: Number(projectedTempDeltaC.toFixed(3)),
    globalMeanTempC: Number(globalMeanTempC.toFixed(2)),
    thermostericSeaLevelCm: Number(seaLevelRiseCm.toFixed(2)),
  };
}

export function mathGcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function mathFactorialBigInt(n: number): string {
  const k = Math.max(0, Math.min(200, Math.trunc(n)));
  let acc = 1n;
  for (let i = 2n; i <= BigInt(k); i++) acc *= i;
  return acc.toString();
}

export function mathFibBigInt(n: number): string {
  const k = Math.max(0, Math.min(500, Math.trunc(n)));
  if (k === 0) return '0';
  let a = 0n;
  let b = 1n;
  for (let i = 2; i <= k; i++) {
    const next = a + b;
    a = b;
    b = next;
  }
  return b.toString();
}

export function mathIsPrime(n: number): boolean {
  const v = Math.trunc(n);
  if (v < 2) return false;
  if (v === 2 || v === 3) return true;
  if (v % 2 === 0 || v % 3 === 0) return false;
  for (let i = 5; i * i <= v; i += 6) {
    if (v % i === 0 || v % (i + 2) === 0) return false;
  }
  return true;
}

export function mlKMeansFit(points: number[][], k = 2, maxIters = 20) {
  if (!points.length) return { centroids: [], assignments: [], iterations: 0 };
  const clusters = Math.max(1, Math.min(points.length, Math.trunc(k)));
  const dims = points[0].length;
  let centroids = points.slice(0, clusters).map((p) => p.slice());
  let assignments = new Array<number>(points.length).fill(0);

  for (let it = 0; it < maxIters; it++) {
    let changed = false;
    for (let i = 0; i < points.length; i++) {
      let bestC = 0;
      let bestDist = Infinity;
      for (let c = 0; c < clusters; c++) {
        let d = 0;
        for (let j = 0; j < dims; j++) {
          const diff = points[i][j] - centroids[c][j];
          d += diff * diff;
        }
        if (d < bestDist) {
          bestDist = d;
          bestC = c;
        }
      }
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }
    const sums: number[][] = Array.from({ length: clusters }, () => new Array<number>(dims).fill(0));
    const cnts = new Array<number>(clusters).fill(0);
    for (let i = 0; i < points.length; i++) {
      const c = assignments[i];
      cnts[c]++;
      for (let j = 0; j < dims; j++) sums[c][j] += points[i][j];
    }
    for (let c = 0; c < clusters; c++) {
      if (cnts[c] > 0) {
        centroids[c] = sums[c].map((s) => Number((s / cnts[c]).toFixed(4)));
      }
    }
    if (!changed) return { centroids, assignments, iterations: it + 1 };
  }
  return { centroids, assignments, iterations: maxIters };
}

export function mlLinearFitPredict(xs: number[], ys: number[], queryX: number) {
  const n = Math.min(xs.length, ys.length);
  if (n === 0) return { slope: 0, intercept: 0, prediction: 0 };
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    num += dx * (ys[i] - meanY);
    den += dx * dx;
  }
  const slope = den > 1e-12 ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const prediction = slope * queryX + intercept;
  return {
    slope: Number(slope.toFixed(6)),
    intercept: Number(intercept.toFixed(6)),
    prediction: Number(prediction.toFixed(6)),
  };
}

export function pbftConsensusRound(totalNodes = 7, faultyNodes = 2) {
  const n = Math.max(4, Math.trunc(totalNodes));
  const fMax = Math.floor((n - 1) / 3);
  const f = Math.max(0, Math.min(n, Math.trunc(faultyNodes)));
  const quorum = 2 * fMax + 1;
  const honestNodes = n - f;
  const committed = honestNodes >= quorum && f <= fMax;
  return {
    totalNodes: n,
    faultyNodes: f,
    maxByzantineFaultsTolerated: fMax,
    requiredQuorum: quorum,
    honestVotes: honestNodes,
    committed,
    phase: committed ? 'COMMITTED_3F_PLUS_1' : 'VIEW_CHANGE_REQUIRED',
  };
}

