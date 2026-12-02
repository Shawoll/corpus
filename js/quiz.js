// Quiz: questions made from the graph, so they cover every structure and every language without extra data.
// Pure (no DOM): main.js holds the round in the store and renders it with js/panel.js.
//   find  "Find it on the map": a structure's name; the reader taps it (2D or 3D)
//   name  a structure is highlighted on the map; the reader picks its name out of four
//   link  a structure is highlighted and named; the reader picks what it connects to (its nerve, its blood supply…)
import { parseKey, normalize } from './graph.js';

export const KINDS = ['find', 'name', 'link'];
export const ROUND = 10; // questions in a round
const OPTIONS = 4;

// The connections a question can ask about: link type and direction, as seen from the structure on show (the edge's
// dir in graph.adj), and the types its answer may have. The question is quiz.ask.<type>.<dir> in ui.json.
export const ASKS = {
  'origin.out': ['bone'],
  'insertion.out': ['bone'],
  'origin.in': ['muscle'],
  'insertion.in': ['muscle'],
  'innervates.in': ['nerve'],
  'innervates.out': ['muscle', 'organ'],
  'supplies.in': ['vessel'],
  'supplies.out': ['muscle', 'organ', 'bone'],
  'articulates.both': ['bone'],
  'protects.in': ['bone'],
  'protects.out': ['organ'],
  'branches.in': ['vessel', 'nerve', 'organ'],
  'branches.out': ['vessel', 'nerve'],
  'continues.in': null,
  'continues.out': null,
  'drains.out': ['vessel', 'organ', 'lymph'],
  'stabilises.out': ['joint'],
  'attaches.out': ['bone'],
  'collects.out': ['muscle', 'organ'],
  'regulates.out': ['organ'],
  'regulates.in': ['organ'],
};

const shuffle = (a, rand) => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const pick = (a, rand) => a[Math.floor(rand() * a.length)];
// numbered siblings (ribs, vertebrae) come up a quarter as often, or a round would be mostly vertebrae
function weighted(ids, graph, rand) {
  const w = ids.map((id) => (graph.node(id).ordinal ? 0.25 : 1));
  let r = rand() * w.reduce((s, x) => s + x, 0);
  for (let i = 0; i < ids.length; i++) { r -= w[i]; if (r <= 0) return ids[i]; }
  return ids[ids.length - 1];
}

// the structures of a layer a question can show or ask to find: drawn in the view on show (drawn(keys)), not joints
export function candidates(graph, layer, drawn) {
  const out = [];
  for (const n of graph.nodes.values()) {
    if (n.layer !== layer || n.type === 'joint' || n.listOnly) continue;
    if (drawn(graph.keysFor(n.id, null))) out.push(n.id);
  }
  return out;
}

// { 'type.dir': Set(ids) }: what a structure connects to, both sides together, for the connections in ASKS
function linksOf(graph, id) {
  const out = new Map();
  for (const k of graph.keysFor(id, null)) {
    for (const e of graph.edges(k)) {
      const ask = `${e.type}.${e.dir}`;
      if (!(ask in ASKS)) continue;
      const to = parseKey(e.to).id;
      const n = graph.node(to);
      if (!n || to === id || (ASKS[ask] && !ASKS[ask].includes(n.type))) continue;
      if (!out.has(ask)) out.set(ask, new Set());
      out.get(ask).add(to);
    }
  }
  return out;
}

// Three wrong options for an answer: structures of its type that aren't right too (not in `exclude`), with distinct
// names. The nearest first, so the choice isn't a giveaway: up to two from its own group (and kind), then the same kind
// (an artery among arteries), then any of its type.
function distractors(graph, answer, exclude, rand) {
  const a = graph.node(answer);
  const names = new Set([normalize(a.name)]);
  const pool = [...graph.nodes.values()].filter((n) => n.type === a.type && !exclude.has(n.id) && n.id !== answer);
  const tiers = [
    pool.filter((n) => n.group && n.group === a.group && n.kind === a.kind),
    pool.filter((n) => n.kind === a.kind),
    pool,
  ];
  const out = [];
  tiers.forEach((tier, i) => {
    let taken = 0;
    for (const n of shuffle([...tier], rand)) {
      if (out.length >= OPTIONS - 1 || (i === 0 && taken >= 2)) break;
      const nm = normalize(n.name);
      if (names.has(nm) || out.includes(n.id)) continue;
      names.add(nm);
      out.push(n.id);
      taken++;
    }
  });
  return out.length === OPTIONS - 1 ? out : null;
}

// One question, or null when the topic has nothing (left) to ask.
//   layers: the topic's layers; kinds: the kinds chosen; drawn(keys): shown in the view on show; used: ids asked
//   already this round (not asked again while others are left); rand: () => [0, 1)
// A question: { kind, layer, id, key? (the side shown), ask? (link), options? (ids, shuffled), answer? }
export function makeQuestion(graph, { layers, kinds, drawn, used = new Set(), rand = Math.random }) {
  const pools = layers.map((l) => ({ layer: l, ids: candidates(graph, l, drawn) })).filter((p) => p.ids.length);
  if (!pools.length || !kinds.length) return null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const { layer, ids } = pick(pools, rand);
    const fresh = ids.filter((id) => !used.has(id));
    const id = weighted(fresh.length ? fresh : ids, graph, rand);
    const kind = pick(kinds, rand);
    // a paired structure is shown on one side, either side
    const key = pick(graph.keysFor(id, null), rand);
    if (kind === 'find') return { kind, layer, id };
    if (kind === 'name') {
      const wrong = distractors(graph, id, new Set(), rand);
      if (wrong) return { kind, layer, id, key, answer: id, options: shuffle([id, ...wrong], rand) };
      continue;
    }
    const links = [...linksOf(graph, id).entries()];
    if (!links.length) continue;
    const [ask, targets] = pick(links, rand);
    const answer = pick([...targets], rand);
    // nothing connected to it in any way is offered as wrong (a nerve of the eye's muscles, asked about the eye)
    const near = graph.keysFor(id, null).flatMap((k) => graph.edges(k).map((e) => parseKey(e.to).id));
    const wrong = distractors(graph, answer, new Set([...targets, ...near, id]), rand);
    if (wrong) return { kind, layer, id, ask, answer, answerLayer: graph.node(answer).layer, options: shuffle([answer, ...wrong], rand) };
  }
  return null;
}

// Is a tap on the map right? key: the top-most shape tapped; under: every key under the tap (map.probe / model.probe).
// A structure hidden under another of its layer (the gemelli under gluteus maximus) counts when the tap is over it.
// Returns { right, picked (the id tapped), under (the id it lies under, when found that way) }.
export function checkFind(graph, q, key, under = []) {
  const picked = key ? parseKey(key).id : null;
  if (picked === q.id) return { right: true, picked };
  const inLayer = under.map((k) => parseKey(k).id).filter((id) => graph.node(id)?.layer === q.layer);
  if (inLayer.includes(q.id)) return { right: true, picked: q.id, under: inLayer.find((x) => x !== q.id) || picked };
  return { right: false, picked: picked && graph.node(picked) ? picked : null };
}
