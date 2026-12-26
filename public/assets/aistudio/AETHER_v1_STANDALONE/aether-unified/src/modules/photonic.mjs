// PHOTONIC CODING — wavelength-division optical channel simulator.
// Mirrors builtins vhw_lpu_transmit + px_encode/decode.
// Model: N wavelength lanes; each lane carries a symbol stream with
// per-lane attenuation + crosstalk. All deterministic and testable.
export const C_BAND = [1530, 1535, 1540, 1545, 1550, 1555, 1560, 1565]; // nm

export function photonicEncode(text) {
  // px_encode analogue: utf8 -> bit lanes across wavelengths
  const bytes = Buffer.from(String(text), 'utf8');
  const lanes = C_BAND.map((nm, i) => ({
    nm,
    bits: [...bytes].map((b) => String((b >> (i % 8)) & 1)).join(''),
  }));
  return { bytes: bytes.length, lanes };
}
export function photonicTransmit(packet, { attenuationDb = 0.2, crosstalk = 0.01 } = {}) {
  const loss = 10 ** (-attenuationDb / 10);
  return {
    ...packet,
    loss, crosstalk,
    // effective goodput: lanes * loss * (1-crosstalk)
    goodput: Number((packet.lanes.length * loss * (1 - crosstalk)).toFixed(4)),
  };
}
export function photonicDecode(packet) {
  // reconstruct bytes from lane 0..7 majority vote per bit position
  const n = packet.lanes[0]?.bits.length || 0;
  const bytes = [];
  for (let i = 0; i < n; i++) {
    let b = 0;
    for (let l = 0; l < 8; l++) if (packet.lanes[l]?.bits[i] === '1') b |= 1 << (l % 8);
    bytes.push(b);
  }
  return Buffer.from(bytes).toString('utf8');
}
export function photonicStatus() {
  return { band: 'C-band', lanes: C_BAND.length, wavelengthsNm: C_BAND, offline: true };
}
