import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Compass,
  Download,
  HardDrive,
  HeartPulse,
  Mountain,
  Play,
  Radar,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  analyzeBiometricPpgSignal,
  FullVhwCertificationReport,
  GridPoint,
  runFullHardwareSelfCheck,
  runLidarSlamAndPath,
  runStorageCodecAndEcc,
} from '../engine/vhwNextGenSystemsEngine';
import {
  BundleIntegrityReport,
  evaluateEdgeReadiness,
  GROUNDED_BENCHMARK_CLAIMS,
  ProvenanceTier,
  verifyStandaloneBundleIntegrity,
  VHW_MODULE_PROVENANCE_REGISTRY,
} from '../engine/vhwSystemAuditEngine';
import { generateAngelAetherSystemHtml } from '../engine/angelAetherGenerator';
import { generateStandaloneVhwHtml } from '../engine/standaloneHtmlGenerator';
import { buildDeviceAdaptationProfile } from '../engine/deviceFabric';

// ─── 1. 72-Beam Solid-State LiDAR SLAM & A* Path Planner ─────────────────────

const GRID_W = 28;
const GRID_H = 16;

function createDefaultMap(): Uint8Array {
  const obs = new Uint8Array(GRID_W * GRID_H);
  // Two staggered walls + center pillar creating a realistic autonomous navigation course
  for (let y = 1; y <= 11; y++) obs[y * GRID_W + 9] = 1;
  for (let y = 5; y <= 14; y++) obs[y * GRID_W + 18] = 1;
  for (let x = 12; x <= 15; x++) obs[6 * GRID_W + x] = 1;
  return obs;
}

export const LidarSlamNavigatorPanel: React.FC = () => {
  const [obstacles, setObstacles] = useState<Uint8Array>(() => createDefaultMap());
  const [robot, setRobot] = useState<GridPoint>({ x: 3.5, y: 8.5 });
  const [goal, setGoal] = useState<GridPoint>({ x: 24.5, y: 7.5 });
  const [tool, setTool] = useState<'wall' | 'robot' | 'goal'>('wall');
  const [beamCount, setBeamCount] = useState(72);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const slam = useMemo(
    () => runLidarSlamAndPath(GRID_W, GRID_H, obstacles, robot, goal, beamCount, 18),
    [obstacles, robot, goal, beamCount]
  );

  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cvs.clientWidth || 560;
    const h = 300;
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    const cw = w / GRID_W;
    const ch = h / GRID_H;

    // Grid lines
    ctx.strokeStyle = '#141B29';
    ctx.lineWidth = 1;
    for (let x = 0; x <= GRID_W; x++) {
      ctx.beginPath();
      ctx.moveTo(x * cw, 0);
      ctx.lineTo(x * cw, h);
      ctx.stroke();
    }
    for (let y = 0; y <= GRID_H; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * ch);
      ctx.lineTo(w, y * ch);
      ctx.stroke();
    }

    // Obstacles
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#334155';
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (obstacles[y * GRID_W + x] === 1) {
          ctx.fillRect(x * cw + 1, y * ch + 1, cw - 2, ch - 2);
          ctx.strokeRect(x * cw + 1, y * ch + 1, cw - 2, ch - 2);
        }
      }
    }

    // 72-Beam LiDAR Raycast Fan
    const rx = robot.x * cw;
    const ry = robot.y * ch;
    for (const ray of slam.rays) {
      const hx = ray.hitX * cw;
      const hy = ray.hitY * ch;
      ctx.strokeStyle = ray.hitObstacle
        ? 'rgba(34, 211, 238, 0.24)'
        : 'rgba(34, 211, 238, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      if (ray.hitObstacle) {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // A* Optimal Collision-Free Path
    if (slam.pathFound && slam.path.length > 1) {
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      slam.path.forEach((pt, idx) => {
        const px = pt.x * cw;
        const py = pt.y * ch;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Goal Marker
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(goal.x * cw, goal.y * ch, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(goal.x * cw, goal.y * ch, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Robot / Autonomous Drone Marker
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E6EDF7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [obstacles, robot, goal, slam]);

  const handleGridClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const gx = Math.max(0, Math.min(GRID_W - 1, Math.floor(((e.clientX - rect.left) / rect.width) * GRID_W)));
    const gy = Math.max(0, Math.min(GRID_H - 1, Math.floor(((e.clientY - rect.top) / rect.height) * GRID_H)));

    if (tool === 'robot') {
      if (obstacles[gy * GRID_W + gx] === 0) setRobot({ x: gx + 0.5, y: gy + 0.5 });
    } else if (tool === 'goal') {
      if (obstacles[gy * GRID_W + gx] === 0) setGoal({ x: gx + 0.5, y: gy + 0.5 });
    } else {
      const next = new Uint8Array(obstacles);
      next[gy * GRID_W + gx] = next[gy * GRID_W + gx] === 1 ? 0 : 1;
      setObstacles(next);
    }
  };

  const handleStepAlongPath = () => {
    if (slam.pathFound && slam.path.length > 2) {
      const stepIdx = Math.min(slam.path.length - 1, 2);
      setRobot(slam.path[stepIdx]);
    }
  };

  const handleResetCourse = () => {
    setObstacles(createDefaultMap());
    setRobot({ x: 3.5, y: 8.5 });
    setGoal({ x: 24.5, y: 7.5 });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-8 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
          <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
            <Radar className="w-4 h-4 text-cyan-400" />
            <span>Solid-State {beamCount}-Beam LiDAR SLAM &amp; A* Autonomous Navigator</span>
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'wall', label: 'Toggle Walls' },
                { id: 'robot', label: 'Place Drone' },
                { id: 'goal', label: 'Place Goal' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTool(t.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium border ${
                  tool === t.id
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <canvas
          ref={canvasRef}
          onClick={handleGridClick}
          className="w-full h-[300px] rounded-lg border border-[#1E2738] cursor-crosshair block"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-slate-400">
            Click cells to toggle obstacles, reposition the cyan drone, or move the emerald target.
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleStepAlongPath}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 flex items-center gap-1"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Advance Along A* Path</span>
            </button>
            <button
              onClick={handleResetCourse}
              className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Map</span>
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
        <div className="text-sm font-semibold text-[#E6EDF7] border-b border-[#1E2738] pb-2">
          LiDAR Point-Cloud &amp; Path Telemetry
        </div>

        <div className="text-xs">
          <div className="flex justify-between text-slate-400 mb-1">
            <span>Solid-State Laser Beams</span>
            <span className="font-mono text-cyan-300 tabular-nums">{beamCount} beams</span>
          </div>
          <input
            type="range"
            min={24}
            max={144}
            step={12}
            value={beamCount}
            onChange={(e) => setBeamCount(Number(e.target.value))}
            className="w-full accent-cyan-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">A* ROUTE STATUS</div>
            <div className={`font-bold mt-0.5 ${slam.pathFound ? 'text-emerald-300' : 'text-amber-300'}`}>
              {slam.pathFound ? 'PATH LOCKED' : 'BLOCKED'}
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">PATH LENGTH</div>
            <div className="text-cyan-300 font-bold mt-0.5">{slam.pathLengthCells} cells</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">MIN CLEARANCE</div>
            <div className="text-amber-300 font-bold mt-0.5">{slam.minObstacleClearanceCells} m</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">SLAM + A* PASS</div>
            <div className="text-slate-200 font-bold mt-0.5">{slam.elapsedMs} ms</div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 text-xs text-slate-300 leading-relaxed flex items-start gap-2">
          <Compass className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <span>
            Performs real 360° DDA raycasting against the live occupancy grid and 8-connected diagonal-safe A* routing with corner-cut prevention.
          </span>
        </div>
      </div>
    </div>
  );
};

// ─── 2. Optical PPG Biometrics DSP & Hamming(7,4) Bit-Rot ECC Storage ────────

export const BiometricsEccPanel: React.FC = () => {
  const [targetBpm, setTargetBpm] = useState(74);
  const [motionArtifact, setMotionArtifact] = useState(0.16);
  const [barometricHpa, setBarometricHpa] = useState(994);
  const ppgCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [eccText, setEccText] = useState(
    'VHW_SLAB_000000000000_SUPERPOS_AAAAAAAAAAAA_ZERO_BIT_ROT_2026'
  );
  const [injectFlips, setInjectFlips] = useState(6);

  const ppg = useMemo(
    () =>
      analyzeBiometricPpgSignal({
        targetBpm,
        motionArtifactAmp: motionArtifact,
        barometricHpa,
      }),
    [targetBpm, motionArtifact, barometricHpa]
  );

  const ecc = useMemo(
    () => runStorageCodecAndEcc(eccText, injectFlips),
    [eccText, injectFlips]
  );

  useEffect(() => {
    const cvs = ppgCanvasRef.current;
    if (!cvs) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cvs.clientWidth || 420;
    const h = 148;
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

    // Raw noisy optical PPG (amber)
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ppg.rawSignal.forEach((v, idx) => {
      const x = (idx / (ppg.rawSignal.length - 1)) * w;
      const y = h * 0.5 - v * 28;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Bandpass Filtered Cardiac PPG (emerald)
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ppg.filteredSignal.forEach((v, idx) => {
      const x = (idx / (ppg.filteredSignal.length - 1)) * w;
      const y = h * 0.5 - v * 34;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('Amber: Raw rPPG + Motion   |   Emerald: Bandpass Filtered', 8, h - 6);
  }, [ppg]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Optical PPG Biometrics + Barometric Altimeter */}
      <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3.5">
        <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
          <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-emerald-400" />
            <span>Optical rPPG Biometrics DSP &amp; Barometric Altimeter</span>
          </h3>
          <span className="font-mono text-xs text-emerald-300 font-bold tabular-nums">
            {ppg.detectedBpm} BPM
          </span>
        </div>

        <canvas
          ref={ppgCanvasRef}
          className="w-full h-[148px] rounded-lg border border-[#1E2738] block"
        />

        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Pulse Rate Input</span>
                <span className="font-mono text-slate-200 tabular-nums">{targetBpm} BPM</span>
              </div>
              <input
                type="range"
                min={48}
                max={160}
                step={1}
                value={targetBpm}
                onChange={(e) => setTargetBpm(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>
            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Motion Artifact</span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {Math.round(motionArtifact * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.45}
                step={0.02}
                value={motionArtifact}
                onChange={(e) => setMotionArtifact(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span className="flex items-center gap-1">
                <Mountain className="w-3.5 h-3.5 text-cyan-400" />
                Barometric Pressure (Hypsometric Altitude)
              </span>
              <span className="font-mono text-cyan-300 tabular-nums">
                {barometricHpa} hPa → {ppg.barometricAltitudeM} m
              </span>
            </div>
            <input
              type="range"
              min={860}
              max={1035}
              step={1}
              value={barometricHpa}
              onChange={(e) => setBarometricHpa(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">AUTOCORR ERR</div>
            <div className="text-emerald-300 font-bold">±{ppg.bpmError} BPM</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">HRV RMSSD</div>
            <div className="text-cyan-300 font-bold">{ppg.estimatedHrvRmssdMs} ms</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">SIGNAL QUALITY</div>
            <div className="text-slate-200 font-bold">{ppg.signalQualityPct}%</div>
          </div>
        </div>
      </div>

      {/* Real Byte-Level RLE Compression + Hamming(7,4) Bit-Rot Self-Healing ECC */}
      <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3.5">
        <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
          <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-cyan-400" />
            <span>Lossless RLE Storage Codec &amp; Hamming(7,4) ECC Scrubber</span>
          </h3>
          <span
            className={`font-mono text-xs font-bold ${
              ecc.integrityVerified ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {ecc.integrityVerified ? '100% SELF-HEALED' : 'UNRECOVERABLE'}
          </span>
        </div>

        <div className="space-y-2 text-xs">
          <label className="text-slate-400 block">Storage Slab Payload (Live Byte-Level Compression + ECC)</label>
          <input
            type="text"
            value={eccText}
            onChange={(e) => setEccText(e.target.value)}
            className="w-full bg-[#090C12] border border-[#1E2738] rounded px-3 py-1.5 font-mono text-xs text-slate-200"
          />
          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>Inject Real Single-Bit Storage Corruptions</span>
              <span className="font-mono text-amber-300 tabular-nums">
                {injectFlips} bit-flips
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={1}
              value={injectFlips}
              onChange={(e) => setInjectFlips(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs tabular-nums">
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">RLE RATIO</div>
            <div className="text-cyan-300 font-bold">
              {ecc.compressionRatio}× ({ecc.originalBytes}→{ecc.compressedBytes}B)
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">ECC HEALED</div>
            <div className="text-emerald-300 font-bold">
              {ecc.correctedBitFlips} / {ecc.injectedBitFlips} flips
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">CODEWORDS</div>
            <div className="text-slate-200 font-bold">{ecc.codewordCount} (7,4)</div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1">
          <div className="text-[10px] font-mono text-emerald-300">RECOVERED BIT-EXACT OUTPUT</div>
          <div className="font-mono text-xs text-slate-200 break-all">{ecc.recoveredPreview}</div>
        </div>
      </div>
    </div>
  );
};

// ─── 3. Ground-Truth Provenance Audit, Bundle Verifier & 8-Engine Cert Suite ─

export const FullStackCertPanel: React.FC<{
  deviceProfile?: ReturnType<typeof buildDeviceAdaptationProfile>;
}> = ({ deviceProfile }) => {
  const [report, setReport] = useState<FullVhwCertificationReport>(() =>
    runFullHardwareSelfCheck()
  );
  const [tierFilter, setTierFilter] = useState<'ALL' | ProvenanceTier>('ALL');
  const [bundles, setBundles] = useState<BundleIntegrityReport[]>(() => [
    verifyStandaloneBundleIntegrity('ANGEL_AETHER_FULL_SYSTEM.html', generateAngelAetherSystemHtml()),
    verifyStandaloneBundleIntegrity('VHW_FINAL_EDITION.html', generateStandaloneVhwHtml()),
  ]);

  const edgeReport = useMemo(() => {
    const perf = typeof performance !== 'undefined' ? (performance as any) : {};
    const usedMb = perf?.memory ? Number((perf.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null;
    return evaluateEdgeReadiness(deviceProfile ?? buildDeviceAdaptationProfile(null, 'auto'), usedMb);
  }, [deviceProfile]);

  const filteredModules = useMemo(
    () =>
      tierFilter === 'ALL'
        ? VHW_MODULE_PROVENANCE_REGISTRY
        : VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === tierFilter),
    [tierFilter]
  );

  const tierCounts = useMemo(
    () => ({
      live: VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'LIVE_API').length,
      physics: VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'PHYSICS_MODEL').length,
      sim: VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'SIMULATED').length,
    }),
    []
  );

  const handleRerun = () => {
    setReport(runFullHardwareSelfCheck());
    setBundles([
      verifyStandaloneBundleIntegrity('ANGEL_AETHER_FULL_SYSTEM.html', generateAngelAetherSystemHtml()),
      verifyStandaloneBundleIntegrity('VHW_FINAL_EDITION.html', generateStandaloneVhwHtml()),
    ]);
  };

  const handleDownloadJson = () => {
    const payload = {
      certification: report,
      offlineBundles: bundles,
      edgeReadiness: edgeReport,
      moduleProvenance: VHW_MODULE_PROVENANCE_REGISTRY,
      groundedClaims: GROUNDED_BENCHMARK_CLAIMS,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vhw-truth-audit-cert-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4">
      {/* 1. Live 8-Subsystem Deterministic Certification Matrix */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2738] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Full-Stack 8-Subsystem Live Certification &amp; Ground-Truth Audit</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Verifies live engines, offline HTML exports, edge memory isolation, and explicit Live API vs. Physics Model vs. Simulation boundaries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums px-2">
              {report.passedCount}/{report.totalCount} PASS ({report.overallScore}%) · {report.totalElapsedMs} ms
            </span>
            <button
              onClick={handleRerun}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Re-Run Audit</span>
            </button>
            <button
              onClick={handleDownloadJson}
              className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Export Audit JSON</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {report.checks.map((chk) => (
            <div
              key={chk.id}
              className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#E6EDF7]">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      chk.passed ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  />
                  <span className="truncate">{chk.subsystem}</span>
                </div>
                <div className="font-mono text-[11px] text-cyan-300 tabular-nums">
                  {chk.metricSummary}
                </div>
              </div>
              <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
                <div className={chk.passed ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                  {chk.passed ? 'CERTIFIED' : 'CHECK'}
                </div>
                <div className="text-slate-400 flex items-center justify-end gap-1 mt-0.5">
                  <Activity className="w-3 h-3" />
                  <span>{chk.elapsedMs} ms</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Offline Standalone Export Verifier + Edge/OS Isolation Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
            <h4 className="text-sm font-semibold text-[#E6EDF7]">
              Standalone Offline HTML Bundle Integrity
            </h4>
            <span className="font-mono text-xs text-emerald-300">
              {bundles.filter((b) => b.offlineSelfContained).length}/{bundles.length} Offline-Safe
            </span>
          </div>
          <div className="space-y-2.5">
            {bundles.map((b) => (
              <div
                key={b.bundleName}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
              >
                <div>
                  <div className="text-[#E6EDF7] font-semibold">{b.bundleName}</div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    {(b.byteSize / 1024).toFixed(1)} KB · External Scripts: {b.externalScriptRefs} · External CSS: {b.externalStylesheetRefs}
                  </div>
                </div>
                <span
                  className={`font-bold ${
                    b.offlineSelfContained ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {b.offlineSelfContained ? '100% OFFLINE OK' : 'WARNINGS'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
            <h4 className="text-sm font-semibold text-[#E6EDF7]">
              Edge Readiness &amp; Host OS Isolation
            </h4>
            <span className="font-mono text-xs text-cyan-300">{edgeReport.tierLabel}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
            <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
              <div className="text-[10px] text-slate-400">CHUNK SLICE</div>
              <div className="text-cyan-300 font-bold">{edgeReport.chunkSliceMb} MB</div>
            </div>
            <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
              <div className="text-[10px] text-slate-400">DPR / FPS CAP</div>
              <div className="text-emerald-300 font-bold">
                {edgeReport.canvasDprCap}× / {edgeReport.recommendedCanvasFps}Hz
              </div>
            </div>
            <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
              <div className="text-[10px] text-slate-400">HEAP GUARD</div>
              <div className="text-slate-200 font-bold">
                {edgeReport.wasmHeapBudgetMb} MB ({edgeReport.memoryPressureStatus})
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">{edgeReport.isolationGuarantee}</p>
        </div>
      </div>

      {/* 3. Explicit Module Provenance Audit Matrix */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
          <div>
            <h4 className="text-sm font-semibold text-[#E6EDF7]">
              Module Provenance Matrix (Live API vs. Physics Model vs. Simulation)
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Transparent boundary audit across every subsystem so live host APIs and deterministic math models are never conflated.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 bg-[#090C12] border border-[#1E2738] rounded-lg p-1 text-xs">
            {(
              [
                { id: 'ALL', label: `All (${VHW_MODULE_PROVENANCE_REGISTRY.length})` },
                { id: 'LIVE_API', label: `Live API (${tierCounts.live})` },
                { id: 'PHYSICS_MODEL', label: `Physics Model (${tierCounts.physics})` },
                { id: 'SIMULATED', label: `Simulated (${tierCounts.sim})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setTierFilter(f.id)}
                className={`px-2.5 py-1 rounded font-mono text-[11px] ${
                  tierFilter === f.id
                    ? 'bg-[#161E2E] text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1E2738] text-[11px] font-mono text-slate-400">
                <th className="py-2 pr-3">Tier</th>
                <th className="py-2 pr-3">Subsystem</th>
                <th className="py-2 pr-3">Backing Mechanism</th>
                <th className="py-2">Sandbox / Physical Boundary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2738]/70">
              {filteredModules.map((m) => (
                <tr key={m.id} className="align-top">
                  <td className="py-2 pr-3 font-mono whitespace-nowrap">
                    <span
                      className={
                        m.tier === 'LIVE_API'
                          ? 'text-emerald-400 font-bold'
                          : m.tier === 'PHYSICS_MODEL'
                          ? 'text-cyan-300 font-bold'
                          : 'text-amber-300 font-bold'
                      }
                    >
                      {m.tier === 'LIVE_API'
                        ? 'LIVE API'
                        : m.tier === 'PHYSICS_MODEL'
                        ? 'PHYSICS'
                        : 'SIMULATED'}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-[#E6EDF7] font-medium">
                    <div>{m.moduleName}</div>
                    <div className="text-[10px] font-mono text-slate-500">{m.area}</div>
                  </td>
                  <td className="py-2 pr-3 text-slate-300">{m.backingMechanism}</td>
                  <td className="py-2 text-slate-400">{m.sandboxBoundary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Grounded Benchmark Scope Table */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2.5">
        <h4 className="text-sm font-semibold text-[#E6EDF7] border-b border-[#1E2738] pb-2">
          Grounded Benchmark &amp; Metric Scope Definitions
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          {GROUNDED_BENCHMARK_CLAIMS.map((c) => (
            <div key={c.headlineMetric} className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1">
              <div className="font-mono font-semibold text-cyan-300">{c.headlineMetric}</div>
              <div className="text-slate-200">{c.measurementScope}</div>
              <div className="text-[11px] text-slate-400">{c.physicalLimitNote}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
