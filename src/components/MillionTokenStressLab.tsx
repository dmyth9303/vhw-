import React, { useEffect, useRef, useState } from 'react';
import {
  Gauge,
  Play,
  Square,
  CheckCircle2,
  XCircle,
  Download,
  Terminal,
  ShieldCheck,
  Layers,
  Crosshair,
} from 'lucide-react';
import {
  runPureVhwMillionTokenTest,
  type ChunkProgressSample,
  type MillionTokenBenchmarkReport,
} from '../engine/vhwMillionTokenEngine';

interface MillionTokenStressLabProps {
  onProgramElapsed?: (ms: number) => void;
  onOpenCodeInIde?: (code: string) => void;
}

const TOKEN_TIERS: Array<{ label: string; tokens: number; desc: string }> = [
  { label: '1M', tokens: 1_048_576, desc: '3.0 MiB RGB' },
  { label: '2M', tokens: 2_097_152, desc: '6.0 MiB RGB' },
  { label: '4M', tokens: 4_194_304, desc: '12.0 MiB RGB' },
  { label: '8M', tokens: 8_388_608, desc: '24.0 MiB RGB' },
  { label: '10M', tokens: 10_000_000, desc: '28.6 MiB RGB' },
  { label: '16M', tokens: 16_777_216, desc: '48.0 MiB RGB' },
];

function formatBigBytes(bytes: number): string {
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(2)} TB`;
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function formatTokPerSec(tps: number): string {
  if (tps >= 1_000_000) return `${(tps / 1_000_000).toFixed(2)}M tok/s`;
  if (tps >= 1_000) return `${(tps / 1_000).toFixed(1)}K tok/s`;
  return `${tps} tok/s`;
}

export const MillionTokenStressLab: React.FC<MillionTokenStressLabProps> = ({
  onProgramElapsed,
  onOpenCodeInIde,
}) => {
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<{ aborted: boolean }>({ aborted: false });

  const [selectedTokens, setSelectedTokens] = useState<number>(1_048_576);
  const [verifyReadback, setVerifyReadback] = useState<boolean>(true);
  const [running, setRunning] = useState<boolean>(false);
  const [runningLadder, setRunningLadder] = useState<boolean>(false);
  const [progress, setProgress] = useState<ChunkProgressSample | null>(null);
  const [report, setReport] = useState<MillionTokenBenchmarkReport | null>(null);
  const [history, setHistory] = useState<MillionTokenBenchmarkReport[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Paint the live sampled 128x128 RGB pixel frame thumbnail with 5 needle markers
  useEffect(() => {
    const cvs = thumbCanvasRef.current;
    if (!cvs || !report) return;
    cvs.width = report.thumbnailWidth;
    cvs.height = report.thumbnailHeight;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const safe = new Uint8ClampedArray(report.thumbnailRgba.length);
    safe.set(report.thumbnailRgba);
    ctx.putImageData(
      new ImageData(safe, report.thumbnailWidth, report.thumbnailHeight),
      0,
      0
    );
  }, [report]);

  const runSingle = async (tokens: number) => {
    const sig = { aborted: false };
    abortRef.current = sig;
    setRunning(true);
    setError(null);
    setProgress(null);
    try {
      const res = await runPureVhwMillionTokenTest({
        totalTokens: tokens,
        vocabSize: 163_840,
        numExperts: 896,
        chunkSize: 65_536,
        verifyFullReadbackCrc: verifyReadback,
        runBitNetContinuation: true,
        yieldBetweenChunks: true,
        signal: sig,
        onProgress: (sample) => setProgress(sample),
      });
      if (!res.aborted) {
        setReport(res);
        setHistory((prev) => {
          const filtered = prev.filter((r) => r.totalTokens !== res.totalTokens);
          return [...filtered, res].sort((a, b) => a.totalTokens - b.totalTokens);
        });
        onProgramElapsed?.(res.elapsedMs);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Stress test failed');
    } finally {
      setRunning(false);
    }
  };

  const runLadder = async () => {
    const sig = { aborted: false };
    abortRef.current = sig;
    setRunning(true);
    setRunningLadder(true);
    setError(null);
    const ladder = [1_048_576, 2_097_152, 4_194_304, 10_000_000];
    try {
      for (const tokCount of ladder) {
        if (sig.aborted) break;
        setSelectedTokens(tokCount);
        setProgress(null);
        const res = await runPureVhwMillionTokenTest({
          totalTokens: tokCount,
          vocabSize: 163_840,
          numExperts: 896,
          chunkSize: 65_536,
          verifyFullReadbackCrc: verifyReadback,
          runBitNetContinuation: true,
          yieldBetweenChunks: true,
          signal: sig,
          onProgress: (sample) => setProgress(sample),
        });
        if (res.aborted) break;
        setReport(res);
        setHistory((prev) => {
          const filtered = prev.filter((r) => r.totalTokens !== res.totalTokens);
          return [...filtered, res].sort((a, b) => a.totalTokens - b.totalTokens);
        });
        onProgramElapsed?.(res.elapsedMs);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Escalation ladder failed');
    } finally {
      setRunning(false);
      setRunningLadder(false);
    }
  };

  const handleStop = () => {
    abortRef.current.aborted = true;
  };

  const handleExportReport = () => {
    if (!report) return;
    const { thumbnailRgba: _omit, ...serializable } = report;
    const blob = new Blob([JSON.stringify(serializable, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vhw-standalone-${report.totalTokens}-tokens-report.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const buildAetherScript = (tokens: number) => {
    const safeTokens = Math.min(4_194_304, tokens);
    return `// 100% Pure VHW Standalone Multi-Million-Token Benchmark (Zero External Deps)
let pool = vstorage_mount_eb(2048);
let bench = vhw_token_stream_bench(${safeTokens}, 163840, 896);
let frame = pixel_archive_info("kimi_k3_rgb24_tokens", bench.rgbBytes, "linear");
let tpu = vhw_tpu_attend(8192);
let att = vtee_attest("vhw_standalone", bench.checksumHex);
print(\`Tokens=\${bench.tokens} | RGB24=\${bench.rgbBytes} B (\${bench.frameSide}x\${bench.frameSide} px)\`);
print(\`Throughput=\${bench.tokensPerSec} tok/s (\${bench.elapsedMs} ms) | MoE=\${bench.expertsActive}/\${bench.expertsTotal} active\`);
print(\`KDA L2=\${bench.kdaL2} | bmConv ops=\${tpu.totalOps} | Checksum=\${bench.checksumHex} | Attested=\${att.attested}\`);`;
  };

  return (
    <div className="bg-[#10151F] border border-emerald-500/35 rounded-xl p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Gauge className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-[#E6EDF7]">
              Pure VHW Million-Token Context Stress Lab
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono border bg-emerald-500/15 text-emerald-300 border-emerald-500/40">
              100% Own VHW · Zero ONNX · Zero External APIs
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Streams 1M–16M real uint24 tokens losslessly into VHW 24-bit RGB pixels, verifies full readback CRC32, embeds &amp; recovers 5 tokenized needles (0%–99% depth), routes all tokens across 896 MoE experts, folds constant-memory KDA delta-rule state, and runs our freestanding WASM SIMD bmConv + BitNet + Angel Aether VM completely offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {running ? (
            <button
              type="button"
              onClick={handleStop}
              className="px-3.5 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/45 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5" />
              Stop Run
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void runSingle(selectedTokens)}
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#041318] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                Run {(selectedTokens / 1_000_000).toFixed(selectedTokens % 1_000_000 === 0 ? 0 : 2)}M Tokens
              </button>
              <button
                type="button"
                onClick={() => void runLadder()}
                className="px-3 py-2 rounded-lg bg-[#161E2E] hover:bg-[#1E2738] border border-cyan-500/40 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                1M → 10M Ladder
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tier Selector & Options */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400 font-medium mr-1">Token Scale:</span>
          {TOKEN_TIERS.map((tier) => (
            <button
              key={tier.tokens}
              type="button"
              disabled={running}
              onClick={() => setSelectedTokens(tier.tokens)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors disabled:opacity-50 ${
                selectedTokens === tier.tokens
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50'
                  : 'bg-[#10151F] text-slate-400 border-[#1E2738] hover:text-slate-200'
              }`}
              title={`${tier.tokens.toLocaleString()} tokens (${tier.desc})`}
            >
              {tier.label}
              <span className="text-[9px] text-slate-500 ml-1 hidden sm:inline">({tier.desc})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={verifyReadback}
              disabled={running}
              onChange={(e) => setVerifyReadback(e.target.checked)}
              className="accent-emerald-400"
            />
            Full RGB Readback CRC32
          </label>
          {onOpenCodeInIde && (
            <button
              type="button"
              onClick={() => onOpenCodeInIde(buildAetherScript(selectedTokens))}
              className="px-2.5 py-1 rounded-md bg-[#10151F] hover:bg-[#161E2E] border border-[#1E2738] text-[11px] text-slate-200 inline-flex items-center gap-1"
            >
              <Terminal className="w-3 h-3 text-cyan-400" />
              Run in .ae IDE
            </button>
          )}
        </div>
      </div>

      {/* Live Streaming Progress Bar */}
      {running && (
        <div className="bg-[#090C12] border border-emerald-500/35 rounded-lg p-3 space-y-2 text-xs font-mono">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-emerald-300">
              {runningLadder ? 'Escalation Ladder · ' : ''}
              Streaming {selectedTokens.toLocaleString()} pure-VHW tokens...
            </span>
            {progress && (
              <span className="text-cyan-300 tabular-nums">
                {progress.percent}% · {progress.tokensProcessed.toLocaleString()} tok ·{' '}
                {formatTokPerSec(progress.instantTokPerSec)} · KDA L2={progress.stateL2Norm}
              </span>
            )}
          </div>
          <progress
            value={progress?.percent ?? 0}
            max={100}
            className="w-full h-2 rounded overflow-hidden accent-emerald-400 bg-[#161E2E]"
          />
        </div>
      )}

      {error && (
        <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Results Dashboard */}
      {report && (
        <div className="space-y-3">
          {/* 4 Headline KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3">
              <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                Measured Throughput
              </div>
              <div className="font-mono text-sm font-bold text-emerald-300 mt-0.5 tabular-nums">
                {formatTokPerSec(report.throughputTokPerSec)}
              </div>
              <div className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                {report.throughputMbPerSec} MiB/s · {report.elapsedMs.toFixed(0)} ms total
              </div>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3">
              <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                Lossless RGB24 Buffer
              </div>
              <div className="font-mono text-sm font-bold text-cyan-300 mt-0.5 tabular-nums">
                {formatBigBytes(report.rgbBufferBytes)}
              </div>
              <div className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                {report.pixelFrameWidth}×{report.pixelFrameHeight}px · {report.writeCrc32Hex}
              </div>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3">
              <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                Constant KDA vs Dense KV
              </div>
              <div className="font-mono text-sm font-bold text-purple-300 mt-0.5 tabular-nums">
                {(report.kdaStateBytes69Layers / 1024).toFixed(0)} KB{' '}
                <span className="text-[11px] font-normal text-slate-400">
                  vs {formatBigBytes(report.denseKvWouldRequireBytes)}
                </span>
              </div>
              <div className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                {report.memorySavingsRatio.toLocaleString()}× smaller · L2={report.kdaFinalL2Norm}
              </div>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3">
              <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                896-Expert MoE + Needles
              </div>
              <div className="font-mono text-sm font-bold text-amber-300 mt-0.5 tabular-nums">
                {report.needlesPassed}/{report.needles.length} Exact · CV {report.expertBalanceCvPct}%
              </div>
              <div className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                {report.expertsActivated}/{report.numExperts} active ·{' '}
                {(report.totalExpertDispatches / 1_000_000).toFixed(2)}M routes
              </div>
            </div>
          </div>

          {/* Checks + Sampled RGB Thumbnail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-9 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className={report.ok ? 'text-emerald-300' : 'text-rose-300'}>
                  {report.ok
                    ? `PASS · ${report.totalTokens.toLocaleString()} TOKENS HANDLED BY PURE VHW`
                    : 'One or more checks failed'}
                </span>
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="px-2 py-0.5 rounded bg-[#10151F] hover:bg-[#161E2E] border border-[#1E2738] text-[10px] font-mono text-slate-300 inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Export JSON
                </button>
              </div>
              <div className="space-y-1">
                {report.checks.map((c) => (
                  <div key={c.name} className="flex items-start gap-2 text-[11px]">
                    {c.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <span className="text-slate-200 font-medium">{c.name}</span>
                      <div className="text-slate-400 font-mono text-[10px] break-all">
                        {c.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {report.bitNetSampleOutput && (
                <div className="border-t border-[#1E2738] pt-2 text-[10px] font-mono text-slate-300">
                  <span className="text-cyan-300">
                    Own VHW BitNet Continuation ({report.bitNetTokPerSec} tok/s, {report.bitNetDecodeMs} ms, zero ONNX):
                  </span>{' '}
                  {report.bitNetSampleOutput}
                </div>
              )}
            </div>

            <div className="lg:col-span-3 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex flex-col items-center justify-between gap-2">
              <div className="text-[10px] font-semibold text-slate-300 text-center">
                Live RGB24 Token Stream Map
              </div>
              <canvas
                ref={thumbCanvasRef}
                className="w-28 h-28 rounded border border-[#1E2738] [image-rendering:pixelated]"
              />
              <div className="text-[10px] font-mono text-slate-400 text-center">
                <span className="text-emerald-300">●</span> 5 needle anchors (0%..99%)
              </div>
            </div>
          </div>

          {/* 5-Needle Exact Retrieval Table */}
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg overflow-x-auto">
            <div className="px-3 py-2 border-b border-[#1E2738] flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
              <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
              Needle-in-a-Haystack Direct RGB Pixel Retrieval ({report.needlesPassed}/{report.needles.length})
            </div>
            <table className="w-full text-left border-collapse text-[11px] font-mono">
              <thead className="bg-[#10151F] text-slate-400 text-[10px]">
                <tr>
                  <th className="px-3 py-1.5">Depth</th>
                  <th className="px-3 py-1.5">Token Offset</th>
                  <th className="px-3 py-1.5">Pixel (x,y)</th>
                  <th className="px-3 py-1.5">Read Latency</th>
                  <th className="px-3 py-1.5">Recovered Decoded Text</th>
                  <th className="px-3 py-1.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2738]/60 text-slate-300">
                {report.needles.map((n) => (
                  <tr key={n.id}>
                    <td className="px-3 py-1.5 text-cyan-300 whitespace-nowrap">{n.depthLabel}</td>
                    <td className="px-3 py-1.5 tabular-nums whitespace-nowrap">
                      #{n.tokenOffset.toLocaleString()}
                    </td>
                    <td className="px-3 py-1.5 tabular-nums whitespace-nowrap">
                      ({n.pixelCoord[0]}, {n.pixelCoord[1]})
                    </td>
                    <td className="px-3 py-1.5 tabular-nums whitespace-nowrap">
                      {n.readLatencyUs.toFixed(1)} µs
                    </td>
                    <td className="px-3 py-1.5 truncate max-w-[300px]">{n.decodedText}</td>
                    <td className="px-3 py-1.5 text-right whitespace-nowrap">
                      <span className={n.matched ? 'text-emerald-300' : 'text-rose-300'}>
                        {n.matched ? 'EXACT' : 'MISS'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Escalation Ladder Comparison Table */}
          {history.length > 1 && (
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg overflow-x-auto">
              <div className="px-3 py-2 border-b border-[#1E2738] text-[11px] font-semibold text-slate-200">
                Measured Scaling Ladder (Proves O(N) Compute &amp; O(1) KDA State Memory)
              </div>
              <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
                <thead className="bg-[#10151F] text-slate-400 text-[10px]">
                  <tr>
                    <th className="px-3 py-1.5">Tokens</th>
                    <th className="px-3 py-1.5">RGB24 Buffer</th>
                    <th className="px-3 py-1.5">Elapsed</th>
                    <th className="px-3 py-1.5">Throughput</th>
                    <th className="px-3 py-1.5">KDA State</th>
                    <th className="px-3 py-1.5">KDA L2</th>
                    <th className="px-3 py-1.5">Needles</th>
                    <th className="px-3 py-1.5">CRC32</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2738]/60 text-slate-300">
                  {history.map((row) => (
                    <tr key={row.totalTokens}>
                      <td className="px-3 py-1.5 text-cyan-300">{row.totalTokens.toLocaleString()}</td>
                      <td className="px-3 py-1.5">{formatBigBytes(row.rgbBufferBytes)}</td>
                      <td className="px-3 py-1.5">{row.elapsedMs.toFixed(0)} ms</td>
                      <td className="px-3 py-1.5 text-emerald-300">
                        {formatTokPerSec(row.throughputTokPerSec)}
                      </td>
                      <td className="px-3 py-1.5 text-purple-300">
                        {(row.kdaStateBytes69Layers / 1024).toFixed(0)} KB (const)
                      </td>
                      <td className="px-3 py-1.5">{row.kdaFinalL2Norm}</td>
                      <td className="px-3 py-1.5">
                        {row.needlesPassed}/{row.needles.length}
                      </td>
                      <td className="px-3 py-1.5 text-emerald-300">
                        {row.crc32ExactMatch ? row.writeCrc32Hex : 'FAIL'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="text-[10px] text-slate-400 flex items-start gap-1.5 px-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Honest scope: Measures real token packing, IEEE CRC32, dynamic sentinel needle retrieval, 896-expert routing, O(1) KDA delta-rule state (`d=32`), sliding FP16 KV tail, WASM SIMD `bmConv`, and compact 2-layer VHW BitNet continuation on this device—not full 1.56 TB Kimi-K3 weight inference.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
