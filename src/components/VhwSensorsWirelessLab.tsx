import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  BatteryCharging,
  Bluetooth,
  Camera,
  Clock,
  Compass,
  Cpu,
  Download,
  LocateFixed,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Speaker,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  AudioDspStudioPanel,
  ExternalDeviceLinksPanel,
} from './VhwAudioExternalLab';
import {
  analyzeBatteryPowerGovernor,
  analyzeSignalLatencyWindow,
  analyzeSystemResourceHarmony,
  analyzeWirelessSystems,
  CameraIspMetrics,
  CameraIspSettings,
  computeWifiCsiTomography,
  createKalmanPositionState,
  encodeIrNecFrame,
  GyroState,
  KalmanPositionState,
  processCameraIspFrame,
  RfTargetBody,
  stepGyroStabilizer,
  stepKalmanPosition,
} from '../engine/vhwHardwareSuiteEngine';

type SuiteSubTab = 'audio' | 'external' | 'wireless' | 'battery' | 'camera' | 'rf-gps';

interface LiveHardwareProbe {
  cores: number;
  memoryGb: number | null;
  connectionType: string;
  downlinkMbps: number | null;
  rttMs: number | null;
  bluetoothAvailable: boolean;
  cameraAvailable: boolean;
  geoAvailable: boolean;
  batterySupported: boolean;
  lastBtDevice: string | null;
}

const IR_PRESETS: Array<{ label: string; addr: number; cmd: number }> = [
  { label: 'TV Power', addr: 0x04, cmd: 0x08 },
  { label: 'AC Turbo', addr: 0x10, cmd: 0x45 },
  { label: 'Audio Mute', addr: 0x20, cmd: 0x0d },
  { label: 'Projector HDMI', addr: 0x80, cmd: 0x1a },
];

export const VhwSensorsWirelessLab: React.FC<{
  onProgramElapsed?: (ms: number) => void;
}> = ({ onProgramElapsed }) => {
  const [subTab, setSubTab] = useState<SuiteSubTab>('audio');

  // ── 1. Wireless / wGPU / WPT / IR State ────────────────────────────────────
  const [bandGhz, setBandGhz] = useState<2.4 | 5.0 | 6.0>(6.0);
  const [bandwidthMhz, setBandwidthMhz] = useState<20 | 40 | 80 | 160 | 320>(160);
  const [mimoStreams, setMimoStreams] = useState<1 | 2 | 4 | 8>(4);
  const [txPowerDbm, setTxPowerDbm] = useState(20);
  const [distanceMeters, setDistanceMeters] = useState(8);
  const [wallCount, setWallCount] = useState(1);
  const [wptCoilGapMm, setWptCoilGapMm] = useState(4);
  const [irAddress, setIrAddress] = useState(0x04);
  const [irCommand, setIrCommand] = useState(0x08);
  const [irTransmitLog, setIrTransmitLog] = useState<string>('Ready to encode 38 kHz NEC pulse frame.');
  const irCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [probe, setProbe] = useState<LiveHardwareProbe>(() => {
    const nav = typeof navigator !== 'undefined' ? (navigator as any) : {};
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    return {
      cores: nav.hardwareConcurrency || 4,
      memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
      connectionType: conn?.effectiveType || (nav.onLine === false ? 'offline' : 'unknown'),
      downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : null,
      rttMs: typeof conn?.rtt === 'number' ? conn.rtt : null,
      bluetoothAvailable: Boolean(nav.bluetooth),
      cameraAvailable: Boolean(nav.mediaDevices?.getUserMedia),
      geoAvailable: Boolean(nav.geolocation),
      batterySupported: typeof nav.getBattery === 'function',
      lastBtDevice: null,
    };
  });

  // ── 2. Battery & CPU/RAM/ROM State ─────────────────────────────────────────
  const [socPct, setSocPct] = useState(42);
  const [batteryCapacityMah, setBatteryCapacityMah] = useState(5000);
  const [chargerMaxWatts, setChargerMaxWatts] = useState(65);
  const [cellTempC, setCellTempC] = useState(33);
  const [vhwLowFootprint, setVhwLowFootprint] = useState(true);
  const [liveBatteryNote, setLiveBatteryNote] = useState<string>('Interactive CC-CV physics model active.');
  const batteryCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [cpuCores, setCpuCores] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8
  );
  const [ramGb, setRamGb] = useState(16);
  const [romGb, setRomGb] = useState(512);
  const [bitMatrixComp, setBitMatrixComp] = useState(10.1);
  const [cowDedup, setCowDedup] = useState(3.2);

  // ── 3. Camera ISP & Auto-Gyro State ────────────────────────────────────────
  const [ispSettings, setIspSettings] = useState<CameraIspSettings>({
    zoomFactor: 1.4,
    denoiseStrength: 0.78,
    eisStabilization: true,
    artMode: 'clean',
    simulatedNoiseLevel: 26,
  });
  const [useWebcam, setUseWebcam] = useState(false);
  const [webcamStatus, setWebcamStatus] = useState('Synthetic optical chart + ISO grain stress active.');
  const [simHandshake, setSimHandshake] = useState(true);
  const [gyroLiveEnabled, setGyroLiveEnabled] = useState(false);
  const [ispMetrics, setIspMetrics] = useState<CameraIspMetrics>({
    inputNoiseStd: 18.4,
    outputNoiseStd: 5.2,
    psnrGainDb: 10.9,
    ispElapsedMs: 2.1,
  });
  const [gyroTelemetry, setGyroTelemetry] = useState<GyroState>({
    rawX: 0,
    rawY: 0,
    smoothX: 0,
    smoothY: 0,
    compX: 0,
    compY: 0,
    shakeReductionPct: 91.2,
  });
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);

  const ispCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ispRawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ispVideoRef = useRef<HTMLVideoElement | null>(null);
  const ispStreamRef = useRef<MediaStream | null>(null);
  const gyroRef = useRef<GyroState>(gyroTelemetry);
  const liveOrientRef = useRef<{ x: number; y: number } | null>(null);
  const ispSettingsRef = useRef<CameraIspSettings>(ispSettings);
  const simHandshakeRef = useRef(simHandshake);
  ispSettingsRef.current = ispSettings;
  simHandshakeRef.current = simHandshake;

  // ── 4. GPS Kalman, Wi-Fi CSI Tomography & Signal Sync State ────────────────
  const [csiCarrierGhz, setCsiCarrierGhz] = useState<2.4 | 5.0>(5.0);
  const [csiAnimate, setCsiAnimate] = useState(true);
  const [rfTargets, setRfTargets] = useState<RfTargetBody[]>([
    { id: 'subject-a', x: 0.34, y: 0.44, radius: 0.12, reflectivity: 0.94 },
    { id: 'subject-b', x: 0.68, y: 0.58, radius: 0.1, reflectivity: 0.82 },
  ]);
  const [csiStats, setCsiStats] = useState({ wavelengthMm: 60, phaseShiftRad: 0.42, clusters: 2 });
  const csiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rfTargetsRef = useRef(rfTargets);
  rfTargetsRef.current = rfTargets;

  const [gpsNoiseVar, setGpsNoiseVar] = useState(14);
  const [geoStatus, setGeoStatus] = useState('Live 2D Kalman sensor-fusion simulation active.');
  const [kalmanStats, setKalmanStats] = useState({
    x: 0,
    y: 0,
    gain: 0.32,
    innovationM: 1.8,
    rawErrM: 4.1,
    fusedErrM: 1.2,
  });
  const gpsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const kalmanRef = useRef<KalmanPositionState>(createKalmanPositionState(0, 0));
  const gpsNoiseRef = useRef(gpsNoiseVar);
  gpsNoiseRef.current = gpsNoiseVar;

  const [broadcastDelaySec, setBroadcastDelaySec] = useState(6.5);
  const [networkRttMs, setNetworkRttMs] = useState(28);
  const [targetBufferMs, setTargetBufferMs] = useState(45);
  const [rttProbeNote, setRttProbeNote] = useState('Click "Measure Real RTT" to ping local origin.');

  // ── Derived Pure Engine Reports ────────────────────────────────────────────
  const wirelessReport = useMemo(
    () =>
      analyzeWirelessSystems({
        bandGhz,
        bandwidthMhz,
        mimoStreams,
        txPowerDbm,
        distanceMeters,
        wallCount,
        wptCoilGapMm,
        irAddress,
        irCommand,
      }),
    [bandGhz, bandwidthMhz, mimoStreams, txPowerDbm, distanceMeters, wallCount, wptCoilGapMm, irAddress, irCommand]
  );

  const irEncoded = useMemo(() => encodeIrNecFrame(irAddress, irCommand), [irAddress, irCommand]);

  const batteryReport = useMemo(
    () =>
      analyzeBatteryPowerGovernor({
        socPct,
        batteryCapacityMah,
        nominalVoltageV: 3.88,
        chargerMaxWatts,
        cellTempC,
        vhwLowFootprintEnabled: vhwLowFootprint,
      }),
    [socPct, batteryCapacityMah, chargerMaxWatts, cellTempC, vhwLowFootprint]
  );

  const harmonyReport = useMemo(
    () =>
      analyzeSystemResourceHarmony({
        cpuCores,
        ramGb,
        romGb,
        dramBandwidthGbs: 68,
        nvmeReadGbs: 7.2,
        bitMatrixCompressionRatio: bitMatrixComp,
        cowDedupFactor: cowDedup,
      }),
    [cpuCores, ramGb, romGb, bitMatrixComp, cowDedup]
  );

  const signalReport = useMemo(
    () => analyzeSignalLatencyWindow(broadcastDelaySec, networkRttMs, targetBufferMs),
    [broadcastDelaySec, networkRttMs, targetBufferMs]
  );

  // ── Hardware Probe Helpers ─────────────────────────────────────────────────
  const refreshProbe = useCallback(async () => {
    const t0 = performance.now();
    const nav = navigator as any;
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    setProbe((prev) => ({
      ...prev,
      cores: nav.hardwareConcurrency || prev.cores,
      memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : prev.memoryGb,
      connectionType: conn?.effectiveType || (nav.onLine ? 'online' : 'offline'),
      downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : prev.downlinkMbps,
      rttMs: typeof conn?.rtt === 'number' ? conn.rtt : prev.rttMs,
    }));
    onProgramElapsed?.(Number((performance.now() - t0).toFixed(2)));
  }, [onProgramElapsed]);

  const handleBluetoothScan = async () => {
    const nav = navigator as any;
    if (!nav.bluetooth?.requestDevice) {
      setIrTransmitLog('Web Bluetooth is not exposed in this browser sandbox; RF link model remains active.');
      return;
    }
    try {
      const dev = await nav.bluetooth.requestDevice({ acceptAllDevices: true });
      setProbe((p) => ({ ...p, lastBtDevice: dev.name || dev.id || 'BLE Peripheral' }));
      setIrTransmitLog(`Paired/detected BLE device: ${dev.name || dev.id}`);
    } catch (err: any) {
      setIrTransmitLog(`Bluetooth scan canceled or blocked: ${err?.message || 'Permission declined'}`);
    }
  };

  const handleReadLiveBattery = async () => {
    const nav = navigator as any;
    if (typeof nav.getBattery !== 'function') {
      setLiveBatteryNote('Browser Battery Status API is restricted here; adjust sliders to model your pack.');
      return;
    }
    try {
      const bat = await nav.getBattery();
      const pct = Math.round(bat.level * 100);
      setSocPct(pct);
      setLiveBatteryNote(
        `Live host battery: ${pct}% (${bat.charging ? 'Charging' : 'Discharging'}) synced into VHW governor.`
      );
    } catch {
      setLiveBatteryNote('Battery API blocked by browser policy; using interactive CC-CV model.');
    }
  };

  const handleAcquireGeo = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation API unavailable in this browser; Kalman filter running on live synthetic track.');
      return;
    }
    setGeoStatus('Requesting live host GPS/network fix...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setGeoStatus(
          `Host fix acquired: ${latitude.toFixed(5)}°, ${longitude.toFixed(5)}° (±${Math.round(accuracy)} m) — feeding Kalman variance.`
        );
        setGpsNoiseVar(Math.max(4, Math.min(40, Math.round(accuracy / 2))));
      },
      (err) => {
        setGeoStatus(`Host GPS declined/unavailable (${err.message}); continuing with live Kalman simulation.`);
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  const handleMeasureRealRtt = async () => {
    const t0 = performance.now();
    try {
      await fetch(window.location.href, { method: 'HEAD', cache: 'no-store' });
      const rtt = Number((performance.now() - t0).toFixed(1));
      setNetworkRttMs(Math.max(1, Math.min(250, Math.round(rtt))));
      setRttProbeNote(`Measured real HTTP HEAD RTT to local origin: ${rtt} ms.`);
      onProgramElapsed?.(rtt);
    } catch {
      setRttProbeNote('Local HEAD probe blocked; using manual RTT slider.');
    }
  };

  // ── Draw NEC 38 kHz IR Pulse Train Canvas ──────────────────────────────────
  useEffect(() => {
    if (subTab !== 'wireless') return;
    const cvs = irCanvasRef.current;
    if (!cvs) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cvs.clientWidth || 360;
    const h = 64;
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    // Draw baseline grid
    ctx.strokeStyle = '#1E2738';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h - 14);
    ctx.lineTo(w, h - 14);
    ctx.stroke();

    // Draw AGC 9ms mark + 4.5ms space + 32 pulse-distance NEC bits
    const highY = 14;
    const lowY = h - 14;
    let x = 8;
    const agcMarkW = Math.max(16, w * 0.08);
    const agcSpaceW = Math.max(8, w * 0.04);
    const remW = Math.max(120, w - x - agcMarkW - agcSpaceW - 14);
    const unitW = remW / (irEncoded.bits.length * 2.5);

    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, lowY);
    ctx.lineTo(x, highY);
    x += agcMarkW;
    ctx.lineTo(x, highY);
    ctx.lineTo(x, lowY);
    x += agcSpaceW;
    ctx.lineTo(x, lowY);

    for (const bit of irEncoded.bits) {
      const mark = unitW * 0.85;
      const space = bit === 1 ? unitW * 2.1 : unitW * 0.9;
      ctx.lineTo(x, highY);
      x += mark;
      ctx.lineTo(x, highY);
      ctx.lineTo(x, lowY);
      x += space;
      ctx.lineTo(x, lowY);
    }
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`NEC 38kHz Frame ${irEncoded.frameHex} (${irEncoded.pulseCount} edges)`, 8, h - 2);
  }, [subTab, irEncoded]);

  // ── Draw Battery CC-CV Fast-Charge Curve Canvas ────────────────────────────
  useEffect(() => {
    if (subTab !== 'battery') return;
    const cvs = batteryCanvasRef.current;
    if (!cvs) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cvs.clientWidth || 440;
    const h = 150;
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    const padL = 36;
    const padR = 14;
    const padT = 16;
    const padB = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // Horizontal grid lines
    ctx.strokeStyle = '#1E2738';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
    }

    // Plot effective charging wattage across 0..100% SoC
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let s = 0; s <= 100; s += 2) {
      const rep = analyzeBatteryPowerGovernor({
        socPct: s,
        batteryCapacityMah,
        nominalVoltageV: 3.88,
        chargerMaxWatts,
        cellTempC,
        vhwLowFootprintEnabled: vhwLowFootprint,
      });
      const px = padL + (s / 100) * plotW;
      const py = padT + plotH - (rep.effectiveChargeWatts / Math.max(15, chargerMaxWatts)) * plotH;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Current SoC vertical marker + dot
    const curX = padL + (socPct / 100) * plotW;
    const curY =
      padT + plotH - (batteryReport.effectiveChargeWatts / Math.max(15, chargerMaxWatts)) * plotH;
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(curX, padT);
    ctx.lineTo(curX, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(curX, curY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Axis labels
    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`${chargerMaxWatts}W`, 4, padT + 6);
    ctx.fillText('0W', 12, padT + plotH + 3);
    ctx.fillText('0%', padL, h - 6);
    ctx.fillText('80% CV Knee', padL + plotW * 0.72, h - 6);
    ctx.fillText('100%', w - 34, h - 6);
  }, [subTab, socPct, batteryCapacityMah, chargerMaxWatts, cellTempC, vhwLowFootprint, batteryReport.effectiveChargeWatts]);

  // ── Live Camera ISP Loop (Synthetic Optical Scene OR Live Webcam) ──────────
  const stopWebcam = useCallback(() => {
    ispStreamRef.current?.getTracks().forEach((t) => t.stop());
    ispStreamRef.current = null;
    setUseWebcam(false);
    setWebcamStatus('Synthetic optical chart + ISO grain stress active.');
  }, []);

  const toggleWebcam = async () => {
    if (useWebcam) {
      stopWebcam();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamStatus('Camera API unavailable here; synthetic noisy optical test scene remains active.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 200, facingMode: 'environment' },
      });
      ispStreamRef.current = stream;
      if (ispVideoRef.current) {
        ispVideoRef.current.srcObject = stream;
        await ispVideoRef.current.play().catch(() => {});
      }
      setUseWebcam(true);
      setWebcamStatus('Live host webcam piping through VHW pixel-level ISP + EIS stabilizer.');
    } catch (err: any) {
      setWebcamStatus(`Webcam unavailable (${err?.message || 'denied'}); synthetic test scene active.`);
      stopWebcam();
    }
  };

  const toggleLiveGyro = async () => {
    if (gyroLiveEnabled) {
      setGyroLiveEnabled(false);
      liveOrientRef.current = null;
      return;
    }
    const DevOri = (window as any).DeviceOrientationEvent;
    if (typeof DevOri?.requestPermission === 'function') {
      try {
        const res = await DevOri.requestPermission();
        if (res !== 'granted') return;
      } catch {
        return;
      }
    }
    setGyroLiveEnabled(true);
  };

  useEffect(() => {
    if (!gyroLiveEnabled) return;
    const handler = (ev: DeviceOrientationEvent) => {
      const gx = typeof ev.gamma === 'number' ? ev.gamma * 0.35 : 0;
      const gy = typeof ev.beta === 'number' ? (ev.beta - 45) * 0.35 : 0;
      liveOrientRef.current = { x: Math.max(-14, Math.min(14, gx)), y: Math.max(-14, Math.min(14, gy)) };
    };
    window.addEventListener('deviceorientation', handler);
    return () => window.removeEventListener('deviceorientation', handler);
  }, [gyroLiveEnabled]);

  useEffect(() => {
    return () => {
      ispStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (subTab !== 'camera') return;
    let rafId = 0;
    let frame = 0;
    const procW = 160;
    const procH = 100;
    const offscreen = document.createElement('canvas');
    offscreen.width = procW;
    offscreen.height = procH;
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true });

    const renderLoop = () => {
      frame++;
      const outCvs = ispCanvasRef.current;
      const rawCvs = ispRawCanvasRef.current;
      if (!outCvs || !rawCvs || !offCtx) {
        rafId = requestAnimationFrame(renderLoop);
        return;
      }

      const st = ispSettingsRef.current;
      const t = frame * 0.06;

      // Compute raw shake (real mobile gyro OR realistic 3-harmonic hand jitter)
      const rawShakeX = liveOrientRef.current
        ? liveOrientRef.current.x
        : simHandshakeRef.current
        ? Math.sin(t * 2.7) * 5.2 + Math.cos(t * 6.3) * 2.6
        : 0;
      const rawShakeY = liveOrientRef.current
        ? liveOrientRef.current.y
        : simHandshakeRef.current
        ? Math.cos(t * 3.1) * 4.4 + Math.sin(t * 5.5) * 2.1
        : 0;

      const nextGyro = stepGyroStabilizer(gyroRef.current, rawShakeX, rawShakeY, 0.14);
      gyroRef.current = nextGyro;

      // Draw source frame into offscreen 160x100 buffer
      const vid = ispVideoRef.current;
      if (useWebcam && vid && vid.readyState >= 2) {
        offCtx.drawImage(vid, 0, 0, procW, procH);
      } else {
        // Rich synthetic optical resolution chart + moving subject + sky gradient
        const grad = offCtx.createLinearGradient(0, 0, 0, procH);
        grad.addColorStop(0, '#0D1B2A');
        grad.addColorStop(0.55, '#1B263B');
        grad.addColorStop(1, '#10151F');
        offCtx.fillStyle = grad;
        offCtx.fillRect(0, 0, procW, procH);

        // Apply simulated camera shake directly to the optical scene so EIS compensation visually locks it steady!
        offCtx.save();
        offCtx.translate(-rawShakeX * 0.7, -rawShakeY * 0.7);

        // Resolution target grid & architectural skyline
        offCtx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        offCtx.lineWidth = 1;
        for (let gx = 10; gx < procW; gx += 20) {
          offCtx.beginPath();
          offCtx.moveTo(gx, 0);
          offCtx.lineTo(gx, procH);
          offCtx.stroke();
        }
        // Center subject ring & moving glowing beacon
        offCtx.fillStyle = '#0EA5E9';
        offCtx.fillRect(24, 58, 22, 34);
        offCtx.fillStyle = '#10B981';
        offCtx.fillRect(114, 48, 24, 44);

        const cx = procW * 0.5 + Math.cos(t * 0.45) * 14;
        const cy = procH * 0.48 + Math.sin(t * 0.35) * 6;
        offCtx.fillStyle = '#F59E0B';
        offCtx.beginPath();
        offCtx.arc(cx, cy, 15, 0, Math.PI * 2);
        offCtx.fill();
        offCtx.strokeStyle = '#E2E8F0';
        offCtx.lineWidth = 2;
        offCtx.beginPath();
        offCtx.arc(cx, cy, 22, 0, Math.PI * 2);
        offCtx.stroke();
        offCtx.fillStyle = '#090C12';
        offCtx.fillRect(cx - 5, cy - 5, 10, 10);

        offCtx.restore();
      }

      const rawImg = offCtx.getImageData(0, 0, procW, procH);
      // Inject deterministic fast ISO sensor grain when simulatedNoiseLevel > 0
      if (st.simulatedNoiseLevel > 0) {
        const d = rawImg.data;
        let seed = (frame * 1664525 + 1013904223) >>> 0;
        const amp = st.simulatedNoiseLevel;
        for (let i = 0; i < d.length; i += 4) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const n = (((seed >>> 16) & 0xff) / 127.5 - 1) * amp;
          d[i] = Math.max(0, Math.min(255, d[i] + n));
          d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
          d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
        }
      }

      // Draw raw noisy sensor preview
      rawCvs.width = procW;
      rawCvs.height = procH;
      const rawCtx = rawCvs.getContext('2d');
      rawCtx?.putImageData(rawImg, 0, 0);

      // Run real pixel-level VHW Optical ISP (EIS + Zoom + Grain Eliminator + Art Mode)
      const { out, metrics } = processCameraIspFrame(
        rawImg.data,
        procW,
        procH,
        st,
        nextGyro.compX * 0.7,
        nextGyro.compY * 0.7
      );

      outCvs.width = procW;
      outCvs.height = procH;
      const outCtx = outCvs.getContext('2d');
      if (outCtx) {
        const outImg = new ImageData(new Uint8ClampedArray(out), procW, procH);
        outCtx.putImageData(outImg, 0, 0);
      }

      // Throttle React telemetry state updates to ~6 Hz to keep canvas butter-smooth
      if (frame % 8 === 0) {
        setIspMetrics(metrics);
        setGyroTelemetry(nextGyro);
      }

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, [subTab, useWebcam]);

  const handleCaptureSnapshot = () => {
    const cvs = ispCanvasRef.current;
    if (!cvs) return;
    setSnapshotUrl(cvs.toDataURL('image/png'));
  };

  // ── Wi-Fi RF CSI Tomography & GPS Kalman Radar Loop ────────────────────────
  useEffect(() => {
    if (subTab !== 'rf-gps') return;
    let rafId = 0;
    let tick = 0;
    const rawTrail: Array<{ x: number; y: number }> = [];
    const fusedTrail: Array<{ x: number; y: number }> = [];

    const stepVisuals = () => {
      tick++;

      // 1. Update Wi-Fi CSI Tomography Canvas
      const csiCvs = csiCanvasRef.current;
      if (csiCvs) {
        const t = tick * 0.028;
        const activeTargets: RfTargetBody[] = csiAnimate
          ? rfTargetsRef.current.map((b, idx) => ({
              ...b,
              x: Math.max(0.14, Math.min(0.86, b.x + Math.sin(t + idx * 2.1) * 0.08)),
              y: Math.max(0.14, Math.min(0.86, b.y + Math.cos(t * 0.85 + idx * 1.4) * 0.07)),
            }))
          : rfTargetsRef.current;

        const csi = computeWifiCsiTomography(activeTargets, csiCarrierGhz, 36, 22);
        const dpr = window.devicePixelRatio || 1;
        const w = csiCvs.clientWidth || 360;
        const h = 190;
        if (csiCvs.width !== Math.round(w * dpr) || csiCvs.height !== Math.round(h * dpr)) {
          csiCvs.width = Math.round(w * dpr);
          csiCvs.height = Math.round(h * dpr);
        }
        const ctx = csiCvs.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.fillStyle = '#090C12';
          ctx.fillRect(0, 0, w, h);

          const cellW = w / csi.gridW;
          const cellH = h / csi.gridH;
          for (let gy = 0; gy < csi.gridH; gy++) {
            for (let gx = 0; gx < csi.gridW; gx++) {
              const v = csi.intensities[gy * csi.gridW + gx];
              const r = Math.round(v > 0.65 ? (v - 0.65) * 650 : 12);
              const g = Math.round(v * 235);
              const b = Math.round(60 + v * 195);
              ctx.fillStyle = `rgb(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)})`;
              ctx.fillRect(gx * cellW, gy * cellH, cellW + 0.6, cellH + 0.6);
            }
          }

          // Corner Wi-Fi TX/RX transceivers
          const corners = [
            [12, 12],
            [w - 12, 12],
            [12, h - 12],
            [w - 12, h - 12],
          ];
          for (const [cx, cy] of corners) {
            ctx.fillStyle = '#22D3EE';
            ctx.beginPath();
            ctx.arc(cx, cy, 4, 0, Math.PI * 2);
            ctx.fill();
          }

          // Detected target crosshairs
          ctx.strokeStyle = '#F8FAFC';
          ctx.lineWidth = 1.2;
          for (const b of activeTargets) {
            const bx = b.x * w;
            const by = b.y * h;
            ctx.beginPath();
            ctx.arc(bx, by, 9, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        if (tick % 12 === 0) {
          setCsiStats({
            wavelengthMm: csi.wavelengthMm,
            phaseShiftRad: csi.phaseShiftRad,
            clusters: csi.detectedClusters,
          });
        }
      }

      // 2. Update GPS 2D Kalman Sensor-Fusion Radar (every 4 frames ~ 15 Hz)
      const gpsCvs = gpsCanvasRef.current;
      if (gpsCvs && tick % 4 === 0) {
        const theta = tick * 0.02;
        const trueX = Math.cos(theta) * 28;
        const trueY = Math.sin(theta * 0.8) * 22;
        const sigma = Math.sqrt(gpsNoiseRef.current);
        // Deterministic pseudo-random multipath jitter
        const n1 = Math.sin(tick * 12.9898) * 43758.5453;
        const n2 = Math.cos(tick * 78.233) * 19341.213;
        const jx = ((n1 - Math.floor(n1)) - 0.5) * 2 * sigma;
        const jy = ((n2 - Math.floor(n2)) - 0.5) * 2 * sigma;
        const measX = trueX + jx;
        const measY = trueY + jy;

        const step = stepKalmanPosition(kalmanRef.current, measX, measY, 0.25, gpsNoiseRef.current);
        kalmanRef.current = step.next;

        rawTrail.push({ x: measX, y: measY });
        fusedTrail.push({ x: step.next.x, y: step.next.y });
        if (rawTrail.length > 48) rawTrail.shift();
        if (fusedTrail.length > 48) fusedTrail.shift();

        const dpr = window.devicePixelRatio || 1;
        const w = gpsCvs.clientWidth || 360;
        const h = 190;
        if (gpsCvs.width !== Math.round(w * dpr) || gpsCvs.height !== Math.round(h * dpr)) {
          gpsCvs.width = Math.round(w * dpr);
          gpsCvs.height = Math.round(h * dpr);
        }
        const ctx = gpsCvs.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.fillStyle = '#090C12';
          ctx.fillRect(0, 0, w, h);

          const cx = w * 0.5;
          const cy = h * 0.5;
          const scale = Math.min(w, h) / 92;

          // Radar rings
          ctx.strokeStyle = '#1E2738';
          ctx.lineWidth = 1;
          for (const r of [15, 30, 42]) {
            ctx.beginPath();
            ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(cx, 8);
          ctx.lineTo(cx, h - 8);
          ctx.moveTo(8, cy);
          ctx.lineTo(w - 8, cy);
          ctx.stroke();

          // Raw noisy GPS fixes (amber dots)
          ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
          for (const p of rawTrail) {
            ctx.beginPath();
            ctx.arc(cx + p.x * scale, cy - p.y * scale, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Kalman smoothed trajectory (emerald line)
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 2;
          ctx.beginPath();
          fusedTrail.forEach((p, idx) => {
            const px = cx + p.x * scale;
            const py = cy - p.y * scale;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          // Current fused position beacon
          const last = fusedTrail[fusedTrail.length - 1];
          if (last) {
            ctx.fillStyle = '#22D3EE';
            ctx.beginPath();
            ctx.arc(cx + last.x * scale, cy - last.y * scale, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (tick % 16 === 0) {
          setKalmanStats({
            x: step.next.x,
            y: step.next.y,
            gain: step.kalmanGain,
            innovationM: step.innovationM,
            rawErrM: Number(Math.hypot(measX - trueX, measY - trueY).toFixed(2)),
            fusedErrM: Number(Math.hypot(step.next.x - trueX, step.next.y - trueY).toFixed(2)),
          });
        }
      }

      rafId = requestAnimationFrame(stepVisuals);
    };

    rafId = requestAnimationFrame(stepVisuals);
    return () => cancelAnimationFrame(rafId);
  }, [subTab, csiCarrierGhz, csiAnimate]);

  const handleCsiCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.1, Math.min(0.9, (e.clientY - rect.top) / rect.height));
    setRfTargets((prev) => [
      { ...prev[0], x: nx, y: ny },
      ...prev.slice(1),
    ]);
  };

  return (
    <div className="space-y-4">
      {/* Compact 4-Metric Unified Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-3">
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>Wireless TX/RX · wGPU</span>
            <Wifi className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-[#E6EDF7] tabular-nums">
            {wirelessReport.shannonDownlinkMbps.toLocaleString()} Mbps
          </div>
          <div className="text-[11px] font-mono text-cyan-300 tabular-nums">
            wGPU {wirelessReport.wgpuTileThroughputFps} FPS · WPT {wirelessReport.wptEfficiencyPct}%
          </div>
        </div>

        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-3">
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>Battery &amp; Power Governor</span>
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-[#E6EDF7] tabular-nums">
            {batteryReport.effectiveChargeWatts} W · {batteryReport.vhwRuntimeHours}h
          </div>
          <div className="text-[11px] font-mono text-emerald-300 tabular-nums">
            {batteryReport.chargePhase} · -{batteryReport.powerSavingsPct}% VHW draw
          </div>
        </div>

        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-3">
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>Camera ISP &amp; Auto-Gyro</span>
            <Camera className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-[#E6EDF7] tabular-nums">
            +{ispMetrics.psnrGainDb} dB PSNR
          </div>
          <div className="text-[11px] font-mono text-amber-300 tabular-nums">
            EIS {gyroTelemetry.shakeReductionPct}% · {ispSettings.zoomFactor.toFixed(1)}× Zoom
          </div>
        </div>

        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-3">
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>RF CSI &amp; GPS Kalman</span>
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-[#E6EDF7] tabular-nums">
            {csiCarrierGhz} GHz · ±{kalmanStats.fusedErrM}m
          </div>
          <div className="text-[11px] font-mono text-slate-300 tabular-nums">
            Sync Offset {signalReport.vhwReplayOffsetMs} ms
          </div>
        </div>
      </div>

      {/* Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#10151F] border border-[#1E2738] rounded-xl p-2.5">
        <div className="flex items-center gap-1 overflow-x-auto bg-[#090C12] border border-[#1E2738] rounded-lg p-1">
          {[
            { id: 'audio' as const, label: 'Audio DSP & Voice', icon: AudioLines },
            { id: 'external' as const, label: 'Drones · BT · External', icon: Speaker },
            { id: 'wireless' as const, label: 'Wireless · WPT · IR', icon: Wifi },
            { id: 'battery' as const, label: 'Battery · CPU/RAM', icon: BatteryCharging },
            { id: 'camera' as const, label: 'Camera ISP & Gyro', icon: Camera },
            { id: 'rf-gps' as const, label: 'GPS · Wi-Fi RF', icon: Compass },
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

        <button
          onClick={refreshProbe}
          className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-slate-200 hover:border-cyan-500/40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
          <span>Probe Host Radios</span>
        </button>
      </div>

      {/* ── SUB-TAB 0: REAL-TIME AUDIO DSP, MIC NR, VOCAL MOD & SPEAKER MASTER ─ */}
      {subTab === 'audio' && <AudioDspStudioPanel />}

      {/* ── SUB-TAB 0B: EXTERNAL DEVICE HYPER-LINKS (DRONES, BT, WI-FI, MESH) ─ */}
      {subTab === 'external' && <ExternalDeviceLinksPanel />}

      {/* ── SUB-TAB 1: WIRELESS · wGPU · WPT · IR BLASTER ─────────────────── */}
      {subTab === 'wireless' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Controls */}
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7]">
                RF Link Budget, Wireless GPU, WPT &amp; IR Encoder
              </h3>
              <span
                className={`font-mono text-xs font-semibold ${
                  wirelessReport.linkVerdict === 'OPTIMAL'
                    ? 'text-emerald-400'
                    : wirelessReport.linkVerdict === 'GOOD'
                    ? 'text-cyan-400'
                    : 'text-amber-400'
                }`}
              >
                {wirelessReport.linkVerdict} ({wirelessReport.snrDb} dB SNR)
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <div className="text-[11px] text-slate-400 mb-1">Carrier Band</div>
                <div className="grid grid-cols-3 gap-1">
                  {([2.4, 5.0, 6.0] as const).map((b) => (
                    <button
                      key={b}
                      onClick={() => setBandGhz(b)}
                      className={`py-1 rounded text-xs font-mono border ${
                        bandGhz === b
                          ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                          : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                      }`}
                    >
                      {b}G
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-400 mb-1">Channel Width</div>
                <select
                  value={bandwidthMhz}
                  onChange={(e) => setBandwidthMhz(Number(e.target.value) as any)}
                  className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 text-xs font-mono text-slate-200"
                >
                  {[20, 40, 80, 160, 320].map((bw) => (
                    <option key={bw} value={bw}>
                      {bw} MHz
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="text-[11px] text-slate-400 mb-1">MIMO Streams</div>
                <select
                  value={mimoStreams}
                  onChange={(e) => setMimoStreams(Number(e.target.value) as any)}
                  className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 text-xs font-mono text-slate-200"
                >
                  {[1, 2, 4, 8].map((s) => (
                    <option key={s} value={s}>
                      {s}×{s} MIMO
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Link Distance</span>
                  <span className="font-mono text-slate-200 tabular-nums">{distanceMeters} m</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={60}
                  step={1}
                  value={distanceMeters}
                  onChange={(e) => setDistanceMeters(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Wall Barriers</span>
                    <span className="font-mono text-slate-200 tabular-nums">{wallCount}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={1}
                    value={wallCount}
                    onChange={(e) => setWallCount(Number(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>TX Power</span>
                    <span className="font-mono text-slate-200 tabular-nums">{txPowerDbm} dBm</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={23}
                    step={1}
                    value={txPowerDbm}
                    onChange={(e) => setTxPowerDbm(Number(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Wireless Power Transfer (Qi2 Inductive Coil Gap)</span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    {wptCoilGapMm} mm → {wirelessReport.wptEfficiencyPct}% ({wirelessReport.wptDeliveredWatts} W)
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={25}
                  step={1}
                  value={wptCoilGapMm}
                  onChange={(e) => setWptCoilGapMm(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>

            {/* IR Blaster 38 kHz NEC Encoder */}
            <div className="pt-3 border-t border-[#1E2738] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#E6EDF7]">
                  IR Blaster 38 kHz NEC Pulse-Distance Encoder
                </span>
                <span className="font-mono text-xs text-cyan-300 tabular-nums">
                  {wirelessReport.irNecFrameHex}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {IR_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => {
                      setIrAddress(p.addr);
                      setIrCommand(p.cmd);
                      setIrTransmitLog(
                        `Encoded ${p.label} NEC frame (${encodeIrNecFrame(p.addr, p.cmd).frameHex}) — browser hardware IR LEDs require native Android/USB bridge.`
                      );
                    }}
                    className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] text-[11px] font-mono text-slate-300 hover:border-cyan-500/40"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <canvas
                ref={irCanvasRef}
                className="w-full h-16 rounded-lg border border-[#1E2738] block"
              />
              <div className="text-[11px] font-mono text-slate-400">{irTransmitLog}</div>
            </div>
          </div>

          {/* Right: Telemetry Breakdown + Live Host Radio Hardware Probe */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              <div className="text-sm font-semibold text-[#E6EDF7] border-b border-[#1E2738] pb-2">
                Computed Shannon-Hartley TX/RX, wGPU &amp; Bluetooth 5.4 Telemetry
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400">DOWNLINK (RX)</div>
                  <div className="text-sm font-bold text-emerald-300 mt-0.5">
                    {wirelessReport.shannonDownlinkMbps} Mbps
                  </div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400">UPLINK (TX)</div>
                  <div className="text-sm font-bold text-cyan-300 mt-0.5">
                    {wirelessReport.shannonUplinkMbps} Mbps
                  </div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400">wGPU STREAM</div>
                  <div className="text-sm font-bold text-amber-300 mt-0.5">
                    {wirelessReport.wgpuTileThroughputFps} FPS
                  </div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400">PATH LOSS / RX</div>
                  <div className="text-sm font-bold text-slate-200 mt-0.5">
                    {wirelessReport.pathLossDb} dB · {wirelessReport.rxPowerDbm} dBm
                  </div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400">BT 5.4 LE 2M</div>
                  <div className="text-sm font-bold text-cyan-300 mt-0.5">
                    {wirelessReport.bluetoothThroughputMbps} Mbps · {wirelessReport.bluetoothLeRangeM}m
                  </div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400">WPT DELIVERED</div>
                  <div className="text-sm font-bold text-emerald-300 mt-0.5">
                    {wirelessReport.wptDeliveredWatts} W ({wirelessReport.wptEfficiencyPct}%)
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
                <h4 className="text-sm font-semibold text-[#E6EDF7]">
                  Live Browser Host Hardware &amp; Radio Capability Probe
                </h4>
                <button
                  onClick={handleBluetoothScan}
                  className="px-2.5 py-1 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-cyan-300 hover:border-cyan-500/40 flex items-center gap-1.5"
                >
                  <Bluetooth className="w-3.5 h-3.5" />
                  <span>Scan BLE</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 flex justify-between">
                  <span className="text-slate-400">Network Link</span>
                  <span className="text-emerald-300">
                    {probe.connectionType}
                    {probe.downlinkMbps ? ` · ${probe.downlinkMbps} Mbps` : ''}
                  </span>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 flex justify-between">
                  <span className="text-slate-400">Host CPU / RAM</span>
                  <span className="text-slate-200 tabular-nums">
                    {probe.cores}T / {probe.memoryGb ? `${probe.memoryGb} GB` : 'Sandbox'}
                  </span>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 flex justify-between">
                  <span className="text-slate-400">Web Bluetooth</span>
                  <span className={probe.bluetoothAvailable ? 'text-emerald-300' : 'text-amber-300'}>
                    {probe.lastBtDevice || (probe.bluetoothAvailable ? 'Available' : 'Simulated')}
                  </span>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 flex justify-between">
                  <span className="text-slate-400">Camera / GPS</span>
                  <span className="text-cyan-300">
                    {probe.cameraAvailable ? 'Cam OK' : 'Sim'} · {probe.geoAvailable ? 'GPS OK' : 'Sim'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Web browsers expose Network Info, Web Bluetooth, Camera, Geolocation, and Battery APIs where permitted; low-level RF TX power, WPT coils, and IR LEDs run our deterministic physics/protocol models.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 2: BATTERY CC-CV GOVERNOR & CPU/RAM/ROM OPTIMIZER ─────── */}
      {subTab === 'battery' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Battery Efficiency & CC-CV Fast Charging */}
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-400" />
                <span>CC-CV Fast Charging &amp; Battery Power Governor</span>
              </h3>
              <button
                onClick={handleReadLiveBattery}
                className="px-2.5 py-1 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-emerald-300 hover:border-emerald-500/40 whitespace-nowrap"
              >
                Read Host Battery
              </button>
            </div>

            <div className="text-[11px] font-mono text-slate-400">{liveBatteryNote}</div>

            <canvas
              ref={batteryCanvasRef}
              className="w-full h-[150px] rounded-lg border border-[#1E2738] block"
            />

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>State of Charge (SoC)</span>
                  <span className="font-mono text-slate-200 tabular-nums">{socPct}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={1}
                  value={socPct}
                  onChange={(e) => setSocPct(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Charger Peak</span>
                    <span className="font-mono text-slate-200 tabular-nums">{chargerMaxWatts} W</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={120}
                    step={5}
                    value={chargerMaxWatts}
                    onChange={(e) => setChargerMaxWatts(Number(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Cell Temperature</span>
                    <span
                      className={`font-mono tabular-nums ${
                        cellTempC > 38 ? 'text-amber-300' : 'text-slate-200'
                      }`}
                    >
                      {cellTempC} °C
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={50}
                    step={1}
                    value={cellTempC}
                    onChange={(e) => setCellTempC(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
                <div>
                  <div className="text-xs font-medium text-[#E6EDF7]">
                    VHW Low-Footprint L2 Power Governor
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Keeps 2-bit weight planes cache-resident to reduce DRAM refresh &amp; wake power.
                  </div>
                </div>
                <button
                  onClick={() => setVhwLowFootprint((v) => !v)}
                  className={`px-3 py-1 rounded-md text-xs font-mono font-bold border ${
                    vhwLowFootprint
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-[#161E2E] text-slate-400 border-[#1E2738]'
                  }`}
                >
                  {vhwLowFootprint ? 'ENABLED' : 'BYPASS'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">TO 80% / 100%</div>
                <div className="text-cyan-300 font-bold">
                  {batteryReport.minutesTo80Pct}m / {batteryReport.minutesTo100Pct}m
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">I²R HEAT LOSS</div>
                <div className="text-amber-300 font-bold">{batteryReport.thermalLossWatts} W</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">RUNTIME GAIN</div>
                <div className="text-emerald-300 font-bold">
                  {batteryReport.baselineRuntimeHours}h → {batteryReport.vhwRuntimeHours}h
                </div>
              </div>
            </div>
          </div>

          {/* Low-Footprint CPU / RAM / ROM Relationship Optimizer */}
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span>Low-Footprint CPU · RAM · ROM Relationship Optimizer</span>
              </h3>
              <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
                Harmony {harmonyReport.harmonyIndex}/100
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Host CPU Threads</span>
                  <span className="font-mono text-slate-200 tabular-nums">{cpuCores}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={64}
                  step={2}
                  value={cpuCores}
                  onChange={(e) => setCpuCores(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Physical RAM</span>
                  <span className="font-mono text-slate-200 tabular-nums">{ramGb} GB</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={128}
                  step={2}
                  value={ramGb}
                  onChange={(e) => setRamGb(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Physical ROM / NVMe</span>
                  <span className="font-mono text-slate-200 tabular-nums">{romGb} GB</span>
                </div>
                <input
                  type="range"
                  min={64}
                  max={4096}
                  step={64}
                  value={romGb}
                  onChange={(e) => setRomGb(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Bit-Matrix Ratio (b1.58)</span>
                  <span className="font-mono text-emerald-300 tabular-nums">{bitMatrixComp.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={16}
                  step={0.1}
                  value={bitMatrixComp}
                  onChange={(e) => setBitMatrixComp(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>

            <div className="text-xs">
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Zero-Copy CoW Page-Table Deduplication Factor</span>
                <span className="font-mono text-cyan-300 tabular-nums">{cowDedup.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={0.2}
                value={cowDedup}
                onChange={(e) => setCowDedup(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">LOGICAL vRAM</div>
                <div className="text-sm font-bold text-cyan-300 mt-0.5">
                  {harmonyReport.effectiveLogicalRamGb} GB
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">LOGICAL vROM</div>
                <div className="text-sm font-bold text-emerald-300 mt-0.5">
                  {harmonyReport.effectiveLogicalRomGb} GB
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">L2 CACHE HIT</div>
                <div className="text-sm font-bold text-amber-300 mt-0.5">
                  {harmonyReport.cacheHitBoostPct}%
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">EFF. MEM BW</div>
                <div className="text-sm font-bold text-slate-200 mt-0.5">
                  {harmonyReport.effectiveMemoryBandwidthGbs} GB/s
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 col-span-2">
                <div className="text-[10px] text-slate-400">SPARSE CoW INDEXED SCAN</div>
                <div className="text-sm font-bold text-cyan-300 mt-0.5">
                  {harmonyReport.virtualIndexedScanTbs} TB/s logical span
                </div>
              </div>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 text-xs text-slate-300 leading-relaxed">
              {harmonyReport.bottleneckNote}
            </div>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 3: REAL-TIME OPTICAL CAMERA ISP & AUTO-GYRO ───────────── */}
      {subTab === 'camera' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <video ref={ispVideoRef} muted playsInline className="hidden" />

          {/* Dual Live Sensor View (Raw Input vs VHW Processed ISP Output) */}
          <div className="lg:col-span-7 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                <span>Real-Time Pixel-Level Optical ISP Pipeline</span>
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleWebcam}
                  className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                    useWebcam
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-[#161E2E] text-cyan-300 border-[#1E2738] hover:border-cyan-500/40'
                  }`}
                >
                  {useWebcam ? 'Stop Webcam' : 'Use Live Webcam'}
                </button>
                <button
                  onClick={handleCaptureSnapshot}
                  className="px-3 py-1 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Capture Art Frame</span>
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono text-slate-400">{webcamStatus}</div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>RAW SENSOR (SHAKING + GRAIN)</span>
                  <span className="text-amber-300 tabular-nums">σ={ispMetrics.inputNoiseStd}</span>
                </div>
                <canvas
                  ref={ispRawCanvasRef}
                  className="w-full aspect-[16/10] rounded-lg border border-[#1E2738] bg-[#090C12] block"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>VHW ISP (EIS + DENOISE + ART)</span>
                  <span className="text-emerald-300 tabular-nums">
                    σ={ispMetrics.outputNoiseStd} (+{ispMetrics.psnrGainDb} dB)
                  </span>
                </div>
                <canvas
                  ref={ispCanvasRef}
                  className="w-full aspect-[16/10] rounded-lg border border-cyan-500/40 bg-[#090C12] block"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 font-mono text-xs tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">PSNR GAIN</div>
                <div className="text-emerald-300 font-bold">+{ispMetrics.psnrGainDb} dB</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">EIS REDUCTION</div>
                <div className="text-cyan-300 font-bold">{gyroTelemetry.shakeReductionPct}%</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">GYRO COMP</div>
                <div className="text-slate-200 font-bold">
                  {gyroTelemetry.compX.toFixed(1)}, {gyroTelemetry.compY.toFixed(1)}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[10px] text-slate-400">ISP PASS</div>
                <div className="text-amber-300 font-bold">{ispMetrics.ispElapsedMs} ms</div>
              </div>
            </div>

            {snapshotUrl && (
              <div className="flex items-center justify-between gap-3 bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
                <div className="flex items-center gap-3">
                  <img
                    src={snapshotUrl}
                    alt="Captured VHW ISP Frame"
                    className="w-20 h-12 object-cover rounded border border-cyan-500/40"
                  />
                  <div className="text-xs">
                    <div className="text-[#E6EDF7] font-medium">Captured Art Snapshot Ready</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Mode: {ispSettings.artMode} · Zoom {ispSettings.zoomFactor.toFixed(1)}× · +{ispMetrics.psnrGainDb} dB
                    </div>
                  </div>
                </div>
                <a
                  href={snapshotUrl}
                  download={`vhw-isp-${ispSettings.artMode}.png`}
                  className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-xs text-cyan-300 hover:border-cyan-500/40"
                >
                  Save PNG
                </a>
              </div>
            )}
          </div>

          {/* Optical ISP Controls */}
          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
            <div className="text-sm font-semibold text-[#E6EDF7] border-b border-[#1E2738] pb-2">
              Optical ISP, Grain Eliminator, Zoom &amp; Auto-Gyro Controls
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Optimum Bilinear Digital Zoom</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {ispSettings.zoomFactor.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={4.0}
                  step={0.1}
                  value={ispSettings.zoomFactor}
                  onChange={(e) =>
                    setIspSettings((s) => ({ ...s, zoomFactor: Number(e.target.value) }))
                  }
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Real-Time Grain / Noise Eliminator</span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    {Math.round(ispSettings.denoiseStrength * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={ispSettings.denoiseStrength}
                  onChange={(e) =>
                    setIspSettings((s) => ({ ...s, denoiseStrength: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Simulated High-ISO Sensor Grain Stress</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {ispSettings.simulatedNoiseLevel}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  step={1}
                  value={ispSettings.simulatedNoiseLevel}
                  onChange={(e) =>
                    setIspSettings((s) => ({ ...s, simulatedNoiseLevel: Number(e.target.value) }))
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-slate-400">Real-Time Art Capture Mode</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'clean', label: 'Clean Optical' },
                    { id: 'bokeh-portrait', label: 'Bokeh Portrait Blur' },
                    { id: 'motion-art', label: 'Motion-Art Trail' },
                    { id: 'cyber-edge', label: 'Cyber-Edge Art' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setIspSettings((s) => ({ ...s, artMode: m.id }))}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border text-left flex items-center gap-1.5 ${
                      ispSettings.artMode === m.id
                        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                        : 'bg-[#090C12] text-slate-400 border-[#1E2738] hover:text-slate-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#1E2738]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Digital EIS Stabilization</span>
                <button
                  onClick={() =>
                    setIspSettings((s) => ({ ...s, eisStabilization: !s.eisStabilization }))
                  }
                  className={`px-3 py-1 rounded font-mono font-bold border ${
                    ispSettings.eisStabilization
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                  }`}
                >
                  {ispSettings.eisStabilization ? 'EIS LOCKED' : 'EIS OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Simulated Hand-Shake Stress</span>
                <button
                  onClick={() => setSimHandshake((v) => !v)}
                  className={`px-3 py-1 rounded font-mono border ${
                    simHandshake
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                  }`}
                >
                  {simHandshake ? 'SHAKE ON' : 'STILL'}
                </button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Mobile Device Gyroscope Hook</span>
                <button
                  onClick={toggleLiveGyro}
                  className={`px-3 py-1 rounded font-mono border ${
                    gyroLiveEnabled
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                      : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                  }`}
                >
                  {gyroLiveEnabled ? 'GYRO LIVE' : 'ENABLE GYRO'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 4: GPS KALMAN · WI-FI RF IMAGING · SIGNAL DELAY SYNC ──── */}
      {subTab === 'rf-gps' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Wi-Fi CSI Multipath RF Tomography */}
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Radio className="w-4 h-4 text-cyan-400" />
                  <span>Wi-Fi CSI Radio-Wave Imaging (RF Tomography)</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {([2.4, 5.0] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => setCsiCarrierGhz(g)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                        csiCarrierGhz === g
                          ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                          : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
                      }`}
                    >
                      {g} GHz
                    </button>
                  ))}
                  <button
                    onClick={() => setCsiAnimate((v) => !v)}
                    className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#090C12] border border-[#1E2738] text-slate-300"
                  >
                    {csiAnimate ? 'Pause' : 'Animate'}
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-400">
                Fresnel-zone multipath CSI scattering across 4 room transceivers. Click anywhere on the map to reposition Subject A.
              </p>

              <canvas
                ref={csiCanvasRef}
                onClick={handleCsiCanvasClick}
                className="w-full h-[190px] rounded-lg border border-[#1E2738] cursor-crosshair block"
              />

              <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                  <div className="text-[10px] text-slate-400">WAVELENGTH λ</div>
                  <div className="text-cyan-300 font-bold">{csiStats.wavelengthMm} mm</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                  <div className="text-[10px] text-slate-400">PHASE SHIFT</div>
                  <div className="text-emerald-300 font-bold">{csiStats.phaseShiftRad} rad</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                  <div className="text-[10px] text-slate-400">DETECTED BODIES</div>
                  <div className="text-amber-300 font-bold">{csiStats.clusters} clusters</div>
                </div>
              </div>
            </div>

            {/* GPS 2D Kalman Sensor-Fusion Positioning */}
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <LocateFixed className="w-4 h-4 text-emerald-400" />
                  <span>GPS 2D Kalman Positioning &amp; Device Fusion</span>
                </h3>
                <button
                  onClick={handleAcquireGeo}
                  className="px-2.5 py-1 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-emerald-300 hover:border-emerald-500/40"
                >
                  Acquire Live GPS Fix
                </button>
              </div>

              <div className="text-[11px] font-mono text-slate-400">{geoStatus}</div>

              <canvas
                ref={gpsCanvasRef}
                className="w-full h-[190px] rounded-lg border border-[#1E2738] block"
              />

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Urban Multipath Measurement Variance (R)</span>
                  <span className="font-mono text-slate-200 tabular-nums">{gpsNoiseVar} m²</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={40}
                  step={1}
                  value={gpsNoiseVar}
                  onChange={(e) => setGpsNoiseVar(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
                <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                  <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                    <div className="text-[10px] text-slate-400">RAW GPS ERR</div>
                    <div className="text-amber-300 font-bold">±{kalmanStats.rawErrM} m</div>
                  </div>
                  <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                    <div className="text-[10px] text-slate-400">KALMAN ERR</div>
                    <div className="text-emerald-300 font-bold">±{kalmanStats.fusedErrM} m</div>
                  </div>
                  <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                    <div className="text-[10px] text-slate-400">KALMAN GAIN K</div>
                    <div className="text-cyan-300 font-bold">{kalmanStats.gain}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Broadcast / Network Signal-Delay & Reversible Replay Synchronizer */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Clock className="w-4 h-4 text-cyan-400" />
                <span>VHW Signal-Delay Telemetry &amp; Reversible Replay Synchronizer</span>
              </h3>
              <button
                onClick={handleMeasureRealRtt}
                className="px-3 py-1 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-cyan-300 hover:border-cyan-500/40 flex items-center gap-1.5"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Measure Real RTT</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Broadcast Stream Buffer Delay</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {broadcastDelaySec.toFixed(1)} s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={30}
                  step={0.5}
                  value={broadcastDelaySec}
                  onChange={(e) => setBroadcastDelaySec(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Measured Network RTT</span>
                  <span className="font-mono text-slate-200 tabular-nums">{networkRttMs} ms</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={250}
                  step={1}
                  value={networkRttMs}
                  onChange={(e) => setNetworkRttMs(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>VHW De-Jitter Replay Buffer</span>
                  <span className="font-mono text-slate-200 tabular-nums">{targetBufferMs} ms</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={150}
                  step={5}
                  value={targetBufferMs}
                  onChange={(e) => setTargetBufferMs(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-xs tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                <div className="text-[10px] text-slate-400">BROADCAST DELAY</div>
                <div className="text-slate-200 font-bold">{signalReport.broadcastDelayMs} ms</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                <div className="text-[10px] text-slate-400">NETWORK RTT</div>
                <div className="text-emerald-300 font-bold">{signalReport.networkRttMs} ms</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                <div className="text-[10px] text-slate-400">REPLAY ALIGN OFFSET</div>
                <div className="text-cyan-300 font-bold">{signalReport.vhwReplayOffsetMs} ms</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                <div className="text-[10px] text-slate-400">SYNC JITTER</div>
                <div className="text-amber-300 font-bold">±{signalReport.effectiveSyncJitterMs} ms</div>
              </div>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex items-start gap-2.5 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-mono text-[11px] text-slate-400">{rttProbeNote}</div>
                <p className="leading-relaxed">{signalReport.causalityGuardNote}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
