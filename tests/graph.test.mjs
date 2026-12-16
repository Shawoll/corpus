import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Graph, parseKey, normalize } from '../js/graph.js';
import { forSex } from '../js/sex.js';
import { fixture } from './fixture.mjs';

const graph = () => new Graph(forSex(fixture(), 'male'));
const edgesOf = (g, key, type) => g.edges(key).filter((e) => e.type === type).map((e) => `${e.dir} ${e.to}`).sort();

test('parseKey splits a key into id and side', () => {
  assert.deepEqual(parseKey('femur:right'), { id: 'femur', side: 'right' });
  assert.deepEqual(parseKey('sacrum'), { id: 'sacrum', side: null });
});

test('normalize ignores accents, case, apostrophes and non-breaking spaces', () => {
  assert.equal(normalize('Stehnová  KOSŤ'), 'stehnova  kost');
  assert.equal(normalize('Runner’s knee'), 'runners knee');
  assert.equal(normalize('ľavá ruka'), 'lava ruka');
});

test('keys: paired structures have two instances, midline ones one', () => {
  const g = graph();
  assert.deepEqual(g.instances('femur'), ['femur:right', 'femur:left']);
  assert.deepEqual(g.keysFor('femur', 'left'), ['femur:left']);
  assert.deepEqual(g.keysFor('sacrum', 'left'), ['sacrum']);
  assert.deepEqual(g.keysFor('missing', null), []);
  assert.equal(g.k('femur'), 'femur:right');
  assert.equal(g.node('knee').type, 'joint');
  assert.equal(g.node('quadriceps').type, 'muscle');
});

test('a paired joint links each side to the same side', () => {
  const g = graph();
  assert.deepEqual(edgesOf(g, 'femur:right', 'articulates').filter((e) => e.includes('tibia')), ['both tibia:right']);
  assert.deepEqual(g.membersOfJoint('knee:left').sort(), ['femur:left', 'tibia:left']);
  assert.deepEqual(g.jointsOf('tibia:right'), ['knee:right']);
});

test('a midline joint links a midline bone to both sides of a paired one', () => {
  const g = graph();
  assert.deepEqual(g.membersOfJoint('sacroiliac').sort(), ['femur:left', 'femur:right', 'sacrum']);
});

test('field links: a muscle’s origin and insertion become edges in both directions', () => {
  const g = graph();
  assert.deepEqual(edgesOf(g, 'quadriceps:right', 'origin'), ['out femur:right']);
  assert.deepEqual(edgesOf(g, 'femur:left', 'origin'), ['in quadriceps:left']);
  // midline origin: both sides of the muscle start on it
  assert.deepEqual(edgesOf(g, 'sacrum', 'origin'), ['in cremaster:left', 'in cremaster:right', 'in hamstrings:left', 'in hamstrings:right']);
});

test('an explicit side narrows a link to that side', () => {
  const g = graph();
  assert.deepEqual(edgesOf(g, 'tibia:left', 'insertion'), ['in hamstrings:left', 'in hamstrings:right', 'in quadriceps:left']);
  assert.deepEqual(edgesOf(g, 'tibia:right', 'insertion'), ['in quadriceps:right']);
});

test('a link’s side keeps only that side, and its note is kept', () => {
  const g = graph();
  const right = g.edges('quadriceps:right').filter((e) => e.type === 'drains');
  assert.deepEqual(right.map((e) => [e.to, e.note]), [['femoral-vein:right', 'Blood']]);
  assert.equal(g.edges('quadriceps:left').filter((e) => e.type === 'drains').length, 0);
});

test('@group references expand to the whole group', () => {
  const g = graph();
  assert.deepEqual(edgesOf(g, 'aorta', 'supplies'), ['out cremaster:left', 'out cremaster:right', 'out hamstrings:left',
    'out hamstrings:right', 'out quadriceps:left', 'out quadriceps:right']);
  assert.deepEqual(g.groupIds('leg-bones').sort(), ['femur', 'tibia']);
  assert.equal(g.groupCount('leg-bones'), 2);
  assert.deepEqual(g.ancestry('lower-leg-bones').map((x) => x.id), ['leg-bones', 'lower-leg-bones']);
});

test('unknown references are collected as problems, not thrown', () => {
  const g = graph();
  assert.ok(g.problems.includes('Unknown reference "nowhere"'));
});

test('regions resolve their structures per side', () => {
  const g = graph();
  const knee = g.regions.get('knee');
  assert.deepEqual(g.regionKeys('knee'), ['knee:right', 'knee:left']);
  assert.deepEqual(g.regionStructures(knee, 'left'), ['knee:left', 'quadriceps:left']);
  assert.deepEqual(g.regionStructures(knee, null), ['knee:right', 'knee:left', 'quadriceps:right', 'quadriceps:left']);
});

test('exercises resolve their targets and joints, and are found from either', () => {
  const g = graph();
  assert.deepEqual(g.exerciseTargets('hamstring-curl'), ['hamstrings:left']);
  assert.ok(g.exerciseTargets('quad-set').includes('quadriceps:right'));
  assert.deepEqual(g.exercisesFor(['knee:left']), ['quad-set', 'hamstring-curl']);
  assert.deepEqual(g.exercisesFor(['hamstrings:right']), ['quad-set']);
  assert.deepEqual(g.exercisesFor(['sacrum']), []);
});

test('search: exact names first, accents and English synonyms found, conditions too', () => {
  const g = graph();
  assert.equal(g.search('femur')[0].id, 'femur');
  assert.equal(g.search('thigh bone')[0].id, 'femur');
  assert.equal(g.search('FÉMUR')[0].id, 'femur');
  const fracture = g.search('hip fracture')[0];
  assert.equal(fracture.kind, 'issue');
  assert.equal(fracture.id, 'femur');
  assert.ok(g.search('vastus').some((e) => e.kind === 'member' && e.member === 'Vastus lateralis'));
  assert.ok(g.search('runners').some((e) => e.kind === 'region' && e.id === 'knee'));
  assert.deepEqual(g.search('   '), []);
  assert.deepEqual(g.search('xyzzy'), []);
});
