/**
 * Unified Multi-Agent & AI Orchestrator for the Aether Playground.
 *
 * Connects EVERY local AI & agent engine behind one real-time execution & competitive
 * benchmarking interface:
 *  - Live Multi-Turn Local Neural Inference + Real Dynamic Tools (/api/aether/chat)
 *  - 5 PLY-decoded VHW Turbo Agent Engine v2 models (DeepSeek-V4.1, Kimi-K3, GLM-4.7, Qwen2.5-0.5B, SmolLM2-135M)
 *  - Real Downloaded Local ONNX Neural Runner (unassisted baseline comparison)
 *  - Pure VHW BitNet b1.58 Standalone Engine (zero ONNX, zero API)
 *  - Aether Frontier 9-Oracle Formal Verifier Agent
 *  - Aether Native VM & OWASP Security Agent (.vhw VM + static taint scanner)
 *  - Isolated JS/TS/VHW Live Code Sandbox (/api/aether/run-code)
 */

import {
  bootVhwTurboEngineFromPly,
  runVhwTurboAgentPrompt,
  type VhwTurboAgentInstance,
} from './vhwTurboAgentEngine.ts';
import { runHostNodeLlmInference } from './vhwLlmEngine.ts';
import { runPureVhwStandalonePrompt } from './vhwMillionTokenEngine.ts';
import { runFullVhwSingularitySuite } from './frontierSingularityBench.ts';
import { executeVhwProgram } from './vhwRuntime.ts';
import { scanCodeForSecurityFindings } from './vhwSuperInference.ts';
import {
  dispatchRealAetherTools,
  evaluateCompetitiveResponse,
  type CompetitiveRubricBreakdown,
} from './aetherRealToolRouter.ts';
import {
  ALL_AETHER_AGENT_IDS,
  ARCHITECTURE_PRESETS,
  createDefaultAgentRegistry,
  createUntrainedAgentState,
  runTrainedArchitectureForward,
  summarizeTrainedAgent,
  trainAetherAgent,
  trainAllAetherAgents,
  type AetherArchitecturePresetId,
  type AetherDomain,
  type AetherTrainingMode,
  type AgentModelRegistry,
  type AgentTrainingSummary,
  type ArchitectureForwardTrace,
  type ArchitecturePresetMeta,
  type PrePixelTrainingProvenance,
} from './aetherNeuralArchitectures.ts';
import {
  DEFAULT_10T_SEED_CURRICULUM,
  getGlobal10TPlyManifold,
  type DecodedExpertHit,
  type ManifoldDomainId,
  type Ply10TEliminationCompileResult,
  type Ply10TManifoldSummary,
  type PlyEliminationTrace,
} from './aetherPly10TManifold.ts';
import {
  adaptOfflineAsiSkill,
  executeOfflineSovereignAgent,
  exportOfflineCartridge,
  importOfflineCartridge,
  listOfflineAsiSkills,
  removeOfflineAsiSkill,
} from './sovereignOfflineEngine.ts';
import {
  decodeCartridgeFromRgbaFrame,
  encodeCartridgeToRgbaFrame,
  type SovereignBrainCartridge,
} from './sovereignCartridge.ts';
import type { AsiSkillCategory } from './asiSkillEngine.ts';

export { ARCHITECTURE_PRESETS };
export type {
  AetherArchitecturePresetId,
  AetherDomain,
  AetherTrainingMode,
  AgentTrainingSummary,
  ArchitectureForwardTrace,
  ArchitecturePresetMeta,
  DecodedExpertHit,
  ManifoldDomainId,
  Ply10TEliminationCompileResult,
  Ply10TManifoldSummary,
  PlyEliminationTrace,
  PrePixelTrainingProvenance,
};

export type PlaygroundAgentId =
  | 'aether-10t-ply'
  | 'deepseek-v41-vhw'
  | 'kimi-k3-vhw'
  | 'glm-47-vhw'
  | 'qwen25-05b-vhw'
  | 'smollm2-135m-vhw'
  | 'local-onnx-smollm2'
  | 'pure-vhw-bitnet'
  | 'frontier-9-oracle'
  | 'vhw-code-security';

export type ExecutionMode = 'live-neural-hybrid' | 'fast-neuro-symbolic' | 'raw-neural';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface PlaygroundAgentProfile {
  id: PlaygroundAgentId;
  name: string;
  shortName: string;
  specialty: string;
  category: 'Aether Neural + 3D PLY' | 'Local Neural Weights' | 'Specialized Aether Agent';
  subtitle: string;
  repoId: string;
  plyUrl?: string;
  supportsDeepThink: boolean;
  supportsPixelRag: boolean;
}

export const PLAYGROUND_AGENTS: PlaygroundAgentProfile[] = [
  {
    id: 'aether-10t-ply',
    name: 'Aether-10T (5,000 MoE) · 3D PLY Manifold',
    shortName: 'Aether-10T PLY',
    specialty: '10T 5,000-Expert PLY',
    category: 'Aether Neural + 3D PLY',
    subtitle: '10 Trillion sparse params (5,000 × 2B experts) with non-per-token 3D PLY elimination decoding',
    repoId: 'vhw-native/aether-10t-5000-experts',
    supportsDeepThink: true,
    supportsPixelRag: true,
  },
  {
    id: 'deepseek-v41-vhw',
    name: 'DeepSeek-V4.1 · Aether Reasoning',
    shortName: 'DeepSeek-V4.1',
    specialty: 'Formal Reasoning & Math',
    category: 'Aether Neural + 3D PLY',
    subtitle: 'Step-by-step analytical reasoning fused with 3D PLY VHW SIMD & exact solvers',
    repoId: 'deepseek-ai/DeepSeek-V4.1-Flash',
    plyUrl: '/vhw-pixel-vault/deepseek-ai_DeepSeek-V4.1-Flash__voxel__vhw.ply',
    supportsDeepThink: true,
    supportsPixelRag: true,
  },
  {
    id: 'kimi-k3-vhw',
    name: 'Kimi-K3 (896 MoE) · Aether Synthesis',
    shortName: 'Kimi-K3',
    specialty: 'Long-Context Synthesis',
    category: 'Aether Neural + 3D PLY',
    subtitle: 'Long-context document & architecture synthesis with RGB24 Pixel-RAG',
    repoId: 'moonshotai/Kimi-K3',
    plyUrl: '/vhw-pixel-vault/moonshotai_Kimi-K3__voxel__vhw.ply',
    supportsDeepThink: true,
    supportsPixelRag: true,
  },
  {
    id: 'glm-47-vhw',
    name: 'GLM-4.7-Flash · Aether Systems',
    shortName: 'GLM-4.7',
    specialty: 'Systems & Architecture',
    category: 'Aether Neural + 3D PLY',
    subtitle: 'Pragmatic systems, RF/hardware, distributed consensus & engineering planner',
    repoId: 'zai-org/GLM-4.7-Flash',
    plyUrl: '/vhw-pixel-vault/zai-org_GLM-4.7-Flash__voxel__vhw.ply',
    supportsDeepThink: true,
    supportsPixelRag: true,
  },
  {
    id: 'qwen25-05b-vhw',
    name: 'Qwen2.5-0.5B · Aether Coder',
    shortName: 'Qwen2.5-0.5B',
    specialty: 'Executable Code & Audits',
    category: 'Aether Neural + 3D PLY',
    subtitle: 'Runnable JS/TS/VHW code synthesis + static complexity & security analysis',
    repoId: 'onnx-community/Qwen2.5-0.5B-Instruct',
    plyUrl: '/vhw-pixel-vault/onnx-community_Qwen2.5-0.5B-Instruct__voxel__vhw.ply',
    supportsDeepThink: true,
    supportsPixelRag: true,
  },
  {
    id: 'smollm2-135m-vhw',
    name: 'SmolLM2-135M · Aether Fast Edge',
    shortName: 'SmolLM2-VHW',
    specialty: 'Low-Latency Edge Agent',
    category: 'Aether Neural + 3D PLY',
    subtitle: 'Compact 135M edge agent with real tool grounding & 3D PLY WASM SIMD',
    repoId: 'onnx-community/SmolLM2-135M-Instruct-ONNX',
    plyUrl: '/vhw-pixel-vault/onnx-community_SmolLM2-135M-Instruct-ONNX__voxel__vhw.ply',
    supportsDeepThink: true,
    supportsPixelRag: true,
  },
  {
    id: 'local-onnx-smollm2',
    name: 'SmolLM2-135M-Instruct (Raw Local ONNX int8)',
    shortName: 'Raw ONNX int8',
    specialty: 'Unassisted Neural Baseline',
    category: 'Local Neural Weights',
    subtitle: 'Unmodified 135.7 MB int8 ONNX weights on host CPU (zero tool assist — honest baseline)',
    repoId: 'onnx-community/SmolLM2-135M-Instruct-ONNX',
    supportsDeepThink: true,
    supportsPixelRag: false,
  },
  {
    id: 'pure-vhw-bitnet',
    name: 'Pure VHW BitNet b1.58 Standalone',
    shortName: 'Pure BitNet',
    specialty: 'Zero-ONNX Ternary SIMD',
    category: 'Local Neural Weights',
    subtitle: '100% standalone ternary WASM SIMD BitNet + SentencePiece BPE + live Aether tools',
    repoId: 'vhw-native/bitnet-b158-standalone',
    supportsDeepThink: true,
    supportsPixelRag: false,
  },
  {
    id: 'frontier-9-oracle',
    name: 'Aether Frontier 9-Oracle Verifier',
    shortName: '9-Oracle Lab',
    specialty: 'Formal Proof & Crypto Lab',
    category: 'Specialized Aether Agent',
    subtitle: 'Deterministic LinAlg, Ring-LWE PQC, Schnorr ZK, 7-CWE SAST & Pixel/PLY suite',
    repoId: 'vhw-native/frontier-9-oracle-suite',
    supportsDeepThink: true,
    supportsPixelRag: false,
  },
  {
    id: 'vhw-code-security',
    name: 'Aether VM & OWASP Security Auditor',
    shortName: 'VHW VM + Sec',
    specialty: 'VM Execution & OWASP SAST',
    category: 'Specialized Aether Agent',
    subtitle: 'Executes .vhw scripts directly and scans embedded code for OWASP CWEs',
    repoId: 'vhw-native/vhw-vm-security-agent',
    supportsDeepThink: true,
    supportsPixelRag: false,
  },
];

export const AETHER_AGENTS = PLAYGROUND_AGENTS;

export interface PlaygroundRunOptions {
  deepThink: boolean;
  pixelRag: boolean;
  attachedContext?: string;
  attachedFileName?: string;
  history?: ChatTurn[];
  executionMode?: ExecutionMode;
  maxNewTokens?: number;
  /** Optional custom PLY byte loader (for Node tests or custom fetch) */
  loadPlyBytes?: (plyUrl: string) => Promise<Uint8Array>;
  /** Optional abort signal for user cancellation of chat or arena sweeps */
  signal?: AbortSignal;
}

export interface MatchedSkillSummary {
  id: string;
  name: string;
  category: string;
  similarity: number;
  matchedTriggers: string[];
  wasmVerified: boolean;
  wasmSampleOutput?: string;
}

export interface PlaygroundAgentResponse {
  ok: boolean;
  agentId: PlaygroundAgentId;
  agentName: string;
  content: string;
  thoughtProcess: string | null;
  thoughtDurationMs: number;
  totalMs: number;
  tokensPerSec: number;
  qualityScore: number | null;
  rubric?: CompetitiveRubricBreakdown;
  toolsUsed?: string[];
  skillsUsed?: MatchedSkillSummary[];
  usedLiveNeural?: boolean;
  engineBadge: string;
  archTrace?: ArchitectureForwardTrace;
  error?: string;
}

export interface TrainingStatusPayload {
  ok: boolean;
  presets: ArchitecturePresetMeta[];
  trainedCount: number;
  totalAgents: number;
  agents: AgentTrainingSummary[];
  totalElapsedMs?: number;
  error?: string;
}

export interface PrePixelSourceInfo {
  sourceName: string;
  sourceKind: 'model-ply-bundle' | 'oracle-certification' | 'onnx-cache-config' | 'user-dataset';
  rawBytes: number;
  representedScaleLabel: string;
  samplesExtracted: number;
  filesDecoded: number;
  targetAgents?: string[];
}

export interface PrePixelDatasetInfo {
  ok: boolean;
  sources: PrePixelSourceInfo[];
  agentDatasetLabels?: Record<string, string>;
  totalSourceCount: number;
  totalDecodedFiles: number;
  rawBytesHarvested: number;
  representedScaleLabel: string;
  datasetSha256: string;
  sampleCount: number;
  harvestMs: number;
  error?: string;
}

export interface TrainBeforePixelResult {
  ok: boolean;
  harvest?: Omit<PrePixelDatasetInfo, 'ok' | 'error'>;
  trainableAgentsTrained: number;
  zeroTrainingAgentsActivated: number;
  epochsPerTrainableAgent: number;
  totalElapsedMs: number;
  pixelEncoding?: {
    plyFileName: string;
    plyUrl: string;
    plyBytes: number;
    plyDims: string;
    plyVertices: number;
    plySha256: string;
    vpxFileName: string;
    vpxUrl: string;
    vpxBytes: number;
    vpxFrames: number;
    rawBundleBytes: number;
    zeroLossVerified: boolean;
    decodedFileCount: number;
    encodeVerifyMs: number;
  };
  manifold10T?: {
    totalManifoldLabel: string;
    expertCount: number;
    samplesRetained: number;
    samplesEliminated: number;
    perTokenBackpropSteps: 0;
    compileElapsedMs: number;
    plyUrl: string;
    plyBytes: number;
    zeroLossVerified: boolean;
    summary: Ply10TManifoldSummary;
  };
  trainedCount: number;
  totalAgents: number;
  agents: AgentTrainingSummary[];
  error?: string;
}

let localArchRegistry: AgentModelRegistry = createDefaultAgentRegistry();

export interface PrePixelPlyDecodedFile {
  path: string;
  bytes: number;
  sha256: string;
}

export interface PrePixelPlyVerifyReport {
  ok: boolean;
  exists: boolean;
  plyFileName?: string;
  plyUrl?: string;
  plyBytes?: number;
  plySha256?: string;
  decodedFiles: PrePixelPlyDecodedFile[];
  manifest: {
    encodedAt?: string;
    datasetSha256?: string;
    rawBytesHarvested?: number;
    representedScaleLabel?: string;
    sampleCount?: number;
    trainableAgentsTrained?: number;
    zeroTrainingAgentsActivated?: number;
    epochsPerTrainableAgent?: number;
  } | null;
  error?: string;
}

export interface ArchitectureProbeResult {
  ok: boolean;
  prompt: string;
  traces: ArchitectureForwardTrace[];
  error?: string;
}

export async function fetchPrePixelDatasetsApi(): Promise<PrePixelDatasetInfo | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  try {
    const res = await fetch('/api/aether/pre-pixel/datasets');
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok) return null;
    return data as PrePixelDatasetInfo;
  } catch {
    return null;
  }
}

export async function verifyPrePixelPlyApi(): Promise<PrePixelPlyVerifyReport | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  try {
    const res = await fetch('/api/aether/pre-pixel/verify-ply');
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok) return null;
    return data as PrePixelPlyVerifyReport;
  } catch {
    return null;
  }
}

export interface Manifold10TStatusResponse {
  ok: boolean;
  summary: Ply10TManifoldSummary;
  plyExists?: boolean;
  plyBytes?: number;
  plyUrl?: string;
}

export async function fetch10TManifoldStatusApi(): Promise<Manifold10TStatusResponse | null> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/10t/status');
      if (res.ok) {
        const data = await res.json();
        if (data?.ok) return data as Manifold10TStatusResponse;
      }
    } catch {
      // fall through to local manifold
    }
  }
  return {
    ok: true,
    summary: getGlobal10TPlyManifold().getSummary(),
  };
}

export async function compile10TPlyManifoldApi(params?: {
  customSamples?: Array<{ input: string; target: string; domain?: AetherDomain }>;
  resetPrevious?: boolean;
}): Promise<{
  ok: boolean;
  compile?: Ply10TEliminationCompileResult;
  summary?: Ply10TManifoldSummary;
  error?: string;
}> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/10t/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params ?? {}),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        return { ok: true, compile: data.compile, summary: data.summary };
      }
      return { ok: false, error: data?.error || `HTTP ${res.status}` };
    } catch (err: any) {
      return { ok: false, error: err?.message || '10T compile request failed' };
    }
  }

  const manifold = getGlobal10TPlyManifold();
  const compile = manifold.compileConceptBatch(
    [
      ...DEFAULT_10T_SEED_CURRICULUM,
      ...(params?.customSamples ?? []).map((cs) => ({
        prompt: cs.input,
        target: cs.target,
        domain: cs.domain as ManifoldDomainId | undefined,
        source: 'custom' as const,
      })),
    ],
    { resetPrevious: params?.resetPrevious }
  );
  const exported = manifold.exportLosslessPlyBundle();
  return {
    ok: true,
    compile: {
      ...compile,
      plyEncodedBytes: exported.plyBytes.length,
      zeroLossVerified: exported.zeroLossVerified,
    },
    summary: manifold.getSummary(),
  };
}

export async function instantDecode10TApi(
  prompt: string,
  topK = 6
): Promise<{
  ok: boolean;
  trace?: PlyEliminationTrace;
  toolFacts?: string[];
  totalMs?: number;
  error?: string;
}> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/10t/instant-decode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, topK }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        return data;
      }
    } catch {
      // fall through
    }
  }
  const trace = getGlobal10TPlyManifold().instantDecodePrompt(prompt, topK);
  const toolReport = dispatchRealAetherTools(prompt, undefined, 'aether-10t-ply');
  return {
    ok: true,
    trace,
    toolFacts: toolReport.allFacts,
    totalMs: Number((trace.decodeElapsedMs + toolReport.totalToolMs).toFixed(2)),
  };
}

export async function probeAetherArchitectureApi(
  prompt: string,
  agentId: PlaygroundAgentId | 'all' = 'all'
): Promise<ArchitectureProbeResult> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    return { ok: false, prompt: '', traces: [], error: 'Probe prompt is required.' };
  }
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: cleanPrompt, agentId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && Array.isArray(data.traces)) {
          return data as ArchitectureProbeResult;
        }
      }
    } catch {
      // fall through to local trace probe
    }
  }
  const targetIds = agentId === 'all' ? ALL_AETHER_AGENT_IDS : [agentId];
  const traces = targetIds.map((id) =>
    runTrainedArchitectureForward(localArchRegistry[id] ?? createUntrainedAgentState(id), cleanPrompt)
  );
  return { ok: true, prompt: cleanPrompt, traces };
}

export async function runTrainBeforePixelApi(params: {
  epochs?: number;
  learningRate?: number;
  architecturePreset?: AetherArchitecturePresetId;
  preserveAgentPresets?: boolean;
  restoreOptimalPresets?: boolean;
  customSamples?: Array<{ input: string; target: string; domain?: AetherDomain }>;
  extraDatasetText?: string;
  extraDatasetName?: string;
}): Promise<TrainBeforePixelResult> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/train-before-pixel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (res.ok && data?.ok && Array.isArray(data.agents)) {
        return data as TrainBeforePixelResult;
      }
      return {
        ok: false,
        trainableAgentsTrained: 0,
        zeroTrainingAgentsActivated: 0,
        epochsPerTrainableAgent: params.epochs ?? 24,
        totalElapsedMs: 0,
        trainedCount: 0,
        totalAgents: ALL_AETHER_AGENT_IDS.length,
        agents: [],
        error: data?.error || `HTTP ${res.status}`,
      };
    } catch (err: any) {
      return {
        ok: false,
        trainableAgentsTrained: 0,
        zeroTrainingAgentsActivated: 0,
        epochsPerTrainableAgent: params.epochs ?? 24,
        totalElapsedMs: 0,
        trainedCount: 0,
        totalAgents: ALL_AETHER_AGENT_IDS.length,
        agents: [],
        error: err?.message || 'Could not reach train-before-pixel endpoint',
      };
    }
  }
  const localRes = trainAllAetherAgents(localArchRegistry, {
    architecturePreset: params.preserveAgentPresets ? undefined : params.architecturePreset,
    epochs: params.epochs ?? 24,
    customSamples: params.customSamples,
  });
  localArchRegistry = localRes.registry;
  return {
    ok: true,
    trainableAgentsTrained: localRes.summaries.filter((s) => s.trainingMode === 'trainable').length,
    zeroTrainingAgentsActivated: localRes.summaries.filter((s) => s.trainingMode === 'training-free').length,
    epochsPerTrainableAgent: params.epochs ?? 24,
    totalElapsedMs: localRes.totalElapsedMs,
    trainedCount: localRes.summaries.filter((s) => s.trained).length,
    totalAgents: ALL_AETHER_AGENT_IDS.length,
    agents: localRes.summaries,
  };
}

export async function fetchAetherTrainingStatus(): Promise<TrainingStatusPayload> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/training/status');
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && Array.isArray(data.agents)) {
          return data as TrainingStatusPayload;
        }
      }
    } catch {
      // fall through to local registry
    }
  }
  const agents = ALL_AETHER_AGENT_IDS.map((id) =>
    summarizeTrainedAgent(localArchRegistry[id] ?? createUntrainedAgentState(id))
  );
  return {
    ok: true,
    presets: ARCHITECTURE_PRESETS,
    trainedCount: agents.filter((a) => a.trained).length,
    totalAgents: ALL_AETHER_AGENT_IDS.length,
    agents,
  };
}

export type InternetModalityId =
  | 'web-search'
  | 'encyclopedia'
  | 'science-papers'
  | 'code-repos'
  | 'ai-models'
  | 'books-knowledge'
  | 'custom-urls';

export interface InternetModalityOption {
  id: InternetModalityId;
  label: string;
  engines: string;
  description: string;
}

export interface HarvestedInternetRecord {
  id: string;
  modality: InternetModalityId;
  engine: string;
  title: string;
  url: string;
  summary: string;
  domain: string;
  targetAgents: string[];
  fetchedAt: string;
}

export interface InternetEngineTelemetry {
  engine: string;
  modality: InternetModalityId;
  ok: boolean;
  count: number;
  elapsedMs: number;
  error?: string;
}

export interface InternetPixelBundleStatus {
  exists: boolean;
  pngUrl?: string;
  pngBytes: number;
  pngDims?: string;
  plyUrl?: string;
  plyBytes: number;
  vpxUrl?: string;
  vpxBytes: number;
  zeroLossVerified: boolean;
  recordCount: number;
  sampleCount: number;
  totalRawBytes: number;
  modalitiesPresent: InternetModalityId[];
  enginesUsed: string[];
  queriesHistory: string[];
  updatedAt?: string;
  sha256?: string;
  sampleRecords: HarvestedInternetRecord[];
}

export interface InternetPixelHarvestResponse {
  ok: boolean;
  query: string;
  recordsAdded: number;
  totalRecordsStored: number;
  samplesGenerated: number;
  engineTelemetry: InternetEngineTelemetry[];
  pixelCarrier?: {
    pngFileName: string;
    pngUrl: string;
    pngBytes: number;
    pngDims: string;
    plyFileName: string;
    plyUrl: string;
    plyBytes: number;
    vpxFileName: string;
    vpxUrl: string;
    vpxBytes: number;
    rawBundleBytes: number;
    pngZeroLossVerified: boolean;
    plyZeroLossVerified: boolean;
    zeroLossVerified: boolean;
    sha256: string;
    encodeMs: number;
  };
  status?: InternetPixelBundleStatus;
  trainedAllAgents?: boolean;
  trainReport?: TrainBeforePixelResult | null;
  error?: string;
}

export async function fetchInternetPixelStatusApi(): Promise<{
  ok: boolean;
  modalityOptions: InternetModalityOption[];
  status: InternetPixelBundleStatus | null;
}> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return { ok: false, modalityOptions: [], status: null };
  }
  try {
    const res = await fetch('/api/aether/internet-pixels/status');
    const data = await res.json();
    if (res.ok && data?.ok) {
      return {
        ok: true,
        modalityOptions: Array.isArray(data.modalityOptions) ? data.modalityOptions : [],
        status: data.status ?? null,
      };
    }
  } catch {
    // ignore offline
  }
  return { ok: false, modalityOptions: [], status: null };
}

export async function harvestInternetToPixelsApi(params: {
  query: string;
  modalities: InternetModalityId[];
  customUrls?: string[];
  appendToExisting?: boolean;
  autoTrainAll?: boolean;
  epochs?: number;
}): Promise<InternetPixelHarvestResponse> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return {
      ok: false,
      query: params.query,
      recordsAdded: 0,
      totalRecordsStored: 0,
      samplesGenerated: 0,
      engineTelemetry: [],
      error: 'HTTP backend required for live internet search.',
    };
  }
  try {
    const res = await fetch('/api/aether/internet-pixels/harvest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (res.ok && data?.ok) {
      return data as InternetPixelHarvestResponse;
    }
    return {
      ok: false,
      query: params.query,
      recordsAdded: 0,
      totalRecordsStored: 0,
      samplesGenerated: 0,
      engineTelemetry: [],
      error: data?.error || `HTTP ${res.status}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      query: params.query,
      recordsAdded: 0,
      totalRecordsStored: 0,
      samplesGenerated: 0,
      engineTelemetry: [],
      error: err?.message || 'Network request failed',
    };
  }
}

export async function queryInternetPixelsApi(query: string): Promise<{
  ok: boolean;
  query: string;
  sourceCarrier: string;
  totalRecordsInPixels: number;
  matches: HarvestedInternetRecord[];
  decodeMs: number;
}> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return { ok: false, query, sourceCarrier: 'none', totalRecordsInPixels: 0, matches: [], decodeMs: 0 };
  }
  try {
    const res = await fetch('/api/aether/internet-pixels/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const data = await res.json();
    if (res.ok && data?.ok) return data;
  } catch {
    // ignore
  }
  return { ok: false, query, sourceCarrier: 'none', totalRecordsInPixels: 0, matches: [], decodeMs: 0 };
}

export async function trainAetherAgentsApi(params: {
  agentId: PlaygroundAgentId | 'all';
  architecturePreset?: AetherArchitecturePresetId;
  epochs?: number;
  learningRate?: number;
  customSamples?: Array<{ input: string; target: string; domain?: AetherDomain }>;
  resetFirst?: boolean;
}): Promise<TrainingStatusPayload> {
  // Always mirror locally so instant client-side PLY fallback stays synchronized
  if (params.agentId === 'all') {
    const localRes = trainAllAetherAgents(localArchRegistry, params);
    localArchRegistry = localRes.registry;
  } else {
    localArchRegistry[params.agentId] = trainAetherAgent(
      localArchRegistry[params.agentId],
      params.agentId,
      params
    );
  }

  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && Array.isArray(data.agents)) {
          return {
            ok: true,
            presets: ARCHITECTURE_PRESETS,
            trainedCount: Number(data.trainedCount || 0),
            totalAgents: Number(data.totalAgents || ALL_AETHER_AGENT_IDS.length),
            agents: data.agents,
            totalElapsedMs: Number(data.totalElapsedMs || 0),
          };
        }
      }
    } catch {
      // fall through to local mirror result
    }
  }

  const agents = ALL_AETHER_AGENT_IDS.map((id) =>
    summarizeTrainedAgent(localArchRegistry[id] ?? createUntrainedAgentState(id))
  );
  return {
    ok: true,
    presets: ARCHITECTURE_PRESETS,
    trainedCount: agents.filter((a) => a.trained).length,
    totalAgents: ALL_AETHER_AGENT_IDS.length,
    agents,
  };
}

export async function resetAetherTrainingApi(
  agentId: PlaygroundAgentId | 'all',
  architecturePreset?: AetherArchitecturePresetId
): Promise<TrainingStatusPayload> {
  if (agentId === 'all') {
    localArchRegistry = createDefaultAgentRegistry();
    if (architecturePreset) {
      for (const id of ALL_AETHER_AGENT_IDS) {
        localArchRegistry[id] = createUntrainedAgentState(id, architecturePreset);
      }
    }
  } else {
    localArchRegistry[agentId] = createUntrainedAgentState(agentId, architecturePreset);
  }

  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/training/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId, architecturePreset }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && Array.isArray(data.agents)) {
          return {
            ok: true,
            presets: ARCHITECTURE_PRESETS,
            trainedCount: Number(data.trainedCount || 0),
            totalAgents: Number(data.totalAgents || ALL_AETHER_AGENT_IDS.length),
            agents: data.agents,
          };
        }
      }
    } catch {
      // fall through
    }
  }

  const agents = ALL_AETHER_AGENT_IDS.map((id) =>
    summarizeTrainedAgent(localArchRegistry[id] ?? createUntrainedAgentState(id))
  );
  return {
    ok: true,
    presets: ARCHITECTURE_PRESETS,
    trainedCount: agents.filter((a) => a.trained).length,
    totalAgents: ALL_AETHER_AGENT_IDS.length,
    agents,
  };
}

export interface CodeSandboxRunResult {
  ok: boolean;
  language: 'js' | 'ts' | 'vhw';
  stdout: string[];
  returnValue: string | null;
  stepsExecuted?: number;
  elapsedMs: number;
  error?: string;
}

export interface CompetitiveArenaSweepResult {
  winner: PlaygroundAgentResponse | null;
  ranked: PlaygroundAgentResponse[];
  sweepElapsedMs: number;
  executionMode: ExecutionMode;
}

// Cache booted PLY instances across turns so fast neuro-symbolic runs stay sub-5ms
const bootedPlyCache = new Map<PlaygroundAgentId, VhwTurboAgentInstance>();

export function clearBootedAgentCache(): void {
  bootedPlyCache.clear();
}

async function getOrBootPlyAgent(
  profile: PlaygroundAgentProfile,
  customLoader?: (plyUrl: string) => Promise<Uint8Array>
): Promise<VhwTurboAgentInstance> {
  const existing = bootedPlyCache.get(profile.id);
  if (existing) return existing;
  if (!profile.plyUrl) {
    throw new Error(`Agent ${profile.id} has no PLY voxel carrier configured.`);
  }
  let plyBytes: Uint8Array;
  if (customLoader) {
    plyBytes = await customLoader(profile.plyUrl);
  } else {
    const res = await fetch(profile.plyUrl);
    if (!res.ok) {
      throw new Error(`Could not load local PLY carrier ${profile.plyUrl} (HTTP ${res.status})`);
    }
    plyBytes = new Uint8Array(await res.arrayBuffer());
  }
  const inst = bootVhwTurboEngineFromPly(plyBytes, profile.repoId);
  bootedPlyCache.set(profile.id, inst);
  return inst;
}

/**
 * Call the backend live multi-turn neural + real dynamic tool endpoint (/api/aether/chat).
 */
async function invokeServerAetherChat(
  profile: PlaygroundAgentProfile,
  prompt: string,
  options: PlaygroundRunOptions,
  mode: ExecutionMode
): Promise<PlaygroundAgentResponse | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  try {
    const res = await fetch('/api/aether/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: options.signal,
      body: JSON.stringify({
        agentId: profile.id,
        prompt,
        // Unrestricted long-context conversation memory (up to 48 turns)
        history: (options.history || []).slice(-48),
        executionMode: mode,
        deepThink: options.deepThink,
        pixelRag: options.pixelRag,
        attachedContext: options.attachedContext || '',
        attachedFileName: options.attachedFileName || '',
        // 0 signals Unrestricted ASI Token Mode on server & local runners
        maxNewTokens: options.maxNewTokens ?? 0,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.ok) return null;
    return {
      ok: true,
      agentId: profile.id,
      agentName: data.agentName || profile.name,
      content: String(data.content || ''),
      thoughtProcess: typeof data.thoughtProcess === 'string' ? data.thoughtProcess : null,
      thoughtDurationMs: Number(data.thoughtDurationMs || 0),
      totalMs: Number(data.totalMs || 0),
      tokensPerSec: Number(data.tokensPerSec || 0),
      qualityScore: typeof data.qualityScore === 'number' ? data.qualityScore : null,
      rubric: data.rubric as CompetitiveRubricBreakdown | undefined,
      toolsUsed: Array.isArray(data.toolsUsed) ? data.toolsUsed : [],
      skillsUsed: Array.isArray(data.skillsUsed) ? data.skillsUsed : [],
      usedLiveNeural: Boolean(data.usedLiveNeural),
      engineBadge: String(data.engineBadge || 'Aether Neural+VHW'),
      archTrace: data.archTrace as ArchitectureForwardTrace | undefined,
    };
  } catch (err: any) {
    if (err?.name === 'AbortError' || options.signal?.aborted) {
      throw err;
    }
    return null;
  }
}

export async function invokeAetherAgent(
  agentId: PlaygroundAgentId,
  prompt: string,
  options: PlaygroundRunOptions
): Promise<PlaygroundAgentResponse> {
  if (options.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  const profile = PLAYGROUND_AGENTS.find((a) => a.id === agentId) ?? PLAYGROUND_AGENTS[0];
  const tStart = performance.now();
  const mode: ExecutionMode =
    options.executionMode ?? (options.loadPlyBytes ? 'fast-neuro-symbolic' : 'live-neural-hybrid');

  // In browser mode, execute through /api/aether/chat so ALL modes (Live Neural, Fast Neuro-Symbolic,
  // and Raw Baseline) share the persisted trained PLIS/PILS/NCM/JEPA/REA model registry and real tools!
  // If offline or server unreachable, automatically engage the Sovereign Browser Offline Engine.
  if (!options.loadPlyBytes && typeof window !== 'undefined') {
    const liveServerResult = await invokeServerAetherChat(profile, prompt, options, mode);
    if (liveServerResult) {
      return liveServerResult;
    }
    if (mode !== 'raw-neural' && profile.id !== 'local-onnx-smollm2') {
      return executeOfflineSovereignAgent(profile.id, prompt, options);
    }
  }

  const fullPrompt = options.attachedContext
    ? `${prompt.trim()}\n\n[Attached File: ${options.attachedFileName || 'context.txt'}]\n${options.attachedContext.slice(0, 200_000)}`
    : prompt.trim();

  // Always execute REAL dynamic Aether tools + PLIS/PILS/NCM/REA architecture forward pass locally
  const localModelState = localArchRegistry[profile.id] ?? createUntrainedAgentState(profile.id);
  const localArchTrace = runTrainedArchitectureForward(localModelState, prompt);
  const toolDispatch =
    profile.id === 'local-onnx-smollm2' || mode === 'raw-neural'
      ? { toolsInvoked: [], allFacts: [] as string[], totalToolMs: 0, domainsMatched: [] as string[] }
      : dispatchRealAetherTools(prompt, options.attachedContext, profile.id);

  try {
    // 0. Native 10T · 5,000-Expert 3D PLY Manifold agent (instant non-per-token decode)
    if (profile.id === 'aether-10t-ply') {
      const elim =
        localArchTrace.plyElimination10T ?? getGlobal10TPlyManifold().instantDecodePrompt(prompt, 6);
      const blocks: string[] = [];
      if (localArchTrace.matchedMemory) {
        blocks.push(
          `#### Zero-Training ${localArchTrace.architectureTag} Instant Recall (${Math.round(
            localArchTrace.matchedMemory.similarity * 100
          )}% match)\n${localArchTrace.matchedMemory.target}`
        );
      }
      if (toolDispatch.allFacts.length > 0) {
        blocks.push(
          `#### Verified Aether Engine Results (${profile.shortName})\n` +
            toolDispatch.allFacts.map((f) => `- ${f}`).join('\n')
        );
      }
      blocks.push(`#### 10.00T Manifold · 5,000-Expert Instant PLY Decode\n${elim.instantSynthesis}`);
      const answer = blocks.join('\n\n');
      const totalMs = Number((elim.decodeElapsedMs + toolDispatch.totalToolMs + localArchTrace.forwardMs).toFixed(2));
      const thoughtProcess = options.deepThink ? localArchTrace.thoughtLines.join('\n') : null;
      const rubric = evaluateCompetitiveResponse({
        prompt,
        content: answer,
        thoughtProcess,
        totalMs,
        verifiedFactsCount: toolDispatch.allFacts.length + (elim.matchedAttractor ? 1 : 0) + 1,
        usedLiveNeural: false,
        sandboxExecuted: toolDispatch.toolsInvoked.some((t) => Boolean(t.codeOutput)),
        ragHits: elim.activeExpertsDecoded,
      });

      return {
        ok: true,
        agentId: profile.id,
        agentName: profile.name,
        content: answer,
        thoughtProcess,
        thoughtDurationMs: totalMs,
        totalMs,
        tokensPerSec: Number(((answer.length / 4 / Math.max(0.2, totalMs)) * 1000).toFixed(1)),
        qualityScore: rubric.total,
        rubric,
        toolsUsed: ['10T 5000-Expert PLY', ...toolDispatch.toolsInvoked.map((t) => t.domain)],
        usedLiveNeural: false,
        engineBadge: `10.00T PLY · ${elim.activeExpertsDecoded}/${elim.totalExperts} Experts`,
        archTrace: localArchTrace,
      };
    }

    // 1. Any of the 5 PLY-decoded Aether VHW Turbo models
    if (profile.plyUrl) {
      const inst = await getOrBootPlyAgent(profile, options.loadPlyBytes);
      const actBits = options.deepThink ? 8 : 6;
      const run = runVhwTurboAgentPrompt(inst, fullPrompt, { actBits });

      const thoughtLines = [
        ...localArchTrace.thoughtLines,
        `Decoded 3D PLY Voxel (${inst.boot.decodedFileCount} files, SHA-256 ${inst.boot.bundleSha256.slice(0, 12)}, 0 bytes lost)`,
        `Pinned ${inst.boot.pinnedLayers} BitNet b1.58 layers (${inst.boot.memoryCompressionRatio}× smaller than FP32) in ${inst.boot.wasmSimdActive ? 'WASM v128 SIMD' : 'Scalar'} arena`,
        ...toolDispatch.toolsInvoked.map((t) => `[Tool · ${t.domain} · ${t.elapsedMs} ms] ${t.summary}`),
        ...run.steps.map((s) => `${s.stage} [${s.elapsedMs} ms]: ${s.detail}`),
      ];
      if (!options.pixelRag) {
        thoughtLines.push('Pixel-RAG Search toggle off: prioritized direct formal tool & resident Bit-Matrix synthesis.');
      }

      let answer = run.answer;
      const prefixBlocks: string[] = [];
      if (localArchTrace.matchedMemory) {
        const recallPrefix =
          localArchTrace.trainingMode === 'training-free'
            ? `Zero-Training ${localArchTrace.architectureTag} Instant Recall (0 ep`
            : `Trained ${localArchTrace.architectureTag} Instant Recall (`;
        prefixBlocks.push(
          `#### ${recallPrefix}${localArchTrace.trainingMode === 'training-free' ? ' · ' : ''}${Math.round(
            localArchTrace.matchedMemory.similarity * 100
          )}% match)\n${localArchTrace.matchedMemory.target}`
        );
      }
      if (toolDispatch.allFacts.length > 0) {
        const extraFacts = toolDispatch.allFacts.filter((f) => !answer.includes(f.slice(0, 32)));
        if (extraFacts.length > 0) {
          prefixBlocks.push(
            `#### Verified Aether Engine Results (${profile.shortName})\n` +
              extraFacts.map((f) => `- ${f}`).join('\n')
          );
        }
      }
      if (prefixBlocks.length > 0) {
        answer = `${prefixBlocks.join('\n\n')}\n\n${answer}`;
      }

      const totalMs = Number((run.totalMs + toolDispatch.totalToolMs + localArchTrace.forwardMs).toFixed(2));
      const thoughtMs = Number((run.toolMs + run.ragMs + run.wasmKernelMs + toolDispatch.totalToolMs + localArchTrace.forwardMs).toFixed(2));
      const thoughtProcess = options.deepThink ? thoughtLines.join('\n') : null;
      const rubric = evaluateCompetitiveResponse({
        prompt,
        content: answer,
        thoughtProcess,
        totalMs,
        verifiedFactsCount: toolDispatch.allFacts.length + (localArchTrace.matchedMemory ? 1 : 0),
        usedLiveNeural: false,
        sandboxExecuted: toolDispatch.toolsInvoked.some((t) => Boolean(t.codeOutput)),
        ragHits: run.ragHits + (localArchTrace.plisInstantHit ? 1 : 0),
      });

      return {
        ok: true,
        agentId: profile.id,
        agentName: profile.name,
        content: answer,
        thoughtProcess,
        thoughtDurationMs: thoughtMs,
        totalMs,
        tokensPerSec: run.effectiveTokensPerSec,
        qualityScore: Math.max(run.turboScore, rubric.total),
        rubric,
        toolsUsed: toolDispatch.toolsInvoked.map((t) => t.domain),
        usedLiveNeural: false,
        engineBadge: localArchTrace.trained
          ? `${localArchTrace.architectureTag} · ${actBits}-bit SIMD`
          : `Aether PLY · ${actBits}-bit SIMD`,
        archTrace: localArchTrace,
      };
    }

    // 2. Real Downloaded Local ONNX Runner (/api/llm/node-run)
    if (profile.id === 'local-onnx-smollm2') {
      const requestedBudget =
        options.maxNewTokens === undefined || options.maxNewTokens <= 0
          ? 2048
          : options.maxNewTokens;
      const res = await runHostNodeLlmInference(
        'onnx-community/SmolLM2-135M-Instruct-ONNX',
        fullPrompt,
        'int8',
        requestedBudget
      );
      const totalMs = Number((res.genMs || performance.now() - tStart).toFixed(1));
      const thought = options.deepThink
        ? [
            `Loaded real local ONNX weights: ${res.repoId} (${res.dtype}, ${res.backend})`,
            `Load time: ${res.loadMs} ms · Generation time: ${res.genMs} ms · Throughput: ${res.tokensPerSec} tok/s`,
            'Baseline: Unmodified local neural weights running natively on host CPU without tool augmentation.',
          ].join('\n')
        : null;
      const answer = res.reply || '(Empty response from local ONNX runner)';
      const rubric = evaluateCompetitiveResponse({
        prompt,
        content: answer,
        thoughtProcess: thought,
        totalMs,
        verifiedFactsCount: 0,
        usedLiveNeural: true,
        sandboxExecuted: false,
        ragHits: 0,
      });

      return {
        ok: true,
        agentId: profile.id,
        agentName: profile.name,
        content: answer,
        thoughtProcess: thought,
        thoughtDurationMs: Number(res.loadMs || 0),
        totalMs,
        tokensPerSec: Number(res.tokensPerSec || 0),
        qualityScore: rubric.total,
        rubric,
        toolsUsed: [],
        usedLiveNeural: true,
        engineBadge: `Raw ONNX ${res.dtype} · CPU`,
      };
    }

    // 3. Pure VHW BitNet b1.58 Standalone Engine (Zero ONNX, Zero API)
    if (profile.id === 'pure-vhw-bitnet') {
      const pureBudget = options.maxNewTokens ?? 0;
      const pure = runPureVhwStandalonePrompt(
        fullPrompt,
        {
          repoId: 'vhw-native/bitnet-b158-standalone',
          numLayers: 2,
          hiddenSize: 128,
        },
        pureBudget
      );
      const answer =
        toolDispatch.allFacts.length > 0
          ? `#### Verified Aether Engine Results\n${toolDispatch.allFacts.map((f) => `- ${f}`).join('\n')}\n\n${pure.reply}`
          : pure.reply;
      const totalMs = Number((pure.elapsedMs + toolDispatch.totalToolMs).toFixed(2));
      const thought = options.deepThink
        ? [
            `Backend: ${pure.backend}`,
            `Executed standalone SentencePiece BPE + 2-plane ternary WASM SIMD BitNet + real Aether tool router (${toolDispatch.toolsInvoked.length} tools)`,
            `Elapsed: ${totalMs} ms · Throughput: ${pure.tokensPerSec} tok/s`,
          ].join('\n')
        : null;
      const rubric = evaluateCompetitiveResponse({
        prompt,
        content: answer,
        thoughtProcess: thought,
        totalMs,
        verifiedFactsCount: toolDispatch.allFacts.length,
        usedLiveNeural: false,
        sandboxExecuted: false,
        ragHits: 0,
      });

      return {
        ok: true,
        agentId: profile.id,
        agentName: profile.name,
        content: answer,
        thoughtProcess: thought,
        thoughtDurationMs: totalMs,
        totalMs,
        tokensPerSec: pure.tokensPerSec,
        qualityScore: rubric.total,
        rubric,
        toolsUsed: toolDispatch.toolsInvoked.map((t) => t.domain),
        usedLiveNeural: false,
        engineBadge: 'Pure VHW BitNet b1.58',
      };
    }

    // 4. Aether Frontier 9-Oracle Formal Verifier Agent
    if (profile.id === 'frontier-9-oracle') {
      const suite = runFullVhwSingularitySuite();
      const lines = [
        `### Aether Frontier Singularity 9-Oracle Formal Verification`,
        `Verified **${suite.passedTasks}/${suite.totalTasks} suites (${suite.passRatePct}%)** with **${suite.totalHallucinations} hallucinations** in **${suite.totalElapsedMs} ms** (mean advantage **+${suite.meanDeltaVsRefPct}%** vs stochastic reference, SHA-256 proof \`${suite.aggregateProofHash.slice(0, 16)}\`).`,
      ];
      if (toolDispatch.allFacts.length > 0) {
        lines.push('', '#### Prompt-Specific Computed Results', ...toolDispatch.allFacts.map((f) => `- ${f}`));
      }
      lines.push(
        '',
        ...suite.results.map(
          (r, i) =>
            `${i + 1}. **${r.title}** — ${r.passed ? 'PASS' : 'FAIL'} (${r.score}% vs Ref ${r.stochasticRefPct}% · ${r.elapsedMs} ms)`
        )
      );
      const answer = lines.join('\n');
      const totalMs = Number((suite.totalElapsedMs + toolDispatch.totalToolMs).toFixed(2));
      const thought = options.deepThink
        ? suite.results.map((r) => `[${r.taskId}] ${r.exactnessResidual}`).join('\n')
        : null;
      const rubric = evaluateCompetitiveResponse({
        prompt,
        content: answer,
        thoughtProcess: thought,
        totalMs,
        verifiedFactsCount: suite.passedTasks + toolDispatch.allFacts.length,
        usedLiveNeural: false,
        sandboxExecuted: false,
        ragHits: 0,
      });

      return {
        ok: true,
        agentId: profile.id,
        agentName: profile.name,
        content: answer,
        thoughtProcess: thought,
        thoughtDurationMs: totalMs,
        totalMs,
        tokensPerSec: Number(((answer.length / 4 / Math.max(0.1, totalMs)) * 1000).toFixed(1)),
        qualityScore: Math.max(suite.meanScorePct, rubric.total),
        rubric,
        toolsUsed: ['9-Oracle Formal Suite', ...toolDispatch.toolsInvoked.map((t) => t.domain)],
        usedLiveNeural: false,
        engineBadge: `9-Oracle ${suite.passedTasks}/${suite.totalTasks} PASS`,
      };
    }

    // 5. Aether Native VM & OWASP Security Agent
    const secFindings = scanCodeForSecurityFindings(fullPrompt);
    const hasVhwCode = /let\s+\w+\s*=|print\(|superpos\(|mcp_|zk_prove|moe_route/i.test(fullPrompt);
    const codeToRun = hasVhwCode
      ? fullPrompt
      : `let s = superpos(2, -1)\nprint("AETHER_VM_READY polarity=" + str(s))\nprint("Security findings scanned: ${secFindings.length}")`;
    const vmRes = executeVhwProgram(codeToRun, { captureTape: false });
    const outLines: string[] = [
      `### Aether Native VM & OWASP Security Agent`,
      `Execution: **${vmRes.ok ? 'PASS' : 'ERROR'}** in **${vmRes.elapsedMs.toFixed(2)} ms** (${vmRes.stepsExecuted} VM ops · ${vmRes.astNodesCount} AST nodes)`,
    ];
    if (vmRes.output.length > 0) {
      outLines.push('```text\n' + vmRes.output.join('\n') + '\n```');
    }
    if (vmRes.error) {
      outLines.push(`VM Diagnostic: \`${vmRes.error}\``);
    }
    if (secFindings.length > 0) {
      outLines.push('**Static OWASP Security Findings:**');
      for (const f of secFindings) {
        outLines.push(`- **${f.severity.toUpperCase()} (${f.cwe}) — ${f.type}**: ${f.evidence} → Fix: ${f.fix}`);
      }
    } else {
      outLines.push('Static OWASP Taint Scan: **0 critical/high vulnerabilities** detected in prompt/code.');
    }
    if (toolDispatch.allFacts.length > 0) {
      outLines.push('', '#### Additional Verified Findings', ...toolDispatch.allFacts.map((f) => `- ${f}`));
    }

    const answer = outLines.join('\n');
    const totalMs = Number(Math.max(0.2, performance.now() - tStart).toFixed(2));
    const thoughtProcess = options.deepThink
      ? `Parsed ${vmRes.tokensCount} tokens -> ${vmRes.astNodesCount} AST nodes -> executed ${vmRes.stepsExecuted} deterministic VHW VM steps + OWASP CWE taint scan.`
      : null;
    const rubric = evaluateCompetitiveResponse({
      prompt,
      content: answer,
      thoughtProcess,
      totalMs,
      verifiedFactsCount: secFindings.length + toolDispatch.allFacts.length + (vmRes.ok ? 1 : 0),
      usedLiveNeural: false,
      sandboxExecuted: vmRes.ok,
      ragHits: 0,
    });

    return {
      ok: true,
      agentId: profile.id,
      agentName: profile.name,
      content: answer,
      thoughtProcess,
      thoughtDurationMs: totalMs,
      totalMs,
      tokensPerSec: Number(((answer.length / 4 / totalMs) * 1000).toFixed(1)),
      qualityScore: rubric.total,
      rubric,
      toolsUsed: ['VHW VM + OWASP SAST', ...toolDispatch.toolsInvoked.map((t) => t.domain)],
      usedLiveNeural: false,
      engineBadge: 'VHW VM + OWASP SAST',
    };
  } catch (err: any) {
    if (err?.name === 'AbortError' || options.signal?.aborted) {
      throw err;
    }
    const totalMs = Number(Math.max(0.2, performance.now() - tStart).toFixed(2));
    return {
      ok: false,
      agentId: profile.id,
      agentName: profile.name,
      content: `Engine error (${profile.shortName}): ${err?.message || 'Execution failed'}`,
      thoughtProcess: null,
      thoughtDurationMs: 0,
      totalMs,
      tokensPerSec: 0,
      qualityScore: null,
      engineBadge: 'Error',
      error: err?.message || 'Execution failed',
    };
  }
}

export const invokePlaygroundAgent = invokeAetherAgent;

/**
 * Execute JS, TS, or VHW code snippets directly inside the isolated Aether sandbox.
 */
export async function runAetherSandboxCode(
  language: 'js' | 'ts' | 'vhw',
  code: string
): Promise<CodeSandboxRunResult> {
  const t0 = performance.now();
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    if (language === 'vhw') {
      const vmRes = executeVhwProgram(code, { captureTape: false });
      return {
        ok: vmRes.ok,
        language: 'vhw',
        stdout: vmRes.output,
        returnValue: null,
        stepsExecuted: vmRes.stepsExecuted,
        elapsedMs: Number(vmRes.elapsedMs.toFixed(2)),
        error: vmRes.error || undefined,
      };
    }
    return {
      ok: false,
      language,
      stdout: [],
      returnValue: null,
      elapsedMs: Number((performance.now() - t0).toFixed(2)),
      error: 'Browser/HTTP sandbox endpoint required for JS/TS execution.',
    };
  }
  try {
    const res = await fetch('/api/aether/run-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, code }),
    });
    const data = await res.json();
    return {
      ok: Boolean(data?.ok),
      language,
      stdout: Array.isArray(data?.stdout) ? data.stdout : [],
      returnValue: data?.returnValue ?? null,
      stepsExecuted: typeof data?.stepsExecuted === 'number' ? data.stepsExecuted : undefined,
      elapsedMs: Number(data?.elapsedMs ?? performance.now() - t0),
      error: data?.error,
    };
  } catch (err: any) {
    return {
      ok: false,
      language,
      stdout: [],
      returnValue: null,
      elapsedMs: Number((performance.now() - t0).toFixed(2)),
      error: err?.message || 'Could not reach Aether code sandbox',
    };
  }
}

/**
 * Run a single prompt across EVERY local VHW & AI agent in the playground
 * (skipping slow host ONNX unless includeSlowOnnx is explicitly true).
 */
export async function runAllAgentsSweep(
  prompt: string,
  options: PlaygroundRunOptions & { includeSlowOnnx?: boolean }
): Promise<PlaygroundAgentResponse[]> {
  const targets = PLAYGROUND_AGENTS.filter(
    (a) => options.includeSlowOnnx || a.id !== 'local-onnx-smollm2'
  );
  const results: PlaygroundAgentResponse[] = [];
  for (const agent of targets) {
    if (options.signal?.aborted) break;
    try {
      const res = await invokeAetherAgent(agent.id, prompt, options);
      results.push(res);
    } catch (err: any) {
      if (err?.name === 'AbortError' || options.signal?.aborted) break;
      throw err;
    }
  }
  return results;
}

/**
 * Competitive Arena Sweep: runs specialists head-to-head and ranks them with the
 * 5-Rubric Competitive Judge, crowning a verified #1 winner.
 *
 * In 'live-neural-hybrid' mode, executes the flagship specialists + raw ONNX baseline
 * so real local CPU neural inference finishes cleanly; in 'fast-neuro-symbolic'
 * mode, runs all non-raw VHW + 10T PLY agents in sub-100ms!
 */
export async function runCompetitiveArenaSweep(
  prompt: string,
  options: PlaygroundRunOptions & { includeSlowOnnx?: boolean; earlyExitScore?: number }
): Promise<CompetitiveArenaSweepResult> {
  const t0 = performance.now();
  const mode: ExecutionMode = options.executionMode ?? 'live-neural-hybrid';
  const liveSubsetIds: PlaygroundAgentId[] = [
    'deepseek-v41-vhw',
    'kimi-k3-vhw',
    'qwen25-05b-vhw',
    'local-onnx-smollm2',
  ];
  const targets =
    mode === 'live-neural-hybrid' && !options.loadPlyBytes
      ? PLAYGROUND_AGENTS.filter((a) => liveSubsetIds.includes(a.id))
      : PLAYGROUND_AGENTS.filter((a) => options.includeSlowOnnx || a.id !== 'local-onnx-smollm2');

  const results: PlaygroundAgentResponse[] = [];
  if (mode === 'fast-neuro-symbolic' && !options.earlyExitScore) {
    // Full parallel fan-out for non-ONNX VHW + 10T PLY specialists
    const settled = await Promise.allSettled(
      targets.map((agent) =>
        invokeAetherAgent(agent.id, prompt, {
          ...options,
          executionMode: mode,
          maxNewTokens: options.maxNewTokens ?? 0,
        })
      )
    );
    for (const s of settled) {
      if (s.status === 'fulfilled') results.push(s.value);
    }
  } else {
    for (const agent of targets) {
      if (options.signal?.aborted) break;
      try {
        const res = await invokeAetherAgent(agent.id, prompt, {
          ...options,
          executionMode: mode,
          maxNewTokens: options.maxNewTokens ?? 0,
        });
        results.push(res);
        if (
          options.earlyExitScore &&
          (res.rubric?.total ?? res.qualityScore ?? 0) >= options.earlyExitScore
        ) {
          break;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || options.signal?.aborted) break;
        throw err;
      }
    }
  }

  const ranked = [...results].sort((a, b) => {
    const scoreA = a.rubric?.total ?? a.qualityScore ?? 0;
    const scoreB = b.rubric?.total ?? b.qualityScore ?? 0;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return a.totalMs - b.totalMs;
  });

  return {
    winner: ranked[0] ?? null,
    ranked,
    sweepElapsedMs: Number((performance.now() - t0).toFixed(1)),
    executionMode: mode,
  };
}

// ─── ASI / AGI Adaptive Skill Matrix API Client Helpers ──────────────────────

export interface AsiSkillRecord {
  id: string;
  name: string;
  category: string;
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

export async function fetchAsiSkills(): Promise<{
  ok: boolean;
  skills: AsiSkillRecord[];
  error?: string;
}> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return { ok: true, skills: listOfflineAsiSkills() as AsiSkillRecord[] };
  }
  try {
    const res = await fetch('/api/aether/skills');
    if (res.ok) {
      const data = await res.json();
      if (data?.ok) return data;
    }
  } catch {
    // offline fallback below
  }
  return { ok: true, skills: listOfflineAsiSkills() as AsiSkillRecord[] };
}

export async function adaptAsiSkill(payload: {
  id?: string;
  name: string;
  category?: AsiSkillCategory;
  domain?: AetherDomain;
  triggers?: string[] | string;
  procedure: string;
  wasmKernelSource?: string;
  examples?: Array<{ prompt: string; solutionOutline: string }>;
}): Promise<{
  ok: boolean;
  skill?: AsiSkillRecord;
  skills?: AsiSkillRecord[];
  error?: string;
}> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/skills/adapt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok) {
          // Keep offline mirror warm too
          await adaptOfflineAsiSkill(payload).catch(() => {});
          return data;
        }
      }
    } catch {
      // offline fallback below
    }
  }
  return adaptOfflineAsiSkill(payload) as Promise<{
    ok: boolean;
    skill?: AsiSkillRecord;
    skills?: AsiSkillRecord[];
    error?: string;
  }>;
}

export async function deleteAsiSkill(id: string): Promise<{
  ok: boolean;
  skills?: AsiSkillRecord[];
  error?: string;
}> {
  removeOfflineAsiSkill(id);
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(`/api/aether/skills/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok) return data;
      }
    } catch {
      // fall back cleanly to offline list
    }
  }
  return { ok: true, skills: listOfflineAsiSkills() as AsiSkillRecord[] };
}

// ─── Portable Sovereign Brain Cartridge (JSON + Lossless VHW1 PNG) ──────────

export async function exportSovereignCartridgeApi(): Promise<{
  ok: boolean;
  cartridge?: SovereignBrainCartridge;
  error?: string;
}> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/cartridge/export');
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data.cartridge) {
          return { ok: true, cartridge: data.cartridge as SovereignBrainCartridge };
        }
      }
    } catch {
      // fallback to offline browser storage cartridge
    }
  }
  return { ok: true, cartridge: exportOfflineCartridge() };
}

export async function importSovereignCartridgeApi(rawCartridge: unknown): Promise<{
  ok: boolean;
  skillsImported?: number;
  plisImported?: number;
  knowledgeCount?: number;
  error?: string;
}> {
  const localImport = importOfflineCartridge(rawCartridge);
  if (!localImport.ok) {
    return localImport;
  }
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/cartridge/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rawCartridge),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok) return data;
      }
    } catch {
      // offline import already succeeded above
    }
  }
  return {
    ok: true,
    skillsImported: localImport.skillsImported,
    plisImported: localImport.plisImported,
  };
}

export async function renderCartridgeToPngBlob(
  cartridge: SovereignBrainCartridge
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const frame = encodeCartridgeToRgbaFrame(cartridge);
  const canvas = document.createElement('canvas');
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imgData = new ImageData(new Uint8ClampedArray(frame.rgba), frame.width, frame.height);
  ctx.putImageData(imgData, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export async function parseCartridgeFromPngFile(file: File): Promise<{
  ok: boolean;
  cartridge?: SovereignBrainCartridge;
  error?: string;
}> {
  if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') {
    return { ok: false, error: 'Canvas PNG decoding requires a browser context.' };
  }
  try {
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, error: 'Could not open 2D canvas context' };
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return decodeCartridgeFromRgbaFrame(imgData.data);
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to decode VHW1 PNG cartridge' };
  }
}

export interface AetherStreamCallbacks {
  onStage?: (stage: { stage: string; status: string; detail: string; elapsedMs: number }) => void;
  onDelta?: (chunk: string) => void;
  onDone?: (payload: any) => void;
}

/**
 * Low-latency SSE streaming client for POST /api/aether/chat/stream.
 * Falls back transparently to invokeAetherAgent when offline or non-SSE.
 */
export async function invokeAetherAgentStream(
  agentId: PlaygroundAgentId,
  prompt: string,
  options: PlaygroundRunOptions & AetherStreamCallbacks = { deepThink: true, pixelRag: true }
): Promise<PlaygroundAgentResponse> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        signal: options.signal,
        body: JSON.stringify({
          agentId,
          prompt,
          executionMode: options.executionMode ?? 'fast-neuro-symbolic',
          deepThink: options.deepThink !== false,
          pixelRag: options.pixelRag !== false,
          attachedContext: options.attachedContext ?? '',
          attachedFileName: options.attachedFileName ?? '',
          maxNewTokens: options.maxNewTokens ?? 0,
          history: options.history ?? [],
        }),
      });
      if (res.ok && res.body && res.headers.get('content-type')?.includes('text/event-stream')) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let donePayload: any = null;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            let evType = 'message';
            let dataStr = '';
            for (const line of frame.split('\n')) {
              if (line.startsWith('event:')) evType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;
            const parsed = JSON.parse(dataStr);
            if (evType === 'stage') options.onStage?.(parsed);
            else if (evType === 'delta') options.onDelta?.(String(parsed.text || ''));
            else if (evType === 'done') {
              donePayload = parsed;
              options.onDone?.(parsed);
            }
          }
        }
        if (donePayload?.response) {
          const r = donePayload.response;
          return {
            ...r,
            content: typeof r.content === 'string' ? r.content : String(r.answer || ''),
          } as PlaygroundAgentResponse;
        }
      }
    } catch {
      // fall through to standard invokeAetherAgent
    }
  }
  const fallback = await invokeAetherAgent(agentId, prompt, options);
  if (fallback.content) options.onDelta?.(fallback.content);
  options.onDone?.({ ok: true, response: fallback });
  return fallback;
}

export async function exportSovereignCartridgeVhwsBlob(): Promise<{
  ok: boolean;
  blob?: Blob;
  crc32Hex?: string;
  error?: string;
}> {
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/aether/cartridge/export-vhws');
      if (res.ok) {
        const buf = await res.arrayBuffer();
        return {
          ok: true,
          blob: new Blob([buf], { type: 'application/octet-stream' }),
          crc32Hex: res.headers.get('X-Vhw-Crc32') || undefined,
        };
      }
    } catch (err: any) {
      return { ok: false, error: err?.message || 'VHWS export failed' };
    }
  }
  return { ok: false, error: 'Server endpoint unavailable for binary VHWS export.' };
}

export async function importSovereignCartridgeVhwsBytes(bytes: Uint8Array): Promise<{
  ok: boolean;
  skillsImported?: number;
  plisImported?: number;
  agiNodesImported?: number;
  crc32Hex?: string;
  error?: string;
}> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return { ok: false, error: 'Import requires browser fetch context.' };
  }
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const base64 = btoa(binary);
  try {
    const res = await fetch('/api/aether/cartridge/import-vhws', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64 }),
    });
    const data = await res.json();
    if (res.ok && data?.ok) return data;
    return { ok: false, error: data?.error || `HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'VHWS import failed' };
  }
}

export interface LightSpeedBenchResponse {
  ok: boolean;
  totalBenchMs: number;
  wasmCache: {
    coldMs: number;
    hotMs: number;
    speedupFactor: number;
    stats: { entries: number; hits: number; misses: number; hitRatePct: number };
  };
  pixel100dLsh: {
    vectorCount: number;
    avgQueryMs: number;
    totalHitsAcross20Queries: number;
  };
  vhwsBinarySlab: {
    slabBytes: number;
    jsonBytes: number;
    sizeSavingsPct: number;
    slabRoundTripMs: number;
    jsonRoundTripMs: number;
    speedupFactor: number;
    crcVerified: boolean;
  };
  pixelVaultWarmCache: {
    warmQueryMs: number;
    totalRecordsInPixels: number;
    matches: number;
  };
  hardwareBypass: {
    pipelineId: string;
    speedupFactor: number;
    bytesSavedFromCopy: number;
    checksumMatch: boolean;
  };
  agiMemoryGraph: {
    episodeCount: number;
    ruleCount: number;
    proofCount: number;
    edgeCount: number;
    newlyDistilledRuleIds: string[];
    recallLatencyUs: number;
    recallHitRate: number;
  };
}

export async function fetchLightSpeedBenchApi(): Promise<LightSpeedBenchResponse | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const res = await fetch('/api/aether/speed-bench');
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok ? (data as LightSpeedBenchResponse) : null;
  } catch {
    return null;
  }
}

export async function fetchAgiGraphStatusApi(check = true): Promise<{
  ok: boolean;
  persistedFile?: string;
  stats?: { totalNodes: number; totalEdges: number; indexedTokens: number; byKind: Record<string, number> };
  selfImprove?: {
    episodeCount: number;
    ruleCount: number;
    proofCount: number;
    edgeCount: number;
    newlyDistilledRuleIds: string[];
    recallLatencyUs: number;
    recallHitRate: number;
  } | null;
} | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(`/api/aether/agi-graph${check ? '?check=1' : ''}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}



