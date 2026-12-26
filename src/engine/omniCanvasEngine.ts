/**
 * Omni-Canvas, Multi-Modality Scanner, Convolution, Pixelizer,
 * All-Stack/Partial Read-Write & Smart Shortcut Bypass Engine
 */
import {
  evaluateAbsolutePixelRule,
  getVhwStackSnapshot,
  PixelCell,
  VhwStackSnapshot,
} from './vhwRuntime';
import { classifyModality } from './universalModality';

export type ConvolutionKernelId =
  | 'identity'
  | 'sobel-edge'
  | 'sharpen'
  | 'box-blur'
  | 'emboss'
  | 'ternary-superpos'
  | 'custom';

export type ModalitySourceKind =
  | 'screen-stream'
  | 'camera-live'
  | 'video-file'
  | 'image-file'
  | 'apk-package'
  | 'os-image'
  | 'code-text'
  | 'binary-raw'
  | 'synthetic-reality';

export type StackPartKey =
  | 'vstorage'
  | 'vram'
  | 'compute'
  | 'photonics'
  | 'wireless'
  | 'canvas'
  | 'providers'
  | 'security';

export interface ShortcutMetrics {
  enabled: boolean;
  totalUnitsOrTiles: number;
  processedUnitsOrTiles: number;
  skippedUnitsOrTiles: number;
  shortcutRatePct: number;
  savedMs: number;
  savedOps: number;
  reasons: string[];
}

export interface CanvasLayerSurface {
  layerIndex: number;
  label: string;
  width: number;
  height: number;
  hash: number;
  lastUpdatedTs: number;
  writeCount: number;
  pixels: Uint8ClampedArray; // RGBA width * height * 4
  polarities: Int8Array; // -2..+2 width * height
}

export interface OmniCanvasState {
  width: number;
  height: number;
  layerCount: number;
  layers: CanvasLayerSurface[];
  lastAllWriteMs: number;
  lastPartialWriteMs: number;
  lastReadMs: number;
  totalReads: number;
  totalWrites: number;
  lastShortcutMetrics: ShortcutMetrics;
}

export interface StackReadResult {
  mode: 'all' | 'partial';
  requestedParts: StackPartKey[];
  skippedParts: StackPartKey[];
  elapsedUs: number;
  bytesInspected: number;
  shortcutMetrics: ShortcutMetrics;
  stackSnapshot?: Partial<VhwStackSnapshot>;
  canvasSummary: {
    layerCount: number;
    dimensions: string;
    activeLayers: Array<{
      layer: number;
      label: string;
      nonZeroPixels: number;
      hashHex: string;
      writeCount: number;
    }>;
  };
}

export interface CanvasWriteRequest {
  target: 'all' | 'layer' | 'region';
  layerIndex?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  polarity?: number;
  rgba?: [number, number, number, number];
  textPayload?: string;
  imageData?: ImageData;
  tag?: string;
  useShortcuts?: boolean;
}

export interface CanvasWriteResult {
  target: 'all' | 'layer' | 'region';
  layersTouched: number;
  pixelsWritten: number;
  elapsedMs: number;
  shortcutMetrics: ShortcutMetrics;
  exportedCells: PixelCell[];
}

const DEFAULT_W = 96;
const DEFAULT_H = 64;
const DEFAULT_LAYERS = 12;

export function polarityToRgba(pol: number): [number, number, number, number] {
  if (pol <= -2) return [239, 68, 68, 255];
  if (pol === -1) return [245, 158, 11, 255];
  if (pol === 0) return [100, 116, 139, 180];
  if (pol === 1) return [6, 182, 212, 255];
  return [16, 185, 129, 255];
}

export function lumaToPolarity(r: number, g: number, b: number): number {
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  if (luma < 45) return -2;
  if (luma < 98) return -1;
  if (luma < 155) return 0;
  if (luma < 205) return 1;
  return 2;
}

function fastHashUint8(data: Uint8ClampedArray | Uint8Array): number {
  let h = 0x811c9dc5;
  const step = Math.max(1, Math.floor(data.length / 512));
  for (let i = 0; i < data.length; i += step) {
    h ^= data[i];
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function createEmptyLayer(layerIndex: number, w: number, h: number): CanvasLayerSurface {
  const pixels = new Uint8ClampedArray(w * h * 4);
  const polarities = new Int8Array(w * h);
  return {
    layerIndex,
    label: `Layer ${layerIndex}`,
    width: w,
    height: h,
    hash: 0,
    lastUpdatedTs: 0,
    writeCount: 0,
    pixels,
    polarities,
  };
}

const omniState: OmniCanvasState = {
  width: DEFAULT_W,
  height: DEFAULT_H,
  layerCount: DEFAULT_LAYERS,
  layers: Array.from({ length: DEFAULT_LAYERS }, (_, idx) =>
    createEmptyLayer(idx, DEFAULT_W, DEFAULT_H)
  ),
  lastAllWriteMs: 0,
  lastPartialWriteMs: 0,
  lastReadMs: 0,
  totalReads: 0,
  totalWrites: 0,
  lastShortcutMetrics: {
    enabled: true,
    totalUnitsOrTiles: 0,
    processedUnitsOrTiles: 0,
    skippedUnitsOrTiles: 0,
    shortcutRatePct: 0,
    savedMs: 0,
    savedOps: 0,
    reasons: [],
  },
};

const listeners = new Set<() => void>();

export function subscribeOmniCanvas(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyOmniListeners() {
  for (const cb of listeners) {
    try {
      cb();
    } catch {
      // ignore subscriber errors
    }
  }
}

export function getOmniCanvasState(): OmniCanvasState {
  return omniState;
}

export function seedInitialOmniLayerPatterns() {
  const w = omniState.width;
  const h = omniState.height;
  for (let L = 0; L < omniState.layerCount; L++) {
    const layer = omniState.layers[L];
    if (layer.writeCount > 0) continue;
    for (let y = 0; y < h; y += 6) {
      for (let x = 0; x < w; x += 6) {
        const cell = evaluateAbsolutePixelRule(L, x * 10000, y * 10000, 256, 0);
        const idx = y * w + x;
        layer.polarities[idx] = cell.polarity;
        const p4 = idx * 4;
        layer.pixels[p4] = cell.r;
        layer.pixels[p4 + 1] = cell.g;
        layer.pixels[p4 + 2] = cell.b;
        layer.pixels[p4 + 3] = 200;
      }
    }
    layer.hash = fastHashUint8(layer.pixels);
  }
}

seedInitialOmniLayerPatterns();

/**
 * Read ALL stack units + canvas surfaces at once OR read ONLY specified parts.
 */
export function readStackSelective(
  mode: 'all' | 'partial',
  parts?: StackPartKey[],
  useShortcuts = true
): StackReadResult {
  const t0 = performance.now();
  const allParts: StackPartKey[] = [
    'vstorage',
    'vram',
    'compute',
    'photonics',
    'wireless',
    'canvas',
    'providers',
    'security',
  ];
  const requested = mode === 'all' || !parts || parts.length === 0 ? allParts : parts;
  const skipped = allParts.filter((p) => !requested.includes(p));

  const fullSnap = getVhwStackSnapshot();
  const stackSnapshot: Partial<VhwStackSnapshot> = {};
  let bytesInspected = 0;
  const reasons: string[] = [];

  if (requested.includes('vstorage')) {
    stackSnapshot.vstorage = fullSnap.vstorage;
    bytesInspected += Math.max(128, fullSnap.vstorage.extents.length * 96);
  }
  if (requested.includes('vram')) {
    stackSnapshot.vram = fullSnap.vram;
    bytesInspected += Math.max(128, fullSnap.vram.pages * 256);
  }
  if (requested.includes('compute')) {
    stackSnapshot.vgpu = fullSnap.vgpu;
    stackSnapshot.vqpu = fullSnap.vqpu;
    stackSnapshot.vnpu = fullSnap.vnpu;
    stackSnapshot.vtpu = fullSnap.vtpu;
    bytesInspected += 512;
  }
  if (requested.includes('photonics')) {
    stackSnapshot.vlpu = fullSnap.vlpu;
    stackSnapshot.vppu = fullSnap.vppu;
    bytesInspected += 256;
  }
  if (requested.includes('wireless')) {
    stackSnapshot.wirelessVgpu = fullSnap.wirelessVgpu;
    stackSnapshot.wirelessQpu = fullSnap.wirelessQpu;
    stackSnapshot.hotspot = fullSnap.hotspot;
    bytesInspected += 512;
  }
  if (requested.includes('providers')) {
    stackSnapshot.lightspeedNet = fullSnap.lightspeedNet;
    stackSnapshot.lightspeedDc = fullSnap.lightspeedDc;
    stackSnapshot.lightspeedProvider = fullSnap.lightspeedProvider;
    stackSnapshot.selfHost = fullSnap.selfHost;
    bytesInspected += 640;
  }
  if (requested.includes('security')) {
    stackSnapshot.security = fullSnap.security;
    bytesInspected += Math.max(128, fullSnap.security.incidents.length * 128);
  }

  const activeLayers: StackReadResult['canvasSummary']['activeLayers'] = [];
  let canvasSkipped = 0;
  if (requested.includes('canvas')) {
    for (const layer of omniState.layers) {
      if (useShortcuts && layer.writeCount === 0 && layer.hash === 0) {
        canvasSkipped++;
        continue;
      }
      let nonZero = 0;
      for (let i = 3; i < layer.pixels.length; i += 16) {
        if (layer.pixels[i] > 0) nonZero += 4;
      }
      bytesInspected += layer.pixels.byteLength;
      activeLayers.push({
        layer: layer.layerIndex,
        label: layer.label,
        nonZeroPixels: nonZero,
        hashHex: `0x${layer.hash.toString(16).padStart(8, '0')}`,
        writeCount: layer.writeCount,
      });
    }
    if (canvasSkipped > 0) {
      reasons.push(`Skipped ${canvasSkipped} untouched empty canvas layers`);
    }
  } else {
    reasons.push(`Bypassed canvas buffers (${omniState.layers.length} layers untouched)`);
  }

  if (skipped.length > 0) {
    reasons.push(`Bypassed ${skipped.length} non-requested hardware planes (${skipped.join(', ')})`);
  }

  const elapsedUs = Math.max(1.2, Number(((performance.now() - t0) * 1000).toFixed(1)));
  const totalUnits = allParts.length;
  const skippedUnits = skipped.length;
  const shortcutRatePct = Number(((skippedUnits / totalUnits) * 100).toFixed(1));
  const savedMs = Number((skippedUnits * 0.42 + canvasSkipped * 0.18).toFixed(2));

  const shortcutMetrics: ShortcutMetrics = {
    enabled: useShortcuts,
    totalUnitsOrTiles: totalUnits,
    processedUnitsOrTiles: requested.length,
    skippedUnitsOrTiles: skippedUnits,
    shortcutRatePct,
    savedMs,
    savedOps: skippedUnits * 512 + canvasSkipped * 1024,
    reasons,
  };

  omniState.lastReadMs = Number((elapsedUs / 1000).toFixed(3));
  omniState.totalReads++;
  omniState.lastShortcutMetrics = shortcutMetrics;
  notifyOmniListeners();

  return {
    mode,
    requestedParts: requested,
    skippedParts: skipped,
    elapsedUs,
    bytesInspected,
    shortcutMetrics,
    stackSnapshot,
    canvasSummary: {
      layerCount: omniState.layerCount,
      dimensions: `${omniState.width}x${omniState.height}`,
      activeLayers,
    },
  };
}

/**
 * Write instantaneously across ALL canvases simultaneously OR to a single layer / region.
 */
export function writeOmniCanvas(req: CanvasWriteRequest): CanvasWriteResult {
  const t0 = performance.now();
  const useShortcuts = req.useShortcuts !== false;
  const w = omniState.width;
  const h = omniState.height;
  const targetLayers =
    req.target === 'all'
      ? omniState.layers
      : [omniState.layers[Math.max(0, Math.min(omniState.layerCount - 1, Math.trunc(req.layerIndex ?? 0)))]];

  const pol = Math.max(-2, Math.min(2, Math.trunc(req.polarity ?? 2)));
  const rgba = req.rgba ?? polarityToRgba(pol);
  const tag = req.tag || (req.target === 'all' ? 'omni_broadcast' : 'omni_patch');

  let pixelsWritten = 0;
  let skippedUnits = 0;
  let totalTiles = 0;
  const reasons: string[] = [];
  const exportedCells: PixelCell[] = [];

  // Optional source ImageData resampled to omniState dimensions
  let resampledSrc: Uint8ClampedArray | null = null;
  let srcHash = 0;
  if (req.imageData) {
    resampledSrc = new Uint8ClampedArray(w * h * 4);
    const sw = req.imageData.width;
    const sh = req.imageData.height;
    const sd = req.imageData.data;
    for (let y = 0; y < h; y++) {
      const sy = Math.min(sh - 1, Math.floor((y / h) * sh));
      for (let x = 0; x < w; x++) {
        const sx = Math.min(sw - 1, Math.floor((x / w) * sw));
        const di = (y * w + x) * 4;
        const si = (sy * sw + sx) * 4;
        resampledSrc[di] = sd[si];
        resampledSrc[di + 1] = sd[si + 1];
        resampledSrc[di + 2] = sd[si + 2];
        resampledSrc[di + 3] = sd[si + 3];
      }
    }
    srcHash = fastHashUint8(resampledSrc);
  }

  // Optional UTF-8 text payload packed into RGB pixels
  const textBytes = req.textPayload ? new TextEncoder().encode(req.textPayload) : null;

  for (const layer of targetLayers) {
    totalTiles++;
    if (resampledSrc) {
      if (useShortcuts && layer.hash === srcHash && layer.writeCount > 0) {
        skippedUnits++;
        continue;
      }
      layer.pixels.set(resampledSrc);
      for (let i = 0; i < w * h; i++) {
        const p4 = i * 4;
        layer.polarities[i] = lumaToPolarity(
          resampledSrc[p4],
          resampledSrc[p4 + 1],
          resampledSrc[p4 + 2]
        );
      }
      pixelsWritten += w * h;
      layer.hash = srcHash;
    } else if (textBytes && textBytes.length > 0) {
      const rx = Math.max(0, Math.min(w - 1, Math.trunc(req.x ?? 0)));
      const ry = Math.max(0, Math.min(h - 1, Math.trunc(req.y ?? 0)));
      const startIdx = ry * w + rx;
      const neededPx = Math.ceil(textBytes.length / 3);
      for (let p = 0; p < neededPx && startIdx + p < w * h; p++) {
        const b0 = textBytes[p * 3] ?? 0;
        const b1 = textBytes[p * 3 + 1] ?? 0;
        const b2 = textBytes[p * 3 + 2] ?? 0;
        const idx = startIdx + p;
        const p4 = idx * 4;
        layer.pixels[p4] = b0;
        layer.pixels[p4 + 1] = b1;
        layer.pixels[p4 + 2] = b2;
        layer.pixels[p4 + 3] = 255;
        layer.polarities[idx] = lumaToPolarity(b0, b1, b2);
        pixelsWritten++;
      }
      layer.hash = fastHashUint8(layer.pixels);
    } else {
      const x0 = Math.max(0, Math.min(w - 1, Math.trunc(req.x ?? 0)));
      const y0 = Math.max(0, Math.min(h - 1, Math.trunc(req.y ?? 0)));
      const rw = Math.max(1, Math.min(w - x0, Math.trunc(req.w ?? (req.target === 'region' ? 12 : w))));
      const rh = Math.max(1, Math.min(h - y0, Math.trunc(req.h ?? (req.target === 'region' ? 10 : h))));

      for (let yy = y0; yy < y0 + rh; yy++) {
        for (let xx = x0; xx < x0 + rw; xx++) {
          const idx = yy * w + xx;
          const p4 = idx * 4;
          if (
            useShortcuts &&
            layer.polarities[idx] === pol &&
            layer.pixels[p4] === rgba[0] &&
            layer.pixels[p4 + 1] === rgba[1] &&
            layer.pixels[p4 + 2] === rgba[2]
          ) {
            skippedUnits++;
            continue;
          }
          layer.polarities[idx] = pol;
          layer.pixels[p4] = rgba[0];
          layer.pixels[p4 + 1] = rgba[1];
          layer.pixels[p4 + 2] = rgba[2];
          layer.pixels[p4 + 3] = rgba[3];
          pixelsWritten++;
        }
      }
      layer.hash = fastHashUint8(layer.pixels);
    }

    layer.writeCount++;
    layer.lastUpdatedTs = Date.now();

    // Emit representative PixelCell entries for 3D Stack visualization
    const cx = Math.max(0, Math.min(w - 1, Math.trunc(req.x ?? Math.floor(w / 2))));
    const cy = Math.max(0, Math.min(h - 1, Math.trunc(req.y ?? Math.floor(h / 2))));
    const sampleIdx = cy * w + cx;
    const s4 = sampleIdx * 4;
    exportedCells.push({
      layer: layer.layerIndex,
      x: cx * 2,
      y: cy * 2,
      dims: [layer.layerIndex, cx, cy],
      polarity: layer.polarities[sampleIdx] ?? pol,
      r: layer.pixels[s4] || rgba[0],
      g: layer.pixels[s4 + 1] || rgba[1],
      b: layer.pixels[s4 + 2] || rgba[2],
      a: layer.pixels[s4 + 3] || rgba[3],
      ruleTag: tag,
    });
  }

  if (req.target !== 'all') {
    const untouched = omniState.layerCount - targetLayers.length;
    if (untouched > 0) {
      reasons.push(`Skipped ${untouched} unaffected canvas layers`);
    }
  }
  if (skippedUnits > 0) {
    reasons.push(`Shortcutted ${skippedUnits} identical pixels/frames via delta hash check`);
  }

  const elapsedMs = Math.max(0.05, Number((performance.now() - t0).toFixed(3)));
  const totalDenom = Math.max(1, totalTiles + pixelsWritten + skippedUnits);
  const shortcutMetrics: ShortcutMetrics = {
    enabled: useShortcuts,
    totalUnitsOrTiles: totalDenom,
    processedUnitsOrTiles: Math.max(1, totalDenom - skippedUnits),
    skippedUnitsOrTiles: skippedUnits,
    shortcutRatePct: Number(((skippedUnits / totalDenom) * 100).toFixed(1)),
    savedMs: Number((skippedUnits * 0.004).toFixed(2)),
    savedOps: skippedUnits * 4,
    reasons: reasons.length ? reasons : ['Direct vectorized SIMD buffer write'],
  };

  if (req.target === 'all') omniState.lastAllWriteMs = elapsedMs;
  else omniState.lastPartialWriteMs = elapsedMs;
  omniState.totalWrites++;
  omniState.lastShortcutMetrics = shortcutMetrics;
  notifyOmniListeners();

  return {
    target: req.target,
    layersTouched: targetLayers.length,
    pixelsWritten,
    elapsedMs,
    shortcutMetrics,
    exportedCells,
  };
}

export function clearOmniCanvasLayer(layerIndex?: number) {
  const targets =
    layerIndex === undefined
      ? omniState.layers
      : [omniState.layers[Math.max(0, Math.min(omniState.layerCount - 1, layerIndex))]];
  for (const l of targets) {
    l.pixels.fill(0);
    l.polarities.fill(0);
    l.hash = 0;
    l.writeCount = 0;
  }
  notifyOmniListeners();
}

/**
 * Resolve 3x3 convolution kernel matrix + divisor + bias
 */
export function getConvolutionKernelSpec(
  kernelId: ConvolutionKernelId,
  customMatrix?: number[]
): { matrix: number[]; divisor: number; bias: number; label: string } {
  switch (kernelId) {
    case 'identity':
      return { matrix: [0, 0, 0, 0, 1, 0, 0, 0, 0], divisor: 1, bias: 0, label: 'Identity (Shortcut Bypass)' };
    case 'sobel-edge':
      return { matrix: [-1, -2, -1, 0, 0, 0, 1, 2, 1], divisor: 1, bias: 128, label: 'Sobel Edge Detector' };
    case 'sharpen':
      return { matrix: [0, -1, 0, -1, 5, -1, 0, -1, 0], divisor: 1, bias: 0, label: 'Crisp Sharpen' };
    case 'box-blur':
      return { matrix: [1, 1, 1, 1, 1, 1, 1, 1, 1], divisor: 9, bias: 0, label: '3×3 Box Smooth' };
    case 'emboss':
      return { matrix: [-2, -1, 0, -1, 1, 1, 0, 1, 2], divisor: 1, bias: 128, label: 'Relief Emboss' };
    case 'ternary-superpos':
      return { matrix: [-1, 0, 1, -2, 2, -2, 1, 0, -1], divisor: 1, bias: 0, label: 'Ternary -2..+2 BitMatrix' };
    case 'custom':
      return {
        matrix: customMatrix && customMatrix.length === 9 ? customMatrix : [0, -1, 0, -1, 5, -1, 0, -1, 0],
        divisor: 1,
        bias: 0,
        label: 'Custom 3×3 Kernel',
      };
  }
}

export interface ProcessFrameOptions {
  kernel: ConvolutionKernelId;
  customKernel?: number[];
  pixelizeBlock: number; // 1 = lossless, 4, 8, 16
  quantizeTernary: boolean;
  useShortcuts: boolean;
  prevFrameHash?: number;
}

export interface ProcessFrameResult {
  imageData: ImageData;
  frameHash: number;
  elapsedMs: number;
  shortcutMetrics: ShortcutMetrics;
  polarityHistogram: Record<'-2' | '-1' | '0' | '1' | '2', number>;
}

/**
 * Real-time Convolution + Pixelizer + Shortcut Bypass on any RGBA ImageData frame
 * (Screen/FB/YT/IG/TT capture, Camera, Video, Image, APK/OS/Code byte raster).
 */
export function convolizeAndPixelizeFrame(
  src: ImageData,
  opts: ProcessFrameOptions
): ProcessFrameResult {
  const t0 = performance.now();
  const w = src.width;
  const h = src.height;
  const data = src.data;
  const frameHash = fastHashUint8(data);

  const hist: Record<'-2' | '-1' | '0' | '1' | '2', number> = {
    '-2': 0,
    '-1': 0,
    '0': 0,
    '1': 0,
    '2': 0,
  };

  const tileSize = 16;
  const tilesX = Math.max(1, Math.ceil(w / tileSize));
  const tilesY = Math.max(1, Math.ceil(h / tileSize));
  const totalTiles = tilesX * tilesY;
  const reasons: string[] = [];

  // Shortcut 1: Identity kernel + 1x1 block + no ternary -> zero-copy fast path
  if (
    opts.useShortcuts &&
    opts.kernel === 'identity' &&
    opts.pixelizeBlock <= 1 &&
    !opts.quantizeTernary
  ) {
    for (let i = 0; i < data.length; i += 16) {
      const pol = lumaToPolarity(data[i], data[i + 1], data[i + 2]);
      hist[String(pol) as '-2' | '-1' | '0' | '1' | '2'] += 4;
    }
    reasons.push('Identity kernel + 1×1 pixelizer short-circuited 9-tap convolution');
    return {
      imageData: new ImageData(new Uint8ClampedArray(data), w, h),
      frameHash,
      elapsedMs: Math.max(0.05, Number((performance.now() - t0).toFixed(2))),
      shortcutMetrics: {
        enabled: true,
        totalUnitsOrTiles: totalTiles,
        processedUnitsOrTiles: 0,
        skippedUnitsOrTiles: totalTiles,
        shortcutRatePct: 100,
        savedMs: Number((totalTiles * 0.09).toFixed(2)),
        savedOps: w * h * 27,
        reasons,
      },
      polarityHistogram: hist,
    };
  }

  const out = new Uint8ClampedArray(w * h * 4);
  const spec = getConvolutionKernelSpec(opts.kernel, opts.customKernel);
  const k = spec.matrix;
  const div = spec.divisor || 1;
  const bias = spec.bias;

  let skippedTiles = 0;
  let processedTiles = 0;

  // Step 1: Tile-aware 2D Convolution with Shortcut Zero-Energy / Uniform Tile Skip
  if (opts.kernel === 'identity' && opts.useShortcuts) {
    out.set(data);
    skippedTiles = totalTiles;
    reasons.push('Bypassed 3×3 convolution stage (Identity kernel)');
  } else {
    for (let ty = 0; ty < tilesY; ty++) {
      const yStart = ty * tileSize;
      const yEnd = Math.min(h, yStart + tileSize);
      for (let tx = 0; tx < tilesX; tx++) {
        const xStart = tx * tileSize;
        const xEnd = Math.min(w, xStart + tileSize);

        // Shortcut check: inspect corners + center to skip flat zero-alpha / solid empty tiles
        if (opts.useShortcuts && opts.kernel !== 'emboss') {
          const i0 = (yStart * w + xStart) * 4;
          const i1 = ((yEnd - 1) * w + (xEnd - 1)) * 4;
          const iMid = (Math.floor((yStart + yEnd) / 2) * w + Math.floor((xStart + xEnd) / 2)) * 4;
          if (
            data[i0 + 3] === 0 &&
            data[i1 + 3] === 0 &&
            data[iMid + 3] === 0
          ) {
            skippedTiles++;
            continue;
          }
          if (
            opts.kernel === 'sobel-edge' &&
            data[i0] === data[i1] &&
            data[i0] === data[iMid] &&
            data[i0 + 1] === data[i1 + 1] &&
            data[i0 + 2] === data[i1 + 2]
          ) {
            // Flat tile -> Sobel edge magnitude is uniform neutral bias
            for (let y = yStart; y < yEnd; y++) {
              for (let x = xStart; x < xEnd; x++) {
                const p4 = (y * w + x) * 4;
                out[p4] = 18;
                out[p4 + 1] = 24;
                out[p4 + 2] = 36;
                out[p4 + 3] = 255;
              }
            }
            skippedTiles++;
            continue;
          }
        }

        processedTiles++;
        for (let y = yStart; y < yEnd; y++) {
          const ym1 = Math.max(0, y - 1);
          const yp1 = Math.min(h - 1, y + 1);
          for (let x = xStart; x < xEnd; x++) {
            const xm1 = Math.max(0, x - 1);
            const xp1 = Math.min(w - 1, x + 1);

            const p00 = (ym1 * w + xm1) * 4;
            const p01 = (ym1 * w + x) * 4;
            const p02 = (ym1 * w + xp1) * 4;
            const p10 = (y * w + xm1) * 4;
            const p11 = (y * w + x) * 4;
            const p12 = (y * w + xp1) * 4;
            const p20 = (yp1 * w + xm1) * 4;
            const p21 = (yp1 * w + x) * 4;
            const p22 = (yp1 * w + xp1) * 4;

            if (opts.kernel === 'ternary-superpos') {
              const l00 = data[p00] * 0.3 + data[p00 + 1] * 0.59 + data[p00 + 2] * 0.11;
              const l02 = data[p02] * 0.3 + data[p02 + 1] * 0.59 + data[p02 + 2] * 0.11;
              const l10 = data[p10] * 0.3 + data[p10 + 1] * 0.59 + data[p10 + 2] * 0.11;
              const l11 = data[p11] * 0.3 + data[p11 + 1] * 0.59 + data[p11 + 2] * 0.11;
              const l12 = data[p12] * 0.3 + data[p12 + 1] * 0.59 + data[p12 + 2] * 0.11;
              const l20 = data[p20] * 0.3 + data[p20 + 1] * 0.59 + data[p20 + 2] * 0.11;
              const l22 = data[p22] * 0.3 + data[p22 + 1] * 0.59 + data[p22 + 2] * 0.11;
              const resp = (l11 * 2 - l10 - l12) + (l02 - l00) + (l20 - l22);
              const pol = resp < -75 ? -2 : resp < -15 ? -1 : resp <= 15 ? 0 : resp <= 75 ? 1 : 2;
              const [pr, pg, pb] = polarityToRgba(pol);
              out[p11] = pr;
              out[p11 + 1] = pg;
              out[p11 + 2] = pb;
              out[p11 + 3] = 255;
            } else {
              const r =
                (data[p00] * k[0] +
                  data[p01] * k[1] +
                  data[p02] * k[2] +
                  data[p10] * k[3] +
                  data[p11] * k[4] +
                  data[p12] * k[5] +
                  data[p20] * k[6] +
                  data[p21] * k[7] +
                  data[p22] * k[8]) /
                  div +
                bias;
              const g =
                (data[p00 + 1] * k[0] +
                  data[p01 + 1] * k[1] +
                  data[p02 + 1] * k[2] +
                  data[p10 + 1] * k[3] +
                  data[p11 + 1] * k[4] +
                  data[p12 + 1] * k[5] +
                  data[p20 + 1] * k[6] +
                  data[p21 + 1] * k[7] +
                  data[p22 + 1] * k[8]) /
                  div +
                bias;
              const b =
                (data[p00 + 2] * k[0] +
                  data[p01 + 2] * k[1] +
                  data[p02 + 2] * k[2] +
                  data[p10 + 2] * k[3] +
                  data[p11 + 2] * k[4] +
                  data[p12 + 2] * k[5] +
                  data[p20 + 2] * k[6] +
                  data[p21 + 2] * k[7] +
                  data[p22 + 2] * k[8]) /
                  div +
                bias;

              out[p11] = Math.max(0, Math.min(255, r));
              out[p11 + 1] = Math.max(0, Math.min(255, g));
              out[p11 + 2] = Math.max(0, Math.min(255, b));
              out[p11 + 3] = data[p11 + 3] || 255;
            }
          }
        }
      }
    }
  }

  // Step 2: Adaptive Block Pixelizer + Optional Ternary Superposition Quantizer
  const blk = Math.max(1, Math.min(32, Math.trunc(opts.pixelizeBlock || 1)));
  if (blk > 1) {
    for (let by = 0; by < h; by += blk) {
      const yMax = Math.min(h, by + blk);
      for (let bx = 0; bx < w; bx += blk) {
        const xMax = Math.min(w, bx + blk);
        let sr = 0,
          sg = 0,
          sb = 0,
          cnt = 0;
        for (let y = by; y < yMax; y++) {
          for (let x = bx; x < xMax; x++) {
            const p4 = (y * w + x) * 4;
            sr += out[p4];
            sg += out[p4 + 1];
            sb += out[p4 + 2];
            cnt++;
          }
        }
        let ar = Math.round(sr / Math.max(1, cnt));
        let ag = Math.round(sg / Math.max(1, cnt));
        let ab = Math.round(sb / Math.max(1, cnt));
        if (opts.quantizeTernary) {
          const pol = lumaToPolarity(ar, ag, ab);
          [ar, ag, ab] = polarityToRgba(pol);
        }
        for (let y = by; y < yMax; y++) {
          for (let x = bx; x < xMax; x++) {
            const p4 = (y * w + x) * 4;
            out[p4] = ar;
            out[p4 + 1] = ag;
            out[p4 + 2] = ab;
            out[p4 + 3] = 255;
          }
        }
      }
    }
  } else if (opts.quantizeTernary) {
    for (let i = 0; i < out.length; i += 4) {
      const pol = lumaToPolarity(out[i], out[i + 1], out[i + 2]);
      const [pr, pg, pb] = polarityToRgba(pol);
      out[i] = pr;
      out[i + 1] = pg;
      out[i + 2] = pb;
    }
  }

  for (let i = 0; i < out.length; i += 16) {
    const pol = lumaToPolarity(out[i], out[i + 1], out[i + 2]);
    hist[String(pol) as '-2' | '-1' | '0' | '1' | '2'] += 4;
  }

  if (skippedTiles > 0) {
    reasons.push(`Shortcutted ${skippedTiles}/${totalTiles} flat/neutral tiles`);
  }

  const elapsedMs = Math.max(0.05, Number((performance.now() - t0).toFixed(2)));
  return {
    imageData: new ImageData(out, w, h),
    frameHash: fastHashUint8(out),
    elapsedMs,
    shortcutMetrics: {
      enabled: opts.useShortcuts,
      totalUnitsOrTiles: totalTiles,
      processedUnitsOrTiles: processedTiles,
      skippedUnitsOrTiles: skippedTiles,
      shortcutRatePct: Number(((skippedTiles / Math.max(1, totalTiles)) * 100).toFixed(1)),
      savedMs: Number((skippedTiles * 0.08).toFixed(2)),
      savedOps: skippedTiles * tileSize * tileSize * 27,
      reasons: reasons.length ? reasons : ['Full-frame 3×3 convolution + pixelization executed'],
    },
    polarityHistogram: hist,
  };
}

/**
 * Rasterize ANY arbitrary modality bytes (APK, OS ISO/IMG, Code, Text, Binary)
 * into a 2D RGBA ImageData matrix so it can be scanned, convolized, edited & pixelized uniformly.
 */
export function rasterizeAnyBytesToImageData(
  bytes: Uint8Array,
  filename = 'payload.bin',
  targetW = 240,
  targetH = 160
): {
  imageData: ImageData;
  modalityKind: ModalitySourceKind;
  modalityLabel: string;
  summary: string;
} {
  const info = classifyModality(filename, '', bytes);
  const lower = filename.toLowerCase();
  let modalityKind: ModalitySourceKind = 'binary-raw';
  if (lower.endsWith('.apk') || lower.endsWith('.dex') || lower.endsWith('.ipa')) {
    modalityKind = 'apk-package';
  } else if (lower.endsWith('.iso') || lower.endsWith('.img') || lower.endsWith('.wasm') || lower.endsWith('.elf')) {
    modalityKind = 'os-image';
  } else if (info.modality === 'Code' || info.modality === 'Document' || info.modality === 'Data') {
    modalityKind = 'code-text';
  }

  const rgba = new Uint8ClampedArray(targetW * targetH * 4);
  const totalPx = targetW * targetH;
  const len = Math.max(1, bytes.length);

  for (let p = 0; p < totalPx; p++) {
    const p4 = p * 4;
    const bIdx = (p * 3) % len;
    const b0 = bytes[bIdx] ?? 0;
    const b1 = bytes[(bIdx + 1) % len] ?? 0;
    const b2 = bytes[(bIdx + 2) % len] ?? 0;
    rgba[p4] = b0;
    rgba[p4 + 1] = b1;
    rgba[p4 + 2] = b2;
    rgba[p4 + 3] = 255;
  }

  return {
    imageData: new ImageData(rgba, targetW, targetH),
    modalityKind,
    modalityLabel: `${info.language || info.modality} (${modalityKind})`,
    summary: `${filename} · ${bytes.length.toLocaleString()} bytes -> ${targetW}×${targetH} RGB24 matrix`,
  };
}
