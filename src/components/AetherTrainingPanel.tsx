import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  ExternalLink,
  FileSearch,
  Globe,
  Image as ImageIcon,
  Layers,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  AETHER_AGENTS,
  ARCHITECTURE_PRESETS,
  adaptAsiSkill,
  compile10TPlyManifoldApi,
  deleteAsiSkill,
  exportSovereignCartridgeApi,
  exportSovereignCartridgeVhwsBlob,
  fetch10TManifoldStatusApi,
  fetchAgiGraphStatusApi,
  fetchAsiSkills,
  fetchInternetPixelStatusApi,
  fetchLightSpeedBenchApi,
  harvestInternetToPixelsApi,
  importSovereignCartridgeApi,
  importSovereignCartridgeVhwsBytes,
  parseCartridgeFromPngFile,
  probeAetherArchitectureApi,
  queryInternetPixelsApi,
  renderCartridgeToPngBlob,
  verifyPrePixelPlyApi,
  type AetherArchitecturePresetId,
  type AetherDomain,
  type AgentTrainingSummary,
  type ArchitectureForwardTrace,
  type AsiSkillRecord,
  type HarvestedInternetRecord,
  type InternetEngineTelemetry,
  type InternetModalityId,
  type InternetModalityOption,
  type InternetPixelBundleStatus,
  type LightSpeedBenchResponse,
  type PlaygroundAgentId,
  type Ply10TEliminationCompileResult,
  type Ply10TManifoldSummary,
  type PlyEliminationTrace,
  type PrePixelDatasetInfo,
  type PrePixelPlyVerifyReport,
  type TrainBeforePixelResult,
} from '../engine/deepseekPlaygroundOrchestrator';

export interface CustomTrainingSampleInput {
  id: string;
  input: string;
  target: string;
}

interface AetherTrainingPanelProps {
  isDark: boolean;
  selectedAgent: PlaygroundAgentId;
  onSelectAgent: (id: PlaygroundAgentId) => void;
  trainingAgents: AgentTrainingSummary[];
  trainedCount: number;
  totalAgents: number;
  isTraining: boolean;
  lastTrainNote: string;
  prePixelInfo: PrePixelDatasetInfo | null;
  lastPrePixelResult: TrainBeforePixelResult | null;
  onRefreshPrePixel: () => Promise<void>;
  onSyncPrePixelResult?: (result?: TrainBeforePixelResult | null) => Promise<void>;
  onTrainAgent: (params: {
    agentId: PlaygroundAgentId | 'all';
    architecturePreset: AetherArchitecturePresetId;
    epochs: number;
    customSamples: Array<{ input: string; target: string }>;
  }) => Promise<void>;
  onRunTrainBeforePixel: (params: {
    epochs: number;
    architecturePreset: AetherArchitecturePresetId;
    preserveAgentPresets: boolean;
    customSamples: Array<{ input: string; target: string }>;
    extraDatasetText?: string;
    extraDatasetName?: string;
  }) => Promise<void>;
  onResetTraining: (agentId: PlaygroundAgentId | 'all', preset?: AetherArchitecturePresetId) => Promise<void>;
  onProbeInChat?: (prompt: string, agentId?: PlaygroundAgentId) => void;
  onClose: () => void;
}

function formatBytesShort(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Crisp SVG Epoch Loss & PILS Prediction Residual Curve (with dedicated Zero-Training state) */
function TrainingCurveSvg({
  summary,
  isDark,
}: {
  summary: AgentTrainingSummary | undefined;
  isDark: boolean;
}) {
  const points = summary?.history ?? [];
  const W = 420;
  const H = 136;
  const padL = 32;
  const padR = 14;
  const padT = 14;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const { lossPath, pilsPath, maxLoss, minLoss, firstEp, lastEp } = useMemo(() => {
    if (points.length === 0) {
      return { lossPath: '', pilsPath: '', maxLoss: 2.5, minLoss: 0, firstEp: 0, lastEp: 0 };
    }
    const maxL = Math.max(0.5, ...points.map((p) => p.totalLoss));
    const minL = 0;
    const toX = (i: number) =>
      points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    const toYLoss = (v: number) => padT + plotH - ((v - minL) / (maxL - minL)) * plotH;
    const toYPils = (v: number) => padT + plotH - Math.min(1, Math.max(0, v)) * plotH;

    const lPath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toYLoss(p.totalLoss).toFixed(1)}`)
      .join(' ');
    const pPath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toYPils(p.pilsResidual).toFixed(1)}`)
      .join(' ');
    return {
      lossPath: lPath,
      pilsPath: pPath,
      maxLoss: maxL,
      minLoss: minL,
      firstEp: points[0].epoch,
      lastEp: points[points.length - 1].epoch,
    };
  }, [points, plotH, plotW]);

  if (summary?.trainingMode === 'training-free' && summary.trained) {
    return (
      <div
        className={`h-[144px] rounded-xl border flex flex-col items-center justify-center text-center px-4 text-xs ${
          isDark
            ? 'border-cyan-500/30 bg-[#151A22] text-cyan-100'
            : 'border-cyan-200 bg-cyan-50/70 text-slate-800'
        }`}
      >
        <div className="flex items-center gap-1.5 font-semibold text-cyan-400">
          <Zap className="w-3.5 h-3.5" />
          <span>Zero-Training Powerhouse Active (0 Gradient Epochs)</span>
        </div>
        <div className={`text-[11px] mt-1.5 max-w-md leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          Runs analytically at 100% power immediately via O(1) PLIS Instant Mapping, Modern Continuous Hopfield one-shot energy recall ({summary.plisSlotCount} indexed slots), and deterministic L3 solvers — zero backpropagation or weight drift.
        </div>
      </div>
    );
  }

  if (points.length === 0) {
    return (
      <div
        className={`h-[144px] rounded-xl border flex flex-col items-center justify-center text-center px-4 text-xs ${
          isDark
            ? 'border-[#303440] bg-[#181A20] text-slate-400'
            : 'border-slate-200 bg-slate-50 text-slate-500'
        }`}
      >
        <div className="font-medium">Untrained Trainable Baseline</div>
        <div className="text-[11px] mt-1 opacity-80">
          Train on pre-pixel TB/GB datasets before pixel/PLY conversion to minimize JEPA latent loss and shrink PILS boundary residual.
        </div>
      </div>
    );
  }

  const gridColor = isDark ? '#2B2F3A' : '#E2E8F0';
  const axisText = isDark ? '#94A3B8' : '#64748B';

  return (
    <div
      className={`rounded-xl border p-2.5 ${
        isDark ? 'border-[#303440] bg-[#181A20]' : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono mb-1 px-1">
        <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
          Pre-Pixel Epoch Trajectory ({firstEp} → {lastEp})
        </span>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-[#4D6BFE]">
            <span className="w-2.5 h-0.5 bg-[#4D6BFE] inline-block" />
            JEPA+Jev Loss
          </span>
          <span className="flex items-center gap-1.5 text-cyan-400">
            <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" />
            PILS Residual Δ
          </span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[126px]" role="img" aria-label="Training loss and PILS residual chart">
        {[0, 0.5, 1].map((frac) => {
          const y = padT + plotH * frac;
          const label = (maxLoss * (1 - frac) + minLoss * frac).toFixed(1);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={gridColor} strokeDasharray="3 3" strokeWidth="1" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="9" fill={axisText} fontFamily="monospace">
                {label}
              </text>
            </g>
          );
        })}
        <path d={lossPath} fill="none" stroke="#4D6BFE" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pilsPath} fill="none" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <text x={padL} y={H - 5} fontSize="9" fill={axisText} fontFamily="monospace">
          Ep {firstEp}
        </text>
        <text x={W - padR} y={H - 5} textAnchor="end" fontSize="9" fill={axisText} fontFamily="monospace">
          Ep {lastEp}
        </text>
      </svg>
    </div>
  );
}

export const AetherTrainingPanel: React.FC<AetherTrainingPanelProps> = ({
  isDark,
  selectedAgent,
  onSelectAgent,
  trainingAgents,
  trainedCount,
  totalAgents,
  isTraining,
  lastTrainNote,
  prePixelInfo,
  lastPrePixelResult,
  onRefreshPrePixel,
  onSyncPrePixelResult,
  onTrainAgent,
  onRunTrainBeforePixel,
  onResetTraining,
  onProbeInChat,
  onClose,
}) => {
  const activeSummary = useMemo(
    () => trainingAgents.find((a) => a.agentId === selectedAgent) ?? trainingAgents[0],
    [trainingAgents, selectedAgent]
  );

  const [selectedPreset, setSelectedPreset] = useState<AetherArchitecturePresetId>(
    activeSummary?.architecturePreset ?? 'plis-pils-ncm-rea'
  );
  const [epochs, setEpochs] = useState<number>(24);
  const [preserveAgentPresets, setPreserveAgentPresets] = useState<boolean>(true);
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [customTarget, setCustomTarget] = useState<string>('');
  const [customSamples, setCustomSamples] = useState<CustomTrainingSampleInput[]>([]);
  const [uploadedDataset, setUploadedDataset] = useState<{ name: string; text: string; bytes: number } | null>(null);
  const datasetFileRef = useRef<HTMLInputElement | null>(null);

  const [plyInspectOpen, setPlyInspectOpen] = useState<boolean>(false);
  const [plyInspectLoading, setPlyInspectLoading] = useState<boolean>(false);
  const [plyReport, setPlyReport] = useState<PrePixelPlyVerifyReport | null>(null);

  const [probePrompt, setProbePrompt] = useState<string>(
    'How do PLIS instant mapping, PILS inside-out JEPA prediction, NCM cellular states, and REA 3-tier routing work together?'
  );
  const [isProbing, setIsProbing] = useState<boolean>(false);
  const [probeTraces, setProbeTraces] = useState<ArchitectureForwardTrace[]>([]);
  const [probeError, setProbeError] = useState<string>('');

  const [manifold10TSummary, setManifold10TSummary] = useState<Ply10TManifoldSummary | null>(null);
  const [manifold10TPlyUrl, setManifold10TPlyUrl] = useState<string | undefined>(undefined);
  const [manifold10TCompileResult, setManifold10TCompileResult] =
    useState<Ply10TEliminationCompileResult | null>(null);
  const [isCompiling10T, setIsCompiling10T] = useState<boolean>(false);
  const [compile10TError, setCompile10TError] = useState<string>('');

  const [internetQuery, setInternetQuery] = useState<string>('sparse mixture of experts quantization neural reasoning');
  const [selectedModalities, setSelectedModalities] = useState<InternetModalityId[]>([
    'web-search',
    'encyclopedia',
    'science-papers',
    'code-repos',
    'ai-models',
    'books-knowledge',
  ]);
  const [customUrlsInput, setCustomUrlsInput] = useState<string>('');
  const [modalityOptions, setModalityOptions] = useState<InternetModalityOption[]>([]);
  const [internetStatus, setInternetStatus] = useState<InternetPixelBundleStatus | null>(null);
  const [internetTelemetry, setInternetTelemetry] = useState<InternetEngineTelemetry[]>([]);
  const [isHarvestingWeb, setIsHarvestingWeb] = useState<boolean>(false);
  const [internetHarvestError, setInternetHarvestError] = useState<string>('');
  const [internetImgRev, setInternetImgRev] = useState<number>(1);
  const [pixelImgFailed, setPixelImgFailed] = useState<boolean>(false);
  const [pixelLookupQuery, setPixelLookupQuery] = useState<string>('');
  const [pixelMatches, setPixelMatches] = useState<HarvestedInternetRecord[]>([]);
  const [pixelLookupMeta, setPixelLookupMeta] = useState<string>('');
  const [isQueryingPixels, setIsQueryingPixels] = useState<boolean>(false);

  const [asiSkills, setAsiSkills] = useState<AsiSkillRecord[]>([]);
  const [newSkillName, setNewSkillName] = useState<string>('');
  const [newSkillDomain, setNewSkillDomain] = useState<AetherDomain>('general-reasoning');
  const [newSkillTriggers, setNewSkillTriggers] = useState<string>('');
  const [newSkillProc, setNewSkillProc] = useState<string>('');
  const [newSkillWasm, setNewSkillWasm] = useState<string>('');
  const [isAdaptingSkill, setIsAdaptingSkill] = useState<boolean>(false);
  const [skillStatusMsg, setSkillStatusMsg] = useState<string>('');
  const [speedBench, setSpeedBench] = useState<LightSpeedBenchResponse | null>(null);
  const [isRunningSpeedBench, setIsRunningSpeedBench] = useState<boolean>(false);
  const [agiGraphState, setAgiGraphState] = useState<{
    persistedFile?: string;
    totalNodes: number;
    totalEdges: number;
    indexedTokens: number;
    episodes: number;
    rules: number;
    proofs: number;
    recallLatencyUs?: number;
    recallHitRate?: number;
    newlyDistilled?: number;
  } | null>(null);

  useEffect(() => {
    if (activeSummary?.architecturePreset) {
      setSelectedPreset(activeSummary.architecturePreset);
    }
  }, [activeSummary?.agentId, activeSummary?.architecturePreset]);

  useEffect(() => {
    let active = true;
    void fetch10TManifoldStatusApi().then((status) => {
      if (!active || !status?.ok) return;
      setManifold10TSummary(status.summary);
      if (status.plyUrl) setManifold10TPlyUrl(status.plyUrl);
    });
    void fetchInternetPixelStatusApi().then((res) => {
      if (!active || !res.ok) return;
      setModalityOptions(res.modalityOptions);
      setInternetStatus(res.status);
      if (res.status?.sampleRecords?.length) {
        setPixelMatches(res.status.sampleRecords.slice(0, 8));
      }
    });
    void fetchAsiSkills().then((res) => {
      if (active && res?.ok && Array.isArray(res.skills)) {
        setAsiSkills(res.skills);
      }
    });
    void fetchAgiGraphStatusApi(false).then((res) => {
      if (active && res?.stats) {
        setAgiGraphState({
          persistedFile: res.persistedFile,
          totalNodes: res.stats.totalNodes,
          totalEdges: res.stats.totalEdges,
          indexedTokens: res.stats.indexedTokens,
          episodes: res.stats.byKind?.episode ?? 0,
          rules: res.stats.byKind?.rule ?? 0,
          proofs: res.stats.byKind?.proof ?? 0,
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (lastPrePixelResult?.manifold10T?.summary) {
      setManifold10TSummary(lastPrePixelResult.manifold10T.summary);
      setManifold10TPlyUrl(lastPrePixelResult.manifold10T.plyUrl);
    }
  }, [lastPrePixelResult]);

  const zeroTrainPresets = useMemo(
    () => ARCHITECTURE_PRESETS.filter((p) => p.trainingMode === 'training-free'),
    []
  );
  const trainablePresets = useMemo(
    () => ARCHITECTURE_PRESETS.filter((p) => p.trainingMode === 'trainable'),
    []
  );

  const presetMeta = useMemo(
    () => ARCHITECTURE_PRESETS.find((p) => p.id === selectedPreset) ?? ARCHITECTURE_PRESETS[0],
    [selectedPreset]
  );
  const isZeroTrainPreset = presetMeta.trainingMode === 'training-free';

  const zeroTrainReadyCount = useMemo(
    () => trainingAgents.filter((a) => a.trainingMode === 'training-free' && a.trained).length,
    [trainingAgents]
  );
  const trainableReadyCount = useMemo(
    () => trainingAgents.filter((a) => a.trainingMode === 'trainable' && a.trained).length,
    [trainingAgents]
  );

  // Pull existing encoded PLY info either from the latest run or from persisted provenance
  const existingPlyUrl =
    lastPrePixelResult?.pixelEncoding?.plyUrl ??
    trainingAgents.find((a) => a.prePixelProvenance?.pixelPlyUrl)?.prePixelProvenance?.pixelPlyUrl;
  const existingPlyBytes =
    lastPrePixelResult?.pixelEncoding?.plyBytes ??
    trainingAgents.find((a) => a.prePixelProvenance?.pixelPlyBytes)?.prePixelProvenance?.pixelPlyBytes;
  const existingZeroLoss =
    lastPrePixelResult?.pixelEncoding?.zeroLossVerified ??
    trainingAgents.find((a) => a.prePixelProvenance?.pixelZeroLossVerified)?.prePixelProvenance?.pixelZeroLossVerified;

  const collectCustomSamples = () => {
    const pendingList = customSamples.map(({ input, target: t }) => ({ input, target: t }));
    if (customPrompt.trim().length >= 2 && customTarget.trim().length >= 2) {
      pendingList.push({ input: customPrompt.trim(), target: customTarget.trim() });
      setCustomSamples((prev) => [
        ...prev.slice(-499),
        { id: `cs-${Date.now()}`, input: customPrompt.trim(), target: customTarget.trim() },
      ]);
      setCustomPrompt('');
      setCustomTarget('');
    }
    return pendingList;
  };

  const handleAddSample = () => {
    const inp = customPrompt.trim();
    const tgt = customTarget.trim();
    if (inp.length < 2 || tgt.length < 2) return;
    setCustomSamples((prev) => [
      ...prev.slice(-499),
      { id: `cs-${Date.now()}`, input: inp, target: tgt },
    ]);
    setCustomPrompt('');
    setCustomTarget('');
  };

  const handleAdaptSkillInLab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newSkillName.trim().length < 2 || newSkillProc.trim().length < 4) return;
    setIsAdaptingSkill(true);
    setSkillStatusMsg('');
    try {
      const res = await adaptAsiSkill({
        name: newSkillName.trim(),
        domain: newSkillDomain,
        triggers: newSkillTriggers.trim(),
        procedure: newSkillProc.trim(),
        wasmKernelSource: newSkillWasm.trim() || undefined,
      });
      if (!res.ok) {
        setSkillStatusMsg(res.error || 'Adaptation failed');
        return;
      }
      if (Array.isArray(res.skills)) setAsiSkills(res.skills);
      setSkillStatusMsg(
        `Adapted '${res.skill?.name}' across all agents immediately (${
          res.skill?.wasmVerified ? `WASM OK: ${res.skill.wasmSampleOutput || 'compiled'}` : '100D PLIS indexed'
        }).`
      );
      setNewSkillName('');
      setNewSkillTriggers('');
      setNewSkillProc('');
      setNewSkillWasm('');
      await onRefreshPrePixel();
    } finally {
      setIsAdaptingSkill(false);
    }
  };

  const handleDeleteCustomSkill = async (id: string) => {
    const res = await deleteAsiSkill(id);
    if (res.ok && Array.isArray(res.skills)) {
      setAsiSkills(res.skills);
    }
  };

  const handleExportCartridgeJson = async () => {
    setSkillStatusMsg('Packaging Sovereign Cartridge (.json)…');
    const res = await exportSovereignCartridgeApi();
    if (!res.ok || !res.cartridge) {
      setSkillStatusMsg(res.error || 'Cartridge export failed');
      return;
    }
    const blob = new Blob([JSON.stringify(res.cartridge, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vhw-sovereign-cartridge.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSkillStatusMsg(
      `Exported Cartridge JSON (${res.cartridge.stats.skillsCount} skills, ${res.cartridge.stats.plisMemoriesCount} PLIS, CRC ${res.cartridge.crc32Hex}).`
    );
  };

  const handleExportCartridgePng = async () => {
    setSkillStatusMsg('Encoding Sovereign Cartridge into lossless VHW1 PNG…');
    const res = await exportSovereignCartridgeApi();
    if (!res.ok || !res.cartridge) {
      setSkillStatusMsg(res.error || 'Cartridge export failed');
      return;
    }
    const blob = await renderCartridgeToPngBlob(res.cartridge);
    if (!blob) {
      setSkillStatusMsg('Canvas PNG encoding unavailable in this environment.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vhw-sovereign-cartridge.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSkillStatusMsg(
      `Exported VHW1 PNG Cartridge (${(blob.size / 1024).toFixed(1)} KB, CRC ${res.cartridge.crc32Hex}).`
    );
  };

  const handleExportCartridgeVhws = async () => {
    setSkillStatusMsg('Encoding Sovereign Brain into binary .vhws slab…');
    const res = await exportSovereignCartridgeVhwsBlob();
    if (!res.ok || !res.blob) {
      setSkillStatusMsg(res.error || 'VHWS binary export failed');
      return;
    }
    const url = URL.createObjectURL(res.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vhw-sovereign-cartridge.vhws';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSkillStatusMsg(
      `Exported Binary VHWS Cartridge (${(res.blob.size / 1024).toFixed(1)} KB${res.crc32Hex ? `, CRC ${res.crc32Hex}` : ''}).`
    );
  };

  const handleRunSpeedBench = async () => {
    setIsRunningSpeedBench(true);
    try {
      const bench = await fetchLightSpeedBenchApi();
      if (bench) {
        setSpeedBench(bench);
        setSkillStatusMsg(
          `Speed Bench complete in ${bench.totalBenchMs} ms — WASM ${bench.wasmCache.speedupFactor}x, VHWS ${bench.vhwsBinarySlab.speedupFactor}x, Bypass ${bench.hardwareBypass.speedupFactor}x.`
        );
      } else {
        setSkillStatusMsg('Speed benchmark endpoint unavailable.');
      }
    } finally {
      setIsRunningSpeedBench(false);
    }
  };

  const handleCheckAgiGraph = async () => {
    const res = await fetchAgiGraphStatusApi(true);
    if (res?.stats) {
      setAgiGraphState({
        persistedFile: res.persistedFile,
        totalNodes: res.stats.totalNodes,
        totalEdges: res.stats.totalEdges,
        indexedTokens: res.stats.indexedTokens,
        episodes: res.stats.byKind?.episode ?? 0,
        rules: res.stats.byKind?.rule ?? 0,
        proofs: res.stats.byKind?.proof ?? 0,
        recallLatencyUs: res.selfImprove?.recallLatencyUs,
        recallHitRate: res.selfImprove?.recallHitRate,
        newlyDistilled: res.selfImprove?.newlyDistilledRuleIds?.length ?? 0,
      });
      setSkillStatusMsg(
        `AGI Graph verified (${res.stats.totalNodes} nodes, ${res.selfImprove?.recallLatencyUs ?? 0} µs recall, ${res.selfImprove?.newlyDistilledRuleIds?.length ?? 0} newly distilled rule(s)).`
      );
    }
  };

  const handleImportCartridgeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSkillStatusMsg(`Importing ${file.name}…`);
    if (file.name.toLowerCase().endsWith('.vhws')) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const imp = await importSovereignCartridgeVhwsBytes(bytes);
      if (!imp.ok) {
        setSkillStatusMsg(imp.error || 'VHWS cartridge import failed');
        return;
      }
      const listRes = await fetchAsiSkills();
      if (listRes.ok) setAsiSkills(listRes.skills);
      await onRefreshPrePixel();
      await handleCheckAgiGraph();
      setSkillStatusMsg(
        `Imported VHWS Cartridge: ${imp.skillsImported ?? 0} skill(s), ${imp.plisImported ?? 0} PLIS, ${imp.agiNodesImported ?? 0} AGI nodes.`
      );
      return;
    }
    let rawCart: unknown = null;
    if (file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')) {
      const dec = await parseCartridgeFromPngFile(file);
      if (!dec.ok || !dec.cartridge) {
        setSkillStatusMsg(dec.error || 'Failed to decode VHW1 PNG cartridge');
        return;
      }
      rawCart = dec.cartridge;
    } else {
      try {
        rawCart = JSON.parse(await file.text());
      } catch {
        setSkillStatusMsg('Invalid cartridge JSON file.');
        return;
      }
    }
    const imp = await importSovereignCartridgeApi(rawCart);
    if (!imp.ok) {
      setSkillStatusMsg(imp.error || 'Cartridge import failed');
      return;
    }
    const listRes = await fetchAsiSkills();
    if (listRes.ok) setAsiSkills(listRes.skills);
    await onRefreshPrePixel();
    setSkillStatusMsg(
      `Imported Cartridge: ${imp.skillsImported ?? 0} custom skill(s), ${imp.plisImported ?? 0} PLIS memories.`
    );
  };

  const handleUploadDatasetFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result.slice(0, 2_000_000) : '';
      setUploadedDataset({ name: file.name, text, bytes: file.size });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTrain = async (target: PlaygroundAgentId | 'all', presetOverride?: AetherArchitecturePresetId) => {
    const pendingList = collectCustomSamples();
    await onTrainAgent({
      agentId: target,
      architecturePreset: presetOverride ?? selectedPreset,
      epochs,
      customSamples: pendingList,
    });
  };

  const handleRunPipeline = async () => {
    const pendingList = collectCustomSamples();
    await onRunTrainBeforePixel({
      epochs,
      architecturePreset: selectedPreset,
      preserveAgentPresets,
      customSamples: pendingList,
      extraDatasetText: uploadedDataset?.text,
      extraDatasetName: uploadedDataset?.name,
    });
    if (plyInspectOpen) {
      const report = await verifyPrePixelPlyApi();
      if (report) setPlyReport(report);
    }
  };

  const handleToggleInspectPly = async () => {
    if (plyInspectOpen) {
      setPlyInspectOpen(false);
      return;
    }
    setPlyInspectOpen(true);
    setPlyInspectLoading(true);
    try {
      const report = await verifyPrePixelPlyApi();
      setPlyReport(report);
    } finally {
      setPlyInspectLoading(false);
    }
  };

  const handleCompile10TManifold = async () => {
    if (isCompiling10T) return;
    setIsCompiling10T(true);
    setCompile10TError('');
    try {
      const pendingCustom = collectCustomSamples();
      const res = await compile10TPlyManifoldApi({
        customSamples: pendingCustom,
      });
      if (res.ok && res.compile && res.summary) {
        setManifold10TSummary(res.summary);
        setManifold10TCompileResult(res.compile);
        if (res.compile.plyUrl) setManifold10TPlyUrl(res.compile.plyUrl);
      } else {
        setCompile10TError(res.error || '10T PLY elimination compile failed.');
      }
    } finally {
      setIsCompiling10T(false);
    }
  };

  const handleRunProbe = async (target: PlaygroundAgentId | 'all', overrideText?: string) => {
    const query = (overrideText ?? probePrompt).trim();
    if (!query || isProbing) return;
    if (overrideText) setProbePrompt(overrideText);
    setIsProbing(true);
    setProbeError('');
    try {
      const res = await probeAetherArchitectureApi(query, target);
      if (res.ok) {
        setProbeTraces(res.traces);
      } else {
        setProbeError(res.error || 'Architecture probe failed.');
      }
    } finally {
      setIsProbing(false);
    }
  };

  const toggleModality = (modId: InternetModalityId) => {
    setSelectedModalities((prev) =>
      prev.includes(modId)
        ? prev.length > 1
          ? prev.filter((x) => x !== modId)
          : prev
        : [...prev, modId]
    );
  };

  const handleHarvestInternetToPixels = async (autoTrainAll: boolean) => {
    if (isHarvestingWeb) return;
    setIsHarvestingWeb(true);
    setInternetHarvestError('');
    try {
      const customUrls = customUrlsInput
        .split(/[\n,\s]+/)
        .map((s) => s.trim())
        .filter((s) => s.startsWith('https://') || s.startsWith('http://'));
      const effectiveModalities: InternetModalityId[] =
        customUrls.length > 0 && !selectedModalities.includes('custom-urls')
          ? [...selectedModalities, 'custom-urls']
          : selectedModalities;

      const res = await harvestInternetToPixelsApi({
        query: internetQuery.trim() || 'sparse mixture of experts quantization neural reasoning',
        modalities: effectiveModalities,
        customUrls,
        appendToExisting: true,
        autoTrainAll,
        epochs,
      });

      if (!res.ok) {
        setInternetHarvestError(res.error || 'Internet harvest failed.');
        return;
      }

      setInternetTelemetry(res.engineTelemetry ?? []);
      if (res.status) {
        setInternetStatus(res.status);
        setPixelImgFailed(false);
        setInternetImgRev((r) => r + 1);
        setPixelMatches(res.status.sampleRecords?.slice(0, 8) ?? []);
      }
      if (onSyncPrePixelResult) {
        await onSyncPrePixelResult(res.trainReport);
      } else {
        await onRefreshPrePixel();
      }
    } finally {
      setIsHarvestingWeb(false);
    }
  };

  const handleQueryPixels = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? pixelLookupQuery).trim();
    setIsQueryingPixels(true);
    try {
      const res = await queryInternetPixelsApi(q);
      if (res.ok) {
        setPixelMatches(res.matches);
        setPixelLookupMeta(
          `Decoded ${res.totalRecordsInPixels} records from ${res.sourceCarrier} in ${res.decodeMs} ms · ${res.matches.length} shown`
        );
      }
    } finally {
      setIsQueryingPixels(false);
    }
  };

  const probeEliminationTrace: PlyEliminationTrace | undefined = useMemo(
    () => probeTraces.find((t) => Boolean(t.plyElimination10T))?.plyElimination10T,
    [probeTraces]
  );

  const borderCol = isDark ? 'border-[#2E323D]' : 'border-slate-200';
  const cardBg = isDark ? 'bg-[#1B1D23] border-[#303440]' : 'bg-white border-slate-200';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-600';
  const inputCls = isDark
    ? 'bg-[#17191F] border-[#353946] text-white placeholder:text-slate-500'
    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400';

  return (
    <div
      className={`flex-1 min-h-0 overflow-y-auto ${
        isDark ? 'bg-[#191B20] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      }`}
    >
      <div className="max-w-[1080px] mx-auto px-4 sm:px-6 py-4 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Cpu className="w-4 h-4 text-[#4D6BFE] shrink-0" />
            <h2 className="text-sm font-semibold tracking-tight">
              Aether Dual-Mode Architecture &amp; Pre-Pixel Training Lab
            </h2>
            <span className={`text-xs font-mono tabular-nums ${subtleText}`}>
              {trainedCount}/{totalAgents} ready · {zeroTrainReadyCount} Zero-Train (0 ep) · {trainableReadyCount} Pre-Pixel Trainable
            </span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="/assets/aistudio/NN_Architectures_Live_Process.html"
              target="_blank"
              rel="noreferrer"
              className={`text-xs flex items-center gap-1 transition-colors ${
                isDark ? 'text-cyan-300 hover:text-cyan-200' : 'text-indigo-700 hover:text-indigo-900'
              }`}
            >
              <span>108-Architecture Atlas</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close training panel"
              className={`p-1 rounded-lg transition-colors ${
                isDark ? 'text-slate-400 hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-200'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* STAGE 1 -> 2 -> 3: Pre-Pixel Dataset Harvester & Train-Before-Pixel -> Lossless PLY Pipeline */}
        <div className={`rounded-xl border p-4 space-y-3 ${cardBg}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Database className="w-4 h-4 text-cyan-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-semibold">
                  Pre-Pixel Dataset Harvester → Train Trainable Stacks → Lossless Pixel / 3D PLY Encoding
                </h3>
              </div>
              <p className={`text-xs leading-relaxed ${subtleText}`}>
                Zero-training powerhouses (<strong className={isDark ? 'text-cyan-300' : 'text-indigo-700'}>#75 PLIS, #80 HLIR+#98 CIG+#104 MALS, #83 EDLF+Hopfield</strong>) activate instantly in 0 epochs. Trainable stacks (<strong className={isDark ? 'text-white' : 'text-slate-900'}>PILS, JEPA, NCM, DeltaNet, PSS, PTWM</strong>) train directly on the raw pre-pixel TB/GB frontier datasets <em>before</em> packing into lossless RGB24 Pixel / 3D PLY / VPX carriers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onRefreshPrePixel()}
              disabled={isTraining}
              className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors shrink-0 disabled:opacity-40 ${
                isDark
                  ? 'border-[#353946] text-slate-300 hover:bg-white/5'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Rescan Vault
            </button>
          </div>

          {/* Harvested Pre-Pixel Sources Grid */}
          {prePixelInfo && (
            <div className="space-y-2">
              <div className={`flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums ${subtleText}`}>
                <span>
                  Harvested: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{prePixelInfo.representedScaleLabel}</strong>
                </span>
                <span>
                  {prePixelInfo.sampleCount} pre-pixel samples · {prePixelInfo.totalDecodedFiles} decoded files ({formatBytesShort(prePixelInfo.rawBytesHarvested)}) · SHA-256 {prePixelInfo.datasetSha256.slice(0, 12)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {prePixelInfo.sources.map((src) => (
                  <div
                    key={src.sourceName}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 ${
                      isDark ? 'border-[#2C303B] bg-[#16181E]' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{src.sourceName}</div>
                      <div className={`font-mono text-[10px] truncate ${subtleText}`}>
                        {src.representedScaleLabel} · {src.filesDecoded} files
                      </div>
                    </div>
                    <span className="font-mono text-[10.5px] tabular-nums text-cyan-400 shrink-0">
                      +{src.samplesExtracted}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pipeline Action Row: Upload Extra Pre-Pixel Dataset + Run Full Pipeline */}
          <div className={`pt-2.5 border-t flex flex-wrap items-center justify-between gap-3 ${borderCol}`}>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={datasetFileRef}
                type="file"
                accept=".jsonl,.json,.csv,.txt,.md"
                onChange={handleUploadDatasetFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={isTraining}
                onClick={() => datasetFileRef.current?.click()}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                  isDark
                    ? 'border-[#3A3E4C] text-slate-200 hover:bg-white/5'
                    : 'border-slate-300 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                <span>{uploadedDataset ? uploadedDataset.name : 'Attach Pre-Pixel Dataset (.jsonl/.csv/.txt)'}</span>
              </button>
              {uploadedDataset && (
                <button
                  type="button"
                  onClick={() => setUploadedDataset(null)}
                  className="text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1"
                  title="Remove attached pre-pixel dataset"
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="font-mono text-[11px]">{formatBytesShort(uploadedDataset.bytes)}</span>
                </button>
              )}

              <label className={`flex items-center gap-1.5 text-xs cursor-pointer select-none ${subtleText}`}>
                <input
                  type="checkbox"
                  checked={preserveAgentPresets}
                  onChange={(e) => setPreserveAgentPresets(e.target.checked)}
                  className="rounded border-slate-500 accent-[#4D6BFE]"
                />
                <span>Keep optimal Zero-Train &amp; Trainable mix</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Pre-pixel training epochs"
                value={epochs}
                onChange={(e) => setEpochs(Number(e.target.value))}
                className={`text-xs font-mono rounded-lg border px-2 py-1.5 ${inputCls}`}
              >
                <option value={12}>12 epochs</option>
                <option value={24}>24 epochs</option>
                <option value={40}>40 epochs</option>
                <option value={100}>100 epochs</option>
                <option value={250}>250 epochs</option>
                <option value={500}>500 epochs</option>
              </select>

              <button
                type="button"
                disabled={isTraining}
                onClick={() => void handleRunPipeline()}
                className="px-3.5 py-1.5 rounded-lg bg-[#4D6BFE] hover:bg-[#3f5cf0] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{isTraining ? 'Harvesting, Training & Encoding PLY…' : 'Train on Pre-Pixel Data & Encode PLY'}</span>
              </button>
            </div>
          </div>

          {/* Lossless Pixel / 3D PLY / VPX Verification Proof Bar */}
          {(lastPrePixelResult?.pixelEncoding || existingPlyUrl) && (
            <div
              className={`rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums ${
                isDark
                  ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-semibold">
                  {existingZeroLoss ? '0 Bytes Lost (SHA-256 Round-Trip Verified)' : 'Encoded Pixel Carrier Ready'}
                </span>
                {lastPrePixelResult?.pixelEncoding ? (
                  <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                    · PLY {lastPrePixelResult.pixelEncoding.plyDims} ({lastPrePixelResult.pixelEncoding.plyVertices.toLocaleString()} vtx, {formatBytesShort(lastPrePixelResult.pixelEncoding.plyBytes)}) · {lastPrePixelResult.trainableAgentsTrained} trained + {lastPrePixelResult.zeroTrainingAgentsActivated} zero-train (0 ep) in {lastPrePixelResult.totalElapsedMs} ms
                  </span>
                ) : (
                  existingPlyBytes && (
                    <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                      · Trained Substrate PLY ({formatBytesShort(existingPlyBytes)})
                    </span>
                  )
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleToggleInspectPly()}
                  className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-sans font-medium whitespace-nowrap shrink-0 transition-colors ${
                    plyInspectOpen
                      ? isDark
                        ? 'border-cyan-400/60 bg-cyan-950/40 text-cyan-200'
                        : 'border-indigo-300 bg-indigo-50 text-indigo-800'
                      : isDark
                      ? 'border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/10'
                      : 'border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <FileSearch className="w-3.5 h-3.5" />
                  <span>{plyInspectOpen ? 'Hide Manifest' : 'Inspect PLY Manifest'}</span>
                </button>
                {existingPlyUrl && (
                  <a
                    href={existingPlyUrl}
                    download
                    className={`flex items-center gap-1 underline-offset-2 hover:underline whitespace-nowrap shrink-0 ${
                      isDark ? 'text-cyan-300' : 'text-indigo-700'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>.ply</span>
                  </a>
                )}
                {lastPrePixelResult?.pixelEncoding?.vpxUrl && (
                  <a
                    href={lastPrePixelResult.pixelEncoding.vpxUrl}
                    download
                    className={`flex items-center gap-1 underline-offset-2 hover:underline whitespace-nowrap shrink-0 ${
                      isDark ? 'text-cyan-300' : 'text-indigo-700'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>.vpx</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Decoded Lossless PLY Manifest Drawer */}
          {plyInspectOpen && (
            <div
              className={`rounded-lg border p-3 text-xs space-y-2 ${
                isDark ? 'border-[#2E3442] bg-[#14171D] text-slate-200' : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  Decoded 3D PLY Substrate &amp; Pre-Pixel Manifest
                </span>
                {plyReport?.exists && (
                  <span className="font-mono text-[11px] tabular-nums text-cyan-400">
                    {plyReport.plyFileName} · {formatBytesShort(plyReport.plyBytes ?? 0)} · SHA-256 {plyReport.plySha256}
                  </span>
                )}
              </div>

              {plyInspectLoading ? (
                <div className={`text-[11px] font-mono ${subtleText}`}>Decoding PLY binary on host…</div>
              ) : !plyReport || !plyReport.exists ? (
                <div className={`text-[11px] ${subtleText}`}>
                  No encoded pre-pixel PLY substrate found on disk yet. Run Train on Pre-Pixel Data &amp; Encode PLY above.
                </div>
              ) : (
                <>
                  {plyReport.manifest && (
                    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums ${subtleText}`}>
                      <span>Scale: {plyReport.manifest.representedScaleLabel || 'Pre-Pixel Corpus'}</span>
                      <span>Samples: {plyReport.manifest.sampleCount ?? 0}</span>
                      <span>
                        Mix: {plyReport.manifest.trainableAgentsTrained ?? 0} trainable ({plyReport.manifest.epochsPerTrainableAgent ?? 0} ep) +{' '}
                        {plyReport.manifest.zeroTrainingAgentsActivated ?? 0} zero-train (0 ep)
                      </span>
                      {plyReport.manifest.datasetSha256 && (
                        <span>Dataset SHA-256: {String(plyReport.manifest.datasetSha256).slice(0, 12)}</span>
                      )}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                    {plyReport.decodedFiles.map((f) => (
                      <div
                        key={f.path}
                        className={`rounded border px-2 py-1 text-[11px] font-mono flex items-center justify-between gap-2 ${borderCol}`}
                      >
                        <span className="truncate">{f.path}</span>
                        <span className={`shrink-0 tabular-nums ${subtleText}`}>
                          {formatBytesShort(f.bytes)} · {f.sha256.slice(0, 8)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Multi-Modal Internet & Search-Engine Pixel Harvester */}
        <div className={`rounded-xl border p-4 space-y-3 ${cardBg}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Globe className="w-4 h-4 text-[#4D6BFE] shrink-0" />
                <h3 className="text-xs sm:text-sm font-semibold">
                  Internet &amp; Search-Engine Modalities → Lossless Pixel Vault (PNG · PLY · VPX)
                </h3>
              </div>
              <p className={`text-xs leading-relaxed ${subtleText}`}>
                Fetches live web search results, encyclopedic graphs, arXiv &amp; PubMed papers, GitHub &amp; StackOverflow code, HuggingFace models/datasets, OpenLibrary books, and public URLs—writing everything losslessly into viewable RGB PNG pixels &amp; 3D PLY carriers for instant agent access.
              </p>
            </div>
            {internetStatus?.exists && (
              <div className={`text-[11px] font-mono tabular-nums shrink-0 ${subtleText}`}>
                {internetStatus.recordCount} pixel records · {internetStatus.modalitiesPresent.length} modalities
              </div>
            )}
          </div>

          {/* Search Query + Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={internetQuery}
              onChange={(e) => setInternetQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleHarvestInternetToPixels(true);
                }
              }}
              placeholder="Search topic across engines (e.g. BitNet b1.58 MoE, quantum error correction, Rust sandboxes)…"
              className={`flex-1 min-w-0 text-xs rounded-lg border px-3 py-2 ${inputCls}`}
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isHarvestingWeb || isTraining}
                onClick={() => void handleHarvestInternetToPixels(false)}
                className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 ${
                  isDark
                    ? 'border-[#3A3E4C] text-slate-200 hover:bg-white/5'
                    : 'border-slate-300 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                <span>{isHarvestingWeb ? 'Fetching Web…' : 'Write to Pixels Only'}</span>
              </button>
              <button
                type="button"
                disabled={isHarvestingWeb || isTraining}
                onClick={() => void handleHarvestInternetToPixels(true)}
                className="px-3.5 py-2 rounded-lg bg-[#4D6BFE] hover:bg-[#3f5cf0] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{isHarvestingWeb ? 'Harvesting & Packing…' : 'Harvest Web → Pixels & Train All 10'}</span>
              </button>
            </div>
          </div>

          {/* Quick Search Topic Selectors */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className={subtleText}>Topics:</span>
            {[
              'sparse mixture of experts quantization',
              'post-quantum Ring-LWE cryptography',
              'autonomous coding agents AST sandbox',
              'plasma tokamak nuclear fusion energy',
            ].map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setInternetQuery(topic)}
                className={`px-2 py-1 rounded border text-[11px] font-mono transition-colors ${
                  internetQuery === topic
                    ? isDark
                      ? 'border-[#4D6BFE] bg-[#4D6BFE]/15 text-white'
                      : 'border-indigo-400 bg-indigo-50 text-indigo-800'
                    : isDark
                    ? 'border-[#2E323D] bg-[#16181E] text-slate-300 hover:border-cyan-500/50'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>

          {/* Modality Selector Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {(modalityOptions.length > 0
              ? modalityOptions
              : [
                  { id: 'web-search' as const, label: 'Web Search Engines', engines: 'DuckDuckGo · HackerNews', description: '' },
                  { id: 'encyclopedia' as const, label: 'Encyclopedia & Knowledge', engines: 'Wikipedia · Wikidata', description: '' },
                  { id: 'science-papers' as const, label: 'Science & Biomedical', engines: 'arXiv · PubMed', description: '' },
                  { id: 'code-repos' as const, label: 'Code Repos & Dev Q&A', engines: 'GitHub · StackOverflow', description: '' },
                  { id: 'ai-models' as const, label: 'Open AI Models & Data', engines: 'HuggingFace Hub', description: '' },
                  { id: 'books-knowledge' as const, label: 'Books & Reference', engines: 'OpenLibrary', description: '' },
                  { id: 'custom-urls' as const, label: 'Direct Public Web URLs', engines: 'HTTP/HTTPS Extractor', description: '' },
                ]
            ).map((opt) => {
              const active = selectedModalities.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleModality(opt.id)}
                  className={`text-left rounded-lg border px-2.5 py-2 transition-colors ${
                    active
                      ? isDark
                        ? 'border-[#4D6BFE]/70 bg-[#4D6BFE]/10 text-slate-100'
                        : 'border-indigo-400 bg-indigo-50/70 text-slate-900'
                      : isDark
                      ? 'border-[#2C303B] bg-[#16181E] text-slate-400 hover:border-slate-600'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-medium">
                    <span className="truncate">{opt.label}</span>
                    <span className={`text-[10px] font-mono shrink-0 ${active ? 'text-cyan-400' : subtleText}`}>
                      {active ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <div className={`text-[10.5px] font-mono truncate mt-0.5 ${subtleText}`}>
                    {opt.engines}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedModalities.includes('custom-urls') && (
            <div>
              <input
                type="text"
                value={customUrlsInput}
                onChange={(e) => setCustomUrlsInput(e.target.value)}
                placeholder="Public https:// URLs separated by spaces or commas (e.g. https://arxiv.org/abs/2402.17764)…"
                className={`w-full text-xs font-mono rounded-lg border px-3 py-1.5 ${inputCls}`}
              />
            </div>
          )}

          {internetHarvestError && (
            <div className="text-xs font-mono text-rose-400">{internetHarvestError}</div>
          )}

          {/* Live Engine Fetch Telemetry */}
          {internetTelemetry.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums">
              {internetTelemetry.map((t) => (
                <span key={t.engine} className={t.ok && t.count > 0 ? 'text-emerald-400' : subtleText}>
                  {t.engine}: {t.ok ? `${t.count} (${t.elapsedMs} ms)` : 'skipped'}
                </span>
              ))}
            </div>
          )}

          {/* Viewable Pixel Matrix PNG + O(1) Direct Explorer */}
          {internetStatus?.exists && (
            <div className={`rounded-lg border p-3 space-y-3 ${borderCol}`}>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                {/* Direct Viewable RGB Pixel Image */}
                <div
                  className={`w-20 h-20 rounded border overflow-hidden shrink-0 flex items-center justify-center ${
                    isDark ? 'border-[#303542] bg-[#111318]' : 'border-slate-300 bg-slate-100'
                  }`}
                >
                  {internetStatus.pngUrl && !pixelImgFailed ? (
                    <img
                      src={`${internetStatus.pngUrl}?v=${internetImgRev}`}
                      alt="Lossless RGB24 pixel matrix storing harvested internet modalities"
                      referrerPolicy="no-referrer"
                      onError={() => setPixelImgFailed(true)}
                      className="w-full h-full object-cover [image-rendering:pixelated]"
                    />
                  ) : (
                    <ImageIcon className={`w-6 h-6 ${subtleText}`} />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold">
                      {internetStatus.recordCount} Multi-Modal Web Records Written to Lossless Pixels
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-emerald-400">
                      {internetStatus.zeroLossVerified ? '0 Bytes Lost · PNG + PLY Verified' : 'Packed'}
                    </span>
                  </div>
                  <div className={`text-[11px] font-mono tabular-nums ${subtleText}`}>
                    PNG {internetStatus.pngDims || 'RGB24'} ({formatBytesShort(internetStatus.pngBytes)}) · PLY{' '}
                    {formatBytesShort(internetStatus.plyBytes)} · VPX {formatBytesShort(internetStatus.vpxBytes)}
                    {internetStatus.sha256 ? ` · SHA-256 ${internetStatus.sha256}` : ''}
                  </div>
                  <div className={`flex flex-wrap items-center gap-3 text-[11px] font-mono`}>
                    {internetStatus.pngUrl && (
                      <a
                        href={internetStatus.pngUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`flex items-center gap-1 hover:underline ${isDark ? 'text-cyan-300' : 'text-indigo-700'}`}
                      >
                        <ImageIcon className="w-3 h-3" />
                        <span>View / Download .png Pixels</span>
                      </a>
                    )}
                    {internetStatus.plyUrl && (
                      <a
                        href={internetStatus.plyUrl}
                        download
                        className={`flex items-center gap-1 hover:underline ${isDark ? 'text-cyan-300' : 'text-indigo-700'}`}
                      >
                        <Download className="w-3 h-3" />
                        <span>Download 3D .ply</span>
                      </a>
                    )}
                    {internetStatus.vpxUrl && (
                      <a
                        href={internetStatus.vpxUrl}
                        download
                        className={`flex items-center gap-1 hover:underline ${isDark ? 'text-cyan-300' : 'text-indigo-700'}`}
                      >
                        <Download className="w-3 h-3" />
                        <span>Download .vpx Reel</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Fast Pixel Access Search Bar */}
              <div className={`pt-2.5 border-t space-y-2 ${borderCol}`}>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={pixelLookupQuery}
                    onChange={(e) => setPixelLookupQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleQueryPixels();
                      }
                    }}
                    placeholder="Instant pixel lookup: search inside internet-modalities__pixel__vhw.png (e.g. arxiv, github, wikipedia, bitnet)…"
                    className={`flex-1 min-w-0 text-xs rounded-lg border px-2.5 py-1.5 ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={isQueryingPixels}
                    onClick={() => void handleQueryPixels()}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      isDark
                        ? 'border-[#3A3E4C] text-cyan-200 hover:bg-white/5'
                        : 'border-slate-300 text-indigo-700 hover:bg-slate-100'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{isQueryingPixels ? 'Decoding PNG…' : 'Read from Pixels'}</span>
                  </button>
                </div>

                {pixelLookupMeta && (
                  <div className={`text-[11px] font-mono tabular-nums ${subtleText}`}>{pixelLookupMeta}</div>
                )}

                {pixelMatches.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[210px] overflow-y-auto">
                    {pixelMatches.map((rec) => (
                      <div
                        key={rec.id}
                        className={`rounded-lg border px-2.5 py-2 text-xs space-y-1 ${borderCol}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <a
                            href={rec.url}
                            target="_blank"
                            rel="noreferrer"
                            className={`font-medium line-clamp-1 hover:underline ${isDark ? 'text-white' : 'text-slate-900'}`}
                          >
                            {rec.title}
                          </a>
                          {onProbeInChat && (
                            <button
                              type="button"
                              onClick={() => onProbeInChat(`[${rec.engine}] ${rec.title}`, selectedAgent)}
                              className={`text-[10.5px] font-mono shrink-0 hover:underline ${
                                isDark ? 'text-cyan-300' : 'text-indigo-700'
                              }`}
                            >
                              Ask Agent
                            </button>
                          )}
                        </div>
                        <div className={`text-[10.5px] font-mono ${subtleText}`}>
                          {rec.engine} · {rec.modality} · {rec.domain}
                        </div>
                        <p className={`text-[11px] line-clamp-2 ${subtleText}`}>{rec.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 10 Trillion Parameter · 5,000-Expert 3D PLY Elimination Engine (Non-Per-Token) */}
        <div className={`rounded-xl border p-4 space-y-3 ${cardBg}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Zap className="w-4 h-4 text-cyan-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-semibold">
                  10.00T Parameter Manifold · 5,000-Expert 3D PLY Elimination (Non-Per-Token)
                </h3>
              </div>
              <p className={`text-xs leading-relaxed ${subtleText}`}>
                Replaces token-by-token backpropagation with single-pass algebraic concept projection into a{' '}
                <strong className={isDark ? 'text-white' : 'text-slate-900'}>256×256×256 3D PLY spatial octree</strong>{' '}
                spanning <strong className={isDark ? 'text-cyan-300' : 'text-indigo-700'}>5,000 experts × 2.00B params (10.00T total)</strong>.{' '}
                Collisions prune weaker concepts automatically; inference decodes Top-6 experts (&gt;99.8% eliminated) in sub-millisecond time.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {manifold10TPlyUrl && (
                <a
                  href={manifold10TPlyUrl}
                  download
                  className={`text-xs font-mono px-2.5 py-1.5 rounded-lg border flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    isDark
                      ? 'border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10'
                      : 'border-indigo-300 text-indigo-700 hover:bg-indigo-50'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>10T .ply</span>
                </a>
              )}
              <button
                type="button"
                disabled={isCompiling10T || isTraining}
                onClick={() => void handleCompile10TManifold()}
                className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>
                  {isCompiling10T
                    ? 'Compiling 10T PLY…'
                    : 'Instant PLY Elimination Compile (0 Token Steps)'}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono tabular-nums">
            <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
              <div className={`text-[10px] ${subtleText}`}>Manifold Scale</div>
              <div className="font-semibold text-cyan-400">
                {manifold10TSummary?.totalParamsLabel ?? '10.00T'} (5,000 MoE)
              </div>
            </div>
            <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
              <div className={`text-[10px] ${subtleText}`}>Training Steps</div>
              <div className="font-semibold text-emerald-400">0 per-token</div>
            </div>
            <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
              <div className={`text-[10px] ${subtleText}`}>PLY Voxels Occupied</div>
              <div className="font-semibold">
                {manifold10TSummary?.voxelsOccupied ?? 0}
              </div>
            </div>
            <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
              <div className={`text-[10px] ${subtleText}`}>Eliminated Prunes</div>
              <div className="font-semibold">
                {manifold10TSummary?.samplesEliminated ?? 0}
              </div>
            </div>
            <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
              <div className={`text-[10px] ${subtleText}`}>Lattice Checksum</div>
              <div className="font-semibold truncate">
                #{manifold10TSummary?.manifoldChecksum ?? '10t-init'}
              </div>
            </div>
          </div>

          {compile10TError && (
            <div className="text-xs font-mono text-rose-400">{compile10TError}</div>
          )}

          {manifold10TCompileResult && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-mono tabular-nums flex flex-wrap items-center justify-between gap-2 ${
                isDark
                  ? 'border-cyan-500/30 bg-cyan-950/20 text-cyan-200'
                  : 'border-indigo-200 bg-indigo-50 text-indigo-900'
              }`}
            >
              <span>
                10T PLY Compiled in {manifold10TCompileResult.compileElapsedMs} ms ·{' '}
                {manifold10TCompileResult.samplesRetained} concepts mapped ·{' '}
                {manifold10TCompileResult.samplesEliminated} collisions eliminated · 0 per-token backprop
              </span>
              {manifold10TCompileResult.plyEncodedBytes !== undefined && (
                <span>
                  Lossless 3D PLY: {formatBytesShort(manifold10TCompileResult.plyEncodedBytes)} (
                  {manifold10TCompileResult.zeroLossVerified ? '0 bytes lost' : 'saved'})
                </span>
              )}
            </div>
          )}
        </div>

        {/* Middle 2-Column Grid: Architecture Preset + Active Curve & Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Architecture Preset & Layer Schematic */}
          <div className={`lg:col-span-6 rounded-xl border p-3.5 space-y-3 ${cardBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="aether-arch-preset" className="text-xs font-semibold">
                Internal Architecture Stack
              </label>
              <span
                className={`text-[11px] font-mono ${
                  isZeroTrainPreset
                    ? isDark
                      ? 'text-cyan-300'
                      : 'text-cyan-700'
                    : isDark
                    ? 'text-emerald-300'
                    : 'text-emerald-700'
                }`}
              >
                {isZeroTrainPreset ? 'Zero-Training · 0 Epochs' : 'Trainable · Pre-Pixel SGD/Delta'}
              </span>
            </div>

            <select
              id="aether-arch-preset"
              value={selectedPreset}
              onChange={(e) => setSelectedPreset(e.target.value as AetherArchitecturePresetId)}
              className={`w-full text-xs font-medium rounded-lg border px-2.5 py-2 ${inputCls}`}
            >
              <optgroup label="Zero-Training Powerhouses (0 Epochs · Instant O(1))">
                {zeroTrainPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Trainable Pre-Pixel Infrastructures (Train Before Pixel)">
                {trainablePresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            </select>

            <div className={`text-[11px] font-mono ${subtleText}`}>
              {presetMeta.catalogRefs.join(' · ')}
            </div>

            <p className={`text-xs leading-relaxed ${subtleText}`}>{presetMeta.summary}</p>

            <div className="space-y-1">
              {presetMeta.layers.map((layer, idx) => (
                <div
                  key={idx}
                  className={`text-[11.5px] font-mono px-2.5 py-1.5 rounded-lg border ${
                    isDark ? 'border-[#2B2E38] bg-[#16181E] text-slate-300' : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {layer}
                </div>
              ))}
            </div>

            {/* Action Bar */}
            <div className={`pt-2 border-t flex flex-wrap items-center gap-2 ${borderCol}`}>
              <button
                type="button"
                disabled={isTraining}
                onClick={() => void handleTrain(selectedAgent)}
                className={`px-3 py-1.5 rounded-lg text-white text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                  isZeroTrainPreset
                    ? 'bg-cyan-600 hover:bg-cyan-500'
                    : 'bg-[#4D6BFE] hover:bg-[#3f5cf0]'
                }`}
              >
                {isZeroTrainPreset ? <Zap className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>
                  {isTraining
                    ? 'Running…'
                    : isZeroTrainPreset
                    ? `Activate Instant (0 ep) · ${AETHER_AGENTS.find((a) => a.id === selectedAgent)?.shortName}`
                    : `Train ${AETHER_AGENTS.find((a) => a.id === selectedAgent)?.shortName} (${epochs} ep)`}
                </span>
              </button>

              <button
                type="button"
                disabled={isTraining}
                onClick={() => void handleTrain('all')}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 ${
                  isDark
                    ? 'border-[#3A3E4C] text-cyan-200 hover:bg-white/5'
                    : 'border-slate-300 text-indigo-700 hover:bg-slate-100'
                }`}
              >
                {isZeroTrainPreset ? `Apply Zero-Train to All ${totalAgents}` : `Train All ${totalAgents} on Preset`}
              </button>

              <button
                type="button"
                disabled={isTraining}
                onClick={() => void onResetTraining('all')}
                className={`px-2 py-1.5 rounded-lg border text-xs flex items-center gap-1 transition-colors disabled:opacity-50 ${
                  isDark
                    ? 'border-[#333640] text-slate-400 hover:text-rose-300 hover:bg-white/5'
                    : 'border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-slate-100'
                }`}
                title="Reset all agents to default zero-train / untrained baseline mix"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Defaults</span>
              </button>
            </div>

            {lastTrainNote && (
              <div className={`text-[11px] font-mono ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                {lastTrainNote}
              </div>
            )}
          </div>

          {/* Right Column: Active Agent Metrics + Real Loss Curve + Custom Knowledge */}
          <div className={`lg:col-span-6 rounded-xl border p-3.5 space-y-3 ${cardBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold">
                Active Agent Telemetry · {AETHER_AGENTS.find((a) => a.id === selectedAgent)?.shortName}
              </div>
              {activeSummary && (
                <div className="text-[11px] font-mono tabular-nums text-cyan-400">
                  {activeSummary.trainingMode === 'training-free'
                    ? `0 ep (Zero-Train) · #${activeSummary.checkpointHash}`
                    : activeSummary.trained
                    ? `${activeSummary.epochsTrained} ep · Pre-Pixel #${activeSummary.checkpointHash}`
                    : 'Untrained'}
                </div>
              )}
            </div>

            {activeSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
                  <div className={`text-[10px] ${subtleText}`}>
                    {activeSummary.trainingMode === 'training-free' ? 'Backprop Epochs' : 'JEPA+Jev Loss'}
                  </div>
                  <div className="font-semibold">
                    {activeSummary.trainingMode === 'training-free'
                      ? '0 (Instant)'
                      : activeSummary.trained
                      ? `${activeSummary.beforeLoss.toFixed(2)} → ${activeSummary.afterLoss.toFixed(2)}`
                      : '—'}
                  </div>
                </div>
                <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
                  <div className={`text-[10px] ${subtleText}`}>
                    {activeSummary.trainingMode === 'training-free' ? 'Analytic Route Acc' : 'Jev 1-Pass Acc'}
                  </div>
                  <div className={`font-semibold ${activeSummary.trained ? 'text-emerald-400' : ''}`}>
                    {activeSummary.trained
                      ? activeSummary.trainingMode === 'training-free'
                        ? `${activeSummary.afterAccuracyPct}%`
                        : `${activeSummary.beforeAccuracyPct}% → ${activeSummary.afterAccuracyPct}%`
                      : '—'}
                  </div>
                </div>
                <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
                  <div className={`text-[10px] ${subtleText}`}>PILS Residual Δ</div>
                  <div className="font-semibold text-cyan-400">
                    {activeSummary.trained
                      ? activeSummary.trainingMode === 'training-free'
                        ? activeSummary.afterPilsResidual.toFixed(2)
                        : `${activeSummary.beforePilsResidual.toFixed(2)} → ${activeSummary.afterPilsResidual.toFixed(2)}`
                      : '—'}
                  </div>
                </div>
                <div className={`rounded-lg border px-2.5 py-1.5 ${borderCol}`}>
                  <div className={`text-[10px] ${subtleText}`}>PLIS / Pre-Pixel</div>
                  <div className="font-semibold">
                    {activeSummary.plisSlotCount} slots · {activeSummary.prePixelSampleCount} raw
                  </div>
                </div>
              </div>
            )}

            {(activeSummary?.prePixelProvenance?.respectiveDatasetLabel ||
              prePixelInfo?.agentDatasetLabels?.[selectedAgent]) && (
              <div className={`text-[11px] font-mono truncate ${subtleText}`}>
                Respective Pixel Source:{' '}
                <span className={isDark ? 'text-cyan-300' : 'text-indigo-700'}>
                  {activeSummary?.prePixelProvenance?.respectiveDatasetLabel ||
                    prePixelInfo?.agentDatasetLabels?.[selectedAgent]}
                </span>
              </div>
            )}

            <TrainingCurveSvg summary={activeSummary} isDark={isDark} />

            {/* Custom Training Sample Injector */}
            <div className={`pt-2 border-t space-y-2 ${borderCol}`}>
              <div className="flex items-center justify-between text-xs font-medium">
                <span>Teach Custom Knowledge (PLIS / Hopfield Instant Memory + NCM)</span>
                <span className={`text-[11px] font-mono ${subtleText}`}>
                  {customSamples.length} queued
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="Question / trigger prompt…"
                  className={`text-xs rounded-lg border px-2.5 py-1.5 ${inputCls}`}
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customTarget}
                    onChange={(e) => setCustomTarget(e.target.value)}
                    placeholder="Exact fact / target answer…"
                    className={`flex-1 min-w-0 text-xs rounded-lg border px-2.5 py-1.5 ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={handleAddSample}
                    disabled={customPrompt.trim().length < 3 || customTarget.trim().length < 2}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 disabled:opacity-40 ${
                      isDark
                        ? 'border-[#3A3E4C] text-slate-200 hover:bg-white/5'
                        : 'border-slate-300 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
              {customSamples.length > 0 && (
                <div className="space-y-1 max-h-[84px] overflow-y-auto">
                  {customSamples.map((cs) => (
                    <div
                      key={cs.id}
                      className={`flex items-center justify-between gap-2 text-[11px] font-mono px-2 py-1 rounded border ${borderCol}`}
                    >
                      <span className="truncate">
                        Q: {cs.input} → A: {cs.target}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomSamples((prev) => prev.filter((x) => x.id !== cs.id))}
                        aria-label="Remove training sample"
                        className="text-slate-400 hover:text-rose-400 shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* All Agents Dual-Mode Status Table */}
        <div className={`rounded-xl border overflow-hidden ${cardBg}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr
                  className={`border-b font-mono text-[11px] ${
                    isDark ? 'border-[#2D313C] bg-[#22252E] text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <th className="py-2 px-3">Agent</th>
                  <th className="py-2 px-3">Mode</th>
                  <th className="py-2 px-3">Architecture</th>
                  <th className="py-2 px-3">Respective Pixel Dataset</th>
                  <th className="py-2 px-3">Status / Epochs</th>
                  <th className="py-2 px-3">Route Acc</th>
                  <th className="py-2 px-3">PILS Δ</th>
                  <th className="py-2 px-3">PLIS Slots</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className={isDark ? 'divide-y divide-white/5' : 'divide-y divide-slate-200'}>
                {AETHER_AGENTS.map((profile) => {
                  const s = trainingAgents.find((x) => x.agentId === profile.id);
                  const isSelected = profile.id === selectedAgent;
                  const isZero = s?.trainingMode === 'training-free';
                  const datasetLabel =
                    s?.prePixelProvenance?.respectiveDatasetLabel ||
                    prePixelInfo?.agentDatasetLabels?.[profile.id] ||
                    'Cross-Vault Pixel Corpus';
                  return (
                    <tr
                      key={profile.id}
                      onClick={() => onSelectAgent(profile.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? isDark
                            ? 'bg-[#282F44]/70'
                            : 'bg-indigo-50/70'
                          : isDark
                          ? 'hover:bg-white/5'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 px-3 font-medium whitespace-nowrap">{profile.shortName}</td>
                      <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                        <span className={isZero ? 'text-cyan-400' : isDark ? 'text-indigo-300' : 'text-indigo-700'}>
                          {isZero ? 'Zero-Train' : 'Trainable'}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap text-cyan-400">
                        {s?.architectureTag ?? 'PLIS·PILS·NCM·REA'}
                      </td>
                      <td
                        className={`py-2 px-3 font-mono text-[11px] max-w-[230px] truncate ${subtleText}`}
                        title={datasetLabel}
                      >
                        {datasetLabel}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                        {isZero
                          ? '0 ep (Instant)'
                          : s?.trained
                          ? `${s.epochsTrained} ep${s.prePixelProvenance?.trainedBeforePixelEncoding ? ' · Pre-Pixel' : ''}`
                          : 'Untrained'}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums">
                        {s?.trained ? (
                          <span className="text-emerald-400">{s.afterAccuracyPct}%</span>
                        ) : (
                          <span className={subtleText}>—</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums">
                        {s?.trained ? s.afterPilsResidual.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums">
                        {s ? `${s.plisSlotCount}${s.customSampleCount > 0 ? ` (+${s.customSampleCount})` : ''}` : '0'}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isTraining}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectAgent(profile.id);
                            void handleTrain(profile.id, s?.architecturePreset ?? selectedPreset);
                          }}
                          className="text-[11px] font-medium text-[#4D6BFE] hover:underline disabled:opacity-40"
                        >
                          {isZero ? 'Refresh 0ep' : s?.trained ? 'Retrain' : 'Train'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Architecture Probe (Zero-Epoch & Pre-Pixel Recall Check) */}
        <div className={`rounded-xl border p-4 space-y-3 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
              <h3 className="text-xs sm:text-sm font-semibold">
                Live Architecture Probe (PLIS Recall · Hopfield Energy · PILS Boundary Δ · REA Tier)
              </h3>
            </div>
            <span className={`text-[11px] font-mono ${subtleText}`}>
              Zero-cost forward pass before full chat generation
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={probePrompt}
              onChange={(e) => setProbePrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleRunProbe('all');
                }
              }}
              placeholder="Enter any query, formula, or taught custom prompt to probe internal neural stacks…"
              className={`flex-1 min-w-0 text-xs rounded-lg border px-3 py-2 ${inputCls}`}
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isProbing || !probePrompt.trim()}
                onClick={() => void handleRunProbe(selectedAgent)}
                className={`px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 ${
                  isDark
                    ? 'border-[#3A3E4C] text-slate-200 hover:bg-white/5'
                    : 'border-slate-300 text-slate-800 hover:bg-slate-100'
                }`}
              >
                Probe {AETHER_AGENTS.find((a) => a.id === selectedAgent)?.shortName}
              </button>
              <button
                type="button"
                disabled={isProbing || !probePrompt.trim()}
                onClick={() => void handleRunProbe('all')}
                className="px-3 py-2 rounded-lg bg-[#4D6BFE] hover:bg-[#3f5cf0] disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                {isProbing ? 'Probing…' : `Probe All ${totalAgents}`}
              </button>
              {onProbeInChat && (
                <button
                  type="button"
                  disabled={!probePrompt.trim()}
                  onClick={() => onProbeInChat(probePrompt.trim(), selectedAgent)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 ${
                    isDark
                      ? 'border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10'
                      : 'border-indigo-300 text-indigo-700 hover:bg-indigo-50'
                  }`}
                >
                  <span>Test in Chat</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className={subtleText}>Quick Probes:</span>
            {[
              ...(customSamples.length > 0 ? [customSamples[customSamples.length - 1].input] : []),
              'integrate 6x^2 - 4x + 5 and solve 2x^2 - 5x - 3 = 0',
              'Run Ring-LWE post-quantum key exchange and 1536-bit Schnorr zero-knowledge proof',
              'Execute VHW superposition superpos(2, -1) with OWASP CWE taint scan',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => void handleRunProbe('all', sample)}
                className={`px-2 py-1 rounded border font-mono truncate max-w-[260px] transition-colors ${
                  isDark
                    ? 'border-[#2E323D] bg-[#16181E] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300'
                }`}
              >
                {sample}
              </button>
            ))}
          </div>

          {probeError && (
            <div className="text-xs font-mono text-rose-400">{probeError}</div>
          )}

          {probeEliminationTrace && (
            <div
              className={`rounded-lg border p-3 space-y-2 ${
                isDark ? 'border-cyan-500/30 bg-[#141820]' : 'border-indigo-200 bg-indigo-50/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span className={isDark ? 'text-cyan-300 font-semibold' : 'text-indigo-800 font-semibold'}>
                  5,000-Expert Instant PLY Elimination Funnel · {probeEliminationTrace.decodeElapsedMs} ms
                </span>
                <span className={subtleText}>
                  5,000 -&gt; {probeEliminationTrace.stage1OctreeSurvivors} Octree -&gt;{' '}
                  {probeEliminationTrace.stage2HammingSurvivors} Hamming -&gt; Top-
                  {probeEliminationTrace.activeExpertsDecoded} ({probeEliminationTrace.eliminationPrunedPct}% pruned · PLY[
                  {probeEliminationTrace.queryVoxel.join(',')}])
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                {probeEliminationTrace.decodedExperts.map((exp) => (
                  <div
                    key={exp.expertCode}
                    className={`rounded border px-2.5 py-1.5 text-[11px] font-mono tabular-nums flex items-center justify-between gap-2 ${borderCol}`}
                  >
                    <div className="min-w-0">
                      <div className={isDark ? 'text-white font-semibold truncate' : 'text-slate-900 font-semibold truncate'}>
                        {exp.expertCode} · {exp.specialty}
                      </div>
                      <div className={`text-[10px] truncate ${subtleText}`}>
                        {exp.domain} · PLY[{exp.voxelCoord.join(',')}] · {exp.activeParamsLabel}
                      </div>
                    </div>
                    <span className="text-emerald-400 shrink-0">
                      {Math.round(exp.similarityScore * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {probeTraces.length > 0 && (
            <div className={`rounded-lg border overflow-hidden ${borderCol}`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr
                      className={`border-b font-mono text-[11px] ${
                        isDark ? 'border-[#2D313C] bg-[#181A20] text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      <th className="py-1.5 px-3">Agent</th>
                      <th className="py-1.5 px-3">Stack</th>
                      <th className="py-1.5 px-3">PLIS Match</th>
                      <th className="py-1.5 px-3">Hopfield E</th>
                      <th className="py-1.5 px-3">PILS Δ</th>
                      <th className="py-1.5 px-3">Jev Route</th>
                      <th className="py-1.5 px-3">REA Tier</th>
                      <th className="py-1.5 px-3">Recall Target</th>
                    </tr>
                  </thead>
                  <tbody className={isDark ? 'divide-y divide-white/5' : 'divide-y divide-slate-200'}>
                    {probeTraces.map((tr) => {
                      const agentName =
                        AETHER_AGENTS.find((a) => a.id === tr.agentId)?.shortName ?? tr.agentId;
                      return (
                        <tr
                          key={tr.agentId}
                          onClick={() => onSelectAgent(tr.agentId as PlaygroundAgentId)}
                          className={`cursor-pointer transition-colors ${
                            tr.agentId === selectedAgent
                              ? isDark
                                ? 'bg-[#282F44]/50'
                                : 'bg-indigo-50/70'
                              : isDark
                              ? 'hover:bg-white/5'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-1.5 px-3 font-medium whitespace-nowrap">{agentName}</td>
                          <td className="py-1.5 px-3 font-mono text-[11px] whitespace-nowrap text-cyan-400">
                            {tr.architectureTag}
                          </td>
                          <td className="py-1.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            {tr.plisInstantHit ? (
                              <span className="text-emerald-400">
                                {Math.round(tr.plisSimilarity * 100)}% Hit
                              </span>
                            ) : (
                              <span className={subtleText}>
                                {Math.round(tr.plisSimilarity * 100)}%
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            {tr.hopfieldEnergy.toFixed(2)}
                          </td>
                          <td className="py-1.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            {tr.pilsResidual.toFixed(3)} {tr.pilsCrossedBoundary ? '(ESC)' : ''}
                          </td>
                          <td className="py-1.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            {tr.jevPredictedDomain} ({Math.round(tr.jevConfidence * 100)}%)
                          </td>
                          <td className="py-1.5 px-3 font-mono whitespace-nowrap">
                            {tr.reaTier}
                          </td>
                          <td className={`py-1.5 px-3 font-mono text-[11px] max-w-[260px] truncate ${subtleText}`}>
                            {tr.matchedMemory?.target || 'Deterministic L3 + neural fallback'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Zero-Hindrance ASI / AGI Adaptive Skill Matrix */}
        <div className={`rounded-xl border p-4 space-y-3 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-xs sm:text-sm font-semibold">
                ASI / AGI Adaptive Skill Matrix (Zero-Hindrance Learning · 100D Pixel + WASM Kernels)
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExportCartridgeJson()}
                className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${borderCol} hover:border-cyan-500/50`}
                title="Export all skills, PLIS memories, and docs as CRC32-verified JSON cartridge"
              >
                <Download className="w-3 h-3" />
                <span>Cartridge JSON</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExportCartridgePng()}
                className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${borderCol} hover:border-cyan-500/50`}
                title="Export brain cartridge packed losslessly inside VHW1 RGBA PNG pixels"
              >
                <ImageIcon className="w-3 h-3" />
                <span>VHW1 PNG</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExportCartridgeVhws()}
                className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${borderCol} hover:border-emerald-500/50`}
                title="Export full sovereign brain + AGI graph as CRC32-verified .vhws binary slab"
              >
                <Download className="w-3 h-3" />
                <span>.VHWS Slab</span>
              </button>
              <label
                className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${borderCol} hover:border-emerald-500/50`}
                title="Import sovereign cartridge (.json, .png, or .vhws)"
              >
                <Upload className="w-3 h-3" />
                <span>Import</span>
                <input
                  type="file"
                  accept=".json,.png,.vhws,application/json,image/png,application/octet-stream"
                  onChange={(e) => void handleImportCartridgeFile(e)}
                  className="hidden"
                />
              </label>
              <span className={`text-[11px] font-mono tabular-nums ${subtleText}`}>
                {asiSkills.length} active (cap 10,000)
              </span>
            </div>
          </div>

          <form onSubmit={(e) => void handleAdaptSkillInLab(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="New advanced skill name…"
              className={`sm:col-span-4 text-xs rounded-lg border px-2.5 py-1.5 ${inputCls}`}
            />
            <select
              aria-label="Adaptive skill domain"
              value={newSkillDomain}
              onChange={(e) => setNewSkillDomain(e.target.value as AetherDomain)}
              className={`sm:col-span-3 text-xs rounded-lg border px-2 py-1.5 ${inputCls}`}
            >
              <option value="general-reasoning">General Reasoning</option>
              <option value="math-symbolic">Math &amp; Symbolic</option>
              <option value="code-security">Code &amp; Security</option>
              <option value="architecture-plis">VHW &amp; Architecture</option>
              <option value="quantum-science">Physics &amp; Quantum</option>
              <option value="crypto-zk">Crypto &amp; ZK Proofs</option>
              <option value="audio-hardware">Hardware &amp; Telecom</option>
              <option value="long-context">Unbounded Context</option>
            </select>
            <input
              type="text"
              value={newSkillTriggers}
              onChange={(e) => setNewSkillTriggers(e.target.value)}
              placeholder="Triggers (comma-separated)…"
              className={`sm:col-span-5 text-xs rounded-lg border px-2.5 py-1.5 ${inputCls}`}
            />
            <input
              type="text"
              value={newSkillProc}
              onChange={(e) => setNewSkillProc(e.target.value)}
              placeholder="Full skill procedure, invariant rules, or synthesis heuristic (up to 64,000 chars)…"
              className={`sm:col-span-6 text-xs rounded-lg border px-2.5 py-1.5 ${inputCls}`}
            />
            <input
              type="text"
              value={newSkillWasm}
              onChange={(e) => setNewSkillWasm(e.target.value)}
              placeholder="Optional WASM kernel: fn step(a, b) -> { ... }"
              className={`sm:col-span-4 text-xs font-mono rounded-lg border px-2.5 py-1.5 ${inputCls}`}
            />
            <button
              type="submit"
              disabled={isAdaptingSkill || newSkillName.trim().length < 2 || newSkillProc.trim().length < 4}
              className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAdaptingSkill ? 'Adapting…' : 'Adapt Skill Live'}</span>
            </button>
          </form>

          {skillStatusMsg && (
            <div className="text-xs font-mono text-emerald-400">{skillStatusMsg}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto pr-1">
            {asiSkills.map((sk) => (
              <div
                key={sk.id}
                className={`rounded-lg border p-2.5 space-y-1.5 text-xs ${borderCol}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`font-semibold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {sk.name}
                    </div>
                    <div className={`text-[10.5px] font-mono tabular-nums ${subtleText}`}>
                      {sk.domain} · uses={sk.usageCount} · {sk.infiniteCoordHex.slice(0, 14)}
                      {sk.wasmVerified ? ' · WASM verified' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onProbeInChat && (
                      <button
                        type="button"
                        onClick={() => onProbeInChat(sk.examples?.[0]?.prompt || `Apply ${sk.name} to analyze this system.`, selectedAgent)}
                        className={`text-[10.5px] font-mono hover:underline ${
                          isDark ? 'text-cyan-300' : 'text-indigo-700'
                        }`}
                      >
                        Run
                      </button>
                    )}
                    {!sk.builtin && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustomSkill(sk.id)}
                        aria-label={`Remove ${sk.name}`}
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className={`text-[11px] leading-relaxed line-clamp-2 ${subtleText}`}>
                  {sk.procedure}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Light-Speed AGI Diagnostics & Persistent VHWS Memory Graph */}
        <div className={`rounded-xl border p-4 space-y-3 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
              <h3 className="text-xs sm:text-sm font-semibold">
                Light-Speed Engine Benchmarks & Persistent AGI Memory Graph
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCheckAgiGraph()}
                className={`px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap shrink-0 ${borderCol} hover:border-emerald-500/50`}
              >
                Verify & Distill Graph
              </button>
              <button
                type="button"
                disabled={isRunningSpeedBench}
                onClick={() => void handleRunSpeedBench()}
                className={`px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap shrink-0 disabled:opacity-50 ${borderCol} hover:border-cyan-500/50`}
              >
                {isRunningSpeedBench ? 'Benchmarking…' : 'Run Speed Bench'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className={`rounded-lg border p-2 ${borderCol}`}>
              <div className={subtleText}>AGI Graph ({agiGraphState?.persistedFile || 'vhws'})</div>
              <div className="font-mono font-semibold tabular-nums mt-0.5">
                {agiGraphState ? `${agiGraphState.totalNodes} nodes · ${agiGraphState.totalEdges} edges` : '—'}
              </div>
              {agiGraphState && (
                <div className={`font-mono text-[10px] ${subtleText}`}>
                  {agiGraphState.episodes} ep · {agiGraphState.rules} rules · {agiGraphState.proofs} proofs
                </div>
              )}
            </div>
            <div className={`rounded-lg border p-2 ${borderCol}`}>
              <div className={subtleText}>WASM LRU Cache</div>
              <div className="font-mono font-semibold tabular-nums mt-0.5">
                {speedBench ? `${speedBench.wasmCache.speedupFactor}x faster` : '—'}
              </div>
              {speedBench && (
                <div className={`font-mono text-[10px] ${subtleText}`}>
                  {speedBench.wasmCache.coldMs} ms → {speedBench.wasmCache.hotMs} ms
                </div>
              )}
            </div>
            <div className={`rounded-lg border p-2 ${borderCol}`}>
              <div className={subtleText}>VHWS Slab vs JSON</div>
              <div className="font-mono font-semibold tabular-nums mt-0.5">
                {speedBench ? `${speedBench.vhwsBinarySlab.speedupFactor}x · -${speedBench.vhwsBinarySlab.sizeSavingsPct}%` : '—'}
              </div>
              {speedBench && (
                <div className={`font-mono text-[10px] ${subtleText}`}>
                  {speedBench.pixel100dLsh.avgQueryMs} ms LSH · {speedBench.pixelVaultWarmCache.warmQueryMs} ms vault
                </div>
              )}
            </div>
            <div className={`rounded-lg border p-2 ${borderCol}`}>
              <div className={subtleText}>DMA Bypass / Recall</div>
              <div className="font-mono font-semibold tabular-nums mt-0.5">
                {speedBench ? `${speedBench.hardwareBypass.speedupFactor}x bypass` : agiGraphState?.recallLatencyUs ? `${agiGraphState.recallLatencyUs} µs` : '—'}
              </div>
              {(speedBench || agiGraphState?.recallHitRate !== undefined) && (
                <div className={`font-mono text-[10px] ${subtleText}`}>
                  {(speedBench?.agiMemoryGraph.recallLatencyUs ?? agiGraphState?.recallLatencyUs ?? 0)} µs ·{' '}
                  {Math.round(((speedBench?.agiMemoryGraph.recallHitRate ?? agiGraphState?.recallHitRate ?? 1) * 100))}% hit
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
