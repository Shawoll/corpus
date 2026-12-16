"""The rig that moves the 3D body for the exercises (drawing tool only; build.py uses it).

tools/model3d/rig.json names the segments: rigid sets of bones, each with a
parent, a pivot found from two bones (see its "about") and the axes its motions
turn about. Rig() works out the pivots from the bone meshes, and weights() gives
every vertex of a mesh up to two segments and a weight each, written as the
_RIG vertex attribute (uint8 × 4: segment, segment, weight, weight; the weights
sum to 255):

- bones are rigid to their own segment, and each joint marker sphere to the
  segment of the bone it lies nearest;
- muscles and ligaments follow the segments of the bones they attach to
  (origin and insertion, attaches) and those between them in the tree;
- every other soft part follows the segments on its own side and the midline;
- among those, the two segments whose bones lie nearest, blended smoothly
  where the two are about as near, more widely the further the vertex lies
  from the bone (a muscle's belly bends more softly than its tendon).

The runtime (js/model3d.js, js/motion.js) reads assets/3d/rig.json, which
write() makes: the segments in _RIG's order, with parents, pivots (metres),
axes as unit vectors for each side and ranges in degrees, and the chains.
"""
import json
import pathlib
import sys

import numpy as np

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
from joints import contact  # noqa: E402

SPEC = HERE / 'rig.json'
SAMPLES = 24_000  # bone points kept to measure distances from (shared out by vertex count)
BLEND = 0.012  # metres: the narrowest blend between two segments (at the bone)
BLEND_FAR = 0.35  # and how it widens with the distance from the bone
BEHIND = 1.5  # metres added per metre a vertex lies on the parent's side of a segment's joint (see weights)
AXIS = {'x': 0, 'y': 1, 'z': 2}


def sphere_fit(p):
    """Centre and radius of the sphere that best fits points p."""
    A = np.c_[2 * p, np.ones(len(p))]
    b = (p ** 2).sum(1)
    sol, *_ = np.linalg.lstsq(A, b, rcond=None)
    c = sol[:3]
    return c, float(np.sqrt(max(sol[3] + c @ c, 0)))


def axis_vec(spec, side):
    """'x-' → (-1, 0, 0), mirrored for the left side (a rotation about y or z changes sign in a mirror)."""
    v = [0.0, 0.0, 0.0]
    i = AXIS[spec[0]]
    v[i] = -1.0 if spec[1] == '-' else 1.0
    if side == 'left' and i != 0:
        v[i] = -v[i]
    return v


class Rig:
    def __init__(self, bones, structures):
        """bones: {bone key: vertices (m)}; structures: {layer: {id: structure}} (the data)."""
        self.spec = json.loads(SPEC.read_text())
        self.structures = structures
        skel = structures['skeleton']
        self.segs = []
        for s in self.spec['segments']:
            for side in (['right', 'left'] if s.get('paired') else [None]):
                keys = []
                for b in s['bones']:
                    if b not in skel:
                        sys.exit(f'rig.json: "{b}" is not a bone')
                    if skel[b].get('paired'):
                        keys += [f'{b}:{side}'] if side else [f'{b}:right', f'{b}:left']
                    else:
                        keys.append(b)
                parent = s.get('parent')
                if parent and side and self._paired(parent):
                    parent = f'{parent}:{side}'
                axes = s.get('axes') or (self.spec['spine']['axes'] if not s.get('paired') else {})
                self.segs.append({'id': f'{s["id"]}:{side}' if side else s['id'], 'side': side, 'parent': parent,
                                  'keys': [k for k in keys if k in bones], 'spec': s,
                                  'axes': {m: axis_vec(a, side) for m, a in axes.items()},
                                  'range': s.get('range', {})})
        self.ix = {s['id']: i for i, s in enumerate(self.segs)}
        self.of_key = {k: i for i, s in enumerate(self.segs) for k in s['keys']}
        missing = sorted(k for k in bones if k not in self.of_key)
        if missing:
            sys.exit('rig.json: bones in no segment: ' + ', '.join(missing))
        if len(self.segs) > 255:
            sys.exit('rig.json: more than 255 segments')
        for s in self.segs:
            s['pivot'] = self._pivot(s, bones)
        hips = [s['pivot'] for s in self.segs if s['id'].startswith('thigh:')]
        self.segs[self.ix['pelvis']]['pivot'] = np.mean(hips, 0)  # the root turns between the hip joints
        # bone points to measure distances from, per segment
        counts = np.array([sum(len(bones[k]) for k in s['keys']) for s in self.segs], float)
        rng = np.random.default_rng(7)
        self.samples = []
        for s, n in zip(self.segs, counts):
            pts = np.concatenate([bones[k] for k in s['keys']]).astype(np.float32)
            keep = max(200, int(SAMPLES * n / counts.sum()))
            if len(pts) > keep:
                pts = pts[rng.choice(len(pts), keep, replace=False)]
            self.samples.append(pts)
        # each joint's plane: through the pivot, facing away from the parent (from the parent's pivot to this one; at
        # the root's children, whose parent pivot lies between the hips, towards the segment's own bones instead)
        root = self.ix['pelvis']
        for i, s in enumerate(self.segs):
            if not s['parent']:
                s['facing'] = None
                continue
            par = self.ix[s['parent']]
            d = (self.samples[i].mean(0) if par == root else self.segs[par]['pivot']) - s['pivot']
            d = -d if par != root else d
            n = np.linalg.norm(d)
            s['facing'] = d / n if n > 1e-6 else None
        self.groups = self._groups()

    def _paired(self, seg_id):
        return any(s['id'] == seg_id and s.get('paired') for s in self.spec['segments'])

    def _pivot(self, s, bones):
        p = s['spec'].get('pivot')
        if not p:
            return np.zeros(3)
        side = s['side']

        def key(b):
            return f'{b}:{side}' if self.structures['skeleton'][b].get('paired') and side else b
        if 'mid' in p:
            a, b = (bones[key(x)] for x in p['mid'])
            return (a.mean(0) + b.mean(0)) / 2
        a, b = (bones[key(x)] for x in p['contact'])
        pts = contact(a, b, p.get('many', False))
        c = np.mean(pts, 0)
        if 'sphere' not in p:
            return c
        v = bones[key(p['sphere'])]
        near = v[((v - c) ** 2).sum(1) < p['r'] ** 2]
        centre, r = sphere_fit(near)
        print(f'  rig: {s["id"]} pivot from a sphere of r {r * 100:.1f} cm, {np.linalg.norm(centre - c) * 100:.1f} cm '
              f'from the contact', file=sys.stderr)
        return centre

    def _groups(self):
        """{group id: set of bone ids under it} for the skeleton's groups."""
        groups = {}
        skel_groups = json.loads((HERE.parent.parent / 'data' / 'skeleton.json').read_text())['groups']
        parent = {g['id']: g.get('parent') for g in skel_groups}
        for bid, s in self.structures['skeleton'].items():
            g = s.get('group')
            while g:
                groups.setdefault(g, set()).add(bid)
                g = parent.get(g)
        return groups

    # ---- which segments a part may follow
    def _side_ok(self, side):
        return [i for i, s in enumerate(self.segs) if not s['side'] or not side or s['side'] == side]

    def _path(self, a, b):
        """Segment indices on the tree path from a to b."""
        def up(i):
            out = [i]
            while self.segs[out[-1]]['parent']:
                out.append(self.ix[self.segs[out[-1]]['parent']])
            return out
        ua, ub = up(a), up(b)
        common = next(i for i in ua if i in ub)
        return set(ua[:ua.index(common) + 1]) | set(ub[:ub.index(common) + 1])

    def candidates(self, layer, key):
        cid, _, side = key.partition(':')
        side = side or None
        s = self.structures.get(layer, {}).get(cid, {})
        refs = s.get('origin', []) + s.get('insertion', []) if layer == 'muscles' else \
            s.get('attaches', []) if layer == 'ligaments' else []
        segs = set()
        for r in refs:
            for bid in self.groups.get(r[1:], ()) if r.startswith('@') else [r.split(':')[0]]:
                b = self.structures['skeleton'].get(bid)
                if b is None:
                    continue  # attached to a soft part (the lumbricals to a tendon)
                for sd in ([side] if side else ['right', 'left']) if b.get('paired') else [None]:
                    k = f'{bid}:{sd}' if sd else bid
                    if k in self.of_key:
                        segs.add(self.of_key[k])
        # attached to one segment or none (the face's muscles, the platysma, organs, vessels, nerves): any segment on
        # its side may move it, by distance (the platysma runs from the jaw down over the collarbone, so it isn't the
        # head's alone)
        if len(segs) < 2:
            return self._side_ok(side)
        segs = sorted(segs)
        out = set(segs)
        for a in segs[1:]:
            out |= self._path(segs[0], a)
        return sorted(out)

    # ---- weights
    def distances(self, v, cand):
        """n × len(cand): each vertex's distance to the nearest sampled bone point of each candidate segment."""
        v = v.astype(np.float32)
        out = np.empty((len(v), len(cand)), np.float32)
        vv = (v ** 2).sum(1)
        for j, c in enumerate(cand):
            s = self.samples[c]
            ss = (s ** 2).sum(1)
            for i in range(0, len(v), 8192):
                d2 = vv[i:i + 8192, None] + ss[None] - 2 * v[i:i + 8192] @ s.T
                out[i:i + 8192, j] = d2.min(1)
        return np.sqrt(np.maximum(out, 0))

    def rigid(self, n, seg):
        out = np.zeros((n, 4), np.uint8)
        out[:, 0] = out[:, 1] = seg
        out[:, 2] = 255
        return out

    def weights(self, layer, key, v):
        """_RIG for a mesh's vertices v (n × 3, metres)."""
        if key in self.of_key:  # a bone
            return self.rigid(len(v), self.of_key[key])
        cand = self.candidates(layer, key)
        if len(cand) == 1:
            return self.rigid(len(v), cand[0])
        d = self.distances(v, cand)
        # soft tissue on the parent's side of a joint doesn't follow the child: past the joint's plane, a segment seems
        # further away the deeper the vertex lies behind it (else the neck below the skull would swing with the head,
        # the opposite way to it, as the head tilts)
        for j, c in enumerate(cand):
            f = self.segs[c]['facing']
            if f is not None:
                d[:, j] += BEHIND * np.maximum(0, -((v - self.segs[c]['pivot']) @ f)).astype(np.float32)
        dmin = d.min(1, keepdims=True)
        w = np.exp(-(d - dmin) / np.maximum(BLEND, BLEND_FAR * dmin))
        top = np.argsort(-w, 1)[:, :2]
        tw = np.take_along_axis(w, top, 1)
        tw /= tw.sum(1, keepdims=True)
        out = np.zeros((len(v), 4), np.uint8)
        out[:, :2] = np.array(cand)[top]
        w0 = np.round(tw[:, 0] * 255).astype(np.int64)
        out[:, 2] = w0
        out[:, 3] = 255 - w0
        return out

    def markers(self, v, per=42):
        """_RIG for a joint marker mesh (spheres of `per` vertices): each sphere rigid to the nearest bone's segment."""
        n = len(v) // per
        centres = v[:n * per].reshape(n, per, 3).mean(1)
        d = self.distances(centres, list(range(len(self.segs))))
        seg = d.argmin(1)
        out = np.zeros((len(v), 4), np.uint8)
        out[:, 0] = out[:, 1] = np.repeat(seg, per)
        out[:, 2] = 255
        return out

    def write(self, path):
        segs = []
        for s in self.segs:
            segs.append({'id': s['id'], 'parent': self.ix[s['parent']] if s['parent'] else -1,
                         'pivot': [round(float(x), 4) for x in s['pivot']],
                         **({'side': s['side']} if s['side'] else {}),
                         'axes': s['axes'], **({'range': s['range']} if s['range'] else {})})
        chains = {k: {f: c[f] for f in c if f != 'about'} for k, c in self.spec['chains'].items()}
        path.write_text(json.dumps({'segments': segs, 'chains': chains}, separators=(',', ':')) + '\n')
