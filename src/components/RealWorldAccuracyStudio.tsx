import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  XCircle,
  Play,
  Square,
  Download,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  FileCode2,
  FileText,
  ChevronDown,
  ChevronRight,
  HardDrive,
  Scale,
  Cpu,
  Wrench,
} from 'lucide-react';
import {
  REAL_WORLD_BENCHMARK_TASKS,
  ENTERPRISE_HANDBOOK_DOC,
  type ExecutionPipelineMode,
  type RealWorldTaskRunResult,
} from '../engine/realWorldTasks';
import {
  ALL_OPEN_LLM_CATALOG,
  isValidOnnxDtype,
  type AllOnnxDtype,
} from '../engine/vhwSuperInference';
import {
  probeRepoOnnxVersions,
  type InstalledLocalRunner,
  type ProbedOnnxVersion,
} from '../engine/vhwLlmEngine';

interface RealWorldAccuracyStudioProps {
  onProgramElapsed?: (ms: number) => void;
  onExportBundleToMapper?: (req: {
    name: string;
    layout: 'linear' | 'hilbert' | 'ecc-parity';
    files: Array<{ path: string; bytes: Uint8Array; mime: string }>;
  }) => void;
  externalSelectedKey?: string;
  onSelectedKeyChange?: (key: string) => void;
  onRunnersSynced?: (runners: InstalledLocalRunner[]) => void;
}

export const RealWorldAccuracyStudio: React.FC<RealWorldAccuracyStudioProps> = ({
  onProgramElapsed,
  onExportBundleToMapper,
  externalSelectedKey,
  onSelectedKeyChange,
  onRunnersSynced,
}) => {
  const stopRef = useRef(false);

  const [activeTab, setActiveTab] = useState<'suite' | 'custom'>('suite');
  const [runners, setRunners] = useState<InstalledLocalRunner[]>([]);
  const [serverRssMb, setServerRssMb] = useState<number>(0);
  const [selectedKey, setSelectedKeyState] = useState<string>(externalSelectedKey || '');
  const [installingKey, setInstallingKey] = useState<string | null>(null);
  const [catalogDtypes, setCatalogDtypes] = useState<Record<string, AllOnnxDtype>>(() => {
    const initial: Record<string, AllOnnxDtype> = {};
    for (const entry of ALL_OPEN_LLM_CATALOG) {
      initial[entry.repoId] = entry.defaultDtype;
    }
    return initial;
  });

  // Live Custom Hugging Face ONNX Repo Version Prober
  const [probeRepoInput, setProbeRepoInput] = useState<string>('onnx-community/Qwen3-0.6B-ONNX');
  const [probingRepo, setProbingRepo] = useState<boolean>(false);
  const [probedRepoId, setProbedRepoId] = useState<string>('');
  const [probedVersions, setProbedVersions] = useState<ProbedOnnxVersion[]>([]);
  const [probeError, setProbeError] = useState<string | null>(null);

  const [running, setRunning] = useState(false);
  const [activeLabel, setActiveLabel] = useState('');
  const [completedCount, setCompletedCount] = useState(0);
  const [totalRunCount, setTotalRunCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [rawResults, setRawResults] = useState<Record<string, RealWorldTaskRunResult>>({});
  const [vhwResults, setVhwResults] = useState<Record<string, RealWorldTaskRunResult>>({});
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  // Custom real-world task state
  const [customMode, setCustomMode] = useState<ExecutionPipelineMode>('vhw-precision');
  const [customDomain, setCustomDomain] = useState<string>('finance-math');
  const [customPrompt, setCustomPrompt] = useState<string>(
    'A company buys 35 GPU cloud nodes at $1.45/hour running 18 hours/day for 30 days with a 12% committed-use discount, plus $480 untaxed egress bandwidth. Compute subtotal, 7.5% tax on compute only, and final USD total.'
  );
  const [customDocument, setCustomDocument] = useState<string>('');
  const [customFnName, setCustomFnName] = useState<string>('');
  const [customTestsJson, setCustomTestsJson] = useState<string>('');
  const [customResult, setCustomResult] = useState<RealWorldTaskRunResult | null>(null);

  const setSelectedKey = (key: string) => {
    setSelectedKeyState(key);
    onSelectedKeyChange?.(key);
  };

  useEffect(() => {
    if (externalSelectedKey && externalSelectedKey !== selectedKey) {
      setSelectedKeyState(externalSelectedKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSelectedKey]);

  const fetchRunners = async () => {
    try {
      const res = await fetch('/api/llm/installed-runners');
      const data = await res.json();
      if (data?.ok) {
        const list: InstalledLocalRunner[] = data.runners || [];
        setRunners(list);
        onRunnersSynced?.(list);
        setServerRssMb(Number(data.serverRssMb || 0));
        if (list.length > 0 && !selectedKey) {
          const defKey = `${list[0].repoId}::${list[0].dtype}`;
          setSelectedKey(defKey);
        }
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    void fetchRunners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parseSelectedRunner = (): { repoId: string; dtype: AllOnnxDtype } | null => {
    if (selectedKey && selectedKey.includes('::')) {
      const [repoId, dt] = selectedKey.split('::');
      if (isValidOnnxDtype(dt)) return { repoId, dtype: dt };
    }
    if (runners.length > 0) return { repoId: runners[0].repoId, dtype: runners[0].dtype };
    return null;
  };

  const handleInstallRunner = async (repoId: string, dtype: AllOnnxDtype) => {
    const k = `${repoId}::${dtype}`;
    setInstallingKey(k);
    setError(null);
    try {
      const res = await fetch('/api/llm/install-runner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoId, dtype }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `Install failed (HTTP ${res.status})`);
      }
      const nextRunners: InstalledLocalRunner[] = data.runners || [];
      setRunners(nextRunners);
      onRunnersSynced?.(nextRunners);
      setSelectedKey(`${data.repoId || repoId}::${data.dtype || dtype}`);
      if (probedRepoId === repoId) {
        setProbedVersions((prev) =>
          prev.map((v) => (v.dtype === (data.dtype || dtype) ? { ...v, installed: true } : v))
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Model download failed');
    } finally {
      setInstallingKey(null);
    }
  };

  const handleProbeRepo = async () => {
    const repo = probeRepoInput.trim();
    if (!repo || probingRepo) return;
    setProbingRepo(true);
    setProbeError(null);
    try {
      const data = await probeRepoOnnxVersions(repo);
      setProbedRepoId(data.repoId);
      setProbedVersions(data.versions);
      if (data.versions.length === 0) {
        setProbeError(`No ONNX weight files discovered in ${data.repoId}.`);
      }
    } catch (err: unknown) {
      setProbeError(err instanceof Error ? err.message : 'Failed to probe Hugging Face repo');
      setProbedVersions([]);
    } finally {
      setProbingRepo(false);
    }
  };

  const executeSingleTask = async (
    taskId: string,
    mode: ExecutionPipelineMode
  ): Promise<RealWorldTaskRunResult | null> => {
    const target = parseSelectedRunner();
    if (!target) {
      setError('No local ONNX weights installed yet. Click Install on a model above.');
      return null;
    }
    const res = await fetch('/api/llm/realworld-run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskId,
        mode,
        repoId: target.repoId,
        dtype: target.dtype,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `Task ${taskId} failed`);
    }
    const result: RealWorldTaskRunResult = data.result;
    if (mode === 'raw-llm') {
      setRawResults((prev) => ({ ...prev, [taskId]: result }));
    } else {
      setVhwResults((prev) => ({ ...prev, [taskId]: result }));
    }
    onProgramElapsed?.(result.elapsedMs);
    return result;
  };

  const handleRunSuite = async (plan: 'vhw-precision' | 'raw-llm' | 'compare-both') => {
    if (running) return;
    setError(null);
    stopRef.current = false;
    setRunning(true);
    const modes: ExecutionPipelineMode[] =
      plan === 'compare-both' ? ['raw-llm', 'vhw-precision'] : [plan];
    const total = REAL_WORLD_BENCHMARK_TASKS.length * modes.length;
    setTotalRunCount(total);
    setCompletedCount(0);

    let done = 0;
    try {
      for (const task of REAL_WORLD_BENCHMARK_TASKS) {
        for (const mode of modes) {
          if (stopRef.current) break;
          setActiveLabel(
            `${mode === 'vhw-precision' ? 'VHW Precision' : 'Raw LLM'} · ${task.title}`
          );
          await executeSingleTask(task.id, mode);
          done++;
          setCompletedCount(done);
          setExpandedTaskId(task.id);
        }
        if (stopRef.current) break;
      }
      await fetchRunners();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Benchmark execution failed');
    } finally {
      setRunning(false);
      setActiveLabel('');
    }
  };

  const handleRunOne = async (taskId: string, mode: ExecutionPipelineMode) => {
    if (running) return;
    setError(null);
    setRunning(true);
    setTotalRunCount(1);
    setCompletedCount(0);
    setActiveLabel(`${mode === 'vhw-precision' ? 'VHW Precision' : 'Raw LLM'} · ${taskId}`);
    try {
      await executeSingleTask(taskId, mode);
      setCompletedCount(1);
      setExpandedTaskId(taskId);
      await fetchRunners();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Task failed');
    } finally {
      setRunning(false);
      setActiveLabel('');
    }
  };

  const handleRunCustom = async () => {
    if (running || !customPrompt.trim()) return;
    const target = parseSelectedRunner();
    if (!target) {
      setError('Install a local ONNX model first.');
      return;
    }
    setError(null);
    setRunning(true);
    setActiveLabel(`Running custom task on ${target.repoId} (${customMode})...`);
    try {
      let parsedTests: unknown[] = [];
      if (customDomain === 'code-gen' && customTestsJson.trim()) {
        parsedTests = JSON.parse(customTestsJson);
      }
      const res = await fetch('/api/llm/realworld-run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: customMode,
          repoId: target.repoId,
          dtype: target.dtype,
          customPrompt,
          customDocument,
          customDomain,
          customFnName: customFnName.trim(),
          customTests: parsedTests,
          maxNewTokens: 300,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'Custom task failed');
      setCustomResult(data.result);
      onProgramElapsed?.(data.result.elapsedMs);
      await fetchRunners();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Custom task failed');
    } finally {
      setRunning(false);
      setActiveLabel('');
    }
  };

  const handleExportReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      activeRunner: parseSelectedRunner(),
      summary: {
        vhwAvgScore,
        vhwPassedCount,
        rawAvgScore,
        rawPassedCount,
        totalTasks: REAL_WORLD_BENCHMARK_TASKS.length,
      },
      vhwPrecision: vhwResults,
      rawBaseline: rawResults,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vhw-realworld-accuracy-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePackToPixelMapper = () => {
    if (!onExportBundleToMapper) return;
    const enc = new TextEncoder();
    const reportJson = JSON.stringify(
      {
        runner: parseSelectedRunner(),
        vhwPrecision: vhwResults,
        rawBaseline: rawResults,
      },
      null,
      2
    );
    onExportBundleToMapper({
      name: 'vhw_realworld_accuracy_bundle',
      layout: 'ecc-parity',
      files: [
        { path: 'accuracy-report.json', bytes: enc.encode(reportJson), mime: 'application/json' },
        { path: 'enterprise-handbook.md', bytes: enc.encode(ENTERPRISE_HANDBOOK_DOC), mime: 'text/markdown' },
      ],
    });
  };

  const vhwList = Object.values(vhwResults);
  const rawList = Object.values(rawResults);
  const vhwAvgScore = vhwList.length
    ? Math.round(vhwList.reduce((a, r) => a + r.grade.score, 0) / vhwList.length)
    : null;
  const rawAvgScore = rawList.length
    ? Math.round(rawList.reduce((a, r) => a + r.grade.score, 0) / rawList.length)
    : null;
  const vhwPassedCount = vhwList.filter((r) => r.grade.passed).length;
  const rawPassedCount = rawList.filter((r) => r.grade.passed).length;
  const allRuns = [...vhwList, ...rawList];
  const avgTokPerSec = allRuns.length
    ? (allRuns.reduce((a, r) => a + r.tokensPerSec, 0) / allRuns.length).toFixed(1)
    : null;
  const repairedCount = vhwList.filter((r) => r.trace.repaired).length;
  const accuracyDelta =
    vhwAvgScore !== null && rawAvgScore !== null ? vhwAvgScore - rawAvgScore : null;

  const activeRunner = runners.find((r) => `${r.repoId}::${r.dtype}` === selectedKey) || runners[0];

  return (
    <section className="rounded-xl border border-emerald-500/30 bg-zinc-950/90 p-5 shadow-lg">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-400">
            <Award className="h-5 w-5" />
            <h2 className="text-base font-semibold tracking-tight text-zinc-100">
              Real-World Task &amp; Precision Accuracy Studio
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Runs genuinely installed local ONNX LLM weights inside VHW — grading exact finance math,
            strict JSON extraction, live sandboxed JS code &amp; bug fixes, analytical SQL, logic CSP,
            lossless RGB24 Pixel RAG, and OWASP security audits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('suite')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'suite'
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            8-Task Verified Suite
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('custom')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'custom'
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Custom Task Runner
          </button>
          <button
            type="button"
            onClick={() => void fetchRunners()}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-700"
            title="Refresh installed models"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Installed Model Strip + Installer */}
      <div className="mt-4 grid gap-3 lg:grid-cols-12">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3 lg:col-span-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
              <Cpu className="h-3.5 w-3.5 text-emerald-400" />
              Active Local LLM Weights
            </span>
            {serverRssMb > 0 && (
              <span className="font-mono text-[11px] text-zinc-500">RSS {serverRssMb} MB</span>
            )}
          </div>
          {runners.length > 0 ? (
            <div className="mt-2 space-y-2">
              <select
                value={selectedKey || `${runners[0].repoId}::${runners[0].dtype}`}
                onChange={(e) => setSelectedKey(e.target.value)}
                disabled={running}
                className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                {runners.map((r) => (
                  <option key={`${r.repoId}::${r.dtype}`} value={`${r.repoId}::${r.dtype}`}>
                    {r.repoId} ({r.dtype} · {r.sizeMb} MB{r.warm ? ' · WARM' : ''})
                  </option>
                ))}
              </select>
              {activeRunner && (
                <div className="flex flex-wrap gap-3 text-[11px] font-mono text-zinc-400">
                  <span>arch: {activeRunner.modelType}</span>
                  {activeRunner.numLayers > 0 && <span>{activeRunner.numLayers}L</span>}
                  {activeRunner.hiddenSize > 0 && <span>H={activeRunner.hiddenSize}</span>}
                  {activeRunner.maxContext > 0 && (
                    <span>ctx={(activeRunner.maxContext / 1000).toFixed(0)}K</span>
                  )}
                  <span className="text-emerald-400">
                    {activeRunner.warm ? 'loaded in RAM' : 'cached on disk'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs text-amber-300">
              No local ONNX weights detected on disk yet — install a recommended model on the right.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3 lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
              <HardDrive className="h-3.5 w-3.5 text-cyan-400" />
              All-Versions Open-Source LLM Installer (8 Families · All ONNX Quantizations)
            </div>
            <span className="text-[11px] font-mono text-zinc-500">RAM-Safe ≤ 1.65 GB</span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {ALL_OPEN_LLM_CATALOG.map((entry) => {
              const pickedDtype: AllOnnxDtype = catalogDtypes[entry.repoId] || entry.defaultDtype;
              const key = `${entry.repoId}::${pickedDtype}`;
              const isInstalled = runners.some(
                (r) => r.repoId === entry.repoId && r.dtype === pickedDtype
              );
              const isBusy = installingKey === key;
              return (
                <div
                  key={entry.repoId}
                  className="flex flex-col justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-950/70 px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-zinc-200">
                        {entry.label}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-zinc-500 tabular-nums">
                        {entry.paramsLabel} · {entry.contextLabel}
                      </span>
                    </div>
                    <div className="truncate text-[10px] text-zinc-500 mt-0.5">
                      ~{entry.sizeMb} MB · {entry.strengths}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <select
                      aria-label={`Quantization version for ${entry.label}`}
                      value={pickedDtype}
                      onChange={(e) =>
                        setCatalogDtypes((prev) => ({
                          ...prev,
                          [entry.repoId]: e.target.value as AllOnnxDtype,
                        }))
                      }
                      disabled={Boolean(installingKey) || running}
                      className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[10px] font-mono text-zinc-200 focus:border-cyan-500 focus:outline-none"
                    >
                      {entry.availableDtypes.map((dt) => (
                        <option key={dt} value={dt}>
                          {dt}
                        </option>
                      ))}
                    </select>
                    {isInstalled ? (
                      <button
                        type="button"
                        onClick={() => setSelectedKey(key)}
                        className={`shrink-0 rounded border px-2.5 py-1 text-[10px] font-medium ${
                          selectedKey === key
                            ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                            : 'border-zinc-700 bg-zinc-900 text-emerald-400 hover:border-emerald-500/40'
                        }`}
                      >
                        {selectedKey === key ? 'Active' : 'Use'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(installingKey) || running}
                        onClick={() => void handleInstallRunner(entry.repoId, pickedDtype)}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-medium text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
                      >
                        <Download className="h-3 w-3" />
                        {isBusy ? 'Installing…' : `Install ${pickedDtype}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Custom Hugging Face ONNX Repo Version Prober */}
          <div className="border-t border-zinc-800 pt-2.5 space-y-2">
            <label
              htmlFor="probe-hf-repo-input"
              className="block text-[11px] font-medium text-zinc-300"
            >
              Probe Any Custom Hugging Face ONNX Repo (Discover All Versions)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="probe-hf-repo-input"
                type="text"
                value={probeRepoInput}
                onChange={(e) => setProbeRepoInput(e.target.value)}
                placeholder="owner/repo-ONNX (e.g. onnx-community/Qwen3-0.6B-ONNX)"
                className="min-w-0 flex-1 rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={probingRepo || !probeRepoInput.trim()}
                onClick={() => void handleProbeRepo()}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-cyan-500/50 disabled:opacity-40"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${probingRepo ? 'animate-spin' : ''}`} />
                {probingRepo ? 'Probing…' : 'Probe Versions'}
              </button>
            </div>
            {probeError && <p className="text-[11px] text-rose-300">{probeError}</p>}
            {probedVersions.length > 0 && (
              <div className="rounded-md border border-zinc-800 bg-zinc-950/80 p-2 space-y-1.5">
                <div className="text-[11px] font-mono text-cyan-300">
                  {probedRepoId} · {probedVersions.length} ONNX version(s) discovered
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {probedVersions.map((v) => {
                    const k = `${probedRepoId}::${v.dtype}`;
                    const installedNow =
                      v.installed ||
                      runners.some((r) => r.repoId === probedRepoId && r.dtype === v.dtype);
                    const isBusy = installingKey === k;
                    return (
                      <button
                        key={v.dtype}
                        type="button"
                        disabled={Boolean(installingKey) || running || (!installedNow && !v.ramSafeNode)}
                        onClick={() =>
                          installedNow
                            ? setSelectedKey(k)
                            : void handleInstallRunner(probedRepoId, v.dtype)
                        }
                        className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-mono tabular-nums transition ${
                          installedNow
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                            : v.ramSafeNode
                              ? 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-cyan-500/60'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-500 opacity-50'
                        }`}
                      >
                        <span>{v.dtype}</span>
                        <span className="text-zinc-400">{v.sizeMb} MB</span>
                        <span>
                          {installedNow
                            ? '· Installed'
                            : isBusy
                              ? '· Installing…'
                              : v.ramSafeNode
                                ? '· Install'
                                : '· >1.65 GB'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Active Progress Bar */}
      {running && (
        <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="truncate font-medium text-emerald-200">{activeLabel || 'Running…'}</span>
            <div className="flex items-center gap-3">
              {totalRunCount > 0 && (
                <span className="font-mono text-emerald-300">
                  {completedCount}/{totalRunCount}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  stopRef.current = true;
                }}
                className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-500/15 px-2 py-0.5 text-[11px] text-rose-200 hover:bg-rose-500/25"
              >
                <Square className="h-3 w-3" />
                Stop
              </button>
            </div>
          </div>
          <progress
            value={completedCount}
            max={Math.max(1, totalRunCount)}
            className="mt-2 h-2 w-full overflow-hidden rounded bg-zinc-800 accent-emerald-400"
          />
        </div>
      )}

      {activeTab === 'suite' ? (
        <div className="mt-4 space-y-4">
          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={running || runners.length === 0}
                onClick={() => void handleRunSuite('vhw-precision')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Run All 8 (VHW Precision-Boost)
              </button>
              <button
                type="button"
                disabled={running || runners.length === 0}
                onClick={() => void handleRunSuite('compare-both')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
              >
                <Scale className="h-3.5 w-3.5" />
                A/B Compare (Raw vs VHW)
              </button>
              <button
                type="button"
                disabled={running || runners.length === 0}
                onClick={() => void handleRunSuite('raw-llm')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                Run Raw LLM Baseline
              </button>
            </div>

            <div className="flex items-center gap-2">
              {onExportBundleToMapper && (vhwList.length > 0 || rawList.length > 0) && (
                <button
                  type="button"
                  onClick={handlePackToPixelMapper}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-emerald-500/40"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Pack in Pixel Mapper
                </button>
              )}
              {(vhwList.length > 0 || rawList.length > 0) && (
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-600"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </button>
              )}
            </div>
          </div>

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                VHW Precision Accuracy
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-400">
                {vhwAvgScore !== null ? `${vhwAvgScore}%` : '—'}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-400">
                {vhwList.length > 0
                  ? `${vhwPassedCount}/${vhwList.length} tasks 100% exact · ${repairedCount} self-repaired`
                  : 'PAL math + RGB24 RAG + sandbox repair'}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                Raw LLM Baseline
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-zinc-200">
                {rawAvgScore !== null ? `${rawAvgScore}%` : '—'}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-400">
                {rawList.length > 0
                  ? `${rawPassedCount}/${rawList.length} tasks 100% exact (single-pass)`
                  : 'Pure unassisted greedy decoding'}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                VHW Precision Gain
              </div>
              <div
                className={`mt-1 font-mono text-2xl font-bold ${
                  accuracyDelta === null
                    ? 'text-zinc-500'
                    : accuracyDelta > 0
                    ? 'text-cyan-400'
                    : 'text-zinc-200'
                }`}
              >
                {accuracyDelta !== null
                  ? `${accuracyDelta >= 0 ? '+' : ''}${accuracyDelta} pts`
                  : '—'}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-400">
                Measured on identical local weights
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                Live Throughput
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-zinc-100">
                {avgTokPerSec !== null ? `${avgTokPerSec} tok/s` : '—'}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-400">
                Zero external APIs · local AVX2 CPU
              </div>
            </div>
          </div>

          {/* 8-Task Matrix */}
          <div className="overflow-hidden rounded-lg border border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 bg-zinc-900/90 text-[11px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-3 py-2.5">Real-World Task</th>
                  <th className="px-3 py-2.5">Domain</th>
                  <th className="px-3 py-2.5 text-center">Raw LLM</th>
                  <th className="px-3 py-2.5 text-center">VHW Precision</th>
                  <th className="px-3 py-2.5 text-right">Speed</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 bg-zinc-950/60">
                {REAL_WORLD_BENCHMARK_TASKS.map((task) => {
                  const raw = rawResults[task.id];
                  const vhw = vhwResults[task.id];
                  const isOpen = expandedTaskId === task.id;
                  const latest = vhw || raw;

                  return (
                    <React.Fragment key={task.id}>
                      <tr className="hover:bg-zinc-900/50">
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => setExpandedTaskId(isOpen ? null : task.id)}
                            className="flex items-start gap-2 text-left"
                          >
                            {isOpen ? (
                              <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                            ) : (
                              <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                            )}
                            <div>
                              <div className="font-medium text-zinc-100">{task.title}</div>
                              <div className="mt-0.5 text-[11px] text-zinc-500">
                                {task.description}
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-300">
                          <div>{task.domainLabel}</div>
                          <div className="text-[10px] text-zinc-500">{task.difficulty}</div>
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono">
                          {raw ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                                raw.grade.passed
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : raw.grade.score >= 50
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-rose-500/15 text-rose-300'
                              }`}
                            >
                              {raw.grade.passed ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <XCircle className="h-3 w-3" />
                              )}
                              {raw.grade.score}%
                            </span>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono">
                          {vhw ? (
                            <div className="inline-flex flex-col items-center">
                              <span
                                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                                  vhw.grade.passed
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : vhw.grade.score >= 50
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-rose-500/15 text-rose-300'
                                }`}
                              >
                                {vhw.grade.passed ? (
                                  <CheckCircle2 className="h-3 w-3" />
                                ) : (
                                  <XCircle className="h-3 w-3" />
                                )}
                                {vhw.grade.score}%
                              </span>
                              {vhw.trace.repaired && (
                                <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] text-cyan-400">
                                  <Wrench className="h-2.5 w-2.5" />
                                  {vhw.trace.attempts} tries
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[11px] text-zinc-400">
                          {latest ? (
                            <div>
                              <div>{(latest.elapsedMs / 1000).toFixed(1)}s</div>
                              <div className="text-[10px] text-zinc-500">
                                {latest.tokensPerSec.toFixed(1)} tok/s
                              </div>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              disabled={running || runners.length === 0}
                              onClick={() => void handleRunOne(task.id, 'raw-llm')}
                              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-300 hover:border-zinc-500 disabled:opacity-40"
                            >
                              Raw
                            </button>
                            <button
                              type="button"
                              disabled={running || runners.length === 0}
                              onClick={() => void handleRunOne(task.id, 'vhw-precision')}
                              className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                            >
                              VHW
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-zinc-900/40">
                          <td colSpan={6} className="p-4">
                            <div className="space-y-3">
                              <div className="rounded-md border border-zinc-800 bg-zinc-950 p-2.5 text-[11px] text-zinc-300">
                                <span className="font-semibold text-zinc-400">Ground Truth: </span>
                                {task.groundTruthSummary}
                              </div>

                              <div className="grid gap-3 lg:grid-cols-2">
                                {(['raw-llm', 'vhw-precision'] as ExecutionPipelineMode[]).map(
                                  (m) => {
                                    const r = m === 'raw-llm' ? raw : vhw;
                                    return (
                                      <div
                                        key={m}
                                        className="rounded-lg border border-zinc-800 bg-zinc-950/90 p-3"
                                      >
                                        <div className="flex items-center justify-between border-b border-zinc-800 pb-2 text-xs font-medium">
                                          <span
                                            className={
                                              m === 'vhw-precision'
                                                ? 'text-emerald-300'
                                                : 'text-zinc-300'
                                            }
                                          >
                                            {m === 'vhw-precision'
                                              ? 'VHW Precision-Boost Result'
                                              : 'Raw Local LLM Result'}
                                          </span>
                                          {r && (
                                            <span className="font-mono text-[11px] text-zinc-400">
                                              {r.grade.checksPassed}/{r.grade.checksTotal} checks ·{' '}
                                              {(r.elapsedMs / 1000).toFixed(2)}s
                                            </span>
                                          )}
                                        </div>

                                        {!r ? (
                                          <p className="mt-3 text-[11px] text-zinc-500">
                                            Not run yet. Click{' '}
                                            {m === 'vhw-precision' ? 'VHW' : 'Raw'} to execute on
                                            real local weights.
                                          </p>
                                        ) : (
                                          <div className="mt-2.5 space-y-2.5">
                                            {/* Checks */}
                                            <div className="space-y-1">
                                              {r.grade.details.map((d, idx) => (
                                                <div
                                                  key={idx}
                                                  className="flex items-start gap-1.5 text-[11px]"
                                                >
                                                  {d.ok ? (
                                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                                  ) : (
                                                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                                                  )}
                                                  <span className="text-zinc-200">{d.label}:</span>
                                                  <span className="truncate font-mono text-zinc-400">
                                                    {d.detail}
                                                  </span>
                                                </div>
                                              ))}
                                            </div>

                                            {/* Trace steps */}
                                            {r.trace.steps.length > 0 && (
                                              <div className="rounded border border-zinc-800/80 bg-zinc-900/60 p-2 text-[10px] font-mono text-cyan-300/90">
                                                {r.trace.steps.map((s, i) => (
                                                  <div key={i}>• {s}</div>
                                                ))}
                                              </div>
                                            )}

                                            {/* RGB24 Pixel RAG Provenance */}
                                            {r.trace.rgb24Crc32Hex && (
                                              <div className="rounded border border-emerald-500/20 bg-emerald-950/20 p-2 text-[10px] font-mono text-emerald-300">
                                                RGB24 CRC32: {r.trace.rgb24Crc32Hex} (
                                                {r.trace.rgb24CrcVerified ? 'EXACT MATCH' : 'ERR'}) ·{' '}
                                                {r.trace.rgb24ReadLatencyUs} µs · Sections:{' '}
                                                {r.trace.rgb24RetrievedSections?.join(' | ')}
                                              </div>
                                            )}

                                            {/* PAL Formula */}
                                            {r.trace.palExpression && (
                                              <details className="text-[11px]">
                                                <summary className="cursor-pointer font-medium text-cyan-300">
                                                  Inspect LLM-generated PAL JS formula
                                                </summary>
                                                <pre className="mt-1 max-h-40 overflow-auto rounded border border-zinc-800 bg-zinc-900 p-2 font-mono text-[10px] text-zinc-200">
                                                  {r.trace.palExpression}
                                                </pre>
                                              </details>
                                            )}

                                            {/* Raw output */}
                                            <div>
                                              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                                                Model Output
                                              </div>
                                              <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded border border-zinc-800 bg-zinc-900/80 p-2 font-mono text-[11px] text-zinc-100">
                                                {r.output}
                                              </pre>
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  }
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-zinc-500">
            Zero-leak verification guarantee: self-repair retries feed back only compiler/unit-test
            failures, JSON syntax diagnostics, or rule-violation hints — never hidden ground-truth
            values.
          </p>
        </div>
      ) : (
        /* Custom Interactive Real-World Task Runner */
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-zinc-400">
                Pipeline Mode
                <select
                  value={customMode}
                  onChange={(e) => setCustomMode(e.target.value as ExecutionPipelineMode)}
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100"
                >
                  <option value="vhw-precision">VHW Precision-Boost (PAL + RAG + Repair)</option>
                  <option value="raw-llm">Raw Local LLM (Single-Pass)</option>
                </select>
              </label>

              <label className="text-xs text-zinc-400">
                Task Verifier Profile
                <select
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100"
                >
                  <option value="finance-math">Finance &amp; Math (PAL JS Sandbox)</option>
                  <option value="json-extraction">Strict JSON Extraction</option>
                  <option value="code-gen">JS Code Gen + Live Unit Tests</option>
                  <option value="security-audit">OWASP Security Audit</option>
                  <option value="general">General Document / Reasoning</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setCustomDomain('finance-math');
                  setCustomDocument('');
                  setCustomFnName('');
                  setCustomTestsJson('');
                  setCustomPrompt(
                    'A SaaS startup bills 120 teams at $49/month for 12 months with a 10% annual prepay discount, plus $2,400 untaxed setup fee, 6.5% sales tax on subscriptions only, and a $750 credit applied after tax. Return exact breakdown and final total.'
                  );
                }}
                className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300 hover:border-emerald-500/40"
              >
                <Sparkles className="h-3 w-3 text-emerald-400" />
                Invoice Preset
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomDomain('code-gen');
                  setCustomDocument('');
                  setCustomFnName('chunkArray');
                  setCustomTestsJson(
                    JSON.stringify([
                      { label: 'Even split', args: [[1, 2, 3, 4], 2], expected: [[1, 2], [3, 4]] },
                      { label: 'Remainder chunk', args: [[1, 2, 3, 4, 5], 2], expected: [[1, 2], [3, 4], [5]] },
                      { label: 'Empty', args: [[], 3], expected: [] },
                    ])
                  );
                  setCustomPrompt(
                    'Write a non-mutating JS function `chunkArray(arr, size)` that splits `arr` into chunks of length `size` (return `[]` if `size <= 0` or empty). Return ONLY a ```js block.'
                  );
                }}
                className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300 hover:border-cyan-500/40"
              >
                <FileCode2 className="h-3 w-3 text-cyan-400" />
                Code + Tests Preset
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomDomain('general');
                  setCustomFnName('');
                  setCustomTestsJson('');
                  setCustomDocument(ENTERPRISE_HANDBOOK_DOC);
                  setCustomPrompt(
                    'What is the approved post-quantum signature algorithm pilot and what algorithms are prohibited according to the handbook?'
                  );
                }}
                className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300 hover:border-emerald-500/40"
              >
                <FileText className="h-3 w-3 text-emerald-400" />
                Load 22-Section Handbook (RGB24 RAG)
              </button>
            </div>

            <label className="block text-xs text-zinc-400">
              Task Prompt
              <textarea
                rows={4}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 p-2.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                placeholder="Enter any real-world finance, code, extraction, or analysis task..."
              />
            </label>

            <label className="block text-xs text-zinc-400">
              Optional Source Document (Packed into lossless RGB24 Pixel Archive in VHW mode)
              <textarea
                rows={3}
                value={customDocument}
                onChange={(e) => setCustomDocument(e.target.value)}
                className="mt-1 w-full rounded-md border border-zinc-800 bg-zinc-900/70 p-2 font-mono text-[11px] text-zinc-200 focus:border-cyan-500 focus:outline-none"
                placeholder="Paste markdown, logs, contract, or policy handbook (use ## Section headers for sharpest RGB24 chunk indexing)..."
              />
            </label>

            {customDomain === 'code-gen' && (
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-xs text-zinc-400">
                  Function Name
                  <input
                    value={customFnName}
                    onChange={(e) => setCustomFnName(e.target.value)}
                    placeholder="e.g. chunkArray"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
                  />
                </label>
                <label className="text-xs text-zinc-400 sm:col-span-2">
                  Unit Tests JSON (optional)
                  <input
                    value={customTestsJson}
                    onChange={(e) => setCustomTestsJson(e.target.value)}
                    placeholder='[{"label":"t1","args":[[1,2],1],"expected":[[1],[2]]}]'
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 font-mono text-[11px] text-zinc-100"
                  />
                </label>
              </div>
            )}

            <button
              type="button"
              disabled={running || runners.length === 0 || !customPrompt.trim()}
              onClick={() => void handleRunCustom()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? 'Executing on Local LLM…' : 'Execute Real-World Task'}
            </button>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2 text-xs font-medium text-zinc-200">
              <span>Verified Execution Output</span>
              {customResult && (
                <span className="font-mono text-[11px] text-emerald-400">
                  {customResult.grade.score}% · {(customResult.elapsedMs / 1000).toFixed(2)}s ·{' '}
                  {customResult.tokensPerSec.toFixed(1)} tok/s
                </span>
              )}
            </div>

            {!customResult ? (
              <p className="mt-6 text-center text-xs text-zinc-500">
                Submit a task on the left to run live inference on your cached local ONNX weights.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-100">
                  {customResult.output}
                </pre>

                <div className="space-y-1">
                  {customResult.grade.details.map((d, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-[11px]">
                      {d.ok ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                      )}
                      <span className="text-zinc-200">{d.label}:</span>
                      <span className="font-mono text-zinc-400">{d.detail}</span>
                    </div>
                  ))}
                </div>

                {customResult.trace.palExpression && (
                  <details className="text-[11px]">
                    <summary className="cursor-pointer font-medium text-cyan-300">
                      PAL Sandbox JS Expression
                    </summary>
                    <pre className="mt-1 overflow-auto rounded border border-zinc-800 bg-zinc-950 p-2 font-mono text-[10px] text-zinc-200">
                      {customResult.trace.palExpression}
                    </pre>
                  </details>
                )}

                {customResult.trace.steps.length > 0 && (
                  <div className="rounded border border-zinc-800 bg-zinc-950 p-2 font-mono text-[10px] text-cyan-300">
                    {customResult.trace.steps.map((s, i) => (
                      <div key={i}>• {s}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
