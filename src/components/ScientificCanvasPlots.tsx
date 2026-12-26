import React, { useEffect, useRef } from 'react';
import type {
  ControlSystemResult,
  FemTrussResult,
  HeatPde1DResult,
  LorenzRk45Result,
} from '../engine/advancedMathSciEngine';
import type { RooflineModelResult } from '../engine/advancedCodeArchSecEngine';

function setupHiDpiCanvas(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#090C12';
  ctx.fillRect(0, 0, w, h);
  return ctx;
}

export const LorenzAttractorCanvas: React.FC<{ data: LorenzRk45Result }> = ({ data }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = 520;
    const h = 220;
    const ctx = setupHiDpiCanvas(c, w, h);
    if (!ctx || data.points.length < 2) return;

    const pad = 26;
    const xs = data.points.map((p) => p.x);
    const zs = data.points.map((p) => p.z);
    const minX = Math.min(...xs) - 2;
    const maxX = Math.max(...xs) + 2;
    const minZ = Math.min(...zs) - 2;
    const maxZ = Math.max(...zs) + 2;

    const mapX = (x: number) => pad + ((x - minX) / (maxX - minX || 1)) * (w - pad * 2);
    const mapZ = (z: number) => h - pad - ((z - minZ) / (maxZ - minZ || 1)) * (h - pad * 2);

    // Subtle coordinate grid
    ctx.strokeStyle = '#1A2333';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const gx = pad + ((w - pad * 2) * i) / 4;
      const gy = pad + ((h - pad * 2) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, pad);
      ctx.lineTo(gx, h - pad);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(w - pad, gy);
      ctx.stroke();
    }

    // Phase trajectory (x vs z) colored by time progression
    const n = data.points.length;
    ctx.lineWidth = 1.4;
    for (let i = 1; i < n; i++) {
      const ratio = i / n;
      ctx.strokeStyle = ratio < 0.5 ? '#22d3ee' : '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(mapX(data.points[i - 1].x), mapZ(data.points[i - 1].z));
      ctx.lineTo(mapX(data.points[i].x), mapZ(data.points[i].z));
      ctx.stroke();
    }

    // Labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`Phase Portrait x–z · RK45 (${data.acceptedSteps} steps) · MLE λ=${data.estimatedLyapunov}`, pad, 14);
    ctx.fillText(`x ∈ [${minX.toFixed(0)}, ${maxX.toFixed(0)}]`, w - 128, h - 8);
  }, [data]);

  return (
    <canvas
      ref={ref}
      data-testid="lorenz-canvas"
      className="w-full h-[220px] rounded-lg border border-[#1E2738] block"
    />
  );
};

export const HeatPdeCanvas: React.FC<{ data: HeatPde1DResult }> = ({ data }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = 520;
    const h = 190;
    const ctx = setupHiDpiCanvas(c, w, h);
    if (!ctx || data.xGrid.length < 2) return;

    const pad = 26;
    const maxY = Math.max(1.05, ...data.initialU, ...data.finalU.map((v) => Math.min(2, Math.abs(v))));
    const mapX = (idx: number) => pad + (idx / (data.xGrid.length - 1)) * (w - pad * 2);
    const mapY = (val: number) => {
      const clamped = Math.max(-0.2, Math.min(maxY, val));
      return h - pad - (clamped / maxY) * (h - pad * 2);
    };

    ctx.strokeStyle = '#1A2333';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const gy = pad + ((h - pad * 2) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(w - pad, gy);
      ctx.stroke();
    }

    const drawCurve = (vals: number[], color: string, dashed = false) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = dashed ? 1.2 : 2;
      if (dashed) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      vals.forEach((v, i) => {
        const px = mapX(i);
        const py = mapY(v);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    };

    drawCurve(data.initialU, '#64748b', true);
    drawCurve(data.midU, '#f59e0b', false);
    drawCurve(data.finalU, data.stable ? '#22d3ee' : '#f43f5e', false);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      `1D Heat PDE (${data.method}) · CFL r=${data.cflNumber} · ${data.stable ? 'STABLE' : 'UNSTABLE'}`,
      pad,
      14
    );
    ctx.fillStyle = '#64748b';
    ctx.fillText('t=0 (dashed)', pad, h - 7);
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('t=T/2', pad + 90, h - 7);
    ctx.fillStyle = data.stable ? '#22d3ee' : '#f43f5e';
    ctx.fillText('t=T (final)', pad + 145, h - 7);
  }, [data]);

  return (
    <canvas
      ref={ref}
      data-testid="pde-canvas"
      className="w-full h-[190px] rounded-lg border border-[#1E2738] block"
    />
  );
};

export const ControlStepCanvas: React.FC<{ data: ControlSystemResult }> = ({ data }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = 520;
    const h = 210;
    const ctx = setupHiDpiCanvas(c, w, h);
    if (!ctx || data.stepResponse.length < 2) return;

    const pad = 28;
    const maxT = data.stepResponse[data.stepResponse.length - 1].t || 1;
    const maxY = Math.max(1.35, ...data.stepResponse.map((p) => Math.min(2.5, p.y)));
    const mapX = (t: number) => pad + (t / maxT) * (w - pad * 2);
    const mapY = (y: number) => h - pad - (Math.max(-0.2, Math.min(maxY, y)) / maxY) * (h - pad * 2);

    // Reference r = 1.0 + +/-2% settling corridor
    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.fillRect(pad, mapY(1.02), w - pad * 2, mapY(0.98) - mapY(1.02));

    ctx.strokeStyle = '#334155';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad, mapY(1.0));
    ctx.lineTo(w - pad, mapY(1.0));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = data.stable ? '#10b981' : '#f43f5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.stepResponse.forEach((pt, idx) => {
      const px = mapX(pt.t);
      const py = mapY(pt.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      `Closed-Loop Step y(t) · Overshoot ${data.overshootPct}% · Rise ${data.riseTimeSec}s · PM ${data.phaseMarginDeg}°`,
      pad,
      14
    );
    ctx.fillText(`t ∈ [0, ${maxT.toFixed(1)}s]`, w - 95, h - 8);
  }, [data]);

  return (
    <canvas
      ref={ref}
      data-testid="control-canvas"
      className="w-full h-[210px] rounded-lg border border-[#1E2738] block"
    />
  );
};

export const FemTrussCanvas: React.FC<{ data: FemTrussResult }> = ({ data }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = 520;
    const h = 200;
    const ctx = setupHiDpiCanvas(c, w, h);
    if (!ctx) return;

    const padX = 48;
    const padY = 36;
    const maxX = Math.max(...data.nodes.map((n) => n.x)) || 1;
    const maxY = Math.max(...data.nodes.map((n) => n.y)) || 1;
    const mapX = (x: number) => padX + (x / maxX) * (w - padX * 2);
    const mapY = (y: number) => h - padY - (y / maxY) * (h - padY * 2);

    // Exaggerate elastic deformation for engineering visibility
    const scaleDef = data.maxDisplacementMm > 0 ? Math.min(25, 16 / data.maxDisplacementMm) : 1;

    // Undeformed reference wireframe
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.2;
    for (const m of data.members) {
      const a = data.nodes[m.nodes[0]];
      const b = data.nodes[m.nodes[1]];
      ctx.beginPath();
      ctx.moveTo(mapX(a.x), mapY(a.y));
      ctx.lineTo(mapX(b.x), mapY(b.y));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Deformed truss colored by tension (cyan) vs compression (amber)
    ctx.lineWidth = 3;
    for (const m of data.members) {
      const a = data.nodes[m.nodes[0]];
      const b = data.nodes[m.nodes[1]];
      const ax = mapX(a.x) + a.uxMm * scaleDef;
      const ay = mapY(a.y) - a.uyMm * scaleDef;
      const bx = mapX(b.x) + b.uxMm * scaleDef;
      const by = mapY(b.y) - b.uyMm * scaleDef;
      ctx.strokeStyle = m.state === 'TENSION' ? '#22d3ee' : m.state === 'COMPRESSION' ? '#f59e0b' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`${m.axialForceKn > 0 ? '+' : ''}${m.axialForceKn}kN`, (ax + bx) / 2 - 22, (ay + by) / 2 - 5);
    }

    // Nodes
    for (const nd of data.nodes) {
      const nx = mapX(nd.x) + nd.uxMm * scaleDef;
      const ny = mapY(nd.y) - nd.uyMm * scaleDef;
      ctx.fillStyle = '#090C12';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      `2D FEM K·u=F · Cyan=Tension · Amber=Compression · Max δ=${data.maxDisplacementMm}mm · SF=${data.safetyFactorYield250Mpa}x`,
      16,
      15
    );
  }, [data]);

  return (
    <canvas
      ref={ref}
      data-testid="fem-canvas"
      className="w-full h-[200px] rounded-lg border border-[#1E2738] block"
    />
  );
};

export const RooflineCanvas: React.FC<{ data: RooflineModelResult }> = ({ data }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = 560;
    const h = 230;
    const ctx = setupHiDpiCanvas(c, w, h);
    if (!ctx) return;

    const pad = 34;
    const minLogX = -1; // 0.1 FLOP/B
    const maxLogX = 3; // 1000 FLOP/B
    const minLogY = 1; // 10 GFLOP/s
    const maxLogY = Math.ceil(Math.log10(data.peakGflops * 1.8));

    const mapX = (ai: number) => {
      const lx = Math.log10(Math.max(0.1, ai));
      return pad + ((lx - minLogX) / (maxLogX - minLogX)) * (w - pad * 2);
    };
    const mapY = (gf: number) => {
      const ly = Math.log10(Math.max(10, gf));
      return h - pad - ((ly - minLogY) / (maxLogY - minLogY || 1)) * (h - pad * 2);
    };

    // Log grid
    ctx.strokeStyle = '#1A2333';
    ctx.lineWidth = 1;
    for (let lx = minLogX; lx <= maxLogX; lx++) {
      const px = mapX(Math.pow(10, lx));
      ctx.beginPath();
      ctx.moveTo(px, pad);
      ctx.lineTo(px, h - pad);
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`10^${lx}`, px - 10, h - 10);
    }

    // Ridge vertical marker
    const rx = mapX(data.ridgePointFlopPerByte);
    ctx.strokeStyle = '#f59e0b';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(rx, pad);
    ctx.lineTo(rx, h - pad);
    ctx.stroke();
    ctx.setLineDash([]);

    // Roofline ceiling curve
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    data.curve.forEach((pt, i) => {
      const px = mapX(pt.intensity);
      const py = mapY(pt.ceilingGflops);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Kernel dots
    for (const k of data.kernels) {
      const px = mapX(k.arithmeticIntensity);
      const py = mapY(k.attainableGflops);
      ctx.fillStyle = k.bound === 'COMPUTE-BOUND' ? '#10b981' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      `Log-Log Roofline · Peak ${data.peakGflops.toLocaleString()} GFLOP/s · BW ${data.memoryBandwidthGbs} GB/s · Ridge I*=${data.ridgePointFlopPerByte} FLOP/B`,
      pad,
      16
    );
  }, [data]);

  return (
    <canvas
      ref={ref}
      data-testid="roofline-canvas"
      className="w-full h-[230px] rounded-lg border border-[#1E2738] block"
    />
  );
};
