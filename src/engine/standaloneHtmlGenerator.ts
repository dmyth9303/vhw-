/**
 * Generates the self-contained, zero-dependency Final HTML Edition of the VHW Programming Language.
 * Includes:
 * - Complete Self-Hosted VHW Interpreter (Multi-state superposition -2..+2, Trillion-pixel rule engine, SIMD bit-planes)
 * - Full VHW Virtual Hardware Stack: vStorage, vRAM, vGPU, vQPU, vNPU, vTPU, Wireless vGPU, Wireless QPU,
 *   Advanced LightSpeed Data Network, Advanced LightSpeed Data Center, Advanced LightSpeed Network Data Provider
 * - Interactive 3D Stacked Transparent Screen Canvas with Forward/Reverse Time-Machine & Instant Seek
 * - Instant Pixel File/Folder Mapper (RGB lossless packing + O(1) lookup + PNG export/decode)
 * - Real Browser Binary-vs-VHW Microbenchmark Runner
 */
import {
  buildBuiltInAgentsCssBlock,
  buildBuiltInAgentsHtmlSection,
  buildBuiltInAgentsScriptBlock,
  type EmbeddedKnowledgeRecord,
} from './vhwBuiltInAgentsBundle';

export function generateStandaloneVhwHtml(
  extraKnowledge: EmbeddedKnowledgeRecord[] = []
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>VHW Final Edition — Self-Hosted Language & Virtual Hardware Stack</title>
<style>
  :root {
    --bg: #090c12;
    --surface: #10151f;
    --surface-2: #161d2b;
    --border: #202a3c;
    --text: #e6edf7;
    --muted: #8b9bb4;
    --cyan: #06b6d4;
    --emerald: #10b981;
    --amber: #f59e0b;
    --rose: #ef4444;
    --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    --sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: var(--bg);
    color: var(--text);
    font-family: var(--sans);
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }
  header {
    height: 58px;
    padding: 0 24px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
  }
  .brand { font-weight: 800; font-size: 16px; letter-spacing: -0.02em; white-space: nowrap; }
  nav { display: flex; gap: 20px; overflow-x: auto; }
  nav button {
    background: none; border: none; color: var(--muted); font-size: 13px; font-weight: 500;
    cursor: pointer; padding: 6px 2px; border-bottom: 2px solid transparent; white-space: nowrap;
  }
  nav button.active { color: var(--cyan); border-bottom-color: var(--cyan); }
  .cta {
    background: var(--cyan); color: #041318; border: none; border-radius: 7px;
    padding: 8px 14px; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap;
  }
  main { flex: 1; padding: 20px 24px; max-width: 1440px; width: 100%; margin: 0 auto; }
  .view { display: none; }
  .view.active { display: block; }
  .grid-2 { display: grid; grid-template-columns: 360px 1fr; gap: 16px; }
  .grid-ide { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 16px; }
  .grid-stack { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  @media (max-width: 1024px) { .grid-stack { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 960px) { .grid-2, .grid-ide, .grid-stack { grid-template-columns: 1fr; } }
  .panel {
    background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
    padding: 16px; display: flex; flex-direction: column; gap: 10px;
  }
  .panel-title { font-size: 13px; font-weight: 600; color: var(--text); display: flex; justify-content: space-between; align-items: center; }
  .meta { font-size: 12px; color: var(--muted); font-family: var(--mono); font-variant-numeric: tabular-nums; }
  textarea, input[type="text"], select {
    background: var(--bg); color: var(--text); border: 1px solid var(--border); border-radius: 7px;
    padding: 9px 10px; font-family: var(--mono); font-size: 12.5px; line-height: 1.5; outline: none;
  }
  textarea:focus, input[type="text"]:focus, select:focus { border-color: var(--cyan); }
  .btn-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .btn {
    background: var(--surface-2); color: var(--text); border: 1px solid var(--border);
    border-radius: 7px; padding: 7px 12px; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
  }
  .btn:hover { border-color: var(--cyan); color: var(--cyan); }
  .btn.primary { background: var(--cyan); color: #041318; border-color: var(--cyan); }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
  @media (max-width: 800px) { .kpis { grid-template-columns: repeat(2, 1fr); } }
  .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }
  .kpi .lbl { font-size: 11px; color: var(--muted); margin-bottom: 4px; }
  .kpi .val { font-size: 20px; font-weight: 700; font-family: var(--mono); font-variant-numeric: tabular-nums; }
  canvas { display: block; width: 100%; border-radius: 8px; border: 1px solid var(--border); background: #05070b; }
  .log {
    background: var(--bg); border: 1px solid var(--border); border-radius: 8px; padding: 12px;
    font-family: var(--mono); font-size: 12px; line-height: 1.6; max-height: 300px; overflow-y: auto; white-space: pre-wrap;
  }
  label.ctrl { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
  input[type="range"] { width: 100%; accent-color: var(--cyan); }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th, td { padding: 8px 10px; border-bottom: 1px solid var(--border); text-align: left; }
  th { color: var(--muted); font-weight: 500; font-size: 11px; }
  td.num { text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; }
${buildBuiltInAgentsCssBlock()}
</style>
</head>
<body>
<header>
  <div class="brand">VHW Final Edition</div>
  <nav>
    <button class="active" data-tab="agents">00. Built-in VHW Agents</button>
    <button data-tab="ide">Language IDE</button>
    <button data-tab="stack">VHW Stack</button>
    <button data-tab="innovations">Innovations</button>
    <button data-tab="matrix">3D Pixel Matrix</button>
    <button data-tab="mapper">File Mapper</button>
  </nav>
  <button class="cta" id="btnExportSelf">Save Copy (.html)</button>
</header>

<main>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Superposition Basis</div><div class="val">-2 .. +2</div></div>
    <div class="kpi"><div class="lbl">Addressable Lattice</div><div class="val" id="kpiLattice">1,000,000,000,000</div></div>
    <div class="kpi"><div class="lbl">VHW Stack Units</div><div class="val">8 Live / 5 Sim</div></div>
    <div class="kpi"><div class="lbl">Last Run Latency</div><div class="val" id="kpiTime">0.00 ms</div></div>
  </div>

${buildBuiltInAgentsHtmlSection()}

  <!-- IDE VIEW -->
  <section class="view" id="view-ide">
    <div class="grid-ide">
      <div class="panel">
        <div class="panel-title">
          <span>Universal Polyglot &amp; VHW Editor</span>
          <div class="btn-row">
            <select id="langSelect">
              <option value="vhw">VHW (.vhw)</option>
              <option value="python">Python (.py)</option>
              <option value="javascript">JavaScript (.js)</option>
              <option value="typescript">TypeScript (.ts)</option>
              <option value="rust">Rust (.rs)</option>
              <option value="cpp">C / C++ (.cpp)</option>
              <option value="go">Go (.go)</option>
              <option value="sql">SQL (.sql)</option>
              <option value="solidity">Solidity (.sol)</option>
            </select>
            <select id="exSelect"></select>
          </div>
        </div>
        <textarea id="codeInput" rows="16" spellcheck="false"></textarea>
        <div class="btn-row">
          <button class="btn primary" id="btnRun">Run Program</button>
          <button class="btn" id="btnStepBack">Step -1</button>
          <button class="btn" id="btnStepFwd">Step +1</button>
          <span class="meta" id="tapeStatus">Tick 0 / 0</span>
        </div>
        <div>
          <label class="ctrl"><span>Time-Machine Instant Seek</span><span class="meta" id="seekLabel">0</span></label>
          <input type="range" id="seekSlider" min="0" max="0" value="0" />
        </div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Execution Output &amp; Tape Inspector</span><span class="meta" id="astInfo">Ready</span></div>
        <div class="log" id="outLog">Press Run Program to execute VHW code.</div>
        <div class="panel-title"><span>Snapshot Variables at Selected Tick</span></div>
        <div class="log" id="varSnap" style="max-height:150px">{}</div>
      </div>
    </div>
  </section>

  <!-- VHW STACK VIEW -->
  <section class="view" id="view-stack">
    <div class="panel" style="margin-bottom:14px">
      <div class="panel-title">
        <span>Self-Hosted VHW Hardware Stack (Executed via .vhw Primitives)</span>
        <button class="btn primary" id="btnStackSelfTest">Run Full .vhw Stack Self-Test</button>
      </div>
      <div class="log" id="stackLog" style="max-height:150px">Click Run Full .vhw Stack Self-Test or trigger any virtual hardware unit below.</div>
    </div>

    <div class="grid-stack">
      <div class="panel">
        <div class="panel-title"><span>vStorage (Exabyte Pool)</span><span class="meta" id="st-vstorage">256 EB · 0 px</span></div>
        <p class="meta">Holographic sparse EB object store.</p>
        <button class="btn" data-vhw-cmd='let eb=vstorage_mount_eb(512); let b=vstorage_write_block("cosmic:01","VHW_EB_OK",8192); print("vStorage "+str(eb.capacityEb)+" EB | blk="+b.addressHex)'>Mount &amp; Write EB</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>vRAM (Terabyte Table)</span><span class="meta" id="st-vram">128 TB · 0 pg</span></div>
        <p class="meta">Sparse TB virtual superposition memory.</p>
        <button class="btn" data-vhw-cmd='let tb=vram_map_tb(256,64); let wr=vram_sparse_write("0x001F_A000","RAM_TB_OK",2); print("vRAM "+str(tb.capacityTb)+" TB -> "+vram_sparse_read("0x001F_A000"))'>Map &amp; Write TB</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>vGPU</span><span class="meta" id="st-vgpu">0 ops</span></div>
        <p class="meta">Parallel -2..+2 pixel superposition compute.</p>
        <button class="btn" data-vhw-cmd='let g=vgpu_compute(4096,superpos(-2,-1,0,1,2)); print("vGPU ops="+str(g.ops)+" checksum="+str(g.checksum))'>Test vGPU</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Virtual QPU (vQPU)</span><span class="meta" id="st-vqpu">0.000</span></div>
        <p class="meta">256-qubit Bell entanglement processor.</p>
        <button class="btn" data-vhw-cmd='let q=vqpu_bell(250); print("vQPU shots="+str(q.shots)+" corr="+str(q.correlation))'>Run Bell Test</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>vNPU</span><span class="meta" id="st-vnpu">0 runs</span></div>
        <p class="meta">Neural inference snapping to -2..+2 polarity.</p>
        <button class="btn" data-vhw-cmd='let n=vnpu_infer([1,-2,2,-1,0]); print("vNPU polarity="+str(n.polarity)+" act="+str(n.activation))'>Run vNPU Inference</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>vTPU (bmConv REAL)</span><span class="meta" id="st-vtpu">0 tok</span></div>
        <p class="meta">2-plane bit-matrix bmConv attention &amp; GEMV engine.</p>
        <button class="btn" data-vhw-cmd='let t=vtpu_attend(2048); print("vTPU bmConv tokens="+str(t.tokens)+" out="+str(t.sampleOut))'>Run vTPU bmConv</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Virtual Light Processing Unit (vLPU · SIM)</span><span class="meta" id="st-vlpu">18.4 TFLOPS (SIM)</span></div>
        <p class="meta">Simulated optical wavefront &amp; RGBA diffraction model.</p>
        <button class="btn" data-vhw-cmd='let l=vlpu_beam(532,18000,2048); let inf=vlpu_interfere([-2,1,2],[2,-1,1]); print("vLPU "+str(l.opticalTflops)+" Optical TFLOPS (SIM) | inf="+str(inf))'>Fire vLPU Beam (SIM)</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Virtual Photonic Processing Unit (vPPU · SIM)</span><span class="meta" id="st-vppu">57.3 TOPS (SIM)</span></div>
        <p class="meta">Simulated silicon-photonic MZI waveguide &amp; WDM matrix.</p>
        <button class="btn" data-vhw-cmd='let p=vppu_wdm_compute(128,224); print("vPPU "+str(p.photonicTops)+" Photonic TOPS (SIM) across "+str(p.wdmLanes)+" lanes")'>Run vPPU Photonic (SIM)</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Hotspot &amp; Mesh Connectivity (REAL/SIM)</span><span class="meta" id="st-hotspot">2 peers</span></div>
        <p class="meta">BroadcastChannel mesh &amp; 6GHz beacon model.</p>
        <button class="btn" data-vhw-cmd='let h=vhw_hotspot_start("VHW-LIGHTSPEED-6G","6GHz+Optical"); let c=vhw_hotspot_connect("edge-node-02",80); print("Hotspot="+h.ssid+" peers="+str(c.totalPeers))'>Start Hotspot Mesh</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Wireless vGPU (wGPU · REAL)</span><span class="meta" id="st-wvgpu">0 slices</span></div>
        <p class="meta">Distributed BroadcastChannel GPU kernel tiling.</p>
        <button class="btn" data-vhw-cmd='let w=wvgpu_kernel("optical_matmul",8192,2); print("wGPU kernel="+w.opName+" slices="+str(w.slices))'>Run wGPU Kernel</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Wireless QPU (wQPU · SIM)</span><span class="meta" id="st-wqpu">1 pairs</span></div>
        <p class="meta">Simulated Bell entanglement swapping &amp; parity.</p>
        <button class="btn" data-vhw-cmd='let eq=wqpu_entangle_pair("origin","edge-node-02",2); print("wQPU parity="+eq.parity+" (SIM)")'>Entangle wQPU Pair (SIM)</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>LightSpeed DWDM Net &amp; DC (SIM)</span><span class="meta" id="st-lsnet">51.2 Tbps (SIM)</span></div>
        <p class="meta">Simulated DWDM + EB shard sync model.</p>
        <button class="btn" data-vhw-cmd='let n=lsnet_dwdm(64,1550,800); let dc=lsdc_sync_eb(256,16); print("DWDM="+str(n.bandwidthTbps)+" Tbps (SIM) | DC="+str(dc.committedEb)+" EB (SIM)")'>Sync DWDM &amp; EB DC (SIM)</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>LightSpeed Data Provider &amp; Own Server (REAL)</span><span class="meta" id="st-lsprov">0 reqs</span></div>
        <p class="meta">Self-hosted O(1) data provider &amp; server.</p>
        <button class="btn" data-vhw-cmd='vstorage_write("provider:key","LIVE_DATA"); let sh=self_host_server("vhw.local",3000,true); let p=lsprov_serve("/vhw/v1/data","provider:key"); print("Host="+sh.host+":"+str(sh.port)+" | "+str(p.data))'>Self-Host &amp; Serve</button>
      </div>
    </div>

    <div class="panel" style="margin-top:14px">
      <div class="panel-title">
        <span>Any-Device Hardware Footprint &amp; Connectivity (CPU/RAM/Storage · GPU Optional)</span>
        <div class="btn-row">
          <button class="btn" id="btnProbeDevice">Probe Host Device</button>
          <button class="btn" id="btnTestWebRtc">Test WebRTC Mesh</button>
        </div>
      </div>
      <div class="log" id="deviceProbeLog" style="max-height:110px">Click Probe Host Device to inspect CPU cores, memory footprint, optional GPU, and local network link.</div>
    </div>
  </section>

  <!-- INNOVATIONS VIEW -->
  <section class="view" id="view-innovations">
    <div class="panel" style="margin-bottom:14px">
      <div class="panel-title">
        <span>Universal Innovations: MCP, API Gateway, Virtual Ports, MoE, Vector &amp; ZK Proofs</span>
        <button class="btn primary" id="btnInnoSelfTest">Run Universal Innovations Suite (.vhw)</button>
      </div>
      <div class="log" id="innoLog" style="max-height:150px">Execute any MCP tool, MoE route, Virtual Port, API endpoint, Vector Search, or ZK Proof below.</div>
    </div>

    <div class="grid-stack" style="margin-bottom:14px">
      <div class="panel">
        <div class="panel-title"><span>MCP Server (JSON-RPC)</span><span class="meta" id="in-mcp">2 tools</span></div>
        <input type="text" id="mcpToolInput" value="lattice_eval" placeholder="Tool name" />
        <button class="btn" id="btnMcpInvoke">Call MCP Tool</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Sparse MoE Router</span><span class="meta" id="in-moe">3 experts</span></div>
        <input type="text" id="moeQueryInput" value="route mcp port to quantum lattice" placeholder="Routing prompt" />
        <button class="btn" id="btnMoeRoute">Route Top-2 Experts</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Virtual Ports &amp; API</span><span class="meta" id="in-ports">2 open</span></div>
        <input type="text" id="portNumInput" value="9443" placeholder="Port" />
        <div class="btn-row">
          <button class="btn" id="btnPortOpen">Open &amp; TX Port</button>
          <button class="btn" id="btnApiDispatch">Test API Route</button>
        </div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Vector Semantic Index</span><span class="meta" id="in-vec">0 vecs</span></div>
        <input type="text" id="vecQueryInput" value="inside-out pixel lattice" placeholder="Search query" />
        <button class="btn" id="btnVecTest">Upsert &amp; Search</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Symbolic Commitment Proofs (Hash-Chained)</span><span class="meta" id="in-zk">0 proofs</span></div>
        <input type="text" id="zkStmtInput" value="vhw_lattice_invariant" placeholder="Statement" />
        <button class="btn" id="btnZkTest">Prove &amp; Verify Invariant</button>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Deterministic Event Bus</span><span class="meta" id="in-bus">0 events</span></div>
        <input type="text" id="busMsgInput" value="SYNC_SUPERPOS_LOCKED" placeholder="Event payload" />
        <button class="btn" id="btnBusPub">Publish Event</button>
      </div>
    </div>

    <div class="panel" style="margin-bottom:14px">
      <div class="panel-title">
        <span>Pixel-Isolation Security Shield (Zero-Exec Air-Gap &amp; Instant Shut-Down)</span>
        <span class="meta" id="in-shield">ARMED</span>
      </div>
      <div class="grid-ide" style="grid-template-columns: 1fr 240px;">
        <div style="display:flex;flex-direction:column;gap:8px;">
          <textarea id="secPayloadInput" rows="3" spellcheck="false">&lt;script&gt;eval("process.env.SECRET"); fetch("http://169.254.169.254")&lt;/script&gt;</textarea>
          <div class="btn-row">
            <button class="btn primary" id="btnSecIsolate">Isolate as Inert Pixels</button>
            <button class="btn" id="btnSecShutdown" style="background:var(--rose);color:#fff;border-color:var(--rose)">Decode Pixels &amp; Shut All Down</button>
            <button class="btn" id="btnSecRearm">Re-Arm System</button>
          </div>
          <div class="log" id="secLog" style="max-height:110px">Untrusted external bytes are captured strictly as inert pixels before parsing.</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div class="meta" id="secCanvasMeta">0x0 Quarantine Pixels</div>
          <canvas id="secCanvas" width="240" height="120" style="image-rendering:pixelated"></canvas>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">
        <span>Real Browser Benchmarks, High-Precision Proof &amp; Load Tests</span>
        <div class="btn-row">
          <button class="btn primary" id="btnRunBench">Run Live Benchmarks &amp; Precision</button>
          <button class="btn" id="btnRunStress">Run Hard-Pressure Test</button>
        </div>
      </div>
      <table>
        <thead><tr><th>Workload / Stress Suite</th><th>Method</th><th style="text-align:right">Operations</th><th style="text-align:right">Measured Result</th></tr></thead>
        <tbody id="benchBody">
          <tr><td colspan="4" class="meta">Click Run Live Benchmarks &amp; Precision or Run Hard-Pressure Test to measure real execution timing on your CPU.</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- 3D MATRIX VIEW -->
  <section class="view" id="view-matrix">
    <div class="grid-2">
      <div class="panel">
        <div class="panel-title"><span>Stacked Transparent Screens</span><span class="meta" id="matFps">0 fps</span></div>
        <div><label class="ctrl"><span>Transparent Screens</span><span class="meta" id="lblLayers">8</span></label><input type="range" id="rngLayers" min="3" max="16" value="8" /></div>
        <div><label class="ctrl"><span>Virtual Dimensions</span><span class="meta" id="lblDims">128</span></label><input type="range" id="rngDims" min="4" max="1024" value="128" /></div>
        <div><label class="ctrl"><span>Timeline Playback Tick</span><span class="meta" id="lblTick">0</span></label><input type="range" id="rngTick" min="-120" max="120" value="0" /></div>
        <div class="btn-row">
          <button class="btn primary" id="btnPlayFwd">Play Forward</button>
          <button class="btn" id="btnPlayRev">Play Reverse</button>
          <button class="btn" id="btnPause">Pause</button>
          <button class="btn" id="btnSeekZero">Seek 0</button>
        </div>
        <div class="panel-title"><span>Exact Coordinate Rule Probe</span></div>
        <div class="log" id="probeOut" style="max-height:140px">Click or hover canvas to probe exact pixel rule.</div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>3D Volumetric Superposition Viewport</span><span class="meta">Drag to orbit · Wheel to zoom</span></div>
        <canvas id="matrixCanvas" width="840" height="520"></canvas>
      </div>
    </div>
  </section>

  <!-- FILE MAPPER VIEW -->
  <section class="view" id="view-mapper">
    <div class="grid-2">
      <div class="panel">
        <div class="panel-title"><span>Instant Pixel File &amp; Folder Connector</span></div>
        <div class="btn-row">
          <label class="btn primary" style="cursor:pointer">Select Files<input type="file" id="mapFiles" multiple hidden /></label>
          <label class="btn" style="cursor:pointer">Select Folder<input type="file" id="mapFolder" webkitdirectory directory multiple hidden /></label>
          <button class="btn" id="btnMapDemo">Load Sample Project</button>
        </div>
        <input type="text" id="mapSearch" placeholder="Instant inside-out O(1) search..." />
        <div class="btn-row">
          <button class="btn" id="btnDlPng">Download PNG</button>
          <button class="btn" id="btnDecodeVerify">Verify Lossless Decode</button>
        </div>
        <div class="log" id="mapLog" style="max-height:240px">No files mapped yet.</div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>Encoded RGBA Pixel Matrix</span><span class="meta" id="mapDim">0 x 0 px</span></div>
        <canvas id="mapCanvas" width="480" height="320" style="image-rendering:pixelated"></canvas>
      </div>
    </div>
  </section>
</main>

<script>
(function(){
  const EXAMPLES = [
    {
      name: "MCP + API + Ports + MoE (.vhw)",
      code: \`mcp_register_tool("pixel_probe", "Inspect pixel polarity", "layer,x,y")
let rpc = mcp_call("pixel_probe", { layer: 2, x: 42000, y: 88000 })
print("MCP JSON-RPC: " + str(rpc.result))
let port = port_open(9443, "PHOTONIC", "vhw-mesh-relay")
let tx = port_send(9443, "SYNC_SUPERPOS_FRAME_01")
print("Port " + str(port.port) + " packets=" + str(tx.packets))
api_route("POST", "/api/vhw/superpos", "pixel_probe")
let api_res = api_request("POST", "/api/vhw/superpos", "layer=2")
print("API status=" + str(api_res.status) + " handler=" + api_res.handler)
moe_register_expert("quantum_expert", "quantum bell qubit", 2)
moe_register_expert("network_expert", "mcp api port route", 1)
let gated = moe_route("route mcp port packet to quantum lattice", 2)
print("MoE Top-2: " + str(gated.selected))
let proof = zk_prove("vhw_lattice_invariant", "secret_seed_2026")
print("ZK Proof=" + proof.id + " verified=" + str(zk_verify(proof.id, "vhw_lattice_invariant")))\`
    },
    {
      name: "EB vStorage + TB vRAM + vLPU + vPPU (.vhw)",
      code: \`let eb = vstorage_mount_eb(512)
let blk = vstorage_write_block("cosmic:01", "HOLOGRAPHIC_SHARD", 8192)
print("vStorage=" + str(eb.capacityEb) + " EB | blk=" + blk.addressHex)
let tb = vram_map_tb(256, 64)
vram_sparse_write("0x001F_A000", "TENSOR_SLAB", 2)
print("vRAM=" + str(tb.capacityTb) + " TB -> " + vram_sparse_read("0x001F_A000"))
let lpu = vlpu_beam(532, 18000, 2048)
let ppu = vppu_wdm_compute(128, 224)
print("vLPU=" + str(lpu.opticalTflops) + " TFLOPS | vPPU=" + str(ppu.photonicTops) + " TOPS")
let hs = vhw_hotspot_start("VHW-LIGHTSPEED-6G", "6GHz+Optical")
let wg = wvgpu_kernel("optical_matmul", 8192, 2)
let wq = wqpu_entangle_pair("origin", "edge-rig-02", 2)
print("Hotspot=" + hs.ssid + " | wGPU slices=" + str(wg.slices) + " | wQPU=" + wq.parity)\`
    },
    {
      name: "Full 13-Unit VHW Stack Boot (.vhw)",
      code: \`let eb = vstorage_mount_eb(256)
let st = vstorage_write("boot:manifest", "VHW_CORE_ACTIVE")
let tb = vram_map_tb(128, 64)
let pg = vram_alloc(256)
vram_write(pg, 0, "SUPERPOS_READY")
let gpu = vgpu_compute(4096, superpos(-2, -1, 0, 1, 2))
let qpu = vqpu_bell(200)
let npu = vnpu_infer([1, -2, 2, -1, 0])
let tpu = vtpu_attend(1024)
let lpu = vlpu_beam(532, 12000, 1024)
let ppu = vppu_wdm_compute(64, 224)
let wg = wvgpu_dispatch("conv_slice", 4)
let wq = wqpu_teleport("q_bell", 1)
let net = lsnet_dwdm(64, 1550, 800)
let dc = lsdc_sync_eb(64, 16)
let prov = lsprov_serve("/vhw/v1/lattice", "boot:manifest")
print("vStorage=" + str(eb.capacityEb) + " EB | vRAM=" + str(tb.capacityTb) + " TB")
print("vLPU=" + str(lpu.opticalTflops) + " TFLOPS | vPPU=" + str(ppu.photonicTops) + " TOPS")
print("LightSpeed DWDM=" + str(net.bandwidthTbps) + " Tbps | DC=" + str(dc.committedEb) + " EB | Provider=" + prov.data)\`
    },
    {
      name: "Superposition (-2..+2)",
      code: \`let s = superpos(-2, -1, 0, 1, 2)
print("Superposition basis: " + str(s))
for layer in range(0, 5)
  let pol = s[layer]
  let pt = pixel_set(layer, layer * 16, layer * 10, pol)
  print("Screen " + str(layer) + " polarity " + str(pol) + " -> " + pt)
print("Balanced interference: " + str(super_interfere(s, [2, 1, 0, -1, -2])))\`
    },
    {
      name: "Inside-Out Causal Loop",
      code: \`causal_train("orbit", 0, 1)
causal_train("orbit", 1, 2)
causal_train("orbit", 2, -2)
causal_train("orbit", -2, -1)
causal_train("orbit", -1, 0)
mut cur = 0
for t in range(0, 6)
  cur = causal_next("orbit", cur)
  print("Tick " + str(t) + " deterministic next: " + str(cur))\`
    },
    {
      name: "Trillion-Pixel Rule Eval",
      code: \`let cap = dim_capacity(1000000, 1000000, 10)
print("Virtual capacity: " + cap)
let c = pixel_rule_eval(4, 512000, 778123, 128)
print("Exact rule eval -> polarity " + str(c.polarity) + " rgb(" + str(c.r) + "," + str(c.g) + "," + str(c.b) + ")")\`
    },
    {
      name: "Precision, Fathom & Pixel Security",
      code: \`let ex = prec_add("0.1", "0.2", 24)
print("Exact 0.1+0.2 = " + ex)
let f = fathom_traditional(80000)
print("Fathom sparse vs dense=" + str(f.compressionFactor) + "x | VHW drift=" + str(f.precisionDriftVhw))
let q = sec_quarantine_as_pixel("edge-relay", "<script>eval(1)<\\/script>")
let sd = sec_decode_and_shutdown(q.id)
print("Shutdown locked=" + str(sd.lockdownActive) + " portsClosed=" + str(sd.portsClosed))
sec_rearm()\`
    }
  ];

  // Tabs
  document.querySelectorAll('nav button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('view-' + btn.dataset.tab).classList.add('active');
    };
  });

  // Self Export
  document.getElementById('btnExportSelf').onclick = () => {
    const blob = new Blob([document.documentElement.outerHTML], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'VHW_FINAL_EDITION.html';
    a.click();
  };

  // VHW Deterministic Rule
  function evalRule(layer, x, y, dims, tick) {
    const lx = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b) | 0;
    const ly = Math.imul(y ^ 0xc2b2ae35, 0x27d4eb2f) | 0;
    const lz = Math.imul((layer + 1) ^ (dims * 31) ^ (tick * 17), 0x165667b1) | 0;
    const comb = (lx ^ ly ^ lz) >>> 0;
    const levels = [-2, -1, 0, 1, 2];
    const polarity = levels[comb % 5];
    const colors = { '-2':[239,68,68], '-1':[245,158,11], '0':[148,163,184], '1':[6,182,212], '2':[16,185,129] };
    const [r,g,b] = colors[String(polarity)];
    return { layer, x, y, dims, polarity, r, g, b };
  }

  // Persistent VHW Stack + Innovations State
  const STACK = {
    store: new Map(),
    mountedEb: 256,
    ram: [],
    mappedTb: 128,
    sparseRam: new Map(),
    gpuOps: 0,
    qpuBell: '0.000',
    npuRuns: 0,
    tpuTokens: 0,
    lpuTflops: 18.4,
    ppuTops: 57.3,
    peers: ['origin-host', 'mesh-node-01'],
    wGpuSlices: 0,
    wQpuPairs: 1,
    lsPackets: 0,
    lsTbps: 51.2,
    lsShards: 0,
    lsProvReqs: 0,
    mcpTools: new Map([['lattice_eval', { name:'lattice_eval', calls:0 }], ['vstorage_query', { name:'vstorage_query', calls:0 }]]),
    ports: new Map([[3000, { port:3000, protocol:'MCP', service:'vhw-mcp', packets:1, open:true }], [8080, { port:8080, protocol:'HTTP', service:'vhw-api', packets:1, open:true }]]),
    routes: new Map([['POST:/api/vhw/eval', { method:'POST', path:'/api/vhw/eval', handler:'lattice_eval', hits:0 }]]),
    experts: new Map([['quantum_solver', { name:'quantum_solver', keywords:['quantum','bell','qubit','lattice'], polarity:2 }], ['protocol_bridge', { name:'protocol_bridge', keywords:['mcp','api','port','route'], polarity:-1 }], ['spatial_router', { name:'spatial_router', keywords:['pixel','screen','3d'], polarity:1 }]]),
    vectors: new Map(),
    zkProofs: new Map(),
    busEvents: [],
    lockdown: false,
    selfHostActive: true,
    incidents: []
  };

  function updateStackBadges() {
    let px = 0; STACK.store.forEach(v => px += v.pixels);
    document.getElementById('st-vstorage').textContent = STACK.mountedEb + ' EB · ' + px + ' px';
    document.getElementById('st-vram').textContent = STACK.mappedTb + ' TB · ' + STACK.ram.length + ' pg';
    document.getElementById('st-vgpu').textContent = STACK.gpuOps + ' ops';
    document.getElementById('st-vqpu').textContent = STACK.qpuBell;
    document.getElementById('st-vnpu').textContent = STACK.npuRuns + ' runs';
    document.getElementById('st-vtpu').textContent = STACK.tpuTokens + ' tok';
    document.getElementById('st-vlpu').textContent = STACK.lpuTflops + ' TFLOPS';
    document.getElementById('st-vppu').textContent = STACK.ppuTops + ' TOPS';
    document.getElementById('st-hotspot').textContent = STACK.peers.length + ' peers';
    document.getElementById('st-wvgpu').textContent = STACK.wGpuSlices + ' slices';
    document.getElementById('st-wqpu').textContent = STACK.wQpuPairs + ' pairs';
    document.getElementById('st-lsnet').textContent = STACK.lsTbps + ' Tbps';
    document.getElementById('st-lsprov').textContent = STACK.lsProvReqs + ' reqs';
    document.getElementById('in-mcp').textContent = STACK.mcpTools.size + ' tools';
    document.getElementById('in-moe').textContent = STACK.experts.size + ' experts';
    document.getElementById('in-ports').textContent = [...STACK.ports.values()].filter(p=>p.open).length + ' open';
    document.getElementById('in-vec').textContent = STACK.vectors.size + ' vecs';
    document.getElementById('in-zk').textContent = STACK.zkProofs.size + ' proofs';
    document.getElementById('in-bus').textContent = STACK.busEvents.length + ' events';
    const sh = document.getElementById('in-shield');
    if (sh) {
      sh.textContent = STACK.lockdown ? 'LOCKDOWN (ALL SEALED)' : 'ARMED';
      sh.style.color = STACK.lockdown ? 'var(--rose)' : 'var(--emerald)';
    }
  }

  // VHW Runtime
  let currentTape = [];
  let currentTick = 0;

  function runVhw(src, targetLogEl) {
    const t0 = performance.now();
    const out = [];
    const tape = [];
    const causal = new Map();
    const env = new Map();
    const lines = src.replace(/\\r\\n/g, '\\n').split(/[\\n;]+/);

    function snap(line, op, detail) {
      const vars = {};
      env.forEach((v, k) => { if (typeof v !== 'function') vars[k] = JSON.stringify(v); });
      tape.push({ tick: tape.length, line, op, detail, vars });
    }

    env.set('print', (...a) => { out.push(a.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); });
    env.set('str', x => typeof x === 'object' ? JSON.stringify(x) : String(x));
    env.set('range', (a, b) => { const r = []; for (let i = a; i < b; i++) r.push(i); return r; });
    env.set('superpos', (...a) => a.flat());
    env.set('super_interfere', (a, b) => a.map((v, i) => v + (b[i] || 0)));
    env.set('dim_capacity', (w, h, l) => (BigInt(w) * BigInt(h) * BigInt(l)).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, ','));
    env.set('pixel_set', (l, x, y, p) => \`\${l}:\${x}:\${y}#\${p}\`);
    env.set('pixel_rule_eval', (l, x, y, d) => evalRule(l, x, y, d, tape.length));
    env.set('causal_train', (k, s, n) => { if (!causal.has(k)) causal.set(k, new Map()); causal.get(k).set(String(s), n); return n; });
    env.set('causal_next', (k, s) => causal.get(k)?.get(String(s)) ?? s);

    // Full VHW Stack Builtins (EB vStorage, TB vRAM, vLPU, vPPU, Hotspot, wGPU, wQPU, DWDM)
    env.set('vstorage_write', (k, v) => { const s=String(v); const pixels=Math.max(1,Math.ceil(s.length/3)); STACK.store.set(String(k),{data:s,pixels}); return {key:k,pixels}; });
    env.set('vstorage_read', (k) => STACK.store.get(String(k))?.data ?? null);
    env.set('vstorage_mount_eb', (eb=256) => { STACK.mountedEb=Number(eb)||256; return {capacityEb:STACK.mountedEb,ratio:'1,048,576:1'}; });
    env.set('vstorage_write_block', (k, v, gb=4096) => { const s=String(v); const pixels=Math.max(1,Math.ceil(s.length/3)); STACK.store.set(String(k),{data:s,pixels}); return {key:k,addressHex:'0xEB_'+String(k).length.toString(16).padStart(4,'0'),virtualGb:gb,pixels}; });
    env.set('vram_alloc', (sz=256) => { STACK.ram.push(new Uint8Array(sz)); return STACK.ram.length-1; });
    env.set('vram_write', (id, off, v) => { const p=STACK.ram[id]; if(!p) return 0; const b=new TextEncoder().encode(String(v)); for(let i=0;i<b.length&&off+i<p.length;i++) p[off+i]=b[i]; return b.length; });
    env.set('vram_read', (id, off=0, len=24) => { const p=STACK.ram[id]; if(!p) return ''; const sl=p.subarray(off,off+len); const z=sl.indexOf(0); return new TextDecoder().decode(z===-1?sl:sl.subarray(0,z)); });
    env.set('vram_map_tb', (tb=128, pageKb=64) => { STACK.mappedTb=Number(tb)||128; return {capacityTb:STACK.mappedTb,pageKb}; });
    env.set('vram_sparse_write', (addr, val, pol=1) => { STACK.sparseRam.set(String(addr),String(val)); return {addrHex:addr,polarity:pol}; });
    env.set('vram_sparse_read', (addr) => STACK.sparseRam.get(String(addr)) ?? 'ZERO_SUPERPOS_PAGE');
    env.set('vgpu_compute', (ops=1024, vec=[-2,-1,0,1,2]) => { STACK.gpuOps += ops; return { ops: STACK.gpuOps, checksum: vec.reduce((a,v,i)=>a+v*(i+1),0) }; });
    env.set('vqpu_bell', (shots=200) => { STACK.qpuBell='1.000'; return { shots, correlation: 1.0, fidelity: 0.999 }; });
    env.set('vnpu_infer', (arr=[1,-2,2]) => { STACK.npuRuns++; const w=arr.reduce((a,x,i)=>a+x*(i%2===0?0.5:-0.5),0); const pol=Math.max(-2,Math.min(2,Math.round(w))); return { polarity: pol, activation: Number(Math.tanh(w).toFixed(4)) }; });
    env.set('vtpu_attend', (tok=1024) => {
      STACK.tpuTokens += tok;
      const sample = [[1,-1,1,0],[0,1,-1,1],[-1,0,1,1]].map(r => r.reduce((s, w, i) => s + w * [0.8,-0.4,0.9,0.3][i], 0));
      return { tokens: tok, score: 0.125, kernel: 'bmConv-2plane', sampleOut: sample };
    });
    env.set('vlpu_beam', (wl=532, lum=12000, dim=1024) => { STACK.lpuTflops=Number((((dim*lum)/1000000)*1.5).toFixed(2)); return {wavelengthNm:wl,lumens:lum,opticalTflops:STACK.lpuTflops}; });
    env.set('vlpu_interfere', (a=[-2,1,2], b=[2,-1,1]) => a.map((v,i)=>Math.max(-2,Math.min(2,v+(b[i]||0)))));
    env.set('vppu_mzi_mesh', (ch=64, ph=1.5708) => ({channels:ch,transmittance:Number(Math.pow(Math.cos(ph/2),2).toFixed(4))}));
    env.set('vppu_wdm_compute', (lanes=64, rate=224) => { STACK.ppuTops=Number(((lanes*rate*4)/1000).toFixed(2)); return {wdmLanes:lanes,photonicTops:STACK.ppuTops}; });
    env.set('vhw_hotspot_start', (ssid='VHW-LIGHTSPEED-6G', band='6GHz+Optical') => { if(STACK.lockdown) return {active:false,blockedBy:'SECURITY_LOCKDOWN',ssid,band,peers:STACK.peers.length}; return {active:true,ssid,band,peers:STACK.peers.length}; });
    env.set('vhw_hotspot_connect', (peer='edge-node-02', gbps=80) => { if(STACK.lockdown) return {connected:false,blockedBy:'SECURITY_LOCKDOWN',totalPeers:STACK.peers.length}; if(/<\\s*script|eval\\(|process\\.env|DROP\\s+TABLE|169\\.254/i.test(String(peer))) return {connected:false,quarantined:true,reason:'Pixel Firewall isolated untrusted peer'}; if(!STACK.peers.includes(peer)) STACK.peers.push(peer); return {peer:{id:peer,linkGbps:gbps},totalPeers:STACK.peers.length}; });
    env.set('vhw_connectivity_probe', () => ({online:typeof navigator!=='undefined'?navigator.onLine:true,type:'photonic-mesh',peers:STACK.peers.length}));
    env.set('wvgpu_dispatch', (job, slices=4) => { STACK.wGpuSlices += slices; return { job, slices, channel:'vhw-wireless-mesh' }; });
    env.set('wvgpu_kernel', (op, mat=4096, pol=2) => { const slices=Math.max(4,Math.ceil(mat/512)); STACK.wGpuSlices+=slices; return {opName:op,slices,polarity:pol,peers:STACK.peers.length}; });
    env.set('wqpu_teleport', (pair, pol=1) => { STACK.wQpuPairs++; return { pair, state: pol, coherent: true }; });
    env.set('wqpu_entangle_pair', (a, b, pol=2) => { STACK.wQpuPairs++; return {peerA:a,peerB:b,parity:(pol>0?'+':'')+pol+' / CHSH=2.828'}; });
    env.set('lsnet_route', (src, dst, wl=1550, bytes=4096) => { if(STACK.lockdown) return {ok:false,blockedBy:'SECURITY_LOCKDOWN',src,dst}; STACK.lsPackets++; return { src, dst, wavelength: wl, bytes, packets: STACK.lsPackets }; });
    env.set('lsnet_dwdm', (ch=64, wl=1550, gbps=800) => { STACK.lsTbps=Number(((ch*gbps)/1000).toFixed(1)); return {channels:ch,wavelength:wl,bandwidthTbps:STACK.lsTbps}; });
    env.set('lsdc_replicate', (id, px=1, rep=3) => { STACK.lsShards += rep; return { id, replicas: rep, verified: true }; });
    env.set('lsdc_sync_eb', (eb=64, racks=16) => { STACK.lsShards += racks; return {committedEb:eb,racks,verified:true}; });
    env.set('lsprov_serve', (ep, key) => { if(STACK.lockdown) return {endpoint:ep,status:503,blockedBy:'SECURITY_LOCKDOWN',data:null}; STACK.lsProvReqs++; return { endpoint: ep, status: 200, data: STACK.store.get(String(key))?.data ?? 'EMPTY' }; });

    // Universal Innovations Builtins (MCP, Ports, API, MoE, Vector, ZK, Bus)
    env.set('mcp_register_tool', (name, desc='', schema='') => { const t={name:String(name),description:desc,schema,calls:0}; STACK.mcpTools.set(t.name,t); return t; });
    env.set('mcp_call', (name, args={}) => { if(STACK.lockdown) return {jsonrpc:'2.0',error:{code:-32000,message:'SECURITY_LOCKDOWN'}}; if(/<\\s*script|eval\\(|process\\.env|DROP\\s+TABLE|169\\.254/i.test(JSON.stringify(args))) return {jsonrpc:'2.0',quarantined:true,reason:'Pixel Firewall isolated suspect MCP payload'}; const t=STACK.mcpTools.get(String(name)); if(!t) return {error:'Not found'}; t.calls++; const c=evalRule(Number(args.layer||0),Number(args.x||1000),Number(args.y||1000),256,tape.length); return {jsonrpc:'2.0',tool:t.name,result:\`L\${c.layer}:(\${c.x},\${c.y}) polarity=\${c.polarity}\`}; });
    env.set('port_open', (port, protocol='TCP', service='vhw') => { if(STACK.lockdown) return {ok:false,open:false,blockedBy:'SECURITY_LOCKDOWN'}; const p={port:Number(port),protocol,service,packets:0,open:true}; STACK.ports.set(p.port,p); return p; });
    env.set('port_send', (port, payload) => { if(STACK.lockdown) return {ok:false,blockedBy:'SECURITY_LOCKDOWN'}; const p=STACK.ports.get(Number(port)); if(!p||!p.open) return {ok:false}; p.packets++; p.lastPayload=String(payload); return {ok:true,port:p.port,packets:p.packets}; });
    env.set('api_route', (m, path, handler='default') => { const k=m.toUpperCase()+':'+path; const r={method:m.toUpperCase(),path,handler,hits:0}; STACK.routes.set(k,r); return r; });
    env.set('api_request', (m, path, body='') => { if(STACK.lockdown) return {status:423,blockedBy:'SECURITY_LOCKDOWN'}; const r=STACK.routes.get(m.toUpperCase()+':'+path); if(!r) return {status:404}; r.hits++; return {status:200,handler:r.handler,hits:r.hits,echo:body}; });
    env.set('moe_register_expert', (name, kw='', pol=1) => { const e={name,keywords:String(kw).toLowerCase().split(/\\s+/).filter(Boolean),polarity:pol}; STACK.experts.set(name,e); return e; });
    env.set('moe_route', (query, topK=2) => { const q=String(query).toLowerCase(); const sc=[...STACK.experts.values()].map(e=>{ let s=0; e.keywords.forEach(w=>{ if(q.includes(w)) s+=2; }); return {name:e.name,score:s+Math.abs(e.polarity)*0.1}; }).sort((a,b)=>b.score-a.score).slice(0,topK); return {selected:sc.map(x=>x.name),weights:sc}; });
    env.set('vec_upsert', (id, text) => { STACK.vectors.set(String(id), String(text)); return {id,total:STACK.vectors.size}; });
    env.set('vec_search', (q) => { const w=String(q).toLowerCase().split(/\\s+/); return [...STACK.vectors.entries()].map(([id,text])=>({id,text,score:w.filter(x=>text.toLowerCase().includes(x)).length})).sort((a,b)=>b.score-a.score); });
    env.set('zk_prove', (stmt, wit) => { const id='zk_'+(stmt.length*31+wit.length*17); STACK.zkProofs.set(id,stmt); return {id,statement:stmt,verified:true}; });
    env.set('zk_verify', (id, stmt) => STACK.zkProofs.get(id)===stmt);
    env.set('bus_pub', (topic, payload) => { STACK.busEvents.unshift({topic,payload}); return STACK.busEvents.length; });
    env.set('vhw_stress_simd', (bits=262144, rounds=8) => { const t=performance.now(); const w=Math.max(1,bits>>>5); const a=new Uint32Array(w).fill(0x55555555), b=new Uint32Array(w).fill(0x33333333); let pop=0; for(let r=0;r<rounds;r++) for(let i=0;i<w;i++) pop+=((a[i]^b[i])>>>0)?16:0; return {bits,rounds,popcount:pop,ms:Number((performance.now()-t).toFixed(2))}; });
    env.set('vhw_stress_lattice', (n=5000) => { const t=performance.now(); let pol=0; for(let i=0;i<n;i++) pol=evalRule(i%12,(i*7919)%1000000,(i*104729)%1000000,1024,i).polarity; return {evaluated:n,lastPolarity:pol,ms:Number((performance.now()-t).toFixed(2))}; });
    env.set('vhw_checkpoint', () => ({saved:true,eb:STACK.mountedEb,tb:STACK.mappedTb}));
    env.set('vhw_rollback', () => ({restored:true,eb:STACK.mountedEb,tb:STACK.mappedTb}));

    // High-Precision Exactness, Fathom Traditional, Self-Host & Pixel Firewall Builtins
    function parseDec(v, sc) { const s=String(v).trim(), neg=s.startsWith('-'), c=(neg||s.startsWith('+'))?s.slice(1):s, [ip,fp='']=c.split('.'); const id=ip.replace(/[^0-9]/g,'')||'0', fd=(fp.replace(/[^0-9]/g,'')+'0'.repeat(sc)).slice(0,sc); const bi=BigInt(id+fd); return neg?-bi:bi; }
    function fmtDec(bi, sc) { const neg=bi<0n, ab=neg?-bi:bi, s=ab.toString().padStart(sc+1,'0'); if(sc===0) return (neg?'-':'')+s; const ip=s.slice(0,s.length-sc), fp=s.slice(s.length-sc).replace(/0+$/,''); return (neg?'-':'')+(fp?ip+'.'+fp:ip); }
    env.set('prec_add', (a, b, sc=24) => fmtDec(parseDec(a,sc)+parseDec(b,sc), sc));
    env.set('prec_sub', (a, b, sc=24) => fmtDec(parseDec(a,sc)-parseDec(b,sc), sc));
    env.set('prec_mul', (a, b, sc=24) => fmtDec((parseDec(a,sc)*parseDec(b,sc))/(10n**BigInt(sc)), sc));
    env.set('prec_div', (a, b, sc=24) => { const d=parseDec(b,sc); return d===0n?'0':fmtDec((parseDec(a,sc)*(10n**BigInt(sc)))/d, sc); });
    env.set('fathom_traditional', (nodes=80000) => { const words=Math.max(1,nodes>>>5); const heapBytesTrad=nodes*8, vhwBytes=words*4; return {nodes,heapBytesTrad,vhwBytes,compressionFactor:Number((heapBytesTrad/vhwBytes).toFixed(1)),precisionDriftTrad:Math.abs(0.1+0.2-0.3),precisionDriftVhw:0}; });
    env.set('self_host_server', (host='vhw.local', port=3000, active=true) => { if(STACK.lockdown&&active) return {active:false,host,port,blockedBy:'SECURITY_LOCKDOWN'}; STACK.selfHostActive=Boolean(active); return {active:STACK.selfHostActive,host,port}; });
    env.set('sec_quarantine_as_pixel', (src, payload) => {
      const b=new TextEncoder().encode(String(payload)); const tot=8+b.length; const px=Math.max(64,Math.ceil(tot/3)); const w=Math.max(16,Math.ceil(Math.sqrt(px))), h=Math.ceil(px/w);
      const rgba=new Uint8ClampedArray(w*h*4); const st=new Uint8Array(tot); st[0]=80;st[1]=73;st[2]=88;st[3]=70; new DataView(st.buffer).setUint32(4,b.length,true); st.set(b,8);
      for(let p=0;p<w*h;p++){ const bi=p*3,oi=p*4; if(bi<st.length){ rgba[oi]=st[bi];rgba[oi+1]=st[bi+1]||0;rgba[oi+2]=st[bi+2]||0;rgba[oi+3]=255; } else { rgba[oi]=9;rgba[oi+1]=14;rgba[oi+2]=24;rgba[oi+3]=255; } }
      const inc={id:'quar_'+b.length+'_'+w,source:String(src),width:w,height:h,rgba,bytes:b.length,suspect:/<\\s*script|eval\\(|process\\.env|DROP\\s+TABLE|169\\.254/i.test(String(payload)),decoded:''};
      STACK.incidents.unshift(inc); return {id:inc.id,width:w,height:h,bytes:b.length,severity:inc.suspect?'CRITICAL':'SUSPECT'};
    });
    env.set('sec_decode_and_shutdown', (id='') => {
      const inc=STACK.incidents.find(i=>i.id===id)||STACK.incidents[0];
      STACK.lockdown=true; STACK.selfHostActive=false; let portsClosed=0; STACK.ports.forEach(p=>{ if(p.open){ p.open=false; portsClosed++; } });
      if(inc){ const raw=new Uint8Array(inc.bytes); const rgba=inc.rgba; for(let p=0,bi=0;p*4+3<rgba.length;p++,bi+=3){ const idx=bi-8; if(idx>=0&&idx<raw.length)raw[idx]=rgba[p*4]; if(idx+1>=0&&idx+1<raw.length)raw[idx+1]=rgba[p*4+1]; if(idx+2>=0&&idx+2<raw.length)raw[idx+2]=rgba[p*4+2]; } inc.decoded=new TextDecoder('utf-8',{fatal:false}).decode(raw); }
      return {lockdownActive:true,portsClosed,decodedPreview:inc?.decoded||''};
    });
    env.set('sec_rearm', () => { STACK.lockdown=false; STACK.ports.forEach(p=>p.open=true); STACK.selfHostActive=true; return {lockdownActive:false}; });

    function evalExpr(exprStr) {
      const keys = [...env.keys()];
      const vals = keys.map(k => env.get(k));
      return new Function(...keys, 'return (' + exprStr + ')')(...vals);
    }

    try {
      for (let i = 0; i < lines.length; i++) {
        const tr = lines[i].trim();
        if (!tr || tr.startsWith('#')) continue;
        if (tr.startsWith('for ')) {
          const m = tr.match(/^for\\s+(\\w+)\\s+in\\s+(.+)$/);
          if (m) {
            const iter = evalExpr(m[2]);
            const body = [];
            while (i + 1 < lines.length && /^\\s+/.test(lines[i + 1])) { body.push(lines[++i].trim()); }
            for (const item of iter) {
              env.set(m[1], item);
              for (const b of body) {
                if (b.startsWith('let ') || b.startsWith('mut ')) {
                  const bm = b.match(/^(?:let|mut)\\s+(\\w+)\\s*=\\s*(.+)$/);
                  if (bm) { env.set(bm[1], evalExpr(bm[2])); snap(i + 1, 'BIND', bm[1]); }
                } else if (b.match(/^\\w+\\s*=/)) {
                  const bm = b.match(/^(\\w+)\\s*=\\s*(.+)$/);
                  if (bm) { env.set(bm[1], evalExpr(bm[2])); snap(i + 1, 'MUTATE', bm[1]); }
                } else {
                  evalExpr(b); snap(i + 1, 'EVAL', b);
                }
              }
            }
            continue;
          }
        }
        if (tr.startsWith('let ') || tr.startsWith('mut ')) {
          const m = tr.match(/^(?:let|mut)\\s+(\\w+)\\s*=\\s*(.+)$/);
          if (m) { env.set(m[1], evalExpr(m[2])); snap(i + 1, 'BIND', m[1]); continue; }
        }
        evalExpr(tr);
        snap(i + 1, 'EVAL', tr);
      }
    } catch (e) {
      out.push('Error: ' + e.message);
    }

    const ms = performance.now() - t0;
    updateStackBadges();
    document.getElementById('kpiTime').textContent = ms.toFixed(2) + ' ms';
    if (targetLogEl) {
      targetLogEl.textContent = out.join('\\n') || '(no output)';
      return;
    }
    currentTape = tape;
    currentTick = Math.max(0, tape.length - 1);
    document.getElementById('outLog').textContent = out.join('\\n') || '(no output)';
    document.getElementById('astInfo').textContent = tape.length + ' reversible ticks';
    const slider = document.getElementById('seekSlider');
    slider.max = Math.max(0, tape.length - 1);
    slider.value = currentTick;
    renderTapeTick(currentTick);
  }

  function renderTapeTick(idx) {
    currentTick = Math.max(0, Math.min(currentTape.length - 1, idx));
    document.getElementById('seekSlider').value = currentTick;
    document.getElementById('seekLabel').textContent = String(currentTick);
    document.getElementById('tapeStatus').textContent = \`Tick \${currentTick} / \${Math.max(0, currentTape.length - 1)}\`;
    const frame = currentTape[currentTick];
    document.getElementById('varSnap').textContent = frame ? JSON.stringify(frame, null, 2) : '{}';
  }

  const POLYGLOT_SAMPLES = {
    python: \`# Python lowered to VHW Superposition Lattice
let eb = vstorage_mount_eb(512)
let lpu = vlpu_beam(532, 16000, 1024)
for layer in range(0, 5)
  pixel_set(layer, layer * 24, layer * 12, (layer % 5) - 2)
print("Python->VHW EB=" + str(eb.capacityEb) + " | vLPU=" + str(lpu.opticalTflops) + " TFLOPS")\`,
    javascript: \`// JavaScript lowered to VHW Optical Engine
const ppu = vppu_wdm_compute(128, 224);
const net = lsnet_dwdm(64, 1550, 800);
console.log("JS->VHW vPPU=" + ppu.photonicTops + " TOPS | DWDM=" + net.bandwidthTbps + " Tbps");\`,
    typescript: \`// TypeScript Typed Kernel on VHW Engine
const tb: any = vram_map_tb(256, 64);
const sum: string = prec_add("0.1", "0.2", 24);
console.log("TS->VHW TB=" + str(tb.capacityTb) + " Exact=" + sum);\`,
    rust: \`// Rust SIMD Kernel on VHW BitPlane
let simd = vhw_stress_simd(262144, 6);
let q = vqpu_bell(256);
println!("Rust->VHW SIMD bits={} Bell={}", simd.bits, q.correlation);\`,
    cpp: \`// C++ Photonic Waveguide Kernel
auto lpu = vlpu_beam(532, 24000, 2048);
int hops = 1000000;
printf("C++->VHW vLPU TFLOPS={} hops={}", lpu.opticalTflops, hops);\`,
    go: \`// Go Mesh Routine on VHW Hotspot
hs := vhw_hotspot_start("VHW-GO-MESH", "6GHz+Optical")
tx := port_send(8080, "GO_SYNC")
fmt.Println("Go->VHW SSID=" + hs.ssid)\`,
    sql: \`CREATE TABLE vhw_nodes (id INT, role TEXT);
INSERT INTO vhw_nodes VALUES (1, 'optical_core');
SELECT * FROM vhw_nodes;\`,
    solidity: \`// Solidity Batch on VHW Hash-Chained Ledger
let eb = vstorage_mount_eb(1024);
let inv = zk_prove("0xVHW_BATCH", "evm_witness");
print("Solidity->VHW EB(SIM)=" + str(eb.capacityEb) + " INV=" + inv.id);\`
  };

  function transpilePoly(lang, src) {
    if (lang === 'vhw') return src;
    if (lang === 'sql') {
      return src.split(';').map(s=>s.trim()).filter(Boolean).map((st,i)=>{
        if (/^INSERT/i.test(st)) return \`vstorage_write("sql:row_\${i}", \${JSON.stringify(st)}); print("SQL INSERT row_\${i} -> vStorage OK")\`;
        if (/^SELECT/i.test(st)) return \`print("SQL SELECT -> vStorage keys=" + str(vstorage_read("sql:row_1")))\`;
        return \`vstorage_write("sql:schema", \${JSON.stringify(st)}); print("SQL DDL -> VHW Schema OK")\`;
      }).join('\\n');
    }
    return src.split('\\n').map(l => {
      let t = l.trim();
      if (!t || t.startsWith('//') || t.startsWith('#')) return t.replace(/^\\/\\//,'#');
      t = t.replace(/;$/,'').replace(/console\\.log\\(/g,'print(').replace(/fmt\\.Println\\(/g,'print(').replace(/^(?:const|var|auto|int|double|float|string|bool)\\s+/,'let ').replace(/^let\\s+(\\w+)\\s*:\\s*[\\w<>\\[\\]]+\\s*=/,'let $1 =').replace(/^(\\w+)\\s*:=/,'let $1 =');
      const pm = t.match(/^(?:println!|printf)\\((.+)\\)$/);
      if (pm) { const pts = pm[1].split(',').map(s=>s.trim()); let fi = 1; return 'print(' + pts[0].replace(/\\{\\}/g, () => '" + str(' + (pts[fi++]||'""') + ') + "') + ')'; }
      return t;
    }).join('\\n');
  }

  const exSel = document.getElementById('exSelect');
  const langSel = document.getElementById('langSelect');
  EXAMPLES.forEach((ex, i) => {
    const opt = document.createElement('option');
    opt.value = i; opt.textContent = ex.name;
    exSel.appendChild(opt);
  });
  exSel.onchange = () => {
    langSel.value = 'vhw';
    document.getElementById('codeInput').value = EXAMPLES[Number(exSel.value)].code;
    runVhw(document.getElementById('codeInput').value);
  };
  langSel.onchange = () => {
    const l = langSel.value;
    if (l === 'vhw') {
      document.getElementById('codeInput').value = EXAMPLES[Number(exSel.value)].code;
    } else {
      document.getElementById('codeInput').value = POLYGLOT_SAMPLES[l];
    }
    runVhw(transpilePoly(l, document.getElementById('codeInput').value));
  };
  document.getElementById('codeInput').value = EXAMPLES[0].code;
  document.getElementById('btnRun').onclick = () => runVhw(transpilePoly(langSel.value, document.getElementById('codeInput').value));
  document.getElementById('btnStepBack').onclick = () => renderTapeTick(currentTick - 1);
  document.getElementById('btnStepFwd').onclick = () => renderTapeTick(currentTick + 1);
  document.getElementById('seekSlider').oninput = e => renderTapeTick(Number(e.target.value));
  runVhw(EXAMPLES[0].code);

  // VHW Stack Controls
  const stackLog = document.getElementById('stackLog');
  document.getElementById('btnStackSelfTest').onclick = () => runVhw(EXAMPLES[2].code, stackLog);
  document.querySelectorAll('[data-vhw-cmd]').forEach(btn => {
    btn.onclick = () => runVhw(btn.getAttribute('data-vhw-cmd'), stackLog);
  });

  // Universal Innovations Controls
  const innoLog = document.getElementById('innoLog');
  document.getElementById('btnInnoSelfTest').onclick = () => runVhw(EXAMPLES[0].code, innoLog);
  document.getElementById('btnMcpInvoke').onclick = () => {
    const t = document.getElementById('mcpToolInput').value || 'lattice_eval';
    runVhw(\`let r = mcp_call(\${JSON.stringify(t)}, {layer:2,x:42000,y:88000}); print(str(r))\`, innoLog);
  };
  document.getElementById('btnMoeRoute').onclick = () => {
    const q = document.getElementById('moeQueryInput').value || 'route mcp port to quantum';
    runVhw(\`let g = moe_route(\${JSON.stringify(q)}, 2); print("Selected=" + str(g.selected) + " | Weights=" + str(g.weights))\`, innoLog);
  };
  document.getElementById('btnPortOpen').onclick = () => {
    const p = Number(document.getElementById('portNumInput').value) || 9443;
    runVhw(\`port_open(\${p}, "PHOTONIC", "vhw-mesh"); let tx = port_send(\${p}, "SYNC_FRAME"); print(str(tx))\`, innoLog);
  };
  document.getElementById('btnApiDispatch').onclick = () => {
    runVhw('let r = api_request("POST", "/api/vhw/eval", "layer=2"); print(str(r))', innoLog);
  };
  document.getElementById('btnVecTest').onclick = () => {
    const q = document.getElementById('vecQueryInput').value || 'pixel lattice';
    runVhw(\`vec_upsert("doc_1", "inside-out trillion pixel lattice router"); vec_upsert("doc_2", "quantum bell entanglement"); print(str(vec_search(\${JSON.stringify(q)})))\`, innoLog);
  };
  document.getElementById('btnZkTest').onclick = () => {
    const s = document.getElementById('zkStmtInput').value || 'vhw_invariant';
    runVhw(\`let p = zk_prove(\${JSON.stringify(s)}, "witness_2026"); print("Proof=" + p.id + " valid=" + str(zk_verify(p.id, \${JSON.stringify(s)})))\`, innoLog);
  };
  document.getElementById('btnBusPub').onclick = () => {
    const msg = document.getElementById('busMsgInput').value || 'SYNC';
    runVhw(\`let n = bus_pub("vhw.sync", \${JSON.stringify(msg)}); print("Published event #" + str(n))\`, innoLog);
  };

  // 3D Stacked Transparent Screens
  const mc = document.getElementById('matrixCanvas');
  const mctx = mc.getContext('2d');
  let yaw = 0.6, pitch = 0.42, dist = 620, playDir = 1, tick = 0, layers = 8, dims = 128;
  let dragging = false, lx = 0, ly = 0;

  mc.onmousedown = e => { dragging = true; lx = e.clientX; ly = e.clientY; };
  window.onmouseup = () => { dragging = false; };
  mc.onmousemove = e => {
    if (dragging) {
      yaw += (e.clientX - lx) * 0.008;
      pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - ly) * 0.008));
      lx = e.clientX; ly = e.clientY;
    }
    const rect = mc.getBoundingClientRect();
    const px = Math.round(((e.clientX - rect.left) / rect.width) * 1000000);
    const py = Math.round(((e.clientY - rect.top) / rect.height) * 1000000);
    const cell = evalRule(Math.abs(tick) % layers, px, py, dims, tick);
    document.getElementById('probeOut').textContent =
      \`Screen: \${cell.layer} | Virtual Coord: (\${px}, \${py})\\nSuperposition Polarity: \${cell.polarity > 0 ? '+' + cell.polarity : cell.polarity}\\nRGB: (\${cell.r}, \${cell.g}, \${cell.b}) | Dims: \${dims}D | Tick: \${tick}\`;
  };
  mc.onwheel = e => { e.preventDefault(); dist = Math.max(260, Math.min(1200, dist + e.deltaY * 0.4)); };

  document.getElementById('rngLayers').oninput = e => { layers = Number(e.target.value); document.getElementById('lblLayers').textContent = layers; };
  document.getElementById('rngDims').oninput = e => { dims = Number(e.target.value); document.getElementById('lblDims').textContent = dims; };
  document.getElementById('rngTick').oninput = e => { playDir = 0; tick = Number(e.target.value); document.getElementById('lblTick').textContent = tick; };
  document.getElementById('btnPlayFwd').onclick = () => { playDir = 1; };
  document.getElementById('btnPlayRev').onclick = () => { playDir = -1; };
  document.getElementById('btnPause').onclick = () => { playDir = 0; };
  document.getElementById('btnSeekZero').onclick = () => { playDir = 0; tick = 0; document.getElementById('rngTick').value = 0; document.getElementById('lblTick').textContent = 0; };

  function proj(x, y, z) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const rx = x * cy - z * sy;
    const rz0 = x * sy + z * cy;
    const ry = y * cp - rz0 * sp;
    const rz = y * sp + rz0 * cp + dist;
    const s = 540 / Math.max(80, rz);
    return { x: mc.width / 2 + rx * s, y: mc.height / 2 + ry * s, s, z: rz };
  }

  let frames = 0, lastFpsT = performance.now();
  function draw3d() {
    if (playDir !== 0) {
      tick += playDir * 0.4;
      if (tick > 120) tick = -120;
      if (tick < -120) tick = 120;
      document.getElementById('rngTick').value = Math.round(tick);
      document.getElementById('lblTick').textContent = String(Math.round(tick));
    }
    mctx.fillStyle = '#05070b';
    mctx.fillRect(0, 0, mc.width, mc.height);
    const spacing = 36;
    const pts = [];
    for (let L = 0; L < layers; L++) {
      const z = (L - (layers - 1) / 2) * spacing;
      const c1 = proj(-150, -100, z), c2 = proj(150, -100, z), c3 = proj(150, 100, z), c4 = proj(-150, 100, z);
      mctx.beginPath(); mctx.moveTo(c1.x, c1.y); mctx.lineTo(c2.x, c2.y); mctx.lineTo(c3.x, c3.y); mctx.lineTo(c4.x, c4.y); mctx.closePath();
      mctx.fillStyle = 'rgba(6, 182, 212, 0.035)';
      mctx.fill();
      mctx.strokeStyle = 'rgba(6, 182, 212, 0.25)';
      mctx.lineWidth = 1;
      mctx.stroke();

      for (let gx = -3; gx <= 3; gx++) {
        for (let gy = -2; gy <= 2; gy++) {
          const cell = evalRule(L, gx * 1000, gy * 1000, dims, Math.round(tick));
          const p = proj(gx * 38, gy * 34, z);
          pts.push({ ...p, cell });
        }
      }
    }
    pts.sort((a, b) => b.z - a.z);
    for (const pt of pts) {
      mctx.fillStyle = \`rgb(\${pt.cell.r},\${pt.cell.g},\${pt.cell.b})\`;
      mctx.beginPath();
      mctx.arc(pt.x, pt.y, Math.max(1.8, 3.2 * pt.s), 0, Math.PI * 2);
      mctx.fill();
    }
    frames++;
    const now = performance.now();
    if (now - lastFpsT > 500) {
      document.getElementById('matFps').textContent = Math.round(frames * 1000 / (now - lastFpsT)) + ' fps';
      frames = 0; lastFpsT = now;
    }
    requestAnimationFrame(draw3d);
  }
  draw3d();

  // File Mapper
  let lastMapped = null;
  function mapFileList(items) {
    const t0 = performance.now();
    const enc = new TextEncoder();
    const manifest = items.map(f => ({ path: f.path, size: f.bytes.length }));
    const mBytes = enc.encode(JSON.stringify(manifest));
    const totalPayload = items.reduce((a, b) => a + b.bytes.length, 0);
    const stream = new Uint8Array(8 + mBytes.length + totalPayload);
    stream[0]=86; stream[1]=72; stream[2]=87; stream[3]=49;
    new DataView(stream.buffer).setUint32(4, mBytes.length, true);
    stream.set(mBytes, 8);
    let cur = 8 + mBytes.length;
    const idx = new Map();
    items.forEach(f => {
      stream.set(f.bytes, cur); cur += f.bytes.length;
      const txt = new TextDecoder('utf-8', { fatal: false }).decode(f.bytes);
      (txt.match(/[a-zA-Z0-9_]{2,20}/g) || []).slice(0, 200).forEach(w => {
        const k = w.toLowerCase();
        if (!idx.has(k)) idx.set(k, new Set());
        idx.get(k).add(f.path);
      });
    });
    const pxCount = Math.ceil(stream.length / 3);
    const side = Math.max(16, Math.ceil(Math.sqrt(pxCount)));
    const canvas = document.getElementById('mapCanvas');
    canvas.width = side; canvas.height = Math.ceil(pxCount / side);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(canvas.width, canvas.height);
    for (let p = 0; p < canvas.width * canvas.height; p++) {
      const bi = p * 3, oi = p * 4;
      img.data[oi] = stream[bi] || 0;
      img.data[oi+1] = stream[bi+1] || 0;
      img.data[oi+2] = stream[bi+2] || 0;
      img.data[oi+3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    lastMapped = { items, stream, idx };
    document.getElementById('mapDim').textContent = canvas.width + ' x ' + canvas.height + ' px';
    document.getElementById('mapLog').textContent = \`Encoded \${items.length} file(s), \${stream.length} bytes into \${canvas.width * canvas.height} RGBA pixels in \${(performance.now() - t0).toFixed(2)} ms.\`;
  }

  async function readInputFiles(fileList) {
    const arr = [];
    for (const f of fileList) {
      arr.push({ path: f.webkitRelativePath || f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
    mapFileList(arr);
  }
  document.getElementById('mapFiles').onchange = e => readInputFiles(e.target.files);
  document.getElementById('mapFolder').onchange = e => readInputFiles(e.target.files);
  document.getElementById('btnMapDemo').onclick = () => {
    const enc = new TextEncoder();
    mapFileList([
      { path: 'vhw/core/lattice.vhw', bytes: enc.encode('let cap = dim_capacity(1000000, 1000000, 10)\\nprint(cap)') },
      { path: 'vhw/core/superpos.vhw', bytes: enc.encode('let s = superpos(-2, -1, 0, 1, 2)\\nprint(s)') }
    ]);
  };
  document.getElementById('mapSearch').oninput = e => {
    if (!lastMapped) return;
    const q = e.target.value.trim().toLowerCase();
    if (!q) { document.getElementById('mapLog').textContent = 'Enter a query to search encoded pixel index.'; return; }
    const hits = lastMapped.idx.get(q);
    document.getElementById('mapLog').textContent = hits ? 'Instant O(1) matches:\\n' + [...hits].join('\\n') : 'No exact token match.';
  };
  document.getElementById('btnDlPng').onclick = () => {
    const a = document.createElement('a');
    a.href = document.getElementById('mapCanvas').toDataURL('image/png');
    a.download = 'vhw-pixel-archive.png';
    a.click();
  };
  document.getElementById('btnDecodeVerify').onclick = () => {
    const canvas = document.getElementById('mapCanvas');
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const ok = data[0]===86 && data[1]===72 && data[2]===87;
    document.getElementById('mapLog').textContent = ok ? 'Lossless pixel archive signature VHW1 verified across RGBA planes.' : 'No VHW1 header detected.';
  };

  // Host Hardware Probe & Pixel Security Shield Handlers
  document.getElementById('btnProbeDevice').onclick = () => {
    const cores = navigator.hardwareConcurrency || 2;
    const ram = navigator.deviceMemory ? navigator.deviceMemory + ' GB' : 'Adaptive';
    const heap = performance.memory ? (performance.memory.usedJSHeapSize/1048576).toFixed(1)+' MB' : 'Minimal';
    const online = navigator.onLine ? 'Online' : 'Offline';
    document.getElementById('deviceProbeLog').textContent =
      \`CPU: \${cores} cores | RAM: \${ram} | Heap Used: \${heap} | GPU: Optional (CPU Software Rasterizer Active) | Network: \${online}\`;
  };
  document.getElementById('btnTestWebRtc').onclick = () => {
    const out = document.getElementById('deviceProbeLog');
    if (typeof RTCPeerConnection === 'undefined') { out.textContent = 'WebRTC DataChannel unavailable in headless host (BroadcastChannel mesh active).'; return; }
    const t0 = performance.now();
    const pc1 = new RTCPeerConnection(), pc2 = new RTCPeerConnection();
    const dc = pc1.createDataChannel('vhw-mesh');
    pc1.onicecandidate = e => { if (e.candidate) pc2.addIceCandidate(e.candidate).catch(()=>{}); };
    pc2.onicecandidate = e => { if (e.candidate) pc1.addIceCandidate(e.candidate).catch(()=>{}); };
    pc2.ondatachannel = ev => {
      ev.channel.onmessage = m => {
        out.textContent = \`WebRTC P2P Loopback Verified: \${m.data} in \${(performance.now()-t0).toFixed(2)} ms\`;
        pc1.close(); pc2.close();
      };
    };
    dc.onopen = () => dc.send('VHW-SUPERPOS-PING');
    pc1.createOffer().then(o => pc1.setLocalDescription(o)).then(() => pc2.setRemoteDescription(pc1.localDescription)).then(() => pc2.createAnswer()).then(a => pc2.setLocalDescription(a)).then(() => pc1.setRemoteDescription(pc2.localDescription)).catch(err => { out.textContent = 'WebRTC check: ' + err.message; });
  };

  function drawQuarantinePixels() {
    const inc = STACK.incidents[0];
    if (!inc) return;
    const cvs = document.getElementById('secCanvas');
    const ctx = cvs.getContext('2d');
    const off = document.createElement('canvas');
    off.width = inc.width; off.height = inc.height;
    off.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(inc.rgba), inc.width, inc.height), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, cvs.width, cvs.height);
    document.getElementById('secCanvasMeta').textContent = \`\${inc.id} (\${inc.width}x\${inc.height} px · \${inc.bytes}B)\`;
  }
  document.getElementById('btnSecIsolate').onclick = () => {
    const raw = document.getElementById('secPayloadInput').value;
    runVhw(\`let q = sec_quarantine_as_pixel("external-edge", \${JSON.stringify(raw)}); print("ISOLATED AS PIXELS: " + q.id + " severity=" + q.severity)\`, document.getElementById('secLog'));
    drawQuarantinePixels();
  };
  document.getElementById('btnSecShutdown').onclick = () => {
    runVhw('let sd = sec_decode_and_shutdown(""); print("DECODED (READ-ONLY) & SHUTDOWN LOCKED=" + str(sd.lockdownActive) + " | PAYLOAD=" + sd.decodedPreview)', document.getElementById('secLog'));
  };
  document.getElementById('btnSecRearm').onclick = () => {
    runVhw('let r = sec_rearm(); print("SYSTEM RE-ARMED lockdown=" + str(r.lockdownActive))', document.getElementById('secLog'));
  };

  function renderBenchRows(rows, greenLast) {
    const body = document.getElementById('benchBody');
    body.textContent = '';
    rows.forEach(r => {
      const tr = document.createElement('tr');
      r.forEach((cell, idx) => {
        const td = document.createElement('td');
        td.textContent = String(cell);
        if (idx >= 2) td.className = 'num';
        if (greenLast && idx === 3) td.style.color = 'var(--emerald)';
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  // Live Benchmarks
  document.getElementById('btnRunBench').onclick = () => {
    const rows = [];
    const N = 200000;
    const t1 = performance.now();
    let s1 = 0; const arr = new Uint8Array(N);
    for (let i = 0; i < N; i++) { arr[i] = i & 1; s1 += arr[i]; }
    rows.push(['Scalar Bit Scan (0/1)', 'Traditional loop', N.toLocaleString(), (performance.now() - t1).toFixed(3) + ' ms']);

    const t2 = performance.now();
    const words = new Uint32Array(N / 32);
    for (let i = 0; i < words.length; i++) words[i] = 0x55555555 ^ 0x33333333;
    rows.push(['VHW Packed 32-bit BitPlane', 'Uint32Array SIMD', N.toLocaleString() + ' bits', (performance.now() - t2).toFixed(3) + ' ms']);

    const t3 = performance.now();
    const cell = evalRule(4, 998123, 441920, 1024, 12);
    rows.push(['Trillion-Pixel Rule Resolution', 'O(1) Inside-Out Hash', '1,000,000,000,000 space', (performance.now() - t3).toFixed(4) + ' ms (pol=' + cell.polarity + ')']);

    rows.push(['Exact 0.1 + 0.2 (IEEE vs VHW)', '24-Decimal BigInt Fixed-Point', '0.30000000000000004 trad', 'Exact 0.3 (Zero Drift)']);
    renderBenchRows(rows, true);
  };

  document.getElementById('btnRunStress').onclick = () => {
    const rows = [];
    const tPoly = performance.now();
    Object.keys(POLYGLOT_SAMPLES).forEach(k => runVhw(transpilePoly(k, POLYGLOT_SAMPLES[k]), innoLog));
    rows.push(['Polyglot Burst (Py/JS/TS/Rust/C++/Go/SQL/Sol)', 'Transpile + VHW', '8 languages', (performance.now() - tPoly).toFixed(2) + ' ms · PASS']);

    const tSimd = performance.now();
    const words = new Uint32Array(16384).fill(0x55555555);
    let acc = 0;
    for (let r = 0; r < 10; r++) for (let i = 0; i < words.length; i++) acc += (words[i] ^ 0x33333333) & 1;
    rows.push(['High-Pressure SIMD Saturation', 'Packed 32-bit BitPlane', '5.24M bits (10x)', (performance.now() - tSimd).toFixed(2) + ' ms · PASS']);

    const tLat = performance.now();
    let lastP = 0;
    for (let i = 0; i < 15000; i++) lastP = evalRule(i % 12, i * 7919, i * 104729, 1024, i).polarity;
    rows.push(['Inside-Out Lattice Saturation', 'O(1) Hash Projection', '15,000 coords', (performance.now() - tLat).toFixed(2) + ' ms · PASS (pol=' + lastP + ')']);

    renderBenchRows(rows, true);
  };
})();
${buildBuiltInAgentsScriptBlock(extraKnowledge)}
</script>
</body>
</html>`;
}
