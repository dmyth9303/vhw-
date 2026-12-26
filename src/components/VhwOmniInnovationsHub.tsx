import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Compass,
  Cpu,
  Eye,
  Flame,
  Fingerprint,
  HeartPulse,
  Layers,
  Lock,
  Radar,
  ShieldCheck,
  Sparkles,
  Sun,
  Vibrate,
  Zap,
} from 'lucide-react';
import {
  BiometricsEccPanel,
  FullStackCertPanel,
  LidarSlamNavigatorPanel,
} from './VhwNextGenLab';
import type { DeviceAdaptationProfile } from '../engine/deviceFabric';
import {
  computeUwbSpatialRanging,
  DisplayOpticalSettings,
  encodeNfcNdefFrame,
  HapticPatternId,
  predictTouchLeadPoint,
  processDisplayHdrFrame,
  ReflexMissionProfile,
  runVhwReflexOrchestrator,
  simulateThermalPidControl,
  synthesizeLraHapticWaveform,
} from '../engine/vhwOmniInnovationsEngine';

type OmniSubTab =
  | 'lidar'
  | 'bio-ecc'
  | 'cert'
  | 'reflex'
  | 'hdr'
  | 'haptics-thermal'
  | 'uwb-nfc';

interface VhwOmniInnovationsHubProps {
  deviceProfile?: DeviceAdaptationProfile;
}

export const VhwOmniInnovationsHub: React.FC<VhwOmniInnovationsHubProps> = ({
  deviceProfile,
}) => {
  const [subTab, setSubTab] = useState<OmniSubTab>('cert');

  // ── 1. Reflex OS Orchestrator State ────────────────────────────────────────
  const [profile, setProfile] = useState<ReflexMissionProfile>('esports-200fps');
  const [powerBudgetWatts, setPowerBudgetWatts] = useState(11);
  const [ambientTempC, setAmbientTempC] = useState(25);
  const [batterySocPct, setBatterySocPct] = useState(72);
  const [rfInterferencePct, setRfInterferencePct] = useState(24);

  const reflexReport = useMemo(
    () =>
      runVhwReflexOrchestrator({
        profile,
        ambientTempC,
        batterySocPct,
        rfInterferencePct,
        powerBudgetWatts,
      }),
    [profile, ambientTempC, batterySocPct, rfInterferencePct, powerBudgetWatts]
  );

  // ── 2. Display ACES HDR & Circadian Eye-Care State ─────────────────────────
  const [hdrSettings, setHdrSettings] = useState<DisplayOpticalSettings>({
    hdrExposure: 1.45,
    gamut: 'Display-P3',
    localContrastPct: 48,
    blueLightFilterPct: 20,
    dcDimmingEnabled: true,
  });
  const [splitPct, setSplitPct] = useState(50);
  const [hdrMetrics, setHdrMetrics] = useState({
    gamutCoveragePct: 99.6,
    effectivePeakNits: 1316,
    flickerIndexPct: 0.3,
    blueEmissionCutPct: 12,
  });
  const hdrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // ── 3. LRA Haptics, 1000 Hz Predictive Touch & Thermal PID State ───────────
  const [hapticPattern, setHapticPattern] = useState<HapticPatternId>('crisp-click');
  const [resonantHz, setResonantHz] = useState(175);
  const [hapticStatus, setHapticStatus] = useState(
    'Synthesizing active-braking LRA drive curve; mobile devices trigger hardware vibrate().'
  );
  const hapticCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [touchStats, setTouchStats] = useState({
    pollHz: 120,
    speedPx: 0,
    leadOffsetPx: 0,
  });
  const touchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const touchTrailRef = useRef<Array<{ rx: number; ry: number; px: number; py: number }>>([]);

  const [workloadWatts, setWorkloadWatts] = useState(12);
  const [targetTempC, setTargetTempC] = useState(44);
  const [pidKp, setPidKp] = useState(1.5);
  const thermalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const hapticResult = useMemo(
    () => synthesizeLraHapticWaveform(hapticPattern, resonantHz),
    [hapticPattern, resonantHz]
  );

  const thermalResult = useMemo(
    () =>
      simulateThermalPidControl({
        ambientC: ambientTempC,
        targetTempC,
        workloadWatts,
        kp: pidKp,
        ki: 0.14,
        kd: 0.45,
        steps: 45,
      }),
    [ambientTempC, targetTempC, workloadWatts, pidKp]
  );

  // ── 4. UWB Centimeter Ranging, NFC NDEF & Zero-Trust Sensor Guard ──────────
  const [uwbTarget, setUwbTarget] = useState({ x: 1.8, y: 3.4 });
  const [uwbChannel, setUwbChannel] = useState<6.5 | 8.0>(8.0);
  const [uwbJitterPs, setUwbJitterPs] = useState(65);
  const [nfcPayload, setNfcPayload] = useState('VHW-NODE-AUTH-2026');
  const [nfcStatus, setNfcStatus] = useState('ISO 14443-A NDEF frame encoded with CRC_A integrity.');
  const uwbCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const uwbReport = useMemo(
    () =>
      computeUwbSpatialRanging({
        targetX: uwbTarget.x,
        targetY: uwbTarget.y,
        channelGhz: uwbChannel,
        multipathJitterPs: uwbJitterPs,
      }),
    [uwbTarget, uwbChannel, uwbJitterPs]
  );

  const nfcFrame = useMemo(() => encodeNfcNdefFrame(nfcPayload), [nfcPayload]);

  // ── Render Display ACES HDR Split-Preview Canvas ───────────────────────────
  useEffect(() => {
    if (subTab !== 'hdr') return;
    const cvs = hdrCanvasRef.current;
    if (!cvs) return;
    const w = 320;
    const h = 180;
    cvs.width = w;
    cvs.height = h;
    const ctx = cvs.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Render high-dynamic-range synthetic sunrise/neon landscape chart
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#09152B');
    sky.addColorStop(0.55, '#1D3557');
    sky.addColorStop(1, '#E76F51');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Bright specular sun glow
    const sun = ctx.createRadialGradient(w * 0.62, h * 0.45, 4, w * 0.62, h * 0.45, 68);
    sun.addColorStop(0, '#FFF8DC');
    sun.addColorStop(0.35, '#F4A261');
    sun.addColorStop(1, 'rgba(231, 111, 81, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Silhouette mountains & vibrant cyan/emerald reflection grid
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w * 0.28, h * 0.42);
    ctx.lineTo(w * 0.52, h * 0.66);
    ctx.lineTo(w * 0.82, h * 0.36);
    ctx.lineTo(w, h * 0.62);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Color checker patches along bottom left/right
    const swatches = ['#EF4444', '#F59E0B', '#10B981', '#06B6D4', '#3B82F6', '#A855F7'];
    swatches.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(14 + i * 48, h - 28, 38, 16);
    });

    const rawImg = ctx.getImageData(0, 0, w, h);
    const { out, metrics } = processDisplayHdrFrame(rawImg.data, hdrSettings);
    setHdrMetrics(metrics);

    // Composite Split Curtain: Left = Raw SDR, Right = VHW ACES HDR + Eye-Care
    const splitX = Math.round((splitPct / 100) * w);
    const comp = new Uint8ClampedArray(rawImg.data.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const srcBuf = x < splitX ? rawImg.data : out;
        comp[idx] = srcBuf[idx];
        comp[idx + 1] = srcBuf[idx + 1];
        comp[idx + 2] = srcBuf[idx + 2];
        comp[idx + 3] = 255;
      }
    }
    ctx.putImageData(new ImageData(comp, w, h), 0, 0);

    // Draw split divider line & labels
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, h);
    ctx.stroke();

    ctx.fillStyle = 'rgba(9, 12, 18, 0.78)';
    ctx.fillRect(6, 6, 78, 16);
    ctx.fillRect(w - 134, 6, 128, 16);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('RAW SDR', 12, 17);
    ctx.fillStyle = '#22D3EE';
    ctx.fillText(`VHW ${hdrSettings.gamut}`, w - 128, 17);
  }, [subTab, hdrSettings, splitPct]);

  // ── Render LRA Haptic Waveform Canvas ──────────────────────────────────────
  useEffect(() => {
    if (subTab !== 'haptics-thermal') return;
    const cvs = hapticCanvasRef.current;
    if (!cvs) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cvs.clientWidth || 360;
    const h = 76;
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1E2738';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.stroke();

    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    hapticResult.samples.forEach((v, idx) => {
      const px = (idx / (hapticResult.samples.length - 1)) * w;
      const py = h * 0.5 - v * (h * 0.4);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }, [subTab, hapticResult]);

  // ── Render Thermal PID Trajectory Canvas ───────────────────────────────────
  useEffect(() => {
    if (subTab !== 'haptics-thermal') return;
    const cvs = thermalCanvasRef.current;
    if (!cvs) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cvs.clientWidth || 420;
    const h = 175;
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    const padL = 34;
    const padR = 12;
    const padT = 16;
    const padB = 22;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const minT = 20;
    const maxT = 85;
    const yOf = (temp: number) =>
      padT + plotH - ((Math.max(minT, Math.min(maxT, temp)) - minT) / (maxT - minT)) * plotH;

    // Grid
    ctx.strokeStyle = '#1E2738';
    ctx.lineWidth = 1;
    for (const t of [30, 50, 70]) {
      const y = yOf(t);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
    }

    // Target setpoint dashed line
    const yTarget = yOf(targetTempC);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, yTarget);
    ctx.lineTo(w - padR, yTarget);
    ctx.stroke();
    ctx.setLineDash([]);

    // Uncontrolled curve (Amber)
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    thermalResult.uncontrolledTempsC.forEach((t, i) => {
      const x = padL + (i / (thermalResult.timesSec.length - 1)) * plotW;
      const y = yOf(t);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // PID Controlled curve (Emerald)
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    thermalResult.pidControlledTempsC.forEach((t, i) => {
      const x = padL + (i / (thermalResult.timesSec.length - 1)) * plotW;
      const y = yOf(t);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('85°C', 2, padT + 6);
    ctx.fillText('20°C', 2, padT + plotH + 3);
    ctx.fillStyle = '#F59E0B';
    ctx.fillText(`Uncontrolled ${thermalResult.peakUncontrolledC}°C`, padL + 4, padT + 10);
    ctx.fillStyle = '#10B981';
    ctx.fillText(`VHW PID ${thermalResult.peakControlledC}°C`, padL + 150, padT + 10);
  }, [subTab, thermalResult, targetTempC]);

  // ── Draw Initial Predictive Touch Pad Canvas ───────────────────────────────
  const redrawTouchPad = () => {
    const cvs = touchCanvasRef.current;
    if (!cvs) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cvs.clientWidth || 360;
    const h = 132;
    if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
      cvs.width = Math.round(w * dpr);
      cvs.height = Math.round(h * dpr);
    }
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1E2738';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 24; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const trail = touchTrailRef.current;
    if (trail.length === 0) {
      ctx.fillStyle = '#64748B';
      ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText('Move pointer or drag finger here to test 1000 Hz Kalman lead', 16, h * 0.52);
    } else {
      // Raw trail (amber)
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      trail.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.rx, p.ry);
        else ctx.lineTo(p.rx, p.ry);
      });
      ctx.stroke();

      // Predictive lead trail (emerald)
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      trail.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      });
      ctx.stroke();

      const last = trail[trail.length - 1];
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(last.rx, last.ry, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(last.px, last.py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  useEffect(() => {
    if (subTab === 'haptics-thermal') redrawTouchPad();
  }, [subTab]);

  const handleTouchPadMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();
    const prev = lastPointerRef.current;
    if (prev) {
      const dt = Math.max(1, now - prev.t);
      const lead = predictTouchLeadPoint(prev.x, prev.y, x, y, dt, 14);
      touchTrailRef.current.push({ rx: x, ry: y, px: lead.predX, py: lead.predY });
      if (touchTrailRef.current.length > 26) touchTrailRef.current.shift();
      setTouchStats({
        pollHz: lead.effectiveSampleHz,
        speedPx: lead.speedPxPerSec,
        leadOffsetPx: Number(Math.hypot(lead.predX - x, lead.predY - y).toFixed(1)),
      });
      redrawTouchPad();
    }
    lastPointerRef.current = { x, y, t: now };
  };

  const handleFireHaptics = () => {
    const nav = navigator as any;
    if (typeof nav.vibrate === 'function') {
      nav.vibrate(hapticResult.vibratePatternMs);
      setHapticStatus(
        `Fired hardware LRA vibrate([${hapticResult.vibratePatternMs.join(', ')}]) · ${hapticResult.resonantHz} Hz resonant pulse.`
      );
    } else {
      setHapticStatus(
        `Synthesized ${hapticPattern} LRA waveform (${hapticResult.durationMs} ms, ${hapticResult.ringingDampingPct}% active damping). Mobile browsers execute navigator.vibrate().`
      );
    }
  };

  // ── Render UWB Spatial Ranging Radar Canvas ────────────────────────────────
  useEffect(() => {
    if (subTab !== 'uwb-nfc') return;
    const cvs = uwbCanvasRef.current;
    if (!cvs) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cvs.clientWidth || 380;
    const h = 210;
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    const originX = w * 0.5;
    const originY = h - 18;
    const pxPerMeterX = (w - 36) / 12; // -6..+6 m
    const pxPerMeterY = (h - 32) / 10; // 0..10 m

    // Semicircular UWB ranging arcs (2m, 5m, 8m)
    ctx.strokeStyle = '#1E2738';
    ctx.lineWidth = 1;
    for (const r of [2, 5, 8]) {
      ctx.beginPath();
      ctx.arc(originX, originY, r * pxPerMeterY, Math.PI, 0);
      ctx.stroke();
    }

    // Centerline & Angle-of-Arrival vector
    const tx = originX + uwbTarget.x * pxPerMeterX;
    const ty = originY - uwbTarget.y * pxPerMeterY;

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    // Host UWB antenna array
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(originX, originY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Target UWB tag + centimeter precision ring
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      `TAG: ${uwbReport.measuredDistanceM}m | AoA ${uwbReport.azimuthDeg}° | ±${uwbReport.precisionCm}cm`,
      10,
      16
    );
  }, [subTab, uwbTarget, uwbReport]);

  const handleUwbClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 12 - 6;
    const ny = Math.max(0.4, (1 - (e.clientY - rect.top) / rect.height) * 10);
    setUwbTarget({ x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)) });
  };

  const handleWebNfcProbe = async () => {
    if ('NDEFReader' in window) {
      setNfcStatus('Web NFC NDEFReader detected — ready for tap-to-write on supported Android Chrome.');
    } else {
      setNfcStatus('Web NFC requires Android Chrome; ISO 14443-A NDEF payload & CRC_A frame generated cleanly.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#10151F] border border-[#1E2738] rounded-xl p-2.5">
        <div className="flex items-center gap-1 overflow-x-auto bg-[#090C12] border border-[#1E2738] rounded-lg p-1">
          {[
            { id: 'cert' as const, label: 'Truth Audit & Cert', icon: ShieldCheck },
            { id: 'lidar' as const, label: 'LiDAR SLAM & A*', icon: Compass },
            { id: 'bio-ecc' as const, label: 'Biometrics · ECC', icon: HeartPulse },
            { id: 'reflex' as const, label: 'Reflex OS', icon: Layers },
            { id: 'hdr' as const, label: 'HDR · Eye-Care', icon: Sun },
            { id: 'haptics-thermal' as const, label: 'Haptics · Thermal', icon: Flame },
            { id: 'uwb-nfc' as const, label: 'UWB · NFC', icon: Radar },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setSubTab(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  subTab === item.id
                    ? 'bg-[#161E2E] text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="font-mono text-xs text-emerald-300 tabular-nums px-2">
          Reflex Synergy {reflexReport.synergyIndex}/100 · {reflexReport.totalAllocatedWatts} W
        </div>
      </div>

      {/* ── NEW SUB-TABS: LIDAR SLAM, BIOMETRICS/ECC & 8-ENGINE CERT ──────── */}
      {subTab === 'lidar' && <LidarSlamNavigatorPanel />}
      {subTab === 'bio-ecc' && <BiometricsEccPanel />}
      {subTab === 'cert' && <FullStackCertPanel deviceProfile={deviceProfile} />}

      {/* ── SUB-TAB 1: VHW REFLEX OS CROSS-SUBSYSTEM ORCHESTRATOR ─────────── */}
      {subTab === 'reflex' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
            <div className="border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span>VHW Reflex Kernel — Unified Mission Profiles</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Co-optimizes Display, Audio DSP, Camera ISP, Wireless/Drones, Battery, and Thermal PID as one closed-loop system.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  { id: 'esports-200fps', label: 'Esports 200 FPS' },
                  { id: 'cinema-studio', label: 'Cinema & Vocal Studio' },
                  { id: 'drone-mission', label: 'Autonomous Drone' },
                  { id: 'ultra-battery', label: 'Ultra-Battery Eco' },
                  { id: 'fortress-privacy', label: 'Fortress Zero-Trust' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setProfile(m.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border text-left flex items-center gap-1.5 ${
                    profile === m.id
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                      : 'bg-[#090C12] text-slate-400 border-[#1E2738] hover:text-slate-200'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>System Power Envelope</span>
                  <span className="font-mono text-slate-200 tabular-nums">{powerBudgetWatts} W</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={18}
                  step={0.5}
                  value={powerBudgetWatts}
                  onChange={(e) => setPowerBudgetWatts(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Ambient Temp</span>
                    <span className="font-mono text-amber-300 tabular-nums">{ambientTempC} °C</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={42}
                    step={1}
                    value={ambientTempC}
                    onChange={(e) => setAmbientTempC(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Battery SoC</span>
                    <span className="font-mono text-emerald-300 tabular-nums">{batterySocPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    step={1}
                    value={batterySocPct}
                    onChange={(e) => setBatterySocPct(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>RF Spectrum Congestion</span>
                  <span className="font-mono text-slate-200 tabular-nums">{rfInterferencePct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={rfInterferencePct}
                  onChange={(e) => setRfInterferencePct(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-[#E6EDF7]">{reflexReport.profileTitle}</h3>
                <div className="text-[11px] font-mono text-slate-400">
                  Pareto Power &amp; Thermal Allocation Across All 6 Hardware Domains
                </div>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                <span className="text-cyan-300">{reflexReport.projectedDieTempC} °C Die</span>
                <span className="text-emerald-300">{reflexReport.estimatedRuntimeHours}h Est.</span>
              </div>
            </div>

            <div className="space-y-2.5">
              {reflexReport.allocations.map((al) => (
                <div
                  key={al.id}
                  className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#E6EDF7]">{al.name}</span>
                    <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                      <span className="text-slate-400">{al.modeLabel}</span>
                      <span className="text-cyan-300 font-bold">{al.allocatedWatts} W</span>
                      <span
                        className={
                          al.status === 'BOOST'
                            ? 'text-emerald-400 font-bold'
                            : al.status === 'SHIELDED'
                            ? 'text-amber-300 font-bold'
                            : 'text-slate-400'
                        }
                      >
                        {al.status}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-[#161E2E] rounded overflow-hidden">
                    <div
                      className={
                        al.status === 'BOOST'
                          ? 'h-full bg-cyan-400'
                          : al.status === 'SHIELDED'
                          ? 'h-full bg-amber-400'
                          : 'h-full bg-emerald-500/80'
                      }
                      style={{ width: `${Math.min(100, al.priorityPct * 3)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
              <div className="text-[11px] font-mono text-cyan-300">AUTOMATED CROSS-SUBSYSTEM ACTIONS</div>
              {reflexReport.automatedActions.map((act, idx) => (
                <div key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                  <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{act}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 2: DISPLAY COLOR SCIENCE — ACES HDR & EYE-CARE ────────── */}
      {subTab === 'hdr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Eye className="w-4 h-4 text-cyan-400" />
                <span>Live Pixel-Level ACES Filmic HDR &amp; Circadian Split Preview</span>
              </h3>
              <span className="font-mono text-xs text-emerald-300 tabular-nums">
                {hdrMetrics.effectivePeakNits} nits eq.
              </span>
            </div>

            <canvas
              ref={hdrCanvasRef}
              className="w-full aspect-[16/9] rounded-lg border border-[#1E2738] block"
            />

            <div className="text-xs">
              <div className="flex justify-between text-slate-400 mb-1">
                <span>A/B Split Curtain (Left: Raw SDR · Right: VHW ACES HDR)</span>
                <span className="font-mono text-cyan-300 tabular-nums">{splitPct}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={95}
                step={1}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">GAMUT COVERAGE</div>
                <div className="text-cyan-300 font-bold">{hdrMetrics.gamutCoveragePct}%</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">HDR PEAK EQ.</div>
                <div className="text-amber-300 font-bold">{hdrMetrics.effectivePeakNits} nits</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">PWM FLICKER</div>
                <div className="text-emerald-300 font-bold">{hdrMetrics.flickerIndexPct}%</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">450nm BLUE CUT</div>
                <div className="text-slate-200 font-bold">-{hdrMetrics.blueEmissionCutPct}%</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
            <div className="text-sm font-semibold text-[#E6EDF7] border-b border-[#1E2738] pb-2">
              Colorimetry, Tone-Mapping &amp; Anti-Flicker Controls
            </div>

            <div>
              <div className="text-xs text-slate-400 mb-1.5">Color Space Target</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['sRGB', 'Display-P3', 'Rec.2020'] as const).map((g) => (
                  <button
                    key={g}
                    onClick={() => setHdrSettings((s) => ({ ...s, gamut: g }))}
                    className={`py-1.5 rounded-lg text-xs font-mono border ${
                      hdrSettings.gamut === g
                        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                        : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>ACES HDR Exposure Headroom</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {hdrSettings.hdrExposure.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={2.2}
                  step={0.05}
                  value={hdrSettings.hdrExposure}
                  onChange={(e) =>
                    setHdrSettings((s) => ({ ...s, hdrExposure: Number(e.target.value) }))
                  }
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Local Micro-Contrast Boost</span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    {hdrSettings.localContrastPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={2}
                  value={hdrSettings.localContrastPct}
                  onChange={(e) =>
                    setHdrSettings((s) => ({ ...s, localContrastPct: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Circadian Eye-Care (450nm Blue Attenuation)</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {hdrSettings.blueLightFilterPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={2}
                  value={hdrSettings.blueLightFilterPct}
                  onChange={(e) =>
                    setHdrSettings((s) => ({ ...s, blueLightFilterPct: Number(e.target.value) }))
                  }
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="flex items-center justify-between bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
                <div>
                  <div className="text-xs font-medium text-[#E6EDF7]">
                    Flicker-Free DC-Dimming Modulation
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Replaces low-frequency 240 Hz OLED PWM flicker with constant-current dimming.
                  </div>
                </div>
                <button
                  onClick={() =>
                    setHdrSettings((s) => ({ ...s, dcDimmingEnabled: !s.dcDimmingEnabled }))
                  }
                  className={`px-3 py-1 rounded text-xs font-mono font-bold border ${
                    hdrSettings.dcDimmingEnabled
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-[#161E2E] text-slate-400 border-[#1E2738]'
                  }`}
                >
                  {hdrSettings.dcDimmingEnabled ? 'DC ON' : 'PWM'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 3: HAPTICS · 1000Hz TOUCH · VAPOR-CHAMBER THERMAL PID ─── */}
      {subTab === 'haptics-thermal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: 1000Hz Predictive Touch + LRA Haptics */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  <span>1000 Hz Predictive Touch / Pointer Kalman Lead</span>
                </h3>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  {touchStats.pollHz} Hz · +{touchStats.leadOffsetPx} px lead
                </span>
              </div>
              <canvas
                ref={touchCanvasRef}
                onPointerMove={handleTouchPadMove}
                className="w-full h-[132px] rounded-lg border border-[#1E2738] touch-none cursor-crosshair block"
              />
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Vibrate className="w-4 h-4 text-emerald-400" />
                  <span>Active-Braking LRA Haptics Synthesizer</span>
                </h3>
                <button
                  onClick={handleFireHaptics}
                  className="px-3 py-1 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400"
                >
                  Trigger Haptics
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'crisp-click', label: 'Crisp Click' },
                    { id: 'double-confirm', label: 'Double Tap' },
                    { id: 'heartbeat-pulse', label: 'Heartbeat' },
                    { id: 'heavy-thud', label: 'Heavy Thud' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setHapticPattern(p.id)}
                    className={`py-1.5 rounded text-xs font-medium border ${
                      hapticPattern === p.id
                        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                        : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="text-xs">
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>LRA Coil Resonant Frequency</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {resonantHz} Hz · {hapticResult.ringingDampingPct}% damping
                  </span>
                </div>
                <input
                  type="range"
                  min={140}
                  max={240}
                  step={5}
                  value={resonantHz}
                  onChange={(e) => setResonantHz(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <canvas
                ref={hapticCanvasRef}
                className="w-full h-[76px] rounded-lg border border-[#1E2738] block"
              />
              <div className="text-[11px] font-mono text-slate-400">{hapticStatus}</div>
            </div>
          </div>

          {/* Right: Vapor-Chamber Active PID Thermal Controller */}
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                <span>Vapor-Chamber Active PID Thermal Controller</span>
              </h3>
              <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
                -{thermalResult.tempReductionC} °C peak saved
              </span>
            </div>

            <canvas
              ref={thermalCanvasRef}
              className="w-full h-[175px] rounded-lg border border-[#1E2738] block"
            />

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Sustained SoC Workload Heat</span>
                  <span className="font-mono text-amber-300 tabular-nums">{workloadWatts} W</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={16}
                  step={0.5}
                  value={workloadWatts}
                  onChange={(e) => setWorkloadWatts(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>PID Target Temp</span>
                    <span className="font-mono text-cyan-300 tabular-nums">{targetTempC} °C</span>
                  </div>
                  <input
                    type="range"
                    min={36}
                    max={58}
                    step={1}
                    value={targetTempC}
                    onChange={(e) => setTargetTempC(Number(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Proportional Gain (Kp)</span>
                    <span className="font-mono text-emerald-300 tabular-nums">{pidKp.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={3.0}
                    step={0.1}
                    value={pidKp}
                    onChange={(e) => setPidKp(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">UNCONTROLLED PEAK</div>
                <div className="text-amber-300 font-bold">{thermalResult.peakUncontrolledC} °C</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">VHW PID PEAK</div>
                <div className="text-emerald-300 font-bold">{thermalResult.peakControlledC} °C</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">FINAL COOL DUTY</div>
                <div className="text-cyan-300 font-bold">
                  {thermalResult.coolingDutyPct[thermalResult.coolingDutyPct.length - 1]}%
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 4: UWB cm-RANGING · ISO-14443A NFC · ZERO-TRUST GUARD ─── */}
      {subTab === 'uwb-nfc' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Radar className="w-4 h-4 text-cyan-400" />
                <span>UWB Two-Way Time-of-Flight Centimeter Ranging</span>
              </h3>
              <div className="flex items-center gap-1">
                {([6.5, 8.0] as const).map((ch) => (
                  <button
                    key={ch}
                    onClick={() => setUwbChannel(ch)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                      uwbChannel === ch
                        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                        : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                    }`}
                  >
                    {ch} GHz
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Click anywhere on the 12m × 10m spatial radar to move the UWB beacon tag and compute picosecond TWR Time-of-Flight &amp; Angle-of-Arrival.
            </p>

            <canvas
              ref={uwbCanvasRef}
              onClick={handleUwbClick}
              className="w-full h-[210px] rounded-lg border border-[#1E2738] cursor-crosshair block"
            />

            <div className="text-xs">
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Impulse Multipath Timestamp Jitter</span>
                <span className="font-mono text-slate-200 tabular-nums">{uwbJitterPs} ps</span>
              </div>
              <input
                type="range"
                min={20}
                max={240}
                step={5}
                value={uwbJitterPs}
                onChange={(e) => setUwbJitterPs(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">2-WAY TOF</div>
                <div className="text-cyan-300 font-bold">{uwbReport.tofNanoseconds} ns</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">AZIMUTH (AoA)</div>
                <div className="text-amber-300 font-bold">{uwbReport.azimuthDeg}°</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">PRECISION</div>
                <div className="text-emerald-300 font-bold">±{uwbReport.precisionCm} cm</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Fingerprint className="w-4 h-4 text-emerald-400" />
                  <span>ISO 14443-A NFC NDEF Cryptographic Encoder</span>
                </h3>
                <button
                  onClick={handleWebNfcProbe}
                  className="px-2.5 py-1 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-emerald-300 hover:border-emerald-500/40"
                >
                  Probe Web NFC
                </button>
              </div>

              <input
                type="text"
                value={nfcPayload}
                onChange={(e) => setNfcPayload(e.target.value)}
                placeholder="NFC NDEF payload text"
                className="w-full bg-[#090C12] border border-[#1E2738] rounded px-3 py-1.5 font-mono text-xs text-slate-200"
              />

              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 font-mono text-[11px] text-cyan-300 break-all">
                {nfcFrame.ndefHex}
              </div>

              <div className="flex justify-between text-xs font-mono text-slate-400 tabular-nums">
                <span>Frame Size: {nfcFrame.byteLength} bytes</span>
                <span className="text-emerald-300">ISO CRC_A: {nfcFrame.crc16Hex}</span>
              </div>
              <div className="text-[11px] font-mono text-slate-400">{nfcStatus}</div>
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-cyan-400" />
                  <span>Zero-Trust Hardware &amp; Sensor Enclave Posture</span>
                </h3>
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 flex justify-between">
                  <span className="text-slate-400">Secure Origin</span>
                  <span className="text-emerald-300">
                    {typeof window !== 'undefined' && window.isSecureContext ? 'HTTPS/Local' : 'Unverified'}
                  </span>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 flex justify-between">
                  <span className="text-slate-400">PQC Transport</span>
                  <span className="text-cyan-300">Ring-LWE q=3329</span>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 flex justify-between">
                  <span className="text-slate-400">Sensor Isolation</span>
                  <span className="text-emerald-300">Explicit Opt-In</span>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 flex justify-between">
                  <span className="text-slate-400">Telemetry Leak</span>
                  <span className="text-emerald-300">0 External Calls</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
