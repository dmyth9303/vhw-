/**
 * Gate 4: SentencePiece BPE Tokenizer
 *
 * Implements:
 * - Regex pre-tokenization via rxFind pattern matcher
 * - SentencePiece '▁' (U+2581) whitespace normalization & UTF-8 byte fallback
 * - Ranked BPE merge table (score/priority ordered pair merging)
 * - Lossless encode() and reverse BPE decode()
 * - Compatible with GGUF tokenizer arrays & HuggingFace tokenizer JSON merges
 */

export function rxFind(pattern: RegExp, text: string): string[] {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push(m[0]);
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}

export interface TokenizerConfig {
  vocab: string[];
  merges?: Array<[string, string]>;
  scores?: number[];
  bosId?: number;
  eosId?: number;
  unkId?: number;
}

export class SentencePieceBpeTokenizer {
  public readonly vocab: string[];
  public readonly tokenToId: Map<string, number>;
  public readonly mergeRanks: Map<string, number>;
  public readonly bosId: number;
  public readonly eosId: number;
  public readonly unkId: number;
  private readonly byteDecoder: Uint8Array;

  constructor(cfg: TokenizerConfig) {
    this.vocab = [...cfg.vocab];
    this.tokenToId = new Map();
    for (let i = 0; i < this.vocab.length; i++) {
      this.tokenToId.set(this.vocab[i], i);
    }
    this.bosId = cfg.bosId ?? (this.tokenToId.get('<bos>') ?? 1);
    this.eosId = cfg.eosId ?? (this.tokenToId.get('<eos>') ?? 2);
    this.unkId = cfg.unkId ?? (this.tokenToId.get('<unk>') ?? 0);

    this.mergeRanks = new Map();
    if (cfg.merges && cfg.merges.length > 0) {
      cfg.merges.forEach(([a, b], rank) => {
        this.mergeRanks.set(`${a}\u0000${b}`, rank);
      });
    } else if (cfg.scores && cfg.scores.length === this.vocab.length) {
      // Derive SentencePiece pair ranks directly from unigram/BPE scores
      const rankedTokens = this.vocab
        .map((tok, id) => ({ tok, score: cfg.scores![id] }))
        .sort((a, b) => b.score - a.score);
      let rank = 0;
      for (const item of rankedTokens) {
        if (item.tok.length >= 2) {
          for (let k = 1; k < item.tok.length; k++) {
            const left = item.tok.slice(0, k);
            const right = item.tok.slice(k);
            if (this.tokenToId.has(left) && this.tokenToId.has(right)) {
              const key = `${left}\u0000${right}`;
              if (!this.mergeRanks.has(key)) this.mergeRanks.set(key, rank++);
            }
          }
        }
      }
    }
    this.byteDecoder = new Uint8Array(256);
    for (let i = 0; i < 256; i++) this.byteDecoder[i] = i;
  }

  public get vocabSize(): number {
    return this.vocab.length;
  }

  private bpePiece(symbols: string[]): string[] {
    let word = [...symbols];
    while (word.length > 1) {
      let bestRank = Infinity;
      let bestIdx = -1;
      for (let i = 0; i < word.length - 1; i++) {
        const key = `${word[i]}\u0000${word[i + 1]}`;
        const r = this.mergeRanks.get(key);
        if (r !== undefined && r < bestRank) {
          bestRank = r;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) break;
      const merged = word[bestIdx] + word[bestIdx + 1];
      word.splice(bestIdx, 2, merged);
    }
    return word;
  }

  public encode(text: string, addBos = true, addEos = false): number[] {
    const ids: number[] = [];
    if (addBos) ids.push(this.bosId);

    const normalized = text.length > 0 ? `\u2581${text.replace(/ /g, '\u2581')}` : '';
    if (normalized.length > 0) {
      // Pre-tokenize into contiguous SentencePiece chunks using rxFind
      const preTokens = rxFind(/\u2581?[A-Za-z0-9]+|\u2581|[^\u2581A-Za-z0-9]/g, normalized);
      for (const piece of preTokens) {
        if (this.tokenToId.has(piece)) {
          ids.push(this.tokenToId.get(piece)!);
          continue;
        }
        const chars = Array.from(piece);
        const merged = this.bpePiece(chars);
        for (const sym of merged) {
          const direct = this.tokenToId.get(sym);
          if (direct !== undefined) {
            ids.push(direct);
          } else {
            // Byte fallback (<0xNN>)
            const utf8 = new TextEncoder().encode(sym);
            for (const b of utf8) {
              const byteTok = `<0x${b.toString(16).toUpperCase().padStart(2, '0')}>`;
              ids.push(this.tokenToId.get(byteTok) ?? this.unkId);
            }
          }
        }
      }
    }

    if (addEos) ids.push(this.eosId);
    return ids;
  }

  public decode(ids: ArrayLike<number>, skipSpecial = true): string {
    const chunks: string[] = [];
    const pendingBytes: number[] = [];
    const decoder = new TextDecoder();

    const flushBytes = () => {
      if (pendingBytes.length > 0) {
        chunks.push(decoder.decode(new Uint8Array(pendingBytes)));
        pendingBytes.length = 0;
      }
    };

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (id < 0 || id >= this.vocab.length) continue;
      if (skipSpecial && (id === this.bosId || id === this.eosId || id === this.unkId)) continue;
      const tok = this.vocab[id];
      const bm = /^<0x([0-9A-Fa-f]{2})>$/.exec(tok);
      if (bm) {
        pendingBytes.push(parseInt(bm[1], 16));
      } else {
        flushBytes();
        chunks.push(tok);
      }
    }
    flushBytes();

    let joined = chunks.join('').replace(/\u2581/g, ' ');
    if (joined.startsWith(' ')) joined = joined.slice(1);
    return joined;
  }
}

/**
 * Builds the built-in English SentencePiece BPE vocabulary (byte fallback + character primitives
 * + ranked English subwords and domain tokens = 512 tokens) for deterministic Gate 4/5 runs
 * even completely offline without external tokenizer files.
 */
export function createBuiltInEnglishBpeTokenizer(): SentencePieceBpeTokenizer {
  const vocab: string[] = ['<unk>', '<bos>', '<eos>'];

  // 256 SentencePiece byte fallback tokens
  for (let b = 0; b < 256; b++) {
    vocab.push(`<0x${b.toString(16).toUpperCase().padStart(2, '0')}>`);
  }

  // Printable ASCII characters + SentencePiece '▁'
  const chars =
    '\u2581etaoinshrdlcumwfgypbvkjxqzETAOINSHRDLCUMWFGYPBVKJXQZ0123456789.,!?;:\'"()-_/+=\n ';
  for (const ch of chars) {
    if (!vocab.includes(ch)) vocab.push(ch);
  }

  // Ranked English BPE merges & common words/subwords
  const subwords = [
    '\u2581th', '\u2581the', '\u2581a', '\u2581an', '\u2581and', '\u2581in', '\u2581is', '\u2581it',
    '\u2581of', '\u2581to', '\u2581for', '\u2581on', '\u2581with', '\u2581that', '\u2581this',
    '\u2581as', '\u2581at', '\u2581by', '\u2581from', '\u2581or', '\u2581be', '\u2581are',
    '\u2581was', '\u2581can', '\u2581will', '\u2581all', '\u2581one', '\u2581two', '\u2581bit',
    '\u2581BitNet', '\u2581model', '\u2581models', '\u2581weight', '\u2581weights', '\u2581layer',
    '\u2581layers', '\u2581token', '\u2581tokens', '\u2581matrix', '\u2581plane', '\u2581planes',
    '\u2581binary', '\u2581ternary', '\u2581quant', '\u2581quantized', '\u2581runs', '\u2581run',
    '\u2581fast', '\u2581faster', '\u2581memory', '\u2581storage', '\u2581cache', '\u2581paged',
    '\u2581attention', '\u2581kernel', '\u2581kernels', '\u2581SIMD', '\u2581WASM', '\u2581OPFS',
    '\u2581streaming', '\u2581inference', '\u2581offline', '\u2581browser', '\u2581local',
    '\u2581system', '\u2581compute', '\u2581perplexity', '\u2581coherent', '\u2581output',
    '\u2581input', '\u2581context', '\u2581speed', '\u2581second', '\u2581data', '\u2581verified',
    '\u2581gate', '\u2581pass', '\u2581real', '\u2581language', '\u2581neural', '\u2581network',
    '\u2581packed', '\u2581into', '\u2581over', '\u2581using', '\u2581each', '\u2581every',
    '\u2581the\u2581', 'th', 'he', 'in', 'er', 'an', 're', 'on', 'at', 'en', 'nd', 'ti', 'es',
    'or', 'te', 'of', 'ed', 'is', 'it', 'al', 'ar', 'st', 'to', 'nt', 'ng', 'se', 'ha', 'as',
    'ou', 'io', 'le', 've', 'co', 'me', 'de', 'hi', 'ri', 'ro', 'ic', 'ne', 'ea', 'ra', 'ce',
    'li', 'ch', 'll', 'be', 'ma', 'si', 'om', 'ur', 'ing', 'tion', 'ment', 'able', 'ness',
    '\u2581quick', '\u2581brown', '\u2581fox', '\u2581jumps', '\u2581lazy', '\u2581dog',
    '\u2581hello', '\u2581world', '\u2581what', '\u2581how', '\u2581why', '\u2581when',
    '\u2581engine', '\u2581loads', '\u2581clean', '\u2581exact', '\u2581small', '\u2581large',
    '\u2581light', '\u2581wave', '\u2581vector', '\u2581state', '\u2581step', '\u2581next',
  ];

  const merges: Array<[string, string]> = [];
  for (const sw of subwords) {
    if (!vocab.includes(sw)) vocab.push(sw);
    if (sw.length >= 2) {
      // Split into greedy merge steps from characters
      let parts = Array.from(sw);
      while (parts.length > 1) {
        const pair: [string, string] = [parts[0], parts[1]];
        const combined = parts[0] + parts[1];
        if (!vocab.includes(combined)) vocab.push(combined);
        merges.push(pair);
        parts.splice(0, 2, combined);
      }
    }
  }

  // Pad cleanly to 512 vocab entries for SIMD alignment
  let padIdx = 0;
  while (vocab.length < 512) {
    vocab.push(`<resv_${padIdx++}>`);
  }

  return new SentencePieceBpeTokenizer({ vocab, merges, bosId: 1, eosId: 2, unkId: 0 });
}
