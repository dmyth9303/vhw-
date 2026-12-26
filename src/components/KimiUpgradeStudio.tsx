import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Download,
  Terminal,
  Image as ImageIcon,
  Box,
  Film,
  ShieldCheck,
  ArrowRight,
  Cpu,
  RefreshCw,
  GitCompare,
  Zap,
} from 'lucide-react';
import {
  buildModelPixelArchiveBundle,
  runOriginalVsVhwComparison,
  upgradeLlmOnVhw,
  type OriginalVsVhwComparisonReport,
  type UpgradeLlmResult,
  type VhwVaultModelRecord,
} from '../engine/vhwLlmEngine';
import {
  encodeArchiveToVideoPixelReel,
  encodeArchiveToVoxelCube,
  encodeFilesToPixelArchiveV2,
  exportVideoPixelReelToVpxBytes,
  exportVoxelCubeToPlyBytes,
  type PixelArchive,
  type PixelPackingLayout,
} from '../engine/pixelMapper';
import { formatBytesHuman } from '../engine/opfsStreamingLoader';

interface KimiUpgradeStudioProps {
  vaultModels: VhwVaultModelRecord[];
  activeRepo: string;
  onRepoChange: (repoId: string) => void;
  onVaultUpdated: () => Promise<void>;
  onUpgraded?: (res: UpgradeLlmResult) => void;
  onOpenCodeInIde?: (code: string) => void;
  onOpenBundleInMapper?: (req: {
    name: string;
    layout: PixelPackingLayout;
    files: Array<{ path: string; bytes: Uint8Array; mime: string }>;
  }) => void;
}

function downloadBytes(bytes: Uint8Array, filename: string, mime: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const KimiUpgradeStudio: React.FC<KimiUpgradeStudioProps> = ({
  vaultModels,
  activeRepo,
  onRepoChange,
  onVaultUpdated,
  onUpgraded,
  onOpenCodeInIde,
  onOpenBundleInMapper,
}) => {
  const thumbRef = useRef<HTMLCanvasElement | null>(null);
  const [targetBpp, setTargetBpp] = useState<1.58 | 2.32 | 4.0>(2.32);
  const [pruneDeadzone, setPruneDeadzone] = useState(true);
  const [pixelLayout, setPixelLayout] = useState<PixelPackingLayout>('ecc-parity');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<UpgradeLlmResult | null>(null);
  const [previewArchive, setPreviewArchive] = useState<PixelArchive | null>(null);
  const [previewFiles, setPreviewFiles] = useState<
    Array<{ path: string; bytes: Uint8Array; mime: string }>
  >([]);
  const [comparePrompt, setComparePrompt] = useState<string>(
    'Execute parallel MoE across quantum Bell + 3-qubit QFT, d/dx(3*x^3+sin(2*x)) at x=1.5, Ax=b matrix solve, 64-ch photonic MZI, relativistic gamma, RLC impedance, and pixel ECC self-healing with Aether IR translation.'
  );
  const [comparing, setComparing] = useState(false);
  const [compareReport, setCompareReport] = useState<OriginalVsVhwComparisonReport | null>(null);

  const activeVaultRecord =
    vaultModels.find((v) => v.repoId === activeRepo) ||
    vaultModels.find((v) => v.repoId === 'moonshotai/Kimi-K3') ||
    null;

  const displayedProfile =
    (lastResult?.record.repoId === activeRepo ? lastResult.upgradeProfile : null) ||
    activeVaultRecord?.upgradeProfile ||
    null;
  const displayedTest =
    (lastResult?.record.repoId === activeRepo ? lastResult.testReport : null) ||
    activeVaultRecord?.verifiedTest ||
    null;

  // Build live lossless RGB preview frame from the saved vault record automatically
  useEffect(() => {
    let cancelled = false;
    if (lastResult && lastResult.record.repoId === activeRepo) {
      setPreviewArchive(lastResult.pixelArchive);
      setPreviewFiles(lastResult.bundleFiles);
      return;
    }
    if (!activeVaultRecord) {
      setPreviewArchive(null);
      setPreviewFiles([]);
      return;
    }
    const files = buildModelPixelArchiveBundle(activeVaultRecord);
    setPreviewFiles(files);
    const chosenLayout = activeVaultRecord.upgradeProfile?.pixelLayout || pixelLayout;
    encodeFilesToPixelArchiveV2(files, {
      layout: chosenLayout,
      dedup: true,
      compress: false,
      eccGroupSize: 4,
    })
      .then((arc) => {
        if (!cancelled) setPreviewArchive(arc);
      })
      .catch(() => {
        if (!cancelled) setPreviewArchive(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeVaultRecord, activeRepo, lastResult, pixelLayout]);

  // Paint lossless RGB pixel frame preview canvas
  useEffect(() => {
    const cvs = thumbRef.current;
    if (!cvs || !previewArchive) return;
    cvs.width = previewArchive.width;
    cvs.height = previewArchive.height;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const safe = new Uint8ClampedArray(previewArchive.rgba.length);
    safe.set(previewArchive.rgba);
    ctx.putImageData(new ImageData(safe, previewArchive.width, previewArchive.height), 0, 0);
  }, [previewArchive]);

  const handleRunUpgrade = async (repoOverride?: string) => {
    const targetId = (repoOverride || activeRepo || 'moonshotai/Kimi-K3').trim();
    if (repoOverride) onRepoChange(targetId);
    setRunning(true);
    setError(null);
    try {
      const prev = vaultModels.find((v) => v.repoId === targetId) || null;
      const res = await upgradeLlmOnVhw(targetId, {
        targetBpp,
        pruneDeadzone,
        pixelLayout,
        previousRecord: prev,
        runLiveNeuralTest: true,
      });
      setLastResult(res);
      setPreviewArchive(res.pixelArchive);
      setPreviewFiles(res.bundleFiles);
      await onVaultUpdated();
      onUpgraded?.(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Model upgrade failed');
    } finally {
      setRunning(false);
    }
  };

  const handleExportPng = () => {
    if (!previewArchive) return;
    const off = document.createElement('canvas');
    off.width = previewArchive.width;
    off.height = previewArchive.height;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    const safe = new Uint8ClampedArray(previewArchive.rgba.length);
    safe.set(previewArchive.rgba);
    ctx.putImageData(new ImageData(safe, previewArchive.width, previewArchive.height), 0, 0);
    const slug = (activeVaultRecord?.repoId || activeRepo).replace(/[^a-zA-Z0-9._-]+/g, '_');
    const a = document.createElement('a');
    a.href = off.toDataURL('image/png');
    a.download = `${slug}-v2-${previewArchive.layout || 'ecc'}.png`;
    a.click();
  };

  const handleExportPly = () => {
    if (!previewArchive) return;
    const cube = encodeArchiveToVoxelCube(previewArchive);
    const bytes = exportVoxelCubeToPlyBytes(cube);
    const slug = (activeVaultRecord?.repoId || activeRepo).replace(/[^a-zA-Z0-9._-]+/g, '_');
    downloadBytes(
      bytes,
      `${slug}-v2-voxel-${cube.dimX}x${cube.dimY}x${cube.dimZ}.ply`,
      'application/octet-stream'
    );
  };

  const handleExportVpx = () => {
    if (!previewArchive) return;
    const reel = encodeArchiveToVideoPixelReel(previewArchive, 32, 32, 12);
    const bytes = exportVideoPixelReelToVpxBytes(reel);
    const slug = (activeVaultRecord?.repoId || activeRepo).replace(/[^a-zA-Z0-9._-]+/g, '_');
    downloadBytes(
      bytes,
      `${slug}-v2-videopixel-${reel.totalFrames}f.vpx`,
      'application/octet-stream'
    );
  };

  const targetLabel = activeVaultRecord?.repoId || activeRepo || 'moonshotai/Kimi-K3';
  const isUpgraded = Boolean(displayedProfile);

  const FRONTIER_PRESET_IDS = [
    { id: 'moonshotai/Kimi-K3', label: 'moonshotai/Kimi-K3 (1.56 TB · 896 MoE)' },
    { id: 'deepseek-ai/DeepSeek-V4.1-Flash', label: 'deepseek-ai/DeepSeek-V4.1-Flash (510 GB · 384 MoE · 1M Ctx)' },
    { id: 'deepseek-ai/DeepSeek-V4.1-Flash-1214', label: 'deepseek-ai/DeepSeek-V4.1-Flash-1214 (510 GB · 384 MoE)' },
  ];

  const handleInstallBothFrontier = async () => {
    setRunning(true);
    setError(null);
    try {
      for (const id of ['moonshotai/Kimi-K3', 'deepseek-ai/DeepSeek-V4.1-Flash']) {
        onRepoChange(id);
        const prev = vaultModels.find((v) => v.repoId === id) || null;
        const res = await upgradeLlmOnVhw(id, {
          targetBpp,
          pruneDeadzone,
          pixelLayout,
          previousRecord: prev,
          runLiveNeuralTest: true,
        });
        setLastResult(res);
        setPreviewArchive(res.pixelArchive);
        setPreviewFiles(res.bundleFiles);
      }
      await onVaultUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Dual frontier upgrade failed');
    } finally {
      setRunning(false);
    }
  };

  const handleRunPromptCompare = async (promptOverride?: string) => {
    const p = (promptOverride ?? comparePrompt).trim();
    if (!p || comparing) return;
    if (promptOverride) setComparePrompt(p);
    setComparing(true);
    setError(null);
    try {
      let target: VhwVaultModelRecord | null =
        vaultModels.find((v) => v.repoId === activeRepo) || activeVaultRecord;
      if (!target || target.repoId !== activeRepo) {
        const upg = await upgradeLlmOnVhw(activeRepo || 'moonshotai/Kimi-K3', {
          targetBpp,
          pruneDeadzone,
          pixelLayout,
          previousRecord: target,
          runLiveNeuralTest: true,
        });
        await onVaultUpdated();
        target = upg.record;
      }
      const rep = await runOriginalVsVhwComparison(target, p, {
        runRemoteNeural: true,
        maxTokens: 96,
      });
      setCompareReport(rep);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Side-by-side comparison failed');
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="bg-[#10151F] border border-cyan-500/35 rounded-xl p-4 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-[#E6EDF7]">
              Frontier Model Install, Test &amp; Upgrade Studio
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono border bg-cyan-500/10 text-cyan-200 border-cyan-500/35">
              {targetLabel}
            </span>
            {isUpgraded && (
              <span className="px-2 py-0.5 rounded text-[10px] font-mono border bg-emerald-500/15 text-emerald-300 border-emerald-500/40 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {displayedProfile?.version}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Pulls live Hugging Face architecture &amp; 64 KB safetensors slice, upgrades the Angel Aether v2 MoE/KDA-MLA kernel, applies bit-plane pruning, packs into a lossless VHW2 RGB Pixel Archive (PNG / 3D .PLY / VideoPixel .VPX) with ECC self-heal verification, and runs grounded local ONNX inference.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={running}
            onClick={() => void handleInstallBothFrontier()}
            className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            Install &amp; Upgrade Kimi-K3 + DeepSeek-V4.1
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunUpgrade(targetLabel)}
            className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-[#041318] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {running ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Installing, Testing &amp; Upgrading...
              </>
            ) : (
              <>
                <Cpu className="w-3.5 h-3.5" />
                {isUpgraded ? `Re-Test & Upgrade ${targetLabel.split('/').pop()}` : `Install, Test & Upgrade ${targetLabel.split('/').pop()}`}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Parameter Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs bg-[#090C12] border border-[#1E2738] rounded-lg p-3">
        <div>
          <label className="block text-[10px] text-slate-400 uppercase tracking-wide mb-1">
            Target Model
          </label>
          <select
            value={activeRepo}
            onChange={(e) => onRepoChange(e.target.value)}
            className="w-full bg-[#10151F] border border-[#1E2738] rounded-md px-2 py-1.5 text-xs font-mono text-cyan-200"
          >
            {FRONTIER_PRESET_IDS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            {vaultModels
              .filter((v) => !FRONTIER_PRESET_IDS.some((p) => p.id === v.repoId))
              .map((v) => (
                <option key={v.repoId} value={v.repoId}>
                  {v.repoId}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] text-slate-400 uppercase tracking-wide mb-1">
            Bit-Plane Quantization
          </label>
          <select
            value={targetBpp}
            onChange={(e) => setTargetBpp(Number(e.target.value) as 1.58 | 2.32 | 4.0)}
            className="w-full bg-[#10151F] border border-[#1E2738] rounded-md px-2 py-1.5 text-xs font-mono text-slate-200"
          >
            <option value={1.58}>1.58 bpp (BitNet Ternary -1,0,+1)</option>
            <option value={2.32}>2.32 bpp (Q5 Superpos -2..+2)</option>
            <option value={4.0}>4.00 bpp (Keep MXFP4 Baseline)</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] text-slate-400 uppercase tracking-wide mb-1">
            Lossless Pixel Frame Layout
          </label>
          <select
            value={pixelLayout}
            onChange={(e) => setPixelLayout(e.target.value as PixelPackingLayout)}
            className="w-full bg-[#10151F] border border-[#1E2738] rounded-md px-2 py-1.5 text-xs font-mono text-slate-200"
          >
            <option value="ecc-parity">ECC Self-Heal (XOR Row Parity)</option>
            <option value="hilbert">Hilbert 2D Space-Filling</option>
            <option value="linear">Linear O(1) RGB Stream</option>
          </select>
        </div>

        <div className="flex items-end">
          <label className="w-full inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#10151F] border border-[#1E2738] text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={pruneDeadzone}
              onChange={(e) => setPruneDeadzone(e.target.checked)}
              className="accent-emerald-400"
            />
            Dead-Zone Sparsity Pruning
          </label>
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Live Upgraded Architecture + Pixel Frame Telemetry */}
      {displayedProfile && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Before -> After Metrics (8 cols) */}
          <div className="lg:col-span-8 space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">MoE Experts</div>
                <div className="font-mono text-emerald-300 mt-0.5 flex items-center gap-1">
                  <span className="text-slate-500">{displayedProfile.previousExpertsDetected}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500" />
                  <span className="font-bold">{displayedProfile.upgradedExpertsDetected}</span>
                </div>
                <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                  top-{displayedProfile.activeExpertsPerToken}
                  {displayedProfile.sharedExperts > 0
                    ? ` + ${displayedProfile.sharedExperts} shared`
                    : ' active'}
                </div>
              </div>

              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Hybrid Attention</div>
                <div className="font-mono text-cyan-300 font-bold mt-0.5">
                  {displayedProfile.linearAttnLayers > 0
                    ? `${displayedProfile.linearAttnLayers} KDA + ${displayedProfile.fullAttnLayers} MLA`
                    : `${activeVaultRecord?.numLayers || 0} Full`}
                </div>
                <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                  {displayedProfile.maxContextLength > 0
                    ? `${(displayedProfile.maxContextLength / 1024).toFixed(0)}K ctx · KV ${displayedProfile.kvCacheCompressionRatio}×`
                    : `KV ${displayedProfile.kvCacheCompressionRatio}×`}
                </div>
              </div>

              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Projected Footprint</div>
                <div className="font-mono text-purple-300 font-bold mt-0.5">
                  {formatBytesHuman(displayedProfile.estimatedUpgradedBytes)}
                </div>
                <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                  from {formatBytesHuman(displayedProfile.rawTotalBytes)} ({displayedProfile.footprintReductionRatio}×)
                </div>
              </div>

              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Slice Sparsity</div>
                <div className="font-mono text-amber-300 font-bold mt-0.5 flex items-center gap-1">
                  <span className="text-slate-400">{displayedProfile.sliceSparsityBeforePct}%</span>
                  <ArrowRight className="w-3 h-3 text-slate-500" />
                  <span>{displayedProfile.sliceSparsityAfterPct}%</span>
                </div>
                <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                  {displayedProfile.targetBpp} bpp · {displayedProfile.kernelStepsExecuted} steps ({displayedProfile.kernelMs} ms)
                </div>
              </div>
            </div>

            {/* 5-Check Live Verification Results */}
            {displayedTest && (
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <span className={displayedTest.allPassed ? 'text-emerald-300' : 'text-rose-300'}>
                    {displayedTest.allPassed
                      ? `ALL ${displayedTest.checks.length} VERIFICATION CHECKS PASSED`
                      : 'Verification Needs Attention'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {displayedTest.totalMs} ms total · {displayedTest.tokensPerSec} tok/s local decoder
                  </span>
                </div>
                <div className="space-y-1">
                  {displayedTest.checks.map((c) => (
                    <div key={c.name} className="flex items-start gap-2 text-[11px]">
                      {c.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="text-slate-200 font-medium">{c.name}</span>{' '}
                        <span className="text-slate-500 font-mono">({c.ms} ms)</span>
                        <div className="text-slate-400 font-mono text-[10px] break-all">
                          {c.detail}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[11px] text-slate-400 bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 mt-0.5 shrink-0" />
              <span>{displayedProfile.honestScopeNote}</span>
            </div>
          </div>

          {/* Live Lossless RGB Pixel Frame Card (4 cols) */}
          <div className="lg:col-span-4 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-200">
                  Lossless RGB Pixel Frame
                </span>
                <span className="font-mono text-[10px] text-emerald-300">
                  {displayedProfile.eccSelfHealVerified
                    ? `ECC OK (${displayedProfile.eccRepairedRows}r/${displayedProfile.eccRepairedPixels}px healed)`
                    : displayedProfile.pixelLayout.toUpperCase()}
                </span>
              </div>
              <div className="bg-[#05070B] border border-[#1E2738] rounded-md p-2 flex items-center justify-center">
                <canvas
                  ref={thumbRef}
                  className="w-32 h-32 object-contain rounded border border-[#1E2738] [image-rendering:pixelated]"
                />
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px] font-mono text-slate-400">
                <div>2D: {displayedProfile.pixelFrameWidth}×{displayedProfile.pixelFrameHeight}px</div>
                <div>3D: {displayedProfile.voxelCubeDims}</div>
                <div>VPX: {displayedProfile.videoPixelFrames32} frames</div>
                <div>Files: {displayedProfile.bundleFileCount} ({displayedProfile.pixelArchiveBytes} B)</div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={!previewArchive}
                  onClick={handleExportPng}
                  className="px-2 py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-[10px] font-semibold text-cyan-200 inline-flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <ImageIcon className="w-3 h-3" />
                  PNG
                </button>
                <button
                  type="button"
                  disabled={!previewArchive}
                  onClick={handleExportPly}
                  className="px-2 py-1.5 rounded bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 text-[10px] font-semibold text-purple-200 inline-flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <Box className="w-3 h-3" />
                  .PLY
                </button>
                <button
                  type="button"
                  disabled={!previewArchive}
                  onClick={handleExportVpx}
                  className="px-2 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10px] font-semibold text-emerald-200 inline-flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <Film className="w-3 h-3" />
                  .VPX
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {onOpenBundleInMapper && previewFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenBundleInMapper({
                        name: `${targetLabel.split('/').pop() || 'model'}-v2-frame`,
                        layout: displayedProfile.pixelLayout,
                        files: previewFiles,
                      })
                    }
                    className="flex-1 px-2.5 py-1.5 rounded bg-[#161E2E] hover:bg-[#1E2738] border border-[#1E2738] text-[11px] font-medium text-cyan-200 inline-flex items-center justify-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    Open in Mapper
                  </button>
                )}
                {onOpenCodeInIde && activeVaultRecord?.vhwKernelCode && (
                  <button
                    type="button"
                    onClick={() => onOpenCodeInIde(activeVaultRecord.vhwKernelCode)}
                    className="flex-1 px-2.5 py-1.5 rounded bg-[#161E2E] hover:bg-[#1E2738] border border-[#1E2738] text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1"
                  >
                    <Terminal className="w-3 h-3 text-purple-300" />
                    Open .ae IDE
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Original Baseline vs VHW Parallel MoE Prompt Comparator */}
      <div className="border-t border-[#1E2738] pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Original Unassisted vs. VHW Parallel MoE + Instant Pixel-Mapping Prompt Reply
              </h3>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Compares unassisted raw inference side-by-side against our VHW 9-op parallel engine (Scan · Read · Write · Translate · Clone · Modify · Compute · Calculate · Think).
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                label: 'All-Domain Parallel Proof',
                prompt:
                  'Execute parallel MoE across quantum Bell + 3-qubit QFT, d/dx(3*x^3+sin(2*x)) at x=1.5, Ax=b matrix solve, 64-ch photonic MZI, relativistic gamma, RLC impedance, and pixel ECC self-healing with Aether IR translation.',
              },
              {
                label: 'Polyglot + Exact Math + Hardware Shortcut',
                prompt:
                  'Translate ```python\ndef route_batch(n):\n    return n * 64 + 17\nprint(route_batch(12))\n``` to Aether IR, compute 17 * 23 + sqrt(256), and prove zero-hop SD-to-screen hardware bypass.',
              },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={comparing}
                onClick={() => void handleRunPromptCompare(preset.prompt)}
                className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] hover:border-emerald-400 text-[10px] font-medium text-slate-300 hover:text-emerald-200"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={comparePrompt}
            onChange={(e) => setComparePrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleRunPromptCompare();
            }}
            placeholder="Enter any scientific, engineering, code, math, or parallel VHW prompt to compare..."
            className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
          />
          <button
            type="button"
            disabled={comparing || !comparePrompt.trim()}
            onClick={() => void handleRunPromptCompare()}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#041318] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {comparing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Running Side-by-Side...
              </>
            ) : (
              <>
                <GitCompare className="w-3.5 h-3.5" />
                Compare Original vs VHW
              </>
            )}
          </button>
        </div>

        {compareReport && (
          <div className="space-y-3">
            {/* Advantage Banner + Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              <div className="bg-[#090C12] border border-emerald-500/40 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Engineering Detail</div>
                <div className="font-mono font-bold text-emerald-300 mt-0.5">
                  {compareReport.vhw.detailScore}/100 vs {compareReport.original.detailScore}/100
                </div>
                <div className="text-[10px] text-emerald-400">
                  +{compareReport.verdict.detailGainPoints} pts gain
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">VHW Parallel Compute</div>
                <div className="font-mono font-bold text-cyan-300 mt-0.5">
                  {compareReport.vhw.vhwComputeMs} ms
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  bmConv {compareReport.vhw.bmConvSimdMs} ms
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Sparse Address Rate</div>
                <div className="font-mono font-bold text-purple-300 mt-0.5 truncate">
                  {compareReport.vhw.virtualCoordsPerSec}
                </div>
                <div className="text-[10px] font-mono text-slate-400 truncate">
                  {compareReport.vhw.sparseVirtualBandwidthLabel.split('(')[0]}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Hardware Shortcut</div>
                <div className="font-mono font-bold text-amber-300 mt-0.5">
                  {compareReport.vhw.shortcutSpeedup}× faster
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  {compareReport.vhw.hopsEliminated} hops eliminated
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">RGB24 ECC Clone</div>
                <div className="font-mono font-bold text-emerald-300 mt-0.5">
                  {compareReport.vhw.eccSelfHealed ? '100% Healed' : 'Verified'}
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  {compareReport.vhw.pixelCrc32Hex} · {compareReport.vhw.eccRepairedPixels}px
                </div>
              </div>
            </div>

            {/* 9-Operation Parallel Bus Telemetry */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-9 gap-1.5">
              {compareReport.vhw.parallelOps.map((op) => (
                <div
                  key={op.op}
                  title={op.summary}
                  className="bg-[#090C12] border border-[#1E2738] rounded p-2 text-[10px]"
                >
                  <div className="font-mono font-bold text-cyan-300">{op.op}</div>
                  <div className="font-mono text-slate-300">{op.elapsedMs} ms</div>
                  <div className="text-slate-500 truncate">{op.throughputLabel}</div>
                </div>
              ))}
            </div>

            {/* Side-by-Side Replies */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="bg-[#090C12] border border-rose-500/25 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-rose-300">
                    {compareReport.original.label} ({compareReport.repoId})
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {compareReport.original.elapsedMs} ms · {compareReport.original.tokensPerSec} tok/s · Score {compareReport.original.detailScore}/100
                  </span>
                </div>
                <ul className="text-[10px] text-rose-300/80 list-disc pl-4 space-y-0.5">
                  {compareReport.original.limitations.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
                <pre className="bg-[#05070B] border border-[#1E2738] rounded p-2.5 text-[11px] font-mono text-slate-300 whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {compareReport.original.reply}
                </pre>
              </div>

              <div className="bg-[#090C12] border border-emerald-500/35 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-300">
                    {compareReport.vhw.label}
                  </span>
                  <span className="font-mono text-[10px] text-emerald-400">
                    VHW {compareReport.vhw.vhwComputeMs} ms + Neural {compareReport.vhw.neuralSynthesisMs} ms · Score {compareReport.vhw.detailScore}/100
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {compareReport.verdict.advantages.slice(0, 3).map((adv) => (
                    <span
                      key={adv}
                      className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-200"
                    >
                      {adv}
                    </span>
                  ))}
                </div>
                <pre className="bg-[#05070B] border border-[#1E2738] rounded p-2.5 text-[11px] font-mono text-emerald-100 whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {compareReport.vhw.reply}
                </pre>
                {onOpenCodeInIde && compareReport.vhw.synthesizedAetherCode && (
                  <button
                    type="button"
                    onClick={() => onOpenCodeInIde(compareReport.vhw.synthesizedAetherCode)}
                    className="px-2.5 py-1 rounded bg-[#161E2E] hover:bg-[#1E2738] border border-[#1E2738] text-[10px] font-medium text-purple-200 inline-flex items-center gap-1"
                  >
                    <Terminal className="w-3 h-3" />
                    Open Synthesized .ae Kernel in IDE
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
