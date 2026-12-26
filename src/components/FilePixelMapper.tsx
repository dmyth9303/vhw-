import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  FilePlus,
  Download,
  CheckCircle2,
  Search,
  Image as ImageIcon,
  Box,
  Film,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Cpu,
  HardDrive,
  Database,
  Trash2,
  X,
  Terminal,
  Upload,
  Eye,
  Zap,
  BookmarkPlus,
  FileCode2,
} from 'lucide-react';
import {
  ASSET_ROLE_META,
  AssetRole,
  buildSemanticOverlayRgba,
  buildVideoPixelSpriteSheet,
  decodePixelsToFilesAsync,
  decodePlyBytesToFiles,
  decodeSpriteSheetRgbaToFiles,
  decodeVpxBytesToFiles,
  encodeArchiveToVideoPixelReel,
  encodeArchiveToVoxelCube,
  encodeFilesToPixelArchiveV2,
  exportVideoPixelReelToVpxBytes,
  exportVoxelCubeToPlyBytes,
  generateAetherMountScript,
  generateLlmDatasetApkBundle,
  hitTestPixelArchive,
  MappedFileEntry,
  PixelArchive,
  PixelPackingLayout,
  queryPixelArchive,
  readFileSliceFromPixels,
  VideoPixelReel,
  VoxelCubeArchive,
} from '../engine/pixelMapper';
import {
  deletePixelArchiveFromVault,
  listSavedPixelArchives,
  SavedPixelVaultItem,
  savePixelArchiveToVault,
} from '../engine/pixelVaultStore';
import {
  inspectUniversalBuffer,
  ParsedUniversalPackage,
} from '../engine/universalPackageRuntime';
import { generateAllModalityBundle } from '../engine/loadTestRunner';
import { VoxelCubeCanvas } from './VoxelCubeCanvas';
import {
  convolizeAndPixelizeFrame,
  ConvolutionKernelId,
  rasterizeAnyBytesToImageData,
  writeOmniCanvas,
} from '../engine/omniCanvasEngine';
import {
  runInstantEverythingFanoutApi,
  writeOwnDcKey,
} from '../engine/ownProviders';

export type CarrierTab = 'image-2d' | 'voxel-3d' | 'videopixel';

interface SourceItem {
  path: string;
  bytes: Uint8Array;
  mime?: string;
}

export interface ExternalMapperBundleRequest {
  id: number;
  name: string;
  layout?: PixelPackingLayout;
  files: Array<{ path: string; bytes: Uint8Array; mime?: string }>;
}

interface FilePixelMapperProps {
  onOpenAetherInIde?: (code: string) => void;
  externalBundleRequest?: ExternalMapperBundleRequest | null;
}

interface HoverPixelInfo {
  x: number;
  y: number;
  kind: 'header' | 'parity' | 'padding' | 'compressed' | 'file';
  path?: string;
  role?: AssetRole;
  streamByte?: number;
  rgb: [number, number, number];
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatHexDump(bytes: Uint8Array, baseOffset = 0): string {
  const lines: string[] = [];
  for (let i = 0; i < bytes.length; i += 16) {
    const addr = (baseOffset + i).toString(16).padStart(6, '0');
    const hexParts: string[] = [];
    let ascii = '';
    for (let j = 0; j < 16; j++) {
      if (i + j < bytes.length) {
        const b = bytes[i + j];
        hexParts.push(b.toString(16).padStart(2, '0'));
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
      } else {
        hexParts.push('  ');
        ascii += ' ';
      }
    }
    lines.push(`${addr}  ${hexParts.slice(0, 8).join(' ')}  ${hexParts.slice(8).join(' ')}  |${ascii}|`);
  }
  return lines.join('\n');
}

function triggerDownload(bytes: Uint8Array, filename: string, mime: string): void {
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

function rgbaToPngBlobUrl(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): string {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d');
  if (!ctx) return '';
  const safe = new Uint8ClampedArray(rgba.length);
  safe.set(rgba);
  ctx.putImageData(new ImageData(safe, width, height), 0, 0);
  return off.toDataURL('image/png');
}

function parseDatasetRows(
  path: string,
  bytes: Uint8Array
): { headers: string[]; rows: string[][]; kind: 'jsonl' | 'csv' } | null {
  const lower = path.toLowerCase();
  if (!lower.endsWith('.jsonl') && !lower.endsWith('.ndjson') && !lower.endsWith('.csv')) {
    return null;
  }
  const text = new TextDecoder('utf-8', { fatal: false }).decode(
    bytes.subarray(0, Math.min(bytes.length, 32768))
  );
  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 32);
  if (rawLines.length === 0) return null;

  if (lower.endsWith('.jsonl') || lower.endsWith('.ndjson')) {
    const objs: Record<string, unknown>[] = [];
    const keySet = new Set<string>();
    for (const ln of rawLines) {
      try {
        const parsed = JSON.parse(ln);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const rec = parsed as Record<string, unknown>;
          objs.push(rec);
          for (const k of Object.keys(rec)) keySet.add(k);
        }
      } catch {
        // skip partial trailing line
      }
    }
    if (objs.length === 0) return null;
    const headers = Array.from(keySet).slice(0, 8);
    const rows = objs.map((o) =>
      headers.map((h) => {
        const v = o[h];
        if (v === undefined || v === null) return '';
        if (typeof v === 'string') return v;
        return JSON.stringify(v);
      })
    );
    return { headers, rows, kind: 'jsonl' };
  }

  // CSV simple split (handles quoted commas)
  const splitCsv = (line: string): string[] => {
    const cells: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };
  const headers = splitCsv(rawLines[0]).slice(0, 10);
  if (headers.length === 0) return null;
  const rows = rawLines.slice(1).map((ln) => {
    const c = splitCsv(ln);
    return headers.map((_, idx) => c[idx] ?? '');
  });
  return { headers, rows, kind: 'csv' };
}

function isProbablyUtf8Text(entry: MappedFileEntry): boolean {
  const lower = entry.path.toLowerCase();
  if (
    lower.endsWith('.gguf') ||
    lower.endsWith('.onnx') ||
    lower.endsWith('.safetensors') ||
    lower.endsWith('.apk') ||
    lower.endsWith('.aab') ||
    lower.endsWith('.zip') ||
    lower.endsWith('.wasm') ||
    lower.endsWith('.bin') ||
    lower.endsWith('.iso') ||
    lower.endsWith('.elf') ||
    lower.endsWith('.parquet')
  ) {
    return false;
  }
  if (
    entry.mime.startsWith('text/') ||
    entry.mime.includes('json') ||
    entry.mime.includes('xml') ||
    entry.mime.includes('javascript') ||
    entry.assetRole === 'code' ||
    lower.endsWith('.ae') ||
    lower.endsWith('.md') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.jsonl')
  ) {
    return true;
  }
  const sample = entry.bytes.subarray(0, Math.min(entry.bytes.length, 256));
  let nonPrintable = 0;
  for (let i = 0; i < sample.length; i++) {
    const b = sample[i];
    if (b === 0 || (b < 9 || (b > 13 && b < 32))) nonPrintable++;
  }
  return sample.length > 0 && nonPrintable / sample.length < 0.08;
}

export const FilePixelMapper: React.FC<FilePixelMapperProps> = ({
  onOpenAetherInIde,
  externalBundleRequest,
}) => {
  const lastExtIdRef = useRef<number | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const encodeGenRef = useRef(0);

  const [sourceItems, setSourceItems] = useState<SourceItem[]>(() =>
    generateLlmDatasetApkBundle()
  );
  const [layout, setLayout] = useState<PixelPackingLayout>('ecc-parity');
  const [dedup, setDedup] = useState(true);
  const [compress, setCompress] = useState(false);
  const [appendMode, setAppendMode] = useState(false);
  const [activeCarrier, setActiveCarrier] = useState<CarrierTab>('image-2d');
  const [showSemanticOverlay, setShowSemanticOverlay] = useState(false);

  const [archive, setArchive] = useState<PixelArchive | null>(null);
  const [isEncoding, setIsEncoding] = useState(false);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<AssetRole | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoverInfo, setHoverInfo] = useState<HoverPixelInfo | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Verification / status banner
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<'ok' | 'err' | 'info' | null>(null);
  const [vaultImporting, setVaultImporting] = useState(false);
  const [webConnectorUrl, setWebConnectorUrl] = useState('');
  const [connectorBusy, setConnectorBusy] = useState(false);

  // VideoPixel Reel playback controls
  const [videoSize, setVideoSize] = useState<number>(32);
  const [videoFps, setVideoFps] = useState<number>(12);
  const [videoPlaying, setVideoPlaying] = useState<boolean>(true);
  const [activeFrameIdx, setActiveFrameIdx] = useState<number>(0);

  // Instant-use Inspector states
  const [previewMode, setPreviewMode] = useState<'auto' | 'hex' | 'edit'>('auto');
  const [editDraftText, setEditDraftText] = useState<string>('');
  const [assetConvKernel, setAssetConvKernel] = useState<ConvolutionKernelId>('sobel-edge');
  const [assetPixelBlock, setAssetPixelBlock] = useState<number>(4);
  const [assetMatrixStats, setAssetMatrixStats] = useState<string | null>(null);
  const assetConvCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sliceOffset, setSliceOffset] = useState<number>(0);
  const [sliceResult, setSliceResult] = useState<{
    elapsedUs: number;
    mode: string;
    offset: number;
    bytes: Uint8Array;
  } | null>(null);
  const [wasmOutput, setWasmOutput] = useState<string | null>(null);
  const [pkgReport, setPkgReport] = useState<ParsedUniversalPackage | null>(null);

  // Local IndexedDB Instant Pixel Vault
  const [vaultName, setVaultName] = useState('llm-dataset-apk-frame');
  const [savedVault, setSavedVault] = useState<SavedPixelVaultItem[]>([]);

  const refreshSavedVault = useCallback(async () => {
    const list = await listSavedPixelArchives();
    setSavedVault(list);
  }, []);

  useEffect(() => {
    refreshSavedVault();
  }, [refreshSavedVault]);

  useEffect(() => {
    if (!externalBundleRequest || externalBundleRequest.id === lastExtIdRef.current) return;
    lastExtIdRef.current = externalBundleRequest.id;
    if (externalBundleRequest.layout) setLayout(externalBundleRequest.layout);
    setCompress(false);
    setVaultName(externalBundleRequest.name);
    setSourceItems(externalBundleRequest.files);
    setStatusKind('ok');
    setStatusMsg(
      `Loaded "${externalBundleRequest.name}" (${externalBundleRequest.files.length} files) directly into lossless RGB Pixel Archive Frame.`
    );
  }, [externalBundleRequest]);

  // Encode active sourceItems whenever files or packing options change
  useEffect(() => {
    const gen = ++encodeGenRef.current;
    if (sourceItems.length === 0) {
      setArchive(null);
      setSelectedPath(null);
      return;
    }
    setIsEncoding(true);
    encodeFilesToPixelArchiveV2(sourceItems, {
      layout,
      dedup,
      compress,
      eccGroupSize: 4,
    })
      .then((built) => {
        if (gen !== encodeGenRef.current) return;
        setArchive(built);
        setSelectedPath((prev) =>
          prev && built.files.some((f) => f.path === prev)
            ? prev
            : built.files[0]?.path || null
        );
        setIsEncoding(false);
      })
      .catch((err) => {
        if (gen !== encodeGenRef.current) return;
        setIsEncoding(false);
        setStatusKind('err');
        setStatusMsg(`Encode failed: ${err instanceof Error ? err.message : String(err)}`);
      });
  }, [sourceItems, layout, dedup, compress]);

  const selectedFile = useMemo(
    () => archive?.files.find((f) => f.path === selectedPath) || archive?.files[0] || null,
    [archive, selectedPath]
  );

  // Clear per-file transient results when switching file
  useEffect(() => {
    setSliceOffset(0);
    setSliceResult(null);
    setWasmOutput(null);
    setPkgReport(null);
    setAssetMatrixStats(null);
    if (selectedFile) {
      if (isProbablyUtf8Text(selectedFile)) {
        setEditDraftText(new TextDecoder('utf-8', { fatal: false }).decode(selectedFile.bytes));
      } else {
        setEditDraftText(
          Array.from(selectedFile.bytes.subarray(0, 256))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join(' ')
        );
      }
    }
  }, [selectedFile?.path, layout, compress]);

  // Derived 3D Voxel Cube (only computed when 3D tab active)
  const voxelCube: VoxelCubeArchive | null = useMemo(() => {
    if (!archive || activeCarrier !== 'voxel-3d') return null;
    return encodeArchiveToVoxelCube(archive);
  }, [archive, activeCarrier]);

  // Derived VideoPixel Reel (only computed when VideoPixel tab active)
  const videoReel: VideoPixelReel | null = useMemo(() => {
    if (!archive || activeCarrier !== 'videopixel') return null;
    return encodeArchiveToVideoPixelReel(archive, videoSize, videoSize, videoFps);
  }, [archive, activeCarrier, videoSize, videoFps]);

  useEffect(() => {
    if (videoReel && activeFrameIdx >= videoReel.totalFrames) {
      setActiveFrameIdx(0);
    }
  }, [videoReel, activeFrameIdx]);

  // Draw 2D Lossless RGB Image Canvas
  useEffect(() => {
    if (activeCarrier !== 'image-2d' || !archive || !canvas2dRef.current) return;
    const canvas = canvas2dRef.current;
    canvas.width = archive.width;
    canvas.height = archive.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pixels = showSemanticOverlay
      ? buildSemanticOverlayRgba(archive, selectedFile?.path)
      : archive.rgba;
    const safe = new Uint8ClampedArray(pixels.length);
    safe.set(pixels);
    ctx.putImageData(new ImageData(safe, archive.width, archive.height), 0, 0);
  }, [activeCarrier, archive, showSemanticOverlay, selectedFile?.path]);

  // Animate VideoPixel Reel timer
  useEffect(() => {
    if (activeCarrier !== 'videopixel' || !videoPlaying || !videoReel || videoReel.totalFrames <= 1) {
      return;
    }
    const intervalMs = Math.max(30, Math.round(1000 / Math.max(1, videoFps)));
    const id = window.setInterval(() => {
      setActiveFrameIdx((prev) => (prev + 1) % videoReel.totalFrames);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [activeCarrier, videoPlaying, videoReel, videoFps]);

  // Render active VideoPixel frame
  useEffect(() => {
    if (activeCarrier !== 'videopixel' || !videoReel || !videoCanvasRef.current) return;
    const fr = videoReel.frames[activeFrameIdx] || videoReel.frames[0];
    if (!fr) return;
    const canvas = videoCanvasRef.current;
    canvas.width = fr.width;
    canvas.height = fr.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const safe = new Uint8ClampedArray(fr.rgba.length);
    safe.set(fr.rgba);
    ctx.putImageData(new ImageData(safe, fr.width, fr.height), 0, 0);
  }, [activeCarrier, videoReel, activeFrameIdx]);

  const applyIncomingItems = (incoming: SourceItem[], label?: string) => {
    if (incoming.length === 0) return;
    setSourceItems((prev) => {
      if (!appendMode) return incoming;
      const map = new Map<string, SourceItem>();
      for (const item of prev) map.set(item.path, item);
      for (const item of incoming) map.set(item.path, item);
      return Array.from(map.values());
    });
    if (label) {
      setStatusKind('info');
      setStatusMsg(label);
    } else {
      setStatusMsg(null);
      setStatusKind(null);
    }
  };

  const handleDecodeCarrierFile = async (file: File): Promise<boolean> => {
    const lower = file.name.toLowerCase();
    const buf = new Uint8Array(await file.arrayBuffer());

    if (lower.endsWith('.ply')) {
      const res = decodePlyBytesToFiles(buf);
      if (!res.ok) {
        setStatusKind('err');
        setStatusMsg(`3D .PLY decode error: ${res.error}`);
        return true;
      }
      setSourceItems(res.files.map((f) => ({ path: f.path, bytes: f.bytes, mime: f.mime })));
      setActiveCarrier('voxel-3d');
      setStatusKind('ok');
      setStatusMsg(
        `Decoded 3D Voxel .PLY archive in ${res.decodeMs.toFixed(2)} ms · ${res.files.length} files restored byte-exact.`
      );
      return true;
    }

    if (lower.endsWith('.vpx')) {
      const res = decodeVpxBytesToFiles(buf);
      if (!res.ok) {
        setStatusKind('err');
        setStatusMsg(`VideoPixel .VPX decode error: ${res.error}`);
        return true;
      }
      setSourceItems(res.files.map((f) => ({ path: f.path, bytes: f.bytes, mime: f.mime })));
      setActiveCarrier('videopixel');
      setStatusKind('ok');
      setStatusMsg(
        `Decoded VideoPixel .VPX reel (${res.verifiedFrames ?? 0} verified frames) in ${res.decodeMs.toFixed(2)} ms · ${res.files.length} files restored byte-exact.`
      );
      return true;
    }

    if (lower.endsWith('.png')) {
      const bitmap = await createImageBitmap(file);
      const off = document.createElement('canvas');
      off.width = bitmap.width;
      off.height = bitmap.height;
      const ctx = off.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(bitmap, 0, 0);
      const rgba = ctx.getImageData(0, 0, off.width, off.height).data;

      // Try standard VHW1 / VHW2 2D frame first
      const res2d = await decodePixelsToFilesAsync(rgba);
      if (res2d.ok) {
        if (res2d.layout) setLayout(res2d.layout);
        if (typeof res2d.compressed === 'boolean') setCompress(res2d.compressed);
        setSourceItems(res2d.files.map((f) => ({ path: f.path, bytes: f.bytes, mime: f.mime })));
        setActiveCarrier('image-2d');
        const healText =
          res2d.repairedRows && res2d.repairedRows > 0
            ? ` (ECC auto-healed ${res2d.repairedRows} row / ${res2d.repairedPixels} px)`
            : '';
        setStatusKind('ok');
        setStatusMsg(
          `Decoded ${res2d.format || 'VHW'} 2D PNG (${off.width}×${off.height}) in ${res2d.decodeMs.toFixed(2)} ms · ${res2d.files.length} files restored byte-exact${healText}.`
        );
        return true;
      }

      // Fallback: check VideoPixel VPF1 Contact-Sheet Sprite PNG
      const resSprite = decodeSpriteSheetRgbaToFiles(rgba, off.width, off.height);
      if (resSprite.ok) {
        setSourceItems(resSprite.files.map((f) => ({ path: f.path, bytes: f.bytes, mime: f.mime })));
        setActiveCarrier('videopixel');
        setStatusKind('ok');
        setStatusMsg(
          `Decoded VideoPixel Sprite Sheet PNG (${resSprite.verifiedFrames ?? 0} VPF1 tiles) in ${resSprite.decodeMs.toFixed(2)} ms · ${resSprite.files.length} files restored byte-exact.`
        );
        return true;
      }

      return false;
    }

    return false;
  };

  const handleFilesSelected = async (
    fileList: FileList | null,
    autoDecodeSingleArchive = false
  ) => {
    if (!fileList || fileList.length === 0) return;
    if (autoDecodeSingleArchive && fileList.length === 1) {
      const f = fileList[0];
      const lower = f.name.toLowerCase();
      if (lower.endsWith('.ply') || lower.endsWith('.vpx') || lower.endsWith('.png')) {
        const decoded = await handleDecodeCarrierFile(f);
        if (decoded) return;
      }
    }

    const loaded: SourceItem[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const buf = await f.arrayBuffer();
      const relPath =
        (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      loaded.push({
        path: relPath,
        bytes: new Uint8Array(buf),
        mime: f.type || 'application/octet-stream',
      });
    }
    applyIncomingItems(
      loaded,
      `${appendMode ? 'Appended' : 'Mapped'} ${loaded.length} file${loaded.length === 1 ? '' : 's'} into lossless RGB pixel archive.`
    );
  };

  const handleImportArchiveInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const handled = await handleDecodeCarrierFile(file);
    if (!handled) {
      setStatusKind('err');
      setStatusMsg(
        `Could not find a VHW1/VHW2, V3D1 (.ply), or VPF1/VPX1 (.vpx / Sprite PNG) header in ${file.name}.`
      );
    }
  };

  const handleImportServerLlmVault = async () => {
    setVaultImporting(true);
    try {
      const res = await fetch('/api/llm/vault/list');
      const data = await res.json();
      if (!data?.ok || !Array.isArray(data.entries) || data.entries.length === 0) {
        setStatusKind('err');
        setStatusMsg('No cached LLM vault manifests were found on the server.');
        return;
      }
      const encoder = new TextEncoder();
      const items: SourceItem[] = data.entries.map((entry: Record<string, unknown>, idx: number) => {
        const slug = String(entry.slug || entry.repoId || `model_${idx}`).replace(/[^a-zA-Z0-9._-]+/g, '_');
        const jsonText = JSON.stringify(entry, null, 2);
        return {
          path: `llm-vault/${slug}.json`,
          bytes: encoder.encode(jsonText),
          mime: 'application/json',
        };
      });
      setSourceItems((prev) => {
        const map = new Map<string, SourceItem>();
        for (const p of prev) map.set(p.path, p);
        for (const it of items) map.set(it.path, it);
        return Array.from(map.values());
      });
      setStatusKind('ok');
      setStatusMsg(
        `Mapped ${items.length} local LLM vault model manifests into lossless RGB pixels.`
      );
    } catch (err: any) {
      setStatusKind('err');
      setStatusMsg(`Vault import error: ${err?.message || 'Failed'}`);
    } finally {
      setVaultImporting(false);
    }
  };

  const handleInstantConnectAndSync = async (fetchUrlToo: boolean) => {
    setConnectorBusy(true);
    try {
      const targetUrl = fetchUrlToo ? webConnectorUrl.trim() : '';
      if (fetchUrlToo && !targetUrl) {
        setStatusKind('err');
        setStatusMsg('Enter a public https:// URL or service endpoint to ingest directly into pixels.');
        return;
      }
      const manifestSummary = JSON.stringify({
        vaultName,
        files: sourceItems.map((s) => ({ path: s.path, bytes: s.bytes.length })),
        totalBytes: sourceItems.reduce((acc, s) => acc + s.bytes.length, 0),
        carrier: activeCarrier,
        layout,
      });

      const res = await runInstantEverythingFanoutApi({
        label: `mapper:${vaultName || 'archive'}`,
        payload: manifestSummary,
        webUrl: targetUrl || undefined,
      });

      if (res.webProbe?.ok && res.webProbe.snippet) {
        const encoder = new TextEncoder();
        const safeHost = new URL(res.webProbe.requestedUrl).hostname.replace(/[^a-zA-Z0-9._-]+/g, '_');
        applyIncomingItems([
          {
            path: `web-connector/${safeHost}.txt`,
            bytes: encoder.encode(res.webProbe.snippet),
            mime: res.webProbe.contentType,
          },
        ]);
      }

      if (archive) {
        writeOmniCanvas({
          target: 'all',
          textPayload: `MAPPER:${vaultName}:${archive.files.length}files`,
          tag: 'mapper_direct_lattice',
          useShortcuts: true,
        });
      }

      setStatusKind(res.report.blockedByFirewall ? 'err' : 'ok');
      setStatusMsg(
        res.webProbe
          ? `Direct-Lattice mapped ${res.webProbe.bytesFetched} B from ${res.webProbe.requestedUrl} (HTTP ${res.webProbe.status}) + synced ${res.report.connectorsExecuted} connectors in ${res.report.totalElapsedMs} ms (${res.report.protocolBenchmark.speedupVsMcpRpc}× vs MCP) -> ${res.mountedUrl}`
          : `Direct-Lattice synced ${sourceItems.length} mapped files across Omni Canvas + Own DC + Optical Net + Own Server (${res.mountedUrl}) in ${res.report.totalElapsedMs} ms (${res.report.protocolBenchmark.speedupVsRestApi}× vs REST).`
      );
    } catch (err: any) {
      setStatusKind('err');
      setStatusMsg(`Direct-Lattice connector failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setConnectorBusy(false);
    }
  };

  const handleRemoveFile = (pathToRemove: string) => {
    setSourceItems((prev) => prev.filter((it) => it.path !== pathToRemove));
  };

  const handleCloneForDedupTest = () => {
    if (!selectedFile) return;
    const base = selectedFile.path.replace(/(\.[^./]+)?$/, '');
    const ext = selectedFile.path.match(/(\.[^./]+)$/)?.[1] || '';
    let copyPath = `${base}.copy${ext}`;
    let n = 2;
    while (sourceItems.some((s) => s.path === copyPath)) {
      copyPath = `${base}.copy${n}${ext}`;
      n++;
    }
    setSourceItems((prev) => [
      ...prev,
      {
        path: copyPath,
        bytes: new Uint8Array(selectedFile.bytes),
        mime: selectedFile.mime,
      },
    ]);
    setStatusKind('info');
    setStatusMsg(
      dedup
        ? `Cloned ${selectedFile.path} as ${copyPath} — deduplicated to 0 extra payload bytes.`
        : `Cloned ${selectedFile.path} as ${copyPath} — enable Dedup to collapse duplicate bytes.`
    );
  };

  // Lossless Round-Trip Verification for the active carrier
  const handleVerifyLossless = async () => {
    if (!archive) return;

    const assertByteExact = (decodedFiles: MappedFileEntry[]): string | null => {
      if (decodedFiles.length !== archive.files.length) {
        return `File count mismatch (${decodedFiles.length} vs ${archive.files.length}).`;
      }
      for (let i = 0; i < archive.files.length; i++) {
        const a = archive.files[i];
        const b = decodedFiles[i];
        if (a.path !== b.path || a.bytes.length !== b.bytes.length || a.crc32 !== b.crc32) {
          return `Metadata mismatch on ${a.path}.`;
        }
        for (let k = 0; k < a.bytes.length; k++) {
          if (a.bytes[k] !== b.bytes[k]) {
            return `Byte mismatch in ${a.path} @ offset ${k}.`;
          }
        }
      }
      return null;
    };

    if (activeCarrier === 'image-2d') {
      const res = await decodePixelsToFilesAsync(archive.rgba);
      if (!res.ok) {
        setStatusKind('err');
        setStatusMsg(`2D Frame decode failed: ${res.error}`);
        return;
      }
      const mismatch = assertByteExact(res.files);
      if (mismatch) {
        setStatusKind('err');
        setStatusMsg(mismatch);
        return;
      }
      setStatusKind('ok');
      setStatusMsg(
        `VERIFIED 100% LOSSLESS (2D ${res.format}/${res.layout}) · ${res.files.length} files, ${formatBytes(archive.stats?.originalPayloadBytes ?? archive.totalBytes)} matched bit-for-bit in ${res.decodeMs.toFixed(2)} ms.`
      );
      return;
    }

    if (activeCarrier === 'voxel-3d') {
      const cube = voxelCube || encodeArchiveToVoxelCube(archive);
      const plyBytes = exportVoxelCubeToPlyBytes(cube);
      const res = decodePlyBytesToFiles(plyBytes);
      if (!res.ok) {
        setStatusKind('err');
        setStatusMsg(`3D .PLY round-trip failed: ${res.error}`);
        return;
      }
      const mismatch = assertByteExact(res.files);
      if (mismatch) {
        setStatusKind('err');
        setStatusMsg(mismatch);
        return;
      }
      setStatusKind('ok');
      setStatusMsg(
        `VERIFIED 100% LOSSLESS (3D .PLY ${cube.dimX}×${cube.dimY}×${cube.dimZ} cube, ${formatBytes(plyBytes.length)}) · ${res.files.length} files matched bit-for-bit in ${res.decodeMs.toFixed(2)} ms.`
      );
      return;
    }

    const reel = videoReel || encodeArchiveToVideoPixelReel(archive, videoSize, videoSize, videoFps);
    const vpxBytes = exportVideoPixelReelToVpxBytes(reel);
    const res = decodeVpxBytesToFiles(vpxBytes);
    if (!res.ok) {
      setStatusKind('err');
      setStatusMsg(`VideoPixel .VPX round-trip failed: ${res.error}`);
      return;
    }
    const mismatch = assertByteExact(res.files);
    if (mismatch) {
      setStatusKind('err');
      setStatusMsg(mismatch);
      return;
    }
    setStatusKind('ok');
    setStatusMsg(
      `VERIFIED 100% LOSSLESS (VideoPixel .VPX ${reel.totalFrames} frames @ ${reel.frameWidth}×${reel.frameHeight}) · ${res.files.length} files matched bit-for-bit in ${res.decodeMs.toFixed(2)} ms.`
    );
  };

  // Fault Injection / ECC Self-Heal Proof
  const handleInjectFault = async () => {
    if (!archive) return;

    if (activeCarrier === 'image-2d') {
      const tampered = new Uint8ClampedArray(archive.rgba);
      if (archive.layout === 'ecc-parity') {
        // Flip a 4-pixel burst inside physical data row 1 (leaving group parity row intact)
        const rowOffset = archive.width * 4;
        const burstPx = Math.min(4, Math.max(1, archive.width - 4));
        for (let p = 1; p <= burstPx; p++) {
          tampered[rowOffset + p * 4] ^= 0x5a;
          tampered[rowOffset + p * 4 + 1] ^= 0xa5;
          tampered[rowOffset + p * 4 + 2] ^= 0xff;
        }
        const healed = await decodePixelsToFilesAsync(tampered);
        if (healed.ok && (healed.repairedRows || 0) >= 1) {
          setStatusKind('ok');
          setStatusMsg(
            `ECC SELF-HEAL PROVEN: Destroyed ${burstPx} consecutive RGB pixels in row 1 -> XOR parity stripe auto-repaired ${healed.repairedRows} row (${healed.repairedPixels} px) and restored all ${healed.files.length} files bit-for-bit in ${healed.decodeMs.toFixed(2)} ms.`
          );
        } else {
          setStatusKind('err');
          setStatusMsg(`Fault test result: ${healed.error || 'Unexpected state'}`);
        }
      } else {
        // Corrupt a payload pixel well past the 24-pixel TMR preamble
        const startPx = archive.layout === 'hilbert' ? archive.width + 4 : 32;
        const targetPx = Math.min(
          Math.floor(tampered.length / 4) - 2,
          Math.max(startPx, Math.floor(archive.totalBytes / 6))
        );
        tampered[targetPx * 4] ^= 0xff;
        const check = await decodePixelsToFilesAsync(tampered);
        if (!check.ok) {
          setStatusKind('ok');
          setStatusMsg(
            `CRC32 TAMPER BLOCKED: Flipped 1 RGB byte at pixel #${targetPx} -> decoder cleanly rejected frame (${check.error}). Switch to ECC Self-Heal to auto-repair pixel loss.`
          );
        } else {
          setStatusKind('err');
          setStatusMsg('Fault hit padding outside stream bounds.');
        }
      }
      return;
    }

    if (activeCarrier === 'voxel-3d') {
      const cube = voxelCube || encodeArchiveToVoxelCube(archive);
      const ply = exportVoxelCubeToPlyBytes(cube);
      // Each binary PLY vertex is 15 bytes: float x,y,z (12B) + uchar r,g,b (3B).
      // Flip the red byte of the second-to-last voxel so it is guaranteed inside the V3D1 payload.
      const targetIdx = ply.length >= 18 ? ply.length - 18 : ply.length - 3;
      ply[targetIdx] ^= 0xff;
      const check = decodePlyBytesToFiles(ply);
      setStatusKind(check.ok ? 'err' : 'ok');
      setStatusMsg(
        check.ok
          ? 'Expected corruption rejection in .PLY.'
          : `3D .PLY TAMPER BLOCKED: Flipped 1 voxel color byte -> rejected cleanly (${check.error}).`
      );
      return;
    }

    const reel = videoReel || encodeArchiveToVideoPixelReel(archive, videoSize, videoSize, videoFps);
    const vpx = exportVideoPixelReelToVpxBytes(reel);
    vpx[Math.min(vpx.length - 4, 48)] ^= 0xff;
    const check = decodeVpxBytesToFiles(vpx);
    setStatusKind(check.ok ? 'err' : 'ok');
    setStatusMsg(
      check.ok
        ? 'Expected corruption rejection in .VPX.'
        : `VIDEOPIXEL .VPX TAMPER BLOCKED: Flipped 1 frame RGB byte -> rejected cleanly (${check.error}).`
    );
  };

  // Exports
  const handleExportPng = () => {
    if (!archive) return;
    const url = rgbaToPngBlobUrl(archive.rgba, archive.width, archive.height);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `vhw-lossless-${archive.layout || 'linear'}-${archive.width}x${archive.height}.png`;
    a.click();
  };

  const handleExportPly = () => {
    if (!archive) return;
    const cube = voxelCube || encodeArchiveToVoxelCube(archive);
    const bytes = exportVoxelCubeToPlyBytes(cube);
    triggerDownload(
      bytes,
      `vhw-voxel-${cube.dimX}x${cube.dimY}x${cube.dimZ}.ply`,
      'application/octet-stream'
    );
  };

  const handleExportVpx = () => {
    if (!archive) return;
    const reel = videoReel || encodeArchiveToVideoPixelReel(archive, videoSize, videoSize, videoFps);
    const bytes = exportVideoPixelReelToVpxBytes(reel);
    triggerDownload(
      bytes,
      `vhw-videopixel-${reel.totalFrames}f-${reel.frameWidth}x${reel.frameHeight}.vpx`,
      'application/octet-stream'
    );
  };

  const handleExportSpritePng = () => {
    if (!archive) return;
    const reel = videoReel || encodeArchiveToVideoPixelReel(archive, videoSize, videoSize, videoFps);
    const sheet = buildVideoPixelSpriteSheet(reel);
    const url = rgbaToPngBlobUrl(sheet.rgba, sheet.width, sheet.height);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `vhw-videopixel-sheet-${sheet.cols}x${sheet.rows}-${reel.totalFrames}f.png`;
    a.click();
  };

  // 2D Canvas pixel hover & click hit-test
  const sampleCanvasHit = (e: React.MouseEvent<HTMLCanvasElement>): HoverPixelInfo | null => {
    if (!archive || !canvas2dRef.current) return null;
    const rect = canvas2dRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * archive.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * archive.height);
    const hit = hitTestPixelArchive(archive, x, y);
    return {
      x: Math.max(0, Math.min(archive.width - 1, x)),
      y: Math.max(0, Math.min(archive.height - 1, y)),
      kind: hit.kind,
      path: hit.entry?.path,
      role: hit.entry?.assetRole,
      streamByte: hit.streamByte,
      rgb: hit.rgb,
    };
  };

  // Instant-Use Inspector actions
  const handleSlicePeek = (customOffset?: number) => {
    if (!archive || !selectedFile) return;
    const off = customOffset ?? sliceOffset;
    const res = readFileSliceFromPixels(archive, selectedFile, off, 256);
    setSliceResult({
      elapsedUs: res.elapsedUs,
      mode: res.mode,
      offset: off,
      bytes: res.bytes,
    });
    setPreviewMode('hex');
  };

  const handleRunWasmLive = async () => {
    if (!selectedFile) return;
    try {
      const t0 = performance.now();
      const copy = new Uint8Array(selectedFile.bytes.byteLength);
      copy.set(selectedFile.bytes);
      const { instance } = await WebAssembly.instantiate(copy.buffer, {});
      const exportsObj = instance.exports as Record<string, unknown>;
      const lines: string[] = [];
      for (const [fnName, fnVal] of Object.entries(exportsObj)) {
        if (typeof fnVal === 'function') {
          const fn = fnVal as (...args: number[]) => unknown;
          const arity = fn.length;
          const args =
            arity === 0 ? [] : arity === 1 ? [12] : arity === 2 ? [17, 23] : Array(arity).fill(3);
          const out = fn(...args);
          lines.push(`${fnName}(${args.join(', ')}) => ${String(out)}`);
        }
      }
      const ms = (performance.now() - t0).toFixed(2);
      setWasmOutput(
        lines.length > 0
          ? `Executed directly from RGB pixel frame in ${ms} ms:\n${lines.join('  ·  ')}`
          : `Instantiated valid WASM module in ${ms} ms (exports: ${Object.keys(exportsObj).join(', ') || 'none'}).`
      );
    } catch (err) {
      setWasmOutput(
        `WASM execution requires host imports or failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleInspectPackage = () => {
    if (!selectedFile) return;
    const report = inspectUniversalBuffer(selectedFile.path, selectedFile.bytes);
    setPkgReport(report);
  };

  const handleSaveEditedAsset = () => {
    if (!selectedFile) return;
    const isText = isProbablyUtf8Text(selectedFile);
    let nextBytes: Uint8Array;
    if (isText) {
      nextBytes = new TextEncoder().encode(editDraftText);
    } else {
      const hexTokens = editDraftText.trim().split(/[\s,]+/).filter(Boolean);
      const patched = new Uint8Array(selectedFile.bytes);
      for (let i = 0; i < hexTokens.length && i < patched.length; i++) {
        const val = Number.parseInt(hexTokens[i], 16);
        if (Number.isFinite(val)) patched[i] = val & 0xff;
      }
      nextBytes = patched;
    }

    const unchangedCount = Math.max(0, sourceItems.length - 1);
    setSourceItems((prev) =>
      prev.map((item) => (item.path === selectedFile.path ? { ...item, bytes: nextBytes } : item))
    );
    setStatusKind('ok');
    setStatusMsg(
      `Patched "${selectedFile.path}" (${formatBytes(nextBytes.length)}) · Shortcut delta skipped ${unchangedCount} unchanged file(s) before pixel re-pack.`
    );
  };

  const handleConvolizeSelectedAsset = (broadcastToAllCanvases = false) => {
    if (!selectedFile) return;
    const raster = rasterizeAnyBytesToImageData(selectedFile.bytes, selectedFile.path, 160, 112);
    const proc = convolizeAndPixelizeFrame(raster.imageData, {
      kernel: assetConvKernel,
      pixelizeBlock: assetPixelBlock,
      quantizeTernary: true,
      useShortcuts: true,
    });
    const cvs = assetConvCanvasRef.current;
    if (cvs) {
      cvs.width = proc.imageData.width;
      cvs.height = proc.imageData.height;
      const ctx = cvs.getContext('2d');
      ctx?.putImageData(proc.imageData, 0, 0);
    }
    let writeInfo = '';
    if (broadcastToAllCanvases) {
      const wr = writeOmniCanvas({
        target: 'all',
        imageData: proc.imageData,
        tag: `mapper_${selectedFile.path}`,
        useShortcuts: true,
      });
      writeInfo = ` · Broadcasted across ${wr.layersTouched} canvas layers in ${wr.elapsedMs} ms`;
    }
    setAssetMatrixStats(
      `${raster.modalityLabel} · ${assetConvKernel} + ${assetPixelBlock}×${assetPixelBlock} pixelized in ${proc.elapsedMs} ms (${proc.shortcutMetrics.shortcutRatePct}% tiles shortcutted)${writeInfo}`
    );
  };

  const handlePushSelectedToOwnDc = async () => {
    if (!selectedFile) return;
    try {
      const previewStr = isProbablyUtf8Text(selectedFile)
        ? new TextDecoder('utf-8', { fatal: false }).decode(selectedFile.bytes)
        : Array.from(selectedFile.bytes.subarray(0, 4096))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
      const res = await writeOwnDcKey(`mapper:${selectedFile.path}`, previewStr, true);
      setStatusKind('ok');
      setStatusMsg(
        res.shortcutBypassed
          ? `Own DC Shortcut: "${selectedFile.path}" unchanged (CRC ${res.crc32Hex}) — 0 bytes transferred.`
          : `Committed "${selectedFile.path}" (${res.bytesWritten} B) to ${res.zonesWritten} Own DC XOR-parity zones.`
      );
    } catch (err: any) {
      setStatusKind('err');
      setStatusMsg(`Own DC commit failed: ${err?.message || 'Host unreachable'}`);
    }
  };

  // Save / Mount IndexedDB Instant Vault
  const handlePinToVault = async () => {
    if (!archive) return;
    const label = vaultName.trim() || `archive-${new Date().toLocaleTimeString()}`;
    const thumb = rgbaToPngBlobUrl(
      showSemanticOverlay ? buildSemanticOverlayRgba(archive) : archive.rgba,
      archive.width,
      archive.height
    );
    const roles = Array.from(
      new Set(archive.files.map((f) => f.assetRole || 'document'))
    );
    const item: SavedPixelVaultItem = {
      id: `pxv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: label,
      carrier: activeCarrier,
      layout: archive.layout || 'linear',
      compressed: Boolean(archive.compressed),
      fileCount: archive.files.length,
      originalBytes: archive.stats?.originalPayloadBytes ?? archive.totalBytes,
      storedBytes: archive.stats?.storedPayloadBytes ?? archive.totalBytes,
      width: archive.width,
      height: archive.height,
      frameCount:
        activeCarrier === 'videopixel'
          ? videoReel?.totalFrames || 1
          : activeCarrier === 'voxel-3d'
            ? voxelCube?.dimZ || 1
            : 1,
      assetRoles: roles,
      savedAtIso: new Date().toISOString(),
      rgbaBytes: new Uint8Array(archive.rgba),
      thumbnailDataUrl: thumb,
    };
    const ok = await savePixelArchiveToVault(item);
    if (ok) {
      await refreshSavedVault();
      setStatusKind('ok');
      setStatusMsg(`Pinned "${label}" to local Instant Pixel Vault (IndexedDB).`);
    } else {
      setStatusKind('err');
      setStatusMsg('Could not save snapshot to browser IndexedDB.');
    }
  };

  const handleMountVaultItem = async (item: SavedPixelVaultItem) => {
    const rgba = new Uint8ClampedArray(item.rgbaBytes);
    const res = await decodePixelsToFilesAsync(rgba);
    if (!res.ok) {
      setStatusKind('err');
      setStatusMsg(`Vault restore failed: ${res.error}`);
      return;
    }
    setLayout(item.layout);
    setCompress(item.compressed);
    setActiveCarrier(item.carrier);
    setSourceItems(res.files.map((f) => ({ path: f.path, bytes: f.bytes, mime: f.mime })));
    setStatusKind('ok');
    setStatusMsg(
      `Instant-mounted "${item.name}" from local Pixel Vault in ${res.decodeMs.toFixed(2)} ms (${res.files.length} files, 100% lossless).`
    );
  };

  const handleDeleteVaultItem = async (id: string) => {
    await deletePixelArchiveFromVault(id);
    await refreshSavedVault();
  };

  // Role counts & filtered files
  const roleCounts = useMemo(() => {
    const counts: Partial<Record<AssetRole, number>> = {};
    if (!archive) return counts;
    for (const f of archive.files) {
      const r = f.assetRole || 'document';
      counts[r] = (counts[r] || 0) + 1;
    }
    return counts;
  }, [archive]);

  const filteredFiles = useMemo(() => {
    if (!archive) return [];
    if (roleFilter === 'all') return archive.files;
    return archive.files.filter((f) => (f.assetRole || 'document') === roleFilter);
  }, [archive, roleFilter]);

  const searchHits = useMemo(() => {
    if (!archive || !searchQuery.trim()) return [];
    return queryPixelArchive(archive, searchQuery);
  }, [archive, searchQuery]);

  const datasetPreview = useMemo(() => {
    if (!selectedFile) return null;
    return parseDatasetRows(selectedFile.path, selectedFile.bytes);
  }, [selectedFile]);

  const hexDumpBytes = useMemo(() => {
    if (!archive || !selectedFile) return new Uint8Array(0);
    if (sliceResult && sliceResult.offset === sliceOffset) return sliceResult.bytes;
    return readFileSliceFromPixels(archive, selectedFile, sliceOffset, 256).bytes;
  }, [archive, selectedFile, sliceOffset, sliceResult]);

  const stats = archive?.stats;
  const activeVideoFrame = videoReel?.frames[activeFrameIdx] || videoReel?.frames[0] || null;

  return (
    <div
      className={`space-y-4 transition-colors ${
        isDragging ? 'ring-2 ring-cyan-400/70 rounded-xl' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFilesSelected(e.dataTransfer.files, true);
      }}
    >
      {/* Header & Source Controls */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#E6EDF7] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-cyan-400" />
              Multi-Carrier Lossless RGB Pixel Archive Frame
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Pack LLMs (GGUF/ONNX/Safetensors), Datasets (JSONL/CSV/Parquet), APKs, WASM kernels &amp; source code losslessly into 2D Image PNG, 3D Voxel .PLY, or Multi-Frame VideoPixel .VPX for instant byte-exact use.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 cursor-pointer inline-flex items-center gap-1.5">
              <FilePlus className="w-3.5 h-3.5" />
              Map Files
              <input
                type="file"
                multiple
                onChange={(e) => {
                  void handleFilesSelected(e.target.files, false);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>

            <label className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#161E2E] hover:bg-[#1E2738] text-slate-200 border border-[#1E2738] cursor-pointer inline-flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5" />
              Map Folder
              <input
                type="file"
                multiple
                {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                onChange={(e) => {
                  void handleFilesSelected(e.target.files, false);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>

            <label className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/35 cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Import PNG / PLY / VPX
              <input
                type="file"
                accept=".png,.ply,.vpx,image/png"
                onChange={(e) => void handleImportArchiveInput(e)}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setAppendMode(false);
                setSourceItems(generateLlmDatasetApkBundle());
                setVaultName('llm-dataset-apk-frame');
                setStatusKind('info');
                setStatusMsg('Loaded LLM (GGUF v3 BitNet) + Dataset (JSONL/CSV) + Android APK + WASM preset suite.');
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-500/35 inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              LLM + Data + APK Suite
            </button>

            <button
              type="button"
              disabled={vaultImporting}
              onClick={() => void handleImportServerLlmVault()}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#161E2E] hover:bg-[#1E2738] text-slate-200 border border-[#1E2738] inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5 text-purple-300" />
              {vaultImporting ? 'Importing...' : 'Server LLM Vault'}
            </button>

            <button
              type="button"
              onClick={() => {
                setAppendMode(false);
                setSourceItems(generateAllModalityBundle(1));
                setVaultName('all-modality-bundle');
                setStatusKind('info');
                setStatusMsg('Loaded All-Modality test bundle.');
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#161E2E] hover:bg-[#1E2738] text-slate-300 border border-[#1E2738] inline-flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5" />
              All-Modality
            </button>
          </div>
        </div>

        {/* Encoding & Packing Toolbar */}
        <div className="pt-2.5 border-t border-[#1E2738] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-400 font-medium">2D Packing:</span>
            <div className="inline-flex rounded-lg bg-[#070A10] border border-[#1E2738] p-0.5">
              {(
                [
                  { id: 'linear', label: 'Linear' },
                  { id: 'hilbert', label: 'Hilbert 2D' },
                  { id: 'ecc-parity', label: 'ECC Self-Heal' },
                ] as Array<{ id: PixelPackingLayout; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLayout(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    layout === opt.id
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#070A10] border border-[#1E2738] text-[11px] text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dedup}
                onChange={(e) => setDedup(e.target.checked)}
                className="accent-cyan-400"
              />
              Content Dedup
            </label>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#070A10] border border-[#1E2738] text-[11px] text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={compress}
                onChange={(e) => setCompress(e.target.checked)}
                className="accent-emerald-400"
              />
              Deflate-Raw
            </label>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Drop any file or .png / .ply / .vpx anywhere ·
            </span>
            <button
              type="button"
              onClick={() => setAppendMode((v) => !v)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                appendMode
                  ? 'bg-amber-500/15 text-amber-200 border-amber-500/40'
                  : 'bg-[#070A10] text-slate-300 border-[#1E2738] hover:text-white'
              }`}
            >
              Load Mode: {appendMode ? 'Append' : 'Replace'}
            </button>
          </div>
        </div>

        {/* Direct-Lattice Universal Connector & Web/Service Ingest Bar */}
        <div className="pt-2.5 border-t border-[#1E2738] flex flex-wrap items-center gap-2 text-xs">
          <input
            type="url"
            value={webConnectorUrl}
            onChange={(e) => setWebConnectorUrl(e.target.value)}
            placeholder="https://... (Ingest any Web / API / JSON service directly into lossless pixels)"
            aria-label="External web URL for direct pixel mapping"
            className="flex-1 min-w-[240px] bg-[#070A10] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50"
          />
          <button
            type="button"
            disabled={connectorBusy}
            onClick={() => void handleInstantConnectAndSync(true)}
            className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] hover:bg-[#1E2738] border border-[#1E2738] text-cyan-200 font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            <span>{connectorBusy ? 'Connecting...' : 'Fetch URL & Pixel-Map'}</span>
          </button>
          <button
            type="button"
            disabled={connectorBusy}
            onClick={() => void handleInstantConnectAndSync(false)}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Broadcast Archive to All Connectors</span>
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {statusMsg && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-start justify-between gap-3 ${
            statusKind === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
              : statusKind === 'err'
                ? 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200'
          }`}
        >
          <span className="leading-relaxed">{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-slate-400 hover:text-white shrink-0"
            aria-label="Dismiss status message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 12-Col Studio Grid */}
      {archive ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT COLUMN (5 cols): Stats, Role Filter, Search, File List, Verification */}
          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            {/* Compact 4-Tile KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2 text-xs">
              <div className="bg-[#070A10] border border-[#1E2738] rounded-lg px-2.5 py-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                  Original → Frame
                </div>
                <div className="font-mono text-slate-100 mt-0.5">
                  {formatBytes(stats?.originalPayloadBytes ?? archive.totalBytes)} →{' '}
                  <span className="text-cyan-300">{formatBytes(archive.totalBytes)}</span>
                </div>
              </div>
              <div className="bg-[#070A10] border border-[#1E2738] rounded-lg px-2.5 py-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                  Format &amp; Savings
                </div>
                <div className="font-mono text-emerald-300 mt-0.5">
                  {stats?.format || 'VHW2'} ·{' '}
                  {stats?.compressed
                    ? `${stats.compressionRatio.toFixed(2)}× deflate`
                    : stats && stats.dedupSavedBytes > 0
                      ? `-${formatBytes(stats.dedupSavedBytes)} dedup`
                      : 'O(1) direct'}
                </div>
              </div>
              <div className="bg-[#070A10] border border-[#1E2738] rounded-lg px-2.5 py-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                  2D Grid &amp; Protection
                </div>
                <div className="font-mono text-slate-100 mt-0.5">
                  {archive.width}×{archive.height}px{' '}
                  {stats?.eccParityRows ? (
                    <span className="text-rose-300">· {stats.eccParityRows} ECC rows</span>
                  ) : (
                    <span className="text-slate-400">· 3× TMR hdr</span>
                  )}
                </div>
              </div>
              <div className="bg-[#070A10] border border-[#1E2738] rounded-lg px-2.5 py-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                  Encode Speed
                </div>
                <div className="font-mono text-slate-100 mt-0.5">
                  {isEncoding ? 'Packing...' : `${archive.encodeMs.toFixed(2)} ms`}
                  {stats && !isEncoding && (
                    <span className="text-slate-400">
                      {' '}
                      · {stats.throughputMbPerSec.toFixed(1)} MB/s
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Instant O(1) Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Instant O(1) search inside packed RGB archive..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#070A10] border border-[#1E2738] text-xs text-[#E6EDF7] placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
              />
            </div>

            {searchQuery.trim() && (
              <div className="bg-[#070A10] border border-cyan-500/30 rounded-lg p-2 max-h-36 overflow-y-auto space-y-1">
                <div className="text-[10px] font-mono text-cyan-300">
                  {searchHits.length} index hit{searchHits.length === 1 ? '' : 's'}
                </div>
                {searchHits.length === 0 ? (
                  <div className="text-[11px] text-slate-500">No matching token in archive.</div>
                ) : (
                  searchHits.map((h, i) => (
                    <button
                      key={`${h.path}-${i}`}
                      type="button"
                      onClick={() => setSelectedPath(h.path)}
                      className="w-full text-left px-2 py-1 rounded hover:bg-[#161E2E] text-[11px]"
                    >
                      <span className="font-mono text-cyan-300">{h.path}</span>
                      {h.line ? <span className="text-slate-500">:{h.line}</span> : null}
                      <div className="text-slate-400 truncate font-mono text-[10px]">
                        {h.snippet}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Asset Role Filter Tabs */}
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setRoleFilter('all')}
                className={`px-2 py-1 rounded-md text-[10px] font-medium border transition-colors ${
                  roleFilter === 'all'
                    ? 'bg-[#161E2E] text-white border-cyan-500/40'
                    : 'bg-[#070A10] text-slate-400 border-[#1E2738] hover:text-slate-200'
                }`}
              >
                All ({archive.files.length})
              </button>
              {(Object.keys(ASSET_ROLE_META) as AssetRole[]).map((role) => {
                const count = roleCounts[role] || 0;
                if (count === 0) return null;
                const meta = ASSET_ROLE_META[role];
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setRoleFilter(role)}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium border transition-colors ${
                      roleFilter === role
                        ? meta.badgeClass
                        : 'bg-[#070A10] text-slate-400 border-[#1E2738] hover:text-slate-200'
                    }`}
                  >
                    {meta.short} ({count})
                  </button>
                );
              })}
            </div>

            {/* Mapped Files List */}
            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 flex-1">
              {filteredFiles.map((f) => {
                const role = f.assetRole || 'document';
                const meta = ASSET_ROLE_META[role];
                const isSelected = selectedFile?.path === f.path;
                return (
                  <div
                    key={f.path}
                    className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-cyan-500/10 border-cyan-500/45'
                        : 'bg-[#070A10] border-[#1E2738] hover:border-slate-600'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPath(f.path)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono border shrink-0 ${meta.badgeClass}`}
                        >
                          {meta.short}
                        </span>
                        <span className="font-mono text-xs text-slate-100 truncate">
                          {f.path}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[10px] text-slate-400">
                        <span className="truncate">{f.assetSummary || f.modality}</span>
                        {f.dedupOf && (
                          <span className="font-mono text-emerald-300">
                            dedup → {f.dedupOf}
                          </span>
                        )}
                      </div>
                    </button>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-[11px] text-slate-200">
                        {formatBytes(f.size)}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {f.dedupOf ? '0 new px' : `${f.pixelCount.toLocaleString()} px`}
                      </div>
                    </div>
                    {archive.files.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(f.path)}
                        title={`Remove ${f.path}`}
                        className="p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 opacity-70 group-hover:opacity-100"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Verification & Fault Injection Controls */}
            <div className="pt-2.5 border-t border-[#1E2738] flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleVerifyLossless()}
                className="flex-1 min-w-[145px] px-3 py-2 rounded-lg text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/35 inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verify Lossless Decode
              </button>
              <button
                type="button"
                onClick={() => void handleInjectFault()}
                className="flex-1 min-w-[145px] px-3 py-2 rounded-lg text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/35 inline-flex items-center justify-center gap-1.5"
              >
                {activeCarrier === 'image-2d' && archive.layout === 'ecc-parity' ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Test ECC Self-Heal
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Test Pixel Corruption
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN (7 cols): Multi-Carrier Viewport + Instant-Use Asset Inspector */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Multi-Carrier Lossless Frame Panel */}
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              {/* Carrier Switcher & Export Action */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg bg-[#070A10] border border-[#1E2738] p-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveCarrier('image-2d')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      activeCarrier === 'image-2d'
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    2D Image (PNG)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCarrier('voxel-3d')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      activeCarrier === 'voxel-3d'
                        ? 'bg-purple-500/20 text-purple-200 border border-purple-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    3D Voxel (PLY)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCarrier('videopixel')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      activeCarrier === 'videopixel'
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    VideoPixel (VPX)
                  </button>
                </div>

                {/* Carrier-specific Export Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeCarrier === 'image-2d' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowSemanticOverlay((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 ${
                          showSemanticOverlay
                            ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                            : 'bg-[#161E2E] text-slate-300 border-[#1E2738] hover:text-white'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Role Map
                      </button>
                      <button
                        type="button"
                        onClick={handleExportPng}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export PNG
                      </button>
                    </>
                  )}
                  {activeCarrier === 'voxel-3d' && (
                    <button
                      type="button"
                      onClick={handleExportPly}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-500/35 inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export 3D .PLY
                    </button>
                  )}
                  {activeCarrier === 'videopixel' && (
                    <>
                      <button
                        type="button"
                        onClick={handleExportSpritePng}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#161E2E] hover:bg-[#1E2738] text-slate-200 border border-[#1E2738] inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Sprite PNG
                      </button>
                      <button
                        type="button"
                        onClick={handleExportVpx}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/35 inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export .VPX
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* CARRIER 1: 2D Lossless RGB Image */}
              {activeCarrier === 'image-2d' && (
                <div className="space-y-2">
                  <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-3 flex items-center justify-center min-h-[260px]">
                    <canvas
                      ref={canvas2dRef}
                      onMouseMove={(e) => setHoverInfo(sampleCanvasHit(e))}
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={(e) => {
                        const hit = sampleCanvasHit(e);
                        if (hit?.kind === 'file' && hit.path) {
                          setSelectedPath(hit.path);
                        }
                      }}
                      className="w-full max-w-[380px] aspect-square max-h-[290px] object-contain border border-[#1E2738] rounded cursor-crosshair [image-rendering:pixelated]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#070A10] border border-[#1E2738] text-[11px] font-mono">
                    {hoverInfo ? (
                      <>
                        <span className="text-slate-300">
                          ({hoverInfo.x}, {hoverInfo.y}) · RGB({hoverInfo.rgb.join(', ')})
                        </span>
                        <span className="text-cyan-300 truncate max-w-[340px]">
                          {hoverInfo.kind === 'file'
                            ? `${hoverInfo.path} @ byte ${hoverInfo.streamByte}`
                            : hoverInfo.kind === 'parity'
                              ? 'ECC XOR Parity / Row CRC32 Stripe'
                              : hoverInfo.kind === 'header'
                                ? '3× TMR VHW2 Sync Preamble & Manifest'
                                : hoverInfo.kind === 'compressed'
                                  ? `Deflate-Raw Stream @ byte ${hoverInfo.streamByte}`
                                  : 'Padding Pixel'}
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-500">
                        Hover to inspect exact RGB triplet · Click any pixel to select its owning asset
                      </span>
                    )}
                  </div>
                  {showSemanticOverlay && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400 px-1">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-slate-100 inline-block" /> Header
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-purple-500 inline-block" /> LLM
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" /> Dataset
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" /> APK
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400 inline-block" /> WASM
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-blue-400 inline-block" /> Code
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" /> ECC Parity
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* CARRIER 2: 3D Lossless RGB Voxel Cube (.PLY) */}
              {activeCarrier === 'voxel-3d' && voxelCube && (
                <div className="space-y-2">
                  <VoxelCubeCanvas cube={voxelCube} />
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                    <div className="bg-[#070A10] border border-[#1E2738] rounded-md px-2.5 py-1.5 text-slate-300">
                      Cube: <span className="text-purple-300">{voxelCube.dimX}×{voxelCube.dimY}×{voxelCube.dimZ}</span>
                    </div>
                    <div className="bg-[#070A10] border border-[#1E2738] rounded-md px-2.5 py-1.5 text-slate-300">
                      Voxels: <span className="text-slate-100">{voxelCube.usedVoxels.toLocaleString()}</span>
                    </div>
                    <div className="bg-[#070A10] border border-[#1E2738] rounded-md px-2.5 py-1.5 text-slate-300 truncate">
                      CRC: <span className="text-emerald-300">0x{voxelCube.crc32.toString(16).toUpperCase()}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* CARRIER 3: Multi-Frame Lossless VideoPixel Reel (.VPX + Sprite PNG) */}
              {activeCarrier === 'videopixel' && videoReel && (
                <div className="space-y-2.5">
                  <div className="bg-[#070A10] border border-[#1E2738] rounded-lg p-3 flex flex-col sm:flex-row items-center gap-4 justify-center min-h-[240px]">
                    <canvas
                      ref={videoCanvasRef}
                      className="w-[210px] h-[210px] sm:w-[230px] sm:h-[230px] border border-emerald-500/35 rounded [image-rendering:pixelated]"
                    />
                    <div className="space-y-2 text-xs font-mono min-w-[200px]">
                      <div className="text-emerald-300 font-semibold">
                        Frame {activeFrameIdx + 1} / {videoReel.totalFrames}
                      </div>
                      <div className="text-slate-400">
                        Resolution:{' '}
                        <span className="text-slate-100">
                          {videoReel.frameWidth}×{videoReel.frameHeight} RGB
                        </span>
                      </div>
                      <div className="text-slate-400">
                        Payload:{' '}
                        <span className="text-slate-100">
                          {formatBytes(activeVideoFrame?.payloadLength ?? 0)}
                        </span>
                      </div>
                      <div className="text-slate-400">
                        Offset:{' '}
                        <span className="text-slate-100">
                          {activeVideoFrame?.payloadOffset ?? 0} B
                        </span>
                      </div>
                      <div className="text-slate-400">
                        VPF1 CRC32:{' '}
                        <span className="text-cyan-300">
                          0x{(activeVideoFrame?.frameCrc ?? 0).toString(16).padStart(8, '0').toUpperCase()}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-sans pt-1 max-w-[220px]">
                        Every frame starts with a 24-byte VPF1 sync header + CRC32. Export .VPX or lossless Sprite PNG to preserve 100% of RGB bits.
                      </div>
                    </div>
                  </div>

                  {/* Playback & Frame Resolution Bar */}
                  <div className="flex flex-wrap items-center gap-2 px-2.5 py-2 rounded-lg bg-[#070A10] border border-[#1E2738] text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveFrameIdx(
                          (i) => (i - 1 + videoReel.totalFrames) % videoReel.totalFrames
                        )
                      }
                      className="p-1.5 rounded bg-[#161E2E] hover:bg-[#1E2738] text-slate-200"
                      aria-label="Previous frame"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoPlaying((p) => !p)}
                      className="px-2.5 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 inline-flex items-center gap-1"
                    >
                      {videoPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveFrameIdx((i) => (i + 1) % videoReel.totalFrames)
                      }
                      className="p-1.5 rounded bg-[#161E2E] hover:bg-[#1E2738] text-slate-200"
                      aria-label="Next frame"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>

                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, videoReel.totalFrames - 1)}
                      value={activeFrameIdx}
                      onChange={(e) => {
                        setVideoPlaying(false);
                        setActiveFrameIdx(Number(e.target.value));
                      }}
                      className="flex-1 min-w-[100px] accent-emerald-400 cursor-pointer"
                      aria-label="VideoPixel frame scrubber"
                    />

                    <select
                      value={videoSize}
                      onChange={(e) => setVideoSize(Number(e.target.value))}
                      className="px-2 py-1 rounded bg-[#10151F] border border-[#1E2738] text-[11px] font-mono text-slate-200"
                      aria-label="VideoPixel frame resolution"
                    >
                      <option value={24}>24×24</option>
                      <option value={32}>32×32</option>
                      <option value={48}>48×48</option>
                      <option value={64}>64×64</option>
                      <option value={96}>96×96</option>
                    </select>

                    <select
                      value={videoFps}
                      onChange={(e) => setVideoFps(Number(e.target.value))}
                      className="px-2 py-1 rounded bg-[#10151F] border border-[#1E2738] text-[11px] font-mono text-slate-200"
                      aria-label="VideoPixel playback FPS"
                    >
                      <option value={6}>6 fps</option>
                      <option value={12}>12 fps</option>
                      <option value={24}>24 fps</option>
                      <option value={30}>30 fps</option>
                    </select>
                  </div>

                  {/* Clickable Frame Strip */}
                  {videoReel.totalFrames > 1 && (
                    <div className="flex flex-wrap gap-1">
                      {videoReel.frames.slice(0, 24).map((fr) => (
                        <button
                          key={fr.frameIndex}
                          type="button"
                          onClick={() => {
                            setVideoPlaying(false);
                            setActiveFrameIdx(fr.frameIndex);
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                            fr.frameIndex === activeFrameIdx
                              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50'
                              : 'bg-[#070A10] text-slate-400 border-[#1E2738] hover:text-slate-200'
                          }`}
                        >
                          F{fr.frameIndex + 1}
                        </button>
                      ))}
                      {videoReel.totalFrames > 24 && (
                        <span className="text-[10px] font-mono text-slate-500 px-1 self-center">
                          +{videoReel.totalFrames - 24} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Instant-Use Asset Inspector */}
            {selectedFile && (
              <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                          ASSET_ROLE_META[selectedFile.assetRole || 'document'].badgeClass
                        }`}
                      >
                        {ASSET_ROLE_META[selectedFile.assetRole || 'document'].label}
                      </span>
                      <span className="font-mono text-xs text-[#E6EDF7] font-semibold truncate">
                        {selectedFile.path}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      {formatBytes(selectedFile.size)} · px@{selectedFile.pixelStart} ({selectedFile.pixelCount} px) · CRC32=0x
                      {selectedFile.crc32.toString(16).padStart(8, '0').toUpperCase()}
                    </div>
                  </div>

                  <div className="inline-flex rounded-md bg-[#070A10] border border-[#1E2738] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('auto')}
                      className={`px-2 py-0.5 rounded ${
                        previewMode === 'auto'
                          ? 'bg-[#161E2E] text-cyan-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('hex')}
                      className={`px-2 py-0.5 rounded ${
                        previewMode === 'hex'
                          ? 'bg-[#161E2E] text-cyan-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Hex
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('edit')}
                      className={`px-2 py-0.5 rounded ${
                        previewMode === 'edit'
                          ? 'bg-[#161E2E] text-emerald-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Edit
                    </button>
                  </div>
                </div>

                {/* Instant-Use Actions */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSlicePeek()}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 inline-flex items-center gap-1"
                  >
                    <Zap className="w-3 h-3" />
                    O(1) Slice Peek
                  </button>

                  {selectedFile.path.toLowerCase().endsWith('.wasm') && (
                    <button
                      type="button"
                      onClick={() => void handleRunWasmLive()}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/35 inline-flex items-center gap-1"
                    >
                      <Cpu className="w-3 h-3" />
                      Run WASM Live
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleInspectPackage}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/35 inline-flex items-center gap-1"
                  >
                    <FileCode2 className="w-3 h-3" />
                    Inspect Binary / APK / LLM
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConvolizeSelectedAsset(true)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 border border-cyan-500/35 inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    Convolize &amp; Write All Canvases
                  </button>

                  <button
                    type="button"
                    onClick={() => void handlePushSelectedToOwnDc()}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#161E2E] hover:bg-[#1E2738] text-emerald-300 border border-[#1E2738] inline-flex items-center gap-1"
                  >
                    <HardDrive className="w-3 h-3" />
                    Commit to Own DC
                  </button>

                  {onOpenAetherInIde && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenAetherInIde(
                          generateAetherMountScript(archive, selectedFile, activeCarrier)
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-500/35 inline-flex items-center gap-1"
                    >
                      <Terminal className="w-3 h-3" />
                      Mount in Aether IDE
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCloneForDedupTest}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#161E2E] hover:bg-[#1E2738] text-slate-300 border border-[#1E2738] inline-flex items-center gap-1"
                  >
                    <Layers className="w-3 h-3" />
                    Clone (Dedup)
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        selectedFile.bytes,
                        selectedFile.path.split('/').pop() || 'restored.bin',
                        selectedFile.mime || 'application/octet-stream'
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#161E2E] hover:bg-[#1E2738] text-slate-200 border border-[#1E2738] inline-flex items-center gap-1 ml-auto"
                  >
                    <Download className="w-3 h-3" />
                    Restore File
                  </button>
                </div>

                {/* Convolized & Pixelized Asset Preview */}
                {assetMatrixStats && (
                  <div className="bg-[#070A10] border border-cyan-500/35 rounded-lg p-2.5 flex flex-wrap items-center gap-3 text-[11px]">
                    <canvas
                      ref={assetConvCanvasRef}
                      className="w-36 h-24 rounded border border-[#1E2738] bg-[#05070B] [image-rendering:pixelated]"
                    />
                    <div className="flex-1 min-w-[180px] space-y-1.5">
                      <div className="font-mono text-cyan-300">{assetMatrixStats}</div>
                      <div className="flex items-center gap-2">
                        <select
                          value={assetConvKernel}
                          onChange={(e) => setAssetConvKernel(e.target.value as ConvolutionKernelId)}
                          className="bg-[#10151F] border border-[#1E2738] rounded px-2 py-0.5 text-[11px] text-slate-200"
                        >
                          <option value="sobel-edge">Sobel Edge</option>
                          <option value="ternary-superpos">Ternary -2..+2</option>
                          <option value="sharpen">Sharpen</option>
                          <option value="emboss">Emboss</option>
                        </select>
                        <select
                          value={assetPixelBlock}
                          onChange={(e) => setAssetPixelBlock(Number(e.target.value))}
                          className="bg-[#10151F] border border-[#1E2738] rounded px-2 py-0.5 text-[11px] text-slate-200"
                        >
                          <option value={1}>1×1</option>
                          <option value={4}>4×4</option>
                          <option value={8}>8×8</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleConvolizeSelectedAsset(false)}
                          className="px-2 py-0.5 rounded bg-[#161E2E] border border-[#1E2738] text-cyan-300"
                        >
                          Re-Convolize
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Live WASM Execution Output */}
                {wasmOutput && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-[11px] font-mono text-emerald-200 whitespace-pre-wrap">
                    {wasmOutput}
                  </div>
                )}

                {/* Direct Pixel O(1) Slice Timing */}
                {sliceResult && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-[11px] font-mono text-cyan-200 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Read {sliceResult.bytes.length} B @ offset {sliceResult.offset} in{' '}
                      <strong>{sliceResult.elapsedUs.toFixed(1)} µs</strong>
                    </span>
                    <span className="text-cyan-300/80">
                      mode: {sliceResult.mode}
                    </span>
                  </div>
                )}

                {/* Universal Package Inspector Result */}
                {pkgReport && (
                  <div className="bg-[#070A10] border border-amber-500/35 rounded-lg p-3 space-y-2 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-amber-200">
                        {pkgReport.formatLabel} · {pkgReport.targetArch}
                      </span>
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded bg-[#10151F] border border-[#1E2738] ${
                          pkgReport.firewallIncident.severity === 'CLEAN'
                            ? 'text-emerald-300'
                            : pkgReport.firewallIncident.severity === 'SUSPECT'
                              ? 'text-amber-300'
                              : 'text-rose-300'
                        }`}
                      >
                        Firewall: {pkgReport.firewallIncident.severity} ({pkgReport.firewallIncident.findings.length} finding{pkgReport.firewallIncident.findings.length === 1 ? '' : 's'})
                      </span>
                    </div>
                    <div className="text-slate-300">{pkgReport.parsedSummary}</div>
                    {pkgReport.sectionsOrFiles.length > 0 && (
                      <div className="max-h-28 overflow-y-auto border-t border-[#1E2738] pt-1.5 space-y-0.5 font-mono text-[10px]">
                        {pkgReport.sectionsOrFiles.slice(0, 12).map((sec, idx) => (
                          <div key={`${sec.name}-${idx}`} className="flex justify-between gap-2 text-slate-300">
                            <span className="truncate text-cyan-300">{sec.name}</span>
                            <span className="text-slate-500 shrink-0">
                              {formatBytes(sec.size)} · {sec.detail}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {pkgReport.permissionsOrSymbols.length > 0 && (
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        Symbols/Perms: {pkgReport.permissionsOrSymbols.slice(0, 6).join(', ')}
                      </div>
                    )}
                  </div>
                )}

                {/* Edit / Auto / Dataset Table / Text / Direct Hex Preview */}
                {previewMode === 'edit' ? (
                  <div className="bg-[#070A10] border border-emerald-500/35 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-emerald-300 font-mono">
                        {isProbablyUtf8Text(selectedFile)
                          ? `In-Place UTF-8 Edit (${selectedFile.path})`
                          : `In-Place Hex Byte Patch — first 256 B (${selectedFile.path})`}
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveEditedAsset}
                        className="px-3 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/45 text-emerald-200 font-medium"
                      >
                        Write &amp; Shortcut Re-Pack
                      </button>
                    </div>
                    <textarea
                      value={editDraftText}
                      onChange={(e) => setEditDraftText(e.target.value)}
                      rows={6}
                      className="w-full bg-[#10151F] border border-[#1E2738] rounded p-2 font-mono text-[11px] text-slate-200 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                ) : previewMode === 'auto' && datasetPreview ? (
                  <div className="bg-[#070A10] border border-[#1E2738] rounded-lg overflow-auto max-h-48">
                    <table className="w-full text-left border-collapse text-[11px] font-mono">
                      <thead className="bg-[#10151F] text-emerald-300 sticky top-0">
                        <tr>
                          {datasetPreview.headers.map((h) => (
                            <th key={h} className="px-2.5 py-1.5 border-b border-[#1E2738] font-medium whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="text-slate-300 divide-y divide-[#1E2738]/60">
                        {datasetPreview.rows.map((row, ri) => (
                          <tr key={ri} className="hover:bg-[#10151F]/60">
                            {row.map((cell, ci) => (
                              <td key={ci} className="px-2.5 py-1 max-w-[200px] truncate">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : previewMode === 'auto' && isProbablyUtf8Text(selectedFile) ? (
                  <pre className="bg-[#070A10] border border-[#1E2738] rounded-lg p-3 text-[11px] font-mono text-slate-300 overflow-auto max-h-48 whitespace-pre-wrap">
                    {new TextDecoder('utf-8', { fatal: false }).decode(
                      selectedFile.bytes.subarray(0, Math.min(selectedFile.bytes.length, 4096))
                    )}
                    {selectedFile.bytes.length > 4096 ? '\n... (truncated preview, full bytes preserved in RGB frame)' : ''}
                  </pre>
                ) : (
                  <div className="space-y-1.5">
                    {selectedFile.size > 256 && (
                      <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                        <span>Byte Offset:</span>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0, selectedFile.size - 256)}
                          step={16}
                          value={sliceOffset}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            setSliceOffset(next);
                            handleSlicePeek(next);
                          }}
                          className="flex-1 accent-cyan-400 cursor-pointer"
                          aria-label="Direct pixel hex slice offset"
                        />
                        <span className="text-cyan-300">
                          {sliceOffset} / {selectedFile.size}
                        </span>
                      </div>
                    )}
                    <pre className="bg-[#070A10] border border-[#1E2738] rounded-lg p-3 text-[10px] sm:text-[11px] font-mono text-slate-300 overflow-auto max-h-48 leading-relaxed">
                      {formatHexDump(hexDumpBytes, sliceOffset)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-[#10151F] border border-dashed border-[#1E2738] rounded-xl p-10 text-center text-xs text-slate-400">
          Drop any LLM weights, dataset, APK, WASM kernel, or lossless archive (.png / .ply / .vpx) here to map into RGB pixels.
        </div>
      )}

      {/* Persistent Local Instant Pixel Vault (IndexedDB) */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-semibold text-[#E6EDF7] uppercase tracking-wider">
              Local Instant Pixel Vault (IndexedDB)
            </h3>
            <span className="text-[11px] text-slate-500">
              ({savedVault.length} pinned)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={vaultName}
              onChange={(e) => setVaultName(e.target.value)}
              placeholder="Snapshot name..."
              className="px-2.5 py-1 rounded-md bg-[#070A10] border border-[#1E2738] text-xs text-slate-100 placeholder:text-slate-500 w-44 focus:outline-none focus:border-emerald-500/60"
            />
            <button
              type="button"
              disabled={!archive}
              onClick={() => void handlePinToVault()}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/35 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Pin Frame
            </button>
          </div>
        </div>

        {savedVault.length === 0 ? (
          <div className="text-xs text-slate-500 bg-[#070A10] border border-[#1E2738] rounded-lg px-3 py-2.5">
            No pinned frames yet. Click <span className="text-slate-300">Pin Frame</span> to persist the active lossless RGB archive in your browser for instant reload across sessions.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {savedVault.map((item) => (
              <div
                key={item.id}
                className="bg-[#070A10] border border-[#1E2738] rounded-lg p-2.5 flex items-center gap-2.5"
              >
                {item.thumbnailDataUrl ? (
                  <img
                    src={item.thumbnailDataUrl}
                    alt={item.name}
                    className="w-12 h-12 rounded border border-[#1E2738] object-cover shrink-0 [image-rendering:pixelated]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded border border-[#1E2738] bg-[#10151F] shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-slate-100 truncate">
                    {item.name}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 truncate">
                    {item.layout} · {item.fileCount} files · {formatBytes(item.storedBytes)}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <button
                      type="button"
                      onClick={() => void handleMountVaultItem(item)}
                      className="px-2 py-0.5 rounded text-[10px] font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35"
                    >
                      Instant Mount
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteVaultItem(item.id)}
                      className="p-0.5 rounded text-slate-500 hover:text-rose-300"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
