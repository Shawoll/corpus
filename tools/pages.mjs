#!/usr/bin/env node
// Plain pages for search engines and readers: `node tools/pages.mjs` from the repository root (Node 22+, no packages).
// The app is one page whose routes live in the URL hash (#/r/knee), which search engines don't index. This writes one
// static page per body area, structure and group, in every finished language, plus a page that lists them all and a
// sitemap.xml:
//   <lang>/index.html            every area and structure, linked
//   <lang>/pain/<region>.html    a "Where does it hurt?" area
//   <lang>/anatomy/<id>.html     a structure or joint (both sides on one page)
//   <lang>/group/<id>.html       a group
//   <lang>/exercise/<id>.html    an exercise (its text; the motion plays only in the app)
// Each page's text is the app's own panel (js/panel.js), rendered here with its buttons turned into links between the
// pages, and it links to the same place on the interactive map. Rerun it after changing data/, locales/ or panel.js;
// `node tools/pages.mjs --check` (run by CI) exits 1 when the pages on disk are out of date.
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { Graph } from '../js/graph.js';
import { forSex } from '../js/sex.js';
import { createT, forLang, loadLang, localizeManifest } from '../js/i18n.js';
import { createPanel, REGION_GROUPS } from '../js/panel.js';

const root = new URL('../', import.meta.url);
const json = async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8'));
const check = process.argv.includes('--check');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// a description: whole words, at most n characters
const clip = (s, n = 158) => {
  const x = String(s || '').replace(/\s+/g, ' ').trim();
  if (x.length <= n) return x;
  const cut = x.slice(0, n - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 20)).replace(/[\s,;:.–-]+$/, '')}…`;
};

const manifest = await json('data/manifest.json');
const SITE = manifest.site;
if (!/^https:\/\/.+\/$/.test(SITE || '')) throw new Error('data/manifest.json needs "site": the address the app is served at, ending in /');
const layers = await Promise.all(manifest.layers.map(async (l) => ({ ...l, data: await json(l.data) })));
const links = (await Promise.all((manifest.links || []).map(json))).flatMap((f) => f.links || []);
const regions = manifest.regions ? await json(manifest.regions.data) : { regions: [] };
const exercises = manifest.exercises ? await json(manifest.exercises.data) : null;
const rawEn = { layers, links, linkTypes: manifest.linkTypes, regions, ...(exercises ? { exercises } : {}) };
const sexes = (manifest.sexes?.length ? manifest.sexes : [{ id: 'none' }]).map((s) => s.id);
// drafts aren't offered to browsers, so they get no pages either
const languages = (manifest.languages?.length ? manifest.languages : [{ id: 'en' }]).filter((L) => !L.draft);
const enUi = languages[0]?.ui ? await json(languages[0].ui) : {};
const LOCALE = { en: 'en_GB', sk: 'sk_SK' };

// the kinds of page: their folder and the app's route for one
const KINDS = {
  anatomy: (id) => `#/s/${encodeURIComponent(id)}`,
  group: (id) => `#/g/${encodeURIComponent(id)}`,
  pain: (id) => `#/r/${encodeURIComponent(id)}`,
  exercise: (id) => `#/x/${encodeURIComponent(id)}`,
};
const pagePath = (kind, id) => (kind ? `${kind}/${id}.html` : 'index.html');

// The panel's buttons as links: base is the way from the page to its language's folder ('' or '../').
// A range chip ("Ribs 1–12") is shown as its chips, and the side switch (right / left / both) is left out.
function linkify(html, base) {
  const href = (nav) => {
    const [kind, id] = nav.split('/');
    const id2 = id && decodeURIComponent(id);
    if (kind === 's') return `${base}${pagePath('anatomy', id2)}`;
    if (kind === 'g') return `${base}${pagePath('group', id2)}`;
    if (kind === 'r') return `${base}${pagePath('pain', id2)}`;
    if (kind === 'x') return `${base}${pagePath('exercise', id2)}`;
    if (kind === 'hurt') return `${base}index.html#pain`;
    if (kind === 'exercises') return `${base}index.html#exercises`;
    return `${base}index.html`;
  };
  let out = html
    .replace(/<div class="side-switch">[\s\S]*?<\/div>(?:<p class="side-note">[\s\S]*?<\/p>)?<\/div>/g, '')
    .replace(/<button class="chip chip-range"[^>]*>[\s\S]*?<\/button><span class="chips-more" hidden>/g, '<span class="chips-more">')
    .replace(/<button((?:\s+[a-z-]+(?:="[^"]*")?)*?)\s+data-nav="([^"]*)"((?:\s+[a-z-]+(?:="[^"]*")?)*)>([\s\S]*?)<\/button>/g, (m, a, nav, b, inner) => {
      const cls = /\sclass="([^"]*)"/.exec(a + b);
      return `<a${cls ? ` class="${cls[1]}"` : ''} href="${esc(href(nav))}">${inner}</a>`;
    })
    .replace(/\s+data-r?keys="[^"]*"/g, '')
    // a page holds both sides, so "Femur (right)" and "Femur (left)" are one link: keep the first, without its side
    .replace(/<div class="chips">([\s\S]*?)<\/div>/g, (m, list) => {
      const seen = new Map();
      for (const a of list.matchAll(/<a [^>]*href="([^"]*)"[^>]*>[\s\S]*?<\/a>/g)) seen.set(a[1], (seen.get(a[1]) || 0) + 1);
      const done = new Set();
      return `<div class="chips">${list.replace(/<a [^>]*href="([^"]*)"[^>]*>[\s\S]*?<\/a>/g, (a, h) => {
        if (seen.get(h) < 2) return a;
        if (done.has(h)) return '';
        done.add(h);
        return a.replace(/<span class="side">[\s\S]*?<\/span>/, '');
      })}</div>`;
    });
  if (/<button\b|data-nav=/.test(out)) throw new Error(`a panel button with no link on a page:\n${/<button[^>]*>/.exec(out)?.[0]}`);
  // the page's heading
  out = out.replace(/<h2 class="title">([\s\S]*?)<\/h2>/, '<h1 class="title">$1</h1>');
  return out;
}

// One language: { path → html } for its pages
async function pagesFor(L) {
  const lang = L.id === languages[0].id ? null : await loadLang(manifest, L.id, json);
  const t = createT(lang?.ui, enUi, L.id);
  const man = localizeManifest(manifest, lang?.manifest);
  const raw = forLang(rawEn, lang);
  const graphs = sexes.map((sex) => ({ sex, graph: new Graph({ ...forSex(raw, sex), t }) }));
  const panels = new Map(graphs.map(({ sex, graph }) => [sex, createPanel(graph, t, manifest.reading)]));
  const render = (sex, route) => panels.get(sex).render({ route, sex, view: 'anterior', mirror: false });
  // what exists for some sex: [{ sex, graph }] that have it (the first is Not set's when it has it)
  const holders = (has) => graphs.filter(({ graph }) => has(graph));

  const files = new Map();
  const page = ({ kind, id, title, desc, body, route }) => {
    const path = pagePath(kind, id);
    const base = kind ? '../' : '';
    const top = `${base}../`;
    const app = `${top}?lang=${L.id}${route}`;
    const alt = languages.map((x) => `<link rel="alternate" hreflang="${x.id}" href="${esc(`${SITE}${x.id}/${path}`)}">`).join('\n  ');
    const langNav = languages.length < 2 ? '' : `<nav class="page-langs" aria-label="${t.html('page.languages')}">${languages.map((x) => (x.id === L.id
      ? `<span aria-current="page" lang="${x.id}">${esc(x.name)}</span>`
      : `<a href="${esc(`${top}${x.id}/${path}`)}" hreflang="${x.id}" lang="${x.id}">${esc(x.name)}</a>`)).join('')}</nav>`;
    files.set(`${L.id}/${path}`, `<!doctype html>
<html lang="${L.id}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)} · Corpus</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${esc(`${SITE}${L.id}/${path}`)}">
  ${alt}
  <link rel="alternate" hreflang="x-default" href="${esc(`${SITE}${languages[0].id}/${path}`)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Corpus">
  <meta property="og:locale" content="${LOCALE[L.id] || L.id}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${esc(`${SITE}${L.id}/${path}`)}">
  <meta property="og:image" content="${esc(`${SITE}assets/social.png`)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#f3eee4" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#121417" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="${top}assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${top}css/base.css">
  <link rel="stylesheet" href="${top}css/app.css">
  <link rel="stylesheet" href="${top}css/page.css">
</head>
<body class="page">
  <a class="skip" href="#content">${t.html('page.skip')}</a>
  <header class="page-top">
    <a class="brand" href="${esc(`${top}?lang=${L.id}`)}"><span class="brand-name">Corpus</span><span class="brand-sub">${t.html('app.tagline')}</span></a>
    ${langNav}
  </header>
  <main id="content" class="page-main">
    <p class="page-open"><a href="${esc(app)}">${t.html(kind === 'exercise' ? 'page.openExercise' : kind ? 'page.open' : 'page.openHome')}<span aria-hidden="true"> →</span></a></p>
    <div class="panel-inner">${linkify(body, base)}</div>
  </main>
  <footer class="page-foot">
    <a href="${base}index.html">${t.html('page.allPages')}</a>
    <a href="${esc(`${top}?lang=${L.id}`)}">${t.html('page.openHome')}</a>
  </footer>
</body>
</html>
`);
    return path;
  };
  // the panel's HTML without its wrapper
  const inner = (html) => html.replace(/^<div class="panel-inner">/, '').replace(/<\/div>$/, '');

  // structures and joints: Not set's version when there is one, else each sex's (the breast has a female and a male)
  const nodeIds = [...new Set(graphs.flatMap(({ graph }) => [...graph.nodes.keys()]))];
  for (const id of nodeIds) {
    const hs = holders((g) => g.node(id));
    const use = hs[0].sex === sexes[0] ? [hs[0]] : hs;
    const n = use[0].graph.node(id);
    page({
      kind: 'anatomy', id, route: KINDS.anatomy(id),
      title: t('page.title.structure', { name: n.name }),
      desc: clip(n.summary || n.location || t('page.desc.group', { name: n.name })),
      // more than one version (the breast): each title says whose
      body: use.map(({ sex }) => inner(render(sex, { view: 'node', id }))
        .replace(/(<h2 class="title">[\s\S]*?)<\/h2>/, (m, a) => (use.length > 1 ? `${a}<span class="sex-tag">${esc(t(`sex.${sex}`))}</span></h2>` : m)))
        .join('<hr class="page-split">'),
    });
  }
  const groupIds = [...new Set(graphs.flatMap(({ graph }) => [...graph.groups.keys()]))];
  for (const id of groupIds) {
    const { sex, graph } = holders((g) => g.group(id))[0];
    const g = graph.group(id);
    page({
      kind: 'group', id, route: KINDS.group(id),
      title: t('page.title.group', { name: g.name }),
      desc: clip(g.summary || t('page.desc.group', { name: g.name })),
      body: inner(render(sex, { view: 'group', id })),
    });
  }
  const regionIds = [...new Set(graphs.flatMap(({ graph }) => [...graph.regions.keys()]))];
  for (const id of regionIds) {
    const { sex, graph } = holders((g) => g.regions.get(id))[0];
    const r = graph.regions.get(id);
    // as many of the first causes as fit in a description
    const titles = r.causes.filter((c) => !c.sex).map((c) => c.title);
    const descs = [3, 2, 1].map((k) => t('page.desc.area', { name: r.name, causes: titles.slice(0, k).join(' · ') }));
    page({
      kind: 'pain', id, route: KINDS.pain(id),
      title: t('page.title.area', { name: r.name }),
      desc: clip(descs.find((d) => d.length <= 160) || descs[2]),
      body: inner(render(sex, { view: 'region', id })),
    });
  }

  // exercises: the text of each (the panel leaves the player out with no player given)
  const exerciseIds = [...new Set(graphs.flatMap(({ graph }) => [...graph.exercises.keys()]))];
  for (const id of exerciseIds) {
    const { sex, graph } = holders((g) => g.exercises.has(id))[0];
    const x = graph.exercises.get(id);
    page({
      kind: 'exercise', id, route: KINDS.exercise(id),
      title: t('page.title.exercise', { name: x.name }),
      desc: clip(x.summary),
      body: inner(render(sex, { view: 'exercise', id })),
    });
  }

  // the list of every page: the areas, the exercises, then each layer's groups with their structures, then its joints
  const chip = (kind, id, name) => `<a class="chip" href="${esc(pagePath(kind, id))}">${esc(name)}</a>`;
  const first = (get) => graphs.map(({ graph }) => get(graph)).find(Boolean);
  const neutral = graphs[0].graph;
  let body = `<h1 class="title">${t.html('page.title.index')}</h1><p class="summary">${t.html('page.indexLede')}</p>`;
  body += `<p class="home-note" role="note"><b>${t.html('home.notDiagnostic')}</b> ${esc(neutral.regionsData.disclaimer || t('panel.disclaimerFallback'))} ${esc(neutral.regionsData.emergency || '')}</p>`;
  const areas = REGION_GROUPS.map(([gid, ids]) => {
    const items = ids.filter((id) => first((g) => g.regions.get(id)));
    return items.length ? `<div><h4>${t.html(`regionGroup.${gid}`)}</h4><div class="chips">${items.map((id) => chip('pain', id, first((g) => g.regions.get(id)).name)).join('')}</div></div>` : '';
  }).join('');
  body += `<h2 class="page-h2" id="pain">${t.html('region.hurt')}</h2><div class="region-list">${areas}</div>`;
  if (exerciseIds.length) {
    const xs = [...neutral.exerciseGroups.values()].map((g) => {
      const items = exerciseIds.filter((id) => first((gr) => gr.exercises.get(id))?.group === g.id);
      return items.length ? `<div><h4>${esc(g.name)}</h4><div class="chips">${items.map((id) => chip('exercise', id, first((gr) => gr.exercises.get(id)).name)).join('')}</div></div>` : '';
    }).join('');
    body += `<h2 class="page-h2" id="exercises">${t.html('exercise.title')}</h2><div class="region-list">${xs}</div>`;
  }
  body += `<h2 class="page-h2">${t.html('page.anatomy')}</h2>`;
  // the layers in Browse's order (the top of the drawing first); a group that exists for one sex only says which
  const sexOf = (gid) => { const hs = holders((g) => g.group(gid)); return hs[0].sex === sexes[0] ? '' : hs.length === 1 ? hs[0].sex : ''; };
  for (const ly of [...man.layers].reverse()) {
    const gids = groupIds.filter((id) => first((g) => g.group(id))?.layer === ly.id);
    const members = (gid) => [...new Set(graphs.flatMap(({ graph }) => graph.group(gid)?.members || []))];
    const grouped = new Set(gids.flatMap(members));
    const loose = nodeIds.filter((id) => { const n = first((g) => g.node(id)); return n.layer === ly.id && n.type !== 'joint' && !grouped.has(id); });
    const joints = nodeIds.filter((id) => { const n = first((g) => g.node(id)); return n.layer === ly.id && n.type === 'joint'; });
    const chipsOf = (ids) => (ids.length ? `<div class="chips">${ids.map((id) => chip('anatomy', id, first((g) => g.node(id)).name)).join('')}</div>` : '');
    let h = gids.map((gid) => `<div class="page-group"><h4><a href="${esc(pagePath('group', gid))}">${esc(first((g) => g.group(gid)).name)}</a>${sexOf(gid) ? `<span class="sex-tag">${esc(t(`sex.${sexOf(gid)}`))}</span>` : ''}</h4>${chipsOf(members(gid))}</div>`).join('');
    if (loose.length) h += `<div class="page-group">${chipsOf(loose)}</div>`;
    if (joints.length) h += `<div class="page-group"><h4>${t.html('browse.joints')}</h4>${chipsOf(joints)}</div>`;
    if (h) body += `<section class="section"><h3><span>${esc(ly.name)}</span></h3>${h}</section>`;
  }
  body += `<p class="disclaimer">${esc(neutral.regionsData.disclaimer || t('panel.disclaimerFallback'))} ${esc(neutral.regionsData.emergency || '')}</p>`;
  page({ kind: null, id: null, route: '#/', title: t('page.title.index'), desc: clip(t('page.desc.index')), body });
  return files;
}

const files = new Map();
for (const L of languages) for (const [p, html] of await pagesFor(L)) files.set(p, html);
const urls = [SITE, ...[...files.keys()].sort().map((p) => `${SITE}${p}`)];
files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}
</urlset>
`);

// the pages on disk: every .html under each language's folder
const onDisk = async () => {
  const out = [];
  for (const L of languages) {
    const walk = async (dir) => {
      let ents;
      try { ents = await readdir(new URL(dir, root), { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (e.isDirectory()) await walk(`${dir}${e.name}/`);
        else if (e.name.endsWith('.html')) out.push(`${dir}${e.name}`);
      }
    };
    await walk(`${L.id}/`);
  }
  return out;
};
const existing = await onDisk();
const stale = existing.filter((p) => !files.has(p));
if (check) {
  const problems = [...stale.map((p) => `${p}: no longer a page (remove it)`)];
  for (const [p, html] of files) {
    const cur = await readFile(new URL(p, root), 'utf8').catch(() => null);
    if (cur == null) problems.push(`${p}: missing`);
    else if (cur !== html) problems.push(`${p}: out of date`);
  }
  console.log(`[Corpus] pages: ${files.size - 1} pages + sitemap · ${problems.length ? `${problems.length} out of date (run node tools/pages.mjs)` : 'up to date'}`);
  for (const p of problems.slice(0, 20)) console.log(`  - ${p}`);
  if (problems.length > 20) console.log(`  … and ${problems.length - 20} more`);
  process.exit(problems.length ? 1 : 0);
}
let wrote = 0;
for (const [p, html] of files) {
  const url = new URL(p, root);
  const cur = await readFile(url, 'utf8').catch(() => null);
  if (cur === html) continue;
  await mkdir(new URL('./', url), { recursive: true });
  await writeFile(url, html);
  wrote++;
}
for (const p of stale) await rm(new URL(p, root));
console.log(`[Corpus] pages: ${files.size - 1} pages + sitemap · ${wrote} written · ${stale.length} removed`);
