import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { generateAngelAetherSystemHtml } from './angelAetherGenerator.ts';
import { generateStandaloneVhwHtml } from './standaloneHtmlGenerator.ts';
import {
  BUILT_IN_VHW_AGENTS,
  buildBuiltInAgentsScriptBlock,
  DEFAULT_EMBEDDED_KNOWLEDGE_RECORDS,
} from './vhwBuiltInAgentsBundle.ts';
import { verifyStandaloneBundleIntegrity } from './vhwSystemAuditEngine.ts';

test('BUILT_IN_VHW_AGENTS defines all 10 studio specialists and standalone HTML bundles pass offline integrity checks', () => {
  assert.equal(BUILT_IN_VHW_AGENTS.length, 10);
  const uniqueIds = new Set(BUILT_IN_VHW_AGENTS.map((a) => a.id));
  assert.equal(uniqueIds.size, 10);
  assert.ok(DEFAULT_EMBEDDED_KNOWLEDGE_RECORDS.length >= 10);

  const aetherHtml = generateAngelAetherSystemHtml();
  const vhwHtml = generateStandaloneVhwHtml();

  assert.ok(aetherHtml.includes('id="view-agents"'), 'ANGEL_AETHER_FULL_SYSTEM must include Built-In Agents tab');
  assert.ok(vhwHtml.includes('id="view-agents"'), 'VHW_FINAL_EDITION must include Built-In Agents tab');
  assert.ok(aetherHtml.includes('10.00T 3D PLY Elimination'), 'Aether HTML must include 10T 5,000-expert PLY router');
  assert.ok(vhwHtml.includes('10.00T 3D PLY Elimination'), 'VHW HTML must include 10T 5,000-expert PLY router');

  const repAether = verifyStandaloneBundleIntegrity('ANGEL_AETHER_FULL_SYSTEM.html', aetherHtml);
  const repVhw = verifyStandaloneBundleIntegrity('VHW_FINAL_EDITION.html', vhwHtml);

  assert.equal(repAether.offlineSelfContained, true, repAether.warnings.join('; '));
  assert.equal(repVhw.offlineSelfContained, true, repVhw.warnings.join('; '));
  assert.equal(repAether.externalScriptRefs, 0);
  assert.equal(repVhw.externalScriptRefs, 0);
});

test('Generated standalone script syntax is valid and solves math, OWASP SAST, 9-Oracle, and 10-agent sweep in isolated VM', () => {
  const scriptSrc = buildBuiltInAgentsScriptBlock([
    {
      title: 'Test Photonic Bridge',
      engine: 'UnitTest',
      modality: 'science-papers',
      summary: 'Test Photonic Bridge integrates coherent DWDM optical routing.',
      url: '#test',
    },
  ]);

  // Verify JavaScript parses with zero syntax errors
  assert.doesNotThrow(() => new vm.Script(scriptSrc));

  // Lightweight DOM mock to actually execute all handlers inside VM
  const elements = new Map<string, any>();
  const makeEl = (id = '') => {
    const el: any = {
      id,
      value: '',
      textContent: '',
      className: '',
      type: '',
      children: [],
      listeners: {} as Record<string, Array<() => void>>,
      onclick: null as (() => void) | null,
      appendChild(c: any) {
        this.children.push(c);
        return c;
      },
      addEventListener(ev: string, fn: () => void) {
        if (!this.listeners[ev]) this.listeners[ev] = [];
        this.listeners[ev].push(fn);
      },
      getAttribute() {
        return '';
      },
    };
    if (id) elements.set(id, el);
    return el;
  };

  for (const id of [
    'builtInAgentCards',
    'agentPromptInput',
    'agentContextInput',
    'agentResponseOut',
    'agentTelemetryOut',
    'agentMetricMeta',
    'agentsStatusMeta',
    'btnAskAgent',
    'btnCompareAllAgents',
    'btnRun9OracleQuick',
    'btnTeachMemory',
    'teachQ',
    'teachA',
    'teachStatusMeta',
    'kbSearchInput',
    'kpiLatency',
  ]) {
    makeEl(id);
  }
  elements.get('agentPromptInput').value = 'What is the derivative of 3x^4 - 5x^2 + 7?';

  const storageMap = new Map<string, string>();
  const context = vm.createContext({
    console,
    performance,
    Math,
    Date,
    JSON,
    Set,
    Map,
    Array,
    Number,
    String,
    Boolean,
    BigInt,
    localStorage: {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => storageMap.set(k, v),
    },
    document: {
      getElementById: (id: string) => elements.get(id) ?? null,
      createElement: () => makeEl(),
      querySelectorAll: () => [],
    },
  });

  vm.runInContext(scriptSrc, context);

  // 1. Default run evaluated symbolic calculus accurately
  const respOut = elements.get('agentResponseOut');
  assert.ok(respOut.textContent.includes('12x^3 - 10x'), `Expected symbolic derivative in output, got: ${respOut.textContent}`);

  // 2. Test OWASP security audit handler
  elements.get('agentPromptInput').value = "Audit: app.get('/q', (req, res) => res.send(eval(req.query.x)))";
  elements.get('btnAskAgent').onclick();
  assert.ok(respOut.textContent.includes('Code Injection'), 'Expected OWASP eval() finding');

  // 3. Test 9-Oracle Formal Check
  elements.get('btnRun9OracleQuick').onclick();
  assert.ok(respOut.textContent.includes('9/9 PASS'), 'Expected 9/9 PASS from 9-Oracle verifier');

  // 4. Test Compare All 10 Agents
  elements.get('agentPromptInput').value = 'Explain BitNet b1.58 quantization';
  elements.get('btnCompareAllAgents').onclick();
  assert.ok(respOut.textContent.includes('COMPARE ALL 10 BUILT-IN AGENTS'));
  assert.ok(respOut.textContent.includes('#10'));
});
