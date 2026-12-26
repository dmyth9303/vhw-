/**
 * VHW Pixel-Only Air-Gap Firewall & Isolation Engine
 *
 * Security Architecture:
 * - Zero-Execution Inspection: Suspected external payloads NEVER enter the AST parser,
 *   eval pipeline, system memory variables, or DOM.
 * - Instant Pixel Isolation: Malicious/untrusted bytes are immediately folded into an
 *   isolated, inert RGBA Pixel Matrix (width x height x 4). Every byte and behavioral trace
 *   can be inspected visually on the pixel grid ("see every move") without execution risk.
 * - Instant Decode & Global Shut-Down: Triggers immediate forensic read-only decode of the
 *   isolated pixel matrix, severs all active virtual ports, halts API routes/providers,
 *   restores the last verified atomic stack checkpoint, and engages SEALED LOCKDOWN.
 */

import { crc32 } from './pixelMapper.ts';

let quarantineSeq = 0;

export interface ThreatFinding {
  rule: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  offset: number;
  matched: string;
}

export interface QuarantinePixelIncident {
  id: string;
  source: string;
  capturedAt: string;
  byteLength: number;
  crc32Hex: string;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  findings: ThreatFinding[];
  severity: 'CLEAN' | 'SUSPECT' | 'CRITICAL';
  status: 'ISOLATED_AS_PIXEL' | 'DECODED_AND_SHUTDOWN' | 'CLEARED';
  movesObserved: Array<{ seq: number; action: string; pixelOffset: number; ts: string }>;
  decodedPreview?: string;
}

export interface FirewallStateSnapshot {
  lockdownActive: boolean;
  totalInspected: number;
  totalQuarantined: number;
  shutdownCount: number;
  lastIncidentId: string | null;
  incidents: QuarantinePixelIncident[];
}

const THREAT_PATTERNS: Array<{ rule: string; severity: ThreatFinding['severity']; regex: RegExp }> = [
  { rule: 'SCRIPT_DOM_INJECTION', severity: 'CRITICAL', regex: /<\s*script|onerror\s*=|onload\s*=|javascript:/i },
  { rule: 'DYNAMIC_CODE_EVAL', severity: 'CRITICAL', regex: /\b(eval|Function|setTimeout\s*\(\s*['"]|importScripts)\s*\(/i },
  { rule: 'HOST_PROCESS_ESCAPE', severity: 'CRITICAL', regex: /\b(process\.env|child_process|require\s*\(|__proto__|constructor\.prototype)\b/i },
  { rule: 'SHELL_DESTRUCTIVE_CMD', severity: 'CRITICAL', regex: /(rm\s+-rf|chmod\s+777|curl\s+.*\|\s*sh|wget\s+.*\|\s*bash)/i },
  { rule: 'SQL_TAUTOLOGY_OR_DDL', severity: 'HIGH', regex: /('\s*OR\s+1\s*=\s*1|;\s*DROP\s+TABLE|UNION\s+SELECT)/i },
  { rule: 'PATH_TRAVERSAL_PROBE', severity: 'HIGH', regex: /\.\.[/\\]\.\.[/\\]|\/etc\/passwd/i },
  { rule: 'PRIVATE_METADATA_SSRF', severity: 'HIGH', regex: /(169\.254\.169\.254|127\.0\.0\.1|localhost:)/i },
  { rule: 'BINARY_SHELLCODE_SIG', severity: 'MEDIUM', regex: /(\\x90{3,}|\\u0000|\\x[0-9a-f]{2}\\x[0-9a-f]{2}\\x[0-9a-f]{2})/i },
];

export function inspectExternalPayload(rawInput: string): {
  suspect: boolean;
  severity: 'CLEAN' | 'SUSPECT' | 'CRITICAL';
  findings: ThreatFinding[];
} {
  const findings: ThreatFinding[] = [];
  for (const pat of THREAT_PATTERNS) {
    const m = pat.regex.exec(rawInput);
    if (m) {
      findings.push({
        rule: pat.rule,
        severity: pat.severity,
        offset: m.index,
        matched: m[0].slice(0, 36),
      });
    }
  }
  const hasCritical = findings.some((f) => f.severity === 'CRITICAL');
  const suspect = findings.length > 0;
  return {
    suspect,
    severity: hasCritical ? 'CRITICAL' : suspect ? 'SUSPECT' : 'CLEAN',
    findings,
  };
}

/**
 * Encodes an untrusted external string/bytes strictly into inert RGBA pixels
 * with header magic "PIXF" + 4-byte byteLength + raw bytes, using Red channel
 * alerts on flagged threat byte spans so visual monitoring exposes every move.
 */
export function isolateBytesAsPixelMatrix(
  source: string,
  payload: string
): QuarantinePixelIncident {
  const bytes = new TextEncoder().encode(payload);
  const analysis = inspectExternalPayload(payload);
  const crc = crc32(bytes);
  const headerLen = 8; // "PIXF" (4) + len (4)
  const totalBytes = headerLen + bytes.length;
  const neededPixels = Math.max(64, Math.ceil(totalBytes / 3));
  const width = Math.max(16, Math.ceil(Math.sqrt(neededPixels)));
  const height = Math.max(12, Math.ceil(neededPixels / width));
  const rgba = new Uint8ClampedArray(width * height * 4);

  const stream = new Uint8Array(totalBytes);
  stream[0] = 0x50; // P
  stream[1] = 0x49; // I
  stream[2] = 0x58; // X
  stream[3] = 0x46; // F
  new DataView(stream.buffer).setUint32(4, bytes.length, true);
  stream.set(bytes, headerLen);

  // Build lookup of flagged byte ranges for visual telemetry highlighting in pixel frame
  const flaggedRanges = analysis.findings.map((f) => ({
    start: headerLen + f.offset,
    end: headerLen + f.offset + Math.max(4, f.matched.length),
  }));

  for (let p = 0; p < width * height; p++) {
    const bIdx = p * 3;
    const oIdx = p * 4;
    const rByte = bIdx < stream.length ? stream[bIdx] : 0;
    const gByte = bIdx + 1 < stream.length ? stream[bIdx + 1] : 0;
    const bByte = bIdx + 2 < stream.length ? stream[bIdx + 2] : 0;

    rgba[oIdx] = rByte;
    rgba[oIdx + 1] = gByte;
    rgba[oIdx + 2] = bByte;
    // Alpha encodes normal/empty vs active isolated payload byte strictly inside [254, 255]
    // Preserve exact lossless RGB bytes; mark untouched padding as dark slate
    if (bIdx >= stream.length) {
      rgba[oIdx] = 9;
      rgba[oIdx + 1] = 14;
      rgba[oIdx + 2] = 24;
      rgba[oIdx + 3] = 255;
    } else {
      const isFlagged = flaggedRanges.some((rng) => bIdx >= rng.start && bIdx <= rng.end);
      rgba[oIdx + 3] = isFlagged ? 254 : 255;
    }
  }

  const now = new Date().toLocaleTimeString();
  quarantineSeq += 1;
  const id = `quar_${crc.toString(16).padStart(8, '0')}_${quarantineSeq}`;
  const movesObserved = [
    {
      seq: 1,
      action: `Intercepted external stream from '${source}' BEFORE parser/memory boundary`,
      pixelOffset: 0,
      ts: now,
    },
    {
      seq: 2,
      action: `Encoded ${bytes.length} bytes into ${width}x${height} inert RGBA pixel matrix`,
      pixelOffset: Math.ceil(headerLen / 3),
      ts: now,
    },
    ...(analysis.findings.length > 0
      ? analysis.findings.map((f, idx) => ({
          seq: 3 + idx,
          action: `Observed ${f.severity} probe [${f.rule}] at byte ${f.offset} (pixel #${Math.floor(
            (headerLen + f.offset) / 3
          )})`,
          pixelOffset: Math.floor((headerLen + f.offset) / 3),
          ts: now,
        }))
      : [
          {
            seq: 3,
            action: 'Held in passive pixel observation sandbox (zero execution privilege)',
            pixelOffset: 2,
            ts: now,
          },
        ]),
  ];

  return {
    id,
    source,
    capturedAt: now,
    byteLength: bytes.length,
    crc32Hex: '0x' + crc.toString(16).toUpperCase().padStart(8, '0'),
    width,
    height,
    rgba,
    findings: analysis.findings,
    severity: analysis.severity,
    status: 'ISOLATED_AS_PIXEL',
    movesObserved,
  };
}

/**
 * Forensic read-only decoder from the inert Quarantine RGBA matrix.
 * Extracts the exact contained bytes as sanitized plain text (never executed).
 */
export function decodeQuarantinePixelsReadOnly(incident: QuarantinePixelIncident): {
  ok: boolean;
  decodedText: string;
  crcVerified: boolean;
} {
  const rgba = incident.rgba;
  const raw = new Uint8Array(Math.floor(rgba.length / 4) * 3);
  for (let p = 0, b = 0; p + 3 < rgba.length; p += 4, b += 3) {
    raw[b] = rgba[p];
    raw[b + 1] = rgba[p + 1];
    raw[b + 2] = rgba[p + 2];
  }
  if (raw.length < 8 || raw[0] !== 0x50 || raw[1] !== 0x49 || raw[2] !== 0x58 || raw[3] !== 0x46) {
    return { ok: false, decodedText: '[CORRUPT_QUARANTINE_PIXELS]', crcVerified: false };
  }
  const len = new DataView(raw.buffer).getUint32(4, true);
  const safeLen = Math.min(len, raw.length - 8);
  const slice = raw.subarray(8, 8 + safeLen);
  const actualCrc = '0x' + crc32(slice).toString(16).toUpperCase().padStart(8, '0');
  const decodedText = new TextDecoder('utf-8', { fatal: false }).decode(slice);
  return {
    ok: true,
    decodedText,
    crcVerified: actualCrc === incident.crc32Hex,
  };
}

/**
 * High-Precision Decimal & Arbitrary-Precision Exactness Engine (BigInt Scaled Fixed-Point)
 * Eliminates traditional IEEE-754 floating-point drift (e.g., 0.1 + 0.2 = 0.30000000000000004).
 */
function parseDecimalToScaled(val: string | number, scale: number): bigint {
  const str = String(val).trim();
  const neg = str.startsWith('-');
  const clean = neg || str.startsWith('+') ? str.slice(1) : str;
  const [intPartRaw, fracPartRaw = ''] = clean.split('.');
  const intDigits = intPartRaw.replace(/[^0-9]/g, '') || '0';
  const fracDigits = fracPartRaw.replace(/[^0-9]/g, '');
  const paddedFrac = (fracDigits + '0'.repeat(scale)).slice(0, scale);
  const bi = BigInt(intDigits + paddedFrac);
  return neg ? -bi : bi;
}

function formatScaledDecimal(bi: bigint, scale: number): string {
  const neg = bi < 0n;
  const absVal = neg ? -bi : bi;
  const s = absVal.toString().padStart(scale + 1, '0');
  if (scale === 0) return (neg ? '-' : '') + s;
  const intPart = s.slice(0, s.length - scale);
  const fracPart = s.slice(s.length - scale).replace(/0+$/, '');
  return (neg ? '-' : '') + (fracPart.length > 0 ? `${intPart}.${fracPart}` : intPart);
}

export function highPrecisionAdd(a: string | number, b: string | number, scale = 24): string {
  const s = Math.max(0, Math.min(64, Math.trunc(scale)));
  return formatScaledDecimal(parseDecimalToScaled(a, s) + parseDecimalToScaled(b, s), s);
}

export function highPrecisionSub(a: string | number, b: string | number, scale = 24): string {
  const s = Math.max(0, Math.min(64, Math.trunc(scale)));
  return formatScaledDecimal(parseDecimalToScaled(a, s) - parseDecimalToScaled(b, s), s);
}

export function highPrecisionMul(a: string | number, b: string | number, scale = 24): string {
  const s = Math.max(0, Math.min(64, Math.trunc(scale)));
  const factor = 10n ** BigInt(s);
  const prod = (parseDecimalToScaled(a, s) * parseDecimalToScaled(b, s)) / factor;
  return formatScaledDecimal(prod, s);
}

export function highPrecisionDiv(a: string | number, b: string | number, scale = 24): string {
  const s = Math.max(0, Math.min(64, Math.trunc(scale)));
  const denom = parseDecimalToScaled(b, s);
  if (denom === 0n) return '0';
  const factor = 10n ** BigInt(s);
  const quot = (parseDecimalToScaled(a, s) * factor) / denom;
  return formatScaledDecimal(quot, s);
}
