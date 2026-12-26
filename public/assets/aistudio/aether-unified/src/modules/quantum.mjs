// QUANTUM CODING — deterministic state-vector simulator (no hardware needed).
// Mirrors builtins tensor hyper entangle qpar + q_new/h/cnot/measure.
// Deterministic PRNG (mulberry32) so tests are reproducible.
export function mulberry32(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function qNew(nQubits) {
  const dim = 1 << nQubits;
  const state = new Array(dim).fill(0);
  state[0] = 1;
  return { n: nQubits, state };
}
export function qH(q, target) {
  const { n, state } = q; const dim = 1 << n; const out = new Array(dim).fill(0);
  const s = 1 / Math.sqrt(2);
  for (let i = 0; i < dim; i++) {
    const bit = (i >> target) & 1;
    const j = i ^ (1 << target);
    if (bit === 0) { out[i] += state[i] * s; out[j] += state[i] * s; }
    else { out[i] += state[i] * -s; out[j] += state[i] * s; }
  }
  // fix double-count: recompute properly
  const res = new Array(dim).fill(0);
  for (let i = 0; i < dim; i++) {
    if (((i >> target) & 1) === 0) {
      const j = i | (1 << target);
      res[i] = (state[i] + state[j]) * s;
      res[j] = (state[i] - state[j]) * s;
    }
  }
  q.state = res; return q;
}
export function qCnot(q, control, target) {
  const { n, state } = q; const dim = 1 << n; const out = new Array(dim).fill(0);
  for (let i = 0; i < dim; i++) {
    let j = i;
    if ((i >> control) & 1) j = i ^ (1 << target);
    out[j] = state[i];
  }
  q.state = out; return q;
}
export function qBell() { const q = qNew(2); qH(q, 0); qCnot(q, 0, 1); return q; }
export function qMeasure(q, qubit, rand = Math.random) {
  let p1 = 0;
  for (let i = 0; i < q.state.length; i++) if ((i >> qubit) & 1) p1 += q.state[i] ** 2;
  const outcome = rand() < p1 ? 1 : 0;
  // collapse
  let norm = 0;
  for (let i = 0; i < q.state.length; i++) {
    if (((i >> qubit) & 1) !== outcome) q.state[i] = 0;
    norm += q.state[i] ** 2;
  }
  norm = Math.sqrt(norm) || 1;
  q.state = q.state.map((a) => a / norm);
  return outcome;
}
export function qStateLabel(q) {
  // dominant basis state label, e.g. |00>
  let bi = 0;
  for (let i = 1; i < q.state.length; i++) if (Math.abs(q.state[i]) > Math.abs(q.state[bi])) bi = i;
  return '|' + bi.toString(2).padStart(q.n, '0') + '>';
}
