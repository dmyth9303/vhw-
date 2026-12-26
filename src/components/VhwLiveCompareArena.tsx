import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Play,
  Sparkles,
  Zap,
  Cpu,
  ShieldCheck,
  Database,
  FileText,
  ChevronDown,
  ChevronRight,
  Layers,
  Activity,
} from 'lucide-react';
import {
  runInstantExaMapApi,
  runVhwSuperCompare,
  type InstalledLocalRunner,
  type VhwInstantMappingSummary,
  type VhwSuperCompareResponse,
} from '../engine/vhwLlmEngine';
import { ENTERPRISE_HANDBOOK_DOC } from '../engine/realWorldTasks';
import type { AllOnnxDtype } from '../engine/vhwSuperInference';

interface VhwLiveCompareArenaProps {
  runners: InstalledLocalRunner[];
  selectedRunnerKey: string;
  onSelectRunnerKey: (key: string) => void;
  onProgramElapsed?: (ms: number) => void;
}

interface ArenaPreset {
  id: string;
  label: string;
  prompt: string;
  documentText?: string;
}

const ARENA_PRESETS: ArenaPreset[] = [
  {
    id: 'math-science',
    label: 'Exact Math + Quantum',
    prompt:
      'Calculate 42 * 137 + 19, compute sqrt(1444), differentiate 3*x^2 + 5*x, and state the Bell entanglement correlation for a maximally entangled two-qubit state.',
  },
  {
    id: 'owasp-audit',
    label: 'OWASP Security Audit',
    prompt: `Audit this Node/Express handler for all security vulnerabilities (identify CWE IDs and concrete fixes):
\`\`\`js
const API_KEY = "sk_live_994812004882112";
app.get('/report', async (req, res) => {
  const rows = await db.query("SELECT * FROM invoices WHERE org = '" + req.query.org + "'");
  const file = fs.readFileSync('/var/reports/' + req.query.file, 'utf8');
  const hook = await fetch(req.query.callbackUrl);
  res.send({ rows, file, status: hook.status });
});
\`\`\``,
  },
  {
    id: 'finance-pal',
    label: 'SaaS Finance (PAL)',
    prompt:
      'A company purchases 48 compute nodes at $1.75/hour running 16 hours/day for 30 days with a 15% volume discount, plus a $620 untaxed support fee. Return ONLY a strict JSON object with keys computeGross, discountAmount, netCompute, taxAmount (8% on netCompute only), and grandTotal.',
  },
  {
    id: 'rgb24-rag',
    label: 'Long-Doc RGB24 RAG',
    prompt:
      'According to the latest 2026 policy amendments in the document, what is the maximum data retention period for audit logs, the mandatory incident notification window, and the exact P1 uptime SLA target?',
    documentText: ENTERPRISE_HANDBOOK_DOC,
  },
  {
    id: 'code-synthesis',
    label: 'Code + Complexity',
    prompt:
      'Write a clean JavaScript function `mergeIntervals(intervals)` that merges overlapping [start, end] intervals, handles empty or unsorted input, and state its time and space complexity.',
  },
];

export const VhwLiveCompareArena: React.FC<VhwLiveCompareArenaProps> = ({
  runners,
  selectedRunnerKey,
  onSelectRunnerKey,
  onProgramElapsed,
}) => {
  const [activePresetId, setActivePresetId] = useState<string>(ARENA_PRESETS[0].id);
  const [prompt, setPrompt] = useState<string>(ARENA_PRESETS[0].prompt);
  const [documentText, setDocumentText] = useState<string>('');
  const [showDocInput, setShowDocInput] = useState<boolean>(false);
  const [maxNewTokens, setMaxNewTokens] = useState<number>(140);

  const [runningCompare, setRunningCompare] = useState<boolean>(false);
  const [runningInstantMap, setRunningInstantMap] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [compareResult, setCompareResult] = useState<VhwSuperCompareResponse | null>(null);
  const [instantMapReport, setInstantMapReport] = useState<
    (VhwInstantMappingSummary & { dcShardKey?: string; dcCrc32Hex?: string }) | null
  >(null);
  const [showPipelineTrace, setShowPipelineTrace] = useState<boolean>(false);

  const activeRunner =
    runners.find((r) => `${r.repoId}::${r.dtype}` === selectedRunnerKey) || runners[0] || null;

  useEffect(() => {
    if (!selectedRunnerKey && runners.length > 0) {
      onSelectRunnerKey(`${runners[0].repoId}::${runners[0].dtype}`);
    }
  }, [runners, selectedRunnerKey, onSelectRunnerKey]);

  const handleSelectPreset = (preset: ArenaPreset) => {
    setActivePresetId(preset.id);
    setPrompt(preset.prompt);
    setDocumentText(preset.documentText || '');
    setShowDocInput(Boolean(preset.documentText));
    setError(null);
  };

  const handleInstantExaMap = async () => {
    if (!prompt.trim() || runningInstantMap) return;
    setRunningInstantMap(true);
    setError(null);
    try {
      const report = await runInstantExaMapApi({
        prompt: prompt.trim(),
        documentText: documentText.trim(),
        repoId: activeRunner?.repoId,
        dtype: activeRunner?.dtype as AllOnnxDtype | undefined,
        targetVirtualSpanPetabytes: 250,
      });
      setInstantMapReport(report);
      onProgramElapsed?.(report.totalElapsedMs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Instant ExaB/s mapping failed');
    } finally {
      setRunningInstantMap(false);
    }
  };

  const handleRunCompare = async (runBoth: boolean) => {
    if (!prompt.trim() || runningCompare) return;
    if (!activeRunner) {
      setError('No local ONNX LLM installed yet. Install any open-source model version below.');
      return;
    }
    setRunningCompare(true);
    setError(null);
    try {
      const res = await runVhwSuperCompare({
        prompt: prompt.trim(),
        documentText: documentText.trim(),
        repoId: activeRunner.repoId,
        dtype: activeRunner.dtype,
        maxNewTokens,
        runBoth,
      });
      setCompareResult(res);
      if (res.vhw.instantMapping) {
        setInstantMapReport({
          ...res.vhw.instantMapping,
          dcShardKey: res.vhw.dcShardKey,
          dcCrc32Hex: res.vhw.dcCrc32Hex,
        });
      }
      onProgramElapsed?.(res.vhw.elapsedMs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'VHW Super-Inference execution failed');
    } finally {
      setRunningCompare(false);
    }
  };

  const displayInstant = instantMapReport;

  return (
    <section
      aria-label="100% Own VHW Super-Inference & Instant ExaB/s Mapping Arena"
      className="rounded-xl border border-[#1E2738] bg-[#0B0F17] p-4 sm:p-5 text-[#E6EDF7] space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E2738] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400 shrink-0" />
            <h2 className="text-base font-semibold tracking-tight text-white">
              100% Own VHW Super-Inference &amp; Instant ExaB/s Mapping Arena
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Runs identical local open-source ONNX weights side-by-side: Original Unassisted LLM vs. 100% Own VHW
            (O(1) ExaB/s Virtual Mapping · Deterministic Solvers · RGB24 RAG · PAL Sandbox · Self-Repair · 3-Zone XOR DC).
          </p>
        </div>

        {/* Active Local Real LLM Selector */}
        <div className="min-w-[260px] max-w-full sm:w-[400px]">
          <label
            htmlFor="vhw-arena-model-select"
            className="block text-[11px] font-medium text-slate-400 mb-1"
          >
            Active Real Local LLM Version (100% Self-Hosted)
          </label>
          {runners.length > 0 ? (
            <select
              id="vhw-arena-model-select"
              value={selectedRunnerKey || `${runners[0].repoId}::${runners[0].dtype}`}
              onChange={(e) => onSelectRunnerKey(e.target.value)}
              disabled={runningCompare}
              className="w-full rounded-lg border border-[#2A364F] bg-[#10151F] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {runners.map((r) => (
                <option key={`${r.repoId}::${r.dtype}`} value={`${r.repoId}::${r.dtype}`}>
                  {r.repoId} ({r.dtype} · {r.sizeMb} MB{r.warm ? ' · WARM' : ''})
                </option>
              ))}
            </select>
          ) : (
            <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-2.5 py-1.5 text-xs text-amber-300">
              No local ONNX weights cached — install any model version below.
            </div>
          )}
        </div>
      </div>

      {/* Prompt Presets + Editor */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Prompt Presets">
            {ARENA_PRESETS.map((p) => {
              const active = activePresetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#1E2738] bg-[#10151F] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowDocInput((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5" />
            {showDocInput ? 'Hide Context Document' : 'Attach Context Document (RGB24 RAG)'}
            {documentText.trim().length > 0 && (
              <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                ({documentText.length.toLocaleString()} chars)
              </span>
            )}
          </button>
        </div>

        <div className="grid gap-3 lg:grid-cols-12">
          <div className={showDocInput ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <label htmlFor="vhw-arena-prompt" className="sr-only">
              Prompt for Original vs VHW comparison
            </label>
            <textarea
              id="vhw-arena-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Enter any real prompt (math, OWASP security code audit, finance JSON, algorithms, policy Q&A)..."
              className="w-full rounded-lg border border-[#1E2738] bg-[#10151F] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {showDocInput && (
            <div className="lg:col-span-5">
              <label htmlFor="vhw-arena-doc" className="sr-only">
                Optional Context Document for RGB24 Pixel Archive RAG
              </label>
              <textarea
                id="vhw-arena-doc"
                rows={3}
                value={documentText}
                onChange={(e) => setDocumentText(e.target.value)}
                placeholder="Paste any policy, contract, log, or technical document for lossless RGB24 Pixel Archive RAG..."
                className="w-full rounded-lg border border-[#1E2738] bg-[#10151F] px-3 py-2 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Action Bar — Single Primary CTA + Clear Secondary Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningCompare || runners.length === 0 || !prompt.trim()}
              onClick={() => void handleRunCompare(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#041318] transition hover:bg-emerald-400 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              {runningCompare ? 'Running Real Local LLM…' : 'Compare Original vs VHW'}
            </button>

            <button
              type="button"
              disabled={runningCompare || runners.length === 0 || !prompt.trim()}
              onClick={() => void handleRunCompare(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A364F] bg-[#10151F] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 disabled:opacity-40"
            >
              <Cpu className="h-3.5 w-3.5 text-emerald-400" />
              Run VHW Only
            </button>

            <button
              type="button"
              disabled={runningInstantMap || !prompt.trim()}
              onClick={() => void handleInstantExaMap()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-40"
            >
              <Zap className="h-3.5 w-3.5 text-cyan-400" />
              {runningInstantMap ? 'Mapping…' : 'Run Instant ExaB/s Map (6 Ops)'}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <label htmlFor="vhw-arena-max-tokens" className="text-[11px]">
              Max tokens
            </label>
            <select
              id="vhw-arena-max-tokens"
              value={maxNewTokens}
              onChange={(e) => setMaxNewTokens(Number(e.target.value))}
              className="rounded-md border border-[#1E2738] bg-[#10151F] px-2 py-1 text-xs font-mono text-slate-200 tabular-nums"
            >
              <option value={128}>128</option>
              <option value={140}>140</option>
              <option value={200}>200</option>
              <option value={256}>256</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Instant ExaB/s 6-Op Virtual Mapping Fabric Panel */}
      {displayInstant && (
        <div className="rounded-lg border border-[#1E2738] bg-[#10151F] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-100">
                Instant ExaB/s Virtual Mapping Fabric · 6-Op Real Telemetry
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-300 tabular-nums">
              <span className="text-cyan-300 font-semibold">
                {displayInstant.aggregateMappedLabel} virtual mapped
              </span>
              <span className="text-slate-500">·</span>
              <span>Span {displayInstant.aggregateVirtualSpanLabel}</span>
              <span className="text-slate-500">·</span>
              <span>{displayInstant.totalElapsedUs} µs total</span>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-400">
                Addr {displayInstant.virtualPageDescriptor.virtualBaseAddrHex}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {displayInstant.ops.map((op) => (
              <div
                key={op.op}
                className="rounded-md border border-[#1E2738] bg-[#0B0F17] p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide text-slate-100">
                    {op.op}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-cyan-300 tabular-nums">
                    {op.mappedThroughputLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>{op.elapsedUs} µs</span>
                  <span>·</span>
                  <span>Host {op.physicalMbPerSec} MB/s</span>
                  <span>·</span>
                  <span className="text-emerald-400">{op.proofBadge}</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400 line-clamp-2">
                  {op.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-0.5">
            <span className="font-mono">
              Think Plan: <span className="text-slate-200">{displayInstant.thinkPlan.strategy}</span>
            </span>
            <span className="font-mono text-emerald-400">
              CRC32 {displayInstant.virtualPageDescriptor.crc32Hex}
              {displayInstant.dcShardKey ? ` · DC Shard ${displayInstant.dcShardKey}` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Results */}
      {compareResult && (
        <div className="space-y-3">
          {/* Verdict Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-950/15 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="font-medium text-emerald-200">{compareResult.verdict.summary}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-300 tabular-nums">
              {compareResult.original && (
                <span
                  className={
                    compareResult.verdict.scoreGain >= 0
                      ? 'font-semibold text-emerald-300'
                      : 'font-semibold text-amber-300'
                  }
                >
                  {compareResult.verdict.scoreGain >= 0 ? '+' : ''}
                  {compareResult.verdict.scoreGain} pts gain
                </span>
              )}
              <span className="text-slate-500">·</span>
              <span>DC {compareResult.vhw.dcShardKey}</span>
              <span className="text-slate-500">·</span>
              <span>CRC {compareResult.vhw.dcCrc32Hex}</span>
              {compareResult.vhw.repaired && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-cyan-300">Self-Repaired</span>
                </>
              )}
            </div>
          </div>

          <div
            className={`grid gap-3 ${
              compareResult.original ? 'lg:grid-cols-2' : 'lg:grid-cols-1'
            }`}
          >
            {/* Left Column: Original Unassisted Local LLM */}
            {compareResult.original && (
              <div className="rounded-lg border border-[#1E2738] bg-[#10151F] p-3.5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      Original Unassisted Local LLM
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                      {compareResult.repoId} ({compareResult.dtype}) · {compareResult.original.elapsedMs} ms ·{' '}
                      {compareResult.original.tokensPerSec} tok/s
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-lg font-bold leading-none text-slate-200">
                      {compareResult.original.quality.totalScore}
                      <span className="text-xs font-normal text-slate-500">/100</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Raw Baseline</div>
                  </div>
                </div>

                <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-[#1E2738] bg-[#090C12] p-3 text-xs font-mono leading-relaxed text-slate-300">
                  {compareResult.original.output || '(Empty output)'}
                </pre>

                <div className="space-y-1">
                  {compareResult.original.quality.checks.map((c, idx) => (
                    <div key={`${c.label}-${idx}`} className="flex items-start gap-2 text-[11px]">
                      {c.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-400 mt-0.5 shrink-0" />
                      )}
                      <span className="text-slate-300">
                        <span className="font-medium text-slate-200">{c.label}:</span> {c.detail}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Right Column: 100% Own VHW Super-Inference */}
            <div className="rounded-lg border border-emerald-500/40 bg-[#10151F] p-3.5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <div>
                  <div className="text-xs font-semibold text-emerald-300">
                    100% Own VHW Super-Inference Output
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                    {compareResult.repoId} ({compareResult.dtype}) · {compareResult.vhw.elapsedMs} ms ·{' '}
                    {compareResult.vhw.tokensPerSec} tok/s · {compareResult.vhw.attempts} pass(es)
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-lg font-bold leading-none text-emerald-300">
                    {compareResult.vhw.quality.totalScore}
                    <span className="text-xs font-normal text-emerald-500/70">/100</span>
                  </div>
                  <div className="text-[10px] text-emerald-400 mt-0.5">VHW Verified</div>
                </div>
              </div>

              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-emerald-500/20 bg-[#090C12] p-3 text-xs font-mono leading-relaxed text-emerald-50">
                {compareResult.vhw.output || '(Empty output)'}
              </pre>

              <div className="space-y-1">
                {compareResult.vhw.quality.checks.map((c, idx) => (
                  <div key={`${c.label}-${idx}`} className="flex items-start gap-2 text-[11px]">
                    {c.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 mt-0.5 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-rose-400 mt-0.5 shrink-0" />
                    )}
                    <span className="text-slate-300">
                      <span className="font-medium text-slate-200">{c.label}:</span> {c.detail}
                    </span>
                  </div>
                ))}
              </div>

              {/* Collapsible VHW System Provenance Trace */}
              <div className="border-t border-[#1E2738] pt-2">
                <button
                  type="button"
                  onClick={() => setShowPipelineTrace((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-200"
                >
                  {showPipelineTrace ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                  <Database className="h-3 w-3 text-cyan-400" />
                  <span>
                    VHW Execution Trace ({compareResult.vhw.steps.length} steps · Aether VM{' '}
                    {compareResult.vhw.aetherSteps} steps)
                  </span>
                </button>
                {showPipelineTrace && (
                  <div className="mt-2 space-y-1.5 rounded-md border border-[#1E2738] bg-[#090C12] p-2.5 text-[11px] font-mono text-slate-300">
                    {compareResult.vhw.steps.map((s, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Layers className="h-3 w-3 text-cyan-400 mt-0.5 shrink-0" />
                        <span>{s}</span>
                      </div>
                    ))}
                    {compareResult.vhw.palExpression && (
                      <div className="border-t border-[#1E2738] pt-1.5 text-cyan-200">
                        <div className="text-[10px] text-slate-400 mb-1">
                          PAL Isolated node:vm Formula:
                        </div>
                        <pre className="whitespace-pre-wrap">{compareResult.vhw.palExpression}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
