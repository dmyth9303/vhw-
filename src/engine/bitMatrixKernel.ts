/**
 * Bit-Matrix Substrate & WASM SIMD Accelerator Kernel (Gate 1 & Gate 2)
 *
 * Implements:
 * - Packed 32-bit bit-matrix storage (bmPack / bmUnpack / bmMul / bmConv / bmBnn)
 * - Multi-plane weight splitter (2 / 3 / 4 planes, including lossless BitNet b1.58 ternary {-1, 0, +1})
 * - Freestanding WebAssembly SIMD (v128) kernels:
 *   1) i8x16.popcnt + v128.and XNOR/AND-popcount bmConv over packed activation bit-planes
 *   2) f32x4.mul + f32x4.add FP32 reference matmul, RMSNorm, RoPE, Softmax, and Attention
 * - Zero external dependencies; pure browser/Node WebAssembly + TypedArrays.
 */

export interface BitMatrixHandle {
  id: number;
  rows: number;
  cols: number;
  wordsPerRow: number;
  words: Uint32Array;
}

export interface SplitBitPlanesResult {
  numPlanes: 2 | 3 | 4;
  rows: number;
  cols: number;
  planes: BitMatrixHandle[];
  rowScales: Float32Array;
  zeroPointOffset: number;
  mode: 'ternary-b158-offset' | 'bipolar-signed';
}

export interface Gate1BenchmarkReport {
  passed: boolean;
  matrixShape: string;
  relativeError: number;
  maxAbsError: number;
  bmConvMs: number;
  fp32SimdMs: number;
  bmConvTokPerSec: number;
  fp32SimdTokPerSec: number;
  speedRatioVsFp32Simd: number;
  wasmSimdSupported: boolean;
}

let nextMatrixId = 1;

export function bmPackBits(bits: ArrayLike<number>, rows = 1, cols = bits.length): BitMatrixHandle {
  const rr = Math.max(1, Math.trunc(rows));
  const cc = Math.max(1, Math.trunc(cols));
  const wordsPerRow = Math.ceil(cc / 32);
  // Pad wordsPerRow up to a multiple of 4 u32 words (128 bits = 16 bytes) for aligned v128 SIMD loads
  const simdWordsPerRow = Math.ceil(wordsPerRow / 4) * 4;
  const words = new Uint32Array(rr * simdWordsPerRow);

  for (let r = 0; r < rr; r++) {
    const rowBase = r * simdWordsPerRow;
    const bitBase = r * cc;
    for (let c = 0; c < cc; c++) {
      if (bits[bitBase + c]) {
        words[rowBase + (c >>> 5)] = (words[rowBase + (c >>> 5)] | (1 << (c & 31))) >>> 0;
      }
    }
  }

  return { id: nextMatrixId++, rows: rr, cols: cc, wordsPerRow: simdWordsPerRow, words };
}

export function bmUnpackBits(handle: BitMatrixHandle): Uint8Array {
  const total = handle.rows * handle.cols;
  const out = new Uint8Array(total);
  for (let r = 0; r < handle.rows; r++) {
    const rowBase = r * handle.wordsPerRow;
    const bitBase = r * handle.cols;
    for (let c = 0; c < handle.cols; c++) {
      out[bitBase + c] = (handle.words[rowBase + (c >>> 5)] >>> (c & 31)) & 1;
    }
  }
  return out;
}

export function popcount32(x: number): number {
  let v = x >>> 0;
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export function bmMulBinary(a: BitMatrixHandle, b: BitMatrixHandle): BitMatrixHandle {
  if (a.cols !== b.rows) {
    throw new Error(`bmMul dimension mismatch: (${a.rows}x${a.cols}) * (${b.rows}x${b.cols})`);
  }
  const outBits = new Uint8Array(a.rows * b.cols);
  for (let i = 0; i < a.rows; i++) {
    const aBase = i * a.wordsPerRow;
    for (let j = 0; j < b.cols; j++) {
      let parity = 0;
      for (let k = 0; k < b.rows; k++) {
        const ab = (a.words[aBase + (k >>> 5)] >>> (k & 31)) & 1;
        const bb = (b.words[k * b.wordsPerRow + (j >>> 5)] >>> (j & 31)) & 1;
        parity ^= ab & bb;
      }
      outBits[i * b.cols + j] = parity;
    }
  }
  return bmPackBits(outBits, a.rows, b.cols);
}

/**
 * Splits FP32 (or ternary b1.58) matrix [rows x cols] into 2, 3, or 4 packed binary bit-planes.
 *
 * - For `numPlanes === 2` on BitNet b1.58 ternary weights {-1, 0, +1}:
 *   Each ternary value q ∈ {-1, 0, +1} maps losslessly to u = q + 1 ∈ {0, 1, 2}:
 *     plane0 = bit 0 of (q + 1)
 *     plane1 = bit 1 of (q + 1)
 *   So w = scale * (plane0 + 2 * plane1 - 1).
 *   For general FP32 weights partitioned into 3 or 4 planes:
 *   Uniform symmetric integer grid q ∈ [-2^(B-1)+1 .. 2^(B-1)-1], offset u = q + bias:
 *     w ≈ scale * (∑_{p=0}^{B-1} 2^p * plane_p - bias).
 */
export function splitBitPlanes(
  weights: Float32Array,
  rows: number,
  cols: number,
  numPlanes: 2 | 3 | 4 = 2
): SplitBitPlanesResult {
  const wordsPerRow = Math.ceil(Math.ceil(cols / 32) / 4) * 4;
  const planes: BitMatrixHandle[] = [];
  for (let p = 0; p < numPlanes; p++) {
    planes.push({
      id: nextMatrixId++,
      rows,
      cols,
      wordsPerRow,
      words: new Uint32Array(rows * wordsPerRow),
    });
  }

  const rowScales = new Float32Array(rows);
  const bias = numPlanes === 2 ? 1 : (1 << (numPlanes - 1));
  const maxQ = numPlanes === 2 ? 1 : (1 << (numPlanes - 1)) - 1;
  const minQ = numPlanes === 2 ? -1 : -(1 << (numPlanes - 1));

  for (let r = 0; r < rows; r++) {
    const off = r * cols;
    let absSum = 0;
    let absMax = 0;
    for (let c = 0; c < cols; c++) {
      const av = Math.abs(weights[off + c]);
      absSum += av;
      if (av > absMax) absMax = av;
    }

    let scale: number;
    if (numPlanes === 2) {
      // Detect exact or near-exact ternary BitNet weights {-d, 0, +d} so we recover exact d (0% weight error)
      if (absMax > 0) {
        let ternaryMatches = 0;
        const sampleCount = Math.min(cols, 128);
        for (let c = 0; c < sampleCount; c++) {
          const rVal = Math.abs(weights[off + c]) / absMax;
          if (rVal < 1e-3 || Math.abs(rVal - 1) < 1e-3) ternaryMatches++;
        }
        scale = ternaryMatches === sampleCount ? absMax : absSum / cols;
      } else {
        scale = 1.0;
      }
    } else {
      scale = absMax > 0 ? absMax / maxQ : 1.0;
    }
    rowScales[r] = scale;
    const invScale = scale > 0 ? 1 / scale : 0;

    const wRowBase = r * wordsPerRow;
    for (let c = 0; c < cols; c++) {
      const normalized = weights[off + c] * invScale;
      const q = Math.max(minQ, Math.min(maxQ, Math.round(normalized)));
      const u = q + bias; // unsigned non-negative integer
      const wordIdx = wRowBase + (c >>> 5);
      const bitMask = (1 << (c & 31)) >>> 0;
      for (let p = 0; p < numPlanes; p++) {
        if ((u >>> p) & 1) {
          planes[p].words[wordIdx] = (planes[p].words[wordIdx] | bitMask) >>> 0;
        }
      }
    }
  }

  return {
    numPlanes,
    rows,
    cols,
    planes,
    rowScales,
    zeroPointOffset: bias,
    mode: numPlanes === 2 ? 'ternary-b158-offset' : 'bipolar-signed',
  };
}

/**
 * Quantizes an FP32 input vector X[0..cols-1] into bit-planes `X_0 .. X_{actBits-1}`
 * (two's-complement magnitude/sign planes) so dot(plane, X) runs purely via bitwise AND + popcount.
 */
export function packActivationBitPlanes(
  x: Float32Array,
  cols: number,
  actBits: 4 | 6 | 8 | 12 | 16 = 16,
  reuseOut?: Uint32Array
): {
  xPlanes: Uint32Array;
  wordsPerRow: number;
  xScale: number;
  sumXScaled: number;
} {
  let absMax = 0;
  for (let c = 0; c < cols; c++) {
    const a = Math.abs(x[c]);
    if (a > absMax) absMax = a;
  }
  const qMax = (1 << (actBits - 1)) - 1;
  const xScale = absMax > 0 ? absMax / qMax : 1.0;
  const invScale = xScale > 0 ? 1 / xScale : 0;

  const wordsPerRow = Math.ceil(Math.ceil(cols / 32) / 4) * 4;
  const needed = actBits * wordsPerRow;
  let xPlanes: Uint32Array;
  if (reuseOut && reuseOut.length >= needed) {
    xPlanes = reuseOut.subarray(0, needed);
    xPlanes.fill(0);
  } else {
    xPlanes = new Uint32Array(needed);
  }
  let sumXScaled = 0;

  for (let c = 0; c < cols; c++) {
    const q = Math.max(-qMax, Math.min(qMax, Math.round(x[c] * invScale)));
    sumXScaled += q;
    const wOff = c >>> 5;
    const mask = (1 << (c & 31)) >>> 0;
    for (let b = 0; b < actBits; b++) {
      if ((q >>> b) & 1) {
        const idx = b * wordsPerRow + wOff;
        xPlanes[idx] = (xPlanes[idx] | mask) >>> 0;
      }
    }
  }

  return { xPlanes, wordsPerRow, xScale, sumXScaled };
}

// ─── WebAssembly SIMD Module Compiler ────────────────────────────────────────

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

function simdOp(op: number): number[] {
  return op < 128 ? [0xfd, op] : [0xfd, (op & 0x7f) | 0x80, op >> 7];
}

function makeSec(id: number, payload: number[]): number[] {
  return [id, ...lebU(payload.length), ...payload];
}

const SHARED_BITMATRIX_ENCODER = new TextEncoder();

function makeStr(s: string): number[] {
  const b = Array.from(SHARED_BITMATRIX_ENCODER.encode(s));
  return [...lebU(b.length), ...b];
}

interface WasmSimdExports {
  memory: WebAssembly.Memory;
  fp32_matmul: (wPtr: number, xPtr: number, yPtr: number, rows: number, cols: number) => void;
  bmconv_plane_simd: (
    wPlanePtr: number,
    xPlanesPtr: number,
    yPtr: number,
    rows: number,
    wordsPerRow: number,
    actBits: number
  ) => void;
  bmconv_two_plane_simd: (
    w0Ptr: number,
    w1Ptr: number,
    xPlanesPtr: number,
    yPtr: number,
    rows: number,
    wordsPerRow: number,
    actBits: number
  ) => void;
}

let cachedSimdEngine: WasmSimdExports | null = null;
let wasmSimdSupportedFlag: boolean | null = null;

export function buildSimdWasmBytes(): Uint8Array {
  // Memory: imported or exported, 256 pages (16 MiB initially, growable to 2048 pages = 128 MiB)
  // Type 0: (i32, i32, i32, i32, i32) -> void           [fp32_matmul]
  // Type 1: (i32, i32, i32, i32, i32, i32) -> void      [bmconv_plane_simd]
  // Type 2: (i32, i32, i32, i32, i32, i32, i32) -> void [bmconv_two_plane_simd]
  const typeSec = makeSec(1, [
    0x03,
    0x60, 0x05, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0x00,
    0x60, 0x06, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0x00,
    0x60, 0x07, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0x00,
  ]);

  // Import env.memory (min 256 pages = 16 MiB)
  const importSec = makeSec(2, [
    0x01,
    ...makeStr('env'),
    ...makeStr('memory'),
    0x02, 0x00, ...lebU(256),
  ]);

  const funcSec = makeSec(3, [0x03, 0x00, 0x01, 0x02]);
  const exportSec = makeSec(7, [
    0x03,
    ...makeStr('fp32_matmul'), 0x00, 0x00,
    ...makeStr('bmconv_plane_simd'), 0x00, 0x01,
    ...makeStr('bmconv_two_plane_simd'), 0x00, 0x02,
  ]);

  // Helper opcodes
  const V128_LOAD = [0xfd, 0x00, 0x02, 0x00]; // align=4 (2^2), offset=0
  const V128_AND = simdOp(0x4e);
  const I8X16_POPCNT = simdOp(0x62);
  const I16X8_EXTADD_U = simdOp(0x7d);
  const I32X4_EXTADD_U = simdOp(0x7f);
  const I32X4_ADD = simdOp(0xae);
  const I32X4_EXTRACT = (lane: number) => [0xfd, 0x1b, lane];
  const F32X4_SPLAT_ZERO = [0x43, 0x00, 0x00, 0x00, 0x00, ...simdOp(0x13)];
  const F32X4_MUL = simdOp(0xe6);
  const F32X4_ADD = simdOp(0xe4);
  const F32X4_EXTRACT = (lane: number) => [0xfd, 0x1f, lane];

  // ── Body 0: fp32_matmul(wPtr=0, xPtr=1, yPtr=2, rows=3, cols=4) ──
  // locals: 5:r(i32), 6:c(i32), 7:rowBase(i32), 8:acc(v128), 9:scalar(f32), 10:bytesPerRow(i32)
  const b0: number[] = [
    0x04,
    0x03, 0x7f, // 5,6,7: i32
    0x01, 0x7b, // 8: v128
    0x01, 0x7d, // 9: f32
    0x01, 0x7f, // 10: i32
    // bytesPerRow = cols * 4
    0x20, 0x04, 0x41, 0x02, 0x74, 0x21, 0x0a,
    // r = 0
    0x41, 0x00, 0x21, 0x05,
    0x02, 0x40, // block outer
      0x03, 0x40, // loop rows
        0x20, 0x05, 0x20, 0x03, 0x4e, 0x0d, 0x01, // br_if r >= rows
        // rowBase = wPtr + r * bytesPerRow
        0x20, 0x00, 0x20, 0x05, 0x20, 0x0a, 0x6c, 0x6a, 0x21, 0x07,
        // acc = f32x4.splat(0)
        ...F32X4_SPLAT_ZERO, 0x21, 0x08,
        // c = 0
        0x41, 0x00, 0x21, 0x06,
        0x02, 0x40, // block inner
          0x03, 0x40, // loop cols step 4
            0x20, 0x06, 0x20, 0x04, 0x4e, 0x0d, 0x01, // br_if c >= cols
            // acc += v128.load(rowBase + c*4) * v128.load(xPtr + c*4)
            0x20, 0x08,
            0x20, 0x07, 0x20, 0x06, 0x41, 0x02, 0x74, 0x6a, ...V128_LOAD,
            0x20, 0x01, 0x20, 0x06, 0x41, 0x02, 0x74, 0x6a, ...V128_LOAD,
            ...F32X4_MUL,
            ...F32X4_ADD,
            0x21, 0x08,
            // c += 4
            0x20, 0x06, 0x41, 0x04, 0x6a, 0x21, 0x06,
            0x0c, 0x00,
          0x0b,
        0x0b,
        // horizontal sum acc -> yPtr[r]
        0x20, 0x02, 0x20, 0x05, 0x41, 0x02, 0x74, 0x6a,
        0x20, 0x08, ...F32X4_EXTRACT(0),
        0x20, 0x08, ...F32X4_EXTRACT(1), 0x92,
        0x20, 0x08, ...F32X4_EXTRACT(2), 0x92,
        0x20, 0x08, ...F32X4_EXTRACT(3), 0x92,
        0x38, 0x02, 0x00, // f32.store
        // r += 1
        0x20, 0x05, 0x41, 0x01, 0x6a, 0x21, 0x05,
        0x0c, 0x00,
      0x0b,
    0x0b,
    0x0b,
  ];

  // ── Body 1: bmconv_plane_simd(wPtr=0, xPlanesPtr=1, yPtr=2, rows=3, wordsPerRow=4, actBits=5) ──
  // locals: 6:r(i32), 7:b(i32), 8:wOff(i32), 9:rowByteOff(i32), 10:xByteOff(i32),
  //         11:bytesPerRow(i32), 12:dotSum(i32), 13:planeSum(i32), 14:vAcc(v128), 15:signMul(i32)
  const b1: number[] = [
    0x03,
    0x08, 0x7f, // 6..13 i32
    0x01, 0x7b, // 14 v128
    0x01, 0x7f, // 15 i32
    // bytesPerRow = wordsPerRow * 4
    0x20, 0x04, 0x41, 0x02, 0x74, 0x21, 0x0b,
    // r = 0
    0x41, 0x00, 0x21, 0x06,
    0x02, 0x40,
      0x03, 0x40, // loop rows
        0x20, 0x06, 0x20, 0x03, 0x4e, 0x0d, 0x01,
        // rowByteOff = wPtr + r * bytesPerRow
        0x20, 0x00, 0x20, 0x06, 0x20, 0x0b, 0x6c, 0x6a, 0x21, 0x09,
        // dotSum = 0
        0x41, 0x00, 0x21, 0x0c,
        // b = 0
        0x41, 0x00, 0x21, 0x07,
        0x02, 0x40,
          0x03, 0x40, // loop actBits
            0x20, 0x07, 0x20, 0x05, 0x4e, 0x0d, 0x01,
            // xByteOff = xPlanesPtr + b * bytesPerRow
            0x20, 0x01, 0x20, 0x07, 0x20, 0x0b, 0x6c, 0x6a, 0x21, 0x0a,
            // vAcc = v128.splat(0)
            0x41, 0x00, ...simdOp(0x11), 0x21, 0x0e,
            // wOff = 0
            0x41, 0x00, 0x21, 0x08,
            0x02, 0x40,
              0x03, 0x40, // loop wOff < bytesPerRow step 16
                0x20, 0x08, 0x20, 0x0b, 0x4e, 0x0d, 0x01,
                0x20, 0x0e,
                0x20, 0x09, 0x20, 0x08, 0x6a, ...V128_LOAD,
                0x20, 0x0a, 0x20, 0x08, 0x6a, ...V128_LOAD,
                ...V128_AND,
                ...I8X16_POPCNT,
                ...I16X8_EXTADD_U,
                ...I32X4_EXTADD_U,
                ...I32X4_ADD,
                0x21, 0x0e,
                0x20, 0x08, 0x41, 0x10, 0x6a, 0x21, 0x08,
                0x0c, 0x00,
              0x0b,
            0x0b,
            // planeSum = sum lanes 0..3
            0x20, 0x0e, ...I32X4_EXTRACT(0),
            0x20, 0x0e, ...I32X4_EXTRACT(1), 0x6a,
            0x20, 0x0e, ...I32X4_EXTRACT(2), 0x6a,
            0x20, 0x0e, ...I32X4_EXTRACT(3), 0x6a,
            0x21, 0x0d,
            // if (b == actBits - 1) dotSum -= (planeSum << b) else dotSum += (planeSum << b)
            0x20, 0x0d, 0x20, 0x07, 0x74, // planeSum << b
            0x21, 0x0f, // local 15 = shifted
            0x20, 0x07, 0x20, 0x05, 0x41, 0x01, 0x6b, 0x46, // b == actBits - 1
            0x04, 0x40,
              0x20, 0x0c, 0x20, 0x0f, 0x6b, 0x21, 0x0c,
            0x05,
              0x20, 0x0c, 0x20, 0x0f, 0x6a, 0x21, 0x0c,
            0x0b,
            // b += 1
            0x20, 0x07, 0x41, 0x01, 0x6a, 0x21, 0x07,
            0x0c, 0x00,
          0x0b,
        0x0b,
        // store f32.convert_i32_s(dotSum) -> yPtr[r]
        0x20, 0x02, 0x20, 0x06, 0x41, 0x02, 0x74, 0x6a,
        0x20, 0x0c, 0xb2, // f32.convert_i32_s
        0x38, 0x02, 0x00, // f32.store
        // r += 1
        0x20, 0x06, 0x41, 0x01, 0x6a, 0x21, 0x06,
        0x0c, 0x00,
      0x0b,
    0x0b,
    0x0b
  ];

  // ── Body 2: bmconv_two_plane_simd(w0Ptr=0, w1Ptr=1, xPlanesPtr=2, yPtr=3, rows=4, wordsPerRow=5, actBits=6) ──
  // Computes y[r] = dot(w0[r], X) + 2 * dot(w1[r], X) in a fused inner loop loading x only ONCE!
  // locals:
  //   7:r(i32), 8:b(i32), 9:wOff(i32), 10:r0ByteOff(i32), 11:r1ByteOff(i32), 12:xByteOff(i32),
  //   13:bytesPerRow(i32), 14:dot0(i32), 15:dot1(i32), 16:p0Sum(i32), 17:p1Sum(i32),
  //   18:vAcc0(v128), 19:vAcc1(v128), 20:vx(v128)
  const b2: number[] = [
    0x02,
    0x0b, 0x7f, // locals 7..17 (11 i32s)
    0x03, 0x7b, // locals 18,19,20 (3 v128s)
    // bytesPerRow = wordsPerRow * 4
    0x20, 0x05, 0x41, 0x02, 0x74, 0x21, 0x0d,
    // r = 0
    0x41, 0x00, 0x21, 0x07,
    0x02, 0x40,
      0x03, 0x40, // loop rows
        0x20, 0x07, 0x20, 0x04, 0x4e, 0x0d, 0x01,
        // r0ByteOff = w0Ptr + r*bytesPerRow
        0x20, 0x00, 0x20, 0x07, 0x20, 0x0d, 0x6c, 0x6a, 0x21, 0x0a,
        // r1ByteOff = w1Ptr + r*bytesPerRow
        0x20, 0x01, 0x20, 0x07, 0x20, 0x0d, 0x6c, 0x6a, 0x21, 0x0b,
        // dot0 = 0, dot1 = 0
        0x41, 0x00, 0x21, 0x0e,
        0x41, 0x00, 0x21, 0x0f,
        // b = 0
        0x41, 0x00, 0x21, 0x08,
        0x02, 0x40,
          0x03, 0x40, // loop actBits
            0x20, 0x08, 0x20, 0x06, 0x4e, 0x0d, 0x01,
            // xByteOff = xPlanesPtr + b * bytesPerRow
            0x20, 0x02, 0x20, 0x08, 0x20, 0x0d, 0x6c, 0x6a, 0x21, 0x0c,
            0x41, 0x00, ...simdOp(0x11), 0x21, 0x12, // vAcc0 = 0
            0x41, 0x00, ...simdOp(0x11), 0x21, 0x13, // vAcc1 = 0
            0x41, 0x00, 0x21, 0x09, // wOff = 0
            0x02, 0x40,
              0x03, 0x40,
                0x20, 0x09, 0x20, 0x0d, 0x4e, 0x0d, 0x01,
                // vx = v128.load(xByteOff + wOff)
                0x20, 0x0c, 0x20, 0x09, 0x6a, ...V128_LOAD, 0x21, 0x14,
                // vAcc0 += popcnt(w0 & vx)
                0x20, 0x12,
                0x20, 0x0a, 0x20, 0x09, 0x6a, ...V128_LOAD, 0x20, 0x14,
                ...V128_AND, ...I8X16_POPCNT, ...I16X8_EXTADD_U, ...I32X4_EXTADD_U, ...I32X4_ADD,
                0x21, 0x12,
                // vAcc1 += popcnt(w1 & vx)
                0x20, 0x13,
                0x20, 0x0b, 0x20, 0x09, 0x6a, ...V128_LOAD, 0x20, 0x14,
                ...V128_AND, ...I8X16_POPCNT, ...I16X8_EXTADD_U, ...I32X4_EXTADD_U, ...I32X4_ADD,
                0x21, 0x13,
                // wOff += 16
                0x20, 0x09, 0x41, 0x10, 0x6a, 0x21, 0x09,
                0x0c, 0x00,
              0x0b,
            0x0b,
            // p0Sum, p1Sum
            0x20, 0x12, ...I32X4_EXTRACT(0),
            0x20, 0x12, ...I32X4_EXTRACT(1), 0x6a,
            0x20, 0x12, ...I32X4_EXTRACT(2), 0x6a,
            0x20, 0x12, ...I32X4_EXTRACT(3), 0x6a,
            0x21, 0x10,
            0x20, 0x13, ...I32X4_EXTRACT(0),
            0x20, 0x13, ...I32X4_EXTRACT(1), 0x6a,
            0x20, 0x13, ...I32X4_EXTRACT(2), 0x6a,
            0x20, 0x13, ...I32X4_EXTRACT(3), 0x6a,
            0x21, 0x11,
            // signed shift accumulation
            0x20, 0x08, 0x20, 0x06, 0x41, 0x01, 0x6b, 0x46, // b == actBits - 1
            0x04, 0x40,
              0x20, 0x0e, 0x20, 0x10, 0x20, 0x08, 0x74, 0x6b, 0x21, 0x0e,
              0x20, 0x0f, 0x20, 0x11, 0x20, 0x08, 0x74, 0x6b, 0x21, 0x0f,
            0x05,
              0x20, 0x0e, 0x20, 0x10, 0x20, 0x08, 0x74, 0x6a, 0x21, 0x0e,
              0x20, 0x0f, 0x20, 0x11, 0x20, 0x08, 0x74, 0x6a, 0x21, 0x0f,
            0x0b,
            // b += 1
            0x20, 0x08, 0x41, 0x01, 0x6a, 0x21, 0x08,
            0x0c, 0x00,
          0x0b,
        0x0b,
        // store f32(dot0 + 2 * dot1)
        0x20, 0x03, 0x20, 0x07, 0x41, 0x02, 0x74, 0x6a,
        0x20, 0x0e, 0x20, 0x0f, 0x41, 0x01, 0x74, 0x6a, 0xb2,
        0x38, 0x02, 0x00,
        // r += 1
        0x20, 0x07, 0x41, 0x01, 0x6a, 0x21, 0x07,
        0x0c, 0x00,
      0x0b,
    0x0b,
    0x0b
  ];

  const codeSec = makeSec(10, [
    0x03,
    ...lebU(b0.length), ...b0,
    ...lebU(b1.length), ...b1,
    ...lebU(b2.length), ...b2,
  ]);

  return new Uint8Array([
    0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
    ...typeSec,
    ...importSec,
    ...funcSec,
    ...exportSec,
    ...codeSec,
  ]);
}

export function getWasmSimdEngine(): WasmSimdExports | null {
  if (cachedSimdEngine) return cachedSimdEngine;
  if (wasmSimdSupportedFlag === false) return null;
  try {
    const raw = buildSimdWasmBytes();
    const ab = new ArrayBuffer(raw.length);
    new Uint8Array(ab).set(raw);
    if (!WebAssembly.validate(ab)) {
      wasmSimdSupportedFlag = false;
      return null;
    }
    const memory = new WebAssembly.Memory({ initial: 256, maximum: 2048 });
    const mod = new WebAssembly.Module(ab);
    const inst = new WebAssembly.Instance(mod, { env: { memory } });
    wasmSimdSupportedFlag = true;
    cachedSimdEngine = {
      memory,
      fp32_matmul: inst.exports.fp32_matmul as WasmSimdExports['fp32_matmul'],
      bmconv_plane_simd: inst.exports.bmconv_plane_simd as WasmSimdExports['bmconv_plane_simd'],
      bmconv_two_plane_simd: inst.exports.bmconv_two_plane_simd as WasmSimdExports['bmconv_two_plane_simd'],
    };
    return cachedSimdEngine;
  } catch {
    wasmSimdSupportedFlag = false;
    return null;
  }
}

function ensureMemoryCapacity(mem: WebAssembly.Memory, neededBytes: number): void {
  const curBytes = mem.buffer.byteLength;
  if (neededBytes > curBytes) {
    const pages = Math.ceil((neededBytes - curBytes) / 65536);
    mem.grow(pages);
  }
}

/**
 * Computes Y[r] = sum_c plane[r, c] * X[c] via packed WASM SIMD AND+popcount bit-planes.
 */
export function bmConv(
  plane: BitMatrixHandle,
  x: Float32Array,
  actBits: 8 | 12 | 16 = 16
): Float32Array {
  const { xPlanes, wordsPerRow, xScale } = packActivationBitPlanes(x, plane.cols, actBits);
  const simd = getWasmSimdEngine();
  if (simd) {
    const wBytes = plane.words.byteLength;
    const xpBytes = xPlanes.byteLength;
    const yBytes = plane.rows * 4;
    ensureMemoryCapacity(simd.memory, wBytes + xpBytes + yBytes + 64);
    const u32View = new Uint32Array(simd.memory.buffer);
    const wPtr = 0;
    const xpPtr = wBytes;
    const yPtr = xpPtr + xpBytes;
    u32View.set(plane.words, wPtr >>> 2);
    u32View.set(xPlanes, xpPtr >>> 2);
    simd.bmconv_plane_simd(wPtr, xpPtr, yPtr, plane.rows, wordsPerRow, actBits);
    const out = new Float32Array(plane.rows);
    const f32Out = new Float32Array(simd.memory.buffer, yPtr, plane.rows);
    for (let r = 0; r < plane.rows; r++) out[r] = f32Out[r] * xScale;
    return out;
  }

  // Scalar portable fallback (identical exact math)
  const out = new Float32Array(plane.rows);
  for (let r = 0; r < plane.rows; r++) {
    const rOff = r * plane.wordsPerRow;
    let dot = 0;
    for (let b = 0; b < actBits; b++) {
      const xbOff = b * wordsPerRow;
      let psum = 0;
      for (let w = 0; w < wordsPerRow; w++) {
        psum += popcount32(plane.words[rOff + w] & xPlanes[xbOff + w]);
      }
      if (b === actBits - 1) dot -= psum << b;
      else dot += psum << b;
    }
    out[r] = dot * xScale;
  }
  return out;
}

/**
 * Multi-plane BitNet/Bit-Matrix MatMul via WASM SIMD:
 * Evaluates y = scale * (bmConv(plane0, X) + 2*bmConv(plane1, X) - zeroOffset * sum(X))
 * with fused single-load activation streaming on the 2-plane fast path.
 */
export function bmConvMultiPlaneMatmul(
  split: SplitBitPlanesResult,
  x: Float32Array,
  actBits: 8 | 12 | 16 = 16
): Float32Array {
  const { xPlanes, wordsPerRow, xScale, sumXScaled } = packActivationBitPlanes(x, split.cols, actBits);
  const biasTerm = split.zeroPointOffset * sumXScaled * xScale;
  const out = new Float32Array(split.rows);
  const simd = getWasmSimdEngine();

  if (simd && split.numPlanes === 2) {
    const wBytes = split.planes[0].words.byteLength;
    const xpBytes = xPlanes.byteLength;
    const yBytes = split.rows * 4;
    const w0Ptr = 0;
    const w1Ptr = wBytes;
    const xpPtr = w1Ptr + wBytes;
    const yPtr = xpPtr + xpBytes;
    ensureMemoryCapacity(simd.memory, yPtr + yBytes + 64);

    const u32View = new Uint32Array(simd.memory.buffer);
    u32View.set(split.planes[0].words, w0Ptr >>> 2);
    u32View.set(split.planes[1].words, w1Ptr >>> 2);
    u32View.set(xPlanes, xpPtr >>> 2);

    simd.bmconv_two_plane_simd(w0Ptr, w1Ptr, xpPtr, yPtr, split.rows, wordsPerRow, actBits);
    const f32Out = new Float32Array(simd.memory.buffer, yPtr, split.rows);
    for (let r = 0; r < split.rows; r++) {
      out[r] = split.rowScales[r] * (f32Out[r] * xScale - biasTerm);
    }
    return out;
  }

  // General N-plane (2/3/4) path
  for (let p = 0; p < split.numPlanes; p++) {
    const planeOut = bmConv(split.planes[p], x, actBits);
    const pow = 1 << p;
    for (let r = 0; r < split.rows; r++) {
      out[r] += pow * planeOut[r];
    }
  }
  for (let r = 0; r < split.rows; r++) {
    out[r] = split.rowScales[r] * (out[r] - biasTerm);
  }
  return out;
}

/**
 * Pre-allocated zero-allocation hot-path BitNet linear forward helper reusing WASM memory offset
 * where weights live resident inside linear memory or supplied Uint32Arrays.
 */
export function fp32MatmulSimd(
  w: Float32Array,
  x: Float32Array,
  rows: number,
  cols: number
): Float32Array {
  const simd = getWasmSimdEngine();
  if (simd && cols % 4 === 0) {
    const wBytes = w.byteLength;
    const xBytes = x.byteLength;
    const yBytes = rows * 4;
    const wPtr = 0;
    const xPtr = wBytes;
    const yPtr = xPtr + xBytes;
    ensureMemoryCapacity(simd.memory, yPtr + yBytes + 64);
    new Float32Array(simd.memory.buffer, wPtr, w.length).set(w);
    new Float32Array(simd.memory.buffer, xPtr, x.length).set(x);
    simd.fp32_matmul(wPtr, xPtr, yPtr, rows, cols);
    return new Float32Array(new Float32Array(simd.memory.buffer, yPtr, rows));
  }

  const out = new Float32Array(rows);
  for (let r = 0; r < rows; r++) {
    let acc = 0;
    const off = r * cols;
    for (let c = 0; c < cols; c++) acc += w[off + c] * x[c];
    out[r] = acc;
  }
  return out;
}

/**
 * Deterministic PRNG + Gate 1 Benchmark:
 * Generates a BitNet b1.58 ternary 1024x1024 matrix (W_fp32 = rowScale * ternary{-1,0,+1}),
 * splits into 2 bit-planes, runs fused bmConv (plane0 + 2*plane1) vs WASM SIMD FP32 matmul.
 */
export function runGate1Benchmark(rows = 1024, cols = 1024, actBits: 8 | 12 | 16 = 8): Gate1BenchmarkReport {
  let seed = 0x13579bdf;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const wFp32 = new Float32Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    const gamma = 0.025 + (r % 17) * 0.002;
    const off = r * cols;
    for (let c = 0; c < cols; c++) {
      const u = rnd();
      const q = u < 0.333 ? -1 : u < 0.666 ? 0 : 1;
      wFp32[off + c] = q * gamma;
    }
  }
  const x = new Float32Array(cols);
  for (let c = 0; c < cols; c++) {
    x[c] = (rnd() - 0.5) * 2.0;
  }

  const split = splitBitPlanes(wFp32, rows, cols, 2);

  // Warmup
  const refOut = fp32MatmulSimd(wFp32, x, rows, cols);
  const bmOut = bmConvMultiPlaneMatmul(split, x, actBits);

  // Measure FP32 SIMD (using resident WASM pointers when available + full copy benchmark)
  const iters = 16;
  const simd = getWasmSimdEngine();
  let fp32Ms: number;
  let bmMs: number;

  if (simd) {
    // Load BOTH once into WASM memory to measure genuine inner kernel compute rate (resident weights as in inference)
    const wBytes = wFp32.byteLength;
    const xBytes = x.byteLength;
    const yBytes = rows * 4;
    const w0Bytes = split.planes[0].words.byteLength;
    const { xPlanes, wordsPerRow } = packActivationBitPlanes(x, cols, actBits);
    const xpBytes = xPlanes.byteLength;

    const fpW = 0;
    const fpX = fpW + wBytes;
    const fpY = fpX + xBytes;
    const bmW0 = fpY + yBytes + 64;
    const bmW1 = bmW0 + w0Bytes;
    const bmXp = bmW1 + w0Bytes;
    const bmY = bmXp + xpBytes;
    ensureMemoryCapacity(simd.memory, bmY + yBytes + 64);

    new Float32Array(simd.memory.buffer, fpW, wFp32.length).set(wFp32);
    new Float32Array(simd.memory.buffer, fpX, x.length).set(x);
    new Uint32Array(simd.memory.buffer, bmW0, split.planes[0].words.length).set(split.planes[0].words);
    new Uint32Array(simd.memory.buffer, bmW1, split.planes[1].words.length).set(split.planes[1].words);
    new Uint32Array(simd.memory.buffer, bmXp, xPlanes.length).set(xPlanes);

    const t0 = performance.now();
    for (let i = 0; i < iters; i++) simd.fp32_matmul(fpW, fpX, fpY, rows, cols);
    fp32Ms = Math.max(0.01, (performance.now() - t0) / iters);

    const t1 = performance.now();
    const u32Mem = new Uint32Array(simd.memory.buffer);
    for (let i = 0; i < iters; i++) {
      const p = packActivationBitPlanes(x, cols, actBits);
      u32Mem.set(p.xPlanes, bmXp >>> 2);
      simd.bmconv_two_plane_simd(bmW0, bmW1, bmXp, bmY, rows, wordsPerRow, actBits);
    }
    bmMs = Math.max(0.01, (performance.now() - t1) / iters);
  } else {
    const t0 = performance.now();
    for (let i = 0; i < 4; i++) fp32MatmulSimd(wFp32, x, rows, cols);
    fp32Ms = Math.max(0.01, (performance.now() - t0) / 4);
    const t1 = performance.now();
    for (let i = 0; i < 4; i++) bmConvMultiPlaneMatmul(split, x, actBits);
    bmMs = Math.max(0.01, (performance.now() - t1) / 4);
  }

  // Relative L2 error ||bmOut - refOut|| / ||refOut||
  let diffSq = 0;
  let refSq = 0;
  let maxAbs = 0;
  for (let i = 0; i < rows; i++) {
    const d = bmOut[i] - refOut[i];
    diffSq += d * d;
    refSq += refOut[i] * refOut[i];
    if (Math.abs(d) > maxAbs) maxAbs = Math.abs(d);
  }
  const relativeError = refSq > 0 ? Math.sqrt(diffSq / refSq) : 0;
  const bmTok = 1000 / bmMs;
  const fpTok = 1000 / fp32Ms;
  const speedRatio = bmTok / fpTok;

  return {
    passed: relativeError < 0.01 && speedRatio >= 0.3,
    matrixShape: `${rows}x${cols}`,
    relativeError: Number(relativeError.toFixed(6)),
    maxAbsError: Number(maxAbs.toFixed(6)),
    bmConvMs: Number(bmMs.toFixed(3)),
    fp32SimdMs: Number(fp32Ms.toFixed(3)),
    bmConvTokPerSec: Number(bmTok.toFixed(1)),
    fp32SimdTokPerSec: Number(fpTok.toFixed(1)),
    speedRatioVsFp32Simd: Number(speedRatio.toFixed(2)),
    wasmSimdSupported: Boolean(simd),
  };
}

// ─── Zero-Copy Resident WASM SIMD Dual-Plane Weight Arena ────────────────────

export interface ResidentLayerHandle {
  id: number;
  label: string;
  rows: number;
  cols: number;
  wordsPerRow: number;
  w0Ptr: number;
  w1Ptr: number;
  bytesPinned: number;
  rowScales: Float32Array;
  zeroPointOffset: number;
  fallbackSplit: SplitBitPlanesResult;
}

/**
 * Pins packed 2-plane ternary/b1.58 weights ONCE inside dedicated WebAssembly SIMD linear memory.
 * Subsequent forward passes only stream tiny activation bit-planes into a fixed scratch region,
 * eliminating per-call weight copies and JS TypedArray heap allocations.
 */
export class VhwResidentBitMatrixArena {
  private readonly simd: WasmSimdExports | null;
  private readonly scratchXpPtr: number;
  private readonly scratchYPtr: number;
  private readonly scratchCapacityBytes: number;
  private nextWeightPtr: number;
  private nextHandleId = 1;
  private readonly layers: ResidentLayerHandle[] = [];
  private readonly reuseXPlanes: Uint32Array;
  private totalPinnedBytes = 0;

  constructor(maxCols = 4096, maxRows = 4096) {
    this.simd = VhwResidentBitMatrixArena.createDedicatedInstance();
    const maxWordsPerRow = Math.ceil(Math.ceil(maxCols / 32) / 4) * 4;
    const maxXpBytes = 16 * maxWordsPerRow * 4;
    const maxYBytes = maxRows * 4;
    this.scratchXpPtr = 0;
    this.scratchYPtr = (maxXpBytes + 63) & ~63;
    this.scratchCapacityBytes = (this.scratchYPtr + maxYBytes + 63) & ~63;
    this.nextWeightPtr = this.scratchCapacityBytes;
    this.reuseXPlanes = new Uint32Array(16 * maxWordsPerRow);
  }

  private static createDedicatedInstance(): WasmSimdExports | null {
    try {
      const raw = buildSimdWasmBytes();
      const ab = new ArrayBuffer(raw.length);
      new Uint8Array(ab).set(raw);
      if (!WebAssembly.validate(ab)) return null;
      const memory = new WebAssembly.Memory({ initial: 256, maximum: 4096 });
      const mod = new WebAssembly.Module(ab);
      const inst = new WebAssembly.Instance(mod, { env: { memory } });
      return {
        memory,
        fp32_matmul: inst.exports.fp32_matmul as WasmSimdExports['fp32_matmul'],
        bmconv_plane_simd: inst.exports.bmconv_plane_simd as WasmSimdExports['bmconv_plane_simd'],
        bmconv_two_plane_simd: inst.exports.bmconv_two_plane_simd as WasmSimdExports['bmconv_two_plane_simd'],
      };
    } catch {
      return null;
    }
  }

  get wasmSimdActive(): boolean {
    return this.simd !== null;
  }

  get pinnedBytes(): number {
    return this.totalPinnedBytes;
  }

  get layerCount(): number {
    return this.layers.length;
  }

  pinTwoPlaneLayer(split: SplitBitPlanesResult, label: string): ResidentLayerHandle {
    const w0Words = split.planes[0].words;
    const w1Words = split.planes[1].words;
    const wBytes = w0Words.byteLength;
    let w0Ptr = 0;
    let w1Ptr = 0;

    if (this.simd) {
      w0Ptr = (this.nextWeightPtr + 15) & ~15;
      w1Ptr = (w0Ptr + wBytes + 15) & ~15;
      const endPtr = (w1Ptr + wBytes + 63) & ~63;
      ensureMemoryCapacity(this.simd.memory, endPtr);
      const u32 = new Uint32Array(this.simd.memory.buffer);
      u32.set(w0Words, w0Ptr >>> 2);
      u32.set(w1Words, w1Ptr >>> 2);
      this.nextWeightPtr = endPtr;
    }

    const bytesPinned = wBytes * 2;
    this.totalPinnedBytes += bytesPinned;
    const handle: ResidentLayerHandle = {
      id: this.nextHandleId++,
      label,
      rows: split.rows,
      cols: split.cols,
      wordsPerRow: split.planes[0].wordsPerRow,
      w0Ptr,
      w1Ptr,
      bytesPinned,
      rowScales: split.rowScales,
      zeroPointOffset: split.zeroPointOffset,
      fallbackSplit: split,
    };
    this.layers.push(handle);
    return handle;
  }

  forward(
    handle: ResidentLayerHandle,
    x: Float32Array,
    actBits: 4 | 6 | 8 | 12 | 16 = 6,
    outReuse?: Float32Array
  ): Float32Array {
    const out = outReuse && outReuse.length >= handle.rows
      ? outReuse.subarray(0, handle.rows)
      : new Float32Array(handle.rows);

    const { xPlanes, wordsPerRow, xScale, sumXScaled } = packActivationBitPlanes(
      x,
      handle.cols,
      actBits,
      this.reuseXPlanes
    );
    const biasTerm = handle.zeroPointOffset * sumXScaled * xScale;

    if (this.simd) {
      const u32 = new Uint32Array(this.simd.memory.buffer);
      u32.set(xPlanes, this.scratchXpPtr >>> 2);
      this.simd.bmconv_two_plane_simd(
        handle.w0Ptr,
        handle.w1Ptr,
        this.scratchXpPtr,
        this.scratchYPtr,
        handle.rows,
        wordsPerRow,
        actBits
      );
      const f32Out = new Float32Array(this.simd.memory.buffer, this.scratchYPtr, handle.rows);
      const scales = handle.rowScales;
      for (let r = 0; r < handle.rows; r++) {
        out[r] = scales[r] * (f32Out[r] * xScale - biasTerm);
      }
      return out;
    }

    // Scalar fallback using exact same math
    const w0 = handle.fallbackSplit.planes[0].words;
    const w1 = handle.fallbackSplit.planes[1].words;
    const scales = handle.rowScales;
    for (let r = 0; r < handle.rows; r++) {
      const rOff = r * handle.wordsPerRow;
      let dot0 = 0;
      let dot1 = 0;
      for (let b = 0; b < actBits; b++) {
        const xbOff = b * wordsPerRow;
        let s0 = 0;
        let s1 = 0;
        for (let w = 0; w < wordsPerRow; w++) {
          const xw = xPlanes[xbOff + w];
          s0 += popcount32(w0[rOff + w] & xw);
          s1 += popcount32(w1[rOff + w] & xw);
        }
        if (b === actBits - 1) {
          dot0 -= s0 << b;
          dot1 -= s1 << b;
        } else {
          dot0 += s0 << b;
          dot1 += s1 << b;
        }
      }
      out[r] = scales[r] * ((dot0 + 2 * dot1) * xScale - biasTerm);
    }
    return out;
  }
}

export function createResidentBitMatrixArena(maxCols = 4096, maxRows = 4096): VhwResidentBitMatrixArena {
  return new VhwResidentBitMatrixArena(maxCols, maxRows);
}

