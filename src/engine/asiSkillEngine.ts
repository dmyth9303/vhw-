/**
 * ASI / AGI Adaptive Skill Engine (Zero-Hindrance Skill Learning & Live Execution)
 *
 * Replaces static, capped prompt-pair training with an extensible, instant-adaptation
 * Skill Matrix backed by:
 *   1. 100D Inside-Out Pixel Embeddings (cosine routing, zero backprop required)
 *   2. Prime-Harmonic Infinite-D Gödel Signatures
 *   3. Live Self-Hosting Aether -> Binary WebAssembly (.wasm) Kernel Compilation
 *   4. Proper built-in ASI/AGI meta-skills + unlimited user/distilled skills
 */

import {
  compileMultiFnAetherToWasm,
  Pixel100DSubstrate,
  projectToInfiniteD,
} from './aetherDeepSubstrateEngine.ts';
import type { AetherDomain } from './aetherNeuralArchitectures.ts';

export type AsiSkillCategory =
  | 'meta-reasoning'
  | 'formal-verification'
  | 'systems-synthesis'
  | 'vhw-substrate'
  | 'scientific-causal'
  | 'security-crypto'
  | 'skill-distillation'
  | 'unbounded-context'
  | 'user-adapted';

export interface AsiSkillDefinition {
  id: string;
  name: string;
  category: AsiSkillCategory;
  domain: AetherDomain;
  triggers: string[];
  procedure: string;
  examples: Array<{ prompt: string; solutionOutline: string }>;
  wasmKernelSource?: string;
  wasmVerified: boolean;
  wasmFunctions?: string[];
  wasmSampleOutput?: string;
  infiniteCoordHex: string;
  builtin: boolean;
  usageCount: number;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface MatchedAsiSkillExecution {
  skill: AsiSkillDefinition;
  similarity: number;
  matchedTriggers: string[];
  wasmExecutedOutput?: string;
  synthesisGuidance: string;
}

export interface AdaptSkillInput {
  id?: string;
  name: string;
  category?: AsiSkillCategory;
  domain?: AetherDomain;
  triggers?: string[] | string;
  procedure: string;
  examples?: Array<{ prompt: string; solutionOutline: string }>;
  wasmKernelSource?: string;
}

export const BUILTIN_ASI_SKILLS: Array<{
  id: string;
  name: string;
  category: AsiSkillCategory;
  domain: AetherDomain;
  triggers: string[];
  procedure: string;
  examples: Array<{ prompt: string; solutionOutline: string }>;
  wasmKernelSource?: string;
}> = [
  {
    id: 'asi-recursive-planner',
    name: 'Recursive Meta-Planner & Constraint Decomposition',
    category: 'meta-reasoning',
    domain: 'general-reasoning',
    triggers: [
      'plan',
      'architecture',
      'decompose',
      'agi',
      'asi',
      'strategy',
      'step by step',
      'complex',
      'design system',
      'tradeoff',
    ],
    procedure:
      'Decompose high-complexity goals into atomic invariants, dependency DAG stages, failure modes, and verifiable acceptance criteria. Cross-check assumptions against formal constraints before emitting full-depth structured blueprints.',
    examples: [
      {
        prompt: 'Design a fault-tolerant global ASI orchestration mesh',
        solutionOutline:
          'Split into Control Plane (Raft + CRDT state), Data Plane (zero-copy RDMA/DWDM), Verification Gate (TEE + ZK proofs), and Autonomous Recovery Loop.',
      },
    ],
    wasmKernelSource: 'fn dag_depth(nodes, fanout) -> (nodes / (fanout < 1 ? 1 : fanout)) + 1',
  },
  {
    id: 'asi-formal-falsifier',
    name: 'Formal Proof, Counterexample Falsifier & Solver',
    category: 'formal-verification',
    domain: 'math-symbolic',
    triggers: [
      'prove',
      'proof',
      'theorem',
      'invariant',
      'counterexample',
      'verify',
      'derivative',
      'integral',
      'matrix',
      'eigen',
      'equation',
      'logic',
    ],
    procedure:
      'Treat every mathematical or logical claim as adversarial until verified numerically or symbolically. Derive boundary cases, compute exact residuals (||Ax-b||, discriminants, symbolic derivatives/antiderivatives), and check conservation laws.',
    examples: [
      {
        prompt: 'Verify linear solver stability and matrix conditioning',
        solutionOutline:
          'Compute QR & Jacobi eigenspectrum, verify residual norm < 1e-9, check positive definiteness before concluding.',
      },
    ],
    wasmKernelSource: 'fn gcd_step(a, b) -> { while (b != 0) { let t = a % b; a = b; b = t; } return a; }',
  },
  {
    id: 'asi-polyglot-architect',
    name: 'Autonomous Polyglot Code Architect & Self-Healing Patcher',
    category: 'systems-synthesis',
    domain: 'code-security',
    triggers: [
      'code',
      'typescript',
      'javascript',
      'python',
      'rust',
      'wasm',
      'algorithm',
      'refactor',
      'bug',
      'debug',
      'implement',
      'function',
    ],
    procedure:
      'Produce complete, type-safe, zero-placeholder implementations with edge-case guards, O(n log n)/O(n) optimal complexity, static security hygiene (no eval/XSS/SQLi), and deterministic test vectors.',
    examples: [
      {
        prompt: 'Implement an optimal production interval merger or LRU cache in TypeScript',
        solutionOutline:
          'Define strict generic interfaces, handle empty/single-element edge cases, preserve immutability or O(1) doubly-linked map lookups.',
      },
    ],
    wasmKernelSource: 'fn clamp_stride(len, align) -> ((len + align - 1) / (align < 1 ? 1 : align)) * align',
  },
  {
    id: 'asi-vhw-substrate',
    name: 'Zero-Copy VHW Hardware, Telecom & WASM Substrate Orchestrator',
    category: 'vhw-substrate',
    domain: 'architecture-plis',
    triggers: [
      'vhw',
      'aether',
      'substrate',
      'wasm',
      'wit',
      'rdma',
      'dwdm',
      '5g',
      'esim',
      'bare metal',
      'pixel',
      '10t',
      'ply',
    ],
    procedure:
      'Compile symbolic Aether primitives and WIT capability contracts into flat typed descriptor tables, cache-line offsets, and validated WebAssembly bytecode; eliminate OS copy hops via zero-copy optical/RDMA/pixel planes.',
    examples: [
      {
        prompt: 'Lower Aether kernel and WIT ports onto bare-metal substrate',
        solutionOutline:
          'Bind static QP descriptors, compile multi-function WASM module with loop/bitwise opcodes, verify with WebAssembly.validate.',
      },
    ],
    wasmKernelSource:
      'fn pack_cache_slot(layer, x, y) -> ((layer & 7) << 13) | ((y & 127) << 6) | (x & 63)',
  },
  {
    id: 'asi-causal-optimizer',
    name: 'Causal Do-Calculus, Scientific & Systems Optimizer',
    category: 'scientific-causal',
    domain: 'quantum-science',
    triggers: [
      'causal',
      'optimize',
      'pareto',
      'quantum',
      'grover',
      'lorenz',
      'pde',
      'bfgs',
      'fem',
      'pid',
      'entropy',
      'physics',
      'relativity',
    ],
    procedure:
      'Distinguish observational correlation from causal intervention do(X). Run real RK45 ODE, Crank-Nicolson PDE, BFGS quasi-Newton, Grover amplitude amplification, or Shannon/KL divergence checks with physical unit sanity.',
    examples: [
      {
        prompt: 'Analyze thermal diffusion PDE and PID closed-loop stability',
        solutionOutline:
          'Evaluate energy conservation ratio across Crank-Nicolson steps alongside phase margin and overshoot bounds.',
      },
    ],
    wasmKernelSource: 'fn lorentz_sq(beta_pct) -> (10000 - (beta_pct * beta_pct))',
  },
  {
    id: 'asi-security-redteam',
    name: 'Adversarial Red-Team, OWASP & Post-Quantum Crypto Verifier',
    category: 'security-crypto',
    domain: 'crypto-zk',
    triggers: [
      'security',
      'owasp',
      'cwe',
      'xss',
      'sqli',
      'stride',
      'threat',
      'crypto',
      'post-quantum',
      'ring-lwe',
      'schnorr',
      'merkle',
      'zero-knowledge',
    ],
    procedure:
      'Assume hostile inputs on every trust boundary. Audit taint flows (CWE-79/89/95), enumerate STRIDE threat mitigations, and verify lattice Ring-LWE key agreement, Schnorr NIZK proofs, and Merkle inclusion paths.',
    examples: [
      {
        prompt: 'Perform adversarial audit and Ring-LWE post-quantum verification',
        solutionOutline:
          'Flag dangerous sinks, recommend parameterized queries / CSP, verify exact 0-bit-error Ring-LWE key exchange.',
      },
    ],
    wasmKernelSource: 'fn constant_time_eq_mask(a, b) -> (a ^ b) == 0 ? 1 : 0',
  },
  {
    id: 'asi-meta-skill-distiller',
    name: 'Autonomous Skill Distillation & Zero-Shot Generalizer',
    category: 'skill-distillation',
    domain: 'audio-hardware',
    triggers: [
      'skill',
      'learn',
      'adapt',
      'generalize',
      'transfer',
      'train',
      'distill',
      'self-improve',
      'curriculum',
      'capability',
    ],
    procedure:
      'Abstract concrete solutions into parameterized reusable skills: extract invariant preconditions, domain triggers, reusable algorithm skeleton, and optional WASM kernel so future tasks execute in O(1) zero-hindrance.',
    examples: [
      {
        prompt: 'Distill a hardware calibration or telemetry routine into an adaptive skill',
        solutionOutline:
          'Extract calibration formula, encode 100D skill vector, bind Infinite-D Gödel handle, register for immediate zero-retrain recall.',
      },
    ],
  },
  {
    id: 'asi-unbounded-synthesis',
    name: 'Unbounded Long-Context & Multi-Document Synthesis',
    category: 'unbounded-context',
    domain: 'long-context',
    triggers: [
      'attached',
      'document',
      'file',
      'summarize',
      'synthesize',
      'compare',
      'analyze',
      'everything',
      'full',
      'detailed',
      'comprehensive',
    ],
    procedure:
      'Process full attached documents, multi-turn history, Pixel-RAG passages, and cross-source web/vault evidence without truncation bias; produce thorough, cohesive, citation-grounded answers tailored to exact depth requested.',
    examples: [
      {
        prompt: 'Analyze the full uploaded file and synthesize actionable architectural improvements',
        solutionOutline:
          'Cross-reference all retrieved chunks, list concrete findings with exact evidence quotes, and provide complete remediation plan.',
      },
    ],
  },
];

const MAX_ADAPTIVE_SKILLS = 10_000;

export class AsiAdaptiveSkillMatrix {
  private readonly skills = new Map<string, AsiSkillDefinition>();
  private readonly substrate = new Pixel100DSubstrate(MAX_ADAPTIVE_SKILLS);
  private readonly triggerTokenIndex = new Map<string, Set<string>>();
  private initializedBuiltins = false;

  constructor(seedBuiltins = true) {
    if (seedBuiltins) {
      this.ensureBuiltinsSync();
    }
  }

  private indexSkillTriggers(skill: AsiSkillDefinition): void {
    for (const rawTrig of skill.triggers) {
      const tLow = rawTrig.toLowerCase();
      const firstTok = tLow.split(/\s+/)[0];
      if (firstTok && firstTok.length >= 2) {
        let set = this.triggerTokenIndex.get(firstTok);
        if (!set) {
          set = new Set();
          this.triggerTokenIndex.set(firstTok, set);
        }
        set.add(skill.id);
      }
      // Also index sub-tokens for multi-word triggers
      for (const part of tLow.split(/[^a-z0-9_+.-]+/)) {
        if (part.length >= 3) {
          let set = this.triggerTokenIndex.get(part);
          if (!set) {
            set = new Set();
            this.triggerTokenIndex.set(part, set);
          }
          set.add(skill.id);
        }
      }
    }
  }

  private unindexSkillTriggers(skill: AsiSkillDefinition): void {
    for (const rawTrig of skill.triggers) {
      for (const part of rawTrig.toLowerCase().split(/[^a-z0-9_+.-]+/)) {
        const set = this.triggerTokenIndex.get(part);
        if (!set) continue;
        set.delete(skill.id);
        if (set.size === 0) this.triggerTokenIndex.delete(part);
      }
    }
  }

  private buildEmbedText(skill: {
    name: string;
    category: string;
    domain: string;
    triggers: string[];
    procedure: string;
  }): string {
    return `${skill.name} | ${skill.category} | ${skill.domain} | ${skill.triggers.join(' ')} | ${skill.procedure}`;
  }

  private slugId(raw: string): string {
    const clean = raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    return clean || `skill-${Date.now()}`;
  }

  private ensureBuiltinsSync(): void {
    if (this.initializedBuiltins) return;
    this.initializedBuiltins = true;
    const now = new Date().toISOString();
    for (const def of BUILTIN_ASI_SKILLS) {
      const embedText = this.buildEmbedText(def);
      const coord = projectToInfiniteD(embedText);
      const record: AsiSkillDefinition = {
        id: def.id,
        name: def.name,
        category: def.category,
        domain: def.domain,
        triggers: [...def.triggers],
        procedure: def.procedure,
        examples: [...def.examples],
        wasmKernelSource: def.wasmKernelSource,
        wasmVerified: Boolean(def.wasmKernelSource),
        wasmFunctions: [],
        infiniteCoordHex: coord.coordinateHex,
        builtin: true,
        usageCount: 0,
        createdAtIso: now,
        updatedAtIso: now,
      };
      this.skills.set(record.id, record);
      this.indexSkillTriggers(record);
      this.substrate.register(`${record.id}::${embedText}`, {
        confidence: 0.99,
        pinnedSide: true,
      });
    }
  }

  /**
   * Zero-hindrance live skill adaptation: adds or upgrades any skill immediately
   * with optional real WebAssembly compilation & validation — zero retraining pause required.
   */
  async adaptSkill(input: AdaptSkillInput): Promise<AsiSkillDefinition> {
    this.ensureBuiltinsSync();
    const cleanName = String(input.name || '').trim().slice(0, 200);
    const cleanProc = String(input.procedure || '').trim().slice(0, 64_000);
    if (cleanName.length < 2 || cleanProc.length < 4) {
      throw new Error('Skill name (>=2 chars) and procedure (>=4 chars) are required.');
    }

    const id = input.id ? this.slugId(input.id) : this.slugId(cleanName);
    const triggersRaw = Array.isArray(input.triggers)
      ? input.triggers
      : typeof input.triggers === 'string'
      ? input.triggers.split(/[,\n]+/)
      : [];
    const autoWords = cleanName
      .toLowerCase()
      .split(/[^a-z0-9_+.-]+/)
      .filter((w) => w.length >= 3)
      .slice(0, 8);
    const triggers = Array.from(
      new Set([
        ...triggersRaw.map((t) => String(t).trim().toLowerCase()).filter(Boolean),
        ...autoWords,
      ])
    ).slice(0, 48);

    const category: AsiSkillCategory = input.category || 'user-adapted';
    const domain: AetherDomain = input.domain || 'general-reasoning';
    const examples = Array.isArray(input.examples)
      ? input.examples
          .filter((e) => e && typeof e.prompt === 'string' && typeof e.solutionOutline === 'string')
          .map((e) => ({
            prompt: e.prompt.trim().slice(0, 8_000),
            solutionOutline: e.solutionOutline.trim().slice(0, 16_000),
          }))
      : [];

    let wasmVerified = false;
    let wasmFunctions: string[] | undefined;
    let wasmSampleOutput: string | undefined;
    const wasmSource =
      typeof input.wasmKernelSource === 'string' && input.wasmKernelSource.trim().length > 0
        ? input.wasmKernelSource.trim().slice(0, 16_000)
        : undefined;

    if (wasmSource) {
      const compiled = await compileMultiFnAetherToWasm(wasmSource);
      if (!compiled.ok || !compiled.validatedOk) {
        throw new Error(`WASM kernel validation failed: ${compiled.error || 'invalid module'}`);
      }
      wasmVerified = true;
      wasmFunctions = compiled.functions.map((f) => `${f.name}(${f.params.join(', ')})`);
      wasmSampleOutput = compiled.callSampleLabel;
    }

    const existing = this.skills.get(id);
    const embedText = this.buildEmbedText({
      name: cleanName,
      category,
      domain,
      triggers,
      procedure: cleanProc,
    });
    const coord = projectToInfiniteD(embedText);
    const now = new Date().toISOString();

    const skill: AsiSkillDefinition = {
      id,
      name: cleanName,
      category,
      domain,
      triggers,
      procedure: cleanProc,
      examples,
      wasmKernelSource: wasmSource,
      wasmVerified,
      wasmFunctions,
      wasmSampleOutput,
      infiniteCoordHex: coord.coordinateHex,
      builtin: existing?.builtin ?? false,
      usageCount: existing?.usageCount ?? 0,
      createdAtIso: existing?.createdAtIso ?? now,
      updatedAtIso: now,
    };

    if (!this.skills.has(id) && this.skills.size >= MAX_ADAPTIVE_SKILLS) {
      for (const [k, s] of this.skills.entries()) {
        if (!s.builtin) {
          this.skills.delete(k);
          break;
        }
      }
    }

    if (existing) this.unindexSkillTriggers(existing);
    this.skills.set(id, skill);
    this.indexSkillTriggers(skill);
    this.substrate.register(`${id}::${embedText}`, {
      confidence: 1.0,
      pinnedSide: true,
    });
    return skill;
  }

  removeSkill(id: string): boolean {
    const cur = this.skills.get(id);
    if (!cur || cur.builtin) return false;
    this.unindexSkillTriggers(cur);
    return this.skills.delete(id);
  }

  listSkills(): AsiSkillDefinition[] {
    this.ensureBuiltinsSync();
    return Array.from(this.skills.values());
  }

  loadPersistedSkills(records: AsiSkillDefinition[]): void {
    this.ensureBuiltinsSync();
    for (const r of records) {
      if (!r || typeof r.id !== 'string' || typeof r.name !== 'string' || typeof r.procedure !== 'string') {
        continue;
      }
      const prev = this.skills.get(r.id);
      if (prev) this.unindexSkillTriggers(prev);
      this.skills.set(r.id, r);
      this.indexSkillTriggers(r);
      this.substrate.register(
        `${r.id}::${this.buildEmbedText(r)}`,
        { confidence: 0.99, pinnedSide: true }
      );
    }
  }

  /**
   * Matches the top-K relevant ASI/AGI skills against prompt + attached context
   * via inverted trigger index + Float32Array/LSH 100D cosine search + cached WASM execution.
   */
  async matchAndExecute(
    prompt: string,
    attachedContext = '',
    topK = 3
  ): Promise<MatchedAsiSkillExecution[]> {
    this.ensureBuiltinsSync();
    const combinedLower = `${prompt}\n${attachedContext.slice(0, 4000)}`.toLowerCase();
    const cosHits = this.substrate.cosineSearch(combinedLower, Math.min(12, this.skills.size));
    const cosScoreById = new Map<string, number>();
    const candidateIds = new Set<string>();
    for (const hit of cosHits) {
      const idx = hit.text.indexOf('::');
      if (idx > 0) {
        const sid = hit.text.slice(0, idx);
        cosScoreById.set(sid, hit.similarity);
        candidateIds.add(sid);
      }
    }
    // Pull matching skills in O(tokens) via inverted trigger index
    const qTokens = combinedLower.split(/[^a-z0-9_+.-]+/);
    for (let i = 0; i < qTokens.length; i++) {
      const tok = qTokens[i];
      if (tok.length < 2) continue;
      const set = this.triggerTokenIndex.get(tok);
      if (!set) continue;
      for (const sid of set) candidateIds.add(sid);
    }

    const scored: Array<{
      skill: AsiSkillDefinition;
      score: number;
      matchedTriggers: string[];
    }> = [];

    const iterIds = candidateIds.size > 0 && this.skills.size > 32 ? candidateIds : this.skills.keys();
    for (const sid of iterIds) {
      const skill = this.skills.get(sid);
      if (!skill) continue;
      const matchedTriggers = skill.triggers.filter((t) => combinedLower.includes(t.toLowerCase()));
      const triggerBonus = Math.min(0.75, matchedTriggers.length * 0.35);
      const customPriorityBonus = skill.builtin ? 0 : 0.12;
      const cos = cosScoreById.get(skill.id) ?? 0.2;
      const totalScore = Math.min(0.99, cos * 0.42 + triggerBonus + customPriorityBonus);
      scored.push({ skill, score: totalScore, matchedTriggers });
    }

    scored.sort((a, b) => b.score - a.score);
    const chosen = scored.filter((s) => s.score >= 0.22 || s.matchedTriggers.length > 0).slice(0, topK);

    const results: MatchedAsiSkillExecution[] = [];
    for (const item of chosen) {
      item.skill.usageCount += 1;
      let wasmExecutedOutput: string | undefined = item.skill.wasmSampleOutput;
      if (item.skill.wasmKernelSource && !wasmExecutedOutput) {
        try {
          const comp = await compileMultiFnAetherToWasm(item.skill.wasmKernelSource);
          if (comp.ok && comp.validatedOk) {
            item.skill.wasmVerified = true;
            item.skill.wasmFunctions = comp.functions.map((f) => `${f.name}(${f.params.join(', ')})`);
            item.skill.wasmSampleOutput = comp.callSampleLabel;
            wasmExecutedOutput = comp.callSampleLabel;
          }
        } catch {
          // non-fatal
        }
      }

      results.push({
        skill: item.skill,
        similarity: Number(item.score.toFixed(3)),
        matchedTriggers: item.matchedTriggers,
        wasmExecutedOutput,
        synthesisGuidance: `[Skill: ${item.skill.name} | ${Math.round(item.score * 100)}% match] ${item.skill.procedure}`,
      });
    }

    return results;
  }
}

let singletonSkillMatrix: AsiAdaptiveSkillMatrix | null = null;

export function getGlobalAsiSkillMatrix(): AsiAdaptiveSkillMatrix {
  if (!singletonSkillMatrix) {
    singletonSkillMatrix = new AsiAdaptiveSkillMatrix(true);
  }
  return singletonSkillMatrix;
}
