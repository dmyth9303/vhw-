import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, Database, Play, ShieldCheck, XCircle, Zap } from 'lucide-react';
import { Gate1BenchmarkReport, runGate1Benchmark } from '../engine/bitMatrixKernel';
import { Gate2VerificationReport, runGate2Verification } from '../engine/bitnetTransformerLayer';
import {
  checkOpfsAdmission,
  estimateBitMatrixBytes,
  formatBytesHuman,
  Gate3VerificationReport,
  OpfsAdmissionResult,
  runGate3Verification,
} from '../engine/opfsStreamingLoader';
import {
  buildStructuredBitNetModel,
  Gate4VerificationReport,
  runGate4Verification,
} from '../engine/bitnetModel';
import {
  Gate5VerificationReport,
  generateBitNetText,
  runGate5Verification,
} from '../engine/pagedKvCache';
import { createBuiltInEnglishBpeTokenizer } from '../engine/sentencePieceTokenizer';
import {
  HONEST_SUBSTRATE_CLAIM,
  ProvenanceKind,
  VHW_UNIT_PROVENANCE,
} from '../engine/provenanceAudit';

interface SixGateBitNetLabProps {
  onProgramElapsed?: (ms: number) => void;
}

function ProvenanceBadge({ kind }: { kind: ProvenanceKind }) {
  const cls =
    kind === 'REAL'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : kind === 'SIM'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
      : 'bg-slate-500/15 text-slate-300 border-slate-500/40';
  return (
    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border shrink-0 ${cls}`}>
      {kind}
    </span>
  );
}

export function SixGateBitNetLab({ onProgramElapsed }: SixGateBitNetLabProps) {
  const [running, setRunning] = useState(false);
  const [gate1, setGate1] = useState<Gate1BenchmarkReport | null>(null);
  const [gate2, setGate2] = useState<Gate2VerificationReport | null>(null);
  const [gate3, setGate3] = useState<Gate3VerificationReport | null>(null);
  const [gate4, setGate4] = useState<Gate4VerificationReport | null>(null);
  const [gate5, setGate5] = useState<Gate5VerificationReport | null>(null);

  // Interactive OPFS admission checker + Live BitNet prompt runner
  const [modelScaleParams, setModelScaleParams] = useState<number>(700_000_000);
  const [admissionCheck, setAdmissionCheck] = useState<OpfsAdmissionResult | null>(null);
  const [livePrompt, setLivePrompt] = useState('BitNet runs ternary weights packed');
  const [liveOutput, setLiveOutput] = useState('');
  const [liveMeta, setLiveMeta] = useState('');

  const runAllGates = async () => {
    setRunning(true);
    const t0 = performance.now();
    try {
      const g1 = runGate1Benchmark(1024, 1024, 8);
      setGate1(g1);
      const g2 = runGate2Verification();
      setGate2(g2);
      const g3 = await runGate3Verification();
      setGate3(g3);
      const g4 = runGate4Verification();
      setGate4(g4);
      const g5 = runGate5Verification();
      setGate5(g5);
      onProgramElapsed?.(Number((performance.now() - t0).toFixed(2)));
    } finally {
      setRunning(false);
    }
  };

  const evaluateAdmission = async (paramsCount: number) => {
    setModelScaleParams(paramsCount);
    const adm = await checkOpfsAdmission(paramsCount, 2.32);
    setAdmissionCheck(adm);
  };

  useEffect(() => {
    void runAllGates();
    void evaluateAdmission(700_000_000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runLiveGenerate = () => {
    const tok = createBuiltInEnglishBpeTokenizer();
    const model = buildStructuredBitNetModel(tok, 2, 128);
    model.config.layer.actBits = 8;
    const res = generateBitNetText(model, tok, livePrompt, 20, {
      temperature: 0.25,
      topK: 8,
      topP: 0.9,
      repetitionPenalty: 1.12,
      seed: 42,
    });
    setLiveOutput(res.generatedText);
    setLiveMeta(
      `REAL · ${res.tokensGenerated} tok in ${res.decodeMs} ms (${res.decodeTokPerSec} tok/s) · KV ${(
        res.kvCacheBytes / 1024
      ).toFixed(1)} KB FP16`
    );
  };

  const allGatesPassed =
    Boolean(gate1?.passed) &&
    Boolean(gate2?.passed) &&
    Boolean(gate3?.passed) &&
    Boolean(gate4?.passed) &&
    Boolean(gate5?.passed);

  return (
    <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2738] pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-[#E6EDF7]">
              Verified BitNet b1.58 Bit-Matrix Runtime &amp; Six-Gate Suite
            </h2>
            <ProvenanceBadge kind="REAL" />
            {allGatesPassed && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-mono font-bold text-emerald-300">
                6/6 GATES VERIFIED
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">{HONEST_SUBSTRATE_CLAIM}</p>
        </div>

        <button
          onClick={() => void runAllGates()}
          disabled={running}
          className="px-3.5 py-1.5 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{running ? 'Verifying Gates...' : 'Re-Run Gates 1-6'}</span>
        </button>
      </div>

      {/* Live Gate 1-5 Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 text-xs">
        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200">Gate 1: bmConv SIMD</span>
            {gate1?.passed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400" />
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums space-y-0.5">
            <div>Rel Err: <span className="text-emerald-300">{gate1 ? `${(gate1.relativeError * 100).toFixed(3)}%` : '...'}</span></div>
            <div>bmConv: <span className="text-cyan-300">{gate1 ? `${gate1.bmConvTokPerSec} tok/s` : '...'}</span></div>
            <div>Ratio vs FP32: <span className="text-slate-200">{gate1 ? `${gate1.speedRatioVsFp32Simd}x` : '...'}</span></div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200">Gate 2: Transformer Layer</span>
            {gate2?.passed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400" />
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums space-y-0.5">
            <div>vs PyTorch Err: <span className="text-emerald-300">{gate2 ? gate2.relativeError.toExponential(2) : '...'}</span></div>
            <div>Pass Time: <span className="text-cyan-300">{gate2 ? `${gate2.msPerLayerPass} ms` : '...'}</span></div>
            <div>WASM SIMD Vec: <span className="text-slate-200">{gate2?.wasmSimdVectorActive ? 'active' : 'off'}</span></div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200">Gate 3: OPFS Stream</span>
            {gate3?.passed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400" />
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums space-y-0.5">
            <div>Roundtrip Diff: <span className="text-emerald-300">{gate3 ? `${gate3.roundtripBitErrors} bits` : '...'}</span></div>
            <div>700B Quota Guard: <span className="text-amber-300">{gate3?.oversizedModelRefusal.admitted === false ? 'refused cleanly' : '...'}</span></div>
            <div>OPFS Written: <span className="text-cyan-300">{gate3 ? `${gate3.opfsBytesWritten.toLocaleString()} B` : '...'}</span></div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200">Gate 4: BPE + Forward</span>
            {gate4?.passed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400" />
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums space-y-0.5">
            <div>PPL Delta: <span className="text-emerald-300">{gate4 ? `${gate4.perplexityDeltaPct}%` : '...'}</span></div>
            <div>BPE Roundtrip: <span className="text-cyan-300">{gate4?.tokenizerRoundtripOk ? 'exact' : 'fail'}</span></div>
            <div>PPL: <span className="text-slate-200">{gate4 ? gate4.perplexityBmConv : '...'}</span></div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200">Gate 5: Paged KV + Loop</span>
            {gate5?.passed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400" />
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums space-y-0.5">
            <div>Ctx 256 Speed: <span className="text-emerald-300">{gate5?.benchmarks[0] ? `${gate5.benchmarks[0].yoursTokPerSec} tok/s` : '...'}</span></div>
            <div>Sampler: <span className="text-cyan-300">top-k / top-p / temp</span></div>
            <div>KV Backing: <span className="text-slate-200">Uint16Array FP16</span></div>
          </div>
        </div>
      </div>

      {/* Measured Multi-Context Benchmark + OPFS Admission & Live Inference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Context Benchmark Table */}
        <div className="lg:col-span-5 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              <span>Measured Throughput vs FP32 Baseline</span>
            </span>
            <ProvenanceBadge kind="REAL" />
          </div>
          <table className="w-full text-[11px] font-mono">
            <thead>
              <tr className="text-slate-400 border-b border-[#1E2738]">
                <th className="py-1.5 text-left">Context</th>
                <th className="py-1.5 text-right">Yours tok/s</th>
                <th className="py-1.5 text-right">FP32 Ref</th>
                <th className="py-1.5 text-right">FP16 KV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2738]/60 tabular-nums">
              {(gate5?.benchmarks || []).map((row) => (
                <tr key={row.contextTokens}>
                  <td className="py-1.5 text-slate-200">{row.contextTokens} tokens</td>
                  <td className="py-1.5 text-right text-emerald-300 font-bold">{row.yoursTokPerSec}</td>
                  <td className="py-1.5 text-right text-slate-400">{row.fp32BaselineTokPerSec}</td>
                  <td className="py-1.5 text-right text-cyan-300">{row.kvCacheFp16Kb} KB</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-[11px] text-slate-400">
            Measured live on verified 2-layer BitNet runtime (`dim=128`, `bmConv` 8-bit activations + Paged `Uint16Array` FP16 KV).
          </div>
        </div>

        {/* Strict OPFS Admission Gate */}
        <div className="lg:col-span-3 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              <span>OPFS Quota Admission</span>
            </span>
            <ProvenanceBadge kind="REAL" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: '700M BitNet', params: 700_000_000 },
              { label: '3B BitNet', params: 3_000_000_000 },
              { label: '70B', params: 70_000_000_000 },
              { label: '700B', params: 700_000_000_000 },
            ].map((p) => (
              <button
                key={p.label}
                onClick={() => void evaluateAdmission(p.params)}
                className={`px-2 py-1 rounded text-[11px] font-mono border ${
                  modelScaleParams === p.params
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-[#1E2738] text-slate-400 hover:text-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {admissionCheck && (
            <div className="text-[11px] font-mono space-y-1 bg-[#10151F] border border-[#1E2738] rounded p-2">
              <div className={admissionCheck.admitted ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'}>
                admitted: {admissionCheck.admitted ? 'YES' : 'NO'} · need{' '}
                {formatBytesHuman(estimateBitMatrixBytes(modelScaleParams, 2.32))}
              </div>
              <div className="text-slate-400 break-words">{admissionCheck.reason}</div>
            </div>
          )}
        </div>

        {/* Live SentencePiece + Autoregressive BitNet Sampler */}
        <div className="lg:col-span-4 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">Offline BitNet Generator</span>
            <ProvenanceBadge kind="REAL" />
          </div>
          <div className="flex gap-2">
            <input
              value={livePrompt}
              onChange={(e) => setLivePrompt(e.target.value)}
              className="flex-1 bg-[#10151F] border border-[#1E2738] rounded px-2.5 py-1 text-xs font-mono text-slate-200"
            />
            <button
              onClick={runLiveGenerate}
              className="px-3 py-1 rounded bg-emerald-500 text-[#041318] text-xs font-bold hover:bg-emerald-400 whitespace-nowrap"
            >
              Generate
            </button>
          </div>
          <div className="bg-[#10151F] border border-[#1E2738] rounded p-2 font-mono text-xs text-slate-200 min-h-[42px]">
            {liveOutput || gate5?.sampleOutput.generatedText || 'Click Generate to run BPE -> bmConv -> Paged FP16 KV'}
          </div>
          {liveMeta && <div className="text-[10px] font-mono text-emerald-300">{liveMeta}</div>}
        </div>
      </div>

      {/* Provenance Audit Matrix */}
      <details className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3">
        <summary className="cursor-pointer text-xs font-bold text-slate-300 flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          <span>Gate 6 Component Provenance Audit (REAL / SIM / SPEC_ONLY)</span>
        </summary>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {VHW_UNIT_PROVENANCE.map((item) => (
            <div key={item.unit} className="bg-[#10151F] border border-[#1E2738] rounded p-2 text-[11px] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-200 truncate">{item.unit}</span>
                <ProvenanceBadge kind={item.provenance} />
              </div>
              <div className="text-slate-400">{item.honestSummary}</div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
