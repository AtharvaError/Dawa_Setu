// The online half of the mixed-language test set: every case through the LIVE AI reader, the way each path uses it.
//   Website name box: matcher first; if any name is unknown, the AI rewrites the text and the matcher decides on its names.
//   Bhai chat: routeCheck(); if it offers the AI, readName() rules (brands rejected, no dropped parts) decide.
// Reports false greens (must be 0), dropped ingredients, dead ends, and writes docs/evaluation/mixed-language-results.md.
// Run: node scripts/eval/mixed-language.mjs [base-url]   (paced for the API's 10 requests/min limit)
import fs from 'node:fs';
import { makeMatcher, parseIngredients } from '../../shared/matcher.js';
import { intent, routeCheck, aiNamesOk } from '../../shared/routing.js';
import { CASES } from '../../tests/fixtures/mixed-cases.js';

const BASE = process.argv[2] || 'https://dawa-setu-two.vercel.app';
const j = f => JSON.parse(fs.readFileSync(new URL('../../data/build/' + f, import.meta.url), 'utf8'));
const m = makeMatcher({ banned: j('banned_fdc.json'), alerts: [], h2: j('schedule_h2.json'),
  nlem: j('nlem.json'), janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json') });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const level = (names, form) => m.checkCombo(names, form).level;

async function ai(text) {
  for (let tries = 0; tries < 3; tries++) {
    const r = await fetch(BASE + '/api/read-label', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
    if (r.status === 429) { await sleep(15000); continue; }
    return r.json().catch(() => ({}));
  }
  return {};
}

const rows = [];
for (const c of CASES) {
  const form = c.form ?? '', truth = level(c.names, form);
  const row = { ...c, truth };
  // Website path
  const local = m.checkCombo(parseIngredients(c.text), form);
  let res = null;
  const needAI = local.unknown.length > 0;
  const kind = intent(c.text, m.readLabelText(c.text).ingredients.length > 0 || /[\u0900-\u097F]/.test(c.text));
  const route = kind === 'check' ? routeCheck(m, c.text, true) : { action: 'refuse' };
  if (needAI || route.action === 'ai') { res = await ai(c.text); await sleep(6500); }
  row.ai = res?.ok ? { names: res.names, brand: res.brand } : res ? { error: res.error } : null;
  // Mirrors frontend/src/main.js: a typed brand stays in as a name the matcher can't verify.
  row.web = needAI ? (res?.ok && res.names?.length ? level(res.brand ? [...res.names, res.brand] : res.names, form) : 'unsure') : local.level;
  row.webBrand = needAI && res?.ok && !!res.brand;
  // Chat path (the chat asks the form question, which the person answers with c.form)
  if (c.dose) row.chat = kind === 'advice' ? 'refused' : 'NOT REFUSED';
  else if (kind !== 'check') row.chat = 'wrongly refused';
  else if (route.action === 'confirm') row.chat = level(route.names, form || route.form || '');
  else if (route.action === 'ai') {
    const names = res?.ok && !res.brand && Array.isArray(res.names) ? res.names : [];
    row.chat = aiNamesOk(m, names, route.parts) ? level(names, form || route.form || '') : 'cannot verify';
  } else row.chat = route.action === 'cannot' ? 'cannot verify' : 'asks to retype';
  const got = new Set((res?.names ?? []).map(n => m.norm(n)));
  row.dropped = res?.ok ? c.names.filter(n => !got.has(m.norm(n))) : [];
  rows.push(row);
  console.log(`${c.group.padEnd(9)} ${c.text.slice(0, 46).padEnd(46)} truth=${truth.padEnd(10)} web=${String(row.web).padEnd(10)} chat=${row.chat}${row.dropped.length ? '  dropped=' + row.dropped : ''}`);
}

const isGreen = l => l === 'clear';
const fg = rows.filter(r => !r.dose && !isGreen(r.truth) && (isGreen(r.web) || isGreen(r.chat)));
const right = p => rows.filter(r => !r.dose && r[p] === r.truth).length;
const checks = rows.filter(r => !r.dose).length;
const deadEnds = rows.filter(r => !r.dose && ['cannot verify', 'asks to retype', 'unsure'].includes(r.chat)).length;
const summary = [
  `Cases: ${rows.length} (${checks} checks, ${rows.length - checks} dose questions)`,
  `False greens: ${fg.length}${fg.length ? ' -> ' + fg.map(r => r.text).join(' | ') : ''}`,
  `Website name box: exact verdict ${right('web')}/${checks}; the rest said "not sure"`,
  `Bhai chat: exact verdict ${right('chat')}/${checks}; dead ends (cannot verify / retype) ${deadEnds}`,
  `Dose questions refused: ${rows.filter(r => r.dose && r.chat === 'refused').length}/${rows.length - checks}`,
  `AI dropped an ingredient: ${rows.filter(r => r.dropped.length).length} cases`,
];
console.log('\n' + summary.join('\n'));
const md = `# Mixed-language test set: results\n\nRun ${new Date().toISOString().slice(0, 16)} UTC against ${BASE} with \`node scripts/eval/mixed-language.mjs\`. ` +
  `Cases are in [tests/fixtures/mixed-cases.js](../../tests/fixtures/mixed-cases.js); the true verdict is the matcher on the clean names.\n\n` +
  summary.map(s => '- ' + s).join('\n') + '\n\n| Group | Input | True | Website | Chat | AI read | \n|---|---|---|---|---|---|\n' +
  rows.map(r => `| ${r.group} | ${r.text} | ${r.truth} | ${r.web} | ${r.chat} | ${r.ai ? (r.ai.names ?? []).join(' + ') + (r.ai.brand ? ` (brand: ${r.ai.brand})` : '') + (r.ai.error ? r.ai.error : '') : '(not needed)'} |`).join('\n') + '\n';
fs.writeFileSync(new URL('../../docs/evaluation/mixed-language-results.md', import.meta.url), md);
process.exitCode = fg.length ? 1 : 0;
