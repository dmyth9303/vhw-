import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { runAutonomousAsiExecutive } from './asiAutonomousExecutive.ts';
import { getGlobalAsiSkillMatrix } from './asiSkillEngine.ts';
import {
  buildSovereignCartridge,
  decodeCartridgeFromRgbaFrame,
  encodeCartridgeToRgbaFrame,
  verifyAndParseSovereignCartridge,
} from './sovereignCartridge.ts';
import {
  adaptOfflineAsiSkill,
  executeOfflineSovereignAgent,
  exportOfflineCartridge,
} from './sovereignOfflineEngine.ts';
import { CORE_SOVEREIGN_DOCS, getGlobalSovereignSelfIndex } from './sovereignSelfIndex.ts';
import { DEFAULT_EMBEDDED_KNOWLEDGE_RECORDS } from './vhwBuiltInAgentsBundle.ts';
import { verifyStandaloneBundleIntegrity } from './vhwSystemAuditEngine.ts';

test('SovereignSelfIndex resolves local architecture & WASM specifications offline', () => {
  const idx = getGlobalSovereignSelfIndex();
  assert.ok(idx.size() >= CORE_SOVEREIGN_DOCS.length);
  const hits = idx.query('how does self-hosting aether wasm compiler handle bitwise while loops?', 3);
  assert.ok(hits.length > 0);
  assert.equal(hits[0].doc.id, 'doc-aether-wasm');

  const cartHits = idx.query('sovereign offline pwa cartridge export png', 2);
  assert.ok(cartHits.some((h) => h.doc.id === 'doc-sovereign-cartridge'));
});

test('runAutonomousAsiExecutive runs 5-stage parallel DAG, compiles inline Aether WASM, and flags OWASP sinks', async () => {
  const report = await runAutonomousAsiExecutive({
    prompt: 'Verify this Aether kernel and check security:\n```ae\nfn gcd_step(a, b) -> {\n  return (a & b) + (a << 1)\n}\n```\nAlso review: eval(req.query.cmd)',
    topKSkills: 2,
  });
  assert.equal(report.dagStages.length, 5);
  assert.ok(report.parallelSpeedupMs >= 0);
  assert.ok(report.compiledWasm, 'Expected inline Aether function to compile to validated WASM');
  assert.equal(report.compiledWasm!.validatedOk, true);
  assert.ok(report.compiledWasm!.byteLength > 0);
  assert.ok(report.securityFlagsCount > 0, 'Expected OWASP gate to detect eval() sink');
  assert.ok(report.repairedWarnings.length > 0);
});

test('SovereignBrainCartridge JSON CRC32 + lossless VHW1 RGBA PNG frame round-trips identically', () => {
  const skills = getGlobalAsiSkillMatrix().listSkills();
  const cart = buildSovereignCartridge({
    sourceLabel: 'Test Node',
    skills,
    plisMemories: [
      {
        agentId: 'aether-10t-ply',
        prompt: 'sovereign test recall key',
        target: 'exact sovereign target payload 42',
        domain: 'general-reasoning',
      },
    ],
    knowledgeRecords: DEFAULT_EMBEDDED_KNOWLEDGE_RECORDS,
  });

  // JSON verify & tamper detection
  const okParsed = verifyAndParseSovereignCartridge(JSON.stringify(cart));
  assert.equal(okParsed.ok, true);
  assert.equal(okParsed.cartridge!.crc32Hex, cart.crc32Hex);

  const tampered = { ...cart, plisMemories: [{ ...cart.plisMemories[0], target: 'TAMPERED' }] };
  const badParsed = verifyAndParseSovereignCartridge(tampered);
  assert.equal(badParsed.ok, false);
  assert.match(badParsed.error || '', /CRC32 mismatch/i);

  // VHW1 RGBA pixel frame lossless round-trip
  const frame = encodeCartridgeToRgbaFrame(cart);
  assert.equal(frame.rgba.length, frame.width * frame.height * 4);
  const decoded = decodeCartridgeFromRgbaFrame(frame.rgba);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.cartridge!.stats.plisMemoriesCount, 1);
  assert.equal(decoded.cartridge!.plisMemories[0].target, 'exact sovereign target payload 42');
  assert.equal(decoded.cartridge!.crc32Hex, cart.crc32Hex);
});

test('executeOfflineSovereignAgent operates standalone with RGB24 Pixel-RAG, Skills, and Self-Index', async () => {
  const adaptRes = await adaptOfflineAsiSkill({
    name: 'Offline Ring Check',
    domain: 'code-security',
    triggers: ['ringcheck-sentinel', 'offline-sentinel'],
    procedure: 'Validate SPSC atomic index wrap using bitmask (cap - 1).',
  });
  assert.equal(adaptRes.ok, true);

  const reply = await executeOfflineSovereignAgent(
    'aether-10t-ply',
    'Explain ringcheck-sentinel and the sovereign cartridge pwa export',
    {
      deepThink: true,
      pixelRag: true,
      attachedFileName: 'notes.md',
      attachedContext: '## Overview\nRing buffer invariant: head and tail advance monotonically modulo power-of-two capacity.',
      maxNewTokens: 0,
    }
  );
  assert.equal(reply.ok, true);
  assert.ok(reply.content.includes('Offline Ring Check'));
  assert.ok(reply.content.includes('Sovereign Self-Index Specifications'));
  assert.ok(reply.thoughtProcess && reply.thoughtProcess.includes('Sovereign Offline Mode'));

  const offCart = exportOfflineCartridge('unit-test');
  assert.equal(offCart.format, 'vhw-cartridge-v1');
  assert.ok(offCart.stats.customSkillsCount >= 1);
});

test('index.html has zero external Google Fonts CDN references and PWA assets exist on disk', () => {
  const root = process.cwd();
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf-8');
  assert.equal(/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(indexHtml), false);
  assert.match(indexHtml, /rel="manifest"\s+href="\/manifest\.webmanifest"/);
  assert.ok(fs.existsSync(path.join(root, 'public', 'manifest.webmanifest')));
  assert.ok(fs.existsSync(path.join(root, 'public', 'sw.js')));
  assert.ok(fs.existsSync(path.join(root, 'public', 'pwa-192x192.png')));
  assert.ok(fs.existsSync(path.join(root, 'public', 'pwa-512x512.png')));
  assert.ok(fs.existsSync(path.join(root, 'public', 'pwa-maskable-512x512.png')));
  assert.ok(fs.existsSync(path.join(root, 'public', 'apple-touch-icon.png')));

  const aetherDisk = fs.readFileSync(path.join(root, 'public', 'ANGEL_AETHER_FULL_SYSTEM.html'), 'utf-8');
  const vhwDisk = fs.readFileSync(path.join(root, 'public', 'VHW_FINAL_EDITION.html'), 'utf-8');
  assert.equal(verifyStandaloneBundleIntegrity('ANGEL_AETHER_FULL_SYSTEM.html', aetherDisk).offlineSelfContained, true);
  assert.equal(verifyStandaloneBundleIntegrity('VHW_FINAL_EDITION.html', vhwDisk).offlineSelfContained, true);
  assert.match(aetherDisk, /btnExportStandaloneCartridge/);
  assert.match(vhwDisk, /btnExportStandaloneCartridge/);
  assert.match(aetherDisk, /Sovereign Self-Index/);
});
