import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Globe,
  HardDrive,
  Network,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  callOwnMountedEndpoint,
  fetchOwnDcStatus,
  fetchOwnInnovations,
  fetchOwnNetStatus,
  fetchOwnServerStatus,
  fetchOwnSystemStatus,
  InstantFabricDispatchResponse,
  mountOwnServerRoute,
  OwnDcStatus,
  OwnInnovationsSnapshot,
  OwnNetStatus,
  OwnServerStatus,
  OwnSystemStatus,
  pingOwnNetProvider,
  readOwnDcKey,
  repairOrFaultOwnDcZone,
  runInstantEverythingFanoutApi,
  updateOwnSystemTaskOrScheduler,
  upsertOwnNetRoute,
  writeOwnDcKey,
} from '../engine/ownProviders';
import {
  UNIVERSAL_CONNECTOR_SPECS,
  UniversalConnectorKind,
} from '../engine/vhwInstantConnectorFabric';
import { SovereignTelecomMeshSection } from './SovereignTelecomMeshSection';

export const OwnProvidersPanel: React.FC = () => {
  const [dcStatus, setDcStatus] = useState<OwnDcStatus | null>(null);
  const [netStatus, setNetStatus] = useState<OwnNetStatus | null>(null);
  const [serverStatus, setServerStatus] = useState<OwnServerStatus | null>(null);
  const [sysStatus, setSysStatus] = useState<OwnSystemStatus | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>(
    'Connected to Own DC · Own Optical Network · Own Server · Own System Providers'
  );

  // DC Interactive State
  const [dcKey, setDcKey] = useState<string>('dataset:frame_alpha');
  const [dcPayload, setDcPayload] = useState<string>(
    'AETHER_SHARD_PAYLOAD::superpos[-2,-1,0,+1,+2]|parity_verified'
  );
  const [dcShortcut, setDcShortcut] = useState<boolean>(true);
  const [dcReadOffset, setDcReadOffset] = useState<number>(0);
  const [dcReadLen, setDcReadLen] = useState<number>(28);
  const [dcReadResult, setDcReadResult] = useState<string>('');

  // Network Interactive State
  const [routeHost, setRouteHost] = useState<string>('edge.aether.local');
  const [routeTarget, setRouteTarget] = useState<string>('127.0.0.1:3000/api/provider/serve/telemetry');
  const [routeBw, setRouteBw] = useState<number>(19.2);
  const [pingResult, setPingResult] = useState<string>('');

  // Server Interactive State
  const [mountSlug, setMountSlug] = useState<string>('custom-node');
  const [mountBody, setMountBody] = useState<string>(
    JSON.stringify({ service: 'own-vhw-edge', status: 'live', shortcut: true })
  );
  const [httpTestResult, setHttpTestResult] = useState<string>('');

  // System Provider State
  const [newTaskName, setNewTaskName] = useState<string>('pixel-convolizer-daemon');

  // Direct-Lattice Universal Connector & Protocol Arena State
  const [fabricLabel, setFabricLabel] = useState<string>('omni:global-sync');
  const [fabricPayload, setFabricPayload] = useState<string>(
    'AETHER_DIRECT_LATTICE::folder+file+apk+pixel+wifi+bt+hw+dc+server+net+asi'
  );
  const [fabricWebUrl, setFabricWebUrl] = useState<string>('');
  const [fabricFaults, setFabricFaults] = useState<number>(0);
  const [selectedConnectors, setSelectedConnectors] = useState<UniversalConnectorKind[]>(() =>
    UNIVERSAL_CONNECTOR_SPECS.map((s) => s.id)
  );
  const [innovations, setInnovations] = useState<OwnInnovationsSnapshot | null>(null);
  const [dispatchResult, setDispatchResult] = useState<InstantFabricDispatchResponse | null>(null);
  const [fabricBusy, setFabricBusy] = useState<boolean>(false);

  const refreshAll = useCallback(async () => {
    try {
      const [dc, net, srv, sys, innov] = await Promise.all([
        fetchOwnDcStatus(),
        fetchOwnNetStatus(),
        fetchOwnServerStatus(),
        fetchOwnSystemStatus(),
        fetchOwnInnovations(),
      ]);
      setDcStatus(dc);
      setNetStatus(net);
      setServerStatus(srv);
      setSysStatus(sys);
      setInnovations(innov);
    } catch (err: any) {
      setStatusMsg(`Provider sync warning: ${err?.message || 'Host backend unreachable'}`);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const toggleConnector = (id: UniversalConnectorKind) => {
    setSelectedConnectors((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleInstantFanout = async () => {
    setFabricBusy(true);
    try {
      const res = await runInstantEverythingFanoutApi({
        label: fabricLabel,
        payload: fabricPayload,
        targets: selectedConnectors.length > 0 ? selectedConnectors : undefined,
        faults: fabricFaults,
        webUrl: fabricWebUrl.trim() || undefined,
      });
      setDispatchResult(res);
      setDcStatus(res.dcStatus);
      setNetStatus(res.netStatus);
      setServerStatus(res.serverStatus);
      setSysStatus(res.systemStatus);
      setStatusMsg(
        res.report.blockedByFirewall
          ? `Direct-Lattice Firewall blocked dispatch (CRC ${res.report.firewallCrc32})`
          : `Dispatched ${res.report.connectorsExecuted} zero-copy connectors in ${res.report.totalElapsedMs} ms (${res.report.protocolBenchmark.speedupVsMcpRpc}x faster than MCP JSON-RPC)`
      );
    } catch (err: any) {
      setStatusMsg(`Instant connector error: ${err?.message || 'Failed'}`);
    } finally {
      setFabricBusy(false);
    }
  };

  const handleRunProtocolBench = async () => {
    setFabricBusy(true);
    try {
      const snap = await fetchOwnInnovations(fabricPayload);
      setInnovations(snap);
      setStatusMsg(
        `Measured VHW Direct-Lattice Bus: ${snap.protocolBenchmark.speedupVsRestApi}x vs REST API · ${snap.protocolBenchmark.speedupVsMcpRpc}x vs MCP RPC`
      );
    } catch (err: any) {
      setStatusMsg(`Benchmark error: ${err?.message || 'Failed'}`);
    } finally {
      setFabricBusy(false);
    }
  };

  const handleDcWrite = async () => {
    try {
      const res = await writeOwnDcKey(dcKey, dcPayload, dcShortcut);
      setDcStatus(res.status);
      setStatusMsg(
        res.shortcutBypassed
          ? `DC Shortcut Bypassed write for "${res.key}" (unchanged CRC ${res.crc32Hex}) in ${res.elapsedMs} ms`
          : `DC wrote ${res.bytesWritten} B across ${res.zonesWritten} zones (${res.crc32Hex}) in ${res.elapsedMs} ms`
      );
    } catch (err: any) {
      setStatusMsg(`DC write error: ${err?.message || 'Failed'}`);
    }
  };

  const handleDcRead = async (mode: 'full' | 'partial') => {
    try {
      const res =
        mode === 'full'
          ? await readOwnDcKey(dcKey)
          : await readOwnDcKey(dcKey, dcReadOffset, dcReadLen);
      setDcReadResult(
        `[${res.mode.toUpperCase()} ${res.returnedBytes}/${res.totalBytes} B · ${res.elapsedUs} µs${
          res.repairedFromParity ? ' · XOR-PARITY REPAIRED' : ''
        }] -> ${res.data}`
      );
    } catch (err: any) {
      setDcReadResult(`Read failed: ${err?.message || 'Not found'}`);
    }
  };

  const handleZoneFaultOrHeal = async (action: 'fault' | 'heal', zoneId: string) => {
    try {
      const res = await repairOrFaultOwnDcZone(action, zoneId);
      setDcStatus(res.status);
      setStatusMsg(res.message);
    } catch (err: any) {
      setStatusMsg(`DC repair error: ${err?.message || 'Failed'}`);
    }
  };

  const handleAddNetRoute = async () => {
    try {
      const res = await upsertOwnNetRoute({
        host: routeHost,
        target: routeTarget,
        bandwidthTbps: routeBw,
        shortcutBypass: true,
      });
      setNetStatus(res.status);
      setStatusMsg(`Routed ${routeHost} -> ${routeTarget} (${routeBw} Tbps)`);
    } catch (err: any) {
      setStatusMsg(`Network route error: ${err?.message || 'Failed'}`);
    }
  };

  const handleNetPing = async (host?: string) => {
    try {
      const res = await pingOwnNetProvider(host);
      setNetStatus(res.status);
      setPingResult(
        `Ping ${res.host} via ${res.edgePop}: ${res.rttMs} ms · ${res.hopCount} hop(s) · shortcut=${
          res.shortcutUsed ? 'ON' : 'OFF'
        }`
      );
    } catch (err: any) {
      setPingResult(`Ping failed: ${err?.message || 'Error'}`);
    }
  };

  const handleMountEndpoint = async () => {
    try {
      const res = await mountOwnServerRoute({
        slug: mountSlug,
        method: 'GET',
        contentType: 'application/json',
        body: mountBody,
      });
      setServerStatus(res.status);
      setStatusMsg(`Mounted live HTTP endpoint at ${res.url}`);
    } catch (err: any) {
      setStatusMsg(`Server mount failed: ${err?.message || 'Error'}`);
    }
  };

  const handleCallEndpoint = async (slug: string) => {
    try {
      const res = await callOwnMountedEndpoint(slug, 'GET');
      setHttpTestResult(
        `GET /api/provider/serve/${slug} [${res.statusCode}] (${res.latencyMs} ms): ${res.body.slice(
          0,
          240
        )}`
      );
      const updated = await fetchOwnServerStatus();
      setServerStatus(updated);
    } catch (err: any) {
      setHttpTestResult(`HTTP call error: ${err?.message || 'Failed'}`);
    }
  };

  const handleSchedulerChange = async (mode: 'shortcut-fastpath' | 'zero-copy' | 'balanced') => {
    try {
      const res = await updateOwnSystemTaskOrScheduler({
        action: 'scheduler',
        schedulerMode: mode,
      });
      setSysStatus(res.status);
      setStatusMsg(`Own System Provider scheduler switched to ${mode}`);
    } catch (err: any) {
      setStatusMsg(`System update failed: ${err?.message || 'Error'}`);
    }
  };

  const handleSpawnTask = async () => {
    try {
      const res = await updateOwnSystemTaskOrScheduler({
        action: 'spawn',
        taskName: newTaskName,
      });
      setSysStatus(res.status);
      setStatusMsg(`Spawned system task "${newTaskName}"`);
    } catch (err: any) {
      setStatusMsg(`Spawn failed: ${err?.message || 'Error'}`);
    }
  };

  const handleStopTask = async (pid: number) => {
    try {
      const res = await updateOwnSystemTaskOrScheduler({ action: 'stop', pid });
      setSysStatus(res.status);
    } catch (err: any) {
      setStatusMsg(`Stop failed: ${err?.message || 'Error'}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-mono text-cyan-300 truncate max-w-[780px]">{statusMsg}</div>
        <button
          type="button"
          onClick={() => void refreshAll()}
          className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-slate-200 hover:border-cyan-500/40 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Sync All Providers</span>
        </button>
      </div>

      {/* DIRECT-LATTICE UNIVERSAL CONNECTOR FABRIC & PROTOCOL ARENA */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              <span>Zero-Copy Direct-Lattice Connector Fabric (64-Byte VHWC Frame)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Atomic connector dispatch across folders, files, APKs, pixels, Web services, Wi-Fi, Bluetooth, Hardware HAL, Own DC, Own Server, Own Optical Network, and ASI Consensus without REST/MCP/TCP JSON hops.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={fabricBusy}
              onClick={() => void handleRunProtocolBench()}
              className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Benchmark Protocols
            </button>
            <button
              type="button"
              disabled={fabricBusy}
              onClick={() => void handleInstantFanout()}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{fabricBusy ? 'Dispatching...' : `Dispatch ${selectedConnectors.length} Connectors Instantly`}</span>
            </button>
          </div>
        </div>

        {/* Payload & Optional Online Service Probe */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
          <input
            type="text"
            value={fabricLabel}
            onChange={(e) => setFabricLabel(e.target.value)}
            placeholder="Dispatch label"
            aria-label="Dispatch label"
            className="md:col-span-3 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
          />
          <input
            type="text"
            value={fabricPayload}
            onChange={(e) => setFabricPayload(e.target.value)}
            placeholder="Unified payload (code, manifest, sensor, telemetry...)"
            aria-label="Unified payload"
            className="md:col-span-5 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
          />
          <input
            type="url"
            value={fabricWebUrl}
            onChange={(e) => setFabricWebUrl(e.target.value)}
            placeholder="Optional public https:// URL probe"
            aria-label="Optional public web URL"
            className="md:col-span-3 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
          />
          <select
            value={fabricFaults}
            onChange={(e) => setFabricFaults(Number(e.target.value))}
            aria-label="Byzantine faults simulated"
            className="md:col-span-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-2 py-1.5 font-mono text-slate-200"
          >
            <option value={0}>0f</option>
            <option value={1}>1f</option>
          </select>
        </div>

        {/* 12 Selectable Universal Connectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {UNIVERSAL_CONNECTOR_SPECS.map((spec) => {
            const active = selectedConnectors.includes(spec.id);
            const trace = dispatchResult?.report.traces.find((t) => t.connectorId === spec.id);
            return (
              <button
                key={spec.id}
                type="button"
                onClick={() => toggleConnector(spec.id)}
                className={`text-left p-2.5 rounded-lg border transition-colors ${
                  active
                    ? 'bg-[#090C12] border-cyan-500/40'
                    : 'bg-[#090C12]/50 border-[#1E2738] opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-[#E6EDF7] truncate">{spec.label}</span>
                  <span className="font-mono text-[10px] text-cyan-300 tabular-nums shrink-0">
                    {trace ? `${trace.elapsedUs} µs` : active ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-1 truncate">
                  Replaces: {spec.replaces}
                </div>
                <div className="text-[10px] font-mono text-emerald-300/90 mt-0.5 truncate">
                  {trace ? trace.summary : spec.zeroCopyPath}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Protocol Benchmark Table: REST API vs MCP JSON-RPC vs TCP Port vs VHW Direct-Lattice */}
        {(() => {
          const bench = dispatchResult?.report.protocolBenchmark || innovations?.protocolBenchmark;
          if (!bench) return null;
          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
              <div className="lg:col-span-8 bg-[#090C12] border border-[#1E2738] rounded-lg overflow-x-auto">
                <table className="w-full text-left text-[11px] font-mono tabular-nums">
                  <thead className="border-b border-[#1E2738] text-slate-400">
                    <tr>
                      <th className="py-2 px-3 font-medium">Transport Protocol</th>
                      <th className="py-2 px-2 font-medium">Hops</th>
                      <th className="py-2 px-2 font-medium">Measured (µs)</th>
                      <th className="py-2 px-2 font-medium">Wire Overhead</th>
                      <th className="py-2 px-2 font-medium">Total Bytes</th>
                      <th className="py-2 px-3 font-medium">CRC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2738]/70">
                    {bench.entries.map((row) => {
                      const isVhw = row.protocolId === 'vhw-direct-lattice';
                      return (
                        <tr key={row.protocolId} className={isVhw ? 'bg-cyan-500/5 text-cyan-200' : 'text-slate-300'}>
                          <td className="py-1.5 px-3 font-sans font-medium">{row.label}</td>
                          <td className="py-1.5 px-2">{row.hops}</td>
                          <td className="py-1.5 px-2">{row.elapsedUs.toFixed(1)} µs</td>
                          <td className="py-1.5 px-2">+{row.overheadBytes} B</td>
                          <td className="py-1.5 px-2">{row.bytesTransferred} B</td>
                          <td className="py-1.5 px-3 text-emerald-300">{row.integrityVerified ? 'PASS' : 'FAIL'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-4 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex flex-col justify-between gap-2 text-xs">
                <div className="space-y-1 font-mono tabular-nums">
                  <div className="text-[11px] font-sans font-semibold text-[#E6EDF7]">
                    Measured Transport Advantage ({bench.iterations}× Loop)
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">vs REST HTTP/JSON</span>
                    <span className="text-emerald-300 font-semibold">{bench.speedupVsRestApi}× faster</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">vs MCP JSON-RPC</span>
                    <span className="text-emerald-300 font-semibold">{bench.speedupVsMcpRpc}× faster</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Envelope Bytes Saved</span>
                    <span className="text-cyan-300">{bench.overheadSavedBytes} B / msg</span>
                  </div>
                </div>
                {dispatchResult && (
                  <div className="border-t border-[#1E2738] pt-2 font-mono text-[10px] space-y-0.5 text-slate-300">
                    <div className="text-cyan-300 truncate">
                      ASI Verdict: {dispatchResult.report.swarmConsensus} · {dispatchResult.report.frameMagicHex}
                    </div>
                    {dispatchResult.mountedUrl && (
                      <div className="text-emerald-300 truncate">
                        Live Server Route: {dispatchResult.mountedUrl}
                      </div>
                    )}
                    {dispatchResult.webProbe && (
                      <div className="text-amber-300 truncate">
                        Web Probe [{dispatchResult.webProbe.status}]: {dispatchResult.webProbe.bytesFetched} B ({dispatchResult.webProbe.elapsedMs} ms)
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* SOVEREIGN 5G SA CORE · SM-DP+ ESIM · WIREGUARD VPN · RAFT MESH · DWDM */}
      <SovereignTelecomMeshSection onStatusMessage={setStatusMsg} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. OWN DATA CENTER PROVIDER */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-cyan-400" />
              <span>Own Data Center Provider (3-Zone XOR Parity)</span>
            </h3>
            <span className="font-mono text-xs text-emerald-300 tabular-nums">
              {dcStatus ? `${dcStatus.totalCommittedBytes.toLocaleString()} B` : '...'} ·{' '}
              {dcStatus?.shortcutSavedWrites ?? 0} dedup
            </span>
          </div>

          {/* Zone Health + Fault/Heal Controls */}
          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
            {(dcStatus?.zones || []).map((z) => (
              <div
                key={z.zoneId}
                className={`p-2 rounded-lg border ${
                  z.healthy
                    ? 'bg-[#090C12] border-[#1E2738]'
                    : 'bg-rose-500/10 border-rose-500/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-slate-200 truncate">{z.zoneId}</span>
                  {z.healthy ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                </div>
                <div className="text-slate-400 mt-1 tabular-nums">
                  {z.shardsCount} shards · {z.usedBytes} B
                </div>
                <button
                  type="button"
                  onClick={() => void handleZoneFaultOrHeal(z.healthy ? 'fault' : 'heal', z.zoneId)}
                  className="mt-1.5 w-full py-0.5 rounded bg-[#161E2E] border border-[#1E2738] text-[10px] text-cyan-300 hover:border-cyan-500/40"
                >
                  {z.healthy ? 'Simulate Fault' : 'Parity Self-Heal'}
                </button>
              </div>
            ))}
          </div>

          {/* Write & Full/Partial Read Controls */}
          <div className="space-y-2 text-xs">
            <div className="flex gap-2">
              <input
                type="text"
                value={dcKey}
                onChange={(e) => setDcKey(e.target.value)}
                placeholder="Shard key..."
                className="w-40 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={dcPayload}
                onChange={(e) => setDcPayload(e.target.value)}
                placeholder="Payload..."
                className="flex-1 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[11px] text-emerald-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dcShortcut}
                  onChange={(e) => setDcShortcut(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Shortcut Unchanged CRC Writes</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleDcWrite()}
                  className="px-3 py-1.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 font-medium whitespace-nowrap"
                >
                  Write 3-Zone Shards
                </button>
                <button
                  type="button"
                  onClick={() => void handleDcRead('full')}
                  className="px-2.5 py-1.5 rounded bg-[#161E2E] border border-[#1E2738] text-slate-200 whitespace-nowrap"
                >
                  Read Full
                </button>
                <button
                  type="button"
                  onClick={() => void handleDcRead('partial')}
                  className="px-2.5 py-1.5 rounded bg-[#161E2E] border border-[#1E2738] text-emerald-300 whitespace-nowrap"
                >
                  Read Slice ({dcReadOffset}..{dcReadOffset + dcReadLen})
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
              <span>Slice Offset:</span>
              <input
                type="number"
                min={0}
                value={dcReadOffset}
                onChange={(e) => setDcReadOffset(Math.max(0, Number(e.target.value)))}
                className="w-16 bg-[#090C12] border border-[#1E2738] rounded px-2 py-0.5 text-slate-200"
              />
              <span>Len:</span>
              <input
                type="number"
                min={1}
                value={dcReadLen}
                onChange={(e) => setDcReadLen(Math.max(1, Number(e.target.value)))}
                className="w-16 bg-[#090C12] border border-[#1E2738] rounded px-2 py-0.5 text-slate-200"
              />
            </div>

            {dcReadResult && (
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 font-mono text-[11px] text-emerald-300 break-all">
                {dcReadResult}
              </div>
            )}
          </div>
        </div>

        {/* 2. OWN NETWORK PROVIDER */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Network className="w-4 h-4 text-emerald-400" />
              <span>Own Network Provider (Virtual DNS · POP · DWDM)</span>
            </h3>
            <span className="font-mono text-xs text-emerald-300 tabular-nums">
              {netStatus ? `${netStatus.totalBandwidthTbps} Tbps · ${netStatus.packetsRouted} pkts` : '...'}
            </span>
          </div>

          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {(netStatus?.routes || []).map((rt) => (
              <div
                key={rt.id}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono"
              >
                <div className="min-w-0">
                  <div className="text-cyan-300 truncate">
                    {rt.host} → <span className="text-slate-300">{rt.target}</span>
                  </div>
                  <div className="text-slate-500 text-[10px]">
                    {rt.edgePop} · {rt.protocol} · {rt.bandwidthTbps} Tbps · hits:{rt.hits}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleNetPing(rt.host)}
                  className="px-2 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-emerald-300 hover:border-emerald-500/40 shrink-0"
                >
                  Ping
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <input
              type="text"
              value={routeHost}
              onChange={(e) => setRouteHost(e.target.value)}
              placeholder="Hostname..."
              className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
            />
            <input
              type="text"
              value={routeTarget}
              onChange={(e) => setRouteTarget(e.target.value)}
              placeholder="Target route..."
              className="bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                step={0.8}
                value={routeBw}
                onChange={(e) => setRouteBw(Number(e.target.value))}
                className="w-20 bg-[#090C12] border border-[#1E2738] rounded px-2 py-1.5 font-mono text-slate-200 tabular-nums"
              />
              <button
                type="button"
                onClick={() => void handleAddNetRoute()}
                className="flex-1 px-2.5 py-1.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 font-medium whitespace-nowrap"
              >
                Add Route
              </button>
            </div>
          </div>

          {pingResult && (
            <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 font-mono text-[11px] text-cyan-300">
              {pingResult}
            </div>
          )}
        </div>

        {/* 3. OWN SERVER PROVIDER */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Server className="w-4 h-4 text-amber-400" />
              <span>Own Server Provider (Live Mounted HTTP Endpoints)</span>
            </h3>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {serverStatus ? `:${serverStatus.port} · ${serverStatus.memoryRssMb} MB RSS` : '...'}
            </span>
          </div>

          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {(serverStatus?.routes || []).map((r) => (
              <div
                key={r.slug}
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono"
              >
                <div className="min-w-0">
                  <div className="text-amber-300 truncate">
                    {r.method} /api/provider/serve/{r.slug}
                  </div>
                  <div className="text-slate-500 text-[10px] truncate">
                    hits:{r.hits} · {r.body}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCallEndpoint(r.slug)}
                  className="px-2 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-cyan-300 hover:border-cyan-500/40 shrink-0"
                >
                  Invoke Live
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex gap-2">
              <input
                type="text"
                value={mountSlug}
                onChange={(e) => setMountSlug(e.target.value)}
                placeholder="route-slug"
                className="w-36 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={mountBody}
                onChange={(e) => setMountBody(e.target.value)}
                placeholder="JSON / text response body"
                className="flex-1 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
              />
              <button
                type="button"
                onClick={() => void handleMountEndpoint()}
                className="px-3 py-1.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-200 font-medium whitespace-nowrap"
              >
                Mount Route
              </button>
            </div>
            {httpTestResult && (
              <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 font-mono text-[11px] text-emerald-300 break-all">
                {httpTestResult}
              </div>
            )}
          </div>
        </div>

        {/* 4. OWN SYSTEM PROVIDER */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-purple-400" />
              <span>Own System Provider (VFS · Scheduler · Tasks)</span>
            </h3>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {sysStatus ? `${sysStatus.platform}/${sysStatus.arch} · ${sysStatus.freeMemMb}/${sysStatus.totalMemMb} MB free` : '...'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400 mr-1 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Scheduler:
            </span>
            {(['shortcut-fastpath', 'zero-copy', 'balanced'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => void handleSchedulerChange(mode)}
                className={`px-2.5 py-1 rounded border font-mono text-[11px] ${
                  sysStatus?.schedulerMode === mode
                    ? 'bg-purple-500/20 border-purple-500/50 text-purple-200'
                    : 'bg-[#090C12] border-[#1E2738] text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 space-y-1 max-h-28 overflow-y-auto">
              <div className="text-slate-400 font-sans font-medium flex items-center gap-1">
                <Globe className="w-3 h-3 text-cyan-400" />
                VFS Mounts
              </div>
              {(sysStatus?.vfsMounts || []).map((m, idx) => (
                <div key={idx} className="text-slate-300 truncate">
                  <span className="text-cyan-300">{m.mountPoint}</span> → {m.backing}
                </div>
              ))}
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded p-2 space-y-1 max-h-28 overflow-y-auto">
              <div className="text-slate-400 font-sans font-medium flex items-center gap-1">
                <Activity className="w-3 h-3 text-emerald-400" />
                Active Kernel Tasks ({sysStatus?.tasks.length || 0})
              </div>
              {(sysStatus?.tasks || []).map((t) => (
                <div key={t.pid} className="flex items-center justify-between gap-1 text-slate-300">
                  <span className="truncate">
                    #{t.pid} {t.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleStopTask(t.pid)}
                    className="text-rose-400 hover:text-rose-300 text-[10px] shrink-0"
                  >
                    stop
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2 text-xs">
            <input
              type="text"
              value={newTaskName}
              onChange={(e) => setNewTaskName(e.target.value)}
              className="flex-1 bg-[#090C12] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
            />
            <button
              type="button"
              onClick={() => void handleSpawnTask()}
              className="px-3 py-1.5 rounded bg-purple-500/15 border border-purple-500/40 text-purple-200 font-medium whitespace-nowrap"
            >
              Spawn VHW Task
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
