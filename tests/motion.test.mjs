import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { qaxis, qmul, qrot, qid, createRig, targetsOf, anglesOf, addPose, keyframes, poseAt, worldOf, anchorSegments, stepsOf, POSITIONS } from '../js/motion.js';

const read = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const rig = createRig(await read('assets/3d/rig.json'));
const exercises = (await read('data/exercises.json')).exercises;

const near = (a, b, eps = 1e-9) => a.every((x, i) => Math.abs(x - b[i]) < eps);
const norm = (q) => Math.hypot(...q);
const i = (id) => rig.index.get(id);
// world position of a segment's pivot for a pose of { target: angles }, standing
const pivotAt = (pose, id) => {
  const p = poseAt(rig, keyframes(rig, { position: 'standing', frames: [{ t: 0, pose }] }), 0);
  return worldOf(rig, p)[i(id)].p;
};

test('quaternions: a quarter turn about x takes +z to −y; turns compose', () => {
  assert.ok(near(qrot(qaxis([1, 0, 0], 90), [0, 0, 1]), [0, -1, 0]));
  assert.ok(near(qrot(qid(), [1, 2, 3]), [1, 2, 3]));
  const half = qaxis([0, 1, 0], 90);
  assert.ok(near(qrot(qmul(half, half), [1, 0, 0]), qrot(qaxis([0, 1, 0], 180), [1, 0, 0])));
  assert.ok(Math.abs(norm(qmul(qaxis([1, 0, 0], 33), qaxis([0, 0, 1], -71))) - 1) < 1e-12);
});

test('targets: a paired name means both sides, a side one, a chain its weighted segments', () => {
  assert.deepEqual(targetsOf(rig, 'thigh', 'flex').map(([s]) => s).sort(), [i('thigh:left'), i('thigh:right')].sort());
  assert.deepEqual(targetsOf(rig, 'thigh:left', 'flex'), [[i('thigh:left'), 1]]);
  assert.deepEqual(targetsOf(rig, 'head', 'rot'), [[i('head'), 1]]);
  assert.equal(targetsOf(rig, 'tail', 'flex'), null);
  for (const chain of ['trunk', 'neck']) for (const axis of ['flex', 'rot']) {
    const sum = targetsOf(rig, chain, axis).reduce((s, [, w]) => s + w, 0);
    assert.ok(Math.abs(sum - 1) < 0.011, `${chain} ${axis} weights sum to ${sum}`);
  }
});

test('angles: clamped to the segment’s range, unless asked not to; chains clamp their total', () => {
  assert.equal(anglesOf(rig, { thigh: { flex: 200 } })[i('thigh:right')].flex, 130);
  assert.equal(anglesOf(rig, { thigh: { flex: 200 } }, { clamped: false })[i('thigh:left')].flex, 200);
  const trunk = anglesOf(rig, { trunk: { flex: 500 } }, { clamped: false });
  const total = rig.segs.reduce((s, seg) => s + trunk[seg.i].flex, 0);
  assert.ok(Math.abs(total - 90) < 1, `the trunk bends ${total}°, its range ends at 90°`);
});

test('addPose adds the position’s pose under a frame’s', () => {
  assert.deepEqual(addPose({ thigh: { flex: 90 } }, { thigh: { flex: 10, abd: 5 }, leg: { flex: 1 } }),
    { thigh: { flex: 100, abd: 5 }, leg: { flex: 1 } });
});

test('a paired name mirrors: abducting both thighs moves the knees apart symmetrically', () => {
  const rest = [pivotAt({}, 'leg:right'), pivotAt({}, 'leg:left')];
  const [r, l] = [pivotAt({ thigh: { abd: 30 } }, 'leg:right'), pivotAt({ thigh: { abd: 30 } }, 'leg:left')];
  assert.ok(r[0] < rest[0][0] - 0.1, 'the right knee moves to the body’s right (x < 0)');
  assert.ok(l[0] > rest[1][0] + 0.1, 'the left knee moves to the body’s left');
  assert.ok(Math.abs(r[0] + l[0]) < 1e-3 && Math.abs(r[1] - l[1]) < 1e-3, 'mirror images');
});

test('the axes’ signs are anatomical: hip flexion brings the knee forward and up, knee flexion the foot back', () => {
  const rest = pivotAt({}, 'leg:right');
  const flexed = pivotAt({ 'thigh:right': { flex: 90 } }, 'leg:right');
  assert.ok(flexed[2] > rest[2] + 0.3 && flexed[1] > rest[1] + 0.3, `knee at ${flexed}`);
  const foot = pivotAt({ 'leg:right': { flex: 90 } }, 'foot:right');
  assert.ok(foot[2] < pivotAt({}, 'foot:right')[2] - 0.3, 'the foot goes behind');
  assert.ok(Math.abs(pivotAt({ 'thigh:right': { flex: 90 } }, 'leg:left')[2] - pivotAt({}, 'leg:left')[2]) < 1e-9, 'the other leg stays');
});

test('keyframes add the starting position; poseAt eases between them', () => {
  const motion = { position: 'sitting', frames: [{ t: 1, pose: { leg: { flex: -90 } } }, { t: 0, pose: {} }] };
  const keys = keyframes(rig, motion);
  assert.deepEqual(stepsOf(keys), [0, 1], 'sorted by time');
  assert.equal(keys[0].angles[i('thigh:right')].flex, POSITIONS.sitting.pose.thigh.flex);
  assert.equal(keys[0].angles[i('leg:left')].flex, 90);
  assert.equal(keys[1].angles[i('leg:left')].flex, 0);
  assert.equal(poseAt(rig, keys, 0).angles[i('leg:left')].flex, 90);
  assert.ok(Math.abs(poseAt(rig, keys, 0.5).angles[i('leg:left')].flex - 45) < 1e-9);
  assert.ok(poseAt(rig, keys, 0.25).angles[i('leg:left')].flex > 67.5, 'eased: slow at the start');
  assert.equal(poseAt(rig, keys, 1).angles[i('leg:left')].flex, 0);
});

test('anchors: paired names give both sides', () => {
  assert.deepEqual(anchorSegments(rig, ['foot']).sort(), [i('foot:left'), i('foot:right')].sort());
  assert.deepEqual(anchorSegments(rig, ['pelvis']), [i('pelvis')]);
});

test('every exercise’s motion plays: unit rotations, finite positions, a full cycle', () => {
  assert.ok(exercises.length >= 30);
  for (const x of exercises) {
    const keys = keyframes(rig, x.motion);
    assert.equal(keys[0].t, 0, `${x.id} starts at t 0`);
    assert.equal(keys.at(-1).t, 1, `${x.id} ends at t 1`);
    for (const t of [0, 0.3, 0.5, 0.99, 1]) {
      const pose = poseAt(rig, keys, t);
      for (const q of [pose.root, ...pose.quats]) assert.ok(Math.abs(norm(q) - 1) < 1e-9, `${x.id} at ${t}`);
      for (const { p } of worldOf(rig, pose)) assert.ok(p.every(Number.isFinite), `${x.id} at ${t}`);
    }
  }
});
