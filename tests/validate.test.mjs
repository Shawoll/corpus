// The data check (js/validate.js) on the real data, then on copies broken one way each: a check that silently stopped
// finding anything would still pass CI, so each break must be reported.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAll, checkLang } from '../js/validate.js';
import { loadAll } from '../tools/load.mjs';

const base = await loadAll();
const { langs, ...input } = base;

// a fresh copy of the real data, changed by fn; returns the data check's problems
const broken = (fn) => {
  const raw = structuredClone(input.raw);
  const drawnTagged = new Map([...input.drawnTagged].map(([v, m]) => [v, new Map([...m].map(([k, s]) => [k, new Set(s)]))]));
  fn({ raw, drawnTagged, structure: (layer, id) => raw.layers.find((l) => l.id === layer).data.structures.find((s) => s.id === id) });
  return checkAll({ ...input, raw, drawnTagged }).problems;
};
const reports = (problems, re) => assert.ok(problems.some((p) => re.test(p)), `expected a problem matching ${re}, got:\n  ${problems.join('\n  ')}`);

test('the real data passes', () => {
  assert.deepEqual(checkAll(input).problems, []);
  for (const l of langs) assert.deepEqual(checkLang(l).problems, []);
});

test('an unknown reference is reported', () => {
  reports(broken(({ raw }) => raw.layers.find((l) => l.id === 'muscles').data.structures[0].origin.push('femurr')), /Unknown reference "femurr"/);
});

test('a bone count that no longer sums to 206 is reported', () => {
  reports(broken(({ structure }) => { structure('skeleton', 'femur').count = 3; }), /Bone count is 207, expected 206/);
});

test('a structure that is not drawn is reported', () => {
  reports(broken(({ drawnTagged }) => { for (const m of drawnTagged.values()) m.delete('femur:left'); }), /"femur:left" is not drawn in any view/);
});

test('a shape with no data is reported', () => {
  reports(broken(({ drawnTagged }) => { drawnTagged.get('anterior').set('ghost', new Set([''])); }), /SVG shape "ghost" \(anterior\) has no entry/);
});

test('a wrong sex tag is reported', () => {
  reports(broken(({ structure }) => { structure('skeleton', 'femur').sex = 'men'; }), /"sex" is "men"/);
});

test('a muscle without a nerve is reported', () => {
  reports(broken(({ raw }) => {
    for (const L of raw.layers) for (const s of L.data.structures || []) if (s.innervates) s.innervates = s.innervates.filter((r) => r !== 'deltoid');
    for (const l of raw.links) if (l.type === 'innervates') l.to = l.to.filter((r) => r !== 'deltoid');
  }), /Muscle "deltoid:right" has no nerve supply/);
});

test('an exercise moving past the rig’s range is reported', () => {
  reports(broken(({ raw }) => {
    const x = raw.exercises.exercises.find((e) => e.id === 'heel-raise');
    x.motion.frames[1].pose = { thigh: { flex: 400 } };
  }), /Exercise "heel-raise".*outside the rig's range/);
});

test('an exercise under a cause that is not self-care is reported', () => {
  reports(broken(({ raw }) => {
    const c = raw.regions.regions.flatMap((r) => r.causes).find((c) => c.urgency === 'doctor');
    c.exercises = ['heel-raise'];
  }), /offers exercises, but only self-care causes may/);
});

test('exercisesLater without exercises is reported', () => {
  reports(broken(({ raw }) => {
    const c = raw.regions.regions.flatMap((r) => r.causes).find((c) => c.urgency === 'self-care' && !c.exercises);
    c.exercisesLater = true;
  }), /has "exercisesLater", which needs to be true and to go with "exercises"/);
});

test('a translation: a list of another length, and a stale string, are reported', () => {
  const sk = langs.find((l) => l.lang.id === 'sk');
  const lang = structuredClone(sk.lang);
  const region = Object.values(lang.regions.regions).find((r) => r.redFlags?.length);
  region.redFlags.push('Navyše');
  reports(checkLang({ ...sk, lang }).problems, /redFlags/);
  const raw = structuredClone(sk.raw);
  raw.regions.disclaimer += ' Changed.';
  reports(checkLang({ ...sk, raw }).problems, /stale: regions:disclaimer/);
});
