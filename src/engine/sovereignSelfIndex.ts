/**
 * Sovereign Local Codebase, Language & Architecture Self-Indexer
 *
 * Ensures the entire VHW + Angel Aether + ASI system can explain, troubleshoot,
 * and synthesize against its own specifications, runtime primitives, and hardware HAL
 * 100% offline with zero external documentation or cloud search dependency.
 */

import { Pixel100DSubstrate } from './aetherDeepSubstrateEngine.ts';

export interface SovereignDocEntry {
  id: string;
  title: string;
  category: 'language' | 'substrate' | 'ai-architecture' | 'hardware-hal' | 'security' | 'standalone';
  summary: string;
  keywords: string[];
  sourceRef: string;
}

export const CORE_SOVEREIGN_DOCS: SovereignDocEntry[] = [
  {
    id: 'doc-aether-wasm',
    title: 'Self-Hosting Aether (.ae) -> Binary WebAssembly Compiler',
    category: 'language',
    summary:
      'Compiles pure Aether functions into validated WebAssembly (WebAssembly.validate + instantiate) with arithmetic, comparisons, ternaries, mutual recursion, bitwise ops (& | ^ << >>), and imperative while/if/let/return blocks.',
    keywords: ['aether', 'wasm', 'webassembly', 'compiler', 'bitwise', 'while', 'fn', 'compile'],
    sourceRef: 'src/engine/aetherDeepSubstrateEngine.ts',
  },
  {
    id: 'doc-wit-subtractive',
    title: 'WIT Subtractive Linker & Dynamic Capability Tables',
    category: 'substrate',
    summary:
      'Resolves symbolic primitives (port_open, vhw_lightnet_route, pixel_set, vstorage_write, entangle, vtee_attest) at link time into flat typed Int32Array/Uint32Array descriptor tables with dynamic growth past 64 slots and 64B cache-line offsets.',
    keywords: ['wit', 'subtractive', 'port_open', 'qp', 'cache-line', 'substrate', 'handle', 'descriptor'],
    sourceRef: 'src/engine/aetherSubstrate.ts',
  },
  {
    id: 'doc-unrestricted-playground',
    title: 'Unrestricted ASI Token & Context Pipeline',
    category: 'ai-architecture',
    summary:
      'Playground defaults to Unrestricted (0) token budget (4096 server / 32768 WebGPU / 512-4096 Pure BitNet), 48-turn multi-turn history, up to 200K char attachments packed into lossless RGB24 Pixel-RAG, and 5000+ training samples.',
    keywords: ['unrestricted', 'tokens', 'context', 'history', 'pixel-rag', 'playground', 'bitnet', 'onnx'],
    sourceRef: 'server.ts & src/components/AetherPlayground.tsx',
  },
  {
    id: 'doc-asi-skill-matrix',
    title: 'Zero-Hindrance ASI Adaptive Skill Matrix',
    category: 'ai-architecture',
    summary:
      'Stores up to 10,000 skills indexed by 100D inside-out pixel embeddings and Prime-Harmonic Infinite-D coordinates. New skills adapt in 0 epochs with optional live WASM verification, hot-injected across all 10 agents via injectInstantSkillMemory.',
    keywords: ['skill', 'asi', 'agi', 'adapt', 'learn', '100d', 'plis', 'zero-hindrance', 'wasm'],
    sourceRef: 'src/engine/asiSkillEngine.ts',
  },
  {
    id: 'doc-10t-ply-manifold',
    title: 'Aether 10.00T 5,000-Expert 3D PLY Manifold',
    category: 'ai-architecture',
    summary:
      'Eliminates 99.88% of inactive experts per query across a 3D PLY voxel manifold using O(1) spatial decoding to activate top-6 specialized experts in sub-millisecond latency without sequential autoregressive bottlenecks.',
    keywords: ['10t', '5000', 'ply', 'voxel', 'manifold', 'moe', 'expert', 'elimination'],
    sourceRef: 'src/engine/aetherPly10TManifold.ts',
  },
  {
    id: 'doc-bare-metal-hal',
    title: 'VHW Bare-Metal HAL & Multi-OS Disk Image Builder',
    category: 'hardware-hal',
    summary:
      'Emulates and verifies real sector transactions across SD/eMMC MBR+FAT32, NVMe PCIe queues, SPI NOR flash A/B slots, physical RAM DMA rings, Multi-ISA CPU (x86_64/aarch64/riscv64/wasm32), Wi-Fi 802.11ax, BLE 5.4, LiDAR SLAM A*, and Hamming(7,4) ECC.',
    keywords: ['bare-metal', 'sd', 'ssd', 'nvme', 'rom', 'ram', 'dma', 'cpu', 'gpu', 'wifi', 'bluetooth', 'img', 'mbr', 'gpt'],
    sourceRef: 'src/engine/vhwBareMetalEngine.ts',
  },
  {
    id: 'doc-pixel-firewall',
    title: 'Pixel-Isolation Security Firewall & OWASP SAST',
    category: 'security',
    summary:
      'Quarantines untrusted payloads inside inert VHW1 RGBA pixel buffers before parsing, detects OWASP CWE-79/89/95/918 sinks, verifies Ring-LWE post-quantum KEM (q=3329), 1536-bit Schnorr NIZK proofs, and SHA-256 Merkle trees.',
    keywords: ['firewall', 'quarantine', 'owasp', 'xss', 'sqli', 'ring-lwe', 'schnorr', 'merkle', 'security'],
    sourceRef: 'src/engine/pixelFirewall.ts & src/engine/advancedCodeArchSecEngine.ts',
  },
  {
    id: 'doc-sovereign-cartridge',
    title: 'Portable Sovereign Brain Cartridge & Offline PWA Independence',
    category: 'standalone',
    summary:
      'Exports adapted ASI skills, PLIS memories, and Pixel Vault entries into a CRC32/SHA-256 verified JSON or lossless VHW1 PNG cartridge, pairs with a zero-CDN Service Worker offline fallback, and generates single-file ANGEL_AETHER_FULL_SYSTEM.html & VHW_FINAL_EDITION.html.',
    keywords: ['standalone', 'offline', 'pwa', 'cartridge', 'export', 'import', 'independent', 'html', 'png'],
    sourceRef: 'src/engine/sovereignCartridge.ts & src/engine/sovereignOfflineEngine.ts',
  },
];

export class SovereignSelfIndex {
  private readonly docs = new Map<string, SovereignDocEntry>();
  private readonly substrate = new Pixel100DSubstrate(10_000);

  constructor(seedCore = true) {
    if (seedCore) {
      for (const doc of CORE_SOVEREIGN_DOCS) {
        this.addDoc(doc);
      }
    }
  }

  addDoc(doc: SovereignDocEntry): void {
    this.docs.set(doc.id, doc);
    this.substrate.register(
      `${doc.id}::${doc.title} | ${doc.keywords.join(' ')} | ${doc.summary}`,
      { confidence: 0.98, pinnedSide: true }
    );
  }

  size(): number {
    return this.docs.size;
  }

  listDocs(): SovereignDocEntry[] {
    return Array.from(this.docs.values());
  }

  query(prompt: string, topK = 3): Array<{ doc: SovereignDocEntry; score: number }> {
    const clean = prompt.trim().toLowerCase();
    if (!clean) return [];
    const tokens = Array.from(new Set(clean.split(/[^a-z0-9_+.-]+/).filter((w) => w.length >= 3)));
    const cosHits = this.substrate.cosineSearch(clean, Math.min(12, this.docs.size));
    const cosMap = new Map<string, number>();
    for (const hit of cosHits) {
      const idx = hit.text.indexOf('::');
      if (idx > 0) cosMap.set(hit.text.slice(0, idx), hit.similarity);
    }

    const scored: Array<{ doc: SovereignDocEntry; score: number }> = [];
    for (const doc of this.docs.values()) {
      const hay = `${doc.title} ${doc.summary} ${doc.keywords.join(' ')}`.toLowerCase();
      let kwHits = 0;
      for (const k of doc.keywords) {
        if (clean.includes(k)) kwHits++;
      }
      for (const t of tokens) {
        if (hay.includes(t)) kwHits += 0.5;
      }
      const cos = cosMap.get(doc.id) ?? 0.2;
      const score = Number(Math.min(0.99, cos * 0.45 + Math.min(0.54, kwHits * 0.14)).toFixed(3));
      if (score >= 0.34 || kwHits >= 1.5) {
        scored.push({ doc, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}

let globalSelfIndex: SovereignSelfIndex | null = null;

export function getGlobalSovereignSelfIndex(): SovereignSelfIndex {
  if (!globalSelfIndex) {
    globalSelfIndex = new SovereignSelfIndex(true);
  }
  return globalSelfIndex;
}
