import React, { useEffect, useState } from 'react';
import {
  Copy,
  Download,
  GitBranch,
  KeyRound,
  Plus,
  QrCode,
  Radio,
  Route,
  Waves,
} from 'lucide-react';
import {
  fetchTelecomStatus,
  runTelecomAction,
} from '../engine/ownProviders';
import type {
  QosPlan,
  SovereignTelecomState,
  VpnTunnelMode,
} from '../engine/sovereignTelecomEngine';

interface SovereignTelecomMeshSectionProps {
  onStatusMessage?: (msg: string) => void;
}

export const SovereignTelecomMeshSection: React.FC<SovereignTelecomMeshSectionProps> = ({
  onStatusMessage,
}) => {
  const [telecom, setTelecom] = useState<SovereignTelecomState | null>(null);
  const [busy, setBusy] = useState(false);

  // Provision UE & eSIM
  const [newMsisdn, setNewMsisdn] = useState('+1-ANGE-9042');
  const [newPlan, setNewPlan] = useState<QosPlan>('SOVEREIGN_10TB');
  const [selectedEsimIdx, setSelectedEsimIdx] = useState(0);

  // LightSpeed WireGuard VPN
  const [vpnSub, setVpnSub] = useState('+1-ANGE-8840');
  const [vpnMode, setVpnMode] = useState<VpnTunnelMode>('split');

  // Number Route Tracer & DWDM Photonic
  const [traceNumber, setTraceNumber] = useState('+1-ANGE-8840');
  const [photonicPayload, setPhotonicPayload] = useState('AETHER_CBAND_1550NM_FRAME');
  const [photonicAtten, setPhotonicAtten] = useState(0.2);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetchTelecomStatus();
        setTelecom(res.telecom);
        if (res.telecom.ues[0]?.msisdn) {
          setVpnSub(res.telecom.ues[0].msisdn);
        }
      } catch (err: any) {
        onStatusMessage?.(`Telecom sync error: ${err?.message || 'Offline'}`);
      }
    })();
  }, [onStatusMessage]);

  const activeEsim = telecom?.esimProfiles[selectedEsimIdx] ?? telecom?.esimProfiles[0] ?? null;
  const activeVpn =
    telecom?.vpnSessions.find((s) => s.subscriber === vpnSub) ?? telecom?.vpnSessions[0] ?? null;

  const execAction = async (
    payload: Parameters<typeof runTelecomAction>[0],
    msgBuilder: (res: Awaited<ReturnType<typeof runTelecomAction>>) => string
  ) => {
    setBusy(true);
    try {
      const res = await runTelecomAction(payload);
      setTelecom(res.telecom);
      onStatusMessage?.(msgBuilder(res));
      return res;
    } catch (err: any) {
      onStatusMessage?.(`Telecom operation failed: ${err?.message || 'Error'}`);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const downloadTextFile = (filename: string, text: string) => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text);
    onStatusMessage?.(`Copied ${label} to clipboard`);
  };

  return (
    <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-400" />
            <span>Sovereign 5G SA Core · SM-DP+ eSIM · WireGuard VPN · Raft Mesh &amp; C-Band DWDM</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Complete telecom core control plane: UE subscriber provisioning, GSMA RSP v2 eSIM QR builder,
            split/full WireGuard tunnels, 5-node Raft/SWIM/Chord/CRDT cluster, and 8-channel C-Band optical lanes.
          </p>
        </div>

        {telecom && (
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
            <span className="text-emerald-300">AMF {telecom.core.amfConnectedUes} UEs</span>
            <span className="text-cyan-300">UPF {telecom.core.upfThroughputTbps} Tbps ({telecom.core.upfPlan})</span>
            <span className="text-slate-300">gNodeB TTI {telecom.core.gnbTtiCounter.toLocaleString()}</span>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void execAction({ action: 'raft-tick' }, (r) => {
                  const ldr = r.telecom.raftNodes.find((n) => n.role === 'leader');
                  return `Raft consensus advanced to Term ${ldr?.term ?? 1} (Leader: ${ldr?.id ?? 'raft-n1'})`;
                })
              }
              className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-amber-300 hover:border-amber-500/40 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Step Raft Term
            </button>
          </div>
        )}
      </div>

      {/* Row 1: Provision UE + eSIM SM-DP+ QR + WireGuard VPN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 7 cols: UE & eSIM SM-DP+ */}
        <div className="lg:col-span-7 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>5G SA Subscribers &amp; SM-DP+ eSIM Profiles</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              SM-DP+ {telecom?.core.smdpStatus ?? '...'} · APN empire.5g.sovereign
            </span>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              value={newMsisdn}
              onChange={(e) => setNewMsisdn(e.target.value)}
              placeholder="+1-ANGE-9042 or +63 917..."
              aria-label="Subscriber MSISDN"
              className="flex-1 min-w-[160px] bg-[#10151F] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
            />
            <select
              value={newPlan}
              onChange={(e) => setNewPlan(e.target.value as QosPlan)}
              aria-label="QoS plan"
              className="bg-[#10151F] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-cyan-300"
            >
              <option value="SOVEREIGN_10TB">SOVEREIGN_10TB</option>
              <option value="HIGH">HIGH (1.2 Tbps)</option>
              <option value="STANDARD">STANDARD (250 Gbps)</option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const res = await execAction(
                  { action: 'provision-ue', msisdn: newMsisdn, plan: newPlan },
                  (r) => `Provisioned UE + SM-DP+ eSIM for ${newMsisdn} (${newPlan})`
                );
                if (res) {
                  setSelectedEsimIdx(res.telecom.esimProfiles.length - 1);
                  setVpnSub(newMsisdn);
                }
              }}
              className="px-3 py-1.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Provision UE + eSIM</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
            {/* Profile selector table */}
            <div className="md:col-span-6 space-y-1 max-h-48 overflow-y-auto pr-1">
              {(telecom?.esimProfiles || []).map((prof, idx) => (
                <button
                  key={prof.iccid}
                  type="button"
                  onClick={() => setSelectedEsimIdx(idx)}
                  className={`w-full text-left px-2.5 py-2 rounded border font-mono text-[11px] transition-colors ${
                    selectedEsimIdx === idx
                      ? 'bg-[#10151F] border-cyan-500/50 text-cyan-200'
                      : 'bg-[#10151F]/50 border-[#1E2738] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold truncate">{prof.msisdn}</span>
                    <span className="text-emerald-300 text-[10px] shrink-0">{prof.plan}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    ICCID {prof.iccid}
                  </div>
                </button>
              ))}
            </div>

            {/* Selected eSIM QR & LPA details */}
            {activeEsim && (
              <div className="md:col-span-6 bg-[#10151F] border border-[#1E2738] rounded p-2.5 flex gap-3 items-start">
                <svg
                  viewBox={`0 0 ${activeEsim.qrMatrix.length} ${activeEsim.qrMatrix.length}`}
                  className="w-24 h-24 shrink-0 rounded bg-white p-1"
                  role="img"
                  aria-label={`eSIM QR for ${activeEsim.msisdn}`}
                >
                  {activeEsim.qrMatrix.map((row, r) =>
                    row.map((on, c) =>
                      on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#090C12" /> : null
                    )
                  )}
                </svg>
                <div className="min-w-0 flex-1 font-mono text-[10px] space-y-1 text-slate-300">
                  <div className="text-cyan-300 font-semibold truncate">{activeEsim.msisdn}</div>
                  <div className="truncate">IMSI: {activeEsim.imsi}</div>
                  <div className="truncate">AC: {activeEsim.activationCode}</div>
                  <div className="text-emerald-300 break-all">{activeEsim.lpaUri}</div>
                  <button
                    type="button"
                    onClick={() => copyText(activeEsim.lpaUri, 'LPA string')}
                    className="mt-1 px-2 py-0.5 rounded bg-[#090C12] border border-[#1E2738] text-slate-200 inline-flex items-center gap-1"
                  >
                    <Copy className="w-2.5 h-2.5" />
                    <span>Copy LPA</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: LightSpeed WireGuard VPN Config */}
        <div className="lg:col-span-5 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>LightSpeed WireGuard VPN Config</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">UDP :51821</span>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <select
              value={vpnSub}
              onChange={(e) => setVpnSub(e.target.value)}
              aria-label="VPN Subscriber"
              className="flex-1 min-w-[130px] bg-[#10151F] border border-[#1E2738] rounded px-2 py-1.5 font-mono text-slate-200"
            >
              {(telecom?.ues || []).map((u) => (
                <option key={u.imsi} value={u.msisdn}>
                  {u.msisdn}
                </option>
              ))}
            </select>
            <select
              value={vpnMode}
              onChange={(e) => setVpnMode(e.target.value as VpnTunnelMode)}
              aria-label="WireGuard Tunnel Mode"
              className="bg-[#10151F] border border-[#1E2738] rounded px-2 py-1.5 font-mono text-amber-300"
            >
              <option value="split">split tunnel</option>
              <option value="full">full (0.0.0.0/0)</option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void execAction(
                  { action: 'vpn-config', subscriber: vpnSub, mode: vpnMode },
                  () => `Generated WireGuard ${vpnMode} tunnel config for ${vpnSub}`
                )
              }
              className="px-3 py-1.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-200 font-medium whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Generate WG
            </button>
          </div>

          {activeVpn && (
            <div className="space-y-2">
              <pre className="bg-[#10151F] border border-[#1E2738] rounded p-2.5 font-mono text-[10.5px] text-emerald-300 overflow-x-auto max-h-40">
                {activeVpn.configText}
              </pre>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => copyText(activeVpn.configText, 'WireGuard config')}
                  className="px-2.5 py-1 rounded bg-[#10151F] border border-[#1E2738] text-[11px] text-slate-200 inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy INI</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile('aether-lightspeed.conf', activeVpn.configText)}
                  className="px-2.5 py-1 rounded bg-[#10151F] border border-[#1E2738] text-[11px] text-cyan-300 inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  <span>Download .conf</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Sovereign Route Trace + 8-Channel C-Band DWDM + Raft/CRDT/Chord Cluster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Sovereign Call Route Tracer & C-Band DWDM */}
        <div className="lg:col-span-6 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
              <Route className="w-3.5 h-3.5" />
              <span>Number Route Tracer &amp; C-Band DWDM (1530–1565 nm)</span>
            </span>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              value={traceNumber}
              onChange={(e) => setTraceNumber(e.target.value)}
              placeholder="+1-ANGE-8840 or +63 917..."
              aria-label="Trace phone number"
              className="flex-1 min-w-[160px] bg-[#10151F] border border-[#1E2738] rounded px-2.5 py-1.5 font-mono text-slate-200"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void execAction(
                  { action: 'trace-number', msisdn: traceNumber },
                  (r) =>
                    `Traced ${r.trace?.msisdn} via ${r.trace?.channel} (${r.trace?.estimatedRttMs} ms)`
                )
              }
              className="px-3 py-1.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 font-medium whitespace-nowrap shrink-0"
            >
              Trace Hops
            </button>
          </div>

          {telecom?.lastTrace && (
            <div className="bg-[#10151F] border border-[#1E2738] rounded p-2 font-mono text-[11px] space-y-1">
              <div className="flex justify-between text-emerald-300">
                <span>{telecom.lastTrace.channel}</span>
                <span className="tabular-nums">{telecom.lastTrace.estimatedRttMs} ms · {telecom.lastTrace.encryptedScheme}</span>
              </div>
              <div className="text-slate-300 truncate">
                {telecom.lastTrace.hops.join(' → ')}
              </div>
            </div>
          )}

          <div className="border-t border-[#1E2738] pt-2.5 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Waves className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <input
                type="text"
                value={photonicPayload}
                onChange={(e) => setPhotonicPayload(e.target.value)}
                aria-label="C-Band Optical Payload"
                className="flex-1 min-w-[150px] bg-[#10151F] border border-[#1E2738] rounded px-2.5 py-1 font-mono text-slate-200"
              />
              <input
                type="number"
                step={0.1}
                min={0}
                max={12}
                value={photonicAtten}
                onChange={(e) => setPhotonicAtten(Number(e.target.value))}
                aria-label="Attenuation dB"
                className="w-16 bg-[#10151F] border border-[#1E2738] rounded px-2 py-1 font-mono text-slate-200 tabular-nums"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void execAction(
                    {
                      action: 'photonic-tx',
                      payload: photonicPayload,
                      attenuationDb: photonicAtten,
                    },
                    (r) =>
                      `C-Band 8-λ TX: ${r.photonicTx?.effectiveGoodputChannels} eff ch · decode=${
                        r.photonicTx?.losslessMatch ? 'LOSSLESS' : 'ERR'
                      }`
                  )
                }
                className="px-2.5 py-1 rounded bg-purple-500/15 border border-purple-500/40 text-purple-200 font-medium whitespace-nowrap shrink-0"
              >
                TX 8-λ C-Band
              </button>
            </div>

            {telecom?.lastPhotonicTx && (
              <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                {telecom.lastPhotonicTx.lanes.map((lane) => (
                  <div
                    key={lane.nm}
                    className="bg-[#10151F] border border-[#1E2738] rounded px-1.5 py-1 truncate text-slate-300"
                  >
                    <span className="text-cyan-300">{lane.nm}nm</span> {lane.bits.slice(0, 8)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Raft Consensus + Chord DHT + CRDT State */}
        <div className="lg:col-span-6 bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5" />
              <span>5-Node Raft Consensus · Chord DHT · CRDT State</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              Calls CRDT: {telecom?.routedCallsCount ?? 0}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 font-mono text-[10.5px] tabular-nums">
            {(telecom?.raftNodes || []).map((node) => (
              <div
                key={node.id}
                className={`p-2 rounded border ${
                  node.role === 'leader'
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                    : 'bg-[#10151F] border-[#1E2738] text-slate-300'
                }`}
              >
                <div className="font-semibold truncate">{node.id}</div>
                <div className="uppercase text-[9px] text-cyan-300">{node.role}</div>
                <div className="text-[9px] text-slate-400">T{node.term} · L{node.logIndex}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10.5px]">
            <div className="bg-[#10151F] border border-[#1E2738] rounded p-2 space-y-1 max-h-28 overflow-y-auto">
              <div className="text-slate-400 font-sans font-medium">CRDT Converged Registers</div>
              {(telecom?.crdts || []).map((c) => (
                <div key={c.id} className="text-slate-300 truncate">
                  <span className="text-purple-300">{c.crdtType}</span> {c.id}=
                  <span className="text-emerald-300">{c.value}</span>
                </div>
              ))}
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded p-2 space-y-1 max-h-28 overflow-y-auto">
              <div className="text-slate-400 font-sans font-medium">Chord DHT Ring (k=3 Replicas)</div>
              {(telecom?.dhtKeys || []).slice(0, 4).map((d) => (
                <div key={d.key} className="text-slate-300 truncate">
                  <span className="text-cyan-300">{d.ringPosHex}</span> → {d.primaryNode} ({d.key})
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
