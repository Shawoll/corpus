import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createT, mergeText, forLang, pickLang, pluralForms, textUnits, overlayOf, getAt, setAt, unitId } from '../js/i18n.js';
import { loadAll } from '../tools/load.mjs';
import { fixture } from './fixture.mjs';

test('t(): the language, else English, else the key; {vars} filled', () => {
  const t = createT({ hi: 'Ahoj {name}', empty: '' }, { hi: 'Hi {name}', empty: 'Empty', only: 'Only English' }, 'sk');
  assert.equal(t('hi', { name: 'Eva' }), 'Ahoj Eva');
  assert.equal(t('empty'), 'Empty');
  assert.equal(t('only'), 'Only English');
  assert.equal(t('missing.key'), 'missing.key');
  assert.equal(t('hi'), 'Ahoj {name}', 'an unknown var is left in place');
});

test('t(): plural forms by the language’s rules', () => {
  const t = createT({ n: { one: '{n} kosť', few: '{n} kosti', other: '{n} kostí' } }, {}, 'sk');
  assert.deepEqual([1, 3, 5, 0].map((n) => t('n', { n })), ['1 kosť', '3 kosti', '5 kostí', '0 kostí']);
  const en = createT({}, { n: { one: '{n} bone', other: '{n} bones' } }, 'sk');
  assert.equal(en('n', { n: 3 }), '3 bones', 'English falls back with English rules');
  assert.deepEqual(pluralForms('sk').sort(), ['few', 'one', 'other']);
});

test('t.html(): escapes plain strings whole, and only the vars of *Html strings', () => {
  const t = createT({ a: '<b>{x}</b>', linkHtml: '<a href="x">{x}</a>' }, {}, 'en');
  assert.equal(t.html('a', { x: 1 }), '&lt;b&gt;1&lt;/b&gt;');
  assert.equal(t.html('linkHtml', { x: '<i>' }), '<a href="x">&lt;i&gt;</a>');
});

test('pickLang: ?lang=, then saved, then the browser (finished languages only), then English', () => {
  const langs = [{ id: 'en' }, { id: 'sk' }, { id: 'cs', draft: true }];
  assert.equal(pickLang(langs, { param: 'cs', saved: 'sk' }), 'cs');
  assert.equal(pickLang(langs, { param: 'xx', saved: 'sk' }), 'sk');
  assert.equal(pickLang(langs, { browser: ['cs-CZ', 'sk-SK'] }), 'sk');
  assert.equal(pickLang(langs, { browser: ['de'] }), 'en');
});

test('mergeText: fields replace, lists merge by index, English kept where empty', () => {
  const src = { id: 'femur', name: 'Femur', latin: 'Femur', aka: ['Thigh bone'], redFlags: ['A', { text: 'B', sex: 'female' }],
    members: [{ name: 'Head' }, { name: 'Neck' }] };
  const out = mergeText(src, { name: 'Stehnová kosť', latin: 'Nope', aka: ['Stehno'], redFlags: ['', 'b'], members: [{ name: 'Hlavica' }, {}] });
  assert.equal(out.name, 'Stehnová kosť');
  assert.equal(out.nameEn, 'Femur');
  assert.equal(out.latin, 'Femur', 'Latin is never translated');
  assert.deepEqual(out.aka, ['Stehno']);
  assert.deepEqual(out.akaEn, ['Thigh bone']);
  assert.deepEqual(out.redFlags, ['A', { text: 'b', sex: 'female' }], 'the sex tag stays');
  assert.deepEqual(out.members.map((m) => [m.name, m.en]), [['Hlavica', 'Head'], ['Neck', 'Neck']], '?m= links keep the English name');
  assert.equal(src.name, 'Femur', 'the source is not changed');
});

test('forLang: English (no overlays) returns the raw data itself', () => {
  const raw = fixture();
  assert.equal(forLang(raw, null), raw);
  assert.equal(forLang(raw, { id: 'en', layers: {} }), raw);
});

test('forLang: overlays by id, id#sex for entries that share an id, link notes by their English', () => {
  const raw = fixture();
  raw.layers[1].data.structures.push({ id: 'breast', name: 'Breast', sex: 'female' }, { id: 'breast', name: 'Breast', sex: 'male' });
  const lang = {
    id: 'sk', manifest: { layers: { muscles: { name: 'Svaly' } } },
    layers: { muscles: { structures: { quadriceps: { name: 'Štvorhlavý sval' }, 'breast#male': { name: 'Prsník (m)' }, breast: { name: 'Prsník' } } } },
    regions: { disclaimer: 'Len všeobecné informácie.', regions: { knee: { causes: [{ title: 'Bežecké koleno' }] } } },
    exercises: { exercises: { 'quad-set': { name: 'Stiahnutie stehna' } } },
    links: { notes: { Blood: 'Krv' } },
  };
  const out = forLang(raw, lang);
  const m = out.layers[1];
  assert.equal(m.name, 'Svaly');
  assert.equal(m.data.structures[0].name, 'Štvorhlavý sval');
  assert.deepEqual(m.data.structures.filter((s) => s.id === 'breast').map((s) => s.name), ['Prsník', 'Prsník (m)']);
  assert.equal(out.regions.disclaimer, 'Len všeobecné informácie.');
  assert.equal(out.regions.regions[0].causes[0].title, 'Bežecké koleno');
  assert.equal(out.regions.regions[0].causes[0].titleEn, 'Runner’s knee');
  assert.equal(out.regions.regions[0].causes[1].title, 'Torn ligament');
  assert.equal(out.exercises.exercises[0].name, 'Stiahnutie stehna');
  assert.equal(out.links[0].note, 'Krv');
  assert.equal(raw.layers[1].data.structures[0].name, 'Quadriceps', 'the raw data is not changed');
});

test('setAt and getAt address the same place', () => {
  const o = setAt({}, ['structures', 'femur', 'issues', 1, 'name'], 'x');
  assert.ok(Array.isArray(o.structures.femur.issues));
  assert.equal(getAt(o, ['structures', 'femur', 'issues', 1, 'name']), 'x');
  assert.equal(getAt(o, ['structures', 'tibia', 'name']), undefined);
});

// every string textUnits() offers for translation must be one forLang() puts on show: translate every unit of the
// real data to a marked copy, merge, and every unit must then read back as its marked copy
test('real data: every translatable string is merged where textUnits() says it is', async () => {
  const { raw, manifest } = await loadAll();
  const mark = (en) => (Array.isArray(en) ? en.map((s) => `§${s}`) : `§${en}`);
  const lang = { id: 'xx', manifest: {}, layers: {}, regions: {}, exercises: {}, links: {} };
  const units = textUnits(manifest, raw).filter((u) => u.file !== 'manifest');
  for (const u of units) {
    const target = u.file === 'regions' || u.file === 'exercises' || u.file === 'links' ? lang[u.file]
      : (lang.layers[u.file] ||= {});
    setAt(target, u.path, mark(u.en));
  }
  const merged = forLang(raw, lang);
  const back = new Map(textUnits(manifest, merged).map((u) => [unitId(u), u.en]));
  // a link note is its own key: translated, it is found under the translation
  const at = (u) => (u.file === 'links' ? unitId({ ...u, path: ['notes', mark(u.en)] }) : unitId(u));
  const wrong = units.filter((u) => JSON.stringify(back.get(at(u))) !== JSON.stringify(mark(u.en))).map(unitId);
  assert.ok(units.length > 4000, `${units.length} units`);
  assert.deepEqual(wrong, []);
  assert.equal(getAt(overlayOf(lang, 'regions'), ['disclaimer']), mark(raw.regions.disclaimer));
});
