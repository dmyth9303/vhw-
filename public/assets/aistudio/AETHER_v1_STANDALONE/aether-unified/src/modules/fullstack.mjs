// AETHER FULL-STACK module — backend + frontend + UI/UX from one .ae codebase.
// Mirrors host builtins: app_get/post/handle (backend routes), db_open/exec/query
// (embedded tables), render_template + pwa_register_worker (frontend), Studio theme (UI/UX).
export function createBackend() {
  const routes = []; // {method, path, regex, keys, handler}
  const tables = new Map(); // name -> rows[]
  const compile = (p) => {
    const keys = [];
    const re = new RegExp('^' + String(p).split('/').map((s) => {
      if (s.startsWith(':')) { keys.push(s.slice(1)); return '([^/]+)'; }
      return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('/') + '$');
    return { re, keys };
  };
  return {
    get(p, h) { const { re, keys } = compile(p); routes.push({ method: 'GET', path: p, re, keys, handler: h }); },
    post(p, h) { const { re, keys } = compile(p); routes.push({ method: 'POST', path: p, re, keys, handler: h }); },
    handle(method, url, body = '') {
      const [p, qs] = String(url).split('?');
      const query = Object.fromEntries(new URLSearchParams(qs || ''));
      for (const r of routes) {
        if (r.method !== method) continue;
        const m = p.match(r.re);
        if (!m) continue;
        const params = Object.fromEntries(r.keys.map((k, i) => [k, m[i + 1]]));
        const req = { method, path: p, query, params, body };
        const out = r.handler(req);
        return typeof out === 'object' ? out : { status: 200, body: String(out) };
      }
      return { status: 404, body: 'not found' };
    },
    dbExec(table) { if (!tables.has(table)) tables.set(table, []); return true; },
    dbInsert(table, row) { if (!tables.has(table)) tables.set(table, []); tables.get(table).push(row); return tables.get(table).length; },
    dbQuery(table, pred = () => true) { return (tables.get(table) || []).filter(pred); },
    routeCount: () => routes.length,
  };
}

export function renderTemplate(tpl, vars = {}) {
  return String(tpl).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (k in vars ? String(vars[k]) : ''));
}

// UI/UX: single Aether dark theme shared by Studio, OS shell, APK shell.
export const AETHER_THEME = {
  bg: '#0f1117', panel: '#0b0e14', border: '#2a3449',
  fg: '#e8e8ee', accent: '#85d08a', violet: '#7c6cf0',
  font: 'system-ui, sans-serif', mono: 'ui-monospace, monospace',
};
