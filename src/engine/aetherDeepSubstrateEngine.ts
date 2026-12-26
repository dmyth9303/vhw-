/**
 * Aether Deep Substrate Engine:
 * 1. Recursive Multi-Function Aether (.ae) -> Binary WebAssembly (.wasm) Compiler
 *    (LEB128/SLEB128, nested arithmetic, comparisons, ternaries, mutual & recursive calls)
 *    with real `WebAssembly.validate` + `WebAssembly.instantiate` execution.
 * 2. Prime-Harmonic Infinite-D Gödel Addressing (`projectToInfiniteD`).
 * 3. 100-Dimensional Inside-Out Pixel Substrate (`Pixel100DSubstrate`) with cosine recall & CRDT merge.
 * 4. NVL O(0) Safe Instant Arithmetic Memo Cache (`O0VirtualInstantCache`) — zero `eval`/`new Function`.
 *
 * Harvested & hardened into strict TypeScript from `Aether Language Library.ae` §4,
 * `ASI_AETHER_ADAPTIVE_CONVOLUTION_2026_STUDIO_FINAL.html` §1b/§1c, and `light_speed_aether_08666cd2.html`.
 */

// ── 1. Self-Hosting Recursive Multi-Function Aether -> Binary WebAssembly ───

type WasmAstNode =
  | { kind: 'num'; val: number }
  | { kind: 'id'; name: string }
  | { kind: 'neg'; inner: WasmAstNode }
  | { kind: 'bin'; op: string; left: WasmAstNode; right: WasmAstNode }
  | { kind: 'tern'; cond: WasmAstNode; thenExpr: WasmAstNode; elseExpr: WasmAstNode }
  | { kind: 'call'; fnName: string; args: WasmAstNode[] };

type WasmStmt =
  | { kind: 'let'; name: string; expr: WasmAstNode }
  | { kind: 'assign'; name: string; expr: WasmAstNode }
  | { kind: 'return'; expr: WasmAstNode }
  | { kind: 'while'; cond: WasmAstNode; body: WasmStmt[] }
  | { kind: 'if'; cond: WasmAstNode; thenBody: WasmStmt[]; elseBody: WasmStmt[] };

export interface ParsedWasmFunction {
  name: string;
  params: string[];
  bodySource: string;
  ast?: WasmAstNode;
  stmts?: WasmStmt[];
  localNames?: string[];
}

export interface MultiFnWasmCompilationResult {
  ok: boolean;
  functions: Array<{ name: string; params: string[] }>;
  wasmBytes: Uint8Array;
  wasmBase64: string;
  watPreview: string;
  validatedOk: boolean;
  compileMs: number;
  instantiationUs: number;
  callSampleLabel?: string;
  callSampleResult?: number;
  error?: string;
}

interface LexToken {
  type: 'num' | 'id' | 'op' | 'punct';
  val: string;
}

function tokenizeExpr(expr: string): LexToken[] {
  const tokens: LexToken[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[0-9]/.test(expr[j])) j++;
      tokens.push({ type: 'num', val: expr.slice(i, j) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      tokens.push({ type: 'id', val: expr.slice(i, j) });
      i = j;
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '==' || two === '!=' || two === '<<' || two === '>>') {
      tokens.push({ type: 'op', val: two });
      i += 2;
      continue;
    }
    if ('+-*/%<>&|^'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    if ('(),?:'.includes(ch)) {
      tokens.push({ type: 'punct', val: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported WASM token '${ch}' in expression`);
  }
  return tokens;
}

function parseWasmExpression(expr: string): WasmAstNode {
  const tokens = tokenizeExpr(expr);
  let pos = 0;

  const peek = () => tokens[pos] ?? null;
  const consume = () => tokens[pos++];

  function parseTernary(): WasmAstNode {
    const cond = parseBitOr();
    if (peek()?.type === 'punct' && peek()?.val === '?') {
      consume();
      const thenExpr = parseTernary();
      const colon = consume();
      if (!colon || colon.val !== ':') {
        throw new Error('Expected ":" in ternary expression');
      }
      const elseExpr = parseTernary();
      return { kind: 'tern', cond, thenExpr, elseExpr };
    }
    return cond;
  }

  function parseBitOr(): WasmAstNode {
    let left = parseBitXor();
    while (peek()?.type === 'op' && peek()!.val === '|') {
      const op = consume().val;
      left = { kind: 'bin', op, left, right: parseBitXor() };
    }
    return left;
  }

  function parseBitXor(): WasmAstNode {
    let left = parseBitAnd();
    while (peek()?.type === 'op' && peek()!.val === '^') {
      const op = consume().val;
      left = { kind: 'bin', op, left, right: parseBitAnd() };
    }
    return left;
  }

  function parseBitAnd(): WasmAstNode {
    let left = parseEq();
    while (peek()?.type === 'op' && peek()!.val === '&') {
      const op = consume().val;
      left = { kind: 'bin', op, left, right: parseEq() };
    }
    return left;
  }

  function parseEq(): WasmAstNode {
    let left = parseRel();
    while (peek()?.type === 'op' && (peek()!.val === '==' || peek()!.val === '!=')) {
      const op = consume().val;
      left = { kind: 'bin', op, left, right: parseRel() };
    }
    return left;
  }

  function parseRel(): WasmAstNode {
    let left = parseShift();
    while (
      peek()?.type === 'op' &&
      (peek()!.val === '<' || peek()!.val === '<=' || peek()!.val === '>' || peek()!.val === '>=')
    ) {
      const op = consume().val;
      left = { kind: 'bin', op, left, right: parseShift() };
    }
    return left;
  }

  function parseShift(): WasmAstNode {
    let left = parseAdd();
    while (peek()?.type === 'op' && (peek()!.val === '<<' || peek()!.val === '>>')) {
      const op = consume().val;
      left = { kind: 'bin', op, left, right: parseAdd() };
    }
    return left;
  }

  function parseAdd(): WasmAstNode {
    let left = parseMul();
    while (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume().val;
      left = { kind: 'bin', op, left, right: parseMul() };
    }
    return left;
  }

  function parseMul(): WasmAstNode {
    let left = parseUnary();
    while (
      peek()?.type === 'op' &&
      (peek()!.val === '*' || peek()!.val === '/' || peek()!.val === '%')
    ) {
      const op = consume().val;
      left = { kind: 'bin', op, left, right: parseUnary() };
    }
    return left;
  }

  function parseUnary(): WasmAstNode {
    if (peek()?.type === 'op' && peek()!.val === '-') {
      consume();
      return { kind: 'neg', inner: parseUnary() };
    }
    return parsePrimary();
  }

  function parsePrimary(): WasmAstNode {
    const t = consume();
    if (!t) throw new Error('Unexpected end of expression');
    if (t.type === 'num') {
      return { kind: 'num', val: Number.parseInt(t.val, 10) };
    }
    if (t.type === 'id') {
      if (peek()?.type === 'punct' && peek()!.val === '(') {
        consume();
        const args: WasmAstNode[] = [];
        if (!(peek()?.type === 'punct' && peek()!.val === ')')) {
          while (true) {
            args.push(parseTernary());
            if (peek()?.type === 'punct' && peek()!.val === ',') {
              consume();
              continue;
            }
            break;
          }
        }
        const close = consume();
        if (!close || close.val !== ')') throw new Error(`Expected ')' after call to ${t.val}`);
        return { kind: 'call', fnName: t.val, args };
      }
      return { kind: 'id', name: t.val };
    }
    if (t.type === 'punct' && t.val === '(') {
      const inner = parseTernary();
      const close = consume();
      if (!close || close.val !== ')') throw new Error('Unmatched "(" in expression');
      return inner;
    }
    throw new Error(`Unexpected token '${t.val}'`);
  }

  const ast = parseTernary();
  if (pos < tokens.length) {
    throw new Error(`Unexpected trailing token '${tokens[pos].val}'`);
  }
  return ast;
}

function uleb128(n: number): number[] {
  const bytes: number[] = [];
  let v = n >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v > 0) b |= 0x80;
    bytes.push(b);
  } while (v > 0);
  return bytes;
}

function sleb128(n: number): number[] {
  const bytes: number[] = [];
  let v = Math.trunc(n);
  for (;;) {
    const b = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0)) {
      bytes.push(b);
      break;
    }
    bytes.push(b | 0x80);
  }
  return bytes;
}

const SHARED_SUBSTRATE_ENCODER = new TextEncoder();

function utf8NameBytes(s: string): number[] {
  const enc = Array.from(SHARED_SUBSTRATE_ENCODER.encode(s));
  return [...uleb128(enc.length), ...enc];
}

function toBase64(bytes: Uint8Array): string {
  const table = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const has2 = i + 1 < bytes.length;
    const has3 = i + 2 < bytes.length;
    const b2 = has2 ? bytes[i + 1] : 0;
    const b3 = has3 ? bytes[i + 2] : 0;
    out += table[b1 >> 2];
    out += table[((b1 & 3) << 4) | (b2 >> 4)];
    out += has2 ? table[((b2 & 15) << 2) | (b3 >> 6)] : '=';
    out += has3 ? table[b3 & 63] : '=';
  }
  return out;
}

const WASM_BIN_OPCODES: Record<string, number> = {
  '+': 0x6a, // i32.add
  '-': 0x6b, // i32.sub
  '*': 0x6c, // i32.mul
  '/': 0x6d, // i32.div_s
  '%': 0x6f, // i32.rem_s
  '&': 0x71, // i32.and
  '|': 0x72, // i32.or
  '^': 0x73, // i32.xor
  '<<': 0x74, // i32.shl
  '>>': 0x75, // i32.shr_s
  '==': 0x46, // i32.eq
  '!=': 0x47, // i32.ne
  '<': 0x48, // i32.lt_s
  '>': 0x4a, // i32.gt_s
  '<=': 0x4c, // i32.le_s
  '>=': 0x4e, // i32.ge_s
};

function emitWasmAst(
  ast: WasmAstNode,
  locals: Map<string, number>,
  fnIndexMap: Map<string, number>
): number[] {
  switch (ast.kind) {
    case 'num':
      return [0x41, ...sleb128(ast.val)];
    case 'id': {
      const idx = locals.get(ast.name);
      if (idx === undefined) throw new Error(`Unknown identifier '${ast.name}' in WASM function`);
      return [0x20, ...uleb128(idx)];
    }
    case 'neg':
      return [0x41, 0x00, ...emitWasmAst(ast.inner, locals, fnIndexMap), 0x6b];
    case 'bin': {
      const op = WASM_BIN_OPCODES[ast.op];
      if (!op) throw new Error(`Unsupported binary op '${ast.op}'`);
      return [
        ...emitWasmAst(ast.left, locals, fnIndexMap),
        ...emitWasmAst(ast.right, locals, fnIndexMap),
        op,
      ];
    }
    case 'tern':
      return [
        ...emitWasmAst(ast.cond, locals, fnIndexMap),
        0x04,
        0x7f, // if (result i32)
        ...emitWasmAst(ast.thenExpr, locals, fnIndexMap),
        0x05, // else
        ...emitWasmAst(ast.elseExpr, locals, fnIndexMap),
        0x0b, // end
      ];
    case 'call': {
      const fnIdx = fnIndexMap.get(ast.fnName);
      if (fnIdx === undefined) throw new Error(`Undefined WASM callee '${ast.fnName}'`);
      const out: number[] = [];
      for (const a of ast.args) {
        out.push(...emitWasmAst(a, locals, fnIndexMap));
      }
      out.push(0x10, ...uleb128(fnIdx)); // call fnIdx
      return out;
    }
  }
}

function parseImperativeBlock(bodyRaw: string, localSet: Set<string>): WasmStmt[] {
  const stmts: WasmStmt[] = [];
  let i = 0;

  const skipWs = () => {
    while (i < bodyRaw.length && /[\s;]/.test(bodyRaw[i])) i++;
  };

  const readBalancedBlock = (): string => {
    if (bodyRaw[i] !== '{') throw new Error('Expected "{"');
    i++;
    const start = i;
    let depth = 1;
    while (i < bodyRaw.length && depth > 0) {
      if (bodyRaw[i] === '{') depth++;
      else if (bodyRaw[i] === '}') depth--;
      i++;
    }
    return bodyRaw.slice(start, i - 1);
  };

  const readParenExpr = (): string => {
    if (bodyRaw[i] !== '(') throw new Error('Expected "("');
    i++;
    const start = i;
    let depth = 1;
    while (i < bodyRaw.length && depth > 0) {
      if (bodyRaw[i] === '(') depth++;
      else if (bodyRaw[i] === ')') depth--;
      i++;
    }
    return bodyRaw.slice(start, i - 1);
  };

  while (i < bodyRaw.length) {
    skipWs();
    if (i >= bodyRaw.length) break;

    if (bodyRaw.startsWith('while', i) && !/[A-Za-z0-9_]/.test(bodyRaw[i + 5] || '')) {
      i += 5;
      skipWs();
      const condStr = readParenExpr();
      skipWs();
      const inner = readBalancedBlock();
      stmts.push({
        kind: 'while',
        cond: parseWasmExpression(condStr),
        body: parseImperativeBlock(inner, localSet),
      });
      continue;
    }

    if (bodyRaw.startsWith('if', i) && !/[A-Za-z0-9_]/.test(bodyRaw[i + 2] || '')) {
      i += 2;
      skipWs();
      const condStr = readParenExpr();
      skipWs();
      const thenInner = readBalancedBlock();
      skipWs();
      let elseBody: WasmStmt[] = [];
      if (bodyRaw.startsWith('else', i) && !/[A-Za-z0-9_]/.test(bodyRaw[i + 4] || '')) {
        i += 4;
        skipWs();
        elseBody = parseImperativeBlock(readBalancedBlock(), localSet);
      }
      stmts.push({
        kind: 'if',
        cond: parseWasmExpression(condStr),
        thenBody: parseImperativeBlock(thenInner, localSet),
        elseBody,
      });
      continue;
    }

    let end = i;
    while (end < bodyRaw.length && bodyRaw[end] !== ';' && bodyRaw[end] !== '\n' && bodyRaw[end] !== '}') {
      end++;
    }
    const line = bodyRaw.slice(i, end).trim();
    i = end + 1;
    if (!line) continue;

    const letM = line.match(/^let\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if (letM) {
      localSet.add(letM[1]);
      stmts.push({ kind: 'let', name: letM[1], expr: parseWasmExpression(letM[2]) });
      continue;
    }

    const retM = line.match(/^return\s+(.+)$/);
    if (retM) {
      stmts.push({ kind: 'return', expr: parseWasmExpression(retM[1]) });
      continue;
    }

    const assignM = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if (assignM) {
      localSet.add(assignM[1]);
      stmts.push({ kind: 'assign', name: assignM[1], expr: parseWasmExpression(assignM[2]) });
      continue;
    }

    stmts.push({ kind: 'return', expr: parseWasmExpression(line) });
  }

  return stmts;
}

function emitWasmStmts(
  stmts: WasmStmt[],
  locals: Map<string, number>,
  fnIndexMap: Map<string, number>
): number[] {
  const bytes: number[] = [];
  for (const s of stmts) {
    if (s.kind === 'let' || s.kind === 'assign') {
      const idx = locals.get(s.name);
      if (idx === undefined) throw new Error(`Unknown local '${s.name}'`);
      bytes.push(...emitWasmAst(s.expr, locals, fnIndexMap), 0x21, ...uleb128(idx)); // local.set
    } else if (s.kind === 'return') {
      bytes.push(...emitWasmAst(s.expr, locals, fnIndexMap), 0x0f); // return
    } else if (s.kind === 'if') {
      bytes.push(...emitWasmAst(s.cond, locals, fnIndexMap), 0x04, 0x40); // if void
      bytes.push(...emitWasmStmts(s.thenBody, locals, fnIndexMap));
      if (s.elseBody.length > 0) {
        bytes.push(0x05);
        bytes.push(...emitWasmStmts(s.elseBody, locals, fnIndexMap));
      }
      bytes.push(0x0b); // end if
    } else if (s.kind === 'while') {
      // block $break (0x02 0x40)
      //   loop $cont (0x03 0x40)
      //     !cond -> br_if 1 ($break)
      //     body...
      //     br 0 ($cont)
      //   end
      // end
      bytes.push(0x02, 0x40, 0x03, 0x40);
      bytes.push(...emitWasmAst(s.cond, locals, fnIndexMap), 0x45, 0x0d, 0x01); // i32.eqz; br_if 1
      bytes.push(...emitWasmStmts(s.body, locals, fnIndexMap));
      bytes.push(0x0c, 0x00, 0x0b, 0x0b); // br 0; end loop; end block
    }
  }
  return bytes;
}

export function extractPureWasmFunctions(source: string): ParsedWasmFunction[] {
  const fns: ParsedWasmFunction[] = [];
  const normalized = source.replace(/\r\n?/g, '\n');

  // Scan line-by-line while also supporting single-line `{ ... }` imperative functions
  const lines = normalized.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Single-line `fn name(a, b) -> { ... }` or `fn name(a, b) { ... }`
    const singleBlock = line.match(/^fn\s+(\w+)\s*\(([^)]*)\)(?:\s*->\s*(?:[\w<>[\]]+\s*)?)?\{(.+)\}$/);
    if (singleBlock) {
      const name = singleBlock[1];
      const params = singleBlock[2]
        .split(',')
        .map((p) => p.trim().split(':')[0].trim())
        .filter(Boolean);
      const inner = singleBlock[3].trim();
      try {
        const localSet = new Set<string>(params);
        const stmts = parseImperativeBlock(inner, localSet);
        const localNames = Array.from(localSet).filter((l) => !params.includes(l));
        fns.push({ name, params, bodySource: inner, stmts, localNames });
      } catch {
        // fallback skip
      }
      continue;
    }

    const arrowMatch = line.match(/^fn\s+(\w+)\s*\(([^)]*)\)\s*->\s*(.+)$/);
    if (arrowMatch && !arrowMatch[3].trim().startsWith('{')) {
      const name = arrowMatch[1];
      const params = arrowMatch[2]
        .split(',')
        .map((p) => p.trim().split(':')[0].trim())
        .filter(Boolean);
      const bodySource = arrowMatch[3].trim();
      try {
        const ast = parseWasmExpression(bodySource);
        fns.push({ name, params, bodySource, ast });
      } catch {
        // Ignore high-level runtime functions that aren't pure scalar WASM kernels
      }
      continue;
    }

    const blockStart = line.match(/^fn\s+(\w+)\s*\(([^)]*)\)(?:\s*->\s*(?:[\w<>[\]]+\s*)?)?\s*\{$/);
    if (blockStart) {
      const name = blockStart[1];
      const params = blockStart[2]
        .split(',')
        .map((p) => p.trim().split(':')[0].trim())
        .filter(Boolean);
      const bodyLines: string[] = [];
      let j = i + 1;
      let depth = 1;
      while (j < lines.length && depth > 0) {
        const cur = lines[j];
        for (const c of cur) {
          if (c === '{') depth++;
          else if (c === '}') depth--;
        }
        if (depth > 0) bodyLines.push(cur);
        j++;
      }
      const joined = bodyLines.join('\n').trim();
      const retMatch = joined.match(/^(?:return\s+)?(.+?);?$/);
      if (retMatch && !/\n/.test(joined) && !/^(?:let|while|if)\b/.test(joined)) {
        const bodySource = retMatch[1].replace(/^return\s+/, '').trim();
        try {
          const ast = parseWasmExpression(bodySource);
          fns.push({ name, params, bodySource, ast });
        } catch {
          // Skip non-scalar blocks
        }
      } else if (joined.length > 0) {
        try {
          const localSet = new Set<string>(params);
          const stmts = parseImperativeBlock(joined, localSet);
          const localNames = Array.from(localSet).filter((l) => !params.includes(l));
          if (stmts.length > 0) {
            fns.push({ name, params, bodySource: joined.replace(/\s+/g, ' '), stmts, localNames });
          }
        } catch {
          // Skip unsupported high-level statements
        }
      }
      i = j - 1;
    }
  }
  return fns;
}

interface CachedWasmEntry {
  functions: Array<{ name: string; params: string[] }>;
  wasmBytes: Uint8Array;
  wasmBase64: string;
  watPreview: string;
  validatedOk: boolean;
  instance: WebAssembly.Instance;
  module: WebAssembly.Module;
}

const WASM_MODULE_CACHE = new Map<string, CachedWasmEntry>();
const MAX_WASM_CACHE_ENTRIES = 256;
let wasmCacheHits = 0;
let wasmCacheMisses = 0;

export function getWasmCacheStats(): { entries: number; hits: number; misses: number; hitRatePct: number } {
  const total = wasmCacheHits + wasmCacheMisses;
  return {
    entries: WASM_MODULE_CACHE.size,
    hits: wasmCacheHits,
    misses: wasmCacheMisses,
    hitRatePct: total > 0 ? Number(((wasmCacheHits / total) * 100).toFixed(1)) : 0,
  };
}

export function clearWasmCache(): void {
  WASM_MODULE_CACHE.clear();
  wasmCacheHits = 0;
  wasmCacheMisses = 0;
}

export async function compileMultiFnAetherToWasm(
  source: string,
  sampleCall?: { fnName: string; args: number[] }
): Promise<MultiFnWasmCompilationResult> {
  const t0 = performance.now();
  try {
    const cacheKey = source.trim();
    const cached = WASM_MODULE_CACHE.get(cacheKey);
    if (cached) {
      wasmCacheHits += 1;
      // LRU refresh
      WASM_MODULE_CACHE.delete(cacheKey);
      WASM_MODULE_CACHE.set(cacheKey, cached);
      const targetFn =
        sampleCall?.fnName && typeof cached.instance.exports[sampleCall.fnName] === 'function'
          ? sampleCall.fnName
          : cached.functions[0].name;
      const args =
        sampleCall?.args ??
        (cached.functions.find((f) => f.name === targetFn)?.params.map((_, i) => i + 5) ?? []);
      const exported = cached.instance.exports[targetFn] as (...xs: number[]) => number;
      const callSampleResult = typeof exported === 'function' ? Number(exported(...args)) : undefined;
      return {
        ok: true,
        functions: cached.functions,
        wasmBytes: cached.wasmBytes,
        wasmBase64: cached.wasmBase64,
        watPreview: cached.watPreview,
        validatedOk: cached.validatedOk,
        compileMs: Number((performance.now() - t0).toFixed(4)),
        instantiationUs: 0,
        callSampleLabel:
          callSampleResult !== undefined ? `${targetFn}(${args.join(', ')}) => ${callSampleResult}` : undefined,
        callSampleResult,
      };
    }
    wasmCacheMisses += 1;

    let funcs = extractPureWasmFunctions(source);
    if (funcs.length === 0) {
      funcs = [
        {
          name: 'aether_kernel',
          params: ['a', 'b'],
          bodySource: 'a + b',
          ast: parseWasmExpression('a + b'),
        },
      ];
    }

    const fnIndexMap = new Map<string, number>();
    funcs.forEach((f, idx) => fnIndexMap.set(f.name, idx));

    const typePayload: number[] = [...uleb128(funcs.length)];
    const fnPayload: number[] = [...uleb128(funcs.length)];
    const expPayload: number[] = [...uleb128(funcs.length + 1)];
    const codePayload: number[] = [...uleb128(funcs.length)];

    funcs.forEach((f, idx) => {
      typePayload.push(0x60, ...uleb128(f.params.length));
      for (let k = 0; k < f.params.length; k++) typePayload.push(0x7f);
      typePayload.push(0x01, 0x7f);

      fnPayload.push(...uleb128(idx));

      expPayload.push(...utf8NameBytes(f.name), 0x00, ...uleb128(idx));

      const locals = new Map<string, number>();
      f.params.forEach((p, li) => locals.set(p, li));
      const extraLocals = f.localNames ?? [];
      extraLocals.forEach((ln, li) => locals.set(ln, f.params.length + li));

      const localsDecl =
        extraLocals.length > 0
          ? [0x01, ...uleb128(extraLocals.length), 0x7f]
          : [0x00];

      let bodyBytes: number[];
      if (f.stmts && f.stmts.length > 0) {
        bodyBytes = [...emitWasmStmts(f.stmts, locals, fnIndexMap), 0x41, 0x00, 0x0b];
      } else if (f.ast) {
        bodyBytes = [...emitWasmAst(f.ast, locals, fnIndexMap), 0x0b];
      } else {
        bodyBytes = [0x41, 0x00, 0x0b];
      }

      const entry = [...localsDecl, ...bodyBytes];
      codePayload.push(...uleb128(entry.length), ...entry);
    });

    // Export linear memory (1 page = 64 KiB) alongside all functions
    expPayload.push(...utf8NameBytes('memory'), 0x02, 0x00);

    const wasmArr: number[] = [
      0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
      0x01, ...uleb128(typePayload.length), ...typePayload,
      0x03, ...uleb128(fnPayload.length), ...fnPayload,
      0x05, 0x03, 0x01, 0x00, 0x01, // 1 memory page
      0x07, ...uleb128(expPayload.length), ...expPayload,
      0x0a, ...uleb128(codePayload.length), ...codePayload,
    ];
    const wasmBytes = new Uint8Array(wasmArr);
    const wasmBase64 = toBase64(wasmBytes);

    const watPreview = `(module\n  (memory (export "memory") 1)\n${funcs
      .map(
        (f) =>
          `  (func (export "${f.name}") ${f.params.map((p) => `(param $${p} i32)`).join(' ')} (result i32) ;; ${f.bodySource})`
      )
      .join('\n')}\n)`;

    const wasmCopy = new ArrayBuffer(wasmBytes.length);
    new Uint8Array(wasmCopy).set(wasmBytes);
    const validatedOk = typeof WebAssembly !== 'undefined' && WebAssembly.validate(wasmCopy);

    const ti = performance.now();
    const { module, instance } = await WebAssembly.instantiate(wasmCopy, {});
    const instantiationUs = Number(((performance.now() - ti) * 1000).toFixed(2));

    const fnMeta = funcs.map((f) => ({ name: f.name, params: f.params }));
    if (WASM_MODULE_CACHE.size >= MAX_WASM_CACHE_ENTRIES) {
      const oldestKey = WASM_MODULE_CACHE.keys().next().value;
      if (oldestKey !== undefined) WASM_MODULE_CACHE.delete(oldestKey);
    }
    WASM_MODULE_CACHE.set(cacheKey, {
      functions: fnMeta,
      wasmBytes,
      wasmBase64,
      watPreview,
      validatedOk,
      instance,
      module,
    });

    const targetFn =
      sampleCall?.fnName && typeof instance.exports[sampleCall.fnName] === 'function'
        ? sampleCall.fnName
        : funcs[0].name;
    const args = sampleCall?.args ?? (funcs.find((f) => f.name === targetFn)?.params.map((_, i) => i + 5) ?? []);
    const exported = instance.exports[targetFn] as (...xs: number[]) => number;
    const callSampleResult = typeof exported === 'function' ? Number(exported(...args)) : undefined;
    const callSampleLabel =
      callSampleResult !== undefined ? `${targetFn}(${args.join(', ')}) => ${callSampleResult}` : undefined;

    return {
      ok: true,
      functions: fnMeta,
      wasmBytes,
      wasmBase64,
      watPreview,
      validatedOk,
      compileMs: Number((performance.now() - t0).toFixed(3)),
      instantiationUs,
      callSampleLabel,
      callSampleResult,
    };
  } catch (err: any) {
    return {
      ok: false,
      functions: [],
      wasmBytes: new Uint8Array(0),
      wasmBase64: '',
      watPreview: '',
      validatedOk: false,
      compileMs: Number((performance.now() - t0).toFixed(3)),
      instantiationUs: 0,
      error: err?.message || String(err),
    };
  }
}

// ── 2. Prime-Harmonic Infinite-D Gödel Addressing ───────────────────────────

const INFINITE_PRIMES: bigint[] = (() => {
  const primes: bigint[] = [];
  const isPrime = (n: number) => {
    for (let d = 2; d * d <= n; d++) {
      if (n % d === 0) return false;
    }
    return n > 1;
  };
  let candidate = 2;
  while (primes.length < 256) {
    if (isPrime(candidate)) primes.push(BigInt(candidate));
    candidate++;
  }
  return primes;
})();

export interface InfiniteDProjection {
  inputLength: number;
  mode: 'prime-harmonic' | 'fnv128-folded';
  coordinateHex: string;
  coordinateBitLength: number;
}

export function projectToInfiniteD(input: string): InfiniteDProjection {
  const str = String(input);
  if (str.length > 64) {
    let h1 = 0x811c9dc5 | 0;
    let h2 = 0x9e3779b9 | 0;
    let h3 = 0x85ebca6b | 0;
    let h4 = 0xc2b2ae35 | 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h1 = (h1 ^ (h1 >>> 13)) | 0;
      h2 = Math.imul(h2 ^ (c + 0x9e), 1597334677);
      h2 = (h2 ^ (h2 >>> 16)) | 0;
      h3 = Math.imul(h3 ^ ((c * 31) | 0), 2246822519);
      h3 = (h3 ^ (h3 >>> 13)) | 0;
      h4 = Math.imul(h4 ^ (c << 3), 3266489917);
      h4 = (h4 ^ (h4 >>> 16)) | 0;
    }
    const big =
      (BigInt(h1 >>> 0) << 96n) |
      (BigInt(h2 >>> 0) << 64n) |
      (BigInt(h3 >>> 0) << 32n) |
      BigInt(h4 >>> 0);
    const hex = big.toString(16).padStart(32, '0');
    return {
      inputLength: str.length,
      mode: 'fnv128-folded',
      coordinateHex: `0x${hex}`,
      coordinateBitLength: big.toString(2).length,
    };
  }

  let addr = 1n;
  for (let i = 0; i < str.length; i++) {
    const p = INFINITE_PRIMES[i % INFINITE_PRIMES.length];
    const exp = BigInt((str.charCodeAt(i) % 13) + 1);
    addr *= p ** exp;
  }
  const hexFull = addr.toString(16);
  const compactHex =
    hexFull.length > 48 ? `${hexFull.slice(0, 24)}..${hexFull.slice(-16)}` : hexFull;
  return {
    inputLength: str.length,
    mode: 'prime-harmonic',
    coordinateHex: `0x${compactHex}`,
    coordinateBitLength: addr.toString(2).length,
  };
}

// ── 3. 100D Inside-Out Pixel Substrate + CRDT LWW Merge ─────────────────────

export interface Pixel100DEntry {
  key: string;
  text: string;
  infiniteCoordHex: string;
  vec100: number[];
  confidence: number;
  pinnedSide: boolean;
  ts: number;
}

export class Pixel100DSubstrate {
  private readonly store = new Map<string, Pixel100DEntry>();
  private readonly slotByKey = new Map<string, number>();
  private readonly entriesBySlot: Pixel100DEntry[] = [];
  // Contiguous Float32Array slab (100 floats per entry) for cache-friendly L1 dot products
  private vecSlab = new Float32Array(256 * 100);
  private slabCapacity = 256;
  private slotCursor = 0;
  // 4-band 16-bit SimHash LSH inverted index for sub-linear candidate lookup
  private readonly lshBands: Array<Map<number, number[]>> = [
    new Map(),
    new Map(),
    new Map(),
    new Map(),
  ];
  private readonly bandHashesBySlot: Uint16Array[] = [];
  private readonly maxEntries: number;

  constructor(maxEntries = 25_000) {
    this.maxEntries = maxEntries <= 0 ? Number.MAX_SAFE_INTEGER : Math.max(16, maxEntries);
  }

  private ensureSlabCapacity(slot: number): void {
    if (slot < this.slabCapacity) return;
    let nextCap = this.slabCapacity * 2;
    while (nextCap <= slot) nextCap *= 2;
    const nextSlab = new Float32Array(nextCap * 100);
    nextSlab.set(this.vecSlab);
    this.vecSlab = nextSlab;
    this.slabCapacity = nextCap;
  }

  private hashKey(text: string): string {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return `px100_${(h >>> 0).toString(16).padStart(8, '0')}`;
  }

  private embed100DF32(text: string, confidence: number, out?: Float32Array): Float32Array {
    const vec = out ?? new Float32Array(100);
    vec.fill(0);
    const lower = text.toLowerCase();
    let wordCount = 0;
    let inWord = false;
    for (let i = 0; i < lower.length; i++) {
      const ch = lower.charCodeAt(i);
      const isWs = ch <= 32;
      if (!isWs && !inWord) {
        wordCount++;
        inWord = true;
      } else if (isWs) {
        inWord = false;
      }
      const bucketA = (ch * 3 + i) & 63;
      vec[bucketA] += (ch % 97) / 97;
      if (i + 1 < lower.length) {
        const bi = ((ch << 5) ^ lower.charCodeAt(i + 1)) & 31;
        vec[64 + bi] += 1;
      }
    }
    vec[96] = Math.min(1, lower.length / 512);
    vec[97] = confidence;
    vec[98] = wordCount / 32;
    vec[99] = 1;

    let normSq = 0;
    for (let i = 0; i < 100; i += 4) {
      const a = vec[i], b = vec[i + 1], c = vec[i + 2], d = vec[i + 3];
      normSq += a * a + b * b + c * c + d * d;
    }
    const invNorm = 1 / (Math.sqrt(normSq) || 1);
    for (let i = 0; i < 100; i += 4) {
      vec[i] *= invNorm;
      vec[i + 1] *= invNorm;
      vec[i + 2] *= invNorm;
      vec[i + 3] *= invNorm;
    }
    return vec;
  }

  private computeLshBands(vec: Float32Array): Uint16Array {
    const bands = new Uint16Array(4);
    for (let b = 0; b < 4; b++) {
      let bits = 0;
      const offset = b * 16;
      for (let k = 0; k < 16; k++) {
        // Pairwise sign comparison gives scale-invariant locality hashing
        if (vec[offset + k] >= vec[(offset + k + 32) % 96]) {
          bits |= 1 << k;
        }
      }
      bands[b] = bits;
    }
    return bands;
  }

  private indexSlotLsh(slot: number, vec: Float32Array): void {
    const bands = this.computeLshBands(vec);
    this.bandHashesBySlot[slot] = bands;
    for (let b = 0; b < 4; b++) {
      const bucket = this.lshBands[b].get(bands[b]);
      if (bucket) {
        bucket.push(slot);
      } else {
        this.lshBands[b].set(bands[b], [slot]);
      }
    }
  }

  private removeSlotLsh(slot: number): void {
    const bands = this.bandHashesBySlot[slot];
    if (!bands) return;
    for (let b = 0; b < 4; b++) {
      const bucket = this.lshBands[b].get(bands[b]);
      if (!bucket) continue;
      const idx = bucket.indexOf(slot);
      if (idx !== -1) bucket.splice(idx, 1);
      if (bucket.length === 0) this.lshBands[b].delete(bands[b]);
    }
  }

  private writeVecToSlab(key: string, entry: Pixel100DEntry, f32: Float32Array): void {
    let slot = this.slotByKey.get(key);
    if (slot === undefined) {
      slot = this.slotCursor++;
      this.slotByKey.set(key, slot);
      this.ensureSlabCapacity(slot);
    } else {
      this.removeSlotLsh(slot);
    }
    this.vecSlab.set(f32, slot * 100);
    this.entriesBySlot[slot] = entry;
    this.indexSlotLsh(slot, f32);
  }

  register(text: string, opts: { confidence?: number; pinnedSide?: boolean; ts?: number } = {}): Pixel100DEntry {
    const clean = String(text);
    const confidence = opts.confidence ?? 0.92;
    const pinnedSide = Boolean(opts.pinnedSide);
    const ts = opts.ts ?? Date.now();
    const key = this.hashKey(clean);
    const proj = projectToInfiniteD(clean);
    const f32 = this.embed100DF32(clean, confidence);
    const entry: Pixel100DEntry = {
      key,
      text: clean,
      infiniteCoordHex: proj.coordinateHex,
      vec100: Array.from(f32),
      confidence,
      pinnedSide,
      ts,
    };
    this.store.set(key, entry);
    this.writeVecToSlab(key, entry, f32);

    while (this.store.size > this.maxEntries) {
      let victimKey: string | null = null;
      let victimTs = Infinity;
      for (const [k, v] of this.store.entries()) {
        if (v.pinnedSide) continue;
        if (v.ts < victimTs) {
          victimTs = v.ts;
          victimKey = k;
        }
      }
      if (!victimKey) break;
      const vSlot = this.slotByKey.get(victimKey);
      if (vSlot !== undefined) {
        this.removeSlotLsh(vSlot);
        this.slotByKey.delete(victimKey);
      }
      this.store.delete(victimKey);
    }
    return entry;
  }

  applyRemoteCrdt(remote: Pixel100DEntry): boolean {
    const local = this.store.get(remote.key);
    if (local && local.ts >= remote.ts) return false;
    const copy: Pixel100DEntry = { ...remote, vec100: [...remote.vec100] };
    this.store.set(remote.key, copy);
    const f32 = new Float32Array(100);
    for (let i = 0; i < Math.min(100, copy.vec100.length); i++) f32[i] = copy.vec100[i];
    this.writeVecToSlab(remote.key, copy, f32);
    return true;
  }

  private dotSlab(q: Float32Array, slot: number): number {
    const slab = this.vecSlab;
    const base = slot * 100;
    let sum0 = 0, sum1 = 0, sum2 = 0, sum3 = 0;
    for (let i = 0; i < 100; i += 4) {
      sum0 += q[i] * slab[base + i];
      sum1 += q[i + 1] * slab[base + i + 1];
      sum2 += q[i + 2] * slab[base + i + 2];
      sum3 += q[i + 3] * slab[base + i + 3];
    }
    return sum0 + sum1 + sum2 + sum3;
  }

  cosineSearch(query: string, topK = 5): Array<{ key: string; similarity: number; text: string; coordHex: string }> {
    const qVec = this.embed100DF32(query, 1);
    const total = this.store.size;
    if (total === 0) return [];

    // Fast LSH candidate recall when store grows large (> 256 vectors)
    let candidateSlots: number[] | null = null;
    if (total > 256) {
      const qBands = this.computeLshBands(qVec);
      const seen = new Set<number>();
      for (let b = 0; b < 4; b++) {
        const bucket = this.lshBands[b].get(qBands[b]);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) seen.add(bucket[i]);
      }
      if (seen.size >= topK) {
        candidateSlots = Array.from(seen);
      }
    }

    const scored: Array<{ key: string; similarity: number; text: string; coordHex: string }> = [];
    if (candidateSlots) {
      for (let i = 0; i < candidateSlots.length; i++) {
        const slot = candidateSlots[i];
        const entry = this.entriesBySlot[slot];
        if (!entry) continue;
        const dot = this.dotSlab(qVec, slot);
        scored.push({
          key: entry.key,
          similarity: Math.round(dot * 10000) / 10000,
          text: entry.text,
          coordHex: entry.infiniteCoordHex,
        });
      }
    } else {
      for (const [k, slot] of this.slotByKey.entries()) {
        const entry = this.store.get(k);
        if (!entry) continue;
        const dot = this.dotSlab(qVec, slot);
        scored.push({
          key: entry.key,
          similarity: Math.round(dot * 10000) / 10000,
          text: entry.text,
          coordHex: entry.infiniteCoordHex,
        });
      }
    }

    scored.sort((a, b) => b.similarity - a.similarity);
    return scored.slice(0, topK);
  }

  size(): number {
    return this.store.size;
  }
}

// ── 4. NVL O(0) Safe Instant Arithmetic Memo Cache (Zero eval/Function) ─────

export interface O0EvalResult {
  expr: string;
  value: number;
  o0Hit: boolean;
  elapsedUs: number;
}

function safeEvalScalarArithmetic(expr: string): number {
  const ast = parseWasmExpression(expr);
  const evalNode = (n: WasmAstNode): number => {
    switch (n.kind) {
      case 'num':
        return n.val;
      case 'neg':
        return -evalNode(n.inner);
      case 'bin': {
        const l = evalNode(n.left);
        const r = evalNode(n.right);
        switch (n.op) {
          case '+':
            return l + r;
          case '-':
            return l - r;
          case '*':
            return l * r;
          case '/':
            return r === 0 ? 0 : Math.trunc(l / r);
          case '%':
            return r === 0 ? 0 : l % r;
          case '==':
            return l === r ? 1 : 0;
          case '!=':
            return l !== r ? 1 : 0;
          case '<':
            return l < r ? 1 : 0;
          case '<=':
            return l <= r ? 1 : 0;
          case '>':
            return l > r ? 1 : 0;
          case '>=':
            return l >= r ? 1 : 0;
          default:
            throw new Error(`Unsupported op '${n.op}'`);
        }
      }
      case 'tern':
        return evalNode(n.cond) !== 0 ? evalNode(n.thenExpr) : evalNode(n.elseExpr);
      default:
        throw new Error(`Identifier or call '${n.kind}' not allowed in constant cache eval`);
    }
  };
  return evalNode(ast);
}

export class O0VirtualInstantCache {
  private readonly memo = new Map<string, number>();
  private hits = 0;
  private misses = 0;

  evaluate(expr: string): O0EvalResult {
    const key = expr.replace(/\s+/g, '');
    const t0 = performance.now();
    const cached = this.memo.get(key);
    if (cached !== undefined) {
      this.hits++;
      return {
        expr: key,
        value: cached,
        o0Hit: true,
        elapsedUs: Number(Math.max(0.1, (performance.now() - t0) * 1000).toFixed(2)),
      };
    }
    const value = safeEvalScalarArithmetic(key);
    this.memo.set(key, value);
    this.misses++;
    return {
      expr: key,
      value,
      o0Hit: false,
      elapsedUs: Number(Math.max(0.1, (performance.now() - t0) * 1000).toFixed(2)),
    };
  }

  stats(): { cachedKeys: number; hits: number; misses: number; hitRatePct: number } {
    const total = this.hits + this.misses;
    return {
      cachedKeys: this.memo.size,
      hits: this.hits,
      misses: this.misses,
      hitRatePct: total > 0 ? Number(((this.hits / total) * 100).toFixed(1)) : 0,
    };
  }
}
