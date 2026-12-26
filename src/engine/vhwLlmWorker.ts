import {
  pipeline,
  TextStreamer,
  InterruptableStoppingCriteria,
  env,
} from '@huggingface/transformers';
import type { AllOnnxDtype } from './vhwSuperInference';

env.allowLocalModels = false;
env.allowRemoteModels = true;

let activeGenerator: any = null;
let loadedKey = '';
let activeStoppingCriteria: InterruptableStoppingCriteria | null = null;

async function detectDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const navGpu = (self as any).navigator?.gpu;
    if (navGpu && typeof navGpu.requestAdapter === 'function') {
      const adapter = await navGpu.requestAdapter();
      if (adapter) return 'webgpu';
    }
  } catch {
    // Fallback cleanly to WASM CPU
  }
  return 'wasm';
}

self.onmessage = async (event: MessageEvent) => {
  const msg = event.data;
  const reqId = msg?.reqId;

  try {
    if (msg?.type === 'abort') {
      if (activeStoppingCriteria) {
        activeStoppingCriteria.interrupt();
      }
      return;
    }

    if (msg?.type === 'probe_device') {
      const device = await detectDevice();
      self.postMessage({ reqId, type: 'device', device });
      return;
    }

    if (msg?.type === 'load') {
      const repoId = String(msg.repoId || '');
      const dtype = (msg.dtype || 'q4f16') as AllOnnxDtype;
      const preferredDevice = msg.device as 'auto' | 'webgpu' | 'wasm' | undefined;
      const resolvedDevice =
        preferredDevice === 'webgpu' || preferredDevice === 'wasm'
          ? preferredDevice
          : await detectDevice();

      const key = `${repoId}::${dtype}::${resolvedDevice}`;
      if (activeGenerator && loadedKey === key) {
        self.postMessage({
          reqId,
          type: 'loaded',
          repoId,
          dtype,
          device: resolvedDevice,
          loadMs: 0,
        });
        return;
      }

      if (activeGenerator && typeof activeGenerator.dispose === 'function') {
        try {
          await activeGenerator.dispose();
        } catch {
          // ignore
        }
        activeGenerator = null;
        loadedKey = '';
      }

      const t0 = performance.now();
      activeGenerator = await pipeline('text-generation', repoId, {
        dtype,
        device: resolvedDevice,
        progress_callback: (info: any) => {
          self.postMessage({
            reqId,
            type: 'progress',
            info,
          });
        },
      } as any);
      loadedKey = key;
      const loadMs = Number((performance.now() - t0).toFixed(1));

      self.postMessage({
        reqId,
        type: 'loaded',
        repoId,
        dtype,
        device: resolvedDevice,
        loadMs,
      });
      return;
    }

    if (msg?.type === 'generate') {
      if (!activeGenerator) {
        throw new Error('No open-source LLM loaded in browser WebGPU/WASM worker');
      }
      const requestedTokens = Number(msg.maxNewTokens);
      const maxNewTokens =
        Number.isFinite(requestedTokens) && requestedTokens <= 0
          ? 8192
          : Math.max(64, Math.min(32768, Number.isFinite(requestedTokens) ? requestedTokens : 2048));
      const temperature = Math.max(0, Math.min(1.5, Number(msg.temperature ?? 0.6)));
      const topP = Math.max(0.1, Math.min(1.0, Number(msg.topP ?? 0.9)));
      const repetitionPenalty = Math.max(1.0, Math.min(1.5, Number(msg.repetitionPenalty ?? 1.12)));

      const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> =
        Array.isArray(msg.messages) && msg.messages.length > 0
          ? msg.messages
          : [
              {
                role: 'system',
                content: String(
                  msg.systemPrompt ||
                    'You are a capable, direct open-source AI assistant running locally on WebGPU/WASM.'
                ),
              },
              { role: 'user', content: String(msg.prompt || '') },
            ];

      let tokenCount = 0;
      const genStart = performance.now();
      let ttftMs = 0;
      let fullReply = '';

      activeStoppingCriteria = new InterruptableStoppingCriteria();

      const streamer = new TextStreamer(activeGenerator.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (text: string) => {
          if (!ttftMs && text.length > 0) {
            ttftMs = Number((performance.now() - genStart).toFixed(1));
          }
          fullReply += text;
          const elapsedSec = Math.max(0.001, (performance.now() - genStart) / 1000);
          self.postMessage({
            reqId,
            type: 'token',
            delta: text,
            text: fullReply,
            tokens: tokenCount,
            tokensPerSec: Number((tokenCount / elapsedSec).toFixed(2)),
            ttftMs,
          });
        },
        token_callback_function: () => {
          tokenCount++;
        },
      });

      const out = await activeGenerator(messages, {
        max_new_tokens: maxNewTokens,
        do_sample: temperature > 0.01,
        temperature: temperature > 0.01 ? temperature : undefined,
        top_p: temperature > 0.01 ? topP : undefined,
        repetition_penalty: repetitionPenalty,
        streamer,
        stopping_criteria: [activeStoppingCriteria],
      });

      const stoppedEarly = Boolean(activeStoppingCriteria?.interrupted);
      activeStoppingCriteria = null;

      if (!fullReply && Array.isArray(out?.[0]?.generated_text)) {
        const lastMsg = out[0].generated_text[out[0].generated_text.length - 1];
        fullReply = String(lastMsg?.content || '');
      } else if (!fullReply && typeof out?.[0]?.generated_text === 'string') {
        fullReply = out[0].generated_text;
      }

      const elapsedMs = Math.max(1, performance.now() - genStart);
      const finalTokens = Math.max(tokenCount, fullReply.split(/\s+/).filter(Boolean).length);
      const tokensPerSec = Number(((finalTokens / elapsedMs) * 1000).toFixed(2));

      self.postMessage({
        reqId,
        type: 'generated',
        text: fullReply,
        tokens: finalTokens,
        elapsedMs: Number(elapsedMs.toFixed(1)),
        ttftMs: ttftMs || Number(elapsedMs.toFixed(1)),
        tokensPerSec,
        stoppedEarly,
      });
    }
  } catch (err: any) {
    activeStoppingCriteria = null;
    self.postMessage({
      reqId,
      type: 'error',
      error: err?.message || String(err),
    });
  }
};
