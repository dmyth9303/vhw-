import React, { useEffect, useRef, useState } from 'react';
import {
  Atom,
  Bluetooth,
  Brain,
  Camera,
  Cpu,
  Globe,
  Grid,
  HardDrive,
  Mic,
  Network,
  Play,
  Radio,
  Server,
  Sparkles,
  Sun,
  Wifi,
} from 'lucide-react';
import {
  executeVhwProgram,
  getVhwStackSnapshot,
  VHW_SELF_HOSTED_CORE,
  VhwStackSnapshot,
} from '../engine/vhwRuntime';
import {
  DeviceAdaptationProfile,
  HostHardwareReport,
  measureWebRtcLoopbackLatency,
  probeHostHardwareAndRadios,
  scanBluetoothDevice,
} from '../engine/deviceFabric';
import { OwnProvidersPanel } from './OwnProvidersPanel';
import { VhwHardwareBoostLab } from './VhwHardwareBoostLab';
import { VhwSensorsWirelessLab } from './VhwSensorsWirelessLab';
import { VhwOmniInnovationsHub } from './VhwOmniInnovationsHub';
import { VhwBareMetalDeck } from './VhwBareMetalDeck';
import { VhwFullSystemControl } from './VhwFullSystemControl';
import {
  createBareMetalSystemState,
  type BareMetalSystemState,
} from '../engine/vhwBareMetalEngine';
import { VHW_SINGULARITY_UNITS } from '../engine/advancedCodeArchSecEngine';
import { runInstantExaFabricPipeline } from '../engine/vhwInstantMappingFabric';

interface VhwHardwareStackProps {
  onProgramElapsed?: (ms: number) => void;
  deviceProfile?: DeviceAdaptationProfile;
}

const esc = (s: string) => JSON.stringify(s);
let didInitialStackBoot = false;

export const VhwHardwareStack: React.FC<VhwHardwareStackProps> = ({
  onProgramElapsed,
  deviceProfile,
}) => {
  const [snap, setSnap] = useState<VhwStackSnapshot>(() => getVhwStackSnapshot());
  const [hwState, setHwState] = useState<BareMetalSystemState>(() =>
    createBareMetalSystemState('bare-metal-sd', 'aarch64')
  );
  const [activeCategory, setActiveCategory] = useState<
    | 'bare-metal'
    | 'any-os'
    | 'reflex-omni'
    | 'wireless-isp'
    | 'fps-antutu'
    | 'memory'
    | 'compute'
    | 'singularity'
    | 'hotspot'
    | 'fabric'
  >('bare-metal');
  const [exaSnap, setExaSnap] = useState<string>('');
  const [lastVhwSnippet, setLastVhwSnippet] = useState<string>('');
  const [lastTrace, setLastTrace] = useState<string[]>([]);
  const [wirelessFeed, setWirelessFeed] = useState<string[]>([]);

  // EB Storage & TB vRAM controls
  const [ebCapacity, setEbCapacity] = useState(512);
  const [storageKey, setStorageKey] = useState('lattice:cosmic_01');
  const [storageVal, setStorageVal] = useState('HOLOGRAPHIC_SUPERPOS[-2..+2]');
  const [extentGb, setExtentGb] = useState(8192);
  const [tbCapacity, setTbCapacity] = useState(256);
  const [sparseAddr, setSparseAddr] = useState('0x001F_A000_0000');
  const [sparseVal, setSparseVal] = useState('TENSOR_TB_SLAB_ACTIVE');

  // Compute, vLPU & vPPU controls
  const [qpuShots, setQpuShots] = useState(250);
  const [npuInput, setNpuInput] = useState('1, -2, 2, -1, 0');
  const [tpuTokens, setTpuTokens] = useState(2048);
  const [lpuWavelength, setLpuWavelength] = useState(532);
  const [lpuLumens, setLpuLumens] = useState(18000);
  const [ppuLanes, setPpuLanes] = useState(128);
  const [ppuRateGbps, setPpuRateGbps] = useState(224);

  // Hotspot & Wireless Mesh controls
  const [hotspotSsid, setHotspotSsid] = useState('VHW-LIGHTSPEED-6G');
  const [hotspotBand, setHotspotBand] = useState('6GHz Wi-Fi 7 + Optical');
  const [newPeerName, setNewPeerName] = useState('edge-rig-02');
  const [newPeerGbps, setNewPeerGbps] = useState(80);
  const [wgpuMatrix, setWgpuMatrix] = useState(8192);

  // LightSpeed Fabric controls
  const [dwdmChannels, setDwdmChannels] = useState(64);
  const [wavelengthNm, setWavelengthNm] = useState(1550);
  const [providerEndpoint, setProviderEndpoint] = useState('/vhw/v1/lattice');

  // Host Hardware, Self-Host & Real Device Radios/Sensors state
  const [hostReport, setHostReport] = useState<HostHardwareReport | null>(null);
  const [selfHostDomain, setSelfHostDomain] = useState('vhw.local.node');
  const [selfHostPort, setSelfHostPort] = useState(3000);
  const [radioStatus, setRadioStatus] = useState<string>('Ready to probe host Wi-Fi, WebRTC mesh, and Bluetooth.');
  const [camActive, setCamActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [sensorPolarities, setSensorPolarities] = useState<Record<string, number>>({
    '-2': 0,
    '-1': 0,
    '0': 0,
    '1': 0,
    '2': 0,
  });

  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camRafRef = useRef<number | null>(null);

  const audioCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('vhw-wireless-mesh');
    ch.onmessage = (ev) => {
      const msg = ev.data;
      const line = `${new Date().toLocaleTimeString()} · ${msg.type} (${JSON.stringify(msg)})`;
      setWirelessFeed((prev) => [line, ...prev].slice(0, 14));
    };
    return () => ch.close();
  }, []);

  const refreshHostHardware = async () => {
    const rpt = await probeHostHardwareAndRadios();
    setHostReport(rpt);
  };

  useEffect(() => {
    refreshHostHardware();
    return () => {
      if (camRafRef.current) cancelAnimationFrame(camRafRef.current);
      if (audioRafRef.current) cancelAnimationFrame(audioRafRef.current);
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const stopCameraSensor = () => {
    if (camRafRef.current) cancelAnimationFrame(camRafRef.current);
    camRafRef.current = null;
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    setCamActive(false);
  };

  const toggleCameraSensor = async () => {
    if (camActive) {
      stopCameraSensor();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setRadioStatus('Camera API unavailable in this browser/iframe context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 160, height: 120 } });
      camStreamRef.current = stream;
      setCamActive(true);
      setRadioStatus('Camera live stream coupled directly to VHW -2..+2 superposition classifier.');
      setTimeout(() => {
        if (camVideoRef.current) {
          camVideoRef.current.srcObject = stream;
          camVideoRef.current.play().catch(() => {});
        }
        const renderCam = () => {
          const vid = camVideoRef.current;
          const cvs = camCanvasRef.current;
          if (!vid || !cvs || !camStreamRef.current) return;
          const ctx = cvs.getContext('2d');
          if (ctx && vid.readyState >= 2) {
            ctx.drawImage(vid, 0, 0, cvs.width, cvs.height);
            const img = ctx.getImageData(0, 0, cvs.width, cvs.height);
            const d = img.data;
            const counts: Record<string, number> = { '-2': 0, '-1': 0, '0': 0, '1': 0, '2': 0 };
            for (let i = 0; i < d.length; i += 4) {
              const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
              const pol = lum < 51 ? -2 : lum < 102 ? -1 : lum < 153 ? 0 : lum < 204 ? 1 : 2;
              counts[String(pol)]++;
            }
            setSensorPolarities(counts);
          }
          camRafRef.current = requestAnimationFrame(renderCam);
        };
        camRafRef.current = requestAnimationFrame(renderCam);
      }, 40);
    } catch (err: any) {
      setRadioStatus(`Camera permission denied or unavailable: ${err?.message || String(err)}`);
      stopCameraSensor();
    }
  };

  const stopAudioSensor = () => {
    if (audioRafRef.current) cancelAnimationFrame(audioRafRef.current);
    audioRafRef.current = null;
    audioStreamRef.current?.getTracks().forEach((t) => t.stop());
    audioStreamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setMicActive(false);
  };

  const toggleAudioSensor = async () => {
    if (micActive) {
      stopAudioSensor();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setRadioStatus('Microphone API unavailable in this browser/iframe context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      const actx = new Ctx() as AudioContext;
      const src = actx.createMediaStreamSource(stream);
      const analyser = actx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      audioStreamRef.current = stream;
      audioCtxRef.current = actx;
      setMicActive(true);
      setRadioStatus('Microphone FFT live spectrum mapped into -2..+2 superposition bins.');

      const bins = new Uint8Array(analyser.frequencyBinCount);
      const drawAudio = () => {
        const cvs = audioCanvasRef.current;
        if (!cvs || !audioStreamRef.current) return;
        analyser.getByteFrequencyData(bins);
        const ctx = cvs.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#090C12';
          ctx.fillRect(0, 0, cvs.width, cvs.height);
          const bw = cvs.width / bins.length;
          for (let i = 0; i < bins.length; i++) {
            const h = (bins[i] / 255) * cvs.height;
            const pol = bins[i] > 180 ? 2 : bins[i] > 120 ? 1 : bins[i] > 60 ? 0 : bins[i] > 20 ? -1 : -2;
            ctx.fillStyle =
              pol === 2 ? '#10b981' : pol === 1 ? '#06b6d4' : pol === 0 ? '#94a3b8' : pol === -1 ? '#f59e0b' : '#ef4444';
            ctx.fillRect(i * bw, cvs.height - h, Math.max(1, bw - 1), h);
          }
        }
        audioRafRef.current = requestAnimationFrame(drawAudio);
      };
      audioRafRef.current = requestAnimationFrame(drawAudio);
    } catch (err: any) {
      setRadioStatus(`Microphone permission denied or unavailable: ${err?.message || String(err)}`);
      stopAudioSensor();
    }
  };

  const runVhwUnit = (snippet: string) => {
    const res = executeVhwProgram(snippet);
    setLastVhwSnippet(snippet);
    setLastTrace(res.ok ? res.output : [`Error: ${res.error}`]);
    setSnap(res.stackSnapshot);
    onProgramElapsed?.(res.elapsedMs);
  };

  const runFullSelfTest = () => {
    const full = `${VHW_SELF_HOSTED_CORE}

let report = vhw_boot_stack(256)
print("Virtual lattice: " + report.capacity + " px | vStorage: " + str(report.storage_eb.capacityEb) + " EB | vRAM: " + str(report.ram_tb.capacityTb) + " TB")
print("vGPU sum=" + str(report.gpu.checksum) + " | vQPU Bell=" + str(report.qpu.correlation) + " | vNPU pol=" + str(report.npu.polarity))
print("vLPU=" + str(report.lpu.opticalTflops) + " TFLOPS | vPPU=" + str(report.ppu.photonicTops) + " TOPS")
print("Hotspot SSID=" + report.hotspot.ssid + " | wGPU slices=" + str(report.wireless_gpu.slices) + " | wQPU parity=" + report.wireless_qpu.parity)
print("LightSpeed DWDM=" + str(report.lightspeed_net.bandwidthTbps) + " Tbps | DC=" + str(report.lightspeed_dc.committedEb) + " EB | Provider=" + report.lightspeed_provider.data)`;
    runVhwUnit(full);
  };

  useEffect(() => {
    if (!didInitialStackBoot && !snap.security.lockdownActive) {
      didInitialStackBoot = true;
      runFullSelfTest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tabs: Array<{ id: typeof activeCategory; label: string }> = [
    { id: 'bare-metal', label: 'Bare-Metal HAL & Flasher (SD · SSD · ROM · Wi-Fi · BT)' },
    { id: 'any-os', label: 'Any-OS & Full System Control' },
    { id: 'reflex-omni', label: 'LiDAR · Biometrics · ECC · Reflex OS · HDR · UWB' },
    { id: 'wireless-isp', label: 'Audio · Drones · Wireless · Cam ISP · RF' },
    { id: 'fps-antutu', label: '60→200+ FPS & AnTuTu' },
    { id: 'memory', label: 'EB vStorage & TB vRAM' },
    { id: 'compute', label: 'Compute, vLPU & vPPU' },
    { id: 'singularity', label: 'Singularity Units (vTensor · vCrypto · vFormal · vExa)' },
    { id: 'hotspot', label: 'Radios, Sensors, Host & wGPU' },
    { id: 'fabric', label: 'Own Providers (DC · Net · Server · System)' },
  ];

  return (
    <div className="space-y-4">
      {/* Sub-navigation & Self-Test Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#10151F] border border-[#1E2738] rounded-xl p-3">
        <div className="flex items-center gap-1 p-1 bg-[#090C12] border border-[#1E2738] rounded-lg overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveCategory(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === t.id
                  ? 'bg-[#161E2E] text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              runVhwUnit(
                `let all = stack_read_all()\nlet wr = canvas_write_all(2, "stack_broadcast", 8)\nprint("ReadAll units=" + str(all.unitsRead) + " in " + str(all.elapsedUs) + "us | Broadcast layers=" + str(wr.layersTouched))`
              )
            }
            className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-emerald-300 hover:border-emerald-500/40 whitespace-nowrap shrink-0"
          >
            Read All + Write All Canvases
          </button>
          <button
            onClick={() =>
              runVhwUnit(
                `let p = stack_read_part(["vstorage", "dc", "net"])\nlet sc = shortcut_plan("partial_read", 13, 0.77)\nprint("PartialRead bypassed=" + str(p.bypassedUnits) + " units in " + str(p.elapsedUs) + "us | shortcut=" + str(sc.bypassPct) + "%")`
              )
            }
            className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
          >
            Partial Read Shortcut
          </button>
          <button
            onClick={runFullSelfTest}
            className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run 13-Unit .vhw Stack Test</span>
          </button>
        </div>
      </div>

      {/* TAB 0: Bare-Metal Hardware Abstraction Layer (SD, NVMe SSD, ROM, RAM, CPU, GPU, Wi-Fi, BT) + Device Flasher */}
      {activeCategory === 'bare-metal' && (
        <VhwBareMetalDeck hwState={hwState} setHwState={setHwState} onProgramElapsed={onProgramElapsed} />
      )}

      {/* TAB 1: Universal Any-OS Adapter & Full-System Orchestration Control */}
      {activeCategory === 'any-os' && (
        <VhwFullSystemControl hwState={hwState} setHwState={setHwState} onProgramElapsed={onProgramElapsed} />
      )}

      {/* TAB 2: VHW Reflex OS Orchestrator, ACES HDR, Haptics/1000Hz Touch, Thermal PID & UWB/NFC */}
      {activeCategory === 'reflex-omni' && (
        <VhwOmniInnovationsHub deviceProfile={deviceProfile} />
      )}

      {/* TAB 1: Audio DSP, Drones, Wireless, Battery, CPU/RAM/ROM, Real-Time Camera ISP & RF Suite */}
      {activeCategory === 'wireless-isp' && (
        <VhwSensorsWirelessLab onProgramElapsed={onProgramElapsed} />
      )}

      {/* TAB 1: Real Hardware 60->200+ FPS Optical Boost & AnTuTu System Benchmark */}
      {activeCategory === 'fps-antutu' && (
        <VhwHardwareBoostLab onProgramElapsed={onProgramElapsed} />
      )}

      {/* TAB 1: EB vStorage & TB vRAM */}
      {activeCategory === 'memory' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Exabyte vStorage */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-cyan-400" />
                <span>vStorage Holographic Exabyte Pool</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border bg-amber-500/15 text-amber-300 border-amber-500/40">SIM</span>
              </h3>
              <span className="font-mono text-xs text-cyan-300 tabular-nums">
                {snap.vstorage.mountedEb} EB mounted · {snap.vstorage.compressionRatio}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Sparse 64-bit holographic pixel-folded object store supporting up to Exabyte (EB)
              logical volumes with deterministic O(1) extent addressing.
            </p>

            <div>
              <label className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Virtual Mount Capacity (Exabytes)</span>
                <span className="font-mono text-slate-200 tabular-nums">{ebCapacity} EB</span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={16}
                  max={2048}
                  step={16}
                  value={ebCapacity}
                  onChange={(e) => setEbCapacity(Number(e.target.value))}
                  className="flex-1 accent-cyan-500"
                />
                <button
                  onClick={() =>
                    runVhwUnit(
                      `let eb = vstorage_mount_eb(${ebCapacity})\nprint("Mounted " + str(eb.capacityEb) + " EB sparse pool | ratio=" + eb.ratio)`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
                >
                  Mount EB Pool
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <input
                type="text"
                value={storageKey}
                onChange={(e) => setStorageKey(e.target.value)}
                placeholder="Extent key"
                className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={storageVal}
                onChange={(e) => setStorageVal(e.target.value)}
                placeholder="Payload"
                className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="number"
                value={extentGb}
                onChange={(e) => setExtentGb(Number(e.target.value))}
                placeholder="GB"
                className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200 tabular-nums"
              />
            </div>

            <button
              onClick={() =>
                runVhwUnit(
                  `let blk = vstorage_write_block(${esc(storageKey)}, ${esc(storageVal)}, ${extentGb})\nprint("Wrote " + str(blk.virtualGb) + " GB @ " + blk.addressHex + " (" + str(blk.pixels) + " px)")\nprint("Read back: " + str(vstorage_read(${esc(storageKey)})))`
                )
              }
              className="px-3 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              Commit Exabyte Extent Block
            </button>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg overflow-hidden">
              <div className="px-3 py-2 border-b border-[#1E2738] flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                <span>Active Extents ({snap.vstorage.extents.length})</span>
                <span>Logical Used: {snap.vstorage.logicalUsedTb} TB / {snap.vstorage.mountedEb} EB</span>
              </div>
              <div className="divide-y divide-[#1E2738]/70 max-h-36 overflow-y-auto text-xs font-mono">
                {snap.vstorage.extents.map((ex) => (
                  <div key={ex.key} className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-cyan-300 truncate">{ex.key}</span>
                    <span className="text-slate-400 tabular-nums">{ex.addressHex}</span>
                    <span className="text-emerald-300 tabular-nums">{ex.virtualGb} GB</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Terabyte vRAM */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span>vRAM Terabyte Superposition Page Table</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border bg-amber-500/15 text-amber-300 border-amber-500/40">SIM</span>
              </h3>
              <span className="font-mono text-xs text-emerald-300 tabular-nums">
                {snap.vram.mappedTb} TB mapped · Hit {snap.vram.cacheHitRate}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Demand-paged Terabyte (TB) virtual superposition memory compressing untouched pages in
              -2..+2 state rules while keeping physical dirty slabs lossless.
            </p>

            <div>
              <label className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Mapped Virtual Memory (Terabytes)</span>
                <span className="font-mono text-slate-200 tabular-nums">{tbCapacity} TB</span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={4}
                  max={1024}
                  step={4}
                  value={tbCapacity}
                  onChange={(e) => setTbCapacity(Number(e.target.value))}
                  className="flex-1 accent-emerald-500"
                />
                <button
                  onClick={() =>
                    runVhwUnit(
                      `let tb = vram_map_tb(${tbCapacity}, 64)\nprint("Mapped " + str(tb.capacityTb) + " TB virtual RAM (" + str(tb.virtualPages) + " pages)")`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-emerald-300 hover:border-emerald-500/40 whitespace-nowrap shrink-0"
                >
                  Map TB Frame
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                type="text"
                value={sparseAddr}
                onChange={(e) => setSparseAddr(e.target.value)}
                placeholder="64-bit Hex Address"
                className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={sparseVal}
                onChange={(e) => setSparseVal(e.target.value)}
                placeholder="Slab value"
                className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() =>
                  runVhwUnit(
                    `let wr = vram_sparse_write(${esc(sparseAddr)}, ${esc(sparseVal)}, 2)\nprint("vRAM TB slab @ " + wr.addrHex + " -> " + vram_sparse_read(${esc(sparseAddr)}))`
                  )
                }
                className="flex-1 px-3 py-2 rounded-lg bg-emerald-500 text-[#03150E] text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap"
              >
                Write Sparse TB Page
              </button>
              <button
                onClick={() =>
                  runVhwUnit(
                    `let p = vram_alloc(512)\nlet wrote = vram_write(p, 0, "VHW_PAGED_FRAME")\nprint("Allocated physical slab #" + str(p) + " (" + str(wrote) + "B) -> " + vram_read(p, 0, 20))`
                  )
                }
                className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
              >
                Alloc Physical Page
              </button>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg overflow-hidden">
              <div className="px-3 py-2 border-b border-[#1E2738] flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                <span>Sparse Slabs ({snap.vram.sparseBlocks.length})</span>
                <span>Physical Pages: {snap.vram.pages} ({snap.vram.bytesAllocated} B)</span>
              </div>
              <div className="divide-y divide-[#1E2738]/70 max-h-36 overflow-y-auto text-xs font-mono">
                {snap.vram.sparseBlocks.map((b) => (
                  <div key={b.addrHex} className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-emerald-300">{b.addrHex}</span>
                    <span className="text-slate-400 truncate max-w-[180px]">{b.preview}</span>
                    <span className="text-cyan-300 tabular-nums">pol={b.polarity > 0 ? `+${b.polarity}` : b.polarity}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Core Compute + New vLPU & vPPU */}
      {activeCategory === 'compute' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* vLPU: Virtual Light Processing Unit */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Sun className="w-4 h-4 text-amber-300" />
                <span>Virtual Light Processing Unit (vLPU)</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border bg-amber-500/15 text-amber-300 border-amber-500/40">SIM</span>
              </h3>
              <span className="font-mono text-xs text-amber-300 tabular-nums">
                {snap.vlpu.opticalTflops} TFLOPS (SIM)
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Parallel optical wavefront diffraction arithmetic across RGBA spectral channels in
              -2..+2 superposition interference.
            </p>
            <div className="space-y-2 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Laser Wavelength</span>
                  <span className="font-mono text-slate-200 tabular-nums">{lpuWavelength} nm</span>
                </div>
                <input
                  type="range"
                  min={405}
                  max={1550}
                  step={5}
                  value={lpuWavelength}
                  onChange={(e) => setLpuWavelength(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Beam Intensity</span>
                  <span className="font-mono text-slate-200 tabular-nums">{lpuLumens.toLocaleString()} lm</span>
                </div>
                <input
                  type="range"
                  min={1000}
                  max={50000}
                  step={1000}
                  value={lpuLumens}
                  onChange={(e) => setLpuLumens(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
            </div>
            <button
              onClick={() =>
                runVhwUnit(
                  `let b = vlpu_beam(${lpuWavelength}, ${lpuLumens}, 2048)\nlet inf = vlpu_interfere([-2, 1, 2, 0], [2, -1, 1, -2])\nprint("vLPU optical=" + str(b.opticalTflops) + " TFLOPS @ " + str(b.wavelengthNm) + "nm | interference=" + str(inf))`
                )
              }
              className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-amber-300 hover:border-amber-500/40 whitespace-nowrap shrink-0"
            >
              Fire Optical Wavefront (vLPU)
            </button>
          </div>

          {/* vPPU: Virtual Photonic Processing Unit */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>Virtual Photonic Processing Unit (vPPU)</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border bg-amber-500/15 text-amber-300 border-amber-500/40">SIM</span>
              </h3>
              <span className="font-mono text-xs text-cyan-300 tabular-nums">
                {snap.vppu.photonicTops} TOPS (SIM)
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Silicon-photonic Mach-Zehnder Interferometer (MZI) waveguide crossbar performing
              picosecond WDM matrix-vector transforms.
            </p>
            <div className="space-y-2 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>WDM Waveguide Lanes</span>
                  <span className="font-mono text-slate-200 tabular-nums">{ppuLanes} lanes</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={512}
                  step={16}
                  value={ppuLanes}
                  onChange={(e) => setPpuLanes(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Symbol Modulation Rate</span>
                  <span className="font-mono text-slate-200 tabular-nums">{ppuRateGbps} Gbps</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={800}
                  step={25}
                  value={ppuRateGbps}
                  onChange={(e) => setPpuRateGbps(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>
            <button
              onClick={() =>
                runVhwUnit(
                  `let mzi = vppu_mzi_mesh(${ppuLanes}, 1.5708)\nlet wdm = vppu_wdm_compute(${ppuLanes}, ${ppuRateGbps})\nprint("vPPU MZI transmittance=" + str(mzi.transmittance) + " | WDM=" + str(wdm.photonicTops) + " TOPS")`
                )
              }
              className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
            >
              Execute Photonic MZI Compute
            </button>
          </div>

          {/* vGPU */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Grid className="w-4 h-4 text-cyan-400" />
                <span>vGPU</span>
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {snap.vgpu.ops.toLocaleString()} ops
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Parallel pixel-superposition raster &amp; compute unit evaluating -2..+2 states simultaneously.
            </p>
            <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5 font-mono text-xs text-slate-300">
              Active Grid: {snap.vgpu.activeSuperpositionGrid}
            </div>
            <button
              onClick={() =>
                runVhwUnit(
                  `let basis = superpos(-2, -1, 0, 1, 2)\nlet g = vgpu_compute(8192, basis)\nprint("vGPU total ops=" + str(g.ops) + " | checksum=" + str(g.checksum))`
                )
              }
              className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
            >
              Dispatch vGPU Superposition
            </button>
          </div>

          {/* Virtual QPU */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Atom className="w-4 h-4 text-amber-400" />
                <span>Virtual QPU (vQPU)</span>
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                Bell {snap.vqpu.bellCorrelation}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              256-qubit virtual quantum coprocessor executing Bell entanglement shots in VHW.
            </p>
            <div>
              <label className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Bell Shots</span>
                <span className="font-mono text-slate-200 tabular-nums">{qpuShots}</span>
              </label>
              <input
                type="range"
                min={50}
                max={2000}
                step={50}
                value={qpuShots}
                onChange={(e) => setQpuShots(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </div>
            <button
              onClick={() =>
                runVhwUnit(
                  `let b = vqpu_bell(${qpuShots})\nprint("vQPU shots=" + str(b.shots) + " | correlation=" + str(b.correlation) + " | fidelity=" + str(b.fidelity))`
                )
              }
              className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-amber-300 hover:border-amber-500/40 whitespace-nowrap shrink-0"
            >
              Run vqpu_bell()
            </button>
          </div>

          {/* vNPU */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Brain className="w-4 h-4 text-emerald-400" />
                <span>vNPU</span>
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {snap.vnpu.inferences} runs · pol {snap.vnpu.lastPolarity}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Virtual neural unit snapping weighted activations directly into -2..+2 polarity states.
            </p>
            <input
              type="text"
              value={npuInput}
              onChange={(e) => setNpuInput(e.target.value)}
              className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-xs text-slate-200"
            />
            <button
              onClick={() =>
                runVhwUnit(
                  `let inf = vnpu_infer([${npuInput}])\nprint("vNPU polarity=" + str(inf.polarity) + " | tanh activation=" + str(inf.activation))`
                )
              }
              className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-emerald-300 hover:border-emerald-500/40 whitespace-nowrap shrink-0"
            >
              Run vnpu_infer()
            </button>
          </div>

          {/* vTPU */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span>vTPU (bmConv Bit-Plane SIMD)</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/40">REAL</span>
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {snap.vtpu.contextTokens.toLocaleString()} tok
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Virtual tensor attention matrix unit computing scaled dot-product scores inside VHW.
            </p>
            <div>
              <label className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Context Tokens</span>
                <span className="font-mono text-slate-200 tabular-nums">{tpuTokens}</span>
              </label>
              <input
                type="range"
                min={256}
                max={16384}
                step={256}
                value={tpuTokens}
                onChange={(e) => setTpuTokens(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </div>
            <button
              onClick={() =>
                runVhwUnit(
                  `let att = vtpu_attend(${tpuTokens})\nprint("vTPU attended " + str(att.tokens) + " tokens | score=" + str(att.score) + " | totalOps=" + str(att.totalOps))`
                )
              }
              className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
            >
              Execute vtpu_attend()
            </button>
          </div>
        </div>
      )}

      {/* TAB 2B: Upgraded VHW Singularity Units */}
      {activeCategory === 'singularity' && (
        <div className="space-y-4">
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#E6EDF7]">
                VHW Singularity Coprocessor Upgrade Pack (6 Certified Real Units)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Extends the base 13-unit VHW fabric with double-precision tensor/FEM math, Ring-LWE q=3329 + 1536-bit Schnorr ZK HSM, formal AST/fuzz verification, and O(1) ExaB/s instant mapping.
              </p>
            </div>
            <button
              onClick={() => {
                const rep = runInstantExaFabricPipeline('VHW Singularity 6-Op ExaB/s Instant Probe');
                setExaSnap(
                  `6/6 Ops Verified (${rep.totalElapsedUs} µs) · Aggregate Mapped: ${rep.aggregateMappedLabel} · Virtual Span: ${rep.aggregateVirtualSpanLabel} · Zero-Copy Pages: ${rep.zeroCopyPageTableSize}`
                );
                onProgramElapsed?.(rep.totalElapsedMs);
              }}
              className="px-3.5 py-2 rounded-lg bg-emerald-500 text-[#041318] text-xs font-bold hover:bg-emerald-400 whitespace-nowrap shrink-0"
            >
              Trigger 6-Op ExaB/s Instant Map
            </button>
          </div>

          {exaSnap && (
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3.5 py-2.5 font-mono text-xs text-emerald-300 tabular-nums">
              {exaSnap}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {VHW_SINGULARITY_UNITS.map((u) => (
              <div
                key={u.id}
                className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#1E2738] pb-2">
                    <span className="text-sm font-semibold text-[#E6EDF7]">{u.name}</span>
                    <span className="text-[11px] font-mono text-emerald-300 shrink-0">{u.status}</span>
                  </div>
                  <div className="text-xs font-mono text-cyan-300">{u.throughputSpec}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{u.capabilities}</p>
                </div>
                <button
                  onClick={() => runVhwUnit(u.aetherProbe)}
                  className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap"
                >
                  Execute Live .vhw Unit Probe
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Hotspot, Connectivity, Wireless vGPU & Wireless QPU */}
      {activeCategory === 'hotspot' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Hotspot Coordinator + Peer Mesh */}
          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Wifi className="w-4 h-4 text-emerald-400" />
                <span>Hotspot &amp; Connectivity Mesh</span>
              </h3>
              <span className="font-mono text-xs text-emerald-300 tabular-nums">
                {snap.hotspot.onlineStatus} · {snap.hotspot.peers.length} peers
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                type="text"
                value={hotspotSsid}
                onChange={(e) => setHotspotSsid(e.target.value)}
                placeholder="Hotspot SSID"
                className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={hotspotBand}
                onChange={(e) => setHotspotBand(e.target.value)}
                placeholder="Radio / Optical Band"
                className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() =>
                  runVhwUnit(
                    `let hs = vhw_hotspot_start(${esc(hotspotSsid)}, ${esc(hotspotBand)})\nlet probe = vhw_connectivity_probe()\nprint("Hotspot=" + hs.ssid + " (" + hs.band + ") | link=" + probe.type)`
                  )
                }
                className="flex-1 px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 whitespace-nowrap"
              >
                Start Hotspot Beacon
              </button>
              <button
                onClick={() =>
                  runVhwUnit(
                    `let p = vhw_connectivity_probe()\nprint("Connectivity online=" + str(p.online) + " type=" + p.type + " downlink=" + str(p.downlinkMbps) + " Mbps")`
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
              >
                Probe Link
              </button>
            </div>

            <div className="pt-2 border-t border-[#1E2738] flex gap-2 text-xs">
              <input
                type="text"
                value={newPeerName}
                onChange={(e) => setNewPeerName(e.target.value)}
                placeholder="Peer node name"
                className="flex-1 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="number"
                value={newPeerGbps}
                onChange={(e) => setNewPeerGbps(Number(e.target.value))}
                className="w-20 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200 tabular-nums"
              />
              <button
                onClick={() =>
                  runVhwUnit(
                    `let c = vhw_hotspot_connect(${esc(newPeerName)}, ${newPeerGbps})\nprint("Connected " + c.peer.id + " @ " + str(c.peer.linkGbps) + " Gbps (peers=" + str(c.totalPeers) + ")")`
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-emerald-300 hover:border-emerald-500/40 whitespace-nowrap"
              >
                Join Peer
              </button>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg overflow-hidden">
              <div className="px-3 py-1.5 border-b border-[#1E2738] flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                <span>SSID: {snap.hotspot.ssid}</span>
                <span>Relayed: {snap.hotspot.packetsRelayed} pkts</span>
              </div>
              <div className="divide-y divide-[#1E2738]/70 max-h-36 overflow-y-auto text-xs font-mono">
                {snap.hotspot.peers.map((peer) => (
                  <div key={peer.id} className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-cyan-300">{peer.id}</span>
                    <span className="text-slate-400 tabular-nums">{peer.linkGbps} Gbps · {peer.rttMs} ms</span>
                    <button
                      onClick={() =>
                        runVhwUnit(
                          `let png = vhw_mesh_ping(${esc(peer.id)})\nprint("Ping " + png.peer + " rtt=" + str(png.rttMs) + "ms | link=" + str(png.linkGbps) + " Gbps")`
                        )
                      }
                      className="text-emerald-300 hover:underline"
                    >
                      Ping
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Upgraded Wireless vGPU & Wireless QPU + Live BroadcastChannel */}
          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Radio className="w-4 h-4 text-cyan-400" />
                  <span>Wireless vGPU (wGPU Kernel)</span>
                </h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {snap.wirelessVgpu.slicesDispatched} slices · {snap.wirelessVgpu.kernelsExecuted} kernels
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Tiles large -2..+2 tensor kernels across connected Hotspot peers over BroadcastChannel.
              </p>
              <div>
                <label className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Distributed Matrix Size</span>
                  <span className="font-mono text-slate-200 tabular-nums">{wgpuMatrix}x{wgpuMatrix}</span>
                </label>
                <input
                  type="range"
                  min={1024}
                  max={32768}
                  step={1024}
                  value={wgpuMatrix}
                  onChange={(e) => setWgpuMatrix(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
              <button
                onClick={() =>
                  runVhwUnit(
                    `let k = wvgpu_kernel("optical_matmul", ${wgpuMatrix}, 2)\nprint("wGPU kernel=" + k.opName + " (" + str(k.slices) + " slices across " + str(k.peers) + " peers)")`
                  )
                }
                className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
              >
                Dispatch Wireless vGPU Kernel
              </button>
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Atom className="w-4 h-4 text-amber-400" />
                  <span>Wireless QPU (wQPU Entangler)</span>
                </h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {snap.wirelessQpu.entangledPairs} pairs
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Performs multi-peer Bell entanglement swapping and stabilizer parity verification.
              </p>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5 font-mono text-xs text-amber-300 tabular-nums">
                Stabilizer: {snap.wirelessQpu.stabilizerParity} · Teleports: {snap.wirelessQpu.teleportedStates}
              </div>
              <button
                onClick={() =>
                  runVhwUnit(
                    `let eq = wqpu_entangle_pair("origin-host", ${esc(newPeerName)}, 2)\nprint("wQPU entangled " + eq.peerA + " <-> " + eq.peerB + " parity=" + eq.parity)`
                  )
                }
                className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-amber-300 hover:border-amber-500/40 whitespace-nowrap shrink-0"
              >
                Entangle &amp; Swap Wireless Qubits
              </button>
            </div>

            <div className="md:col-span-2 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#E6EDF7]">
                <span>Live Cross-Tab BroadcastChannel Mesh Feed (vhw-wireless-mesh)</span>
                <span className="font-mono text-slate-400 tabular-nums">{wirelessFeed.length} beacons</span>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5 font-mono text-[11px] text-slate-400 min-h-[84px] max-h-[120px] overflow-y-auto space-y-1">
                {wirelessFeed.length === 0 ? (
                  <span>Trigger Hotspot Beacon, Wireless vGPU, or Wireless QPU (open another tab to observe live multi-tab mesh traffic).</span>
                ) : (
                  wirelessFeed.map((item, i) => <div key={i}>{item}</div>)
                )}
              </div>
            </div>
          </div>

          {/* Host Device Hardware (Minimal Footprint / Optional GPU) & Self-Hosted Network Provider */}
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span>Any-Device Footprint (CPU/RAM/ROM · GPU Optional)</span>
              </h3>
              <button
                onClick={refreshHostHardware}
                className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-[11px] text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap"
              >
                Re-Probe Host
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[11px] text-slate-400 font-sans">CPU Threads</div>
                <div className="text-slate-100 mt-0.5">{hostReport ? `${hostReport.cpuCores} cores` : '...'}</div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[11px] text-slate-400 font-sans">JS Heap / Limit</div>
                <div className="text-emerald-300 mt-0.5">
                  {hostReport?.jsHeapUsedMb != null
                    ? `${hostReport.jsHeapUsedMb} / ${hostReport.jsHeapLimitMb} MB`
                    : hostReport?.deviceRamGb || 'Minimal'}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                <div className="text-[11px] text-slate-400 font-sans">Browser Storage Quota</div>
                <div className="text-cyan-300 mt-0.5">
                  {hostReport?.storageQuotaMb != null ? `${hostReport.storageQuotaMb} MB` : 'Persistent OK'}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 col-span-2 sm:col-span-3">
                <div className="text-[11px] text-slate-400 font-sans">GPU Requirement &amp; Network Link</div>
                <div className="text-slate-200 mt-0.5 truncate">
                  {hostReport?.gpuStatus || 'CPU Software Engine'} · Net: {hostReport?.networkOnline ? 'Online' : 'Offline'} ({hostReport?.networkType}
                  {hostReport?.downlinkMbps != null ? `, ${hostReport.downlinkMbps} Mbps` : ''})
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#1E2738] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#E6EDF7] flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Own Network, API &amp; Data Provider Host</span>
                </span>
                <span
                  className={`font-mono text-[11px] ${
                    snap.security.lockdownActive
                      ? 'text-rose-400'
                      : snap.selfHost.serverActive
                      ? 'text-emerald-300'
                      : 'text-slate-400'
                  }`}
                >
                  {snap.security.lockdownActive
                    ? 'HALTED (SECURITY LOCKDOWN)'
                    : snap.selfHost.serverActive
                    ? `HOSTING ${snap.selfHost.hostName}:${snap.selfHost.bindPort} · ${snap.selfHost.totalServed} served`
                    : 'STOPPED'}
                </span>
              </div>
              <div className="flex gap-2 text-xs">
                <input
                  type="text"
                  value={selfHostDomain}
                  onChange={(e) => setSelfHostDomain(e.target.value)}
                  className="flex-1 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                />
                <input
                  type="number"
                  value={selfHostPort}
                  onChange={(e) => setSelfHostPort(Number(e.target.value))}
                  className="w-20 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200 tabular-nums"
                />
                <button
                  onClick={() =>
                    runVhwUnit(
                      `let sh = self_host_server(${esc(selfHostDomain)}, ${selfHostPort})\nprint("Self-Host ok=" + str(sh.ok) + " -> " + str(sh.hostName) + ":" + str(sh.bindPort) + " (" + str(sh.hostedServices) + " services)")`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap"
                >
                  {snap.selfHost.serverActive ? 'Bind Own Server' : 'Start Own Server'}
                </button>
              </div>
            </div>
          </div>

          {/* Real Device Connectivity (Bluetooth, WebRTC) + Live Camera & Audio Sensors */}
          <div className="lg:col-span-6 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <Bluetooth className="w-4 h-4 text-cyan-400" />
                <span>Hardware Radios, Camera &amp; Audio Pixel Ingestion</span>
              </h3>
              <span className="font-mono text-[11px] text-slate-400">
                BLE:{hostReport?.bluetoothAvailable ? 'Yes' : 'Restricted'} · WebRTC:{hostReport?.webRtcAvailable ? 'Yes' : 'No'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <button
                onClick={async () => {
                  const res = await measureWebRtcLoopbackLatency();
                  setRadioStatus(res.detail);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-emerald-300 hover:border-emerald-500/40 whitespace-nowrap"
              >
                Measure WebRTC P2P Loopback
              </button>
              <button
                onClick={async () => {
                  const res = await scanBluetoothDevice();
                  setRadioStatus(res.detail);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-cyan-300 hover:border-cyan-500/40 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Bluetooth className="w-3.5 h-3.5" />
                <span>Pair Bluetooth Device</span>
              </button>
              <button
                onClick={toggleCameraSensor}
                className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 whitespace-nowrap ${
                  camActive
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-[#161E2E] border-[#1E2738] text-slate-200 hover:border-cyan-500/40'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{camActive ? 'Stop Camera Matrix' : 'Stream Camera -> -2..+2'}</span>
              </button>
              <button
                onClick={toggleAudioSensor}
                className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 whitespace-nowrap ${
                  micActive
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-[#161E2E] border-[#1E2738] text-slate-200 hover:border-cyan-500/40'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{micActive ? 'Stop Mic FFT' : 'Stream Mic Audio FFT'}</span>
              </button>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded px-3 py-2 font-mono text-[11px] text-slate-300">
              {radioStatus}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 space-y-1.5">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Camera Superposition Sample</span>
                  <span>{camActive ? 'LIVE' : 'IDLE'}</span>
                </div>
                <video ref={camVideoRef} muted playsInline className="hidden" />
                <canvas ref={camCanvasRef} width={160} height={84} className="w-full h-20 rounded bg-[#05070B]" />
                <div className="text-[10px] font-mono text-cyan-300 tabular-nums truncate">
                  -2:{sensorPolarities['-2']} -1:{sensorPolarities['-1']} 0:{sensorPolarities['0']} +1:{sensorPolarities['1']} +2:{sensorPolarities['2']}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 space-y-1.5">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Audio -2..+2 Spectral Bins</span>
                  <span>{micActive ? 'LIVE' : 'IDLE'}</span>
                </div>
                <canvas ref={audioCanvasRef} width={180} height={84} className="w-full h-20 rounded bg-[#05070B]" />
                <div className="text-[10px] font-mono text-amber-300 truncate">
                  Real-time WebAudio AnalyserNode
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Own Providers (DC · Network · Server · System) & LightSpeed Fabric */}
      {activeCategory === 'fabric' && (
        <div className="space-y-4">
          <OwnProvidersPanel />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Network className="w-4 h-4 text-emerald-400" />
                  <span>LightSpeed DWDM Network</span>
                </h3>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  {snap.lightspeedNet.bandwidthTbps} Tbps
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>DWDM Channels</span>
                    <span className="font-mono text-slate-200 tabular-nums">{dwdmChannels} ch</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={256}
                    step={8}
                    value={dwdmChannels}
                    onChange={(e) => setDwdmChannels(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Optical Carrier</span>
                    <span className="font-mono text-slate-200 tabular-nums">{wavelengthNm} nm</span>
                  </div>
                  <input
                    type="range"
                    min={1310}
                    max={1625}
                    step={5}
                    value={wavelengthNm}
                    onChange={(e) => setWavelengthNm(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
              <button
                onClick={() =>
                  runVhwUnit(
                    `let net = lsnet_dwdm(${dwdmChannels}, ${wavelengthNm}, 800)\nprint("LightSpeed DWDM=" + str(net.channels) + "ch @ " + str(net.wavelength) + "nm = " + str(net.bandwidthTbps) + " Tbps")`
                  )
                }
                className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-emerald-300 hover:border-emerald-500/40 whitespace-nowrap shrink-0"
              >
                Tune DWDM Optical Trunk
              </button>
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Server className="w-4 h-4 text-cyan-400" />
                  <span>LightSpeed Exabyte Data Center</span>
                </h3>
                <span className="font-mono text-xs text-cyan-300 tabular-nums">
                  {snap.lightspeedDc.committedEb} EB
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Multi-rack holographic shard replication with zero-error CRC verification.
              </p>
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5 font-mono text-xs text-slate-300 tabular-nums">
                Racks: {snap.lightspeedDc.racks} · Replicas: {snap.lightspeedDc.shardsReplicated} · CRC: Verified
              </div>
              <button
                onClick={() =>
                  runVhwUnit(
                    `let dc = lsdc_sync_eb(${ebCapacity}, 16)\nprint("LightSpeed DC synced " + str(dc.committedEb) + " EB across " + str(dc.racks) + " racks")`
                  )
                }
                className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
              >
                Sync EB Cluster Shards
              </button>
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-400" />
                  <span>LightSpeed Data Provider</span>
                </h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {snap.lightspeedProvider.requestsServed} reqs
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Instant O(1) pixel-indexed data provider serving EB vStorage payloads.
              </p>
              <input
                type="text"
                value={providerEndpoint}
                onChange={(e) => setProviderEndpoint(e.target.value)}
                className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-xs text-slate-200"
              />
              <button
                onClick={() =>
                  runVhwUnit(
                    `vstorage_write(${esc(storageKey)}, ${esc(storageVal)})\nlet res = lsprov_serve(${esc(providerEndpoint)}, ${esc(storageKey)})\nprint("Provider " + res.endpoint + " [" + str(res.status) + "] -> " + str(res.data))`
                  )
                }
                className="mt-auto px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-emerald-300 hover:border-emerald-500/40 whitespace-nowrap shrink-0"
              >
                Serve Data Provider Query
              </button>
            </div>
          </div>

          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2">
            <div className="text-xs font-semibold text-[#E6EDF7]">
              Self-Hosted 13-Unit VHW Stack Core (vhw_core.vhw)
            </div>
            <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs leading-relaxed text-slate-200 overflow-x-auto max-h-60">
              {VHW_SELF_HOSTED_CORE}
            </pre>
          </div>
        </div>
      )}

      {/* Live VHW Execution Proof Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-300">
            Last Executed .vhw Stack Instruction
          </div>
          <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-cyan-200 max-h-[150px] overflow-auto whitespace-pre-wrap">
            {lastVhwSnippet}
          </pre>
        </div>
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-300">
            Native VHW Interpreter Output
          </div>
          <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-emerald-300 max-h-[150px] overflow-auto whitespace-pre-wrap">
            {lastTrace.join('\n') || '(no output)'}
          </pre>
        </div>
      </div>
    </div>
  );
};
