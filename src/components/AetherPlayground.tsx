import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  Atom,
  Check,
  ChevronDown,
  ChevronRight,
  Columns2,
  Copy,
  Cpu,
  Download,
  FileCode2,
  Globe,
  Layers,
  Menu,
  MessageSquarePlus,
  Moon,
  Paperclip,
  Play,
  RefreshCw,
  Search,
  Square,
  Sun,
  Terminal,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import {
  AETHER_AGENTS,
  adaptAsiSkill,
  exportSovereignCartridgeApi,
  fetchAetherTrainingStatus,
  fetchAsiSkills,
  fetchPrePixelDatasetsApi,
  importSovereignCartridgeApi,
  invokeAetherAgent,
  invokeAetherAgentStream,
  parseCartridgeFromPngFile,
  renderCartridgeToPngBlob,
  resetAetherTrainingApi,
  runAetherSandboxCode,
  runCompetitiveArenaSweep,
  runTrainBeforePixelApi,
  trainAetherAgentsApi,
  type AetherArchitecturePresetId,
  type AetherDomain,
  type AgentTrainingSummary,
  type AsiSkillRecord,
  type ChatTurn,
  type CodeSandboxRunResult,
  type ExecutionMode,
  type PlaygroundAgentId,
  type PlaygroundAgentResponse,
  type PrePixelDatasetInfo,
  type TrainBeforePixelResult,
} from '../engine/deepseekPlaygroundOrchestrator';
import { AetherTrainingPanel } from './AetherTrainingPanel';

export type StudioNavTab =
  | 'playground'
  | 'ide'
  | 'asi'
  | 'llm'
  | 'stack'
  | 'substrate'
  | 'innovations'
  | 'matrix'
  | 'mapper';

interface AetherPlaygroundProps {
  onProgramElapsed?: (ms: number) => void;
  onNavigateTab?: (tab: StudioNavTab) => void;
  onOpenCodeInIde?: (code: string) => void;
}

interface PlaygroundMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachedFileName?: string;
  response?: PlaygroundAgentResponse;
  compareResponses?: [PlaygroundAgentResponse, PlaygroundAgentResponse];
  sweepResponses?: PlaygroundAgentResponse[];
  sweepMode?: ExecutionMode;
}

interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  agentId: PlaygroundAgentId;
  messages: PlaygroundMessage[];
}

const STORAGE_KEY = 'aether_playground_threads_v2';
const THEME_KEY = 'aether_playground_theme_v2';

const STARTER_PROMPTS = [
  {
    title: '10T · 5,000-Expert PLY Decode',
    prompt: 'Explain how 10T parameter Aether uses non-per-token 3D PLY elimination instead of autoregressive token loops.',
  },
  {
    title: 'PLIS + PILS + NCM + REA',
    prompt: 'How do PLIS instant mapping, PILS inside-out JEPA prediction, NCM cellular states, and REA 3-tier routing work together?',
  },
  {
    title: 'Executable JS Sandbox',
    prompt: 'Write a JavaScript snippet that computes the first 10 Fibonacci numbers and calls console.log on the array.',
  },
  {
    title: 'Post-Quantum & ZK Proof',
    prompt: 'Run a Ring-LWE post-quantum key exchange and 1536-bit Schnorr zero-knowledge proof, then explain why lattices resist Shor’s algorithm.',
  },
];

const QUICK_STUDIO_LINKS: Array<{ tab: StudioNavTab; label: string }> = [
  { tab: 'llm', label: 'Drive ↔ Pixel Vault & LLMs' },
  { tab: 'asi', label: 'Frontier 9-Oracle Lab' },
  { tab: 'ide', label: 'VHW Language IDE' },
  { tab: 'stack', label: 'VHW Hardware & Audio Stack' },
  { tab: 'mapper', label: 'Universal File Mapper' },
];

/** Geometric Aether Prism / Wave Brand Emblem */
function AetherLogoIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="aetherBrandGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4D6BFE" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <path
        d="M20 4L34.5 29.5C35.2 30.8 34.3 32.5 32.8 32.5H7.2C5.7 32.5 4.8 30.8 5.5 29.5L20 4Z"
        stroke="url(#aetherBrandGrad)"
        strokeWidth="2.6"
        strokeLinejoin="round"
        fill="url(#aetherBrandGrad)"
        fillOpacity="0.14"
      />
      <path
        d="M12.5 25.5L20 12.2L27.5 25.5"
        stroke="url(#aetherBrandGrad)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="23.5" r="2.6" fill="#22D3EE" />
    </svg>
  );
}

function isRunnableLang(lang: string): 'js' | 'ts' | 'vhw' | null {
  const l = lang.trim().toLowerCase();
  if (l === 'js' || l === 'javascript') return 'js';
  if (l === 'ts' || l === 'typescript') return 'ts';
  if (l === 'vhw' || l === 'ae' || l === 'aether') return 'vhw';
  return null;
}

/** Interactive code block with Copy + Live Isolated Sandbox Run button + Open in IDE handoff */
function InteractiveCodeBlock({
  code,
  lang,
  isDark,
  onOpenInIde,
}: {
  code: string;
  lang: string;
  isDark: boolean;
  onOpenInIde?: (code: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<CodeSandboxRunResult | null>(null);
  const runnable = isRunnableLang(lang);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleRun = async () => {
    if (!runnable || running) return;
    setRunning(true);
    const res = await runAetherSandboxCode(runnable, code);
    setRunResult(res);
    setRunning(false);
  };

  return (
    <div
      className={`rounded-xl overflow-hidden border my-2 ${
        isDark ? 'border-[#333640] bg-[#17181E]' : 'border-slate-200 bg-slate-950 text-slate-100'
      }`}
    >
      <div className="px-3 py-1.5 text-[11px] font-mono text-slate-400 bg-black/30 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
        <span className="flex items-center gap-1.5 uppercase tracking-wide">
          <FileCode2 className="w-3.5 h-3.5 text-cyan-400" />
          {lang || 'code'}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {runnable === 'vhw' && onOpenInIde && (
            <button
              type="button"
              onClick={() => onOpenInIde(code)}
              className="px-2 py-0.5 rounded border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10 font-sans font-medium text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Open in IDE</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
          {runnable && (
            <button
              type="button"
              onClick={() => void handleRun()}
              disabled={running}
              className="px-2 py-0.5 rounded bg-[#4D6BFE] hover:bg-[#3f5cf0] disabled:opacity-50 text-white font-sans font-medium text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <Play className="w-3 h-3" />
              {running ? 'Running…' : 'Run Code'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="text-slate-300 hover:text-white flex items-center gap-1 font-sans text-[11px] whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
      {runResult && (
        <div
          className={`px-3 py-2 border-t text-xs font-mono ${
            runResult.ok
              ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
              : 'border-rose-500/30 bg-rose-950/30 text-rose-200'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] opacity-80 mb-1">
            <span className="flex items-center gap-1.5 font-sans font-medium">
              <Terminal className="w-3 h-3" />
              Sandbox Output ({runResult.language.toUpperCase()} · {runResult.ok ? 'PASS' : 'ERROR'})
            </span>
            <span className="tabular-nums">{runResult.elapsedMs.toFixed(2)} ms</span>
          </div>
          {runResult.stdout.length > 0 && (
            <pre className="whitespace-pre-wrap break-words text-slate-100">
              {runResult.stdout.join('\n')}
            </pre>
          )}
          {runResult.returnValue !== null && (
            <div className="text-cyan-300 mt-1">↳ return: {runResult.returnValue}</div>
          )}
          {runResult.error && <div className="text-rose-300 mt-1">Error: {runResult.error}</div>}
          {runResult.ok && runResult.stdout.length === 0 && runResult.returnValue === null && (
            <div className="text-slate-400">(Executed cleanly with no stdout)</div>
          )}
        </div>
      )}
    </div>
  );
}

/** Clean inline markdown renderer (headings, bold, inline code, fenced runnable code blocks, lists) */
function MessageMarkdown({
  content,
  isDark,
  onOpenInIde,
}: {
  content: string;
  isDark: boolean;
  onOpenInIde?: (code: string) => void;
}) {
  const blocks = useMemo(() => {
    const parts: Array<{ type: 'text' | 'code'; lang?: string; body: string }> = [];
    const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(content)) !== null) {
      if (m.index > last) {
        parts.push({ type: 'text', body: content.slice(last, m.index) });
      }
      parts.push({ type: 'code', lang: m[1] || 'text', body: m[2].replace(/\n$/, '') });
      last = regex.lastIndex;
    }
    if (last < content.length) {
      parts.push({ type: 'text', body: content.slice(last) });
    }
    return parts;
  }, [content]);

  const renderInline = (line: string) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((tok, i) => {
      if (tok.startsWith('**') && tok.endsWith('**')) {
        return (
          <strong key={i} className={isDark ? 'font-semibold text-white' : 'font-semibold text-slate-900'}>
            {tok.slice(2, -2)}
          </strong>
        );
      }
      if (tok.startsWith('`') && tok.endsWith('`')) {
        return (
          <code
            key={i}
            className={`px-1.5 py-0.5 rounded text-[12px] font-mono ${
              isDark ? 'bg-[#2C2E36] text-cyan-200' : 'bg-slate-100 text-indigo-700'
            }`}
          >
            {tok.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={i}>{tok}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-2.5 text-[14.5px] leading-[1.68] break-words">
      {blocks.map((blk, idx) => {
        if (blk.type === 'code') {
          return (
            <InteractiveCodeBlock
              key={idx}
              code={blk.body}
              lang={blk.lang || 'text'}
              isDark={isDark}
              onOpenInIde={onOpenInIde}
            />
          );
        }
        const lines = blk.body.split('\n');
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              if (trimmed.startsWith('#### ')) {
                return (
                  <h4
                    key={lIdx}
                    className={`text-[13.5px] font-semibold pt-2 ${isDark ? 'text-cyan-200' : 'text-indigo-900'}`}
                  >
                    {renderInline(trimmed.slice(5))}
                  </h4>
                );
              }
              if (trimmed.startsWith('### ')) {
                return (
                  <h3
                    key={lIdx}
                    className={`text-[15.5px] font-semibold pt-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}
                  >
                    {renderInline(trimmed.slice(4))}
                  </h3>
                );
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-[#4D6BFE] mt-1.5 text-[10px]">●</span>
                    <div className="flex-1 min-w-0">{renderInline(trimmed.slice(2))}</div>
                  </div>
                );
              }
              if (trimmed.startsWith('> ')) {
                return (
                  <div
                    key={lIdx}
                    className={`pl-3 py-1 text-[13px] rounded-r border ${
                      isDark
                        ? 'border-[#333640] bg-[#22242B] text-slate-300'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {renderInline(trimmed.slice(2))}
                  </div>
                );
              }
              return <p key={lIdx}>{renderInline(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

/** DeepThink Collapsible Accordion */
function ThoughtAccordion({
  thought,
  durationMs,
  isDark,
}: {
  thought: string;
  durationMs: number;
  isDark: boolean;
}) {
  const [open, setOpen] = useState(false);
  const durationLabel =
    durationMs >= 1000 ? `${(durationMs / 1000).toFixed(2)}s` : `${Math.max(0.1, durationMs).toFixed(1)}ms`;

  return (
    <div className="mb-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border transition-colors ${
          isDark
            ? 'border-[#333640] bg-[#262830] text-slate-300 hover:bg-[#2F323C]'
            : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/80'
        }`}
      >
        <Atom className="w-3.5 h-3.5 text-[#4D6BFE]" />
        <span>Thought for {durationLabel}</span>
        {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
      </button>
      {open && (
        <div
          className={`mt-2 pl-3.5 py-2 pr-3 rounded-lg border text-xs font-mono leading-relaxed whitespace-pre-wrap ${
            isDark
              ? 'border-[#343742] bg-[#1B1D23] text-slate-400'
              : 'border-slate-200 bg-slate-50 text-slate-600'
          }`}
        >
          {thought}
        </div>
      )}
    </div>
  );
}

/** Transparent 5-Rubric Score Strip */
function RubricStrip({
  response,
  isDark,
}: {
  response: PlaygroundAgentResponse;
  isDark: boolean;
}) {
  const r = response.rubric;
  if (!r) return null;
  return (
    <div
      className={`mt-2 pt-2 border-t flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums ${
        isDark ? 'border-[#2E313B] text-slate-400' : 'border-slate-200 text-slate-600'
      }`}
    >
      <span className={isDark ? 'text-cyan-300 font-semibold' : 'text-indigo-700 font-semibold'}>
        Judge {r.total}/100
      </span>
      <span>Exact {r.exactness}/25</span>
      <span>Rel {r.relevance}/25</span>
      <span>Depth {r.reasoningDepth}/20</span>
      <span>Ground {r.grounding}/15</span>
      <span>Speed {r.efficiency}/15</span>
    </div>
  );
}

function loadSavedThreads(): ChatThread[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AetherPlayground: React.FC<AetherPlaygroundProps> = ({
  onProgramElapsed,
  onNavigateTab,
  onOpenCodeInIde,
}) => {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);

  const [threads, setThreads] = useState<ChatThread[]>(() => loadSavedThreads());
  const [activeThreadId, setActiveThreadId] = useState<string | null>(() => {
    const saved = loadSavedThreads();
    return saved[0]?.id ?? null;
  });
  const [threadFilter, setThreadFilter] = useState<string>('');
  const [confirmClearThreads, setConfirmClearThreads] = useState<boolean>(false);

  const [selectedAgent, setSelectedAgent] = useState<PlaygroundAgentId>('deepseek-v41-vhw');
  const [compareMode, setCompareMode] = useState<boolean>(false);
  const [compareAgentB, setCompareAgentB] = useState<PlaygroundAgentId>('qwen25-05b-vhw');
  const [executionMode, setExecutionMode] = useState<ExecutionMode>('live-neural-hybrid');
  // 0 = Unrestricted ASI Token Mode
  const [maxNewTokens, setMaxNewTokens] = useState<number>(0);

  const [deepThink, setDeepThink] = useState<boolean>(true);
  const [pixelRag, setPixelRag] = useState<boolean>(true);
  const [input, setInput] = useState<string>('');
  const [attachedFile, setAttachedFile] = useState<{ name: string; content: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [activeStatusNote, setActiveStatusNote] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [distilledMsgId, setDistilledMsgId] = useState<string | null>(null);
  const [expandedSweepKey, setExpandedSweepKey] = useState<string | null>(null);

  // Zero-Hindrance Quick Skill Adaptation Drawer State
  const [skillDrawerOpen, setSkillDrawerOpen] = useState<boolean>(false);
  const [asiSkillsCount, setAsiSkillsCount] = useState<number>(8);
  const [skillName, setSkillName] = useState<string>('');
  const [skillTriggers, setSkillTriggers] = useState<string>('');
  const [skillProcedure, setSkillProcedure] = useState<string>('');
  const [skillWasmKernel, setSkillWasmKernel] = useState<string>('');
  const [skillDomain, setSkillDomain] = useState<AetherDomain>('general-reasoning');
  const [skillSaving, setSkillSaving] = useState<boolean>(false);
  const [skillNotice, setSkillNotice] = useState<string>('');

  // Trainable Neural Architecture (PLIS · PILS · NCM · JEPA · Jev · REA) & Pre-Pixel Pipeline State
  const [trainingPanelOpen, setTrainingPanelOpen] = useState<boolean>(false);
  const [trainingAgents, setTrainingAgents] = useState<AgentTrainingSummary[]>([]);
  const [trainedCount, setTrainedCount] = useState<number>(0);
  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [lastTrainNote, setLastTrainNote] = useState<string>('');
  const [prePixelInfo, setPrePixelInfo] = useState<PrePixelDatasetInfo | null>(null);
  const [lastPrePixelResult, setLastPrePixelResult] = useState<TrainBeforePixelResult | null>(null);

  useEffect(() => {
    let active = true;
    void fetchAsiSkills().then((res) => {
      if (active && res?.ok && Array.isArray(res.skills)) {
        setAsiSkillsCount(res.skills.length);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );

  const visibleThreads = useMemo(() => {
    const q = threadFilter.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => t.title.toLowerCase().includes(q));
  }, [threads, threadFilter]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(threads.slice(0, 25)));
    } catch {
      // ignore quota errors
    }
  }, [threads]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, isGenerating]);

  useEffect(() => {
    let active = true;
    void fetchAetherTrainingStatus().then((status) => {
      if (!active || !status.ok) return;
      setTrainingAgents(status.agents);
      setTrainedCount(status.trainedCount);
    });
    void fetchPrePixelDatasetsApi().then((info) => {
      if (!active || !info) return;
      setPrePixelInfo(info);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleRefreshPrePixel = async () => {
    const info = await fetchPrePixelDatasetsApi();
    if (info) setPrePixelInfo(info);
  };

  const handleTrainAgents = async (params: {
    agentId: PlaygroundAgentId | 'all';
    architecturePreset: AetherArchitecturePresetId;
    epochs: number;
    customSamples: Array<{ input: string; target: string }>;
  }) => {
    if (isTraining) return;
    setIsTraining(true);
    setLastTrainNote('');
    try {
      const res = await trainAetherAgentsApi(params);
      if (res.ok) {
        setTrainingAgents(res.agents);
        setTrainedCount(res.trainedCount);
        const scopeLabel =
          params.agentId === 'all'
            ? `All ${res.totalAgents} agents`
            : AETHER_AGENTS.find((a) => a.id === params.agentId)?.shortName ?? params.agentId;
        const isZero = params.architecturePreset.includes('zero');
        setLastTrainNote(
          isZero
            ? `Activated Zero-Training Powerhouse (${params.architecturePreset}) on ${scopeLabel} in ${res.totalElapsedMs ?? 0} ms (0 gradient epochs).`
            : `Trained ${scopeLabel} on pre-pixel corpus for ${params.epochs} epochs (${params.architecturePreset}) in ${res.totalElapsedMs ?? 0} ms.`
        );
      }
    } finally {
      setIsTraining(false);
    }
  };

  const handleRunTrainBeforePixel = async (params: {
    epochs: number;
    architecturePreset: AetherArchitecturePresetId;
    preserveAgentPresets: boolean;
    customSamples: Array<{ input: string; target: string }>;
    extraDatasetText?: string;
    extraDatasetName?: string;
  }) => {
    if (isTraining) return;
    setIsTraining(true);
    setLastTrainNote('');
    try {
      const res = await runTrainBeforePixelApi({
        epochs: params.epochs,
        architecturePreset: params.preserveAgentPresets ? undefined : params.architecturePreset,
        preserveAgentPresets: params.preserveAgentPresets,
        restoreOptimalPresets: params.preserveAgentPresets,
        customSamples: params.customSamples,
        extraDatasetText: params.extraDatasetText,
        extraDatasetName: params.extraDatasetName,
      });
      if (res.ok) {
        setTrainingAgents(res.agents);
        setTrainedCount(res.trainedCount);
        setLastPrePixelResult(res);
        if (res.harvest) {
          setPrePixelInfo({ ok: true, ...res.harvest });
        }
        setLastTrainNote(
          `Pre-Pixel Pipeline complete in ${res.totalElapsedMs} ms: ${res.trainableAgentsTrained} trainable agents (${res.epochsPerTrainableAgent} ep) + ${res.zeroTrainingAgentsActivated} zero-train (0 ep) + ${res.manifold10T ? `${res.manifold10T.totalManifoldLabel} (${res.manifold10T.expertCount.toLocaleString()} experts · 0 token steps)` : 'PLY'} → lossless PLY (${res.pixelEncoding?.zeroLossVerified ? '0 bytes lost' : 'saved'}).`
        );
      } else if (res.error) {
        setLastTrainNote(`Pre-Pixel Pipeline error: ${res.error}`);
      }
    } finally {
      setIsTraining(false);
    }
  };

  const handleSyncPrePixelResult = async (res?: TrainBeforePixelResult | null) => {
    if (res && res.ok) {
      setTrainingAgents(res.agents);
      setTrainedCount(res.trainedCount);
      setLastPrePixelResult(res);
      if (res.harvest) {
        setPrePixelInfo({ ok: true, ...res.harvest });
      }
      setLastTrainNote(
        `Internet & Search Pixel Train complete in ${res.totalElapsedMs} ms: ${res.trainableAgentsTrained} trainable + ${res.zeroTrainingAgentsActivated} zero-train + 10.00T PLY updated.`
      );
    } else {
      await handleRefreshPrePixel();
    }
  };

  const handleResetTraining = async (
    agentId: PlaygroundAgentId | 'all',
    preset?: AetherArchitecturePresetId
  ) => {
    if (isTraining) return;
    setIsTraining(true);
    try {
      const res = await resetAetherTrainingApi(agentId, preset);
      if (res.ok) {
        setTrainingAgents(res.agents);
        setTrainedCount(res.trainedCount);
        setLastPrePixelResult(null);
        setLastTrainNote('Reset agents to default zero-training & untrained baseline mix.');
      }
    } finally {
      setIsTraining(false);
    }
  };

  const handleNewChat = () => {
    setActiveThreadId(null);
    setInput('');
    setAttachedFile(null);
    setMobileDrawerOpen(false);
  };

  const handleDeleteThread = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (activeThreadId === id) {
      setActiveThreadId(null);
    }
  };

  const handleClearAllThreads = () => {
    setThreads([]);
    setActiveThreadId(null);
    setThreadFilter('');
    setConfirmClearThreads(false);
  };

  const handleExportThreadMarkdown = () => {
    if (!activeThread || activeThread.messages.length === 0) return;
    const lines: string[] = [
      `# ${activeThread.title}`,
      `Exported: ${new Date().toISOString()}`,
      '',
    ];
    for (const msg of activeThread.messages) {
      if (msg.role === 'user') {
        lines.push('## User');
        if (msg.attachedFileName) {
          lines.push(`*Attached file: \`${msg.attachedFileName}\`*`);
        }
        lines.push(msg.content, '');
        continue;
      }
      if (msg.sweepResponses && msg.sweepResponses.length > 0) {
        lines.push(`## Competitive Arena Sweep (${msg.sweepMode ?? 'auto'})`);
        lines.push('| Rank | Agent | Judge | Total ms | Tok/s | Tools |');
        lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
        msg.sweepResponses.forEach((r, idx) => {
          const score = r.rubric?.total ?? r.qualityScore ?? 0;
          lines.push(
            `| #${idx + 1} | ${r.agentName} | ${score}/100 | ${r.totalMs} ms | ${r.tokensPerSec} | ${(r.toolsUsed ?? []).join(', ') || '—'} |`
          );
        });
        lines.push('');
        continue;
      }
      const list = msg.compareResponses ? msg.compareResponses : msg.response ? [msg.response] : [];
      if (list.length === 0) {
        lines.push('## Assistant', msg.content, '');
      } else {
        for (const r of list) {
          lines.push(`## ${r.agentName} (${r.engineBadge})`);
          if (r.toolsUsed && r.toolsUsed.length > 0) {
            lines.push(`Tools: ${r.toolsUsed.join(', ')}`);
          }
          if (r.rubric) {
            lines.push(
              `Rubric: ${r.rubric.total}/100 (Exact ${r.rubric.exactness}/25 · Rel ${r.rubric.relevance}/25 · Depth ${r.rubric.reasoningDepth}/20 · Ground ${r.rubric.grounding}/15 · Speed ${r.rubric.efficiency}/15) · ${r.totalMs} ms`
            );
          }
          if (r.thoughtProcess) {
            lines.push('', '<details><summary>Thought Trace</summary>', '', '```text', r.thoughtProcess, '```', '</details>');
          }
          lines.push('', r.content, '');
        }
      }
    }
    const safeSlug =
      activeThread.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'aether-thread';
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleAttachFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setAttachedFile({ name: file.name, content: text.slice(0, 200_000) });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const refreshTrainingStatus = async () => {
    const status = await fetchAetherTrainingStatus();
    if (status.ok) {
      setTrainingAgents(status.agents);
      setTrainedCount(status.trainedCount);
    }
  };

  const handleAdaptQuickSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (skillName.trim().length < 2 || skillProcedure.trim().length < 4) return;
    setSkillSaving(true);
    setSkillNotice('');
    try {
      const res = await adaptAsiSkill({
        name: skillName.trim(),
        domain: skillDomain,
        triggers: skillTriggers.trim(),
        procedure: skillProcedure.trim(),
        wasmKernelSource: skillWasmKernel.trim() || undefined,
      });
      if (!res.ok) {
        setSkillNotice(res.error || 'Could not adapt skill.');
        return;
      }
      if (Array.isArray(res.skills)) setAsiSkillsCount(res.skills.length);
      setSkillNotice(
        `Adapted '${res.skill?.name}' immediately (${res.skill?.wasmVerified ? 'WASM verified' : '100D PLIS indexed'}).`
      );
      setSkillName('');
      setSkillTriggers('');
      setSkillProcedure('');
      setSkillWasmKernel('');
      await refreshTrainingStatus();
    } finally {
      setSkillSaving(false);
    }
  };

  const handleDistillTurnAsSkill = async (msgId: string, promptText: string, content: string) => {
    if (!promptText.trim() || !content.trim()) return;
    const shortTitle = `Distilled: ${promptText.trim().slice(0, 48)}`;
    const res = await adaptAsiSkill({
      name: shortTitle,
      triggers: promptText
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4)
        .slice(0, 8),
      procedure: content.trim().slice(0, 12_000),
      examples: [{ prompt: promptText.trim(), solutionOutline: content.trim().slice(0, 2000) }],
    });
    if (res.ok) {
      if (Array.isArray(res.skills)) setAsiSkillsCount(res.skills.length);
      setDistilledMsgId(msgId);
      setTimeout(() => setDistilledMsgId(null), 2000);
      await refreshTrainingStatus();
    }
  };

  const handleQuickCartridgeExport = async (asPng: boolean) => {
    const res = await exportSovereignCartridgeApi();
    if (!res.ok || !res.cartridge) {
      setSkillNotice(res.error || 'Could not export cartridge.');
      return;
    }
    if (asPng) {
      const blob = await renderCartridgeToPngBlob(res.cartridge);
      if (!blob) {
        setSkillNotice('Canvas PNG export unavailable.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vhw-sovereign-cartridge.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSkillNotice(`Exported VHW1 PNG Cartridge (CRC ${res.cartridge.crc32Hex}).`);
    } else {
      const blob = new Blob([JSON.stringify(res.cartridge, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vhw-sovereign-cartridge.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSkillNotice(`Exported JSON Cartridge (${res.cartridge.stats.skillsCount} skills, CRC ${res.cartridge.crc32Hex}).`);
    }
  };

  const handleQuickCartridgeImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let payload: unknown = null;
    if (file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')) {
      const dec = await parseCartridgeFromPngFile(file);
      if (!dec.ok || !dec.cartridge) {
        setSkillNotice(dec.error || 'Invalid VHW1 PNG cartridge.');
        return;
      }
      payload = dec.cartridge;
    } else {
      try {
        payload = JSON.parse(await file.text());
      } catch {
        setSkillNotice('Invalid cartridge JSON.');
        return;
      }
    }
    const imp = await importSovereignCartridgeApi(payload);
    if (!imp.ok) {
      setSkillNotice(imp.error || 'Import failed.');
      return;
    }
    const list = await fetchAsiSkills();
    if (list.ok) setAsiSkillsCount(list.skills.length);
    await refreshTrainingStatus();
    setSkillNotice(`Imported ${imp.skillsImported ?? 0} skill(s) & ${imp.plisImported ?? 0} PLIS memories.`);
  };

  const buildThreadHistory = (msgs: PlaygroundMessage[]): ChatTurn[] =>
    msgs
      .filter((m) => m.role === 'user' || (m.role === 'assistant' && Boolean(m.content)))
      .slice(-48)
      .map((m) => ({ role: m.role, content: m.content }));

  const appendMessagesToThread = (
    threadId: string,
    title: string,
    agentId: PlaygroundAgentId,
    newMsgs: PlaygroundMessage[]
  ) => {
    setThreads((prev) => {
      const exists = prev.some((t) => t.id === threadId);
      if (exists) {
        return prev.map((t) =>
          t.id === threadId
            ? { ...t, updatedAt: Date.now(), agentId, messages: [...t.messages, ...newMsgs] }
            : t
        );
      }
      return [
        {
          id: threadId,
          title: title.slice(0, 48),
          updatedAt: Date.now(),
          agentId,
          messages: newMsgs,
        },
        ...prev,
      ];
    });
  };

  const handleStopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const handleSend = async (overridePrompt?: string, runSweepAll = false) => {
    const promptText = (overridePrompt ?? input).trim();
    if (!promptText || isGenerating) return;

    const currentThreadId = activeThreadId ?? `aether-${Date.now()}`;
    if (!activeThreadId) setActiveThreadId(currentThreadId);

    const priorHistory = activeThread ? buildThreadHistory(activeThread.messages) : [];

    const userMsg: PlaygroundMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: promptText,
      createdAt: Date.now(),
      attachedFileName: attachedFile?.name,
    };

    appendMessagesToThread(currentThreadId, promptText, selectedAgent, [userMsg]);
    if (!overridePrompt) setInput('');
    setIsGenerating(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const runOpts = {
      deepThink,
      pixelRag,
      attachedContext: attachedFile?.content,
      attachedFileName: attachedFile?.name,
      history: priorHistory,
      executionMode,
      maxNewTokens,
      signal: controller.signal,
    };

    try {
      if (runSweepAll) {
        setActiveStatusNote(
          executionMode === 'live-neural-hybrid'
            ? 'Running Competitive Arena (Live Neural + Tools across flagship agents)…'
            : `Running Competitive Arena across ${AETHER_AGENTS.length - 1} Aether & 10T PLY agents…`
        );
        const sweep = await runCompetitiveArenaSweep(promptText, runOpts);
        if (controller.signal.aborted && sweep.ranked.length === 0) return;
        const assistantMsg: PlaygroundMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: sweep.winner
            ? `Competitive Arena Winner: ${sweep.winner.agentName} (${sweep.winner.rubric?.total ?? sweep.winner.qualityScore ?? 0}/100)`
            : 'Competitive Arena completed.',
          createdAt: Date.now(),
          sweepResponses: sweep.ranked,
          sweepMode: sweep.executionMode,
        };
        appendMessagesToThread(currentThreadId, promptText, selectedAgent, [assistantMsg]);
        onProgramElapsed?.(sweep.sweepElapsedMs);
      } else if (compareMode) {
        setActiveStatusNote(
          `Competing ${AETHER_AGENTS.find((a) => a.id === selectedAgent)?.shortName} vs ${
            AETHER_AGENTS.find((a) => a.id === compareAgentB)?.shortName
          }…`
        );
        // Sequential when using host ONNX so we don't contend on single CPU pipeline
        const resA = await invokeAetherAgent(selectedAgent, promptText, runOpts);
        const resB = await invokeAetherAgent(compareAgentB, promptText, runOpts);
        const assistantMsg: PlaygroundMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: resA.content,
          createdAt: Date.now(),
          compareResponses: [resA, resB],
        };
        appendMessagesToThread(currentThreadId, promptText, selectedAgent, [assistantMsg]);
        onProgramElapsed?.(resA.totalMs + resB.totalMs);
      } else {
        setActiveStatusNote(
          selectedAgent === 'aether-10t-ply'
            ? 'Running Instant 10T PLY Decode (5,000 experts · 0-token pass)…'
            : executionMode === 'live-neural-hybrid'
            ? `Running ${AETHER_AGENTS.find((a) => a.id === selectedAgent)?.shortName} (Live Local Neural + VHW Tools)…`
            : executionMode === 'raw-neural'
            ? 'Running Raw Local ONNX baseline…'
            : `Running Instant 10T PLY Decode (5,000 experts) · ${AETHER_AGENTS.find((a) => a.id === selectedAgent)?.shortName}…`
        );
        const useSseStream = executionMode === 'fast-neuro-symbolic';
        const res = useSseStream
          ? await invokeAetherAgentStream(selectedAgent, promptText, {
              ...runOpts,
              onStage: (st) => {
                setActiveStatusNote(`[${st.stage}] ${st.elapsedMs} ms — ${st.detail}`);
              },
            })
          : await invokeAetherAgent(selectedAgent, promptText, runOpts);
        const assistantMsg: PlaygroundMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.content,
          createdAt: Date.now(),
          response: res,
        };
        appendMessagesToThread(currentThreadId, promptText, selectedAgent, [assistantMsg]);
        onProgramElapsed?.(res.totalMs);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError' && !controller.signal.aborted) {
        const assistantMsg: PlaygroundMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: `Execution interrupted: ${err?.message || 'Unexpected error'}`,
          createdAt: Date.now(),
        };
        appendMessagesToThread(currentThreadId, promptText, selectedAgent, [assistantMsg]);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsGenerating(false);
      setActiveStatusNote('');
      setAttachedFile(null);
    }
  };

  const handleRegenerate = async (userPrompt: string) => {
    await handleSend(userPrompt, false);
  };

  const groupedAgents = useMemo(() => {
    const groups: Record<string, typeof AETHER_AGENTS> = {};
    for (const a of AETHER_AGENTS) {
      if (!groups[a.category]) groups[a.category] = [];
      groups[a.category].push(a);
    }
    return Object.entries(groups);
  }, []);

  const surfaceBg = isDark ? 'bg-[#212327] text-[#ECEEF2]' : 'bg-[#FFFFFF] text-[#1A1D24]';
  const sidebarBg = isDark ? 'bg-[#191B1F] border-[#2C2F36]' : 'bg-[#F7F8FA] border-slate-200';
  const composerBg = isDark
    ? 'bg-[#2B2D35] border-[#3B3E49] text-white'
    : 'bg-[#F4F6FA] border-slate-200 text-slate-900';

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Sidebar Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <AetherLogoIcon className="w-7 h-7" />
          <span className={`font-display text-[19px] font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            aether
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setMobileDrawerOpen(false);
          }}
          aria-label="Close sidebar"
          className={`p-1.5 rounded-lg transition-colors ${
            isDark ? 'text-slate-400 hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-200'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* New Chat Button */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full py-2.5 px-3.5 rounded-xl bg-[#4D6BFE] hover:bg-[#3f5cf0] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>New chat</span>
        </button>
      </div>

      {/* Agent Roster + Quick-Jump + History */}
      <div className="flex-1 overflow-y-auto px-3 space-y-4 pb-4">
        <div>
          <div className={`px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
            Testable Agents ({AETHER_AGENTS.length})
          </div>
          <div className="space-y-3">
            {groupedAgents.map(([cat, list]) => (
              <div key={cat} className="space-y-0.5">
                <div className={`px-2 text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                  {cat}
                </div>
                {list.map((agent) => {
                  const active = selectedAgent === agent.id;
                  const tSummary = trainingAgents.find((x) => x.agentId === agent.id);
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => {
                        setSelectedAgent(agent.id);
                        setMobileDrawerOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors ${
                        active
                          ? isDark
                            ? 'bg-[#2C3348] text-cyan-200'
                            : 'bg-[#E9EEFF] text-[#2845D6]'
                          : isDark
                          ? 'text-slate-300 hover:bg-white/5'
                          : 'text-slate-700 hover:bg-slate-200/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-medium truncate">{agent.shortName}</span>
                        {tSummary?.trained && (
                          <span
                            className={`text-[10px] font-mono tabular-nums shrink-0 ${
                              tSummary.trainingMode === 'training-free'
                                ? 'text-cyan-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {tSummary.trainingMode === 'training-free'
                              ? '0ep'
                              : `${tSummary.epochsTrained}ep`}
                          </span>
                        )}
                      </div>
                      <div className={`text-[10.5px] truncate ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                        {tSummary?.trained ? tSummary.architectureTag : agent.specialty}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Studio Quick-Jump Links (closes navigation gaps across workspaces) */}
        {onNavigateTab && (
          <div>
            <div className={`px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              Aether Studio Labs
            </div>
            <div className="space-y-0.5">
              {QUICK_STUDIO_LINKS.map((link) => (
                <button
                  key={link.tab}
                  type="button"
                  onClick={() => {
                    onNavigateTab(link.tab);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                    isDark ? 'text-slate-300 hover:bg-white/5' : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <span className="truncate">{link.label}</span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Saved Chat History */}
        <div>
          <div className="px-2 pb-1.5 flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              Recent Chats ({threads.length})
            </span>
            {threads.length > 0 && (
              confirmClearThreads ? (
                <div className="flex items-center gap-1.5 text-[10.5px]">
                  <button
                    type="button"
                    onClick={handleClearAllThreads}
                    className="text-rose-400 hover:text-rose-300 font-semibold"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearThreads(false)}
                    className={isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearThreads(true)}
                  className={`text-[10.5px] transition-colors ${isDark ? 'text-slate-500 hover:text-rose-400' : 'text-slate-400 hover:text-rose-600'}`}
                >
                  Clear all
                </button>
              )
            )}
          </div>
          {threads.length > 3 && (
            <div className="px-1 pb-2">
              <div
                className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs ${
                  isDark ? 'border-[#2E323D] bg-[#16181E] text-slate-200' : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                <Search className="w-3 h-3 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={threadFilter}
                  onChange={(e) => setThreadFilter(e.target.value)}
                  placeholder="Filter chats…"
                  className="w-full bg-transparent focus:outline-none text-[11.5px] placeholder:text-slate-500"
                />
                {threadFilter && (
                  <button
                    type="button"
                    onClick={() => setThreadFilter('')}
                    aria-label="Clear filter"
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}
          {threads.length === 0 ? (
            <div className={`px-2 text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              No conversations yet.
            </div>
          ) : visibleThreads.length === 0 ? (
            <div className={`px-2 text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              No matching threads.
            </div>
          ) : (
            <div className="space-y-0.5">
              {visibleThreads.map((t) => {
                const isActive = t.id === activeThreadId;
                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      setActiveThreadId(t.id);
                      setSelectedAgent(t.agentId);
                      setMobileDrawerOpen(false);
                    }}
                    className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors ${
                      isActive
                        ? isDark
                          ? 'bg-white/10 text-white'
                          : 'bg-slate-200/90 text-slate-900 font-medium'
                        : isDark
                        ? 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                        : 'text-slate-600 hover:bg-slate-200/60'
                    }`}
                  >
                    <span className="truncate">{t.title}</span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteThread(t.id, e)}
                      aria-label="Delete thread"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-rose-400 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sidebar Footer */}
      <div className={`p-3 border-t flex items-center justify-between text-xs ${isDark ? 'border-[#2C2F36]' : 'border-slate-200'}`}>
        <span className={`font-mono text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          100% Local Aether
        </span>
        <button
          type="button"
          onClick={() => setIsDark((d) => !d)}
          className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-colors ${
            isDark
              ? 'border-[#333640] text-slate-300 hover:bg-white/5'
              : 'border-slate-200 text-slate-700 hover:bg-slate-200/70'
          }`}
        >
          {isDark ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </div>
  );

  const renderComposer = (centered: boolean) => (
    <div className={centered ? 'w-full max-w-[780px] mx-auto' : 'w-full max-w-[820px] mx-auto'}>
      {attachedFile && (
        <div
          className={`mb-2 inline-flex items-center gap-2 px-3 py-1 rounded-lg border text-xs ${
            isDark ? 'border-[#3B3E49] bg-[#2B2D35] text-cyan-200' : 'border-slate-200 bg-slate-100 text-slate-700'
          }`}
        >
          <Paperclip className="w-3.5 h-3.5" />
          <span className="truncate max-w-[260px]">{attachedFile.name}</span>
          <button
            type="button"
            onClick={() => setAttachedFile(null)}
            aria-label="Remove attached file"
            className="hover:text-rose-400"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className={`rounded-2xl border shadow-sm transition-colors ${composerBg}`}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          rows={centered ? 3 : 2}
          placeholder="Message Aether…"
          className={`w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[14.5px] focus:outline-none ${
            isDark ? 'placeholder:text-slate-500 text-white' : 'placeholder:text-slate-400 text-slate-900'
          }`}
        />
        <div className="px-3 pb-2.5 pt-1 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDeepThink((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                deepThink
                  ? 'border-[#4D6BFE] bg-[#4D6BFE]/15 text-[#4D6BFE]'
                  : isDark
                  ? 'border-[#3E424D] text-slate-300 hover:bg-white/5'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <Atom className="w-3.5 h-3.5" />
              <span>DeepThink</span>
            </button>

            <button
              type="button"
              onClick={() => setPixelRag((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                pixelRag
                  ? 'border-[#4D6BFE] bg-[#4D6BFE]/15 text-[#4D6BFE]'
                  : isDark
                  ? 'border-[#3E424D] text-slate-300 hover:bg-white/5'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Search · Pixel-RAG</span>
            </button>

            <button
              type="button"
              disabled={!input.trim() || isGenerating}
              onClick={() => void handleSend(undefined, true)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                isDark
                  ? 'border-[#3E424D] text-cyan-300 hover:bg-white/5'
                  : 'border-slate-300 text-indigo-700 hover:bg-slate-200/70'
              }`}
              title="Compete agents head-to-head and rank with the 5-Rubric Judge"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Compete All</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.json,.ts,.tsx,.js,.py,.vhw,.ae,.csv"
              onChange={handleAttachFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach file"
              className={`p-2 rounded-lg transition-colors ${
                isDark ? 'text-slate-400 hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-200'
              }`}
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {isGenerating ? (
              <button
                type="button"
                onClick={handleStopGeneration}
                aria-label="Stop generation"
                title="Stop generation"
                className="w-8 h-8 rounded-lg bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!input.trim()}
                onClick={() => void handleSend()}
                aria-label="Send message"
                className="w-8 h-8 rounded-lg bg-[#4D6BFE] hover:bg-[#3f5cf0] disabled:opacity-40 text-white flex items-center justify-center transition-colors"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderSingleResponseCard = (
    res: PlaygroundAgentResponse,
    msgId: string,
    prevUserPrompt?: string
  ) => (
    <div className="flex-1 min-w-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-2 text-xs">
        <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
          {res.agentName}
        </span>
        <span className={isDark ? 'text-slate-600' : 'text-slate-300'}>·</span>
        <span className={`font-mono text-[11px] ${isDark ? 'text-cyan-300' : 'text-indigo-700'}`}>
          {res.engineBadge}
        </span>
        {res.toolsUsed && res.toolsUsed.length > 0 && (
          <>
            <span className={isDark ? 'text-slate-600' : 'text-slate-300'}>·</span>
            <span
              className={`font-mono text-[11px] ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}
              title={res.toolsUsed.join(', ')}
            >
              Tools: {res.toolsUsed.slice(0, 3).join(' · ')}
              {res.toolsUsed.length > 3 ? ` +${res.toolsUsed.length - 3}` : ''}
            </span>
          </>
        )}
        {res.skillsUsed && res.skillsUsed.length > 0 && (
          <>
            <span className={isDark ? 'text-slate-600' : 'text-slate-300'}>·</span>
            <span
              className={`font-mono text-[11px] ${isDark ? 'text-amber-300' : 'text-amber-700'}`}
              title={res.skillsUsed.map((s) => `${s.name} (${Math.round(s.similarity * 100)}%)`).join(', ')}
            >
              Skills: {res.skillsUsed.map((s) => s.name.split('&')[0].trim()).slice(0, 2).join(' · ')}
            </span>
          </>
        )}
      </div>

      {res.archTrace && (
        <div
          className={`mb-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono tabular-nums ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          <span className={isDark ? 'text-cyan-300' : 'text-indigo-700'}>
            {res.archTrace.architectureTag}
          </span>
          <span>·</span>
          <span>{res.archTrace.reaTier}</span>
          <span>·</span>
          <span>PILS Δ={res.archTrace.pilsResidual.toFixed(2)}</span>
          <span>·</span>
          <span>
            Jev {res.archTrace.jevPredictedDomain} ({Math.round(res.archTrace.jevConfidence * 100)}%)
          </span>
          {res.archTrace.plisInstantHit && (
            <>
              <span>·</span>
              <span className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
                PLIS Instant Hit ({Math.round(res.archTrace.plisSimilarity * 100)}%)
              </span>
            </>
          )}
          <span>·</span>
          <span>
            {res.archTrace.trainingMode === 'training-free'
              ? `Zero-Training (0 ep) · Hopfield E=${res.archTrace.hopfieldEnergy.toFixed(2)}`
              : res.archTrace.trained
              ? `Trained ${res.archTrace.epochsTrained} ep · Pre-Pixel`
              : 'Untrained'}
          </span>
        </div>
      )}

      {res.archTrace?.plyElimination10T && (
        <div
          className={`mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums ${
            isDark ? 'text-slate-400' : 'text-slate-600'
          }`}
        >
          <span className={isDark ? 'text-cyan-300 font-medium' : 'text-indigo-700 font-medium'}>
            10.00T Manifold
          </span>
          <span>·</span>
          <span>
            5,000 -&gt; {res.archTrace.plyElimination10T.stage1OctreeSurvivors} -&gt; Top-
            {res.archTrace.plyElimination10T.activeExpertsDecoded} ({res.archTrace.plyElimination10T.eliminationPrunedPct}% pruned in{' '}
            {res.archTrace.plyElimination10T.decodeElapsedMs}ms)
          </span>
          <span>·</span>
          <span>PLY[{res.archTrace.plyElimination10T.queryVoxel.join(',')}]</span>
          {res.archTrace.plyElimination10T.decodedExperts.length > 0 && (
            <>
              <span>·</span>
              <span className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
                {res.archTrace.plyElimination10T.decodedExperts
                  .slice(0, 3)
                  .map((e) => e.expertCode)
                  .join(', ')}
              </span>
            </>
          )}
        </div>
      )}

      {res.thoughtProcess && (
        <ThoughtAccordion
          thought={res.thoughtProcess}
          durationMs={res.thoughtDurationMs}
          isDark={isDark}
        />
      )}

      <MessageMarkdown content={res.content} isDark={isDark} onOpenInIde={onOpenCodeInIde} />

      <RubricStrip response={res} isDark={isDark} />

      <div
        className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums ${
          isDark ? 'text-slate-400' : 'text-slate-500'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span>{res.totalMs} ms</span>
          <span>·</span>
          <span>{res.tokensPerSec} tok/s</span>
          {res.usedLiveNeural && (
            <>
              <span>·</span>
              <span className={isDark ? 'text-cyan-300' : 'text-indigo-600'}>Live Neural</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {prevUserPrompt && res.content.length > 20 && (
            <button
              type="button"
              onClick={() => void handleDistillTurnAsSkill(msgId, prevUserPrompt, res.content)}
              className={`px-2 py-1 rounded text-[11px] font-medium hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 ${
                distilledMsgId === msgId
                  ? 'text-emerald-400'
                  : isDark
                  ? 'text-slate-400 hover:text-cyan-300'
                  : 'text-slate-500 hover:text-indigo-700'
              }`}
              title="Distill this solution permanently as an active ASI adaptive skill"
            >
              {distilledMsgId === msgId ? 'Skill Adapted' : '+ Save Skill'}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleCopy(msgId, res.content)}
            className={`p-1 rounded hover:bg-white/10 transition-colors ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
            title="Copy response"
          >
            {copiedId === msgId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          {prevUserPrompt && (
            <button
              type="button"
              onClick={() => void handleRegenerate(prevUserPrompt)}
              className={`p-1 rounded hover:bg-white/10 transition-colors ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
              title="Regenerate response"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const renderComparePair = (pair: [PlaygroundAgentResponse, PlaygroundAgentResponse], msgId: string) => {
    const [a, b] = pair;
    const scoreA = a.rubric?.total ?? a.qualityScore ?? 0;
    const scoreB = b.rubric?.total ?? b.qualityScore ?? 0;
    const winner = scoreA === scoreB ? (a.totalMs <= b.totalMs ? a : b) : scoreA > scoreB ? a : b;
    const margin = Math.abs(scoreA - scoreB);

    return (
      <div className="space-y-3">
        {/* Competitive Arena Verdict Banner */}
        <div
          className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
            isDark
              ? 'border-[#3A4360] bg-[#1E2436] text-slate-200'
              : 'border-indigo-200 bg-indigo-50/70 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Arena Winner:{' '}
              <strong className={isDark ? 'text-white' : 'text-indigo-950'}>{winner.agentName}</strong>
            </span>
          </div>
          <div className="font-mono tabular-nums text-[11px]">
            {scoreA}/100 vs {scoreB}/100 {margin > 0 ? `(+${margin} pts)` : '(speed tiebreak)'}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {pair.map((res, idx) => {
            const isWin = res.agentId === winner.agentId && idx === (winner === a ? 0 : 1);
            return (
              <div
                key={`${msgId}-${idx}`}
                className={`rounded-xl border p-4 ${
                  isWin
                    ? isDark
                      ? 'border-[#4D6BFE]/60 bg-[#1B1D24]'
                      : 'border-indigo-300 bg-white'
                    : isDark
                    ? 'border-[#333640] bg-[#1B1D23]'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                {renderSingleResponseCard(res, `${msgId}-${idx}`)}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={`w-full flex-1 min-h-0 flex overflow-hidden ${surfaceBg}`}>
      {/* Desktop Sidebar */}
      {sidebarOpen && (
        <aside className={`hidden md:flex w-[272px] shrink-0 flex-col border-r ${sidebarBg}`}>
          {renderSidebarContent()}
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className={`w-[280px] max-w-[85vw] h-full border-r shadow-2xl ${sidebarBg}`}>
            {renderSidebarContent()}
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}

      {/* Main Chat Pane */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Control Bar */}
        <div
          className={`min-h-14 px-3 sm:px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            isDark ? 'border-[#2C2F36] bg-[#212327]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className={`hidden md:inline-flex p-1.5 rounded-lg transition-colors ${
                  isDark ? 'text-slate-400 hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <Menu className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className={`md:hidden p-1.5 rounded-lg transition-colors ${
                isDark ? 'text-slate-400 hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>

            <select
              aria-label="Select primary Aether agent"
              value={selectedAgent}
              onChange={(e) => setSelectedAgent(e.target.value as PlaygroundAgentId)}
              className={`text-xs sm:text-sm font-medium rounded-lg border px-2.5 py-1.5 max-w-[230px] sm:max-w-[270px] truncate ${
                isDark
                  ? 'bg-[#2B2D35] border-[#3B3E49] text-white'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            >
              {AETHER_AGENTS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.shortName} · {a.specialty}
                </option>
              ))}
            </select>

            {compareMode && (
              <>
                <span className="text-xs text-slate-400 font-mono">vs</span>
                <select
                  aria-label="Select compare agent B"
                  value={compareAgentB}
                  onChange={(e) => setCompareAgentB(e.target.value as PlaygroundAgentId)}
                  className={`text-xs sm:text-sm font-medium rounded-lg border px-2.5 py-1.5 max-w-[210px] truncate ${
                    isDark
                      ? 'bg-[#2B2D35] border-[#3B3E49] text-cyan-200'
                      : 'bg-slate-50 border-slate-300 text-indigo-700'
                  }`}
                >
                  {AETHER_AGENTS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.shortName}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              aria-label="Select execution mode"
              value={executionMode}
              onChange={(e) => setExecutionMode(e.target.value as ExecutionMode)}
              className={`text-xs font-medium rounded-lg border px-2.5 py-1.5 ${
                isDark
                  ? 'bg-[#2B2D35] border-[#3B3E49] text-cyan-200'
                  : 'bg-slate-50 border-slate-300 text-indigo-800'
              }`}
            >
              <option value="live-neural-hybrid">Live Neural + VHW Tools</option>
              <option value="fast-neuro-symbolic">Instant 10T PLY (5,000 Experts · &lt;1ms)</option>
              <option value="raw-neural">Raw Neural Baseline</option>
            </select>

            <select
              aria-label="Token output budget"
              value={maxNewTokens}
              onChange={(e) => setMaxNewTokens(Number(e.target.value))}
              className={`text-xs font-mono rounded-lg border px-2 py-1.5 ${
                isDark
                  ? 'bg-[#2B2D35] border-[#3B3E49] text-emerald-300'
                  : 'bg-slate-50 border-slate-300 text-emerald-800'
              }`}
              title="Select max token ceiling or Unrestricted ASI mode"
            >
              <option value={0}>Unrestricted (Full)</option>
              <option value={512}>512 tok</option>
              <option value={1024}>1,024 tok</option>
              <option value={2048}>2,048 tok</option>
              <option value={4096}>4,096 tok</option>
              <option value={8192}>8,192 tok</option>
              <option value={16384}>16,384 tok</option>
            </select>

            <button
              type="button"
              onClick={() => setSkillDrawerOpen((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                skillDrawerOpen
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                  : isDark
                  ? 'border-[#3B3E49] text-slate-200 hover:bg-white/5'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
              title="Live 0-hindrance ASI skill adaptation"
            >
              <Atom className="w-3.5 h-3.5" />
              <span>Skills</span>
              <span className="font-mono text-[11px] tabular-nums opacity-80">{asiSkillsCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setTrainingPanelOpen((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                trainingPanelOpen
                  ? 'border-[#4D6BFE] bg-[#4D6BFE]/15 text-[#4D6BFE]'
                  : isDark
                  ? 'border-[#3B3E49] text-slate-200 hover:bg-white/5'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Train &amp; Arch</span>
              <span className="font-mono text-[11px] tabular-nums opacity-80">
                {trainedCount}/{AETHER_AGENTS.length}
              </span>
            </button>

            {!trainingPanelOpen && activeThread && activeThread.messages.length > 0 && (
              <button
                type="button"
                onClick={handleExportThreadMarkdown}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isDark
                    ? 'border-[#3B3E49] text-slate-300 hover:bg-white/5'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
                title="Export thread transcript as Markdown"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export .md</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCompareMode((c) => !c)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                compareMode
                  ? 'border-[#4D6BFE] bg-[#4D6BFE]/15 text-[#4D6BFE]'
                  : isDark
                  ? 'border-[#3B3E49] text-slate-300 hover:bg-white/5'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Compare</span>
            </button>
          </div>
        </div>

        {/* Dedicated PLIS · PILS · NCM · JEPA · Jev · REA Architecture & Training Lab OR Chat Workspace */}
        {trainingPanelOpen ? (
          <AetherTrainingPanel
            isDark={isDark}
            selectedAgent={selectedAgent}
            onSelectAgent={(id) => setSelectedAgent(id)}
            trainingAgents={trainingAgents}
            trainedCount={trainedCount}
            totalAgents={AETHER_AGENTS.length}
            isTraining={isTraining}
            lastTrainNote={lastTrainNote}
            prePixelInfo={prePixelInfo}
            lastPrePixelResult={lastPrePixelResult}
            onRefreshPrePixel={handleRefreshPrePixel}
            onSyncPrePixelResult={handleSyncPrePixelResult}
            onTrainAgent={handleTrainAgents}
            onRunTrainBeforePixel={handleRunTrainBeforePixel}
            onResetTraining={handleResetTraining}
            onProbeInChat={(probeText, agent) => {
              if (agent) setSelectedAgent(agent);
              setTrainingPanelOpen(false);
              void handleSend(probeText, false);
            }}
            onClose={() => setTrainingPanelOpen(false)}
          />
        ) : !activeThread || activeThread.messages.length === 0 ? (
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-4 py-8 overflow-y-auto">
            <div className="w-full max-w-[780px] space-y-6">
              <div className="flex flex-col items-center text-center space-y-2.5">
                <div className="flex items-center gap-3">
                  <AetherLogoIcon className="w-10 h-10" />
                  <h1 className={`font-display text-2xl sm:text-[28px] font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Hi, I&apos;m Aether.
                  </h1>
                </div>
                <p className={`text-sm max-w-xl ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  10T-parameter 5,000-expert 3D PLY elimination decoding paired with live local neural inference, quantum, post-quantum crypto, code sandbox, and exact VHW engines.
                </p>
              </div>

              {renderComposer(true)}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {STARTER_PROMPTS.map((sp) => (
                  <button
                    key={sp.title}
                    type="button"
                    onClick={() => void handleSend(sp.prompt)}
                    className={`text-left p-3 rounded-xl border transition-colors ${
                      isDark
                        ? 'border-[#323540] bg-[#262830]/70 hover:bg-[#2E313B] text-slate-200'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#4D6BFE] mb-0.5">{sp.title}</div>
                    <div className={`text-xs line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {sp.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
              <div className="max-w-[840px] mx-auto space-y-6">
                {activeThread.messages.map((msg, mIdx) => {
                  const prevUser = mIdx > 0 && activeThread.messages[mIdx - 1].role === 'user'
                    ? activeThread.messages[mIdx - 1].content
                    : undefined;

                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[14.5px] leading-relaxed ${
                            isDark ? 'bg-[#30333D] text-white' : 'bg-[#EFF3FF] text-slate-900'
                          }`}
                        >
                          {msg.attachedFileName && (
                            <div className="text-[11px] font-mono text-cyan-400 mb-1 flex items-center gap-1">
                              <Paperclip className="w-3 h-3" />
                              {msg.attachedFileName}
                            </div>
                          )}
                          <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                        </div>
                      </div>
                    );
                  }

                  // Competitive Arena Sweep Ranked Leaderboard
                  if (msg.sweepResponses && msg.sweepResponses.length > 0) {
                    const winner = msg.sweepResponses[0];
                    return (
                      <div key={msg.id} className="space-y-3">
                        <div
                          className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 ${
                            isDark
                              ? 'border-[#3A4360] bg-[#1D2335]'
                              : 'border-indigo-200 bg-indigo-50/70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 text-sm font-semibold">
                            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                              Competitive Arena Winner:{' '}
                              <span className={isDark ? 'text-cyan-300' : 'text-indigo-700'}>
                                {winner.agentName}
                              </span>
                            </span>
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-400">
                            Top Score {winner.rubric?.total ?? winner.qualityScore ?? 0}/100 ·{' '}
                            {msg.sweepResponses.length} agents ranked
                          </div>
                        </div>

                        <div
                          className={`rounded-xl border overflow-hidden ${
                            isDark ? 'border-[#333640] bg-[#1B1D23]' : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr
                                  className={`border-b font-mono text-[11px] ${
                                    isDark
                                      ? 'border-[#2E313B] bg-[#22242C] text-slate-400'
                                      : 'border-slate-200 bg-slate-50 text-slate-600'
                                  }`}
                                >
                                  <th className="py-2 px-3">Rank</th>
                                  <th className="py-2 px-3">Agent</th>
                                  <th className="py-2 px-3">Judge</th>
                                  <th className="py-2 px-3">Exact / Rel / Depth</th>
                                  <th className="py-2 px-3">Latency</th>
                                  <th className="py-2 px-3">Inspect</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {msg.sweepResponses.map((r, rIdx) => {
                                  const key = `${msg.id}-${r.agentId}`;
                                  const isExpanded = expandedSweepKey === key;
                                  const totalScore = r.rubric?.total ?? r.qualityScore ?? 0;
                                  return (
                                    <React.Fragment key={key}>
                                      <tr
                                        onClick={() => setExpandedSweepKey(isExpanded ? null : key)}
                                        className={`cursor-pointer transition-colors ${
                                          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'
                                        }`}
                                      >
                                        <td className="py-2.5 px-3 font-mono font-semibold tabular-nums">
                                          #{rIdx + 1}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <div className="font-medium">{r.agentName}</div>
                                          <div className="text-[10.5px] font-mono text-slate-400">
                                            {r.engineBadge}
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3 font-mono font-semibold tabular-nums text-cyan-400">
                                          {totalScore}/100
                                        </td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-400">
                                          {r.rubric
                                            ? `${r.rubric.exactness} / ${r.rubric.relevance} / ${r.rubric.reasoningDepth}`
                                            : '—'}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums">
                                          {r.totalMs} ms
                                        </td>
                                        <td className="py-2.5 px-3 text-[#4D6BFE]">
                                          {isExpanded ? 'Hide' : 'View'}
                                        </td>
                                      </tr>
                                      {isExpanded && (
                                        <tr>
                                          <td
                                            colSpan={6}
                                            className={`p-4 ${
                                              isDark ? 'bg-[#17191F]' : 'bg-slate-50'
                                            }`}
                                          >
                                            {renderSingleResponseCard(r, key)}
                                          </td>
                                        </tr>
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // Side-by-Side Compare
                  if (msg.compareResponses) {
                    return <div key={msg.id}>{renderComparePair(msg.compareResponses, msg.id)}</div>;
                  }

                  // Standard Single Assistant Message
                  return (
                    <div key={msg.id} className="flex items-start gap-3">
                      <div className="pt-0.5 shrink-0">
                        <AetherLogoIcon className="w-7 h-7" />
                      </div>
                      {msg.response ? (
                        renderSingleResponseCard(msg.response, msg.id, prevUser)
                      ) : (
                        <div className="flex-1 min-w-0">
                          <MessageMarkdown content={msg.content} isDark={isDark} onOpenInIde={onOpenCodeInIde} />
                        </div>
                      )}
                    </div>
                  );
                })}

                {isGenerating && (
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                    <div className="flex items-center gap-3">
                      <AetherLogoIcon className="w-7 h-7 animate-pulse" />
                      <div className="flex items-center gap-2 font-mono">
                        <Layers className="w-3.5 h-3.5 text-[#4D6BFE] animate-spin" />
                        <span>{activeStatusNote || 'Aether is thinking…'}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleStopGeneration}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                        isDark
                          ? 'border-rose-500/40 text-rose-300 hover:bg-rose-500/10'
                          : 'border-rose-300 text-rose-700 hover:bg-rose-50'
                      }`}
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {skillDrawerOpen && (
              <div
                className={`mx-4 sm:mx-6 mb-2 rounded-xl border p-3.5 space-y-2.5 ${
                  isDark ? 'bg-[#191C22] border-[#343947] text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <Atom className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Instant 0-Hindrance Skill Adaptation ({asiSkillsCount} active skills)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleQuickCartridgeExport(false)}
                      className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 ${
                        isDark ? 'border-[#3A3F50] hover:border-cyan-500/50 text-slate-200' : 'border-slate-300 hover:border-indigo-400 text-slate-700'
                      }`}
                    >
                      <Download className="w-3 h-3" />
                      <span>JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleQuickCartridgeExport(true)}
                      className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 ${
                        isDark ? 'border-[#3A3F50] hover:border-cyan-500/50 text-slate-200' : 'border-slate-300 hover:border-indigo-400 text-slate-700'
                      }`}
                    >
                      <Download className="w-3 h-3" />
                      <span>PNG</span>
                    </button>
                    <label
                      className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                        isDark ? 'border-[#3A3F50] hover:border-emerald-500/50 text-slate-200' : 'border-slate-300 hover:border-emerald-500 text-slate-700'
                      }`}
                    >
                      <Upload className="w-3 h-3" />
                      <span>Import</span>
                      <input
                        type="file"
                        accept=".json,.png,application/json,image/png"
                        onChange={(e) => void handleQuickCartridgeImport(e)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setSkillDrawerOpen(false)}
                      aria-label="Close skill drawer"
                      className="p-1 rounded hover:bg-white/10 text-slate-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <form onSubmit={(e) => void handleAdaptQuickSkill(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={skillName}
                    onChange={(e) => setSkillName(e.target.value)}
                    placeholder="Skill name (e.g. Lock-Free Ring Buffer Synthesizer)"
                    className={`sm:col-span-4 text-xs rounded-lg border px-2.5 py-1.5 ${
                      isDark ? 'bg-[#13151A] border-[#323644] text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                  <select
                    aria-label="Skill domain"
                    value={skillDomain}
                    onChange={(e) => setSkillDomain(e.target.value as AetherDomain)}
                    className={`sm:col-span-3 text-xs rounded-lg border px-2 py-1.5 ${
                      isDark ? 'bg-[#13151A] border-[#323644] text-white' : 'bg-white border-slate-300'
                    }`}
                  >
                    <option value="general-reasoning">General Reasoning</option>
                    <option value="math-symbolic">Math &amp; Symbolic</option>
                    <option value="code-security">Code &amp; Security</option>
                    <option value="architecture-plis">VHW &amp; Architecture</option>
                    <option value="quantum-science">Physics &amp; Quantum</option>
                    <option value="crypto-zk">Crypto &amp; ZK Proofs</option>
                    <option value="audio-hardware">Hardware &amp; Telecom</option>
                    <option value="long-context">Unbounded Synthesis</option>
                  </select>
                  <input
                    type="text"
                    value={skillTriggers}
                    onChange={(e) => setSkillTriggers(e.target.value)}
                    placeholder="Triggers (comma-separated: ringbuffer, spsc, atomic)"
                    className={`sm:col-span-5 text-xs rounded-lg border px-2.5 py-1.5 ${
                      isDark ? 'bg-[#13151A] border-[#323644] text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                  <input
                    type="text"
                    value={skillProcedure}
                    onChange={(e) => setSkillProcedure(e.target.value)}
                    placeholder="Full reasoning procedure / exact knowledge / invariant rules…"
                    className={`sm:col-span-7 text-xs rounded-lg border px-2.5 py-1.5 ${
                      isDark ? 'bg-[#13151A] border-[#323644] text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                  <input
                    type="text"
                    value={skillWasmKernel}
                    onChange={(e) => setSkillWasmKernel(e.target.value)}
                    placeholder="Optional Aether WASM fn: fn next_pow2(n) -> ..."
                    className={`sm:col-span-3 text-xs font-mono rounded-lg border px-2.5 py-1.5 ${
                      isDark ? 'bg-[#13151A] border-[#323644] text-cyan-200' : 'bg-white border-slate-300'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={skillSaving || skillName.trim().length < 2 || skillProcedure.trim().length < 4}
                    className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-[#4D6BFE] hover:bg-[#3f5cf0] disabled:opacity-40 text-white text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    {skillSaving ? 'Adapting…' : 'Adapt Live'}
                  </button>
                </form>
                {skillNotice && (
                  <div className="text-[11px] font-mono text-emerald-400">{skillNotice}</div>
                )}
              </div>
            )}

            {/* Sticky Bottom Composer */}
            <div className={`px-4 sm:px-6 pb-4 pt-2 shrink-0 ${isDark ? 'bg-[#212327]' : 'bg-white'}`}>
              {renderComposer(false)}
              <div className={`text-center text-[11px] mt-2 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                Aether runs 100% locally (Unrestricted ASI Tokens · Adaptive Skill Matrix · VHW Real Tools · Isolated Sandbox). Verify critical outputs.
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
