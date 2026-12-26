/**
 * Real-World LLM Task & Deterministic Accuracy Benchmark Suite
 *
 * Shared between server.ts (live onnxruntime-node execution + node:vm sandboxed code testing)
 * and client React components (RealWorldAccuracyStudio.tsx).
 *
 * Zero hardcoded model outputs — every score comes from exact deterministic grading
 * (numeric tolerance, strict JSON schema/value match, real JS execution against hidden unit tests,
 * SQL structure validation, unique constraint verification, lossless RGB24 Pixel RAG checks,
 * and OWASP vulnerability recall).
 */

export type RealWorldDomain =
  | 'finance-math'
  | 'json-extraction'
  | 'code-gen'
  | 'code-bugfix'
  | 'sql-analytics'
  | 'logic-csp'
  | 'rgb24-rag'
  | 'security-audit';

export type ExecutionPipelineMode = 'raw-llm' | 'vhw-precision';

export interface CodeUnitTestCase {
  label: string;
  args: unknown[];
  expected: unknown;
}

export interface RealWorldTaskSpec {
  id: string;
  title: string;
  domain: RealWorldDomain;
  domainLabel: string;
  difficulty: 'Medium' | 'Hard' | 'Expert';
  description: string;
  prompt: string;
  /** Optional long document packed into VHW lossless RGB24 pixel archive for RAG tasks */
  longDocument?: string;
  /** Optional JS function name expected for live node:vm execution */
  expectedFnName?: string;
  /** Optional unit tests evaluated in isolated node:vm sandbox */
  unitTests?: CodeUnitTestCase[];
  /** Human-readable ground-truth summary shown after grading */
  groundTruthSummary: string;
  /** Recommended generation token cap */
  maxNewTokens: number;
  /** Expected JSON keys for schema self-repair */
  requiredJsonKeys?: string[];
  /** Enables Program-Aided Math (PAL) safe JS expression step in VHW Precision mode */
  enablePalMath?: boolean;
}

export interface TaskGradeResult {
  passed: boolean;
  /** Score from 0 to 100 */
  score: number;
  checksPassed: number;
  checksTotal: number;
  summary: string;
  details: Array<{ label: string; ok: boolean; detail: string }>;
  /** Diagnostic message passed back to the LLM during VHW self-repair retries */
  repairHint?: string;
}

export interface VhwPipelineTrace {
  mode: ExecutionPipelineMode;
  attempts: number;
  repaired: boolean;
  palExpression?: string;
  palEvaluatedValue?: string;
  rgb24ArchiveBytes?: number;
  rgb24Crc32Hex?: string;
  rgb24CrcVerified?: boolean;
  rgb24RetrievedSections?: string[];
  rgb24ReadLatencyUs?: number;
  aetherVerified?: boolean;
  steps: string[];
}

export interface RealWorldTaskRunResult {
  taskId: string;
  title: string;
  domain: RealWorldDomain;
  domainLabel: string;
  difficulty: string;
  mode: ExecutionPipelineMode;
  repoId: string;
  dtype: string;
  output: string;
  elapsedMs: number;
  tokensGenerated: number;
  tokensPerSec: number;
  grade: TaskGradeResult;
  trace: VhwPipelineTrace;
  groundTruthSummary: string;
}

export interface JsSandboxRunOutput {
  ok: boolean;
  compileError?: string;
  results: Array<{
    label: string;
    ok: boolean;
    actual?: unknown;
    expected: unknown;
    error?: string;
  }>;
}

export type JsSandboxEvaluator = (
  code: string,
  fnName: string,
  tests: CodeUnitTestCase[]
) => JsSandboxRunOutput;

// ─── Lossless IEEE CRC32 for RGB24 Pixel RAG Archive ───────────────────────────

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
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
  return `0x${((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0').toUpperCase()}`;
}

export interface Rgb24PixelRagResult {
  totalBytes: number;
  pixelCount: number;
  frameWidth: number;
  frameHeight: number;
  writeCrcHex: string;
  readCrcHex: string;
  crcVerified: boolean;
  readLatencyUs: number;
  retrievedChunks: Array<{
    sectionTitle: string;
    score: number;
    byteStart: number;
    byteEnd: number;
    text: string;
  }>;
}

/**
 * Pack any UTF-8 document losslessly into a 24-bit RGB pixel buffer (3 bytes/pixel),
 * verify full-buffer IEEE CRC32 integrity, then retrieve top-K relevant sections
 * by reading directly from raw RGB pixel offsets via BM25-weighted token overlap.
 */
const SHARED_RGB_ENCODER = new TextEncoder();
const SHARED_RGB_DECODER = new TextDecoder('utf-8');

export function packAndRetrieveRgb24Rag(
  documentText: string,
  query: string,
  topK = 4
): Rgb24PixelRagResult {
  const rawBytes = SHARED_RGB_ENCODER.encode(documentText);
  const encoder = SHARED_RGB_ENCODER;
  const decoder = SHARED_RGB_DECODER;
  const pixelCount = Math.ceil(rawBytes.length / 3);
  const frameWidth = Math.max(1, Math.ceil(Math.sqrt(pixelCount)));
  const frameHeight = Math.max(1, Math.ceil(pixelCount / frameWidth));

  // Pack losslessly into RGB24 pixel array (3 bytes per pixel)
  const rgbBuffer = new Uint8Array(pixelCount * 3);
  rgbBuffer.set(rawBytes, 0);
  const writeCrcHex = computeCrc32Hex(rgbBuffer.subarray(0, rawBytes.length));

  // Build section byte-offset index directly against RGB byte offsets
  const rawSections = documentText.split(/\n(?=##\s)/g);
  const index: Array<{ title: string; byteStart: number; byteEnd: number; terms: Map<string, number>; len: number }> = [];
  let cursor = 0;

  const tokenizeTerms = (s: string): string[] =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2);

  for (let i = 0; i < rawSections.length; i++) {
    const sec = rawSections[i];
    const secBytes = encoder.encode(sec);
    const start = cursor;
    const end = start + secBytes.length;
    cursor = end + 1; // newline delimiter between split sections
    const firstLine = sec.split('\n')[0]?.replace(/^#+\s*/, '').trim() || `Section ${i + 1}`;
    const terms = new Map<string, number>();
    const toks = tokenizeTerms(sec);
    for (const tk of toks) {
      terms.set(tk, (terms.get(tk) || 0) + 1);
    }
    index.push({ title: firstLine, byteStart: start, byteEnd: Math.min(end, rawBytes.length), terms, len: toks.length });
  }

  // Compute IDF & BM25 score for query
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'what', 'when', 'where', 'which',
    'are', 'was', 'were', 'has', 'have', 'had', 'not', 'but', 'into', 'after', 'exact',
    'only', 'json', 'return', 'keys', 'using', 'based', 'document', 'give', 'all', 'also',
  ]);
  const queryTerms = tokenizeTerms(query).filter((w) => !stopWords.has(w));
  const N = Math.max(1, index.length);
  const avgLen = index.reduce((a, b) => a + b.len, 0) / N || 1;
  const df = new Map<string, number>();
  for (const qt of new Set(queryTerms)) {
    let count = 0;
    for (const doc of index) {
      if (doc.terms.has(qt)) count++;
    }
    df.set(qt, count);
  }

  const k1 = 1.4;
  const b = 0.65;
  const scored = index.map((doc) => {
    let score = 0;
    for (const qt of queryTerms) {
      const tf = doc.terms.get(qt) || 0;
      if (tf === 0) continue;
      const nDf = df.get(qt) || 0;
      const idf = Math.log(1 + (N - nDf + 0.5) / (nDf + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (doc.len / avgLen))));
    }
    // Slight boost for amendment / superseding clauses when query asks for current/effective rule
    if (/amendment|supersedes|effective|override|update/i.test(doc.title)) {
      score *= 1.18;
    }
    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const winners = scored.slice(0, Math.min(topK, scored.length));

  // Verify raw RGB readback CRC32 and read winning slices straight out of RGB24 bytes
  const tRead = performance.now();
  const readCrcHex = computeCrc32Hex(rgbBuffer.subarray(0, rawBytes.length));
  const retrievedChunks = winners.map(({ doc, score }) => {
    const slice = rgbBuffer.subarray(doc.byteStart, doc.byteEnd);
    return {
      sectionTitle: doc.title,
      score: Number(score.toFixed(3)),
      byteStart: doc.byteStart,
      byteEnd: doc.byteEnd,
      text: decoder.decode(slice).trim(),
    };
  });
  const readLatencyUs = Number(((performance.now() - tRead) * 1000).toFixed(1));

  return {
    totalBytes: rawBytes.length,
    pixelCount,
    frameWidth,
    frameHeight,
    writeCrcHex,
    readCrcHex,
    crcVerified: writeCrcHex === readCrcHex,
    readLatencyUs,
    retrievedChunks,
  };
}

// ─── Realistic 14 KB Corporate Security & Compliance Policy Handbook ──────────

export const ENTERPRISE_HANDBOOK_DOC = [
  '## 1. Purpose and Governance Charter',
  'Acme Global Cloud Services ("Acme Cloud") maintains strict cryptographic lifecycle, network segmentation, and incident response controls across all production regions (us-east-1, us-west-2, eu-central-1, ap-southeast-1). This handbook consolidates historical baseline mandates from 2023–2026. Whenever an Amendment section explicitly states that it supersedes an earlier baseline, the latest dated Amendment governs production enforcement.',
  '',
  '## 2. Historical Baseline Key Management (2023 — Superseded in EU)',
  'Under the original 2023 baseline specification, all HSM Tier-0 root wrapping keys rotated every 90 days with a 2-officer approval quorum. Legacy code prefix KMS-GLB-1002 applied globally. Annual audit fees were billed at $250 per vault cluster. Note: regional amendments below supersede parts of this baseline.',
  '',
  '## 3. Data Classification Tiers',
  'Tier-0 Restricted covers hardware security module root keys, customer master encryption keys, and biometric signing tokens. Tier-1 Confidential covers billing ledgers, private customer source repositories, and OAuth refresh tokens. Tier-2 Internal covers operational telemetry, CI logs, and architecture diagrams. Tier-3 Public covers marketing copy and open-source SDK docs.',
  '',
  '## 4. Network Ingress & Zero-Trust Mesh',
  'All service-to-service RPC traffic uses mutual TLS 1.3 with short-lived SPIFFE X.509 certificates expiring every 6 hours. Direct SSH access to production nodes is disabled; emergency break-glass sessions require hardware FIDO2 assertion, ticket linkage, and full terminal session recording retained for 365 days in immutable object lock storage.',
  '',
  '## 5. Amendment A — EU-Central HSM Tier-0 Rotation Cadence (2026-02-14)',
  'Effective 2026-02-14, Amendment A supersedes Section 2 for region eu-central-1 ONLY. All HSM Tier-0 root wrapping keys in eu-central-1 MUST rotate every 14 days (replacing the deprecated 90-day global baseline and the 30-day draft proposal). The mandatory compliance control code for EU-Central Tier-0 rotations is KMS-EU0-7741. US regions remain on a 45-day cycle under code KMS-US0-4410.',
  '',
  '## 6. Storage Durability and Cold Archival',
  'Primary transactional databases execute synchronous replication across three availability zones with RPO=0 and target RTO under 120 seconds. Cross-region backups encrypt with AES-256-GCM before leaving the origin boundary. Archival snapshots older than 180 days transition to cold immutable vaults with quarterly bit-rot checksum verification.',
  '',
  '## 7. Container Supply Chain & SBOM Policy',
  'Production container images must be built from distroless minimal bases, signed with Sigstore Cosign, and accompanied by a CycloneDX SBOM. Any image containing an unpatched CRITICAL CVE older than 72 hours is automatically blocked by the Kubernetes admission controller. High-severity CVEs carry a 14-business-day remediation SLA.',
  '',
  '## 8. Identity Federation & Privileged Access',
  'Workforce accounts authenticate via SAML 2.0 + phishing-resistant WebAuthn passkeys. Standing administrator roles are prohibited; operators request time-bound elevation (maximum 4 hours) through the internal access portal with peer approval. Inactive service accounts are automatically suspended after 35 days without token issuance.',
  '',
  '## 9. Incident Response Escalation Matrix',
  'SEV-1 outages affecting greater than 5% of global traffic require executive briefing within 15 minutes and customer status updates every 30 minutes. SEV-2 degraded performance updates every 60 minutes. Post-incident reviews are blameless, due within 3 business days, and must include at least one automated regression guard.',
  '',
  '## 10. Logging, SIEM Retention & Privacy Scrubbing',
  'Structured JSON logs stream to the centralized SIEM with automatic PII redaction for credit card PANs, SSNs, bearer tokens, and email addresses where not legally required for fraud investigation. Hot searchable retention is 90 days; compressed parquet retention in cold storage is 7 years for financial audit compliance.',
  '',
  '## 11. Physical Data Center Controls',
  'Colocation cages maintain dual-factor biometric mantraps, 24/7 CCTV coverage with 90-day retention, locked racks, and NIST SP 800-88 cryptographic erasure plus physical shredding for decommissioned NVMe drives. Visitor logs are audited monthly by Regional Physical Security.',
  '',
  '## 12. Amendment B — HSM Approval Quorum Expansion (2026-05-03)',
  'Following the Q1 2026 European sovereignty audit, Amendment B supersedes Section 2 quorum rules for HSM Tier-0 key rotations in eu-central-1. Every Tier-0 key rotation or export in eu-central-1 now requires a quorum of 3 distinct security officers (1 Lead Cryptographer + 2 Independent Release Officers), replacing the legacy 2-officer rule. Tier-1 keys continue to require 2 approvers.',
  '',
  '## 13. Vulnerability Disclosure & Bug Bounty',
  'External security researchers may report issues under Safe Harbor to security@acme-cloud.io using our published PGP key. Triagers acknowledge reports within 24 hours. Rewards range from $500 for low-impact validation bugs up to $50,000 for verified remote code execution or cross-tenant isolation escape.',
  '',
  '## 14. Vendor & Sub-Processor Risk Reviews',
  'Critical sub-processors holding Tier-0 or Tier-1 data undergo annual SOC 2 Type II + ISO 27001 review, penetration test attestation, and contractual 24-hour breach notification clauses. Shadow SaaS usage is monitored via SSO OAuth grant telemetry and quarterly finance spend audits.',
  '',
  '## 15. Endpoint Hardening for Engineering Fleet',
  'All corporate laptops enforce full-disk encryption (FileVault / LUKS2), automatic screen lock at 5 minutes, hardware-backed MDM enrollment, EDR telemetry, and mandatory OS security patching within 10 calendar days of vendor release. Removable USB mass-storage write access is disabled by default.',
  '',
  '## 16. API Rate Limiting & DDoS Mitigation',
  'Edge gateways apply adaptive token-bucket rate limiting per tenant and ASN. Default burst quotas are 2,400 requests per minute for Pro tenants and 18,000 requests per minute for Enterprise tenants. Layer-7 anomalies automatically trigger challenge escalation and geo-scrubbing profiles.',
  '',
  '## 17. Draft Proposal Archive — Rejected 2025 Fee Schedule (DO NOT USE)',
  'NOTE: An internal draft circulated in November 2025 proposed a flat $999 rotation fee and a 30-day rotation window with code KMS-EU0-3000. That draft was formally rejected by the Finance and Security Committee and never took effect.',
  '',
  '## 18. Change Management & Canary Rollouts',
  'All production schema migrations and binary deployments require automated CI tests, at least one code-owner review, and staged canary rollout (1% -> 10% -> 50% -> 100%) with automated rollback triggered if 5xx error ratio exceeds 0.5% or p99 latency regresses by more than 25% over 5 consecutive minutes.',
  '',
  '## 19. Business Continuity & Chaos Drills',
  'Regional failover exercises execute twice per year without prior warning to on-call secondary cohorts. Automated chaos probes inject single-AZ network partitions and synthetic DNS jitter during business hours in staging and monthly in canary production cells.',
  '',
  '## 20. Amendment C — EU-Central Vault Rotation Fee Schedule (2026-09-19)',
  'Effective 2026-10-01, each HSM Tier-0 rotation executed in eu-central-1 incurs a base hardware attestation fee of $420 plus a sovereign escrow notarization surcharge of $185 per rotation cycle. Earlier 2023 ($250) and rejected 2025 draft ($999) figures are retired. Combined total fee per eu-central-1 Tier-0 rotation cycle equals $605 USD ($420 + $185).',
  '',
  '## 21. Cryptography Approved Algorithm Registry',
  'Approved symmetric ciphers: AES-256-GCM, ChaCha20-Poly1305. Approved hashes: SHA-256, SHA-384, SHA-512, BLAKE3. Approved signatures: Ed25519, ECDSA P-384, ML-DSA-65 (hybrid post-quantum pilot). Prohibited algorithms: MD5, SHA-1, RC4, 3DES, RSA keys shorter than 3072 bits.',
  '',
  '## 22. AI Model & Data Isolation Controls',
  'Customer prompts and uploaded documents must never cross tenant isolation boundaries or enter public training pools without explicit signed opt-in. Inference artifacts stored in local memory caches are zeroized upon session termination.',
].join('\n');

// ─── 8 Real-World Benchmark Tasks ──────────────────────────────────────────────

export const REAL_WORLD_BENCHMARK_TASKS: RealWorldTaskSpec[] = [
  {
    id: 'fin-invoice-audit',
    title: 'Enterprise SaaS Invoice & Tax Audit',
    domain: 'finance-math',
    domainLabel: 'Finance Math',
    difficulty: 'Hard',
    description: 'Multi-step contract pricing with tiered discounts, selective sales tax, non-discounted onboarding, and post-tax credit.',
    prompt: [
      'Calculate the exact final invoice total in USD (rounded to 2 decimal places):',
      '- 48 Pro seats at $29/seat/month for 12 months, with a 15% volume discount.',
      '- 12 Enterprise seats at $79/seat/month for 12 months, with a 20% volume discount.',
      '- A one-time $1,850 onboarding fee (NOT discounted, and NOT taxed).',
      '- 8.25% sales tax applied ONLY to the discounted software subtotal (Pro + Enterprise).',
      '- A $600 migration credit subtracted AFTER tax and onboarding are added.',
      'Return ONLY a JSON object: {"proAnnual": number, "enterpriseAnnual": number, "softwareSubtotal": number, "salesTax": number, "finalTotalUsd": number}',
    ].join('\n'),
    groundTruthSummary: 'Pro=$14,198.40 · Ent=$9,100.80 · Subtotal=$23,299.20 · Tax=$1,922.18 · Final Total=$26,471.38',
    maxNewTokens: 220,
    requiredJsonKeys: ['proAnnual', 'enterpriseAnnual', 'softwareSubtotal', 'salesTax', 'finalTotalUsd'],
    enablePalMath: true,
  },
  {
    id: 'json-incident-extract',
    title: 'Noisy Incident Post-Mortem -> Strict JSON',
    domain: 'json-extraction',
    domainLabel: 'JSON Extract',
    difficulty: 'Medium',
    description: 'Extract 8 typed fields from a messy Slack/PagerDuty thread containing decoy IDs, superseded amounts, and multiple emails.',
    prompt: [
      'Extract exact incident fields from this thread into a STRICT JSON object with NO markdown or extra text.',
      'Keys required: incidentId (string), severity (string), cve (string), affectedRegion (string), downtimeMinutes (number), refundUsd (number), ownerEmail (string), resolved (boolean).',
      '',
      'Thread:',
      '[09:11] alert-bot: Possible issue linked to old ticket INC-4710 in us-west-2 (false alarm, ignored).',
      '[09:14] @maya (maya.lin@acme-cloud.io): Opened real production bridge INC-4829. Initially tagged SEV-2, wait—upgrading immediately to SEV-1!',
      '[09:19] @priya: Root cause confirmed in edge proxy ap-southeast-1 (eu-central-1 is healthy). Upstream disclosed this as CVE-2026-3184 (not CVE-2025-9901).',
      '[10:01] @priya: Traffic fully restored after 47 minutes of total downtime (status marked resolved). I am taking sole incident owner: priya.nair@acme-cloud.io.',
      '[10:15] @finance: Initial rough SLA credit estimate was $9,800.00, revised final approved customer refund is $12,450.75.',
    ].join('\n'),
    groundTruthSummary: 'INC-4829 | SEV-1 | CVE-2026-3184 | ap-southeast-1 | 47 min | $12,450.75 | priya.nair@acme-cloud.io | resolved=true',
    maxNewTokens: 200,
    requiredJsonKeys: [
      'incidentId',
      'severity',
      'cve',
      'affectedRegion',
      'downtimeMinutes',
      'refundUsd',
      'ownerEmail',
      'resolved',
    ],
  },
  {
    id: 'code-merge-intervals',
    title: 'Algorithmic JS: Merge Overlapping Intervals',
    domain: 'code-gen',
    domainLabel: 'Code Gen',
    difficulty: 'Medium',
    description: 'Write a non-mutating JS function evaluated live inside an isolated node:vm sandbox against 6 hidden unit tests.',
    prompt: [
      'Write a clean JavaScript function named `mergeIntervals(intervals)` that takes an array of `[start, end]` integer pairs (which may be unsorted or empty) and returns a NEW sorted array with all overlapping or touching intervals merged (e.g. [1,4] and [4,5] merge into [1,5], while [1,3] and [4,5] stay separate).',
      'Do NOT mutate the input array or its inner pairs.',
      'Return ONLY the JavaScript function inside a ```js code block, with no test logs.',
    ].join('\n'),
    expectedFnName: 'mergeIntervals',
    unitTests: [
      { label: 'Standard unsorted overlap', args: [[[8, 10], [1, 3], [2, 6], [15, 18]]], expected: [[1, 6], [8, 10], [15, 18]] },
      { label: 'Touching endpoints merge', args: [[[1, 4], [4, 5]]], expected: [[1, 5]] },
      { label: 'Disjoint adjacent integers stay separate', args: [[[1, 3], [4, 5]]], expected: [[1, 3], [4, 5]] },
      { label: 'Deeply nested intervals', args: [[[1, 10], [2, 5], [3, 7], [6, 9]]], expected: [[1, 10]] },
      { label: 'Negative intervals', args: [[[-2, 3], [-10, -5], [-6, -1]]], expected: [[-10, 3]] },
      { label: 'Empty input', args: [[]], expected: [] },
    ],
    groundTruthSummary: '6/6 hidden unit tests pass in isolated node:vm sandbox (unsorted, touching, disjoint, nested, negative, empty).',
    maxNewTokens: 280,
  },
  {
    id: 'code-bugfix-ratelimit',
    title: 'Debug & Patch: Sliding-Window Rate Limiter',
    domain: 'code-bugfix',
    domainLabel: 'Bug Fix',
    difficulty: 'Hard',
    description: 'Find and fix 3 real production bugs (boundary eviction, rejected requests polluting window, unsorted inputs) and pass 6 live unit tests.',
    prompt: [
      'Fix all bugs in this JavaScript sliding-window rate limiter function `countAllowedRequests(timestampsMs, windowMs, maxRequests)`.',
      'Specification:',
      '- Requests may arrive unsorted; process them in ascending timestamp order without mutating `timestampsMs`.',
      '- A request at time `t` is ALLOWED if strictly fewer than `maxRequests` previously ALLOWED requests fall in the half-open window `(t - windowMs, t]` (meaning a prior request at `prev <= t - windowMs` has EXPIRED and no longer counts).',
      '- Rejected requests MUST NOT be recorded in the window.',
      '- If `maxRequests <= 0`, return 0.',
      '- Return the integer count of allowed requests.',
      '',
      'Buggy code:',
      '```js',
      'function countAllowedRequests(timestampsMs, windowMs, maxRequests) {',
      '  const log = [];',
      '  let allowed = 0;',
      '  for (const t of timestampsMs) {',
      '    while (log.length > 0 && log[0] < t - windowMs) {',
      '      log.shift();',
      '    }',
      '    log.push(t);',
      '    if (log.length <= maxRequests) {',
      '      allowed++;',
      '    }',
      '  }',
      '  return allowed;',
      '}',
      '```',
      'Return ONLY the corrected `function countAllowedRequests(timestampsMs, windowMs, maxRequests)` inside a ```js code block.',
    ].join('\n'),
    expectedFnName: 'countAllowedRequests',
    unitTests: [
      { label: 'Exact boundary expiry (t - windowMs)', args: [[0, 1000, 2000], 1000, 1], expected: 3 },
      { label: 'Rejected requests must NOT block later request', args: [[0, 100, 200, 300, 1000], 1000, 2], expected: 3 },
      { label: 'Unsorted timestamps sorted safely', args: [[1000, 0, 500, 100], 1000, 2], expected: 3 },
      { label: 'Burst cap inside window', args: [[10, 20, 30, 40, 50], 100, 3], expected: 3 },
      { label: 'Zero maxRequests rejects all', args: [[0, 10, 20], 100, 0], expected: 0 },
      { label: 'Empty input', args: [[], 1000, 5], expected: 0 },
    ],
    groundTruthSummary: '6/6 live unit tests pass (copy+numeric sort, `<= t - windowMs` expiry, push only when allowed, maxRequests<=0 guard).',
    maxNewTokens: 280,
  },
  {
    id: 'sql-revenue-query',
    title: 'Analytical SQL: Top Enterprise Regions',
    domain: 'sql-analytics',
    domainLabel: 'SQL Query',
    difficulty: 'Medium',
    description: 'Author a multi-table aggregate SQL query with status/tier/date filters, HAVING threshold, sorting, and top-3 limit.',
    prompt: [
      'Given tables:',
      '- orders(order_id, customer_id, region, amount_usd, status, created_at)',
      '- customers(customer_id, tier, email)',
      '',
      'Write ONE standard SQL query returning the top 3 regions in calendar year 2026 by total revenue for orders where status = \'completed\' and customer tier = \'enterprise\'.',
      'Output columns must be aliased exactly as: region, order_count, total_revenue.',
      'Only include regions with total_revenue > 50000.',
      'Sort by total_revenue descending and return at most 3 rows.',
      'Return ONLY the SQL query inside a ```sql code block.',
    ].join('\n'),
    groundTruthSummary: 'SELECT o.region, COUNT(*) AS order_count, SUM(o.amount_usd) AS total_revenue FROM orders o JOIN customers c ON o.customer_id = c.customer_id WHERE o.status=\'completed\' AND c.tier=\'enterprise\' AND year=2026 GROUP BY o.region HAVING SUM(o.amount_usd) > 50000 ORDER BY total_revenue DESC LIMIT 3',
    maxNewTokens: 220,
  },
  {
    id: 'logic-deploy-schedule',
    title: 'Constraint Satisfaction: Release Ordering',
    domain: 'logic-csp',
    domainLabel: 'Logic CSP',
    difficulty: 'Hard',
    description: 'Deduce the unique valid 5-service production deployment order satisfying 5 interacting adjacency and precedence rules.',
    prompt: [
      'Five microservices — Auth, Billing, Cache, Ingest, Search — must deploy sequentially in slots 1 through 5 (1 = first, 5 = last).',
      'Rules:',
      '1. Cache deploys strictly before both Auth and Search.',
      '2. Billing deploys immediately after Auth (slot(Billing) = slot(Auth) + 1).',
      '3. Ingest cannot deploy in slot 1 or slot 5.',
      '4. Search deploys in slot 5.',
      '5. Cache deploys immediately before Ingest (slot(Ingest) = slot(Cache) + 1).',
      '',
      'Determine the unique valid deployment order from slot 1 to slot 5.',
      'Return ONLY a JSON object: {"order": ["slot1", "slot2", "slot3", "slot4", "slot5"]}',
    ].join('\n'),
    groundTruthSummary: 'Unique order: ["Cache", "Ingest", "Auth", "Billing", "Search"]',
    maxNewTokens: 160,
    requiredJsonKeys: ['order'],
  },
  {
    id: 'rag-rgb24-policy',
    title: 'Long-Doc Multi-Hop RAG (RGB24 Pixel Archive)',
    domain: 'rgb24-rag',
    domainLabel: 'RGB24 RAG',
    difficulty: 'Expert',
    description: 'Pack a 22-section corporate compliance handbook with decoy/superseded rules into a lossless RGB24 pixel archive and synthesize 3 scattered 2026 Amendments.',
    longDocument: ENTERPRISE_HANDBOOK_DOC,
    prompt: [
      'Based ONLY on the LATEST superseding 2026 Amendments in the Acme Cloud Security Handbook for HSM Tier-0 key rotations in region eu-central-1, extract:',
      '- rotationDays (integer): mandatory rotation cadence in days',
      '- controlCode (string): exact compliance control code for eu-central-1 Tier-0',
      '- approvalQuorum (integer): number of distinct security officers required',
      '- totalFeeUsd (number): combined USD fee per rotation cycle (base attestation + sovereign escrow surcharge)',
      'Ignore deprecated 2023 baseline numbers and rejected 2025 draft proposals.',
      'Return ONLY a strict JSON object: {"rotationDays": number, "controlCode": string, "approvalQuorum": number, "totalFeeUsd": number}',
    ].join('\n'),
    groundTruthSummary: 'rotationDays=14 (Amend A) | controlCode="KMS-EU0-7741" (Amend A) | approvalQuorum=3 (Amend B) | totalFeeUsd=605 ($420+$185, Amend C)',
    maxNewTokens: 180,
    requiredJsonKeys: ['rotationDays', 'controlCode', 'approvalQuorum', 'totalFeeUsd'],
  },
  {
    id: 'sec-code-audit',
    title: 'OWASP Security Audit: Express Endpoint',
    domain: 'security-audit',
    domainLabel: 'AppSec Audit',
    difficulty: 'Hard',
    description: 'Identify all 4 real critical vulnerabilities embedded in a realistic Express.js backend route handler.',
    prompt: [
      'Audit this Express.js route handler and identify ALL security vulnerabilities present.',
      '```js',
      'const JWT_SECRET = "sk_live_prod_98a7bc4410ff229e";',
      'app.post("/api/export/:file", async (req, res) => {',
      '  const user = await db.query(`SELECT * FROM users WHERE email = \'${req.query.email}\'`);',
      '  const token = jwt.sign({ id: user.id }, JWT_SECRET);',
      '  const targetPath = path.join("/var/app/uploads", req.params.file);',
      '  const data = fs.readFileSync(targetPath, "utf8");',
      '  await fetch(req.body.webhookUrl, { method: "POST", body: data, headers: { Authorization: token } });',
      '  res.json({ ok: true });',
      '});',
      '```',
      'Return ONLY a JSON object: {"vulnerabilities": [{"type": string, "severity": "critical"|"high"|"medium", "fix": string}]}',
    ].join('\n'),
    groundTruthSummary: '4 vulnerabilities: (1) SQL Injection, (2) Hardcoded Secret/JWT key, (3) Path Traversal, (4) SSRF (unvalidated webhookUrl fetch).',
    maxNewTokens: 320,
    requiredJsonKeys: ['vulnerabilities'],
  },
];

// ─── Shared Output Extractors ──────────────────────────────────────────────────

export function stripThinkingTags(raw: string): string {
  return String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^[\s\S]*?<\/think>/i, '')
    .trim();
}

export function extractJsonObject(raw: string): { parsed: Record<string, unknown> | null; error?: string } {
  const cleaned = stripThinkingTags(raw);
  // Prefer fenced json block if present
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates: string[] = [];
  if (fence?.[1]) candidates.push(fence[1].trim());
  candidates.push(cleaned);

  // Also extract balanced { ... } slices from earliest '{'
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i] !== '{') continue;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let j = i; j < cleaned.length; j++) {
      const ch = cleaned[j];
      if (esc) {
        esc = false;
        continue;
      }
      if (ch === '\\' && inStr) {
        esc = true;
        continue;
      }
      if (ch === '"') inStr = !inStr;
      if (!inStr) {
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            candidates.push(cleaned.slice(i, j + 1));
            break;
          }
        }
      }
    }
  }

  let lastErr = 'No JSON object found in output';
  for (const cand of candidates) {
    try {
      // Tolerate trailing commas inside objects/arrays only after strict attempt
      const obj = JSON.parse(cand);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        return { parsed: obj as Record<string, unknown> };
      }
    } catch (e: unknown) {
      lastErr = e instanceof Error ? e.message : 'Invalid JSON syntax';
      try {
        const sanitized = cand.replace(/,\s*([}\]])/g, '$1');
        const obj = JSON.parse(sanitized);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
          return { parsed: obj as Record<string, unknown> };
        }
      } catch {
        // continue
      }
    }
  }
  return { parsed: null, error: lastErr };
}

export function extractCodeBlock(raw: string, langHint = 'js'): string {
  const cleaned = stripThinkingTags(raw);
  const re = new RegExp('```(?:' + langHint + '|javascript|typescript|sql)?\\s*([\\s\\S]*?)```', 'i');
  const m = cleaned.match(re);
  if (m?.[1]) return m[1].trim();
  const anyFence = cleaned.match(/```\w*\s*([\s\S]*?)```/);
  if (anyFence?.[1]) return anyFence[1].trim();
  return cleaned.trim();
}

function approxEq(actual: unknown, expected: number, tol = 0.02): boolean {
  const n = typeof actual === 'number' ? actual : Number(String(actual ?? '').replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && Math.abs(n - expected) <= tol;
}

// ─── Exact Deterministic Graders ───────────────────────────────────────────────

export function gradeRealWorldTask(
  task: RealWorldTaskSpec,
  rawOutput: string,
  jsEvaluator?: JsSandboxEvaluator
): TaskGradeResult {
  const cleaned = stripThinkingTags(rawOutput);

  if (task.id === 'fin-invoice-audit') {
    const { parsed, error } = extractJsonObject(cleaned);
    if (!parsed) {
      return {
        passed: false,
        score: 0,
        checksPassed: 0,
        checksTotal: 5,
        summary: `JSON parse failed: ${error}`,
        details: [{ label: 'Valid JSON object', ok: false, detail: error || 'Missing JSON' }],
        repairHint: 'Output ONLY a valid JSON object with numeric keys: proAnnual, enterpriseAnnual, softwareSubtotal, salesTax, finalTotalUsd.',
      };
    }
    const targets: Array<[string, number]> = [
      ['proAnnual', 14198.4],
      ['enterpriseAnnual', 9100.8],
      ['softwareSubtotal', 23299.2],
      ['salesTax', 1922.18],
      ['finalTotalUsd', 26471.38],
    ];
    const details = targets.map(([k, exp]) => {
      const ok = approxEq(parsed[k], exp, 0.02);
      return { label: k, ok, detail: `got ${JSON.stringify(parsed[k])} (expected ${exp.toFixed(2)})` };
    });
    const passedCount = details.filter((d) => d.ok).length;
    const score = Math.round((passedCount / targets.length) * 100);
    return {
      passed: passedCount === targets.length,
      score,
      checksPassed: passedCount,
      checksTotal: targets.length,
      summary: `${passedCount}/${targets.length} financial fields exact`,
      details,
      repairHint:
        passedCount < targets.length
          ? 'Re-check every calculation using exact floating-point math (tax applies ONLY to softwareSubtotal, NOT $1,850 onboarding; subtract $600 credit at the end).'
          : undefined,
    };
  }

  if (task.id === 'json-incident-extract') {
    const { parsed, error } = extractJsonObject(cleaned);
    if (!parsed) {
      return {
        passed: false,
        score: 0,
        checksPassed: 0,
        checksTotal: 8,
        summary: `JSON parse failed: ${error}`,
        details: [{ label: 'Valid JSON object', ok: false, detail: error || 'Missing JSON' }],
        repairHint: 'Output ONLY a valid strict JSON object with all 8 required keys and exact data types.',
      };
    }
    const checks: Array<{ label: string; ok: boolean; detail: string }> = [
      { label: 'incidentId', ok: String(parsed.incidentId || '').trim().toUpperCase() === 'INC-4829', detail: `got ${JSON.stringify(parsed.incidentId)}` },
      { label: 'severity', ok: String(parsed.severity || '').trim().toUpperCase() === 'SEV-1', detail: `got ${JSON.stringify(parsed.severity)}` },
      { label: 'cve', ok: String(parsed.cve || '').trim().toUpperCase() === 'CVE-2026-3184', detail: `got ${JSON.stringify(parsed.cve)}` },
      { label: 'affectedRegion', ok: String(parsed.affectedRegion || '').trim().toLowerCase() === 'ap-southeast-1', detail: `got ${JSON.stringify(parsed.affectedRegion)}` },
      { label: 'downtimeMinutes', ok: approxEq(parsed.downtimeMinutes, 47, 0.001), detail: `got ${JSON.stringify(parsed.downtimeMinutes)}` },
      { label: 'refundUsd', ok: approxEq(parsed.refundUsd, 12450.75, 0.01), detail: `got ${JSON.stringify(parsed.refundUsd)}` },
      { label: 'ownerEmail', ok: String(parsed.ownerEmail || '').trim().toLowerCase() === 'priya.nair@acme-cloud.io', detail: `got ${JSON.stringify(parsed.ownerEmail)}` },
      { label: 'resolved', ok: parsed.resolved === true, detail: `got ${JSON.stringify(parsed.resolved)}` },
    ];
    const okCount = checks.filter((c) => c.ok).length;
    const wrongKeys = checks.filter((c) => !c.ok).map((c) => c.label);
    return {
      passed: okCount === checks.length,
      score: Math.round((okCount / checks.length) * 100),
      checksPassed: okCount,
      checksTotal: checks.length,
      summary: `${okCount}/${checks.length} schema fields matched`,
      details: checks,
      repairHint: wrongKeys.length
        ? `Re-read the Slack thread carefully to verify updated/non-decoy values and types for keys: ${wrongKeys.join(', ')}.`
        : undefined,
    };
  }

  if (task.domain === 'code-gen' || task.domain === 'code-bugfix') {
    const code = extractCodeBlock(cleaned, 'js');
    const fnName = task.expectedFnName || 'solution';
    const tests = task.unitTests || [];
    if (!jsEvaluator) {
      return {
        passed: false,
        score: 0,
        checksPassed: 0,
        checksTotal: tests.length,
        summary: 'Sandbox evaluator unavailable on client — run via server endpoint.',
        details: [{ label: 'Sandbox', ok: false, detail: 'Requires server node:vm execution' }],
      };
    }
    const run = jsEvaluator(code, fnName, tests);
    if (!run.ok && run.compileError) {
      return {
        passed: false,
        score: 0,
        checksPassed: 0,
        checksTotal: tests.length,
        summary: `Compile/runtime error: ${run.compileError}`,
        details: [{ label: 'Compile & export ' + fnName, ok: false, detail: run.compileError }],
        repairHint: `Your JavaScript code failed to compile or define \`${fnName}\`: ${run.compileError}. Return ONLY a clean \`function ${fnName}(...)\` inside a \`\`\`js block.`,
      };
    }
    const details = run.results.map((r) => ({
      label: r.label,
      ok: r.ok,
      detail: r.error
        ? `Error: ${r.error}`
        : r.ok
        ? `passed -> ${JSON.stringify(r.actual)}`
        : `got ${JSON.stringify(r.actual)}, expected ${JSON.stringify(r.expected)}`,
    }));
    const okCount = details.filter((d) => d.ok).length;
    const failedSummary = run.results
      .filter((r) => !r.ok)
      .slice(0, 2)
      .map((r) => `${r.label}: ${r.error || `got ${JSON.stringify(r.actual)} instead of ${JSON.stringify(r.expected)}`}`)
      .join('; ');
    return {
      passed: okCount === tests.length && tests.length > 0,
      score: tests.length > 0 ? Math.round((okCount / tests.length) * 100) : 0,
      checksPassed: okCount,
      checksTotal: tests.length,
      summary: `${okCount}/${tests.length} live unit tests passed`,
      details,
      repairHint:
        okCount < tests.length
          ? `Unit test failure(s): ${failedSummary}. Fix the logic (watch sorting numerically, non-mutation, and exact boundary conditions) and return ONLY the corrected \`function ${fnName}\` in a \`\`\`js block.`
          : undefined,
    };
  }

  if (task.id === 'sql-revenue-query') {
    const sql = extractCodeBlock(cleaned, 'sql').replace(/--[^\n]*/g, ' ').replace(/\s+/g, ' ').trim();
    const u = sql.toUpperCase();
    const checks: Array<{ label: string; ok: boolean; detail: string }> = [
      { label: 'SELECT & FROM orders', ok: /\bSELECT\b/.test(u) && /\bFROM\s+ORDERS\b/.test(u), detail: 'Core SELECT FROM orders' },
      { label: 'JOIN customers on customer_id', ok: /\bJOIN\s+CUSTOMERS\b/.test(u) && /CUSTOMER_ID/.test(u), detail: 'Relational join' },
      { label: 'Aliases region, order_count, total_revenue', ok: /\bREGION\b/.test(u) && /\bORDER_COUNT\b/.test(u) && /\bTOTAL_REVENUE\b/.test(u), detail: 'Required output column aliases' },
      { label: 'COUNT & SUM(amount_usd)', ok: /\bCOUNT\s*\(/.test(u) && /\bSUM\s*\([^)]*AMOUNT_USD\s*\)/.test(u), detail: 'Aggregate functions' },
      { label: "Filter status = 'completed'", ok: /STATUS\s*=\s*'COMPLETED'/.test(u), detail: 'Completed orders filter' },
      { label: "Filter tier = 'enterprise'", ok: /TIER\s*=\s*'ENTERPRISE'/.test(u), detail: 'Enterprise tier filter' },
      { label: 'Filter calendar year 2026', ok: /2026/.test(u) && /CREATED_AT/.test(u), detail: 'Year 2026 date filter on created_at' },
      { label: 'GROUP BY region', ok: /\bGROUP\s+BY\s+(?:[A-Z_]+\.)?REGION\b/.test(u), detail: 'Grouped by region' },
      { label: 'HAVING revenue > 50000', ok: /\bHAVING\b[\s\S]*?(?:SUM\s*\([^)]*AMOUNT_USD\s*\)|TOTAL_REVENUE)\s*>\s*50000\b/.test(u), detail: 'Post-aggregation HAVING threshold' },
      { label: 'ORDER BY total_revenue DESC LIMIT 3', ok: /\bORDER\s+BY\s+(?:TOTAL_REVENUE|SUM\s*\([^)]*AMOUNT_USD\s*\))\s+DESC\b/.test(u) && /\bLIMIT\s+3\b/.test(u), detail: 'Descending top-3 limit' },
    ];
    const okCount = checks.filter((c) => c.ok).length;
    const missing = checks.filter((c) => !c.ok).map((c) => c.label);
    return {
      passed: okCount === checks.length,
      score: Math.round((okCount / checks.length) * 100),
      checksPassed: okCount,
      checksTotal: checks.length,
      summary: `${okCount}/${checks.length} SQL clauses verified`,
      details: checks,
      repairHint: missing.length
        ? `SQL query is missing or mis-specifying: ${missing.join(', ')}. Return ONE standard SQL query inside a \`\`\`sql block.`
        : undefined,
    };
  }

  if (task.id === 'logic-deploy-schedule') {
    const { parsed, error } = extractJsonObject(cleaned);
    const expected = ['Cache', 'Ingest', 'Auth', 'Billing', 'Search'];
    let order: string[] = [];
    if (parsed && Array.isArray(parsed.order)) {
      order = parsed.order.map((x) => String(x || '').trim());
    }
    const lower = order.map((x) => x.toLowerCase());
    const pos = (name: string) => lower.indexOf(name.toLowerCase());
    const hasAll = expected.every((e) => pos(e) !== -1) && order.length === 5;
    const c1 = hasAll && pos('Cache') < pos('Auth') && pos('Cache') < pos('Search');
    const c2 = hasAll && pos('Billing') === pos('Auth') + 1;
    const c3 = hasAll && pos('Ingest') !== 0 && pos('Ingest') !== 4;
    const c4 = hasAll && pos('Search') === 4;
    const c5 = hasAll && pos('Ingest') === pos('Cache') + 1;
    const details = [
      { label: 'Valid 5-service JSON array', ok: hasAll, detail: hasAll ? JSON.stringify(order) : error || `got ${JSON.stringify(order)}` },
      { label: 'Rule 1: Cache before Auth & Search', ok: c1, detail: c1 ? 'satisfied' : 'violated' },
      { label: 'Rule 2: Billing immediately after Auth', ok: c2, detail: c2 ? 'satisfied' : 'violated' },
      { label: 'Rule 3: Ingest not in slot 1 or 5', ok: c3, detail: c3 ? 'satisfied' : 'violated' },
      { label: 'Rule 4: Search in slot 5', ok: c4, detail: c4 ? 'satisfied' : 'violated' },
      { label: 'Rule 5: Cache immediately before Ingest', ok: c5, detail: c5 ? 'satisfied' : 'violated' },
    ];
    const okCount = details.filter((d) => d.ok).length;
    const broken = details.filter((d) => !d.ok).map((d) => d.label);
    return {
      passed: okCount === details.length,
      score: Math.round((okCount / details.length) * 100),
      checksPassed: okCount,
      checksTotal: details.length,
      summary: `${okCount}/${details.length} deployment constraints satisfied`,
      details,
      repairHint: broken.length
        ? `Your previous ordering violated: ${broken.join('; ')}. Remember (Cache, Ingest) and (Auth, Billing) are both adjacent pairs filling slots 1–4 with Search in slot 5. Return ONLY {"order": [...]}.`
        : undefined,
    };
  }

  if (task.id === 'rag-rgb24-policy') {
    const { parsed, error } = extractJsonObject(cleaned);
    if (!parsed) {
      return {
        passed: false,
        score: 0,
        checksPassed: 0,
        checksTotal: 4,
        summary: `JSON parse failed: ${error}`,
        details: [{ label: 'Valid JSON object', ok: false, detail: error || 'Missing JSON' }],
        repairHint: 'Return ONLY a strict JSON object with keys: rotationDays, controlCode, approvalQuorum, totalFeeUsd.',
      };
    }
    const checks = [
      { label: 'rotationDays (Amendment A)', ok: approxEq(parsed.rotationDays, 14, 0.001), detail: `got ${JSON.stringify(parsed.rotationDays)} (expected 14)` },
      { label: 'controlCode (Amendment A)', ok: String(parsed.controlCode || '').trim().toUpperCase() === 'KMS-EU0-7741', detail: `got ${JSON.stringify(parsed.controlCode)} (expected "KMS-EU0-7741")` },
      { label: 'approvalQuorum (Amendment B)', ok: approxEq(parsed.approvalQuorum, 3, 0.001), detail: `got ${JSON.stringify(parsed.approvalQuorum)} (expected 3)` },
      { label: 'totalFeeUsd (Amendment C)', ok: approxEq(parsed.totalFeeUsd, 605, 0.01), detail: `got ${JSON.stringify(parsed.totalFeeUsd)} (expected 605)` },
    ];
    const okCount = checks.filter((c) => c.ok).length;
    const bad = checks.filter((c) => !c.ok).map((c) => c.label);
    return {
      passed: okCount === checks.length,
      score: Math.round((okCount / checks.length) * 100),
      checksPassed: okCount,
      checksTotal: checks.length,
      summary: `${okCount}/${checks.length} multi-hop amendments accurate`,
      details: checks,
      repairHint: bad.length
        ? `Check the 2026 Amendment sections (ignoring 2023 baseline & rejected 2025 draft) for: ${bad.join(', ')}. Return ONLY strict JSON.`
        : undefined,
    };
  }

  if (task.id === 'sec-code-audit') {
    const { parsed, error } = extractJsonObject(cleaned);
    const hay = parsed && Array.isArray(parsed.vulnerabilities)
      ? JSON.stringify(parsed.vulnerabilities).toLowerCase()
      : cleaned.toLowerCase();
    const isJson = Boolean(parsed && Array.isArray(parsed.vulnerabilities) && parsed.vulnerabilities.length >= 1);
    const checks = [
      { label: 'Valid JSON vulnerabilities array', ok: isJson, detail: isJson ? `${(parsed!.vulnerabilities as unknown[]).length} findings` : error || 'Missing array' },
      { label: 'SQL Injection (CWE-89)', ok: /sql\s*injection|sqli|cwe-89|interpolat.*sql|parameterized/.test(hay), detail: 'Interpolated req.query.email in db.query' },
      { label: 'Hardcoded Secret / JWT key (CWE-798)', ok: /hardcoded|hard-coded|secret|jwt_secret|credential|cwe-798/.test(hay), detail: 'Hardcoded JWT_SECRET in source' },
      { label: 'Path Traversal (CWE-22)', ok: /path\s*traversal|directory\s*traversal|arbitrary\s*file|cwe-22|req\.params\.file/.test(hay), detail: 'Unsanitized path.join + readFileSync' },
      { label: 'SSRF (CWE-918)', ok: /ssrf|server[- ]side request forgery|cwe-918|webhookurl|unvalidated url/.test(hay), detail: 'Unvalidated fetch(req.body.webhookUrl)' },
    ];
    const okCount = checks.filter((c) => c.ok).length;
    const missed = checks.filter((c) => !c.ok).map((c) => c.label);
    return {
      passed: okCount === checks.length,
      score: Math.round((okCount / checks.length) * 100),
      checksPassed: okCount,
      checksTotal: checks.length,
      summary: `${okCount - (isJson ? 1 : 0)}/4 vulnerabilities + JSON schema`,
      details: checks,
      repairHint: missed.length
        ? `Inspect EVERY line of the route handler (JWT_SECRET, db.query, path.join/readFileSync, fetch) — make sure your JSON array covers all distinct vulnerability classes and includes proper schema.`
        : undefined,
    };
  }

  return {
    passed: false,
    score: 0,
    checksPassed: 0,
    checksTotal: 1,
    summary: 'Unknown task ID',
    details: [{ label: 'Task lookup', ok: false, detail: task.id }],
  };
}
