import React, { useEffect, useState } from 'react';
import { Play, StepBack, StepForward, RotateCcw, Terminal, Code2, Upload } from 'lucide-react';
import {
  executeVhwProgram,
  ExecutionResult,
  PixelCell,
  VHW_EXAMPLES,
} from '../engine/vhwRuntime';
import {
  AETHER_EXAMPLES,
  POLYGLOT_LANGUAGES,
  POLYGLOT_SAMPLES,
  PolyglotLang,
  transpilePolyglotToVhw,
} from '../engine/universalModality';

interface CodeWorkbenchProps {
  onCellsUpdated?: (cells: PixelCell[]) => void;
  onResultMetric?: (res: ExecutionResult) => void;
  externalCodeRequest?: { id: number; code: string } | null;
}

export const CodeWorkbench: React.FC<CodeWorkbenchProps> = ({
  onCellsUpdated,
  onResultMetric,
  externalCodeRequest,
}) => {
  const [lang, setLang] = useState<PolyglotLang>('vhw');
  const [selectedExId, setSelectedExId] = useState(VHW_EXAMPLES[0].id);
  const [selectedAeExId, setSelectedAeExId] = useState(AETHER_EXAMPLES[0].id);
  const [code, setCode] = useState(VHW_EXAMPLES[0].code);
  const [transpiledIr, setTranspiledIr] = useState<string | null>(null);
  const [showIr, setShowIr] = useState(false);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [seekTick, setSeekTick] = useState(0);

  const runCode = (srcToRun = code, activeLang: PolyglotLang = lang) => {
    const vhwSource =
      activeLang === 'vhw' ? srcToRun : transpilePolyglotToVhw(activeLang, srcToRun);
    setTranspiledIr(activeLang === 'vhw' || activeLang === 'aether' ? null : vhwSource);
    const res = executeVhwProgram(vhwSource);
    setResult(res);
    setSeekTick(Math.max(0, res.tape.length - 1));
    onCellsUpdated?.(res.cells);
    onResultMetric?.(res);
  };

  useEffect(() => {
    if (externalCodeRequest?.code) {
      const extCode = externalCodeRequest.code;
      const isAether =
        extCode.includes('Angel Aether') ||
        extCode.includes('|>') ||
        extCode.includes('vhw_gpu_compute') ||
        extCode.includes('wit_link') ||
        extCode.includes('aether_boot') ||
        /\bfn\s+\w+\s*\([^)]*\)\s*->/.test(extCode) ||
        /\bprint\s+["'`]/.test(extCode) ||
        extCode.includes('=>');
      const targetLang: PolyglotLang = isAether ? 'aether' : 'vhw';
      setLang(targetLang);
      setShowIr(false);
      setCode(extCode);
      runCode(extCode, targetLang);
      return;
    }
    runCode(VHW_EXAMPLES[0].code, 'vhw');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCodeRequest?.id]);

  const handleSelectLanguage = (nextLang: PolyglotLang) => {
    setLang(nextLang);
    if (nextLang === 'vhw') {
      const ex = VHW_EXAMPLES.find((item) => item.id === selectedExId) || VHW_EXAMPLES[0];
      setCode(ex.code);
      setShowIr(false);
      runCode(ex.code, 'vhw');
    } else if (nextLang === 'aether') {
      const ex = AETHER_EXAMPLES.find((item) => item.id === selectedAeExId) || AETHER_EXAMPLES[0];
      setCode(ex.code);
      setShowIr(false);
      runCode(ex.code, 'aether');
    } else {
      const sample = POLYGLOT_SAMPLES[nextLang];
      setCode(sample);
      runCode(sample, nextLang);
    }
  };

  const handleSelectExample = (id: string) => {
    setLang('vhw');
    setSelectedExId(id);
    const ex = VHW_EXAMPLES.find((item) => item.id === id);
    if (ex) {
      setCode(ex.code);
      setShowIr(false);
      runCode(ex.code, 'vhw');
    }
  };

  const handleSelectAetherExample = (id: string) => {
    setLang('aether');
    setSelectedAeExId(id);
    const ex = AETHER_EXAMPLES.find((item) => item.id === id);
    if (ex) {
      setCode(ex.code);
      setShowIr(false);
      runCode(ex.code, 'aether');
    }
  };

  const handleLoadSourceFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const text = await f.text();
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    const extMap: Record<string, PolyglotLang> = {
      vhw: 'vhw',
      ae: 'aether',
      aether: 'aether',
      py: 'python',
      js: 'javascript',
      mjs: 'javascript',
      ts: 'typescript',
      tsx: 'typescript',
      rs: 'rust',
      c: 'cpp',
      cpp: 'cpp',
      cc: 'cpp',
      go: 'go',
      sql: 'sql',
      sol: 'solidity',
    };
    const detected: PolyglotLang = extMap[ext] || 'vhw';
    setLang(detected);
    setCode(text);
    setShowIr(detected !== 'vhw');
    runCode(text, detected);
  };

  const activeFrame =
    result && result.tape.length > 0
      ? result.tape[Math.max(0, Math.min(result.tape.length - 1, seekTick))]
      : null;

  const activeExample =
    lang === 'vhw' ? VHW_EXAMPLES.find((e) => e.id === selectedExId) : undefined;
  const activeAetherExample =
    lang === 'aether' ? AETHER_EXAMPLES.find((e) => e.id === selectedAeExId) : undefined;
  const activeLangMeta = POLYGLOT_LANGUAGES.find((l) => l.id === lang);
  const errorLineNum =
    result && !result.ok
      ? result.errorLine ??
        (() => {
          const m = String(result.error || '').match(/line\s+(\d+)|\bL(\d+)\b/i);
          return m ? Number(m[1] || m[2]) : undefined;
        })()
      : undefined;
  const errorSourceLine =
    errorLineNum && errorLineNum >= 1
      ? code.replace(/\r\n?/g, '\n').split('\n')[errorLineNum - 1]
      : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-4">
      {/* Editor + Polyglot Selector + Time-Machine Controls */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <span>Universal Polyglot &amp; VHW Editor</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {activeExample
                ? activeExample.summary
                : activeAetherExample
                  ? `Native Angel Aether (.ae) — ${activeAetherExample.description}`
                  : `Transpiles ${activeLangMeta?.label || lang} directly into VHW pixel-superposition IR.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={lang}
              onChange={(e) => handleSelectLanguage(e.target.value as PolyglotLang)}
              aria-label="Programming Language"
              className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 text-xs text-cyan-300 font-semibold outline-none focus:border-cyan-500"
            >
              {POLYGLOT_LANGUAGES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>

            {lang === 'vhw' && (
              <select
                value={selectedExId}
                onChange={(e) => handleSelectExample(e.target.value)}
                aria-label="VHW Program Example"
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-500"
              >
                {VHW_EXAMPLES.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.category} · {ex.title}
                  </option>
                ))}
              </select>
            )}

            {lang === 'aether' && (
              <select
                value={selectedAeExId}
                onChange={(e) => handleSelectAetherExample(e.target.value)}
                aria-label="Angel Aether Example"
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-500"
              >
                {AETHER_EXAMPLES.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    ÆTHER · {ex.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              runCode();
            }
          }}
          spellCheck={false}
          rows={15}
          className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg p-3.5 font-mono text-[13px] leading-relaxed text-[#D8E5F8] outline-none focus:border-cyan-500 resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => runCode()}
              className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {lang === 'vhw'
                  ? 'Run Program'
                  : lang === 'aether'
                    ? 'Run Angel Aether (.ae)'
                    : `Transpile & Run (${activeLangMeta?.ext})`}
              </span>
            </button>
            <button
              onClick={() => handleSelectLanguage(lang)}
              className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-slate-300 text-xs font-medium hover:border-slate-500 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Sample</span>
            </button>
            <label className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-slate-200 text-xs font-medium hover:border-cyan-500/40 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>Open Code File</span>
              <input
                type="file"
                accept=".vhw,.ae,.aether,.py,.js,.ts,.tsx,.rs,.c,.cpp,.go,.sql,.sol,.txt"
                className="hidden"
                onChange={(e) => handleLoadSourceFile(e.target.files)}
              />
            </label>
            {transpiledIr && (
              <button
                onClick={() => setShowIr((v) => !v)}
                className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-cyan-300 text-xs font-medium hover:border-cyan-500/40 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{showIr ? 'Hide VHW IR' : 'Inspect VHW IR'}</span>
              </button>
            )}
          </div>
          <span className="text-xs text-slate-500 font-mono">Ctrl + Enter to execute</span>
        </div>

        {showIr && transpiledIr && (
          <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-cyan-200/90 max-h-[160px] overflow-auto whitespace-pre-wrap">
            {transpiledIr}
          </pre>
        )}

        {/* Reversible Execution Tape Scrubber */}
        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-200">
              Time-Machine Execution Tape
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setSeekTick((t) => Math.max(0, t - 1))}
                disabled={!result || seekTick <= 0}
                className="px-2.5 py-1 rounded bg-[#10151F] border border-[#1E2738] text-xs text-slate-300 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <StepBack className="w-3 h-3" />
                <span>Step -1</span>
              </button>
              <button
                onClick={() =>
                  setSeekTick((t) =>
                    Math.min((result?.tape.length || 1) - 1, t + 1)
                  )
                }
                disabled={!result || seekTick >= result.tape.length - 1}
                className="px-2.5 py-1 rounded bg-[#10151F] border border-[#1E2738] text-xs text-slate-300 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <StepForward className="w-3 h-3" />
                <span>Step +1</span>
              </button>
              <span className="font-mono text-xs text-cyan-300 tabular-nums ml-2">
                Tick {seekTick} / {Math.max(0, (result?.tape.length || 1) - 1)}
              </span>
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(0, (result?.tape.length || 1) - 1)}
            value={seekTick}
            onChange={(e) => setSeekTick(Number(e.target.value))}
            className="w-full accent-cyan-500"
          />
        </div>
      </div>

      {/* Output & Snapshot Column */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-[#1E2738] pb-3">
          <h3 className="text-sm font-semibold text-[#E6EDF7]">Execution Output</h3>
          {result && (
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {result.tokensCount} tokens · {result.astNodesCount} AST ·{' '}
              {result.elapsedMs.toFixed(2)} ms
            </span>
          )}
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3.5 font-mono text-xs leading-relaxed min-h-[190px] max-h-[250px] overflow-y-auto whitespace-pre-wrap">
          {result ? (
            result.ok ? (
              <span className="text-emerald-300">
                {result.output.length > 0
                  ? result.output.join('\n')
                  : '(Program completed with no printed lines)'}
              </span>
            ) : (
              <div className="space-y-2 text-rose-400">
                <div className="flex flex-wrap items-center gap-2">
                  {errorLineNum !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[11px] font-semibold">
                      Line {errorLineNum}
                    </span>
                  )}
                  <span>Error: {result.error}</span>
                </div>
                {errorSourceLine !== undefined && (
                  <div className="bg-rose-950/40 border border-rose-500/30 rounded px-2.5 py-1.5 text-rose-200 overflow-x-auto">
                    <span className="text-rose-400/80 mr-2 select-none">{errorLineNum} |</span>
                    <span>{errorSourceLine}</span>
                  </div>
                )}
                {result.output.length > 0 && (
                  <div className="border-t border-[#1E2738] pt-2 text-emerald-300/80">
                    {result.output.join('\n')}
                  </div>
                )}
              </div>
            )
          ) : (
            <span className="text-slate-500">Run a VHW or polyglot program to inspect output.</span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <h4 className="text-xs font-semibold text-slate-200">
            Reversible Audit Snapshot (Tick {seekTick})
          </h4>
          {activeFrame && (
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              Line {activeFrame.line} · {activeFrame.op} · Hash {activeFrame.frameHash || '0x00000000'}
              {typeof result?.witBindingsCount === 'number' ? ` · WIT Handles ${result.witBindingsCount}` : ''}
            </span>
          )}
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs space-y-2 flex-1 min-h-[170px] max-h-[240px] overflow-y-auto">
          {activeFrame ? (
            <>
              <div className="text-cyan-300">{activeFrame.detail}</div>
              <div className="border-t border-[#1E2738] pt-2 text-slate-300">
                {Object.keys(activeFrame.vars).length === 0 ? (
                  <span className="text-slate-500">No bound variables at this tick.</span>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <tbody>
                      {Object.entries(activeFrame.vars).map(([k, v]) => (
                        <tr key={k} className="border-b border-[#1E2738]/60 last:border-0">
                          <td className="py-1 pr-3 text-slate-400">{k}</td>
                          <td className="py-1 text-slate-200 break-all">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {activeFrame.activeCells.length > 0 && (
                <div className="border-t border-[#1E2738] pt-2 text-slate-400 tabular-nums">
                  Active pixel mutations at tick: {activeFrame.activeCells.length}
                </div>
              )}
            </>
          ) : (
            <span className="text-slate-500">No tape frames recorded yet.</span>
          )}
        </div>
      </div>
    </div>
  );
};
