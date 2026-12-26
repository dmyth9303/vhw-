import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceRaftConsensusElection,
  applyProvisionUeAction,
  C_BAND_WAVELENGTHS_NM,
  createInitialSovereignTelecomState,
  generateWireGuardSession,
  provisionEsimProfile,
  tracePhoneRoute,
  transmitAndDecodeCbandPhotonic,
} from './sovereignTelecomEngine.ts';

test('SM-DP+ eSIM profile provisions valid GSMA ICCID, LPA URI, and 21x21 finder-anchored QR matrix', () => {
  const esim = provisionEsimProfile('+63 917 555 0199', '515020001000099', 'SOVEREIGN_10TB');
  assert.ok(esim.iccid.startsWith('89630917'));
  assert.equal(esim.iccid.length, 20);
  assert.ok(esim.lpaUri.startsWith('LPA:1$rsp.angehviz.empire$'));
  assert.equal(esim.qrMatrix.length, 21);
  assert.equal(esim.qrMatrix[0].length, 21);
  // Top-left finder corners must be solid
  assert.equal(esim.qrMatrix[0][0], true);
  assert.equal(esim.qrMatrix[3][3], true);
});

test('LightSpeed WireGuard generator emits split and full tunnel INI configs with keys', () => {
  const split = generateWireGuardSession('+1-ANGE-8840', 'split');
  assert.match(split.configText, /\[Interface\]/);
  assert.match(split.configText, /PrivateKey = [A-Za-z0-9+/=]{40,}/);
  assert.match(split.configText, /AllowedIPs = 10\.0\.0\.0\/8/);

  const full = generateWireGuardSession('+1-ANGE-8840', 'full');
  assert.match(full.configText, /AllowedIPs = 0\.0\.0\.0\/0/);
});

test('5G SA Core provisioning + Raft election + Sovereign number routing update cluster state consistently', () => {
  const state = createInitialSovereignTelecomState();
  const initialUes = state.ues.length;

  const prov = applyProvisionUeAction(state, '+1-ANGE-9001', 'HIGH');
  assert.equal(state.ues.length, initialUes + 1);
  assert.equal(prov.newUe.msisdn, '+1-ANGE-9001');
  assert.equal(prov.newEsim.plan, 'HIGH');
  assert.equal(state.core.amfConnectedUes, initialUes + 1);

  const traceMesh = tracePhoneRoute('+1-ANGE-9001');
  assert.equal(traceMesh.channel, 'MESH_P2P_LEO');
  const tracePh = tracePhoneRoute('+63 917 123 4567');
  assert.equal(tracePh.channel, 'PH_PSTN_SIP_TRUNK');

  const oldTerm = Math.max(...state.raftNodes.map((n) => n.term));
  advanceRaftConsensusElection(state, 'raft-n4');
  const leaders = state.raftNodes.filter((n) => n.role === 'leader');
  assert.equal(leaders.length, 1);
  assert.equal(leaders[0].id, 'raft-n4');
  assert.equal(leaders[0].term, oldTerm + 1);
});

test('8-channel C-Band DWDM photonic transceiver encodes and decodes UTF-8 payloads losslessly', () => {
  assert.equal(C_BAND_WAVELENGTHS_NM.length, 8);
  const payload = 'AETHER-VHW::1550nm-SOVEREIGN-MESH';
  const tx = transmitAndDecodeCbandPhotonic(payload, 0.25, 0.01);
  assert.equal(tx.lanes.length, 8);
  assert.equal(tx.losslessMatch, true);
  assert.equal(tx.decodedText, payload);
  assert.ok(tx.effectiveGoodputChannels > 7 && tx.effectiveGoodputChannels <= 8);
});
