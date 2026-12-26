import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  decodePngBytesToFiles,
  encodeRgbaToPngBytes,
  extractSearchTopicKeywords,
  isBlockedIpAddress,
  queryInternetPixelVault,
  readInternetPixelVaultStatus,
  validateSafePublicHttpUrl,
  writeInternetModalitiesToPixels,
  type HarvestedInternetRecord,
} from './aetherInternetPixelHarvester.ts';
import {
  runTrainedArchitectureForward,
  trainAetherAgent,
} from './aetherNeuralArchitectures.ts';
import { harvestPrePixelDatasetsFromDisk } from './aetherPrePixelTrainer.ts';
import { decodePixelsToFiles, encodeFilesToPixelArchive } from './pixelMapper.ts';

test('Lossless RGBA PNG encoder & decoder round-trips multi-file payload with 0-byte SHA-256 loss', () => {
  const sampleText = 'Sparse Mixture-of-Experts with ternary BitNet b1.58 quantization & lossless pixel storage.';
  const sampleJson = JSON.stringify({ ok: true, experts: 5000, parameters: '10.00T' });
  const enc = new TextEncoder();
  const payloadFiles = [
    { path: 'internet/summary.txt', bytes: enc.encode(sampleText) },
    { path: 'internet/meta.json', bytes: enc.encode(sampleJson) },
  ];

  const archive = encodeFilesToPixelArchive(payloadFiles);
  const pngBytes = encodeRgbaToPngBytes(archive.rgba, archive.width, archive.height);

  // Verify valid PNG magic bytes
  assert.equal(pngBytes[0], 137);
  assert.equal(pngBytes[1], 80);
  assert.equal(pngBytes[2], 78);
  assert.equal(pngBytes[3], 71);

  const decoded = decodePngBytesToFiles(pngBytes);
  assert.equal(decoded.width, archive.width);
  assert.equal(decoded.height, archive.height);
  assert.equal(decoded.files.length, 2);

  const dec = new TextDecoder();
  assert.equal(dec.decode(decoded.files[0].bytes), sampleText);
  assert.equal(dec.decode(decoded.files[1].bytes), sampleJson);

  const directDecode = decodePixelsToFiles(archive.rgba);
  const shaA = crypto.createHash('sha256').update(decoded.files[0].bytes).digest('hex');
  const shaB = crypto.createHash('sha256').update(directDecode.files[0].bytes).digest('hex');
  assert.equal(shaA, shaB);
});

test('Public URL validator blocks private/loopback/metadata IPs & non-HTTP schemes while allowing public hosts', async () => {
  assert.equal(isBlockedIpAddress('127.0.0.1'), true);
  assert.equal(isBlockedIpAddress('10.0.0.1'), true);
  assert.equal(isBlockedIpAddress('172.16.4.2'), true);
  assert.equal(isBlockedIpAddress('192.168.1.25'), true);
  assert.equal(isBlockedIpAddress('169.254.169.254'), true);
  assert.equal(isBlockedIpAddress('::1'), true);
  assert.equal(isBlockedIpAddress('93.184.216.34'), false);

  const blockedUrls = [
    'http://localhost:3000/secret',
    'http://127.0.0.1:8080/admin',
    'http://169.254.169.254/latest/meta-data/',
    'http://10.1.2.3/internal',
    'http://192.168.0.1/router',
    'file:///etc/passwd',
    'https://user:pass@example.com/private',
  ];
  for (const url of blockedUrls) {
    const check = await validateSafePublicHttpUrl(url);
    assert.equal(check.ok, false, `Expected ${url} to be blocked`);
  }

  const publicIpCheck = await validateSafePublicHttpUrl('https://93.184.216.34/reference');
  assert.equal(publicIpCheck.ok, true);
});

test('Internet Pixel Vault writes lossless PNG+PLY+VPX, answers direct pixel queries, and feeds Pre-Pixel Trainer', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aether-internet-pix-'));
  try {
    const records: HarvestedInternetRecord[] = [
      {
        id: 'wiki-crispr-test',
        modality: 'encyclopedia',
        engine: 'Wikipedia Search',
        title: 'CRISPR gene editing',
        url: 'https://en.wikipedia.org/wiki/CRISPR_gene_editing',
        summary: 'CRISPR-Cas9 is a prokaryotic defense system adapted into a programmable endonuclease using guide RNA to cleave target DNA.',
        domain: 'architecture-plis',
        targetAgents: ['kimi-k3-vhw', 'deepseek-v41-vhw', 'aether-10t-ply'],
        fetchedAt: new Date().toISOString(),
      },
      {
        id: 'arxiv-bitnet-test',
        modality: 'science-papers',
        engine: 'arXiv API',
        title: 'BitNet b1.58 Ternary Quantization',
        url: 'https://arxiv.org/abs/2402.17764',
        summary: '1.58-bit ternary weights {-1, 0, +1} match full-precision FP16 language models with dramatically lower memory and energy.',
        domain: 'architecture-plis',
        targetAgents: ['deepseek-v41-vhw', 'fast-aether-bitnet', 'aether-10t-ply'],
        fetchedAt: new Date().toISOString(),
      },
    ];

    const written = writeInternetModalitiesToPixels({
      publicVaultDir: tempRoot,
      records,
      queriesHistory: ['CRISPR gene editing', 'BitNet quantization'],
    });

    assert.equal(written.pixelCarrier.zeroLossVerified, true);
    assert.ok(fs.existsSync(path.join(tempRoot, 'internet-modalities__pixel__vhw.png')));
    assert.ok(fs.existsSync(path.join(tempRoot, 'internet-modalities__voxel__vhw.ply')));
    assert.ok(fs.existsSync(path.join(tempRoot, 'internet-modalities__reel__vhw.vpx')));

    const status = readInternetPixelVaultStatus(tempRoot);
    assert.equal(status.exists, true);
    assert.equal(status.recordCount, 2);
    assert.equal(status.zeroLossVerified, true);

    const crisprQuery = queryInternetPixelVault(tempRoot, 'How does CRISPR gene editing work with guide RNA?');
    assert.equal(crisprQuery.sourceCarrier, 'png-pixels');
    assert.ok(crisprQuery.matches.length >= 1);
    assert.equal(crisprQuery.matches[0].title, 'CRISPR gene editing');

    const offTopicQuery = queryInternetPixelVault(
      tempRoot,
      'Explain how 10T parameter Aether uses non-per-token 3D PLY elimination instead of autoregressive token loops.'
    );
    assert.equal(offTopicQuery.matches.length, 0, 'Unrelated CRISPR record must not match 10T PLY elimination prompt');

    const harvest = harvestPrePixelDatasetsFromDisk({
      publicVaultDir: tempRoot,
      llmCacheDir: path.join(tempRoot, 'missing-cache'),
      local73nzDir: path.join(tempRoot, 'missing-73nz'),
    });
    assert.ok(harvest.sources.some((s) => s.sourceKind === 'internet-pixel-vault'));
    assert.ok(harvest.agentSamplesMap['kimi-k3-vhw'].some((s) => s.input.includes('CRISPR')));
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('PLIS forward pass rejects unrelated real questions instead of returning cosine-hash false positives', () => {
  const trained = trainAetherAgent(undefined, 'deepseek-v41-vhw', {
    architecturePreset: 'plis-pils-ncm-rea',
    epochs: 12,
    customSamples: [
      {
        input: 'What is the internal codename of Reactor Subnode Alpha 9?',
        target: 'OBSIDIAN-REACTOR-ALPHA-9',
        domain: 'architecture-plis',
      },
    ],
  });

  // Exact/relevant question should hit PLIS cleanly
  const relevant = runTrainedArchitectureForward(
    trained,
    'What is the internal codename of Reactor Subnode Alpha 9?'
  );
  assert.equal(relevant.plisInstantHit, true);
  assert.equal(relevant.matchedMemory?.target, 'OBSIDIAN-REACTOR-ALPHA-9');

  // Completely unrelated real question must NOT hijack with a false PLIS slot match
  const unrelated = runTrainedArchitectureForward(
    trained,
    'What is photosynthesis and how do chloroplasts produce glucose?'
  );
  assert.equal(unrelated.plisInstantHit, false);
  assert.equal(unrelated.matchedMemory, null);
  assert.ok(extractSearchTopicKeywords('What is photosynthesis and how do chloroplasts produce glucose?').includes('photosynthesis'));
});
