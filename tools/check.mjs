#!/usr/bin/env node
// Headless version of the ?debug data check: `node tools/check.mjs` from the repository root (Node 22+, no packages).
// Builds the same graphs the app does (one per biological sex setting) and runs js/validate.js's checkAll() on them.
// Exits 1 if anything is wrong.
import { checkAll, checkLang } from '../js/validate.js';
import { loadAll } from './load.mjs';

const { langs: langInputs, ...input } = await loadAll();
const all = checkAll(input);
const langs = langInputs.map(checkLang);
const problems = [...all.problems, ...langs.flatMap((l) => l.problems)];
const summary = [all.summary.replace(/^\d+ issues?/, `${problems.length} issue${problems.length === 1 ? '' : 's'}`), ...langs.map((l) => l.summary)].join(' · ');
console.log(`[Corpus] data check: ${summary}`);
for (const p of problems) console.log(`  - ${p}`);
process.exit(problems.length ? 1 : 0);
