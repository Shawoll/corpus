// A tiny body for the unit tests: just enough to exercise the graph's rules (paired and midline structures, joints,
// field links, groups, regions, exercises, sex tags) without the real data.
export const linkTypes = {
  origin: { forward: 'Origin', reverse: 'Origin of', field: 'origin' },
  insertion: { forward: 'Insertion', reverse: 'Insertion of', field: 'insertion' },
  supplies: { forward: 'Supplies', reverse: 'Supplied by', field: 'supplies' },
  drains: { forward: 'Drains to', reverse: 'Drains' },
};

export function fixture() {
  return {
    linkTypes,
    layers: [
      {
        id: 'skeleton', name: 'Skeleton',
        data: {
          type: 'bone',
          groups: [{ id: 'leg-bones', name: 'Leg bones' }, { id: 'lower-leg-bones', name: 'Lower leg bones', parent: 'leg-bones' }],
          structures: [
            { id: 'femur', name: 'Femur', latin: 'Femur', paired: true, group: 'leg-bones', count: 1, aka: ['Thigh bone'],
              issues: [{ name: 'Hip fracture' }, { name: 'Stress fracture', sex: 'female' }] },
            { id: 'tibia', name: 'Tibia', latin: 'Tibia', paired: true, group: 'lower-leg-bones', count: 1 },
            { id: 'sacrum', name: 'Sacrum', latin: 'Os sacrum', count: 1 },
          ],
          joints: [
            { id: 'knee', name: 'Knee joint', paired: true, bones: ['femur', 'tibia'] },
            { id: 'sacroiliac', name: 'Sacroiliac joint', bones: ['sacrum', 'femur'] },
          ],
        },
      },
      {
        id: 'muscles', name: 'Muscles',
        data: {
          type: 'muscle',
          groups: [{ id: 'thigh', name: 'Thigh muscles' }],
          structures: [
            { id: 'quadriceps', name: 'Quadriceps', paired: true, group: 'thigh', origin: ['femur'], insertion: ['tibia'],
              members: [{ name: 'Rectus femoris' }, { name: 'Vastus lateralis' }] },
            { id: 'hamstrings', name: 'Hamstrings', paired: true, group: 'thigh', origin: ['sacrum'], insertion: ['tibia:left'] },
            { id: 'cremaster', name: 'Cremaster', paired: true, sex: 'male', origin: ['sacrum'] },
          ],
        },
      },
      {
        id: 'vessels', name: 'Vessels',
        data: {
          type: 'vessel',
          structures: [
            { id: 'aorta', name: 'Aorta', supplies: ['@thigh', 'cremaster'] },
            { id: 'femoral-vein', name: 'Femoral vein', paired: true },
          ],
        },
      },
    ],
    links: [
      { type: 'drains', from: ['quadriceps'], to: ['femoral-vein'], side: 'right', note: 'Blood' },
      { type: 'drains', from: ['nowhere'], to: ['femoral-vein'] },
    ],
    regions: {
      disclaimer: 'General information only.',
      regions: [
        { id: 'knee', name: 'Knee', paired: true, structures: ['knee', 'quadriceps'],
          causes: [{ title: 'Runner’s knee', urgency: 'self-care', exercises: ['quad-set'] }, { title: 'Torn ligament', urgency: 'doctor' }],
          redFlags: ['Cannot bear weight', { text: 'Pelvic pain', sex: 'female' }] },
        { id: 'groin', name: 'Groin', structures: ['cremaster'], sex: 'male', causes: [] },
      ],
    },
    exercises: {
      disclaimer: 'Stop if it hurts.',
      groups: [{ id: 'legs', name: 'Legs' }],
      exercises: [
        { id: 'quad-set', name: 'Quad set', group: 'legs', targets: ['@thigh'], joints: ['knee'] },
        { id: 'hamstring-curl', name: 'Hamstring curl', group: 'legs', targets: ['hamstrings:left'], joints: ['knee:left'] },
      ],
    },
  };
}

// a seeded random number generator (mulberry32), so the quiz's tests pick the same questions every run
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
