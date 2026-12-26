import React, { useState } from 'react';
import { Cpu, Layers, Play, Terminal, Upload } from 'lucide-react';
import {
  analyzeBinaryForensics,
  buildAdvancedSampleBinary,
  createVirtualOsKernel,
  type AdvancedSampleId,
  type BinaryForensicsReport,
  type VirtualOsKernelState,
} from '../engine/deepBinaryOsEngine';
import {
  OS_ADAPTATION_PROFILES,
  executeFullSystemCommand,
  switchCpuIsaAndOs,
  type BareMetalSystemState,
  type TargetArchId,
  type TargetOsId,
} from '../engine/vhwBareMetalEngine';

interface VhwFullSystemControlProps {
  hwState: BareMetalSystemState;
  setHwState: React.Dispatch<React.SetStateAction<BareMetalSystemState>>;
  onProgramElapsed?: (ms: number) => void;
}

const OS_TABS: TargetOsId[] = [
  'bare-metal-sd',
  'bare-metal-uefi',
  'linux',
  'windows',
  'macos',
  'android',
  'riscv-embedded',
];

const QUICK_SYSTEM_COMMANDS = [
  { label: 'Inspect SD MBR', cmd: 'sd.write 2049 BOOT=VHW_ACTIVE' },
  { label: 'Write NVMe 4K', cmd: 'ssd.write 4096 TENSOR_WEIGHT_SLAB' },
  { label: 'Zero-Copy DMA', cmd: 'dma.copy NVMe0->GPU_VRAM 32768' },
  { label: 'Switch ROM Slot', cmd: 'rom.slot' },
  { label: 'Wi-Fi Beacon TX', cmd: 'wifi.tx 6GHz 37 VHW-MESH' },
  { label: 'BLE Advertise', cmd: 'bt.adv EdgeNode-BT' },
  { label: 'Load ELF64 Bin', cmd: 'bin elf64' },
  { label: 'Kernel Processes', cmd: 'os ps' },
  { label: 'Tick CFS Scheduler', cmd: 'os tick 5' },
  { label: 'MMU 4-Level Walk', cmd: 'os mmu 0x00007fff0012a400' },
];

export const VhwFullSystemControl: React.FC<VhwFullSystemControlProps> = ({
  hwState,
  setHwState,
  onProgramElapsed,
}) => {
  const [kernel, setKernel] = useState<VirtualOsKernelState>(() => createVirtualOsKernel());
  const [cmdInput, setCmdInput] = useState<string>('help');
  const [consoleLog, setConsoleLog] = useState<Array<{ cmd: string; subsystem: string; lines: string[] }>>([
    {
      cmd: 'boot --verify',
      subsystem: 'hal',
      lines: [
        'VHW Unified Full-System Control Plane online.',
        'Issue HAL commands (sd.write, ssd.write, rom.slot, dma.copy, wifi.tx, bt.adv), OS commands (os ps, os spawn, os tick, os mmu), bin <elf64|wasm|apk>, or vhw <code>.',
      ],
    },
  ]);

  // Software Program Runner (JS / TS on isolated Server node:vm, or .vhw runtime)
  const [progLang, setProgLang] = useState<'js' | 'ts' | 'vhw'>('js');
  const [progCode, setProgCode] = useState<string>(
    `// Execute any software payload on the VHW Full-System Control Plane\nconst hal = { bus: "PCIe4+SDHC", pages: 64, zeroCopy: true };\nconst checksum = [17, 42, 99, 256].reduce((a, b) => a + b * 3, 0);\nconsole.log("Program executed cleanly | HAL=" + JSON.stringify(hal) + " | sum=" + checksum);\nchecksum;`
  );
  const [progResult, setProgResult] = useState<{
    ok: boolean;
    lines: string[];
    elapsedMs: number;
  } | null>(null);
  const [progRunning, setProgRunning] = useState(false);

  // Binary Inspector state
  const [binaryReport, setBinaryReport] = useState<BinaryForensicsReport>(() => {
    const s = buildAdvancedSampleBinary('elf64-hardened');
    return analyzeBinaryForensics(s.name, s.bytes);
  });

  const activeProfile = OS_ADAPTATION_PROFILES[hwState.activeOs];

  const handleSelectOs = async (osId: TargetOsId) => {
    const defaultArch: TargetArchId =
      osId === 'riscv-embedded' ? 'riscv64' : osId === 'android' ? 'aarch64' : hwState.activeArch;
    setHwState((prev) => switchCpuIsaAndOs(prev, osId, defaultArch));
    try {
      await fetch('/api/system/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'os-adapt', targetOs: osId, targetArch: defaultArch }),
      });
    } catch {
      // client state remains authoritative if offline
    }
  };

  const runSystemCommand = (rawCmd: string) => {
    const t0 = performance.now();
    const res = executeFullSystemCommand(rawCmd, hwState, kernel);
    setHwState(res.nextHardwareState);
    setKernel(res.nextKernelState);
    if (res.binaryReport) setBinaryReport(res.binaryReport);
    setConsoleLog((prev) => [
      ...prev.slice(-24),
      { cmd: rawCmd, subsystem: res.subsystem, lines: res.outputLines },
    ]);
    onProgramElapsed?.(Math.max(1, Math.round(performance.now() - t0)));
  };

  const runSoftwareProgram = async () => {
    setProgRunning(true);
    try {
      const resp = await fetch('/api/aether/run-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: progLang, code: progCode }),
      });
      const data = await resp.json();
      const lines = [
        ...(Array.isArray(data.stdout) ? data.stdout : []),
        ...(data.returnValue !== null && data.returnValue !== undefined ? [`=> ${data.returnValue}`] : []),
        ...(data.error ? [`Error: ${data.error}`] : []),
      ];
      setProgResult({
        ok: Boolean(data.ok),
        lines: lines.length > 0 ? lines : ['(completed with no stdout)'],
        elapsedMs: Number(data.elapsedMs || 0),
      });
      if (data.elapsedMs) onProgramElapsed?.(Math.round(Number(data.elapsedMs)));
    } catch (err: any) {
      setProgResult({
        ok: false,
        lines: [`Execution failed: ${err?.message || String(err)}`],
        elapsedMs: 0,
      });
    } finally {
      setProgRunning(false);
    }
  };

  const handleUploadBinary = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf.slice(0, 2 * 1024 * 1024));
    const report = analyzeBinaryForensics(file.name, bytes);
    setBinaryReport(report);
    setConsoleLog((prev) => [
      ...prev.slice(-24),
      {
        cmd: `upload ${file.name} (${bytes.length} B)`,
        subsystem: 'binary-forensics',
        lines: [
          `Format=${report.formatLabel} · Arch=${report.architecture} · SHA256=${report.sha256.slice(0, 16)}…`,
          `Entropy=${report.overallEntropy.toFixed(2)} bits/B · Sections=${report.sections.length} · Risk=${report.riskLevel}`,
        ],
      },
    ]);
  };

  const loadSampleBinary = (sampleId: AdvancedSampleId) => {
    const s = buildAdvancedSampleBinary(sampleId);
    const report = analyzeBinaryForensics(s.name, s.bytes);
    setBinaryReport(report);
  };

  return (
    <div className="space-y-4">
      {/* Any-OS Adaptability Matrix */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
          <div>
            <h2 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Universal Any-OS Kernel & Syscall Adaptability Layer</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Switch target OS personality to translate block devices, memory maps, GPU queues, and wireless stacks into native ABIs.
            </p>
          </div>
          <span className="font-mono text-xs text-emerald-300 tabular-nums">
            Active: {activeProfile.displayName} ({hwState.activeArch})
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {OS_TABS.map((osId) => {
            const p = OS_ADAPTATION_PROFILES[osId];
            const active = hwState.activeOs === osId;
            return (
              <button
                key={osId}
                onClick={() => handleSelectOs(osId)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#161E2E] border-cyan-500/40 text-cyan-300'
                    : 'bg-[#090C12] border-[#1E2738] text-slate-400 hover:text-slate-200'
                }`}
              >
                {p.displayName}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">Kernel & Privilege Model</div>
            <div className="font-mono text-slate-200 mt-0.5">{activeProfile.kernelModel}</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">Syscall ABI & Driver Bridge</div>
            <div className="font-mono text-cyan-300 mt-0.5">{activeProfile.syscallAbi}</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">Root Block / Install Target</div>
            <div className="font-mono text-emerald-300 mt-0.5">{activeProfile.rootBlockDevice}</div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg overflow-hidden">
          <div className="px-3 py-1.5 border-b border-[#1E2738] text-[11px] font-mono text-slate-400 flex justify-between">
            <span>Live Syscall Translation Table ({activeProfile.displayName})</span>
            <span>Formats: {activeProfile.binaryFormats.join(' · ')}</span>
          </div>
          <div className="divide-y divide-[#1E2738]/70 text-xs font-mono">
            {activeProfile.syscallMap.map((m) => (
              <div key={m.intent} className="px-3 py-1.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <span className="text-slate-300">{m.intent}</span>
                <span className="text-cyan-300 truncate">{m.nativeCall}</span>
                <span className="text-emerald-300 truncate sm:text-right">{m.vhwHalBinding}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full-System Control Console & Software Program Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Unified Full-System Orchestration Console */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <span>Unified Hardware + OS System Control</span>
            </h3>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              Tick #{kernel.tick} · {kernel.processes.length} Procs
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_SYSTEM_COMMANDS.map((q) => (
              <button
                key={q.label}
                onClick={() => runSystemCommand(q.cmd)}
                className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] text-[11px] font-mono text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300 whitespace-nowrap shrink-0"
              >
                {q.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSystemCommand(cmdInput);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder="sd.write 2050 CFG | os spawn worker -2 | bin elf64 | vhw print(1+2)"
              className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 font-mono text-xs text-slate-100"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0"
            >
              Execute
            </button>
          </form>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs space-y-2 max-h-64 overflow-y-auto">
            {consoleLog.map((entry, idx) => (
              <div key={idx} className="space-y-0.5">
                <div className="text-cyan-300">
                  [{entry.subsystem}] $ {entry.cmd}
                </div>
                {entry.lines.map((ln, i) => (
                  <div key={i} className="text-slate-300 pl-2 whitespace-pre-wrap">
                    {ln}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Any Software / Code Payload Executor */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Play className="w-4 h-4 text-emerald-400" />
              <span>Software Program & Hardware Script Runner</span>
            </h3>
            <div className="flex items-center gap-1">
              {(['js', 'ts', 'vhw'] as const).map((lang) => (
                <button
                  key={lang}
                  onClick={() => {
                    setProgLang(lang);
                    if (lang === 'vhw') {
                      setProgCode(
                        'let s = vstorage_write_block("boot:kernel", "VHW_SYS_OK", 64)\nlet b = vlpu_beam(532, 16000, 1024)\nprint("VHW block=" + s.addressHex + " optical=" + str(b.opticalTflops) + " TFLOPS")'
                      );
                    }
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono border uppercase ${
                    progLang === lang
                      ? 'bg-[#161E2E] border-emerald-500/40 text-emerald-300'
                      : 'bg-[#090C12] border-[#1E2738] text-slate-400'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={progCode}
            onChange={(e) => setProgCode(e.target.value)}
            rows={7}
            className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-slate-100 leading-relaxed"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 font-mono">
              {progLang === 'vhw' ? 'VHW Native VM' : 'Isolated Server V8 node:vm'}
            </span>
            <button
              onClick={runSoftwareProgram}
              disabled={progRunning}
              className="px-4 py-2 rounded-lg bg-emerald-500 text-[#03150E] text-xs font-bold hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {progRunning ? 'Running...' : `Run ${progLang.toUpperCase()} Program`}
            </button>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs min-h-[96px] max-h-40 overflow-y-auto">
            {progResult ? (
              <div className="space-y-1">
                <div className={progResult.ok ? 'text-emerald-300' : 'text-rose-400'}>
                  Status: {progResult.ok ? 'OK' : 'ERROR'} ({progResult.elapsedMs} ms)
                </div>
                {progResult.lines.map((l, i) => (
                  <div key={i} className="text-slate-200 whitespace-pre-wrap">
                    {l}
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-slate-500">Click Run to execute payload cleanly and capture output.</span>
            )}
          </div>
        </div>
      </div>

      {/* Real Binary Payload Inspector (ELF64, APK/DEX, WASM, OS RootFS) */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-[#E6EDF7]">
              Universal Binary Loader & Deep Forensics ({binaryReport.fileName})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={() => loadSampleBinary('elf64-hardened')}
              className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] text-slate-300 hover:border-cyan-500/40"
            >
              ELF64 Linux
            </button>
            <button
              onClick={() => loadSampleBinary('wasm-compute')}
              className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] text-slate-300 hover:border-cyan-500/40"
            >
              WASM Kernel
            </button>
            <button
              onClick={() => loadSampleBinary('apk-sec-audit')}
              className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] text-slate-300 hover:border-cyan-500/40"
            >
              Android APK
            </button>
            <button
              onClick={() => loadSampleBinary('os-rootfs-img')}
              className="px-2.5 py-1 rounded bg-[#090C12] border border-[#1E2738] text-slate-300 hover:border-cyan-500/40"
            >
              OS RootFS
            </button>
            <label className="px-3 py-1 rounded bg-cyan-500 text-[#041318] font-bold cursor-pointer hover:bg-cyan-400 flex items-center gap-1 whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Load Any Binary</span>
              <input type="file" onChange={handleUploadBinary} className="hidden" />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
            <div className="text-[10px] text-slate-400">Format & Arch</div>
            <div className="text-cyan-300 truncate">{binaryReport.formatLabel} · {binaryReport.architecture}</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
            <div className="text-[10px] text-slate-400">Size & Entropy</div>
            <div className="text-slate-100">{binaryReport.byteLength.toLocaleString()} B · {binaryReport.overallEntropy.toFixed(2)} b/B</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
            <div className="text-[10px] text-slate-400">Sections / Checks</div>
            <div className="text-emerald-300">{binaryReport.sections.length} sec · {binaryReport.riskLevel}</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2.5">
            <div className="text-[10px] text-slate-400">SHA-256 Digest</div>
            <div className="text-slate-300 truncate">{binaryReport.sha256}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
