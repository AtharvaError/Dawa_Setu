// Scores the messy-photo reads saved by scripts/eval/messy-photos.browser.js (tests/fixtures/photo-reads.json) with the site's own rules:
// an unreadable photo shows "blurry", otherwise the matcher decides on the names the AI read. Writes docs/evaluation/messy-photo-results.md.
import fs from 'node:fs';
import { makeMatcher } from '../../shared/matcher.js';
const j = f => JSON.parse(fs.readFileSync(new URL('../../data/build/' + f, import.meta.url), 'utf8'));
const m = makeMatcher({ banned: j('banned_fdc.json'), alerts: [], h2: j('schedule_h2.json'), nlem: j('nlem.json'), janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json') });
const rows = JSON.parse(fs.readFileSync(new URL('../../tests/fixtures/photo-reads.json', import.meta.url), 'utf8'));
const out = rows.map(r => {
  const truth = m.checkCombo(r.truthNames, r.form).level;
  const names = (r.label?.ingredients ?? []).map(i => i.name);
  // Mirrors frontend/src/main.js readShots(): a list cut off by the photo keeps a placeholder the matcher can't verify.
  const judged = r.label?.complete === false && names.length ? [...names, '(part not in the photo)'] : names;
  const shown = !r.label ? 'error' : r.label.legible === false ? 'blurry' : !names.length ? 'nothing read' : m.checkCombo(judged, r.label.form || '').level;
  const dropped = r.truthNames.filter(n => !names.some(x => m.norm(x) === n));
  return { ...r, truth, names, shown, dropped };
});
const fg = out.filter(r => r.truth !== 'clear' && r.shown === 'clear');
const cutFlagged = out.filter(r => r.label?.complete === false).length;
const right = out.filter(r => r.shown === r.truth).length;
const summary = [`Photos: ${out.length}`, `False greens: ${fg.length}${fg.length ? ' -> ' + fg.map(r => r.pack + '/' + r.spoil).join(', ') : ''}`,
  `Exact verdict: ${right}/${out.length}`, `Said "blurry" or read nothing: ${out.filter(r => ['blurry', 'nothing read'].includes(r.shown)).length}`,
  `Marked "list cut off" by the AI: ${cutFlagged}`, `Read with an ingredient missing: ${out.filter(r => r.label?.legible !== false && r.names.length && r.dropped.length).length}`];
console.log(summary.join('\n'));
fs.writeFileSync(new URL('../../docs/evaluation/messy-photo-results.md', import.meta.url), `# Messy-photo check: results\n\nSynthetic pack labels (scripts/eval/messy-photos.browser.js) read by the live AI reader, scored by \`node scripts/eval/messy-photos.mjs\`.\n\n` +
  summary.map(s => '- ' + s).join('\n') + '\n\n| Pack | Photo | True | Shown | AI read | Missing |\n|---|---|---|---|---|---|\n' +
  out.map(r => `| ${r.pack} | ${r.spoil} | ${r.truth} | ${r.shown} | ${r.names.join(' + ')} | ${r.dropped.join(', ')} |`).join('\n') + '\n');
process.exitCode = fg.length ? 1 : 0;
