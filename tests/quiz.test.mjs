import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Graph, normalize, parseKey } from '../js/graph.js';
import { forSex } from '../js/sex.js';
import { makeQuestion, checkFind, candidates, ASKS } from '../js/quiz.js';
import { loadAll } from '../tools/load.mjs';
import { seeded } from './fixture.mjs';

const { raw } = await loadAll();
const graph = new Graph(forSex(raw, 'none'));
const all = () => true;
const LAYERS = raw.layers.map((l) => l.id);
const linked = (id) => new Set(graph.keysFor(id, null).flatMap((k) => graph.edges(k).map((e) => parseKey(e.to).id)));

test('candidates: drawn structures of the layer, never joints or list-only ones', () => {
  const ids = candidates(graph, 'skeleton', all);
  assert.ok(ids.length > 50);
  assert.ok(ids.every((id) => graph.node(id).layer === 'skeleton' && graph.node(id).type !== 'joint' && !graph.node(id).listOnly));
  assert.deepEqual(candidates(graph, 'skeleton', () => false), []);
});

for (const kind of ['find', 'name', 'link']) {
  test(`${kind} questions are well formed (300 seeds, every layer)`, () => {
    let made = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const q = makeQuestion(graph, { layers: LAYERS, kinds: [kind], drawn: all, rand: seeded(seed) });
      if (!q) continue;
      made++;
      assert.equal(q.kind, kind);
      assert.ok(graph.node(q.id), `${seed}: ${q.id}`);
      assert.equal(graph.node(q.id).layer, q.layer);
      if (kind === 'find') continue;
      const a = graph.node(q.answer);
      assert.equal(q.options.length, 4, `${seed}: four options`);
      assert.equal(new Set(q.options).size, 4, `${seed}: distinct options`);
      assert.ok(q.options.includes(q.answer), `${seed}: the answer is offered`);
      assert.equal(new Set(q.options.map((o) => normalize(graph.node(o).name))).size, 4, `${seed}: distinct names`);
      assert.ok(q.options.every((o) => graph.node(o).type === a.type), `${seed}: the same type as the answer`);
      if (kind === 'name') {
        assert.equal(q.answer, q.id);
        assert.ok(graph.keysFor(q.id, null).includes(q.key));
      } else {
        assert.ok(q.ask in ASKS, `${seed}: ${q.ask}`);
        assert.ok(linked(q.id).has(q.answer), `${seed}: ${q.answer} is linked to ${q.id}`);
        const near = linked(q.id);
        for (const o of q.options) if (o !== q.answer) assert.ok(!near.has(o) && o !== q.id, `${seed}: ${o} is a wrong option but linked to ${q.id}`);
        assert.equal(q.answerLayer, a.layer);
      }
    }
    assert.ok(made >= 290, `${made} of 300 made`);
  });
}

test('the same seed gives the same question', () => {
  const ask = () => makeQuestion(graph, { layers: LAYERS, kinds: ['name', 'link'], drawn: all, rand: seeded(42) });
  assert.deepEqual(ask(), ask());
});

test('structures asked already are not asked again while others are left', () => {
  const ids = candidates(graph, 'skeleton', all);
  const left = ids[ids.length - 1];
  const used = new Set(ids.slice(0, -1));
  for (let seed = 1; seed <= 20; seed++) {
    assert.equal(makeQuestion(graph, { layers: ['skeleton'], kinds: ['find'], drawn: all, used, rand: seeded(seed) }).id, left);
  }
});

test('nothing to ask gives null', () => {
  assert.equal(makeQuestion(graph, { layers: ['skeleton'], kinds: [], drawn: all }), null);
  assert.equal(makeQuestion(graph, { layers: ['skeleton'], kinds: ['find'], drawn: () => false }), null);
});

test('checkFind: the shape tapped, or one under the tap in the same layer', () => {
  const q = { kind: 'find', layer: 'skeleton', id: 'femur' };
  assert.deepEqual(checkFind(graph, q, 'femur:left'), { right: true, picked: 'femur' });
  assert.deepEqual(checkFind(graph, q, 'tibia:left', ['tibia:left', 'femur:left']), { right: true, picked: 'femur', under: 'tibia' });
  const muscle = [...graph.nodes.values()].find((n) => n.layer !== 'skeleton' && n.type !== 'joint').id;
  assert.equal(checkFind(graph, { ...q, layer: 'muscles', id: muscle }, 'femur:left', ['femur:left']).right, false);
  assert.deepEqual(checkFind(graph, q, null), { right: false, picked: null });
  assert.deepEqual(checkFind(graph, q, 'nonsense'), { right: false, picked: null });
});
