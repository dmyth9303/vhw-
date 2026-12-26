/**
 * Sovereign Offline Browser Engine
 *
 * Guarantees 100% standalone, zero-server operation when running offline, as an
 * installed PWA, or when the Express backend is unreachable:
 *   - Persists adapted ASI skills & custom PLIS memories in browser storage
 *   - Executes the Autonomous Multi-Step ASI Executive Loop (DAG + WASM + SAST + Self-Index)
 *   - Packs & searches attached files via lossless RGB24 Pixel-RAG
 *   - Runs Pure VHW BitNet b1.58 standalone synthesis & 10T PLY Elimination
 *   - Produces PlaygroundAgentResponse payloads indistinguishable from server responses
 */

import {
  ALL_AETHER_AGENT_IDS,
  createDefaultAgentRegistry,
  injectInstantSkillMemory,
  runTrainedArchitectureForward,
  summarizeTrainedAgent,
  type AgentModelRegistry,
  type AgentTrainingSummary,
} from './aetherNeuralArchitectures.ts';
import { getGlobal10TPlyManifold } from './aetherPly10TManifold.ts';
import { evaluateCompetitiveResponse } from './aetherRealToolRouter.ts';
import { runAutonomousAsiExecutive } from './asiAutonomousExecutive.ts';
import {
  getGlobalAsiSkillMatrix,
  type AdaptSkillInput,
  type AsiSkillDefinition,
} from './asiSkillEngine.ts';
import type {
  MatchedSkillSummary,
  PlaygroundAgentId,
  PlaygroundAgentResponse,
  PlaygroundRunOptions,
} from './deepseekPlaygroundOrchestrator.ts';
import {
  buildSovereignCartridge,
  verifyAndParseSovereignCartridge,
  type SovereignBrainCartridge,
  type SovereignCartridgePlisMemory,
} from './sovereignCartridge.ts';
import { packAndRetrieveRgb24Rag } from './realWorldTasks.ts';
import { runPureVhwStandalonePrompt } from './vhwMillionTokenEngine.ts';
import { DEFAULT_EMBEDDED_KNOWLEDGE_RECORDS } from './vhwBuiltInAgentsBundle.ts';

const OFFLINE_SKILLS_KEY = 'vhw_sovereign_custom_skills_v1';
const OFFLINE_PLIS_KEY = 'vhw_sovereign_plis_memories_v1';

let offlineRegistry: AgentModelRegistry | null = null;
let hydratedOfflineStorage = false;

function getOfflineRegistry(): AgentModelRegistry {
  if (!offlineRegistry) {
    offlineRegistry = createDefaultAgentRegistry();
  }
  return offlineRegistry;
}

export function hydrateOfflineSovereignState(): void {
  if (hydratedOfflineStorage) return;
  hydratedOfflineStorage = true;
  if (typeof localStorage === 'undefined') return;
  try {
    const rawSkills = localStorage.getItem(OFFLINE_SKILLS_KEY);
    if (rawSkills) {
      const parsed = JSON.parse(rawSkills);
      if (Array.isArray(parsed)) {
        getGlobalAsiSkillMatrix().loadPersistedSkills(parsed);
      }
    }
    const rawPlis = localStorage.getItem(OFFLINE_PLIS_KEY);
    if (rawPlis) {
      const parsed = JSON.parse(rawPlis);
      if (Array.isArray(parsed)) {
        const reg = getOfflineRegistry();
        for (const mem of parsed) {
          if (mem && typeof mem.input === 'string' && typeof mem.target === 'string') {
            for (const id of ALL_AETHER_AGENT_IDS) {
              reg[id] = injectInstantSkillMemory(reg[id], id, mem);
            }
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function persistOfflineCustomSkills(skills: AsiSkillDefinition[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(OFFLINE_SKILLS_KEY, JSON.stringify(skills.filter((s) => !s.builtin)));
  } catch {
    // ignore quota errors
  }
}

export function persistOfflinePlisMemory(mem: { input: string; target: string; domain?: any }): void {
  hydrateOfflineSovereignState();
  const reg = getOfflineRegistry();
  for (const id of ALL_AETHER_AGENT_IDS) {
    reg[id] = injectInstantSkillMemory(reg[id], id, mem);
  }
  if (typeof localStorage === 'undefined') return;
  try {
    const prevRaw = localStorage.getItem(OFFLINE_PLIS_KEY);
    const prev: any[] = prevRaw ? JSON.parse(prevRaw) : [];
    const next = [...prev.filter((p) => p?.input !== mem.input), mem].slice(-500);
    localStorage.setItem(OFFLINE_PLIS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function listOfflineAsiSkills(): AsiSkillDefinition[] {
  hydrateOfflineSovereignState();
  return getGlobalAsiSkillMatrix().listSkills();
}

export async function adaptOfflineAsiSkill(input: AdaptSkillInput): Promise<{
  ok: boolean;
  skill?: AsiSkillDefinition;
  skills?: AsiSkillDefinition[];
  error?: string;
}> {
  try {
    hydrateOfflineSovereignState();
    const matrix = getGlobalAsiSkillMatrix();
    const skill = await matrix.adaptSkill(input);
    const all = matrix.listSkills();
    persistOfflineCustomSkills(all);
    persistOfflinePlisMemory({
      input: skill.name,
      target: skill.procedure,
      domain: skill.domain,
    });
    return { ok: true, skill, skills: all };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Offline skill adaptation failed' };
  }
}

export function removeOfflineAsiSkill(id: string): boolean {
  hydrateOfflineSovereignState();
  const matrix = getGlobalAsiSkillMatrix();
  const removed = matrix.removeSkill(id);
  if (removed) {
    persistOfflineCustomSkills(matrix.listSkills());
  }
  return removed;
}

export function getOfflineTrainingSummary(): {
  ok: boolean;
  trainedCount: number;
  agents: AgentTrainingSummary[];
} {
  hydrateOfflineSovereignState();
  const reg = getOfflineRegistry();
  const agents = ALL_AETHER_AGENT_IDS.map((id) => summarizeTrainedAgent(reg[id]));
  return {
    ok: true,
    trainedCount: agents.filter((a) => a.trained).length,
    agents,
  };
}

export function exportOfflineCartridge(sourceLabel = 'Offline Browser VHW Storage'): SovereignBrainCartridge {
  hydrateOfflineSovereignState();
  const skills = getGlobalAsiSkillMatrix().listSkills();
  const plisMemories: SovereignCartridgePlisMemory[] = [];
  if (typeof localStorage !== 'undefined') {
    try {
      const rawPlis = localStorage.getItem(OFFLINE_PLIS_KEY);
      const parsed = rawPlis ? JSON.parse(rawPlis) : [];
      if (Array.isArray(parsed)) {
        for (const p of parsed) {
          if (p && typeof p.input === 'string' && typeof p.target === 'string') {
            plisMemories.push({
              agentId: 'all',
              prompt: p.input,
              target: p.target,
              domain: String(p.domain || 'general-reasoning'),
            });
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return buildSovereignCartridge({
    sourceLabel,
    skills,
    plisMemories,
    knowledgeRecords: DEFAULT_EMBEDDED_KNOWLEDGE_RECORDS,
  });
}

export function importOfflineCartridge(raw: unknown): {
  ok: boolean;
  skillsImported?: number;
  plisImported?: number;
  error?: string;
} {
  const parsed = verifyAndParseSovereignCartridge(raw);
  if (!parsed.ok || !parsed.cartridge) {
    return { ok: false, error: parsed.error || 'Invalid cartridge' };
  }
  hydrateOfflineSovereignState();
  const matrix = getGlobalAsiSkillMatrix();
  const customOnly = parsed.cartridge.skills.filter((s) => !s.builtin);
  matrix.loadPersistedSkills(customOnly);
  persistOfflineCustomSkills(matrix.listSkills());
  for (const mem of parsed.cartridge.plisMemories) {
    persistOfflinePlisMemory({
      input: mem.prompt,
      target: mem.target,
      domain: mem.domain,
    });
  }
  return {
    ok: true,
    skillsImported: customOnly.length,
    plisImported: parsed.cartridge.plisMemories.length,
  };
}

/**
 * Complete self-sufficient in-browser inference pipeline when server API is unavailable.
 */
export async function executeOfflineSovereignAgent(
  agentId: string,
  prompt: string,
  options: PlaygroundRunOptions
): Promise<PlaygroundAgentResponse> {
  const tStart = performance.now();
  hydrateOfflineSovereignState();

  const reg = getOfflineRegistry();
  const resolvedId = (agentId as PlaygroundAgentId) in reg ? (agentId as PlaygroundAgentId) : 'aether-10t-ply';
  const agentState = reg[resolvedId];
  const archTrace = runTrainedArchitectureForward(agentState, prompt);
  const exec = await runAutonomousAsiExecutive({
    prompt,
    attachedContext: options.attachedContext || '',
    agentId: resolvedId,
    topKSkills: 3,
  });

  // RGB24 Pixel-RAG if user attached context/file
  let ragFacts: string[] = [];
  if (options.pixelRag && options.attachedContext && options.attachedContext.trim().length > 20) {
    const ragRes = packAndRetrieveRgb24Rag(options.attachedContext, prompt, 5);
    ragFacts = ragRes.retrievedChunks.map((h) => h.text);
  }

  // Match embedded knowledge crystals offline
  const lowerP = prompt.toLowerCase();
  const pWords = lowerP.split(/[^a-z0-9_+.-]+/).filter((w) => w.length >= 3);
  const kbHits = DEFAULT_EMBEDDED_KNOWLEDGE_RECORDS.map((rec) => {
    const hay = `${rec.title} ${rec.summary}`.toLowerCase();
    const hits = pWords.filter((w) => hay.includes(w)).length;
    return { rec, hits };
  })
    .filter((x) => x.hits >= 2)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 2);

  const manifold = getGlobal10TPlyManifold();
  const plyTrace = manifold.instantDecodePrompt(prompt, 6);

  const sections: string[] = [];

  for (const tool of exec.toolDispatch.toolsInvoked) {
    if (tool.codeBlock?.code) {
      sections.push(`\`\`\`${tool.codeBlock.lang}\n${tool.codeBlock.code}\n\`\`\``);
    }
  }

  if (exec.toolDispatch.allFacts.length > 0) {
    sections.push(exec.toolDispatch.allFacts.map((f) => `- ${f}`).join('\n'));
  }

  if (exec.compiledWasm) {
    sections.push(
      `#### Live Self-Hosted WebAssembly Kernel\n- Compiled \`${exec.compiledWasm.functions.join(
        ', '
      )}\` (${exec.compiledWasm.byteLength} bytes, WebAssembly.validate=${exec.compiledWasm.validatedOk}${
        exec.compiledWasm.sampleResult ? `, sample=${exec.compiledWasm.sampleResult}` : ''
      })`
    );
  }

  if (archTrace.matchedMemory) {
    sections.push(
      `#### Trained PLIS Memory (${Math.round(archTrace.matchedMemory.similarity * 100)}% match)\n- ${archTrace.matchedMemory.target}`
    );
  }

  if (exec.selfIndexHits.length > 0) {
    sections.push(
      `#### Sovereign Self-Index Specifications\n` +
        exec.selfIndexHits
          .map((h) => `- **${h.doc.title}** (${h.doc.sourceRef}): ${h.doc.summary}`)
          .join('\n')
    );
  }

  if (kbHits.length > 0) {
    sections.push(
      `#### Offline Knowledge Crystals\n` +
        kbHits.map((h) => `- **${h.rec.title}**: ${h.rec.summary}`).join('\n')
    );
  }

  if (ragFacts.length > 0) {
    sections.push(
      `#### Attached RGB24 Pixel-RAG (${options.attachedFileName || 'context'})\n` +
        ragFacts.map((f) => `> ${f}`).join('\n')
    );
  }

  if (exec.matchedSkills.length > 0) {
    sections.push(
      `#### Active ASI Adaptive Skills\n` +
        exec.matchedSkills
          .map(
            (m) =>
              `- **${m.skill.name}** (${Math.round(m.similarity * 100)}% match${
                m.wasmExecutedOutput ? ` · WASM \`${m.wasmExecutedOutput}\`` : ''
              }): ${m.skill.procedure}`
          )
          .join('\n')
    );
  }

  let pureBitNetTokSec = 0;
  if (agentId === 'pure-vhw-bitnet' || sections.length === 0) {
    const pure = runPureVhwStandalonePrompt(
      prompt,
      { repoId: 'vhw-native/bitnet-b158-standalone', numLayers: 2, hiddenSize: 128 },
      options.maxNewTokens ?? 0
    );
    pureBitNetTokSec = pure.tokensPerSec;
    if (sections.length === 0) {
      sections.push(pure.reply);
    }
  }

  const content = sections.join('\n\n');
  const totalMs = Number(Math.max(0.5, performance.now() - tStart).toFixed(1));
  const thoughtProcess = options.deepThink
    ? [
        `[Sovereign Offline Mode] Executed independently inside browser (${exec.totalExecutiveMs} ms executive DAG)`,
        ...exec.dagStages.map((d) => `  • ${d.stage} [${d.status}] ${d.detail} (${d.elapsedMs} ms)`),
        `  • 10T PLY Manifold: ${plyTrace.activeExpertsDecoded}/5,000 experts (${plyTrace.decodeElapsedMs} ms)`,
      ].join('\n')
    : null;

  const rubric = evaluateCompetitiveResponse({
    prompt,
    content,
    thoughtProcess,
    totalMs,
    verifiedFactsCount: exec.verifiedFactsCount,
    usedLiveNeural: resolvedId === 'pure-vhw-bitnet',
    sandboxExecuted:
      Boolean(exec.compiledWasm) ||
      exec.matchedSkills.some((m) => Boolean(m.wasmExecutedOutput)) ||
      exec.toolDispatch.toolsInvoked.some((t) => Boolean(t.codeOutput)),
    ragHits: ragFacts.length + kbHits.length + exec.selfIndexHits.length,
  });

  const skillsUsed: MatchedSkillSummary[] = exec.matchedSkills.map((m) => ({
    id: m.skill.id,
    name: m.skill.name,
    category: m.skill.category,
    similarity: m.similarity,
    matchedTriggers: m.matchedTriggers,
    wasmVerified: m.skill.wasmVerified,
    wasmSampleOutput: m.wasmExecutedOutput,
  }));

  return {
    ok: true,
    agentId: resolvedId,
    agentName: resolvedId,
    content,
    thoughtProcess,
    thoughtDurationMs: exec.totalExecutiveMs,
    totalMs,
    tokensPerSec:
      pureBitNetTokSec || Number(((content.length / 4 / Math.max(0.5, totalMs)) * 1000).toFixed(1)),
    qualityScore: rubric.total,
    rubric,
    toolsUsed: [
      ...exec.toolDispatch.toolsInvoked.map((t) => t.domain),
      ...(exec.compiledWasm ? ['Self-Hosting WASM'] : []),
      ...(exec.selfIndexHits.length > 0 ? ['Sovereign Self-Index'] : []),
    ],
    skillsUsed,
    usedLiveNeural: resolvedId === 'pure-vhw-bitnet',
    engineBadge: `Sovereign Offline · ${plyTrace.activeExpertsDecoded}/5K PLY`,
    archTrace,
  };
}
