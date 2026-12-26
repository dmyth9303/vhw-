// LIGHT-SPEED NET (LightNet) — local route table + cache + optical-class policy.
// Mirrors builtins vhw_lightnet_route / ls_learn / ls_recall / net_fetch.
// "Light speed" here = zero-roundtrip-first: cache hit returns in microseconds,
// miss routes via table, fetch is opt-in (offline by default).
const routes = new Map(); // prefix -> {via, latencyMs, loss}
const cache = new Map();  // url -> {body, at}
const memory = [];        // ls_learn corpus [{text}]

export function lightnetAddRoute(prefix, via, latencyMs = 1, loss = 0) {
  routes.set(prefix, { via, latencyMs, loss });
  return routes.size;
}
export function lightnetRoute(url) {
  for (const [prefix, r] of routes) if (url.startsWith(prefix)) return { url, ...r, cached: cache.has(url) };
  return { url, via: 'default-uplink', latencyMs: 25, loss: 0, cached: cache.has(url) };
}
export function lightnetCachePut(url, body) { cache.set(url, { body, at: Date.now() }); return cache.size; }
export function lightnetFetch(url) {
  // Offline-first: cache hit wins; otherwise deterministic simulated body.
  if (cache.has(url)) return { url, cached: true, body: cache.get(url).body };
  const r = lightnetRoute(url);
  return { url, cached: false, via: r.via, body: `[lightnet-sim via ${r.via}] ${url}` };
}
export function lsLearn(text) { memory.push(String(text)); return memory.length; }
export function lsRecall(q) {
  const ql = String(q).toLowerCase();
  return memory.filter((t) => t.toLowerCase().includes(ql)).slice(0, 3);
}
export function lightnetStatus() {
  return { routes: routes.size, cached: cache.size, memories: memory.length, offlineFirst: true };
}
export function lightnetSeed() {
  if (!routes.size) {
    lightnetAddRoute('aether://', 'photonic-mesh', 0.2, 0);
    lightnetAddRoute('https://', 'edge-cache', 8, 0);
  }
  return lightnetStatus();
}
