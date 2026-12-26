import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepBack,
  StepForward,
  Crosshair,
  Layers,
} from 'lucide-react';
import { evaluateAbsolutePixelRule, PixelCell } from '../engine/vhwRuntime';
import { OmniLiveStudio } from './OmniLiveStudio';

interface StackedScreenViewportProps {
  programCells?: PixelCell[];
  onEmitProgramCells?: (cells: PixelCell[]) => void;
  onExportBytesToMapper?: (name: string, bytes: Uint8Array) => void;
}

export const StackedScreenViewport: React.FC<StackedScreenViewportProps> = ({
  programCells = [],
  onEmitProgramCells,
  onExportBytesToMapper,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [layers, setLayers] = useState(8);
  const [dimensions, setDimensions] = useState(256);
  const [gridDensity, setGridDensity] = useState(9);
  const [tick, setTick] = useState(0);
  const [playDirection, setPlayDirection] = useState<1 | -1 | 0>(1);
  const [showLinks, setShowLinks] = useState(true);
  const [modeView, setModeView] = useState<'omni' | '3d' | 'image' | 'video'>('omni');
  const [fps, setFps] = useState(60);
  const [probe, setProbe] = useState<PixelCell>(() =>
    evaluateAbsolutePixelRule(0, 512000, 384000, 256, 0)
  );
  const [customCoord, setCustomCoord] = useState({ layer: 2, x: 420192, y: 881024 });

  const camRef = useRef({ yaw: 0.58, pitch: 0.36, dist: 640 });
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const tickRef = useRef(0);
  const dirRef = useRef<1 | -1 | 0>(1);

  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);

  useEffect(() => {
    dirRef.current = playDirection;
  }, [playDirection]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let frameCounter = 0;
    let lastFpsTime = performance.now();

    const project = (x: number, y: number, z: number, w: number, h: number) => {
      const { yaw, pitch, dist } = camRef.current;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      const rx = x * cy - z * sy;
      const rz0 = x * sy + z * cy;
      const ry = y * cp - rz0 * sp;
      const rz = y * sp + rz0 * cp + dist;
      const scale = 580 / Math.max(90, rz);

      return {
        sx: w / 2 + rx * scale,
        sy: h / 2 + ry * scale,
        scale,
        z: rz,
      };
    };

    const render = () => {
      if (dirRef.current !== 0) {
        let next = tickRef.current + dirRef.current * 0.35;
        if (next > 120) next = -120;
        if (next < -120) next = 120;
        tickRef.current = next;
        if (frameCounter % 3 === 0) {
          setTick(Math.round(next));
        }
      }

      if (!dragRef.current.active && modeView === '3d') {
        camRef.current.yaw += 0.0022;
      }

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.max(320, Math.floor(rect.width * dpr));
      const targetH = Math.max(240, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const currentTick = Math.round(tickRef.current);

      ctx.fillStyle = '#070A10';
      ctx.fillRect(0, 0, w, h);

      // Subtle origin inside-out radial glow
      const origin = project(0, 0, 0, w, h);
      const radGrad = ctx.createRadialGradient(
        origin.sx,
        origin.sy,
        2,
        origin.sx,
        origin.sy,
        Math.min(w, h) * 0.34
      );
      radGrad.addColorStop(0, 'rgba(6, 182, 212, 0.22)');
      radGrad.addColorStop(0.45, 'rgba(16, 185, 129, 0.06)');
      radGrad.addColorStop(1, 'rgba(7, 10, 16, 0)');
      ctx.fillStyle = radGrad;
      ctx.fillRect(0, 0, w, h);

      const spacing = modeView === 'image' ? 10 : 42;
      const halfSpan = 165;
      const nodes: Array<{
        sx: number;
        sy: number;
        scale: number;
        z: number;
        cell: PixelCell;
        isProgram: boolean;
      }> = [];

      const layerAnchors: Array<{ sx: number; sy: number }[]> = [];

      for (let L = 0; L < layers; L++) {
        const z = (L - (layers - 1) / 2) * spacing;
        const corners = [
          project(-halfSpan, -110, z, w, h),
          project(halfSpan, -110, z, w, h),
          project(halfSpan, 110, z, w, h),
          project(-halfSpan, 110, z, w, h),
        ];

        ctx.beginPath();
        ctx.moveTo(corners[0].sx, corners[0].sy);
        for (let k = 1; k < 4; k++) ctx.lineTo(corners[k].sx, corners[k].sy);
        ctx.closePath();
        ctx.fillStyle = 'rgba(16, 26, 44, 0.16)';
        ctx.fill();
        ctx.strokeStyle =
          L === Math.abs(currentTick) % layers
            ? 'rgba(6, 182, 212, 0.65)'
            : 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1.2 * dpr;
        ctx.stroke();

        const anchorsForLayer: { sx: number; sy: number }[] = [];
        const halfG = Math.floor(gridDensity / 2);
        for (let gx = -halfG; gx <= halfG; gx++) {
          for (let gy = -Math.max(1, halfG - 1); gy <= Math.max(1, halfG - 1); gy++) {
            const vx = (gx + 500) * 1000;
            const vy = (gy + 500) * 1000;
            const cell = evaluateAbsolutePixelRule(L, vx, vy, dimensions, currentTick);
            const px3d = (gx / Math.max(1, halfG)) * (halfSpan - 24);
            const py3d = (gy / Math.max(1, halfG)) * 90;
            const p = project(px3d, py3d, z, w, h);
            nodes.push({ ...p, cell, isProgram: false });
            if (Math.abs(gx) <= 1 && Math.abs(gy) <= 1) {
              anchorsForLayer.push({ sx: p.sx, sy: p.sy });
            }
          }
        }
        layerAnchors.push(anchorsForLayer);
      }

      // Overlay active cells written by the VHW Language program
      for (const pc of programCells) {
        const L = Math.abs(pc.layer) % layers;
        const z = (L - (layers - 1) / 2) * spacing;
        const px3d = ((pc.x % 260) - 130);
        const py3d = ((pc.y % 180) - 90);
        const p = project(px3d, py3d, z, w, h);
        nodes.push({ ...p, cell: pc, isProgram: true });
      }

      // Cross-dimensional inside-out interconnect lines
      if (showLinks && layerAnchors.length > 1) {
        ctx.lineWidth = 0.8 * dpr;
        for (let L = 0; L < layerAnchors.length - 1; L++) {
          const curA = layerAnchors[L];
          const nxtA = layerAnchors[L + 1];
          for (let k = 0; k < Math.min(curA.length, nxtA.length); k++) {
            ctx.strokeStyle =
              k % 2 === 0 ? 'rgba(6, 182, 212, 0.18)' : 'rgba(245, 158, 11, 0.14)';
            ctx.beginPath();
            ctx.moveTo(origin.sx, origin.sy);
            ctx.lineTo(curA[k].sx, curA[k].sy);
            ctx.lineTo(nxtA[k].sx, nxtA[k].sy);
            ctx.stroke();
          }
        }
      }

      // Painter's sort back-to-front
      nodes.sort((a, b) => b.z - a.z);
      for (const n of nodes) {
        const radius = (n.isProgram ? 5.2 : 2.8) * n.scale * dpr;
        ctx.fillStyle = `rgba(${n.cell.r}, ${n.cell.g}, ${n.cell.b}, ${
          n.isProgram ? 0.98 : 0.85
        })`;
        ctx.beginPath();
        ctx.arc(n.sx, n.sy, Math.max(1.5, radius), 0, Math.PI * 2);
        ctx.fill();
        if (n.isProgram) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2 * dpr;
          ctx.stroke();
        }
      }

      // Inner origin singularity marker
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(origin.sx, origin.sy, 4.5 * origin.scale * dpr, 0, Math.PI * 2);
      ctx.fill();

      frameCounter++;
      const now = performance.now();
      if (now - lastFpsTime >= 500) {
        setFps(Math.round((frameCounter * 1000) / (now - lastFpsTime)));
        frameCounter = 0;
        lastFpsTime = now;
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [layers, dimensions, gridDensity, showLinks, modeView, programCells]);

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      camRef.current.yaw += dx * 0.007;
      camRef.current.pitch = Math.max(-1.25, Math.min(1.25, camRef.current.pitch + dy * 0.007));
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const vx = Math.round(((e.clientX - rect.left) / rect.width) * 1_000_000);
    const vy = Math.round(((e.clientY - rect.top) / rect.height) * 1_000_000);
    const activeLayer = Math.abs(tick) % layers;
    setProbe(evaluateAbsolutePixelRule(activeLayer, vx, vy, dimensions, tick));
  };

  const evaluateManualPoint = () => {
    setProbe(
      evaluateAbsolutePixelRule(
        customCoord.layer,
        customCoord.x,
        customCoord.y,
        dimensions,
        tick
      )
    );
  };

  const virtualTotalPixels = (BigInt(1_000_000_000_000) * BigInt(layers))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const polarityLabel = (p: number) => {
    if (p <= -2) return '-2 (Deep Negative)';
    if (p === -1) return '-1 (Negative)';
    if (p === 0) return '0 (Balanced Zero)';
    if (p === 1) return '+1 (Positive)';
    return '+2 (Peak Positive)';
  };

  return (
    <div className="space-y-4">
      {/* Top Viewport Mode Selector */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <Layers className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-[#E6EDF7]">
            3D Matrix &amp; Omni-Canvas Viewport
          </span>
          <span className="text-slate-500 font-mono hidden sm:inline">
            · {programCells.length} active canvas cells
          </span>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-[#090C12] border border-[#1E2738] rounded-lg">
          {(['omni', '3d', 'image', 'video'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setModeView(m)}
              className={`py-1 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                modeView === m
                  ? 'bg-[#161E2E] text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m === 'omni'
                ? 'Omni Scanner & Editor'
                : m === '3d'
                ? '3D Stack'
                : m === 'image'
                ? 'Image Plane'
                : 'Video Scrub'}
            </button>
          ))}
        </div>
      </div>

      {modeView === 'omni' && (
        <OmniLiveStudio
          onEmitProgramCells={onEmitProgramCells}
          onExportBytesToMapper={onExportBytesToMapper}
        />
      )}

      <div className={`grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 ${modeView === 'omni' ? 'hidden' : ''}`}>
      {/* Left Control Column */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-[#1E2738] pb-3">
          <h2 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>Substrate Controls</span>
          </h2>
          <span className="font-mono text-xs text-slate-400 tabular-nums">{fps} fps</span>
        </div>

        {/* Sliders */}
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Transparent Screens</span>
              <span className="font-mono text-slate-200 tabular-nums">{layers} layers</span>
            </div>
            <input
              type="range"
              min={3}
              max={16}
              value={layers}
              onChange={(e) => setLayers(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Interconnected Dimensions</span>
              <span className="font-mono text-slate-200 tabular-nums">{dimensions} D</span>
            </div>
            <input
              type="range"
              min={4}
              max={1024}
              step={4}
              value={dimensions}
              onChange={(e) => setDimensions(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Lattice Sample Density</span>
              <span className="font-mono text-slate-200 tabular-nums">{gridDensity}x{gridDensity}</span>
            </div>
            <input
              type="range"
              min={5}
              max={15}
              step={2}
              value={gridDensity}
              onChange={(e) => setGridDensity(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>

          <label className="flex items-center justify-between text-xs text-slate-300 pt-1 cursor-pointer">
            <span>Render Inside-Out Cross-Links</span>
            <input
              type="checkbox"
              checked={showLinks}
              onChange={(e) => setShowLinks(e.target.checked)}
              className="accent-cyan-500"
            />
          </label>
        </div>

        {/* Exact Coordinate Point Probe */}
        <div className="border-t border-[#1E2738] pt-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
              Exact Rule Inspector
            </span>
            <button
              onClick={evaluateManualPoint}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-medium whitespace-nowrap shrink-0"
            >
              Evaluate Point
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Screen</label>
              <input
                type="number"
                min={0}
                max={layers - 1}
                value={customCoord.layer}
                onChange={(e) => setCustomCoord({ ...customCoord, layer: Number(e.target.value) })}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">X Coord</label>
              <input
                type="number"
                value={customCoord.x}
                onChange={(e) => setCustomCoord({ ...customCoord, x: Number(e.target.value) })}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Y Coord</label>
              <input
                type="number"
                value={customCoord.y}
                onChange={(e) => setCustomCoord({ ...customCoord, y: Number(e.target.value) })}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 font-mono text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs space-y-1.5 tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-400">Coord</span>
              <span className="text-slate-200">
                L{probe.layer} · ({probe.x.toLocaleString()}, {probe.y.toLocaleString()})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Superposition</span>
              <span className="text-cyan-300 font-semibold">{polarityLabel(probe.polarity)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">RGBA Color</span>
              <span className="flex items-center gap-2 text-slate-200">
                <span
                  className="inline-block w-3 h-3 rounded-sm border border-white/20"
                  style={{ backgroundColor: `rgb(${probe.r},${probe.g},${probe.b})` }}
                />
                ({probe.r}, {probe.g}, {probe.b}, {probe.a})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Rule Key</span>
              <span className="text-slate-300">{probe.ruleTag}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Main Canvas + Time-Machine Scrubber */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#E6EDF7]">
              Stacked Transparent Pixel Substrate
            </h3>
            <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
              Virtual Capacity: {virtualTotalPixels} pixels · Drag to orbit · Wheel to zoom
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
            <span>-2/-1 Negative</span>
            <span aria-hidden="true">·</span>
            <span>0 Balanced</span>
            <span aria-hidden="true">·</span>
            <span>+1/+2 Positive</span>
          </div>
        </div>

        <div className="relative flex-1 min-h-[430px] rounded-lg overflow-hidden border border-[#1E2738]">
          <canvas
            ref={canvasRef}
            onMouseDown={(e) => {
              dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
            }}
            onMouseUp={() => {
              dragRef.current.active = false;
            }}
            onMouseLeave={() => {
              dragRef.current.active = false;
            }}
            onMouseMove={handleCanvasMove}
            onWheel={(e) => {
              e.preventDefault();
              camRef.current.dist = Math.max(260, Math.min(1250, camRef.current.dist + e.deltaY * 0.4));
            }}
            className="w-full h-full min-h-[430px] cursor-crosshair block"
          />
        </div>

        {/* Playable Forward / Reverse Time-Machine Bar */}
        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPlayDirection(-1)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 border ${
                  playDirection === -1
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                    : 'bg-[#10151F] text-slate-300 border-[#1E2738] hover:border-slate-500'
                }`}
              >
                <StepBack className="w-3.5 h-3.5" />
                <span>Play Reverse</span>
              </button>

              <button
                onClick={() => setPlayDirection(playDirection === 0 ? 1 : 0)}
                className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 bg-[#10151F] text-slate-200 border border-[#1E2738] hover:border-cyan-500/40"
              >
                {playDirection === 0 ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 text-slate-300" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                onClick={() => setPlayDirection(1)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 border ${
                  playDirection === 1
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'bg-[#10151F] text-slate-300 border-[#1E2738] hover:border-slate-500'
                }`}
              >
                <StepForward className="w-3.5 h-3.5" />
                <span>Play Forward</span>
              </button>

              <button
                onClick={() => {
                  setPlayDirection(0);
                  setTick(0);
                  tickRef.current = 0;
                }}
                className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 bg-[#10151F] text-slate-300 border border-[#1E2738] hover:border-slate-500"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Seek 0</span>
              </button>
            </div>

            <div className="font-mono text-xs text-slate-300 tabular-nums">
              Time-Machine Tick: <span className="text-cyan-300 font-semibold">{tick >= 0 ? `+${tick}` : tick}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">-120</span>
            <input
              type="range"
              min={-120}
              max={120}
              value={tick}
              onChange={(e) => {
                setPlayDirection(0);
                const val = Number(e.target.value);
                setTick(val);
                tickRef.current = val;
              }}
              className="flex-1 accent-cyan-500"
            />
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">+120</span>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
