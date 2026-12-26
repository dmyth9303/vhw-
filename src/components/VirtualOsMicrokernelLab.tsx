import React, { useEffect, useRef, useState } from 'react';
import {
  Terminal,
  Cpu,
  Play,
  Plus,
  Trash2,
  RotateCcw,
  Layers,
  Activity,
} from 'lucide-react';
import {
  createVirtualOsKernel,
  execOsCommand,
  stepKernelScheduler,
  translateVirtualAddress4Level,
  type MmuTranslationResult,
  type VirtualOsKernelState,
} from '../engine/deepBinaryOsEngine';

interface VirtualOsMicrokernelLabProps {
  onProgramElapsed?: (ms: number) => void;
}

const PID_COLORS = ['#06B6D4', '#10B981', '#F59E0B', '#A855F7', '#F43F5E', '#38BDF8', '#84CC16'];

function SchedulerGanttCanvas({ kernel }: { kernel: VirtualOsKernelState }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || 640;
    const height = 160;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, width, height);

    const history = kernel.ganttHistory.slice(-24);
    const padL = 16;
    const padR = 16;
    const padT = 26;
    const padB = 30;
    const plotW = Math.max(100, width - padL - padR);
    const plotH = height - padT - padB;

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#CBD5E1';
    ctx.textAlign = 'left';
    ctx.fillText(
      `CFS Preemptive Scheduler Gantt (Last ${history.length} ticks · Current Tick #${kernel.tick})`,
      padL,
      15
    );

    if (history.length === 0) return;

    const slotW = plotW / history.length;
    history.forEach((ev, idx) => {
      const color = PID_COLORS[ev.pid % PID_COLORS.length];
      const x = padL + idx * slotW + 1;
      const w = Math.max(4, slotW - 3);
      ctx.fillStyle = color;
      ctx.fillRect(x, padT + 8, w, plotH - 16);

      if (w >= 20) {
        ctx.fillStyle = '#041318';
        ctx.textAlign = 'center';
        ctx.fillText(`P${ev.pid}`, x + w / 2, padT + plotH / 2 + 3);
      }

      if (idx === 0 || idx === history.length - 1 || idx % 4 === 0) {
        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'center';
        ctx.fillText(`t${ev.tick}`, x + w / 2, height - 10);
      }
    });
  }, [kernel]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[160px] rounded-lg border border-[#1E2738] block"
      aria-label="CFS Scheduler Execution Gantt Timeline"
    />
  );
}

const PRESET_VADDRS = [
  { label: 'User Stack (TLB Hit)', hex: '0x00007fff0012a400' },
  { label: 'User .text (R-X)', hex: '0x0000000000401080' },
  { label: 'CoW Heap Page', hex: '0x000055a000001c10' },
  { label: 'Kernel Direct Map', hex: '0xffff880000010200' },
  { label: 'Unmapped Demand Fault', hex: '0x00002026abcd0040' },
];

export const VirtualOsMicrokernelLab: React.FC<VirtualOsMicrokernelLabProps> = ({
  onProgramElapsed,
}) => {
  const [kernel, setKernel] = useState<VirtualOsKernelState>(() => createVirtualOsKernel());
  const [cmdInput, setCmdInput] = useState<string>('');
  const [terminalLog, setTerminalLog] = useState<Array<{ cwd: string; cmd: string; lines: string[] }>>([
    {
      cwd: '/home/root',
      cmd: 'cat README.txt',
      lines: [
        'Welcome to AetherOS Singularity Microkernel.',
        'Try: ls /etc, cat /etc/seccomp.policy, spawn neural-worker -5, tick 6, mmu 0x7fff0012a400, strace',
      ],
    },
  ]);

  const [spawnName, setSpawnName] = useState<string>('neural-daemon');
  const [spawnNice, setSpawnNice] = useState<number>(-4);

  const [mmuInput, setMmuInput] = useState<string>('0x00007fff0012a400');
  const [lastMmu, setLastMmu] = useState<MmuTranslationResult>(() => {
    const init = createVirtualOsKernel();
    return translateVirtualAddress4Level(init, '0x00007fff0012a400').result;
  });

  const runShellCommand = (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;
    const t0 = performance.now();
    const { nextState, output, mmuResult } = execOsCommand(kernel, cmd);
    setKernel(nextState);
    if (mmuResult) setLastMmu(mmuResult);
    setTerminalLog((prev) => [...prev.slice(-24), { cwd: kernel.cwd, cmd, lines: output }]);
    setCmdInput('');
    onProgramElapsed?.(Math.max(1, Math.round(performance.now() - t0)));
  };

  const handleStepScheduler = (ticks: number) => {
    const t0 = performance.now();
    const { nextState, summary } = stepKernelScheduler(kernel, ticks);
    setKernel(nextState);
    setTerminalLog((prev) => [
      ...prev.slice(-24),
      { cwd: kernel.cwd, cmd: `tick ${ticks}`, lines: summary },
    ]);
    onProgramElapsed?.(Math.max(1, Math.round(performance.now() - t0)));
  };

  const handleSpawnProc = () => {
    const cleanName = spawnName.trim() || 'worker-task';
    runShellCommand(`spawn ${cleanName} ${spawnNice}`);
  };

  const handleKillProc = (pid: number) => {
    runShellCommand(`kill ${pid}`);
  };

  const handleWalkMmu = (addrOverride?: string) => {
    const target = (addrOverride ?? mmuInput).trim();
    if (!target) return;
    setMmuInput(target);
    const t0 = performance.now();
    const { nextState, result } = translateVirtualAddress4Level(kernel, target);
    setKernel(nextState);
    setLastMmu(result);
    onProgramElapsed?.(Math.max(1, Math.round(performance.now() - t0)));
  };

  const handleResetKernel = () => {
    const fresh = createVirtualOsKernel();
    setKernel(fresh);
    setLastMmu(translateVirtualAddress4Level(fresh, '0x00007fff0012a400').result);
    setTerminalLog([{ cwd: '/home/root', cmd: 'reboot', lines: ['AetherOS Singularity Microkernel cold-booted cleanly.'] }]);
  };

  const tlbHitRate =
    kernel.tlbHits + kernel.tlbMisses > 0
      ? ((kernel.tlbHits / (kernel.tlbHits + kernel.tlbMisses)) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-4">
      {/* Top Kernel Telemetry & Controls */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E2738] pb-3">
          <div>
            <h3 className="text-base font-bold text-[#E6EDF7] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>AetherOS Singularity Microkernel — Stateful POSIX VFS, CFS Scheduler &amp; 4-Level x86_64 MMU</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Real in-memory POSIX filesystem with mutations, Linux-style Completely Fair Scheduler (
              <code className="font-mono text-slate-300">vruntime</code> + nice weighting), 48-bit 4-level page-table walk (
              <code className="font-mono text-slate-300">PML4 → PDPT → PD → PT</code>), 16-entry LRU TLB, and live syscall{' '}
              <code className="font-mono text-slate-300">strace</code> ring buffer.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleStepScheduler(1)}
              className="px-3 py-1.5 rounded-lg bg-[#090C12] border border-[#1E2738] hover:border-cyan-400 text-xs font-semibold text-cyan-300 flex items-center gap-1 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Step +1 Tick</span>
            </button>
            <button
              onClick={() => handleStepScheduler(6)}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#041318] text-xs font-bold hover:bg-emerald-400 flex items-center gap-1 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Run +6 Ticks</span>
            </button>
            <button
              onClick={handleResetKernel}
              title="Cold reboot microkernel"
              className="p-1.5 rounded-lg bg-[#090C12] border border-[#1E2738] hover:border-rose-400 text-slate-400 hover:text-rose-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Kernel KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Kernel Clock Tick</div>
            <div className="text-lg font-bold font-mono text-cyan-300 tabular-nums">{kernel.tick}</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Active Processes</div>
            <div className="text-lg font-bold font-mono text-[#E6EDF7] tabular-nums">{kernel.processes.length}</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Mapped 4 KiB Pages</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {Object.keys(kernel.pageTable).length}
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">16-Entry LRU TLB Hit Rate</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">{tlbHitRate}%</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 col-span-2 lg:col-span-1">
            <div className="text-[11px] text-slate-400">Minor Page Faults</div>
            <div className="text-lg font-bold font-mono text-amber-400 tabular-nums">{kernel.pageFaults}</div>
          </div>
        </div>

        <SchedulerGanttCanvas kernel={kernel} />
      </div>

      {/* Main Split: POSIX Shell + 4-Level MMU Translator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Interactive Stateful POSIX Shell */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <h4 className="text-sm font-bold text-[#E6EDF7] flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Interactive POSIX VFS &amp; Kernel Shell</span>
            </h4>
            <span className="font-mono text-[11px] text-cyan-300">cwd: {kernel.cwd}</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              'ls /etc',
              'cat /proc/meminfo',
              'ps',
              'echo verified > /home/root/audit.txt',
              'sha256sum /etc/seccomp.policy',
              'strace',
              'vmstat',
            ].map((quick) => (
              <button
                key={quick}
                onClick={() => runShellCommand(quick)}
                className="px-2 py-1 rounded bg-[#090C12] border border-[#1E2738] hover:border-cyan-400 text-[11px] font-mono text-slate-300"
              >
                {quick}
              </button>
            ))}
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-[11px] h-[250px] overflow-y-auto space-y-2.5">
            {terminalLog.map((entry, idx) => (
              <div key={idx} className="space-y-0.5">
                <div className="text-cyan-300">
                  <span className="text-emerald-400">root@aether</span>:{entry.cwd}# {entry.cmd}
                </div>
                {entry.lines.map((line, li) => (
                  <div key={li} className="text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {line}
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') runShellCommand(cmdInput);
              }}
              aria-label="AetherOS POSIX shell command"
              placeholder="Type POSIX/kernel command (e.g. ls /proc, mkdir lab, spawn ai-agent -5, tick 4, mmu 0x401080)..."
              className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 text-xs font-mono text-[#E6EDF7] focus:outline-none focus:border-cyan-500"
            />
            <button
              onClick={() => runShellCommand(cmdInput)}
              className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 whitespace-nowrap"
            >
              Run
            </button>
          </div>
        </div>

        {/* Right: Interactive 48-Bit 4-Level x86_64 MMU Page-Table Walker */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="border-b border-[#1E2738] pb-2.5">
            <h4 className="text-sm font-bold text-[#E6EDF7] flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>48-Bit 4-Level Virtual Memory MMU (PML4 → PDPT → PD → PT)</span>
            </h4>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_VADDRS.map((p) => (
              <button
                key={p.hex}
                onClick={() => handleWalkMmu(p.hex)}
                className="px-2 py-1 rounded bg-[#090C12] border border-[#1E2738] hover:border-cyan-400 text-[11px] font-mono text-slate-300"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={mmuInput}
              onChange={(e) => setMmuInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleWalkMmu();
              }}
              aria-label="48-bit virtual address hex"
              className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
            />
            <button
              onClick={() => handleWalkMmu()}
              className="px-3.5 py-2 rounded-lg bg-emerald-500 text-[#041318] text-xs font-bold hover:bg-emerald-400 whitespace-nowrap"
            >
              Translate VA → PA
            </button>
          </div>

          {/* 5-Stage Hardware Index Breakdown */}
          <div className="grid grid-cols-5 gap-2 text-center font-mono">
            {[
              { label: 'PML4 [47:39]', val: lastMmu.pml4Idx },
              { label: 'PDPT [38:30]', val: lastMmu.pdptIdx },
              { label: 'PD [29:21]', val: lastMmu.pdIdx },
              { label: 'PT [20:12]', val: lastMmu.ptIdx },
              { label: 'Offset [11:0]', val: `0x${lastMmu.pageOffset.toString(16)}` },
            ].map((stage) => (
              <div key={stage.label} className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2">
                <div className="text-[10px] text-slate-500 truncate">{stage.label}</div>
                <div className="text-sm font-bold text-cyan-300 tabular-nums mt-0.5">{stage.val}</div>
              </div>
            ))}
          </div>

          {/* Physical Frame & PTE Flags */}
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400">
                Physical Address: <strong className="text-emerald-400">{lastMmu.paddrHex}</strong> (PFN 0x
                {lastMmu.pfn.toString(16)})
              </span>
              <span
                className={
                  lastMmu.pageFaultHandled
                    ? 'text-amber-400 font-semibold'
                    : lastMmu.tlbHit
                    ? 'text-emerald-400 font-semibold'
                    : 'text-cyan-300 font-semibold'
                }
              >
                {lastMmu.pageFaultHandled
                  ? 'MINOR PAGE FAULT (Demand Alloc)'
                  : lastMmu.tlbHit
                  ? 'TLB HIT'
                  : 'TLB MISS (4-Level Walk)'}{' '}
                · {lastMmu.latencyNs} ns
              </span>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-300 border-t border-[#1E2738] pt-2">
              <span>Canonical: <strong className={lastMmu.canonicalValid ? 'text-emerald-400' : 'text-rose-400'}>{String(lastMmu.canonicalValid)}</strong></span>
              <span>P={lastMmu.flags.P ? 1 : 0}</span>
              <span>R/W={lastMmu.flags.RW ? 'RW' : 'RO'}</span>
              <span>Ring={lastMmu.flags.US ? 'User(3)' : 'Kernel(0)'}</span>
              <span>NX={lastMmu.flags.NX ? 'Non-Exec' : 'Exec'}</span>
              <span>CoW={lastMmu.flags.CoW ? 'Active' : 'Off'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Live CFS Process Table + Syscall strace Ring Buffer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
            <h4 className="text-sm font-bold text-[#E6EDF7]">CFS Process Table</h4>
            <div className="flex items-center gap-1.5">
              <input
                value={spawnName}
                onChange={(e) => setSpawnName(e.target.value)}
                aria-label="New process name"
                className="w-32 bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 text-xs font-mono text-[#E6EDF7]"
              />
              <input
                type="number"
                min={-20}
                max={19}
                value={spawnNice}
                onChange={(e) => setSpawnNice(Number(e.target.value))}
                aria-label="Process nice value"
                className="w-16 bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 text-xs font-mono text-[#E6EDF7] tabular-nums"
              />
              <button
                onClick={handleSpawnProc}
                className="px-2.5 py-1 rounded bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Spawn</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#1E2738] rounded-lg">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-[#090C12] text-slate-400 border-b border-[#1E2738]">
                <tr>
                  <th className="py-1.5 px-2.5">PID</th>
                  <th className="py-1.5 px-2.5">Command</th>
                  <th className="py-1.5 px-2.5">State</th>
                  <th className="py-1.5 px-2.5 text-right">Nice</th>
                  <th className="py-1.5 px-2.5 text-right">vruntime</th>
                  <th className="py-1.5 px-2.5 text-right">Ticks</th>
                  <th className="py-1.5 px-2.5 text-right">Kill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2738]/70 bg-[#090C12]/60">
                {kernel.processes.map((p) => (
                  <tr key={p.pid} className="hover:bg-[#141C2B]">
                    <td className="py-1.5 px-2.5 text-cyan-300 tabular-nums">{p.pid}</td>
                    <td className="py-1.5 px-2.5 text-[#E6EDF7] font-semibold">{p.name}</td>
                    <td
                      className={`py-1.5 px-2.5 ${
                        p.state === 'RUNNING'
                          ? 'text-emerald-400 font-bold'
                          : p.state === 'RUNNABLE'
                          ? 'text-cyan-300'
                          : 'text-slate-500'
                      }`}
                    >
                      {p.state}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-slate-300 tabular-nums">{p.nice}</td>
                    <td className="py-1.5 px-2.5 text-right text-slate-300 tabular-nums">{p.vruntime}</td>
                    <td className="py-1.5 px-2.5 text-right text-slate-200 tabular-nums">{p.cpuTicks}</td>
                    <td className="py-1.5 px-2.5 text-right">
                      {p.pid > 1 && (
                        <button
                          onClick={() => handleKillProc(p.pid)}
                          aria-label={`Kill PID ${p.pid}`}
                          className="text-slate-500 hover:text-rose-400 p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="border-b border-[#1E2738] pb-2.5 flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#E6EDF7] flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>Live Kernel Syscall Audit (strace Ring Buffer)</span>
            </h4>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {kernel.syscalls.length} events
            </span>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-[11px] h-[205px] overflow-y-auto space-y-1.5">
            {kernel.syscalls
              .slice()
              .reverse()
              .map((ev, idx) => (
                <div key={`${ev.tick}_${idx}`} className="border-b border-[#1E2738]/60 pb-1 last:border-0">
                  <span className="text-slate-500 tabular-nums">[t={ev.tick}]</span>{' '}
                  <span className="text-cyan-300">pid={ev.pid}</span>{' '}
                  <span className="text-amber-300">{ev.syscall}</span>(
                  <span className="text-slate-300">{ev.args}</span>) ={' '}
                  <span className="text-emerald-400">{ev.ret}</span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
