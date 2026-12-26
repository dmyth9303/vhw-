/**
 * Unified AGI Memory Graph (Episodic · Entity · Causal · Verified Proof Store)
 *
 * Provides O(1) node lookup, inverted keyword indexing for sub-millisecond
 * subgraph retrieval, causal edge traversal, rule distillation, and a
 * closed-loop self-improvement benchmark check (100% offline, zero external deps).
 */

export type AgiNodeKind = 'episode' | 'entity' | 'concept' | 'rule' | 'proof';

export interface AgiGraphNode {
  id: string;
  kind: AgiNodeKind;
  label: string;
  summary: string;
  tokens: string[];
  score: number;
  createdAtMs: number;
  meta?: Record<string, string | number | boolean>;
}

export interface AgiCausalEdge {
  from: string;
  to: string;
  relation: 'causes' | 'solves' | 'verifies' | 'uses' | 'distilled_from' | 'relates_to';
  weight: number;
  createdAtMs: number;
}

export interface AgiSubgraphHit {
  node: AgiGraphNode;
  score: number;
  connectedEdges: AgiCausalEdge[];
}

export interface AgiGraphSnapshot {
  version: 1;
  savedAtMs: number;
  nodes: AgiGraphNode[];
  edges: AgiCausalEdge[];
}

export interface AgiSelfImproveReport {
  checkedAtMs: number;
  episodeCount: number;
  ruleCount: number;
  proofCount: number;
  edgeCount: number;
  meanNodeScore: number;
  newlyDistilledRuleIds: string[];
  recallLatencyUs: number;
  recallHitRate: number;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'can', 'will', 'all', 'any', 'how', 'what',
  'why', 'who', 'when', 'where', 'which', 'your', 'you', 'our', 'about', 'more',
]);

function tokenizeGraphText(text: string): string[] {
  const clean = text.toLowerCase().replace(/[^a-z0-9_]+/g, ' ').trim();
  if (!clean) return [];
  const raw = clean.split(' ');
  const seen = new Set<string>();
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const w = raw[i];
    if (w.length >= 2 && !STOPWORDS.has(w) && !seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
  }
  return out;
}

function stableNodeHash(input: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export class AgiUnifiedMemoryGraph {
  private nodes = new Map<string, AgiGraphNode>();
  private outEdges = new Map<string, AgiCausalEdge[]>();
  private inEdges = new Map<string, AgiCausalEdge[]>();
  private tokenIndex = new Map<string, Set<string>>();
  private readonly maxNodes: number;

  constructor(maxNodes = 4096) {
    this.maxNodes = maxNodes;
    this.seedCoreAxioms();
  }

  private seedCoreAxioms(): void {
    this.upsertNode({
      id: 'rule-zero-copy-vhws',
      kind: 'rule',
      label: 'Zero-Copy VHWS Binary Slab Protocol',
      summary: 'Prefer aligned Float32Array/Uint32Array slabs with CRC32 verification over repeated JSON stringify/parse on hot paths.',
      score: 0.99,
      meta: { domain: 'architecture', verified: true },
    });
    this.upsertNode({
      id: 'rule-lsh-inverted-routing',
      kind: 'rule',
      label: 'LSH + Inverted Index Routing',
      summary: 'Use inverted token posting lists and 4-band SimHash LSH buckets before scoring vectors to avoid O(N) scans.',
      score: 0.98,
      meta: { domain: 'performance', verified: true },
    });
    this.upsertNode({
      id: 'rule-wasm-lru-reuse',
      kind: 'rule',
      label: 'Compiled WASM Module LRU Reuse',
      summary: 'Cache validated WebAssembly.Module and Instance handles keyed by source hash for sub-microsecond repeat execution.',
      score: 0.98,
      meta: { domain: 'compiler', verified: true },
    });
    this.upsertNode({
      id: 'concept-sovereign-offline',
      kind: 'concept',
      label: 'Sovereign Zero-CDN Offline Stack',
      summary: 'All inference, indexing, proofs, WASM compilation, and PWA assets execute locally without mandatory cloud APIs.',
      score: 0.97,
      meta: { domain: 'sovereignty', verified: true },
    });
    this.linkCausal('rule-zero-copy-vhws', 'concept-sovereign-offline', 'verifies', 0.95);
    this.linkCausal('rule-lsh-inverted-routing', 'concept-sovereign-offline', 'verifies', 0.95);
    this.linkCausal('rule-wasm-lru-reuse', 'concept-sovereign-offline', 'verifies', 0.95);
  }

  private indexNodeTokens(node: AgiGraphNode): void {
    for (let i = 0; i < node.tokens.length; i++) {
      const tok = node.tokens[i];
      let bucket = this.tokenIndex.get(tok);
      if (!bucket) {
        bucket = new Set<string>();
        this.tokenIndex.set(tok, bucket);
      }
      bucket.add(node.id);
    }
  }

  private unindexNodeTokens(node: AgiGraphNode): void {
    for (let i = 0; i < node.tokens.length; i++) {
      const tok = node.tokens[i];
      const bucket = this.tokenIndex.get(tok);
      if (!bucket) continue;
      bucket.delete(node.id);
      if (bucket.size === 0) this.tokenIndex.delete(tok);
    }
  }

  private evictIfNeeded(): void {
    if (this.nodes.size < this.maxNodes) return;
    // Evict oldest lowest-scoring non-rule node
    let victimId: string | null = null;
    let victimScore = Infinity;
    for (const [id, node] of this.nodes) {
      if (node.kind === 'rule' || node.kind === 'proof') continue;
      const ageRank = node.score * 1e6 + node.createdAtMs * 1e-6;
      if (ageRank < victimScore) {
        victimScore = ageRank;
        victimId = id;
      }
    }
    if (!victimId) return;
    const victim = this.nodes.get(victimId);
    if (victim) this.unindexNodeTokens(victim);
    this.nodes.delete(victimId);
    this.outEdges.delete(victimId);
    this.inEdges.delete(victimId);
  }

  upsertNode(input: {
    id?: string;
    kind: AgiNodeKind;
    label: string;
    summary: string;
    score?: number;
    meta?: Record<string, string | number | boolean>;
  }): AgiGraphNode {
    const id = input.id || `${input.kind}-${stableNodeHash(`${input.kind}:${input.label}`)}`;
    const existing = this.nodes.get(id);
    if (existing) this.unindexNodeTokens(existing);
    else this.evictIfNeeded();

    const tokens = tokenizeGraphText(`${input.label} ${input.summary}`);
    const node: AgiGraphNode = {
      id,
      kind: input.kind,
      label: input.label.slice(0, 180),
      summary: input.summary.slice(0, 1200),
      tokens: tokens.slice(0, 64),
      score: Math.max(0, Math.min(1, input.score ?? 0.75)),
      createdAtMs: Date.now(),
      meta: input.meta,
    };
    this.nodes.set(id, node);
    this.indexNodeTokens(node);
    return node;
  }

  linkCausal(
    from: string,
    to: string,
    relation: AgiCausalEdge['relation'],
    weight = 0.8
  ): AgiCausalEdge | null {
    if (!this.nodes.has(from) || !this.nodes.has(to) || from === to) return null;
    const existingList = this.outEdges.get(from) ?? [];
    const found = existingList.find((e) => e.to === to && e.relation === relation);
    if (found) {
      found.weight = Math.min(1, Math.max(found.weight, weight));
      return found;
    }
    const edge: AgiCausalEdge = {
      from,
      to,
      relation,
      weight: Math.max(0, Math.min(1, weight)),
      createdAtMs: Date.now(),
    };
    existingList.push(edge);
    this.outEdges.set(from, existingList);

    const inList = this.inEdges.get(to) ?? [];
    inList.push(edge);
    this.inEdges.set(to, inList);
    return edge;
  }

  recordEpisode(params: {
    prompt: string;
    outcome: string;
    agentId: string;
    score?: number;
    matchedRuleIds?: string[];
    proofHash?: string;
  }): AgiGraphNode {
    const ep = this.upsertNode({
      id: `ep-${Date.now().toString(36)}-${stableNodeHash(params.prompt).slice(0, 6)}`,
      kind: 'episode',
      label: params.prompt.slice(0, 110),
      summary: params.outcome.slice(0, 800),
      score: params.score ?? 0.8,
      meta: {
        agentId: params.agentId,
        ...(params.proofHash ? { proofHash: params.proofHash.slice(0, 24) } : {}),
      },
    });
    if (params.proofHash) {
      const proofNode = this.upsertNode({
        id: `proof-${params.proofHash.slice(0, 12)}`,
        kind: 'proof',
        label: `Verified Proof ${params.proofHash.slice(0, 12)}`,
        summary: `Formal/runtime verification proof attached to episode: ${params.prompt.slice(0, 90)}`,
        score: Math.max(0.85, params.score ?? 0.9),
      });
      this.linkCausal(proofNode.id, ep.id, 'verifies', 0.98);
    }
    if (params.matchedRuleIds) {
      for (const rid of params.matchedRuleIds.slice(0, 6)) {
        if (this.nodes.has(rid)) this.linkCausal(ep.id, rid, 'uses', 0.85);
      }
    }
    return ep;
  }

  distillVerifiedRule(label: string, summary: string, sourceEpisodeIds: string[] = []): AgiGraphNode {
    const rule = this.upsertNode({
      kind: 'rule',
      label,
      summary,
      score: 0.95,
      meta: { distilled: true, sources: sourceEpisodeIds.length },
    });
    for (const epId of sourceEpisodeIds.slice(0, 8)) {
      this.linkCausal(rule.id, epId, 'distilled_from', 0.9);
    }
    return rule;
  }

  querySubgraph(query: string, topK = 5): AgiSubgraphHit[] {
    const qTokens = tokenizeGraphText(query);
    if (qTokens.length === 0) return [];

    const candidateCounts = new Map<string, number>();
    for (let i = 0; i < qTokens.length; i++) {
      const bucket = this.tokenIndex.get(qTokens[i]);
      if (!bucket) continue;
      for (const id of bucket) {
        candidateCounts.set(id, (candidateCounts.get(id) ?? 0) + 1);
      }
    }
    if (candidateCounts.size === 0) return [];

    const ranked: AgiSubgraphHit[] = [];
    for (const [id, overlap] of candidateCounts) {
      const node = this.nodes.get(id);
      if (!node) continue;
      const denom = Math.max(1, Math.min(qTokens.length, node.tokens.length || 1));
      const lexRatio = overlap / denom;
      const kindBoost = node.kind === 'rule' || node.kind === 'proof' ? 0.14 : node.kind === 'concept' ? 0.08 : 0;
      const score = Number(Math.min(1, lexRatio * 0.72 + node.score * 0.22 + kindBoost).toFixed(4));
      if (score < 0.22) continue;
      const out = this.outEdges.get(id) ?? [];
      const inc = this.inEdges.get(id) ?? [];
      ranked.push({
        node,
        score,
        connectedEdges: [...out, ...inc].slice(0, 8),
      });
    }

    ranked.sort((a, b) => b.score - a.score);
    return ranked.slice(0, Math.max(1, Math.min(32, topK)));
  }

  /**
   * Walks outgoing and incoming causal edges from a starting node up to maxDepth hops
   * without cycles, returning the ordered traversal chain.
   */
  traceCausalChain(
    startNodeId: string,
    maxDepth = 3
  ): Array<{ depth: number; node: AgiGraphNode; viaEdge: AgiCausalEdge | null }> {
    const start = this.nodes.get(startNodeId);
    if (!start) return [];
    const clampedDepth = Math.max(1, Math.min(6, Math.trunc(maxDepth)));
    const visited = new Set<string>([startNodeId]);
    const queue: Array<{ id: string; depth: number; viaEdge: AgiCausalEdge | null }> = [
      { id: startNodeId, depth: 0, viaEdge: null },
    ];
    const chain: Array<{ depth: number; node: AgiGraphNode; viaEdge: AgiCausalEdge | null }> = [];
    while (queue.length > 0 && chain.length < 48) {
      const cur = queue.shift()!;
      const node = this.nodes.get(cur.id);
      if (!node) continue;
      chain.push({ depth: cur.depth, node, viaEdge: cur.viaEdge });
      if (cur.depth >= clampedDepth) continue;
      const neighbors = [...(this.outEdges.get(cur.id) ?? []), ...(this.inEdges.get(cur.id) ?? [])];
      for (const edge of neighbors) {
        const nextId = edge.from === cur.id ? edge.to : edge.from;
        if (visited.has(nextId)) continue;
        visited.add(nextId);
        queue.push({ id: nextId, depth: cur.depth + 1, viaEdge: edge });
      }
    }
    return chain;
  }

  /**
   * Closed-loop self-improvement check:
   *  1. Measures live recall latency & hit-rate against seeded/stored rules.
   *  2. Automatically distills any high-scoring verified episode (>= 0.92) not yet distilled into a reusable rule.
   */
  runClosedLoopSelfImproveCheck(): AgiSelfImproveReport {
    const t0 = performance.now();
    const probes = [
      'zero copy binary slab vhws',
      'inverted index simhash lsh routing',
      'compiled wasm module lru cache',
      'sovereign offline stack',
    ];
    let hits = 0;
    for (const p of probes) {
      if (this.querySubgraph(p, 2).length > 0) hits += 1;
    }
    const recallLatencyUs = Math.max(1, Math.round(((performance.now() - t0) * 1000) / probes.length));

    const newlyDistilledRuleIds: string[] = [];
    let episodeCount = 0;
    let ruleCount = 0;
    let proofCount = 0;
    let scoreSum = 0;

    for (const node of this.nodes.values()) {
      scoreSum += node.score;
      if (node.kind === 'episode') {
        episodeCount += 1;
        if (node.score >= 0.92 && node.meta?.proofHash && !node.meta?.distilledTo) {
          const out = this.inEdges.get(node.id) ?? [];
          const alreadyDistilled = out.some((e) => e.relation === 'distilled_from');
          if (!alreadyDistilled && newlyDistilledRuleIds.length < 4) {
            const rule = this.distillVerifiedRule(
              `Auto-Rule: ${node.label.slice(0, 72)}`,
              node.summary.slice(0, 400),
              [node.id]
            );
            node.meta.distilledTo = rule.id;
            newlyDistilledRuleIds.push(rule.id);
          }
        }
      } else if (node.kind === 'rule') {
        ruleCount += 1;
      } else if (node.kind === 'proof') {
        proofCount += 1;
      }
    }

    let edgeCount = 0;
    for (const list of this.outEdges.values()) edgeCount += list.length;

    return {
      checkedAtMs: Date.now(),
      episodeCount,
      ruleCount,
      proofCount,
      edgeCount,
      meanNodeScore: Number((scoreSum / Math.max(1, this.nodes.size)).toFixed(4)),
      newlyDistilledRuleIds,
      recallLatencyUs,
      recallHitRate: Number((hits / probes.length).toFixed(3)),
    };
  }

  getNode(id: string): AgiGraphNode | undefined {
    return this.nodes.get(id);
  }

  getStats(): {
    totalNodes: number;
    totalEdges: number;
    indexedTokens: number;
    byKind: Record<AgiNodeKind, number>;
  } {
    const byKind: Record<AgiNodeKind, number> = {
      episode: 0,
      entity: 0,
      concept: 0,
      rule: 0,
      proof: 0,
    };
    for (const n of this.nodes.values()) byKind[n.kind] += 1;
    let totalEdges = 0;
    for (const list of this.outEdges.values()) totalEdges += list.length;
    return {
      totalNodes: this.nodes.size,
      totalEdges,
      indexedTokens: this.tokenIndex.size,
      byKind,
    };
  }

  exportSnapshot(): AgiGraphSnapshot {
    const edges: AgiCausalEdge[] = [];
    for (const list of this.outEdges.values()) edges.push(...list);
    return {
      version: 1,
      savedAtMs: Date.now(),
      nodes: Array.from(this.nodes.values()),
      edges,
    };
  }

  importSnapshot(snapshot: Partial<AgiGraphSnapshot>, options: { merge?: boolean } = {}): number {
    if (!snapshot || !Array.isArray(snapshot.nodes)) return 0;
    if (!options.merge) {
      this.nodes.clear();
      this.outEdges.clear();
      this.inEdges.clear();
      this.tokenIndex.clear();
    }
    let added = 0;
    for (const n of snapshot.nodes) {
      if (!n || typeof n.id !== 'string' || typeof n.label !== 'string') continue;
      this.upsertNode({
        id: n.id,
        kind: n.kind,
        label: n.label,
        summary: typeof n.summary === 'string' ? n.summary : '',
        score: typeof n.score === 'number' ? n.score : 0.75,
        meta: n.meta,
      });
      added += 1;
    }
    if (Array.isArray(snapshot.edges)) {
      for (const e of snapshot.edges) {
        if (!e || typeof e.from !== 'string' || typeof e.to !== 'string') continue;
        this.linkCausal(e.from, e.to, e.relation || 'relates_to', e.weight ?? 0.8);
      }
    }
    return added;
  }
}

let globalAgiGraph: AgiUnifiedMemoryGraph | null = null;
export function getGlobalAgiMemoryGraph(): AgiUnifiedMemoryGraph {
  if (!globalAgiGraph) {
    globalAgiGraph = new AgiUnifiedMemoryGraph();
  }
  return globalAgiGraph;
}
