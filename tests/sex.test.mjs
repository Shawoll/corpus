import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forSex, sexTagProblems } from '../js/sex.js';
import { fixture } from './fixture.mjs';

const ids = (raw, layer) => raw.layers.find((l) => l.id === layer).data.structures.map((s) => s.id);
const femur = (raw) => raw.layers[0].data.structures.find((s) => s.id === 'femur');

test('sex-specific structures exist only for their own sex', () => {
  assert.deepEqual(ids(forSex(fixture(), 'male'), 'muscles'), ['quadriceps', 'hamstrings', 'cremaster']);
  assert.deepEqual(ids(forSex(fixture(), 'female'), 'muscles'), ['quadriceps', 'hamstrings']);
  assert.deepEqual(ids(forSex(fixture(), 'none'), 'muscles'), ['quadriceps', 'hamstrings']);
  assert.deepEqual(forSex(fixture(), 'none').regions.regions.map((r) => r.id), ['knee']);
});

test('sex-specific text is hidden only for the other sex', () => {
  const names = (sex) => femur(forSex(fixture(), sex)).issues.map((i) => i.name);
  assert.deepEqual(names('female'), ['Hip fracture', 'Stress fracture']);
  assert.deepEqual(names('male'), ['Hip fracture']);
  assert.deepEqual(names('none'), ['Hip fracture', 'Stress fracture']); // shown with a tag when the sex is not set
  const flags = (sex) => forSex(fixture(), sex).regions.regions[0].redFlags.length;
  assert.deepEqual([flags('female'), flags('male'), flags('none')], [2, 1, 2]);
});

test('references to structures that are gone for this sex are removed', () => {
  const aorta = (sex) => forSex(fixture(), sex).layers[2].data.structures[0].supplies;
  assert.deepEqual(aorta('male'), ['@thigh', 'cremaster']);
  assert.deepEqual(aorta('female'), ['@thigh']);
});

test('unknown references are left alone for the data check to report', () => {
  const raw = fixture();
  raw.layers[2].data.structures[0].supplies.push('typo');
  assert.ok(forSex(raw, 'female').layers[2].data.structures[0].supplies.includes('typo'));
});

test('two entries sharing an id with different sexes: one survives', () => {
  const raw = fixture();
  raw.layers[1].data.structures.push(
    { id: 'breast', name: 'Breast (f)', sex: 'female', paired: true },
    { id: 'breast', name: 'Breast (m)', sex: 'male', paired: true },
  );
  const breast = (sex) => forSex(raw, sex).layers[1].data.structures.filter((s) => s.id === 'breast').map((s) => s.name);
  assert.deepEqual(breast('female'), ['Breast (f)']);
  assert.deepEqual(breast('male'), ['Breast (m)']);
  assert.deepEqual(breast('none'), []);
});

test('the input is not changed', () => {
  const raw = fixture();
  const before = JSON.stringify(raw);
  forSex(raw, 'female');
  assert.equal(JSON.stringify(raw), before);
});

test('sexTagProblems reports any value other than female or male', () => {
  const raw = fixture();
  assert.deepEqual(sexTagProblems(raw), []);
  raw.layers[0].data.structures[0].issues[0].sex = 'women';
  assert.deepEqual(sexTagProblems(raw), ['"femur": "sex" is "women" (use "female" or "male")']);
});
