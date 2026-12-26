import React, { useEffect, useState } from 'react';
import {
  Cpu,
  Download,
  FileCode2,
  GitBranch,
  Lock,
  Play,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  AdmissionPlacementGraph,
  AuditTapeFrame,
  benchmarkSubtractiveVsMap,
  BootFloorPreset,
  buildBootPlacementGraph,
  hashChainTape,
  HardwareCapabilityProbe,
  linkWitSubtractiveContract,
  probeBootCapabilities,
  proveTapeInvariant,
  replayTapeOptimizeGraph,
  SubtractiveLinkReport,
  TapeReplayOptimization,
  TapeZkInvariantProof,
  verifyTapeChain,
  WIT_SUBSTRATE_CONTRACT,
} from '../engine/aetherSubstrate';
import {
  aotCompileAether,
  AotCompilationArtifact,
  AotTargetFloor,
  CompiledSecurityPolicy,
  compileKernelSecurityPolicy,
  enforceCapabilityHttpRequest,
  executeRdxProtocolFlow,
  RdxInjectionResult,
} from '../engine/aetherCompiler';
import { executeVhwProgram } from '../engine/vhwRuntime';
import { transpilePolyglotToVhw } from '../engine/universalModality';
import {
  compileMultiFnAetherToWasm,
  MultiFnWasmCompilationResult,
  O0VirtualInstantCache,
  Pixel100DSubstrate,
  projectToInfiniteD,
} from '../engine/aetherDeepSubstrateEngine';

const RECURSIVE_WASM_AE = `fn fact(n) -> n <= 1 ? 1 : n * fact(n - 1)
fn fib(n) -> n < 2 ? n : fib(n - 1) + fib(n - 2)
fn mul(a, b) -> a * b
print("Recursive WASM suite loaded: fact / fib / mul")`;

interface SubstrateCompilerHubProps {
  onProgramElapsed?: (ms: number) => void;
}

const DEFAULT_SUBSTRATE_AE = `# Angel Aether (.ae) Subtractive & AOT Kernel
fn aether_matmul_core(a, b) {
  return a + b
}

let caps = vhw_probe("tee-confidential")
let graph = vhw_place_graph(caps, "1T-MoE-Q4")
let att = vtee_attest("enclave_tdx_01", "mr_td_0x9f2a")
let mcp_port = port_open(3000, "MCP-RPC", "aether-mcp-host")
let gw_port = port_open(8080, "HTTP-API", "aether-universal-gateway")
api_route("POST", "/api/aether/eval", "aether_universal_eval")
moe_register_expert("llm_ncm_engine", "gguf safetensors qwen", 2)
let net = vhw_lightnet_route("origin-aether", "cpo-cluster", 1550, 64)
pixel_set(2, 128, 256, 2, "wit_cacheline_slot")
print("Booted Graph=" + graph.graphId + " | Net=" + str(net.bandwidthTbps) + " Tbps")`;

export const SubstrateCompilerHub: React.FC<SubstrateCompilerHubProps> = ({
  onProgramElapsed,
}) => {
  const [subTab, setSubTab] = useState<'wit' | 'boot' | 'policy' | 'aot' | 'tape' | 'rdx' | 'deep'>('wit');
  const [source, setSource] = useState(DEFAULT_SUBSTRATE_AE);
  const [multiWasm, setMultiWasm] = useState<MultiFnWasmCompilationResult | null>(null);
  const [callFnName, setCallFnName] = useState('fact');
  const [callArgStr, setCallArgStr] = useState('7');
  const [o0Expr, setO0Expr] = useState('(17 + 23) * 3');
  const [o0Log, setO0Log] = useState<string>('');
  const [pixelQuery, setPixelQuery] = useState('sovereign recursive wasm');
  const [deepSubstrate] = useState(() => {
    const s = new Pixel100DSubstrate(256);
    s.register('Recursive Aether to binary WebAssembly compiler with ternary and call opcodes', { pinnedSide: true });
    s.register('Sovereign 5G SA Core SM-DP+ eSIM QR and WireGuard split tunnel router', { pinnedSide: true });
    s.register('8-channel C-Band 1530nm-1565nm DWDM optical transceiver lossless frame', { pinnedSide: true });
    return s;
  });
  const [o0Cache] = useState(() => new O0VirtualInstantCache());

  // Pillar 1: WIT Linker & Microbenchmark
  const [linkReport, setLinkReport] = useState<SubtractiveLinkReport>(() =>
    linkWitSubtractiveContract(DEFAULT_SUBSTRATE_AE)
  );
  const [benchResult, setBenchResult] = useState<ReturnType<typeof benchmarkSubtractiveVsMap> | null>(
    null
  );

  // Pillar 2: Boot Probe & Placement Graph
  const [bootPreset, setBootPreset] = useState<BootFloorPreset>('live-host');
  const [caps, setCaps] = useState<HardwareCapabilityProbe>(() => probeBootCapabilities('live-host'));
  const [graph, setGraph] = useState<AdmissionPlacementGraph>(() =>
    buildBootPlacementGraph(probeBootCapabilities('live-host'))
  );

  // Pillar 3: Policy Compiler & Capability HTTP Gateway
  const [policy, setPolicy] = useState<CompiledSecurityPolicy>(() =>
    compileKernelSecurityPolicy(DEFAULT_SUBSTRATE_AE)
  );
  const [httpMethod, setHttpMethod] = useState('GET');
  const [httpUrl, setHttpUrl] = useState('http://169.254.169.254/latest/meta-data');
  const [httpVerdict, setHttpVerdict] = useState<ReturnType<typeof enforceCapabilityHttpRequest> | null>(
    null
  );

  // Pillar 4: Audited Tape + ZK Invariant + Replay Optimization
  const [auditFrames, setAuditFrames] = useState<AuditTapeFrame[]>([]);
  const [chainVerified, setChainVerified] = useState<{ verified: boolean; brokenAtTick: number | null }>({
    verified: true,
    brokenAtTick: null,
  });
  const [zkProof, setZkProof] = useState<TapeZkInvariantProof | null>(null);
  const [replayOpt, setReplayOpt] = useState<TapeReplayOptimization | null>(null);

  // Pillar 5: Multi-Target AOT Compiler
  const [aotTarget, setAotTarget] = useState<AotTargetFloor>('wasm');
  const [aotArtifact, setAotArtifact] = useState<AotCompilationArtifact | null>(null);

  // Pillar 6: RDX Zero-Copy Protocol
  const [rdxMode, setRdxMode] = useState<'wit-strict' | 'attempt-undeclared-handle'>('wit-strict');
  const [rdxResult, setRdxResult] = useState<RdxInjectionResult | null>(null);

  // Live .ae execution output & diagnostics (never silently swallowed)
  const [execDiag, setExecDiag] = useState<{
    ok: boolean;
    output: string[];
    error?: string;
    errorLine?: number;
    elapsedMs: number;
  } | null>(null);

  const runFullSubstratePass = async (
    nextPreset: BootFloorPreset = bootPreset,
    nextAot: AotTargetFloor = aotTarget
  ) => {
    const t0 = performance.now();
    const linked = linkWitSubtractiveContract(source);
    setLinkReport(linked);

    const probed = probeBootCapabilities(nextPreset);
    setCaps(probed);
    setGraph(buildBootPlacementGraph(probed, '1T-MoE-Q4 + Universal-Sandbox'));

    const compiledPol = compileKernelSecurityPolicy(source);
    setPolicy(compiledPol);

    const vhw = transpilePolyglotToVhw('aether', source);
    const exec = executeVhwProgram(vhw);
    setExecDiag({
      ok: exec.ok,
      output: exec.output,
      error: exec.error,
      errorLine: exec.errorLine,
      elapsedMs: exec.elapsedMs,
    });
    const chained = hashChainTape(exec.tape);
    setAuditFrames(chained.frames);
    setChainVerified(verifyTapeChain(chained.frames));
    setZkProof(proveTapeInvariant(chained.frames, 'no_egress_before_approval'));
    setReplayOpt(replayTapeOptimizeGraph(chained.frames, buildBootPlacementGraph(probed)));

    const art = await aotCompileAether(source, nextAot);
    setAotArtifact(art);

    const rdx = await executeRdxProtocolFlow(source, 'cpo-rdma-node-01', rdxMode);
    setRdxResult(rdx);

    onProgramElapsed?.(Number((performance.now() - t0).toFixed(2)));
  };

  useEffect(() => {
    void runFullSubstratePass('live-host', 'wasm');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const downloadArtifact = (filename: string, bytes: Uint8Array) => {
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const subTabs: Array<{ id: typeof subTab; label: string; icon: React.ReactNode }> = [
    { id: 'wit', label: '1. WIT Linker (Zero Dispatch)', icon: <Zap className="w-3.5 h-3.5" /> },
    { id: 'boot', label: '2. Boot Capability Graph', icon: <Cpu className="w-3.5 h-3.5" /> },
    { id: 'policy', label: '3. Landlock / seccomp Compiler', icon: <Lock className="w-3.5 h-3.5" /> },
    { id: 'tape', label: '4. Auditable & Symbolic Tape', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'aot', label: '5. AOT (WASM · eBPF · Unikernel)', icon: <FileCode2 className="w-3.5 h-3.5" /> },
    { id: 'rdx', label: '6. RDX Zero-Copy RDMA', icon: <GitBranch className="w-3.5 h-3.5" /> },
    { id: 'deep', label: '7. Infinite-D · 100D · O(0)', icon: <Zap className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Shared Source Bar */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#E6EDF7]">
              Subtractive Software Substrate, Policy Compiler &amp; Multi-Floor AOT Engine
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Compiles WIT handles, boot placement graphs, Landlock/seccomp rules, auditable tape proofs,
              freestanding WASM/eBPF/Unikernel binaries, and RDX SQEs directly from your .ae source.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                setSource(RECURSIVE_WASM_AE);
                setSubTab('aot');
                setAotTarget('wasm');
                const args = callArgStr
                  .split(',')
                  .map((x) => Math.trunc(Number(x.trim()) || 0));
                const compiled = await compileMultiFnAetherToWasm(RECURSIVE_WASM_AE, {
                  fnName: 'fact',
                  args: args.length ? args : [7],
                });
                setMultiWasm(compiled);
                setAotArtifact(await aotCompileAether(RECURSIVE_WASM_AE, 'wasm'));
              }}
              className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-cyan-300 text-xs font-semibold hover:border-cyan-500/40 whitespace-nowrap shrink-0"
            >
              Load Recursive WASM Suite
            </button>
            <button
              onClick={() => void runFullSubstratePass()}
              className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Link, Probe, Compile &amp; Audit (.ae)</span>
            </button>
          </div>
        </div>

        <textarea
          value={source}
          onChange={(e) => setSource(e.target.value)}
          rows={6}
          spellCheck={false}
          className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-[#D8E5F8] outline-none focus:border-cyan-500"
        />

        {execDiag && (
          <div
            className={`rounded-lg px-3 py-2 font-mono text-xs border ${
              execDiag.ok
                ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
            }`}
          >
            {execDiag.ok ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="whitespace-pre-wrap break-all">
                  {execDiag.output.length > 0
                    ? execDiag.output.join(' | ')
                    : 'Angel Aether (.ae) executed cleanly with no output.'}
                </span>
                <span className="text-emerald-400/70 shrink-0 tabular-nums">
                  {execDiag.elapsedMs.toFixed(2)} ms
                </span>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {execDiag.errorLine !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-100 text-[11px] font-semibold">
                      Line {execDiag.errorLine}
                    </span>
                  )}
                  <span>Runtime Error: {execDiag.error}</span>
                </div>
                {execDiag.errorLine !== undefined && (
                  <div className="text-rose-200/90 bg-rose-950/50 rounded px-2 py-1 overflow-x-auto">
                    {execDiag.errorLine} |{' '}
                    {source.replace(/\r\n?/g, '\n').split('\n')[execDiag.errorLine - 1] ?? ''}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Sub-navigation */}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-[#1E2738]">
          {subTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'bg-[#090C12] text-slate-400 border border-[#1E2738] hover:text-slate-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 1. WIT Linker */}
      {subTab === 'wit' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-cyan-300">
                WIT Resource Contract (aether:substrate@1.0.0)
              </span>
              <span className="text-xs font-mono text-slate-400">
                {linkReport.eliminatedDynamicLookups} Map lookups eliminated
              </span>
            </div>
            <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-[11.5px] text-slate-300 max-h-[260px] overflow-auto">
              {WIT_SUBSTRATE_CONTRACT}
            </pre>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                onClick={() => setBenchResult(benchmarkSubtractiveVsMap(250_000))}
                className="px-3.5 py-2 rounded-lg bg-emerald-500 text-[#041811] text-xs font-bold hover:bg-emerald-400 transition-colors"
              >
                Benchmark 250k Lookups: Map vs Linked Handle
              </button>
              {benchResult && (
                <span className="text-xs font-mono text-emerald-300 tabular-nums">
                  Map {benchResult.mapNsPerOp} ns/op vs Direct Handle {benchResult.directNsPerOp} ns/op (
                  {benchResult.speedup}x faster)
                </span>
              )}
            </div>
          </div>

          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-[#E6EDF7]">
                Static Link-Time Bindings (Zero Hot-Path Dispatch)
              </span>
              <span className="text-xs font-mono text-cyan-300">{linkReport.witContractHash}</span>
            </div>
            <div className="max-h-[310px] overflow-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="text-slate-400 border-b border-[#1E2738]">
                    <th className="py-1.5 text-left">Slot</th>
                    <th className="py-1.5 text-left">Eliminated</th>
                    <th className="py-1.5 text-left">Compiled Handle / Cache-Line</th>
                  </tr>
                </thead>
                <tbody>
                  {linkReport.bindings.map((b) => (
                    <tr key={b.handleId} className="border-b border-[#1E2738]/60">
                      <td className="py-1.5 text-cyan-300">r{b.handleId}</td>
                      <td className="py-1.5 text-rose-300/80 line-through">{b.eliminatedLookup}</td>
                      <td className="py-1.5 text-emerald-300">{b.loweredTarget}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Boot Capability Graph */}
      {subTab === 'boot' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-cyan-300">
                Boot-Time Probe (`vhw_probe()`)
              </span>
              <select
                value={bootPreset}
                onChange={(e) => {
                  const next = e.target.value as BootFloorPreset;
                  setBootPreset(next);
                  const c = probeBootCapabilities(next);
                  setCaps(c);
                  setGraph(buildBootPlacementGraph(c));
                }}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1 text-xs text-cyan-300 font-mono"
              >
                <option value="live-host">Live Browser / Host Probe</option>
                <option value="phone-edge">Phone / Edge (WASM q8)</option>
                <option value="cpo-rdma-node">CPO + RDMA Optical Node</option>
                <option value="tee-confidential">Confidential Compute (TDX / SEV)</option>
                <option value="bare-metal-unikernel">Bare-Metal Unikernel</option>
              </select>
            </div>
            <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-slate-200 overflow-auto">
              {JSON.stringify(caps, null, 2)}
            </pre>
          </div>

          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-[#E6EDF7]">
                Compiled Static Placement Graph ({graph.graphId})
              </span>
              <span className="text-xs font-mono text-emerald-300">
                Hot-path re-checks: {graph.hotPathCapabilityChecks} · Boot probe: {graph.probeMs} ms
              </span>
            </div>
            <div className="space-y-2">
              {graph.nodes.map((n) => (
                <div
                  key={n.stage}
                  className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-200">{n.stage}</span>
                    <span className="font-mono text-cyan-300">{n.selectedBackend}</span>
                  </div>
                  <p className="text-xs text-slate-400">{n.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. Policy Compiler */}
      {subTab === 'policy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-cyan-300">
                Compiled Landlock ABI v4 + seccomp-bpf Policy ({policy.policyId})
              </span>
              <span className="text-xs font-mono text-emerald-300">
                ~{policy.estimatedComponentStartupMs} ms startup · {policy.estimatedGatewayCallMs} ms/call
              </span>
            </div>
            <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-[11.5px] text-slate-300 max-h-[240px] overflow-auto">
              {policy.landlockCSource + '\n\n' + policy.seccompBpfC}
            </pre>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  downloadArtifact(
                    'aether_policy.c',
                    new TextEncoder().encode(policy.landlockCSource + '\n\n' + policy.seccompBpfC)
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>Download Landlock + seccomp C</span>
              </button>
            </div>
          </div>

          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-[#E6EDF7]">
                Capability-Container HTTP Router Gate (Method / Host / Path)
              </span>
              <span className="text-xs font-mono text-slate-400">
                {policy.declaredHttpRules.length} granted routes
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={httpMethod}
                onChange={(e) => setHttpMethod(e.target.value)}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-2 text-xs font-mono text-cyan-300"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
              </select>
              <input
                type="text"
                value={httpUrl}
                onChange={(e) => setHttpUrl(e.target.value)}
                className="flex-1 min-w-[200px] bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 text-xs font-mono text-slate-200"
              />
              <button
                onClick={() => setHttpVerdict(enforceCapabilityHttpRequest(policy, httpMethod, httpUrl))}
                className="px-3.5 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400"
              >
                Evaluate Policy
              </button>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                onClick={() => {
                  setHttpMethod('POST');
                  setHttpUrl('http://localhost/api/aether/eval');
                  setHttpVerdict(enforceCapabilityHttpRequest(policy, 'POST', 'http://localhost/api/aether/eval'));
                }}
                className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] text-emerald-300 font-mono"
              >
                Test Granted POST /api/aether/eval
              </button>
              <button
                onClick={() => {
                  setHttpMethod('GET');
                  setHttpUrl('http://169.254.169.254/latest/meta-data');
                  setHttpVerdict(
                    enforceCapabilityHttpRequest(policy, 'GET', 'http://169.254.169.254/latest/meta-data')
                  );
                }}
                className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] text-rose-300 font-mono"
              >
                Test SSRF 169.254.169.254
              </button>
            </div>
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-slate-200">
              {httpVerdict ? (
                <div className={httpVerdict.allowed ? 'text-emerald-300' : 'text-rose-300'}>
                  {httpVerdict.decisionReason} ({httpVerdict.evalLatencyMs} ms)
                </div>
              ) : (
                'Click Evaluate Policy or run a test vector to enforce Landlock/Capability-Container rules.'
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Auditable Tape */}
      {subTab === 'tape' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-cyan-300">
                Tamper-Evident Hash-Chained Execution Tape ({auditFrames.length} ticks)
              </span>
              <span
                className={`text-xs font-mono font-semibold ${
                  chainVerified.verified ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {chainVerified.verified
                  ? 'CHAIN VALID'
                  : `TAMPER DETECTED AT TICK ${chainVerified.brokenAtTick}`}
              </span>
            </div>
            <div className="max-h-[240px] overflow-auto space-y-1.5 font-mono text-[11px]">
              {auditFrames.slice(-14).map((f) => (
                <div
                  key={f.tick}
                  className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <span className="text-slate-300 truncate">
                    #{f.tick} {f.op}: {f.detail}
                  </span>
                  <span className="text-cyan-400 shrink-0">
                    {f.prevHash}-&gt;{f.frameHash}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  const tampered = auditFrames.map((f, i) =>
                    i === Math.min(1, auditFrames.length - 1) ? { ...f, detail: 'TAMPERED_COPY' } : f
                  );
                  setAuditFrames(tampered);
                  setChainVerified(verifyTapeChain(tampered));
                  setZkProof(proveTapeInvariant(tampered, 'no_egress_before_approval'));
                }}
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-rose-500/40 text-xs text-rose-300"
              >
                Simulate Frame Tamper Test
              </button>
              <button
                onClick={() => void runFullSubstratePass()}
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-emerald-500/40 text-xs text-emerald-300"
              >
                Re-Execute Clean Audit Chain
              </button>
            </div>
          </div>

          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="border-b border-[#1E2738] pb-2 text-xs font-semibold text-[#E6EDF7]">
              Symbolic Invariant (Hash-Chained Tape) &amp; Critical-Path Replay Optimizer [REAL]
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setZkProof(proveTapeInvariant(auditFrames, 'no_egress_before_approval'))}
                className="px-3 py-1.5 rounded-lg bg-[#090C12] border border-[#1E2738] text-xs text-cyan-300"
              >
                Prove: No Egress Before Approval
              </button>
              <button
                onClick={() => setZkProof(proveTapeInvariant(auditFrames, 'zero_unmediated_copy'))}
                className="px-3 py-1.5 rounded-lg bg-[#090C12] border border-[#1E2738] text-xs text-cyan-300"
              >
                Prove: Zero Unmediated Copies
              </button>
            </div>
            {zkProof && (
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs space-y-1">
                <div className={zkProof.verified ? 'text-emerald-300' : 'text-rose-400'}>
                  {zkProof.proofId} · Verified={String(zkProof.verified)} · Root={zkProof.merkleRoot}
                </div>
                <div className="text-slate-400">{zkProof.reason}</div>
              </div>
            )}
            {replayOpt && (
              <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-[11.5px] text-slate-300 max-h-[140px] overflow-auto">
                {`Critical-Path Replay Saved ~${replayOpt.totalEstimatedSavedNs} ns across ${replayOpt.originalHotOps} ticks:\n` +
                  replayOpt.updatedDispatchOrder.join('\n')}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* 5. AOT Compilation Target Selector */}
      {subTab === 'aot' && (
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2738] pb-2">
            <div className="flex flex-wrap items-center gap-2">
              {(['wasm', 'ebpf', 'unikernel'] as AotTargetFloor[]).map((t) => (
                <button
                  key={t}
                  onClick={async () => {
                    setAotTarget(t);
                    setAotArtifact(await aotCompileAether(source, t));
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase ${
                    aotTarget === t
                      ? 'bg-cyan-500 text-[#041318]'
                      : 'bg-[#090C12] text-slate-300 border border-[#1E2738]'
                  }`}
                >
                  {t === 'wasm'
                    ? 'Freestanding WASM (7.1 µs)'
                    : t === 'ebpf'
                    ? 'eBPF XDP (<20 ms)'
                    : 'Unikernel (<125 ms)'}
                </button>
              ))}
            </div>
            {aotArtifact && (
              <button
                onClick={() => downloadArtifact(aotArtifact.artifactFilename, aotArtifact.binaryBytes)}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#041811] text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download {aotArtifact.artifactFilename} ({aotArtifact.byteSize} B)</span>
              </button>
            )}
          </div>

          {aotArtifact && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-4 text-xs font-mono text-slate-300">
                <span>Floor: <strong className="text-cyan-300">{aotArtifact.physicalFloor}</strong></span>
                <span>Boot: <strong className="text-emerald-300">{aotArtifact.targetStartupLabel}</strong></span>
                <span>Compile: <strong>{aotArtifact.compileTimeMs} ms</strong></span>
                {aotArtifact.wasmSampleResult && (
                  <span>Live Execution: <strong className="text-emerald-300">{aotArtifact.wasmSampleResult}</strong></span>
                )}
              </div>
              <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-slate-200 max-h-[280px] overflow-auto">
                {aotArtifact.humanReadableOutput}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* 6. RDX Protocol Layer */}
      {subTab === 'rdx' && (
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-cyan-300">
              RDX Compile-and-Inject over RDMA + Zero-Copy io_uring SQE Descriptors
            </span>
            <div className="flex items-center gap-2">
              <select
                value={rdxMode}
                onChange={async (e) => {
                  const m = e.target.value as 'wit-strict' | 'attempt-undeclared-handle';
                  setRdxMode(m);
                  setRdxResult(await executeRdxProtocolFlow(source, 'cpo-rdma-node-01', m));
                }}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono"
              >
                <option value="wit-strict">WIT Contract Strict Admission</option>
                <option value="attempt-undeclared-handle">Test Undeclared Socket Escalation</option>
              </select>
              <button
                onClick={async () =>
                  setRdxResult(await executeRdxProtocolFlow(source, 'cpo-rdma-node-01', rdxMode))
                }
                className="px-3.5 py-1.5 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold"
              >
                Compile &amp; Inject RDX Capsule
              </button>
            </div>
          </div>

          {rdxResult && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono text-xs">
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
                <div className={rdxResult.witVerified ? 'text-emerald-300' : 'text-rose-400'}>
                  Capsule {rdxResult.capsuleId} · WIT Verified={String(rdxResult.witVerified)} · Elapsed={rdxResult.elapsedMs} ms
                </div>
                <div className="text-slate-300">RDMA WR: {rdxResult.rdmaWrImm}</div>
                <div className="text-slate-300">
                  Injected WASM: {rdxResult.wasmModuleBytes} B · {rdxResult.wasmLiveOutput}
                </div>
                <div className="text-cyan-300">
                  Granted WIT Handles: [{rdxResult.grantedHandles.map((h) => 'r' + h).join(', ')}]
                </div>
                {rdxResult.deniedCapabilities.length > 0 && (
                  <div className="text-rose-400">
                    Blocked: {rdxResult.deniedCapabilities.join('; ')}
                  </div>
                )}
              </div>

              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
                <div className="text-emerald-300">
                  io_uring SQEs ({(rdxResult.totalZeroCopyBytes / (1024 * 1024)).toFixed(0)} MB payload · CPU Touched={rdxResult.totalCpuTouchBytes} B · REAL in native mode, SIM in browser)
                </div>
                {rdxResult.sqeDescriptors.map((d) => (
                  <div key={d.sqeIndex} className="text-slate-300 border-t border-[#1E2738] pt-1">
                    SQE[{d.sqeIndex}] {d.opcode} cap=r{d.capHandle} rkey={d.remoteRkey} addr={d.addrHex} len={d.byteLen} cpuCopy={d.cpuCopiedBytes}B (SIM browser)
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. Infinite-D Prime Projection · 100D Pixel Substrate · NVL O(0) Cache · Custom WASM Call */}
      {subTab === 'deep' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-cyan-300">
                Self-Hosting Multi-Function WASM Runner &amp; Infinite-D Coordinate
              </span>
              <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                {projectToInfiniteD(source.slice(0, 64)).mode}
              </span>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 font-mono text-[11px] space-y-1">
              <div className="text-slate-400">Infinite-D Gödel Prime Address (source prefix):</div>
              <div className="text-cyan-300 break-all">
                {projectToInfiniteD(source.slice(0, 64)).coordinateHex} (
                {projectToInfiniteD(source.slice(0, 64)).coordinateBitLength} bits)
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <input
                type="text"
                value={callFnName}
                onChange={(e) => setCallFnName(e.target.value)}
                placeholder="fn name (fact / fib / mul)"
                className="w-36 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={callArgStr}
                onChange={(e) => setCallArgStr(e.target.value)}
                placeholder="args e.g. 7 or 13, 7"
                className="flex-1 min-w-[120px] bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <button
                type="button"
                onClick={async () => {
                  const args = callArgStr
                    .split(',')
                    .map((s) => Math.trunc(Number(s.trim()) || 0));
                  const compiled = await compileMultiFnAetherToWasm(source, {
                    fnName: callFnName.trim() || 'fact',
                    args,
                  });
                  setMultiWasm(compiled);
                }}
                className="px-3 py-1.5 rounded bg-cyan-500 text-[#041318] font-bold whitespace-nowrap shrink-0"
              >
                Compile &amp; Execute WASM Call
              </button>
            </div>

            {multiWasm && (
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 font-mono text-xs space-y-1">
                <div className={multiWasm.ok ? 'text-emerald-300' : 'text-rose-400'}>
                  {multiWasm.ok
                    ? `${multiWasm.callSampleLabel} (${multiWasm.wasmBytes.length} B · ${multiWasm.instantiationUs} µs boot)`
                    : `Compile error: ${multiWasm.error}`}
                </div>
                {multiWasm.watPreview && (
                  <pre className="text-[11px] text-slate-300 overflow-x-auto max-h-32">
                    {multiWasm.watPreview}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-[#E6EDF7]">
                NVL O(0) Safe Instant Cache &amp; 100D Cosine Pixel Recall
              </span>
              <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                {deepSubstrate.size()} entries · {o0Cache.stats().hits} O(0) hits
              </span>
            </div>

            <div className="flex gap-2 text-xs">
              <input
                type="text"
                value={o0Expr}
                onChange={(e) => setO0Expr(e.target.value)}
                placeholder="Safe arithmetic e.g. (17 + 23) * 3"
                className="flex-1 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <button
                type="button"
                onClick={() => {
                  try {
                    const r = o0Cache.evaluate(o0Expr);
                    setO0Log(
                      `${r.expr} = ${r.value} · ${r.o0Hit ? 'O(0) CACHE HIT' : 'COLD EVAL'} (${r.elapsedUs} µs)`
                    );
                  } catch (err: any) {
                    setO0Log(`Rejected: ${err?.message || 'Invalid expr'}`);
                  }
                }}
                className="px-3 py-1.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 font-semibold whitespace-nowrap shrink-0"
              >
                Eval O(0)
              </button>
            </div>
            {o0Log && (
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 font-mono text-xs text-emerald-300">
                {o0Log}
              </div>
            )}

            <div className="border-t border-[#1E2738] pt-2 space-y-2">
              <div className="flex gap-2 text-xs">
                <input
                  type="text"
                  value={pixelQuery}
                  onChange={(e) => setPixelQuery(e.target.value)}
                  placeholder="Query 100D pixel embeddings..."
                  className="flex-1 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    deepSubstrate.register(source.slice(0, 140), { ts: Date.now() });
                    setPixelQuery((q) => q);
                  }}
                  className="px-2.5 py-1.5 rounded bg-[#161E2E] border border-[#1E2738] text-cyan-300 text-xs whitespace-nowrap shrink-0"
                >
                  Index .ae into 100D
                </button>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto font-mono text-[11px]">
                {deepSubstrate.cosineSearch(pixelQuery, 4).map((m) => (
                  <div
                    key={m.key}
                    className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-300 truncate">{m.text}</span>
                    <span className="text-cyan-300 shrink-0 tabular-nums">cos={m.similarity}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

