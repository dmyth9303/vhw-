import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  ShieldAlert,
  ShieldCheck,
  FileCode2,
  Play,
  Cpu,
  Lock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  analyzeBinaryForensics,
  buildAdvancedSampleBinary,
  executeWasmExport,
  type AdvancedSampleId,
  type BinaryForensicsReport,
  type EntropyWindowPoint,
} from '../engine/deepBinaryOsEngine';

interface DeepBinaryForensicsLabProps {
  onOpenVhwCodeInIde?: (code: string) => void;
  onProgramElapsed?: (ms: number) => void;
}

const SAMPLE_BINARIES: Array<{ id: AdvancedSampleId; label: string; desc: string }> = [
  { id: 'apk-sec-audit', label: 'Android .apk (DEX 039 + Risk Audit)', desc: 'APK ZIP + DEX + Packed Blob' },
  { id: 'elf64-hardened', label: 'ELF64 Hardened (PIE+NX+RELRO)', desc: '100/100 Mitigation' },
  { id: 'elf64-vulnerable', label: 'ELF64 Vulnerable (No-PIE / RWX)', desc: 'Exploit Surface Demo' },
  { id: 'wasm-compute', label: 'Executable .wasm (4 Functions)', desc: 'fib · gcd · dot4 · mix32' },
  { id: 'os-rootfs-img', label: 'AetherOS Bootable RootFS .img', desc: 'Kernel + Initramfs' },
];

function EntropySpectrumCanvas({
  spectrum,
  peakEntropy,
}: {
  spectrum: EntropyWindowPoint[];
  peakEntropy: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || 640;
    const height = 185;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, width, height);

    const padL = 42;
    const padR = 16;
    const padT = 22;
    const padB = 26;
    const plotW = Math.max(100, width - padL - padR);
    const plotH = height - padT - padB;

    // Y-axis grid (0..8 bits/byte)
    ctx.strokeStyle = '#1E2738';
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'right';
    for (const hVal of [0, 2, 4, 6, 8]) {
      const y = padT + plotH - (hVal / 8) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
      ctx.fillText(`${hVal}.0`, padL - 6, y + 3);
    }

    // Bars
    const n = Math.max(1, spectrum.length);
    const step = plotW / n;
    const barW = Math.max(2, step - 2);
    spectrum.forEach((pt, idx) => {
      const barH = (Math.min(8, Math.max(0, pt.entropy)) / 8) * plotH;
      const x = padL + idx * step + 1;
      const y = padT + plotH - barH;
      ctx.fillStyle =
        pt.classification === 'packed-encrypted'
          ? '#F43F5E'
          : pt.classification === 'structured'
          ? '#06B6D4'
          : '#334155';
      ctx.fillRect(x, y, barW, barH);
    });

    // 7.1 bits/byte packed/encrypted threshold dashed line
    const threshY = padT + plotH - (7.1 / 8) * plotH;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, threshY);
    ctx.lineTo(width - padR, threshY);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(`Shannon Entropy (bits/byte) · Peak ${peakEntropy.toFixed(2)}`, padL, 14);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FB7185';
    ctx.fillText('Packed / Encrypted Gate (7.10)', width - padR, threshY - 4);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.fillText('Binary Byte Offset (0x0000 -> EOF)', padL + plotW / 2, height - 7);
  }, [spectrum, peakEntropy]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[185px] rounded-lg border border-[#1E2738] block"
      aria-label="Binary Sliding-Window Shannon Entropy Spectrum"
    />
  );
}

export const DeepBinaryForensicsLab: React.FC<DeepBinaryForensicsLabProps> = ({
  onOpenVhwCodeInIde,
  onProgramElapsed,
}) => {
  const [report, setReport] = useState<BinaryForensicsReport>(() => {
    const sample = buildAdvancedSampleBinary('apk-sec-audit');
    return analyzeBinaryForensics(sample.name, sample.bytes);
  });
  const [activeSample, setActiveSample] = useState<string>('apk-sec-audit');
  const [loadingFile, setLoadingFile] = useState<boolean>(false);

  // Live WASM Function Runner state
  const [wasmFn, setWasmFn] = useState<string>('fib');
  const [wasmArgsInput, setWasmArgsInput] = useState<string>('12');
  const [wasmLogs, setWasmLogs] = useState<Array<{ call: string; output: string; ms: number; ok: boolean }>>([]);

  const handleLoadSample = (id: AdvancedSampleId) => {
    const t0 = performance.now();
    const sample = buildAdvancedSampleBinary(id);
    const analyzed = analyzeBinaryForensics(sample.name, sample.bytes);
    setReport(analyzed);
    setActiveSample(id);
    setWasmLogs([]);
    if (id === 'wasm-compute') {
      setWasmFn('fib');
      setWasmArgsInput('12');
    }
    onProgramElapsed?.(Math.max(1, Math.round(performance.now() - t0)));
  };

  const handleFileUpload = async (file: File) => {
    setLoadingFile(true);
    const t0 = performance.now();
    try {
      // Slice safely up to 4 MB so even multi-GB ISO/APK/GGUF files dissect instantaneously
      const sliceSize = Math.min(file.size, 4 * 1024 * 1024);
      const buf = await file.slice(0, sliceSize).arrayBuffer();
      const bytes = new Uint8Array(buf);
      const analyzed = analyzeBinaryForensics(file.name, bytes);
      setReport(analyzed);
      setActiveSample('uploaded');
      setWasmLogs([]);
      onProgramElapsed?.(Math.max(1, Math.round(performance.now() - t0)));
    } finally {
      setLoadingFile(false);
    }
  };

  const handleRunWasmCall = async (overrideFn?: string, overrideArgs?: string) => {
    if (!report.rawWasmBytes) return;
    const fn = (overrideFn ?? wasmFn).trim();
    const argsStr = (overrideArgs ?? wasmArgsInput).trim();
    const parsedArgs = argsStr
      ? argsStr
          .split(/[,\s]+/)
          .filter(Boolean)
          .map((s) => Number(s))
          .filter((n) => Number.isFinite(n))
      : [];
    const res = await executeWasmExport(report.rawWasmBytes, fn, parsedArgs);
    setWasmLogs((prev) => [
      {
        call: `${fn}(${parsedArgs.join(', ')})`,
        output: res.ok ? `=> ${res.result}` : `ERROR: ${res.error}`,
        ms: res.elapsedMs,
        ok: res.ok,
      },
      ...prev.slice(0, 11),
    ]);
  };

  const riskColor =
    report.riskLevel === 'LOW'
      ? 'text-emerald-400'
      : report.riskLevel === 'MODERATE'
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <div className="space-y-4">
      {/* Header & File / Sample Selector */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E2738] pb-3">
          <div>
            <h3 className="text-base font-bold text-[#E6EDF7] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Deep APK / DEX / ELF64 / WASM Binary Reverse-Engineering &amp; Hardening Lab</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Drop any local .apk, .dex, .elf, .so, .exe, .wasm, .img, or .gguf binary — computes FIPS-180-4 SHA-256, sliding-window Shannon byte entropy, Dalvik DEX 039 headers, OWASP MASVS permission risk, ELF64 PIE/NX/RELRO/Canary exploit mitigations, and live WebAssembly execution.
            </p>
          </div>
          <label className="px-3.5 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5" />
            <span>{loadingFile ? 'Dissecting...' : 'Upload Binary / APK'}</span>
            <input
              type="file"
              className="hidden"
              accept=".apk,.dex,.elf,.so,.wasm,.exe,.dll,.iso,.img,.gguf,.bin"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
              }}
            />
          </label>
        </div>

        {/* Spec-Compliant Sample Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_BINARIES.map((s) => (
            <button
              key={s.id}
              onClick={() => handleLoadSample(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs border transition-colors whitespace-nowrap ${
                activeSample === s.id
                  ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200 font-semibold'
                  : 'bg-[#090C12] border-[#1E2738] text-slate-300 hover:border-slate-500'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 min-w-0">
            <div className="text-[11px] text-slate-400">Artifact &amp; Format</div>
            <div className="text-xs font-mono font-bold text-cyan-300 truncate mt-1" title={report.fileName}>
              {report.fileName}
            </div>
            <div className="text-[11px] text-slate-400 truncate">{report.architecture}</div>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 min-w-0">
            <div className="text-[11px] text-slate-400">Security / Hardening</div>
            <div className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${riskColor}`}>
              {report.securityScore}/100 · {report.riskLevel}
            </div>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 min-w-0">
            <div className="text-[11px] text-slate-400">Shannon Entropy (Avg / Peak)</div>
            <div className="text-sm font-bold font-mono text-[#E6EDF7] tabular-nums mt-1">
              {report.overallEntropy.toFixed(2)} /{' '}
              <span className={report.peakEntropy >= 7.1 ? 'text-rose-400' : 'text-emerald-400'}>
                {report.peakEntropy.toFixed(2)} b/B
              </span>
            </div>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 min-w-0">
            <div className="text-[11px] text-slate-400">Payload Size &amp; Packed Zones</div>
            <div className="text-sm font-bold font-mono text-[#E6EDF7] tabular-nums mt-1">
              {report.byteLength.toLocaleString()} B · {report.packedRegionCount} packed
            </div>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 min-w-0 col-span-2 lg:col-span-1">
            <div className="text-[11px] text-slate-400">FIPS-180-4 SHA-256</div>
            <div className="text-xs font-mono text-cyan-300 truncate mt-1.5" title={report.sha256}>
              {report.sha256.slice(0, 20)}…
            </div>
          </div>
        </div>

        {/* Entropy Spectrum Canvas */}
        <EntropySpectrumCanvas spectrum={report.entropySpectrum} peakEntropy={report.peakEntropy} />
      </div>

      {/* Main 2-Column Forensic Dissector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Exploit Mitigations, DEX Header & OWASP MASVS Risk */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
            <h4 className="text-sm font-bold text-[#E6EDF7] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Hardening Mitigations &amp; OWASP MASVS Risk Audit</span>
            </h4>
            {onOpenVhwCodeInIde && (
              <button
                onClick={() => onOpenVhwCodeInIde(report.aetherSandboxCode)}
                className="px-2.5 py-1 rounded-lg bg-[#090C12] border border-[#1E2738] hover:border-cyan-400 text-[11px] text-cyan-300 flex items-center gap-1 whitespace-nowrap"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>Open Containment .ae</span>
              </button>
            )}
          </div>

          {/* Hardening Checks */}
          <div className="space-y-2">
            {report.hardeningChecks.map((hc) => (
              <div
                key={hc.control}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2 min-w-0">
                  {hc.status === 'PASS' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : hc.status === 'WARN' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#E6EDF7]">{hc.control}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{hc.detail}</div>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">{hc.owaspOrCwe}</span>
              </div>
            ))}
          </div>

          {/* Dalvik DEX Header Dissection (if APK/DEX) */}
          {report.dexHeader && (
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2">
              <div className="text-xs font-mono font-bold text-cyan-300">
                Dalvik classes.dex Header (DEX v{report.dexHeader.version} · Adler32 {report.dexHeader.checksumHex})
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                <div className="text-slate-400">Strings: <span className="text-[#E6EDF7]">{report.dexHeader.stringIds}</span></div>
                <div className="text-slate-400">Types: <span className="text-[#E6EDF7]">{report.dexHeader.typeIds}</span></div>
                <div className="text-slate-400">Protos: <span className="text-[#E6EDF7]">{report.dexHeader.protoIds}</span></div>
                <div className="text-slate-400">Fields: <span className="text-[#E6EDF7]">{report.dexHeader.fieldIds}</span></div>
                <div className="text-slate-400">Methods: <span className="text-cyan-300">{report.dexHeader.methodIds}</span></div>
                <div className="text-slate-400">Classes: <span className="text-[#E6EDF7]">{report.dexHeader.classDefs}</span></div>
              </div>
            </div>
          )}

          {/* Detected Permissions & Suspicious APIs */}
          {(report.detectedPermissions.length > 0 || report.suspiciousApis.length > 0) && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                Extracted Permissions &amp; High-Risk API Signatures
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg divide-y divide-[#1E2738] max-h-[190px] overflow-y-auto">
                {report.detectedPermissions.map((p) => (
                  <div key={p.permission} className="px-3 py-1.5 text-[11px] flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#E6EDF7]">{p.permission}</span>
                      <div className="text-slate-400">{p.rationale}</div>
                    </div>
                    <span
                      className={`font-mono shrink-0 ${
                        p.severity === 'HIGH'
                          ? 'text-rose-400'
                          : p.severity === 'MEDIUM'
                          ? 'text-amber-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {p.severity}
                    </span>
                  </div>
                ))}
                {report.suspiciousApis.map((api) => (
                  <div key={api.signature} className="px-3 py-1.5 text-[11px] flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-rose-300">{api.signature}</span>
                      <div className="text-slate-400">{api.detail}</div>
                    </div>
                    <span className="font-mono text-rose-400 shrink-0">{api.cwe}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Sections / Program Headers + Live WASM Executor + Containment Policy */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
          <div className="border-b border-[#1E2738] pb-2.5">
            <h4 className="text-sm font-bold text-[#E6EDF7] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>Dissected Sections / Program Headers &amp; Live Execution Sandbox</span>
            </h4>
          </div>

          <div className="border border-[#1E2738] rounded-lg overflow-hidden max-h-[210px] overflow-y-auto">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-[#090C12] text-slate-400 border-b border-[#1E2738]">
                <tr>
                  <th className="py-1.5 px-2.5">Section / Entry</th>
                  <th className="py-1.5 px-2.5">Offset</th>
                  <th className="py-1.5 px-2.5 text-right">Size (B)</th>
                  <th className="py-1.5 px-2.5 text-right">Entropy</th>
                  <th className="py-1.5 px-2.5">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2738]/70 bg-[#090C12]/60">
                {report.sections.length > 0 ? (
                  report.sections.map((sec, idx) => (
                    <tr key={`${sec.name}_${idx}`} className="hover:bg-[#141C2B]">
                      <td className="py-1.5 px-2.5 text-slate-200 truncate max-w-[160px]" title={sec.name}>
                        {sec.name}
                      </td>
                      <td className="py-1.5 px-2.5 text-slate-400 tabular-nums">{sec.offsetHex}</td>
                      <td className="py-1.5 px-2.5 text-right text-cyan-300 tabular-nums">{sec.size.toLocaleString()}</td>
                      <td
                        className={`py-1.5 px-2.5 text-right tabular-nums ${
                          sec.entropy >= 7.1 ? 'text-rose-400 font-semibold' : 'text-slate-300'
                        }`}
                      >
                        {sec.entropy.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-2.5 text-slate-400">{sec.flags}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-4 px-3 text-center text-slate-500">
                      No structured sections found in raw binary stream.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Live Multi-Function WASM Execution Panel (active when .wasm loaded) */}
          {report.rawWasmBytes && (
            <div className="bg-[#090C12] border border-cyan-500/40 rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-cyan-300">
                  Live Native WebAssembly VM Executor ({report.wasmExports.length} exports)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => {
                      setWasmFn('fib');
                      setWasmArgsInput('12');
                      void handleRunWasmCall('fib', '12');
                    }}
                    className="px-2 py-0.5 rounded bg-[#10151F] border border-[#1E2738] hover:border-cyan-400 text-[11px] font-mono text-slate-200"
                  >
                    fib(12)
                  </button>
                  <button
                    onClick={() => {
                      setWasmFn('gcd');
                      setWasmArgsInput('1071, 462');
                      void handleRunWasmCall('gcd', '1071, 462');
                    }}
                    className="px-2 py-0.5 rounded bg-[#10151F] border border-[#1E2738] hover:border-cyan-400 text-[11px] font-mono text-slate-200"
                  >
                    gcd(1071,462)
                  </button>
                  <button
                    onClick={() => {
                      setWasmFn('dot4');
                      setWasmArgsInput('2, 3, 4, 5');
                      void handleRunWasmCall('dot4', '2, 3, 4, 5');
                    }}
                    className="px-2 py-0.5 rounded bg-[#10151F] border border-[#1E2738] hover:border-cyan-400 text-[11px] font-mono text-slate-200"
                  >
                    dot4(2,3,4,5)
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  value={wasmFn}
                  onChange={(e) => setWasmFn(e.target.value)}
                  aria-label="WASM export function name"
                  placeholder="fn name"
                  className="w-28 bg-[#10151F] border border-[#1E2738] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#E6EDF7]"
                />
                <input
                  value={wasmArgsInput}
                  onChange={(e) => setWasmArgsInput(e.target.value)}
                  aria-label="WASM integer arguments"
                  placeholder="args (e.g. 12)"
                  className="flex-1 bg-[#10151F] border border-[#1E2738] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#E6EDF7]"
                />
                <button
                  onClick={() => void handleRunWasmCall()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#041318] text-xs font-bold hover:bg-emerald-400 flex items-center gap-1 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Invoke</span>
                </button>
              </div>

              {wasmLogs.length > 0 && (
                <div className="font-mono text-[11px] space-y-1 max-h-[96px] overflow-y-auto pt-1 border-t border-[#1E2738]">
                  {wasmLogs.map((l, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <span className={l.ok ? 'text-emerald-300' : 'text-rose-400'}>
                        {l.call} {l.output}
                      </span>
                      <span className="text-slate-500 tabular-nums">{l.ms} ms</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Enforceable Capability Containment Policy */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Generated VHW Capability Containment Policy</span>
            </div>
            <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 text-[11px] font-mono text-slate-300 whitespace-pre-wrap">
              {report.containmentPolicy.join('\n')}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
