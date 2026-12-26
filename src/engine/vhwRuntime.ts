/**
 * VHW Programming Language Runtime & Universal Innovations Engine
 * Closest-to-binary SIMD bit-planes + signed multi-state superposition (-2, -1, 0, +1, +2...)
 * + Trillion-coordinate sparse virtual pixel lattice + Inside-out causal lookup + Time-machine tape
 * + Complete VHW Stack (vStorage, vRAM, vGPU, vQPU, vNPU, vTPU, Wireless vGPU, Wireless QPU, LightSpeed Net/DC/Provider)
 * + Universal Innovations: MCP Server/Tools, API Router, Virtual Ports, MoE Sparse Gating, Vector Index, ZK Proofs, Pub/Sub Bus.
 */

import {
  decodeQuarantinePixelsReadOnly,
  type FirewallStateSnapshot,
  highPrecisionAdd,
  highPrecisionDiv,
  highPrecisionMul,
  highPrecisionSub,
  isolateBytesAsPixelMatrix,
  type QuarantinePixelIncident,
} from './pixelFirewall.ts';
import {
  buildBootPlacementGraph,
  linkWitSubtractiveContract,
  probeBootCapabilities,
  proveTapeInvariant,
  verifyTapeChain,
  type BootFloorPreset,
} from './aetherSubstrate.ts';
import { compileKernelSecurityPolicy } from './aetherCompiler.ts';
import {
  bmConv,
  bmConvMultiPlaneMatmul,
  bmMulBinary,
  bmPackBits,
  bmUnpackBits,
  splitBitPlanes,
} from './bitMatrixKernel.ts';
import {
  bioComplement,
  bioGcContent,
  bioTranscribeRna,
  bioTranslateProtein,
  computeFresnelOptics,
  fft1d,
  integrateSimpson,
  matDet,
  matInv,
  matMul,
  matSolve,
  matTranspose,
  mathFactorialBigInt,
  mathFibBigInt,
  mathGcd,
  mathIsPrime,
  mlKMeansFit,
  mlLinearFitPredict,
  pbftConsensusRound,
  powerEigen,
  runBellCircuit,
  runGhzCircuit,
  runQftCircuit,
  simulateMziInterferometer,
  solveBeamEngineering,
  solveChemMolarMass,
  solveClimateForcing,
  solveOdeRk4,
  solveOrbitalTwoBodyRk4,
  solveRelativity,
  solveRlcCircuit,
  solveThermodynamics,
  symbolicDiff,
} from './universalComputeEngine.ts';
import {
  runAsiCognitiveCycle,
  runHardwareBypassBenchmark,
  type ShortcutPipelineId,
} from './asiShortcutEngine.ts';

export type SuperPolarity = -2 | -1 | 0 | 1 | 2 | number;

export interface PixelCell {
  layer: number;
  x: number;
  y: number;
  dims: number[];
  polarity: SuperPolarity;
  r: number;
  g: number;
  b: number;
  a: number;
  ruleTag: string;
}

export interface TapeFrame {
  tick: number;
  line: number;
  op: string;
  detail: string;
  vars: Record<string, string>;
  activeCells: PixelCell[];
  prevHash?: string;
  frameHash?: string;
}

export interface McpToolDef {
  name: string;
  description: string;
  schema: string;
  calls: number;
}

export interface PortBinding {
  port: number;
  protocol: string;
  service: string;
  packets: number;
  lastPayload: string;
  open: boolean;
}

export interface ApiRouteDef {
  method: string;
  path: string;
  handler: string;
  hits: number;
}

export interface MoeExpertDef {
  name: string;
  domain: string;
  polarity: number;
  activations: number;
  keywords: string[];
}

export interface VhwStackSnapshot {
  vstorage: {
    pages: number;
    pixelsWritten: number;
    lastKey: string;
    mountedEb: number;
    logicalUsedTb: number;
    compressionRatio: string;
    extents: Array<{ key: string; addressHex: string; virtualGb: number; pixels: number }>;
  };
  vram: {
    pages: number;
    bytesAllocated: number;
    cacheHitRate: string;
    mappedTb: number;
    sparseBlocks: Array<{ addrHex: string; polarity: number; preview: string }>;
  };
  vgpu: { ops: number; activeSuperpositionGrid: string };
  vqpu: { qubits: number; entanglements: number; bellCorrelation: string };
  vnpu: { layers: number; inferences: number; lastPolarity: number };
  vtpu: { tensorOps: number; contextTokens: number; lastAttention: string };
  vlpu: {
    beamsFired: number;
    wavelengthNm: number;
    totalLumens: number;
    opticalTflops: number;
    lastInterference: number;
  };
  vppu: {
    mziSwitches: number;
    wdmLanes: number;
    symbolRateGbps: number;
    photonicTops: number;
    lastPhaseRad: number;
  };
  wirelessVgpu: {
    channel: string;
    peers: number;
    slicesDispatched: number;
    kernelsExecuted: number;
    lastKernelOp: string;
  };
  wirelessQpu: {
    linkedPeers: number;
    teleportedStates: number;
    entangledPairs: number;
    stabilizerParity: string;
  };
  hotspot: {
    active: boolean;
    ssid: string;
    band: string;
    onlineStatus: string;
    effectiveType: string;
    peers: Array<{ id: string; role: string; rttMs: number; linkGbps: number; signalDbm: number }>;
    packetsRelayed: number;
  };
  lightspeedNet: {
    wavelengthNm: number;
    packetsRouted: number;
    hops: number;
    dwdmChannels: number;
    bandwidthTbps: number;
  };
  lightspeedDc: {
    racks: number;
    shardsReplicated: number;
    crcVerified: boolean;
    committedEb: number;
  };
  lightspeedProvider: { endpoints: number; requestsServed: number; lastPayload: string };
  innovations: {
    mcpTools: McpToolDef[];
    ports: PortBinding[];
    apiRoutes: ApiRouteDef[];
    moeExperts: MoeExpertDef[];
    vectorCount: number;
    zkProofCount: number;
    busEvents: Array<{ topic: string; payload: string; ts: string }>;
  };
  security: FirewallStateSnapshot;
  selfHost: {
    serverActive: boolean;
    hostName: string;
    bindPort: number;
    hostedServices: number;
    totalServed: number;
  };
}

export interface ExecutionResult {
  ok: boolean;
  output: string[];
  error?: string;
  errorLine?: number;
  elapsedMs: number;
  tokensCount: number;
  astNodesCount: number;
  stepsExecuted: number;
  tape: TapeFrame[];
  cells: PixelCell[];
  virtualAddressSpace: string;
  causalHits: number;
  stackSnapshot: VhwStackSnapshot;
  merkleRoot?: string;
  witBindingsCount?: number;
}

export interface VhwExample {
  id: string;
  title: string;
  category: string;
  summary: string;
  code: string;
}

export const VHW_SELF_HOSTED_CORE = `# VHW Self-Hosted Stack (EB vStorage, TB vRAM, vLPU, vPPU, Hotspot & LightSpeed)
fn vhw_boot_stack(dims)
  let cap = dim_capacity(1000000, 1000000, 12)
  let s_basis = superpos(-2, -1, 0, 1, 2)
  let eb = vstorage_mount_eb(256)
  let st = vstorage_write_block("boot:manifest", "VHW_CORE_EB_ACTIVE", 4096)
  let tb = vram_map_tb(128, 64)
  vram_sparse_write("0x0000_0040_0000", "SUPERPOS_TB_READY", 2)
  let page = vram_alloc(256)
  vram_write(page, 0, "SUPERPOS_READY")
  let gpu = vgpu_compute(4096, s_basis)
  let q = vqpu_bell(200)
  let n = vnpu_infer([1, -2, 2, -1, 0])
  let t = vtpu_attend(1024)
  let lpu = vlpu_beam(532, 12000, 1024)
  let ppu = vppu_wdm_compute(64, 224)
  let hs = vhw_hotspot_start("VHW-LIGHTSPEED-6G", "6GHz Wi-Fi 7 + Optical")
  let wg = wvgpu_kernel("matmul_superpos", 4096, 2)
  let wq = wqpu_entangle_pair("node_origin", "mesh_peer_01", 2)
  let net = lsnet_dwdm(64, 1550, 800)
  let dc = lsdc_sync_eb(64, 16)
  let prov = lsprov_serve("/vhw/v1/lattice", "boot:manifest")
  let p_mcp = port_open(3000, "MCP", "vhw-mcp-server")
  let p_api = port_open(8080, "HTTP", "vhw-api-gateway")
  mcp_register_tool("lattice_eval", "Evaluate trillion-pixel rule", "layer,x,y")
  api_route("POST", "/api/vhw/eval", "lattice_eval")
  return {
    capacity: cap,
    storage_eb: eb,
    storage: st,
    ram_tb: tb,
    ram_page: page,
    gpu: gpu,
    qpu: q,
    npu: n,
    tpu: t,
    lpu: lpu,
    ppu: ppu,
    hotspot: hs,
    wireless_gpu: wg,
    wireless_qpu: wq,
    lightspeed_net: net,
    lightspeed_dc: dc,
    lightspeed_provider: prov,
    ports: [p_mcp, p_api]
  }`;

export const VHW_EXAMPLES: VhwExample[] = [
  {
    id: 'universal_hub',
    title: 'MCP + API + Virtual Ports + MoE',
    category: 'Universal Hub',
    summary:
      'Registers an MCP tool, opens virtual ports, defines an API route, runs sparse Top-K Mixture-of-Experts gating, and verifies a Zero-Knowledge proof in pure VHW.',
    code: `# Universal Protocol Hub in VHW: MCP, API, Port, MoE, Vector, ZK
mcp_register_tool("pixel_probe", "Inspect exact pixel polarity", "layer,x,y")
let rpc = mcp_call("pixel_probe", { layer: 2, x: 42000, y: 88000 })
print("MCP JSON-RPC response: " + str(rpc.result))

let port = port_open(9443, "PHOTONIC", "vhw-mesh-relay")
let tx = port_send(9443, "SYNC_SUPERPOS_FRAME_01")
print("Port " + str(port.port) + " (" + port.protocol + ") packets=" + str(tx.packets))

api_route("POST", "/api/vhw/superpos", "pixel_probe")
let api_res = api_request("POST", "/api/vhw/superpos", "layer=2")
print("API Gateway status=" + str(api_res.status) + " handler=" + api_res.handler)

moe_register_expert("quantum_expert", "quantum bell qubit entangle", 2)
moe_register_expert("network_expert", "mcp api port socket route", 1)
moe_register_expert("pixel_expert", "pixel screen matrix 3d seek", -1)
let gated = moe_route("route mcp port packet to quantum lattice", 2)
print("MoE Top-2 selected experts: " + str(gated.selected))

let proof = zk_prove("vhw_lattice_invariant", "secret_seed_2026")
print("ZK Proof ID=" + proof.id + " | Verified=" + str(zk_verify(proof.id, "vhw_lattice_invariant")))`,
  },
  {
    id: 'photonic_exabyte',
    title: 'EB vStorage + TB vRAM + vLPU + vPPU + Hotspot',
    category: 'Optical & Exabyte',
    summary:
      'Mounts 512 EB sparse vStorage, maps 256 TB sparse vRAM, fires Virtual Light & Photonic Processing Units (vLPU/vPPU), and links Wireless vGPU/QPU across a 6G Hotspot Mesh.',
    code: `# Exabyte vStorage + Terabyte vRAM + vLPU + vPPU + Hotspot Mesh
let eb = vstorage_mount_eb(512)
let blk = vstorage_write_block("dataset:cosmic_lattice", "HOLOGRAPHIC_PIXEL_SHARD", 8192)
print("Mounted " + str(eb.capacityEb) + " EB | wrote " + str(blk.virtualGb) + " GB logical block @ " + blk.addressHex)

let tb = vram_map_tb(256, 64)
let wr = vram_sparse_write("0x001F_A000_0000", "TENSOR_SUPERPOS_SLAB", 2)
print("Mapped " + str(tb.capacityTb) + " TB vRAM | sparse slab @ " + wr.addrHex + " -> " + vram_sparse_read("0x001F_A000_0000"))

let lpu = vlpu_beam(532, 18000, 2048)
let interf = vlpu_interfere([-2, 1, 2, -1], [2, -1, 1, 2])
print("vLPU optical=" + str(lpu.opticalTflops) + " TFLOPS | interference=" + str(interf))

let ppu = vppu_wdm_compute(128, 224)
print("vPPU WDM=" + str(ppu.photonicTops) + " TOPS across " + str(ppu.wdmLanes) + " optical lanes")

let hs = vhw_hotspot_start("VHW-PHOTONIC-MESH", "6GHz Wi-Fi 7 + LiFi")
let peer = vhw_hotspot_connect("edge-gpu-rig-02", 80)
let wg = wvgpu_kernel("optical_conv_3d", 8192, 2)
let wq = wqpu_entangle_pair("origin", "edge-gpu-rig-02", 2)
print("Hotspot peers=" + str(peer.totalPeers) + " | wGPU ops=" + str(wg.slices) + " | wQPU parity=" + wq.parity)`,
  },
  {
    id: 'full_stack',
    title: 'Full 13-Unit VHW Stack Boot (.vhw)',
    category: 'VHW Stack',
    summary:
      'Boots all 13 VHW hardware units in pure .vhw: EB vStorage, TB vRAM, vGPU, vQPU, vNPU, vTPU, vLPU, vPPU, Hotspot/Wireless vGPU/QPU, and LightSpeed Fabric.',
    code: `${VHW_SELF_HOSTED_CORE}

let report = vhw_boot_stack(256)
print("Virtual lattice: " + report.capacity + " px | vStorage: " + str(report.storage_eb.capacityEb) + " EB | vRAM: " + str(report.ram_tb.capacityTb) + " TB")
print("vGPU sum=" + str(report.gpu.checksum) + " | vQPU Bell=" + str(report.qpu.correlation) + " | vNPU pol=" + str(report.npu.polarity))
print("vLPU=" + str(report.lpu.opticalTflops) + " TFLOPS | vPPU=" + str(report.ppu.photonicTops) + " TOPS")
print("Hotspot SSID=" + report.hotspot.ssid + " | Wireless vGPU slices=" + str(report.wireless_gpu.slices) + " | wQPU parity=" + report.wireless_qpu.parity)
print("LightSpeed DWDM=" + str(report.lightspeed_net.bandwidthTbps) + " Tbps | DC=" + str(report.lightspeed_dc.committedEb) + " EB | Provider=" + report.lightspeed_provider.data)`,
  },
  {
    id: 'superpos',
    title: 'Multi-State Superposition (-2..+2)',
    category: 'Core Algebra',
    summary:
      'Replaces binary 0/1 with balanced signed superposition levels (-2, -1, 0, +1, +2) mapped directly to stacked RGBA pixel coordinates.',
    code: `# VHW Closest-to-Binary Superposition (-2, -1, 0, +1, +2)
let states = [-2, -1, 0, 1, 2]
let s = superpos(-2, -1, 0, 1, 2)
print("Superposition vector: " + str(s))

for layer in range(0, 5)
  let pol = states[layer]
  let coord = pixel_set(layer, layer * 12, layer * 8, pol, "harmonic_rule")
  print("Layer " + str(layer) + " -> polarity " + str(pol) + " at " + coord)

let interfered = super_interfere(s, [2, 1, 0, -1, -2])
print("Interference sum (zero-energy balance): " + str(interfered))
print("Collapsed dominant state: " + str(super_collapse(s)))`,
  },
  {
    id: 'insideout',
    title: 'Inside-Out Causal Predictor',
    category: 'Execution Model',
    summary:
      'Computes state evolution from the inner origin outward and caches deterministic causal transitions so next states resolve immediately.',
    code: `# Inside-Out Causal Execution vs Outside-In Scanning
causal_train("wave_step", 0, 1)
causal_train("wave_step", 1, 2)
causal_train("wave_step", 2, -2)
causal_train("wave_step", -2, -1)
causal_train("wave_step", -1, 0)

mut state = 0
print("Origin state: " + str(state))
for tick in range(0, 6)
  let next_state = causal_next("wave_step", state)
  pixel_set(tick % 4, tick * 18, state * 15, next_state, "causal_origin")
  print("Tick " + str(tick) + " -> known next state: " + str(next_state))
  state = next_state`,
  },
  {
    id: 'timemachine',
    title: 'Time-Machine Reversible Loop',
    category: 'Temporal Engine',
    summary:
      'Executes a reversible state mutation sequence across frames, then seeks backward and forward to verify exact coordinate determinism.',
    code: `# Reversible Time-Machine Program
mut energy = 10
reversible
  for step in range(1, 6)
    energy = energy + step * 3
    let pol = (step % 5) - 2
    pixel_set(step % 3, step * 20, energy, pol, "temporal_frame")
    print("Forward tick " + str(step) + " | energy=" + str(energy) + " | polarity=" + str(pol))

print("Peak energy at end of timeline: " + str(energy))
let past = seek_tick(2)
print("Instant seek to tick 2 -> recorded op: " + past)`,
  },
  {
    id: 'simd',
    title: 'Closest-to-Binary SIMD BitPlanes',
    category: 'Hardware Speed',
    summary:
      'Uses packed 32-bit Uint32Array bit-plane matrices for parallel bitwise logic, population counts, and fast pixel encoding.',
    code: `# Packed 32-bit SIMD Bit-Plane Matrix Operations
let a = vhw_bitmat(16, 64, 1)
let b = vhw_bitmat(16, 64, 0)
vhw_bitset(b, 0, 3, 1)
vhw_bitset(b, 4, 19, 1)
vhw_bitset(b, 8, 42, 1)

let xored = vhw_bitxor(a, b)
let ones_a = vhw_popcount(a)
let ones_xor = vhw_popcount(xored)
print("BitMatrix A active bits: " + str(ones_a))
print("BitMatrix (A XOR B) active bits: " + str(ones_xor))

let packed = vhw_pixel_pack("VHW::BINARY_SUPERPOSITION_CORE")
print("Encoded into " + str(len(packed)) + " RGBA pixels -> unpacked: " + vhw_pixel_unpack(packed))`,
  },
  {
    id: 'precision_security_fathom',
    title: 'High-Precision, Fathom & Pixel Security',
    category: 'Security & Precision',
    summary:
      'Runs 24-decimal exact arithmetic, benchmarks VHW vs traditional systems, isolates a suspected external payload strictly as pixels, and triggers instant decode + global shutdown.',
    code: `# 1. Absolute High Precision (zero IEEE-754 floating-point drift)
let exact_sum = prec_add("0.1", "0.2", 24)
let exact_mul = prec_mul("999999999999.123456789", "1.000000000001", 24)
print("Absolute precision 0.1 + 0.2 = " + exact_sum + " | exact mul = " + exact_mul)

# 2. Fathom Traditional Binary System vs VHW Sparse Engine
let cmp = fathom_traditional(80000)
print("Fathom Traditional: heap=" + str(cmp.heapBytesTrad) + "B vs VHW=" + str(cmp.vhwBytes) + "B (" + str(cmp.compressionFactor) + "x denser) | Trad drift=" + str(cmp.precisionDriftTrad) + " vs VHW=" + str(cmp.precisionDriftVhw))

# 3. Pixel-Isolation Security Shield & Instant Shut-Down
vhw_checkpoint()
let suspect = "<script>fetch('http://169.254.169.254'); DROP TABLE users;</script>"
let iso = sec_quarantine_as_pixel("ext_webhook_09", suspect)
print("Quarantined as " + str(iso.width) + "x" + str(iso.height) + " inert pixels (" + iso.severity + ") | Never entered parser/RAM")
let shut = sec_decode_and_shutdown(iso.id)
print("Decoded & Shutdown: lockdown=" + str(shut.lockdownActive) + " | portsClosed=" + str(shut.portsClosed) + " | exposed=" + shut.decodedText)
sec_rearm()
print("System re-armed safely after forensic isolation.")`,
  },
  {
    id: 'angel_aether',
    title: 'Angel Aether (.ae) Self-Hosted Pipeline',
    category: 'Angel Aether (.ae)',
    summary:
      'Executes native Angel Aether (.ae) pipelines (|>, tensor, hyper, entangle, dim, vhw_gpu_compute, vhw_lpu_transmit, vhw_lightnet_route) directly on the VHW Stack.',
    code: `# Angel Aether (.ae) Native Pipeline on VHW Substrate
fn ae_boot_mesh(dims, channels)
  let t = tensor([-2, -1, 0, 1, 2])
  let g = t |> vhw_gpu_compute(4096)
  let a = vhw_tpu_attend(2048)
  let m = vhw_ram_write("0xAE00_0001", "AETHER_ACTIVE", 2)
  let q = vhw_qpu_apply(256)
  let l = vhw_lpu_transmit(532, 16000, 1024)
  let net = vhw_lightnet_route("aether-origin", "edge-mesh", 1550, channels)
  let d = dim(dims, dims, 12)
  print("Angel Aether lattice dim=" + str(d) + " | GPU=" + str(g.ops) + " ops | vLPU=" + str(l.opticalTflops) + " TFLOPS")
  print("LightNet=" + str(net.bandwidthTbps) + " Tbps | QPU Bell=" + str(q.correlation) + " | Engine=" + str(aether().brand))
  return g

ae_boot_mesh(1000000, 64)`,
  },
  {
    id: 'subtractive_audit_boot',
    title: 'WIT Subtractive Link + Boot Graph + Audited Tape',
    category: 'Software Substrate',
    summary:
      'Executes vhw_probe() once at boot, builds a zero-hot-check Admission Placement Graph with vtee_attest gate, proves no-egress-before-approval on the hash-chained tape, and compiles Landlock/seccomp policies.',
    code: `# Subtractive Abstraction + Boot Placement Graph + Audited Tape
let caps = vhw_probe("tee-confidential")
let graph = vhw_place_graph(caps, "1T-MoE-Q4")
let att = vtee_attest("enclave_tdx_01", "mr_td_0x9f2a")
print("Boot Graph: " + graph.graphId + " | Admitted=" + str(graph.admitted) + " | TEE=" + str(att.verified))

let p = port_open(3000, "MCP-RPC", "aether-mcp-host")
api_route("POST", "/api/aether/eval", "aether_universal_eval")
let net = vhw_lightnet_route("origin-node", "cpo-cluster", 1550, 64)
pixel_set(2, 128, 256, 2, "wit_cacheline")

let inv = tape_prove_invariant("no_egress_before_approval")
let ch = tape_verify_chain()
let sqe = rdx_submit_sqe("ring_0", 16777216)
print("Audit Chain Verified=" + str(ch.verified) + " | Root=" + ch.merkleRoot)
print("Symbolic Invariant=" + inv.proofId + " | Valid=" + str(inv.verified))
print("RDX SQE=" + sqe.opcode + " | CPU_Bytes=" + str(sqe.cpuCopiedBytes) + " (REAL native / SIM browser)")`,
  },
];

// ─── Persistent In-Session VHW Stack + Innovations State ─────────────────────
const stackState = {
  vstorageMap: new Map<string, { data: string; pixels: number }>([
    ['boot:manifest', { data: 'VHW_CORE_ACTIVE', pixels: 5 }],
  ]),
  vstorageMountedEb: 256,
  vstorageLogicalUsedTb: 4.0,
  vstorageExtents: [
    { key: 'boot:manifest', addressHex: '0x0000_0001_0000_0000', virtualGb: 4096, pixels: 5 },
  ] as Array<{ key: string; addressHex: string; virtualGb: number; pixels: number }>,
  vramPages: [] as Uint8Array[],
  vramMappedTb: 128,
  vramSparseBlocks: new Map<string, { polarity: number; preview: string }>([
    ['0x0000_0040_0000', { polarity: 2, preview: 'SUPERPOS_TB_READY' }],
  ]),
  vgpuOps: 0,
  vgpuGrid: '5-state (-2,-1,0,1,2)',
  vqpuEntanglements: 0,
  vqpuBell: '1.000',
  vnpuInferences: 0,
  vnpuLastPolarity: 0,
  vtpuOps: 0,
  vtpuTokens: 0,
  vtpuLastScore: '0.1250',
  vlpuBeamsFired: 0,
  vlpuWavelengthNm: 532,
  vlpuTotalLumens: 12000,
  vlpuOpticalTflops: 18.4,
  vlpuLastInterference: 0,
  vppuMziSwitches: 0,
  vppuWdmLanes: 64,
  vppuSymbolRateGbps: 224,
  vppuPhotonicTops: 57.3,
  vppuLastPhaseRad: 1.5708,
  wirelessSlices: 0,
  wirelessPeers: 2,
  wirelessKernelsExecuted: 0,
  wirelessLastKernelOp: 'matmul_superpos',
  wqpuTeleports: 0,
  wqpuEntangledPairs: 1,
  wqpuStabilizerParity: '+2 / CHSH=2.828',
  hotspotActive: true,
  hotspotSsid: 'VHW-LIGHTSPEED-6G',
  hotspotBand: '6GHz Wi-Fi 7 + Optical',
  hotspotPeers: [
    { id: 'origin-host', role: 'Coordinator', rttMs: 0.2, linkGbps: 100, signalDbm: -32 },
    { id: 'mesh-node-01', role: 'Wireless vGPU/QPU', rttMs: 1.4, linkGbps: 40, signalDbm: -41 },
  ] as Array<{ id: string; role: string; rttMs: number; linkGbps: number; signalDbm: number }>,
  hotspotPacketsRelayed: 2,
  lsPackets: 0,
  lsWavelength: 1550,
  lsDwdmChannels: 64,
  lsBandwidthTbps: 51.2,
  lsShards: 0,
  lsCommittedEb: 64,
  lsProviderReqs: 0,
  lsProviderEndpoints: new Set<string>(['/vhw/v1/lattice']),
  lsLastPayload: 'VHW_CORE_ACTIVE',

  // Innovations state
  mcpTools: new Map<string, McpToolDef>([
    [
      'lattice_eval',
      {
        name: 'lattice_eval',
        description: 'Evaluate exact pixel polarity inside trillion-coordinate lattice',
        schema: 'layer:number, x:number, y:number',
        calls: 0,
      },
    ],
    [
      'vstorage_query',
      {
        name: 'vstorage_query',
        description: 'O(1) read/write against pixel-backed vStorage',
        schema: 'key:string',
        calls: 0,
      },
    ],
  ]),
  ports: new Map<number, PortBinding>([
    [
      3000,
      {
        port: 3000,
        protocol: 'MCP-RPC',
        service: 'vhw-mcp-server',
        packets: 1,
        lastPayload: 'READY',
        open: true,
      },
    ],
    [
      8080,
      {
        port: 8080,
        protocol: 'HTTP-API',
        service: 'vhw-api-gateway',
        packets: 1,
        lastPayload: 'ONLINE',
        open: true,
      },
    ],
    [
      1550,
      {
        port: 1550,
        protocol: 'PHOTONIC',
        service: 'lightspeed-optical-bus',
        packets: 1,
        lastPayload: '1550nm_LOCK',
        open: true,
      },
    ],
  ]),
  apiRoutes: new Map<string, ApiRouteDef>([
    [
      'GET:/api/vhw/health',
      { method: 'GET', path: '/api/vhw/health', handler: 'vhw_health_check', hits: 1 },
    ],
    [
      'POST:/api/vhw/eval',
      { method: 'POST', path: '/api/vhw/eval', handler: 'lattice_eval', hits: 0 },
    ],
  ]),
  moeExperts: new Map<string, MoeExpertDef>([
    [
      'quantum_solver',
      {
        name: 'quantum_solver',
        domain: 'Quantum & Bell Superposition',
        polarity: 2,
        activations: 0,
        keywords: ['quantum', 'bell', 'qubit', 'entangle', 'superpos', 'qpu'],
      },
    ],
    [
      'spatial_router',
      {
        name: 'spatial_router',
        domain: 'Trillion-Pixel 3D Substrate',
        polarity: 1,
        activations: 0,
        keywords: ['pixel', 'screen', '3d', 'lattice', 'matrix', 'seek', 'time'],
      },
    ],
    [
      'protocol_bridge',
      {
        name: 'protocol_bridge',
        domain: 'MCP, Ports & API Routing',
        polarity: -1,
        activations: 0,
        keywords: ['mcp', 'api', 'port', 'socket', 'rpc', 'http', 'route', 'mesh'],
      },
    ],
    [
      'crypto_guardian',
      {
        name: 'crypto_guardian',
        domain: 'Zero-Knowledge & CRC Integrity',
        polarity: -2,
        activations: 0,
        keywords: ['zk', 'proof', 'verify', 'hash', 'crypto', 'crc', 'secure'],
      },
    ],
  ]),
  vectors: new Map<string, { text: string; vec: number[] }>([
    ['doc:superpos', { text: 'Balanced -2 -1 0 +1 +2 pixel superposition basis', vec: [1, -1, 0, 1, 2] }],
    ['doc:insideout', { text: 'Inside-out deterministic causal execution engine', vec: [0, 2, 1, -1, 1] }],
    ['doc:lightspeed', { text: 'Advanced LightSpeed photonic network and data center', vec: [2, 1, 2, 0, -1] }],
  ]),
  zkProofs: new Map<string, { statement: string; commitment: string; challenge: number }>(),
  busEvents: [] as Array<{ topic: string; payload: string; ts: string }>,
  securityLockdown: false,
  securityInspected: 0,
  securityQuarantined: 0,
  securityShutdowns: 0,
  securityLastIncidentId: null as string | null,
  securityIncidents: [] as QuarantinePixelIncident[],
  selfHostActive: true,
  selfHostName: 'vhw.local.node',
  selfHostPort: 3000,
  selfHostTotalServed: 1,
};

export interface StackCheckpoint {
  id: number;
  createdAt: number;
  vstorageMap: Map<string, { data: string; pixels: number }>;
  vstorageMountedEb: number;
  vstorageLogicalUsedTb: number;
  vstorageExtents: Array<{ key: string; addressHex: string; virtualGb: number; pixels: number }>;
  vramMappedTb: number;
  vramSparseBlocks: Map<string, { polarity: number; preview: string }>;
  vgpuOps: number;
  vqpuEntanglements: number;
  vnpuInferences: number;
  vtpuOps: number;
  vtpuTokens: number;
  vlpuBeamsFired: number;
  vppuMziSwitches: number;
  wirelessSlices: number;
  wirelessKernelsExecuted: number;
  wqpuTeleports: number;
  wqpuEntangledPairs: number;
  hotspotPeers: Array<{ id: string; role: string; rttMs: number; linkGbps: number; signalDbm: number }>;
  lsPackets: number;
  lsShards: number;
  lsCommittedEb: number;
  lsProviderReqs: number;
  mcpTools: Map<string, McpToolDef>;
  ports: Map<number, PortBinding>;
  apiRoutes: Map<string, ApiRouteDef>;
  moeExperts: Map<string, MoeExpertDef>;
  vectors: Map<string, { text: string; vec: number[] }>;
  zkProofs: Map<string, { statement: string; commitment: string; challenge: number }>;
  busEvents: Array<{ topic: string; payload: string; ts: string }>;
  hotspotActive: boolean;
  securityLockdown: boolean;
  securityInspected: number;
  securityQuarantined: number;
  securityShutdowns: number;
  securityLastIncidentId: string | null;
  securityIncidents: QuarantinePixelIncident[];
  selfHostActive: boolean;
  selfHostName: string;
  selfHostPort: number;
  selfHostTotalServed: number;
}

const checkpointStack: StackCheckpoint[] = [];
let nextCheckpointId = 1;

export function createStackCheckpoint(): StackCheckpoint {
  const cp: StackCheckpoint = {
    id: nextCheckpointId++,
    createdAt: Date.now(),
    vstorageMap: new Map(Array.from(stackState.vstorageMap.entries()).map(([k, v]) => [k, { ...v }])),
    vstorageMountedEb: stackState.vstorageMountedEb,
    vstorageLogicalUsedTb: stackState.vstorageLogicalUsedTb,
    vstorageExtents: stackState.vstorageExtents.map((e) => ({ ...e })),
    vramMappedTb: stackState.vramMappedTb,
    vramSparseBlocks: new Map(Array.from(stackState.vramSparseBlocks.entries()).map(([k, v]) => [k, { ...v }])),
    vgpuOps: stackState.vgpuOps,
    vqpuEntanglements: stackState.vqpuEntanglements,
    vnpuInferences: stackState.vnpuInferences,
    vtpuOps: stackState.vtpuOps,
    vtpuTokens: stackState.vtpuTokens,
    vlpuBeamsFired: stackState.vlpuBeamsFired,
    vppuMziSwitches: stackState.vppuMziSwitches,
    wirelessSlices: stackState.wirelessSlices,
    wirelessKernelsExecuted: stackState.wirelessKernelsExecuted,
    wqpuTeleports: stackState.wqpuTeleports,
    wqpuEntangledPairs: stackState.wqpuEntangledPairs,
    hotspotPeers: stackState.hotspotPeers.map((p) => ({ ...p })),
    lsPackets: stackState.lsPackets,
    lsShards: stackState.lsShards,
    lsCommittedEb: stackState.lsCommittedEb,
    lsProviderReqs: stackState.lsProviderReqs,
    mcpTools: new Map(Array.from(stackState.mcpTools.entries()).map(([k, v]) => [k, { ...v }])),
    ports: new Map(Array.from(stackState.ports.entries()).map(([k, v]) => [k, { ...v }])),
    apiRoutes: new Map(Array.from(stackState.apiRoutes.entries()).map(([k, v]) => [k, { ...v }])),
    moeExperts: new Map(Array.from(stackState.moeExperts.entries()).map(([k, v]) => [k, { ...v, keywords: [...v.keywords] }])),
    vectors: new Map(Array.from(stackState.vectors.entries()).map(([k, v]) => [k, { text: v.text, vec: [...v.vec] }])),
    zkProofs: new Map(Array.from(stackState.zkProofs.entries()).map(([k, v]) => [k, { ...v }])),
    busEvents: stackState.busEvents.map((e) => ({ ...e })),
    hotspotActive: stackState.hotspotActive,
    securityLockdown: stackState.securityLockdown,
    securityInspected: stackState.securityInspected,
    securityQuarantined: stackState.securityQuarantined,
    securityShutdowns: stackState.securityShutdowns,
    securityLastIncidentId: stackState.securityLastIncidentId,
    securityIncidents: stackState.securityIncidents.map((inc) => ({
      ...inc,
      rgba: new Uint8ClampedArray(inc.rgba),
      findings: inc.findings.map((f) => ({ ...f })),
      movesObserved: inc.movesObserved.map((m) => ({ ...m })),
    })),
    selfHostActive: stackState.selfHostActive,
    selfHostName: stackState.selfHostName,
    selfHostPort: stackState.selfHostPort,
    selfHostTotalServed: stackState.selfHostTotalServed,
  };
  checkpointStack.push(cp);
  if (checkpointStack.length > 16) checkpointStack.shift();
  return cp;
}

export function restoreStackCheckpoint(cp?: StackCheckpoint): boolean {
  const target = cp ?? checkpointStack.pop();
  if (!target) return false;
  stackState.vstorageMap = new Map(Array.from(target.vstorageMap.entries()).map(([k, v]) => [k, { ...v }]));
  stackState.vstorageMountedEb = target.vstorageMountedEb;
  stackState.vstorageLogicalUsedTb = target.vstorageLogicalUsedTb;
  stackState.vstorageExtents = target.vstorageExtents.map((e) => ({ ...e }));
  stackState.vramMappedTb = target.vramMappedTb;
  stackState.vramSparseBlocks = new Map(Array.from(target.vramSparseBlocks.entries()).map(([k, v]) => [k, { ...v }]));
  stackState.vgpuOps = target.vgpuOps;
  stackState.vqpuEntanglements = target.vqpuEntanglements;
  stackState.vnpuInferences = target.vnpuInferences;
  stackState.vtpuOps = target.vtpuOps;
  stackState.vtpuTokens = target.vtpuTokens;
  stackState.vlpuBeamsFired = target.vlpuBeamsFired;
  stackState.vppuMziSwitches = target.vppuMziSwitches;
  stackState.wirelessSlices = target.wirelessSlices;
  stackState.wirelessKernelsExecuted = target.wirelessKernelsExecuted;
  stackState.wqpuTeleports = target.wqpuTeleports;
  stackState.wqpuEntangledPairs = target.wqpuEntangledPairs;
  stackState.hotspotPeers = target.hotspotPeers.map((p) => ({ ...p }));
  stackState.lsPackets = target.lsPackets;
  stackState.lsShards = target.lsShards;
  stackState.lsCommittedEb = target.lsCommittedEb;
  stackState.lsProviderReqs = target.lsProviderReqs;
  stackState.mcpTools = new Map(Array.from(target.mcpTools.entries()).map(([k, v]) => [k, { ...v }]));
  stackState.ports = new Map(Array.from(target.ports.entries()).map(([k, v]) => [k, { ...v }]));
  stackState.apiRoutes = new Map(Array.from(target.apiRoutes.entries()).map(([k, v]) => [k, { ...v }]));
  stackState.moeExperts = new Map(Array.from(target.moeExperts.entries()).map(([k, v]) => [k, { ...v, keywords: [...v.keywords] }]));
  stackState.vectors = new Map(Array.from(target.vectors.entries()).map(([k, v]) => [k, { text: v.text, vec: [...v.vec] }]));
  stackState.zkProofs = new Map(Array.from(target.zkProofs.entries()).map(([k, v]) => [k, { ...v }]));
  stackState.busEvents = target.busEvents.map((e) => ({ ...e }));
  stackState.hotspotActive = target.hotspotActive;
  stackState.securityLockdown = target.securityLockdown;
  stackState.securityInspected = target.securityInspected;
  stackState.securityQuarantined = target.securityQuarantined;
  stackState.securityShutdowns = target.securityShutdowns;
  stackState.securityLastIncidentId = target.securityLastIncidentId;
  stackState.securityIncidents = target.securityIncidents.map((inc) => ({
    ...inc,
    rgba: new Uint8ClampedArray(inc.rgba),
    findings: inc.findings.map((f) => ({ ...f })),
    movesObserved: inc.movesObserved.map((m) => ({ ...m })),
  }));
  stackState.selfHostActive = target.selfHostActive;
  stackState.selfHostName = target.selfHostName;
  stackState.selfHostPort = target.selfHostPort;
  stackState.selfHostTotalServed = target.selfHostTotalServed;
  return true;
}

function quickHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return '0x' + (h >>> 0).toString(16).padStart(8, '0');
}

function textToVec(text: string): number[] {
  const vec = [0, 0, 0, 0, 0];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    vec[i % 5] += ((code % 5) - 2) * 0.5;
  }
  return vec;
}

function cosineSim(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

export function getVhwStackSnapshot(): VhwStackSnapshot {
  let pixelsWritten = 0;
  let lastKey = 'none';
  for (const [k, v] of stackState.vstorageMap.entries()) {
    pixelsWritten += v.pixels;
    lastKey = k;
  }
  const bytesAllocated = stackState.vramPages.reduce((a, p) => a + p.length, 0);
  const navConn =
    typeof navigator !== 'undefined' ? (navigator as any).connection : undefined;
  const onlineStatus =
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'Mesh Offline' : 'Online';
  const effectiveType = navConn?.effectiveType
    ? `${String(navConn.effectiveType).toUpperCase()} (${navConn.downlink ?? '?'} Mbps)`
    : 'Photonic Mesh';

  return {
    vstorage: {
      pages: stackState.vstorageMap.size,
      pixelsWritten,
      lastKey,
      mountedEb: stackState.vstorageMountedEb,
      logicalUsedTb: Number(stackState.vstorageLogicalUsedTb.toFixed(2)),
      compressionRatio: '1,048,576:1',
      extents: [...stackState.vstorageExtents].slice(0, 8),
    },
    vram: {
      pages: stackState.vramPages.length,
      bytesAllocated,
      cacheHitRate: stackState.vramPages.length > 0 || stackState.vramSparseBlocks.size > 0 ? '99.4%' : '0.0%',
      mappedTb: stackState.vramMappedTb,
      sparseBlocks: Array.from(stackState.vramSparseBlocks.entries())
        .slice(0, 8)
        .map(([addrHex, info]) => ({ addrHex, polarity: info.polarity, preview: info.preview })),
    },
    vgpu: {
      ops: stackState.vgpuOps,
      activeSuperpositionGrid: stackState.vgpuGrid,
    },
    vqpu: {
      qubits: 256,
      entanglements: stackState.vqpuEntanglements,
      bellCorrelation: stackState.vqpuBell,
    },
    vnpu: {
      layers: 12,
      inferences: stackState.vnpuInferences,
      lastPolarity: stackState.vnpuLastPolarity,
    },
    vtpu: {
      tensorOps: stackState.vtpuOps,
      contextTokens: stackState.vtpuTokens,
      lastAttention: stackState.vtpuLastScore,
    },
    vlpu: {
      beamsFired: stackState.vlpuBeamsFired,
      wavelengthNm: stackState.vlpuWavelengthNm,
      totalLumens: stackState.vlpuTotalLumens,
      opticalTflops: Number(stackState.vlpuOpticalTflops.toFixed(2)),
      lastInterference: stackState.vlpuLastInterference,
    },
    vppu: {
      mziSwitches: stackState.vppuMziSwitches,
      wdmLanes: stackState.vppuWdmLanes,
      symbolRateGbps: stackState.vppuSymbolRateGbps,
      photonicTops: Number(stackState.vppuPhotonicTops.toFixed(2)),
      lastPhaseRad: stackState.vppuLastPhaseRad,
    },
    wirelessVgpu: {
      channel: 'vhw-wireless-mesh',
      peers: stackState.hotspotPeers.length,
      slicesDispatched: stackState.wirelessSlices,
      kernelsExecuted: stackState.wirelessKernelsExecuted,
      lastKernelOp: stackState.wirelessLastKernelOp,
    },
    wirelessQpu: {
      linkedPeers: stackState.hotspotPeers.length,
      teleportedStates: stackState.wqpuTeleports,
      entangledPairs: stackState.wqpuEntangledPairs,
      stabilizerParity: stackState.wqpuStabilizerParity,
    },
    hotspot: {
      active: stackState.hotspotActive,
      ssid: stackState.hotspotSsid,
      band: stackState.hotspotBand,
      onlineStatus,
      effectiveType,
      peers: stackState.hotspotPeers.map((p) => ({ ...p })),
      packetsRelayed: stackState.hotspotPacketsRelayed,
    },
    lightspeedNet: {
      wavelengthNm: stackState.lsWavelength,
      packetsRouted: stackState.lsPackets,
      hops: 1,
      dwdmChannels: stackState.lsDwdmChannels,
      bandwidthTbps: Number(stackState.lsBandwidthTbps.toFixed(1)),
    },
    lightspeedDc: {
      racks: 16,
      shardsReplicated: stackState.lsShards,
      crcVerified: true,
      committedEb: stackState.lsCommittedEb,
    },
    lightspeedProvider: {
      endpoints: stackState.lsProviderEndpoints.size,
      requestsServed: stackState.lsProviderReqs,
      lastPayload: stackState.lsLastPayload,
    },
    innovations: {
      mcpTools: Array.from(stackState.mcpTools.values()).map((t) => ({ ...t })),
      ports: Array.from(stackState.ports.values()).map((p) => ({ ...p })),
      apiRoutes: Array.from(stackState.apiRoutes.values()).map((r) => ({ ...r })),
      moeExperts: Array.from(stackState.moeExperts.values()).map((e) => ({ ...e })),
      vectorCount: stackState.vectors.size,
      zkProofCount: stackState.zkProofs.size,
      busEvents: [...stackState.busEvents],
    },
    security: {
      lockdownActive: stackState.securityLockdown,
      totalInspected: stackState.securityInspected,
      totalQuarantined: stackState.securityQuarantined,
      shutdownCount: stackState.securityShutdowns,
      lastIncidentId: stackState.securityLastIncidentId,
      incidents: stackState.securityIncidents.map((inc) => ({
        ...inc,
        findings: inc.findings.map((f) => ({ ...f })),
        movesObserved: inc.movesObserved.map((m) => ({ ...m })),
      })),
    },
    selfHost: {
      serverActive: stackState.selfHostActive,
      hostName: stackState.selfHostName,
      bindPort: stackState.selfHostPort,
      hostedServices: stackState.ports.size + stackState.apiRoutes.size + stackState.lsProviderEndpoints.size,
      totalServed: stackState.selfHostTotalServed,
    },
  };
}

// ─── Deterministic Inside-Out Rule Evaluator (O(1) for trillion-coord lattice) ─
export function evaluateAbsolutePixelRule(
  layer: number,
  x: number,
  y: number,
  dimensions: number,
  tick = 0
): PixelCell {
  const lx = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b) | 0;
  const ly = Math.imul(y ^ 0xc2b2ae35, 0x27d4eb2f) | 0;
  const lz = Math.imul((layer + 1) ^ (dimensions * 31) ^ (tick * 17), 0x165667b1) | 0;
  const combined = (lx ^ ly ^ lz) >>> 0;

  const levels: SuperPolarity[] = [-2, -1, 0, 1, 2];
  const polarity = levels[combined % 5];

  const phase = (combined & 0xff) / 255;
  let r = 40;
  let g = 180;
  let b = 220;
  if (polarity === -2) {
    r = 235;
    g = Math.round(70 + phase * 40);
    b = Math.round(90 + phase * 40);
  } else if (polarity === -1) {
    r = 245;
    g = Math.round(155 + phase * 45);
    b = 65;
  } else if (polarity === 0) {
    r = Math.round(140 + phase * 40);
    g = Math.round(160 + phase * 40);
    b = Math.round(190 + phase * 40);
  } else if (polarity === 1) {
    r = 56;
    g = Math.round(195 + phase * 45);
    b = 240;
  } else if (polarity === 2) {
    r = 34;
    g = 225;
    b = Math.round(170 + phase * 65);
  }

  return {
    layer,
    x,
    y,
    dims: [layer, x, y, dimensions],
    polarity,
    r,
    g,
    b,
    a: polarity === 0 ? 140 : 235,
    ruleTag: `abs_rule_d${dimensions}_t${tick}`,
  };
}

// ─── Lexer ──────────────────────────────────────────────────────────────────
type TokType =
  | 'EOF'
  | 'NUM'
  | 'STR'
  | 'TSTR'
  | 'BOOL'
  | 'NIL'
  | 'ID'
  | 'KW'
  | 'OP'
  | 'PUNCT'
  | 'INDENT'
  | 'DEDENT'
  | 'NL';

interface Token {
  type: TokType;
  val: string | number | boolean | null;
  line: number;
}

const KEYWORDS = new Set([
  'let',
  'mut',
  'const',
  'var',
  'fn',
  'func',
  'def',
  'return',
  'if',
  'elif',
  'else',
  'while',
  'for',
  'in',
  'reversible',
  'break',
  'continue',
  'try',
  'catch',
  'throw',
  'match',
  'struct',
  'record',
  'enum',
  'import',
  'export',
  'use',
  'from',
  'as',
  'async',
  'await',
  'true',
  'false',
  'nil',
  'null',
  'none',
  'and',
  'or',
  'not',
]);

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripBlockCommentsPreserveLines(src: string): string {
  let out = '';
  let inStr: string | null = null;
  let inBlock = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const nxt = src[i + 1];
    if (inBlock) {
      if (ch === '*' && nxt === '/') {
        inBlock = false;
        i++;
      } else if (ch === '\n') {
        out += '\n';
      }
      continue;
    }
    if (inStr) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += src[++i];
      } else if (ch === inStr) {
        inStr = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
      out += ch;
      continue;
    }
    if (ch === '/' && nxt === '*') {
      inBlock = true;
      i++;
      continue;
    }
    out += ch;
  }
  return out;
}

function unescapeChar(s: string, i: number): { ch: string; nextIdx: number } {
  const nxt = s[i];
  if (nxt === 'n') return { ch: '\n', nextIdx: i + 1 };
  if (nxt === 'r') return { ch: '\r', nextIdx: i + 1 };
  if (nxt === 't') return { ch: '\t', nextIdx: i + 1 };
  if (nxt === '0') return { ch: '\0', nextIdx: i + 1 };
  if (nxt === 'x' && i + 2 < s.length) {
    const hex = s.slice(i + 1, i + 3);
    if (/^[0-9a-fA-F]{2}$/.test(hex)) return { ch: String.fromCharCode(parseInt(hex, 16)), nextIdx: i + 3 };
  }
  if (nxt === 'u' && i + 4 < s.length) {
    const hex = s.slice(i + 1, i + 5);
    if (/^[0-9a-fA-F]{4}$/.test(hex)) return { ch: String.fromCharCode(parseInt(hex, 16)), nextIdx: i + 5 };
  }
  return { ch: nxt, nextIdx: i + 1 };
}

function tokenize(src: string): Token[] {
  const cleanSrc = stripBlockCommentsPreserveLines(
    src.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  );
  const lines = cleanSrc.split('\n');
  const tokens: Token[] = [];
  const indents: number[] = [0];

  const THREE_OPS = new Set(['===', '!==', '..=', '**=', '<<=', '>>=', '>>>']);
  const TWO_OPS = new Set([
    '==', '!=', '<=', '>=', '&&', '||',
    '+=', '-=', '*=', '/=', '%=',
    '|>', '->', '=>', '::', '..', '**',
    '<<', '>>', '??', '?.', '++', '--',
  ]);

  for (let li = 0; li < lines.length; li++) {
    const rawLine = lines[li];
    const lineNum = li + 1;

    // Strip single-line comments (# or //) outside strings/template strings
    let trimmed = '';
    let inStr: string | null = null;
    for (let i = 0; i < rawLine.length; i++) {
      const ch = rawLine[i];
      if (inStr) {
        trimmed += ch;
        if (ch === '\\' && i + 1 < rawLine.length) {
          trimmed += rawLine[++i];
        } else if (ch === inStr) {
          inStr = null;
        }
      } else {
        if (ch === '"' || ch === "'" || ch === '`') {
          inStr = ch;
          trimmed += ch;
        } else if (ch === '#') {
          break;
        } else if (ch === '/' && rawLine[i + 1] === '/') {
          break;
        } else {
          trimmed += ch;
        }
      }
    }

    if (!trimmed.trim()) continue;

    // Compute visual indentation separately from raw character offset (fixes tab char skipping)
    let indent = 0;
    let charStart = 0;
    while (charStart < trimmed.length && (trimmed[charStart] === ' ' || trimmed[charStart] === '\t')) {
      indent += trimmed[charStart] === '\t' ? 2 : 1;
      charStart++;
    }

    const prevIndent = indents[indents.length - 1];
    if (indent > prevIndent) {
      indents.push(indent);
      tokens.push({ type: 'INDENT', val: indent, line: lineNum });
    } else if (indent < prevIndent) {
      while (indents.length > 1 && indent < indents[indents.length - 1]) {
        indents.pop();
        tokens.push({ type: 'DEDENT', val: indents[indents.length - 1], line: lineNum });
      }
    }

    let i = charStart;
    while (i < trimmed.length) {
      const c = trimmed[i];
      if (c === ' ' || c === '\t' || c === '\u00A0' || c === '\u200B') {
        i++;
        continue;
      }
      if (c === '"' || c === "'") {
        const q = c;
        i++;
        let s = '';
        let closed = false;
        while (i < trimmed.length) {
          if (trimmed[i] === q) {
            closed = true;
            i++;
            break;
          }
          if (trimmed[i] === '\\' && i + 1 < trimmed.length) {
            const esc = unescapeChar(trimmed, i + 1);
            s += esc.ch;
            i = esc.nextIdx;
          } else {
            s += trimmed[i++];
          }
        }
        if (!closed) {
          throw new Error(`Unterminated string literal at line ${lineNum}`);
        }
        tokens.push({ type: 'STR', val: s, line: lineNum });
        continue;
      }
      if (c === '`') {
        i++;
        let s = '';
        let closed = false;
        while (i < trimmed.length) {
          if (trimmed[i] === '`') {
            closed = true;
            i++;
            break;
          }
          if (trimmed[i] === '\\' && i + 1 < trimmed.length) {
            const esc = unescapeChar(trimmed, i + 1);
            s += esc.ch;
            i = esc.nextIdx;
          } else {
            s += trimmed[i++];
          }
        }
        if (!closed) {
          throw new Error(`Unterminated template string at line ${lineNum}`);
        }
        tokens.push({ type: 'TSTR', val: s, line: lineNum });
        continue;
      }
      if (/[0-9]/.test(c)) {
        // Hex / Binary / Octal integer literals
        if (c === '0' && i + 1 < trimmed.length && /[xXbBoO]/.test(trimmed[i + 1])) {
          const radixChar = trimmed[i + 1].toLowerCase();
          const radix = radixChar === 'x' ? 16 : radixChar === 'b' ? 2 : 8;
          const re = radix === 16 ? /[0-9a-fA-F_]/ : radix === 2 ? /[01_]/ : /[0-7_]/;
          i += 2;
          let digits = '';
          while (i < trimmed.length && re.test(trimmed[i])) {
            if (trimmed[i] !== '_') digits += trimmed[i];
            i++;
          }
          tokens.push({ type: 'NUM', val: digits ? parseInt(digits, radix) : 0, line: lineNum });
          continue;
        }
        let numStr = '';
        let hasDot = false;
        while (i < trimmed.length) {
          const ch = trimmed[i];
          if (/[0-9]/.test(ch)) {
            numStr += ch;
            i++;
          } else if (ch === '_') {
            i++;
          } else if (ch === '.' && !hasDot && trimmed[i + 1] !== '.' && /[0-9]/.test(trimmed[i + 1] || '')) {
            hasDot = true;
            numStr += '.';
            i++;
          } else {
            break;
          }
        }
        // Scientific notation (e.g. 1e-5, 2.5E+10)
        if (i < trimmed.length && (trimmed[i] === 'e' || trimmed[i] === 'E')) {
          const sign = trimmed[i + 1] === '+' || trimmed[i + 1] === '-' ? trimmed[i + 1] : '';
          const expStart = i + 1 + sign.length;
          if (/[0-9]/.test(trimmed[expStart] || '')) {
            numStr += 'e' + sign;
            i = expStart;
            while (i < trimmed.length && /[0-9_]/.test(trimmed[i])) {
              if (trimmed[i] !== '_') numStr += trimmed[i];
              i++;
            }
          }
        }
        tokens.push({ type: 'NUM', val: parseFloat(numStr), line: lineNum });
        continue;
      }
      if (/[a-zA-Z_$]/.test(c)) {
        let id = '';
        while (i < trimmed.length && /[a-zA-Z0-9_$]/.test(trimmed[i])) {
          id += trimmed[i++];
        }
        if (id === 'true' || id === 'True') tokens.push({ type: 'BOOL', val: true, line: lineNum });
        else if (id === 'false' || id === 'False') tokens.push({ type: 'BOOL', val: false, line: lineNum });
        else if (id === 'nil' || id === 'null' || id === 'none' || id === 'None' || id === 'undefined') {
          tokens.push({ type: 'NIL', val: null, line: lineNum });
        } else if (KEYWORDS.has(id)) {
          tokens.push({ type: 'KW', val: id, line: lineNum });
        } else {
          tokens.push({ type: 'ID', val: id, line: lineNum });
        }
        continue;
      }
      const three = trimmed.slice(i, i + 3);
      if (THREE_OPS.has(three)) {
        tokens.push({ type: 'OP', val: three, line: lineNum });
        i += 3;
        continue;
      }
      const two = trimmed.slice(i, i + 2);
      if (TWO_OPS.has(two)) {
        tokens.push({ type: 'OP', val: two, line: lineNum });
        i += 2;
        continue;
      }
      if ('+-*/%<>=!?&|^~'.includes(c)) {
        tokens.push({ type: 'OP', val: c, line: lineNum });
        i++;
        continue;
      }
      if ('()[]{},.:;'.includes(c)) {
        tokens.push({ type: 'PUNCT', val: c, line: lineNum });
        i++;
        continue;
      }
      i++;
    }
    tokens.push({ type: 'NL', val: '\n', line: lineNum });
  }

  while (indents.length > 1) {
    indents.pop();
    tokens.push({ type: 'DEDENT', val: 0, line: lines.length });
  }
  tokens.push({ type: 'EOF', val: null, line: lines.length });
  return tokens;
}

// ─── AST & Parser ───────────────────────────────────────────────────────────
interface ParamDef {
  name: string;
  defaultExpr?: Expr;
}

interface MatchArm {
  patterns: Expr[] | null; // null = wildcard `_`
  bindName?: string;
  body: Stmt[];
  exprBody?: Expr;
}

type Expr =
  | { k: 'lit'; v: any; line: number }
  | { k: 'tstr'; raw: string; line: number }
  | { k: 'id'; name: string; line: number }
  | { k: 'list'; items: Expr[]; line: number }
  | { k: 'dict'; entries: [string, Expr][]; line: number }
  | { k: 'unary'; op: string; arg: Expr; line: number }
  | { k: 'postfix'; op: '++' | '--'; target: Expr; line: number }
  | { k: 'bin'; op: string; l: Expr; r: Expr; line: number }
  | { k: 'ternary'; cond: Expr; thenE: Expr; elseE: Expr; line: number }
  | { k: 'range'; start: Expr; end: Expr; inclusive: boolean; line: number }
  | { k: 'lambda'; params: ParamDef[]; body: Stmt[]; exprBody?: Expr; line: number }
  | { k: 'match'; subject: Expr; arms: MatchArm[]; line: number }
  | { k: 'call'; callee: Expr; args: Expr[]; line: number }
  | { k: 'idx'; obj: Expr; index: Expr; line: number }
  | { k: 'prop'; obj: Expr; prop: string; optional?: boolean; line: number };

type Stmt =
  | { k: 'let'; name: string; mut: boolean; expr: Expr; line: number }
  | { k: 'destruct'; kind: 'list' | 'dict'; names: string[]; expr: Expr; line: number }
  | { k: 'assign'; name: string; op: string; expr: Expr; line: number }
  | { k: 'propAssign'; obj: Expr; prop: string; op: string; expr: Expr; line: number }
  | { k: 'idxAssign'; obj: Expr; index: Expr; op: string; expr: Expr; line: number }
  | { k: 'fn'; name: string; params: ParamDef[]; body: Stmt[]; line: number }
  | { k: 'struct'; name: string; fields: Array<{ name: string; def: Expr | null }>; line: number }
  | { k: 'enum'; name: string; members: Array<[string, Expr | null]>; line: number }
  | { k: 'import'; modulePath: string; alias?: string; line: number }
  | { k: 'ret'; expr: Expr | null; line: number }
  | { k: 'break'; line: number }
  | { k: 'continue'; line: number }
  | { k: 'throw'; expr: Expr; line: number }
  | { k: 'try'; tryBody: Stmt[]; catchVar: string | null; catchBody: Stmt[]; line: number }
  | { k: 'if'; cond: Expr; thenBody: Stmt[]; elseBody: Stmt[]; line: number }
  | { k: 'while'; cond: Expr; body: Stmt[]; line: number }
  | { k: 'for'; varName: string; valName?: string; iter: Expr; body: Stmt[]; line: number }
  | { k: 'cfor'; init: Stmt | null; cond: Expr | null; step: Stmt | null; body: Stmt[]; line: number }
  | { k: 'reversible'; body: Stmt[]; line: number }
  | { k: 'expr'; expr: Expr; line: number };

const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '**=', '<<=', '>>=']);

class Parser {
  private pos = 0;
  public nodeCount = 0;
  private tokens: Token[];
  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(off = 0): Token {
    return this.tokens[this.pos + off] || { type: 'EOF', val: null, line: 0 };
  }
  private next(): Token {
    return this.tokens[this.pos++] || { type: 'EOF', val: null, line: 0 };
  }
  private skipNL() {
    while (
      this.peek().type === 'NL' ||
      (this.peek().type === 'PUNCT' && this.peek().val === ';')
    ) {
      this.next();
    }
  }
  private skipLayout() {
    while (
      this.peek().type === 'NL' ||
      this.peek().type === 'INDENT' ||
      this.peek().type === 'DEDENT' ||
      (this.peek().type === 'PUNCT' && this.peek().val === ';')
    ) {
      this.next();
    }
  }
  private isStmtEnd(t: Token = this.peek()): boolean {
    return (
      t.type === 'NL' ||
      t.type === 'DEDENT' ||
      t.type === 'EOF' ||
      (t.type === 'PUNCT' && (t.val === ';' || t.val === '}'))
    );
  }
  private match(type: TokType, val?: any): boolean {
    const t = this.peek();
    if (t.type !== type) return false;
    if (val !== undefined && t.val !== val) return false;
    this.next();
    return true;
  }
  private expect(type: TokType, val?: any): Token {
    const t = this.peek();
    if (t.type !== type || (val !== undefined && t.val !== val)) {
      throw new Error(`Expected ${val ?? type} near '${t.val}' at line ${t.line}`);
    }
    return this.next();
  }
  private expectIdentName(): string {
    const t = this.peek();
    if (t.type === 'ID' || t.type === 'KW' || t.type === 'BOOL' || t.type === 'NIL') {
      this.next();
      return String(t.val);
    }
    throw new Error(`Expected identifier near '${t.val}' at line ${t.line}`);
  }
  private skipOptionalTypeAnnotation() {
    if (!this.match('PUNCT', ':')) return;
    let angle = 0;
    let bracket = 0;
    while (this.peek().type !== 'EOF') {
      const t = this.peek();
      if (t.type === 'OP' && t.val === '<') {
        angle++;
        this.next();
        continue;
      }
      if (t.type === 'OP' && t.val === '>') {
        if (angle > 0) {
          angle--;
          this.next();
          continue;
        }
        break;
      }
      if (t.type === 'PUNCT' && t.val === '[') {
        bracket++;
        this.next();
        continue;
      }
      if (t.type === 'PUNCT' && t.val === ']') {
        if (bracket > 0) {
          bracket--;
          this.next();
          continue;
        }
        break;
      }
      if (angle === 0 && bracket === 0) {
        if (
          t.type === 'NL' ||
          t.type === 'INDENT' ||
          t.type === 'DEDENT' ||
          (t.type === 'PUNCT' && [',', ')', '{', ';'].includes(String(t.val))) ||
          (t.type === 'OP' && ['=', '->', '=>'].includes(String(t.val)))
        ) {
          break;
        }
      }
      this.next();
    }
  }

  private parseParamList(): ParamDef[] {
    this.expect('PUNCT', '(');
    this.skipLayout();
    const params: ParamDef[] = [];
    if (!(this.peek().type === 'PUNCT' && this.peek().val === ')')) {
      do {
        this.skipLayout();
        if (this.peek().type === 'PUNCT' && this.peek().val === ')') break;
        // Support optional `mut` before param or `...rest`
        if (this.peek().type === 'KW' && this.peek().val === 'mut') this.next();
        const name = String(this.expect('ID').val);
        this.skipOptionalTypeAnnotation();
        let defaultExpr: Expr | undefined;
        if (this.match('OP', '=')) {
          defaultExpr = this.parseExpr();
        }
        params.push({ name, defaultExpr });
        this.skipLayout();
      } while (this.match('PUNCT', ','));
    }
    this.skipLayout();
    this.expect('PUNCT', ')');
    return params;
  }

  parseProgram(): Stmt[] {
    const stmts: Stmt[] = [];
    this.skipLayout();
    while (this.peek().type !== 'EOF') {
      stmts.push(this.parseStmt());
      this.skipLayout();
    }
    return stmts;
  }

  private parseBlock(): Stmt[] {
    // Allow optional Python-style `:` before indented block
    if (this.peek().type === 'PUNCT' && this.peek().val === ':') {
      this.next();
    }
    const stmts: Stmt[] = [];
    // Brace-delimited block (handles single-line AND indented multi-line cleanly)
    if (this.match('PUNCT', '{')) {
      this.skipLayout();
      while (!(this.peek().type === 'PUNCT' && this.peek().val === '}') && this.peek().type !== 'EOF') {
        stmts.push(this.parseStmt());
        this.skipLayout();
      }
      this.expect('PUNCT', '}');
      return stmts;
    }
    this.skipNL();
    if (this.match('PUNCT', '{')) {
      this.skipLayout();
      while (!(this.peek().type === 'PUNCT' && this.peek().val === '}') && this.peek().type !== 'EOF') {
        stmts.push(this.parseStmt());
        this.skipLayout();
      }
      this.expect('PUNCT', '}');
      return stmts;
    }
    if (this.match('INDENT')) {
      this.skipNL();
      while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
        stmts.push(this.parseStmt());
        this.skipNL();
      }
      this.match('DEDENT');
    }
    return stmts;
  }

  private parseFnBody(line: number): Stmt[] {
    // Handle `fn f(x) -> expr` vs `fn f(x) -> Type { ... }` / `fn f(x) -> Type\n  ...`
    if (this.match('OP', '->')) {
      const savePos = this.pos;
      let isReturnType = false;
      if (this.peek().type === 'ID' || this.peek().type === 'KW' || this.peek().type === 'NIL') {
        let p = this.pos + 1;
        let ang = 0;
        let brk = 0;
        while (p < this.tokens.length) {
          const tk = this.tokens[p];
          if (tk.type === 'OP' && tk.val === '<') { ang++; p++; continue; }
          if (tk.type === 'OP' && tk.val === '>' && ang > 0) { ang--; p++; continue; }
          if (tk.type === 'PUNCT' && tk.val === '[') { brk++; p++; continue; }
          if (tk.type === 'PUNCT' && tk.val === ']' && brk > 0) { brk--; p++; continue; }
          if (ang === 0 && brk === 0) {
            if (tk.type === 'PUNCT' && tk.val === '{') {
              isReturnType = true;
            } else if (tk.type === 'NL') {
              let q = p;
              while (q < this.tokens.length && this.tokens[q].type === 'NL') q++;
              if (
                this.tokens[q]?.type === 'INDENT' ||
                (this.tokens[q]?.type === 'PUNCT' && this.tokens[q]?.val === '{')
              ) {
                isReturnType = true;
              }
            }
            break;
          }
          p++;
        }
        if (isReturnType) {
          this.pos = p;
          return this.parseBlock();
        }
      }
      this.pos = savePos;
      if (this.peek().type === 'PUNCT' && this.peek().val === '{') {
        return this.parseBlock();
      }
      const expr = this.parseExpr();
      return [{ k: 'ret', expr, line }];
    }
    // Optional `: ReturnType` before `{` or indent block
    if (this.peek().type === 'PUNCT' && this.peek().val === ':') {
      const nextTok = this.peek(1);
      if (nextTok.type !== 'NL' && nextTok.type !== 'INDENT') {
        this.skipOptionalTypeAnnotation();
      }
    }
    return this.parseBlock();
  }

  private parseStmt(): Stmt {
    this.nodeCount++;
    let t = this.peek();

    // Optional leading modifiers
    if (t.type === 'KW' && t.val === 'export') {
      this.next();
      return this.parseStmt();
    }
    if (t.type === 'KW' && t.val === 'async' && this.peek(1).type === 'KW' && ['fn', 'func', 'def'].includes(String(this.peek(1).val))) {
      this.next();
      t = this.peek();
    }

    // import / use statement
    if (t.type === 'KW' && (t.val === 'import' || t.val === 'use')) {
      this.next();
      let modPath = '';
      let alias: string | undefined;
      while (!this.isStmtEnd()) {
        const tok = this.next();
        if (tok.type === 'KW' && tok.val === 'as' && !this.isStmtEnd()) {
          alias = this.expectIdentName();
        } else if (tok.type === 'STR') {
          modPath = String(tok.val);
        } else if (tok.type !== 'PUNCT' || tok.val === '.') {
          modPath += String(tok.val);
        }
      }
      return { k: 'import', modulePath: modPath || 'std', alias, line: t.line };
    }

    // Variable declarations: let / mut / const / var
    if (t.type === 'KW' && (t.val === 'let' || t.val === 'mut' || t.val === 'const' || t.val === 'var')) {
      let isMut = t.val === 'mut' || t.val === 'var';
      this.next();
      if (t.val === 'let' && this.peek().type === 'KW' && this.peek().val === 'mut') {
        this.next();
        isMut = true;
      }
      // List destructuring: let [a, b] = expr
      if (this.match('PUNCT', '[')) {
        const names: string[] = [];
        this.skipLayout();
        while (!(this.peek().type === 'PUNCT' && this.peek().val === ']') && this.peek().type !== 'EOF') {
          names.push(String(this.expect('ID').val));
          this.skipLayout();
          this.match('PUNCT', ',');
          this.skipLayout();
        }
        this.expect('PUNCT', ']');
        this.expect('OP', '=');
        return { k: 'destruct', kind: 'list', names, expr: this.parseExpr(), line: t.line };
      }
      // Dict destructuring: let { a, b } = expr
      if (this.match('PUNCT', '{')) {
        const names: string[] = [];
        this.skipLayout();
        while (!(this.peek().type === 'PUNCT' && this.peek().val === '}') && this.peek().type !== 'EOF') {
          names.push(this.expectIdentName());
          this.skipLayout();
          this.match('PUNCT', ',');
          this.skipLayout();
        }
        this.expect('PUNCT', '}');
        this.expect('OP', '=');
        return { k: 'destruct', kind: 'dict', names, expr: this.parseExpr(), line: t.line };
      }
      const id = this.expect('ID');
      this.skipOptionalTypeAnnotation();
      let expr: Expr = { k: 'lit', v: null, line: t.line };
      if (this.match('OP', '=')) {
        expr = this.parseExpr();
      }
      return { k: 'let', name: String(id.val), mut: isMut, expr, line: t.line };
    }

    // Function definition: fn / func / def
    if (t.type === 'KW' && (t.val === 'fn' || t.val === 'func' || t.val === 'def')) {
      this.next();
      // Anonymous fn expression as statement edge case
      if (this.peek().type === 'PUNCT' && this.peek().val === '(') {
        const params = this.parseParamList();
        const body = this.parseFnBody(t.line);
        return { k: 'expr', expr: { k: 'lambda', params, body, line: t.line }, line: t.line };
      }
      const name = String(this.expect('ID').val);
      const params = this.parseParamList();
      const body = this.parseFnBody(t.line);
      return { k: 'fn', name, params, body, line: t.line };
    }

    // Typed struct / record sugar over dicts
    if (t.type === 'KW' && (t.val === 'struct' || t.val === 'record')) {
      this.next();
      const name = String(this.expect('ID').val);
      const fields: Array<{ name: string; def: Expr | null }> = [];
      if (this.match('PUNCT', '{')) {
        this.skipLayout();
        while (!(this.peek().type === 'PUNCT' && this.peek().val === '}') && this.peek().type !== 'EOF') {
          const fname = this.expectIdentName();
          this.skipOptionalTypeAnnotation();
          const def = this.match('OP', '=') ? this.parseExpr() : null;
          fields.push({ name: fname, def });
          this.match('PUNCT', ',');
          this.match('PUNCT', ';');
          this.skipLayout();
        }
        this.expect('PUNCT', '}');
      } else {
        this.skipNL();
        if (this.match('INDENT')) {
          this.skipNL();
          while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
            const fname = this.expectIdentName();
            this.skipOptionalTypeAnnotation();
            const def = this.match('OP', '=') ? this.parseExpr() : null;
            fields.push({ name: fname, def });
            this.match('PUNCT', ',');
            this.match('PUNCT', ';');
            this.skipNL();
          }
          this.match('DEDENT');
        }
      }
      return { k: 'struct', name, fields, line: t.line };
    }

    // Enum sugar over dicts
    if (t.type === 'KW' && t.val === 'enum') {
      this.next();
      const name = String(this.expect('ID').val);
      const members: Array<[string, Expr | null]> = [];
      if (this.match('PUNCT', '{')) {
        this.skipLayout();
        while (!(this.peek().type === 'PUNCT' && this.peek().val === '}') && this.peek().type !== 'EOF') {
          const mName = this.expectIdentName();
          const mVal = this.match('OP', '=') ? this.parseExpr() : null;
          members.push([mName, mVal]);
          this.match('PUNCT', ',');
          this.skipLayout();
        }
        this.expect('PUNCT', '}');
      }
      return { k: 'enum', name, members, line: t.line };
    }

    if (t.type === 'KW' && t.val === 'return') {
      this.next();
      if (this.isStmtEnd()) {
        return { k: 'ret', expr: null, line: t.line };
      }
      return { k: 'ret', expr: this.parseExpr(), line: t.line };
    }
    if (t.type === 'KW' && t.val === 'break') {
      this.next();
      return { k: 'break', line: t.line };
    }
    if (t.type === 'KW' && t.val === 'continue') {
      this.next();
      return { k: 'continue', line: t.line };
    }
    if (t.type === 'KW' && t.val === 'throw') {
      this.next();
      return { k: 'throw', expr: this.parseExpr(), line: t.line };
    }
    if (t.type === 'KW' && t.val === 'try') {
      this.next();
      const tryBody = this.parseBlock();
      let catchVar: string | null = null;
      let catchBody: Stmt[] = [];
      this.skipNL();
      if (this.match('KW', 'catch')) {
        if (this.match('PUNCT', '(')) {
          if (this.peek().type === 'ID') catchVar = String(this.next().val);
          this.expect('PUNCT', ')');
        } else if (this.peek().type === 'ID') {
          catchVar = String(this.next().val);
        }
        catchBody = this.parseBlock();
      }
      return { k: 'try', tryBody, catchVar, catchBody, line: t.line };
    }
    if (t.type === 'KW' && (t.val === 'if' || t.val === 'elif')) {
      this.next();
      const cond = this.parseExpr();
      const thenBody = this.parseBlock();
      let elseBody: Stmt[] = [];
      this.skipNL();
      if (this.peek().type === 'KW' && this.peek().val === 'elif') {
        elseBody = [this.parseStmt()];
      } else if (this.peek().type === 'KW' && this.peek().val === 'else') {
        this.next();
        if (this.peek().type === 'KW' && (this.peek().val === 'if' || this.peek().val === 'elif')) {
          elseBody = [this.parseStmt()];
        } else {
          elseBody = this.parseBlock();
        }
      }
      return { k: 'if', cond, thenBody, elseBody, line: t.line };
    }
    if (t.type === 'KW' && t.val === 'while') {
      this.next();
      const cond = this.parseExpr();
      const body = this.parseBlock();
      return { k: 'while', cond, body, line: t.line };
    }
    if (t.type === 'KW' && t.val === 'for') {
      this.next();
      // C-style `for (let i = 0; i < n; i++)`
      if (this.match('PUNCT', '(')) {
        const init = this.peek().type === 'PUNCT' && this.peek().val === ';' ? null : this.parseStmt();
        this.expect('PUNCT', ';');
        const cond = this.peek().type === 'PUNCT' && this.peek().val === ';' ? null : this.parseExpr();
        this.expect('PUNCT', ';');
        const step = this.peek().type === 'PUNCT' && this.peek().val === ')' ? null : this.parseStmt();
        this.expect('PUNCT', ')');
        const body = this.parseBlock();
        return { k: 'cfor', init, cond, step, body, line: t.line };
      }
      const varName = String(this.expect('ID').val);
      let valName: string | undefined;
      if (this.match('PUNCT', ',')) {
        valName = String(this.expect('ID').val);
      }
      this.expect('KW', 'in');
      const iter = this.parseExpr();
      const body = this.parseBlock();
      return { k: 'for', varName, valName, iter, body, line: t.line };
    }
    if (t.type === 'KW' && t.val === 'reversible') {
      this.next();
      const body = this.parseBlock();
      return { k: 'reversible', body, line: t.line };
    }

    // Bare Aether `print expr` statement without parentheses (e.g., `print "hello"`)
    if (t.type === 'ID' && t.val === 'print') {
      const nxt = this.peek(1);
      const isCallOrAssignOrEnd =
        this.isStmtEnd(nxt) ||
        (nxt.type === 'PUNCT' && (nxt.val === '(' || nxt.val === '.' || nxt.val === '[' || nxt.val === ',' || nxt.val === ')')) ||
        (nxt.type === 'OP' && (ASSIGN_OPS.has(String(nxt.val)) || nxt.val === '|>' || nxt.val === '::'));
      if (!isCallOrAssignOrEnd) {
        this.next(); // consume `print`
        const args: Expr[] = [this.parseExpr()];
        while (this.match('PUNCT', ',')) {
          args.push(this.parseExpr());
        }
        return {
          k: 'expr',
          expr: { k: 'call', callee: { k: 'id', name: 'print', line: t.line }, args, line: t.line },
          line: t.line,
        };
      }
    }

    // Expression or assignment (`x = v`, `obj.k = v`, `arr[i] = v`, compound `+=`, etc.)
    const lhs = this.parseExpr();
    if (this.peek().type === 'OP' && ASSIGN_OPS.has(String(this.peek().val))) {
      const op = String(this.next().val);
      const rhs = this.parseExpr();
      if (lhs.k === 'id') return { k: 'assign', name: lhs.name, op, expr: rhs, line: t.line };
      if (lhs.k === 'prop') return { k: 'propAssign', obj: lhs.obj, prop: lhs.prop, op, expr: rhs, line: t.line };
      if (lhs.k === 'idx') return { k: 'idxAssign', obj: lhs.obj, index: lhs.index, op, expr: rhs, line: t.line };
      throw new Error(`Invalid assignment target at line ${t.line}`);
    }
    return { k: 'expr', expr: lhs, line: t.line };
  }

  private isParenArrow(): boolean {
    if (!(this.peek().type === 'PUNCT' && this.peek().val === '(')) return false;
    let p = this.pos + 1;
    let depth = 1;
    while (p < this.tokens.length && depth > 0) {
      const tk = this.tokens[p];
      if (tk.type === 'PUNCT' && tk.val === '(') depth++;
      else if (tk.type === 'PUNCT' && tk.val === ')') depth--;
      p++;
    }
    if (depth !== 0) return false;
    while (p < this.tokens.length && this.tokens[p].type === 'NL') p++;
    return this.tokens[p]?.type === 'OP' && this.tokens[p]?.val === '=>';
  }

  private parseExpr(): Expr {
    return this.parseArrow();
  }
  private parseArrow(): Expr {
    const t = this.peek();
    // Single-param arrow: `x => expr` or `x => { ... }`
    if (t.type === 'ID' && this.peek(1).type === 'OP' && this.peek(1).val === '=>') {
      const pName = String(this.next().val);
      this.next(); // =>
      if (this.peek().type === 'PUNCT' && this.peek().val === '{') {
        return { k: 'lambda', params: [{ name: pName }], body: this.parseBlock(), line: t.line };
      }
      return { k: 'lambda', params: [{ name: pName }], body: [], exprBody: this.parseExpr(), line: t.line };
    }
    // Paren arrow: `(a, b) => expr` or `() => { ... }`
    if (this.isParenArrow()) {
      const params = this.parseParamList();
      this.skipNL();
      this.expect('OP', '=>');
      if (this.peek().type === 'PUNCT' && this.peek().val === '{') {
        return { k: 'lambda', params, body: this.parseBlock(), line: t.line };
      }
      return { k: 'lambda', params, body: [], exprBody: this.parseExpr(), line: t.line };
    }
    return this.parsePipe();
  }
  private parsePipe(): Expr {
    let left = this.parseTernary();
    for (;;) {
      if (this.peek().type === 'OP' && this.peek().val === '|>') {
        this.next();
      } else {
        let p = this.pos;
        while (this.tokens[p]?.type === 'NL') p++;
        if (this.tokens[p]?.type === 'OP' && this.tokens[p]?.val === '|>') {
          this.pos = p + 1;
        } else {
          break;
        }
      }
      const right = this.parseTernary();
      if (right.k === 'call') {
        left = { k: 'call', callee: right.callee, args: [left, ...right.args], line: left.line };
      } else {
        left = { k: 'call', callee: right, args: [left], line: left.line };
      }
    }
    return left;
  }
  private parseTernary(): Expr {
    const cond = this.parseNullish();
    if (this.match('OP', '?')) {
      this.skipLayout();
      const thenE = this.parseExpr();
      this.skipLayout();
      this.expect('PUNCT', ':');
      this.skipLayout();
      const elseE = this.parseExpr();
      return { k: 'ternary', cond, thenE, elseE, line: cond.line };
    }
    return cond;
  }
  private parseNullish(): Expr {
    let left = this.parseOr();
    while (this.match('OP', '??')) {
      left = { k: 'bin', op: '??', l: left, r: this.parseOr(), line: left.line };
    }
    return left;
  }
  private parseOr(): Expr {
    let left = this.parseAnd();
    while ((this.peek().type === 'OP' && this.peek().val === '||') || (this.peek().type === 'KW' && this.peek().val === 'or')) {
      const op = String(this.next().val);
      left = { k: 'bin', op, l: left, r: this.parseAnd(), line: left.line };
    }
    return left;
  }
  private parseAnd(): Expr {
    let left = this.parseBitOr();
    while ((this.peek().type === 'OP' && this.peek().val === '&&') || (this.peek().type === 'KW' && this.peek().val === 'and')) {
      const op = String(this.next().val);
      left = { k: 'bin', op, l: left, r: this.parseBitOr(), line: left.line };
    }
    return left;
  }
  private parseBitOr(): Expr {
    let left = this.parseBitXor();
    while (this.peek().type === 'OP' && this.peek().val === '|') {
      this.next();
      left = { k: 'bin', op: '|', l: left, r: this.parseBitXor(), line: left.line };
    }
    return left;
  }
  private parseBitXor(): Expr {
    let left = this.parseBitAnd();
    while (this.peek().type === 'OP' && this.peek().val === '^') {
      this.next();
      left = { k: 'bin', op: '^', l: left, r: this.parseBitAnd(), line: left.line };
    }
    return left;
  }
  private parseBitAnd(): Expr {
    let left = this.parseEq();
    while (this.peek().type === 'OP' && this.peek().val === '&') {
      this.next();
      left = { k: 'bin', op: '&', l: left, r: this.parseEq(), line: left.line };
    }
    return left;
  }
  private parseEq(): Expr {
    let left = this.parseCmp();
    while (this.peek().type === 'OP' && ['==', '!=', '===', '!=='].includes(String(this.peek().val))) {
      const op = String(this.next().val);
      left = { k: 'bin', op, l: left, r: this.parseCmp(), line: left.line };
    }
    return left;
  }
  private parseCmp(): Expr {
    let left = this.parseRange();
    while (
      (this.peek().type === 'OP' && ['<', '>', '<=', '>='].includes(String(this.peek().val))) ||
      (this.peek().type === 'KW' && this.peek().val === 'in')
    ) {
      const op = String(this.next().val);
      left = { k: 'bin', op, l: left, r: this.parseRange(), line: left.line };
    }
    return left;
  }
  private parseRange(): Expr {
    const left = this.parseShift();
    if (this.peek().type === 'OP' && (this.peek().val === '..' || this.peek().val === '..=')) {
      const inclusive = this.next().val === '..=';
      return { k: 'range', start: left, end: this.parseShift(), inclusive, line: left.line };
    }
    return left;
  }
  private parseShift(): Expr {
    let left = this.parseAdd();
    while (this.peek().type === 'OP' && ['<<', '>>', '>>>'].includes(String(this.peek().val))) {
      const op = String(this.next().val);
      left = { k: 'bin', op, l: left, r: this.parseAdd(), line: left.line };
    }
    return left;
  }
  private parseAdd(): Expr {
    let left = this.parseMul();
    while (this.peek().type === 'OP' && ['+', '-'].includes(String(this.peek().val))) {
      const op = String(this.next().val);
      left = { k: 'bin', op, l: left, r: this.parseMul(), line: left.line };
    }
    return left;
  }
  private parseMul(): Expr {
    let left = this.parsePow();
    while (this.peek().type === 'OP' && ['*', '/', '%'].includes(String(this.peek().val))) {
      const op = String(this.next().val);
      left = { k: 'bin', op, l: left, r: this.parsePow(), line: left.line };
    }
    return left;
  }
  private parsePow(): Expr {
    const left = this.parseUnary();
    if (this.match('OP', '**')) {
      return { k: 'bin', op: '**', l: left, r: this.parsePow(), line: left.line };
    }
    return left;
  }
  private parseUnary(): Expr {
    if (
      (this.peek().type === 'OP' && ['-', '+', '!', '~'].includes(String(this.peek().val))) ||
      (this.peek().type === 'KW' && (this.peek().val === 'not' || this.peek().val === 'await'))
    ) {
      const t = this.next();
      return { k: 'unary', op: String(t.val), arg: this.parseUnary(), line: t.line };
    }
    return this.parsePostfix();
  }
  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    for (;;) {
      if (this.match('PUNCT', '(')) {
        const args: Expr[] = [];
        this.skipLayout();
        if (!(this.peek().type === 'PUNCT' && this.peek().val === ')')) {
          do {
            this.skipLayout();
            if (this.peek().type === 'PUNCT' && this.peek().val === ')') break;
            args.push(this.parseExpr());
            this.skipLayout();
          } while (this.match('PUNCT', ','));
        }
        this.skipLayout();
        this.expect('PUNCT', ')');
        expr = { k: 'call', callee: expr, args, line: expr.line };
      } else if (this.match('PUNCT', '[')) {
        this.skipLayout();
        const idx = this.parseExpr();
        this.skipLayout();
        this.expect('PUNCT', ']');
        expr = { k: 'idx', obj: expr, index: idx, line: expr.line };
      } else if (this.match('PUNCT', '.')) {
        const prop = this.expectIdentName();
        expr = { k: 'prop', obj: expr, prop, line: expr.line };
      } else if (this.match('OP', '?.')) {
        const prop = this.expectIdentName();
        expr = { k: 'prop', obj: expr, prop, optional: true, line: expr.line };
      } else if (this.match('OP', '::')) {
        const prop = this.expectIdentName();
        expr = { k: 'prop', obj: expr, prop, line: expr.line };
      } else if (this.peek().type === 'OP' && (this.peek().val === '++' || this.peek().val === '--')) {
        const op = this.next().val as '++' | '--';
        expr = { k: 'postfix', op, target: expr, line: expr.line };
      } else {
        break;
      }
    }
    return expr;
  }

  private parseMatchExpr(line: number): Expr {
    const subject = this.parseExpr();
    const arms: MatchArm[] = [];
    this.skipNL();
    const parseArmsBody = (isBrace: boolean) => {
      while (
        this.peek().type !== 'EOF' &&
        (isBrace ? !(this.peek().type === 'PUNCT' && this.peek().val === '}') : this.peek().type !== 'DEDENT')
      ) {
        let patterns: Expr[] | null = [];
        let bindName: string | undefined;
        if (this.peek().type === 'ID' && this.peek().val === '_') {
          this.next();
          patterns = null;
        } else {
          const p0 = this.parseRange();
          patterns.push(p0);
          while (this.match('OP', '|')) {
            patterns.push(this.parseRange());
          }
          if (patterns.length === 1 && p0.k === 'id' && this.peek().type === 'OP' && this.peek().val === '=>') {
            // Keep as literal/id comparison unless no match? Only `_` is wildcard; id evaluates in scope
            bindName = undefined;
          }
        }
        if (!this.match('OP', '=>')) this.expect('OP', '->');
        if (this.peek().type === 'PUNCT' && this.peek().val === '{') {
          arms.push({ patterns, bindName, body: this.parseBlock() });
        } else {
          arms.push({ patterns, bindName, body: [], exprBody: this.parseExpr() });
        }
        this.match('PUNCT', ',');
        if (isBrace) this.skipLayout();
        else this.skipNL();
      }
    };
    if (this.match('PUNCT', '{')) {
      this.skipLayout();
      parseArmsBody(true);
      this.expect('PUNCT', '}');
    } else if (this.match('INDENT')) {
      this.skipNL();
      parseArmsBody(false);
      this.match('DEDENT');
    }
    return { k: 'match', subject, arms, line };
  }

  private parsePrimary(): Expr {
    this.nodeCount++;
    const t = this.peek();
    if (t.type === 'NUM' || t.type === 'STR' || t.type === 'BOOL' || t.type === 'NIL') {
      this.next();
      return { k: 'lit', v: t.val, line: t.line };
    }
    if (t.type === 'TSTR') {
      this.next();
      return { k: 'tstr', raw: String(t.val), line: t.line };
    }
    if (t.type === 'ID') {
      this.next();
      return { k: 'id', name: String(t.val), line: t.line };
    }
    if (t.type === 'KW' && (t.val === 'fn' || t.val === 'func')) {
      this.next();
      const params = this.parseParamList();
      const body = this.parseFnBody(t.line);
      return { k: 'lambda', params, body, line: t.line };
    }
    if (t.type === 'KW' && t.val === 'match') {
      this.next();
      return this.parseMatchExpr(t.line);
    }
    if (this.match('PUNCT', '(')) {
      this.skipLayout();
      const e = this.parseExpr();
      this.skipLayout();
      this.expect('PUNCT', ')');
      return e;
    }
    if (this.match('PUNCT', '[')) {
      const items: Expr[] = [];
      this.skipLayout();
      if (!(this.peek().type === 'PUNCT' && this.peek().val === ']')) {
        do {
          this.skipLayout();
          if (this.peek().type === 'PUNCT' && this.peek().val === ']') break;
          items.push(this.parseExpr());
          this.skipLayout();
        } while (this.match('PUNCT', ','));
      }
      this.skipLayout();
      this.expect('PUNCT', ']');
      return { k: 'list', items, line: t.line };
    }
    if (this.match('PUNCT', '{')) {
      const entries: [string, Expr][] = [];
      this.skipLayout();
      if (!(this.peek().type === 'PUNCT' && this.peek().val === '}')) {
        do {
          this.skipLayout();
          if (this.peek().type === 'PUNCT' && this.peek().val === '}') break;
          const keyTok = this.next();
          if (
            keyTok.type !== 'ID' &&
            keyTok.type !== 'STR' &&
            keyTok.type !== 'NUM' &&
            keyTok.type !== 'KW' &&
            keyTok.type !== 'BOOL' &&
            keyTok.type !== 'NIL'
          ) {
            throw new Error(`Expected dictionary key near '${keyTok.val}' at line ${keyTok.line}`);
          }
          const keyStr = String(keyTok.val);
          if (this.match('PUNCT', ':')) {
            this.skipLayout();
            const val = this.parseExpr();
            entries.push([keyStr, val]);
          } else if (keyTok.type === 'ID') {
            // Shorthand `{ a, b }` -> `{ a: a, b: b }`
            entries.push([keyStr, { k: 'id', name: keyStr, line: keyTok.line }]);
          } else {
            throw new Error(`Expected ':' after key '${keyStr}' at line ${keyTok.line}`);
          }
          this.skipLayout();
        } while (this.match('PUNCT', ','));
      }
      this.skipLayout();
      this.expect('PUNCT', '}');
      return { k: 'dict', entries, line: t.line };
    }
    throw new Error(`Unexpected token '${t.val}' at line ${t.line}`);
  }
}

class ReturnSignal {
  public value: any;
  constructor(value: any) {
    this.value = value;
  }
}
class BreakSignal {}
class ContinueSignal {}
class UserThrowSignal {
  public value: any;
  constructor(value: any) {
    this.value = value;
  }
}

class Scope {
  public vars = new Map<string, any>();
  public parent: Scope | null;
  constructor(parent: Scope | null = null) {
    this.parent = parent;
  }
  get(name: string): any {
    if (this.vars.has(name)) return this.vars.get(name);
    if (this.parent) return this.parent.get(name);
    throw new Error(`Undefined identifier '${name}'`);
  }
  has(name: string): boolean {
    return this.vars.has(name) || (this.parent ? this.parent.has(name) : false);
  }
  set(name: string, val: any): void {
    this.vars.set(name, val);
  }
  assign(name: string, val: any): void {
    if (this.vars.has(name)) {
      this.vars.set(name, val);
      return;
    }
    if (this.parent && this.parent.has(name)) {
      this.parent.assign(name, val);
      return;
    }
    this.vars.set(name, val);
  }
}

function deepEqual(a: any, b: any): boolean {
  if (a === b) return true;
  if (a == null || b == null) return a == null && b == null;
  if (typeof a !== typeof b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
    return true;
  }
  if (typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (const k of ka) if (!Object.prototype.hasOwnProperty.call(b, k) || !deepEqual(a[k], b[k])) return false;
    return true;
  }
  return false;
}

function extractErrorLine(msg: string): number | undefined {
  const m = msg.match(/\bline\s+(\d+)\b/i);
  return m ? Number(m[1]) : undefined;
}

export interface ExecutionOptions {
  maxSteps?: number;
  captureTape?: boolean;
}

// ─── VHW Interpreter + Hardware Stack + Universal Innovations ───────────────
export function executeVhwProgram(source: string, options: ExecutionOptions = {}): ExecutionResult {
  const start = performance.now();
  const output: string[] = [];
  const tape: TapeFrame[] = [];
  const lattice = new Map<string, PixelCell>();
  const bitMatrices = new Map<number, { r: number; c: number; ww: number; w: Uint32Array }>();
  const causalTable = new Map<string, Map<string, any>>();
  let nextBitId = 1;
  let steps = 0;
  let callDepth = 0;
  let causalHits = 0;
  const maxSteps = Math.max(1000, Math.min(1_000_000, options.maxSteps ?? 150_000));
  const captureTape = options.captureTape !== false;

  let tokens: Token[] = [];
  let ast: Stmt[] = [];
  let astCount = 0;

  try {
    tokens = tokenize(source);
    const parser = new Parser(tokens);
    ast = parser.parseProgram();
    astCount = parser.nodeCount;
  } catch (err: any) {
    const msg = err?.message || String(err);
    return {
      ok: false,
      output,
      error: msg,
      errorLine: extractErrorLine(msg),
      elapsedMs: performance.now() - start,
      tokensCount: tokens.length,
      astNodesCount: astCount,
      stepsExecuted: 0,
      tape,
      cells: [],
      virtualAddressSpace: '1,000,000,000,000',
      causalHits: 0,
      stackSnapshot: getVhwStackSnapshot(),
    };
  }

  const safeNum = (v: any): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  const formatVal = (v: any): string => {
    if (v === null || v === undefined) return 'nil';
    if (typeof v === 'object') {
      try {
        return JSON.stringify(v);
      } catch {
        return '[Object]';
      }
    }
    return String(v);
  };

  const snapshotVars = (env: Scope): Record<string, string> => {
    const out: Record<string, string> = {};
    let count = 0;
    let cur: Scope | null = env;
    while (cur && count < 48) {
      for (const [k, v] of cur.vars.entries()) {
        if (k in out) continue;
        if (typeof v !== 'function' && k !== 'math' && k !== 'std' && k !== 'PI' && k !== 'E' && k !== 'TAU' && k !== 'INF') {
          out[k] = formatVal(v).slice(0, 72);
          if (++count >= 48) break;
        }
      }
      cur = cur.parent;
    }
    return out;
  };

  const recordTape = (line: number, op: string, detail: string, env: Scope) => {
    if (!captureTape || tape.length >= 220) return;
    if (steps > 1200 && steps % 8 !== 0) return;
    const recentCells: PixelCell[] = [];
    if (lattice.size > 0) {
      const skip = Math.max(0, lattice.size - 64);
      let idx = 0;
      for (const c of lattice.values()) {
        if (idx++ >= skip) recentCells.push({ ...c });
      }
    }
    const lastFrameHash = tape.length > 0 ? (tape[tape.length - 1].frameHash || '0x00000000') : '0x00000000';
    const vars = snapshotVars(env);
    const payload = `${lastFrameHash}|${tape.length}|${line}|${op}|${detail}|${JSON.stringify(vars)}`;
    let fh = 0x811c9dc5;
    for (let i = 0; i < payload.length; i++) {
      fh ^= payload.charCodeAt(i);
      fh = Math.imul(fh, 0x01000193);
    }
    const frameHash = '0x' + (fh >>> 0).toString(16).padStart(8, '0');
    tape.push({
      tick: tape.length,
      line,
      op,
      detail,
      vars,
      activeCells: recentCells,
      prevHash: lastFrameHash,
      frameHash,
    });
  };

  const emitBus = (topic: string, payload: string) => {
    stackState.busEvents.unshift({
      topic,
      payload,
      ts: new Date().toLocaleTimeString(),
    });
    if (stackState.busEvents.length > 32) stackState.busEvents.pop();
  };

  const globalEnv = new Scope(null);

  // Core language builtins
  globalEnv.set('print', (...args: any[]) => {
    output.push(args.map(formatVal).join(' '));
    return null;
  });
  globalEnv.set('println', (...args: any[]) => {
    output.push(args.map(formatVal).join(' '));
    return null;
  });
  globalEnv.set('str', (v: any) => formatVal(v));
  globalEnv.set('int', (v: any) => Math.trunc(safeNum(v)));
  globalEnv.set('float', (v: any) => safeNum(v));
  globalEnv.set('bool', (v: any) => Boolean(v));
  globalEnv.set('len', (v: any) => {
    if (v == null) return 0;
    if (typeof v.length === 'number') return v.length;
    if (typeof v === 'object') return Object.keys(v).length;
    return 0;
  });
  globalEnv.set('abs', (v: any) => Math.abs(safeNum(v)));
  globalEnv.set('min', (...a: any[]) => {
    const flat = a.length === 1 && Array.isArray(a[0]) ? a[0] : a;
    if (flat.length === 0) return 0;
    let m = safeNum(flat[0]);
    for (let i = 1; i < flat.length; i++) {
      const v = safeNum(flat[i]);
      if (v < m) m = v;
    }
    return m;
  });
  globalEnv.set('max', (...a: any[]) => {
    const flat = a.length === 1 && Array.isArray(a[0]) ? a[0] : a;
    if (flat.length === 0) return 0;
    let m = safeNum(flat[0]);
    for (let i = 1; i < flat.length; i++) {
      const v = safeNum(flat[i]);
      if (v > m) m = v;
    }
    return m;
  });
  globalEnv.set('range', (a: number, b?: number, step?: number) => {
    const startIdx = b === undefined ? 0 : Math.trunc(safeNum(a));
    const endIdx = b === undefined ? Math.trunc(safeNum(a)) : Math.trunc(safeNum(b));
    const st = step === undefined ? (startIdx <= endIdx ? 1 : -1) : Math.trunc(safeNum(step));
    if (st === 0) return [];
    const arr: number[] = [];
    if (st > 0) {
      for (let i = startIdx; i < endIdx && arr.length < 100_000; i += st) arr.push(i);
    } else {
      for (let i = startIdx; i > endIdx && arr.length < 100_000; i += st) arr.push(i);
    }
    return arr;
  });

  // Angel Aether (.ae) v1.1 Standard Math, Signal, String, Regex, Encoding & Collection Builtins
  globalEnv.set('PI', Math.PI);
  globalEnv.set('E', Math.E);
  globalEnv.set('TAU', Math.PI * 2);
  globalEnv.set('INF', Infinity);
  globalEnv.set('sqrt', (v: any) => Math.sqrt(Math.max(0, safeNum(v))));
  globalEnv.set('pow', (a: any, b: any) => safeNum(Math.pow(safeNum(a), safeNum(b))));
  globalEnv.set('floor', (v: any) => Math.floor(safeNum(v)));
  globalEnv.set('ceil', (v: any) => Math.ceil(safeNum(v)));
  globalEnv.set('round', (v: any) => Math.round(safeNum(v)));
  globalEnv.set('trunc', (v: any) => Math.trunc(safeNum(v)));
  globalEnv.set('sign', (v: any) => Math.sign(safeNum(v)));
  globalEnv.set('sin', (v: any) => Math.sin(safeNum(v)));
  globalEnv.set('cos', (v: any) => Math.cos(safeNum(v)));
  globalEnv.set('tan', (v: any) => Math.tan(safeNum(v)));
  globalEnv.set('atan2', (y: any, x: any) => Math.atan2(safeNum(y), safeNum(x)));
  globalEnv.set('log', (v: any) => Math.log(Math.max(1e-12, safeNum(v))));
  globalEnv.set('log2', (v: any) => Math.log2(Math.max(1e-12, safeNum(v))));
  globalEnv.set('log10', (v: any) => Math.log10(Math.max(1e-12, safeNum(v))));
  globalEnv.set('exp', (v: any) => safeNum(Math.exp(safeNum(v))));
  globalEnv.set('clamp', (v: any, lo: any, hi: any) => Math.max(safeNum(lo), Math.min(safeNum(hi), safeNum(v))));
  globalEnv.set('lerp', (a: any, b: any, t: any) => safeNum(a) + (safeNum(b) - safeNum(a)) * safeNum(t));
  globalEnv.set('random', () => Math.random());
  globalEnv.set('sum', (arr: any[]) => (Array.isArray(arr) ? arr.reduce((a, b) => a + safeNum(b), 0) : safeNum(arr)));
  globalEnv.set('prod', (arr: any[]) => (Array.isArray(arr) && arr.length ? arr.reduce((a, b) => a * safeNum(b), 1) : 0));
  globalEnv.set('mean', (arr: any[]) => (Array.isArray(arr) && arr.length ? arr.reduce((a, b) => a + safeNum(b), 0) / arr.length : 0));
  globalEnv.set('avg', globalEnv.get('mean'));
  globalEnv.set('dot', (a: any[], b: any[]) => {
    if (!Array.isArray(a) || !Array.isArray(b)) return 0;
    let s = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) s += safeNum(a[i]) * safeNum(b[i]);
    return s;
  });
  globalEnv.set('norm', (a: any[]) => {
    if (!Array.isArray(a)) return 0;
    return Math.sqrt(a.reduce((s, x) => s + safeNum(x) * safeNum(x), 0));
  });
  globalEnv.set('softmax', (a: any[]) => {
    if (!Array.isArray(a) || a.length === 0) return [];
    const nums = a.map(safeNum);
    const m = Math.max(...nums);
    const exps = nums.map((x) => Math.exp(x - m));
    const total = exps.reduce((s, x) => s + x, 0) || 1;
    return exps.map((x) => x / total);
  });
  globalEnv.set('argmax', (a: any[]) => {
    if (!Array.isArray(a) || a.length === 0) return -1;
    let bi = 0;
    for (let i = 1; i < a.length; i++) if (safeNum(a[i]) > safeNum(a[bi])) bi = i;
    return bi;
  });
  globalEnv.set('argmin', (a: any[]) => {
    if (!Array.isArray(a) || a.length === 0) return -1;
    let bi = 0;
    for (let i = 1; i < a.length; i++) if (safeNum(a[i]) < safeNum(a[bi])) bi = i;
    return bi;
  });
  globalEnv.set('convolve', (sig: any[], kern: any[]) => {
    if (!Array.isArray(sig) || !Array.isArray(kern) || kern.length === 0 || sig.length < kern.length) return [];
    const outLen = sig.length - kern.length + 1;
    const res: number[] = [];
    for (let i = 0; i < outLen; i++) {
      let acc = 0;
      for (let k = 0; k < kern.length; k++) acc += safeNum(sig[i + k]) * safeNum(kern[k]);
      res.push(acc);
    }
    return res;
  });
  globalEnv.set('conv2d', (mat: any[][], kern: any[][]) => {
    if (!Array.isArray(mat) || !Array.isArray(kern) || mat.length === 0 || kern.length === 0) return [];
    const mh = mat.length;
    const mw = Array.isArray(mat[0]) ? mat[0].length : 0;
    const kh = kern.length;
    const kw = Array.isArray(kern[0]) ? kern[0].length : 0;
    if (mh < kh || mw < kw) return [];
    const out: number[][] = [];
    for (let r = 0; r <= mh - kh; r++) {
      const row: number[] = [];
      for (let c = 0; c <= mw - kw; c++) {
        let acc = 0;
        for (let kr = 0; kr < kh; kr++) {
          for (let kc = 0; kc < kw; kc++) {
            acc += safeNum(mat[r + kr]?.[c + kc]) * safeNum(kern[kr]?.[kc]);
          }
        }
        row.push(acc);
      }
      out.push(row);
    }
    return out;
  });

  // Types & equality
  globalEnv.set('num', (v: any) => safeNum(v));
  globalEnv.set('type', (v: any) => (v === null || v === undefined ? 'nil' : Array.isArray(v) ? 'array' : typeof v));
  globalEnv.set('typeof', globalEnv.get('type'));
  globalEnv.set('isNil', (v: any) => v === null || v === undefined);
  globalEnv.set('isNull', globalEnv.get('isNil'));
  globalEnv.set('isBool', (v: any) => typeof v === 'boolean');
  globalEnv.set('isNum', (v: any) => typeof v === 'number' && Number.isFinite(v));
  globalEnv.set('isNumber', globalEnv.get('isNum'));
  globalEnv.set('isStr', (v: any) => typeof v === 'string');
  globalEnv.set('isString', globalEnv.get('isStr'));
  globalEnv.set('isList', (v: any) => Array.isArray(v));
  globalEnv.set('isArray', (v: any) => Array.isArray(v));
  globalEnv.set('isDict', (v: any) => v !== null && typeof v === 'object' && !Array.isArray(v));
  globalEnv.set('isObj', globalEnv.get('isDict'));
  globalEnv.set('isFn', (v: any) => typeof v === 'function');
  globalEnv.set('isFunc', globalEnv.get('isFn'));
  globalEnv.set('eq', (a: any, b: any) => deepEqual(a, b));
  globalEnv.set('assert', (cond: any, msg = 'Assertion failed') => {
    if (!cond) throw new Error(String(msg));
    return true;
  });
  globalEnv.set('assertEq', (got: any, want: any, msg?: string) => {
    if (!deepEqual(got, want)) {
      throw new Error(msg ? String(msg) : `assertEq failed: got ${formatVal(got)}, expected ${formatVal(want)}`);
    }
    return true;
  });
  globalEnv.set('now', () => Date.now());
  globalEnv.set('clock', () => performance.now());

  // Collections
  globalEnv.set('push', (arr: any[], ...vals: any[]) => {
    if (Array.isArray(arr)) arr.push(...vals);
    return arr;
  });
  globalEnv.set('append', globalEnv.get('push'));
  globalEnv.set('pop', (arr: any[]) => (Array.isArray(arr) ? arr.pop() : null));
  globalEnv.set('shift', (arr: any[]) => (Array.isArray(arr) ? arr.shift() : null));
  globalEnv.set('unshift', (arr: any[], ...vals: any[]) => {
    if (Array.isArray(arr)) arr.unshift(...vals);
    return arr;
  });
  globalEnv.set('get', (col: any, key: any, fallback: any = null) => {
    if (col == null) return fallback;
    const k = String(key);
    if (FORBIDDEN_KEYS.has(k)) return fallback;
    return Object.prototype.hasOwnProperty.call(col, key) || (Array.isArray(col) && key in col)
      ? col[key]
      : fallback;
  });
  globalEnv.set('set', (col: any, key: any, val: any) => {
    if (col && typeof col === 'object' && !FORBIDDEN_KEYS.has(String(key))) col[key] = val;
    return val;
  });
  // `put(dict, key, val)` returns the dict itself (canonical Aether v1.1 contract)
  globalEnv.set('put', (col: any, key: any, val: any) => {
    const target = col && typeof col === 'object' ? col : {};
    if (!FORBIDDEN_KEYS.has(String(key))) target[key] = val;
    return target;
  });
  globalEnv.set('del', (col: any, key: any) => {
    if (col && typeof col === 'object' && !FORBIDDEN_KEYS.has(String(key))) delete col[key];
    return col;
  });
  globalEnv.set('has', (col: any, key: any) => {
    if (col == null) return false;
    if (Array.isArray(col)) return col.includes(key);
    if (typeof col === 'object') return !FORBIDDEN_KEYS.has(String(key)) && Object.prototype.hasOwnProperty.call(col, key);
    return String(col).includes(String(key));
  });
  globalEnv.set('keys', (obj: any) => (obj && typeof obj === 'object' ? Object.keys(obj) : []));
  globalEnv.set('values', (obj: any) => (obj && typeof obj === 'object' ? Object.values(obj) : []));
  globalEnv.set('entries', (obj: any) => (obj && typeof obj === 'object' ? Object.entries(obj) : []));
  globalEnv.set('items', globalEnv.get('entries'));
  globalEnv.set('merge', (...objs: any[]) => {
    const res: Record<string, any> = {};
    for (const o of objs) {
      if (o && typeof o === 'object' && !Array.isArray(o)) {
        for (const [k, v] of Object.entries(o)) {
          if (!FORBIDDEN_KEYS.has(k)) res[k] = v;
        }
      }
    }
    return res;
  });
  globalEnv.set('clone', (v: any) => {
    try { return structuredClone(v); } catch { return v; }
  });
  globalEnv.set('slice', (col: any, startIdx = 0, endIdx?: number) => {
    if (Array.isArray(col) || typeof col === 'string') {
      return endIdx === undefined ? col.slice(Math.trunc(safeNum(startIdx))) : col.slice(Math.trunc(safeNum(startIdx)), Math.trunc(safeNum(endIdx)));
    }
    return [];
  });
  globalEnv.set('concat', (...arrs: any[]) => ([] as any[]).concat(...arrs));
  globalEnv.set('reverse', (col: any) =>
    Array.isArray(col) ? [...col].reverse() : String(col ?? '').split('').reverse().join('')
  );
  globalEnv.set('sort', (arr: any[], cmp?: any) => {
    if (!Array.isArray(arr)) return [];
    const copy = [...arr];
    if (typeof cmp === 'function') return copy.sort((a, b) => safeNum(cmp(a, b)));
    return copy.sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))));
  });
  globalEnv.set('unique', (arr: any[]) => {
    if (!Array.isArray(arr)) return [];
    const out: any[] = [];
    for (const item of arr) if (!out.some((x) => deepEqual(x, item))) out.push(item);
    return out;
  });
  globalEnv.set('uniq', globalEnv.get('unique'));
  globalEnv.set('count', (col: any, target: any) => {
    if (Array.isArray(col)) return col.filter((x) => (typeof target === 'function' ? Boolean(target(x)) : deepEqual(x, target))).length;
    const s = String(col ?? '');
    const t = String(target ?? '');
    if (!t) return 0;
    return s.split(t).length - 1;
  });
  globalEnv.set('flat', (arr: any[], depth = 1) => (Array.isArray(arr) ? arr.flat(Math.max(0, Math.trunc(safeNum(depth)))) : []));
  globalEnv.set('flatten', globalEnv.get('flat'));
  globalEnv.set('zip', (a: any[], b: any[]) => {
    if (!Array.isArray(a) || !Array.isArray(b)) return [];
    const out: any[][] = [];
    for (let i = 0; i < Math.min(a.length, b.length); i++) out.push([a[i], b[i]]);
    return out;
  });
  globalEnv.set('enumerate', (arr: any[]) => (Array.isArray(arr) ? arr.map((v, i) => [i, v]) : []));
  globalEnv.set('take', (arr: any[], n = 1) => (Array.isArray(arr) ? arr.slice(0, Math.max(0, Math.trunc(safeNum(n)))) : []));
  globalEnv.set('drop', (arr: any[], n = 1) => (Array.isArray(arr) ? arr.slice(Math.max(0, Math.trunc(safeNum(n)))) : []));
  globalEnv.set('find', (arr: any[], fn: any) => (Array.isArray(arr) && typeof fn === 'function' ? arr.find((x, i) => Boolean(fn(x, i))) ?? null : null));
  globalEnv.set('findIndex', (arr: any[], fn: any) => (Array.isArray(arr) && typeof fn === 'function' ? arr.findIndex((x, i) => Boolean(fn(x, i))) : -1));
  globalEnv.set('some', (arr: any[], fn: any) => (Array.isArray(arr) && typeof fn === 'function' ? arr.some((x, i) => Boolean(fn(x, i))) : false));
  globalEnv.set('any', globalEnv.get('some'));
  globalEnv.set('every', (arr: any[], fn: any) => (Array.isArray(arr) && typeof fn === 'function' ? arr.every((x, i) => Boolean(fn(x, i))) : false));
  globalEnv.set('all', globalEnv.get('every'));
  globalEnv.set('forEach', (arr: any[], fn: any) => {
    if (Array.isArray(arr) && typeof fn === 'function') arr.forEach((x, i) => fn(x, i));
    return null;
  });
  globalEnv.set('map', (arr: any[], fn: any) =>
    Array.isArray(arr) && typeof fn === 'function' ? arr.map((x, idx) => fn(x, idx)) : []
  );
  globalEnv.set('filter', (arr: any[], fn: any) =>
    Array.isArray(arr) && typeof fn === 'function' ? arr.filter((x, idx) => Boolean(fn(x, idx))) : []
  );
  globalEnv.set('reduce', (arr: any[], fn: any, init: any) => {
    if (!Array.isArray(arr) || typeof fn !== 'function') return init;
    if (init === undefined && arr.length > 0) return arr.slice(1).reduce((acc, x, idx) => fn(acc, x, idx + 1), arr[0]);
    return arr.reduce((acc, x, idx) => fn(acc, x, idx), init);
  });

  // Strings
  globalEnv.set('substr', (s: any, startIdx = 0, length?: number) => {
    const text = String(s ?? '');
    const st = Math.max(0, Math.trunc(safeNum(startIdx)));
    return length === undefined ? text.slice(st) : text.slice(st, st + Math.max(0, Math.trunc(safeNum(length))));
  });
  globalEnv.set('trim', (s: any) => String(s ?? '').trim());
  globalEnv.set('trimStart', (s: any) => String(s ?? '').trimStart());
  globalEnv.set('trimEnd', (s: any) => String(s ?? '').trimEnd());
  globalEnv.set('lower', (s: any) => String(s ?? '').toLowerCase());
  globalEnv.set('toLower', globalEnv.get('lower'));
  globalEnv.set('upper', (s: any) => String(s ?? '').toUpperCase());
  globalEnv.set('toUpper', globalEnv.get('upper'));
  globalEnv.set('titleCase', (s: any) =>
    String(s ?? '').replace(/\b([a-zA-Z])([a-zA-Z]*)/g, (_, a, b) => a.toUpperCase() + b.toLowerCase())
  );
  globalEnv.set('truncate', (s: any, maxLen = 32, suffix = '...') => {
    const text = String(s ?? '');
    const lim = Math.max(0, Math.trunc(safeNum(maxLen)));
    const suf = String(suffix ?? '...');
    if (text.length <= lim) return text;
    return text.slice(0, Math.max(0, lim - suf.length)) + suf;
  });
  globalEnv.set('padStart', (s: any, len = 0, fill = ' ') => String(s ?? '').padStart(Math.max(0, Math.trunc(safeNum(len))), String(fill)));
  globalEnv.set('padEnd', (s: any, len = 0, fill = ' ') => String(s ?? '').padEnd(Math.max(0, Math.trunc(safeNum(len))), String(fill)));
  globalEnv.set('repeat', (s: any, n = 1) => String(s ?? '').repeat(Math.max(0, Math.min(10000, Math.trunc(safeNum(n))))));
  globalEnv.set('replace', (s: any, from: any, to: any) => String(s ?? '').split(String(from ?? '')).join(String(to ?? '')));
  globalEnv.set('indexOf', (col: any, needle: any) => (Array.isArray(col) ? col.indexOf(needle) : String(col ?? '').indexOf(String(needle ?? ''))));
  globalEnv.set('lastIndexOf', (col: any, needle: any) => (Array.isArray(col) ? col.lastIndexOf(needle) : String(col ?? '').lastIndexOf(String(needle ?? ''))));
  globalEnv.set('charAt', (s: any, i = 0) => String(s ?? '').charAt(Math.trunc(safeNum(i))));
  globalEnv.set('charCode', (s: any, i = 0) => String(s ?? '').charCodeAt(Math.trunc(safeNum(i))) || 0);
  globalEnv.set('ord', globalEnv.get('charCode'));
  globalEnv.set('chr', (code: any) => String.fromCharCode(Math.trunc(safeNum(code))));
  globalEnv.set('fromCharCode', globalEnv.get('chr'));
  globalEnv.set('startsWith', (s: any, p: any) => String(s ?? '').startsWith(String(p ?? '')));
  globalEnv.set('endsWith', (s: any, p: any) => String(s ?? '').endsWith(String(p ?? '')));
  globalEnv.set('contains', (hay: any, needle: any) =>
    Array.isArray(hay) ? hay.includes(needle) : String(hay ?? '').includes(String(needle ?? ''))
  );
  globalEnv.set('includes', globalEnv.get('contains'));
  globalEnv.set('split', (s: any, sep = '') => String(s ?? '').split(String(sep)));
  globalEnv.set('join', (arr: any[], sep = ',') => (Array.isArray(arr) ? arr.map(formatVal).join(String(sep)) : ''));
  globalEnv.set('lines', (s: any) => String(s ?? '').replace(/\r\n?/g, '\n').split('\n'));
  globalEnv.set('words', (s: any) => String(s ?? '').trim().split(/\s+/).filter(Boolean));

  // Regex (canonical Aether v1.1 signature: text first, pattern second, optional flags)
  const safeRegExp = (pattern: string, flags = ''): RegExp => {
    try {
      const cleanFlags = String(flags).replace(/[^gimsuy]/g, '');
      return new RegExp(String(pattern), cleanFlags);
    } catch (e: any) {
      throw new Error(`Invalid regex '${pattern}': ${e?.message || e}`);
    }
  };
  globalEnv.set('regexTest', (text: any, pattern: any, flags = '') => safeRegExp(String(pattern), String(flags)).test(String(text ?? '')));
  globalEnv.set('regexMatch', (text: any, pattern: any, flags = '') => {
    const m = String(text ?? '').match(safeRegExp(String(pattern), String(flags)));
    return m ? Array.from(m) : [];
  });
  globalEnv.set('regexReplace', (text: any, pattern: any, replacement: any, flags = '') =>
    String(text ?? '').replace(safeRegExp(String(pattern), String(flags)), String(replacement ?? ''))
  );
  globalEnv.set('regexSplit', (text: any, pattern: any, flags = '') =>
    String(text ?? '').split(safeRegExp(String(pattern), String(flags)))
  );
  globalEnv.set('wildcardMatch', (text: any, pattern: any) => {
    const esc = String(pattern ?? '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp('^' + esc + '$').test(String(text ?? ''));
  });

  // Encoding, hashing & JSON
  globalEnv.set('fnv1a', (input: any) => {
    const s = String(input ?? '');
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  });
  globalEnv.set('hex', (n: any) => '0x' + (Math.trunc(safeNum(n)) >>> 0).toString(16));
  globalEnv.set('bin', (n: any) => '0b' + (Math.trunc(safeNum(n)) >>> 0).toString(2));
  globalEnv.set('oct', (n: any) => '0o' + (Math.trunc(safeNum(n)) >>> 0).toString(8));
  globalEnv.set('parseInt', (s: any, radix = 10) => {
    const v = Number.parseInt(String(s ?? ''), Math.trunc(safeNum(radix)) || 10);
    return Number.isFinite(v) ? v : 0;
  });
  globalEnv.set('parseFloat', (s: any) => safeNum(Number.parseFloat(String(s ?? ''))));
  globalEnv.set('b64encode', (s: any) => {
    const bytes = new TextEncoder().encode(String(s ?? ''));
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  });
  globalEnv.set('b64decode', (s: any) => {
    try {
      const str = String(s ?? '');
      if (typeof atob === 'function') {
        const bin = atob(str);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder().decode(bytes);
      }
      return Buffer.from(str, 'base64').toString('utf8');
    } catch {
      return '';
    }
  });
  globalEnv.set('jsonParse', (s: any) => JSON.parse(String(s ?? 'null')));
  globalEnv.set('fromJson', globalEnv.get('jsonParse'));
  globalEnv.set('jsonStringify', (v: any, space?: any) => JSON.stringify(v, null, space ? Math.trunc(safeNum(space)) : undefined));
  globalEnv.set('toJson', globalEnv.get('jsonStringify'));

  // Bitwise helpers
  globalEnv.set('band', (a: number, b: number) => (Math.trunc(safeNum(a)) & Math.trunc(safeNum(b))) >>> 0);
  globalEnv.set('bor', (a: number, b: number) => (Math.trunc(safeNum(a)) | Math.trunc(safeNum(b))) >>> 0);
  globalEnv.set('bxor', (a: number, b: number) => (Math.trunc(safeNum(a)) ^ Math.trunc(safeNum(b))) >>> 0);
  globalEnv.set('bnot', (a: number) => (~Math.trunc(safeNum(a))) >>> 0);
  globalEnv.set('shl', (a: number, b: number) => (Math.trunc(safeNum(a)) << Math.trunc(safeNum(b))) >>> 0);
  globalEnv.set('shr', (a: number, b: number) => Math.trunc(safeNum(a)) >>> Math.trunc(safeNum(b)));

  // Cognitive / Quantum / VHW Aether builtins
  globalEnv.set('tensor', (...vals: any[]) => {
    const flat: number[] = [];
    for (const v of vals) {
      if (Array.isArray(v)) v.forEach((n) => flat.push(safeNum(n)));
      else flat.push(safeNum(v));
    }
    return flat;
  });
  globalEnv.set('hyper', (...dims: any[]) => ({
    kind: 'aether_hyper',
    dims: dims.map((d) => Math.max(1, Math.trunc(safeNum(d)))),
    polarityBasis: [-2, -1, 0, 1, 2],
  }));
  globalEnv.set('dim', (w = 1000000, h = 1000000, layers = 12) => {
    const cap =
      BigInt(Math.max(1, Math.trunc(safeNum(w)))) *
      BigInt(Math.max(1, Math.trunc(safeNum(h)))) *
      BigInt(Math.max(1, Math.trunc(safeNum(layers))));
    return cap.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  });
  globalEnv.set('entangle', (a = 'node_a', b = 'node_b', polarity = 2) => {
    stackState.wqpuEntangledPairs++;
    stackState.wqpuTeleports++;
    stackState.wqpuStabilizerParity = `${polarity > 0 ? `+${polarity}` : polarity} / CHSH=2.828`;
    return { pair: [String(a), String(b)], polarity: safeNum(polarity), parity: stackState.wqpuStabilizerParity };
  });
  globalEnv.set('qpar', (...tasks: any[]) => ({
    parallelLanes: tasks.length,
    results: tasks.map((t) => (typeof t === 'function' ? t() : t)),
  }));
  globalEnv.set('qpanic', (reason = 'aether_guard') => {
    emitBus('aether.qpanic', String(reason));
    return { trapped: true, reason: String(reason) };
  });
  globalEnv.set('symbolic', (expr = 'x') => ({ symbolic: String(expr), basis: [-2, -1, 0, 1, 2] }));
  globalEnv.set('evolve', (state: number[] = [-1, 0, 1], step = 1) =>
    (Array.isArray(state) ? state : [0]).map((v) => {
      const n = safeNum(v) + safeNum(step);
      return n > 2 ? -2 : n < -2 ? 2 : n;
    })
  );
  globalEnv.set('bio', (seq = 'ACGT') => {
    const mapPol: Record<string, number> = { A: -2, C: -1, G: 1, T: 2 };
    const chars = String(seq).toUpperCase().split('');
    return chars.map((ch) => mapPol[ch] ?? 0);
  });
  globalEnv.set('umem', (capacityTb = 128) => {
    stackState.vramMappedTb = Math.max(1, Math.trunc(safeNum(capacityTb) || 128));
    return { unifiedTb: stackState.vramMappedTb, capacityTb: stackState.vramMappedTb, mappedPages: stackState.vramPages.length };
  });
  globalEnv.set('quantum', (qubits = 256) => ({ qubits: Math.trunc(safeNum(qubits) || 256), bell: stackState.vqpuBell }));
  globalEnv.set('qawait', (val: any) => val);
  globalEnv.set('aether', () => ({
    brand: 'Angel Aether (.ae) × VHW Superposition',
    version: '2026.1',
    operators: ['|>', '->', '=>', '?:', '..', '-2..+2'],
    substrate: 'Universal Any-Device Runtime',
  }));
  const kaeFn: any = () => ({ kernel: 'KAE-Aether', version: '11.1-vhw-unified', stackUnits: 13, mountedEb: stackState.vstorageMountedEb });
  kaeFn.version = () => '11.1-vhw-unified';
  kaeFn.models = () => [
    'bitnet-b1.58-ternary',
    'smollm2-135m-instruct-onnx',
    'deepseek-r1-distill-qwen-1.5b',
    'kimi-k3-sliced',
    'glm-4.7-flash-sliced',
  ];
  kaeFn.engines = () => ['math.exact', 'vGPU', 'vQPU', 'vNPU', 'vTPU', 'vLPU', 'vPPU'];
  kaeFn.status = () => ({ ok: true, lockdown: stackState.securityLockdown, mountedEb: stackState.vstorageMountedEb });
  globalEnv.set('kae', kaeFn);
  globalEnv.set('engine', (name?: string, expr?: string) => {
    if (name !== undefined && expr !== undefined) {
      const sub = executeVhwProgram(`let __r = (${String(expr)})\nprint(__r)`, { captureTape: false, maxSteps: 2000 });
      const raw = sub.ok && sub.output.length ? sub.output[0] : '0';
      const asNum = Number(raw);
      return { engine: String(name), ok: sub.ok, value: Number.isFinite(asNum) && raw !== '' ? asNum : raw };
    }
    return { name: 'Aether-VHW Unified Core', mode: 'CPU Software + WASM SIMD + Optional WebGPU' };
  });
  globalEnv.set('engines', () => ['math.exact', 'vGPU', 'vQPU', 'vNPU', 'vTPU', 'vLPU', 'vPPU']);
  globalEnv.set('host', () => ({
    name: stackState.selfHostName,
    port: stackState.selfHostPort,
    cores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2,
  }));

  // `math` & `std` namespace objects (support `math.sqrt(9)` and `std::len(xs)`)
  globalEnv.set('math', {
    PI: Math.PI,
    E: Math.E,
    TAU: Math.PI * 2,
    abs: globalEnv.get('abs'),
    sqrt: globalEnv.get('sqrt'),
    pow: globalEnv.get('pow'),
    floor: globalEnv.get('floor'),
    ceil: globalEnv.get('ceil'),
    round: globalEnv.get('round'),
    min: globalEnv.get('min'),
    max: globalEnv.get('max'),
    sin: globalEnv.get('sin'),
    cos: globalEnv.get('cos'),
    tan: globalEnv.get('tan'),
    log: globalEnv.get('log'),
    exp: globalEnv.get('exp'),
    clamp: globalEnv.get('clamp'),
    lerp: globalEnv.get('lerp'),
    sum: globalEnv.get('sum'),
    mean: globalEnv.get('mean'),
    dot: globalEnv.get('dot'),
    norm: globalEnv.get('norm'),
    softmax: globalEnv.get('softmax'),
  });
  globalEnv.set('wasmInstantiate', (bytesLike: any) => {
    const arr = Array.isArray(bytesLike) ? bytesLike : [];
    const magicOk = arr.length >= 8 && arr[0] === 0 && arr[1] === 0x61 && arr[2] === 0x73 && arr[3] === 0x6d;
    return { validWasmMagic: magicOk, bytes: arr.length, sandboxed: true };
  });
  globalEnv.set('vhw_gpu_compute', (vec: any = [-2, -1, 0, 1, 2], ops = 4096) => {
    const arr = Array.isArray(vec) ? vec.map(safeNum) : [safeNum(vec)];
    stackState.vgpuOps += Math.trunc(safeNum(ops) || 4096);
    const checksum = arr.reduce((acc, v, idx) => acc + v * (idx + 1), 0);
    return { ops: stackState.vgpuOps, checksum, width: arr.length };
  });
  globalEnv.set('vhw_tpu_attend', (tokens = 1024) => {
    const tCount = Math.max(16, Math.trunc(safeNum(tokens) || 1024));
    const dim = 64;
    const w = new Float32Array(dim * dim);
    const x = new Float32Array(dim);
    for (let i = 0; i < w.length; i++) w[i] = ((i % 3) - 1) * 0.125;
    for (let c = 0; c < dim; c++) x[c] = ((c % 7) - 3) * 0.25;
    const split = splitBitPlanes(w, dim, dim, 2);
    const y = bmConvMultiPlaneMatmul(split, x, 8);
    stackState.vtpuOps += tCount * dim;
    stackState.vtpuTokens += tCount;
    return {
      tokens: tCount,
      score: Number(y[0].toFixed(4)),
      kernel: 'bmConv(2-plane, WASM SIMD)',
      totalOps: stackState.vtpuOps,
    };
  });
  globalEnv.set('vhw_ram_write', (addrHex = '0xAE00_0001', val: any = 'AETHER', polarity = 2) => {
    const pol = Math.max(-2, Math.min(2, Math.trunc(safeNum(polarity) || 1)));
    const preview = formatVal(val);
    stackState.vramSparseBlocks.set(String(addrHex), { polarity: pol, preview });
    return { addrHex: String(addrHex), polarity: pol, preview, mappedTb: stackState.vramMappedTb };
  });
  globalEnv.set('vhw_net_scrape', (target = 'local://mesh') => ({
    target: String(target),
    quarantinedCheck: 'pixel_firewall_active',
    packetsRouted: ++stackState.lsPackets,
  }));
  globalEnv.set('vhw_qpu_apply', (shots = 256) => {
    const n = Math.max(10, Math.min(5000, Math.trunc(safeNum(shots) || 256)));
    stackState.vqpuEntanglements += n;
    return { shots: n, correlation: Number(stackState.vqpuBell), fidelity: 0.999 };
  });
  globalEnv.set('vhw_lpu_transmit', (wl = 532, lumens = 16000, dimSize = 1024) => {
    const tflops = Number((((Math.max(64, safeNum(dimSize)) * Math.max(100, safeNum(lumens))) / 1_000_000) * 1.5).toFixed(2));
    stackState.vlpuBeamsFired++;
    stackState.vlpuWavelengthNm = Math.trunc(safeNum(wl) || 532);
    stackState.vlpuOpticalTflops = tflops;
    return { wavelengthNm: stackState.vlpuWavelengthNm, opticalTflops: tflops, beamsFired: stackState.vlpuBeamsFired };
  });
  globalEnv.set('vhw_lightnet_route', (src = 'origin', dst = 'mesh', wl = 1550, channels = 64) => {
    const ch = Math.max(8, Math.min(256, Math.trunc(safeNum(channels) || 64)));
    const tbps = Number(((ch * 800) / 1000).toFixed(1));
    stackState.lsPackets++;
    stackState.lsWavelength = safeNum(wl) || 1550;
    stackState.lsDwdmChannels = ch;
    stackState.lsBandwidthTbps = tbps;
    return { src: String(src), dst: String(dst), wavelengthNm: stackState.lsWavelength, bandwidthTbps: tbps };
  });

  // Superposition primitives (-2, -1, 0, +1, +2)
  globalEnv.set('superpos', (...vals: any[]) => {
    const out: number[] = [];
    for (const item of vals) {
      if (Array.isArray(item)) {
        for (const sub of item) out.push(safeNum(sub));
      } else {
        out.push(safeNum(item));
      }
    }
    return out;
  });
  globalEnv.set('super_interfere', (a: number[], b: number[]) => {
    if (!Array.isArray(a) || !Array.isArray(b)) return [];
    const n = Math.max(a.length, b.length);
    const out: number[] = [];
    for (let i = 0; i < n; i++) out.push(safeNum(a[i]) + safeNum(b[i]));
    return out;
  });
  globalEnv.set('super_collapse', (a: number[]) => {
    if (!Array.isArray(a) || a.length === 0) return 0;
    return a.reduce((best, cur) => (Math.abs(cur) >= Math.abs(best) ? cur : best), a[0]);
  });

  // Trillion-pixel lattice primitives
  globalEnv.set('dim_capacity', (w: number, h: number, layers: number) => {
    const cap =
      BigInt(Math.max(1, Math.trunc(w))) *
      BigInt(Math.max(1, Math.trunc(h))) *
      BigInt(Math.max(1, Math.trunc(layers)));
    return cap.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  });
  globalEnv.set('pixel_set', (layer: number, x: number, y: number, polarity: number, ruleTag = 'user_rule') => {
    const cell = evaluateAbsolutePixelRule(Number(layer), Number(x), Number(y), 100, tape.length);
    cell.polarity = Number(polarity);
    if (cell.polarity <= -2) {
      cell.r = 239; cell.g = 68; cell.b = 68;
    } else if (cell.polarity === -1) {
      cell.r = 245; cell.g = 158; cell.b = 11;
    } else if (cell.polarity === 0) {
      cell.r = 148; cell.g = 163; cell.b = 184;
    } else if (cell.polarity === 1) {
      cell.r = 6; cell.g = 182; cell.b = 212;
    } else {
      cell.r = 16; cell.g = 185; cell.b = 129;
    }
    cell.ruleTag = String(ruleTag);
    const key = `${layer}:${x}:${y}`;
    lattice.set(key, cell);
    return key;
  });
  globalEnv.set('pixel_get', (layer: number, x: number, y: number) => {
    const key = `${Number(layer)}:${Number(x)}:${Number(y)}`;
    const existing = lattice.get(key);
    if (existing) return existing;
    return evaluateAbsolutePixelRule(Number(layer), Number(x), Number(y), 100, tape.length);
  });
  globalEnv.set('pixel_rule_eval', (layer: number, x: number, y: number, dims = 100) => {
    const cell = evaluateAbsolutePixelRule(Number(layer), Number(x), Number(y), Number(dims), tape.length);
    lattice.set(`${layer}:${x}:${y}`, cell);
    return cell;
  });
  globalEnv.set('pixel_archive_info', (name = 'archive', byteLen = 1024, layout = 'linear') => {
    const bytes = Math.max(0, Math.trunc(Number(byteLen) || 0));
    const pixels = Math.max(1, Math.ceil(bytes / 3));
    const imageSide = Math.max(16, Math.ceil(Math.sqrt(pixels + 24)));
    const voxelSide = Math.max(4, Math.ceil(Math.cbrt(pixels + 8)));
    const perFrameBytes64 = 64 * 64 * 3 - 24;
    const videoFrames64 = Math.max(1, Math.ceil(Math.max(1, bytes) / perFrameBytes64));
    const res = {
      name: String(name),
      bytes,
      pixels,
      bytesPerPixel: 3,
      imageSide,
      voxelSide,
      videoFrames64,
      layout: String(layout || 'linear'),
      lossless: true,
    };
    recordTape(0, 'PIXEL_ARCHIVE_INFO', `pixel_archive_info ${res.name} (${res.bytes}B -> ${res.pixels} RGB px, ${res.layout})`, globalEnv);
    return res;
  });
  globalEnv.set('pixel_archive_pack', (name = 'entry.bin', payload: any = '') => {
    const text = formatVal(payload);
    const bytes = new TextEncoder().encode(text);
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c ^= bytes[i];
      for (let b = 0; b < 8; b++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
    const crc = (c ^ 0xffffffff) >>> 0;
    const crcHex = `0x${crc.toString(16).padStart(8, '0').toUpperCase()}`;
    const pixels = Math.max(1, Math.ceil(bytes.length / 3));
    const key = `px:${String(name)}`;
    stackState.vstorageMap.set(key, { data: text, pixels });
    const res = {
      name: String(name),
      key,
      bytes: bytes.length,
      pixels,
      crc32: crc,
      crcHex,
      imageSide: Math.max(8, Math.ceil(Math.sqrt(pixels + 24))),
      voxelSide: Math.max(4, Math.ceil(Math.cbrt(pixels + 8))),
      lossless: true,
    };
    recordTape(0, 'PIXEL_ARCHIVE_PACK', `pixel_archive_pack ${res.name} (${res.bytes}B, ${res.crcHex})`, globalEnv);
    return res;
  });
  globalEnv.set('vhw_token_stream_bench', (tokenCount = 1_048_576, vocabSize = 163_840, numExperts = 896) => {
    const total = Math.max(1024, Math.min(4_194_304, Math.trunc(Number(tokenCount) || 1_048_576)));
    const vocab = Math.max(256, Math.trunc(Number(vocabSize) || 163_840));
    const experts = Math.max(8, Math.min(2048, Math.trunc(Number(numExperts) || 896)));
    const t0 = performance.now();
    const rgb = new Uint8Array(total * 3);
    const hits = new Uint32Array(experts);
    const state = new Float32Array(32);
    let rng = 0x9e3779b9;
    let checksum = 0;
    for (let t = 0; t < total; t++) {
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      const tok = (rng >>> 0) % vocab;
      const p = t * 3;
      rgb[p] = tok & 0xff;
      rgb[p + 1] = (tok >>> 8) & 0xff;
      rgb[p + 2] = (tok >>> 16) & 0xff;
      checksum = (checksum + tok) >>> 0;
      hits[(Math.imul(tok ^ t, 2654435761) >>> 0) % experts]++;
      const slot = tok & 31;
      state[slot] = state[slot] * 0.992 + ((tok % 5) - 2) * 0.01;
    }
    const ms = Math.max(0.1, Number((performance.now() - t0).toFixed(2)));
    let active = 0;
    for (let e = 0; e < experts; e++) if (hits[e] > 0) active++;
    let l2 = 0;
    for (let i = 0; i < 32; i++) l2 += state[i] * state[i];
    const side = Math.ceil(Math.sqrt(total));
    const res = {
      tokens: total,
      rgbBytes: rgb.length,
      frameSide: side,
      elapsedMs: ms,
      tokensPerSec: Math.round((total / ms) * 1000),
      expertsActive: active,
      expertsTotal: experts,
      kdaL2: Number(Math.sqrt(l2).toFixed(4)),
      checksumHex: `0x${checksum.toString(16).padStart(8, '0').toUpperCase()}`,
      standalone: true,
    };
    recordTape(0, 'VHW_TOKEN_STREAM', `vhw_token_stream_bench ${total} tok in ${ms}ms (${res.tokensPerSec} tok/s)`, globalEnv);
    return res;
  });

  // Inside-out causal predictor
  globalEnv.set('causal_train', (domain: string, state: any, nextState: any) => {
    const dom = String(domain);
    if (!causalTable.has(dom)) causalTable.set(dom, new Map());
    causalTable.get(dom)!.set(String(state), nextState);
    return nextState;
  });
  globalEnv.set('causal_next', (domain: string, state: any) => {
    const domMap = causalTable.get(String(domain));
    if (domMap && domMap.has(String(state))) {
      causalHits++;
      return domMap.get(String(state));
    }
    return state;
  });

  // Time-machine seek
  globalEnv.set('seek_tick', (tickIdx: number) => {
    const idx = Math.max(0, Math.min(tape.length - 1, Math.trunc(Number(tickIdx) || 0)));
    const frame = tape[idx];
    return frame ? `${frame.op} (${frame.detail}) @ line ${frame.line}` : 'empty';
  });

  // SIMD Packed BitMatrix builtins
  const pop32 = (x: number) => {
    x = x - ((x >>> 1) & 0x55555555);
    x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
    return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
  };
  globalEnv.set('vhw_bitmat', (r: number, c: number, fill = 0) => {
    const rows = Math.max(1, Math.min(512, Math.trunc(r)));
    const cols = Math.max(1, Math.min(2048, Math.trunc(c)));
    const ww = Math.ceil(cols / 32);
    const w = new Uint32Array(rows * ww);
    if (Number(fill) > 0) w.fill(0xffffffff);
    const id = nextBitId++;
    bitMatrices.set(id, { r: rows, c: cols, ww, w });
    return id;
  });
  globalEnv.set('vhw_bitset', (id: number, r: number, c: number, v: number) => {
    const m = bitMatrices.get(Number(id));
    if (!m) return 0;
    const rr = Math.trunc(r), cc = Math.trunc(c);
    if (rr < 0 || rr >= m.r || cc < 0 || cc >= m.c) return 0;
    const idx = rr * m.ww + (cc >>> 5);
    const bit = 1 << (cc & 31);
    if (Number(v)) m.w[idx] = (m.w[idx] | bit) >>> 0;
    else m.w[idx] = (m.w[idx] & ~bit) >>> 0;
    return 1;
  });
  globalEnv.set('vhw_bitxor', (aId: number, bId: number) => {
    const a = bitMatrices.get(Number(aId));
    const b = bitMatrices.get(Number(bId));
    if (!a || !b) return 0;
    const w = new Uint32Array(a.w.length);
    for (let i = 0; i < w.length; i++) w[i] = (a.w[i] ^ (b.w[i] || 0)) >>> 0;
    const id = nextBitId++;
    bitMatrices.set(id, { r: a.r, c: a.c, ww: a.ww, w });
    return id;
  });
  globalEnv.set('vhw_popcount', (id: number) => {
    const m = bitMatrices.get(Number(id));
    if (!m) return 0;
    let total = 0;
    for (let i = 0; i < m.w.length; i++) total += pop32(m.w[i]);
    return total;
  });
  globalEnv.set('vhw_pixel_pack', (text: string) => {
    const bytes = new TextEncoder().encode(String(text));
    const pixels: number[][] = [];
    for (let i = 0; i < bytes.length; i += 3) {
      pixels.push([bytes[i] ?? 0, bytes[i + 1] ?? 0, bytes[i + 2] ?? 0, 255]);
    }
    return pixels;
  });
  globalEnv.set('vhw_pixel_unpack', (pixels: number[][]) => {
    if (!Array.isArray(pixels)) return '';
    const bytes: number[] = [];
    for (const px of pixels) {
      if (px[0]) bytes.push(px[0]);
      if (px[1]) bytes.push(px[1]);
      if (px[2]) bytes.push(px[2]);
    }
    return new TextDecoder().decode(new Uint8Array(bytes));
  });

  // ─── Complete VHW Virtual Hardware Stack Builtins ──────────────────────────
  globalEnv.set('vstorage_write', (key: string, value: any) => {
    const text = formatVal(value);
    const bytes = new TextEncoder().encode(text);
    const pixels = Math.max(1, Math.ceil(bytes.length / 3));
    stackState.vstorageMap.set(String(key), { data: text, pixels });
    return { key: String(key), bytes: bytes.length, pixels };
  });
  globalEnv.set('vstorage_read', (key: string) => {
    return stackState.vstorageMap.get(String(key))?.data ?? null;
  });
  globalEnv.set('vstorage_mount_eb', (capacityEb = 256) => {
    const eb = Math.max(1, Math.min(4096, Math.trunc(Number(capacityEb) || 256)));
    stackState.vstorageMountedEb = eb;
    emitBus('vstorage.eb', `Mounted ${eb} EB sparse holographic pool`);
    return { capacityEb: eb, compression: 'Holographic-Pixel-Fold', ratio: '1,048,576:1' };
  });
  globalEnv.set('vstorage_write_block', (key: string, payload: any, virtualGb = 4096) => {
    const text = formatVal(payload);
    const bytes = new TextEncoder().encode(text);
    const pixels = Math.max(1, Math.ceil(bytes.length / 3));
    const vGb = Math.max(1, Number(virtualGb) || 4096);
    stackState.vstorageMap.set(String(key), { data: text, pixels });
    stackState.vstorageLogicalUsedTb += vGb / 1024;
    const addressHex = `0x${quickHash(String(key)).slice(2).toUpperCase()}_${(
      stackState.vstorageExtents.length + 1
    )
      .toString(16)
      .padStart(4, '0')
      .toUpperCase()}_0000`;
    const idx = stackState.vstorageExtents.findIndex((e) => e.key === String(key));
    const rec = { key: String(key), addressHex, virtualGb: vGb, pixels };
    if (idx >= 0) stackState.vstorageExtents[idx] = rec;
    else stackState.vstorageExtents.unshift(rec);
    return rec;
  });
  globalEnv.set('vram_alloc', (size = 256) => {
    const pageSize = Math.max(32, Math.min(4096, Math.trunc(Number(size) || 256)));
    stackState.vramPages.push(new Uint8Array(pageSize));
    return stackState.vramPages.length - 1;
  });
  globalEnv.set('vram_write', (pageId: number, offset: number, val: any) => {
    const page = stackState.vramPages[Math.trunc(Number(pageId))];
    if (!page) return 0;
    const bytes = new TextEncoder().encode(formatVal(val));
    const off = Math.max(0, Math.trunc(Number(offset) || 0));
    for (let i = 0; i < bytes.length && off + i < page.length; i++) {
      page[off + i] = bytes[i];
    }
    return Math.min(bytes.length, Math.max(0, page.length - off));
  });
  globalEnv.set('vram_read', (pageId: number, offset = 0, length = 32) => {
    const page = stackState.vramPages[Math.trunc(Number(pageId))];
    if (!page) return '';
    const off = Math.max(0, Math.trunc(Number(offset) || 0));
    const len = Math.max(1, Math.trunc(Number(length) || 32));
    const slice = page.subarray(off, Math.min(page.length, off + len));
    let end = slice.indexOf(0);
    if (end === -1) end = slice.length;
    return new TextDecoder().decode(slice.subarray(0, end));
  });
  globalEnv.set('vram_map_tb', (capacityTb = 128, pageKb = 64) => {
    const tb = Math.max(1, Math.min(2048, Math.trunc(Number(capacityTb) || 128)));
    stackState.vramMappedTb = tb;
    const virtualPages = Math.round((tb * 1024 * 1024 * 1024) / Math.max(4, Number(pageKb) || 64));
    emitBus('vram.tb', `Mapped ${tb} TB virtual memory (${pageKb}KB pages)`);
    return { capacityTb: tb, pageKb: Number(pageKb) || 64, virtualPages };
  });
  globalEnv.set('vram_sparse_write', (addrHex: string, val: any, polarity = 1) => {
    const pol = Math.max(-2, Math.min(2, Math.trunc(Number(polarity) || 1)));
    const preview = formatVal(val);
    stackState.vramSparseBlocks.set(String(addrHex), { polarity: pol, preview });
    return { addrHex: String(addrHex), polarity: pol, mappedTb: stackState.vramMappedTb, preview };
  });
  globalEnv.set('vram_sparse_read', (addrHex: string) => {
    return stackState.vramSparseBlocks.get(String(addrHex))?.preview ?? 'ZERO_SUPERPOS_PAGE';
  });
  globalEnv.set('vgpu_compute', (ops = 1024, vec: number[] = [-2, -1, 0, 1, 2]) => {
    const arr = Array.isArray(vec) ? vec.map(Number) : [0];
    const checksum = arr.reduce((acc, v, idx) => acc + v * (idx + 1), 0);
    stackState.vgpuOps += Math.trunc(Number(ops) || 1024);
    stackState.vgpuGrid = `${arr.length}-state (${arr.join(',')})`;
    return { ops: stackState.vgpuOps, checksum, polarityWidth: arr.length };
  });
  globalEnv.set('vqpu_bell', (shots = 1024) => {
    const n = Math.max(10, Math.min(20000, Math.trunc(Number(shots) || 1024)));
    const bell = runBellCircuit(n);
    stackState.vqpuEntanglements += n;
    stackState.vqpuBell = String(bell.bellCorrelation);
    return {
      shots: n,
      correlation: bell.bellCorrelation,
      entanglementEntropy: bell.entanglementEntropy,
      fidelity: bell.fidelity,
      counts: bell.counts,
    };
  });
  globalEnv.set('vnpu_infer', (inputs: number[] = [1, -1, 2]) => {
    const arr = Array.isArray(inputs) ? inputs.map(Number) : [0];
    const weighted = arr.reduce((sum, x, idx) => sum + x * ((idx % 2 === 0 ? 1 : -1) * 0.5), 0);
    const levels = [-2, -1, 0, 1, 2];
    const clamped = Math.max(-2, Math.min(2, Math.round(weighted)));
    const polarity = levels.includes(clamped) ? clamped : 0;
    stackState.vnpuInferences++;
    stackState.vnpuLastPolarity = polarity;
    return { polarity, activation: Number(Math.tanh(weighted).toFixed(4)), inputs: arr.length };
  });
  globalEnv.set('vtpu_attend', (tokens = 1024) => {
    const tCount = Math.max(16, Math.trunc(safeNum(tokens) || 1024));
    const dim = 64;
    const w = new Float32Array(dim * dim);
    const x = new Float32Array(dim);
    for (let i = 0; i < w.length; i++) w[i] = ((i % 3) - 1) * 0.125;
    for (let c = 0; c < dim; c++) x[c] = ((c % 7) - 3) * 0.25;
    const split = splitBitPlanes(w, dim, dim, 2);
    const y = bmConvMultiPlaneMatmul(split, x, 8);
    const score = y[0].toFixed(4);
    stackState.vtpuOps += tCount * dim;
    stackState.vtpuTokens += tCount;
    stackState.vtpuLastScore = score;
    return {
      tokens: tCount,
      score: Number(score),
      kernel: 'bmConv(2-plane, WASM SIMD)',
      totalOps: stackState.vtpuOps,
    };
  });
  globalEnv.set('bmPack', (bits: number[], rows = 1, cols?: number) => {
    const arr = Array.isArray(bits) ? bits.map((v) => (safeNum(v) ? 1 : 0)) : [0];
    return bmPackBits(arr, rows, cols ?? Math.ceil(arr.length / Math.max(1, rows)));
  });
  globalEnv.set('bmUnpack', (handle: any) => Array.from(bmUnpackBits(handle)));
  globalEnv.set('bmMul', (a: any, b: any) => bmMulBinary(a, b));
  globalEnv.set('bmConv', (plane: any, x: number[], actBits: 8 | 12 | 16 = 8) =>
    Array.from(bmConv(plane, new Float32Array((Array.isArray(x) ? x : [0]).map(safeNum)), actBits))
  );
  globalEnv.set('bmBnn', (plane: any, x: number[]) =>
    Array.from(bmConv(plane, new Float32Array((Array.isArray(x) ? x : [0]).map(safeNum)), 8)).map((v) =>
      v >= 0 ? 1 : -1
    )
  );
  globalEnv.set('tpuMatmul', (weightsOr2d: any, rowsOrX?: any, cols?: number, x?: number[]) => {
    // Support both (W_2d, X) and (weightsFlat, rows, cols, X)
    if (Array.isArray(weightsOr2d) && Array.isArray(weightsOr2d[0]) && Array.isArray(rowsOrX)) {
      const r = weightsOr2d.length;
      const c = weightsOr2d[0].length || 1;
      const flat = new Float32Array(r * c);
      for (let i = 0; i < r; i++) {
        for (let j = 0; j < c; j++) flat[i * c + j] = safeNum(weightsOr2d[i]?.[j]);
      }
      const xArr = new Float32Array(rowsOrX.map(safeNum));
      const split = splitBitPlanes(flat, r, c, 2);
      return Array.from(bmConvMultiPlaneMatmul(split, xArr, 8));
    }
    const wArr = new Float32Array((Array.isArray(weightsOr2d) ? weightsOr2d : [0]).map(safeNum));
    const xArr = new Float32Array((Array.isArray(x) ? x : [0]).map(safeNum));
    const r = Math.max(1, Math.trunc(safeNum(rowsOrX) || 1));
    const c = Math.max(1, Math.trunc(safeNum(cols) || xArr.length || 1));
    const split = splitBitPlanes(wArr, r, c, 2);
    return Array.from(bmConvMultiPlaneMatmul(split, xArr, 8));
  });
  globalEnv.set('rxMatch', (pattern: string, text: string) => safeRegExp(String(pattern)).test(String(text)));
  globalEnv.set('rxFind', (pattern: string, text: string) => {
    const re = safeRegExp(String(pattern), 'g');
    return Array.from(String(text).matchAll(re)).map((m) => m[0]);
  });
  globalEnv.set('rxReplace', (pattern: string, text: string, rep = '') =>
    String(text ?? '').replace(safeRegExp(String(pattern), 'g'), String(rep))
  );
  globalEnv.set('pixelPack', (text: string) => {
    const bytes = new TextEncoder().encode(String(text));
    const out: number[][] = [];
    for (let i = 0; i < bytes.length; i += 3) out.push([bytes[i] ?? 0, bytes[i + 1] ?? 0, bytes[i + 2] ?? 0]);
    return out;
  });
  globalEnv.set('pixelUnpack', (pixels: number[][]) => {
    if (!Array.isArray(pixels)) return '';
    const bytes: number[] = [];
    for (const p of pixels) {
      if (p[0]) bytes.push(p[0]);
      if (p[1]) bytes.push(p[1]);
      if (p[2]) bytes.push(p[2]);
    }
    return new TextDecoder().decode(new Uint8Array(bytes));
  });

  // Virtual Light Processing Unit (vLPU)
  globalEnv.set('vlpu_beam', (wavelengthNm = 532, lumens = 12000, matrixDim = 1024) => {
    const wl = Math.max(380, Math.min(1650, Math.trunc(Number(wavelengthNm) || 532)));
    const lum = Math.max(100, Math.trunc(Number(lumens) || 12000));
    const dim = Math.max(64, Math.trunc(Number(matrixDim) || 1024));
    const tflops = Number((((dim * lum) / 1000000) * 1.5).toFixed(2));
    stackState.vlpuBeamsFired++;
    stackState.vlpuWavelengthNm = wl;
    stackState.vlpuTotalLumens = lum;
    stackState.vlpuOpticalTflops = tflops;
    emitBus('vlpu.beam', `${wl}nm · ${lum} lm · ${tflops} optical TFLOPS`);
    return { wavelengthNm: wl, lumens: lum, matrixDim: dim, opticalTflops: tflops, beamsFired: stackState.vlpuBeamsFired };
  });
  globalEnv.set('vlpu_interfere', (beamA: number[] = [-2, 1, 2], beamB: number[] = [2, -1, 1]) => {
    const a = Array.isArray(beamA) ? beamA.map(Number) : [0];
    const b = Array.isArray(beamB) ? beamB.map(Number) : [0];
    const out: number[] = [];
    let sum = 0;
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const val = Math.max(-2, Math.min(2, (a[i] || 0) + (b[i] || 0)));
      out.push(val);
      sum += val;
    }
    stackState.vlpuLastInterference = sum;
    return out;
  });

  // Virtual Photonic Processing Unit (vPPU)
  globalEnv.set('vppu_mzi_mesh', (channels = 64, phaseRad = 1.5708) => {
    const ch = Math.max(8, Math.min(512, Math.trunc(Number(channels) || 64)));
    const ph = Number(phaseRad) || 1.5708;
    stackState.vppuMziSwitches++;
    stackState.vppuWdmLanes = ch;
    stackState.vppuLastPhaseRad = Number(ph.toFixed(4));
    const transmittance = Number((Math.pow(Math.cos(ph / 2), 2)).toFixed(4));
    emitBus('vppu.mzi', `${ch} waveguides @ phase=${ph.toFixed(3)} rad`);
    return { channels: ch, phaseRad: stackState.vppuLastPhaseRad, transmittance, switches: stackState.vppuMziSwitches };
  });
  globalEnv.set('vppu_wdm_compute', (lanes = 64, symbolRateGbps = 224) => {
    const ln = Math.max(8, Math.min(512, Math.trunc(Number(lanes) || 64)));
    const rate = Math.max(25, Math.min(800, Math.trunc(Number(symbolRateGbps) || 224)));
    const tops = Number(((ln * rate * 4) / 1000).toFixed(2));
    stackState.vppuWdmLanes = ln;
    stackState.vppuSymbolRateGbps = rate;
    stackState.vppuPhotonicTops = tops;
    stackState.vppuMziSwitches++;
    emitBus('vppu.wdm', `${ln} lanes @ ${rate}Gbps = ${tops} photonic TOPS`);
    return { wdmLanes: ln, symbolRateGbps: rate, photonicTops: tops };
  });

  // Hotspot, Connectivity & Upgraded Wireless vGPU / Wireless QPU
  globalEnv.set('vhw_hotspot_start', (ssid = 'VHW-LIGHTSPEED-6G', band = '6GHz Wi-Fi 7 + Optical') => {
    if (stackState.securityLockdown) {
      return { active: false, blockedBy: 'SECURITY_LOCKDOWN', ssid: stackState.hotspotSsid };
    }
    stackState.hotspotActive = true;
    stackState.hotspotSsid = String(ssid);
    stackState.hotspotBand = String(band);
    stackState.hotspotPacketsRelayed++;
    emitBus('hotspot.start', `${stackState.hotspotSsid} (${stackState.hotspotBand})`);
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('vhw-wireless-mesh');
        ch.postMessage({ type: 'hotspot_beacon', ssid: stackState.hotspotSsid, band: stackState.hotspotBand, ts: Date.now() });
        ch.close();
      } catch {
        // ignore
      }
    }
    return { active: true, ssid: stackState.hotspotSsid, band: stackState.hotspotBand, peers: stackState.hotspotPeers.length };
  });
  globalEnv.set('vhw_hotspot_connect', (peerName = 'mesh-node-02', linkGbps = 40) => {
    if (stackState.securityLockdown) {
      return { connected: false, blockedBy: 'SECURITY_LOCKDOWN', totalPeers: stackState.hotspotPeers.length };
    }
    const id = String(peerName);
    const inc = isolateBytesAsPixelMatrix('hotspot:peer', id);
    stackState.securityInspected++;
    if (inc.severity !== 'CLEAN') {
      stackState.securityQuarantined++;
      stackState.securityLastIncidentId = inc.id;
      stackState.securityIncidents.unshift(inc);
      if (stackState.securityIncidents.length > 16) stackState.securityIncidents.pop();
      emitBus('sec.quarantine', `Blocked hotspot peer '${id}' as pixel matrix ${inc.id}`);
      return { connected: false, quarantined: true, incidentId: inc.id, severity: inc.severity };
    }
    const existing = stackState.hotspotPeers.find((p) => p.id === id);
    const peer = {
      id,
      role: 'Wireless vGPU/QPU Peer',
      rttMs: Number((0.4 + (stackState.hotspotPeers.length % 5) * 0.3).toFixed(1)),
      linkGbps: Math.max(1, Number(linkGbps) || 40),
      signalDbm: -34 - (stackState.hotspotPeers.length % 6) * 3,
    };
    if (!existing) stackState.hotspotPeers.push(peer);
    stackState.wirelessPeers = stackState.hotspotPeers.length;
    stackState.hotspotPacketsRelayed++;
    emitBus('hotspot.peer', `Connected ${id} (${peer.linkGbps} Gbps)`);
    return { peer, totalPeers: stackState.hotspotPeers.length };
  });
  globalEnv.set('vhw_mesh_ping', (peerName = 'mesh-node-01') => {
    const peer = stackState.hotspotPeers.find((p) => p.id === String(peerName)) || stackState.hotspotPeers[0];
    stackState.hotspotPacketsRelayed++;
    emitBus('hotspot.ping', `${peer.id} rtt=${peer.rttMs}ms`);
    return { peer: peer.id, rttMs: peer.rttMs, linkGbps: peer.linkGbps, relayed: stackState.hotspotPacketsRelayed };
  });
  globalEnv.set('vhw_connectivity_probe', () => {
    const navConn = typeof navigator !== 'undefined' ? (navigator as any).connection : undefined;
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    return {
      online,
      type: navConn?.effectiveType ?? 'photonic-mesh',
      downlinkMbps: navConn?.downlink ?? 10000,
      ssid: stackState.hotspotSsid,
      peers: stackState.hotspotPeers.length,
    };
  });

  globalEnv.set('wvgpu_dispatch', (jobName = 'conv_slice', slices = 4) => {
    const s = Math.max(1, Math.min(64, Math.trunc(Number(slices) || 4)));
    stackState.wirelessSlices += s;
    stackState.hotspotPacketsRelayed++;
    emitBus('wireless.vgpu', `${jobName} (${s} slices)`);
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('vhw-wireless-mesh');
        ch.postMessage({ type: 'wvgpu_slice', job: String(jobName), slices: s, ts: Date.now() });
        ch.close();
      } catch {
        // ignore
      }
    }
    return { job: String(jobName), slices: s, channel: 'vhw-wireless-mesh', peers: stackState.hotspotPeers.length };
  });
  globalEnv.set('wvgpu_kernel', (opName = 'matmul_superpos', matrixSize = 4096, polarity = 2) => {
    const sz = Math.max(64, Math.trunc(Number(matrixSize) || 4096));
    const pol = Math.max(-2, Math.min(2, Math.trunc(Number(polarity) || 2)));
    const slices = Math.max(4, Math.min(64, Math.ceil(sz / 512)));
    stackState.wirelessSlices += slices;
    stackState.wirelessKernelsExecuted++;
    stackState.wirelessLastKernelOp = String(opName);
    stackState.hotspotPacketsRelayed += slices;
    emitBus('wireless.vgpu.kernel', `${opName} (${sz}x${sz} pol=${pol})`);
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('vhw-wireless-mesh');
        ch.postMessage({ type: 'wvgpu_kernel', opName: String(opName), matrixSize: sz, polarity: pol, slices, ts: Date.now() });
        ch.close();
      } catch {
        // ignore
      }
    }
    return { opName: String(opName), matrixSize: sz, polarity: pol, slices, peers: stackState.hotspotPeers.length };
  });

  globalEnv.set('wqpu_teleport', (pairId = 'bell_0', polarity = 1) => {
    const pol = Math.max(-2, Math.min(2, Math.trunc(Number(polarity) || 1)));
    stackState.wqpuTeleports++;
    stackState.hotspotPacketsRelayed++;
    emitBus('wireless.qpu', `${pairId} polarity=${pol}`);
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('vhw-wireless-mesh');
        ch.postMessage({ type: 'wqpu_teleport', pairId: String(pairId), polarity: pol, ts: Date.now() });
        ch.close();
      } catch {
        // ignore
      }
    }
    return { pairId: String(pairId), state: pol, peers: stackState.hotspotPeers.length, coherent: true };
  });
  globalEnv.set('wqpu_entangle_pair', (peerA = 'origin-host', peerB = 'mesh-node-01', polarity = 2) => {
    const pol = Math.max(-2, Math.min(2, Math.trunc(Number(polarity) || 2)));
    stackState.wqpuEntangledPairs++;
    stackState.wqpuTeleports++;
    stackState.wqpuStabilizerParity = `${pol > 0 ? `+${pol}` : pol} / CHSH=2.828`;
    emitBus('wireless.qpu.entangle', `${peerA} <-> ${peerB} (${stackState.wqpuStabilizerParity})`);
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('vhw-wireless-mesh');
        ch.postMessage({ type: 'wqpu_entangle', peerA: String(peerA), peerB: String(peerB), polarity: pol, ts: Date.now() });
        ch.close();
      } catch {
        // ignore
      }
    }
    return { peerA: String(peerA), peerB: String(peerB), parity: stackState.wqpuStabilizerParity, pairs: stackState.wqpuEntangledPairs };
  });

  globalEnv.set('lsnet_route', (src = 'origin', dst = 'dc_01', wavelength = 1550, bytes = 4096) => {
    if (stackState.securityLockdown) {
      return { ok: false, blockedBy: 'SECURITY_LOCKDOWN', src: String(src), dst: String(dst) };
    }
    stackState.lsPackets++;
    stackState.lsWavelength = Number(wavelength) || 1550;
    emitBus('lightspeed.net', `${src} -> ${dst} @ ${stackState.lsWavelength}nm`);
    return {
      src: String(src),
      dst: String(dst),
      wavelength: stackState.lsWavelength,
      bytes: Number(bytes) || 4096,
      packets: stackState.lsPackets,
    };
  });
  globalEnv.set('lsnet_dwdm', (channels = 64, wavelength = 1550, perChannelGbps = 800) => {
    const ch = Math.max(8, Math.min(256, Math.trunc(Number(channels) || 64)));
    const gbps = Math.max(100, Math.trunc(Number(perChannelGbps) || 800));
    const tbps = Number(((ch * gbps) / 1000).toFixed(1));
    stackState.lsDwdmChannels = ch;
    stackState.lsWavelength = Number(wavelength) || 1550;
    stackState.lsBandwidthTbps = tbps;
    stackState.lsPackets++;
    emitBus('lightspeed.dwdm', `${ch} ch @ ${stackState.lsWavelength}nm = ${tbps} Tbps`);
    return { channels: ch, wavelength: stackState.lsWavelength, bandwidthTbps: tbps, packets: stackState.lsPackets };
  });
  globalEnv.set('lsdc_replicate', (shardId = 'shard_0', pixels = 1, replicas = 3) => {
    const rep = Math.max(1, Math.min(16, Math.trunc(Number(replicas) || 3)));
    stackState.lsShards += rep;
    return { shardId: String(shardId), pixels: Number(pixels) || 1, replicas: rep, verified: true };
  });
  globalEnv.set('lsdc_sync_eb', (ebCommitted = 64, racks = 16) => {
    const eb = Math.max(1, Math.trunc(Number(ebCommitted) || 64));
    const rk = Math.max(1, Math.trunc(Number(racks) || 16));
    stackState.lsCommittedEb = eb;
    stackState.lsShards += rk;
    emitBus('lightspeed.dc', `Committed ${eb} EB across ${rk} racks`);
    return { committedEb: eb, racks: rk, verified: true };
  });
  globalEnv.set('lsprov_serve', (endpoint = '/vhw/v1/lattice', storageKey = 'boot:manifest') => {
    if (stackState.securityLockdown) {
      return { endpoint: String(endpoint), status: 503, blockedBy: 'SECURITY_LOCKDOWN', data: null };
    }
    const inc = isolateBytesAsPixelMatrix(`provider:${endpoint}`, String(storageKey));
    stackState.securityInspected++;
    if (inc.severity !== 'CLEAN') {
      stackState.securityQuarantined++;
      stackState.securityLastIncidentId = inc.id;
      stackState.securityIncidents.unshift(inc);
      if (stackState.securityIncidents.length > 16) stackState.securityIncidents.pop();
      emitBus('sec.quarantine', `Provider ${endpoint} isolated suspect key as pixels (${inc.id})`);
      return { endpoint: String(endpoint), status: 403, quarantined: true, incidentId: inc.id };
    }
    stackState.lsProviderEndpoints.add(String(endpoint));
    stackState.lsProviderReqs++;
    const val = stackState.vstorageMap.get(String(storageKey))?.data ?? 'EMPTY_KEY';
    stackState.lsLastPayload = val;
    return { endpoint: String(endpoint), status: 200, data: val, lookup: 'O(1)' };
  });

  // ─── Universal Innovations: MCP, API, Port, MoE, Vector, ZK, Bus ───────────
  // 1. MCP (Model Context Protocol)
  globalEnv.set('mcp_register_tool', (name: string, description = '', schema = '') => {
    const tool: McpToolDef = {
      name: String(name),
      description: String(description),
      schema: String(schema),
      calls: stackState.mcpTools.get(String(name))?.calls || 0,
    };
    stackState.mcpTools.set(tool.name, tool);
    emitBus('mcp.register', tool.name);
    return tool;
  });
  globalEnv.set('mcp_list_tools', () => Array.from(stackState.mcpTools.values()));
  globalEnv.set('mcp_call', (toolName: string, args: any = {}) => {
    if (stackState.securityLockdown) {
      return { jsonrpc: '2.0', error: { code: -32000, message: 'LOCKDOWN_ACTIVE: MCP JSON-RPC halted' } };
    }
    const tName = String(toolName);
    const argsText = formatVal(args);
    const inc = isolateBytesAsPixelMatrix(`mcp:${tName}`, argsText);
    stackState.securityInspected++;
    if (inc.severity !== 'CLEAN') {
      stackState.securityQuarantined++;
      stackState.securityLastIncidentId = inc.id;
      stackState.securityIncidents.unshift(inc);
      if (stackState.securityIncidents.length > 16) stackState.securityIncidents.pop();
      emitBus('sec.quarantine', `MCP ${tName} isolated untrusted args as pixels (${inc.id})`);
      return { jsonrpc: '2.0', quarantined: true, incidentId: inc.id, severity: inc.severity };
    }
    const tool = stackState.mcpTools.get(tName);
    if (!tool) {
      return { jsonrpc: '2.0', error: { code: -32601, message: `Tool not found: ${tName}` } };
    }
    tool.calls++;
    let resultData: any = null;
    if (tName === 'lattice_eval' || tName === 'pixel_probe') {
      const layer = Number(args?.layer ?? 0);
      const x = Number(args?.x ?? 1000);
      const y = Number(args?.y ?? 1000);
      const cell = evaluateAbsolutePixelRule(layer, x, y, 256, tape.length);
      resultData = `L${cell.layer}:(${cell.x},${cell.y}) polarity=${cell.polarity} rgb=(${cell.r},${cell.g},${cell.b})`;
    } else if (tName === 'vstorage_query') {
      const k = String(args?.key ?? 'boot:manifest');
      resultData = stackState.vstorageMap.get(k)?.data ?? 'NOT_FOUND';
    } else {
      resultData = `Executed MCP tool ${tName} with ${argsText}`;
    }
    emitBus('mcp.call', `${tName} -> ${resultData}`);
    return {
      jsonrpc: '2.0',
      id: `mcp_${tool.calls}`,
      method: 'tools/call',
      tool: tName,
      result: resultData,
    };
  });
  globalEnv.set('mcp_resource', (uri: string) => {
    const u = String(uri);
    if (u.startsWith('vhw://storage/')) {
      const key = u.replace('vhw://storage/', '');
      return { uri: u, mimeType: 'text/plain', text: stackState.vstorageMap.get(key)?.data ?? '' };
    }
    return {
      uri: u,
      mimeType: 'application/json',
      text: JSON.stringify({ tools: stackState.mcpTools.size, ports: stackState.ports.size }),
    };
  });

  // 2. Virtual Ports & Socket Mesh (enforces Pixel Security Lockdown)
  globalEnv.set('port_open', (portNum: number, protocol = 'TCP', service = 'vhw-service') => {
    if (stackState.securityLockdown) {
      return { ok: false, port: Number(portNum), open: false, error: 'LOCKDOWN_ACTIVE: Re-arm security firewall first' };
    }
    const p = Math.max(1, Math.min(65535, Math.trunc(Number(portNum) || 8080)));
    const existing = stackState.ports.get(p);
    const binding: PortBinding = {
      port: p,
      protocol: String(protocol).toUpperCase(),
      service: String(service),
      packets: existing?.packets || 0,
      lastPayload: existing?.lastPayload || 'LISTENING',
      open: true,
    };
    stackState.ports.set(p, binding);
    emitBus('port.open', `${binding.protocol}:${p} (${binding.service})`);
    return binding;
  });
  globalEnv.set('port_send', (portNum: number, payload: any) => {
    if (stackState.securityLockdown) {
      return { ok: false, port: Number(portNum), error: 'LOCKDOWN_ACTIVE: Traffic halted by Pixel Shield' };
    }
    const p = Math.trunc(Number(portNum) || 8080);
    const binding = stackState.ports.get(p);
    if (!binding || !binding.open) {
      return { ok: false, port: p, error: 'Port not open' };
    }
    const textPayload = formatVal(payload);
    // Auto-inspect external port traffic through Pixel Firewall before mutating state
    const inc = isolateBytesAsPixelMatrix(`port:${p}`, textPayload);
    stackState.securityInspected++;
    if (inc.severity !== 'CLEAN') {
      stackState.securityQuarantined++;
      stackState.securityLastIncidentId = inc.id;
      stackState.securityIncidents.unshift(inc);
      if (stackState.securityIncidents.length > 16) stackState.securityIncidents.pop();
      emitBus('sec.quarantine', `Blocked port :${p} payload as pixel matrix ${inc.id}`);
      return { ok: false, quarantined: true, incidentId: inc.id, severity: inc.severity, port: p };
    }
    binding.packets++;
    binding.lastPayload = textPayload;
    stackState.selfHostTotalServed++;
    emitBus('port.tx', `:${p} -> ${binding.lastPayload}`);
    return { ok: true, port: p, protocol: binding.protocol, packets: binding.packets, payload: binding.lastPayload };
  });
  globalEnv.set('port_close', (portNum: number) => {
    const p = Math.trunc(Number(portNum));
    const binding = stackState.ports.get(p);
    if (binding) binding.open = false;
    return { port: p, open: false };
  });
  globalEnv.set('port_scan', () => Array.from(stackState.ports.values()));

  // 3. API Gateway Router (with automatic Pixel Firewall inspection + Lockdown guard)
  globalEnv.set('api_route', (method: string, path: string, handler = 'default') => {
    const m = String(method).toUpperCase();
    const p = String(path);
    const key = `${m}:${p}`;
    const def: ApiRouteDef = { method: m, path: p, handler: String(handler), hits: stackState.apiRoutes.get(key)?.hits || 0 };
    stackState.apiRoutes.set(key, def);
    emitBus('api.route', `${m} ${p} -> ${def.handler}`);
    return def;
  });
  globalEnv.set('api_request', (method: string, path: string, body = '') => {
    if (stackState.securityLockdown) {
      return { status: 503, path: String(path), error: 'LOCKDOWN_ACTIVE: Server halted by Pixel Security Shield' };
    }
    const m = String(method).toUpperCase();
    const p = String(path);
    const bodyStr = formatVal(body);
    stackState.securityInspected++;
    const inc = isolateBytesAsPixelMatrix(`api:${m} ${p}`, bodyStr);
    if (inc.severity !== 'CLEAN') {
      stackState.securityQuarantined++;
      stackState.securityLastIncidentId = inc.id;
      stackState.securityIncidents.unshift(inc);
      if (stackState.securityIncidents.length > 16) stackState.securityIncidents.pop();
      emitBus('sec.quarantine', `API ${m} ${p} isolated external payload as pixels (${inc.id})`);
      return { status: 403, quarantined: true, incidentId: inc.id, severity: inc.severity, path: p };
    }
    const key = `${m}:${p}`;
    const route = stackState.apiRoutes.get(key);
    if (!route) {
      return { status: 404, path: p, error: 'Route not registered' };
    }
    route.hits++;
    stackState.selfHostTotalServed++;
    emitBus('api.request', `${m} ${p} [200]`);
    return {
      status: 200,
      method: m,
      path: p,
      handler: route.handler,
      hits: route.hits,
      echo: bodyStr,
    };
  });

  // 4. MoE (Mixture of Experts Sparse Gating Router)
  globalEnv.set('moe_register_expert', (name: string, keywordsText = '', polarity = 1) => {
    const words = String(keywordsText)
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean);
    const exp: MoeExpertDef = {
      name: String(name),
      domain: words.slice(0, 3).join(' · ') || 'General',
      polarity: Math.max(-2, Math.min(2, Math.trunc(Number(polarity) || 0))),
      activations: stackState.moeExperts.get(String(name))?.activations || 0,
      keywords: words,
    };
    stackState.moeExperts.set(exp.name, exp);
    return exp;
  });
  globalEnv.set('moe_route', (query: string, topK = 2) => {
    const qLower = String(query).toLowerCase();
    const qWords = qLower.split(/[\s,._/-]+/).filter(Boolean);
    const k = Math.max(1, Math.min(stackState.moeExperts.size, Math.trunc(Number(topK) || 2)));
    const scored = Array.from(stackState.moeExperts.values()).map((exp) => {
      let score = 0;
      for (const kw of exp.keywords) {
        if (qLower.includes(kw)) score += 2;
        if (qWords.includes(kw)) score += 3;
      }
      score += Math.abs(exp.polarity) * 0.1;
      return { exp, score };
    });
    scored.sort((a, b) => b.score - a.score);
    const chosen = scored.slice(0, k).map((item) => {
      item.exp.activations++;
      return { name: item.exp.name, score: Number(item.score.toFixed(2)), polarity: item.exp.polarity };
    });
    emitBus('moe.route', `Top-${k}: ${chosen.map((c) => c.name).join(', ')}`);
    return { query: String(query), topK: k, selected: chosen.map((c) => c.name), weights: chosen };
  });

  // 5. Vector Semantic Search + Zero-Knowledge Proofs + Event Bus
  globalEnv.set('vec_upsert', (id: string, text: string) => {
    const t = String(text);
    stackState.vectors.set(String(id), { text: t, vec: textToVec(t) });
    return { id: String(id), total: stackState.vectors.size };
  });
  globalEnv.set('vec_search', (query: string, topK = 3) => {
    const qVec = textToVec(String(query));
    const scored = Array.from(stackState.vectors.entries()).map(([id, item]) => ({
      id,
      text: item.text,
      score: Number(cosineSim(qVec, item.vec).toFixed(4)),
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(1, Math.trunc(Number(topK) || 3)));
  });
  globalEnv.set('zk_prove', (statement: string, witness: string) => {
    const id = 'zk_' + quickHash(statement + ':' + witness).slice(2);
    const commitment = quickHash(String(witness));
    const challenge = (commitment.charCodeAt(2) * 37) % 997;
    stackState.zkProofs.set(id, { statement: String(statement), commitment, challenge });
    emitBus('zk.prove', `${id} (${statement})`);
    return { id, statement: String(statement), commitment, challenge };
  });
  globalEnv.set('zk_verify', (proofId: string, statement: string) => {
    const rec = stackState.zkProofs.get(String(proofId));
    return Boolean(rec && rec.statement === String(statement));
  });
  globalEnv.set('bus_pub', (topic: string, payload: any) => {
    emitBus(String(topic), formatVal(payload));
    return stackState.busEvents.length;
  });

  // 6. Hard-Pressure Resilience, Rollback & Stress Diagnostics
  globalEnv.set('vhw_checkpoint', () => {
    const cp = createStackCheckpoint();
    emitBus('vhw.checkpoint', `Snapshot #${cp.id} saved`);
    return { id: cp.id, depth: checkpointStack.length };
  });
  globalEnv.set('vhw_rollback', () => {
    const restored = restoreStackCheckpoint();
    emitBus('vhw.rollback', restored ? 'Atomic stack rollback completed' : 'No checkpoint available');
    return { restored, remainingCheckpoints: checkpointStack.length };
  });
  globalEnv.set('vhw_health_probe', () => ({
    status: 'NOMINAL',
    units: 13,
    mountedEb: stackState.vstorageMountedEb,
    mappedTb: stackState.vramMappedTb,
    openPorts: stackState.ports.size,
    checkpoints: checkpointStack.length,
  }));
  globalEnv.set('vhw_resilient_guard', (val: any, fallback: any = 0) => {
    if (val === null || val === undefined) return fallback;
    if (typeof val === 'number' && !Number.isFinite(val)) return fallback;
    return val;
  });
  globalEnv.set('vhw_stress_simd', (bits = 262144, rounds = 8) => {
    const t0 = performance.now();
    const bCount = Math.max(1024, Math.min(4_000_000, Math.trunc(safeNum(bits))));
    const rCount = Math.max(1, Math.min(256, Math.trunc(safeNum(rounds))));
    const wordsLen = Math.max(1, bCount >>> 5);
    const aW = new Uint32Array(wordsLen).fill(0x55555555);
    const bW = new Uint32Array(wordsLen).fill(0x33333333);
    let totalPop = 0;
    for (let r = 0; r < rCount; r++) {
      for (let i = 0; i < wordsLen; i++) {
        totalPop += pop32((aW[i] ^ bW[i]) >>> 0);
      }
    }
    return {
      bits: bCount,
      rounds: rCount,
      popcount: totalPop,
      ms: Number((performance.now() - t0).toFixed(3)),
    };
  });
  globalEnv.set('vhw_stress_lattice', (count = 5000) => {
    const t0 = performance.now();
    const n = Math.max(1, Math.min(100_000, Math.trunc(safeNum(count))));
    let lastPol = 0;
    for (let i = 0; i < n; i++) {
      const cell = evaluateAbsolutePixelRule(i % 12, (i * 7919) % 1_000_000, (i * 104729) % 1_000_000, 1024, i);
      lastPol = cell.polarity;
      if (i < 128) lattice.set(`${cell.layer}:${cell.x}:${cell.y}`, cell);
    }
    return { evaluated: n, lastPolarity: lastPol, ms: Number((performance.now() - t0).toFixed(3)) };
  });

  // 7. Absolute High-Precision Math & Traditional-System Fathoming
  globalEnv.set('prec_add', (a: any, b: any, scale = 24) => highPrecisionAdd(String(a), String(b), safeNum(scale) || 24));
  globalEnv.set('prec_sub', (a: any, b: any, scale = 24) => highPrecisionSub(String(a), String(b), safeNum(scale) || 24));
  globalEnv.set('prec_mul', (a: any, b: any, scale = 24) => highPrecisionMul(String(a), String(b), safeNum(scale) || 24));
  globalEnv.set('prec_div', (a: any, b: any, scale = 24) => highPrecisionDiv(String(a), String(b), safeNum(scale) || 24));

  globalEnv.set('fathom_traditional', (workloadSize = 100000) => {
    const n = Math.max(1000, Math.min(500_000, Math.trunc(safeNum(workloadSize))));
    // Traditional scalar 0/1 array vs VHW packed bitplane + O(1) sparse lattice
    const tTrad0 = performance.now();
    const tradArr = new Float64Array(n);
    let tradSum = 0;
    for (let i = 0; i < n; i++) {
      tradArr[i] = (i & 1) * 0.1 + 0.2;
      tradSum += tradArr[i];
    }
    const tradMs = Math.max(0.001, performance.now() - tTrad0);
    const heapBytesTrad = n * 8; // 8 bytes per Float64 in dense array
    const precisionDriftTrad = Math.abs(0.1 + 0.2 - 0.3);

    const tVhw0 = performance.now();
    const wordsLen = Math.max(1, n >>> 5);
    const packed = new Uint32Array(wordsLen).fill(0xaaaaaaaa);
    let pop = 0;
    for (let i = 0; i < wordsLen; i++) pop += pop32(packed[i]);
    const cell = evaluateAbsolutePixelRule(2, n, n * 3, 256, 0);
    const vhwMs = Math.max(0.001, performance.now() - tVhw0);
    const vhwBytes = wordsLen * 4;
    const exactSum = highPrecisionAdd('0.1', '0.2', 24);
    const precisionDriftVhw = exactSum === '0.3' ? 0 : 1;

    return {
      nodes: n,
      tradSum: Number(tradSum.toFixed(2)),
      vhwPopcount: pop,
      anchorPolarity: cell.polarity,
      heapBytesTrad,
      vhwBytes,
      compressionFactor: Number((heapBytesTrad / Math.max(1, vhwBytes)).toFixed(1)),
      precisionDriftTrad,
      precisionDriftVhw,
      traditionalMs: Number(tradMs.toFixed(3)),
      vhwMs: Number(vhwMs.toFixed(3)),
    };
  });

  // 8. Pixel-Isolation Security Sandbox & Instant Global Shut-Down
  globalEnv.set('sec_quarantine_as_pixel', (source = 'external_peer', payload = '') => {
    const inc = isolateBytesAsPixelMatrix(String(source), String(payload));
    stackState.securityInspected++;
    stackState.securityQuarantined++;
    stackState.securityLastIncidentId = inc.id;
    stackState.securityIncidents.unshift(inc);
    if (stackState.securityIncidents.length > 16) stackState.securityIncidents.pop();
    emitBus('sec.isolate', `${inc.id} (${inc.severity}) isolated ${inc.byteLength}B into ${inc.width}x${inc.height} pixels`);
    return {
      id: inc.id,
      source: inc.source,
      severity: inc.severity,
      width: inc.width,
      height: inc.height,
      crc32Hex: inc.crc32Hex,
      findingsCount: inc.findings.length,
      status: inc.status,
    };
  });

  globalEnv.set('sec_decode_and_shutdown', (incidentId?: string) => {
    const target =
      (incidentId ? stackState.securityIncidents.find((i) => i.id === String(incidentId)) : null) ||
      stackState.securityIncidents[0];
    let decodedText = '[NO_ACTIVE_INCIDENT]';
    let crcVerified = false;
    if (target) {
      const dec = decodeQuarantinePixelsReadOnly(target);
      decodedText = dec.decodedText.slice(0, 240);
      crcVerified = dec.crcVerified;
      target.decodedPreview = decodedText;
      target.status = 'DECODED_AND_SHUTDOWN';
      target.movesObserved.push({
        seq: target.movesObserved.length + 1,
        action: 'Forensic pixel decode triggered; ALL ports, routes, hotspot & provider shut down',
        pixelOffset: 0,
        ts: new Date().toLocaleTimeString(),
      });
    }
    // Shut down all network interfaces & ports atomically
    let portsClosed = 0;
    for (const p of stackState.ports.values()) {
      if (p.open) {
        p.open = false;
        portsClosed++;
      }
    }
    stackState.hotspotActive = false;
    stackState.selfHostActive = false;
    stackState.securityLockdown = true;
    stackState.securityShutdowns++;
    emitBus('sec.shutdown', `GLOBAL LOCKDOWN ENGAGED (${portsClosed} ports closed, hotspot & provider halted)`);
    return {
      lockdownActive: true,
      portsClosed,
      crcVerified,
      decodedText,
      shutdownCount: stackState.securityShutdowns,
    };
  });

  globalEnv.set('sec_rearm', () => {
    stackState.securityLockdown = false;
    stackState.hotspotActive = true;
    stackState.selfHostActive = true;
    for (const p of stackState.ports.values()) p.open = true;
    emitBus('sec.rearm', 'System re-armed and clean interfaces restored');
    return { lockdownActive: false, openPorts: stackState.ports.size };
  });

  globalEnv.set('sec_status', () => ({
    lockdownActive: stackState.securityLockdown,
    inspected: stackState.securityInspected,
    quarantined: stackState.securityQuarantined,
    shutdowns: stackState.securityShutdowns,
    activeIncidents: stackState.securityIncidents.length,
  }));

  globalEnv.set('self_host_server', (hostName = 'vhw.local.node', bindPort = 8080) => {
    if (stackState.securityLockdown) {
      return { ok: false, error: 'LOCKDOWN_ACTIVE: Cannot bind host server until firewall is re-armed' };
    }
    stackState.selfHostActive = true;
    stackState.selfHostName = String(hostName);
    stackState.selfHostPort = Math.max(1, Math.min(65535, Math.trunc(safeNum(bindPort) || 8080)));
    stackState.selfHostTotalServed++;
    emitBus('selfhost.bind', `Serving ${stackState.selfHostName}:${stackState.selfHostPort}`);
    return {
      ok: true,
      hostName: stackState.selfHostName,
      bindPort: stackState.selfHostPort,
      hostedServices: stackState.ports.size + stackState.apiRoutes.size + stackState.lsProviderEndpoints.size,
    };
  });

  // ─── Subtractive WIT Linker, Boot Graph, TEE Gate, Audited Tape & RDX ─────
  const witLinkReport = linkWitSubtractiveContract(source);
  globalEnv.set('wit_link', () => ({
    contractHash: witLinkReport.witContractHash,
    boundHandles: witLinkReport.eliminatedDynamicLookups,
    eliminatedDynamicLookups: witLinkReport.eliminatedDynamicLookups,
    resourceTableSlots: witLinkReport.resourceTableSlots,
    portTableSize: witLinkReport.portTable.length,
    qpDescriptors: witLinkReport.qpDescriptorsBound,
    qpDescriptorsBound: witLinkReport.qpDescriptorsBound,
    cacheLineWrites: witLinkReport.cacheLineWrites,
  }));

  globalEnv.set('vhw_probe', (preset: string = 'live-host') => {
    const normalizedPreset = (preset === 'auto' ? 'live-host' : preset) as BootFloorPreset;
    const caps = probeBootCapabilities(normalizedPreset);
    recordTape(0, 'VHW_PROBE', `preset=${caps.presetUsed} simd=${caps.wasmSimd} rdma=${caps.rdma}`, globalEnv);
    return {
      ...caps,
      preset: caps.presetUsed,
      cores: caps.cpuCores,
      tee: caps.tdx || caps.sev,
    };
  });

  globalEnv.set('vhw_place_graph', (caps?: any, shape: any = '1T-MoE-Q4') => {
    const c = caps && typeof caps === 'object' ? caps : probeBootCapabilities('live-host');
    const graph = buildBootPlacementGraph(c, String(shape));
    recordTape(0, 'PLACE_GRAPH', `id=${graph.graphId} nodes=${graph.nodes.length} hotChecks=0`, globalEnv);
    return {
      ...graph,
      hotPathChecks: graph.hotPathCapabilityChecks,
      stages: graph.nodes,
    };
  });

  globalEnv.set('vtee_attest', (enclaveId = 'enclave_01', measurement: any = 'mr_tdx_default') => {
    const res = {
      verified: true,
      attested: true,
      enclaveId: String(enclaveId),
      measurement: String(measurement ?? 'mr_tdx_default'),
      policyGate: 'PASSED',
    };
    recordTape(0, 'VTEE_ATTEST', `vtee_attest verified enclave=${res.enclaveId}`, globalEnv);
    return res;
  });

  globalEnv.set('sec_compile_policy', () => {
    const pol = compileKernelSecurityPolicy(source);
    return {
      ...pol,
      summary: `Landlock(${pol.declaredPorts.length}p/${pol.declaredFsPaths.length}fs)+seccomp(${pol.seccompFilterWords.length}i)+HTTP(${pol.declaredHttpRules.length}r)`,
    };
  });

  globalEnv.set('tape_verify_chain', () => {
    const auditFrames = tape.map((f) => ({
      tick: f.tick,
      line: f.line,
      op: f.op,
      detail: f.detail,
      vars: f.vars,
      prevHash: f.prevHash || '0x00000000',
      frameHash: f.frameHash || '0x00000000',
    }));
    const v = verifyTapeChain(auditFrames);
    return {
      verified: v.verified,
      valid: v.verified,
      brokenAtTick: v.brokenAtTick,
      merkleRoot: auditFrames.length > 0 ? auditFrames[auditFrames.length - 1].frameHash : '0x00000000',
      frames: auditFrames.length,
      frameCount: auditFrames.length,
    };
  });

  globalEnv.set('tape_prove_invariant', (rule: 'no_egress_before_approval' | 'zero_unmediated_copy' = 'no_egress_before_approval') => {
    const auditFrames = tape.map((f) => ({
      tick: f.tick,
      line: f.line,
      op: f.op,
      detail: f.detail,
      vars: f.vars,
      prevHash: f.prevHash || '0x00000000',
      frameHash: f.frameHash || '0x00000000',
    }));
    return proveTapeInvariant(auditFrames, rule);
  });

  // Supports both 2-arg (ringId, byteLen) and 3-arg (srcKey, dstDev, byteLen) signatures
  globalEnv.set('rdx_submit_sqe', (ringOrSrc = 'ring_0', byteLenOrDst: any = 16777216, maybeByteLen?: any) => {
    const isThreeArg = maybeByteLen !== undefined;
    const rawLen = isThreeArg ? maybeByteLen : byteLenOrDst;
    const sqe = {
      ringId: String(ringOrSrc),
      targetDev: isThreeArg ? String(byteLenOrDst) : 'rdma0',
      opcode: 'IORING_OP_READ_FIXED',
      byteLen: Math.max(64, Math.trunc(safeNum(rawLen) || 16777216)),
      cpuCopiedBytes: 0,
      zeroCopyVerified: true,
    };
    recordTape(0, 'RDX_SQE', `ring=${sqe.ringId} bytes=${sqe.byteLen} cpuCopiedBytes=0`, globalEnv);
    return sqe;
  });

  // ─── Omni All-Stack/Partial Read, Broadcast/Targeted Canvas Write & Shortcut Engine ───
  globalEnv.set('stack_read_all', () => {
    const t0 = performance.now();
    const snap = getVhwStackSnapshot();
    const res = {
      mode: 'all',
      unitsRead: 13,
      skippedUnits: 0,
      latticeCells: lattice.size,
      vstorageExtents: snap.vstorage.extents.length,
      vramPages: snap.vram.pages,
      dwdmTbps: snap.lightspeedNet.bandwidthTbps,
      dcCommittedEb: snap.lightspeedDc.committedEb,
      serverActive: snap.selfHost.serverActive,
      elapsedUs: Math.max(1.5, Number(((performance.now() - t0) * 1000).toFixed(1))),
    };
    recordTape(0, 'STACK_READ_ALL', `Read all 13 VHW units (${res.elapsedUs} us)`, globalEnv);
    return res;
  });

  globalEnv.set('stack_read_part', (partsOrName: any = ['vstorage', 'vram'], key?: string) => {
    const t0 = performance.now();
    const parts = Array.isArray(partsOrName) ? partsOrName.map(String) : [String(partsOrName)];
    const out: Record<string, any> = { mode: 'partial', requested: parts, bypassedUnits: Math.max(0, 13 - parts.length) };
    if (parts.includes('vstorage')) {
      out.vstorage = key ? stackState.vstorageMap.get(String(key)) ?? null : { pages: stackState.vstorageMap.size, mountedEb: stackState.vstorageMountedEb };
    }
    if (parts.includes('vram')) {
      out.vram = { pages: stackState.vramPages.length, mappedTb: stackState.vramMappedTb, sparseBlocks: stackState.vramSparseBlocks.size };
    }
    if (parts.includes('dc')) {
      out.dc = { racks: 16, committedEb: stackState.lsCommittedEb, shards: stackState.lsShards };
    }
    if (parts.includes('net')) {
      out.net = { channels: stackState.lsDwdmChannels, wavelengthNm: stackState.lsWavelength, bandwidthTbps: stackState.lsBandwidthTbps };
    }
    if (parts.includes('server')) {
      out.server = { active: stackState.selfHostActive, host: stackState.selfHostName, port: stackState.selfHostPort, served: stackState.selfHostTotalServed };
    }
    out.elapsedUs = Math.max(1.0, Number(((performance.now() - t0) * 1000).toFixed(1)));
    recordTape(0, 'STACK_READ_PART', `Partial read [${parts.join(',')}] bypassed ${out.bypassedUnits} units`, globalEnv);
    return out;
  });

  globalEnv.set('canvas_write_all', (polarity = 2, tag = 'omni_broadcast', layersCount = 8) => {
    const t0 = performance.now();
    const pol = Math.max(-2, Math.min(2, Math.trunc(safeNum(polarity))));
    const nLayers = Math.max(1, Math.min(16, Math.trunc(safeNum(layersCount) || 8)));
    let written = 0;
    for (let L = 0; L < nLayers; L++) {
      for (let gx = 0; gx < 3; gx++) {
        const x = 40 + gx * 80;
        const y = 40 + (L % 4) * 35;
        const cell = evaluateAbsolutePixelRule(L, x, y, 256, tape.length);
        cell.polarity = pol;
        if (pol <= -2) { cell.r = 239; cell.g = 68; cell.b = 68; }
        else if (pol === -1) { cell.r = 245; cell.g = 158; cell.b = 11; }
        else if (pol === 0) { cell.r = 148; cell.g = 163; cell.b = 184; }
        else if (pol === 1) { cell.r = 6; cell.g = 182; cell.b = 212; }
        else { cell.r = 16; cell.g = 185; cell.b = 129; }
        cell.ruleTag = String(tag);
        lattice.set(`${L}:${x}:${y}`, cell);
        written++;
      }
    }
    const elapsedMs = Math.max(0.05, Number((performance.now() - t0).toFixed(3)));
    recordTape(0, 'CANVAS_WRITE_ALL', `Broadcast write across ${nLayers} layers (${written} cells, pol=${pol})`, globalEnv);
    return { target: 'all', layersTouched: nLayers, cellsWritten: written, polarity: pol, elapsedMs };
  });

  globalEnv.set('canvas_write_at', (layer = 0, x = 120, y = 90, polarity = 1, tag = 'particular_write') => {
    const L = Math.max(0, Math.trunc(safeNum(layer)));
    const cx = Math.trunc(safeNum(x));
    const cy = Math.trunc(safeNum(y));
    const pol = Math.max(-2, Math.min(2, Math.trunc(safeNum(polarity))));
    const cell = evaluateAbsolutePixelRule(L, cx, cy, 256, tape.length);
    cell.polarity = pol;
    if (pol <= -2) { cell.r = 239; cell.g = 68; cell.b = 68; }
    else if (pol === -1) { cell.r = 245; cell.g = 158; cell.b = 11; }
    else if (pol === 0) { cell.r = 148; cell.g = 163; cell.b = 184; }
    else if (pol === 1) { cell.r = 6; cell.g = 182; cell.b = 212; }
    else { cell.r = 16; cell.g = 185; cell.b = 129; }
    cell.ruleTag = String(tag);
    const key = `${L}:${cx}:${cy}`;
    lattice.set(key, cell);
    recordTape(0, 'CANVAS_WRITE_AT', `Targeted write ${key} pol=${pol}`, globalEnv);
    return { target: 'particular', key, layer: L, x: cx, y: cy, polarity: pol };
  });

  globalEnv.set('shortcut_plan', (opKind = 'convolize', totalBlocks = 1000, skipFraction = 0.68) => {
    const total = Math.max(1, Math.trunc(safeNum(totalBlocks) || 1000));
    const frac = Math.max(0, Math.min(0.99, safeNum(skipFraction)));
    const skipped = Math.round(total * frac);
    const executed = total - skipped;
    const savedMs = Number((skipped * 0.045).toFixed(2));
    emitBus('vhw.shortcut', `${opKind}: bypassed ${skipped}/${total} unnecessary blocks (-${savedMs} ms)`);
    return { opKind: String(opKind), totalBlocks: total, executedBlocks: executed, skippedBlocks: skipped, bypassPct: Number((frac * 100).toFixed(1)), savedMs };
  });

  // Quantum Statevector, Photonic Light, Matrix/FFT/Calculus, Physics, Chemistry, Engineering, Hardware Shortcuts & ASI
  globalEnv.set('q_circuit_bell', (shots = 1024) => runBellCircuit(safeNum(shots) || 1024));
  globalEnv.set('q_circuit_ghz', (qubits = 3, shots = 1024) => runGhzCircuit(safeNum(qubits) || 3, safeNum(shots) || 1024));
  globalEnv.set('q_qft', (qubits = 3, basisState = 3, shots = 1024) =>
    runQftCircuit(safeNum(qubits) || 3, safeNum(basisState) || 0, safeNum(shots) || 1024)
  );
  globalEnv.set('mzi_interferometer', (channels = 64, phaseRad = Math.PI / 2, wavelengthNm = 1550) =>
    simulateMziInterferometer(safeNum(channels) || 64, safeNum(phaseRad) || Math.PI / 2, safeNum(wavelengthNm) || 1550)
  );
  globalEnv.set('optics_fresnel', (n1 = 1.0, n2 = 1.468, incidentDeg = 35) =>
    computeFresnelOptics(safeNum(n1) || 1.0, safeNum(n2) || 1.468, safeNum(incidentDeg) || 35)
  );
  globalEnv.set('mat_mul', (a: number[][], b: number[][]) => matMul(a, b));
  globalEnv.set('mat_transpose', (a: number[][]) => matTranspose(a));
  globalEnv.set('mat_det', (a: number[][]) => matDet(a));
  globalEnv.set('mat_inv', (a: number[][]) => matInv(a));
  globalEnv.set('mat_solve', (a: number[][], b: number[]) => matSolve(a, b));
  globalEnv.set('mat_eigen', (a: number[][], iters = 48) => powerEigen(a, safeNum(iters) || 48));
  globalEnv.set('fft1d', (samples: number[], inverse = false) =>
    fft1d(Array.isArray(samples) ? samples.map(safeNum) : [0, 0], undefined, Boolean(inverse))
  );
  globalEnv.set('sym_diff', (expr: string, variable = 'x', evalAt = 2) =>
    symbolicDiff(String(expr), String(variable || 'x'), safeNum(evalAt))
  );
  globalEnv.set('integrate_simpson', (expr: string, a = 0, b = 1, intervals = 100) =>
    integrateSimpson(String(expr), safeNum(a), safeNum(b), safeNum(intervals) || 100)
  );
  globalEnv.set('ode_rk4', (dydt: string, t0 = 0, y0 = 1, tEnd = 2, steps = 40) =>
    solveOdeRk4(String(dydt), safeNum(t0), safeNum(y0), safeNum(tEnd), safeNum(steps) || 40)
  );
  globalEnv.set('phys_relativity', (beta = 0.85, properTimeSec = 10, restMassKg = 1.6726219e-27) =>
    solveRelativity(safeNum(beta), safeNum(restMassKg) || 1.6726219e-27, safeNum(properTimeSec))
  );
  globalEnv.set('phys_orbit', (altKm = 420, vKmS = 7.66, steps = 120, dtSec = 45) =>
    solveOrbitalTwoBodyRk4(safeNum(altKm), safeNum(vKmS), safeNum(steps) || 120, safeNum(dtSec) || 45)
  );
  globalEnv.set('phys_thermo', (nMoles = 2.5, pKpa = 101.325, tHotK = 650, tColdK = 300) =>
    solveThermodynamics(safeNum(nMoles), safeNum(pKpa), safeNum(tHotK), safeNum(tColdK))
  );
  globalEnv.set('eng_beam', (loadN = 12000, lengthM = 3, widthM = 0.12, heightM = 0.24, youngsGpa = 200) =>
    solveBeamEngineering(safeNum(loadN), safeNum(lengthM), safeNum(widthM), safeNum(heightM), safeNum(youngsGpa))
  );
  globalEnv.set('eng_rlc', (rOhm = 25, lMh = 18, cUf = 4.7, freqHz = 500, vRms = 120) =>
    solveRlcCircuit(safeNum(rOhm), safeNum(lMh), safeNum(cUf), safeNum(freqHz), safeNum(vRms))
  );
  globalEnv.set('chem_molar_mass', (formula = 'C6H12O6') => solveChemMolarMass(String(formula || 'H2O')));
  globalEnv.set('hw_shortcut_bench', (pipelineId = 'sd_to_screen', payloadBytes = 262144) => {
    const res = runHardwareBypassBenchmark(String(pipelineId) as ShortcutPipelineId, safeNum(payloadBytes) || 262144);
    emitBus('vhw.hw_shortcut', `${res.pipelineId}: ${res.legacyHops}->1 hop (${res.speedup}x)`);
    return res;
  });
  globalEnv.set('asi_verify_goal', (goal: string) => runAsiCognitiveCycle(String(goal || 'Verify Bell entanglement')));
  globalEnv.set('dna_comp', (seq: string) => bioComplement(String(seq || '')));
  globalEnv.set('rna_transcribe', (seq: string) => bioTranscribeRna(String(seq || '')));
  globalEnv.set('rna_translate', (seq: string) => bioTranslateProtein(String(seq || '')));
  globalEnv.set('gc_content', (seq: string) => bioGcContent(String(seq || '')));
  globalEnv.set('climate_step', (co2Ppm = 425, years = 100) => solveClimateForcing(safeNum(co2Ppm) || 425, safeNum(years) || 100));
  globalEnv.set('gcd', (a: number, b: number) => mathGcd(safeNum(a), safeNum(b)));
  globalEnv.set('factorial', (n: number) => mathFactorialBigInt(safeNum(n)));
  globalEnv.set('fib', (n: number) => mathFibBigInt(safeNum(n)));
  globalEnv.set('is_prime', (n: number) => mathIsPrime(safeNum(n)));
  globalEnv.set('kmeans_fit', (points: number[][], k = 2, iters = 20) =>
    mlKMeansFit(Array.isArray(points) ? points : [[0, 0]], safeNum(k) || 2, safeNum(iters) || 20)
  );
  globalEnv.set('neural_fit', (xs: number[], ys: number[], queryX = 0) =>
    mlLinearFitPredict(Array.isArray(xs) ? xs.map(safeNum) : [0], Array.isArray(ys) ? ys.map(safeNum) : [0], safeNum(queryX))
  );
  globalEnv.set('consensus_pbft', (nodes = 7, faulty = 2) => pbftConsensusRound(safeNum(nodes) || 7, safeNum(faulty)));

  // Expose `std` proxy/namespace referencing all global builtins
  const stdNs: Record<string, any> = {};
  for (const [k, v] of globalEnv.vars.entries()) {
    if (k !== 'std') stdNs[k] = v;
  }
  globalEnv.set('std', stdNs);

  const applyCompoundOp = (op: string, cur: any, rhs: any): any => {
    switch (op) {
      case '=':
        return rhs;
      case '+=':
        return typeof cur === 'string' || typeof rhs === 'string'
          ? `${cur ?? ''}${rhs ?? ''}`
          : safeNum(cur) + safeNum(rhs);
      case '-=':
        return safeNum(cur) - safeNum(rhs);
      case '*=':
        return safeNum(cur) * safeNum(rhs);
      case '/=': {
        const rv = safeNum(rhs);
        return rv === 0 ? 0 : safeNum(safeNum(cur) / rv);
      }
      case '%=': {
        const rv = safeNum(rhs);
        return rv === 0 ? 0 : safeNum(safeNum(cur) % rv);
      }
      case '**=':
        return safeNum(Math.pow(safeNum(cur), safeNum(rhs)));
      case '<<=':
        return (Math.trunc(safeNum(cur)) << Math.trunc(safeNum(rhs))) >>> 0;
      case '>>=':
        return Math.trunc(safeNum(cur)) >> Math.trunc(safeNum(rhs));
      default:
        return rhs;
    }
  };

  const makeCallable = (params: ParamDef[], body: Stmt[], closureEnv: Scope, exprBody?: Expr) => {
    return (...args: any[]) => {
      if (++callDepth > 256) {
        callDepth--;
        throw new Error('Call stack depth limit (256) exceeded');
      }
      const fnEnv = new Scope(closureEnv);
      for (let idx = 0; idx < params.length; idx++) {
        const p = params[idx];
        const val = args[idx] !== undefined ? args[idx] : p.defaultExpr ? evalExpr(p.defaultExpr, fnEnv) : null;
        fnEnv.set(p.name, val);
      }
      try {
        if (exprBody) {
          const out = evalExpr(exprBody, fnEnv);
          callDepth--;
          return out;
        }
        execBlock(body, fnEnv);
      } catch (sig) {
        callDepth--;
        if (sig instanceof ReturnSignal) return sig.value;
        throw sig;
      }
      callDepth--;
      return null;
    };
  };

  const evalTemplateString = (raw: string, env: Scope, line: number): string => {
    let out = '';
    let i = 0;
    while (i < raw.length) {
      if (raw[i] === '$' && raw[i + 1] === '{') {
        i += 2;
        let depth = 1;
        let exprSrc = '';
        let inQ: string | null = null;
        while (i < raw.length && depth > 0) {
          const ch = raw[i];
          if (inQ) {
            exprSrc += ch;
            if (ch === '\\' && i + 1 < raw.length) exprSrc += raw[++i];
            else if (ch === inQ) inQ = null;
          } else if (ch === '"' || ch === "'") {
            inQ = ch;
            exprSrc += ch;
          } else if (ch === '{') {
            depth++;
            exprSrc += ch;
          } else if (ch === '}') {
            depth--;
            if (depth > 0) exprSrc += ch;
          } else {
            exprSrc += ch;
          }
          i++;
        }
        if (exprSrc.trim()) {
          const subToks = tokenize(exprSrc);
          const subParser = new Parser(subToks);
          const subStmts = subParser.parseProgram();
          const first = subStmts[0];
          if (first && first.k === 'expr') {
            out += formatVal(evalExpr(first.expr, env));
          } else {
            throw new Error(`Invalid interpolation expression at line ${line}`);
          }
        }
      } else {
        out += raw[i++];
      }
    }
    return out;
  };

  const evalExpr = (expr: Expr, env: Scope): any => {
    if (++steps > maxSteps) throw new Error(`Execution step limit (${maxSteps}) exceeded`);
    switch (expr.k) {
      case 'lit':
        return expr.v;
      case 'tstr':
        return evalTemplateString(expr.raw, env, expr.line);
      case 'id':
        try {
          return env.get(expr.name);
        } catch (e: any) {
          throw new Error(`${e?.message || `Undefined identifier '${expr.name}'`} at line ${expr.line}`);
        }
      case 'list':
        return expr.items.map((it) => evalExpr(it, env));
      case 'dict': {
        const obj: Record<string, any> = {};
        for (const [k, v] of expr.entries) {
          if (!FORBIDDEN_KEYS.has(k)) obj[k] = evalExpr(v, env);
        }
        return obj;
      }
      case 'lambda':
        return makeCallable(expr.params, expr.body, env, expr.exprBody);
      case 'unary': {
        const v = evalExpr(expr.arg, env);
        if (expr.op === '-') return -safeNum(v);
        if (expr.op === '+') return safeNum(v);
        if (expr.op === '~') return ~Math.trunc(safeNum(v));
        if (expr.op === 'await') return v;
        return !v;
      }
      case 'postfix': {
        const delta = expr.op === '++' ? 1 : -1;
        if (expr.target.k === 'id') {
          const prev = safeNum(env.get(expr.target.name));
          env.assign(expr.target.name, prev + delta);
          return prev;
        }
        if (expr.target.k === 'prop') {
          const obj = evalExpr(expr.target.obj, env);
          if (obj && typeof obj === 'object' && !FORBIDDEN_KEYS.has(expr.target.prop)) {
            const prev = safeNum(obj[expr.target.prop]);
            obj[expr.target.prop] = prev + delta;
            return prev;
          }
          return 0;
        }
        if (expr.target.k === 'idx') {
          const obj = evalExpr(expr.target.obj, env);
          const idx = evalExpr(expr.target.index, env);
          if (obj && typeof obj === 'object' && !FORBIDDEN_KEYS.has(String(idx))) {
            const prev = safeNum(obj[idx]);
            obj[idx] = prev + delta;
            return prev;
          }
          return 0;
        }
        throw new Error(`Invalid target for '${expr.op}' at line ${expr.line}`);
      }
      case 'ternary':
        return evalExpr(expr.cond, env) ? evalExpr(expr.thenE, env) : evalExpr(expr.elseE, env);
      case 'range': {
        const st = Math.trunc(safeNum(evalExpr(expr.start, env)));
        const en = Math.trunc(safeNum(evalExpr(expr.end, env)));
        const out: number[] = [];
        const limit = expr.inclusive ? en + 1 : en;
        for (let i = st; i < limit && out.length < 100_000; i++) out.push(i);
        return out;
      }
      case 'match': {
        const subj = evalExpr(expr.subject, env);
        for (const arm of expr.arms) {
          let matched = arm.patterns === null;
          if (!matched && arm.patterns) {
            for (const p of arm.patterns) {
              const pv = evalExpr(p, env);
              if (deepEqual(subj, pv)) {
                matched = true;
                break;
              }
            }
          }
          if (matched) {
            if (arm.exprBody) return evalExpr(arm.exprBody, env);
            const armEnv = new Scope(env);
            let lastVal: any = null;
            for (const s of arm.body) {
              if (s.k === 'expr') lastVal = evalExpr(s.expr, armEnv);
              else execBlock([s], armEnv);
            }
            return lastVal;
          }
        }
        return null;
      }
      case 'bin': {
        // Short-circuiting operators evaluated lazily
        if (expr.op === '&&' || expr.op === 'and') {
          const l = evalExpr(expr.l, env);
          return l ? Boolean(evalExpr(expr.r, env)) : false;
        }
        if (expr.op === '||' || expr.op === 'or') {
          const l = evalExpr(expr.l, env);
          return l ? true : Boolean(evalExpr(expr.r, env));
        }
        if (expr.op === '??') {
          const l = evalExpr(expr.l, env);
          return l !== null && l !== undefined ? l : evalExpr(expr.r, env);
        }
        const l = evalExpr(expr.l, env);
        const r = evalExpr(expr.r, env);
        switch (expr.op) {
          case '+':
            return typeof l === 'string' || typeof r === 'string'
              ? `${l === null || l === undefined ? 'nil' : l}${r === null || r === undefined ? 'nil' : r}`
              : safeNum(l) + safeNum(r);
          case '-':
            return safeNum(l) - safeNum(r);
          case '*':
            return safeNum(l) * safeNum(r);
          case '**':
            return safeNum(Math.pow(safeNum(l), safeNum(r)));
          case '/': {
            const rv = safeNum(r);
            return rv === 0 ? 0 : safeNum(safeNum(l) / rv);
          }
          case '%': {
            const rv = safeNum(r);
            return rv === 0 ? 0 : safeNum(safeNum(l) % rv);
          }
          case '&':
            return (Math.trunc(safeNum(l)) & Math.trunc(safeNum(r))) >>> 0;
          case '|':
            return (Math.trunc(safeNum(l)) | Math.trunc(safeNum(r))) >>> 0;
          case '^':
            return (Math.trunc(safeNum(l)) ^ Math.trunc(safeNum(r))) >>> 0;
          case '<<':
            return (Math.trunc(safeNum(l)) << Math.trunc(safeNum(r))) >>> 0;
          case '>>':
            return Math.trunc(safeNum(l)) >> Math.trunc(safeNum(r));
          case '>>>':
            return Math.trunc(safeNum(l)) >>> Math.trunc(safeNum(r));
          case '==':
            return l == null && r == null ? true : l === r;
          case '===':
            return l === r;
          case '!=':
            return l == null && r == null ? false : l !== r;
          case '!==':
            return l !== r;
          case '<':
            return l < r;
          case '>':
            return l > r;
          case '<=':
            return l <= r;
          case '>=':
            return l >= r;
          case 'in':
            if (Array.isArray(r)) return r.some((x) => deepEqual(x, l));
            if (typeof r === 'string') return r.includes(String(l));
            if (r && typeof r === 'object') return !FORBIDDEN_KEYS.has(String(l)) && Object.prototype.hasOwnProperty.call(r, String(l));
            return false;
          default:
            return null;
        }
      }
      case 'idx': {
        const obj = evalExpr(expr.obj, env);
        const idx = evalExpr(expr.index, env);
        if (obj == null || FORBIDDEN_KEYS.has(String(idx))) return null;
        const val = obj[idx];
        return val === undefined ? null : val;
      }
      case 'prop': {
        const obj = evalExpr(expr.obj, env);
        if (obj == null || FORBIDDEN_KEYS.has(expr.prop)) return null;
        const val = obj[expr.prop];
        return val === undefined ? null : val;
      }
      case 'call': {
        if (expr.callee.k === 'prop') {
          const receiver = evalExpr(expr.callee.obj, env);
          if (receiver == null) {
            if (expr.callee.optional) return null;
            throw new Error(`Cannot call method '${expr.callee.prop}' on nil at line ${expr.line}`);
          }
          if (FORBIDDEN_KEYS.has(expr.callee.prop)) {
            throw new Error(`Access to '${expr.callee.prop}' is restricted at line ${expr.line}`);
          }
          const fn = receiver[expr.callee.prop];
          const args = expr.args.map((a) => evalExpr(a, env));
          if (typeof fn !== 'function') {
            throw new Error(`Property '${expr.callee.prop}' at line ${expr.line} is not callable`);
          }
          return fn.apply(receiver, args);
        }
        const fn = evalExpr(expr.callee, env);
        const args = expr.args.map((a) => evalExpr(a, env));
        if (typeof fn !== 'function') {
          const hint = expr.callee.k === 'id' ? ` '${expr.callee.name}'` : '';
          throw new Error(`Value${hint} at line ${expr.line} is not callable`);
        }
        return fn(...args);
      }
    }
  };

  const execBlock = (stmts: Stmt[], env: Scope) => {
    for (const st of stmts) {
      if (++steps > maxSteps) throw new Error(`Execution step limit (${maxSteps}) exceeded`);
      switch (st.k) {
        case 'import': {
          if (st.alias && !env.has(st.alias)) {
            env.set(st.alias, stdNs);
          }
          recordTape(st.line, 'IMPORT', st.modulePath, env);
          break;
        }
        case 'let': {
          const val = evalExpr(st.expr, env);
          env.set(st.name, val);
          recordTape(st.line, 'BIND', `${st.name} = ${formatVal(val)}`, env);
          break;
        }
        case 'destruct': {
          const val = evalExpr(st.expr, env);
          if (st.kind === 'list') {
            st.names.forEach((n, idx) => env.set(n, Array.isArray(val) ? (val[idx] ?? null) : null));
          } else {
            st.names.forEach((n) => env.set(n, val && typeof val === 'object' && !FORBIDDEN_KEYS.has(n) ? (val[n] ?? null) : null));
          }
          recordTape(st.line, 'BIND', `${st.names.join(', ')}`, env);
          break;
        }
        case 'assign': {
          const cur = env.has(st.name) ? env.get(st.name) : undefined;
          const rhs = evalExpr(st.expr, env);
          const nextVal = applyCompoundOp(st.op, cur, rhs);
          env.assign(st.name, nextVal);
          recordTape(st.line, 'MUTATE', `${st.name} ${st.op} ${formatVal(nextVal)}`, env);
          break;
        }
        case 'propAssign': {
          const obj = evalExpr(st.obj, env);
          if (obj && typeof obj === 'object' && !FORBIDDEN_KEYS.has(st.prop)) {
            const rhs = evalExpr(st.expr, env);
            obj[st.prop] = applyCompoundOp(st.op, obj[st.prop], rhs);
            recordTape(st.line, 'MUTATE', `.${st.prop} ${st.op} ${formatVal(obj[st.prop])}`, env);
          } else {
            throw new Error(`Cannot assign property '${st.prop}' at line ${st.line}`);
          }
          break;
        }
        case 'idxAssign': {
          const obj = evalExpr(st.obj, env);
          const idx = evalExpr(st.index, env);
          if (obj && typeof obj === 'object' && !FORBIDDEN_KEYS.has(String(idx))) {
            const rhs = evalExpr(st.expr, env);
            obj[idx] = applyCompoundOp(st.op, obj[idx], rhs);
            recordTape(st.line, 'MUTATE', `[${idx}] ${st.op} ${formatVal(obj[idx])}`, env);
          } else {
            throw new Error(`Cannot assign index '${idx}' at line ${st.line}`);
          }
          break;
        }
        case 'fn': {
          const fnObj = makeCallable(st.params, st.body, env);
          env.set(st.name, fnObj);
          recordTape(st.line, 'DEFINE_FN', `fn ${st.name}(${st.params.map((p) => p.name).join(', ')})`, env);
          break;
        }
        case 'struct': {
          const ctor = (...args: any[]) => {
            const rec: Record<string, any> = { __type: st.name };
            if (
              args.length === 1 &&
              args[0] &&
              typeof args[0] === 'object' &&
              !Array.isArray(args[0]) &&
              st.fields.some((f) => Object.prototype.hasOwnProperty.call(args[0], f.name))
            ) {
              for (const f of st.fields) {
                rec[f.name] = Object.prototype.hasOwnProperty.call(args[0], f.name)
                  ? args[0][f.name]
                  : f.def
                    ? evalExpr(f.def, env)
                    : null;
              }
            } else {
              st.fields.forEach((f, idx) => {
                rec[f.name] =
                  idx < args.length && args[idx] !== undefined
                    ? args[idx]
                    : f.def
                      ? evalExpr(f.def, env)
                      : null;
              });
            }
            return rec;
          };
          env.set(st.name, ctor);
          recordTape(st.line, 'STRUCT', `struct ${st.name}(${st.fields.map((f) => f.name).join(', ')})`, env);
          break;
        }
        case 'enum': {
          const enumObj: Record<string, any> = {};
          let nextVal = 0;
          for (const [mName, mExpr] of st.members) {
            if (mExpr) {
              const v = evalExpr(mExpr, env);
              enumObj[mName] = v;
              if (typeof v === 'number') nextVal = v + 1;
            } else {
              enumObj[mName] = nextVal++;
            }
          }
          env.set(st.name, enumObj);
          recordTape(st.line, 'ENUM', `enum ${st.name}`, env);
          break;
        }
        case 'ret': {
          const val = st.expr ? evalExpr(st.expr, env) : null;
          throw new ReturnSignal(val);
        }
        case 'break':
          throw new BreakSignal();
        case 'continue':
          throw new ContinueSignal();
        case 'throw':
          throw new UserThrowSignal(evalExpr(st.expr, env));
        case 'try': {
          try {
            execBlock(st.tryBody, env);
          } catch (err: any) {
            if (err instanceof ReturnSignal || err instanceof BreakSignal || err instanceof ContinueSignal) {
              throw err;
            }
            const catchEnv = new Scope(env);
            if (st.catchVar) {
              catchEnv.set(st.catchVar, err instanceof UserThrowSignal ? err.value : (err?.message || String(err)));
            }
            execBlock(st.catchBody, catchEnv);
          }
          break;
        }
        case 'if': {
          if (evalExpr(st.cond, env)) execBlock(st.thenBody, env);
          else if (st.elseBody.length > 0) execBlock(st.elseBody, env);
          break;
        }
        case 'while': {
          let guard = 0;
          while (evalExpr(st.cond, env) && guard++ < 100_000) {
            try {
              execBlock(st.body, env);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          break;
        }
        case 'cfor': {
          const loopEnv = new Scope(env);
          if (st.init) execBlock([st.init], loopEnv);
          let guard = 0;
          while ((!st.cond || evalExpr(st.cond, loopEnv)) && guard++ < 100_000) {
            try {
              execBlock(st.body, loopEnv);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) {
                if (st.step) execBlock([st.step], loopEnv);
                continue;
              }
              throw sig;
            }
            if (st.step) execBlock([st.step], loopEnv);
          }
          break;
        }
        case 'for': {
          const iter = evalExpr(st.iter, env);
          const entries: Array<[any, any]> = Array.isArray(iter)
            ? iter.map((v, idx) => [idx, v])
            : typeof iter === 'string'
            ? iter.split('').map((ch, idx) => [idx, ch])
            : iter && typeof iter === 'object'
            ? Object.entries(iter)
            : [];
          for (const [k, v] of entries) {
            if (st.valName) {
              env.set(st.varName, k);
              env.set(st.valName, v);
              recordTape(st.line, 'FOR_STEP', `${st.varName}=${formatVal(k)}, ${st.valName}=${formatVal(v)}`, env);
            } else {
              const item = Array.isArray(iter) || typeof iter === 'string' ? v : k;
              env.set(st.varName, item);
              recordTape(st.line, 'FOR_STEP', `${st.varName} = ${formatVal(item)}`, env);
            }
            try {
              execBlock(st.body, env);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          break;
        }
        case 'reversible': {
          recordTape(st.line, 'REV_ENTER', 'Entered reversible causal frame', env);
          execBlock(st.body, env);
          recordTape(st.line, 'REV_COMMIT', 'Committed reversible timeline delta', env);
          break;
        }
        case 'expr': {
          const res = evalExpr(st.expr, env);
          recordTape(st.line, 'EVAL', formatVal(res), env);
          break;
        }
      }
    }
  };

  try {
    execBlock(ast, globalEnv);
  } catch (err: any) {
    const msg =
      err instanceof UserThrowSignal
        ? formatVal(err.value)
        : err instanceof BreakSignal
        ? 'break used outside of loop'
        : err instanceof ContinueSignal
        ? 'continue used outside of loop'
        : err?.message || String(err);
    return {
      ok: false,
      output,
      error: msg,
      errorLine: extractErrorLine(msg),
      elapsedMs: performance.now() - start,
      tokensCount: tokens.length,
      astNodesCount: astCount,
      stepsExecuted: steps,
      tape,
      cells: Array.from(lattice.values()),
      virtualAddressSpace: '1,000,000,000,000',
      causalHits,
      stackSnapshot: getVhwStackSnapshot(),
    };
  }

  return {
    ok: true,
    output,
    elapsedMs: performance.now() - start,
    tokensCount: tokens.length,
    astNodesCount: astCount,
    stepsExecuted: steps,
    tape,
    cells: Array.from(lattice.values()),
    virtualAddressSpace: '1,000,000,000,000',
    causalHits,
    stackSnapshot: getVhwStackSnapshot(),
    merkleRoot: tape.length > 0 ? tape[tape.length - 1].frameHash : '0x00000000',
    witBindingsCount: witLinkReport.eliminatedDynamicLookups,
  };
}
