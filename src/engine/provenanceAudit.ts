/**
 * Gate 6: Provenance Audit & Capability Badge Registry
 *
 * Ensures every displayed hardware/model claim traces either to:
 * - REAL: Live measured computation in this runtime (bmConv WASM SIMD, OPFS stream, BPE, Paged KV)
 * - SIM: Deterministic software architectural simulation (vLPU optical, vPPU MZI, vQPU, EB/TB virtual pools)
 * - SPEC_ONLY: Contract / kernel design target (Landlock/seccomp/io_uring native syscalls in browser mode)
 */

export type ProvenanceKind = 'REAL' | 'SIM' | 'SPEC_ONLY';

export interface UnitProvenanceEntry {
  unit: string;
  provenance: ProvenanceKind;
  backing: string;
  honestSummary: string;
}

export const VHW_UNIT_PROVENANCE: UnitProvenanceEntry[] = [
  {
    unit: 'vTPU (bmConv 2-Plane WASM SIMD)',
    provenance: 'REAL',
    backing: 'bitMatrixKernel.ts -> bmconv_two_plane_simd (i8x16.popcnt)',
    honestSummary: 'Live 2/3/4 bit-plane matmul in WebAssembly SIMD',
  },
  {
    unit: 'OPFS Streaming GGUF Store',
    provenance: 'REAL',
    backing: 'opfsStreamingLoader.ts -> fetch().body.getReader() -> inflate -> pixelUnpack -> bmPack -> OPFS',
    honestSummary: 'Streaming tensor storage with navigator.storage.estimate() admission control',
  },
  {
    unit: 'BitNet Transformer + Paged FP16 KV',
    provenance: 'REAL',
    backing: 'bitnetTransformerLayer.ts + pagedKvCache.ts',
    honestSummary: 'bmConv projections + WASM SIMD FP32 RoPE/RMSNorm/Softmax + Uint16Array KV pages',
  },
  {
    unit: 'Hash-Chained Execution Tape',
    provenance: 'REAL',
    backing: 'aetherSubstrate.ts -> FNV-1a hash-chained frames & symbolic invariants',
    honestSummary: 'Symbolic invariant over hash-chained tape (not a zero-knowledge SNARK)',
  },
  {
    unit: 'WASM Sandbox / Pixel Firewall',
    provenance: 'REAL',
    backing: 'WebAssembly.instantiate + pixelFirewall.ts',
    honestSummary: 'Live WebAssembly execution & RGBA byte isolation',
  },
  {
    unit: 'BroadcastChannel / Host Radio Probe',
    provenance: 'REAL',
    backing: 'deviceFabric.ts -> navigator.hardwareConcurrency, WebRTC, BroadcastChannel',
    honestSummary: 'Real browser API hardware & multi-tab probes',
  },
  {
    unit: 'vGPU / vNPU Polarity Evaluator',
    provenance: 'REAL',
    backing: 'vhwRuntime.ts',
    honestSummary: 'Live -2..+2 vector algebra & clamp ops in JS/TypedArrays',
  },
  {
    unit: '3D Sparse Pixel Coordinate Lattice',
    provenance: 'REAL',
    backing: 'evaluateAbsolutePixelRule O(1) coordinate evaluator',
    honestSummary: 'Procedural coordinate hashing (virtual address cardinality, not RAM)',
  },
  {
    unit: 'vLPU (Optical TFLOPS)',
    provenance: 'SIM',
    backing: 'vhwRuntime.tsvlpu_beam algebraic model',
    honestSummary: 'Simulated photonic wavefront latency/throughput model',
  },
  {
    unit: 'vPPU (MZI Photonic TOPS)',
    provenance: 'SIM',
    backing: 'vhwRuntime.ts vppu_wdm_compute cos² transfer model',
    honestSummary: 'Simulated Mach-Zehnder interferometer transfer model',
  },
  {
    unit: 'vQPU / Wireless QPU Bell Pairs',
    provenance: 'SIM',
    backing: 'vhwRuntime.ts deterministic stabilizer state',
    honestSummary: 'Simulated stabilizer parity & entanglement counter',
  },
  {
    unit: 'EB vStorage & TB vRAM Extent Tables',
    provenance: 'SIM',
    backing: 'vhwRuntime.ts sparse extent Map',
    honestSummary: 'Simulated virtual extent catalog; real persistent weights use OPFS',
  },
  {
    unit: 'RDX Zero-Copy SQE & Landlock/Seccomp Policy',
    provenance: 'SPEC_ONLY',
    backing: 'aetherCompiler.ts (SIM in browser, REAL in native Linux io_uring/Landlock host)',
    honestSummary: 'Emits genuine C/eBPF/Landlock specs; zero-copy DMA is simulated in browser mode',
  },
];

export const FORBIDDEN_MARKETING_CLAIMS = [
  'K3-class',
  'Better quality than Q4_K_M',
  'Runs unquantized FP16',
];

export function auditTextForForbiddenClaims(text: string): {
  clean: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  for (const phrase of FORBIDDEN_MARKETING_CLAIMS) {
    if (text.includes(phrase)) violations.push(phrase);
  }
  return { clean: violations.length === 0, violations };
}

export const HONEST_SUBSTRATE_CLAIM =
  'Streams GGUF weights into the bit-matrix substrate; inference proven on BitNet b1.58 with WASM SIMD bmConv, OPFS quota admission, SentencePiece BPE, and Paged FP16 KV caching.';
