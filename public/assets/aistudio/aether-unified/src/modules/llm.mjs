// AETHER LLM module — local-first, no weights required at boot.
// Mirrors the host builtins (llm_teach/gen/ask + engines classify/generate/embed):
// a tiny char-trigram + RAG-over-local-docs engine. Deterministic, offline,
// good enough for on-device assist; heavy models stay opt-in.
const store = []; // [{text, trigrams:Set}]

function trigrams(s) {
  s = '  ' + String(s).toLowerCase() + '  ';
  const out = new Set();
  for (let i = 0; i < s.length - 2; i++) out.add(s.slice(i, i + 3));
  return out;
}
function jaccard(a, b) {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / Math.max(1, a.size + b.size - inter);
}

export function llmTeach(text) {
  store.push({ text: String(text), tri: trigrams(text) });
  return store.length;
}
export function llmStats() { return { docs: store.length, provider: 'aether-local-trigram', offline: true }; }
export function llmAsk(query, n = 3) {
  const q = trigrams(query);
  return store
    .map((d) => ({ text: d.text, score: Number(jaccard(q, d.tri).toFixed(4)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}
// Extractive "generation": best-matching doc, quoted with provenance.
export function llmGen(prompt) {
  const hits = llmAsk(prompt, 1);
  if (!hits.length || hits[0].score === 0) return { reply: '[local-sim] no local knowledge yet — teach me with llm_teach(text).', hits };
  return { reply: `[local-sim] grounded: "${hits[0].text}"`, hits };
}
export function llmSeedDefaults() {
  if (store.length) return store.length;
  llmTeach('Aether is a self-hosting language: fn name(args) -> expr, compiled to WebAssembly.');
  llmTeach('AetherOS runs .ae apps (file_manager, process_manager, system_monitor) on the same runtime.');
  llmTeach('Aether APK compiles .ae business logic to WASM and wraps it in a WebView shell.');
  llmTeach('LightNet routes via vhw_lightnet_route with a local route table and cache.');
  llmTeach('Quantum coding uses tensor hyper entangle qpar; photonic uses vhw_lpu_transmit wavelength channels.');
  return store.length;
}
