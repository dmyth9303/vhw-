import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, Pause, Layers, Palette } from 'lucide-react';
import {
  ASSET_ROLE_META,
  codeToRole,
  VoxelCubeArchive,
} from '../engine/pixelMapper';

interface VoxelCubeCanvasProps {
  cube: VoxelCubeArchive;
}

export const VoxelCubeCanvas: React.FC<VoxelCubeCanvasProps> = ({ cube }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [colorMode, setColorMode] = useState<'rgb' | 'role'>('rgb');
  const [sliceZ, setSliceZ] = useState<number>(0); // 0 = all layers, 1..dimZ = single Z layer
  const rotRef = useRef<{ yaw: number; pitch: number; zoom: number }>({
    yaw: 0.62,
    pitch: 0.44,
    zoom: 1.0,
  });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  useEffect(() => {
    setSliceZ((prev) => (prev > cube.dimZ ? 0 : prev));
  }, [cube.dimZ]);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#070A10';
          ctx.fillRect(0, 0, w, h);

          if (autoOrbit && !dragRef.current.active) {
            rotRef.current.yaw += 0.008;
          }

          const { yaw, pitch, zoom } = rotRef.current;
          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          const cosP = Math.cos(pitch);
          const sinP = Math.sin(pitch);

          const maxDim = Math.max(cube.dimX, cube.dimY, cube.dimZ, 1);
          const scaleBase = (Math.min(w, h) * 0.44 * zoom) / (maxDim * 0.52);
          const camDist = maxDim * 2.55;
          const cx = w * 0.5;
          const cy = h * 0.52;

          const project = (vx: number, vy: number, vz: number) => {
            const x0 = vx - (cube.dimX - 1) * 0.5;
            const y0 = vy - (cube.dimY - 1) * 0.5;
            const z0 = vz - (cube.dimZ - 1) * 0.5;
            const x1 = x0 * cosY - z0 * sinY;
            const z1 = x0 * sinY + z0 * cosY;
            const y2 = y0 * cosP - z1 * sinP;
            const z2 = y0 * sinP + z1 * cosP;
            const depth = camDist + z2;
            const persp = depth > 1 ? camDist / depth : 1;
            return {
              sx: cx + x1 * scaleBase * persp,
              sy: cy - y2 * scaleBase * persp,
              depth: z2,
              persp,
            };
          };

          // Subtle wireframe bounding cage
          const corners = [
            project(-0.5, -0.5, -0.5),
            project(cube.dimX - 0.5, -0.5, -0.5),
            project(cube.dimX - 0.5, cube.dimY - 0.5, -0.5),
            project(-0.5, cube.dimY - 0.5, -0.5),
            project(-0.5, -0.5, cube.dimZ - 0.5),
            project(cube.dimX - 0.5, -0.5, cube.dimZ - 0.5),
            project(cube.dimX - 0.5, cube.dimY - 0.5, cube.dimZ - 0.5),
            project(-0.5, cube.dimY - 0.5, cube.dimZ - 0.5),
          ];
          const edges: [number, number][] = [
            [0, 1], [1, 2], [2, 3], [3, 0],
            [4, 5], [5, 6], [6, 7], [7, 4],
            [0, 4], [1, 5], [2, 6], [3, 7],
          ];
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (const [a, b] of edges) {
            ctx.moveTo(corners[a].sx, corners[a].sy);
            ctx.lineTo(corners[b].sx, corners[b].sy);
          }
          ctx.stroke();

          // Highlight active Z-slice plane if slicing
          if (sliceZ > 0) {
            const zPlane = sliceZ - 1;
            const sq = [
              project(-0.5, -0.5, zPlane),
              project(cube.dimX - 0.5, -0.5, zPlane),
              project(cube.dimX - 0.5, cube.dimY - 0.5, zPlane),
              project(-0.5, cube.dimY - 0.5, zPlane),
            ];
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(sq[0].sx, sq[0].sy);
            ctx.lineTo(sq[1].sx, sq[1].sy);
            ctx.lineTo(sq[2].sx, sq[2].sy);
            ctx.lineTo(sq[3].sx, sq[3].sy);
            ctx.closePath();
            ctx.stroke();
          }

          // Collect visible voxels (graceful stride sampling for very large archives)
          const layerSize = cube.dimX * cube.dimY;
          const totalUsed = cube.usedVoxels;
          const startIdx = sliceZ > 0 ? (sliceZ - 1) * layerSize : 0;
          const endIdx =
            sliceZ > 0
              ? Math.min(totalUsed, sliceZ * layerSize)
              : totalUsed;
          const visibleCount = Math.max(0, endIdx - startIdx);
          const maxRender = 9500;
          const step = visibleCount > maxRender ? Math.ceil(visibleCount / maxRender) : 1;

          const pts: Array<{
            sx: number;
            sy: number;
            depth: number;
            size: number;
            r: number;
            g: number;
            b: number;
          }> = [];

          const basePtSize = Math.max(
            1.6,
            Math.min(9.5, (scaleBase * (sliceZ > 0 ? 0.72 : 0.58)))
          );

          for (let i = startIdx; i < endIdx; i += step) {
            const z = Math.floor(i / layerSize);
            const rem = i - z * layerSize;
            const y = Math.floor(rem / cube.dimX);
            const x = rem - y * cube.dimX;
            const p = project(x, y, z);

            let r = cube.rgb[i * 3];
            let g = cube.rgb[i * 3 + 1];
            let b = cube.rgb[i * 3 + 2];

            if (colorMode === 'role') {
              const role = codeToRole(cube.roleMap[i]);
              if (role === 'header') {
                r = 248; g = 250; b = 252;
              } else {
                const tint = ASSET_ROLE_META[role].rgb;
                r = Math.round(r * 0.28 + tint[0] * 0.72);
                g = Math.round(g * 0.28 + tint[1] * 0.72);
                b = Math.round(b * 0.28 + tint[2] * 0.72);
              }
            }

            pts.push({
              sx: p.sx,
              sy: p.sy,
              depth: p.depth,
              size: basePtSize * p.persp,
              r,
              g,
              b,
            });
          }

          // Painter's sort back-to-front
          pts.sort((a, b) => b.depth - a.depth);

          for (let i = 0; i < pts.length; i++) {
            const pt = pts[i];
            ctx.fillStyle = `rgb(${pt.r},${pt.g},${pt.b})`;
            const half = pt.size * 0.5;
            ctx.fillRect(pt.sx - half, pt.sy - half, pt.size, pt.size);
          }

          // Minimal corner caption
          ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
          ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
          const sliceLabel = sliceZ === 0 ? `ALL Z (1..${cube.dimZ})` : `Z-SLICE ${sliceZ}/${cube.dimZ}`;
          const sampleLabel = step > 1 ? ` · preview 1:${step}` : '';
          ctx.fillText(
            `${cube.dimX}×${cube.dimY}×${cube.dimZ} voxels · ${cube.usedVoxels.toLocaleString()} RGB${sampleLabel} · ${sliceLabel}`,
            10,
            h - 10
          );
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [cube, autoOrbit, colorMode, sliceZ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    rotRef.current.yaw += dx * 0.01;
    rotRef.current.pitch = Math.max(
      -1.35,
      Math.min(1.35, rotRef.current.pitch + dy * 0.01)
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    rotRef.current.zoom = Math.max(0.55, Math.min(2.6, rotRef.current.zoom * factor));
  };

  return (
    <div className="space-y-2.5">
      <div className="bg-[#070A10] border border-[#1E2738] rounded-lg overflow-hidden relative">
        <canvas
          ref={canvasRef}
          width={560}
          height={310}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className="w-full h-[270px] sm:h-[300px] block cursor-grab active:cursor-grabbing select-none touch-none"
        />
        <div className="absolute top-2 right-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setColorMode((m) => (m === 'rgb' ? 'role' : 'rgb'))}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-[#10151F]/90 hover:bg-[#161E2E] text-slate-200 border border-[#1E2738] inline-flex items-center gap-1"
          >
            <Palette className="w-3 h-3 text-cyan-400" />
            {colorMode === 'rgb' ? 'True RGB' : 'Role Map'}
          </button>
          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-[#10151F]/90 hover:bg-[#161E2E] text-slate-200 border border-[#1E2738] inline-flex items-center gap-1"
          >
            {autoOrbit ? (
              <>
                <Pause className="w-3 h-3 text-amber-400" /> Pause
              </>
            ) : (
              <>
                <RotateCw className="w-3 h-3 text-emerald-400" /> Orbit
              </>
            )}
          </button>
        </div>
        <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#10151F]/85 border border-[#1E2738] text-[10px] font-mono text-slate-400">
          Drag to orbit · Scroll to zoom
        </div>
      </div>

      {/* Z-Layer Depth Slicer */}
      <div className="flex flex-wrap items-center gap-3 px-2.5 py-2 rounded-lg bg-[#070A10] border border-[#1E2738] text-[11px]">
        <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
          <Layers className="w-3.5 h-3.5 text-emerald-400" />
          Z-Slice
        </span>
        <input
          type="range"
          min={0}
          max={cube.dimZ}
          value={sliceZ}
          onChange={(e) => setSliceZ(Number(e.target.value))}
          className="flex-1 min-w-[140px] accent-cyan-400 cursor-pointer"
          aria-label="Voxel Z-layer depth slice"
        />
        <span className="font-mono text-cyan-300 w-24 text-right">
          {sliceZ === 0 ? `All (${cube.dimZ})` : `Layer ${sliceZ} / ${cube.dimZ}`}
        </span>
        {sliceZ > 0 && (
          <button
            type="button"
            onClick={() => setSliceZ(0)}
            className="px-2 py-0.5 rounded text-[10px] bg-[#161E2E] text-slate-200 border border-[#1E2738] hover:bg-[#1E2738]"
          >
            Show All
          </button>
        )}
      </div>
    </div>
  );
};
