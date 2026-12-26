import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Square,
  RotateCcw,
  Trash2,
  SlidersHorizontal,
  Copy,
  Check,
  Cpu,
  Zap,
  FileText,
  Sparkles,
  Download,
} from 'lucide-react';
import {
  abortBrowserLlm,
  generateBrowserLlm,
  loadBrowserLlm,
  probeBrowserWebGpuSupport,
  streamHostLocalLlmChat,
  type InstalledLocalRunner,
} from '../engine/vhwLlmEngine';
import {
  buildBoundedChatHistory,
  DEFAULT_REAL_SYSTEM_PROMPT,
  normalizeGenerationParams,
  splitMessageSegments,
  type RealChatMessage,
} from '../engine/realLlmChatLogic';
import {
  ALL_OPEN_LLM_CATALOG,
  isValidOnnxDtype,
  type AllOnnxDtype,
} from '../engine/vhwSuperInference';

interface RealLlmLiveChatStudioProps {
  runners: InstalledLocalRunner[];
  selectedRunnerKey: string;
  onSelectRunnerKey: (key: string) => void;
  onProgramElapsed?: (ms: number) => void;
}

type AccelerationEngine = 'host-avx2' | 'browser-webgpu';

const STARTER_PROMPTS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Full TypeScript Code',
    prompt:
      'Write a complete, production-ready TypeScript LRU Cache class with O(1) get/put, TTL expiration support, and brief usage examples.',
  },
  {
    label: 'System Architecture',
    prompt:
      'Design a fault-tolerant distributed job queue architecture. Explain partitioning, retries with exponential backoff, idempotency keys, and dead-letter queues.',
  },
  {
    label: 'Deep Technical Explain',
    prompt:
      'Explain how Transformer KV-caching and Grouped-Query Attention (GQA) reduce memory bandwidth during autoregressive LLM decoding.',
  },
  {
    label: 'Debug Async Race',
    prompt:
      'Why do React useEffect fetch calls sometimes display stale data when a user types quickly, and how do you fix it cleanly using AbortController?',
  },
];

export const RealLlmLiveChatStudio: React.FC<RealLlmLiveChatStudioProps> = ({
  runners,
  selectedRunnerKey,
  onSelectRunnerKey,
  onProgramElapsed,
}) => {
  const [engine, setEngine] = useState<AccelerationEngine>('host-avx2');
  const [browserDeviceCap, setBrowserDeviceCap] = useState<'webgpu' | 'wasm' | 'checking'>('checking');
  const [browserModelRepo, setBrowserModelRepo] = useState<string>(
    'onnx-community/Qwen2.5-0.5B-Instruct'
  );
  const [browserModelDtype, setBrowserModelDtype] = useState<AllOnnxDtype>('q4f16');
  const [browserLoadedKey, setBrowserLoadedKey] = useState<string>('');
  const [browserLoadProgress, setBrowserLoadProgress] = useState<string>('');

  const [messages, setMessages] = useState<RealChatMessage[]>([]);
  const [input, setInput] = useState<string>('');
  const [systemPrompt, setSystemPrompt] = useState<string>(DEFAULT_REAL_SYSTEM_PROMPT);
  const [documentText, setDocumentText] = useState<string>('');
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showDocAttach, setShowDocAttach] = useState<boolean>(false);
  const [enableVhwGrounding, setEnableVhwGrounding] = useState<boolean>(false);

  const [maxNewTokens, setMaxNewTokens] = useState<number>(768);
  const [temperature, setTemperature] = useState<number>(0.6);
  const [topP, setTopP] = useState<number>(0.9);
  const [repetitionPenalty, setRepetitionPenalty] = useState<number>(1.12);

  const [streaming, setStreaming] = useState<boolean>(false);
  const [liveStats, setLiveStats] = useState<{
    tokens: number;
    tokensPerSec: number;
    ttftMs: number;
    engineLabel: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortCtrlRef = useRef<AbortController | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const activeHostRunner =
    runners.find((r) => `${r.repoId}::${r.dtype}` === selectedRunnerKey) || runners[0] || null;

  useEffect(() => {
    let active = true;
    void probeBrowserWebGpuSupport().then((cap) => {
      if (active) setBrowserDeviceCap(cap);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const box = chatScrollRef.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }, [messages, streaming]);

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      // ignore clipboard denial in headless contexts
    }
  };

  const handleStop = () => {
    if (engine === 'host-avx2') {
      abortCtrlRef.current?.abort();
    } else {
      abortBrowserLlm();
    }
  };

  const sendMessage = async (overrideText?: string, baseHistoryOverride?: RealChatMessage[]) => {
    const promptText = (overrideText ?? input).trim();
    if (!promptText || streaming) return;

    if (engine === 'host-avx2' && !activeHostRunner) {
      setError('No local ONNX model installed on host yet. Install one below or switch to Browser WebGPU.');
      return;
    }

    setError(null);
    const baseHistory = baseHistoryOverride ?? messages;
    const userMsg: RealChatMessage = {
      id: `u_${Date.now().toString(36)}`,
      role: 'user',
      content: promptText,
      createdAt: Date.now(),
    };
    const assistantId = `a_${(Date.now() + 1).toString(36)}`;
    const assistantPlaceholder: RealChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
    };

    const nextHistory = [...baseHistory, userMsg];
    setMessages([...nextHistory, assistantPlaceholder]);
    if (!overrideText) setInput('');
    setStreaming(true);

    const params = normalizeGenerationParams({
      maxNewTokens,
      temperature,
      topP,
      repetitionPenalty,
    });

    try {
      if (engine === 'host-avx2' && activeHostRunner) {
        const ctrl = new AbortController();
        abortCtrlRef.current = ctrl;
        setLiveStats({
          tokens: 0,
          tokensPerSec: 0,
          ttftMs: 0,
          engineLabel: `Host 4-Core AVX2 · ${activeHostRunner.repoId.split('/').pop()} (${activeHostRunner.dtype})`,
        });

        let streamedText = '';
        let resolvedRepo = activeHostRunner.repoId;
        let resolvedDtype = activeHostRunner.dtype;

        const doneEv = await streamHostLocalLlmChat(
          {
            repoId: activeHostRunner.repoId,
            dtype: activeHostRunner.dtype,
            systemPrompt,
            messages: nextHistory
              .filter((m): m is RealChatMessage & { role: 'user' | 'assistant' } => m.role !== 'system')
              .map((m) => ({ role: m.role, content: m.content })),
            documentText: documentText.trim() || undefined,
            enableVhwGrounding,
            maxNewTokens: params.maxNewTokens,
            temperature: params.temperature,
            topP: params.topP,
            repetitionPenalty: params.repetitionPenalty,
          },
          {
            onMeta: (meta) => {
              resolvedRepo = meta.repoId;
              resolvedDtype = isValidOnnxDtype(meta.dtype) ? meta.dtype : resolvedDtype;
              setLiveStats({
                tokens: 0,
                tokensPerSec: 0,
                ttftMs: 0,
                engineLabel: `Host ${meta.threads}-Core AVX2 · ${meta.repoId.split('/').pop()} (${meta.dtype})`,
              });
            },
            onToken: (ev) => {
              streamedText += ev.delta;
              setLiveStats((prev) => ({
                tokens: ev.tokensGenerated,
                tokensPerSec: ev.tokensPerSec,
                ttftMs: ev.ttftMs,
                engineLabel: prev?.engineLabel || 'Host 4-Core AVX2',
              }));
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: streamedText } : m))
              );
            },
          },
          ctrl.signal
        );

        const finalText = doneEv.text || streamedText;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: finalText,
                  meta: {
                    model: resolvedRepo,
                    dtype: resolvedDtype,
                    engine: 'host-avx2',
                    tokensGenerated: doneEv.tokensGenerated,
                    tokensPerSec: doneEv.tokensPerSec,
                    ttftMs: doneEv.ttftMs,
                    elapsedMs: doneEv.elapsedMs,
                    stoppedEarly: doneEv.stoppedEarly,
                  },
                }
              : m
          )
        );
        onProgramElapsed?.(doneEv.elapsedMs);
      } else {
        // Browser Native WebGPU / WASM Full-Speed Path (runs directly on user's own GPU!)
        const wantKey = `${browserModelRepo}::${browserModelDtype}`;
        let resolvedDevice: 'webgpu' | 'wasm' = browserDeviceCap === 'webgpu' ? 'webgpu' : 'wasm';
        if (!browserLoadedKey.startsWith(wantKey)) {
          setBrowserLoadProgress(`Loading ${browserModelRepo} (${browserModelDtype}) onto your device…`);
          const loaded = await loadBrowserLlm(
            browserModelRepo,
            browserModelDtype,
            'auto',
            (info) => {
              if (info?.file && typeof info.progress === 'number') {
                setBrowserLoadProgress(`${info.file}: ${info.progress.toFixed(0)}%`);
              } else if (info?.status) {
                setBrowserLoadProgress(String(info.status));
              }
            }
          );
          resolvedDevice = loaded.device;
          setBrowserLoadedKey(`${loaded.repoId}::${loaded.dtype}::${loaded.device}`);
          setBrowserLoadProgress('');
        } else {
          resolvedDevice = browserLoadedKey.endsWith('::webgpu') ? 'webgpu' : 'wasm';
        }

        const engineLabel =
          resolvedDevice === 'webgpu'
            ? `Browser WebGPU (Your GPU) · ${browserModelRepo.split('/').pop()} (${browserModelDtype})`
            : `Browser WASM SIMD · ${browserModelRepo.split('/').pop()} (${browserModelDtype})`;

        setLiveStats({ tokens: 0, tokensPerSec: 0, ttftMs: 0, engineLabel });

        const bounded = buildBoundedChatHistory(
          documentText.trim()
            ? `${systemPrompt}\n\nAttached Context:\n${documentText.slice(0, 6000)}`
            : systemPrompt,
          nextHistory
            .filter((m): m is RealChatMessage & { role: 'user' | 'assistant' } => m.role !== 'system')
            .map((m) => ({ role: m.role, content: m.content })),
          14_000
        );

        const gen = await generateBrowserLlm(
          promptText,
          {
            messages: bounded,
            maxNewTokens: params.maxNewTokens,
            temperature: params.temperature,
            topP: params.topP,
            repetitionPenalty: params.repetitionPenalty,
          },
          (_delta, full, stats) => {
            if (stats) {
              setLiveStats({
                tokens: stats.tokens,
                tokensPerSec: stats.tokensPerSec,
                ttftMs: stats.ttftMs,
                engineLabel,
              });
            }
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: full } : m))
            );
          }
        );

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: gen.text,
                  meta: {
                    model: browserModelRepo,
                    dtype: browserModelDtype,
                    engine: resolvedDevice === 'webgpu' ? 'browser-webgpu' : 'browser-wasm',
                    tokensGenerated: gen.tokens,
                    tokensPerSec: gen.tokensPerSec,
                    ttftMs: gen.ttftMs,
                    elapsedMs: gen.elapsedMs,
                    stoppedEarly: gen.stoppedEarly,
                  },
                }
              : m
          )
        );
        onProgramElapsed?.(gen.elapsedMs);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Real LLM streaming failed';
      setError(msg);
      setMessages((prev) =>
        prev.filter((m) => !(m.id === assistantId && m.content.trim().length === 0))
      );
    } finally {
      abortCtrlRef.current = null;
      setBrowserLoadProgress('');
      setStreaming(false);
    }
  };

  const handleRegenerate = () => {
    if (streaming || messages.length === 0) return;
    const lastUserIdx = [...messages].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx < 0) return;
    const lastUserText = messages[lastUserIdx].content;
    const priorHistory = messages.slice(0, lastUserIdx);
    void sendMessage(lastUserText, priorHistory);
  };

  return (
    <section
      aria-label="Real Open-Source LLM Live Studio"
      className="rounded-xl border border-[#1E2738] bg-[#0B0F17] p-4 sm:p-5 text-[#E6EDF7] space-y-4"
    >
      {/* Top Bar: Title + Acceleration Switch + Model Selector */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E2738] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan-400 shrink-0" />
            <h2 className="text-base font-semibold tracking-tight text-white">
              Real Open-Source LLM Live Studio (Direct Neural Streaming)
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Unfiltered multi-turn conversation directly on real installed ONNX weights — live token-by-token
            streaming up to 2,048 tokens, zero canned templates. Run on Host 4-Core AVX2 or switch to Browser WebGPU
            for native GPU speed on your machine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Dual Acceleration Switch */}
          <div
            role="group"
            aria-label="Execution Acceleration Engine"
            className="inline-flex rounded-lg border border-[#1E2738] bg-[#10151F] p-0.5"
          >
            <button
              type="button"
              disabled={streaming}
              onClick={() => setEngine('host-avx2')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                engine === 'host-avx2'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              Host 4-Core AVX2
            </button>
            <button
              type="button"
              disabled={streaming}
              onClick={() => setEngine('browser-webgpu')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                engine === 'browser-webgpu'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              Browser {browserDeviceCap === 'webgpu' ? 'WebGPU (Your GPU)' : 'WebGPU / WASM'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            aria-expanded={showSettings}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showSettings
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                : 'border-[#1E2738] bg-[#10151F] text-slate-300 hover:border-slate-600'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Parameters
          </button>
        </div>
      </div>

      {/* Active Model Strip */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        {engine === 'host-avx2' ? (
          <div className="min-w-[260px] flex-1 max-w-xl">
            <label
              htmlFor="real-chat-host-model"
              className="block text-[11px] font-medium text-slate-400 mb-1"
            >
              Installed Local ONNX Model (Instant Host Streaming)
            </label>
            {runners.length > 0 ? (
              <select
                id="real-chat-host-model"
                value={selectedRunnerKey || `${runners[0].repoId}::${runners[0].dtype}`}
                onChange={(e) => onSelectRunnerKey(e.target.value)}
                disabled={streaming}
                className="w-full rounded-lg border border-[#2A364F] bg-[#10151F] px-3 py-1.5 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {runners.map((r) => (
                  <option key={`${r.repoId}::${r.dtype}`} value={`${r.repoId}::${r.dtype}`}>
                    {r.repoId} ({r.dtype} · {r.sizeMb} MB{r.warm ? ' · WARM IN RAM' : ''})
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-1.5 text-xs text-amber-300">
                No host model installed yet — install any version below or switch to Browser WebGPU.
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-2.5 flex-1">
            <div className="min-w-[240px] flex-1 max-w-md">
              <label
                htmlFor="real-chat-webgpu-model"
                className="block text-[11px] font-medium text-slate-400 mb-1"
              >
                Direct Browser GPU Model (Runs on Your Device Hardware)
              </label>
              <select
                id="real-chat-webgpu-model"
                value={browserModelRepo}
                onChange={(e) => {
                  const repo = e.target.value;
                  setBrowserModelRepo(repo);
                  const found = ALL_OPEN_LLM_CATALOG.find((c) => c.repoId === repo);
                  if (found) setBrowserModelDtype(found.defaultDtype);
                }}
                disabled={streaming}
                className="w-full rounded-lg border border-[#2A364F] bg-[#10151F] px-3 py-1.5 text-xs font-mono text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {ALL_OPEN_LLM_CATALOG.map((c) => (
                  <option key={c.repoId} value={c.repoId}>
                    {c.label} ({c.paramsLabel} · ~{c.sizeMb} MB · {c.contextLabel})
                  </option>
                ))}
              </select>
            </div>
            <div className="w-28">
              <label
                htmlFor="real-chat-webgpu-dtype"
                className="block text-[11px] font-medium text-slate-400 mb-1"
              >
                Quantization
              </label>
              <select
                id="real-chat-webgpu-dtype"
                value={browserModelDtype}
                onChange={(e) => setBrowserModelDtype(e.target.value as AllOnnxDtype)}
                disabled={streaming}
                className="w-full rounded-lg border border-[#2A364F] bg-[#10151F] px-2.5 py-1.5 text-xs font-mono text-slate-100"
              >
                {(
                  ALL_OPEN_LLM_CATALOG.find((c) => c.repoId === browserModelRepo)?.availableDtypes || [
                    'q4f16',
                    'q4',
                    'int8',
                  ]
                ).map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Live Telemetry Readout */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400 tabular-nums">
          {liveStats ? (
            <>
              <span className="text-cyan-300 font-semibold">{liveStats.tokensPerSec} tok/s</span>
              <span>·</span>
              <span>TTFT {liveStats.ttftMs} ms</span>
              <span>·</span>
              <span>{liveStats.tokens} tokens</span>
              <span>·</span>
              <span className="text-slate-300">{liveStats.engineLabel}</span>
            </>
          ) : (
            <span>
              Up to {maxNewTokens} tokens · temp {temperature} · top-p {topP} ·{' '}
              {enableVhwGrounding ? 'VHW Tool Grounding ON' : 'Pure Unfiltered LLM'}
            </span>
          )}
        </div>
      </div>

      {/* Collapsible Full-Capability Sampling & System Prompt Drawer */}
      {showSettings && (
        <div className="rounded-lg border border-[#1E2738] bg-[#10151F] p-3.5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="real-max-tokens-range"
                className="flex items-center justify-between text-[11px] text-slate-300 mb-1"
              >
                <span>Max New Tokens</span>
                <span className="font-mono text-cyan-300 tabular-nums">{maxNewTokens}</span>
              </label>
              <input
                id="real-max-tokens-range"
                type="range"
                min={128}
                max={2048}
                step={64}
                value={maxNewTokens}
                onChange={(e) => setMaxNewTokens(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label
                htmlFor="real-temp-range"
                className="flex items-center justify-between text-[11px] text-slate-300 mb-1"
              >
                <span>Temperature</span>
                <span className="font-mono text-cyan-300 tabular-nums">{temperature.toFixed(2)}</span>
              </label>
              <input
                id="real-temp-range"
                type="range"
                min={0}
                max={1.3}
                step={0.05}
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label
                htmlFor="real-topp-range"
                className="flex items-center justify-between text-[11px] text-slate-300 mb-1"
              >
                <span>Top-P Nucleus</span>
                <span className="font-mono text-cyan-300 tabular-nums">{topP.toFixed(2)}</span>
              </label>
              <input
                id="real-topp-range"
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={topP}
                onChange={(e) => setTopP(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label
                htmlFor="real-reppen-range"
                className="flex items-center justify-between text-[11px] text-slate-300 mb-1"
              >
                <span>Repetition Penalty</span>
                <span className="font-mono text-cyan-300 tabular-nums">
                  {repetitionPenalty.toFixed(2)}
                </span>
              </label>
              <input
                id="real-reppen-range"
                type="range"
                min={1.0}
                max={1.4}
                step={0.02}
                value={repetitionPenalty}
                onChange={(e) => setRepetitionPenalty(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-12 items-start">
            <div className="lg:col-span-9">
              <label htmlFor="real-system-prompt" className="block text-[11px] text-slate-400 mb-1">
                System Prompt (Full Control Over Persona &amp; Behavior)
              </label>
              <textarea
                id="real-system-prompt"
                rows={2}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                className="w-full rounded-md border border-[#1E2738] bg-[#090C12] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div className="lg:col-span-3 pt-4">
              <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableVhwGrounding}
                  onChange={(e) => setEnableVhwGrounding(e.target.checked)}
                  className="mt-0.5 accent-emerald-400"
                />
                <span>
                  <span className="font-medium text-slate-200 block">Silent VHW Grounding</span>
                  <span className="text-[11px] text-slate-400">
                    Assist math/security prompts via system context (zero template banners)
                  </span>
                </span>
              </label>
            </div>
          </div>
        </div>
      )}

      {browserLoadProgress && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3 py-2 text-xs font-mono text-emerald-200">
          <Download className="h-3.5 w-3.5 shrink-0 animate-pulse" />
          <span>{browserLoadProgress}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Multi-Turn Live Conversation Transcript */}
      <div
        ref={chatScrollRef}
        data-testid="real-llm-transcript"
        className="min-h-[260px] max-h-[520px] overflow-y-auto rounded-lg border border-[#1E2738] bg-[#090C12] p-3.5 space-y-4"
      >
        {messages.length === 0 ? (
          <div className="py-8 text-center space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-200">
                Ready for real, unfiltered open-source LLM conversation
              </p>
              <p className="text-xs text-slate-400 max-w-xl mx-auto">
                Ask anything — write full code, debug architectures, analyze documents, or hold multi-turn
                conversations. Tokens stream live directly from the real neural model.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  disabled={streaming || (engine === 'host-avx2' && runners.length === 0)}
                  onClick={() => void sendMessage(sp.prompt)}
                  className="rounded-lg border border-[#1E2738] bg-[#10151F] px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/50 hover:text-white transition disabled:opacity-40"
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const segments = isUser ? null : splitMessageSegments(msg.content);
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-cyan-500/15 border border-cyan-500/35 text-slate-100'
                      : 'w-full bg-[#10151F] border border-[#1E2738] text-slate-100'
                  }`}
                >
                  {isUser ? (
                    <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                  ) : msg.content.length === 0 && streaming ? (
                    <span className="font-mono text-slate-400">Decoding first neural token…</span>
                  ) : (
                    <div className="space-y-2.5">
                      {segments?.map((seg, i) =>
                        seg.kind === 'code' ? (
                          <div
                            key={i}
                            className="rounded-md border border-[#1E2738] bg-[#070A10] overflow-hidden"
                          >
                            <div className="flex items-center justify-between border-b border-[#1E2738] px-2.5 py-1 text-[10px] font-mono text-slate-400">
                              <span>{seg.lang || 'code'}</span>
                              <button
                                type="button"
                                onClick={() => void handleCopyText(`${msg.id}_${i}`, seg.content)}
                                className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-100"
                              >
                                {copiedId === `${msg.id}_${i}` ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-400" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Copy
                                  </>
                                )}
                              </button>
                            </div>
                            <pre className="overflow-x-auto p-2.5 text-[11px] font-mono leading-relaxed text-emerald-100">
                              <code>{seg.content}</code>
                            </pre>
                          </div>
                        ) : (
                          <div key={i} className="whitespace-pre-wrap break-words">
                            {seg.content}
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>

                {!isUser && msg.meta && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-1 text-[10px] font-mono text-slate-500 tabular-nums">
                    <span className="text-slate-300">
                      {msg.meta.model.split('/').pop()} ({msg.meta.dtype})
                    </span>
                    <span>·</span>
                    <span className="text-cyan-400">{msg.meta.tokensPerSec} tok/s</span>
                    <span>·</span>
                    <span>TTFT {msg.meta.ttftMs} ms</span>
                    <span>·</span>
                    <span>{msg.meta.tokensGenerated} tok</span>
                    <span>·</span>
                    <span>
                      {msg.meta.engine === 'browser-webgpu'
                        ? 'Browser WebGPU'
                        : msg.meta.engine === 'browser-wasm'
                          ? 'Browser WASM'
                          : 'Host 4-Core AVX2'}
                    </span>
                    {msg.meta.stoppedEarly && (
                      <>
                        <span>·</span>
                        <span className="text-amber-400">Stopped by user</span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyText(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200 ml-1"
                    >
                      {copiedId === msg.id ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedId === msg.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Optional Document Context Attachment */}
      {showDocAttach && (
        <div>
          <label htmlFor="real-chat-doc-attach" className="block text-[11px] text-slate-400 mb-1">
            Attached Document Context (Indexed via lossless RGB24 RAG for long docs)
          </label>
          <textarea
            id="real-chat-doc-attach"
            rows={3}
            value={documentText}
            onChange={(e) => setDocumentText(e.target.value)}
            placeholder="Paste source code, specs, logs, or policy text to discuss with the real local LLM..."
            className="w-full rounded-lg border border-[#1E2738] bg-[#10151F] px-3 py-2 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      )}

      {/* Composer */}
      <div className="space-y-2">
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label htmlFor="real-llm-composer" className="sr-only">
              Message the real local open-source LLM
            </label>
            <textarea
              id="real-llm-composer"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Ask the real open-source LLM anything (Enter to send, Shift+Enter for new line)..."
              className="w-full rounded-lg border border-[#2A364F] bg-[#10151F] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {streaming ? (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex h-[52px] shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/20 px-4 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={!input.trim() || (engine === 'host-avx2' && runners.length === 0)}
              onClick={() => void sendMessage()}
              className="inline-flex h-[52px] shrink-0 items-center gap-1.5 rounded-lg bg-cyan-500 px-4 text-xs font-semibold text-[#041318] transition hover:bg-cyan-400 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowDocAttach((v) => !v)}
              className="inline-flex items-center gap-1 hover:text-slate-200"
            >
              <FileText className="h-3.5 w-3.5" />
              {showDocAttach ? 'Hide Document' : 'Attach Document'}
              {documentText.trim().length > 0 && (
                <span className="font-mono text-emerald-400 tabular-nums">
                  ({documentText.length.toLocaleString()} chars)
                </span>
              )}
            </button>
            {messages.length > 0 && (
              <>
                <button
                  type="button"
                  disabled={streaming}
                  onClick={handleRegenerate}
                  className="inline-flex items-center gap-1 hover:text-slate-200 disabled:opacity-40"
                >
                  <RotateCcw className="h-3 w-3" />
                  Regenerate
                </button>
                <button
                  type="button"
                  disabled={streaming}
                  onClick={() => {
                    setMessages([]);
                    setLiveStats(null);
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1 hover:text-rose-300 disabled:opacity-40"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear Chat
                </button>
              </>
            )}
          </div>
          <span className="font-mono text-[10px] text-slate-500">
            100% real neural weights · zero built-in bot templates
          </span>
        </div>
      </div>
    </section>
  );
};
