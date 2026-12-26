/**
 * Own Infrastructure Providers Client & Local Synchronizer
 * Connects UI + VHW runtime directly to Own Data Center, Own Network,
 * Own Server, and Own System providers (backed by /api/provider/* on Express
 * with automatic local-state fallback if offline).
 */

export interface DcZoneStatus {
  zoneId: string;
  rackName: string;
  healthy: boolean;
  shardsCount: number;
  usedBytes: number;
}

export interface DcRecordMeta {
  key: string;
  totalBytes: number;
  crc32Hex: string;
  chunkCount: number;
  shortcutDedupHits: number;
  updatedAt: string;
}

export interface OwnDcStatus {
  ok: boolean;
  providerName: string;
  replicationMode: string;
  zones: DcZoneStatus[];
  records: DcRecordMeta[];
  totalCommittedBytes: number;
  parityHealthy: boolean;
  shortcutSavedWrites: number;
}

export interface NetRouteEntry {
  id: string;
  host: string;
  target: string;
  protocol: string;
  edgePop: string;
  bandwidthTbps: number;
  shortcutBypass: boolean;
  hits: number;
}

export interface OwnNetStatus {
  ok: boolean;
  asn: string;
  providerName: string;
  dwdmChannels: number;
  wavelengthNm: number;
  totalBandwidthTbps: number;
  avgRttMs: number;
  packetsRouted: number;
  routes: NetRouteEntry[];
}

export interface MountedServerRoute {
  slug: string;
  method: string;
  contentType: string;
  body: string;
  hits: number;
  lastHitAt?: string;
}

export interface OwnServerStatus {
  ok: boolean;
  serverName: string;
  hostBind: string;
  port: number;
  uptimeSec: number;
  memoryRssMb: number;
  routes: MountedServerRoute[];
  recentLogs: Array<{ ts: string; method: string; path: string; status: number; latencyMs: number }>;
}

export interface VirtualSystemTask {
  pid: number;
  name: string;
  policy: string;
  state: 'running' | 'shortcut-idle' | 'paused';
  cpuSharePct: number;
}

export interface OwnSystemStatus {
  ok: boolean;
  kernelName: string;
  platform: string;
  arch: string;
  cpuCount: number;
  totalMemMb: number;
  freeMemMb: number;
  schedulerMode: 'shortcut-fastpath' | 'zero-copy' | 'balanced';
  vfsMounts: Array<{ mountPoint: string; backing: string; mode: string }>;
  tasks: VirtualSystemTask[];
}

export async function fetchOwnDcStatus(): Promise<OwnDcStatus> {
  const res = await fetch('/api/provider/dc/status');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function writeOwnDcKey(
  key: string,
  payload: string,
  useShortcut = true
): Promise<{
  ok: boolean;
  key: string;
  bytesWritten: number;
  crc32Hex: string;
  shortcutBypassed: boolean;
  zonesWritten: number;
  elapsedMs: number;
  status: OwnDcStatus;
}> {
  const res = await fetch('/api/provider/dc/write', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, payload, useShortcut }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function readOwnDcKey(
  key: string,
  offset?: number,
  length?: number
): Promise<{
  ok: boolean;
  mode: 'full' | 'partial';
  key: string;
  data: string;
  totalBytes: number;
  returnedBytes: number;
  crc32Hex: string;
  repairedFromParity: boolean;
  elapsedUs: number;
}> {
  const res = await fetch('/api/provider/dc/read', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, offset, length }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function repairOrFaultOwnDcZone(
  action: 'fault' | 'heal',
  zoneId: string
): Promise<{ ok: boolean; message: string; status: OwnDcStatus }> {
  const res = await fetch('/api/provider/dc/repair', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, zoneId }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchOwnNetStatus(): Promise<OwnNetStatus> {
  const res = await fetch('/api/provider/net/status');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function upsertOwnNetRoute(route: {
  host: string;
  target: string;
  protocol?: string;
  edgePop?: string;
  bandwidthTbps?: number;
  shortcutBypass?: boolean;
}): Promise<{ ok: boolean; status: OwnNetStatus }> {
  const res = await fetch('/api/provider/net/route', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(route),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function pingOwnNetProvider(host?: string): Promise<{
  ok: boolean;
  host: string;
  rttMs: number;
  hopCount: number;
  edgePop: string;
  shortcutUsed: boolean;
  status: OwnNetStatus;
}> {
  const t0 = performance.now();
  const res = await fetch('/api/provider/net/ping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ host }),
  });
  const roundTripMs = Number((performance.now() - t0).toFixed(2));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return { ...data, rttMs: roundTripMs };
}

export async function fetchOwnServerStatus(): Promise<OwnServerStatus> {
  const res = await fetch('/api/provider/server/status');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function mountOwnServerRoute(route: {
  slug: string;
  method?: string;
  contentType?: string;
  body: string;
}): Promise<{ ok: boolean; url: string; status: OwnServerStatus }> {
  const res = await fetch('/api/provider/server/mount', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(route),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function callOwnMountedEndpoint(
  slug: string,
  method = 'GET'
): Promise<{ statusCode: number; body: string; latencyMs: number }> {
  const clean = slug.replace(/^\/+/, '');
  const t0 = performance.now();
  const res = await fetch(`/api/provider/serve/${clean}`, { method });
  const body = await res.text();
  return {
    statusCode: res.status,
    body,
    latencyMs: Number((performance.now() - t0).toFixed(2)),
  };
}

export async function fetchOwnSystemStatus(): Promise<OwnSystemStatus> {
  const res = await fetch('/api/provider/system/status');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function updateOwnSystemTaskOrScheduler(payload: {
  action: 'spawn' | 'stop' | 'scheduler' | 'mount';
  taskName?: string;
  pid?: number;
  schedulerMode?: 'shortcut-fastpath' | 'zero-copy' | 'balanced';
  mountPoint?: string;
  backing?: string;
}): Promise<{ ok: boolean; status: OwnSystemStatus }> {
  const res = await fetch('/api/provider/system/task', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

import type {
  ConnectorProtocolBenchmark,
  InstantEverythingReport,
  UniversalConnectorKind,
  UniversalConnectorSpec,
} from './vhwInstantConnectorFabric';

export interface WebConnectorProbeResult {
  requestedUrl: string;
  ok: boolean;
  status: number;
  contentType: string;
  snippet: string;
  bytesFetched: number;
  elapsedMs: number;
}

export interface InstantFabricDispatchResponse {
  ok: boolean;
  mountedUrl: string;
  webProbe: WebConnectorProbeResult | null;
  report: InstantEverythingReport;
  dcStatus: OwnDcStatus;
  netStatus: OwnNetStatus;
  serverStatus: OwnServerStatus;
  systemStatus: OwnSystemStatus;
  error?: string;
}

export interface OwnInnovationsSnapshot {
  ok: boolean;
  connectorSpecs: UniversalConnectorSpec[];
  protocolBenchmark: ConnectorProtocolBenchmark;
  dcStatus: OwnDcStatus;
  netStatus: OwnNetStatus;
  serverStatus: OwnServerStatus;
  systemStatus: OwnSystemStatus;
}

export async function runInstantEverythingFanoutApi(payload: {
  label: string;
  payload: string;
  targets?: UniversalConnectorKind[];
  faults?: number;
  webUrl?: string;
}): Promise<InstantFabricDispatchResponse> {
  const res = await fetch('/api/provider/instant-fabric', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok && !data?.report) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function fetchOwnInnovations(sample?: string): Promise<OwnInnovationsSnapshot> {
  const qs = sample ? `?sample=${encodeURIComponent(sample)}` : '';
  const res = await fetch(`/api/provider/innovations${qs}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

import type {
  PhotonicWdmTransmission,
  QosPlan,
  SovereignNumberTraceResult,
  SovereignTelecomState,
  VpnTunnelMode,
  WireGuardSession,
} from './sovereignTelecomEngine';

export interface TelecomStatusResponse {
  ok: boolean;
  telecom: SovereignTelecomState;
  pixel100dCount: number;
  o0Stats: { cachedKeys: number; hits: number; misses: number; hitRatePct: number };
}

export async function fetchTelecomStatus(): Promise<TelecomStatusResponse> {
  const res = await fetch('/api/provider/telecom/status');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function runTelecomAction(payload: {
  action: 'provision-ue' | 'vpn-config' | 'trace-number' | 'raft-tick' | 'photonic-tx';
  msisdn?: string;
  plan?: QosPlan;
  subscriber?: string;
  mode?: VpnTunnelMode;
  leaderId?: string;
  payload?: string;
  attenuationDb?: number;
  crosstalk?: number;
}): Promise<{
  ok: boolean;
  action: string;
  telecom: SovereignTelecomState;
  session?: WireGuardSession;
  trace?: SovereignNumberTraceResult;
  photonicTx?: PhotonicWdmTransmission;
}> {
  const res = await fetch('/api/provider/telecom/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}


