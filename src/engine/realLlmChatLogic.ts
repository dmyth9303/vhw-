/**
 * Pure decoupled logic for the Full-Capability Real Local LLM Live Studio.
 * Handles multi-turn context windowing, SSE token stream parsing,
 * generation parameter validation, and markdown/code block splitting.
 */

export interface RealChatMessage {
  id: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  createdAt?: number;
  meta?: {
    model: string;
    dtype: string;
    engine: 'host-avx2' | 'browser-webgpu' | 'browser-wasm';
    tokensGenerated: number;
    tokensPerSec: number;
    ttftMs: number;
    elapsedMs: number;
    stoppedEarly?: boolean;
  };
}

export interface RealGenerationParams {
  maxNewTokens: number;
  temperature: number;
  topP: number;
  repetitionPenalty: number;
}

export const DEFAULT_REAL_SYSTEM_PROMPT =
  'You are a capable, direct, helpful open-source AI assistant running locally. Answer thoroughly with clear structure, accurate reasoning, and clean runnable code when requested.';

export function normalizeGenerationParams(
  raw: Partial<RealGenerationParams> = {}
): RealGenerationParams {
  const numOr = (v: unknown, fallback: number): number => {
    const n = Number(v);
    return v !== undefined && v !== null && v !== '' && Number.isFinite(n) ? n : fallback;
  };
  const maxNewTokens = Math.max(64, Math.min(2048, Math.round(numOr(raw.maxNewTokens, 768))));
  const temperature = Math.max(0, Math.min(1.5, Number(numOr(raw.temperature, 0.6).toFixed(2))));
  const topP = Math.max(0.1, Math.min(1.0, Number(numOr(raw.topP, 0.9).toFixed(2))));
  const repetitionPenalty = Math.max(
    1.0,
    Math.min(1.5, Number(numOr(raw.repetitionPenalty, 1.12).toFixed(2)))
  );
  return { maxNewTokens, temperature, topP, repetitionPenalty };
}

/**
 * Builds a clean multi-turn chat array bounded to a safe character budget
 * while always preserving the system prompt and the latest user turn.
 */
export function buildBoundedChatHistory(
  systemPrompt: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  maxChars = 14_000
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const cleanSys = (systemPrompt || DEFAULT_REAL_SYSTEM_PROMPT).trim().slice(0, 3000);
  const validTurns = history
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.trim().length > 0)
    .map((m) => ({ role: m.role, content: m.content.trim() }));

  const kept: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  let usedChars = cleanSys.length;

  for (let i = validTurns.length - 1; i >= 0; i--) {
    const msg = validTurns[i];
    if (kept.length > 0 && usedChars + msg.content.length > maxChars) {
      break;
    }
    kept.unshift({
      role: msg.role,
      content: msg.content.slice(0, Math.max(512, maxChars - cleanSys.length)),
    });
    usedChars += msg.content.length;
  }

  return [{ role: 'system', content: cleanSys }, ...kept];
}

export type ParsedSseEvent =
  | { type: 'meta'; repoId: string; dtype: string; loadMs: number; threads: number; groundingUsed?: boolean }
  | { type: 'token'; delta: string; tokensGenerated: number; tokensPerSec: number; ttftMs: number }
  | {
      type: 'done';
      text: string;
      tokensGenerated: number;
      tokensPerSec: number;
      ttftMs: number;
      elapsedMs: number;
      stoppedEarly?: boolean;
    }
  | { type: 'error'; error: string };

/**
 * Incrementally parses SSE `data: {...}\n\n` frames from a streamed text buffer,
 * returning parsed events and any trailing incomplete buffer remainder.
 */
export function parseSseBuffer(buffer: string): {
  events: ParsedSseEvent[];
  remainder: string;
} {
  const events: ParsedSseEvent[] = [];
  const normalized = buffer.replace(/\r\n/g, '\n');
  const frames = normalized.split('\n\n');
  const remainder = frames.pop() ?? '';

  for (const frame of frames) {
    const lines = frame.split('\n');
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) continue;
    const rawJson = dataLines.join('\n').trim();
    if (!rawJson || rawJson === '[DONE]') continue;
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed.type === 'string') {
        events.push(parsed as ParsedSseEvent);
      }
    } catch {
      // Ignore malformed chunk
    }
  }

  return { events, remainder };
}

export interface ContentSegment {
  kind: 'text' | 'code';
  lang?: string;
  content: string;
}

/**
 * Splits assistant response text into plain text and fenced code blocks
 * cleanly even while a code block is actively streaming.
 */
export function splitMessageSegments(text: string): ContentSegment[] {
  const segments: ContentSegment[] = [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)(?:```|$)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      const before = text.slice(lastIdx, match.index);
      if (before.trim().length > 0) {
        segments.push({ kind: 'text', content: before });
      }
    }
    segments.push({
      kind: 'code',
      lang: match[1] || 'text',
      content: match[2].replace(/\n$/, ''),
    });
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < text.length) {
    const tail = text.slice(lastIdx);
    if (tail.trim().length > 0 || segments.length === 0) {
      segments.push({ kind: 'text', content: tail });
    }
  }

  return segments;
}
