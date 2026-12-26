// AETHER UNIFIED regression — every domain, one verify run.
// Run: node aether-unified/tests/unified.test.mjs  (or `unified test`)
import { unifiedStatus } from '../src/unified-runtime.mjs';
import { createBackend, renderTemplate } from '../src/modules/fullstack.mjs';
import { llmSeedDefaults, llmTeach, llmAsk, llmGen } from '../src/modules/llm.mjs';
import { lightnetSeed, lightnetRoute, lightnetFetch, lightnetCachePut, lightnetStatus } from '../src/modules/lightnet.mjs';
import { qNew, qH, qCnot, qBell, qMeasure, qStateLabel } from '../src/modules/quantum.mjs';
import { photonicEncode, photonicTransmit, photonicDecode, photonicStatus } from '../src/modules/photonic.mjs';
import { aetherSelfTest, aetherEval } from '../src/aether-core.mjs';

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ok:', name); }
  else { fail++; console.log('  FAIL:', name, extra === undefined ? '' : JSON.stringify(extra)); }
}

console.log('AETHER UNIFIED SELF-TEST');

// ── full-stack ──
{
  const app = createBackend();
  app.get('/ping', () => 'pong');
  app.get('/u/:id', (req) => ({ status: 200, body: JSON.stringify({ id: req.params.id }) }));
  t('route ping', app.handle('GET', '/ping', '').body === 'pong');
  t('route param', app.handle('GET', '/u/7', '').body === '{"id":"7"}');
  t('route 404', app.handle('GET', '/nope', '').status === 404);
  app.dbExec('users'); app.dbInsert('users', { id: 1, name: 'ada' });
  t('db insert+query', app.dbQuery('users').length === 1);
  t('template', renderTemplate('Hi {{n}}!', { n: 'Aether' }) === 'Hi Aether!');
}

// ── LLM ──
{
  llmSeedDefaults();
  t('llm teach', llmTeach('Test memory entry for Aether.') > 0);
  const hits = llmAsk('How do I ship an APK from Aether?');
  t('llm ask grounded', hits.length > 0 && hits[0].score > 0);
  const g = llmGen('How does AetherOS run apps?');
  t('llm gen grounded', g.reply.includes('[local-sim]'));
}

// ── lightnet ──
{
  lightnetSeed();
  lightnetCachePut('aether://kernel', 'wasm:kernel-bytes');
  t('lightnet cache hit', lightnetFetch('aether://kernel').cached === true);
  t('lightnet route photonic', lightnetRoute('aether://kernel').via === 'photonic-mesh');
  t('lightnet status', lightnetStatus().offlineFirst === true);
}

// ── quantum (deterministic) ──
{
  const q = qBell();
  t('quantum bell dominant', qStateLabel(q) === '|00>' || qStateLabel(q) === '|11>');
  const m = qMeasure(q, 0, () => 0.3); // rand=0.3 < p1=0.5 => outcome=1
  t('quantum measure deterministic', m === 1);
  const g = qNew(1); qH(g, 0);
  t('quantum hadamard', qStateLabel(g) === '|0>');
}

// ── photonic ──
{
  const pkt = photonicTransmit(photonicEncode('hello aether'));
  t('photonic roundtrip', photonicDecode(pkt) === 'hello aether');
  t('photonic lanes', pkt.lanes.length === photonicStatus().lanes);
  t('photonic goodput', pkt.goodput > 0);
}

// ── unified status ──
{
  const s = unifiedStatus();
  t('unified domains', ['lang', 'os', 'llm', 'lightnet', 'photonic', 'quantum', 'fullstack'].every((k) => k in s));
}

// ── lang (proven runtime still green) ──
{
  const r = aetherSelfTest();
  t('aether.cjs self-test exits 0', r.status === 0, { status: r.status });
}

// ── v1.1 modern stdlib builtins ──
{
  const cases = [
    ['clamp(15,0,10)', '10'],
    ['padStart("7",3,"0")', '007'],
    ['titleCase("hi aether")', 'Hi Aether'],
    ['unique([1,2,2,3,1])', '1,2,3'],
    ['b64decode(b64encode("aether"))', 'aether'],
    ['regexTest("Aether 1.1","[0-9]")', 'true'],
    ['convolve([1,2,3,4],[1,1])', '3,5,7'],
    ['conv2d([[1,2,3],[4,5,6]],[[1,0],[0,1]])', '6,8'],
  ];
  for (const [code, want] of cases) {
    const r = aetherEval(code);
    t('builtin ' + code, r.status === 0 && r.stdout === want, { got: r.stdout, want, stderr: r.stderr });
  }
}

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail ? 1 : 0);