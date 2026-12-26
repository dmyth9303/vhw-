import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { CodeWorkbench } from './components/CodeWorkbench';
import { VhwHardwareStack } from './components/VhwHardwareStack';
import { InnovationsHub } from './components/InnovationsHub';
import { StackedScreenViewport } from './components/StackedScreenViewport';
import { FilePixelMapper, type ExternalMapperBundleRequest } from './components/FilePixelMapper';
import { VhwLlmHub } from './components/VhwLlmHub';
import { SubstrateCompilerHub } from './components/SubstrateCompilerHub';
import { AsiAgiStudio } from './components/AsiAgiStudio';
import { AetherPlayground } from './components/AetherPlayground';
import { OfflineIndicator, PWAInstallButton } from './components/PwaControls';
import { WorkspaceErrorBoundary } from './components/WorkspaceErrorBoundary';
import { VHW_MODULE_PROVENANCE_REGISTRY } from './engine/vhwSystemAuditEngine';
import { ExecutionResult, PixelCell } from './engine/vhwRuntime';
import { generateStandaloneVhwHtml } from './engine/standaloneHtmlGenerator';
import { generateAngelAetherSystemHtml } from './engine/angelAetherGenerator';
import {
  buildDeviceAdaptationProfile,
  DeviceProfileTier,
  HostHardwareReport,
  probeHostHardwareAndRadios,
} from './engine/deviceFabric';

type ActiveTab = 'playground' | 'ide' | 'asi' | 'llm' | 'stack' | 'substrate' | 'innovations' | 'matrix' | 'mapper';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('playground');
  const [programCells, setProgramCells] = useState<PixelCell[]>([]);
  const [lastResult, setLastResult] = useState<ExecutionResult | null>(null);
  const [lastElapsedMs, setLastElapsedMs] = useState<number>(0);
  const [externalCodeReq, setExternalCodeReq] = useState<{ id: number; code: string } | null>(null);
  const [externalMapperReq, setExternalMapperReq] = useState<ExternalMapperBundleRequest | null>(null);
  const [hostHw, setHostHw] = useState<HostHardwareReport | null>(null);
  const [deviceTier, setDeviceTier] = useState<DeviceProfileTier>('auto');

  useEffect(() => {
    void probeHostHardwareAndRadios().then(setHostHw).catch(() => {});
  }, []);

  const deviceProfile = buildDeviceAdaptationProfile(hostHw, deviceTier);

  const triggerDownload = (filename: string, html: string) => {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportAetherHtml = async () => {
    try {
      const res = await fetch('/api/aether/export-ready-vhw?edition=aether');
      if (res.ok) {
        triggerDownload('ANGEL_AETHER_FULL_SYSTEM.html', await res.text());
        return;
      }
    } catch {
      // fall back cleanly to offline generator
    }
    triggerDownload('ANGEL_AETHER_FULL_SYSTEM.html', generateAngelAetherSystemHtml());
  };

  const handleExportVhwHtml = async () => {
    try {
      const res = await fetch('/api/aether/export-ready-vhw?edition=vhw');
      if (res.ok) {
        triggerDownload('VHW_FINAL_EDITION.html', await res.text());
        return;
      }
    } catch {
      // fall back cleanly to offline generator
    }
    triggerDownload('VHW_FINAL_EDITION.html', generateStandaloneVhwHtml());
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'playground', label: 'Aether Playground' },
    { id: 'ide', label: 'Language IDE' },
    { id: 'asi', label: 'ASI & Science' },
    { id: 'llm', label: 'APKs, LLMs & OS' },
    { id: 'stack', label: 'VHW Stack' },
    { id: 'substrate', label: 'AOT & Substrate' },
    { id: 'innovations', label: 'Innovations' },
    { id: 'matrix', label: 'Omni Canvas' },
    { id: 'mapper', label: 'File Mapper' },
  ];

  const activeNavLabel = navItems.find((item) => item.id === activeTab)?.label ?? activeTab;
  const liveCount = VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'LIVE_API').length;
  const physicsCount = VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'PHYSICS_MODEL').length;
  const simCount = VHW_MODULE_PROVENANCE_REGISTRY.filter((m) => m.tier === 'SIMULATED').length;

  return (
    <div
      className={`${
        activeTab === 'playground' ? 'h-dvh overflow-hidden' : 'min-h-screen'
      } bg-[#090C12] text-[#E6EDF7] flex flex-col`}
    >
      {/* 3-Zone Top Bar (single-row on md+, clean 2-row on mobile so nav never collides) */}
      <header className="border-b border-[#1E2738] bg-[#10151F]/95 backdrop-blur md:sticky md:top-0 z-30 shrink-0">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 md:py-0 md:h-16 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-5 gap-y-2">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('ide');
            }}
            className="order-1 font-display text-lg font-extrabold tracking-tight text-[#E6EDF7] whitespace-nowrap shrink-0"
          >
            Angel Aether × VHW
          </a>

          <nav
            className="order-3 md:order-2 w-full md:w-auto flex items-center gap-4 overflow-x-auto border-t border-[#1E2738]/70 md:border-t-0 pt-1.5 md:pt-0"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`py-1.5 md:py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="order-2 md:order-3 flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              onClick={handleExportAetherHtml}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 transition-colors flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export VHW + Agents</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Bleed Aether Playground Mode */}
      {activeTab === 'playground' ? (
        <main className="flex-1 min-h-0 flex flex-col w-full">
          <WorkspaceErrorBoundary
            activeContextLabel={activeNavLabel}
            onResetSafeMode={() => setDeviceTier('low-ram')}
          >
            <AetherPlayground
              onProgramElapsed={setLastElapsedMs}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenCodeInIde={(code) => {
                setExternalCodeReq({ id: Date.now(), code });
                setActiveTab('ide');
              }}
            />
          </WorkspaceErrorBoundary>
        </main>
      ) : (
        <>
          {/* Main Content */}
          <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
            {/* Compact Hero Lead + Any-Device Adaptation Bar + 4-Column KPI Strip */}
            <section className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="max-w-2xl space-y-1.5">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#E6EDF7]">
                    Universal Any-Device Superposition Studio (Angel Aether &amp; VHW)
                  </h1>
              <p className="text-sm text-slate-400 leading-relaxed">
                Streams GGUF weights into the bit-matrix substrate (inference proven on BitNet b1.58),
                executes APKs, WebAssembly, and OS images in Angel Aether (.ae) and VHW across phones,
                low-RAM machines, and workstations.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 whitespace-nowrap shrink-0">
              <a
                href="/ANGEL_AETHER_FULL_SYSTEM.html"
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 hover:underline"
              >
                /ANGEL_AETHER_FULL_SYSTEM.html
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/VHW_FINAL_EDITION.html"
                target="_blank"
                rel="noreferrer"
                className="text-slate-300 hover:text-cyan-300 hover:underline"
              >
                /VHW_FINAL_EDITION.html
              </a>
            </div>
          </div>

          {/* Any-Device Adaptive Profile Strip */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-mono text-slate-300 tabular-nums">
              <span className="text-emerald-300 font-semibold">{deviceProfile.label}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{hostHw ? `${hostHw.cpuCores} CPU Cores` : 'Probing CPU...'}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{hostHw ? hostHw.deviceRamGb : 'Adaptive RAM'}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400 font-sans">{deviceProfile.executionGuarantee}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="anyDeviceProfileSelect" className="text-slate-400">
                Target Device:
              </label>
              <select
                id="anyDeviceProfileSelect"
                value={deviceTier}
                onChange={(e) => setDeviceTier(e.target.value as DeviceProfileTier)}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 text-xs text-cyan-300 font-medium"
              >
                <option value="auto">Auto-Adapt Host</option>
                <option value="mobile-edge">Phone / Touch Edge</option>
                <option value="low-ram">Low-RAM (&lt;= 2 GB)</option>
                <option value="standard-desktop">Standard Desktop</option>
                <option value="workstation">Multi-Core Workstation</option>
                <option value="headless-cpu">Headless CPU-Only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl px-3 sm:px-4 py-3 min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-400 truncate">Superposition Basis</div>
              <div className="text-sm sm:text-xl font-mono font-semibold text-[#E6EDF7] tabular-nums mt-0.5 truncate">
                -2 .. +2
              </div>
            </div>
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl px-3 sm:px-4 py-3 min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-400 truncate">Virtual Lattice (Sparse)</div>
              <div className="text-[13px] sm:text-xl font-mono font-semibold text-cyan-300 tabular-nums mt-0.5 truncate">
                1,000,000,000,000
              </div>
            </div>
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl px-3 sm:px-4 py-3 min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-400 truncate">Audited Subsystems</div>
              <div className="text-[13px] sm:text-xl font-mono font-semibold text-[#E6EDF7] tabular-nums mt-0.5 truncate">
                <span className="sm:hidden">{liveCount}L · {physicsCount}M · {simCount}S</span>
                <span className="hidden sm:inline">{liveCount} Live · {physicsCount} Math · {simCount} Sim</span>
              </div>
            </div>
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl px-3 sm:px-4 py-3 min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-400 truncate">Last Execution Latency</div>
              <div className="text-sm sm:text-xl font-mono font-semibold text-emerald-300 tabular-nums mt-0.5 truncate">
                {(lastResult ? lastResult.elapsedMs : lastElapsedMs).toFixed(2)} ms
              </div>
            </div>
          </div>
        </section>

        {/* Active Workspace */}
        <section aria-label="Workspace viewport">
          <WorkspaceErrorBoundary
            activeContextLabel={activeNavLabel}
            onResetSafeMode={() => setDeviceTier('low-ram')}
          >
            {activeTab === 'ide' && (
              <CodeWorkbench
                onCellsUpdated={setProgramCells}
                externalCodeRequest={externalCodeReq}
                onResultMetric={(res) => {
                  setLastResult(res);
                  setLastElapsedMs(res.elapsedMs);
                }}
              />
            )}
            {activeTab === 'asi' && (
              <AsiAgiStudio
                onProgramElapsed={setLastElapsedMs}
                onOpenCodeInIde={(code) => {
                  setExternalCodeReq({ id: Date.now(), code });
                  setActiveTab('ide');
                }}
              />
            )}
            {activeTab === 'llm' && (
              <VhwLlmHub
                onProgramElapsed={setLastElapsedMs}
                onOpenVhwCodeInIde={(code) => {
                  setExternalCodeReq({ id: Date.now(), code });
                  setActiveTab('ide');
                }}
                onOpenBundleInMapper={(req) => {
                  setExternalMapperReq({ id: Date.now(), ...req });
                  setActiveTab('mapper');
                }}
              />
            )}
            {activeTab === 'stack' && (
              <VhwHardwareStack
                onProgramElapsed={setLastElapsedMs}
                deviceProfile={deviceProfile}
              />
            )}
            {activeTab === 'substrate' && (
              <SubstrateCompilerHub onProgramElapsed={setLastElapsedMs} />
            )}
            {activeTab === 'innovations' && (
              <InnovationsHub onProgramElapsed={setLastElapsedMs} />
            )}
            {activeTab === 'matrix' && (
              <StackedScreenViewport
                programCells={programCells}
                onEmitProgramCells={(cells) => setProgramCells(cells)}
                onExportBytesToMapper={(name, bytes) => {
                  setExternalMapperReq({
                    id: Date.now(),
                    name,
                    layout: 'ecc-parity',
                    files: [{ path: name, bytes }],
                  });
                  setActiveTab('mapper');
                }}
              />
            )}
            {activeTab === 'mapper' && (
              <FilePixelMapper
                externalBundleRequest={externalMapperReq}
                onOpenAetherInIde={(code) => {
                  setExternalCodeReq({ id: Date.now(), code });
                  setActiveTab('ide');
                }}
              />
            )}
          </WorkspaceErrorBoundary>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#1E2738] bg-[#10151F]/60 mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Angel Aether (.ae) &amp; VHW · Universal Any-Device Computing Studio</span>
          <div className="flex items-center gap-4">
            <button
              onClick={handleExportAetherHtml}
              className="hover:text-cyan-300 transition-colors"
            >
              Download Angel Aether HTML
            </button>
            <button
              onClick={handleExportVhwHtml}
              className="hover:text-cyan-300 transition-colors"
            >
              Download VHW Edition HTML
            </button>
            <button
              onClick={() => setActiveTab('innovations')}
              className="hover:text-cyan-300 transition-colors"
            >
              Specifications
            </button>
          </div>
        </div>
      </footer>
        </>
      )}
      <OfflineIndicator />
    </div>
  );
}

