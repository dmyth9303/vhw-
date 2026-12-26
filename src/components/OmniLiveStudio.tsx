import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eraser,
  Film,
  HardDrive,
  Layers,
  Monitor,
  Paintbrush,
  Play,
  Sliders,
  Sparkles,
  Square,
  Upload,
  Zap,
} from 'lucide-react';
import {
  clearOmniCanvasLayer,
  convolizeAndPixelizeFrame,
  ConvolutionKernelId,
  getOmniCanvasState,
  ModalitySourceKind,
  polarityToRgba,
  rasterizeAnyBytesToImageData,
  readStackSelective,
  ShortcutMetrics,
  StackPartKey,
  StackReadResult,
  subscribeOmniCanvas,
  writeOmniCanvas,
} from '../engine/omniCanvasEngine';
import {
  InstantFabricDispatchResponse,
  runInstantEverythingFanoutApi,
  writeOwnDcKey,
} from '../engine/ownProviders';
import { PixelCell } from '../engine/vhwRuntime';

interface OmniLiveStudioProps {
  onEmitProgramCells?: (cells: PixelCell[]) => void;
  onExportBytesToMapper?: (name: string, bytes: Uint8Array) => void;
}

const PROC_W = 240;
const PROC_H = 160;

const ALL_STACK_PARTS: Array<{ key: StackPartKey; label: string }> = [
  { key: 'vstorage', label: 'vStorage EB' },
  { key: 'vram', label: 'vRAM TB' },
  { key: 'compute', label: 'vGPU/QPU/NPU/TPU' },
  { key: 'photonics', label: 'vLPU/vPPU' },
  { key: 'wireless', label: 'Hotspot/wGPU' },
  { key: 'canvas', label: '12-Layer Canvas' },
  { key: 'providers', label: 'DC/Net/Server' },
  { key: 'security', label: 'Pixel Firewall' },
];

export const OmniLiveStudio: React.FC<OmniLiveStudioProps> = ({
  onEmitProgramCells,
  onExportBytesToMapper,
}) => {
  const srcCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const outCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoUrlRef = useRef<string | null>(null);
  const prevHashRef = useRef<number>(0);

  const [sourceKind, setSourceKind] = useState<ModalitySourceKind>('synthetic-reality');
  const [sourceStatus, setSourceStatus] = useState<string>(
    'Ready · Capture FB/YT/IG/TT tab, live camera, or drop APK/OS/video/image/code'
  );
  const [liveStreaming, setLiveStreaming] = useState<'none' | 'screen' | 'camera' | 'video'>('none');

  // Convolution & Pixelizer controls
  const [kernel, setKernel] = useState<ConvolutionKernelId>('ternary-superpos');
  const [customKernel, setCustomKernel] = useState<number[]>([0, -1, 0, -1, 5, -1, 0, -1, 0]);
  const [pixelizeBlock, setPixelizeBlock] = useState<number>(4);
  const [quantizeTernary, setQuantizeTernary] = useState<boolean>(false);
  const [useShortcuts, setUseShortcuts] = useState<boolean>(true);

  // Brush / direct canvas editing
  const [brushPolarity, setBrushPolarity] = useState<number>(2);
  const [brushRadius, setBrushRadius] = useState<number>(4);
  const [isPainting, setIsPainting] = useState<boolean>(false);

  // Write targeting: ALL canvases simultaneously vs Particular layer/region
  const [writeTarget, setWriteTarget] = useState<'all' | 'layer' | 'region'>('all');
  const [targetLayer, setTargetLayer] = useState<number>(0);
  const [regionRect, setRegionRect] = useState({ x: 8, y: 8, w: 32, h: 24 });
  const [editTextBuffer, setEditTextBuffer] = useState<string>(
    'AETHER_OMNI_LIVE::superpos(-2..+2)|broadcast_ready'
  );
  const [loadedFilename, setLoadedFilename] = useState<string>('reality_stream.rgb24');
  const [loadedBytes, setLoadedBytes] = useState<Uint8Array>(() =>
    new TextEncoder().encode('AETHER_OMNI_LIVE::superpos(-2..+2)|broadcast_ready')
  );

  // Telemetry & Stack Reads
  const [shortcutTelemetry, setShortcutTelemetry] = useState<ShortcutMetrics>(() =>
    getOmniCanvasState().lastShortcutMetrics
  );
  const [processMs, setProcessMs] = useState<number>(0);
  const [histSummary, setHistSummary] = useState<string>('-2:0 · -1:0 · 0:0 · +1:0 · +2:0');
  const [latticeSyncInfo, setLatticeSyncInfo] = useState<InstantFabricDispatchResponse | null>(null);
  const [latticeBusy, setLatticeBusy] = useState<boolean>(false);
  const [selectedParts, setSelectedParts] = useState<StackPartKey[]>([
    'vstorage',
    'canvas',
    'providers',
  ]);
  const [lastRead, setLastRead] = useState<StackReadResult>(() =>
    readStackSelective('partial', ['vstorage', 'canvas', 'providers'], true)
  );
  const [omniSummary, setOmniSummary] = useState(() => {
    const st = getOmniCanvasState();
    return {
      layers: st.layerCount,
      reads: st.totalReads,
      writes: st.totalWrites,
      lastAllMs: st.lastAllWriteMs,
      lastPartMs: st.lastPartialWriteMs,
    };
  });

  useEffect(() => {
    return subscribeOmniCanvas(() => {
      const st = getOmniCanvasState();
      setOmniSummary({
        layers: st.layerCount,
        reads: st.totalReads,
        writes: st.totalWrites,
        lastAllMs: st.lastAllWriteMs,
        lastPartMs: st.lastPartialWriteMs,
      });
    });
  }, []);

  const stopActiveStreams = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
      videoRef.current.removeAttribute('src');
    }
    setLiveStreaming('none');
  }, []);

  useEffect(() => {
    return () => stopActiveStreams();
  }, [stopActiveStreams]);

  const paintSyntheticRealityPattern = useCallback(() => {
    const src = srcCanvasRef.current;
    if (!src) return;
    const ctx = src.getContext('2d');
    if (!ctx) return;
    const w = src.width;
    const h = src.height;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#071426');
    grad.addColorStop(0.45, '#0e7490');
    grad.addColorStop(0.8, '#059669');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // High-contrast geometric glyphs for meaningful edge/ternary convolution tests
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('AETHER × VHW', 28, 44);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '11px monospace';
    ctx.fillText('OMNI -2..+2 SUBSTRATE', 28, h - 28);
  }, []);

  const runConvolizeAndPixelize = useCallback(() => {
    const src = srcCanvasRef.current;
    const out = outCanvasRef.current;
    if (!src || !out) return;
    const sCtx = src.getContext('2d', { willReadFrequently: true });
    const oCtx = out.getContext('2d');
    if (!sCtx || !oCtx) return;

    const frame = sCtx.getImageData(0, 0, src.width, src.height);
    const res = convolizeAndPixelizeFrame(frame, {
      kernel,
      customKernel,
      pixelizeBlock,
      quantizeTernary,
      useShortcuts,
      prevFrameHash: prevHashRef.current,
    });
    prevHashRef.current = res.frameHash;
    oCtx.putImageData(res.imageData, 0, 0);
    setProcessMs(res.elapsedMs);
    setShortcutTelemetry(res.shortcutMetrics);
    const h = res.polarityHistogram;
    setHistSummary(`-2:${h['-2']} · -1:${h['-1']} · 0:${h['0']} · +1:${h['1']} · +2:${h['2']}`);
  }, [kernel, customKernel, pixelizeBlock, quantizeTernary, useShortcuts]);

  // Seed initial synthetic frame once
  useEffect(() => {
    paintSyntheticRealityPattern();
    runConvolizeAndPixelize();
  }, [paintSyntheticRealityPattern, runConvolizeAndPixelize]);

  // Live video / screen / camera capture pump
  useEffect(() => {
    if (liveStreaming === 'none') return;
    let rafId = 0;
    let lastTick = 0;

    const tick = (now: number) => {
      const video = videoRef.current;
      const src = srcCanvasRef.current;
      if (video && src && video.readyState >= 2 && now - lastTick >= 48) {
        lastTick = now;
        const sCtx = src.getContext('2d', { willReadFrequently: true });
        if (sCtx) {
          sCtx.drawImage(video, 0, 0, src.width, src.height);
          runConvolizeAndPixelize();
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [liveStreaming, runConvolizeAndPixelize]);

  const startScreenCapture = async () => {
    stopActiveStreams();
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setSourceStatus('Screen capture unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: false,
      });
      streamRef.current = stream;
      setSourceKind('screen-stream');
      setLiveStreaming('screen');
      setSourceStatus(
        'LIVE SCREEN/TAB STREAM (YouTube, Facebook, Instagram, TikTok, or any OS window)'
      );
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          stopActiveStreams();
          setSourceStatus('Screen/tab capture ended.');
        };
      }
    } catch (err: any) {
      setSourceStatus(`Screen capture cancelled or blocked: ${err?.message || 'Permission denied'}`);
    }
  };

  const startCameraCapture = async () => {
    stopActiveStreams();
    if (!navigator.mediaDevices?.getUserMedia) {
      setSourceStatus('Camera API unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      setSourceKind('camera-live');
      setLiveStreaming('camera');
      setSourceStatus('LIVE REALITY CAMERA -> REAL-TIME CONVOLUTION & PIXELIZATION');
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      setSourceStatus(`Camera access denied: ${err?.message || 'Unavailable'}`);
    }
  };

  const handleUploadAnyModality = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const f = files[0];
    stopActiveStreams();
    setLoadedFilename(f.name);

    const lower = f.name.toLowerCase();
    if (f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(lower)) {
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const src = srcCanvasRef.current;
        if (src) {
          const sCtx = src.getContext('2d', { willReadFrequently: true });
          if (sCtx) {
            sCtx.clearRect(0, 0, src.width, src.height);
            sCtx.drawImage(img, 0, 0, src.width, src.height);
            runConvolizeAndPixelize();
          }
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
      const buf = new Uint8Array(await f.arrayBuffer());
      setLoadedBytes(buf);
      setSourceKind('image-file');
      setSourceStatus(`Loaded Image: ${f.name} (${f.size.toLocaleString()} B)`);
      return;
    }

    if (f.type.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/i.test(lower)) {
      const url = URL.createObjectURL(f);
      videoUrlRef.current = url;
      setSourceKind('video-file');
      setLiveStreaming('video');
      setSourceStatus(`Streaming Video: ${f.name} (${f.size.toLocaleString()} B)`);
      if (videoRef.current) {
        videoRef.current.src = url;
        videoRef.current.loop = true;
        await videoRef.current.play().catch(() => {});
      }
      return;
    }

    // APK, OS ISO/IMG, WASM, Source Code, Text, or Raw Binary
    const buf = new Uint8Array(await f.arrayBuffer());
    setLoadedBytes(buf);
    const raster = rasterizeAnyBytesToImageData(buf, f.name, PROC_W, PROC_H);
    const src = srcCanvasRef.current;
    if (src) {
      const sCtx = src.getContext('2d', { willReadFrequently: true });
      if (sCtx) {
        sCtx.putImageData(raster.imageData, 0, 0);
        runConvolizeAndPixelize();
      }
    }
    setSourceKind(raster.modalityKind);
    setSourceStatus(raster.summary);
    if (raster.modalityKind === 'code-text') {
      setEditTextBuffer(new TextDecoder('utf-8', { fatal: false }).decode(buf.subarray(0, 2000)));
    } else {
      const hex = Array.from(buf.subarray(0, 48))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ');
      setEditTextBuffer(`${f.name} [${buf.length}B] HEX: ${hex}`);
    }
  };

  const applyPaintAtEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const src = srcCanvasRef.current;
    const out = outCanvasRef.current;
    if (!src || !out) return;
    const rect = out.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * src.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * src.height);
    const sCtx = src.getContext('2d', { willReadFrequently: true });
    if (!sCtx) return;

    const [r, g, b] = polarityToRgba(brushPolarity);
    sCtx.fillStyle = `rgb(${r},${g},${b})`;
    sCtx.beginPath();
    sCtx.arc(x, y, brushRadius, 0, Math.PI * 2);
    sCtx.fill();
    runConvolizeAndPixelize();
  };

  const handleWriteToCanvasStack = () => {
    const out = outCanvasRef.current;
    if (!out) return;
    const oCtx = out.getContext('2d', { willReadFrequently: true });
    if (!oCtx) return;
    const frame = oCtx.getImageData(0, 0, out.width, out.height);

    const res = writeOmniCanvas({
      target: writeTarget,
      layerIndex: targetLayer,
      x: regionRect.x,
      y: regionRect.y,
      w: regionRect.w,
      h: regionRect.h,
      polarity: brushPolarity,
      imageData: writeTarget === 'region' ? undefined : frame,
      tag: `${sourceKind}_${kernel}`,
      useShortcuts,
    });
    if (onEmitProgramCells && res.exportedCells.length > 0) {
      onEmitProgramCells(res.exportedCells);
    }
    setSourceStatus(
      `Wrote ${res.pixelsWritten.toLocaleString()} px across ${res.layersTouched} layer(s) in ${res.elapsedMs} ms (${res.shortcutMetrics.shortcutRatePct}% shortcutted)`
    );
  };

  const handleStampTextBuffer = () => {
    const bytes = new TextEncoder().encode(editTextBuffer);
    setLoadedBytes(bytes);
    const raster = rasterizeAnyBytesToImageData(bytes, 'live_edit.txt', PROC_W, PROC_H);
    const src = srcCanvasRef.current;
    if (src) {
      const sCtx = src.getContext('2d', { willReadFrequently: true });
      if (sCtx) {
        sCtx.putImageData(raster.imageData, 0, 0);
        runConvolizeAndPixelize();
      }
    }
    const res = writeOmniCanvas({
      target: writeTarget,
      layerIndex: targetLayer,
      x: regionRect.x,
      y: regionRect.y,
      textPayload: editTextBuffer,
      tag: 'text_stamp',
      useShortcuts,
    });
    if (onEmitProgramCells && res.exportedCells.length > 0) {
      onEmitProgramCells(res.exportedCells);
    }
    setSourceStatus(
      `Stamped ${bytes.length} B text/code into ${res.layersTouched} canvas layer(s) in ${res.elapsedMs} ms`
    );
  };

  const handlePushToOwnDc = async () => {
    try {
      const payload = JSON.stringify({
        filename: loadedFilename,
        modality: sourceKind,
        kernel,
        pixelizeBlock,
        sampleText: editTextBuffer.slice(0, 512),
        layersUpdated: omniSummary.layers,
        timestamp: new Date().toISOString(),
      });
      const out = await writeOwnDcKey(`canvas:${loadedFilename}`, payload, useShortcuts);
      setSourceStatus(
        out.shortcutBypassed
          ? `Own DC Shortcut: unchanged shard skipped in ${out.elapsedMs} ms (CRC ${out.crc32Hex})`
          : `Committed ${out.bytesWritten} B to ${out.zonesWritten} Own DC XOR-parity zones in ${out.elapsedMs} ms`
      );
    } catch (err: any) {
      setSourceStatus(`Own DC write failed: ${err?.message || 'Offline'}`);
    }
  };

  const handleInstantLatticeBroadcast = async () => {
    setLatticeBusy(true);
    try {
      const out = outCanvasRef.current;
      if (out) {
        const oCtx = out.getContext('2d', { willReadFrequently: true });
        if (oCtx) {
          const frame = oCtx.getImageData(0, 0, out.width, out.height);
          const canvasRes = writeOmniCanvas({
            target: 'all',
            imageData: frame,
            tag: `instant_lattice_${sourceKind}`,
            useShortcuts,
          });
          if (onEmitProgramCells && canvasRes.exportedCells.length > 0) {
            onEmitProgramCells(canvasRes.exportedCells);
          }
        }
      }
      const res = await runInstantEverythingFanoutApi({
        label: `omni:${loadedFilename}`,
        payload: editTextBuffer || `${loadedFilename}|${sourceKind}|${kernel}`,
      });
      setLatticeSyncInfo(res);
      setSourceStatus(
        `Instant Direct-Lattice synced all 12 layers + ${res.report.connectorsExecuted} connectors in ${res.report.totalElapsedMs} ms (${res.report.protocolBenchmark.speedupVsMcpRpc}× vs MCP) · Mounted ${res.mountedUrl}`
      );
    } catch (err: any) {
      setSourceStatus(`Instant Direct-Lattice sync error: ${err?.message || 'Backend unavailable'}`);
    } finally {
      setLatticeBusy(false);
    }
  };

  const handleReadStack = (mode: 'all' | 'partial') => {
    const res = readStackSelective(mode, selectedParts, useShortcuts);
    setLastRead(res);
  };

  const togglePart = (k: StackPartKey) => {
    setSelectedParts((prev) =>
      prev.includes(k) ? (prev.length > 1 ? prev.filter((x) => x !== k) : prev) : [...prev, k]
    );
  };

  return (
    <div className="space-y-4">
      <video ref={videoRef} muted playsInline className="hidden" />

      {/* Top Action & Capture Bar */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>Universal Live Scanner · Convolizer · Editor · Pixelizer</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 font-mono truncate max-w-[760px]">
              {sourceStatus}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={startScreenCapture}
              className={`px-3 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                liveStreaming === 'screen'
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                  : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Capture Screen / FB · YT · IG · TT</span>
            </button>

            <button
              type="button"
              onClick={startCameraCapture}
              className={`px-3 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                liveStreaming === 'camera'
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                  : 'bg-[#161E2E] border-[#1E2738] text-slate-200 hover:border-cyan-500/40'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Live Camera</span>
            </button>

            <label className="px-3 py-1.5 rounded-lg border border-[#1E2738] bg-[#161E2E] hover:border-cyan-500/40 text-slate-200 font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>Scan APK / OS / Video / Image / Code</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => void handleUploadAnyModality(e.target.files)}
              />
            </label>

            {liveStreaming !== 'none' && (
              <button
                type="button"
                onClick={stopActiveStreams}
                className="px-2.5 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200 font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Square className="w-3 h-3" />
                <span>Stop Feed</span>
              </button>
            )}
          </div>
        </div>

        {/* Dual Viewport: Source Buffer & Live Convolized/Pixelized Editable Canvas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 7 cols: Dual Visual Canvas + Direct Paint Toolbar */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>Source Frame ({sourceKind})</span>
                  <span>{PROC_W}×{PROC_H}</span>
                </div>
                <canvas
                  ref={srcCanvasRef}
                  width={PROC_W}
                  height={PROC_H}
                  className="w-full aspect-[3/2] rounded border border-[#1E2738] bg-[#05070B] [image-rendering:pixelated]"
                />
              </div>

              <div className="bg-[#070A10] border border-cyan-500/35 rounded-lg p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-cyan-300">
                  <span>Convolized + Pixelized (Click/Drag Edit)</span>
                  <span className="tabular-nums">{processMs.toFixed(2)} ms</span>
                </div>
                <canvas
                  ref={outCanvasRef}
                  width={PROC_W}
                  height={PROC_H}
                  onMouseDown={(e) => {
                    setIsPainting(true);
                    applyPaintAtEvent(e);
                  }}
                  onMouseMove={(e) => {
                    if (isPainting) applyPaintAtEvent(e);
                  }}
                  onMouseUp={() => setIsPainting(false)}
                  onMouseLeave={() => setIsPainting(false)}
                  className="w-full aspect-[3/2] rounded border border-[#1E2738] bg-[#05070B] cursor-crosshair [image-rendering:pixelated]"
                />
              </div>
            </div>

            {/* Direct Canvas Brush & Buffer Tools */}
            <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-slate-400 flex items-center gap-1 mr-1">
                  <Paintbrush className="w-3.5 h-3.5 text-cyan-400" />
                  Edit Polarity:
                </span>
                {[-2, -1, 0, 1, 2].map((pol) => (
                  <button
                    key={pol}
                    type="button"
                    onClick={() => setBrushPolarity(pol)}
                    className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                      brushPolarity === pol
                        ? 'bg-cyan-500/20 border-cyan-400 text-white'
                        : 'bg-[#10151F] border-[#1E2738] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {pol > 0 ? `+${pol}` : pol}
                  </button>
                ))}
                <select
                  value={brushRadius}
                  onChange={(e) => setBrushRadius(Number(e.target.value))}
                  aria-label="Brush radius"
                  className="bg-[#10151F] border border-[#1E2738] rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-200"
                >
                  <option value={2}>2px</option>
                  <option value={4}>4px</option>
                  <option value={8}>8px</option>
                  <option value={14}>14px</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    stopActiveStreams();
                    paintSyntheticRealityPattern();
                    runConvolizeAndPixelize();
                    setSourceKind('synthetic-reality');
                    setSourceStatus('Reset synthetic test reality frame.');
                  }}
                  className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Play className="w-3 h-3 text-cyan-400" />
                  Pattern
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearOmniCanvasLayer(writeTarget === 'all' ? undefined : targetLayer);
                    setSourceStatus(
                      writeTarget === 'all'
                        ? 'Cleared all 12 transparent canvas layers'
                        : `Cleared Layer ${targetLayer}`
                    );
                  }}
                  className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-[11px] text-slate-300 hover:text-rose-300 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Eraser className="w-3 h-3" />
                  Clear Layer(s)
                </button>
              </div>
            </div>

            {/* Live Text / Code / Hex Pixel Stamp Editor */}
            <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-medium">
                  Live Code / Text / Hex Payload Editor ({loadedBytes.length.toLocaleString()} B)
                </span>
                <span className="font-mono text-slate-500 tabular-nums truncate max-w-[320px]">
                  {histSummary}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editTextBuffer}
                  onChange={(e) => setEditTextBuffer(e.target.value)}
                  className="flex-1 bg-[#10151F] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                />
                <button
                  type="button"
                  onClick={handleStampTextBuffer}
                  className="px-3 py-1.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap shrink-0"
                >
                  Pixelize &amp; Stamp Text
                </button>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Convolizer, Pixelizer, Shortcut Bypass & Write Routing */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-3 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
                <span className="font-semibold text-[#E6EDF7] flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  Convolution &amp; Pixelizer Pipeline
                </span>
                <label className="flex items-center gap-1.5 text-[11px] text-emerald-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useShortcuts}
                    onChange={(e) => setUseShortcuts(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  <span>Smart Shortcuts</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Convolution Kernel
                  </label>
                  <select
                    value={kernel}
                    onChange={(e) => setKernel(e.target.value as ConvolutionKernelId)}
                    className="w-full bg-[#10151F] border border-[#1E2738] rounded px-2 py-1.5 text-xs text-slate-100"
                  >
                    <option value="ternary-superpos">Ternary -2..+2 BitMatrix</option>
                    <option value="sobel-edge">Sobel Edge Matrix</option>
                    <option value="sharpen">Crisp Sharpen</option>
                    <option value="box-blur">3×3 Box Smooth</option>
                    <option value="emboss">Relief Emboss</option>
                    <option value="identity">Identity (Shortcut Bypass)</option>
                    <option value="custom">Custom 3×3 Matrix</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Pixelizer Block Size
                  </label>
                  <select
                    value={pixelizeBlock}
                    onChange={(e) => setPixelizeBlock(Number(e.target.value))}
                    className="w-full bg-[#10151F] border border-[#1E2738] rounded px-2 py-1.5 text-xs text-slate-100"
                  >
                    <option value={1}>1×1 (Lossless RGB24)</option>
                    <option value={4}>4×4 Super-Pixels</option>
                    <option value={8}>8×8 Mosaic Matrix</option>
                    <option value={16}>16×16 Coarse Grid</option>
                  </select>
                </div>
              </div>

              {kernel === 'custom' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {customKernel.map((val, idx) => (
                    <input
                      key={idx}
                      type="number"
                      value={val}
                      onChange={(e) => {
                        const next = [...customKernel];
                        next[idx] = Number(e.target.value) || 0;
                        setCustomKernel(next);
                      }}
                      className="bg-[#10151F] border border-[#1E2738] rounded px-2 py-1 font-mono text-xs text-center text-slate-200 tabular-nums"
                    />
                  ))}
                </div>
              )}

              <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                <span>Quantize Output to Strict -2..+2 Palette</span>
                <input
                  type="checkbox"
                  checked={quantizeTernary}
                  onChange={(e) => setQuantizeTernary(e.target.checked)}
                  className="accent-cyan-400"
                />
              </label>

              {/* Shortcut Bypass Telemetry Readout */}
              <div className="bg-[#10151F] border border-[#1E2738] rounded p-2 font-mono text-[11px] space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-400">Hardware Hops Collapsed</span>
                  <span className={useShortcuts ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
                    {useShortcuts ? '7 hops -> 1 zero-copy pass' : '7 legacy stages active'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Tile Shortcut Rate</span>
                  <span className="text-emerald-300 font-semibold">
                    {shortcutTelemetry.shortcutRatePct}% ({shortcutTelemetry.skippedUnitsOrTiles}/
                    {shortcutTelemetry.totalUnitsOrTiles})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Work Saved</span>
                  <span className="text-cyan-300">
                    -{shortcutTelemetry.savedMs} ms · {shortcutTelemetry.savedOps.toLocaleString()} ops skipped
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {shortcutTelemetry.reasons[0] || 'Ready'}
                </div>
              </div>
            </div>

            {/* Instant Write Mode: All Canvases Simultaneously vs Particular Layer */}
            <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#E6EDF7] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  Instant Canvas Write Target
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {omniSummary.writes} writes · {omniSummary.lastAllMs}ms all
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1 bg-[#10151F] p-1 rounded border border-[#1E2738]">
                {(
                  [
                    ['all', 'All Canvases'],
                    ['layer', 'One Layer'],
                    ['region', 'XY Region'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setWriteTarget(id)}
                    className={`py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                      writeTarget === id
                        ? 'bg-[#161E2E] text-cyan-300 border border-cyan-500/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {writeTarget !== 'all' && (
                <div className="grid grid-cols-5 gap-1.5 text-[11px] font-mono">
                  <div>
                    <span className="text-slate-500 block">Layer</span>
                    <input
                      type="number"
                      min={0}
                      max={11}
                      value={targetLayer}
                      onChange={(e) => setTargetLayer(Math.max(0, Math.min(11, Number(e.target.value))))}
                      className="w-full bg-[#10151F] border border-[#1E2738] rounded px-1.5 py-1 text-slate-200"
                    />
                  </div>
                  {writeTarget === 'region' && (
                    <>
                      <div>
                        <span className="text-slate-500 block">X</span>
                        <input
                          type="number"
                          value={regionRect.x}
                          onChange={(e) => setRegionRect({ ...regionRect, x: Number(e.target.value) })}
                          className="w-full bg-[#10151F] border border-[#1E2738] rounded px-1.5 py-1 text-slate-200"
                        />
                      </div>
                      <div>
                        <span className="text-slate-500 block">Y</span>
                        <input
                          type="number"
                          value={regionRect.y}
                          onChange={(e) => setRegionRect({ ...regionRect, y: Number(e.target.value) })}
                          className="w-full bg-[#10151F] border border-[#1E2738] rounded px-1.5 py-1 text-slate-200"
                        />
                      </div>
                      <div>
                        <span className="text-slate-500 block">W</span>
                        <input
                          type="number"
                          value={regionRect.w}
                          onChange={(e) => setRegionRect({ ...regionRect, w: Number(e.target.value) })}
                          className="w-full bg-[#10151F] border border-[#1E2738] rounded px-1.5 py-1 text-slate-200"
                        />
                      </div>
                      <div>
                        <span className="text-slate-500 block">H</span>
                        <input
                          type="number"
                          value={regionRect.h}
                          onChange={(e) => setRegionRect({ ...regionRect, h: Number(e.target.value) })}
                          className="w-full bg-[#10151F] border border-[#1E2738] rounded px-1.5 py-1 text-slate-200"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleWriteToCanvasStack}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    {writeTarget === 'all'
                      ? 'Write Instantly to All 12 Canvases'
                      : writeTarget === 'layer'
                      ? `Write to Layer ${targetLayer}`
                      : `Patch Layer ${targetLayer} Region`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handlePushToOwnDc()}
                  className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] hover:bg-[#1E2738] border border-[#1E2738] text-cyan-300 font-medium inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>Save to Own DC</span>
                </button>

                <button
                  type="button"
                  disabled={latticeBusy}
                  onClick={() => void handleInstantLatticeBroadcast()}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 font-medium inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{latticeBusy ? 'Syncing Lattice...' : 'Sync All 12 + Direct-Lattice'}</span>
                </button>

                {onExportBytesToMapper && (
                  <button
                    type="button"
                    onClick={() => onExportBytesToMapper(loadedFilename, loadedBytes)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] hover:bg-[#1E2738] border border-[#1E2738] text-slate-200 font-medium inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Film className="w-3.5 h-3.5 text-purple-300" />
                    <span>Open in File Mapper</span>
                  </button>
                )}
              </div>

              {latticeSyncInfo && (
                <div className="bg-[#10151F] border border-[#1E2738] rounded p-2 font-mono text-[10px] text-emerald-300 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                  <span>
                    VHWC {latticeSyncInfo.report.frameMagicHex} · {latticeSyncInfo.report.connectorsExecuted} connectors ({latticeSyncInfo.report.totalElapsedMs} ms)
                  </span>
                  <span className="text-cyan-300 truncate">
                    {latticeSyncInfo.mountedUrl || latticeSyncInfo.report.swarmConsensus}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* All-Stack Parallel Read vs Partial Selective Read */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#E6EDF7]">
              Stack Read Controller (All-Stack Parallel Read vs Partial Selective Read)
            </h3>
            <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
              Last Read: {lastRead.mode.toUpperCase()} · {lastRead.elapsedUs.toFixed(1)} µs ·{' '}
              {lastRead.bytesInspected.toLocaleString()} B inspected ·{' '}
              {lastRead.shortcutMetrics.skippedUnitsOrTiles} plane(s) bypassed
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleReadStack('all')}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-xs font-medium text-cyan-200 whitespace-nowrap shrink-0"
            >
              Read Entire Stack at Once
            </button>
            <button
              type="button"
              onClick={() => handleReadStack('partial')}
              className="px-3 py-1.5 rounded-lg bg-[#161E2E] hover:bg-[#1E2738] border border-[#1E2738] text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0"
            >
              Read Selected Parts Only
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_STACK_PARTS.map((p) => {
            const active = selectedParts.includes(p.key);
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => togglePart(p.key)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono border transition-colors ${
                  active
                    ? 'bg-[#161E2E] border-cyan-500/50 text-cyan-200'
                    : 'bg-[#070A10] border-[#1E2738] text-slate-500 hover:text-slate-300'
                }`}
              >
                {active ? '✓ ' : ''}
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
          <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-3 space-y-1.5 font-mono">
            <div className="text-[11px] text-slate-400 font-sans font-medium">
              Canvas Layers Read ({lastRead.canvasSummary.activeLayers.length} / {lastRead.canvasSummary.layerCount})
            </div>
            {lastRead.canvasSummary.activeLayers.length === 0 ? (
              <div className="text-slate-500 text-[11px]">
                Canvas plane bypassed in partial read (0 ms spent raster-scanning layers).
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-28 overflow-y-auto">
                {lastRead.canvasSummary.activeLayers.map((l) => (
                  <div
                    key={l.layer}
                    className="bg-[#10151F] border border-[#1E2738] rounded px-2 py-1 text-[10px] tabular-nums"
                  >
                    <div className="text-cyan-300">{l.label}</div>
                    <div className="text-slate-400">
                      {l.hashHex} · w:{l.writeCount}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-3">
            <div className="text-[11px] text-slate-400 font-medium mb-1">
              Selective Stack Snapshot Output
            </div>
            <pre className="font-mono text-[10px] text-slate-300 max-h-28 overflow-auto whitespace-pre-wrap">
              {JSON.stringify(
                {
                  mode: lastRead.mode,
                  requested: lastRead.requestedParts,
                  bypassed: lastRead.skippedParts,
                  shortcut: lastRead.shortcutMetrics.reasons,
                  units: lastRead.stackSnapshot,
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
