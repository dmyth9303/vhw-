#!/usr/bin/env node
// aether-unified — one CLI for language, OS, APK, LLM, full-stack, LightNet, quantum, photonic.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aetherEval, aetherRun, aetherCompile, aetherSelfTest } from '../src/aether-core.mjs';
import { unifiedStatus } from '../src/unified-runtime.mjs';
import { osStatus, osScaffoldApp, osBuildShell } from '../src/modules/os.mjs';
import { apkBuild, apkManifest } from '../src/modules/apk.mjs';
import { llmTeach, llmAsk, llmGen, llmStats, llmSeedDefaults } from '../src/modules/llm.mjs';
import { createBackend, renderTemplate } from '../src/modules/fullstack.mjs';
import { lightnetSeed, lightnetRoute, lightnetFetch, lightnetCachePut, lsLearn, lsRecall, lightnetStatus } from '../src/modules/lightnet.mjs';
import { qBell, qNew, qH, qCnot, qMeasure, qStateLabel, mulberry32 } from '../src/modules/quantum.mjs';
import { photonicEncode, photonicTransmit, photonicDecode, photonicStatus } from '../src/modules/photonic.mjs';

const args = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const cmd = args[0] || 'help';

const help = `Æ AETHER UNIFIED v1.2.0 — one language, every target (offline, zero-deps)

  LANG       unified run <file.ae> | eval "<code>" | compile <file.ae> [-o out.wasm] | test
  OS         unified os-status | os-scaffold <app_name> | os-shell
  APK        unified apk-manifest | apk-build <file.ae> [--out dir] [--app Name] [--pkg ae.aether.app]
  LLM        unified llm-teach "<text>" | llm-ask "<query>" | llm-demo
  FULLSTACK  unified fullstack-demo
  LIGHTNET   unified lightnet-demo | lightnet-route <url> | lightnet-fetch <url>
  QUANTUM    unified quantum-demo
  PHOTONIC   unified photonic-demo "<text>"
  OS BUILD   unified os-build | os-shell
   MODERN     unified modern-demo   (all domains composed in one run)
   V2 STDLIB  unified v2-selftest | v2-demo   (40 primitives: inspect/forge/LLM/VHW/3D)
   META       unified status | self-test | help
 `;

function kv(args) {
  const o = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out') o.out = args[++i];
    else if (args[i] === '--app') o.app = args[++i];
    else if (args[i] === '--pkg') o.pkg = args[++i];
  }
  return o;
}

switch (cmd) {
  case 'run': {
    const r = aetherRun(args[1]); process.stdout.write(r.stdout + (r.stdout ? '\n' : ''));
    process.stderr.write(r.stderr + (r.stderr ? '\n' : '')); process.exit(r.status ?? 1); break;
  }
  case 'eval': {
    const r = aetherEval(args.slice(1).join(' ')); process.stdout.write(r.stdout + (r.stdout ? '\n' : ''));
    process.stderr.write(r.stderr + (r.stderr ? '\n' : '')); process.exit(r.status ?? 1); break;
  }
  case 'compile': {
    const file = args[1]; const oi = args.indexOf('-o');
    const r = aetherCompile(file, oi >= 0 ? args[oi + 1] : undefined);
    process.stdout.write(r.stdout + '\n'); process.stderr.write(r.stderr + (r.stderr ? '\n' : ''));
    process.exit(r.status ?? 1); break;
  }
  case 'test': {
    const { spawnSync } = await import('node:child_process');
    const t = spawnSync(process.execPath, ['./tests/unified.test.mjs'], { encoding: 'utf8' });
    process.stdout.write(t.stdout || ''); process.stderr.write(t.stderr || ''); process.exit(t.status ?? 1); break;
  }
  case 'self-test': {
    const r = aetherSelfTest(); process.stdout.write(r.stdout + '\n'); process.exit(r.status ?? 1); break;
  }
  case 'v2-selftest': {
    const r = aetherRun(path.join(here, '../tests/v2-selftest.ae'));
    process.stdout.write(r.stdout + '\n'); process.exit(r.status ?? 1); break;
  }
  case 'v2-demo': {
    const r = aetherRun(path.join(here, '../tests/v2-selftest.ae'));
    console.log(JSON.stringify({ version: '1.2.0', stdlib: 'aether-unified-v2.ae', selftest_ok: r.status === 0,
      domains: ['std::inspect','std::forge','std::llm','std::agent','VHW tensor','VHW quantum','3D volume','quality/SSIM'] }, null, 2));
    process.exit(r.status ?? 1); break;
  }
  case 'v2-selftest': {
    const r = aetherRun(path.join(__dirname, '../tests/v2-selftest.ae'));
    process.stdout.write(r.stdout + '\n'); process.exit(r.status ?? 1); break;
  }
  case 'v2-demo': {
    const r = aetherRun(path.join(__dirname, '../tests/v2-selftest.ae'));
    console.log(JSON.stringify({ version: '1.2.0', stdlib: 'aether-unified-v2.ae', selftest_ok: r.status === 0,
      domains: ['std::inspect','std::forge','std::llm','std::agent','VHW tensor','VHW quantum','3D volume','quality/SSIM'] }, null, 2));
    process.exit(r.status ?? 1); break;
  }
  case 'status': console.log(JSON.stringify(unifiedStatus(), null, 2)); break;
  case 'os-status': console.log(JSON.stringify(osStatus(), null, 2)); break;
  case 'os-build': { const r = await osBuildShell(); console.log(JSON.stringify(r)); process.exit(r.ok ? 0 : 1); break; }
  case 'os-scaffold': { const p = osScaffoldApp(args[1] || 'my_app'); console.log('WROTE ' + p); break; }
  case 'os-shell': await (async () => { const r = await osBuildShell(); if (!r.ok) { console.error(r.error); process.exit(1); } console.log('OS built: ' + r.out + ' — open os/AetherOS.html in a browser.'); })(); break;
  case 'apk-manifest': console.log(apkManifest({ appName: args[1] || 'AetherApp' })); break;
  case 'apk-build': {
    const o = kv(args.slice(2));
    const r = apkBuild({ sourceAe: args[1], outDir: o.out, appName: o.app || 'AetherApp', packageId: o.pkg || 'ae.aether.app' });
    console.log(JSON.stringify(r, null, 2)); process.exit(r.ok ? 0 : 1); break;
  }
  case 'llm-teach': llmSeedDefaults(); console.log(JSON.stringify({ docs: llmTeach(args.slice(1).join(' ')) })); break;
  case 'llm-ask': llmSeedDefaults(); console.log(JSON.stringify(llmAsk(args.slice(1).join(' ') || 'What is Aether?'), null, 2)); break;
  case 'llm-demo': llmSeedDefaults(); console.log(JSON.stringify(llmGen('How do I ship an APK from Aether?'), null, 2)); break;
  case 'fullstack-demo': {
    const app = createBackend();
    app.get('/ping', () => ({ status: 200, body: 'pong' }));
    app.get('/u/:id', (req) => ({ status: 200, body: JSON.stringify({ id: req.params.id }) }));
    app.dbExec('users'); app.dbInsert('users', { id: 1, name: 'ada' });
    console.log(JSON.stringify({
      ping: app.handle('GET', '/ping', ''),
      user: app.handle('GET', '/u/7', ''),
      db: app.dbQuery('users'),
      page: renderTemplate('<h1>Hi {{n}}!</h1>', { n: 'Aether' }),
    }, null, 2));
    break;
  }
  case 'lightnet-demo': lightnetSeed(); lightnetCachePut('aether://kernel', 'wasm:kernel-bytes');
    console.log(JSON.stringify({ status: lightnetStatus(), cached: lightnetFetch('aether://kernel'), routed: lightnetFetch('https://example.com/x') }, null, 2)); break;
  case 'lightnet-route': lightnetSeed(); console.log(JSON.stringify(lightnetRoute(args[1] || 'aether://kernel'), null, 2)); break;
  case 'lightnet-fetch': lightnetSeed(); console.log(JSON.stringify(lightnetFetch(args[1] || 'aether://kernel'), null, 2)); break;
  case 'quantum-demo': {
    const q = qBell(); const rand = mulberry32(7);
    const m = qMeasure(q, 0, rand);
    console.log(JSON.stringify({ bell: qStateLabel(qBell()), measured_qubit0: m, note: 'Bell pair: qubits correlated' }, null, 2)); break;
  }
  case 'photonic-demo': {
    const text = args.slice(1).join(' ') || 'hello aether';
    const pkt = photonicTransmit(photonicEncode(text));
    console.log(JSON.stringify({ text, lanes: pkt.lanes.length, goodput: pkt.goodput, roundtrip_ok: photonicDecode(pkt) === text }, null, 2)); break;
  }
  case 'modern-demo': {
    const lang = aetherEval('padStart("7",3,"0") + ":" + convolve([1,2,3,4],[1,1])');
    llmSeedDefaults();
    const answer = llmAsk('How do I ship an APK from Aether?')[0] || {};
    const q = qMeasure(qBell(), 0, mulberry32(7));
    const pkt = photonicTransmit(photonicEncode('aether-modern'));
    console.log(JSON.stringify({
      version: unifiedStatus().unified,
      lang: { ok: lang.status === 0, out: lang.stdout },
      llm: { domain: answer.domain, score: answer.score },
      os: unifiedStatus().os,
      apk: { manifest_lines: apkManifest({ appName: 'AetherModern' }).split('\n').length },
      quantum: { bell_measurement: q },
      photonic: { roundtrip_ok: photonicDecode(pkt) === 'aether-modern', lanes: pkt.lanes.length }
    }, null, 2));
    break;
  }
  default: process.stdout.write(help);
}
