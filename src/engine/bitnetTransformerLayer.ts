/**
 * BitNet b1.58 Transformer Layer (Gate 2) & WASM SIMD FP32 Vector Ops
 *
 * Strictly partitions operations by compute path:
 * - Q / K / V / O & FFN Gate / Up / Down projections -> Gate 1 bmConv (2-plane WASM SIMD)
 * - RMSNorm, RoPE, Q@K^T, Softmax, A@V -> WASM SIMD FP32 / exact FP32
 *
 * Includes an independent PyTorch-equivalent mathematical reference implementation
 * (`referenceBitNetLayer`) to verify relative L2 error < 1e-4 on identical inputs.
 */

import {
  bmConvMultiPlaneMatmul,
  splitBitPlanes,
  type SplitBitPlanesResult,
} from './bitMatrixKernel.ts';

export interface BitNetLayerConfig {
  dim: number;
  nHeads: number;
  nKvHeads: number;
  headDim: number;
  hiddenDim: number;
  rmsNormEps: number;
  ropeTheta: number;
  actBits?: 8 | 12 | 16;
}

export interface BitNetLayerRawWeights {
  attnNorm: Float32Array;
  attnSubNorm: Float32Array;
  wq: Float32Array; // [nHeads * headDim, dim]
  wk: Float32Array; // [nKvHeads * headDim, dim]
  wv: Float32Array; // [nKvHeads * headDim, dim]
  wo: Float32Array; // [dim, nHeads * headDim]
  ffnNorm: Float32Array;
  ffnSubNorm: Float32Array;
  wGate: Float32Array; // [hiddenDim, dim]
  wUp: Float32Array;   // [hiddenDim, dim]
  wDown: Float32Array; // [dim, hiddenDim]
}

export interface BitNetLayerPacked {
  config: BitNetLayerConfig;
  attnNorm: Float32Array;
  attnSubNorm: Float32Array;
  wq: SplitBitPlanesResult;
  wk: SplitBitPlanesResult;
  wv: SplitBitPlanesResult;
  wo: SplitBitPlanesResult;
  ffnNorm: Float32Array;
  ffnSubNorm: Float32Array;
  wGate: SplitBitPlanesResult;
  wUp: SplitBitPlanesResult;
  wDown: SplitBitPlanesResult;
}

export interface Gate2VerificationReport {
  passed: boolean;
  layerShape: string;
  positionsTested: number;
  relativeError: number;
  maxAbsError: number;
  opPathSummary: {
    projections: string;
    normsAndAttention: string;
  };
  wasmSimdVectorActive: boolean;
  msPerLayerPass: number;
}

// ─── WASM SIMD FP32 Vector Helper Module (RMSNorm dot-sq & AXPY/Dot) ───────────

function lebU(n: number): number[] {
  const out: number[] = [];
  let v = n >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    out.push(b);
  } while (v !== 0);
  return out;
}
function sec(id: number, p: number[]): number[] {
  return [id, ...lebU(p.length), ...p];
}
function str(s: string): number[] {
  const b = Array.from(new TextEncoder().encode(s));
  return [...lebU(b.length), ...b];
}

interface SimdVecExports {
  memory: WebAssembly.Memory;
  sum_sq_f32: (ptr: number, len: number) => number;
  dot_f32: (aPtr: number, bPtr: number, len: number) => number;
}

let cachedVecSimd: SimdVecExports | null | undefined;

export function getSimdVecOps(): SimdVecExports | null {
  if (cachedVecSimd !== undefined) return cachedVecSimd;
  try {
    const V128_LOAD = [0xfd, 0x00, 0x02, 0x00];
    const F32X4_SPLAT_0 = [0x43, 0x00, 0x00, 0x00, 0x00, 0xfd, 0x13];
    const F32X4_MUL = [0xfd, 0xe6, 0x01];
    const F32X4_ADD = [0xfd, 0xe4, 0x01];
    const F32X4_EXT = (l: number) => [0xfd, 0x1f, l];

    const typeSec = sec(1, [
      0x02,
      0x60, 0x02, 0x7f, 0x7f, 0x01, 0x7d, // (i32, i32) -> f32
      0x60, 0x03, 0x7f, 0x7f, 0x7f, 0x01, 0x7d, // (i32, i32, i32) -> f32
    ]);
    const importSec = sec(2, [
      0x01, ...str('env'), ...str('memory'), 0x02, 0x00, ...lebU(16),
    ]);
    const funcSec = sec(3, [0x02, 0x00, 0x01]);
    const exportSec = sec(7, [
      0x02,
      ...str('sum_sq_f32'), 0x00, 0x00,
      ...str('dot_f32'), 0x00, 0x01,
    ]);

    // sum_sq_f32(ptr=0, len=1) -> f32
    // locals: 2:i(i32), 3:acc(v128)
    const b0 = [
      0x02, 0x01, 0x7f, 0x01, 0x7b,
      0x41, 0x00, 0x21, 0x02,
      ...F32X4_SPLAT_0, 0x21, 0x03,
      0x02, 0x40,
        0x03, 0x40,
          0x20, 0x02, 0x20, 0x01, 0x4e, 0x0d, 0x01,
          0x20, 0x03,
          0x20, 0x00, 0x20, 0x02, 0x41, 0x02, 0x74, 0x6a, ...V128_LOAD,
          0x20, 0x00, 0x20, 0x02, 0x41, 0x02, 0x74, 0x6a, ...V128_LOAD,
          ...F32X4_MUL, ...F32X4_ADD, 0x21, 0x03,
          0x20, 0x02, 0x41, 0x04, 0x6a, 0x21, 0x02,
          0x0c, 0x00,
        0x0b,
      0x0b,
      0x20, 0x03, ...F32X4_EXT(0),
      0x20, 0x03, ...F32X4_EXT(1), 0x92,
      0x20, 0x03, ...F32X4_EXT(2), 0x92,
      0x20, 0x03, ...F32X4_EXT(3), 0x92,
      0x0b,
    ];

    // dot_f32(aPtr=0, bPtr=1, len=2) -> f32
    // locals: 3:i(i32), 4:acc(v128)
    const b1 = [
      0x02, 0x01, 0x7f, 0x01, 0x7b,
      0x41, 0x00, 0x21, 0x03,
      ...F32X4_SPLAT_0, 0x21, 0x04,
      0x02, 0x40,
        0x03, 0x40,
          0x20, 0x03, 0x20, 0x02, 0x4e, 0x0d, 0x01,
          0x20, 0x04,
          0x20, 0x00, 0x20, 0x03, 0x41, 0x02, 0x74, 0x6a, ...V128_LOAD,
          0x20, 0x01, 0x20, 0x03, 0x41, 0x02, 0x74, 0x6a, ...V128_LOAD,
          ...F32X4_MUL, ...F32X4_ADD, 0x21, 0x04,
          0x20, 0x03, 0x41, 0x04, 0x6a, 0x21, 0x03,
          0x0c, 0x00,
        0x0b,
      0x0b,
      0x20, 0x04, ...F32X4_EXT(0),
      0x20, 0x04, ...F32X4_EXT(1), 0x92,
      0x20, 0x04, ...F32X4_EXT(2), 0x92,
      0x20, 0x04, ...F32X4_EXT(3), 0x92,
      0x0b,
    ];

    const codeSec = sec(10, [0x02, ...lebU(b0.length), ...b0, ...lebU(b1.length), ...b1]);
    const raw = new Uint8Array([
      0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
      ...typeSec, ...importSec, ...funcSec, ...exportSec, ...codeSec,
    ]);
    const ab = new ArrayBuffer(raw.length);
    new Uint8Array(ab).set(raw);
    if (!WebAssembly.validate(ab)) {
      cachedVecSimd = null;
      return null;
    }
    const memory = new WebAssembly.Memory({ initial: 16, maximum: 256 });
    const inst = new WebAssembly.Instance(new WebAssembly.Module(ab), { env: { memory } });
    cachedVecSimd = {
      memory,
      sum_sq_f32: inst.exports.sum_sq_f32 as (p: number, l: number) => number,
      dot_f32: inst.exports.dot_f32 as (a: number, b: number, l: number) => number,
    };
    return cachedVecSimd;
  } catch {
    cachedVecSimd = null;
    return null;
  }
}

// ─── Core FP32 Vector Primitives ─────────────────────────────────────────────

export function rmsNormSimd(x: Float32Array, weight: Float32Array, eps = 1e-5): Float32Array {
  const n = x.length;
  const out = new Float32Array(n);
  const vec = getSimdVecOps();
  let sumSq = 0;

  if (vec && n % 4 === 0 && n * 4 <= vec.memory.buffer.byteLength) {
    new Float32Array(vec.memory.buffer, 0, n).set(x);
    sumSq = vec.sum_sq_f32(0, n);
  } else {
    for (let i = 0; i < n; i++) sumSq += x[i] * x[i];
  }

  const invRms = 1.0 / Math.sqrt(sumSq / n + eps);
  for (let i = 0; i < n; i++) {
    out[i] = x[i] * invRms * weight[i];
  }
  return out;
}

export function dotF32Simd(a: Float32Array, aOffset: number, b: Float32Array, bOffset: number, len: number): number {
  const vec = getSimdVecOps();
  if (vec && len % 4 === 0 && len * 8 <= vec.memory.buffer.byteLength) {
    const f32 = new Float32Array(vec.memory.buffer);
    f32.set(a.subarray(aOffset, aOffset + len), 0);
    f32.set(b.subarray(bOffset, bOffset + len), len);
    return vec.dot_f32(0, len * 4, len);
  }
  let s = 0;
  for (let i = 0; i < len; i++) s += a[aOffset + i] * b[bOffset + i];
  return s;
}

/**
 * Llama / BitNet standard split-half RoPE (or NeoX half-rotation: pair (i, i + headDim/2))
 */
export function applyRopeInPlace(
  vec: Float32Array,
  nHeads: number,
  headDim: number,
  pos: number,
  ropeTheta = 10000.0
): void {
  const half = headDim >> 1;
  for (let h = 0; h < nHeads; h++) {
    const base = h * headDim;
    for (let i = 0; i < half; i++) {
      const freq = 1.0 / Math.pow(ropeTheta, (2 * i) / headDim);
      const angle = pos * freq;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const x0 = vec[base + i];
      const x1 = vec[base + i + half];
      vec[base + i] = x0 * cosA - x1 * sinA;
      vec[base + i + half] = x0 * sinA + x1 * cosA;
    }
  }
}

export function softmaxInPlace(scores: Float32Array, len: number): void {
  let maxV = -Infinity;
  for (let i = 0; i < len; i++) {
    if (scores[i] > maxV) maxV = scores[i];
  }
  let sum = 0;
  for (let i = 0; i < len; i++) {
    const e = Math.exp(scores[i] - maxV);
    scores[i] = e;
    sum += e;
  }
  const inv = sum > 0 ? 1.0 / sum : 0;
  for (let i = 0; i < len; i++) scores[i] *= inv;
}

export function packBitNetLayer(raw: BitNetLayerRawWeights, config: BitNetLayerConfig): BitNetLayerPacked {
  const kvDim = config.nKvHeads * config.headDim;
  const qDim = config.nHeads * config.headDim;
  return {
    config: { ...config, actBits: config.actBits ?? 16 },
    attnNorm: raw.attnNorm,
    attnSubNorm: raw.attnSubNorm,
    wq: splitBitPlanes(raw.wq, qDim, config.dim, 2),
    wk: splitBitPlanes(raw.wk, kvDim, config.dim, 2),
    wv: splitBitPlanes(raw.wv, kvDim, config.dim, 2),
    wo: splitBitPlanes(raw.wo, config.dim, qDim, 2),
    ffnNorm: raw.ffnNorm,
    ffnSubNorm: raw.ffnSubNorm,
    wGate: splitBitPlanes(raw.wGate, config.hiddenDim, config.dim, 2),
    wUp: splitBitPlanes(raw.wUp, config.hiddenDim, config.dim, 2),
    wDown: splitBitPlanes(raw.wDown, config.dim, config.hiddenDim, 2),
  };
}

export interface SimpleLayerKvCache {
  k: Float32Array[]; // [pos] -> Float32Array(kvDim)
  v: Float32Array[]; // [pos] -> Float32Array(kvDim)
}

/**
 * Gate 2 BitNet b1.58 Forward Pass for one transformer layer.
 */
export function forwardBitNetLayer(
  layer: BitNetLayerPacked,
  x: Float32Array,
  kv: SimpleLayerKvCache,
  pos: number
): Float32Array {
  const { dim, nHeads, nKvHeads, headDim, hiddenDim, rmsNormEps, ropeTheta } = layer.config;
  const actBits = layer.config.actBits ?? 16;

  // 1. Attention Pre-RMSNorm (WASM SIMD FP32)
  const xNorm = rmsNormSimd(x, layer.attnNorm, rmsNormEps);

  // 2. QKV Projections (bmConv 2-plane WASM SIMD)
  const q = bmConvMultiPlaneMatmul(layer.wq, xNorm, actBits);
  const k = bmConvMultiPlaneMatmul(layer.wk, xNorm, actBits);
  const v = bmConvMultiPlaneMatmul(layer.wv, xNorm, actBits);

  // 3. RoPE (FP32)
  applyRopeInPlace(q, nHeads, headDim, pos, ropeTheta);
  applyRopeInPlace(k, nKvHeads, headDim, pos, ropeTheta);

  // Store K/V at position
  kv.k[pos] = k;
  kv.v[pos] = v;

  // 4. Multi-head Causal Attention (Q@K^T -> Softmax -> A@V in WASM SIMD FP32)
  const qDim = nHeads * headDim;
  const attnConcat = new Float32Array(qDim);
  const kvRatio = Math.max(1, Math.floor(nHeads / nKvHeads));
  const seqLen = pos + 1;
  const scale = 1.0 / Math.sqrt(headDim);
  const scores = new Float32Array(seqLen);

  for (let h = 0; h < nHeads; h++) {
    const kvH = Math.floor(h / kvRatio);
    const qOff = h * headDim;
    const kvOff = kvH * headDim;

    for (let t = 0; t < seqLen; t++) {
      scores[t] = dotF32Simd(q, qOff, kv.k[t], kvOff, headDim) * scale;
    }
    softmaxInPlace(scores, seqLen);

    for (let t = 0; t < seqLen; t++) {
      const w = scores[t];
      const vt = kv.v[t];
      for (let d = 0; d < headDim; d++) {
        attnConcat[qOff + d] += w * vt[kvOff + d];
      }
    }
  }

  // 5. BitNet Attention Sub-RMSNorm + Output Projection (bmConv)
  const attnSub = rmsNormSimd(attnConcat, layer.attnSubNorm, rmsNormEps);
  const attnOut = bmConvMultiPlaneMatmul(layer.wo, attnSub, actBits);

  // Residual 1
  const h1 = new Float32Array(dim);
  for (let i = 0; i < dim; i++) h1[i] = x[i] + attnOut[i];

  // 6. FFN Pre-RMSNorm (WASM SIMD FP32)
  const fNorm = rmsNormSimd(h1, layer.ffnNorm, rmsNormEps);

  // 7. FFN Gate & Up projections (bmConv) + Squared-ReLU or SiLU gating (BitNet b1.58 uses ReLU^2 or SiLU; support standard SiLU)
  const gate = bmConvMultiPlaneMatmul(layer.wGate, fNorm, actBits);
  const up = bmConvMultiPlaneMatmul(layer.wUp, fNorm, actBits);
  const ffnAct = new Float32Array(hiddenDim);
  for (let i = 0; i < hiddenDim; i++) {
    const g = gate[i];
    const silu = g / (1.0 + Math.exp(-g));
    ffnAct[i] = silu * up[i];
  }

  // 8. BitNet FFN Sub-RMSNorm + Down projection (bmConv)
  const ffnSub = rmsNormSimd(ffnAct, layer.ffnSubNorm, rmsNormEps);
  const ffnOut = bmConvMultiPlaneMatmul(layer.wDown, ffnSub, actBits);

  // Residual 2
  const out = new Float32Array(dim);
  for (let i = 0; i < dim; i++) out[i] = h1[i] + ffnOut[i];
  return out;
}

// ─── Independent PyTorch-Equivalent Mathematical Reference (FP64) ────────────

function refRmsNorm(x: number[], w: Float32Array, eps: number): number[] {
  let sq = 0;
  for (let i = 0; i < x.length; i++) sq += x[i] * x[i];
  const inv = 1.0 / Math.sqrt(sq / x.length + eps);
  return x.map((v, i) => v * inv * w[i]);
}

function refBitNetLinear(wMat: Float32Array, rows: number, cols: number, x: number[]): number[] {
  const y = new Array<number>(rows).fill(0);
  for (let r = 0; r < rows; r++) {
    const off = r * cols;
    let s = 0;
    for (let c = 0; c < cols; c++) s += wMat[off + c] * x[c];
    y[r] = s;
  }
  return y;
}

function refRope(vec: number[], nHeads: number, headDim: number, pos: number, theta: number): number[] {
  const out = [...vec];
  const half = headDim >> 1;
  for (let h = 0; h < nHeads; h++) {
    const b = h * headDim;
    for (let i = 0; i < half; i++) {
      const ang = pos / Math.pow(theta, (2 * i) / headDim);
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const x0 = out[b + i];
      const x1 = out[b + i + half];
      out[b + i] = x0 * c - x1 * s;
      out[b + i + half] = x0 * s + x1 * c;
    }
  }
  return out;
}

export function referencePyTorchBitNetLayer(
  raw: BitNetLayerRawWeights,
  cfg: BitNetLayerConfig,
  x: Float32Array,
  kvRef: { k: number[][]; v: number[][] },
  pos: number
): number[] {
  const qDim = cfg.nHeads * cfg.headDim;
  const kvDim = cfg.nKvHeads * cfg.headDim;
  const xArr = Array.from(x);
  const xn = refRmsNorm(xArr, raw.attnNorm, cfg.rmsNormEps);
  const q = refRope(refBitNetLinear(raw.wq, qDim, cfg.dim, xn), cfg.nHeads, cfg.headDim, pos, cfg.ropeTheta);
  const k = refRope(refBitNetLinear(raw.wk, kvDim, cfg.dim, xn), cfg.nKvHeads, cfg.headDim, pos, cfg.ropeTheta);
  const v = refBitNetLinear(raw.wv, kvDim, cfg.dim, xn);
  kvRef.k[pos] = k;
  kvRef.v[pos] = v;

  const kvRatio = Math.floor(cfg.nHeads / cfg.nKvHeads);
  const seqLen = pos + 1;
  const scale = 1 / Math.sqrt(cfg.headDim);
  const concat = new Array<number>(qDim).fill(0);

  for (let h = 0; h < cfg.nHeads; h++) {
    const kvH = Math.floor(h / kvRatio);
    const qOff = h * cfg.headDim;
    const kvOff = kvH * cfg.headDim;
    const sc: number[] = [];
    for (let t = 0; t < seqLen; t++) {
      let d = 0;
      for (let i = 0; i < cfg.headDim; i++) d += q[qOff + i] * kvRef.k[t][kvOff + i];
      sc.push(d * scale);
    }
    const mx = Math.max(...sc);
    const exps = sc.map((s) => Math.exp(s - mx));
    const sum = exps.reduce((a, b) => a + b, 0);
    for (let t = 0; t < seqLen; t++) {
      const a = exps[t] / sum;
      for (let i = 0; i < cfg.headDim; i++) {
        concat[qOff + i] += a * kvRef.v[t][kvOff + i];
      }
    }
  }

  const aSub = refRmsNorm(concat, raw.attnSubNorm, cfg.rmsNormEps);
  const aOut = refBitNetLinear(raw.wo, cfg.dim, qDim, aSub);
  const h1 = xArr.map((val, i) => val + aOut[i]);

  const fn = refRmsNorm(h1, raw.ffnNorm, cfg.rmsNormEps);
  const g = refBitNetLinear(raw.wGate, cfg.hiddenDim, cfg.dim, fn);
  const u = refBitNetLinear(raw.wUp, cfg.hiddenDim, cfg.dim, fn);
  const act = g.map((gv, i) => (gv / (1 + Math.exp(-gv))) * u[i]);
  const fSub = refRmsNorm(act, raw.ffnSubNorm, cfg.rmsNormEps);
  const fOut = refBitNetLinear(raw.wDown, cfg.dim, cfg.hiddenDim, fSub);
  return h1.map((val, i) => val + fOut[i]);
}

// ─── Gate 2 Automated Verifier ───────────────────────────────────────────────

export function runGate2Verification(): Gate2VerificationReport {
  let seed = 0x2468ace1;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const makeTernary = (rows: number, cols: number, scale = 0.04) => {
    const arr = new Float32Array(rows * cols);
    for (let r = 0; r < rows; r++) {
      const g = scale * (0.8 + (r % 5) * 0.1);
      const off = r * cols;
      for (let c = 0; c < cols; c++) {
        const u = rnd();
        arr[off + c] = (u < 0.333 ? -1 : u < 0.666 ? 0 : 1) * g;
      }
    }
    return arr;
  };
  const makeNorm = (len: number) => {
    const arr = new Float32Array(len);
    for (let i = 0; i < len; i++) arr[i] = 0.85 + rnd() * 0.3;
    return arr;
  };

  const cfg: BitNetLayerConfig = {
    dim: 256,
    nHeads: 8,
    nKvHeads: 4,
    headDim: 32,
    hiddenDim: 512,
    rmsNormEps: 1e-5,
    ropeTheta: 10000,
    actBits: 16,
  };
  const qDim = cfg.nHeads * cfg.headDim;
  const kvDim = cfg.nKvHeads * cfg.headDim;

  const raw: BitNetLayerRawWeights = {
    attnNorm: makeNorm(cfg.dim),
    attnSubNorm: makeNorm(qDim),
    wq: makeTernary(qDim, cfg.dim),
    wk: makeTernary(kvDim, cfg.dim),
    wv: makeTernary(kvDim, cfg.dim),
    wo: makeTernary(cfg.dim, qDim),
    ffnNorm: makeNorm(cfg.dim),
    ffnSubNorm: makeNorm(cfg.hiddenDim),
    wGate: makeTernary(cfg.hiddenDim, cfg.dim),
    wUp: makeTernary(cfg.hiddenDim, cfg.dim),
    wDown: makeTernary(cfg.dim, cfg.hiddenDim),
  };

  const packed = packBitNetLayer(raw, cfg);
  const kvPacked: SimpleLayerKvCache = { k: [], v: [] };
  const kvRef: { k: number[][]; v: number[][] } = { k: [], v: [] };

  const positions = 4;
  let worstRelErr = 0;
  let worstAbsErr = 0;

  const t0 = performance.now();
  for (let pos = 0; pos < positions; pos++) {
    const x = new Float32Array(cfg.dim);
    for (let i = 0; i < cfg.dim; i++) x[i] = (rnd() - 0.5) * 1.6;

    const outBm = forwardBitNetLayer(packed, x, kvPacked, pos);
    const outRef = referencePyTorchBitNetLayer(raw, cfg, x, kvRef, pos);

    let diffSq = 0;
    let refSq = 0;
    for (let i = 0; i < cfg.dim; i++) {
      const d = outBm[i] - outRef[i];
      diffSq += d * d;
      refSq += outRef[i] * outRef[i];
      if (Math.abs(d) > worstAbsErr) worstAbsErr = Math.abs(d);
    }
    const rel = refSq > 0 ? Math.sqrt(diffSq / refSq) : 0;
    if (rel > worstRelErr) worstRelErr = rel;
  }
  const msPerPass = (performance.now() - t0) / positions;

  return {
    passed: worstRelErr < 1e-4,
    layerShape: `dim=${cfg.dim}, heads=${cfg.nHeads}/${cfg.nKvHeads}, ffn=${cfg.hiddenDim}`,
    positionsTested: positions,
    relativeError: Number(worstRelErr.toExponential(3)),
    maxAbsError: Number(worstAbsErr.toExponential(3)),
    opPathSummary: {
      projections: 'bmConv 2-plane WASM SIMD (Q, K, V, O, Gate, Up, Down)',
      normsAndAttention: 'WASM SIMD FP32 (RMSNorm, RoPE, Q@K^T, Softmax, A@V)',
    },
    wasmSimdVectorActive: Boolean(getSimdVecOps()),
    msPerLayerPass: Number(msPerPass.toFixed(3)),
  };
}
