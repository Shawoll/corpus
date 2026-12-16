// Motions for the exercises: pure functions from a motion's keyframes to the rig's segment rotations (no DOM, no
// three.js, so tools/check.mjs and Node can run them). The rig is assets/3d/rig.json (built by tools/model3d/rig.py
// from tools/model3d/rig.json): segments with a parent, a pivot (metres, the body frame: Y up, facing +Z, the body's
// right at x < 0), axes as unit vectors per side, and ranges in degrees; chains spread one motion over several
// segments (the trunk, the neck).
//
// A motion: { position, loop, duration (s), anchor?, frames: [{ t (0…1), pose: { <target>: { flex, abd, rot } },
// root?: { flex, abd, rot, y } }] }. A target is a segment on one side (`thigh:right`), a paired segment on both
// sides (`thigh`, mirrored by its axes), a midline segment (`head`) or a chain (`trunk`). Angles are degrees, positive
// for the anatomical motion the rig's axes name (flexion, abduction, internal rotation; the trunk and neck bend
// forward, bend right and turn right). The starting position adds its own pose and root under every frame.

const D2R = Math.PI / 180;
// in this order: horizontal abduction (about the vertical) is applied last, rotation about the segment's own axis first
export const AXES = ['hab', 'flex', 'abd', 'rot'];

// starting positions: a pose and a root turn (about the pivot between the hips) added under every frame.
// root: flex pitches the body forward (90 = face down), abd rolls it to its right, rot turns it to its right.
// anchor: segments whose pivots stay put while the body moves (the feet in a squat); the body also rests on the floor.
export const POSITIONS = {
  standing: { anchor: ['foot'] },
  sitting: { pose: { thigh: { flex: 90 }, leg: { flex: 90 } }, anchor: ['foot'], seat: true },
  supine: { root: { flex: -90 }, anchor: ['pelvis'] },
  'supine-knees-bent': { root: { flex: -90 }, pose: { thigh: { flex: 45 }, leg: { flex: 90 }, foot: { flex: 10 } }, anchor: ['foot'] },
  prone: { root: { flex: 90 }, pose: { foot: { flex: -40 } }, anchor: ['pelvis'] },
  'side-lying': { root: { abd: -90 }, pose: { thigh: { flex: 20 }, leg: { flex: 40 } }, anchor: ['pelvis'] },
  'all-fours': {
    root: { flex: 90 },
    // the arms turned in and the forearms pronated so the palms lie flat, fingers forward
    pose: { thigh: { flex: 90 }, leg: { flex: 90 }, foot: { flex: -45 }, arm: { flex: 90, rot: 90 }, forearm: { rot: 90 }, hand: { flex: -80 }, neck: { flex: -20 } },
    anchor: ['leg'],
  },
  kneeling: { pose: { leg: { flex: 90 }, foot: { flex: -45 } }, anchor: ['leg'] },
};

// ---- quaternions [x, y, z, w]
export const qid = () => [0, 0, 0, 1];
export function qaxis(axis, deg) {
  const h = (deg * D2R) / 2, s = Math.sin(h);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(h)];
}
export function qmul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
export function qrot(q, v) {
  const [x, y, z, w] = q;
  const ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2];
  const iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}

const ROOT_AXES = { flex: [1, 0, 0], abd: [0, 0, 1], rot: [0, -1, 0] };

// the rig with lookups: { segs, index: Map id → i, chains, children }
export function createRig(json) {
  const segs = json.segments.map((s, i) => ({ ...s, i }));
  const index = new Map(segs.map((s) => [s.id, s.i]));
  return { segs, index, chains: json.chains || {} };
}

// the segments a target names: [[segment index, weight, chain range]] for one axis, or null if it names nothing
export function targetsOf(rig, target, axis) {
  if (rig.index.has(target)) return [[rig.index.get(target), 1]];
  const c = rig.chains[target];
  if (c) {
    const w = c[axis] || c.segments;
    return Object.entries(w).filter(([id]) => rig.index.has(id)).map(([id, x]) => [rig.index.get(id), x]);
  }
  const both = ['right', 'left'].map((s) => `${target}:${s}`).filter((id) => rig.index.has(id));
  return both.length ? both.map((id) => [rig.index.get(id), 1]) : null;
}

const clamp = (x, [lo, hi] = [-180, 180]) => Math.min(hi, Math.max(lo, x));

// a frame's pose → per segment angles { hab, flex, abd, rot } (degrees, clamped to the rig's ranges unless
// clamped is false: the data check compares the unclamped sums with the ranges)
export function anglesOf(rig, pose = {}, { clamped = true } = {}) {
  const out = rig.segs.map(() => ({ hab: 0, flex: 0, abd: 0, rot: 0 }));
  for (const [target, a] of Object.entries(pose)) {
    for (const axis of AXES) {
      if (!a?.[axis]) continue;
      const ts = targetsOf(rig, target, axis);
      if (!ts) continue;
      const total = rig.chains[target] ? clamp(a[axis], rig.chains[target].range?.[axis]) : a[axis];
      for (const [i, w] of ts) out[i][axis] += total * w;
    }
  }
  if (clamped) for (const s of rig.segs) for (const axis of AXES) out[s.i][axis] = clamp(out[s.i][axis], s.range?.[axis]);
  return out;
}

// local rotation of a segment from its angles: flexion, then abduction, then rotation about its own axis
export function segmentQuat(seg, a) {
  let q = qid();
  for (const axis of AXES) if (a[axis] && seg.axes?.[axis]) q = qmul(q, qaxis(seg.axes[axis], a[axis]));
  return q;
}
export function rootQuat(r = {}) {
  let q = qid();
  for (const axis of AXES) if (r[axis] && ROOT_AXES[axis]) q = qmul(q, qaxis(ROOT_AXES[axis], r[axis]));
  return q;
}

// add two poses (a position's pose under a frame's): { target: { axis: deg } }
export function addPose(a = {}, b = {}) {
  const out = {};
  for (const src of [a, b]) for (const [t, v] of Object.entries(src)) {
    out[t] = out[t] || {};
    for (const [k, x] of Object.entries(v)) out[t][k] = (out[t][k] || 0) + x;
  }
  return out;
}

const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * u);

// keyframes with the starting position added: [{ t, angles (per segment), root }]
export function keyframes(rig, motion) {
  const base = POSITIONS[motion.position] || POSITIONS.standing;
  const frames = (motion.frames?.length ? motion.frames : [{ t: 0, pose: {} }]).slice().sort((a, b) => a.t - b.t);
  return frames.map((f) => ({
    t: f.t,
    angles: anglesOf(rig, addPose(base.pose, f.pose)),
    root: addPose({ r: base.root || {} }, { r: f.root || {} }).r,
  }));
}

// the pose at time t (0…1 of one cycle) between keyframes: { quats: [[x, y, z, w]] per segment, root: quat, angles }
export function poseAt(rig, keys, t) {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const u = b.t > a.t ? ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)))) : 0;
  const mix = (x, y) => x + (y - x) * u;
  const angles = a.angles.map((s, k) => Object.fromEntries(AXES.map((x) => [x, mix(s[x], b.angles[k][x])])));
  const root = {};
  for (const axis of ['flex', 'abd', 'rot', 'y']) root[axis] = mix(a.root[axis] || 0, b.root[axis] || 0);
  return { angles, quats: rig.segs.map((s) => segmentQuat(s, angles[s.i])), root: rootQuat(root), rootY: root.y || 0 };
}

// world rotation and pivot position of every segment for a pose (the root turning about the pelvis's pivot):
// [{ q, p }], so a rest point x of segment i goes to q·(x − pivot) + p
export function worldOf(rig, pose) {
  const out = [];
  for (const s of rig.segs) {
    if (s.parent < 0) {
      out.push({ q: qmul(pose.root, pose.quats[s.i]), p: s.pivot.slice() });
      continue;
    }
    const par = out[s.parent], pp = rig.segs[s.parent].pivot;
    const off = qrot(par.q, [s.pivot[0] - pp[0], s.pivot[1] - pp[1], s.pivot[2] - pp[2]]);
    out.push({ q: qmul(par.q, pose.quats[s.i]), p: [par.p[0] + off[0], par.p[1] + off[1], par.p[2] + off[2]] });
  }
  return out;
}

// the segments an anchor names (paired names on both sides)
export function anchorSegments(rig, names = []) {
  return names.flatMap((n) => targetsOf(rig, n, 'flex')?.map(([i]) => i) || []);
}

// the time of each keyframe, for stepping (reduced motion) and for the seek slider's marks
export const stepsOf = (keys) => keys.map((k) => k.t);
