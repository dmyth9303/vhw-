/**
 * Sovereign 5G SA Core, eSIM SM-DP+, LightSpeed WireGuard VPN,
 * Distributed Consensus (Raft / SWIM / Chord / CRDT), and C-Band DWDM Engine.
 *
 * Harvested & hardened into strict TypeScript from the reference suites in
 * `public/assets/aistudio/index.html` and `public/assets/aistudio/aether-unified/src/modules/photonic.mjs`.
 * Works uniformly in Node.js AND browser runtimes (zero Node-only Buffer calls).
 */

export type QosPlan = 'STANDARD' | 'HIGH' | 'SOVEREIGN_10TB';
export type VpnTunnelMode = 'split' | 'full';

export interface FiveGCoreNfStatus {
  amfConnectedUes: number;
  smfSubnet: string;
  upfPlan: QosPlan;
  upfThroughputTbps: number;
  gnbBands: string[];
  gnbTtiCounter: number;
  imsStatus: 'REGISTERED' | 'STANDBY';
  smdpStatus: 'ACTIVE_RSP_V2';
}

export interface SubscriberUe {
  imsi: string;
  msisdn: string;
  imei: string;
  ueIp: string;
  plan: QosPlan;
  state: 'CONNECTED' | 'IDLE';
  guti: string;
  symId: string;
  dataUsedBytes: number;
}

export interface EsimProfile {
  iccid: string;
  imsi: string;
  msisdn: string;
  eid: string;
  activationCode: string;
  lpaUri: string;
  state: 'ENABLED' | 'DOWNLOADED';
  plan: QosPlan;
  apn: string;
  pdpType: 'IPv4v6';
  services: string[];
  qrMatrix: boolean[][];
}

export interface WireGuardSession {
  subscriber: string;
  mode: VpnTunnelMode;
  interfaceAddress: string;
  endpoint: string;
  allowedIps: string;
  configText: string;
  connectedAt: string;
}

export interface RaftClusterNode {
  id: string;
  role: 'leader' | 'follower' | 'candidate';
  term: number;
  logIndex: number;
}

export interface SwimGossipPeer {
  id: string;
  state: 'ALIVE' | 'SUSPECT';
  rttMs: number;
  incarnation: number;
}

export interface ChordDhtEntry {
  key: string;
  primaryNode: string;
  replicas: number;
  ringPosHex: string;
}

export interface CrdtClusterEntry {
  id: string;
  crdtType: 'G-Counter' | 'LWW-Register' | 'OR-Set';
  value: string;
  mergePolicy: string;
}

export interface SovereignNumberTraceResult {
  msisdn: string;
  channel: 'MESH_P2P_LEO' | 'PH_PSTN_SIP_TRUNK' | 'INTL_SIP_CARRIER';
  hops: string[];
  estimatedRttMs: number;
  encryptedScheme: string;
}

export const C_BAND_WAVELENGTHS_NM = [1530, 1535, 1540, 1545, 1550, 1555, 1560, 1565] as const;

export interface PhotonicWdmTransmission {
  inputBytes: number;
  attenuationDb: number;
  crosstalk: number;
  lossFactor: number;
  effectiveGoodputChannels: number;
  lanes: Array<{ nm: number; bits: string }>;
  decodedText: string;
  losslessMatch: boolean;
}

export interface SovereignTelecomState {
  core: FiveGCoreNfStatus;
  ues: SubscriberUe[];
  esimProfiles: EsimProfile[];
  vpnSessions: WireGuardSession[];
  raftNodes: RaftClusterNode[];
  gossipPeers: SwimGossipPeer[];
  dhtKeys: ChordDhtEntry[];
  crdts: CrdtClusterEntry[];
  lastTrace: SovereignNumberTraceResult | null;
  lastPhotonicTx: PhotonicWdmTransmission | null;
  routedCallsCount: number;
}

function fnv1a32(str: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function deterministicHex(seed: string, length: number): string {
  let out = '';
  let ctr = 0;
  while (out.length < length) {
    out += fnv1a32(`${seed}:${ctr}`).toString(16).padStart(8, '0');
    ctr++;
  }
  return out.slice(0, length);
}

function deterministicDigits(seed: string, length: number): string {
  let out = '';
  let ctr = 0;
  while (out.length < length) {
    out += String(fnv1a32(`${seed}:${ctr}`)).padStart(9, '0');
    ctr++;
  }
  return out.slice(0, length);
}

function deterministicBase64Key(seed: string): string {
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    const w = fnv1a32(`${seed}:wg:${i}`);
    bytes[i * 4] = (w >>> 24) & 0xff;
    bytes[i * 4 + 1] = (w >>> 16) & 0xff;
    bytes[i * 4 + 2] = (w >>> 8) & 0xff;
    bytes[i * 4 + 3] = w & 0xff;
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let res = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    res += alphabet[b0 >> 2];
    res += alphabet[((b0 & 3) << 4) | (b1 >> 4)];
    res += i + 1 < bytes.length ? alphabet[((b1 & 15) << 2) | (b2 >> 6)] : '=';
    res += i + 2 < bytes.length ? alphabet[b2 & 63] : '=';
  }
  return res;
}

export function buildQrBitMatrix(payload: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const hash = deterministicHex(payload, size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const nib = parseInt(hash[(r * size + c) % hash.length], 16);
      grid[r][c] = (nib & 1) === 1;
    }
  }
  const finderOrigins: Array<[number, number]> = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  for (const [br, bc] of finderOrigins) {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[br + r][bc + c] = isOuter || isInner;
      }
    }
  }
  return grid;
}

export function provisionEsimProfile(msisdn: string, imsi: string, plan: QosPlan = 'SOVEREIGN_10TB'): EsimProfile {
  const cleanMsisdn = msisdn.trim() || '+1-ANGE-0001';
  const iccidBody = `89630917${deterministicDigits(cleanMsisdn + ':iccid', 11)}`;
  const iccid = `${iccidBody}${String(fnv1a32(iccidBody) % 10)}`;
  const eid = `89049032${deterministicDigits(cleanMsisdn + ':eid', 24)}`;
  const ac = deterministicHex(`ac:${cleanMsisdn}:${imsi}`, 16).toUpperCase();
  const lpaUri = `LPA:1$rsp.angehviz.empire$${ac}`;
  return {
    iccid,
    imsi,
    msisdn: cleanMsisdn,
    eid,
    activationCode: ac,
    lpaUri,
    state: 'ENABLED',
    plan,
    apn: 'empire.5g.sovereign',
    pdpType: 'IPv4v6',
    services: [
      'voice',
      'sms',
      'data',
      'vonr',
      'volte',
      'ims',
      'wifi_calling',
      'screen_share',
      'api_access',
    ],
    qrMatrix: buildQrBitMatrix(lpaUri, 21),
  };
}

export function generateWireGuardSession(
  subscriber: string,
  mode: VpnTunnelMode = 'split',
  endpointHost = '10.0.100.1',
  slotIndex = 10
): WireGuardSession {
  const privKey = deterministicBase64Key(`priv:${subscriber}:${mode}`);
  const pubKey = deterministicBase64Key(`pub:${subscriber}:${mode}`);
  const psk = deterministicBase64Key(`psk:${subscriber}:${endpointHost}`);
  const octet = 10 + (Math.abs(slotIndex) % 230);
  const ifaceAddr = `10.0.100.${octet}/24`;
  const allowedIps =
    mode === 'full' ? '0.0.0.0/0, ::/0' : '10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16';
  const endpoint = `${endpointHost}:51821`;
  const configText = `[Interface]
PrivateKey = ${privKey}
Address = ${ifaceAddr}
DNS = 10.0.100.1

[Peer]
PublicKey = ${pubKey}
Endpoint = ${endpoint}
AllowedIPs = ${allowedIps}
PersistentKeepalive = 10
PresharedKey = ${psk}`;

  return {
    subscriber,
    mode,
    interfaceAddress: ifaceAddr,
    endpoint,
    allowedIps,
    configText,
    connectedAt: new Date().toISOString(),
  };
}

export function tracePhoneRoute(msisdnRaw: string): SovereignNumberTraceResult {
  const msisdn = msisdnRaw.trim() || '+1-ANGE-8840';
  if (/ANGE|EMP|888|999/i.test(msisdn)) {
    return {
      msisdn,
      channel: 'MESH_P2P_LEO',
      hops: [
        'UE-gNodeB(n78/n258)',
        'UPF-DirectLattice(10 Tbps)',
        'Chord-DHT-Resolver',
        'Sovereign-Mesh-P2P-Peer',
      ],
      estimatedRttMs: 0.14,
      encryptedScheme: 'Schnorr+DH2048+AES256-CTR',
    };
  }
  if (/^\+?63/.test(msisdn)) {
    return {
      msisdn,
      channel: 'PH_PSTN_SIP_TRUNK',
      hops: [
        'UE-gNodeB(n78)',
        'UPF-QoS-Gate',
        'IMS-PCSCF-5060',
        'PH-Carrier-SIP-Trunk',
      ],
      estimatedRttMs: 8.4,
      encryptedScheme: 'TLS1.3+SRTP-SDES',
    };
  }
  return {
    msisdn,
    channel: 'INTL_SIP_CARRIER',
    hops: [
      'UE-gNodeB(n78)',
      'UPF-DirectLattice',
      'IMS-BGCF-Edge',
      'DWDM-Cband-Subsea-1550nm',
      'Intl-SIP-Terminate',
    ],
    estimatedRttMs: 22.6,
    encryptedScheme: 'TLS1.3+SRTP',
  };
}

export function encodeCbandPhotonic(text: string): {
  bytes: number;
  lanes: Array<{ nm: number; bits: string }>;
} {
  const encoder = new TextEncoder();
  const raw = encoder.encode(String(text));
  const lanes = C_BAND_WAVELENGTHS_NM.map((nm, i) => {
    let bits = '';
    for (let k = 0; k < raw.length; k++) {
      bits += String((raw[k] >> (i % 8)) & 1);
    }
    return { nm, bits };
  });
  return { bytes: raw.length, lanes };
}

export function transmitAndDecodeCbandPhotonic(
  text: string,
  attenuationDb = 0.2,
  crosstalk = 0.01
): PhotonicWdmTransmission {
  const encoded = encodeCbandPhotonic(text);
  const clampedAtten = Math.max(0, Math.min(20, Number(attenuationDb) || 0));
  const clampedXtalk = Math.max(0, Math.min(0.49, Number(crosstalk) || 0));
  const lossFactor = Number((10 ** (-clampedAtten / 10)).toFixed(4));
  const effectiveGoodputChannels = Number(
    (encoded.lanes.length * lossFactor * (1 - clampedXtalk)).toFixed(4)
  );

  const bitLen = encoded.lanes[0]?.bits.length ?? 0;
  const reconstructed = new Uint8Array(bitLen);
  for (let idx = 0; idx < bitLen; idx++) {
    let b = 0;
    for (let lane = 0; lane < 8; lane++) {
      if (encoded.lanes[lane]?.bits[idx] === '1') {
        b |= 1 << lane;
      }
    }
    reconstructed[idx] = b;
  }
  const decodedText = new TextDecoder().decode(reconstructed);
  return {
    inputBytes: encoded.bytes,
    attenuationDb: clampedAtten,
    crosstalk: clampedXtalk,
    lossFactor,
    effectiveGoodputChannels,
    lanes: encoded.lanes,
    decodedText,
    losslessMatch: decodedText === String(text),
  };
}

export function createInitialSovereignTelecomState(): SovereignTelecomState {
  const imsi1 = '515020001000001';
  const msisdn1 = '+1-ANGE-8840';
  const imsi2 = '515020001000002';
  const msisdn2 = '+888-EMPIRE-007';

  const ues: SubscriberUe[] = [
    {
      imsi: imsi1,
      msisdn: msisdn1,
      imei: deterministicDigits(msisdn1 + ':imei', 15),
      ueIp: '10.45.0.1',
      plan: 'SOVEREIGN_10TB',
      state: 'CONNECTED',
      guti: deterministicHex(imsi1, 10),
      symId: `SYM-${deterministicHex(msisdn1, 8).toUpperCase()}`,
      dataUsedBytes: 12_884_901_888,
    },
    {
      imsi: imsi2,
      msisdn: msisdn2,
      imei: deterministicDigits(msisdn2 + ':imei', 15),
      ueIp: '10.45.0.2',
      plan: 'SOVEREIGN_10TB',
      state: 'CONNECTED',
      guti: deterministicHex(imsi2, 10),
      symId: `SYM-${deterministicHex(msisdn2, 8).toUpperCase()}`,
      dataUsedBytes: 4_294_967_296,
    },
  ];

  const esimProfiles: EsimProfile[] = [
    provisionEsimProfile(msisdn1, imsi1, 'SOVEREIGN_10TB'),
    provisionEsimProfile(msisdn2, imsi2, 'SOVEREIGN_10TB'),
  ];

  const initialVpn = generateWireGuardSession(msisdn1, 'split', '10.0.100.1', 10);

  return {
    core: {
      amfConnectedUes: ues.length,
      smfSubnet: '10.45.0.0/16',
      upfPlan: 'SOVEREIGN_10TB',
      upfThroughputTbps: 10.0,
      gnbBands: ['n78 (3.5GHz)', 'n258 (26GHz mmWave)'],
      gnbTtiCounter: 48200,
      imsStatus: 'REGISTERED',
      smdpStatus: 'ACTIVE_RSP_V2',
    },
    ues,
    esimProfiles,
    vpnSessions: [initialVpn],
    raftNodes: [
      { id: 'raft-n1', role: 'leader', term: 1, logIndex: 42 },
      { id: 'raft-n2', role: 'follower', term: 1, logIndex: 42 },
      { id: 'raft-n3', role: 'follower', term: 1, logIndex: 42 },
      { id: 'raft-n4', role: 'follower', term: 1, logIndex: 42 },
      { id: 'raft-n5', role: 'follower', term: 1, logIndex: 42 },
    ],
    gossipPeers: [
      { id: 'peer-origin-01', state: 'ALIVE', rttMs: 0.12, incarnation: 4 },
      { id: 'peer-edge-ph', state: 'ALIVE', rttMs: 1.85, incarnation: 4 },
      { id: 'peer-leo-sat', state: 'ALIVE', rttMs: 14.2, incarnation: 3 },
      { id: 'peer-cpo-west', state: 'ALIVE', rttMs: 0.41, incarnation: 4 },
    ],
    dhtKeys: [
      { key: msisdn1, primaryNode: 'raft-n1', replicas: 3, ringPosHex: '0x2A9F10C4' },
      { key: msisdn2, primaryNode: 'raft-n3', replicas: 3, ringPosHex: '0x8F44C1E2' },
      { key: 'empire.5g.sovereign', primaryNode: 'raft-n5', replicas: 3, ringPosHex: '0xE710B84D' },
    ],
    crdts: [
      { id: 'active-ues', crdtType: 'OR-Set', value: `{${msisdn1}, ${msisdn2}}`, mergePolicy: 'Add-Wins Set Union' },
      { id: 'routed-calls', crdtType: 'G-Counter', value: '14', mergePolicy: 'Elementwise max()' },
      { id: 'upf-qos-mode', crdtType: 'LWW-Register', value: 'SOVEREIGN_10TB', mergePolicy: 'Timestamp-Ordered LWW' },
    ],
    lastTrace: tracePhoneRoute(msisdn1),
    lastPhotonicTx: transmitAndDecodeCbandPhotonic('AETHER_5G_CORE_CBAND_SYNC', 0.2, 0.01),
    routedCallsCount: 14,
  };
}

export function applyProvisionUeAction(
  state: SovereignTelecomState,
  msisdnInput?: string,
  plan: QosPlan = 'SOVEREIGN_10TB'
): { state: SovereignTelecomState; newUe: SubscriberUe; newEsim: EsimProfile } {
  const idx = state.ues.length + 1;
  const cleanMsisdn =
    msisdnInput && msisdnInput.trim()
      ? msisdnInput.trim().slice(0, 32)
      : `+63 917 ${String(100 + idx).padStart(3, '0')} ${String(4000 + idx).padStart(4, '0')}`;
  const imsi = `515020001${String(100000 + idx).padStart(6, '0')}`;
  const newUe: SubscriberUe = {
    imsi,
    msisdn: cleanMsisdn,
    imei: deterministicDigits(cleanMsisdn + ':imei', 15),
    ueIp: `10.45.0.${Math.min(254, idx)}`,
    plan,
    state: 'CONNECTED',
    guti: deterministicHex(imsi, 10),
    symId: `SYM-${deterministicHex(cleanMsisdn, 8).toUpperCase()}`,
    dataUsedBytes: 0,
  };
  const newEsim = provisionEsimProfile(cleanMsisdn, imsi, plan);

  state.ues.push(newUe);
  state.esimProfiles.push(newEsim);
  state.core.amfConnectedUes = state.ues.length;
  state.core.gnbTtiCounter += 120;
  state.core.upfPlan = plan;
  state.core.upfThroughputTbps = plan === 'SOVEREIGN_10TB' ? 10.0 : plan === 'HIGH' ? 1.2 : 0.25;

  const leaderIdx = state.raftNodes.findIndex((n) => n.role === 'leader');
  if (leaderIdx >= 0) {
    state.raftNodes.forEach((n) => {
      n.logIndex += 1;
    });
  }
  state.dhtKeys.unshift({
    key: cleanMsisdn,
    primaryNode: state.raftNodes[idx % state.raftNodes.length].id,
    replicas: 3,
    ringPosHex: `0x${deterministicHex(cleanMsisdn, 8).toUpperCase()}`,
  });
  const setEntry = state.crdts.find((c) => c.id === 'active-ues');
  if (setEntry) {
    setEntry.value = `{${state.ues.map((u) => u.msisdn).join(', ')}}`;
  }
  const lwwEntry = state.crdts.find((c) => c.id === 'upf-qos-mode');
  if (lwwEntry) {
    lwwEntry.value = plan;
  }

  return { state, newUe, newEsim };
}

export function advanceRaftConsensusElection(state: SovereignTelecomState, targetLeaderId?: string): SovereignTelecomState {
  const currentLeaderIdx = state.raftNodes.findIndex((n) => n.role === 'leader');
  let nextIdx = targetLeaderId ? state.raftNodes.findIndex((n) => n.id === targetLeaderId) : -1;
  if (nextIdx < 0) {
    nextIdx = (currentLeaderIdx + 1) % state.raftNodes.length;
  }
  const newTerm = Math.max(...state.raftNodes.map((n) => n.term)) + 1;
  state.raftNodes.forEach((n, idx) => {
    n.role = idx === nextIdx ? 'leader' : 'follower';
    n.term = newTerm;
    n.logIndex += 2;
  });
  state.core.gnbTtiCounter += 500;
  state.gossipPeers.forEach((p, idx) => {
    p.incarnation += 1;
    p.rttMs = Number((0.1 + idx * 0.35).toFixed(2));
  });
  return state;
}
