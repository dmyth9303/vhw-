import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  Cpu,
  Download,
  HardDrive,
  Lock,
  Monitor,
  Network,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Unlock,
  Usb,
  Wifi,
} from 'lucide-react';
import {
  buildOsInstallerArtifact,
  dispatchGpuOrWifiOrBt,
  executeDmaTransfer,
  romFlashInactiveSlot,
  romSwitchActiveSlot,
  romToggleWriteProtect,
  sdWriteSector,
  ssdTrimLba,
  ssdWriteLba,
  switchCpuIsaAndOs,
  type BareMetalSystemState,
  type BuiltOsInstallerArtifact,
  type HardwareUnitId,
  type TargetArchId,
  type TargetOsId,
} from '../engine/vhwBareMetalEngine';

export interface HostMachineTelemetry {
  ok: boolean;
  platform: string;
  arch: string;
  release: string;
  hostname: string;
  uptimeSeconds: number;
  cpuModel: string;
  cpuCores: number;
  cpuSpeedMhz: number;
  totalMemMb: number;
  freeMemMb: number;
  loadAvg: number[];
  disk: { totalGb: number; freeGb: number; availGb: number } | null;
  interfaces: Array<{ name: string; family: string; internal: boolean; cidr: string | null }>;
  nodeVersion: string;
  v8Version: string;
}

interface VhwBareMetalDeckProps {
  hwState: BareMetalSystemState;
  setHwState: React.Dispatch<React.SetStateAction<BareMetalSystemState>>;
  onProgramElapsed?: (ms: number) => void;
}

const HARDWARE_UNITS: Array<{ id: HardwareUnitId; label: string; spec: string }> = [
  { id: 'sd', label: 'SD Card / eMMC', spec: '512B LBA · MBR/FAT32' },
  { id: 'ssd', label: 'NVMe SSD', spec: 'PCIe 4.0 · 4K NS1' },
  { id: 'rom', label: 'ROM / UEFI Flash', spec: 'SPI NOR · A/B Slots' },
  { id: 'ram', label: 'RAM & DMA Ring', spec: '4K Slab · Zero-Copy' },
  { id: 'cpu', label: 'CPU + Multi-ISA', spec: 'x64 / ARM64 / RV64' },
  { id: 'gpu', label: 'GPU / Framebuffer', spec: 'BAR0 · WebGPU/SIMD' },
  { id: 'wifi', label: 'Wi-Fi 802.11ax/be', spec: 'Tri-Band · WPA3' },
  { id: 'bluetooth', label: 'Bluetooth 5.4 HCI', spec: 'BLE GATT · ACL' },
  { id: 'bus', label: 'PCIe · USB · GPIO', spec: 'MMIO · UART0' },
];

const INSTALLER_OS_OPTIONS: Array<{ id: TargetOsId; label: string }> = [
  { id: 'bare-metal-sd', label: 'Bare-Metal SD / eMMC (.img)' },
  { id: 'bare-metal-uefi', label: 'Bare-Metal UEFI Disk (.img)' },
  { id: 'linux', label: 'Linux systemd (.sh)' },
  { id: 'windows', label: 'Windows PowerShell (.ps1)' },
  { id: 'macos', label: 'macOS launchd (.sh)' },
  { id: 'android', label: 'Android ADB / Termux (.sh)' },
  { id: 'riscv-embedded', label: 'RISC-V OpenSBI (.ld)' },
];

const ARCH_OPTIONS: TargetArchId[] = ['x86_64', 'aarch64', 'riscv64', 'wasm32', 'vhw-superpos'];

function triggerArtifactDownload(artifact: BuiltOsInstallerArtifact) {
  const copy = new Uint8Array(artifact.bytes.length);
  copy.set(artifact.bytes);
  const blob = new Blob([copy.buffer], { type: artifact.mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = artifact.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const VhwBareMetalDeck: React.FC<VhwBareMetalDeckProps> = ({
  hwState,
  setHwState,
  onProgramElapsed,
}) => {
  const [selectedUnit, setSelectedUnit] = useState<HardwareUnitId>('sd');
  const [hostTelemetry, setHostTelemetry] = useState<HostMachineTelemetry | null>(null);
  const [browserProbeMsg, setBrowserProbeMsg] = useState<string>(
    'Hardware bus probe ready for WebUSB, WebSerial, WebBluetooth, WebGPU, and Storage APIs.'
  );

  // SD & SSD inputs
  const [sdLba, setSdLba] = useState(2049);
  const [sdPayload, setSdPayload] = useState('VHW_BOOT_CFG arch=universal dma=1');
  const [ssdLba, setSsdLba] = useState(4096);
  const [ssdPayload, setSsdPayload] = useState('NVME_NAMESPACE_SUPERPOS_SLAB');

  // ROM firmware input
  const [fwVersion, setFwVersion] = useState('vhw-fw-2.5.0-signed');

  // DMA inputs
  const [dmaSrc, setDmaSrc] = useState('SDHC0 (LBA 2048)');
  const [dmaDst, setDmaDst] = useState('NVMe NS1 / RAM');
  const [dmaBytes, setDmaBytes] = useState(16384);

  // Wi-Fi & Bluetooth inputs
  const [wifiBand, setWifiBand] = useState<'2.4GHz' | '5GHz' | '6GHz'>(hwState.wifiNic.band);
  const [wifiChannel, setWifiChannel] = useState(hwState.wifiNic.channel);
  const [wifiMode, setWifiMode] = useState<'STA' | 'AP' | 'MONITOR'>(hwState.wifiNic.mode);
  const [wifiSsid, setWifiSsid] = useState(hwState.wifiNic.ssid);
  const [btPeerName, setBtPeerName] = useState('Edge-BLE-Sensor');
  const [btGattText, setBtGattText] = useState('VHW_GATT_OK');

  // Installer Builder state
  const [buildOs, setBuildOs] = useState<TargetOsId>('bare-metal-sd');
  const [buildArch, setBuildArch] = useState<TargetArchId>('aarch64');
  const [buildHostname, setBuildHostname] = useState('vhw-baremetal-01');
  const [enableWifi, setEnableWifi] = useState(true);
  const [enableBt, setEnableBt] = useState(true);
  const [builtArtifact, setBuiltArtifact] = useState<BuiltOsInstallerArtifact>(() =>
    buildOsInstallerArtifact('bare-metal-sd', 'aarch64', { hostname: 'vhw-baremetal-01' })
  );

  const loadHostTelemetry = async () => {
    try {
      const r = await fetch('/api/system/host-hardware');
      if (r.ok) {
        const data = (await r.json()) as HostMachineTelemetry;
        if (data.ok) setHostTelemetry(data);
      }
    } catch {
      // ignore transient offline probe
    }
  };

  useEffect(() => {
    void loadHostTelemetry();
  }, []);

  const handleRebuildArtifact = (
    osId = buildOs,
    archId = buildArch,
    host = buildHostname,
    wifi = enableWifi,
    bt = enableBt
  ) => {
    const t0 = performance.now();
    const art = buildOsInstallerArtifact(osId, archId, {
      hostname: host,
      enableWifi: wifi,
      enableBluetooth: bt,
    });
    setBuiltArtifact(art);
    onProgramElapsed?.(Math.max(1, Math.round(performance.now() - t0)));
  };

  const probeBrowserHardwareBus = async (bus: 'usb' | 'serial' | 'bluetooth' | 'webgpu') => {
    const nav = navigator as any;
    if (bus === 'usb') {
      if (!nav.usb?.requestDevice) {
        setBrowserProbeMsg('WebUSB is not exposed in this browser/iframe sandbox.');
        return;
      }
      try {
        const dev = await nav.usb.requestDevice({ filters: [] });
        setBrowserProbeMsg(
          `USB Device connected: ${dev.productName || 'USB Peripheral'} (VID=${dev.vendorId} PID=${dev.productId})`
        );
      } catch (err: any) {
        setBrowserProbeMsg(`WebUSB selector closed: ${err?.message || String(err)}`);
      }
      return;
    }
    if (bus === 'serial') {
      if (!nav.serial?.requestPort) {
        setBrowserProbeMsg('WebSerial UART API is unavailable in this browser/iframe.');
        return;
      }
      try {
        const port = await nav.serial.requestPort();
        const info = port.getInfo?.() || {};
        setBrowserProbeMsg(`UART Serial port granted (usbVendorId=${info.usbVendorId ?? 'n/a'}).`);
      } catch (err: any) {
        setBrowserProbeMsg(`WebSerial prompt closed: ${err?.message || String(err)}`);
      }
      return;
    }
    if (bus === 'bluetooth') {
      if (!nav.bluetooth?.requestDevice) {
        setBrowserProbeMsg('WebBluetooth HCI unavailable in this browser/iframe context.');
        return;
      }
      try {
        const dev = await nav.bluetooth.requestDevice({ acceptAllDevices: true });
        setBrowserProbeMsg(`WebBluetooth BLE peer: ${dev.name || dev.id}`);
        setHwState((prev) =>
          dispatchGpuOrWifiOrBt(prev, { kind: 'bt-adv', advertising: true, peerName: dev.name || 'BLE-Device' })
        );
      } catch (err: any) {
        setBrowserProbeMsg(`WebBluetooth scan closed: ${err?.message || String(err)}`);
      }
      return;
    }
    if (nav.gpu?.requestAdapter) {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) {
        const info = (adapter as any).info || {};
        setBrowserProbeMsg(
          `WebGPU Adapter active: ${info.architecture || info.vendor || 'Hardware GPU'} (BAR0 mapped).`
        );
        setHwState((prev) => dispatchGpuOrWifiOrBt(prev, { kind: 'gpu-blit', backend: 'WebGPU / Vulkan' }));
        return;
      }
    }
    setBrowserProbeMsg('No WebGPU adapter in current headless context — CPU SIMD raster fallback active.');
    setHwState((prev) => dispatchGpuOrWifiOrBt(prev, { kind: 'gpu-blit', backend: 'CPU SIMD Fallback' }));
  };

  return (
    <div className="space-y-4">
      {/* Top Row: Live Host Machine & Browser Bus Telemetry */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Server className="w-4 h-4 text-cyan-400" />
              <span>Real Host Hardware & Direct Browser Peripheral Bus</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Genuine telemetry from the Node host kernel paired with direct browser WebUSB, WebSerial UART, WebBluetooth, and WebGPU probes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={loadHostTelemetry}
              className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-cyan-300 hover:border-cyan-500/40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Host Probe</span>
            </button>
            <button
              onClick={() => probeBrowserHardwareBus('usb')}
              className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Usb className="w-3.5 h-3.5 text-cyan-400" />
              <span>WebUSB</span>
            </button>
            <button
              onClick={() => probeBrowserHardwareBus('serial')}
              className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
            >
              UART Serial
            </button>
            <button
              onClick={() => probeBrowserHardwareBus('bluetooth')}
              className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Bluetooth className="w-3.5 h-3.5 text-cyan-400" />
              <span>BLE Scan</span>
            </button>
            <button
              onClick={() => probeBrowserHardwareBus('webgpu')}
              className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-emerald-500/40 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Monitor className="w-3.5 h-3.5 text-emerald-400" />
              <span>Probe GPU</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">Host OS / ISA</div>
            <div className="font-mono text-slate-100 mt-0.5 tabular-nums truncate">
              {hostTelemetry ? `${hostTelemetry.platform} · ${hostTelemetry.arch}` : 'Probing...'}
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">Host CPU</div>
            <div className="font-mono text-cyan-300 mt-0.5 tabular-nums truncate">
              {hostTelemetry ? `${hostTelemetry.cpuCores} cores (${hostTelemetry.cpuSpeedMhz} MHz)` : '—'}
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">Host Physical RAM</div>
            <div className="font-mono text-emerald-300 mt-0.5 tabular-nums">
              {hostTelemetry
                ? `${hostTelemetry.freeMemMb.toLocaleString()} / ${hostTelemetry.totalMemMb.toLocaleString()} MB free`
                : '—'}
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">Host Filesystem Disk</div>
            <div className="font-mono text-slate-100 mt-0.5 tabular-nums">
              {hostTelemetry?.disk
                ? `${hostTelemetry.disk.availGb} / ${hostTelemetry.disk.totalGb} GB free`
                : 'Unavailable'}
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">NIC Interfaces</div>
            <div className="font-mono text-slate-100 mt-0.5 tabular-nums truncate">
              {hostTelemetry
                ? `${hostTelemetry.interfaces.length} active (${hostTelemetry.interfaces[0]?.name || 'lo'})`
                : '—'}
            </div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 font-mono text-xs text-slate-300">
          {browserProbeMsg}
        </div>
      </div>

      {/* Physical Bare-Metal Hardware Matrix + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Hardware Unit Selector Sidebar */}
        <div className="lg:col-span-4 bg-[#10151F] border border-[#1E2738] rounded-xl p-3 space-y-1.5">
          <div className="px-2 pb-1.5 border-b border-[#1E2738] flex items-center justify-between text-xs font-semibold text-[#E6EDF7]">
            <span>Hardware Substrate Bus</span>
            <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
              {hwState.activeArch} · {hwState.activeOs}
            </span>
          </div>
          {HARDWARE_UNITS.map((u) => {
            const active = selectedUnit === u.id;
            return (
              <button
                key={u.id}
                onClick={() => setSelectedUnit(u.id)}
                className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-[#161E2E] border-cyan-500/40 text-cyan-200'
                    : 'bg-[#090C12] border-[#1E2738] text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="text-xs font-medium">{u.label}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">{u.spec}</span>
              </button>
            );
          })}
        </div>

        {/* Active Hardware Controller */}
        <div className="lg:col-span-8 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
          {selectedUnit === 'sd' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-cyan-400" />
                  <span>SD Card / eMMC Controller ({hwState.sdCard.productName})</span>
                </h3>
                <span className="font-mono text-xs text-cyan-300 tabular-nums">
                  {hwState.sdCard.capacityGb} GB · {hwState.sdCard.busMode} · MBR {hwState.sdCard.mbrBootSig}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Target LBA Sector (512 B)</label>
                  <input
                    type="number"
                    value={sdLba}
                    onChange={(e) => setSdLba(Number(e.target.value))}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200 tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">Sector Payload</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sdPayload}
                      onChange={(e) => setSdPayload(e.target.value)}
                      className="flex-1 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                    />
                    <button
                      onClick={() =>
                        setHwState((prev) => sdWriteSector(prev, sdLba, sdPayload, 'VHW_USER_SECTOR').nextState)
                      }
                      className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0"
                    >
                      Write LBA + CRC32
                    </button>
                  </div>
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg overflow-hidden">
                <div className="px-3 py-2 border-b border-[#1E2738] flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>MBR Partition Table (LBA 0)</span>
                  <span>CID: {hwState.sdCard.manufacturerId} · S/N {hwState.sdCard.serialHex}</span>
                </div>
                <div className="divide-y divide-[#1E2738]/70 text-xs font-mono">
                  {hwState.sdCard.partitions.map((p) => (
                    <div key={p.index} className="px-3 py-1.5 flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-cyan-300">p{p.index} ({p.typeHex})</span>
                      <span className="text-slate-200">{p.label}</span>
                      <span className="text-slate-400">LBA {p.startLba.toLocaleString()} ({p.sectors.toLocaleString()} sec)</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg divide-y divide-[#1E2738]/70 text-xs font-mono max-h-40 overflow-y-auto">
                {Object.values(hwState.sdCard.sectors).map((sec) => (
                  <div key={sec.lba} className="px-3 py-2 space-y-0.5">
                    <div className="flex justify-between text-slate-300 tabular-nums">
                      <span>LBA {sec.lba} · {sec.label}</span>
                      <span className="text-emerald-300">CRC32 {sec.crc32}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{sec.hexPreview}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {selectedUnit === 'ssd' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-emerald-400" />
                  <span>{hwState.nvmeSsd.controllerModel} (NS{hwState.nvmeSsd.nsid})</span>
                </h3>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  {hwState.nvmeSsd.capacityGb} GB · {hwState.nvmeSsd.pcieLink} · SQ/CQ {hwState.nvmeSsd.sqTail}/{hwState.nvmeSsd.queueDepth}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                  <div className="text-[10px] text-slate-400">Temp</div>
                  <div className="text-slate-100">{hwState.nvmeSsd.smart.temperatureC} °C</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                  <div className="text-[10px] text-slate-400">Spare</div>
                  <div className="text-emerald-300">{hwState.nvmeSsd.smart.availableSparePct}%</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                  <div className="text-[10px] text-slate-400">Wear Used</div>
                  <div className="text-slate-100">{hwState.nvmeSsd.smart.wearPct}%</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
                  <div className="text-[10px] text-slate-400">Media Errors</div>
                  <div className="text-cyan-300">{hwState.nvmeSsd.smart.mediaErrors}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-2 text-xs">
                <div className="w-28">
                  <label className="block text-[11px] text-slate-400 mb-1">4K LBA</label>
                  <input
                    type="number"
                    value={ssdLba}
                    onChange={(e) => setSsdLba(Number(e.target.value))}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200 tabular-nums"
                  />
                </div>
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-[11px] text-slate-400 mb-1">NVMe 4096B Block Payload</label>
                  <input
                    type="text"
                    value={ssdPayload}
                    onChange={(e) => setSsdPayload(e.target.value)}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                  />
                </div>
                <button
                  onClick={() => setHwState((prev) => ssdWriteLba(prev, ssdLba, ssdPayload).nextState)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#03150E] font-bold hover:bg-emerald-400 whitespace-nowrap shrink-0"
                >
                  NVMe Write
                </button>
                <button
                  onClick={() => setHwState((prev) => ssdTrimLba(prev, ssdLba).nextState)}
                  className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-amber-300 hover:border-amber-500/40 whitespace-nowrap shrink-0"
                >
                  TRIM LBA
                </button>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg divide-y divide-[#1E2738]/70 text-xs font-mono max-h-40 overflow-y-auto">
                {Object.values(hwState.nvmeSsd.blocks).map((blk) => (
                  <div key={blk.lba} className="px-3 py-2 flex items-center justify-between gap-2 tabular-nums">
                    <span className="text-emerald-300">LBA {blk.lba} ({blk.sizeBytes}B)</span>
                    <span className="text-slate-300 truncate max-w-[260px]">{blk.asciiPreview}</span>
                    <span className="text-cyan-300 shrink-0">{blk.crc32}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {selectedUnit === 'rom' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  <span>{hwState.romFlash.chipModel}</span>
                </h3>
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  Active Slot {hwState.romFlash.activeSlot} · {hwState.romFlash.sizeMb} MiB
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-cyan-300 font-semibold">Slot A {hwState.romFlash.activeSlot === 'A' ? '(ACTIVE)' : ''}</span>
                    <span className="text-emerald-300">{hwState.romFlash.slotA.verified ? 'VERIFIED' : 'UNVERIFIED'}</span>
                  </div>
                  <div className="text-slate-200">{hwState.romFlash.slotA.version}</div>
                  <div className="text-[11px] text-slate-500 truncate">SHA256: {hwState.romFlash.slotA.sha256}</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-cyan-300 font-semibold">Slot B {hwState.romFlash.activeSlot === 'B' ? '(ACTIVE)' : ''}</span>
                    <span className="text-emerald-300">{hwState.romFlash.slotB.verified ? 'VERIFIED' : 'UNVERIFIED'}</span>
                  </div>
                  <div className="text-slate-200">{hwState.romFlash.slotB.version}</div>
                  <div className="text-[11px] text-slate-500 truncate">SHA256: {hwState.romFlash.slotB.sha256}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  onClick={() => setHwState((prev) => romToggleWriteProtect(prev))}
                  className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    hwState.romFlash.wpLocked
                      ? 'bg-[#161E2E] border-amber-500/40 text-amber-300'
                      : 'bg-[#161E2E] border-emerald-500/40 text-emerald-300'
                  }`}
                >
                  {hwState.romFlash.wpLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{hwState.romFlash.wpLocked ? 'WP# Locked (Click to Unlock)' : 'WP# Unlocked (Writable)'}</span>
                </button>
                <input
                  type="text"
                  value={fwVersion}
                  onChange={(e) => setFwVersion(e.target.value)}
                  className="flex-1 min-w-[160px] bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                />
                <button
                  onClick={() => setHwState((prev) => romFlashInactiveSlot(prev, fwVersion).nextState)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0"
                >
                  Flash Inactive Slot
                </button>
                <button
                  onClick={() => setHwState((prev) => romSwitchActiveSlot(prev))}
                  className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
                >
                  Switch Active Slot
                </button>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-[11px] text-slate-400 space-y-1">
                <div>JEDEC: {hwState.romFlash.jedecId}</div>
                <div className="truncate">TPM PCR0: {hwState.romFlash.pcr0Digest}</div>
                <div>UEFI BootOrder: {hwState.romFlash.uefiBootOrder.join(' | ')}</div>
              </div>
            </>
          )}

          {selectedUnit === 'ram' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-cyan-400" />
                  <span>Physical RAM Slab Allocator & Zero-Copy DMA Ring</span>
                </h3>
                <span className="font-mono text-xs text-cyan-300 tabular-nums">
                  {hwState.ramDma.usedMb} / {hwState.ramDma.totalPhysicalMb} MB · 4 KiB Pages
                </span>
              </div>
              <div className="flex flex-wrap items-end gap-2 text-xs">
                <div className="flex-1 min-w-[140px]">
                  <label className="block text-[11px] text-slate-400 mb-1">DMA Source Bus</label>
                  <input
                    type="text"
                    value={dmaSrc}
                    onChange={(e) => setDmaSrc(e.target.value)}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                  />
                </div>
                <div className="flex-1 min-w-[140px]">
                  <label className="block text-[11px] text-slate-400 mb-1">DMA Destination</label>
                  <input
                    type="text"
                    value={dmaDst}
                    onChange={(e) => setDmaDst(e.target.value)}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                  />
                </div>
                <div className="w-28">
                  <label className="block text-[11px] text-slate-400 mb-1">Bytes</label>
                  <input
                    type="number"
                    value={dmaBytes}
                    onChange={(e) => setDmaBytes(Number(e.target.value))}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200 tabular-nums"
                  />
                </div>
                <button
                  onClick={() => setHwState((prev) => executeDmaTransfer(prev, dmaSrc, dmaDst, dmaBytes))}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0"
                >
                  Run Zero-Copy DMA
                </button>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg divide-y divide-[#1E2738]/70 text-xs font-mono max-h-48 overflow-y-auto tabular-nums">
                {hwState.ramDma.dmaRing.map((d) => (
                  <div key={d.id} className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-emerald-300">DMA#{d.id}</span>
                    <span className="text-slate-200 truncate">{d.srcBus} -&gt; {d.dstBus}</span>
                    <span className="text-cyan-300 shrink-0">{d.bytes.toLocaleString()} B · {d.crc32}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {selectedUnit === 'cpu' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-emerald-400" />
                  <span>Multi-ISA CPU HAL & Interrupt Descriptor Table</span>
                </h3>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  {hwState.cpuHal.isa} · {hwState.cpuHal.privilegeMode}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {ARCH_OPTIONS.map((arch) => (
                  <button
                    key={arch}
                    onClick={() => setHwState((prev) => switchCpuIsaAndOs(prev, prev.activeOs, arch))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono border whitespace-nowrap shrink-0 ${
                      hwState.cpuHal.isa === arch
                        ? 'bg-[#161E2E] border-cyan-500/40 text-cyan-300'
                        : 'bg-[#090C12] border-[#1E2738] text-slate-300'
                    }`}
                  >
                    {arch}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                  <div className="text-[10px] text-slate-400">PC / RIP</div>
                  <div className="text-cyan-300 truncate">{hwState.cpuHal.pcHex}</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                  <div className="text-[10px] text-slate-400">SP / RSP</div>
                  <div className="text-slate-100 truncate">{hwState.cpuHal.spHex}</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                  <div className="text-[10px] text-slate-400">CR3 / SATP</div>
                  <div className="text-emerald-300 truncate">{hwState.cpuHal.cr3Hex}</div>
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg divide-y divide-[#1E2738]/70 text-xs font-mono tabular-nums">
                {hwState.cpuHal.idt.map((v) => (
                  <div key={v.vectorHex} className="px-3 py-1.5 flex items-center justify-between">
                    <span className="text-cyan-300">{v.vectorHex}</span>
                    <span className="text-slate-200">{v.handler}</span>
                    <span className="text-emerald-300">{v.count} IRQs</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {selectedUnit === 'gpu' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-cyan-400" />
                  <span>{hwState.gpuUnit.model}</span>
                </h3>
                <span className="font-mono text-xs text-cyan-300 tabular-nums">
                  BAR0 {hwState.gpuUnit.mmioBar0} · {hwState.gpuUnit.resolution}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                  <div className="text-[10px] text-slate-400">Active Backend</div>
                  <div className="text-emerald-300">{hwState.gpuUnit.backend}</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                  <div className="text-[10px] text-slate-400">Dispatches</div>
                  <div className="text-slate-100">{hwState.gpuUnit.shaderDispatches}</div>
                </div>
                <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
                  <div className="text-[10px] text-slate-400">Framebuffer CRC</div>
                  <div className="text-cyan-300">{hwState.gpuUnit.lastFramebufferCrc}</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  onClick={() =>
                    setHwState((prev) => dispatchGpuOrWifiOrBt(prev, { kind: 'gpu-blit', backend: 'WebGPU / Vulkan' }))
                  }
                  className="px-3 py-2 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0"
                >
                  Dispatch Hardware GPU Queue
                </button>
                <button
                  onClick={() =>
                    setHwState((prev) => dispatchGpuOrWifiOrBt(prev, { kind: 'gpu-blit', backend: 'CPU SIMD Fallback' }))
                  }
                  className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
                >
                  Test Headless CPU SIMD Fallback
                </button>
              </div>
            </>
          )}

          {selectedUnit === 'wifi' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Wifi className="w-4 h-4 text-emerald-400" />
                  <span>{hwState.wifiNic.chipset}</span>
                </h3>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  {hwState.wifiNic.macAddr} · TX {hwState.wifiNic.txFrames} / RX {hwState.wifiNic.rxFrames}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <select
                  value={wifiMode}
                  onChange={(e) => setWifiMode(e.target.value as 'STA' | 'AP' | 'MONITOR')}
                  className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                >
                  <option value="AP">AP (Hotspot)</option>
                  <option value="STA">STA (Client)</option>
                  <option value="MONITOR">MONITOR</option>
                </select>
                <select
                  value={wifiBand}
                  onChange={(e) => setWifiBand(e.target.value as '2.4GHz' | '5GHz' | '6GHz')}
                  className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                >
                  <option value="2.4GHz">2.4 GHz</option>
                  <option value="5GHz">5 GHz</option>
                  <option value="6GHz">6 GHz (Wi-Fi 6E/7)</option>
                </select>
                <input
                  type="number"
                  value={wifiChannel}
                  onChange={(e) => setWifiChannel(Number(e.target.value))}
                  className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200 tabular-nums"
                />
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                />
              </div>
              <button
                onClick={() =>
                  setHwState((prev) =>
                    dispatchGpuOrWifiOrBt(prev, {
                      kind: 'wifi-tx',
                      band: wifiBand,
                      channel: wifiChannel,
                      mode: wifiMode,
                      ssid: wifiSsid,
                    })
                  )
                }
                className="self-start px-3 py-2 rounded-lg bg-emerald-500 text-[#03150E] text-xs font-bold hover:bg-emerald-400 whitespace-nowrap shrink-0"
              >
                Transmit 802.11ax/be Beacon Frame
              </button>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-slate-300">
                <div className="text-[11px] text-slate-400 mb-1">Last MAC Management Frame (Hex)</div>
                <div className="text-cyan-300 break-all">{hwState.wifiNic.lastFrameHex}</div>
              </div>
            </>
          )}

          {selectedUnit === 'bluetooth' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Bluetooth className="w-4 h-4 text-cyan-400" />
                  <span>{hwState.bluetoothHci.controller}</span>
                </h3>
                <span className="font-mono text-xs text-cyan-300 tabular-nums">
                  BD_ADDR {hwState.bluetoothHci.bdAddr} · ADV {hwState.bluetoothHci.advertising ? 'ON' : 'OFF'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={btPeerName}
                  onChange={(e) => setBtPeerName(e.target.value)}
                  placeholder="Peer device name"
                  className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                />
                <input
                  type="text"
                  value={btGattText}
                  onChange={(e) => setBtGattText(e.target.value)}
                  placeholder="GATT 0xF730 Characteristic"
                  className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
                />
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  onClick={() =>
                    setHwState((prev) =>
                      dispatchGpuOrWifiOrBt(prev, {
                        kind: 'bt-adv',
                        advertising: true,
                        peerName: btPeerName,
                        gattPayload: btGattText,
                      })
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0"
                >
                  Advertise & Pair HCI Peer
                </button>
                <button
                  onClick={() => probeBrowserHardwareBus('bluetooth')}
                  className="px-3 py-2 rounded-lg bg-[#161E2E] border border-[#1E2738] text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
                >
                  Real Browser WebBluetooth Scan
                </button>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg divide-y divide-[#1E2738]/70 text-xs font-mono tabular-nums">
                {hwState.bluetoothHci.gattServices.map((s) => (
                  <div key={s.uuid} className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-cyan-300">{s.uuid} · {s.name}</span>
                    <span className="text-slate-300">{s.valueHex}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {selectedUnit === 'bus' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
                <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                  <Network className="w-4 h-4 text-emerald-400" />
                  <span>PCIe Root Complex, UART0 & GPIO Pin Mux Bank</span>
                </h3>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  UART0 {hwState.busPeripherals.uartBaud} 8N1
                </span>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg divide-y divide-[#1E2738]/70 text-xs font-mono">
                {hwState.busPeripherals.pcieDevices.map((d) => (
                  <div key={d.bdf} className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-cyan-300">{d.bdf} [{d.vendorDevice}]</span>
                    <span className="text-slate-200 truncate">{d.classDesc}</span>
                    <span className="text-emerald-300 shrink-0">{d.driver}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                {hwState.busPeripherals.gpio.map((g) => (
                  <button
                    key={g.pin}
                    onClick={() => setHwState((prev) => dispatchGpuOrWifiOrBt(prev, { kind: 'gpio-toggle', pin: g.pin }))}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                      g.level === 1
                        ? 'bg-[#161E2E] border-emerald-500/40 text-emerald-300'
                        : 'bg-[#090C12] border-[#1E2738] text-slate-400'
                    }`}
                  >
                    <div className="flex justify-between">
                      <span>{g.name}</span>
                      <span>{g.direction}={g.level}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">{g.altFunc}</div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* HAL Bus Transaction Feed */}
          <div className="mt-auto bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 font-mono text-[11px] text-slate-300 max-h-28 overflow-y-auto space-y-0.5">
            {hwState.halLog.map((line, i) => (
              <div key={i} className="truncate">{line}</div>
            ))}
          </div>
        </div>
      </div>

      {/* Bare-Metal Bootable Disk Image & Any-OS Installer Builder */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2738] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Radio className="w-4 h-4 text-cyan-400" />
              <span>Bare-Metal Boot Image & Universal Any-OS Installer Builder</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Compiles a ready-to-flash bootable MBR+GPT+FAT32+Multiboot2/FDT disk image (.img) or native OS installer for Linux, Windows, macOS, Android, and RISC-V.
            </p>
          </div>
          <button
            onClick={() => triggerArtifactDownload(builtArtifact)}
            className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download {builtArtifact.fileName}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Target Device / OS</label>
            <select
              value={buildOs}
              onChange={(e) => {
                const nextOs = e.target.value as TargetOsId;
                setBuildOs(nextOs);
                handleRebuildArtifact(nextOs, buildArch, buildHostname, enableWifi, enableBt);
              }}
              className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-2 font-mono text-slate-200"
            >
              {INSTALLER_OS_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Target CPU Architecture</label>
            <select
              value={buildArch}
              onChange={(e) => {
                const nextArch = e.target.value as TargetArchId;
                setBuildArch(nextArch);
                handleRebuildArtifact(buildOs, nextArch, buildHostname, enableWifi, enableBt);
              }}
              className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-2 font-mono text-slate-200"
            >
              {ARCH_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Device Hostname</label>
            <input
              type="text"
              value={buildHostname}
              onChange={(e) => {
                setBuildHostname(e.target.value);
                handleRebuildArtifact(buildOs, buildArch, e.target.value, enableWifi, enableBt);
              }}
              className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-2 font-mono text-slate-200"
            />
          </div>
          <div className="flex items-end gap-3 pb-1">
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={enableWifi}
                onChange={(e) => {
                  setEnableWifi(e.target.checked);
                  handleRebuildArtifact(buildOs, buildArch, buildHostname, e.target.checked, enableBt);
                }}
                className="accent-cyan-500"
              />
              <span>Wi-Fi Driver</span>
            </label>
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={enableBt}
                onChange={(e) => {
                  setEnableBt(e.target.checked);
                  handleRebuildArtifact(buildOs, buildArch, buildHostname, enableWifi, e.target.checked);
                }}
                className="accent-cyan-500"
              />
              <span>BT HCI</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs font-mono">
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
            <div className="text-slate-200 font-semibold">Build Integrity & Binary Layout</div>
            <div className="text-cyan-300 tabular-nums">
              Artifact: {builtArtifact.fileName} ({builtArtifact.bytes.length.toLocaleString()} bytes)
            </div>
            <div className="text-emerald-300 break-all">SHA-256: {builtArtifact.sha256}</div>
            {builtArtifact.binaryMeta && (
              <div className="text-slate-400 space-y-0.5 pt-1">
                <div>MBR Signature: {builtArtifact.binaryMeta.mbrSignatureHex} · GPT: {builtArtifact.binaryMeta.gptMagic}</div>
                <div>FAT32 Label: {builtArtifact.binaryMeta.fat32Label} · Multiboot2: {builtArtifact.binaryMeta.multiboot2MagicHex}</div>
              </div>
            )}
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
            <div className="text-slate-200 font-semibold">Flash / Deployment Steps</div>
            <pre className="text-[11px] text-slate-300 whitespace-pre-wrap leading-relaxed max-h-36 overflow-auto">
              {builtArtifact.installSteps.join('\n')}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
