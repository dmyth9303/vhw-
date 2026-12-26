/**
 * VHW Ground-Truth Provenance, Standalone Bundle Integrity & Edge Readiness Audit Engine.
 *
 * Explicitly separates:
 *  - LIVE_API: Native browser / host runtime APIs & real local execution
 *  - PHYSICS_MODEL: Deterministic mathematical, DSP, RF, thermal, and algorithmic solvers
 *  - SIMULATED: Architectural / logical virtualization models with explicit physical bounds
 */

import type { DeviceAdaptationProfile } from './deviceFabric';

export type ProvenanceTier = 'LIVE_API' | 'PHYSICS_MODEL' | 'SIMULATED';

export interface ModuleProvenanceEntry {
  id: string;
  area: 'VHW Stack' | 'ASI & Science' | 'APKs, LLMs & OS' | 'Language IDE';
  moduleName: string;
  tier: ProvenanceTier;
  backingMechanism: string;
  sandboxBoundary: string;
}

export const VHW_MODULE_PROVENANCE_REGISTRY: ModuleProvenanceEntry[] = [
  {
    id: 'ide-runtime',
    area: 'Language IDE',
    moduleName: 'VHW (.vhw) & Angel Aether (.ae) Interpreter + Reversible Tape',
    tier: 'LIVE_API',
    backingMechanism: 'Real client-side lexer, AST evaluator, state snapshot tape & WebAssembly runner',
    sandboxBoundary: 'Executes in host JS/WASM sandbox with isolated virtual memory; never modifies host OS files.',
  },
  {
    id: 'audio-dsp',
    area: 'VHW Stack',
    moduleName: 'Audio DSP Studio (Mic NR, Vocal Modulator, Speaker Auto-Master)',
    tier: 'LIVE_API',
    backingMechanism: 'Live Web Audio API (getUserMedia mic, Biquad/Compressor, live speakers/BT) + 24-band Goertzel DSP',
    sandboxBoundary: 'Requires microphone permission for live mic; routes speaker output natively via OS default/BT device.',
  },
  {
    id: 'camera-isp',
    area: 'VHW Stack',
    moduleName: 'Optical Camera ISP (Bilateral Denoise, Bilinear Zoom, EIS Gyro)',
    tier: 'LIVE_API',
    backingMechanism: 'Live pixel RGBA processor on getUserMedia webcam or synthetic chart + DeviceOrientation gyro',
    sandboxBoundary: 'Runs pixel math on CPU/Canvas; hardware OIS actuators and raw Bayer sensor registers are OS-locked.',
  },
  {
    id: 'gps-kalman',
    area: 'VHW Stack',
    moduleName: 'GPS 2D Kalman Sensor-Fusion Positioning',
    tier: 'LIVE_API',
    backingMechanism: 'Real navigator.geolocation fix hook fused through 2D Constant-Velocity Kalman filter',
    sandboxBoundary: 'Browser geolocation provides coarse/OS-fused coordinates; raw GNSS pseudorange satellites are OS-locked.',
  },
  {
    id: 'haptics-touch',
    area: 'VHW Stack',
    moduleName: 'LRA Haptics Synth & 1000 Hz Predictive Pointer Lead',
    tier: 'LIVE_API',
    backingMechanism: 'Live PointerEvents polling rate & Kalman lead + navigator.vibrate() + active-braking LRA model',
    sandboxBoundary: 'Browser pointer rate caps at host display/OS HID rate; navigator.vibrate() works on supported mobile devices.',
  },
  {
    id: 'signal-sync',
    area: 'VHW Stack',
    moduleName: 'Signal-Delay Telemetry & Reversible Replay Synchronizer',
    tier: 'LIVE_API',
    backingMechanism: 'Real HTTP HEAD round-trip latency probe vs configurable broadcast buffer drift',
    sandboxBoundary: 'Strictly enforces physical causality; measures RTT & replay alignment only—cannot predict future events.',
  },
  {
    id: 'fps-antutu',
    area: 'VHW Stack',
    moduleName: '60→200+ FPS Optical Synthesis & 4-Pillar System Benchmark',
    tier: 'PHYSICS_MODEL',
    backingMechanism: 'Real timed CPU/Matrix/Memory/Canvas microbenchmarks + cubic Hermite optical sub-frame synthesis',
    sandboxBoundary: 'Optical sub-frames boost temporal motion smoothness in software; physical LCD/OLED panel scanout remains native Hz.',
  },
  {
    id: 'wireless-rf',
    area: 'VHW Stack',
    moduleName: 'Wireless RF, wGPU, Qi2 WPT, NEC 38kHz IR & Drone OFDM/FEC',
    tier: 'PHYSICS_MODEL',
    backingMechanism: 'Friis FSPL, Shannon-Hartley MIMO, Qi2 inductive coupling, NEC IR encoder + optional WebBT/USB/Serial probe',
    sandboxBoundary: 'Browsers cannot directly drive raw RF transmit power, inductive charging coils, or physical IR LEDs.',
  },
  {
    id: 'battery-thermal',
    area: 'VHW Stack',
    moduleName: 'Battery CC-CV Governor & Vapor-Chamber PID Thermal Controller',
    tier: 'PHYSICS_MODEL',
    backingMechanism: 'Optional navigator.getBattery() read + Li-Ion CC-CV thermal taper & discrete PID heat-flux solver',
    sandboxBoundary: 'Reads battery SoC where browser permits; cannot alter hardware PMIC charge current or physical fan/DVFS.',
  },
  {
    id: 'lidar-slam',
    area: 'VHW Stack',
    moduleName: '72-Beam Solid-State LiDAR SLAM & A* Path Planner',
    tier: 'PHYSICS_MODEL',
    backingMechanism: 'Real 360° DDA raycasting + 8-connected diagonal-safe A* graph search on live occupancy grid',
    sandboxBoundary: 'Interactive synthetic occupancy grid; physical ToF LiDAR hardware requires native WebUSB/ROS bridge.',
  },
  {
    id: 'biometrics-ecc',
    area: 'VHW Stack',
    moduleName: 'Optical rPPG Biometrics DSP, Barometer & Hamming(7,4) ECC Storage',
    tier: 'PHYSICS_MODEL',
    backingMechanism: 'Real bandpass + parabolic autocorrelation BPM solver, hypsometric altitude & real byte-level RLE + Hamming(7,4) SEC',
    sandboxBoundary: 'ECC compression and bit-flip self-healing execute on real bytes; optical PPG waveform is modeled unless paired.',
  },
  {
    id: 'hdr-uwb-nfc',
    area: 'VHW Stack',
    moduleName: 'ACES Filmic HDR / Eye-Care, UWB cm-Ranging & ISO-14443A NFC',
    tier: 'PHYSICS_MODEL',
    backingMechanism: 'Real pixel ACES tone-mapper, picosecond TWR Time-of-Flight physics & real ISO-14443A NDEF CRC_A encoder',
    sandboxBoundary: 'Display output is bounded by host 8-bit/10-bit monitor gamut; Web NFC requires Android Chrome.',
  },
  {
    id: 'drive-pixel-llm-vault',
    area: 'APKs, LLMs & OS',
    moduleName: 'Google Drive ↔ Lossless Pixel LLM Vault & Staged Small-to-Frontier Agent',
    tier: 'LIVE_API',
    backingMechanism: 'Client-side Firebase Google Auth + Google Drive API v3 + VHW2 ECC-Parity lossless PNG encode/decode + SHA-256 verification',
    sandboxBoundary: 'In-memory OAuth token only; full local weights run on small ONNX models (135M–0.5B), while TB-scale frontier repos store lossless manifests, code & weight slices.',
  },
  {
    id: 'bitnet-llm',
    area: 'APKs, LLMs & OS',
    moduleName: 'BitNet b1.58 Runtime, APK/ELF/WASM Binary Forensics & Virtual OS',
    tier: 'LIVE_API',
    backingMechanism: 'Real byte-level ZIP/DEX/ELF/WASM binary parser, Bit-Matrix inference & isolated virtual microkernel',
    sandboxBoundary: 'External ONNX weights require explicit download into .vhw-llm-cache; Virtual OS state stays isolated from host disk.',
  },
  {
    id: 'asi-science',
    area: 'ASI & Science',
    moduleName: 'Tensor/FEM Math, Ring-LWE q=3329 PQC, Schnorr ZK & Formal AST Verifier',
    tier: 'PHYSICS_MODEL',
    backingMechanism: 'Real double-precision linear algebra, modular polynomial lattice cryptography & static AST verifier',
    sandboxBoundary: 'Pure deterministic mathematics running locally in JS/TS without external LLM API calls.',
  },
  {
    id: 'sparse-eb-sim',
    area: 'VHW Stack',
    moduleName: '1T Lattice Coordinates, EB vStorage, TB vRAM, vLPU/vPPU & Wi-Fi CSI',
    tier: 'SIMULATED',
    backingMechanism: 'Sparse logical extent tables, holographic coordinate math & 4-transceiver Fresnel RF tomography model',
    sandboxBoundary: 'Logical sparse address spaces and optical TOPS projections—bounded physically by host RAM, disk, and Wi-Fi NIC.',
  },
];

export interface GroundedBenchmarkClaim {
  headlineMetric: string;
  measurementScope: string;
  physicalLimitNote: string;
}

export const GROUNDED_BENCHMARK_CLAIMS: GroundedBenchmarkClaim[] = [
  {
    headlineMetric: '1,000,000,000,000 Virtual Lattice',
    measurementScope: 'Logical 64-bit sparse coordinate space (1M × 1M × 12 layers)',
    physicalLimitNote: 'Only mutated dirty cells consume host RAM; untouched cells resolve deterministically in O(1).',
  },
  {
    headlineMetric: '60 → 200+ FPS Optical Boost',
    measurementScope: 'Software cubic Hermite sub-frame motion synthesis & pacing telemetry',
    physicalLimitNote: 'Physical display scanout stays at your monitor’s native refresh rate (e.g., 60/120/144 Hz).',
  },
  {
    headlineMetric: 'EB vStorage / TB vRAM / ExaB/s Map',
    measurementScope: 'Sparse Copy-on-Write (CoW) extent pointers & virtual logical address span',
    physicalLimitNote: 'Actual physical I/O is bounded by host DRAM bandwidth and SSD/browser storage quota.',
  },
  {
    headlineMetric: '10.1× Bit-Matrix (b1.58) Compression',
    measurementScope: 'Ternary {-1, 0, +1} 1.58-bit packed weight representation vs FP16 weights',
    physicalLimitNote: 'Wall-clock token throughput depends on host CPU cores, SIMD width, and model parameter count.',
  },
];

export interface BundleIntegrityReport {
  bundleName: string;
  byteSize: number;
  hasDoctype: boolean;
  hasClosingHtml: boolean;
  hasInlineScript: boolean;
  externalScriptRefs: number;
  externalStylesheetRefs: number;
  offlineSelfContained: boolean;
  warnings: string[];
}

/** Validates that an exported standalone HTML bundle is structurally sound and 100% offline-capable */
export function verifyStandaloneBundleIntegrity(
  bundleName: string,
  html: string
): BundleIntegrityReport {
  const warnings: string[] = [];
  const hasDoctype = /<!doctype\s+html>/i.test(html.slice(0, 256));
  const hasClosingHtml = /<\/html>\s*$/i.test(html);
  const hasInlineScript = /<script(?![^>]*\bsrc=)[^>]*>[\s\S]+?<\/script>/i.test(html);

  const extScripts = html.match(/<script[^>]+src=["']https?:\/\/[^"']+["']/gi) || [];
  const extStyles = html.match(/<link[^>]+href=["']https?:\/\/[^"']+["'][^>]*rel=["']stylesheet["']|<link[^>]+rel=["']stylesheet["'][^>]*href=["']https?:\/\/[^"']+["']/gi) || [];

  if (!hasDoctype) warnings.push('Missing <!DOCTYPE html> preamble.');
  if (!hasClosingHtml) warnings.push('Missing closing </html> tag.');
  if (!hasInlineScript) warnings.push('No inline runtime <script> detected.');
  if (extScripts.length > 0) warnings.push(`Found ${extScripts.length} external HTTP script dependency(s).`);
  if (extStyles.length > 0) warnings.push(`Found ${extStyles.length} external HTTP stylesheet dependency(s).`);

  const byteSize = new TextEncoder().encode(html).length;
  if (byteSize < 4096) warnings.push('Bundle size unexpectedly small (< 4 KB).');

  const offlineSelfContained =
    hasDoctype &&
    hasClosingHtml &&
    hasInlineScript &&
    extScripts.length === 0 &&
    extStyles.length === 0 &&
    byteSize >= 4096;

  return {
    bundleName,
    byteSize,
    hasDoctype,
    hasClosingHtml,
    hasInlineScript,
    externalScriptRefs: extScripts.length,
    externalStylesheetRefs: extStyles.length,
    offlineSelfContained,
    warnings,
  };
}

export interface EdgeReadinessReport {
  tierLabel: string;
  lowFootprintActive: boolean;
  recommendedCanvasFps: number;
  canvasDprCap: number;
  chunkSliceMb: number;
  wasmHeapBudgetMb: number;
  isolationGuarantee: string;
  memoryPressureStatus: 'SAFE' | 'MODERATE' | 'HIGH';
}

export function evaluateEdgeReadiness(
  profile: DeviceAdaptationProfile,
  jsHeapUsedMb: number | null
): EdgeReadinessReport {
  const lowFootprintActive =
    profile.tier === 'low-ram' || profile.tier === 'mobile-edge' || profile.tier === 'headless-cpu';
  const recommendedCanvasFps = profile.tier === 'low-ram' ? 24 : profile.tier === 'mobile-edge' ? 30 : 60;
  const heapUsed = jsHeapUsedMb ?? 48;
  const pressureRatio = heapUsed / Math.max(128, profile.wasmHeapBudgetMb);
  const memoryPressureStatus: EdgeReadinessReport['memoryPressureStatus'] =
    pressureRatio > 0.78 ? 'HIGH' : pressureRatio > 0.5 ? 'MODERATE' : 'SAFE';

  return {
    tierLabel: profile.label,
    lowFootprintActive,
    recommendedCanvasFps,
    canvasDprCap: profile.canvasDprCap,
    chunkSliceMb: Number((profile.maxWorkerChunkBytes / (1024 * 1024)).toFixed(1)),
    wasmHeapBudgetMb: profile.wasmHeapBudgetMb,
    isolationGuarantee:
      'Strict browser sandbox + isolated virtual FS mounts; host OS packages, disk partitions, and boot state are never modified.',
    memoryPressureStatus,
  };
}
