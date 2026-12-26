/**
 * VHWS — Zero-Copy Binary Slab Codec (Light-Speed Internal Wire & Cartridge Format)
 *
 * Binary layout (little-endian, 4-byte aligned sections):
 *   Offset  Size  Field
 *   0       4     Magic: 0x53574856 ("VHWS")
 *   4       2     Version: 1
 *   6       2     Flags: bit0 = hasMetadataJson
 *   8       4     vectorCount (N)
 *   12      4     vectorDim (D)
 *   16      4     uint32IndexCount (M)
 *   20      4     metadataByteLen (L)
 *   24      4     rawPayloadByteLen (P)
 *   28      4     CRC32 of bytes [32 .. end)
 *   32      4*N*D Float32Array vectors (zero-copy view when aligned)
 *   ..      4*M   Uint32Array integer index / offsets table
 *   ..      L     UTF-8 metadata JSON bytes
 *   ..      P     Raw opaque binary payload bytes
 */

const VHWS_MAGIC = 0x53574856; // "VHWS" in little-endian
const VHWS_VERSION = 1;
const VHWS_HEADER_BYTES = 32;

const SHARED_ENCODER = new TextEncoder();
const SHARED_DECODER = new TextDecoder();

// Precomputed IEEE 802.3 CRC32 lookup table
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array, offset = 0, length = bytes.length - offset): number {
  let crc = 0xffffffff;
  const end = offset + length;
  for (let i = offset; i < end; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface BinarySlabEncodeInput<TMeta = Record<string, unknown>> {
  vectors?: Float32Array;
  vectorDim?: number;
  indices?: Uint32Array;
  metadata?: TMeta;
  rawPayload?: Uint8Array;
}

export interface BinarySlabDecoded<TMeta = Record<string, unknown>> {
  version: number;
  vectorCount: number;
  vectorDim: number;
  vectors: Float32Array;
  indices: Uint32Array;
  metadata: TMeta | null;
  rawPayload: Uint8Array;
  crc32: number;
  zeroCopyViews: boolean;
}

function align4(n: number): number {
  return (n + 3) & ~3;
}

/**
 * Encodes typed vector slabs, index arrays, compact metadata JSON, and raw binary bytes
 * into a single aligned ArrayBuffer with CRC32 integrity verification.
 */
export function encodeVhwsSlab<TMeta = Record<string, unknown>>(
  input: BinarySlabEncodeInput<TMeta>
): Uint8Array {
  const vectors = input.vectors ?? new Float32Array(0);
  const vectorDim = vectors.length > 0 ? Math.max(1, Math.floor(input.vectorDim ?? vectors.length)) : 0;
  const vectorCount = vectorDim > 0 ? Math.floor(vectors.length / vectorDim) : 0;
  const usedVecElems = vectorCount * vectorDim;

  const indices = input.indices ?? new Uint32Array(0);
  const hasMeta = input.metadata !== undefined && input.metadata !== null;
  const metaBytes = hasMeta ? SHARED_ENCODER.encode(JSON.stringify(input.metadata)) : new Uint8Array(0);
  const rawPayload = input.rawPayload ?? new Uint8Array(0);

  const vecBytesLen = usedVecElems * 4;
  const idxBytesLen = indices.length * 4;
  const metaPaddedLen = align4(metaBytes.byteLength);
  const totalBytes = VHWS_HEADER_BYTES + vecBytesLen + idxBytesLen + metaPaddedLen + rawPayload.byteLength;

  const out = new Uint8Array(totalBytes);
  const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);

  dv.setUint32(0, VHWS_MAGIC, true);
  dv.setUint16(4, VHWS_VERSION, true);
  dv.setUint16(6, hasMeta ? 1 : 0, true);
  dv.setUint32(8, vectorCount, true);
  dv.setUint32(12, vectorDim, true);
  dv.setUint32(16, indices.length, true);
  dv.setUint32(20, metaBytes.byteLength, true);
  dv.setUint32(24, rawPayload.byteLength, true);

  let cursor = VHWS_HEADER_BYTES;
  if (usedVecElems > 0) {
    out.set(new Uint8Array(vectors.buffer, vectors.byteOffset, vecBytesLen), cursor);
    cursor += vecBytesLen;
  }
  if (indices.length > 0) {
    out.set(new Uint8Array(indices.buffer, indices.byteOffset, idxBytesLen), cursor);
    cursor += idxBytesLen;
  }
  if (metaBytes.byteLength > 0) {
    out.set(metaBytes, cursor);
    cursor += metaPaddedLen;
  }
  if (rawPayload.byteLength > 0) {
    out.set(rawPayload, cursor);
  }

  const crc = computeCrc32(out, VHWS_HEADER_BYTES, totalBytes - VHWS_HEADER_BYTES);
  dv.setUint32(28, crc, true);
  return out;
}

/**
 * Decodes a VHWS binary slab, verifying magic, version, bounds, and CRC32 integrity.
 * Returns zero-copy Float32Array/Uint32Array views when the backing buffer is 4-byte aligned.
 */
export function decodeVhwsSlab<TMeta = Record<string, unknown>>(
  slab: Uint8Array,
  options: { verifyCrc?: boolean } = {}
): BinarySlabDecoded<TMeta> {
  if (slab.byteLength < VHWS_HEADER_BYTES) {
    throw new Error('VHWS slab truncated: header too short');
  }
  const dv = new DataView(slab.buffer, slab.byteOffset, slab.byteLength);
  const magic = dv.getUint32(0, true);
  if (magic !== VHWS_MAGIC) {
    throw new Error('Invalid VHWS slab magic header');
  }
  const version = dv.getUint16(4, true);
  if (version !== VHWS_VERSION) {
    throw new Error(`Unsupported VHWS slab version: ${version}`);
  }
  const flags = dv.getUint16(6, true);
  const vectorCount = dv.getUint32(8, true);
  const vectorDim = dv.getUint32(12, true);
  const indexCount = dv.getUint32(16, true);
  const metaLen = dv.getUint32(20, true);
  const rawLen = dv.getUint32(24, true);
  const storedCrc = dv.getUint32(28, true);

  const vecBytesLen = vectorCount * vectorDim * 4;
  const idxBytesLen = indexCount * 4;
  const metaPaddedLen = align4(metaLen);
  const expectedTotal = VHWS_HEADER_BYTES + vecBytesLen + idxBytesLen + metaPaddedLen + rawLen;
  if (expectedTotal !== slab.byteLength) {
    throw new Error(`VHWS slab length mismatch: expected ${expectedTotal}, got ${slab.byteLength}`);
  }

  if (options.verifyCrc !== false) {
    const computed = computeCrc32(slab, VHWS_HEADER_BYTES, slab.byteLength - VHWS_HEADER_BYTES);
    if (computed !== storedCrc) {
      throw new Error('VHWS slab CRC32 integrity check failed');
    }
  }

  const aligned = (slab.byteOffset & 3) === 0;
  let cursor = VHWS_HEADER_BYTES;

  let vectors: Float32Array;
  if (vecBytesLen === 0) {
    vectors = new Float32Array(0);
  } else if (aligned) {
    vectors = new Float32Array(slab.buffer, slab.byteOffset + cursor, vectorCount * vectorDim);
  } else {
    vectors = new Float32Array(slab.slice(cursor, cursor + vecBytesLen).buffer);
  }
  cursor += vecBytesLen;

  let indices: Uint32Array;
  if (idxBytesLen === 0) {
    indices = new Uint32Array(0);
  } else if (aligned) {
    indices = new Uint32Array(slab.buffer, slab.byteOffset + cursor, indexCount);
  } else {
    indices = new Uint32Array(slab.slice(cursor, cursor + idxBytesLen).buffer);
  }
  cursor += idxBytesLen;

  let metadata: TMeta | null = null;
  if ((flags & 1) === 1 && metaLen > 0) {
    const metaSlice = slab.subarray(cursor, cursor + metaLen);
    metadata = JSON.parse(SHARED_DECODER.decode(metaSlice)) as TMeta;
  }
  cursor += metaPaddedLen;

  const rawPayload = rawLen > 0 ? slab.subarray(cursor, cursor + rawLen) : new Uint8Array(0);

  return {
    version,
    vectorCount,
    vectorDim,
    vectors,
    indices,
    metadata,
    rawPayload,
    crc32: storedCrc,
    zeroCopyViews: aligned,
  };
}

/**
 * Benchmarks VHWS zero-copy binary slab round-trip vs JSON.stringify/parse on real Float32 vectors.
 */
export function benchmarkVhwsSlabVsJson(vectorCount = 512, vectorDim = 64): {
  vectorCount: number;
  vectorDim: number;
  slabBytes: number;
  jsonBytes: number;
  sizeSavingsPct: number;
  slabRoundTripMs: number;
  jsonRoundTripMs: number;
  speedupFactor: number;
  crcVerified: boolean;
} {
  const vectors = new Float32Array(vectorCount * vectorDim);
  const indices = new Uint32Array(vectorCount);
  for (let i = 0; i < vectorCount; i++) {
    indices[i] = i * 7;
    for (let d = 0; d < vectorDim; d++) {
      vectors[i * vectorDim + d] = Math.sin(i * 0.13 + d * 0.07) * 0.5;
    }
  }
  const meta = { tag: 'vhws-bench', count: vectorCount, dim: vectorDim };

  // Warmup
  const warmSlab = encodeVhwsSlab({ vectors, vectorDim, indices, metadata: meta });
  decodeVhwsSlab(warmSlab);
  const jsonSource = { meta, indices: Array.from(indices), vectors: Array.from(vectors) };
  const warmJson = JSON.stringify(jsonSource);
  JSON.parse(warmJson);

  const iters = 16;
  const tSlab0 = performance.now();
  let lastDecodedOk = false;
  let slabBytes = 0;
  for (let r = 0; r < iters; r++) {
    const enc = encodeVhwsSlab({ vectors, vectorDim, indices, metadata: meta });
    const dec = decodeVhwsSlab(enc);
    slabBytes = enc.byteLength;
    lastDecodedOk = dec.vectorCount === vectorCount && dec.zeroCopyViews;
  }
  const slabMs = Math.max(0.01, performance.now() - tSlab0);

  const tJson0 = performance.now();
  let jsonBytes = 0;
  for (let r = 0; r < iters; r++) {
    const s = JSON.stringify(jsonSource);
    const p = JSON.parse(s);
    jsonBytes = s.length;
    if (!p.vectors) lastDecodedOk = false;
  }
  const jsonMs = Math.max(0.01, performance.now() - tJson0);

  return {
    vectorCount,
    vectorDim,
    slabBytes,
    jsonBytes,
    sizeSavingsPct: Number((((jsonBytes - slabBytes) / Math.max(1, jsonBytes)) * 100).toFixed(1)),
    slabRoundTripMs: Number(slabMs.toFixed(3)),
    jsonRoundTripMs: Number(jsonMs.toFixed(3)),
    speedupFactor: Number((jsonMs / slabMs).toFixed(2)),
    crcVerified: lastDecodedOk,
  };
}
