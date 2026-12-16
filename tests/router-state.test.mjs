import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, href, isHurt, isExercise } from '../js/router.js';
import { createStore } from '../js/state.js';

test('parse: every route', () => {
  assert.deepEqual(parse(''), { view: 'home' });
  assert.deepEqual(parse('#/'), { view: 'home' });
  assert.deepEqual(parse('#/s/femur'), { view: 'node', id: 'femur', side: null, member: null });
  assert.deepEqual(parse('#/s/femur/left'), { view: 'node', id: 'femur', side: 'left', member: null });
  assert.deepEqual(parse('#/s/carpals/right?m=Scaphoid'), { view: 'node', id: 'carpals', side: 'right', member: 'Scaphoid' });
  assert.deepEqual(parse('#/s/femur/sideways'), { view: 'node', id: 'femur', side: null, member: null });
  assert.deepEqual(parse('#/g/ribs'), { view: 'group', id: 'ribs' });
  assert.deepEqual(parse('#/hurt'), { view: 'hurt' });
  assert.deepEqual(parse('#/r/knee/left'), { view: 'region', id: 'knee', side: 'left' });
  assert.deepEqual(parse('#/r'), { view: 'hurt' });
  assert.deepEqual(parse('#/quiz'), { view: 'quiz' });
  assert.deepEqual(parse('#/exercises'), { view: 'exercises' });
  assert.deepEqual(parse('#/x/heel-raise'), { view: 'exercise', id: 'heel-raise' });
  assert.deepEqual(parse('#/x'), { view: 'exercises' });
  assert.deepEqual(parse('#/nonsense/1'), { view: 'home' });
});

test('parse decodes escaped ids and members', () => {
  assert.equal(parse('#/s/carpals?m=Os%20scaphoideum').member, 'Os scaphoideum');
  assert.equal(parse('#/s/a%2Fb').id, 'a/b');
});

test('href and the route helpers', () => {
  assert.equal(href('s/femur'), '#/s/femur');
  assert.ok(isHurt(parse('#/r/knee')) && isHurt(parse('#/hurt')) && !isHurt(parse('#/s/femur')));
  assert.ok(isExercise(parse('#/x/heel-raise')) && isExercise(parse('#/exercises')) && !isExercise(parse('#/quiz')));
});

test('the store makes a new state object on every set and tells subscribers', () => {
  const visible = new Set(['skeleton']);
  const store = createStore({ visible, n: 0 });
  const seen = [];
  const off = store.subscribe((s, prev) => seen.push([prev.n, s.n, s.visible === prev.visible]));
  const first = store.get();
  store.set({ n: 1 });
  assert.notEqual(store.get(), first);
  assert.equal(first.n, 0, 'the old state is left as it was');
  store.set((s) => ({ n: s.n + 1 }));
  off();
  store.set({ n: 9 });
  assert.deepEqual(seen, [[0, 1, true], [1, 2, true]]);
  assert.equal(store.get().n, 9);
});
