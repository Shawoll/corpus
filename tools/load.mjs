// Loads everything the data check reads, from the repository root, as js/validate.js's checkAll() and checkLang() take
// it (Node 22+, no packages). tools/check.mjs runs the check on it; tests/validate.test.mjs breaks a copy on purpose.
import { readFile } from 'node:fs/promises';
import { modelsFrom, skinFrom } from '../js/validate.js';
import { loadLang, sourceFile } from '../js/i18n.js';

const root = new URL('../', import.meta.url);
export const json = async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8'));
const text = (p) => readFile(new URL(p, root), 'utf8');

// every element with a data-id, as map.js indexes it: "id" or "id:side" -> Set(data-sex value, '' when untagged)
export const taggedKeysIn = (svg) => {
  const out = new Map();
  for (const m of svg.matchAll(/<[a-z]+\b[^>]*\bdata-id="([^"]+)"[^>]*>/g)) {
    const side = /\bdata-side="([^"]+)"/.exec(m[0]);
    const sex = /\bdata-sex="([^"]+)"/.exec(m[0]);
    const k = side ? `${m[1]}:${side[1]}` : m[1];
    if (!out.has(k)) out.set(k, new Set());
    out.get(k).add(sex ? sex[1] : '');
  }
  return out;
};
const keysIn = (svg) => new Set(taggedKeysIn(svg).keys());

// { raw, manifest, drawnTagged, regionShapes, variants, models, skin, rig } for checkAll(), and langs: [{ manifest,
// raw, enUi, lang, source }] for checkLang(), one per language after English
export async function loadAll() {
  const manifest = await json('data/manifest.json');
  // the 3D view ("model": true) has no drawings; its .glb files are checked through modelsFrom()
  const views = (manifest.views?.length ? manifest.views : [{ id: 'anterior' }]).filter((v) => !v.model);
  const svgMap = (spec) => (typeof spec === 'string' ? { [views[0].id]: spec } : spec || {});

  const layers = await Promise.all(manifest.layers.map(async (l) => ({ ...l, data: await json(l.data) })));
  const links = (await Promise.all((manifest.links || []).map(json))).flatMap((f) => f.links || []);
  const regions = manifest.regions ? await json(manifest.regions.data) : { regions: [] };
  const exercises = manifest.exercises ? await json(manifest.exercises.data) : null;
  const raw = { layers, links, linkTypes: manifest.linkTypes, regions, ...(exercises ? { exercises } : {}) };
  // the rig the exercises' motions play on (built by tools/model3d/build.py)
  const rig = manifest.model3d?.rig ? await json(manifest.model3d.rig) : null;

  const drawnTagged = new Map();
  const regionShapes = new Map();
  const variants = []; // a layer's drawing in another style (realistic…) next to its default drawing
  for (const v of views) {
    const keys = new Map();
    const merge = (m) => { for (const [k, tags] of m) { if (!keys.has(k)) keys.set(k, new Set()); for (const t of tags) keys.get(k).add(t); } };
    for (const l of manifest.layers) {
      const file = svgMap(l.svg)[v.id];
      if (!file) continue;
      const baseTagged = taggedKeysIn(await text(file));
      const base = new Set(baseTagged.keys());
      merge(baseTagged);
      for (const [style, files] of Object.entries(l.styles || {})) {
        if (!files[v.id]) continue;
        const altTagged = taggedKeysIn(await text(files[v.id]));
        const alt = new Set(altTagged.keys());
        merge(altTagged);
        variants.push({ layer: l.id, view: v.id, style, keys: alt, base });
      }
    }
    drawnTagged.set(v.id, keys);
    const rfile = manifest.regions && svgMap(manifest.regions.svg)[v.id];
    regionShapes.set(v.id, rfile ? keysIn(await text(rfile)) : new Set());
  }

  const read = async (p, as) => (as === 'json' ? json(p) : readFile(new URL(p, root)));
  const models = await modelsFrom(manifest, read);
  const skin = await skinFrom(manifest, read);

  // languages (js/i18n.js): every one after the first (English, the source) against English
  const languages = manifest.languages || [];
  const enUi = languages[0]?.ui ? await json(languages[0].ui) : {};
  const langs = await Promise.all(languages.slice(1).map(async (L) => ({
    manifest, raw, enUi, lang: await loadLang(manifest, L.id, json),
    source: await json(sourceFile(manifest, L.id)).catch(() => null),
  })));
  return { raw, manifest, drawnTagged, regionShapes, variants, models, skin, rig, langs };
}
