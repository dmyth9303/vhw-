import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBoundedChatHistory,
  normalizeGenerationParams,
  parseSseBuffer,
  splitMessageSegments,
} from './realLlmChatLogic';

test('normalizeGenerationParams clamps full-capability bounds up to 2048 tokens', () => {
  const defaults = normalizeGenerationParams();
  assert.equal(defaults.maxNewTokens, 768);
  assert.equal(defaults.temperature, 0.6);
  assert.equal(defaults.topP, 0.9);
  assert.equal(defaults.repetitionPenalty, 1.12);

  const high = normalizeGenerationParams({
    maxNewTokens: 5000,
    temperature: 3.0,
    topP: 2.0,
    repetitionPenalty: 3.0,
  });
  assert.equal(high.maxNewTokens, 2048);
  assert.equal(high.temperature, 1.5);
  assert.equal(high.topP, 1.0);
  assert.equal(high.repetitionPenalty, 1.5);

  const low = normalizeGenerationParams({ maxNewTokens: 10, temperature: -1, topP: 0, repetitionPenalty: 0.2 });
  assert.equal(low.maxNewTokens, 64);
  assert.equal(low.temperature, 0);
  assert.equal(low.topP, 0.1);
  assert.equal(low.repetitionPenalty, 1.0);
});

test('buildBoundedChatHistory preserves system prompt and latest turns within budget', () => {
  const msgs = buildBoundedChatHistory(
    'You are a systems engineer.',
    [
      { role: 'user', content: 'A'.repeat(400) },
      { role: 'assistant', content: 'B'.repeat(400) },
      { role: 'user', content: 'Latest real question?' },
    ],
    600
  );
  assert.equal(msgs[0].role, 'system');
  assert.equal(msgs[msgs.length - 1].content, 'Latest real question?');
  assert.ok(msgs.length <= 3);
});

test('parseSseBuffer parses multi-frame token streams and preserves partial remainder', () => {
  const chunk1 =
    'data: {"type":"meta","repoId":"onnx-community/Qwen2.5-0.5B-Instruct","dtype":"int8","loadMs":120,"threads":4}\n\n' +
    'data: {"type":"token","delta":"Hello ","tokensGenerated":1,"tokensPerSec":28.5,"ttftMs":95}\n\n' +
    'data: {"type":"token","delta":"wor';
  const r1 = parseSseBuffer(chunk1);
  assert.equal(r1.events.length, 2);
  assert.equal(r1.events[0].type, 'meta');
  assert.equal(r1.events[1].type, 'token');
  assert.equal(r1.remainder, 'data: {"type":"token","delta":"wor');

  const r2 = parseSseBuffer(r1.remainder + 'ld!","tokensGenerated":2,"tokensPerSec":31.2,"ttftMs":95}\n\n');
  assert.equal(r2.events.length, 1);
  assert.equal(r2.events[0].type === 'token' && r2.events[0].delta, 'world!');
  assert.equal(r2.remainder, '');
});

test('splitMessageSegments splits prose and fenced code blocks including in-flight streams', () => {
  const segs = splitMessageSegments('Here is code:\n```ts\nconst x = 42;\n```\nDone.');
  assert.equal(segs.length, 3);
  assert.equal(segs[0].kind, 'text');
  assert.equal(segs[1].kind, 'code');
  assert.equal(segs[1].lang, 'ts');
  assert.equal(segs[1].content, 'const x = 42;');
  assert.equal(segs[2].kind, 'text');

  const streamingSegs = splitMessageSegments('Streaming:\n```python\ndef fib(n):');
  assert.equal(streamingSegs.length, 2);
  assert.equal(streamingSegs[1].kind, 'code');
  assert.equal(streamingSegs[1].lang, 'python');
});
