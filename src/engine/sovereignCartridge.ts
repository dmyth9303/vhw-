/**
 * Portable Sovereign Brain Cartridge (JSON + Lossless VHW1 RGBA PNG Envelope)
 *
 * Packages all learned ASI Adaptive Skills, Trained PLIS Neural Memories,
 * Knowledge Vault records, and Sovereign Self-Index specs into a single
 * CRC32-verified portable artifact that can move cleanly between servers,
 * offline browsers, PWA installs, and standalone HTML editions.
 */

import type { AsiSkillDefinition } from './asiSkillEngine.ts';
import type { EmbeddedKnowledgeRecord } from './vhwBuiltInAgentsBundle.ts';

export interface SovereignCartridgePlisMemory {
  agentId: string;
  prompt: string;
  target: string;
  domain: string;
  updatedAt?: string;
}

export interface SovereignBrainCartridge {
  format: 'vhw-cartridge-v1';
  exportedAtIso: string;
  sourceLabel: string;
  stats: {
    skillsCount: number;
    customSkillsCount: number;
    plisMemoriesCount: number;
    knowledgeRecordsCount: number;
  };
  crc32Hex: string;
  skills: AsiSkillDefinition[];
  plisMemories: SovereignCartridgePlisMemory[];
  knowledgeRecords: EmbeddedKnowledgeRecord[];
}

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1;
    }
    t[i] = c >>> 0;
  }
  return t;
})();

export function computeCrc32Hex(bytes: Uint8Array): string {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return '0x' + ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

export function buildSovereignCartridge(input: {
  sourceLabel?: string;
  skills: AsiSkillDefinition[];
  plisMemories: SovereignCartridgePlisMemory[];
  knowledgeRecords: EmbeddedKnowledgeRecord[];
}): SovereignBrainCartridge {
  const payload = {
    skills: input.skills,
    plisMemories: input.plisMemories,
    knowledgeRecords: input.knowledgeRecords,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const crc32Hex = computeCrc32Hex(payloadBytes);

  return {
    format: 'vhw-cartridge-v1',
    exportedAtIso: new Date().toISOString(),
    sourceLabel: input.sourceLabel || 'Angel Aether x VHW Sovereign Studio',
    stats: {
      skillsCount: input.skills.length,
      customSkillsCount: input.skills.filter((s) => !s.builtin).length,
      plisMemoriesCount: input.plisMemories.length,
      knowledgeRecordsCount: input.knowledgeRecords.length,
    },
    crc32Hex,
    skills: input.skills,
    plisMemories: input.plisMemories,
    knowledgeRecords: input.knowledgeRecords,
  };
}

export function verifyAndParseSovereignCartridge(raw: unknown): {
  ok: boolean;
  cartridge?: SovereignBrainCartridge;
  error?: string;
} {
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object' || (obj as any).format !== 'vhw-cartridge-v1') {
      return { ok: false, error: 'Invalid cartridge header: expected format vhw-cartridge-v1' };
    }
    const cart = obj as SovereignBrainCartridge;
    if (!Array.isArray(cart.skills) || !Array.isArray(cart.plisMemories) || !Array.isArray(cart.knowledgeRecords)) {
      return { ok: false, error: 'Corrupted cartridge arrays.' };
    }
    const recomputed = computeCrc32Hex(
      new TextEncoder().encode(
        JSON.stringify({
          skills: cart.skills,
          plisMemories: cart.plisMemories,
          knowledgeRecords: cart.knowledgeRecords,
        })
      )
    );
    if (cart.crc32Hex && cart.crc32Hex !== recomputed) {
      return {
        ok: false,
        error: `CRC32 mismatch (expected ${cart.crc32Hex}, computed ${recomputed})`,
      };
    }
    return { ok: true, cartridge: { ...cart, crc32Hex: recomputed } };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to parse cartridge JSON' };
  }
}

/**
 * Wraps any cartridge JSON inside a lossless VHW1 RGBA Pixel Canvas Payload
 * (usable in browser canvas PNG export or offline pixel cartridge exchange).
 */
export function encodeCartridgeToRgbaFrame(cartridge: SovereignBrainCartridge): {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  byteLength: number;
} {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(cartridge));
  const totalBytes = 8 + jsonBytes.length;
  const neededPixels = Math.max(64, Math.ceil(totalBytes / 3));
  const width = Math.max(16, Math.ceil(Math.sqrt(neededPixels)));
  const height = Math.ceil(neededPixels / width);
  const rgba = new Uint8ClampedArray(width * height * 4);

  const envelope = new Uint8Array(totalBytes);
  // Magic header "VHW1"
  envelope[0] = 0x56;
  envelope[1] = 0x48;
  envelope[2] = 0x57;
  envelope[3] = 0x31;
  new DataView(envelope.buffer).setUint32(4, jsonBytes.length, true);
  envelope.set(jsonBytes, 8);

  const totalPixels = width * height;
  for (let p = 0; p < totalPixels; p++) {
    const bi = p * 3;
    const oi = p * 4;
    if (bi < envelope.length) {
      rgba[oi] = envelope[bi];
      rgba[oi + 1] = envelope[bi + 1] ?? 0;
      rgba[oi + 2] = envelope[bi + 2] ?? 0;
      rgba[oi + 3] = 255;
    } else {
      rgba[oi] = 9;
      rgba[oi + 1] = 14;
      rgba[oi + 2] = 24;
      rgba[oi + 3] = 255;
    }
  }
  return { width, height, rgba, byteLength: jsonBytes.length };
}

export function decodeCartridgeFromRgbaFrame(rgba: Uint8ClampedArray): {
  ok: boolean;
  cartridge?: SovereignBrainCartridge;
  error?: string;
} {
  const pixelCount = Math.floor(rgba.length / 4);
  const raw = new Uint8Array(pixelCount * 3);
  for (let p = 0; p < pixelCount; p++) {
    const oi = p * 4;
    const bi = p * 3;
    raw[bi] = rgba[oi];
    raw[bi + 1] = rgba[oi + 1];
    raw[bi + 2] = rgba[oi + 2];
  }
  if (raw.length < 8 || raw[0] !== 0x56 || raw[1] !== 0x48 || raw[2] !== 0x57 || raw[3] !== 0x31) {
    return { ok: false, error: 'Missing VHW1 pixel header' };
  }
  const len = new DataView(raw.buffer).getUint32(4, true);
  if (len <= 0 || 8 + len > raw.length) {
    return { ok: false, error: 'Truncated VHW1 pixel cartridge payload' };
  }
  const jsonStr = new TextDecoder().decode(raw.subarray(8, 8 + len));
  return verifyAndParseSovereignCartridge(jsonStr);
}
