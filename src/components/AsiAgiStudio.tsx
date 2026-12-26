import React, { useEffect, useState } from 'react';
import {
  Atom,
  Brain,
  Calculator,
  CheckCircle2,
  Code2,
  Cpu,
  Download,
  Lock,
  Network,
  Play,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  ASI_STACK_TIERS,
  AsiCognitiveResult,
  FullGapAuditReport,
  runAsiCognitiveCycle,
  runFullSystemAudit,
} from '../engine/asiShortcutEngine';
import {
  InstalledLocalRunner,
  installLocalRunnerVersion,
  listInstalledLocalRunners,
  runHostNodeLlmInference,
} from '../engine/vhwLlmEngine';
import { executeVhwProgram } from '../engine/vhwRuntime';
import { AsiMathScienceLab } from './AsiMathScienceLab';
import { AsiCodeArchSecLab } from './AsiCodeArchSecLab';
import { AsiCausalRsiLab } from './AsiCausalRsiLab';

interface AsiAgiStudioProps {
  onProgramElapsed?: (ms: number) => void;
  onOpenCodeInIde?: (code: string) => void;
}

type StudioSubTab =
  | 'asi'
  | 'tot_swarm'
  | 'causal_rsi'
  | 'math'
  | 'quantum_control'
  | 'coding'
  | 'architecture'
  | 'security'
  | 'audit';

export const AsiAgiStudio: React.FC<AsiAgiStudioProps> = ({
  onProgramElapsed,
  onOpenCodeInIde,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>('asi');

  const [asiGoal, setAsiGoal] = useState<string>(
    'Synthesize a full VHW singularity proof across Jacobi eigenvalues, 4-qubit Grover, Roofline architecture, and Post-Quantum Ring-LWE'
  );
  const [asiResult, setAsiResult] = useState<AsiCognitiveResult>(() =>
    runAsiCognitiveCycle(
      'Synthesize a full VHW singularity proof across Jacobi eigenvalues, 4-qubit Grover, Roofline architecture, and Post-Quantum Ring-LWE',
      (src) => executeVhwProgram(src, { captureTape: false })
    )
  );

  // Real Local ONNX LLM Synthesis Bridge state (zero external APIs)
  const [localRunners, setLocalRunners] = useState<InstalledLocalRunner[]>([]);
  const [llmLoading, setLlmLoading] = useState<boolean>(false);
  const [llmInstalling, setLlmInstalling] = useState<boolean>(false);
  const [llmSynthesisText, setLlmSynthesisText] = useState<string>('');
  const [llmMeta, setLlmMeta] = useState<string>('');
  const [llmError, setLlmError] = useState<string>('');

  // 18-Subsystem Audit state
  const [auditReport, setAuditReport] = useState<FullGapAuditReport | null>(null);

  useEffect(() => {
    void listInstalledLocalRunners()
      .then((res) => setLocalRunners(res.runners))
      .catch(() => {});
  }, []);

  const handleRunAsi = (goalOverride?: string) => {
    const target = goalOverride ?? asiGoal;
    if (goalOverride) setAsiGoal(goalOverride);
    const res = runAsiCognitiveCycle(target, (src) => executeVhwProgram(src, { captureTape: false }));
    setAsiResult(res);
    setLlmSynthesisText('');
    setLlmMeta('');
    setLlmError('');
    onProgramElapsed?.(res.totalElapsedMs);
  };

  const handleInstallFastLocalRunner = async () => {
    setLlmInstalling(true);
    setLlmError('');
    try {
      const inst = await installLocalRunnerVersion('onnx-community/SmolLM2-135M-Instruct-ONNX', 'int8');
      setLocalRunners(inst.runners);
      setLlmMeta(`Installed ${inst.repoId} (${inst.dtype}) locally on VHW Host.`);
    } catch (err: any) {
      setLlmError(err?.message || 'Failed to install local ONNX runner.');
    } finally {
      setLlmInstalling(false);
    }
  };

  const handleRunLocalLlmSynthesis = async () => {
    if (!asiResult.llmGroundingPrompt) return;
    setLlmLoading(true);
    setLlmError('');
    setLlmSynthesisText('');
    try {
      const runner =
        localRunners.find((r) => r.isDefault) ||
        localRunners[0] || {
          repoId: 'onnx-community/SmolLM2-135M-Instruct-ONNX',
          dtype: 'int8' as const,
        };
      const out = await runHostNodeLlmInference(
        runner.repoId,
        asiResult.llmGroundingPrompt,
        runner.dtype,
        220,
        {
          fallbackToCached: true,
          systemContext:
            'You are the local VHW ASI Engineering Synthesizer. Ground every claim strictly in the provided certified telemetry.',
        }
      );
      setLlmSynthesisText(out.reply);
      setLlmMeta(
        `${out.repoId.split('/').pop()} (${out.dtype}) · ${out.tokensGenerated} tok @ ${out.tokensPerSec} tok/s · ${out.genMs} ms`
      );
      onProgramElapsed?.(out.genMs);
    } catch (err: any) {
      setLlmError(
        err?.message ||
          'No local ONNX runner loaded yet. Click Install SmolLM2-135M (int8) to run 100% locally.'
      );
    } finally {
      setLlmLoading(false);
    }
  };

  const handleRunAudit = () => {
    const rep = runFullSystemAudit((src) => executeVhwProgram(src, { captureTape: false }));
    setAuditReport(rep);
    onProgramElapsed?.(rep.totalMs);
  };

  const subTabs: Array<{ id: StudioSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'asi', label: 'ASI Singularity', icon: Brain },
    { id: 'tot_swarm', label: 'Tree-of-Thought & Swarm', icon: Network },
    { id: 'causal_rsi', label: 'Causal SCM & Self-Improve', icon: Cpu },
    { id: 'math', label: 'Math Engineering', icon: Calculator },
    { id: 'quantum_control', label: 'Quantum & Control', icon: Atom },
    { id: 'coding', label: 'Coding & Formal', icon: Code2 },
    { id: 'architecture', label: 'Architecture & VHW', icon: Network },
    { id: 'security', label: 'PQ Crypto & Security', icon: Lock },
    { id: 'audit', label: '18-Check Audit', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-4">
      {/* Workbench Header & 7-Tab Navigation */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#E6EDF7] flex items-center gap-2">
              <Brain className="w-4 h-4 text-cyan-400" />
              <span>ASI / AGI Singularity Workbench · Mathematical Engineering · Post-Quantum VHW</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Certified double-precision numerical linear algebra, RK45 chaos, Crank-Nicolson PDE, BFGS, 6-qubit Grover, PID/Bode, 2D FEM, SAST/fuzz verification, Roofline/M/M/c architecture, Ring-LWE q=3329 KEM, and 1536-bit Schnorr ZK proofs.
            </p>
          </div>
          <span className="text-[11px] font-mono text-emerald-300 whitespace-nowrap shrink-0">
            8-Tier VHW · 100% Local Zero-Mock
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1E2738]">
          {subTabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  subTab === t.id
                    ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                    : 'bg-[#090C12] border-[#1E2738] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── TAB 1: 8-TIER ASI / AGI SINGULARITY ORCHESTRATOR ─────────────── */}
      {subTab === 'asi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                8-Tier ASI / AGI Singularity Stack
              </h3>
              <span className="text-[11px] font-mono text-emerald-300">Constitutional Airgap</span>
            </div>

            <div className="divide-y divide-[#1E2738]">
              {ASI_STACK_TIERS.map((tier) => (
                <div key={tier.tier} className="py-2 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-cyan-300">
                      T{tier.tier} · {tier.name}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">{tier.substrate}</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{tier.role}</p>
                  <div className="text-[11px] font-mono text-slate-500">
                    Replaces: {tier.bypassedHardware}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Recursive Neuro-Symbolic Verification &amp; Local LLM Synthesis
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {asiResult.domain} · {asiResult.totalElapsedMs} ms · {asiResult.safetyVerdict}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={asiGoal}
                onChange={(e) => setAsiGoal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRunAsi();
                }}
                aria-label="ASI engineering goal"
                placeholder="Enter math, quantum/FEM, formal coding, Roofline architecture, or post-quantum security goal..."
                className="flex-1 min-w-[220px] bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 text-xs text-[#E6EDF7] focus:outline-none focus:border-cyan-500"
              />
              <button
                onClick={() => handleRunAsi()}
                className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Execute 8-Tier Proof</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 mr-1">Deep Presets:</span>
              {[
                {
                  label: 'Full Singularity',
                  goal: 'Synthesize a full VHW singularity proof across Jacobi eigenvalues, 4-qubit Grover, Roofline architecture, and Post-Quantum Ring-LWE',
                },
                {
                  label: 'Math Eigen/RK45/BFGS',
                  goal: 'Verify Jacobi eigenvalues, QR orthogonality, RK45 Lorenz chaos, Crank-Nicolson PDE, and Rosenbrock BFGS convergence',
                },
                {
                  label: 'Quantum Grover & FEM',
                  goal: 'Run 4-qubit Grover search, surface-code noise threshold, PID Bode phase margin, and 2D FEM bridge truss',
                },
                {
                  label: 'Formal AST & Fuzz',
                  goal: 'Run algebraic property-based formal verification, CFG Big-O analysis, and polyglot SIMD lowering',
                },
                {
                  label: 'Roofline & M/M/c',
                  goal: 'Compute Williams Roofline ridge point, Erlang-C M/M/c latency, PBFT quorum, and zero-hop hardware shortcut',
                },
                {
                  label: 'PQ Ring-LWE & ZK',
                  goal: 'Prove Post-Quantum Ring-LWE q=3329 encapsulation, 1536-bit Schnorr ZK proof, and SHA-256 Merkle inclusion',
                },
              ].map((p) => (
                <button
                  key={p.label}
                  onClick={() => handleRunAsi(p.goal)}
                  className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] hover:border-cyan-500/40 text-slate-300 whitespace-nowrap"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* 4-Card Certified Proof Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono tabular-nums">
              {asiResult.proofMetrics.map((m) => (
                <div key={m.label} className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                  <div className="text-[11px] font-sans text-slate-400 truncate">{m.label}</div>
                  <div
                    className={`text-sm font-semibold mt-0.5 truncate ${
                      m.verified ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {m.value}
                  </div>
                  {m.unit && <div className="text-[10px] text-slate-500 truncate">{m.unit}</div>}
                </div>
              ))}
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
              <div className="text-[11px] font-mono text-emerald-300 font-semibold">
                Verified Deterministic Conclusion ({asiResult.confidenceMode})
              </div>
              <p className="text-xs text-[#E6EDF7] leading-relaxed">{asiResult.verifiedAnswer}</p>
            </div>

            {/* 8-Tier Execution Trace */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1E2738] text-slate-400">
                    <th className="py-1.5 pr-3 font-medium">Tier</th>
                    <th className="py-1.5 pr-3 font-medium">Certified Trace</th>
                    <th className="py-1.5 pr-3 text-right font-medium">Time</th>
                    <th className="py-1.5 text-right font-medium">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2738]/70">
                  {asiResult.tiers.map((tr) => (
                    <tr key={tr.tier}>
                      <td className="py-1.5 pr-3 font-mono text-cyan-300 whitespace-nowrap">
                        T{tr.tier}
                      </td>
                      <td className="py-1.5 pr-3 text-slate-300">{tr.summary}</td>
                      <td className="py-1.5 pr-3 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {tr.elapsedMs} ms
                      </td>
                      <td
                        className={`py-1.5 text-right font-mono font-semibold uppercase whitespace-nowrap ${
                          tr.status === 'blocked'
                            ? 'text-rose-400'
                            : tr.status === 'repaired'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {tr.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Synthesized Angel Aether Proof Code */}
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-slate-400">
                  Synthesized Angel Aether (.ae) Proof Script
                </span>
                {onOpenCodeInIde && (
                  <button
                    onClick={() => onOpenCodeInIde(asiResult.synthesizedAetherCode)}
                    className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] hover:border-cyan-400 text-[11px] text-cyan-300 whitespace-nowrap"
                  >
                    Open in Language IDE
                  </button>
                )}
              </div>
              <pre className="text-[11px] font-mono text-cyan-300 whitespace-pre-wrap overflow-x-auto">
                {asiResult.synthesizedAetherCode}
              </pre>
              {asiResult.programOutput.length > 0 && (
                <div className="border-t border-[#1E2738] pt-2 text-[11px] font-mono text-emerald-300">
                  VM Output: {asiResult.programOutput.join(' | ')}
                </div>
              )}
            </div>

            {/* Real Local ONNX LLM Neural Grounding Bridge */}
            {asiResult.llmGroundingPrompt && (
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Real Local ONNX LLM Grounded Synthesis (Zero External APIs)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {localRunners.length === 0 && (
                      <button
                        onClick={handleInstallFastLocalRunner}
                        disabled={llmInstalling}
                        className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] hover:border-amber-400 text-[11px] text-amber-300 flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                      >
                        <Download className="w-3 h-3" />
                        <span>{llmInstalling ? 'Installing...' : 'Install SmolLM2-135M (int8)'}</span>
                      </button>
                    )}
                    <button
                      onClick={handleRunLocalLlmSynthesis}
                      disabled={llmLoading}
                      className="px-3 py-1 rounded bg-emerald-500 text-[#041318] text-[11px] font-bold hover:bg-emerald-400 whitespace-nowrap disabled:opacity-50"
                    >
                      {llmLoading ? 'Synthesizing on Local CPU...' : 'Synthesize with Local ONNX LLM'}
                    </button>
                  </div>
                </div>
                {llmMeta && (
                  <div className="text-[11px] font-mono text-cyan-300 tabular-nums">{llmMeta}</div>
                )}
                {llmError && <div className="text-xs text-rose-400">{llmError}</div>}
                {llmSynthesisText && (
                  <pre className="text-xs font-sans text-slate-200 whitespace-pre-wrap leading-relaxed border-t border-[#1E2738] pt-2">
                    {llmSynthesisText}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── TAB 1B: MULTI-BRANCH TREE-OF-THOUGHT & 5-ORACLE BYZANTINE SWARM ── */}
      {subTab === 'tot_swarm' && <AsiCausalRsiLab mode="tot_swarm" onElapsed={onProgramElapsed} />}

      {/* ─── TAB 1C: CAUSAL DO-CALCULUS & FORMAL RECURSIVE SELF-IMPROVEMENT ── */}
      {subTab === 'causal_rsi' && <AsiCausalRsiLab mode="causal_rsi" onElapsed={onProgramElapsed} />}

      {/* ─── TAB 2: MATHEMATICAL ENGINEERING LAB ──────────────────────────── */}
      {subTab === 'math' && <AsiMathScienceLab mode="math" onElapsed={onProgramElapsed} />}

      {/* ─── TAB 3: QUANTUM, CONTROL SYSTEMS & 2D FEM LAB ─────────────────── */}
      {subTab === 'quantum_control' && (
        <AsiMathScienceLab mode="quantum_control" onElapsed={onProgramElapsed} />
      )}

      {/* ─── TAB 4: ADVANCED CODING, SAST & FORMAL VERIFICATION ───────────── */}
      {subTab === 'coding' && (
        <AsiCodeArchSecLab
          mode="coding"
          onElapsed={onProgramElapsed}
          onOpenCodeInIde={onOpenCodeInIde}
        />
      )}

      {/* ─── TAB 5: SYSTEMS ARCHITECTURE, ROOFLINE & VHW SINGULARITY ──────── */}
      {subTab === 'architecture' && (
        <AsiCodeArchSecLab
          mode="architecture"
          onElapsed={onProgramElapsed}
          onOpenCodeInIde={onOpenCodeInIde}
        />
      )}

      {/* ─── TAB 6: POST-QUANTUM CRYPTO, ZERO-KNOWLEDGE & STRIDE ──────────── */}
      {subTab === 'security' && (
        <AsiCodeArchSecLab
          mode="security"
          onElapsed={onProgramElapsed}
          onOpenCodeInIde={onOpenCodeInIde}
        />
      )}

      {/* ─── TAB 7: 18-SUBSYSTEM LIVE ENGINEERING & SINGULARITY AUDIT ─────── */}
      {subTab === 'audit' && (
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#E6EDF7] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Full 18-Subsystem Engineering &amp; Post-Quantum Singularity Audit</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Runs live mathematical, quantum, control, FEM, Ring-LWE, Schnorr ZK, SHA-256 Merkle, SAST/fuzz, Roofline/M/M/c, ExaB/s mapping, and Angel Aether VM assertions.
              </p>
            </div>
            <button
              onClick={handleRunAudit}
              className="px-4 py-2 rounded-lg bg-emerald-500 text-[#041318] text-xs font-bold hover:bg-emerald-400 whitespace-nowrap shrink-0"
            >
              Run All 18 Live Engine Checks
            </button>
          </div>

          {!auditReport ? (
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-6 text-center space-y-2">
              <p className="text-xs text-slate-400">
                Click Run All 18 Live Engine Checks to certify every mathematical, cryptographic, architectural, and VHW subsystem.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                data-testid="audit-summary"
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums"
              >
                <span
                  className={
                    auditReport.passedChecks === auditReport.totalChecks
                      ? 'text-emerald-300 font-semibold'
                      : 'text-amber-300 font-semibold'
                  }
                >
                  Verified: {auditReport.passedChecks} / {auditReport.totalChecks} Subsystems Passed
                </span>
                <span className="text-slate-400">Total Audit Time: {auditReport.totalMs} ms</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#1E2738] text-slate-400">
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 font-medium">Subsystem</th>
                      <th className="py-2 pr-3 font-medium">Live Proof Evidence</th>
                      <th className="py-2 text-right font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2738]/70">
                    {auditReport.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          {item.passed ? (
                            <span className="inline-flex items-center gap-1 font-mono text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              PASS
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-rose-400 font-semibold">
                              <XCircle className="w-3.5 h-3.5" />
                              FAIL
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-slate-200">{item.subsystem}</div>
                          <div className="text-[11px] text-slate-400">{item.capability}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-cyan-300">
                          {item.evidence}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                          {item.elapsedMs} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
