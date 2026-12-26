import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Cpu,
  KeyRound,
  Lock,
  Network,
  Play,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  analyzeCodeEngineering,
  analyzeDistributedArchitecture,
  buildAndVerifyMerkleProof,
  computeRooflineModel,
  generateStrideThreatModel,
  PolyglotAlgoId,
  PolyglotTargetLang,
  runPropertyBasedVerification,
  runRingLweKem,
  runSchnorrZkProof,
  transpileAlgorithmPolyglot,
  VHW_SINGULARITY_UNITS,
} from '../engine/advancedCodeArchSecEngine';
import {
  HARDWARE_SHORTCUT_PIPELINES,
  HardwareShortcutBenchmarkResult,
  runHardwareBypassBenchmark,
  ShortcutPipelineId,
} from '../engine/asiShortcutEngine';
import { executeVhwProgram } from '../engine/vhwRuntime';
import { RooflineCanvas } from './ScientificCanvasPlots';

interface AsiCodeArchSecLabProps {
  mode: 'coding' | 'architecture' | 'security';
  onElapsed?: (ms: number) => void;
  onOpenCodeInIde?: (code: string) => void;
}

const VULNERABLE_SAMPLE = `function handleUserRequest(req, db, config) {
  const apiKey = "sk_live_998877665544332211";
  const sql = \`SELECT * FROM accounts WHERE id = \${req.query.id}\`;
  if (req.headers.token === config.adminToken) {
    const out = eval(req.body.expr);
    for (let i = 0; i < req.body.items.length; i++) {
      for (let j = 0; j < req.body.items.length; j++) {
        if (i !== j && req.body.items[i] === req.body.items[j]) {
          db.query(sql);
        }
      }
    }
    return out;
  }
  return null;
}`;

const HARDENED_SAMPLE = `function binarySearchSorted(sortedArr, target) {
  let lo = 0;
  let hi = sortedArr.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const val = sortedArr[mid];
    if (val === target) return mid;
    if (val < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}`;

export const AsiCodeArchSecLab: React.FC<AsiCodeArchSecLabProps> = ({
  mode,
  onElapsed,
  onOpenCodeInIde,
}) => {
  // ── 1. Advanced Coding, SAST & Formal Verification state ────────────────
  const [sourceCode, setSourceCode] = useState<string>(VULNERABLE_SAMPLE);
  const [fuzzSuite, setFuzzSuite] = useState<'ring_lwe_roundtrip' | 'modular_group' | 'sort_invariants'>(
    'ring_lwe_roundtrip'
  );
  const [fuzzReport, setFuzzReport] = useState(() => runPropertyBasedVerification('ring_lwe_roundtrip'));
  const [polyAlgo, setPolyAlgo] = useState<PolyglotAlgoId>('bitnet_gemv');
  const [polyLang, setPolyLang] = useState<PolyglotTargetLang>('rust');

  // ── 2. Systems Architecture & VHW Singularity state ─────────────────────
  const [peakGflops, setPeakGflops] = useState<number>(64000);
  const [memBwGbs, setMemBwGbs] = useState<number>(3200);
  const [arrivalRps, setArrivalRps] = useState<number>(4200);
  const [serviceRps, setServiceRps] = useState<number>(650);
  const [serversC, setServersC] = useState<number>(8);
  const [parallelP, setParallelP] = useState<number>(0.96);
  const [pbftNodes, setPbftNodes] = useState<number>(10);

  const [selectedPipe, setSelectedPipe] = useState<ShortcutPipelineId>('sd_to_screen');
  const [payloadKb, setPayloadKb] = useState<number>(256);
  const [shortcutBench, setShortcutBench] = useState<HardwareShortcutBenchmarkResult>(() =>
    runHardwareBypassBenchmark('sd_to_screen', 262144)
  );
  const [unitProbeOutput, setUnitProbeOutput] = useState<string>('');

  // ── 3. Post-Quantum Cryptography, Zero-Knowledge & Security state ───────
  const [lweSeed, setLweSeed] = useState<number>(202607);
  const [lweEta, setLweEta] = useState<number>(2);
  const [zkWitness, setZkWitness] = useState<number>(987654321);
  const [zkStatement, setZkStatement] = useState<string>('VHW-ASI-ATTESTATION-2026');
  const [zkTamper, setZkTamper] = useState<boolean>(false);
  const [merkleInput, setMerkleInput] = useState<string>(
    'tx:vhw_eigen_res=1e-12, tx:grover_p=0.9613, tx:ring_lwe_q3329, tx:schnorr_1536_zk'
  );
  const [merkleTargetIdx, setMerkleTargetIdx] = useState<number>(2);
  const [merkleTamper, setMerkleTamper] = useState<boolean>(false);
  const [strideSurface, setStrideSurface] = useState<
    'llm_inference' | 'distributed_storage' | 'kernel_sandbox'
  >('llm_inference');

  // ── Derived Live Computations ───────────────────────────────────────────
  const codeReport = useMemo(() => analyzeCodeEngineering(sourceCode), [sourceCode]);
  const polyglotOut = useMemo(
    () => transpileAlgorithmPolyglot(polyAlgo, polyLang),
    [polyAlgo, polyLang]
  );

  const roofline = useMemo(
    () => computeRooflineModel({ peakGflops, memoryBandwidthGbs: memBwGbs }),
    [peakGflops, memBwGbs]
  );
  const distArch = useMemo(
    () =>
      analyzeDistributedArchitecture({
        arrivalRateRps: arrivalRps,
        serviceRatePerNodeRps: serviceRps,
        serversC,
        parallelFractionP: parallelP,
        pbftTotalNodes: pbftNodes,
      }),
    [arrivalRps, serviceRps, serversC, parallelP, pbftNodes]
  );

  const lweResult = useMemo(() => runRingLweKem(lweSeed, lweEta), [lweSeed, lweEta]);
  const zkResult = useMemo(
    () => runSchnorrZkProof(zkWitness, zkStatement, zkTamper),
    [zkWitness, zkStatement, zkTamper]
  );
  const merkleLeaves = useMemo(
    () =>
      merkleInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [merkleInput]
  );
  const merkleResult = useMemo(
    () => buildAndVerifyMerkleProof(merkleLeaves, merkleTargetIdx, merkleTamper),
    [merkleLeaves, merkleTargetIdx, merkleTamper]
  );
  const strideRows = useMemo(() => generateStrideThreatModel(strideSurface), [strideSurface]);

  const handleRunFuzz = (suite = fuzzSuite) => {
    setFuzzSuite(suite);
    const rep = runPropertyBasedVerification(suite);
    setFuzzReport(rep);
    onElapsed?.(rep.elapsedMs);
  };

  const handleRunShortcut = (pipeId = selectedPipe) => {
    setSelectedPipe(pipeId);
    const res = runHardwareBypassBenchmark(pipeId, payloadKb * 1024);
    setShortcutBench(res);
    onElapsed?.(res.vhwMs);
  };

  const handleRunUnitProbe = (name: string, aetherProbe: string) => {
    const res = executeVhwProgram(aetherProbe, { captureTape: false });
    setUnitProbeOutput(
      `${name} (${res.elapsedMs.toFixed(2)} ms): ${res.ok ? res.output.join(' | ') : res.error}`
    );
    onElapsed?.(res.elapsedMs);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // MODE 1: ADVANCED CODING, FORMAL AST, SAST & POLYGLOT SIMD LOWERING
  // ═══════════════════════════════════════════════════════════════════════════
  if (mode === 'coding') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Interactive Source Analyzer + CWE SAST */}
          <div className="lg:col-span-7 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-cyan-400" />
                <span>Static CFG Complexity, Big-O &amp; 8-Rule CWE SAST Scanner</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setSourceCode(VULNERABLE_SAMPLE)}
                  className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] hover:border-rose-400/50 text-[11px] text-rose-300 whitespace-nowrap"
                >
                  Load Vulnerable Sample
                </button>
                <button
                  onClick={() => setSourceCode(HARDENED_SAMPLE)}
                  className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] hover:border-emerald-400/50 text-[11px] text-emerald-300 whitespace-nowrap"
                >
                  Load Hardened O(log n)
                </button>
              </div>
            </div>

            <textarea
              value={sourceCode}
              onChange={(e) => setSourceCode(e.target.value)}
              rows={10}
              spellCheck={false}
              aria-label="Source code for static analysis"
              className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-cyan-200 leading-relaxed focus:outline-none focus:border-cyan-500"
            />

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">McCabe M</div>
                <div
                  className={`text-sm font-semibold mt-0.5 ${
                    codeReport.cyclomaticComplexity > 10 ? 'text-amber-300' : 'text-emerald-300'
                  }`}
                >
                  {codeReport.cyclomaticComplexity}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">Est. Big-O</div>
                <div className="text-sm font-semibold text-cyan-300 mt-0.5">
                  {codeReport.estimatedBigO}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">Halstead V</div>
                <div className="text-sm font-semibold text-slate-200 mt-0.5">
                  {codeReport.halsteadVolume}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">Maintainability</div>
                <div className="text-sm font-semibold text-emerald-300 mt-0.5">
                  {codeReport.maintainabilityIndex}/100
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">CWE Findings</div>
                <div
                  className={`text-sm font-semibold mt-0.5 ${
                    codeReport.findings.length > 0 ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {codeReport.findings.length}
                </div>
              </div>
            </div>

            {codeReport.findings.length > 0 ? (
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg overflow-hidden">
                <div className="px-3 py-2 border-b border-[#1E2738] text-[11px] font-mono text-rose-300 font-semibold">
                  Static Security &amp; Side-Channel Findings
                </div>
                <div className="divide-y divide-[#1E2738]/70 text-xs">
                  {codeReport.findings.map((f, idx) => (
                    <div key={`${f.cwe}-${idx}`} className="p-2.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 font-mono">
                        <span className="text-rose-300 font-semibold">
                          {f.cwe} · {f.severity} · Line {f.line}
                        </span>
                        <span className="text-slate-200 font-sans font-medium">{f.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-400">{f.remediation}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 text-xs font-mono text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Zero static CWE taint or timing-oracle findings detected.</span>
              </div>
            )}

            <div className="text-xs text-slate-300 space-y-1">
              <div className="text-[11px] font-mono text-slate-400 uppercase">Refactor Guidance</div>
              {codeReport.refactorPlan.map((step, i) => (
                <div key={i} className="text-xs text-slate-300">
                  {i + 1}. {step}
                </div>
              ))}
            </div>
          </div>

          {/* Right: Algebraic Property-Based Fuzz Verifier + Polyglot SIMD Lowering */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Algebraic Property-Based Formal Verifier</span>
                </h3>
                <button
                  onClick={() => handleRunFuzz(fuzzSuite)}
                  className="px-3 py-1 rounded bg-emerald-500 text-[#041318] text-[11px] font-bold hover:bg-emerald-400 whitespace-nowrap"
                >
                  Run Fuzz Suite
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'ring_lwe_roundtrip', label: 'Ring-LWE KEM (32x)' },
                    { id: 'modular_group', label: 'Fermat Field (200x)' },
                    { id: 'sort_invariants', label: 'Total-Order Sort (200x)' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    onClick={() => handleRunFuzz(s.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono border ${
                      fuzzSuite === s.id
                        ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                        : 'bg-[#090C12] border-[#1E2738] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className={fuzzReport.allPassed ? 'text-emerald-300 font-semibold' : 'text-rose-400 font-semibold'}>
                    {fuzzReport.allPassed ? 'ALL INVARIANTS PROVEN' : 'COUNTEREXAMPLE FOUND'} ·{' '}
                    {fuzzReport.passedTrials}/{fuzzReport.trials} trials
                  </span>
                  <span className="text-slate-400">{fuzzReport.elapsedMs} ms</span>
                </div>
                <div className="space-y-1 font-mono text-[11px] text-slate-300">
                  {fuzzReport.invariantsChecked.map((inv) => (
                    <div key={inv}>✓ {inv}</div>
                  ))}
                </div>
                <div className="pt-1.5 border-t border-[#1E2738] font-mono text-[11px] text-cyan-300">
                  Witness: {fuzzReport.witnessExample}
                </div>
              </div>
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-amber-400" />
                  <span>Polyglot SIMD Lowering Emitter</span>
                </h3>
                {polyLang === 'aether' && onOpenCodeInIde && (
                  <button
                    onClick={() => onOpenCodeInIde(polyglotOut.code)}
                    className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] hover:border-cyan-400 text-[11px] text-cyan-300 whitespace-nowrap"
                  >
                    Open in Language IDE
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label htmlFor="polyAlgoSelect" className="block text-[11px] text-slate-400 mb-1">
                    Kernel Algorithm
                  </label>
                  <select
                    id="polyAlgoSelect"
                    value={polyAlgo}
                    onChange={(e) => setPolyAlgo(e.target.value as PolyglotAlgoId)}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="bitnet_gemv">BitNet b1.58 Ternary GEMV</option>
                    <option value="ring_lwe_ntt">Ring-LWE Negacyclic Mul</option>
                    <option value="lockfree_ring">Lock-Free SPSC Ring</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="polyLangSelect" className="block text-[11px] text-slate-400 mb-1">
                    Target ISA / Language
                  </label>
                  <select
                    id="polyLangSelect"
                    value={polyLang}
                    onChange={(e) => setPolyLang(e.target.value as PolyglotTargetLang)}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 text-xs text-cyan-300 font-mono"
                  >
                    <option value="rust">Rust (TZCNT/BLSR)</option>
                    <option value="cpp_avx2">C++20 (AVX2 FMA)</option>
                    <option value="wasm_wat">WebAssembly (SIMD v128)</option>
                    <option value="aether">Angel Aether (.ae)</option>
                  </select>
                </div>
              </div>

              <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-[11px] text-cyan-200 overflow-x-auto max-h-[210px]">
                {polyglotOut.code}
              </pre>
              <div className="text-[11px] text-slate-400">{polyglotOut.optimizationNotes}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MODE 2: SYSTEMS ARCHITECTURE, ROOFLINE, M/M/c QUEUEING & VHW SINGULARITY
  // ═══════════════════════════════════════════════════════════════════════════
  if (mode === 'architecture') {
    const activeSpec =
      HARDWARE_SHORTCUT_PIPELINES.find((p) => p.id === selectedPipe) ||
      HARDWARE_SHORTCUT_PIPELINES[0];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Williams Log-Log Roofline Model */}
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span>Williams Log-Log Roofline Performance Model</span>
              </h3>
              <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                Ridge I* = {roofline.ridgePointFlopPerByte} FLOP/Byte
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Peak Compute</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {(peakGflops / 1000).toFixed(0)} TFLOP/s
                  </span>
                </label>
                <input
                  type="range"
                  min={4000}
                  max={256000}
                  step={4000}
                  value={peakGflops}
                  onChange={(e) => setPeakGflops(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
              <div>
                <label className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Memory Bandwidth</span>
                  <span className="font-mono text-emerald-300 tabular-nums">{memBwGbs} GB/s</span>
                </label>
                <input
                  type="range"
                  min={100}
                  max={8000}
                  step={100}
                  value={memBwGbs}
                  onChange={(e) => setMemBwGbs(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>

            <RooflineCanvas data={roofline} />

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#1E2738] text-slate-400 font-sans">
                    <th className="py-1.5 pr-2">Kernel</th>
                    <th className="py-1.5 pr-2 text-right">AI (F/B)</th>
                    <th className="py-1.5 pr-2 text-right">Attainable</th>
                    <th className="py-1.5 text-right">Regime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2738]/60">
                  {roofline.kernels.map((k) => (
                    <tr key={k.name}>
                      <td className="py-1.5 pr-2 font-sans text-slate-200">{k.name}</td>
                      <td className="py-1.5 pr-2 text-right text-slate-300">{k.arithmeticIntensity}</td>
                      <td className="py-1.5 pr-2 text-right text-cyan-300">
                        {k.attainableGflops.toLocaleString()} GF/s
                      </td>
                      <td
                        className={`py-1.5 text-right font-semibold ${
                          k.bound === 'COMPUTE-BOUND' ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {k.bound}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Erlang-C M/M/c Queueing, Little's Law, Amdahl/Gustafson & PBFT */}
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Network className="w-4 h-4 text-emerald-400" />
                <span>Erlang-C M/M/c Queueing, Scaling &amp; PBFT Quorum</span>
              </h3>
              <span
                className={`text-[11px] font-mono font-semibold tabular-nums ${
                  distArch.stableQueue ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                ρ = {distArch.utilizationRho} · {distArch.stableQueue ? 'STABLE' : 'SATURATED'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Arrival λ</span>
                  <span className="font-mono text-slate-200 tabular-nums">{arrivalRps} rps</span>
                </label>
                <input
                  type="range"
                  min={500}
                  max={10000}
                  step={100}
                  value={arrivalRps}
                  onChange={(e) => setArrivalRps(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
              <div>
                <label className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Service μ/node</span>
                  <span className="font-mono text-slate-200 tabular-nums">{serviceRps} rps</span>
                </label>
                <input
                  type="range"
                  min={200}
                  max={2000}
                  step={50}
                  value={serviceRps}
                  onChange={(e) => setServiceRps(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
              <div>
                <label className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Servers c</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{serversC} nodes</span>
                </label>
                <input
                  type="range"
                  min={2}
                  max={24}
                  step={1}
                  value={serversC}
                  onChange={(e) => setServersC(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <label className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Parallel Fraction p</span>
                  <span className="font-mono text-emerald-300 tabular-nums">{(parallelP * 100).toFixed(0)}%</span>
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={0.99}
                  step={0.01}
                  value={parallelP}
                  onChange={(e) => setParallelP(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <label className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>PBFT Cluster n</span>
                  <span className="font-mono text-amber-300 tabular-nums">{pbftNodes} nodes</span>
                </label>
                <input
                  type="range"
                  min={4}
                  max={40}
                  step={1}
                  value={pbftNodes}
                  onChange={(e) => setPbftNodes(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">Erlang-C P(wait)</div>
                <div className="text-sm font-semibold text-cyan-300 mt-0.5">
                  {(distArch.erlangCProbWait * 100).toFixed(2)}%
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">Mean Latency W</div>
                <div className="text-sm font-semibold text-emerald-300 mt-0.5">
                  {distArch.stableQueue ? `${distArch.avgTotalLatencyMs} ms` : '∞ (overload)'}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">Little&apos;s Law L=λW</div>
                <div className="text-sm font-semibold text-slate-200 mt-0.5">
                  {distArch.stableQueue ? distArch.littlesLawInSystemL : '∞'} reqs
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">Amdahl vs Gustafson (64c)</div>
                <div className="text-sm font-semibold text-amber-300 mt-0.5">
                  {distArch.amdahlSpeedupAt64Cores}x / {distArch.gustafsonSpeedupAt64Cores}x
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">PBFT / Raft Faults</div>
                <div className="text-sm font-semibold text-cyan-300 mt-0.5">
                  f={distArch.pbftMaxByzantineFaults} (Q={distArch.pbftQuorumSize}) · Raft {distArch.raftMaxCrashFaults}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[11px] text-slate-400 font-sans">128-vnode Hash Skew σ</div>
                <div className="text-sm font-semibold text-emerald-300 mt-0.5">
                  {distArch.consistentHashStdDevPct}%
                </div>
              </div>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Zero-Hop Hardware Shortcut Benchmark</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={payloadKb}
                    onChange={(e) => setPayloadKb(Number(e.target.value))}
                    aria-label="Shortcut payload size"
                    className="bg-[#10151F] border border-[#1E2738] rounded px-2 py-1 text-[11px] font-mono text-slate-200"
                  >
                    <option value={64}>64 KB</option>
                    <option value={256}>256 KB</option>
                    <option value={1024}>1 MB</option>
                  </select>
                  <button
                    onClick={() => handleRunShortcut(selectedPipe)}
                    className="px-2.5 py-1 rounded bg-emerald-500 text-[#041318] text-[11px] font-bold hover:bg-emerald-400"
                  >
                    Measure
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {HARDWARE_SHORTCUT_PIPELINES.map((pipe) => (
                  <button
                    key={pipe.id}
                    onClick={() => handleRunShortcut(pipe.id)}
                    className={`px-2 py-1 rounded text-[11px] font-mono border ${
                      selectedPipe === pipe.id
                        ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                        : 'bg-[#10151F] border-[#1E2738] text-slate-400'
                    }`}
                  >
                    {pipe.id}
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-mono text-slate-300 tabular-nums">
                {activeSpec.legacyStages.length} legacy hops ({shortcutBench.legacyMs} ms) → 1 zero-copy view (
                {shortcutBench.vhwMs} ms) ·{' '}
                <span className="text-amber-300 font-semibold">{shortcutBench.speedup}x speedup</span> ·{' '}
                {(shortcutBench.bytesSavedFromCopy / 1024).toFixed(0)} KB copies avoided ·{' '}
                <span className="text-emerald-300">
                  {shortcutBench.checksumMatch ? 'CRC PARITY MATCH' : 'MISMATCH'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Upgraded VHW Singularity Units Live Matrix */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Full VHW Singularity Unit Upgrades (6 Certified Real Compute &amp; Crypto Engines)
            </h3>
            <span className="text-[11px] font-mono text-emerald-300">
              100% Native Deterministic VHW Execution
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {VHW_SINGULARITY_UNITS.map((unit) => (
              <div
                key={unit.id}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#E6EDF7]">{unit.name}</span>
                    <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                      {unit.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-cyan-300">{unit.throughputSpec}</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{unit.capabilities}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1E2738]">
                  <button
                    onClick={() => handleRunUnitProbe(unit.name, unit.aetherProbe)}
                    className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] hover:border-cyan-400 text-[11px] text-cyan-300 flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    <span>Run Probe</span>
                  </button>
                  {onOpenCodeInIde && (
                    <button
                      onClick={() => onOpenCodeInIde(unit.aetherProbe)}
                      className="text-[11px] font-mono text-slate-400 hover:text-cyan-300"
                    >
                      Open .ae
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {unitProbeOutput && (
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 font-mono text-xs text-emerald-300">
              {unitProbeOutput}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MODE 3: POST-QUANTUM RING-LWE, 1536-BIT SCHNORR ZK, SHA-256 MERKLE & STRIDE
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Post-Quantum Ring-LWE KEM */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-cyan-400" />
              <span>Post-Quantum Ring-LWE KEM (Z_3329[x]/(x³²+1))</span>
            </h3>
            <span
              className={`text-[11px] font-mono font-semibold ${
                lweResult.exactMatch ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {lweResult.exactMatch ? 'EXACT RECOVERY' : `${lweResult.bitErrors} BIT ERRORS`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Deterministic Seed</label>
              <input
                type="number"
                value={lweSeed}
                onChange={(e) => setLweSeed(Number(e.target.value) || 1)}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-xs text-cyan-300 tabular-nums"
              />
            </div>
            <div>
              <label className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Error Noise Bound η</span>
                <span className="font-mono text-slate-200 tabular-nums">η = ±{lweEta}</span>
              </label>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={lweEta}
                onChange={(e) => setLweEta(Number(e.target.value))}
                className="w-full accent-cyan-500 mt-1.5"
              />
            </div>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5 font-mono text-xs tabular-nums">
            <div className="text-slate-300">
              Original Secret: <span className="text-cyan-300">0x{lweResult.originalSecretHex}</span> ·
              Decapsulated: <span className={lweResult.exactMatch ? 'text-emerald-300' : 'text-rose-400'}>0x{lweResult.recoveredSecretHex}</span>
            </div>
            <div className="text-slate-400">
              Max Noise Margin: {lweResult.maxNoiseMargin} / {lweResult.decryptionThreshold} (q/4 threshold) ·{' '}
              {lweResult.elapsedMs} ms
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Public Key t[0..7]: [{lweResult.publicKeyPreview.join(', ')}]
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Ciphertext u[0..7]: [{lweResult.ciphertextUPreview.join(', ')}]
            </div>
          </div>
        </div>

        {/* 1536-Bit RFC 3526 Safe-Prime Fiat-Shamir Schnorr NIZK */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-emerald-400" />
              <span>1536-Bit Schnorr Zero-Knowledge NIZK Proof</span>
            </h3>
            <span
              data-testid="zk-status"
              className={`text-[11px] font-mono font-semibold flex items-center gap-1 ${
                zkResult.verified ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {zkResult.verified ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> VERIFIED
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5" /> REJECTED
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Private Witness x (never sent)</label>
              <input
                type="number"
                value={zkWitness}
                onChange={(e) => setZkWitness(Number(e.target.value) || 7)}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-xs text-slate-200 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Public Statement</label>
              <input
                value={zkStatement}
                onChange={(e) => setZkStatement(e.target.value)}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-xs text-cyan-300"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={zkTamper}
              onChange={(e) => setZkTamper(e.target.checked)}
              className="accent-rose-500"
            />
            <span>Simulate Forged Proof (perturb response s → s + 1 mod q)</span>
          </label>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1 font-mono text-[11px] tabular-nums">
            <div className="text-slate-400">Prime p: {zkResult.primeP}</div>
            <div className="text-slate-300">
              Public Key y=g^x: <span className="text-cyan-300">{zkResult.publicKeyY}</span> · Challenge c:{' '}
              {zkResult.challengeC}
            </div>
            <div className="text-slate-300">
              g^s mod p = <span className="text-emerald-300">{zkResult.lhsGs}</span>
            </div>
            <div className="text-slate-300">
              t·y^c mod p = <span className={zkResult.verified ? 'text-emerald-300' : 'text-rose-400'}>{zkResult.rhsTYc}</span>
            </div>
            <div className={`pt-1 border-t border-[#1E2738] font-sans text-xs ${zkResult.verified ? 'text-emerald-300' : 'text-rose-400'}`}>
              {zkResult.zeroKnowledgeNote}
            </div>
          </div>
        </div>

        {/* Pure FIPS-180-4 SHA-256 Merkle Inclusion Proof */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>FIPS-180-4 SHA-256 Merkle Tree Inclusion Proof</span>
            </h3>
            <span
              data-testid="merkle-status"
              className={`text-[11px] font-mono font-semibold ${
                merkleResult.verified ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {merkleResult.verified ? 'INCLUSION VALID' : 'TAMPER DETECTED'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <div className="sm:col-span-3">
              <label className="block text-[11px] text-slate-400 mb-1">Merkle Leaves (comma-separated)</label>
              <input
                value={merkleInput}
                onChange={(e) => setMerkleInput(e.target.value)}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-xs text-slate-200"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Target Leaf #</label>
              <input
                type="number"
                min={0}
                max={Math.max(0, merkleLeaves.length - 1)}
                value={merkleTargetIdx}
                onChange={(e) => setMerkleTargetIdx(Number(e.target.value))}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-xs text-cyan-300 tabular-nums"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={merkleTamper}
              onChange={(e) => setMerkleTamper(e.target.checked)}
              className="accent-rose-500"
            />
            <span>Simulate Tampered Leaf (mutate payload before root verification)</span>
          </label>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1 font-mono text-[11px] break-all">
            <div className="text-slate-400">
              Trusted Root: <span className="text-cyan-300">{merkleResult.merkleRoot}</span>
            </div>
            <div className="text-slate-400">
              Computed Root:{' '}
              <span className={merkleResult.verified ? 'text-emerald-300' : 'text-rose-400'}>
                {merkleResult.computedRoot}
              </span>
            </div>
            <div className="pt-1 border-t border-[#1E2738] text-slate-500">
              Proof Path ({merkleResult.proofSteps.length} hops):{' '}
              {merkleResult.proofSteps
                .map((s, idx) => `L${idx}:${s.direction}(${s.siblingHash.slice(0, 10)}…)`)
                .join(' → ')}
            </div>
          </div>
        </div>

        {/* STRIDE Threat Model Matrix */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>STRIDE Threat Model &amp; VHW Hardening</span>
            </h3>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'llm_inference', label: 'Local LLM' },
                  { id: 'distributed_storage', label: 'DC Storage' },
                  { id: 'kernel_sandbox', label: 'APK/VM Sandbox' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStrideSurface(s.id)}
                  className={`px-2 py-1 rounded text-[11px] font-mono border ${
                    strideSurface === s.id
                      ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                      : 'bg-[#090C12] border-[#1E2738] text-slate-400'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[250px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1E2738] text-slate-400">
                  <th className="py-1.5 pr-2 font-medium">STRIDE / CWE</th>
                  <th className="py-1.5 pr-2 font-medium">Vector &amp; VHW Defense</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2738]/60">
                {strideRows.map((row) => (
                  <tr key={row.category}>
                    <td className="py-2 pr-2 align-top whitespace-nowrap">
                      <div className="font-semibold text-slate-200">{row.category}</div>
                      <div
                        className={`text-[11px] font-mono ${
                          row.severity === 'CRITICAL'
                            ? 'text-rose-400'
                            : row.severity === 'HIGH'
                            ? 'text-amber-300'
                            : 'text-cyan-300'
                        }`}
                      >
                        {row.cwe} · {row.severity}
                      </div>
                    </td>
                    <td className="py-2 align-top space-y-0.5">
                      <div className="text-slate-300">{row.attackVector}</div>
                      <div className="text-[11px] text-emerald-300/90">Mitigation: {row.vhwMitigation}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
