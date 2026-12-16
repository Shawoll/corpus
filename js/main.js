// Corpus — boot & wiring. No build step: plain ES modules, JSON data and SVG assets.
import { createStore } from './state.js';
import { Graph, parseKey } from './graph.js';
import { createMap } from './map.js';
import { createZoom } from './zoom.js';
import { createPanel } from './panel.js';
import { createSearch } from './search.js';
import { buildBrowse } from './browse.js';
import { forSex } from './sex.js';
import { KINDS as QUIZ_KINDS, ROUND as QUIZ_ROUND, makeQuestion, candidates as quizCandidates, checkFind } from './quiz.js';
import { createT, applyDom, loadLang, forLang, localizeManifest, pickLang, sourceFile } from './i18n.js';
import * as Router from './router.js';
import * as Offline from './offline.js';

const $ = (s) => document.querySelector(s);
// 16 × 16 stroke icons for the layer buttons (currentColor), by layer id
const LAYER_ICONS = {
  nerves: '<path d="M8 1.8v5.4M8 7.2 4.6 10.4v3.8M8 7.2l3.4 3.2v3.8M8 7.2v6.9" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8" cy="1.9" r="1.1" fill="currentColor"/>',
  lymphatics: '<path d="M8 1.5v13" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="8" cy="5" rx="2.4" ry="1.7" fill="currentColor"/><ellipse cx="8" cy="11" rx="2.4" ry="1.7" fill="currentColor"/>',
  vessels: '<path d="M8 1.8C8 1.8 3.6 7 3.6 10a4.4 4.4 0 0 0 8.8 0C12.4 7 8 1.8 8 1.8z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/>',
  muscles: '<path d="M1.5 8h2.2M12.3 8h2.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M3.7 8C5.4 4.4 10.6 4.4 12.3 8 10.6 11.6 5.4 11.6 3.7 8z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/><path d="m6.4 6.4 3.2 3.2M8.4 5.9l1.5 1.5M6.1 8.6l1.5 1.5" stroke="currentColor" stroke-width="1" stroke-linecap="round"/>',
  ligaments: '<path d="M3.2 2.8h9.6M3.2 13.2h9.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="m5.6 4.6 4.8 6.8M10.4 4.6l-4.8 6.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  skeleton: '<path d="M9 13.2a3.2 3.2 0 1 1 3.4-3.6h7.2a3.2 3.2 0 1 1 3.4 3.6 3.2 3.2 0 1 1-3.4 3.6h-7.2A3.2 3.2 0 1 1 9 13.2z" transform="rotate(-45 8 8) scale(0.5) translate(0 2.8)" stroke="currentColor" stroke-width="2.8" fill="none" stroke-linejoin="round"/>',
  organs: '<path d="M8 1.8v4.6M8 6.4 6.6 7.6M8 6.4l1.4 1.2" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.2 4.6C4.1 4.9 2.4 8 2.4 11.3c0 1.4.7 2.3 1.8 2.3 1.2 0 2.5-.8 2.5-1.9V5.1zM9.8 4.6c2.1.3 3.8 3.4 3.8 6.7 0 1.4-.7 2.3-1.8 2.3-1.2 0-2.5-.8-2.5-1.9V5.1z" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linejoin="round"/>',
  joints: '<circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="8" cy="8" r="2.2" fill="currentColor"/>',
  default: '<rect x="3" y="3" width="10" height="10" rx="2.5" stroke="currentColor" stroke-width="1.5" fill="none"/>',
};
const prefs = {
  get(k, d) { try { const v = localStorage.getItem('corpus:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('corpus:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
// the interface's strings; English until boot has loaded the chosen language (the boot error message uses it too)
let t = createT();
const applyTheme = (th) => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; };
applyTheme(prefs.get('theme', null));
// colour-blind safe palette (css/base.css, data-vision="cb"): token overrides, like the theme
const applyVision = (v) => { if (v) document.documentElement.dataset.vision = v; else delete document.documentElement.dataset.vision; };
applyVision(prefs.get('vision', null));

async function load(url, as = 'json') {
  const r = await fetch(url, { cache: 'no-cache' }); // revalidate data/SVG so edits show up straight away
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return as === 'json' ? r.json() : r.text();
}

async function boot() {
  const manifest = await load('data/manifest.json');
  const views = manifest.views?.length ? manifest.views : [{ id: 'anterior', name: 'Front' }];
  // the 3D view ("model": true) has no SVG drawings: each layer's "model" is a .glb, loaded by js/model3d.js on demand
  const svgViews = views.filter((v) => !v.model);
  const modelView = views.find((v) => v.model)?.id || null;
  const is3d = (v) => v === modelView;
  // a layer's "svg" maps view id -> file; a plain string means the first view only
  const svgMap = (spec) => (typeof spec === 'string' ? { [views[0].id]: spec } : spec || {});
  const loadSvgs = async (spec) => Object.fromEntries(await Promise.all(Object.entries(svgMap(spec)).map(async ([v, url]) => [v, await load(url, 'text')])));
  // drawing styles: the first is the default drawing in a layer's "svg"; a layer's "styles" adds per-style drawings,
  // which are fetched only when first shown (ensureStyle below), so a first visit downloads the default drawings only
  const styles = manifest.styles?.length ? manifest.styles : [{ id: 'schematic', name: 'Schematic' }];
  // languages (js/i18n.js): English is the source (locales/en/ui.json and data/); another language overlays both
  const languages = manifest.languages?.length ? manifest.languages : [{ id: 'en', name: 'English' }];
  const langById = new Map(languages.map((l) => [l.id, l]));
  const urlLang = new URLSearchParams(location.search).get('lang');
  const startLang = pickLang(languages, { param: urlLang, saved: prefs.get('lang', null), browser: navigator.languages || [] });
  if (urlLang && langById.has(urlLang)) prefs.set('lang', urlLang);
  const langLoads = new Map(); // lang id -> Promise of loadLang()'s result
  const getLang = (id) => {
    if (!langLoads.has(id)) langLoads.set(id, loadLang(manifest, id, (u) => load(u)).catch((err) => { langLoads.delete(id); throw err; }));
    return langLoads.get(id);
  };
  const [datas, svgs, linkFiles, regionsData, regionSvgs, modelIndex, enLang, firstLang, exercisesData] = await Promise.all([
    Promise.all(manifest.layers.map((l) => load(l.data))),
    Promise.all(manifest.layers.map((l) => loadSvgs(l.svg))),
    Promise.all((manifest.links || []).map((u) => load(u))),
    manifest.regions ? load(manifest.regions.data) : { regions: [] },
    manifest.regions ? loadSvgs(manifest.regions.svg) : {},
    // which keys the 3D model has (a few KB), so routes can pick a view without loading any model
    modelView && manifest.model3d ? load(manifest.model3d.keys).catch(() => null) : null,
    getLang(languages[0].id).catch(() => null),
    getLang(startLang).catch(() => null),
    manifest.exercises ? load(manifest.exercises.data).catch(() => null) : null,
  ]);
  const enUi = enLang?.ui || {};
  // the language on show: its strings (t), the manifest's names in it (man) and the data in it (raw, below)
  let lang = firstLang ? startLang : languages[0].id;
  let man = localizeManifest(manifest, firstLang?.manifest);
  t = createT(firstLang?.ui, enUi, lang);
  applyDom(document, t);
  // layer id -> Set(key) in its .glb; only layers the manifest gives a "model" count
  const modelKeys = new Map(manifest.layers.filter((l) => l.model && modelIndex?.layers?.[l.id]).map((l) => [l.id, new Set(modelIndex.layers[l.id])]));
  const inModel = (k) => [...modelKeys.values()].some((s) => s.has(k));
  // "Where does it hurt?" in 3D: the skin and the areas it covers
  const skinUrl = modelView && manifest.model3d?.skin && modelIndex?.skin?.length ? manifest.model3d.skin : null;
  const skinRegions = new Set(skinUrl ? modelIndex.skin : []);
  // stand-ins the build drew for structures the source has no mesh for (tools/model3d/generated.py)
  const generatedKeys = new Set(modelIndex?.generated || []);
  // the exercises' rig (assets/3d/rig.json): they play only where the 3D skeleton and the rig exist
  const canPlay = !!(modelView && manifest.model3d?.rig && modelKeys.has('skeleton'));
  const layers = manifest.layers.map((l, i) => ({ ...l, data: datas[i], svgs: svgs[i] }));
  // biological sex: one graph per setting, built on first use from the data filtered by js/sex.js (the first is neutral)
  const sexes = manifest.sexes?.length ? manifest.sexes : [{ id: 'none', name: 'Not set' }];
  const sexById = new Map(sexes.map((x) => [x.id, x]));
  const rawEn = { layers, links: linkFiles.flatMap((f) => f.links || []), linkTypes: manifest.linkTypes, regions: regionsData, ...(exercisesData ? { exercises: exercisesData } : {}) };
  // the data in the language on show; the graphs are built from it (forLang first: overlays merge by index)
  let raw = forLang(rawEn, firstLang);
  const graphs = new Map(); // sex -> Graph, for the language on show
  const graphFor = (sx) => { if (!graphs.has(sx)) graphs.set(sx, new Graph({ ...forSex(raw, sx), t })); return graphs.get(sx); };
  // names from the manifest in the language on show (views, styles, sexes, layers)
  const nameIn = (list, id) => man[list]?.find((x) => x.id === id)?.name || id;
  const savedSex = prefs.get('sex', sexes[0].id);
  const initialSex = sexById.has(savedSex) ? savedSex : sexes[0].id;
  let graph = graphFor(initialSex);

  const svg = $('#map');
  const wrap = $('.map-wrap');
  const tooltip = $('#tooltip');
  const panelEl = $('#panel');
  const panelBody = $('#panel-body');
  const hint = $('#map-hint');
  // the quiz's topics for the panel (quizTopics, further down)
  const quizApi = { topics: (st) => quizTopics(st), round: QUIZ_ROUND };
  // the exercises play on the 3D skeleton: the panel shows the player there, and "Play in 3D" in the drawings
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const playerApi = { can3d: () => canPlay, reduced: reducedMotion };
  let panel = createPanel(graph, t, manifest.reading, quizApi, playerApi);
  let search = null, browse = null; // created further down; useSex() rebuilds them

  const viewById = new Map(views.map((v) => [v.id, v]));
  const savedView = prefs.get('view', views[0].id);
  const styleById = new Map(styles.map((s) => [s.id, s]));
  const savedStyle = prefs.get('style', styles[0].id);
  const store = createStore({
    route: { view: 'home' },
    view: viewById.has(savedView) ? savedView : views[0].id, // front / back (not part of the route)
    style: styleById.has(savedStyle) ? savedStyle : styles[0].id, // schematic / realistic drawings (not part of the route)
    sex: initialSex, // biological sex: none / female / male (not part of the route)
    lang, // the language on show (not part of the route)
    visible: new Set(manifest.layers.filter((l) => l.visible).map((l) => l.id)),
    active: [...manifest.layers].reverse().find((l) => l.visible)?.id,
    hidden: new Set(), // structure ids taken off the map one by one (the organ checklist; not saved, like the layers)
    joints: prefs.get('joints', true),
    jointStyle: prefs.get('jointStyle', 'anatomy') === 'dots' ? 'dots' : 'anatomy', // realistic drawings: joints as anatomy or as dots
    mirror: prefs.get('mirror', false),
    probe: null,
    fromRegion: null,
    drawings: 0, // bumped when a style's drawings are mounted (ensureStyle)
    quiz: null, // the quiz (#/quiz): { phase: setup | ask | done, topic, kinds, n, score, q, answered, used, log } (js/quiz.js)
  });

  const map = createMap({ svg, graph, onPick, onHover });
  map.mount(layers, regionSvgs, svgViews, styles);
  // the screen px of a map element (the SVG, or the 3D canvas) covered by overlays, which framing a selection keeps it
  // clear of: the layer chips down the left edge, and on phones the bottom sheet (at the height it is moving to, from
  // its state and the CSS's --peek / --sheet-half, since the slide may still be running)
  function mapInsets(el) {
    const r = el.getBoundingClientRect();
    const out = { left: 0, bottom: 0 };
    const chips = $('#layerbar').getBoundingClientRect();
    if (chips.width && chips.right < r.left + r.width * 0.45) out.left = chips.right - r.left + 8;
    const ps = getComputedStyle(panelEl);
    if (ps.position === 'fixed') {
      const h = panelEl.offsetHeight; // px of the sheet in view:
      const shown = sheet === 'full' ? h : sheet === 'half' ? h * (1 - (parseFloat(ps.getPropertyValue('--sheet-half')) || 0.46))
        : parseFloat(ps.getPropertyValue('--peek')) || 0;
      out.bottom = Math.max(0, r.bottom - (innerHeight - shown)) + 8;
    }
    return out;
  }
  const zoom = createZoom(svg, { onChange: () => {}, insets: () => mapInsets(svg) });

  // ------------------------------------------------------------------ the 3D view (js/model3d.js, loaded on first use)
  const canvas = $('#model3d');
  const modelStatus = $('#model-status');
  let model = null, modelLoad = null, modelFront = true;
  // structure id -> { layer, kind } for every structure, whatever the biological sex (the model's colours)
  const infoById = new Map(layers.flatMap((l) => l.data.structures.map((s) => [s.id, { layer: l.id, kind: s.kind }])));
  const setStatus = (text) => { modelStatus.textContent = text || ''; modelStatus.hidden = !text; };
  function ensureModel() {
    if (!modelLoad) {
      setStatus(t('model.loading'));
      modelLoad = import('./model3d.js').then(({ createModel3d }) => {
        model = createModel3d({
          canvas, bounds: modelIndex.bounds, info: (id) => infoById.get(id), onPick, onHover,
          onTurn: (front) => { modelFront = front; renderControls(store.get()); if (!settingsEl.hidden) renderSettings(store.get()); },
          onMotion: (m) => syncPlayer(m),
        });
        return model;
      }).catch((err) => { modelLoad = null; setStatus(t('model.failed')); throw err; });
    }
    return modelLoad;
  }
  // layer id -> the promise of its .glb loading (see ensureModelLayers)
  const modelLayerLoads = new Map();
  let loadFailed = false;
  // the line at the top of the 3D view: what the model can't show for this page, else how far loading has got
  function modelNote(st, h) {
    const n = st.route.view === 'node' ? graph.node(st.route.id) : null;
    const keys = [...h.sel];
    if (n && keys.length && !keys.some(inModel)) return t('model.notIn', { name: n.name });
    if (n && keys.length && keys.every((k) => !inModel(k) || generatedKeys.has(k))) return t('model.standIn', { name: n.name });
    if (loadFailed) return t('model.partFailed');
    const want = manifest.layers.filter((l) => l.model && modelKeys.has(l.id) && st.visible.has(l.id));
    const done = want.filter((l) => model?.hasLayer(l.id)).length;
    const skinWait = Router.isHurt(st.route) && skinUrl && !model?.hasSkin();
    if (!model || skinWait) return t('model.loading');
    if (done < want.length) return t(Router.isHurt(st.route) ? 'model.loadingUnder' : 'model.loadingLayers', { done, total: want.length });
    return '';
  }
  // Start loading what the 3D view needs and isn't loading yet: the .glb of every visible layer and, in "Where does it
  // hurt?", the skin. Each load starts once and redraws once when it lands; the promise settles when all have.
  let skinLoading = null;
  function ensureModelLayers(st) {
    return ensureModel().then((m) => {
      const jobs = [];
      // the skin first (it is what you tap); the layers behind it fill "Under this spot"
      if (Router.isHurt(st.route) && skinUrl && !m.hasSkin() && !skinLoading) {
        skinLoading = m.loadSkin(skinUrl).then(() => renderMap(store.get()),
          (err) => { skinLoading = null; loadFailed = true; renderMap(store.get()); console.warn('[Corpus] 3D skin failed to load', err); });
      }
      if (skinLoading && !m.hasSkin()) jobs.push(skinLoading);
      for (const l of manifest.layers) {
        if (!l.model || !modelKeys.has(l.id) || !st.visible.has(l.id) || m.hasLayer(l.id)) continue;
        if (!modelLayerLoads.has(l.id)) {
          modelLayerLoads.set(l.id, m.load(l.id, l.model).then(() => renderMap(store.get()),
            (err) => { modelLayerLoads.delete(l.id); loadFailed = true; renderMap(store.get()); console.warn('[Corpus] 3D model failed to load', err); }));
        }
        jobs.push(modelLayerLoads.get(l.id));
      }
      if (!jobs.length) renderMap(store.get());
      return Promise.all(jobs);
    });
  }

  // ------------------------------------------------------------------ views (front / back / 3D)
  const layersIn = (v) => (is3d(v) ? manifest.layers.filter((l) => modelKeys.has(l.id)) : manifest.layers.filter((l) => svgMap(l.svg)[v])).map((l) => l.id);
  // the back view is drawn in the front's frame and shown flipped; Mirror only applies to views that aren't flipped
  const flipOf = (st) => (is3d(st.view) ? false : viewById.get(st.view)?.flip ? true : st.mirror);
  // the layer in focus, falling back to the top-most visible layer this view has a drawing for
  const activeIn = (st) => {
    const here = layersIn(st.view);
    if (here.includes(st.active) && st.visible.has(st.active)) return st.active;
    return [...here].reverse().find((id) => st.visible.has(id)) || null;
  };
  // patch that switches to view v, keeping at least one layer that is drawn there visible
  // the 2D view to return to from 3D (the Display row and the M key)
  let lastFlat = svgViews.some((x) => x.id === prefs.get('view', '')) ? prefs.get('view', '') : svgViews[0].id;
  function viewPatch(st, v) {
    if (!viewById.has(v) || v === st.view) return {};
    prefs.set('view', v);
    if (!is3d(v)) lastFlat = v;
    const patch = { view: v };
    const here = layersIn(v);
    const visible = st.visible;
    if (here.length && !here.some((id) => visible.has(id))) patch.visible = new Set([...visible, here[0]]);
    return patch;
  }
  // keys a route points at, and the views where they are drawn: switch only when the current view doesn't show them
  // (the 3D model counts as a view for structures it has a mesh for; "Where does it hurt?" is 2D only for now)
  function viewFor(route, current) {
    let found = [];
    const withModel = (keys) => {
      const vs = map.viewsOf(keys);
      return modelView && keys.some(inModel) ? views.map((v) => v.id).filter((v) => vs.includes(v) || v === modelView) : vs;
    };
    if (route.view === 'node') {
      const n = graph.node(route.id);
      if (n) found = withModel(graph.keysFor(n.id, n.paired ? route.side : null));
    } else if (route.view === 'group') found = withModel(graph.groupKeys(route.id));
    else if (route.view === 'region') {
      const r = graph.regions.get(route.id);
      if (r) {
        const rks = graph.regionKeys(r.id, r.paired ? route.side : null);
        const vs = map.viewsOf(rks, { regions: true });
        found = rks.some((k) => skinRegions.has(k)) ? views.map((v) => v.id).filter((v) => vs.includes(v) || v === modelView) : vs;
      }
    }
    if (Router.isHurt(route) && is3d(current) && !skinUrl) return svgViews[0].id;
    return !found.length || found.includes(current) ? current : found[0];
  }
  const setView = (v) => store.set(viewPatch(store.get(), v));
  // the drawing (front or back) that shows most of what an exercise works: the bridge's glutes are on the back
  function exerciseFlat(id, current) {
    const keys = graph.exerciseTargets(id);
    const count = (v) => keys.filter((k) => map.viewsOf([k]).includes(v)).length;
    const best = svgViews.map((v) => v.id).reduce((a, b) => (count(b) > count(a) ? b : a));
    return current && !is3d(current) && count(current) === count(best) ? current : best;
  }
  // a style other than the default only exists where some layer has a drawing for it in this view
  const styleIn = (s, v) => s === styles[0].id || manifest.layers.some((l) => l.styles?.[s]?.[v]);
  // whether the drawings shown in this view and style draw any joint as anatomy (`.ja`, the realistic skeleton)
  const anatomyIn = (st) => !!svg.querySelector(`.view[data-view="${st.view}"] .layer[data-style="${styleIn(st.style, st.view) ? st.style : styles[0].id}"] .ja`);
  const setStyle = (s) => { if (!styleById.has(s)) return; prefs.set('style', s); store.set({ style: s }); };
  // fetch and mount a style's drawings for one view, once; until then the map shows the default drawings there
  const styleLoads = new Map(); // 'style|view' -> Promise
  function ensureStyle(s, v) {
    const id = `${s}|${v}`;
    if (map.hasStyle(s, v) || !styleIn(s, v)) return Promise.resolve();
    if (!styleLoads.has(id)) {
      const files = manifest.layers.filter((l) => l.styles?.[s]?.[v]).map((l) => [l.id, l.styles[s][v]]);
      styleLoads.set(id, Promise.all(files.map(async ([layer, url]) => [layer, await load(url, 'text')]))
        .then((texts) => {
          map.addStyle(s, v, Object.fromEntries(texts));
          store.set({ drawings: store.get().drawings + 1 }); // re-render the map and the cog with the new drawings
        })
        .catch((err) => { styleLoads.delete(id); console.warn(`[Corpus] ${s} drawings (${v}) failed to load`, err); }));
    }
    return styleLoads.get(id);
  }
  // the current view's drawings in the current style first, then that style's other views in the background
  function ensureShown(st) {
    if (st.style === styles[0].id) return Promise.resolve();
    return ensureStyle(st.style, st.view).then(() => Promise.all(views.map((v) => ensureStyle(st.style, v.id))));
  }

  // ------------------------------------------------------------------ biological sex
  // does the route's structure, group or region exist in this graph? (home and hurt always do)
  const routeIn = (g, route) => (route.view === 'node' ? !!g.node(route.id) : route.view === 'group' ? !!g.group(route.id)
    : route.view === 'region' ? g.regions.has(route.id) : route.view === 'exercise' ? g.exercises.has(route.id) : true);
  // a shared link to a sex-specific page (#/s/prostate) switches to the sex that has it
  const sexFor = (route, current) => (routeIn(graphFor(current), route) ? current
    : sexes.map((x) => x.id).find((x) => routeIn(graphFor(x), route)) || current);
  // swap the graph and everything built from it; the caller puts { sex } in its store patch
  function useSex(sx) {
    graph = graphFor(sx);
    panel = createPanel(graph, t, manifest.reading, quizApi, playerApi);
    search?.setGraph(graph, t);
    if (browse) buildBrowse(browse, graph, t);
    prefs.set('sex', sx);
  }
  function setSex(sx) {
    if (!sexById.has(sx) || sx === store.get().sex) return;
    useSex(sx);
    const st = store.get();
    // an "Under this spot" list was probed with the other sex's shapes: drop it until the next tap
    if (routeIn(graph, st.route)) { store.set({ sex: sx, probe: null }); return; }
    // the page on show doesn't exist for this sex: go home (in the same render, so it never shows "not found")
    store.set({ sex: sx, route: Router.isHurt(st.route) ? { view: 'hurt' } : { view: 'home' }, probe: null, fromRegion: null });
    navigate(Router.isHurt(st.route) ? 'hurt' : '');
  }
  // ------------------------------------------------------------------ language
  // load the language once, then rebuild everything built from text: the graphs (names, search), the panel, Browse,
  // the layer chips, the cog and the static page text; the route, view and selection stay as they are
  async function setLang(id) {
    if (!langById.has(id) || id === store.get().lang) return;
    let data;
    try { data = await getLang(id); } catch (err) { console.warn(`[Corpus] language ${id} failed to load`, err); return; }
    lang = id;
    t = createT(data.ui, enUi, id);
    man = localizeManifest(manifest, data.manifest);
    raw = forLang(rawEn, data);
    graphs.clear();
    prefs.set('lang', id);
    useSex(store.get().sex);
    applyDom(document, t);
    buildLayerList();
    renderLayerbar();
    buildSettings();
    setPlaceholder();
    store.set({ lang: id });
  }
  const cycleSex = () => { const i = sexes.findIndex((x) => x.id === store.get().sex); setSex(sexes[(i + 1) % sexes.length].id); };

  // ------------------------------------------------------------------ navigation
  // zoomNext: the next route should be brought into view (search, panel links: not a tap on the map, which is in view
  // already). inApp tells those routes from the ones that come from outside (a typed or pasted address, back and
  // forward, the first load), which are always brought into view.
  let zoomNext = false, inApp = false;
  const navigate = (path, { zoom: z = false } = {}) => { zoomNext = z; inApp = true; Router.go(path); };
  const regionKey = (r) => (r.side ? `${r.id}:${r.side}` : r.id);
  // the header's mode switch: which of its entries a route belongs to
  const modeOf = (r) => (Router.isHurt(r) ? 'hurt' : r.view === 'quiz' ? 'quiz' : Router.isExercise(r) ? 'exercises' : 'explore');

  function onRoute() {
    tooltip.hidden = true; // a hover label from the last page would point at the wrong thing
    const prev = store.get();
    const route = Router.parse();
    // an area that was split or renamed ("formerly" in regions.json): its old address opens the area that took over
    if (route.view === 'region' && !graph.regions.has(route.id)) {
      const now = [...graph.regions.values()].find((r) => r.formerly?.includes(route.id));
      if (now) { location.replace(Router.href(`r/${encodeURIComponent(now.id)}${route.side ? '/' + route.side : ''}`)); return; }
    }
    const sx = sexFor(route, prev.sex);
    if (sx !== prev.sex) useSex(sx);
    const patch = { route, ...(sx !== prev.sex ? { sex: sx } : {}), ...viewPatch(prev, viewFor(route, prev.view)) };
    if (route.view === 'node') {
      const n = graph.node(route.id);
      if (n && !n.listOnly && !Router.isHurt(route)) {
        const vis = new Set(patch.visible || prev.visible);
        vis.add(n.layer);
        patch.visible = vis;
        patch.active = n.layer;
      }
      patch.fromRegion = prev.route.view === 'region' ? prev.route : prev.route.view === 'node' ? prev.fromRegion : null;
    } else patch.fromRegion = null;
    // a structure or group opened while taken off the map comes back on (its tick in the checklist too)
    const opened = route.view === 'node' ? [route.id] : route.view === 'group' ? graph.groupIds(route.id) : [];
    if (opened.some((id) => prev.hidden.has(id))) patch.hidden = new Set([...prev.hidden].filter((id) => !opened.includes(id)));
    if (Router.isHurt(route) && !Router.isHurt(prev.route)) patch.visible = new Set(layers.map((l) => l.id));
    // the quiz: its setup the first time, else the round where it was left (with the question's layers back on)
    if (route.view === 'quiz') {
      if (!prev.quiz) patch.quiz = quizSetup();
      else if (prev.quiz.phase === 'ask') Object.assign(patch, quizLayers({ ...prev, ...patch }, prev.quiz.q, !!prev.quiz.answered));
    }
    // an exercise: the skeleton and the muscles on (the muscles in focus); entering from outside the exercises opens the
    // 3D view, where it plays (in the drawings it only shows what it works)
    if (route.view === 'exercise' && graph.exercises.has(route.id)) {
      if (canPlay && prev.route.view !== 'exercise' && !is3d((patch.view || prev.view))) Object.assign(patch, viewPatch({ ...prev, ...patch }, modelView));
      else if (!is3d(patch.view || prev.view)) Object.assign(patch, viewPatch({ ...prev, ...patch }, exerciseFlat(route.id, patch.view || prev.view)));
      const here = layersIn(patch.view || prev.view);
      patch.visible = new Set(EXERCISE_LAYERS.filter((id) => here.includes(id)));
      if (!patch.visible.size) patch.visible = new Set(prev.visible);
      if (here.includes('muscles')) patch.active = 'muscles';
      if (prev.hidden.size) patch.hidden = new Set();
    }
    if (route.view !== 'region' || (prev.probe && prev.probe.rkey !== regionKey(route))) patch.probe = null;
    store.set(patch);

    if (route.view === 'home' || route.view === 'hurt') setSheet('peek');
    else if (route.view === 'quiz' && store.get().quiz?.phase === 'ask') { quizFrame(store.get().quiz); zoomNext = inApp = false; return; }
    else if (sheet === 'peek') setSheet('half');
    if (zoomNext || !inApp) requestAnimationFrame(() => revealSelection());
    zoomNext = inApp = false;
  }

  // whether a body area exists for the current biological sex (one function per graph, so the model sees a change)
  const regionOks = new WeakMap();
  const regionOkFor = (g) => {
    if (!regionOks.has(g)) regionOks.set(g, (rk) => g.regions.has(parseKey(rk).id));
    return regionOks.get(g);
  };
  function highlights(st) {
    const sel = new Set(), rel = new Set(), rsel = new Set();
    const r = st.route;
    if (r.view === 'node') {
      const n = graph.node(r.id);
      if (n) {
        for (const k of graph.keysFor(n.id, n.paired ? r.side : null)) {
          sel.add(k);
          for (const e of graph.edges(k)) rel.add(e.to);
          for (const jk of graph.jointsOf(k)) rel.add(jk);
          if (n.type === 'joint') for (const m of graph.membersOfJoint(k)) rel.add(m);
        }
      }
    } else if (r.view === 'group') {
      graph.groupKeys(r.id).forEach((k) => sel.add(k));
    } else if (r.view === 'region') {
      const reg = graph.regions.get(r.id);
      if (reg) {
        graph.regionKeys(reg.id, reg.paired ? r.side : null).forEach((k) => rsel.add(k));
        graph.regionStructures(reg, reg.paired ? r.side : null).forEach((k) => rel.add(k));
      }
    } else if (r.view === 'exercise' && graph.exercises.has(r.id)) {
      // what it works, and the joints it moves
      graph.exerciseTargets(r.id).forEach((k) => sel.add(k));
      graph.exerciseJoints(r.id).forEach((k) => rel.add(k));
    } else if (r.view === 'quiz' && st.quiz?.phase === 'ask') {
      // the structure a question shows (name it, its connections), or, once answered, where the one to find is
      const { q, answered: a } = st.quiz;
      const all = (id, set) => graph.keysFor(id, null).forEach((k) => set.add(k));
      if (q.kind === 'name') sel.add(q.key);
      else if (q.kind === 'link') { all(q.id, sel); if (a) all(q.answer, rel); }
      else if (a) { all(q.id, sel); if (!a.right && a.picked) all(a.picked, rel); }
    }
    for (const k of sel) rel.delete(k);
    // the keys of the structures taken off the map, except what is selected (that always shows)
    const hidden = new Set();
    for (const id of st.hidden) for (const k of graph.keysFor(id, null)) if (!sel.has(k)) hidden.add(k);
    return { sel, rel, rsel, hidden };
  }

  function revealSelection() {
    const st = store.get();
    const h = highlights(st);
    if (is3d(st.view)) {
      if (st.route.view === 'region') { ensureModelLayers(st).then(() => model?.frameRegions([...h.rsel])); return; }
      if (st.route.view === 'exercise') return; // the player frames the whole movement
      if (!h.sel.size) return;
      // the model may still be loading the layer: frame once it's there
      ensureModelLayers(st).then(() => model?.frame([...h.sel], { parts: h.sel.size === 2 ? [...h.sel] : null, insets: mapInsets(canvas) }));
      return;
    }
    if (st.route.view === 'region') { zoom.reveal(map.bbox([...h.rsel], { regions: true })); return; }
    const parts = h.sel.size > 1 && h.sel.size <= 2 ? [...h.sel].map((k) => map.bbox([k])).filter(Boolean) : null;
    zoom.reveal(map.bbox([...h.sel]), { parts });
  }

  // ------------------------------------------------------------------ map events
  function onPick({ key, rkey, clientX, clientY, flat = null, world = null }) {
    hideHint();
    endShowcase();
    const st = store.get();
    // in the quiz a tap answers a "find it" question, and does nothing else (the page stays on the question)
    if (st.route.view === 'quiz') {
      const qz = st.quiz;
      if (qz?.phase === 'ask' && qz.q.kind === 'find' && !qz.answered && key) {
        const under = is3d(st.view) ? model.probe(clientX, clientY) : map.probe(clientX, clientY);
        quizAnswer(checkFind(graph, qz.q, key, under));
      }
      return;
    }
    if (Router.isHurt(st.route)) {
      if (!rkey) return;
      // in 3D the spot is on the skin: everything along that line of sight, and the matching point of the 2D frame
      const three = is3d(st.view);
      const keys = three ? model.probe(clientX, clientY) : map.probe(clientX, clientY);
      store.set({ probe: { rkey, keys, point: three ? flat : map.toSvgPoint(clientX, clientY), world: three ? world : null } });
      const { id, side } = parseKey(rkey);
      navigate(`r/${encodeURIComponent(id)}${side ? '/' + side : ''}`);
      return;
    }
    if (key) {
      const { id, side } = parseKey(key);
      navigate(`s/${encodeURIComponent(id)}${side ? '/' + side : ''}`);
    } else if (st.route.view !== 'home') navigate('');
  }

  function onHover(hit, x, y) {
    if (!hit) { tooltip.hidden = true; return; }
    // a question on show: the label would give the answer away
    const qz = store.get().quiz;
    if (store.get().route.view === 'quiz' && qz?.phase === 'ask' && !qz.answered) { tooltip.hidden = true; return; }
    const hurt = Router.isHurt(store.get().route);
    let label = '', sub = '';
    if (hurt && hit.rkey) {
      const { id, side } = parseKey(hit.rkey);
      label = graph.regions.get(id)?.name || id;
      sub = side ? t(`tooltip.side.${side}`) : '';
    } else if (!hurt && hit.key) {
      const { id, side } = parseKey(hit.key);
      const n = graph.node(id);
      label = n?.name || id;
      sub = [side ? t(`side.${side}`) : '', n?.type === 'joint' ? t('tooltip.joint') : ''].filter(Boolean).join(' · ');
    } else { tooltip.hidden = true; return; }
    const r = wrap.getBoundingClientRect();
    tooltip.innerHTML = `${escapeHtml(label)}${sub ? `<span class="tt-sub">${escapeHtml(sub)}</span>` : ''}`;
    tooltip.style.left = `${x - r.left}px`;
    tooltip.style.top = `${y - r.top}px`;
    tooltip.hidden = false;
  }
  function hideHint() { hint?.classList.add('gone'); }

  // ------------------------------------------------------------------ rendering
  function renderControls(st) {
    const mode = modeOf(st.route);
    for (const b of document.querySelectorAll('.modes button')) {
      const on = b.dataset.mode === mode;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    // phones: the switch is a menu behind one button that names the mode on show
    const cur = document.querySelector(`.modes button[data-mode="${mode}"]`);
    $('#mode-current').textContent = (cur?.querySelector('.short') || cur)?.textContent || '';
    const here = layersIn(st.view);
    const active = activeIn(st);
    const vname = nameIn('views', st.view);
    for (const b of document.querySelectorAll('.layer-chip[data-layer]')) {
      const id = b.dataset.layer;
      const name = nameIn('layers', id);
      const drawnHere = here.includes(id);
      const state = !drawnHere ? 'na' : !st.visible.has(id) ? 'off' : active === id ? 'active' : 'context';
      b.dataset.state = state;
      b.disabled = !drawnHere;
      b.setAttribute('aria-pressed', String(state === 'active' || state === 'context'));
      b.title = state === 'na' ? (is3d(st.view) ? t('layers.not3d', { name }) : t('layers.notDrawn', { name, view: vname.toLowerCase() }))
        : t(state === 'off' ? 'layers.show' : state === 'context' ? 'layers.focus' : 'layers.hide', { name });
    }
    // the checklist's button beside the Organs chip: how many organs are off the map
    const pt = $('#picker-toggle');
    if (pt) {
      const n = st.hidden.size;
      pt.disabled = !here.includes(PICK_LAYER);
      pt.dataset.some = String(n > 0);
      pt.setAttribute('aria-expanded', String(pickerOpen));
      const badge = pt.querySelector('.badge');
      badge.hidden = !n;
      badge.textContent = String(n);
      pt.title = n ? `${t('layers.chooseOrgans')} · ${t('layers.hiddenCount', { n })}` : t('layers.chooseOrgans');
      pt.setAttribute('aria-label', pt.title);
      if (pt.disabled && pickerOpen) setPicker(false);
    }
    svg.setAttribute('aria-label', t('map.aria', { view: vname }));
    canvas.setAttribute('aria-label', t('map.aria3d'));
    const jb = $('.layer-chip[data-toggle="joints"]');
    jb.dataset.state = st.joints ? 'active' : 'off';
    jb.setAttribute('aria-pressed', String(st.joints));
    // in 3D the sides follow the camera: seen from behind, the body's right is on the viewer's right
    const flip = is3d(st.view) ? !modelFront : flipOf(st);
    const lab = (s) => `<b>${escapeHtml(t(`map.sideShort.${s}`))}</b><small>${escapeHtml(t(`map.sideLong.${s}`))}</small>`;
    $('#side-left').innerHTML = lab(flip ? 'left' : 'right');
    $('#side-right').innerHTML = lab(flip ? 'right' : 'left');
    $('#hurt-banner').hidden = st.route.view !== 'hurt';
    if (hint) hint.textContent = t(is3d(st.view) ? 'map.hint3d' : 'map.hint');
    const title = panel.title(st);
    document.title = title ? t('app.pageTitle', { title }) : t('app.title');
  }
  let lastFlip = null;
  function renderMap(st) {
    const three = is3d(st.view);
    svg.toggleAttribute('hidden', three); // SVG elements have no .hidden property
    canvas.hidden = !three;
    $('.model-credit').hidden = !three;
    if (three) {
      if (!model) { setStatus(t('model.loading')); ensureModelLayers(st); return; }
      const hurt = Router.isHurt(st.route);
      // something visible that isn't loaded and isn't on its way yet
      if (manifest.layers.some((l) => modelKeys.has(l.id) && st.visible.has(l.id) && !model.hasLayer(l.id) && !modelLayerLoads.has(l.id))
        || (hurt && skinUrl && !model.hasSkin() && !skinLoading)) ensureModelLayers(st);
      model.resize();
      const h = highlights(st);
      model.render({
        ...h, visible: st.visible, active: activeIn(st), sex: st.sex, joints: st.joints && st.route.view !== 'quiz', hurt, regionOk: regionOkFor(graph),
        probe: st.route.view === 'region' && st.probe?.world ? st.probe.world : null,
      });
      setStatus(modelNote(st, h));
      return;
    }
    setStatus('');
    const flip = flipOf(st);
    if (lastFlip !== null && flip !== lastFlip) zoom.mirrorX(); // keep the same body part in frame
    lastFlip = flip;
    map.render({
      ...highlights(st),
      view: st.view,
      style: st.style,
      visible: st.visible,
      active: activeIn(st),
      hurt: Router.isHurt(st.route),
      joints: st.joints && st.route.view !== 'quiz', // the quiz asks about structures, not joint markers
      jointStyle: st.jointStyle,
      flip,
      sex: st.sex,
      probePoint: st.route.view === 'region' && st.probe ? st.probe.point : null,
    });
  }
  let quizTop = false; // the next panel render starts at its top (a new quiz question)
  function renderPanel(st, top) {
    // the side switch re-renders the panel when it is used: keep the keyboard focus on it
    const inSwitch = !!document.activeElement?.closest?.('.side-switch') && panelBody.contains(document.activeElement);
    // the quiz: a topic or kind button keeps the focus; any other quiz button hands it to the next step (data-quiz-focus)
    const inPanel = panelBody.contains(document.activeElement);
    const quizOwn = inPanel ? document.activeElement.closest('[data-quiz-topic],[data-quiz-kind]') : null;
    const quizKeep = quizOwn && (quizOwn.dataset.quizTopic ? `[data-quiz-topic="${CSS.escape(quizOwn.dataset.quizTopic)}"]` : `[data-quiz-kind="${quizOwn.dataset.quizKind}"]`);
    // the control that had the focus, to find again after a redraw of the same page (a layer turned on, another sex)
    const again = inPanel && !top ? focusKey(document.activeElement) : null;
    // the focus is nowhere (a tap on the map, a search result, Escape) or would vanish with the old page
    const lost = !document.activeElement || document.activeElement === document.body;
    panelBody.innerHTML = panel.render(st);
    if (st.route.view === 'exercise') syncPlayer(); // the player's controls as the model has them
    if (top || quizTop) { panelBody.scrollTop = 0; panelEl.scrollTop = 0; quizTop = false; }
    const heading = panelBody.querySelector('h2');
    if (heading) heading.tabIndex = -1;
    let moved = true;
    if (inSwitch) panelBody.querySelector('.side-switch [role="radio"][aria-checked="true"]')?.focus({ preventScroll: true });
    else if (st.route.view === 'quiz' && inPanel) panelBody.querySelector(quizKeep || '[data-quiz-focus]')?.focus({ preventScroll: true });
    else if (inPanel) ((again && panelBody.querySelector(again)) || heading)?.focus({ preventScroll: true });
    // a page opened from inside the app: keyboard and screen reader go on from its heading (not on the first load,
    // or back / forward, which leave the focus where the browser puts it)
    else if (top && lost && inApp) heading?.focus({ preventScroll: true });
    else moved = false;
    // a new page the focus didn't follow (the mode switch, Browse, back / forward): say which page it is
    if (top && !moved) announce(panel.title(st) || t('app.title'));
    // the quiz: the focus goes to the options or the next button, so say the question, the verdict and the score
    const qz = st.route.view === 'quiz' ? st.quiz : null;
    const sig = qz && qz.phase !== 'setup' ? `${qz.phase}|${qz.n}|${!!qz.answered}|${qz.q?.id}` : '';
    if (sig && sig !== quizSaid) {
      const text = (sel) => panelBody.querySelector(sel)?.innerText.trim() || '';
      announce(qz.phase === 'done' ? text('h2')
        : qz.answered ? [...panelBody.querySelectorAll('.quiz-fb > p:not(.section-note)')].map((p) => p.innerText.trim()).join(' ')
        : [text('.eyebrow'), text('h2'), text('.quiz-q')].filter(Boolean).join('. '));
    }
    quizSaid = sig;
  }
  let quizSaid = '';
  // a selector for a panel control, to find it again after the panel is drawn again
  function focusKey(el) {
    // "Play in 3D" is replaced by the player: the focus moves to its play button
    if (el.hasAttribute?.('data-x-3d')) return '[data-x-3d], [data-x-play]';
    for (const a of ['data-nav', 'data-layer-on', 'data-expand', 'data-back', 'data-quiz-topic', 'data-quiz-kind', 'data-quiz-answer', 'data-x-play', 'data-x-step', 'data-x-seek', 'data-x-slow', 'href']) {
      if (el.hasAttribute?.(a)) return `[${a}="${CSS.escape(el.getAttribute(a))}"]`;
    }
    return null;
  }
  // the polite status line (#announce): cleared first, so the same words are read again
  const announcer = $('#announce');
  function announce(text) {
    announcer.textContent = '';
    setTimeout(() => { announcer.textContent = text; }, 60);
  }
  store.subscribe((st, prev) => {
    if (st.style !== prev.style || st.view !== prev.view) ensureShown(st);
    if (st.route !== prev.route || st.probe !== prev.probe || st.mirror !== prev.mirror || st.fromRegion !== prev.fromRegion || st.visible !== prev.visible || st.view !== prev.view || st.sex !== prev.sex || st.lang !== prev.lang || st.quiz !== prev.quiz) renderPanel(st, st.route !== prev.route);
    renderMap(st);
    renderControls(st);
  });

  // ------------------------------------------------------------------ controls
  // The layer buttons: a column of chips, each an icon (whose disc shows the state) and a name. The toggle above them
  // collapses the column to icons (saved as corpus:layersCollapsed); on phones the column is always closed and the
  // toggle opens it as a menu.
  const layerbar = $('#layerbar');
  const layerList = $('#layer-list');
  const layerToggle = $('#layer-toggle');
  const chipIcon = (id) => `<span class="sw" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16">${LAYER_ICONS[id] || LAYER_ICONS.default}</svg></span>`;
  // the Organs chip has a button beside it that opens the checklist of organs (renderPicker)
  const PICK_LAYER = 'organs';
  const PICK_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4h7.5M6 8h7.5M6 12h7.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="m1.8 4 1 1 1.6-2M1.8 8l1 1 1.6-2M2.2 12h1.8" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const buildLayerList = () => {
    layerList.innerHTML = [...man.layers].reverse()
      .map((l) => {
        const chip = `<button class="layer-chip" data-layer="${l.id}">${chipIcon(l.id)}<span class="name">${escapeHtml(l.name)}</span></button>`;
        return l.id !== PICK_LAYER ? chip : `<div class="layer-row">${chip}<button type="button" class="layer-more" id="picker-toggle" aria-controls="organ-picker" aria-expanded="false">${PICK_ICON}<span class="badge" hidden></span></button></div>`;
      })
      .join('') +`<button class="layer-chip" data-toggle="joints" title="${escapeHtml(t('layers.jointsTitle'))}">${chipIcon('joints')}<span class="name">${escapeHtml(t('layers.joints'))}</span></button>`;
  };
  buildLayerList();
  const narrow = matchMedia('(max-width: 760px)'); // the phone layout (css/app.css)
  let layersOpen = false; // the phone menu
  function renderLayerbar() {
    const collapsed = !!prefs.get('layersCollapsed', false);
    layerbar.dataset.collapsed = String(collapsed);
    layerbar.dataset.open = String(layersOpen);
    const expanded = narrow.matches ? layersOpen : !collapsed;
    layerToggle.setAttribute('aria-expanded', String(expanded));
    layerToggle.title = t(narrow.matches ? (layersOpen ? 'layers.close' : 'layers.title') : collapsed ? 'layers.showNames' : 'layers.iconsOnly');
  }
  const setLayersOpen = (open, { refocus = false } = {}) => {
    layersOpen = open;
    if (!open && pickerOpen) setPicker(false);
    renderLayerbar();
    if (refocus) layerToggle.focus();
  };
  layerToggle.addEventListener('click', () => {
    if (narrow.matches) setLayersOpen(!layersOpen);
    else { prefs.set('layersCollapsed', !prefs.get('layersCollapsed', false)); renderLayerbar(); }
  });
  narrow.addEventListener('change', () => setLayersOpen(false));
  document.addEventListener('pointerdown', (e) => {
    if (layerbar.contains(e.target)) return;
    if (pickerOpen) setPicker(false);
    if (layersOpen) setLayersOpen(false);
  });
  layerbar.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    // the checklist first (back to its button), then the phone menu
    if (pickerOpen) { e.stopPropagation(); setPicker(false, { refocus: true }); }
    else if (layersOpen) { e.stopPropagation(); setLayersOpen(false, { refocus: true }); }
  });
  layerbar.addEventListener('focusout', (e) => {
    if (!e.relatedTarget || layerbar.contains(e.relatedTarget)) return;
    if (pickerOpen) setPicker(false);
    if (layersOpen) setLayersOpen(false);
  });
  renderLayerbar();

  // ------------------------------------------------------------------ organs on and off
  // The checklist beside the Organs chip: a tick for each organ drawn in this view (or in the 3D model), grouped by
  // body system, and a tick for each system (mixed when some of it is off). Unticked organs go into st.hidden (ids),
  // which highlights() turns into keys for the map and the model. On phones it opens in place of the layer menu.
  const pickerEl = $('#organ-picker');
  let pickerOpen = false, pickerSig = '';
  const drawnIn = (keys, v) => (is3d(v) ? keys.some(inModel) : map.viewsOf(keys).includes(v));
  // [{ group, ids }]: the organs the checklist lists, by system, for the current biological sex and view
  function pickable(st) {
    const out = [];
    for (const g of graph.groups.values()) {
      if (g.layer !== PICK_LAYER) continue;
      const ids = [...new Set(g.members)].filter((id) => {
        const n = graph.node(id);
        return n && !n.listOnly && drawnIn(graph.keysFor(id, null), st.view);
      });
      if (ids.length) out.push({ group: g, ids });
    }
    return out;
  }
  const CLOSE_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  function renderPicker(st) {
    if (!pickerOpen) return;
    const list = pickable(st);
    // the list itself only changes with the sex, language or view; otherwise only the ticks are set again (the focus stays)
    const sig = `${st.sex}|${st.lang}|${st.view}`;
    if (sig !== pickerSig) {
      pickerSig = sig;
      const btn = (attr, key) => `<button type="button" ${attr}>${escapeHtml(t(key))}</button>`;
      pickerEl.innerHTML = `<div class="picker-head"><button type="button" class="picker-back" data-pick-back><svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>${escapeHtml(t('picker.back'))}</button>`
        + `<h2 id="picker-title">${escapeHtml(t('picker.title'))}</h2>`
        + `<button type="button" class="picker-x" data-pick-close aria-label="${escapeHtml(t('picker.close'))}" title="${escapeHtml(t('picker.close'))}">${CLOSE_ICON}</button></div>`
        + `<p class="picker-note">${escapeHtml(t('picker.note'))}</p>`
        + (!list.length ? `<p class="picker-note">${escapeHtml(t('picker.none'))}</p>`
          : `<div class="picker-all">${btn('data-pick-all="show"', 'picker.showAll')}${btn('data-pick-all="hide"', 'picker.hideAll')}</div>`
          + `<div class="picker-groups">${list.map(({ group, ids }) => `<fieldset class="picker-group">`
            + `<legend><label><input type="checkbox" data-pick-group="${escapeHtml(group.id)}"><span>${escapeHtml(group.name)}</span></label></legend>`
            + ids.map((id) => `<label data-keys="${escapeHtml(graph.keysFor(id, null).join(' '))}"><input type="checkbox" data-pick="${escapeHtml(id)}"><span>${escapeHtml(graph.node(id).name)}</span></label>`).join('')
            + '</fieldset>').join('')}</div>`);
    }
    for (const box of pickerEl.querySelectorAll('[data-pick]')) box.checked = !st.hidden.has(box.dataset.pick);
    for (const { group, ids } of list) {
      const box = pickerEl.querySelector(`[data-pick-group="${CSS.escape(group.id)}"]`);
      const off = ids.filter((id) => st.hidden.has(id)).length;
      box.checked = off === 0;
      box.indeterminate = off > 0 && off < ids.length;
    }
  }
  function setPicker(open, { refocus = false } = {}) {
    pickerOpen = open;
    pickerEl.hidden = !open;
    layerbar.dataset.picker = String(open);
    $('#picker-toggle')?.setAttribute('aria-expanded', String(open));
    if (open) {
      pickerSig = '';
      renderPicker(store.get());
      pickerEl.querySelector('input')?.focus({ preventScroll: true });
    } else {
      map.setHover();
      model?.setHover();
      // after a frame: on phones the menu around the button was hidden until now, so it can't take the focus yet
      if (refocus) requestAnimationFrame(() => $('#picker-toggle')?.focus());
    }
  }
  // a new hidden set; showing an organ while its layer is off turns the layer on, in focus
  function setHidden(next, showing) {
    const st = store.get();
    const patch = { hidden: next };
    if (showing && !st.visible.has(PICK_LAYER)) { patch.visible = new Set([...st.visible, PICK_LAYER]); patch.active = PICK_LAYER; }
    store.set(patch);
  }
  pickerEl.addEventListener('change', (e) => {
    const box = e.target.closest('input[type="checkbox"]');
    if (!box) return;
    const st = store.get();
    const ids = box.dataset.pick ? [box.dataset.pick] : pickable(st).find((x) => x.group.id === box.dataset.pickGroup)?.ids || [];
    const next = new Set(st.hidden);
    for (const id of ids) if (box.checked) next.delete(id); else next.add(id);
    setHidden(next, box.checked);
  });
  pickerEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const st = store.get();
    if (b.dataset.pickAll === 'show') setHidden(new Set(), true);
    else if (b.dataset.pickAll === 'hide') setHidden(new Set([...st.hidden, ...pickable(st).flatMap((x) => x.ids)]), false);
    else if (b.hasAttribute('data-pick-back')) setPicker(false, { refocus: true });
    else if (b.hasAttribute('data-pick-close')) { setPicker(false, { refocus: !narrow.matches }); if (narrow.matches) setLayersOpen(false, { refocus: true }); }
  });
  // hovering or focusing an organ in the list shows it on the map
  const pickHover = (el) => { const keys = el?.dataset.keys ? el.dataset.keys.split(' ') : []; map.setHover(keys); model?.setHover(keys); };
  pickerEl.addEventListener('pointerover', (e) => pickHover(e.target.closest('[data-keys]')));
  pickerEl.addEventListener('pointerleave', () => pickHover(null));
  pickerEl.addEventListener('focusin', (e) => pickHover(e.target.closest('[data-keys]')));
  store.subscribe((st, prev) => { if (pickerOpen && (st.hidden !== prev.hidden || st.sex !== prev.sex || st.lang !== prev.lang || st.view !== prev.view)) renderPicker(st); });

  layerList.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'picker-toggle') { setPicker(!pickerOpen); return; }
    const st = store.get();
    if (b.dataset.toggle === 'joints') { prefs.set('joints', !st.joints); store.set({ joints: !st.joints }); return; }
    const id = b.dataset.layer;
    if (!layersIn(st.view).includes(id)) return;
    const vis = new Set(st.visible);
    const active = activeIn(st);
    if (!vis.has(id)) { vis.add(id); store.set({ visible: vis, active: id }); }
    else if (active !== id) store.set({ active: id });
    else {
      // hide it, but keep at least one layer of this view on
      const others = layersIn(st.view).filter((x) => x !== id && vis.has(x));
      if (!others.length) return;
      vis.delete(id);
      store.set({ visible: vis, active: others[others.length - 1] });
    }
  });

  for (const b of document.querySelectorAll('.modes button')) {
    b.addEventListener('click', () => {
      const { mode } = b.dataset;
      const r = store.get().route;
      if (modesOpen) setModesOpen(false, { refocus: true });
      if (mode === modeOf(r)) return;
      navigate({ hurt: 'hurt', quiz: 'quiz', exercises: 'exercises' }[mode] || '');
    });
  }
  // phones (css/app.css): the mode switch opens as a menu from #mode-toggle; an outside tap, Escape or tabbing away
  // closes it
  const modesWrap = $('.modes-wrap'), modeToggle = $('#mode-toggle');
  let modesOpen = false;
  function setModesOpen(open, { refocus = false } = {}) {
    modesOpen = open;
    modesWrap.dataset.open = String(open);
    modeToggle.setAttribute('aria-expanded', String(open));
    if (open) modesWrap.querySelector('.modes [aria-checked="true"]')?.focus();
    else if (refocus && narrow.matches) modeToggle.focus();
  }
  modeToggle.addEventListener('click', () => setModesOpen(!modesOpen));
  document.addEventListener('pointerdown', (e) => { if (modesOpen && !modesWrap.contains(e.target)) setModesOpen(false); });
  modesWrap.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modesOpen) { e.stopPropagation(); setModesOpen(false, { refocus: true }); } });
  modesWrap.addEventListener('focusout', (e) => { if (modesOpen && e.relatedTarget && !modesWrap.contains(e.relatedTarget)) setModesOpen(false); });
  narrow.addEventListener('change', () => setModesOpen(false));
  // zoom: the SVG's viewBox, or the 3D camera
  const zoomBy = (f) => { if (is3d(store.get().view)) model?.zoomBy(f); else zoom.zoomBy(f); };
  // reset: the whole body, upright (in 3D, still from the side it is seen from)
  const zoomHome = () => { endShowcase(); if (is3d(store.get().view)) model?.home(); else zoom.home(); };
  // move up or down the body: a fifth of the view at a time (in 3D along the screen's up, whatever the tilt)
  const moveBy = (d) => { hideHint(); if (is3d(store.get().view)) model?.pan(d); else zoom.pan(0, d); };
  $('#zoom-in').addEventListener('click', () => { hideHint(); zoomBy(0.7); });
  $('#zoom-out').addEventListener('click', () => zoomBy(1.4));
  $('#zoom-fit').addEventListener('click', () => zoomHome());
  $('#move-up').addEventListener('click', () => moveBy(-0.2));
  $('#move-down').addEventListener('click', () => moveBy(0.2));
  // Front / Back: in 2D the drawings, in 3D which way the model faces (B)
  const facing = (st) => (is3d(st.view) ? (modelFront ? svgViews[0].id : (svgViews[1] || svgViews[0]).id) : st.view);
  const setFacing = (v) => { if (is3d(store.get().view)) model?.face(v); else setView(v); };
  const toggleView = () => {
    const i = svgViews.findIndex((v) => v.id === facing(store.get()));
    setFacing(svgViews[(i + 1) % svgViews.length].id);
  };
  // 2D / 3D (M)
  const setDisplay = (d) => {
    const st = store.get();
    setView(d === '3d' ? modelView : st.route.view === 'exercise' && graph.exercises.has(st.route.id) ? exerciseFlat(st.route.id, lastFlat) : lastFlat);
  };
  const toggleDisplay = () => { if (modelView) setDisplay(is3d(store.get().view) ? '2d' : '3d'); };
  const toggleStyle = () => {
    const st = store.get();
    const here = styles.filter((s) => styleIn(s.id, st.view));
    const i = here.findIndex((s) => s.id === st.style);
    if (here.length > 1) setStyle(here[(i + 1) % here.length].id);
  };
  svg.addEventListener('wheel', hideHint, { passive: true, once: true });
  canvas.addEventListener('pointerdown', hideHint, { once: true });

  // ------------------------------------------------------------------ settings (cog)
  // Each row is a segmented switch, marked up as a radio group: one Tab stop per row (the checked option), arrow
  // keys move and choose, as with native radios. value(st) gives the checked option, set(v) applies it, off(v, st)
  // disables one, why says why (shown as its tooltip), keys names the row's shortcut.
  // built again when the language changes (buildSettings)
  let settingRows = [];
  const shortcutsOn = () => prefs.get('shortcuts', true) !== false;
  // aria-keyshortcuts only while the shortcuts work (data-shortcut holds the key)
  function renderShortcuts() {
    for (const el of document.querySelectorAll('[data-shortcut]')) {
      if (shortcutsOn()) el.setAttribute('aria-keyshortcuts', el.dataset.shortcut); else el.removeAttribute('aria-keyshortcuts');
    }
  }
  const makeRows = () => [
    { id: 'theme', label: t('settings.theme'), opts: ['auto', 'light', 'dark'].map((v) => [v, t(`settings.theme.${v}`)]),
      value: () => prefs.get('theme', null) || 'auto',
      set: (v) => { const th = v === 'auto' ? null : v; applyTheme(th); prefs.set('theme', th); } },
    { id: 'vision', label: t('settings.vision'), opts: [['off', t('settings.vision.off')], ['cb', t('settings.vision.cb')]],
      value: () => prefs.get('vision', null) || 'off',
      set: (v) => { const x = v === 'off' ? null : v; applyVision(x); prefs.set('vision', x); } },
    { id: 'display', label: t('settings.display'), keys: 'M', opts: [['2d', t('settings.display.2d')], ['3d', t('settings.display.3d')]], hide: !modelView,
      value: (st) => (is3d(st.view) ? '3d' : '2d'), set: (v) => setDisplay(v),
      off: (v, st) => v === '3d' && Router.isHurt(st.route) && !skinUrl, why: t('settings.display.hurt2d') },
    { id: 'view', label: t('settings.view'), keys: 'B', opts: svgViews.map((v) => [v.id, nameIn('views', v.id)]), hide: svgViews.length < 2,
      value: (st) => facing(st), set: (v) => setFacing(v) },
    { id: 'style', label: t('settings.style'), keys: 'D', opts: styles.map((s) => [s.id, nameIn('styles', s.id)]), hide: styles.length < 2,
      value: (st) => (styleIn(st.style, st.view) ? st.style : styles[0].id), set: (v) => setStyle(v),
      off: (v, st) => !styleIn(v, st.view), why: (st) => t(is3d(st.view) ? 'settings.style.one3d' : 'settings.style.notHere') },
    { id: 'sex', label: t('settings.sex'), keys: 'S', opts: sexes.map((x) => [x.id, nameIn('sexes', x.id)]), hide: sexes.length < 2,
      value: (st) => st.sex, set: (v) => setSex(v) },
    // Anatomy draws the joints of the realistic skeleton as capsules and joint spaces; the schematic one only has dots
    { id: 'joints', label: t('settings.joints'), opts: ['dots', 'anatomy', 'off'].map((v) => [v, t(`settings.joints.${v}`)]),
      value: (st) => (!st.joints ? 'off' : anatomyIn(st) ? st.jointStyle : 'dots'),
      set: (v) => {
        const on = v !== 'off';
        prefs.set('joints', on);
        if (on) prefs.set('jointStyle', v);
        store.set(on ? { joints: true, jointStyle: v } : { joints: false });
      },
      off: (v, st) => v === 'anatomy' && !anatomyIn(st), why: t('settings.joints.realisticOnly') },
    { id: 'mirror', label: t('settings.mirror'), opts: [['off', t('settings.mirror.off')], ['on', t('settings.mirror.on')]],
      value: (st) => (st.mirror && !viewById.get(st.view)?.flip && !is3d(st.view) ? 'on' : 'off'),
      set: (v) => { prefs.set('mirror', v === 'on'); store.set({ mirror: v === 'on' }); },
      off: (v, st) => !!viewById.get(st.view)?.flip || is3d(st.view),
      why: (st) => t(is3d(st.view) ? 'settings.mirror.why3d' : 'settings.mirror.whyBack') },
    // single-key shortcuts can be turned off (WCAG 2.1.4: speech input can type them by accident); Escape and
    // Shift + arrows have no character and always work
    { id: 'shortcuts', label: t('settings.shortcuts'), note: t('settings.shortcuts.why'),
      opts: [['on', t('settings.shortcuts.on')], ['off', t('settings.shortcuts.off')]],
      value: () => (shortcutsOn() ? 'on' : 'off'), set: (v) => { prefs.set('shortcuts', v === 'on'); renderShortcuts(); } },
    // each language named in itself (from the manifest, never translated)
    { id: 'lang', label: t('settings.language'), opts: languages.map((l) => [l.id, l.name]), hide: languages.length < 2,
      value: (st) => st.lang, set: (v) => setLang(v) },
  ].filter((r) => !r.hide);
  const settingsEl = $('#settings');
  const settingsBtn = $('#settings-toggle');
  const settingsWrap = settingsEl.closest('.settings-wrap');
  function buildSettings() {
    settingRows = makeRows();
    settingsEl.innerHTML = `<h2 id="settings-title">${escapeHtml(t('settings.title'))}</h2>` + settingRows.map((r) => `<div class="setting" data-row="${r.id}"><span class="setting-label" id="set-${r.id}">${escapeHtml(r.label)}</span>`
      + `<div class="seg" role="radiogroup" aria-labelledby="set-${r.id}"${r.note ? ` aria-describedby="set-${r.id}-note"` : ''}${r.keys ? ` data-shortcut="${r.keys}"` : ''}>`
      + r.opts.map(([v, name]) => `<button type="button" role="radio" data-setting="${r.id}" data-value="${escapeHtml(v)}" aria-checked="false" tabindex="-1"${r.id === 'lang' ? ` lang="${escapeHtml(v)}"` : ''}>${escapeHtml(name)}</button>`).join('')
      + '</div>' + (r.note ? `<p class="setting-note" id="set-${r.id}-note">${escapeHtml(r.note)}</p>` : '') + '</div>').join('')
      + (Offline.supported ? `<div class="setting offline"><span class="setting-label" id="set-offline">${escapeHtml(t('settings.offline'))}</span>`
        + '<p class="offline-note" id="offline-note" role="status" tabindex="-1"></p>'
        + `<button type="button" class="offline-save" id="offline-save" aria-describedby="offline-note">${escapeHtml(t('settings.offline.save'))}</button></div>` : '')
      // on small phones the Ko-fi button moves here from the header (css/app.css)
      + `<div class="setting kofi-row"><span class="setting-label">${escapeHtml(t('settings.support'))}</span><a class="icon-btn kofi" href="${escapeHtml($('.topbar > .kofi').href)}" target="_blank" rel="noopener">${escapeHtml(t('app.kofi'))}</a></div>`;
    $('#offline-save')?.addEventListener('click', saveOffline);
    renderShortcuts();
    if (!settingsEl.hidden) { renderSettings(store.get()); renderOffline(); }
  }
  settingsEl.setAttribute('aria-labelledby', 'settings-title');
  settingsEl.removeAttribute('aria-label');
  const rowOf = (b) => settingRows.find((x) => x.id === b.dataset.setting);
  const renderSettings = (st) => {
    for (const seg of settingsEl.querySelectorAll('.seg')) {
      const btns = [...seg.querySelectorAll('[data-setting]')];
      for (const b of btns) {
        const r = rowOf(b);
        const off = !!r.off?.(b.dataset.value, st);
        b.setAttribute('aria-checked', String(r.value(st) === b.dataset.value));
        b.disabled = off;
        if (off && r.why) b.title = typeof r.why === 'function' ? r.why(st) : r.why; else b.removeAttribute('title');
      }
      // the row's one Tab stop: its checked option, else its first enabled one
      const stop = btns.find((b) => b.getAttribute('aria-checked') === 'true' && !b.disabled) || btns.find((b) => !b.disabled);
      for (const b of btns) b.tabIndex = b === stop ? 0 : -1;
    }
  };
  // Offline: what a visit fetches only on demand (the realistic drawings, the 3D view) saved ahead (js/offline.js).
  // OFFLINE_MB is that download, compressed, give or take: update it when the models or drawings grow a lot.
  const OFFLINE_MB = 7;
  let offlineSaving = false;
  async function renderOffline() {
    const note = $('#offline-note'), btn = $('#offline-save');
    if (!note || offlineSaving) return;
    const all = await Offline.savedAll(manifest);
    note.textContent = t(all ? 'settings.offline.all' : 'settings.offline.some');
    btn.hidden = all;
    btn.textContent = t('settings.offline.saveSize', { mb: OFFLINE_MB });
  }
  async function saveOffline() {
    const note = $('#offline-note'), btn = $('#offline-save');
    const hadFocus = settingsEl.contains(document.activeElement);
    offlineSaving = true;
    btn.disabled = true;
    const failed = await Offline.saveAll(manifest, (done, total) => { btn.textContent = t('settings.offline.saving', { done, total }); });
    offlineSaving = false;
    btn.disabled = false;
    await renderOffline();
    if (failed) note.textContent = t('settings.offline.failed', { n: failed });
    if (btn.hidden && hadFocus) note.focus(); // the button is gone: keep the focus in the cog
  }
  buildSettings();

  const setSettings = (open, { refocus = false } = {}) => {
    settingsEl.hidden = !open;
    settingsBtn.setAttribute('aria-expanded', String(open));
    if (open) { renderSettings(store.get()); renderOffline(); settingsEl.querySelector('[tabindex="0"]')?.focus(); }
    else if (refocus) settingsBtn.focus();
  };
  const choose = (b) => {
    if (!b || b.disabled) return;
    rowOf(b).set(b.dataset.value);
    renderSettings(store.get());
  };
  settingsBtn.addEventListener('click', () => setSettings(settingsEl.hidden));
  settingsEl.addEventListener('click', (e) => choose(e.target.closest('[data-setting]')));
  settingsEl.addEventListener('keydown', (e) => {
    const b = e.target.closest?.('[data-setting]');
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!b || !(step || e.key === 'Home' || e.key === 'End')) return;
    e.preventDefault();
    e.stopPropagation();
    const btns = [...b.parentElement.querySelectorAll('[data-setting]')].filter((x) => !x.disabled || x === b);
    let i = btns.indexOf(b);
    if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = btns.length - 1;
    else i = (i + step + btns.length) % btns.length;
    const next = btns[i];
    if (next === b || next.disabled) return;
    choose(next);
    // choosing can re-render the page (biological sex), so focus the option by its row and value
    settingsEl.querySelector(`[data-setting="${next.dataset.setting}"][data-value="${CSS.escape(next.dataset.value)}"]`)?.focus();
  });
  store.subscribe((st) => { if (!settingsEl.hidden) renderSettings(st); });
  document.addEventListener('pointerdown', (e) => { if (!settingsEl.hidden && !settingsWrap.contains(e.target)) setSettings(false); });
  // Escape closes it from anywhere inside (the cog included) and returns to the cog; tabbing away closes it too
  settingsWrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !settingsEl.hidden) { e.stopPropagation(); setSettings(false, { refocus: true }); }
  });
  settingsWrap.addEventListener('focusout', (e) => {
    if (!settingsEl.hidden && e.relatedTarget && !settingsWrap.contains(e.relatedTarget)) setSettings(false);
  });

  // phones: a short placeholder, since the search shares its row with the other controls
  const phone = matchMedia('(max-width: 760px)');
  function setPlaceholder() { $('#search').placeholder = t(phone.matches ? 'app.searchShort' : 'app.searchPlaceholder'); }
  setPlaceholder();
  phone.addEventListener('change', setPlaceholder);
  search = createSearch({ input: $('#search'), list: $('#search-results'), graph, t, onChoose: (nav) => navigate(nav, { zoom: true }) });

  browse = $('#browse');
  const browseBtn = $('#browse-toggle');
  buildBrowse(browse, graph, t);
  const setBrowse = (open) => { browse.hidden = !open; browseBtn.setAttribute('aria-expanded', String(open)); if (open) browse.querySelector('summary')?.focus(); };
  browseBtn.addEventListener('click', () => setBrowse(browse.hidden));
  browse.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nav]');
    if (!b) return;
    navigate(b.dataset.nav, { zoom: true });
    if (matchMedia('(max-width: 760px)').matches) setBrowse(false);
  });

  // panel: navigation, range expansion, hover-to-highlight
  panelEl.addEventListener('click', (e) => {
    const qb = e.target.closest('[data-quiz-topic],[data-quiz-kind],[data-quiz-start],[data-quiz-answer],[data-quiz-show],[data-quiz-next],[data-quiz-setup]');
    if (qb) { quizClick(qb); return; }
    const xb = e.target.closest('[data-x-play],[data-x-step],[data-x-slow],[data-x-3d]');
    if (xb) { exerciseClick(xb); return; }
    const exp = e.target.closest('[data-expand]');
    if (exp) {
      exp.hidden = true;
      const more = exp.nextElementSibling;
      more.hidden = false;
      more.querySelector('button')?.focus();
      return;
    }
    const show = e.target.closest('[data-layer-on]');
    if (show) {
      const id = show.dataset.layerOn;
      const st = store.get();
      // a layer this view has no drawing for: switch to the first view that has one
      const v = layersIn(st.view).includes(id) ? st.view : views.find((x) => layersIn(x.id).includes(id))?.id;
      const patch = v ? viewPatch(st, v) : {};
      const vis = new Set(patch.visible || st.visible);
      vis.add(id);
      store.set({ ...patch, visible: vis });
      return;
    }
    if (e.target.closest('[data-back]')) {
      const fr = store.get().fromRegion;
      if (fr) navigate(`r/${encodeURIComponent(fr.id)}${fr.side ? '/' + fr.side : ''}`);
      return;
    }
    const nav = e.target.closest('[data-nav]');
    if (nav) { navigate(nav.dataset.nav, { zoom: true }); return; }
    if (sheet === 'peek' && isMobile()) setSheet('half');
  });
  const hoverFrom = (el) => {
    const keys = el?.dataset.keys ? el.dataset.keys.split(' ') : [];
    map.setHover(keys, el?.dataset.rkeys ? el.dataset.rkeys.split(' ') : []);
    model?.setHover(keys, el?.dataset.rkeys ? el.dataset.rkeys.split(' ') : []);
  };
  panelEl.addEventListener('pointerover', (e) => hoverFrom(e.target.closest('[data-keys],[data-rkeys]')));
  panelEl.addEventListener('pointerleave', () => { map.setHover(); model?.setHover(); });
  panelEl.addEventListener('focusin', (e) => hoverFrom(e.target.closest('[data-keys],[data-rkeys]')));
  panelEl.addEventListener('focusout', () => { map.setHover(); model?.setHover(); });

  // mobile bottom sheet
  let sheet = 'peek';
  const stageEl = $('.stage');
  const isMobile = () => matchMedia('(max-width: 760px)').matches;
  function setSheet(s) { sheet = s; panelEl.dataset.sheet = s; stageEl.dataset.sheet = s; } // the stage's copy lifts the map's bottom controls
  const order = ['peek', 'half', 'full'];
  const handle = $('.sheet-handle');
  let sy = null;
  handle.addEventListener('pointerdown', (e) => { sy = e.clientY; handle.setPointerCapture(e.pointerId); });
  handle.addEventListener('pointerup', (e) => {
    if (sy == null) return;
    const dy = e.clientY - sy;
    sy = null;
    const i = order.indexOf(sheet);
    if (Math.abs(dy) < 8) setSheet(order[(i + 1) % order.length]);
    else if (dy < 0) setSheet(order[Math.min(2, i + 1)]);
    else setSheet(order[Math.max(0, i - 1)]);
  });
  // from the keyboard: Enter or Space steps peek → half → full → peek, the arrows move one step up or down
  handle.addEventListener('keydown', (e) => {
    const i = order.indexOf(sheet);
    const next = { Enter: order[(i + 1) % order.length], ' ': order[(i + 1) % order.length], ArrowUp: order[Math.min(2, i + 1)], ArrowDown: order[Math.max(0, i - 1)] }[e.key];
    if (!next) return;
    e.preventDefault();
    e.stopPropagation(); // Shift + arrows move the map elsewhere
    setSheet(next);
  });
  // tabbing into a sheet that only peeks: raise it, so what has the focus is in view
  panelEl.addEventListener('focusin', (e) => { if (sheet === 'peek' && isMobile() && e.target !== handle) setSheet('half'); });

  // the radio groups outside the cog (the Explore / Where does it hurt? switch, the panel's side switch): the arrow
  // keys, Home and End choose, like the cog's rows (renderPanel keeps the focus on the side switch it redraws)
  document.addEventListener('keydown', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[role="radio"]') : null;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!b || settingsEl.contains(b) || !(step || e.key === 'Home' || e.key === 'End')) return;
    e.preventDefault();
    const btns = [...b.closest('[role="radiogroup"]').querySelectorAll('[role="radio"]')].filter((x) => !x.disabled);
    let i = btns.indexOf(b);
    i = e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : (i + step + btns.length) % btns.length;
    const next = btns[i];
    if (!next || next === b) return;
    next.focus();
    next.click();
  });

  // keyboard
  document.addEventListener('keydown', (e) => {
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // with shortcuts off only the keys that have no character (Escape, Shift + arrows) do anything
    const chars = shortcutsOn();
    if (!chars && e.key !== 'Escape' && !(e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown'))) return;
    if (e.key === '/') { e.preventDefault(); search.focus(); }
    else if (model?.motion && store.get().route.view === 'exercise' && (e.key === ' ' || ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.shiftKey))
      && e.target !== canvas && !(e.target instanceof Element && e.target.closest('button, a, summary, [role="radio"], [role="slider"]'))) {
      // an exercise playing in 3D: Space plays and pauses, ← / → step through its key poses (the canvas keeps its
      // arrow keys for turning the body, and a focused control its own keys)
      e.preventDefault();
      if (e.key === ' ') exerciseToggle(); else exerciseStep(e.key === 'ArrowRight' ? 1 : -1);
    }
    else if (/^[1-9]$/.test(e.key) && store.get().route.view === 'quiz') {
      // the quiz: 1–4 pick an option
      const b = panelBody.querySelectorAll('[data-quiz-answer]')[Number(e.key) - 1];
      if (b && !b.disabled) { b.focus({ preventScroll: true }); b.click(); }
    }
    else if (e.key === 'Escape') {
      if (!browse.hidden) { setBrowse(false); return; }
      if (modesOpen) { setModesOpen(false, { refocus: true }); return; } // the phone's mode menu, wherever the focus is
      const r = store.get().route;
      if (r.view === 'region') navigate('hurt');
      else if (r.view === 'exercise') navigate('exercises');
      else if (r.view !== 'home' && r.view !== 'hurt') navigate('');
    } else if (e.key === '+' || e.key === '=') zoomBy(0.7);
    else if (e.key === '-' || e.key === '_') zoomBy(1.4);
    else if (e.key === '0') zoomHome();
    else if (e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveBy(e.key === 'ArrowUp' ? -0.2 : 0.2); }
    else if (e.key === 'b' || e.key === 'B') toggleView();
    else if ((e.key === 'm' || e.key === 'M') && (skinUrl || !Router.isHurt(store.get().route))) toggleDisplay();
    else if (e.key === 'd' || e.key === 'D') toggleStyle();
    else if (e.key === 's' || e.key === 'S') cycleSex();
  });

  // ------------------------------------------------------------------ showcase (the first screen)
  // manifest.showcase lists scenes: { id, layers, active, focus: [id | id:side | @group], hidden: [id] }. A first
  // screen gets one at random among those drawn in the view on show: those layers on, those organs moved aside, and
  // the camera on the focus, with a caption (showcase.<id> in ui.json). Opening anything, or another view, ends it.
  const showcaseEl = $('#showcase');
  let scene = null, applyingScene = false;
  const sceneKeys = (s) => (s.focus || []).flatMap((f) => {
    if (f.startsWith('@')) return graph.groupKeys(f.slice(1));
    const { id, side } = parseKey(f);
    return graph.keysFor(id, side);
  });
  const scenesFor = (st) => (manifest.showcase || []).filter((s) => { const keys = sceneKeys(s); return keys.length && drawnIn(keys, st.view); });
  function showScene(s) {
    const st = store.get();
    scene = s;
    const here = layersIn(st.view);
    const visible = new Set(s.layers.filter((id) => here.includes(id)));
    if (!visible.size) visible.add(here[0]);
    applyingScene = true;
    store.set({ visible, active: s.active, hidden: new Set(s.hidden || []) });
    applyingScene = false;
    renderShowcase();
    requestAnimationFrame(() => {
      if (scene !== s) return;
      const now = store.get();
      const keys = sceneKeys(s);
      if (is3d(now.view)) ensureModelLayers(now).then(() => { if (scene === s) model?.frame(keys, { insets: mapInsets(canvas) }); });
      else zoom.reveal(map.bbox(keys), { force: true, pad: 1.5 });
    });
  }
  function renderShowcase() {
    showcaseEl.hidden = !scene;
    if (!scene) { showcaseEl.replaceChildren(); return; }
    const others = scenesFor(store.get()).length > 1;
    showcaseEl.innerHTML = `<p class="sc-text"><span class="sc-eyebrow">${escapeHtml(t('showcase.eyebrow'))}</span><span class="sc-name">${escapeHtml(t(`showcase.${scene.id}`))}</span></p>`
      + '<span class="sc-actions">'
      + (others ? `<button type="button" data-sc="another"><svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M12.8 8a4.8 4.8 0 1 1-1.5-3.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M11.6 1.9v2.9H8.7" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>${escapeHtml(t('showcase.another'))}</button>` : '')
      + `<button type="button" data-sc="whole">${escapeHtml(t('showcase.whole'))}</button>`
      + `<button type="button" class="sc-x" data-sc="close" aria-label="${escapeHtml(t('showcase.close'))}" title="${escapeHtml(t('showcase.close'))}">${CLOSE_ICON}</button></span>`;
  }
  const endShowcase = () => { if (scene) { scene = null; renderShowcase(); } };
  showcaseEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sc]');
    if (!b) return;
    if (b.dataset.sc === 'another') {
      const list = scenesFor(store.get()).filter((s) => s !== scene);
      if (list.length) showScene(list[Math.floor(Math.random() * list.length)]);
      showcaseEl.querySelector('[data-sc="another"]')?.focus();
    } else {
      if (b.dataset.sc === 'whole') zoomHome();
      endShowcase();
    }
  });
  store.subscribe((st, prev) => {
    if (!scene) return;
    // the reader takes over: another page, view or sex, or layers and organs of their own
    const own = !applyingScene && (st.visible !== prev.visible || st.hidden !== prev.hidden || st.active !== prev.active);
    if (own || st.route.view !== 'home' || st.view !== prev.view || st.sex !== prev.sex) endShowcase();
    else if (st.lang !== prev.lang) renderShowcase();
  });

  // ------------------------------------------------------------------ exercises (#/exercises, #/x/<id>; data/exercises.json)
  // An exercise page in 3D plays its motion on the skeleton (js/model3d.js, js/motion.js), the muscles bending with it;
  // leaving the page or the 3D view puts the body back at rest. The panel's player (data-x-*) is kept in step by
  // syncPlayer from the model's onMotion, without re-rendering the panel while it plays.
  const EXERCISE_LAYERS = ['skeleton', 'muscles'];
  let rigLoad = null, xSlow = false, xStarting = null;
  const ensureRig = (m) => {
    if (!rigLoad) rigLoad = load(manifest.model3d.rig).then((j) => m.setRig(j)).catch((err) => { rigLoad = null; throw err; });
    return rigLoad;
  };
  // the motion as the player takes it: the exercise's own, with its starting position and id
  const motionOf = (x) => ({ ...x.motion, position: x.position, id: x.id });
  function syncExercise(st) {
    const x = st.route.view === 'exercise' && canPlay && is3d(st.view) ? graph.exercises.get(st.route.id) : null;
    if (!x) {
      xStarting = null;
      if (model?.motion) { model.rest(); renderMap(store.get()); }
      return;
    }
    if (model?.motion?.motion.id === x.id || xStarting === x.id) return;
    xStarting = x.id;
    ensureModelLayers(st).then(() => ensureRig(model)).then(() => {
      const now = store.get();
      if (xStarting !== x.id || now.route.view !== 'exercise' || now.route.id !== x.id || !is3d(now.view)) return;
      xStarting = null;
      model.play(motionOf(x), { insets: mapInsets(canvas) });
      model.setSpeed(xSlow ? 0.5 : 1);
      renderMap(store.get());
    }).catch((err) => { xStarting = null; console.warn('[Corpus] the exercise could not play', err); });
  }
  store.subscribe((st, prev) => { if (st.route !== prev.route || st.view !== prev.view || st.sex !== prev.sex || st.lang !== prev.lang) syncExercise(st); });
  // the play button and the slider follow the player (the slider is left alone while it is being dragged)
  let xSeeking = false;
  function syncPlayer(m = model?.motion) {
    const play = panelBody.querySelector('[data-x-play]');
    if (!play) return;
    const playing = !!m?.playing;
    if (play.getAttribute('aria-pressed') !== String(playing)) {
      play.setAttribute('aria-pressed', String(playing));
      play.querySelector('.pl-label').textContent = t(playing ? 'exercise.pause' : 'exercise.play');
    }
    const seek = panelBody.querySelector('[data-x-seek]');
    if (seek && !xSeeking) seek.value = String(Math.round((m?.t || 0) * 1000));
    panelBody.querySelector('[data-x-slow]')?.setAttribute('aria-pressed', String(xSlow));
  }
  // one key pose on or back (wrapping round), paused there: the way through a movement without animation
  function exerciseStep(dir) {
    const m = model?.motion;
    if (!m) return;
    const keys = [...new Set(model.keyTimes().map((k) => (k >= 1 ? 0 : k)))].sort((a, b) => a - b);
    const cur = m.t >= 1 ? 0 : m.t;
    const next = dir > 0 ? keys.find((k) => k > cur + 0.001) ?? keys[0] : [...keys].reverse().find((k) => k < cur - 0.001) ?? keys[keys.length - 1];
    model.pause();
    model.seek(next);
  }
  const exerciseToggle = () => { const m = model?.motion; if (!m) return; if (m.playing) model.pause(); else model.resume(); };
  function exerciseClick(b) {
    const d = b.dataset;
    if (b.hasAttribute('data-x-3d')) setDisplay('3d');
    else if ('xPlay' in d) exerciseToggle();
    else if (d.xStep) exerciseStep(Number(d.xStep));
    else if ('xSlow' in d) { xSlow = !xSlow; model?.setSpeed(xSlow ? 0.5 : 1); syncPlayer(); }
  }
  panelEl.addEventListener('input', (e) => {
    const seek = e.target.closest?.('[data-x-seek]');
    if (!seek || !model?.motion) return;
    xSeeking = true;
    model.pause();
    model.seek(Number(seek.value) / 1000);
    xSeeking = false;
  });

  // ------------------------------------------------------------------ quiz (#/quiz; questions from js/quiz.js)
  // A round of QUIZ_ROUND questions on one topic (a layer, or all of them) drawn in the view on show. st.quiz holds
  // it; each question turns on its own layer (and, once answered, the answer's) and frames what it shows. The chosen
  // topic and kinds and the best score per topic stay on this device (corpus:quiz).
  const QUIZ_ORDER = ['skeleton', 'muscles', 'organs', 'vessels', 'nerves', 'ligaments', 'lymphatics'];
  const quizSaved = () => { const v = prefs.get('quiz', null); return v && typeof v === 'object' ? v : {}; };
  function quizTopics(st) {
    const here = layersIn(st.view);
    const drawn = (keys) => drawnIn(keys, st.view);
    // the skeleton first and the small layers last, as a reader would look for them
    const rank = (id) => { const i = QUIZ_ORDER.indexOf(id); return i < 0 ? QUIZ_ORDER.length : i; };
    const ok = manifest.layers.map((l) => l.id).filter((id) => here.includes(id) && quizCandidates(graph, id, drawn).length >= 4)
      .sort((a, b) => rank(a) - rank(b));
    const best = quizSaved().best || {};
    const list = ok.map((id) => ({ id, name: nameIn('layers', id), layers: [id], best: best[id] ?? null }));
    if (list.length > 1) list.unshift({ id: 'all', name: t('quiz.topic.all'), layers: ok, best: best.all ?? null });
    return list;
  }
  const topicOf = (st, id) => { const list = quizTopics(st); return list.find((x) => x.id === id) || list[0] || null; };
  function quizSetup(from = null) {
    const saved = quizSaved();
    const kinds = (from?.kinds || saved.kinds || []).filter((k) => QUIZ_KINDS.includes(k));
    return { phase: 'setup', topic: from?.topic || saved.topic || 'all', kinds: kinds.length ? kinds : [...QUIZ_KINDS] };
  }
  // the layers a question needs on: its own, in focus, the skeleton behind it for orientation (a context layer is
  // faded and can't be tapped), and once answered the answer's (a connection on another layer)
  const QUIZ_CONTEXT = 'skeleton';
  function quizLayers(st, q, answered) {
    const here = layersIn(st.view);
    const on = [q.layer, QUIZ_CONTEXT, ...(answered && q.answerLayer ? [q.answerLayer] : [])];
    return { visible: new Set(on.filter((id) => here.includes(id))), active: q.layer, hidden: new Set() };
  }
  // bring a question into view: the whole body to find something in, else what it shows; on phones the sheet is low
  // while the map is to be tapped
  function quizFrame(qz) {
    endShowcase();
    const findOpen = qz.q.kind === 'find' && !qz.answered;
    if (isMobile()) setSheet(findOpen ? 'peek' : 'half');
    requestAnimationFrame(() => {
      if (store.get().quiz !== qz) return;
      if (findOpen) zoomHome(); else revealSelection();
    });
  }
  function quizAsk(round) {
    const st = store.get();
    const topic = topicOf(st, round.topic);
    const q = topic && makeQuestion(graph, { layers: topic.layers, kinds: round.kinds, drawn: (keys) => drawnIn(keys, st.view), used: round.used });
    if (!q) { store.set({ quiz: quizSetup(round) }); return; }
    const quiz = { ...round, phase: 'ask', q, answered: null, used: new Set(round.used).add(q.id) };
    quizTop = true;
    store.set({ quiz, ...quizLayers(st, q, false) });
    quizFrame(quiz);
  }
  function quizStart() {
    const st = store.get();
    const setup = st.quiz?.phase === 'setup' ? st.quiz : quizSetup(st.quiz);
    const topic = topicOf(st, setup.topic);
    if (!topic) return;
    prefs.set('quiz', { ...quizSaved(), topic: topic.id, kinds: setup.kinds });
    quizAsk({ topic: topic.id, kinds: setup.kinds, n: 1, score: 0, used: new Set(), log: [] });
  }
  // res: { right, picked (the id chosen or tapped), under (found under another structure) }
  function quizAnswer(res) {
    const st = store.get();
    const qz = st.quiz;
    if (qz?.phase !== 'ask' || qz.answered) return;
    const { q } = qz;
    const quiz = { ...qz, answered: res, score: qz.score + (res.right ? 1 : 0), log: [...qz.log, { id: q.id, answer: q.kind === 'link' ? q.answer : null, right: res.right }] };
    store.set({ quiz, ...quizLayers(st, q, true) });
    quizFrame(quiz);
  }
  function quizNext() {
    const qz = store.get().quiz;
    if (qz?.phase !== 'ask' || !qz.answered) return;
    if (qz.n < QUIZ_ROUND) { quizAsk({ ...qz, n: qz.n + 1 }); return; }
    const saved = quizSaved();
    const best = { ...(saved.best || {}) };
    const before = best[qz.topic] ?? null;
    if (before == null || qz.score > before) best[qz.topic] = qz.score;
    prefs.set('quiz', { ...saved, best });
    quizTop = true;
    store.set({ quiz: { phase: 'done', topic: qz.topic, kinds: qz.kinds, score: qz.score, log: qz.log, best: best[qz.topic], newBest: before != null && qz.score > before } });
    if (isMobile()) setSheet('half');
  }
  function quizClick(b) {
    const st = store.get();
    const qz = st.quiz;
    const d = b.dataset;
    if (d.quizTopic) store.set({ quiz: { ...quizSetup(qz), topic: d.quizTopic } });
    else if (d.quizKind) {
      const kinds = quizSetup(qz).kinds;
      const next = kinds.includes(d.quizKind) ? kinds.filter((k) => k !== d.quizKind) : QUIZ_KINDS.filter((k) => k === d.quizKind || kinds.includes(k));
      if (next.length) store.set({ quiz: { ...quizSetup(qz), kinds: next } });
    } else if ('quizStart' in d) quizStart();
    else if (d.quizAnswer) quizAnswer({ right: d.quizAnswer === qz?.q?.answer, picked: d.quizAnswer });
    else if ('quizShow' in d) quizAnswer({ right: false, picked: null });
    else if ('quizNext' in d) quizNext();
    else if ('quizSetup' in d) { quizTop = true; store.set({ quiz: quizSetup(qz) }); }
  }
  // another view or biological sex: a question it no longer shows is replaced, one it still shows is framed again
  store.subscribe((st, prev) => {
    const qz = st.quiz;
    if (st.route.view !== 'quiz' || qz?.phase !== 'ask' || (st.view === prev.view && st.sex === prev.sex)) return;
    const { q } = qz;
    const keys = graph.keysFor(q.id, null);
    const gone = !keys.length || !drawnIn(keys, st.view) || !layersIn(st.view).includes(q.layer) || (q.options || []).some((id) => !graph.node(id));
    queueMicrotask(() => {
      if (store.get().quiz !== qz) return;
      if (gone && !qz.answered) quizAsk({ ...qz, used: qz.used });
      else if (!gone) { store.set(quizLayers(store.get(), q, !!qz.answered)); quizFrame(qz); }
    });
  });

  // a saved non-default style: mount the current view's drawings before the first render, so they don't swap in later
  if (store.get().style !== styles[0].id) await ensureStyle(store.get().style, store.get().view);
  window.addEventListener('hashchange', onRoute);
  onRoute();
  // a visit that starts on the home page, with no address, opens on a showcase scene
  if (!location.hash.replace(/^#\/?/, '') && store.get().route.view === 'home') {
    const list = scenesFor(store.get());
    if (list.length) showScene(list[Math.floor(Math.random() * list.length)]);
  }
  ensureShown(store.get());
  document.body.classList.add('ready');
  // offline use: start the service worker once the page has loaded, so it doesn't compete with the first paint
  if (Offline.supported) {
    if (document.readyState === 'complete') Offline.register();
    else addEventListener('load', () => Offline.register(), { once: true });
  }

  if (new URLSearchParams(location.search).has('debug')) {
    // the check compares every style's drawings with the default ones, so mount them all first
    Promise.all(styles.slice(1).flatMap((s) => views.map((v) => ensureStyle(s.id, v.id))))
      .then(() => import('./validate.js'))
      .then(async (m) => {
        const read = async (u, as) => { const r = await fetch(u, { cache: 'no-cache' }); return as === 'json' ? r.json() : r.arrayBuffer(); };
        // every other language against English (locales/<lang>/source.json may not exist yet)
        const langs = await Promise.all(languages.slice(1).map(async (L) => m.checkLang({
          manifest, raw: rawEn, lang: await getLang(L.id), enUi,
          source: await read(sourceFile(manifest, L.id), 'json').catch(() => null),
        })));
        return m.validate({ raw: rawEn, manifest, map, models: await m.modelsFrom(manifest, read), skin: await m.skinFrom(manifest, read), langs,
          rig: manifest.model3d?.rig ? await read(manifest.model3d.rig, 'json').catch(() => null) : null });
      });
  }
  // handy for poking around in the console; graph is the current sex's graph
  window.corpus = { get graph() { return graph; }, get model() { return model; }, get t() { return t; }, graphFor, setLang, map, store, zoom };
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

boot().catch((err) => {
  console.error(err);
  const body = document.querySelector('#panel-body');
  if (body) {
    body.innerHTML = `<div class="panel-inner"><p class="eyebrow">${t.html('app.bootFailedEyebrow')}</p><h2 class="title">${t.html('app.bootFailedTitle')}</h2>
      <p class="summary">${escapeHtml(err.message)}</p>
      <p class="summary" style="margin-top:12px">${t.html('app.bootFailedHelpHtml')}</p></div>`;
  }
});
