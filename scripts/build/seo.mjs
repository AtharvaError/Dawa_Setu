// Build-time SEO/AEO, used by vite.config.js. Nothing here is hand-written medical fact: every FAQ answer is the site's own
// matcher run on the official lists at build time, so the page, its structured data and llms.txt can't disagree with a verdict.
import fs from 'node:fs';
import { makeMatcher } from '../../shared/matcher.js';
import { T } from '../../shared/strings.js';

export const SITE = 'https://dawa-setu-two.vercel.app';
const j = f => JSON.parse(fs.readFileSync(new URL('../../data/build/' + f, import.meta.url), 'utf8'));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = s => s.length > 170 ? s.slice(0, 170).replace(/\s+\S*$/, '') + '…' : s;
const dmy = d => d.split('-').reverse().join('.');

// How fresh the data is: the download date in data/SOURCES.md and the newest month in the batch alerts.
export function dataDates() {
  const M = 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC', mm = s => String(M.indexOf(s.toUpperCase()) / 3 + 1).padStart(2, '0');
  const [, d, mon, y] = fs.readFileSync(new URL('../../data/SOURCES.md', import.meta.url), 'utf8').match(/downloaded (\d{1,2}) (\w{3}) (\d{4})/);
  const alerts = j('alerts.json').map(a => /^([A-Za-z]{3})-(\d{4})$/.exec(a.month)).filter(Boolean).map(([, m, yy]) => `${yy}-${mm(m)}`).sort().at(-1);
  return { lists: `${y}-${mm(mon)}-${d.padStart(2, '0')}`, alerts };
}

// Questions people actually ask; the answers come from the lists.
const ASK = [
  { names: ['nimesulide', 'paracetamol'], form: 'dispersible tablets', q: 'Is Nimesulide + Paracetamol banned in India?' },
  { names: ['aceclofenac', 'paracetamol', 'rabeprazole'], form: '', q: 'Is Aceclofenac + Paracetamol + Rabeprazole banned in India?' },
  { names: ['chlorpheniramine', 'phenylephrine'], form: '', q: 'Is Chlorpheniramine + Phenylephrine cold medicine banned in India?' },
  { names: ['analgin'], form: '', q: 'Is Analgin (metamizole) banned in India?' },
  { names: ['paracetamol'], form: '', q: 'Is Paracetamol banned in India?' },
];
const SAY = { banned: 'Yes. It is banned', restricted: 'It is restricted, not fully banned', stayed: 'A ban was issued but a court has stayed it' };

export function faq() {
  const banned = j('banned_fdc.json');
  const m = makeMatcher({ banned, alerts: [], h2: j('schedule_h2.json'), nlem: j('nlem.json'), janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json') });
  const items = ASK.map(({ names, form, q }) => {
    const r = m.checkCombo(names, form), h = r.hits.find(x => x.level === r.level)?.row;
    if (r.level === 'clear') {
      const n = banned.filter(x => x.status === 'banned' && x.ingredients.length > 1 && x.ingredients.some(i => m.norm(i) === names[0])).length;
      return { q, level: r.level, a: `No. ${names[0][0].toUpperCase() + names[0].slice(1)} on its own is not on the Government of India ban lists. ${n} fixed-dose combinations that contain it are banned, so check every ingredient printed on the pack.` };
    }
    return { q, level: r.level, a: `${SAY[r.level] ?? 'It is on a government list'}: "${h.text}"${h.condition ? ` (${short(h.condition.replace(/^the following condition, that /i, ''))})` : ''}, by ${h.notice} dated ${dmy(h.date)}, Gazette of India (CDSCO).` };
  });
  items.push({ q: 'How do I check if a medicine is banned or fake in India?', level: 'how',
    a: 'Open Dawa Setu, photograph the pack or type the ingredients printed on it, or enter the batch number. It checks the CDSCO banned-drug list and Section 26A gazettes, and the monthly CDSCO fake and failed-batch alerts, and shows the government order behind the answer. Free, no login, in Marathi, Hindi and English, and it works offline.' });
  return items;
}

// index.html: Marathi text filled in (the default language), so the page reads before any script runs; then the FAQ.
export function transformHtml(html) {
  const items = faq();
  html = html.replace(/(<([a-z0-9]+)\b[^>]*\bdata-t="([^"]+)"[^>]*>)(<\/\2>)/g, (all, open, tag, key, close) =>
    T.mr[key] == null ? all : open + esc(T.mr[key]) + close);
  html = html.replace(/(<img\b[^>]*\bdata-alt="([^"]+)")/g, (all, open, key) => /\balt=/.test(open) || T.mr[key] == null ? all : `${open} alt="${esc(T.mr[key])}"`);
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebApplication', name: 'Dawa Setu (दवा सेतू)', url: SITE + '/', applicationCategory: 'HealthApplication', operatingSystem: 'Any (web, Android)',
      inLanguage: ['mr', 'hi', 'en'], isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      description: 'Checks whether a medicine is banned, restricted or under a fake or failed-batch alert, using official Government of India lists (CDSCO, Gazette of India).' },
    { '@type': 'FAQPage', mainEntity: items.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ] };
  html = html.replace('</head>', `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n</head>`);
  return html.replace('<!--FAQ-->', items.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n          '));
}

export const llms = () => `# Dawa Setu (दवा सेतू)

> Free web app that tells a person in India whether a medicine is banned, restricted, or under a fake or failed-batch alert, using only official Government of India lists. Marathi, Hindi and English. Works offline. No login, and nothing the user types or photographs is stored.

- Site: ${SITE}/
- Sources: CDSCO banned-drug list and Section 26A gazettes (1983-2026), CDSCO monthly not-of-standard-quality and spurious-drug alerts, Schedule H2, NLEM 2022, PMBI Jan Aushadhi price list.
- How a verdict is made: an AI only reads the text on the pack or fixes spelling; the verdict comes from matching ingredients against the lists, and every answer cites the government order. Unknown names get "not sure", never "safe".
- It does not give dose or treatment advice.
- Data freshness: lists downloaded ${dataDates().lists}; newest batch alert month ${dataDates().alerts}.

## Common questions (answers generated from the lists at build time)

${faq().map(f => `### ${f.q}\n${f.a}`).join('\n\n')}
`;
