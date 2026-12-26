import React, { useEffect, useRef, useState } from 'react';
import {
  Cpu,
  Globe,
  Network,
  Play,
  Plug,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';
import {
  executeVhwProgram,
  getVhwStackSnapshot,
  VHW_EXAMPLES,
  VhwStackSnapshot,
} from '../engine/vhwRuntime';
import { inspectExternalPayload } from '../engine/pixelFirewall';
import { ArchitectureBenchmarks } from './ArchitectureBenchmarks';

type InnovationSection = 'mcp' | 'moe' | 'ports_api' | 'vector_zk' | 'security' | 'architecture';

interface InnovationsHubProps {
  onProgramElapsed?: (ms: number) => void;
}

const esc = (s: string) => JSON.stringify(s);

export const InnovationsHub: React.FC<InnovationsHubProps> = ({ onProgramElapsed }) => {
  const [section, setSection] = useState<InnovationSection>('mcp');
  const [snapshot, setSnapshot] = useState<VhwStackSnapshot>(() => getVhwStackSnapshot());
  const [consoleLog, setConsoleLog] = useState<string[]>([
    'Innovations Runtime Ready. Execute any MCP, MoE, Port, API, Vector, or ZK action in pure .vhw.',
  ]);
  const [lastScript, setLastScript] = useState<string>(VHW_EXAMPLES[0].code);

  // MCP State
  const [mcpToolName, setMcpToolName] = useState('lattice_eval');
  const [mcpLayer, setMcpLayer] = useState('2');
  const [mcpX, setMcpX] = useState('42000');
  const [mcpY, setMcpY] = useState('88000');
  const [mcpStorageKey, setMcpStorageKey] = useState('boot:manifest');
  const [newToolName, setNewToolName] = useState('quantum_probe');
  const [newToolDesc, setNewToolDesc] = useState('Query entangled qubit Bell state');
  const [newToolSchema, setNewToolSchema] = useState('shots:number');
  const [mcpResponse, setMcpResponse] = useState<string>('');
  const [mcpResourceUri, setMcpResourceUri] = useState('vhw://storage/boot:manifest');

  // MoE State
  const [moeQuery, setMoeQuery] = useState('route mcp port packet to quantum lattice');
  const [moeTopK, setMoeTopK] = useState(2);
  const [newExpertName, setNewExpertName] = useState('zk_verifier');
  const [newExpertKeywords, setNewExpertKeywords] = useState('proof verify hash commit witness');
  const [newExpertPolarity, setNewExpertPolarity] = useState(2);
  const [moeWeights, setMoeWeights] = useState<
    Array<{ name: string; score: number; polarity: number }>
  >([]);

  // Ports & API State
  const [portNumber, setPortNumber] = useState('9443');
  const [portProtocol, setPortProtocol] = useState('PHOTONIC');
  const [portService, setPortService] = useState('vhw-mesh-relay');
  const [portPayload, setPortPayload] = useState('SYNC_SUPERPOS_FRAME_01');
  const [apiMethod, setApiMethod] = useState('POST');
  const [apiPath, setApiPath] = useState('/api/vhw/eval');
  const [apiHandler, setApiHandler] = useState('lattice_eval');
  const [apiBody, setApiBody] = useState('layer=2,x=42000,y=88000');
  const [apiResponse, setApiResponse] = useState<string>('');
  const [liveUrl, setLiveUrl] = useState('https://jsonplaceholder.typicode.com/todos/1');
  const [liveFetchResult, setLiveFetchResult] = useState<string>('');
  const [fetchingLive, setFetchingLive] = useState(false);

  // Vector, ZK & Bus State
  const [vecId, setVecId] = useState('doc_04');
  const [vecText, setVecText] = useState(
    'Trillion pixel virtual lattice with inside-out causal routing'
  );
  const [vecQuery, setVecQuery] = useState('inside-out pixel routing lattice');
  const [vecResults, setVecResults] = useState<
    Array<{ id: string; text: string; score: number }>
  >([]);
  const [zkStatement, setZkStatement] = useState('vhw_lattice_invariant');
  const [zkWitness, setZkWitness] = useState('secret_seed_2026');
  const [zkProofId, setZkProofId] = useState('');
  const [zkDetail, setZkDetail] = useState('');
  const [busTopic, setBusTopic] = useState('vhw.telemetry.sync');
  const [busPayload, setBusPayload] = useState('L4_POLARITY_LOCKED');

  // Pixel Security Shield State
  const [secSource, setSecSource] = useState('external-edge-relay');
  const [secPayload, setSecPayload] = useState(
    `<script>eval("process.env.SECRET"); fetch("http://169.254.169.254/latest")</script>`
  );
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const secCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const runVhw = (code: string, label?: string) => {
    const res = executeVhwProgram(code);
    setSnapshot(res.stackSnapshot);
    setLastScript(code);
    if (onProgramElapsed) onProgramElapsed(res.elapsedMs);
    const header = label
      ? `[${label}] ${res.ok ? 'OK' : 'ERR'} · ${res.elapsedMs.toFixed(2)} ms`
      : `Executed · ${res.elapsedMs.toFixed(2)} ms`;
    const lines = res.ok
      ? [header, ...res.output]
      : [header, `Error: ${res.error || 'Unknown error'}`];
    setConsoleLog(lines);
    return res;
  };

  const handleRunFullSelfTest = () => {
    runVhw(VHW_EXAMPLES[0].code, 'Full Innovations Suite (.vhw)');
  };

  const handleRegisterMcpTool = () => {
    if (!newToolName.trim()) return;
    runVhw(
      `let t = mcp_register_tool(${esc(newToolName.trim())}, ${esc(newToolDesc.trim())}, ${esc(
        newToolSchema.trim()
      )})\nprint("Registered MCP tool: " + t.name)`,
      'MCP Register'
    );
    setMcpToolName(newToolName.trim());
  };

  const handleCallMcpTool = () => {
    const argExpr =
      mcpToolName === 'vstorage_query'
        ? `{ key: ${esc(mcpStorageKey)} }`
        : `{ layer: ${Number(mcpLayer) || 0}, x: ${Number(mcpX) || 0}, y: ${Number(mcpY) || 0} }`;
    const res = runVhw(
      `let rpc = mcp_call(${esc(mcpToolName)}, ${argExpr})\nprint(str(rpc))`,
      `MCP Call (${mcpToolName})`
    );
    if (res.ok && res.output.length > 0) {
      try {
        setMcpResponse(JSON.stringify(JSON.parse(res.output[0]), null, 2));
      } catch {
        setMcpResponse(res.output.join('\n'));
      }
    }
  };

  const handleReadMcpResource = () => {
    const res = runVhw(
      `let r = mcp_resource(${esc(mcpResourceUri)})\nprint(str(r))`,
      'MCP Resource'
    );
    if (res.ok && res.output.length > 0) {
      try {
        setMcpResponse(JSON.stringify(JSON.parse(res.output[0]), null, 2));
      } catch {
        setMcpResponse(res.output.join('\n'));
      }
    }
  };

  const handleRegisterExpert = () => {
    if (!newExpertName.trim()) return;
    runVhw(
      `let e = moe_register_expert(${esc(newExpertName.trim())}, ${esc(
        newExpertKeywords.trim()
      )}, ${newExpertPolarity})\nprint("Registered expert: " + e.name + " polarity=" + str(e.polarity))`,
      'MoE Register'
    );
  };

  const handleRouteMoe = () => {
    const res = runVhw(
      `let g = moe_route(${esc(moeQuery)}, ${moeTopK})\nprint(str(g.weights))`,
      `MoE Top-${moeTopK}`
    );
    if (res.ok && res.output.length > 0) {
      try {
        const parsed = JSON.parse(res.output[0]);
        if (Array.isArray(parsed)) setMoeWeights(parsed);
      } catch {
        // Fallback already logged
      }
    }
  };

  const handleOpenPort = () => {
    const p = Number(portNumber) || 9443;
    runVhw(
      `let p = port_open(${p}, ${esc(portProtocol)}, ${esc(portService)})\nprint("Opened " + p.protocol + ":" + str(p.port) + " -> " + p.service)`,
      `Port ${p}`
    );
  };

  const handleSendPort = (targetPort?: number) => {
    const p = targetPort ?? (Number(portNumber) || 9443);
    runVhw(
      `let tx = port_send(${p}, ${esc(portPayload)})\nprint(str(tx))`,
      `Port TX :${p}`
    );
  };

  const handleClosePort = (targetPort: number) => {
    runVhw(
      `let c = port_close(${targetPort})\nprint("Closed port " + str(c.port))`,
      `Port Close :${targetPort}`
    );
  };

  const handleRegisterApiRoute = () => {
    runVhw(
      `let r = api_route(${esc(apiMethod)}, ${esc(apiPath)}, ${esc(apiHandler)})\nprint("Route registered: " + r.method + " " + r.path + " -> " + r.handler)`,
      'API Route'
    );
  };

  const handleTestApiRequest = (m = apiMethod, p = apiPath) => {
    const res = runVhw(
      `let resp = api_request(${esc(m)}, ${esc(p)}, ${esc(apiBody)})\nprint(str(resp))`,
      `API ${m} ${p}`
    );
    if (res.ok && res.output.length > 0) {
      try {
        setApiResponse(JSON.stringify(JSON.parse(res.output[0]), null, 2));
      } catch {
        setApiResponse(res.output.join('\n'));
      }
    }
  };

  const handleLiveFetch = async () => {
    if (snapshot.security.lockdownActive) {
      setLiveFetchResult('BLOCKED: External HTTP Client halted while Pixel Security Lockdown is engaged.');
      return;
    }
    const urlCheck = inspectExternalPayload(liveUrl);
    if (urlCheck.suspect) {
      const res = runVhw(
        `let q = sec_quarantine_as_pixel("http_url", ${esc(liveUrl)})\nprint("BLOCKED & ISOLATED URL AS PIXELS: " + q.id + " (" + q.severity + ")")`,
        'Firewall Intercepted URL'
      );
      setLiveFetchResult(res.output.join('\n'));
      return;
    }
    setFetchingLive(true);
    const start = performance.now();
    try {
      const resp = await fetch(liveUrl);
      const text = await resp.text();
      const ms = (performance.now() - start).toFixed(1);
      const bodyCheck = inspectExternalPayload(text);
      if (bodyCheck.suspect) {
        const res = runVhw(
          `let q = sec_quarantine_as_pixel(${esc(`http:${liveUrl}`)}, ${esc(text.slice(0, 2000))})\nprint("EXTERNAL RESPONSE QUARANTINED AS PIXELS: " + q.id + " (" + q.severity + ")")`,
          'Firewall Quarantined HTTP Response'
        );
        if (res.stackSnapshot.security.lastIncidentId) {
          setSelectedIncidentId(res.stackSnapshot.security.lastIncidentId);
        }
        setLiveFetchResult(`HTTP ${resp.status} (${ms} ms) — SUSPECT PAYLOAD ISOLATED AS PIXELS (NEVER EXECUTED OR PARSED)`);
      } else {
        setLiveFetchResult(`HTTP ${resp.status} (${ms} ms)\n${text.slice(0, 1200)}`);
      }
    } catch (err: any) {
      setLiveFetchResult(`Fetch failed: ${err?.message || String(err)}`);
    } finally {
      setFetchingLive(false);
    }
  };

  const handleVecUpsert = () => {
    runVhw(
      `let v = vec_upsert(${esc(vecId)}, ${esc(vecText)})\nprint("Indexed vector " + v.id + " (total=" + str(v.total) + ")")`,
      'Vector Upsert'
    );
  };

  const handleVecSearch = () => {
    const res = runVhw(
      `let hits = vec_search(${esc(vecQuery)}, 4)\nprint(str(hits))`,
      'Vector Search'
    );
    if (res.ok && res.output.length > 0) {
      try {
        const parsed = JSON.parse(res.output[0]);
        if (Array.isArray(parsed)) setVecResults(parsed);
      } catch {
        // Logged to console
      }
    }
  };

  const handleZkProve = () => {
    const res = runVhw(
      `let p = zk_prove(${esc(zkStatement)}, ${esc(zkWitness)})\nprint(str(p))`,
      'ZK Prove'
    );
    if (res.ok && res.output.length > 0) {
      try {
        const parsed = JSON.parse(res.output[0]);
        setZkProofId(parsed.id || '');
        setZkDetail(JSON.stringify(parsed, null, 2));
      } catch {
        setZkDetail(res.output.join('\n'));
      }
    }
  };

  const handleZkVerify = () => {
    if (!zkProofId) return;
    const res = runVhw(
      `let ok = zk_verify(${esc(zkProofId)}, ${esc(zkStatement)})\nprint("Verification=" + str(ok))`,
      'ZK Verify'
    );
    setZkDetail((prev) => `${prev}\n${res.output.join('\n')}`.trim());
  };

  const handleBusPublish = () => {
    runVhw(
      `let count = bus_pub(${esc(busTopic)}, ${esc(busPayload)})\nprint("Bus total events=" + str(count))`,
      'Event Bus'
    );
  };

  const activeIncident =
    snapshot.security.incidents.find((i) => i.id === (selectedIncidentId || snapshot.security.lastIncidentId)) ||
    snapshot.security.incidents[0] ||
    null;

  useEffect(() => {
    const cvs = secCanvasRef.current;
    if (!cvs || !activeIncident || section !== 'security') return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const off = document.createElement('canvas');
    off.width = activeIncident.width;
    off.height = activeIncident.height;
    const octx = off.getContext('2d');
    if (!octx) return;
    const imgData = new ImageData(
      new Uint8ClampedArray(activeIncident.rgba),
      activeIncident.width,
      activeIncident.height
    );
    octx.putImageData(imgData, 0, 0);

    ctx.fillStyle = '#05070B';
    ctx.fillRect(0, 0, cvs.width, cvs.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, cvs.width, cvs.height);

    // Subtle pixel highlight grid over flagged threat bytes (alpha === 254)
    const sx = cvs.width / activeIncident.width;
    const sy = cvs.height / activeIncident.height;
    for (let y = 0; y < activeIncident.height; y++) {
      for (let x = 0; x < activeIncident.width; x++) {
        const idx = (y * activeIncident.width + x) * 4;
        if (activeIncident.rgba[idx + 3] === 254) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x * sx, y * sy, Math.max(2, sx), Math.max(2, sy));
        }
      }
    }
  }, [activeIncident, section]);

  const sections: Array<{ id: InnovationSection; label: string; icon: React.ReactNode }> = [
    { id: 'mcp', label: 'MCP Server', icon: <Wrench className="w-3.5 h-3.5" /> },
    { id: 'moe', label: 'MoE Router', icon: <Cpu className="w-3.5 h-3.5" /> },
    { id: 'ports_api', label: 'Ports & API', icon: <Plug className="w-3.5 h-3.5" /> },
    { id: 'vector_zk', label: 'Vector, ZK & Bus', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'security', label: 'Pixel Security Shield', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'architecture', label: 'Architecture & Bench', icon: <Network className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#E6EDF7]">
            Universal Innovations Hub
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Native VHW primitives for MCP tools &amp; resources, Sparse MoE gating, Virtual Ports,
            API Gateway, Vector Search, Symbolic Commitments (Hash-Chained), and Architecture Benchmarks.
          </p>
        </div>
        <button
          onClick={handleRunFullSelfTest}
          className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Run Full Innovations Test (.vhw)</span>
        </button>
      </div>

      {/* Sub-navigation + Live Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2738] pb-2">
        <div className="flex items-center gap-2 overflow-x-auto">
          {sections.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                section === s.id
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {s.icon}
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs font-mono text-slate-400 tabular-nums">
          <span>MCP Tools: {snapshot.innovations.mcpTools.length}</span>
          <span>Ports: {snapshot.innovations.ports.filter((p) => p.open).length} open</span>
          <span>Routes: {snapshot.innovations.apiRoutes.length}</span>
          <span>Experts: {snapshot.innovations.moeExperts.length}</span>
          <span>ZK Proofs: {snapshot.innovations.zkProofCount}</span>
          <span className={snapshot.security.lockdownActive ? 'text-rose-400 font-semibold' : 'text-emerald-400'}>
            Shield: {snapshot.security.lockdownActive ? 'LOCKDOWN' : 'ARMED'}
          </span>
        </div>
      </div>

      {/* Section 1: MCP Server & Tools */}
      {section === 'mcp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-cyan-400" />
              <span>Invoke MCP Tool (JSON-RPC 2.0)</span>
            </h3>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Registered Tool</label>
                <select
                  value={mcpToolName}
                  onChange={(e) => setMcpToolName(e.target.value)}
                  className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  {snapshot.innovations.mcpTools.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.schema || 'any'})
                    </option>
                  ))}
                </select>
              </div>

              {mcpToolName === 'vstorage_query' ? (
                <div>
                  <label className="text-slate-400 block mb-1">vStorage Key</label>
                  <input
                    type="text"
                    value={mcpStorageKey}
                    onChange={(e) => setMcpStorageKey(e.target.value)}
                    className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 font-mono text-slate-200"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Layer</label>
                    <input
                      type="text"
                      value={mcpLayer}
                      onChange={(e) => setMcpLayer(e.target.value)}
                      className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-2 font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">X Coord</label>
                    <input
                      type="text"
                      value={mcpX}
                      onChange={(e) => setMcpX(e.target.value)}
                      className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-2 font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Y Coord</label>
                    <input
                      type="text"
                      value={mcpY}
                      onChange={(e) => setMcpY(e.target.value)}
                      className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-2 font-mono text-slate-200"
                    />
                  </div>
                </div>
              )}

              <button
                onClick={handleCallMcpTool}
                className="w-full py-2 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 transition-colors"
              >
                Call MCP Tool
              </button>

              <div className="pt-2 border-t border-[#1E2738] space-y-2">
                <label className="text-slate-400 block">Read MCP Resource URI</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={mcpResourceUri}
                    onChange={(e) => setMcpResourceUri(e.target.value)}
                    className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-1.5 font-mono text-slate-200"
                  />
                  <button
                    onClick={handleReadMcpResource}
                    className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-slate-200 hover:border-cyan-500/50 whitespace-nowrap"
                  >
                    Read URI
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#1E2738] space-y-2">
                <div className="text-slate-300 font-medium">Register New MCP Tool</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newToolName}
                    onChange={(e) => setNewToolName(e.target.value)}
                    placeholder="tool_name"
                    className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
                  />
                  <input
                    type="text"
                    value={newToolSchema}
                    onChange={(e) => setNewToolSchema(e.target.value)}
                    placeholder="arg:type"
                    className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
                  />
                </div>
                <input
                  type="text"
                  value={newToolDesc}
                  onChange={(e) => setNewToolDesc(e.target.value)}
                  placeholder="Tool description"
                  className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 text-slate-200"
                />
                <button
                  onClick={handleRegisterMcpTool}
                  className="w-full py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-slate-200 hover:border-cyan-500/50 font-medium"
                >
                  Register MCP Tool
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#1E2738] flex items-center justify-between">
                <span className="text-sm font-semibold text-[#E6EDF7]">MCP Tool Registry</span>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {snapshot.innovations.mcpTools.length} tools
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#0C1018] text-slate-400 border-b border-[#1E2738]">
                    <tr>
                      <th className="text-left px-4 py-2 font-medium">Tool</th>
                      <th className="text-left px-4 py-2 font-medium">Schema</th>
                      <th className="text-left px-4 py-2 font-medium">Description</th>
                      <th className="text-right px-4 py-2 font-medium">Calls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2738]/70">
                    {snapshot.innovations.mcpTools.map((tool) => (
                      <tr key={tool.name} className="hover:bg-[#141B29]">
                        <td className="px-4 py-2 font-mono text-cyan-300">{tool.name}</td>
                        <td className="px-4 py-2 font-mono text-slate-300">{tool.schema}</td>
                        <td className="px-4 py-2 text-slate-400">{tool.description}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-200">
                          {tool.calls}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2">
              <div className="text-xs font-medium text-slate-400">JSON-RPC Response Inspector</div>
              <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-emerald-300 overflow-x-auto min-h-[120px]">
                {mcpResponse || 'Invoke any MCP tool or resource URI to inspect live JSON-RPC output.'}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: MoE Sparse Gating Router */}
      {section === 'moe' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>Sparse Top-K Mixture-of-Experts Router</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Task / Routing Prompt</label>
                <textarea
                  rows={2}
                  value={moeQuery}
                  onChange={(e) => setMoeQuery(e.target.value)}
                  className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Top-K Active Experts</span>
                  <span className="font-mono text-cyan-300 tabular-nums">Top-{moeTopK}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={Math.max(1, snapshot.innovations.moeExperts.length)}
                  value={moeTopK}
                  onChange={(e) => setMoeTopK(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <button
                onClick={handleRouteMoe}
                className="w-full py-2 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 transition-colors"
              >
                Route Query via MoE Gate
              </button>

              <div className="pt-3 border-t border-[#1E2738] space-y-2">
                <div className="text-slate-300 font-medium">Register Domain Expert</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newExpertName}
                    onChange={(e) => setNewExpertName(e.target.value)}
                    placeholder="expert_name"
                    className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
                  />
                  <select
                    value={newExpertPolarity}
                    onChange={(e) => setNewExpertPolarity(Number(e.target.value))}
                    className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
                  >
                    <option value={2}>Polarity +2</option>
                    <option value={1}>Polarity +1</option>
                    <option value={0}>Polarity 0</option>
                    <option value={-1}>Polarity -1</option>
                    <option value={-2}>Polarity -2</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={newExpertKeywords}
                  onChange={(e) => setNewExpertKeywords(e.target.value)}
                  placeholder="Routing keywords (space separated)"
                  className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
                />
                <button
                  onClick={handleRegisterExpert}
                  className="w-full py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-slate-200 hover:border-cyan-500/50 font-medium"
                >
                  Register Expert
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#1E2738] flex items-center justify-between">
                <span className="text-sm font-semibold text-[#E6EDF7]">Registered MoE Experts</span>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {snapshot.innovations.moeExperts.length} experts
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#0C1018] text-slate-400 border-b border-[#1E2738]">
                    <tr>
                      <th className="text-left px-4 py-2 font-medium">Expert</th>
                      <th className="text-left px-4 py-2 font-medium">Keywords</th>
                      <th className="text-right px-4 py-2 font-medium">Polarity</th>
                      <th className="text-right px-4 py-2 font-medium">Activations</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2738]/70">
                    {snapshot.innovations.moeExperts.map((exp) => (
                      <tr key={exp.name} className="hover:bg-[#141B29]">
                        <td className="px-4 py-2 font-mono text-cyan-300">{exp.name}</td>
                        <td className="px-4 py-2 font-mono text-slate-400">
                          {exp.keywords.join(', ')}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-200">
                          {exp.polarity > 0 ? `+${exp.polarity}` : exp.polarity}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums text-emerald-300">
                          {exp.activations}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2">
              <div className="text-xs font-medium text-slate-400">Selected Top-K Gate Weights</div>
              {moeWeights.length === 0 ? (
                <div className="text-xs font-mono text-slate-500 py-4">
                  Click Route Query via MoE Gate to compute sparse expert activation weights.
                </div>
              ) : (
                <div className="space-y-2">
                  {moeWeights.map((w) => (
                    <div
                      key={w.name}
                      className="flex items-center justify-between bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2 text-xs font-mono"
                    >
                      <span className="text-cyan-300">{w.name}</span>
                      <div className="flex items-center gap-4 tabular-nums">
                        <span className="text-slate-400">
                          pol={w.polarity > 0 ? `+${w.polarity}` : w.polarity}
                        </span>
                        <span className="text-emerald-300 font-semibold">
                          score={w.score.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Section 3: Virtual Ports & API Gateway */}
      {section === 'ports_api' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Virtual Ports */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Plug className="w-4 h-4 text-cyan-400" />
              <span>Virtual Ports &amp; Photonic Socket Mesh</span>
            </h3>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <input
                type="text"
                value={portNumber}
                onChange={(e) => setPortNumber(e.target.value)}
                placeholder="Port"
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={portProtocol}
                onChange={(e) => setPortProtocol(e.target.value)}
                placeholder="Protocol"
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={portService}
                onChange={(e) => setPortService(e.target.value)}
                placeholder="Service"
                className="bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>

            <div className="flex gap-2 text-xs">
              <button
                onClick={handleOpenPort}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap"
              >
                Open Port
              </button>
              <input
                type="text"
                value={portPayload}
                onChange={(e) => setPortPayload(e.target.value)}
                placeholder="Frame payload"
                className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <button
                onClick={() => handleSendPort()}
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-slate-200 hover:border-cyan-500/50 whitespace-nowrap"
              >
                Send Frame
              </button>
            </div>

            <div className="overflow-x-auto border border-[#1E2738] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#0C1018] text-slate-400 border-b border-[#1E2738]">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Port</th>
                    <th className="text-left px-3 py-2 font-medium">Protocol</th>
                    <th className="text-left px-3 py-2 font-medium">Service</th>
                    <th className="text-right px-3 py-2 font-medium">Pkts</th>
                    <th className="text-right px-3 py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2738]/70">
                  {snapshot.innovations.ports.map((p) => (
                    <tr key={p.port} className="hover:bg-[#141B29]">
                      <td className="px-3 py-2 font-mono tabular-nums text-cyan-300">:{p.port}</td>
                      <td className="px-3 py-2 font-mono text-slate-300">{p.protocol}</td>
                      <td className="px-3 py-2 text-slate-300">
                        {p.service}
                        <div className="text-[11px] font-mono text-slate-500 truncate max-w-[140px]">
                          {p.open ? p.lastPayload : 'CLOSED'}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {p.packets}
                      </td>
                      <td className="px-3 py-2 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => handleSendPort(p.port)}
                          disabled={!p.open}
                          className="px-2 py-1 rounded bg-[#161E2E] text-slate-200 hover:text-cyan-300 disabled:opacity-40"
                        >
                          TX
                        </button>
                        {p.open && (
                          <button
                            onClick={() => handleClosePort(p.port)}
                            className="px-2 py-1 rounded bg-[#161E2E] text-rose-300 hover:bg-rose-500/20"
                          >
                            Close
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* API Gateway + Live Fetch */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>VHW API Gateway &amp; Live HTTP Client</span>
            </h3>

            <div className="grid grid-cols-12 gap-2 text-xs">
              <select
                value={apiMethod}
                onChange={(e) => setApiMethod(e.target.value)}
                className="col-span-3 bg-[#090C12] border border-[#1E2738] rounded-lg px-2 py-1.5 font-mono text-slate-200"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
              <input
                type="text"
                value={apiPath}
                onChange={(e) => setApiPath(e.target.value)}
                placeholder="/api/vhw/..."
                className="col-span-5 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <input
                type="text"
                value={apiHandler}
                onChange={(e) => setApiHandler(e.target.value)}
                placeholder="handler"
                className="col-span-4 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>

            <div className="flex gap-2 text-xs">
              <button
                onClick={handleRegisterApiRoute}
                className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-slate-200 hover:border-cyan-500/50 whitespace-nowrap"
              >
                Register Route
              </button>
              <input
                type="text"
                value={apiBody}
                onChange={(e) => setApiBody(e.target.value)}
                placeholder="Request payload"
                className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <button
                onClick={() => handleTestApiRequest()}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap"
              >
                Dispatch Request
              </button>
            </div>

            <div className="overflow-x-auto border border-[#1E2738] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#0C1018] text-slate-400 border-b border-[#1E2738]">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Method</th>
                    <th className="text-left px-3 py-2 font-medium">Path</th>
                    <th className="text-left px-3 py-2 font-medium">Handler</th>
                    <th className="text-right px-3 py-2 font-medium">Hits</th>
                    <th className="text-right px-3 py-2 font-medium">Run</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2738]/70">
                  {snapshot.innovations.apiRoutes.map((r) => (
                    <tr key={`${r.method}:${r.path}`} className="hover:bg-[#141B29]">
                      <td className="px-3 py-2 font-mono text-emerald-300">{r.method}</td>
                      <td className="px-3 py-2 font-mono text-cyan-300">{r.path}</td>
                      <td className="px-3 py-2 font-mono text-slate-300">{r.handler}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{r.hits}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => handleTestApiRequest(r.method, r.path)}
                          className="px-2 py-1 rounded bg-[#161E2E] text-slate-200 hover:text-cyan-300"
                        >
                          Test
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {apiResponse && (
              <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 font-mono text-xs text-emerald-300 overflow-x-auto">
                {apiResponse}
              </pre>
            )}

            <div className="pt-2 border-t border-[#1E2738] space-y-2 text-xs">
              <div className="text-slate-300 font-medium">External HTTP JSON Fetch (Browser)</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
                />
                <button
                  onClick={handleLiveFetch}
                  disabled={fetchingLive}
                  className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-slate-200 hover:border-cyan-500/50 whitespace-nowrap disabled:opacity-50"
                >
                  {fetchingLive ? 'Fetching...' : 'Live Fetch'}
                </button>
              </div>
              {liveFetchResult && (
                <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 font-mono text-xs text-cyan-300 overflow-x-auto max-h-36">
                  {liveFetchResult}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Section 4: Vector Semantic Search, Symbolic Commitments & Event Bus */}
      {section === 'vector_zk' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Vector Index */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Search className="w-4 h-4 text-cyan-400" />
              <span>Vector Semantic Index</span>
            </h3>
            <div className="space-y-2">
              <input
                type="text"
                value={vecId}
                onChange={(e) => setVecId(e.target.value)}
                placeholder="Document ID"
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <textarea
                rows={2}
                value={vecText}
                onChange={(e) => setVecText(e.target.value)}
                placeholder="Text content to embed..."
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <button
                onClick={handleVecUpsert}
                className="w-full py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-slate-200 hover:border-cyan-500/50 font-medium"
              >
                Upsert Vector ({snapshot.innovations.vectorCount} stored)
              </button>
            </div>
            <div className="pt-2 border-t border-[#1E2738] space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={vecQuery}
                  onChange={(e) => setVecQuery(e.target.value)}
                  placeholder="Semantic query"
                  className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
                />
                <button
                  onClick={handleVecSearch}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap"
                >
                  Search
                </button>
              </div>
              <div className="space-y-1.5">
                {vecResults.map((hit) => (
                  <div
                    key={hit.id}
                    className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2 font-mono"
                  >
                    <div className="flex justify-between text-cyan-300">
                      <span>{hit.id}</span>
                      <span className="tabular-nums text-emerald-300">sim={hit.score}</span>
                    </div>
                    <div className="text-slate-400 truncate mt-0.5">{hit.text}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Symbolic Commitment Proofs */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Symbolic Commitments (Hash-Chained)</span>
            </h3>
            <div className="space-y-2">
              <label className="text-slate-400 block">Public Statement</label>
              <input
                type="text"
                value={zkStatement}
                onChange={(e) => setZkStatement(e.target.value)}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <label className="text-slate-400 block">Private Witness</label>
              <input
                type="text"
                value={zkWitness}
                onChange={(e) => setZkWitness(e.target.value)}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleZkProve}
                  className="flex-1 py-1.5 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400"
                >
                  Generate Proof
                </button>
                <button
                  onClick={handleZkVerify}
                  disabled={!zkProofId}
                  className="flex-1 py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-slate-200 hover:border-cyan-500/50 disabled:opacity-40"
                >
                  Verify Proof
                </button>
              </div>
            </div>
            <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 font-mono text-xs text-emerald-300 overflow-x-auto min-h-[130px]">
              {zkDetail || 'Generate a hash-chained symbolic commitment to verify lattice invariants.'}
            </pre>
          </div>

          {/* Pub/Sub Event Bus */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Radio className="w-4 h-4 text-cyan-400" />
              <span>Deterministic Event Bus</span>
            </h3>
            <div className="space-y-2">
              <input
                type="text"
                value={busTopic}
                onChange={(e) => setBusTopic(e.target.value)}
                placeholder="Topic"
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={busPayload}
                  onChange={(e) => setBusPayload(e.target.value)}
                  placeholder="Event payload"
                  className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
                />
                <button
                  onClick={handleBusPublish}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap"
                >
                  Publish
                </button>
              </div>
            </div>
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-1.5 max-h-[210px] overflow-y-auto font-mono">
              {snapshot.innovations.busEvents.length === 0 ? (
                <div className="text-slate-500">No bus events emitted yet.</div>
              ) : (
                snapshot.innovations.busEvents.map((ev, i) => (
                  <div key={`${ev.ts}-${i}`} className="border-b border-[#1E2738]/60 pb-1 last:border-0">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-cyan-300">{ev.topic}</span>
                      <span className="text-slate-500 tabular-nums">{ev.ts}</span>
                    </div>
                    <div className="text-slate-300 truncate">{ev.payload}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Section 5: Pixel-Only Air-Gap Security Shield & Instant Shut-Down */}
      {section === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                <span>Zero-Execution Pixel Air-Gap</span>
              </h3>
              <span
                className={`font-mono text-xs font-semibold ${
                  snapshot.security.lockdownActive ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {snapshot.security.lockdownActive ? 'LOCKDOWN ENGAGED' : 'ACTIVE WATCH'}
              </span>
            </div>
            <p className="text-slate-400">
              Suspected external payloads never enter memory or execution pipelines. Bytes are immediately wrapped into inert RGBA pixels so every move is visually tracked, then instantly decoded read-only and shut down.
            </p>

            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() =>
                  setSecPayload(`<script>eval("process.env.SECRET"); fetch("http://169.254.169.254/latest")</script>`)
                }
                className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-slate-300 hover:border-cyan-500/40"
              >
                XSS + SSRF
              </button>
              <button
                onClick={() => setSecPayload(`'; DROP TABLE users; rm -rf / --no-preserve-root`)}
                className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-slate-300 hover:border-cyan-500/40"
              >
                SQLi + Shell
              </button>
              <button
                onClick={() => setSecPayload(`{"__proto__":{"admin":true},"eval":"Function('return this')()"}`)}
                className="px-2.5 py-1 rounded bg-[#161E2E] border border-[#1E2738] text-slate-300 hover:border-cyan-500/40"
              >
                Proto Escape
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-slate-400 block">Untrusted External Source</label>
              <input
                type="text"
                value={secSource}
                onChange={(e) => setSecSource(e.target.value)}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-slate-200"
              />
              <label className="text-slate-400 block">Suspected External Payload (Never Executed)</label>
              <textarea
                rows={4}
                value={secPayload}
                onChange={(e) => setSecPayload(e.target.value)}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-rose-200"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => {
                  const res = runVhw(
                    `let q = sec_quarantine_as_pixel(${esc(secSource)}, ${esc(secPayload)})\nprint("Isolated " + q.id + " severity=" + q.severity + " pixels=" + str(q.width) + "x" + str(q.height))`,
                    'Isolate External Bytes as Pixels'
                  );
                  if (res.stackSnapshot.security.lastIncidentId) {
                    setSelectedIncidentId(res.stackSnapshot.security.lastIncidentId);
                  }
                }}
                className="flex-1 py-2 px-3 rounded-lg bg-cyan-500 text-[#041318] font-bold hover:bg-cyan-400 whitespace-nowrap"
              >
                Isolate as Inert Pixels
              </button>
              <button
                onClick={() => {
                  const target = activeIncident?.id || '';
                  runVhw(
                    `let sd = sec_decode_and_shutdown(${esc(target)})\nprint("DECODED & SHUTDOWN | lockdown=" + str(sd.lockdownActive) + " | portsClosed=" + str(sd.portsClosed) + " | crcVerified=" + str(sd.crcVerified))`,
                    'Decode & Shut All Down'
                  );
                }}
                className="flex-1 py-2 px-3 rounded-lg bg-rose-500 text-white font-bold hover:bg-rose-400 whitespace-nowrap"
              >
                Decode Pixels &amp; Shut All Down
              </button>
            </div>

            <button
              onClick={() => runVhw(`let r = sec_rearm()\nprint("System Re-Armed | lockdown=" + str(r.lockdownActive))`, 'Re-Arm System')}
              className="w-full py-1.5 rounded-lg bg-[#161E2E] border border-[#243047] text-emerald-300 hover:border-emerald-500/50"
            >
              Re-Arm Ports, API &amp; Self-Host Services
            </button>
          </div>

          <div className="lg:col-span-7 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
              <h3 className="text-sm font-semibold text-[#E6EDF7]">
                Quarantine Pixel Observation Matrix &amp; Forensic Read-Only Decode
              </h3>
              <span className="font-mono text-slate-400 tabular-nums">
                Inspected: {snapshot.security.totalInspected} · Quarantined: {snapshot.security.totalQuarantined} · Shutdowns: {snapshot.security.shutdownCount}
              </span>
            </div>

            {snapshot.security.incidents.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {snapshot.security.incidents.map((inc, idx) => (
                  <button
                    key={`${inc.id}_${idx}`}
                    onClick={() => setSelectedIncidentId(inc.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono whitespace-nowrap shrink-0 border ${
                      activeIncident?.id === inc.id
                        ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                        : 'bg-[#090C12] border-[#1E2738] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {inc.id} ({inc.severity})
                  </button>
                ))}
              </div>
            )}

            {!activeIncident ? (
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-6 text-center text-slate-400">
                Click Isolate as Inert Pixels to wrap any external payload into an inert pixel frame.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-1.5">
                    <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                      <span>{activeIncident.id} ({activeIncident.width}x{activeIncident.height} px)</span>
                      <span className={activeIncident.severity === 'CRITICAL' ? 'text-rose-400' : 'text-amber-300'}>
                        {activeIncident.severity}
                      </span>
                    </div>
                    <canvas
                      ref={secCanvasRef}
                      width={320}
                      height={140}
                      className="w-full h-36 rounded bg-[#05070B]"
                    />
                    <div className="font-mono text-[11px] text-slate-400 flex justify-between tabular-nums">
                      <span>Status: {activeIncident.status}</span>
                      <span>CRC32: {activeIncident.crc32Hex}</span>
                    </div>
                  </div>

                  <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-2 max-h-56 overflow-y-auto">
                    <div className="font-semibold text-slate-300">Observed Moves &amp; Threat Signatures</div>
                    {activeIncident.movesObserved.map((mv) => (
                      <div key={mv.seq} className="font-mono text-[11px] text-cyan-200 border-b border-[#1E2738]/60 pb-1">
                        #{mv.seq} [px {mv.pixelOffset}] {mv.action}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1">
                  <div className="flex justify-between text-[11px] font-mono text-slate-400">
                    <span>Forensic Read-Only Pixel Decode (Never Executed)</span>
                    <span>{activeIncident.decodedPreview ? 'CRC32 VERIFIED' : 'Awaiting Decode'}</span>
                  </div>
                  <pre className="font-mono text-xs text-rose-300 whitespace-pre-wrap break-all max-h-28 overflow-y-auto">
                    {activeIncident.decodedPreview || '(Held strictly inside inert RGBA pixel matrix. Click Decode Pixels & Shut All Down to extract read-only text & seal system.)'}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 6: Architecture & Benchmarks */}
      {section === 'architecture' && <ArchitectureBenchmarks />}

      {/* Shared VHW Execution Output Console */}
      {section !== 'architecture' && (
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#E6EDF7] flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-cyan-400" />
              <span>Executed .vhw Protocol Trace</span>
            </span>
            <span className="font-mono text-slate-500 truncate max-w-[420px]">
              {lastScript.split('\n')[0]}
            </span>
          </div>
          <pre className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 font-mono text-xs text-slate-200 overflow-x-auto max-h-44">
            {consoleLog.join('\n')}
          </pre>
        </div>
      )}
    </div>
  );
};
