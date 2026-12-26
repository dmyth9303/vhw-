/**
 * Universal Modality Classifier & Polyglot -> VHW Transpiler
 * Supports all file types, all data modalities, and multi-language transpilation
 * directly into VHW pixel-superposition execution.
 */

export type FileModality =
  | 'Code'
  | 'Data'
  | 'Document'
  | 'Image / 3D'
  | 'Audio / Video'
  | 'Binary / Weights';

export type PolyglotLang =
  | 'vhw'
  | 'aether'
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'rust'
  | 'cpp'
  | 'go'
  | 'sql'
  | 'solidity';

export interface ModalityClassification {
  modality: FileModality;
  language?: string;
  extension: string;
}

const CODE_EXTS: Record<string, string> = {
  vhw: 'VHW',
  ae: 'Angel Aether',
  aether: 'Angel Aether',
  py: 'Python',
  js: 'JavaScript',
  mjs: 'JavaScript',
  cjs: 'JavaScript',
  jsx: 'React JSX',
  ts: 'TypeScript',
  tsx: 'React TSX',
  rs: 'Rust',
  c: 'C',
  h: 'C Header',
  cpp: 'C++',
  cc: 'C++',
  cxx: 'C++',
  hpp: 'C++ Header',
  go: 'Go',
  java: 'Java',
  kt: 'Kotlin',
  swift: 'Swift',
  cs: 'C#',
  rb: 'Ruby',
  php: 'PHP',
  sh: 'Shell',
  bash: 'Bash',
  ps1: 'PowerShell',
  sol: 'Solidity',
  sql: 'SQL',
  lua: 'Lua',
  r: 'R',
  zig: 'Zig',
  html: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  asm: 'Assembly',
  wat: 'WebAssembly Text',
};

const DATA_EXTS = new Set([
  'json',
  'jsonl',
  'yaml',
  'yml',
  'toml',
  'csv',
  'tsv',
  'xml',
  'parquet',
  'arrow',
  'ndjson',
  'ini',
  'env',
  'cfg',
  'conf',
]);

const DOC_EXTS = new Set([
  'md',
  'mdx',
  'txt',
  'rst',
  'pdf',
  'doc',
  'docx',
  'rtf',
  'tex',
  'log',
]);

const IMAGE_3D_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'bmp',
  'tiff',
  'ico',
  'svg',
  'obj',
  'stl',
  'gltf',
  'glb',
  'fbx',
  'ply',
  'usd',
  'usda',
  'usdz',
]);

const AV_EXTS = new Set([
  'wav',
  'mp3',
  'ogg',
  'flac',
  'aac',
  'm4a',
  'mp4',
  'webm',
  'mov',
  'mkv',
  'avi',
]);

export function classifyModality(
  path: string,
  mime = '',
  bytes?: Uint8Array
): ModalityClassification {
  const clean = path.split('/').pop() || path;
  const dotIdx = clean.lastIndexOf('.');
  const ext = dotIdx >= 0 ? clean.slice(dotIdx + 1).toLowerCase() : '';
  const m = mime.toLowerCase();

  if (ext && CODE_EXTS[ext]) {
    return { modality: 'Code', language: CODE_EXTS[ext], extension: ext };
  }
  if (ext && DATA_EXTS.has(ext)) {
    return { modality: 'Data', language: ext.toUpperCase(), extension: ext };
  }
  if (ext && DOC_EXTS.has(ext)) {
    return { modality: 'Document', language: ext.toUpperCase(), extension: ext };
  }
  if (ext && IMAGE_3D_EXTS.has(ext)) {
    return { modality: 'Image / 3D', language: ext.toUpperCase(), extension: ext };
  }
  if (ext && AV_EXTS.has(ext)) {
    return { modality: 'Audio / Video', language: ext.toUpperCase(), extension: ext };
  }

  // Fallback to MIME inspection
  if (m.startsWith('image/') || m.includes('model/')) {
    return { modality: 'Image / 3D', extension: ext || 'bin' };
  }
  if (m.startsWith('audio/') || m.startsWith('video/')) {
    return { modality: 'Audio / Video', extension: ext || 'bin' };
  }
  if (m.includes('json') || m.includes('csv') || m.includes('xml')) {
    return { modality: 'Data', extension: ext || 'data' };
  }
  if (m.startsWith('text/')) {
    return { modality: 'Document', extension: ext || 'txt' };
  }

  // Magic-byte sniffing for extensionless buffers
  if (bytes && bytes.length >= 4) {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return { modality: 'Image / 3D', language: 'PNG', extension: 'png' };
    }
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
      return { modality: 'Audio / Video', language: 'RIFF', extension: 'wav' };
    }
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      return { modality: 'Document', language: 'PDF', extension: 'pdf' };
    }
  }

  return {
    modality: 'Binary / Weights',
    language: ext ? ext.toUpperCase() : 'BIN',
    extension: ext || 'bin',
  };
}

export const POLYGLOT_LANGUAGES: Array<{
  id: PolyglotLang;
  label: string;
  ext: string;
}> = [
  { id: 'vhw', label: 'VHW Native (.vhw)', ext: '.vhw' },
  { id: 'aether', label: 'Angel Aether (.ae)', ext: '.ae' },
  { id: 'python', label: 'Python (.py)', ext: '.py' },
  { id: 'javascript', label: 'JavaScript (.js)', ext: '.js' },
  { id: 'typescript', label: 'TypeScript (.ts)', ext: '.ts' },
  { id: 'rust', label: 'Rust (.rs)', ext: '.rs' },
  { id: 'cpp', label: 'C / C++ (.cpp)', ext: '.cpp' },
  { id: 'go', label: 'Go (.go)', ext: '.go' },
  { id: 'sql', label: 'SQL (.sql)', ext: '.sql' },
  { id: 'solidity', label: 'Solidity (.sol)', ext: '.sol' },
];

export const POLYGLOT_SAMPLES: Record<Exclude<PolyglotLang, 'vhw'>, string> = {
  aether: `# Angel Aether (.ae) Self-Hosted Program on VHW Superposition
fn ae_universal_boot(target_name, eb_pool) {
  let pool = vstorage_mount_eb(eb_pool);
  let mem = umem(256);
  let vec = tensor(-2, -1, 0, 1, 2);
  let gpu = vec |> vhw_gpu_compute(8192);
  let tpu = vhw_tpu_attend(4096);
  let lpu = vhw_lpu_transmit(532, 18000, 2048);
  let net = vhw_lightnet_route("origin", target_name, 1550, 64);
  pixel_set(2, 4096, 8192, 2, "aether_kernel");
  print("Angel Aether [" + target_name + "] -> " + str(pool.capacityEb) + " EB | vRAM=" + str(mem.unifiedTb) + " TB");
  print("Pipeline |> GPU ops=" + str(gpu.ops) + " | vLPU=" + str(lpu.opticalTflops) + " TFLOPS | LightNet=" + str(net.bandwidthTbps) + " Tbps");
  return gpu;
}

ae_universal_boot("any-device-mesh", 512);`,
  python: `# Python executed inside VHW Superposition Lattice
def compute_superpos(layers):
  eb = vstorage_mount_eb(512)
  tb = vram_map_tb(256, 64)
  lpu = vlpu_beam(532, 16000, 1024)
  for layer in range(0, layers):
    pol = (layer % 5) - 2
    pixel_set(layer, layer * 24, layer * 12, pol, "python_kernel")
  print("Python on VHW:", eb.capacityEb, "EB | vRAM:", tb.capacityTb, "TB | vLPU:", lpu.opticalTflops, "TFLOPS")
  return lpu.opticalTflops

compute_superpos(5)`,

  javascript: `// JavaScript compiled to VHW Superposition Engine
function runPhotonicPipeline(lanes) {
  const ppu = vppu_wdm_compute(lanes, 224);
  const net = lsnet_dwdm(64, 1550, 800);
  for (let i = 0; i < 4; i++) {
    pixel_set(i, i * 32, i * 18, 2, "js_pipeline");
  }
  console.log("JS->VHW vPPU TOPS:", ppu.photonicTops, "| DWDM Tbps:", net.bandwidthTbps);
  return ppu.photonicTops;
}

runPhotonicPipeline(128);`,

  typescript: `// TypeScript typed kernel lowered to VHW
function verifyLatticeInvariant(dims: number): string {
  const proof = zk_prove("ts_lattice_safe", "seed_2026");
  const ok = zk_verify(proof.id, "ts_lattice_safe");
  pixel_set(2, 4096, 8192, 1, "ts_typed_kernel");
  console.log("TS->VHW proof:", proof.id, "verified:", ok, "dims:", dims);
  return proof.id;
}

verifyLatticeInvariant(256);`,

  rust: `// Rust ownership-safe kernel mapped to VHW Pixel Lattice
fn execute_simd_plane(bits: i64, rounds: i64) {
  let res = vhw_stress_simd(bits, rounds);
  let q = vqpu_bell(256);
  for layer in 0..4 {
    pixel_set(layer, layer * 40, layer * 20, 2, "rust_simd");
  }
  println!("Rust->VHW SIMD popcount={} | Bell={}", res.popcount, q.correlation);
}

execute_simd_plane(262144, 6);`,

  cpp: `// C++ kernel lowered to VHW Optical + BitPlane Engine
int launch_tensor_kernel(int tokens) {
  auto tpu = vtpu_attend(tokens);
  auto wg = wvgpu_kernel("cpp_cublas_superpos", 8192, 2);
  for (int i = 0; i < 4; i++) {
    pixel_set(i, i * 28, i * 14, -2, "cpp_kernel");
  }
  printf("C++->VHW vTPU ops=%d | wGPU slices=%d", tpu.totalOps, wg.slices);
  return 0;
}

launch_tensor_kernel(2048);`,

  go: `// Go concurrent mesh routine lowered to VHW
func syncMeshCluster(peers int) {
  hs := vhw_hotspot_start("VHW-GO-MESH", "6GHz+Optical")
  conn := vhw_hotspot_connect("go-worker-02", 80)
  p := port_open(9090, "GRPC", "go-mesh-svc")
  tx := port_send(9090, "GO_SYNC_PACKET")
  pixel_set(1, 512, 1024, 1, "go_mesh")
  fmt.Println("Go->VHW SSID:", hs.ssid, "peers:", conn.totalPeers, "packets:", tx.packets)
}

syncMeshCluster(4)`,

  sql: `-- SQL executed inside VHW O(1) Pixel vStorage & Vector Index
CREATE TABLE vhw_nodes (id INT, role TEXT, polarity INT);
INSERT INTO vhw_nodes VALUES (1, 'optical_core', 2);
INSERT INTO vhw_nodes VALUES (2, 'quantum_relay', 1);
SELECT * FROM vhw_nodes WHERE polarity >= 1;`,

  solidity: `// Solidity Smart Contract verified on VHW ZK + Pixel Ledger
function commitBatch(bytes32 rootHash, uint256 ebScale) public {
  let eb = vstorage_mount_eb(ebScale);
  let zk = zk_prove(rootHash, "evm_vhw_witness");
  pixel_set(0, 7777, 9999, 2, "solidity_state");
  emit BatchCommitted(eb.capacityEb, zk.id);
}

commitBatch("0xVHW_BATCH_77", 1024);`,
};

function splitTopLevelArgs(argStr: string): string[] {
  const out: string[] = [];
  let cur = '';
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (quote) {
      cur += ch;
      if (ch === '\\' && i + 1 < argStr.length) {
        cur += argStr[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function convertPrintfOrRustFmt(rawArgs: string): string {
  const parts = splitTopLevelArgs(rawArgs);
  if (parts.length <= 1) return `print(${rawArgs})`;
  let fmt = parts[0];
  const rest = parts.slice(1);
  if ((fmt.startsWith('"') && fmt.endsWith('"')) || (fmt.startsWith("'") && fmt.endsWith("'"))) {
    const inner = fmt.slice(1, -1);
    const segments = inner.split(/(\{\}|%[sdif])/g);
    const exprs: string[] = [];
    let argIdx = 0;
    for (const seg of segments) {
      if (!seg) continue;
      if (seg === '{}' || /^%[sdif]$/.test(seg)) {
        const val = rest[argIdx++] ?? '""';
        exprs.push(`str(${val})`);
      } else {
        exprs.push(JSON.stringify(seg));
      }
    }
    while (argIdx < rest.length) {
      exprs.push('" "');
      exprs.push(`str(${rest[argIdx++]})`);
    }
    return `print(${exprs.join(' + ')})`;
  }
  return `print(${parts.map((p) => `str(${p})`).join(' + " " + ')})`;
}

/**
 * Transpiles Python, JS/TS, Rust, C/C++, Go, SQL, or Solidity into valid,
 * indentation-structured VHW code targeting the pixel-superposition runtime.
 */
export function transpilePolyglotToVhw(lang: PolyglotLang, source: string): string {
  if (lang === 'vhw') return source;

  if (lang === 'aether') {
    // Angel Aether (.ae) is executed natively by the unified brace+indent parser in vhwRuntime.ts.
    // Preserving line structure ensures exact error line numbers, single-line blocks, lambdas,
    // template strings, arrow functions, comments, and semicolons all parse without distortion.
    return source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  }

  // Dedicated SQL -> VHW relational storage mapper
  if (lang === 'sql') {
    const lines = source.replace(/\r\n/g, '\n').split(';').map((s) => s.trim()).filter(Boolean);
    const out: string[] = ['# Transpiled from SQL -> VHW O(1) Pixel vStorage'];
    let rowIdx = 0;
    for (const raw of lines) {
      const st = raw.replace(/^--.*$/gm, '').trim();
      if (!st) continue;
      const createMatch = st.match(/^CREATE\s+TABLE\s+(\w+)/i);
      if (createMatch) {
        const tbl = createMatch[1];
        out.push(`vstorage_write_block("sql:schema:${tbl}", ${JSON.stringify(st)}, 1024)`);
        out.push(`pixel_set(0, 100, 100, 1, "sql_schema")`);
        out.push(`print("SQL CREATE TABLE ${tbl} -> mapped to vStorage EB schema")`);
        continue;
      }
      const insertMatch = st.match(/^INSERT\s+INTO\s+(\w+)\s+VALUES\s*\((.+)\)/i);
      if (insertMatch) {
        const tbl = insertMatch[1];
        const vals = insertMatch[2].trim();
        rowIdx++;
        out.push(`vstorage_write("sql:${tbl}:row_${rowIdx}", ${JSON.stringify(vals)})`);
        out.push(`vec_upsert("sql_${tbl}_${rowIdx}", ${JSON.stringify(`${tbl} ${vals}`)})`);
        out.push(`pixel_set(1, ${rowIdx * 32}, 256, 2, "sql_insert")`);
        out.push(`print("SQL INSERT ${tbl}#${rowIdx} -> " + str(${JSON.stringify(vals)}))`);
        continue;
      }
      const selectMatch = st.match(/^SELECT\s+(.+?)\s+FROM\s+(\w+)/i);
      if (selectMatch) {
        const tbl = selectMatch[2];
        out.push(`let hits = vec_search(${JSON.stringify(tbl)}, 5)`);
        out.push(`pixel_set(2, 512, 512, 2, "sql_select")`);
        out.push(`print("SQL SELECT FROM ${tbl} -> " + str(hits))`);
        continue;
      }
      out.push(`print("SQL EXEC: " + ${JSON.stringify(st)})`);
    }
    return out.join('\n');
  }

  const rawLines = source.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [`# Transpiled from ${lang.toUpperCase()} -> VHW Superposition IR`];
  let indentLevel = 0;
  let pyIndentStack: number[] = [0];

  const pad = () => '  '.repeat(Math.max(0, indentLevel));

  for (let i = 0; i < rawLines.length; i++) {
    const original = rawLines[i];
    const trimmed = original.trim();
    if (!trimmed) continue;

    // Normalize comments
    if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('--')) {
      out.push(`${pad()}# ${trimmed.replace(/^(\/\/|#|--)\s*/, '')}`);
      continue;
    }

    // Track Python indentation vs brace-based languages
    if (lang === 'python') {
      const leadSpaces = original.match(/^\s*/)?.[0].length ?? 0;
      while (pyIndentStack.length > 1 && leadSpaces < pyIndentStack[pyIndentStack.length - 1]) {
        pyIndentStack.pop();
      }
      if (leadSpaces > pyIndentStack[pyIndentStack.length - 1]) {
        pyIndentStack.push(leadSpaces);
      }
      indentLevel = Math.max(0, pyIndentStack.length - 1);
    } else {
      // Handle leading closing braces
      if (trimmed === '}' || trimmed === '};') {
        indentLevel = Math.max(0, indentLevel - 1);
        continue;
      }
      if (trimmed.startsWith('}')) {
        indentLevel = Math.max(0, indentLevel - 1);
      }
    }

    let line = trimmed.replace(/^}\s*/, '').replace(/;$/, '').trim();
    if (!line) continue;

    const opensBlock = line.endsWith('{') || (lang === 'python' && line.endsWith(':'));
    line = line.replace(/[\{:]+$/, '').trim();

    // Remove TypeScript/Rust/C++/Go/Solidity type annotations inside parameter lists
    const cleanParams = (pStr: string): string => {
      if (!pStr.trim()) return '';
      return pStr
        .split(',')
        .map((seg) => {
          const s = seg.trim().replace(/:\s*[^=]+$/, '');
          const tokens = s.split(/\s+/);
          return tokens[tokens.length - 1].replace(/[^a-zA-Z0-9_]/g, '');
        })
        .filter(Boolean)
        .join(', ');
    };

    // Clean common language syntax tokens to VHW equivalents
    line = line
      .replace(/console\.log\(/g, 'print(')
      .replace(/fmt\.Println\(/g, 'print(')
      .replace(/std::cout\s*<<\s*(.+)/g, (_, rest) => `print(${rest.replace(/<<\s*std::endl/g, '').replace(/<</g, '+ " " +')})`)
      .replace(/emit\s+(\w+)\((.+)\)/g, (_, ev, args) => `print("EVENT ${ev}: " + str([${args}]))`)
      .replace(/\bNone\b/g, 'nil')
      .replace(/\bnull\b|\bundefined\b/g, 'nil')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false');

    // Rust println! / C printf
    const printlnMatch = line.match(/^(?:println!|printf)\s*\((.+)\)$/);
    if (printlnMatch) {
      line = convertPrintfOrRustFmt(printlnMatch[1]);
    }

    // Function definitions: def / function / fn / func / C++ typed fn
    const fnMatch =
      line.match(/^(?:async\s+)?(?:def|function|fn|func)\s+(\w+)\s*\(([^)]*)\)(?:\s*(?:public|private|external|view|pure|returns\s*\([^)]*\)|->\s*[\w<>]+|:\s*[\w<>]+))*/i) ||
      line.match(/^(?:int|void|float|double|auto|bool|string|std::string)\s+(\w+)\s*\(([^)]*)\)$/);
    if (fnMatch) {
      const fnName = fnMatch[1];
      const params = cleanParams(fnMatch[2] || '');
      out.push(`${pad()}fn ${fnName}(${params})`);
      if (opensBlock || lang === 'python') indentLevel++;
      continue;
    }

    // For loops:
    // 1) Rust range: for x in 0..5
    const rustFor = line.match(/^for\s+(\w+)\s+in\s+(\d+)\.\.(\d+)$/);
    if (rustFor) {
      out.push(`${pad()}for ${rustFor[1]} in range(${rustFor[2]}, ${rustFor[3]})`);
      if (opensBlock) indentLevel++;
      continue;
    }
    // 2) C-style for (let/int i = A; i < B; i++)
    const cFor = line.match(/^for\s*\(\s*(?:let|mut|var|int|size_t)?\s*(\w+)\s*=\s*([^;]+);\s*\1\s*(<|<=)\s*([^;]+);\s*[^)]+\)$/);
    if (cFor) {
      const endExpr = cFor[3] === '<=' ? `(${cFor[4]}) + 1` : cFor[4];
      out.push(`${pad()}for ${cFor[1]} in range(${cFor[2].trim()}, ${endExpr.trim()})`);
      if (opensBlock) indentLevel++;
      continue;
    }
    // 3) Python/VHW for x in expr
    if (/^for\s+\w+\s+in\s+.+$/.test(line)) {
      out.push(`${pad()}${line}`);
      if (opensBlock) indentLevel++;
      continue;
    }

    // Else / elif / if / while
    if (/^(?:else\s+if|elif)\s+(.+)$/.test(line)) {
      const m = line.match(/^(?:else\s+if|elif)\s+(.+)$/)!;
      out.push(`${pad()}else if ${m[1].trim()}`);
      if (opensBlock && lang !== 'python') indentLevel++;
      continue;
    }
    if (line === 'else') {
      out.push(`${pad()}else`);
      if (opensBlock && lang !== 'python') indentLevel++;
      continue;
    }
    const ifMatch = line.match(/^(if|while)\s+(.+)$/);
    if (ifMatch) {
      out.push(`${pad()}${ifMatch[1]} ${ifMatch[2].trim()}`);
      if (opensBlock && lang !== 'python') indentLevel++;
      continue;
    }

    // Variable declarations: const/var/let mut/auto/int/:=
    const goWalrus = line.match(/^(\w+)\s*:=\s*(.+)$/);
    if (goWalrus) {
      out.push(`${pad()}mut ${goWalrus[1]} = ${goWalrus[2]}`);
      continue;
    }
    const declMatch = line.match(/^(?:let\s+mut|const|var|let|mut|int|float|double|auto|bool|string|uint256|bytes32)\s+(\w+)(?:\s*:\s*[^=]+)?\s*=\s*(.+)$/);
    if (declMatch) {
      const kw = line.startsWith('let mut') || line.startsWith('mut ') ? 'mut' : 'let';
      out.push(`${pad()}${kw} ${declMatch[1]} = ${declMatch[2]}`);
      continue;
    }

    // Postfix ++ / --
    const incMatch = line.match(/^(\w+)(\+\+|--)$/);
    if (incMatch) {
      out.push(`${pad()}${incMatch[1]} ${incMatch[2] === '++' ? '+=' : '-='} 1`);
      continue;
    }

    // Python untyped bare assignment on first appearance: convert `x = val` inside block safely if needed? VHW allows `assign` or `let`, wait VHW `assign` assigns to env if not in globalEnv! Let's check: VHW assigns directly to env! So bare `x = val` works natively!
    out.push(`${pad()}${line}`);
    if (opensBlock && lang !== 'python') indentLevel++;
  }

  return out.join('\n');
}

export interface AetherExample {
  id: string;
  name: string;
  description: string;
  code: string;
}

export const AETHER_EXAMPLES: AetherExample[] = [
  {
    id: 'ae-boot',
    name: 'Universal Boot Pipeline',
    description: 'Self-hosted |> pipeline across vStorage, vGPU, vTPU, vLPU & LightNet',
    code: POLYGLOT_SAMPLES.aether,
  },
  {
    id: 'ae-modern-v11',
    name: 'Aether v1.1 Showcase',
    description: 'Arrow functions, lambdas, ternary, convolve, conv2d, regex & fnv1a',
    code: `/* Angel Aether v1.1 Canonical Language Showcase */
fn fib(n) -> n <= 1 ? n : fib(n - 1) + fib(n - 2)
let nums = [1, 2, 3, 4, 5, 6, 7]
let squares = map(nums, x => x * x)
let total = sum(squares)
let c1 = convolve([1, 2, 3, 4], [1, 1])
let c2 = conv2d([[1, 2, 3], [4, 5, 6]], [[1, 0], [0, 1]])

print "fib(12) = " + str(fib(12))
print "squares = " + str(squares) + " | sum = " + str(total)
print "convolve = " + str(c1) + " | conv2d = " + str(c2)
print "title = " + titleCase("aether modern tech")
print "regex = " + regexReplace("a1 b2", "[0-9]", "#")
print "fnv1a('aether') = " + str(fnv1a("aether"))`,
  },
  {
    id: 'ae-substrate-kernel',
    name: '6-Pillar Substrate Kernel',
    description: 'WIT handles, capability probe, TEE gate, policy compiler & RDX SQE',
    code: `// Angel Aether (.ae) 6-Pillar Substrate Kernel
fn superpos_kernel(a: i32, b: i32) -> a * b

let pool = vstorage_mount_eb(512);
let mem = umem(256);
port_open(3000, "MCP-RPC", "aether-mcp-host");
port_open(8443, "WSS-CPO", "aether-lightnet");
api_route("POST", "/api/aether/eval", "aether_universal_eval");
moe_register_expert("bitmatrix", "matmul simd ternary kernel", 2);

for layer in 0..5 {
  let pol = (layer % 5) - 2;
  pixel_set(layer, layer * 64 + 128, layer * 32 + 256, pol, "substrate_node");
}

let wit = wit_link();
let caps = vhw_probe("auto");
let graph = vhw_place_graph(caps, 128000000);
let pol = sec_compile_policy();
let sqe = rdx_submit_sqe("aether:kernel", "nvme0n1", 4096);

print(\`Pool=\${pool.capacityEb}EB | vRAM=\${mem.unifiedTb}TB | kernel(17,23)=\${superpos_kernel(17, 23)}\`);
print(\`WIT boundHandles=\${wit.boundHandles} | cores=\${caps.cores} | tee=\${caps.tee}\`);
print(\`Graph hotPathChecks=\${graph.hotPathChecks} | Policy: \${pol.summary}\`);
print(\`RDX zero-copy SQE=\${sqe.opcode} bytes=\${sqe.byteLen}\`);`,
  },
  {
    id: 'ae-struct-match',
    name: 'Structs, Match & Try/Catch',
    description: 'Records, enums, pattern matching, closures, and safe error handling',
    code: `// Modern Aether Systems Control Flow
enum GateState { Ready, Attested, Locked }
struct NodeConfig { name, lanes, active = true }

let cfg = NodeConfig("cpo-ring-01", 128);
let status = match cfg.lanes {
  64 => "standard-51T",
  128 | 256 => "hyperscale-102T",
  _ => "edge-link",
};

mut passed = 0;
fn verify(label, cond) {
  if (cond) {
    passed += 1;
    print("PASS: " + label);
  } else {
    throw "Assertion failed: " + label;
  }
}

try {
  verify("struct field", cfg.name == "cpo-ring-01" && cfg.active);
  verify("match arm", status == "hyperscale-102T");
  verify("enum value", GateState.Attested != null);
  verify("hex + range", 0xFF == 255 && len(0..=5) == 6);
  let meta = put({}, "engine", kae.version());
  verify("put returns dict", meta.engine != null && len(engines()) == 7);
} catch (err) {
  print("CAUGHT: " + str(err));
}

print(\`Checks passed: \${passed}/5 | status=\${status}\`);`,
  },
  {
    id: 'ae-bitmatrix-self-improve',
    name: 'Bit-Matrix TPU & Self-Test',
    description: '2-plane ternary tpuMatmul, bmConv, dot/softmax & reversible tape check',
    code: `# Angel Aether Bit-Matrix 1.58-bit Inference & Self-Check
let W = [
  [ 1, -1,  1,  0],
  [ 0,  1, -1,  1],
  [-1,  0,  1,  1],
  [ 1,  1,  0, -1],
]
let x = [0.8, -0.4, 0.9, 0.3]
let out = tpuMatmul(W, x)
let probs = softmax(out)
let top = argmax(probs)

reversible
  let proof = zk_prove("bitmatrix_gate_ok", "seed_aether")
  let verified = zk_verify(proof.id, "bitmatrix_gate_ok")
  print("tpuMatmul out = " + str(out))
  print("softmax probs = " + str(map(probs, p => round(p * 1000) / 1000)) + " | argmax=" + str(top))
  print("ZK proof " + proof.id + " verified=" + str(verified))

let chain = tape_verify_chain()
print("Tape verified=" + str(chain.verified) + " | frames=" + str(chain.frameCount))`,
  },
];

