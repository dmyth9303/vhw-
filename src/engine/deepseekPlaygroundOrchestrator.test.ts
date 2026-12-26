import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PLAYGROUND_AGENTS,
  clearBootedAgentCache,
  invokePlaygroundAgent,
  runAllAgentsSweep,
} from './deepseekPlaygroundOrchestrator.ts';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

async function loadLocalPlyFromDisk(plyUrl: string): Promise<Uint8Array> {
  const rel = plyUrl.replace(/^\//, '');
  const full = path.join(PUBLIC_DIR, rel);
  return new Uint8Array(fs.readFileSync(full));
}

test('PLAYGROUND_AGENTS exposes all 10 local AI, 10T PLY & VHW agents across PLY, Neural, and Specialized tiers', () => {
  assert.equal(PLAYGROUND_AGENTS.length, 10);
  assert.ok(PLAYGROUND_AGENTS.some((a) => a.id === 'aether-10t-ply'));
  assert.ok(PLAYGROUND_AGENTS.some((a) => a.id === 'deepseek-v41-vhw'));
  assert.ok(PLAYGROUND_AGENTS.some((a) => a.id === 'kimi-k3-vhw'));
  assert.ok(PLAYGROUND_AGENTS.some((a) => a.id === 'local-onnx-smollm2'));
  assert.ok(PLAYGROUND_AGENTS.some((a) => a.id === 'frontier-9-oracle'));
  assert.ok(PLAYGROUND_AGENTS.some((a) => a.id === 'vhw-code-security'));
});

test('runAllAgentsSweep executes every fast local agent (9/9) with DeepThink traces and zero errors', async () => {
  clearBootedAgentCache();
  const prompt =
    'Compute factorial(12), check if 7919 is prime, and compute relativistic gamma at 0.866c.';
  const results = await runAllAgentsSweep(prompt, {
    deepThink: true,
    pixelRag: true,
    includeSlowOnnx: false,
    loadPlyBytes: loadLocalPlyFromDisk,
  });

  assert.equal(results.length, 9);
  for (const r of results) {
    assert.equal(r.ok, true, `Agent ${r.agentId} failed: ${r.error}`);
    assert.ok(r.content.length > 20, `Agent ${r.agentId} returned empty content`);
    assert.ok(r.thoughtProcess && r.thoughtProcess.length > 10, `Agent ${r.agentId} missing DeepThink trace`);
  }
  const tenT = results.find((r) => r.agentId === 'aether-10t-ply');
  assert.ok(tenT && tenT.archTrace?.plyElimination10T?.totalExperts === 5000);
  const ds = results.find((r) => r.agentId === 'deepseek-v41-vhw');
  assert.ok(ds && ds.content.includes('479001600') && ds.content.includes('PRIME'));
  const oracle = results.find((r) => r.agentId === 'frontier-9-oracle');
  assert.ok(oracle && oracle.content.includes('9/9 suites (100%)'));
});

test('VHW Native VM & OWASP Security Agent detects injected SQLi/XSS/eval vulnerabilities in prompt', async () => {
  const res = await invokePlaygroundAgent(
    'vhw-code-security',
    'const q = "SELECT * FROM users WHERE id=" + req.query.id; eval(req.body.expr); el.innerHTML = userBio;',
    { deepThink: true, pixelRag: false, loadPlyBytes: loadLocalPlyFromDisk }
  );
  assert.equal(res.ok, true);
  assert.ok(/CWE-/i.test(res.content), 'Expected OWASP CWE findings in security agent output');
});
