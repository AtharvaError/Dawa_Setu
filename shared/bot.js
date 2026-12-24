// WhatsApp bot brain: a text (ingredients / "Batch X") or a pack photo in, the same verdict as the web app out, as plain text.
// Used by api/whatsapp-meta.js. WhatsApp is paused until Meta unlocks the business portfolio (error 131031).
import { makeMatcher, parseIngredients } from './matcher.js';
import { RAW, FDA, T, ddmmyyyy } from './strings.js';
import { readLabel, readText } from '../api/read-label.js';
import { routeCheck, aiNamesOk } from '../web/bhai.js';
import { smsLang, smsVerdict } from './sms.js';
import banned from '../data/build/banned_fdc.json' with { type: 'json' };
import h2 from '../data/build/schedule_h2.json' with { type: 'json' };
import nlem from '../data/build/nlem.json' with { type: 'json' };
import janAushadhi from '../data/build/jan_aushadhi.json' with { type: 'json' };
import synonyms from '../data/build/synonyms.json' with { type: 'json' };

let matcher = null;
const getMatcher = async () => matcher ??= makeMatcher({
  banned, h2, nlem, janAushadhi, synonyms,
  alerts: (await import('../data/build/alerts.json', { with: { type: 'json' } })).default,
});

// One SMS in, one short SMS out. Typed names are read the same way as in the Bhai chat: known names straight to the
// matcher, misspelt or Devanagari ones through the AI name reader (never with a phone number in them), and a name nobody
// can confirm (a brand like Crocin) ends at "not sure", never at "safe".
const GREETING = /^\s*(hi|hii|hello|help|start|namaste|marathi|hindi|english|नमस्कार|नमस्ते|मराठी|हिंदी|हिन्दी|\?)\s*$/i;
export async function smsReply(text) {
  const m = await getMatcher(), lang = smsLang(text), found = m.readLabelText(text);
  if (found.batch) return smsVerdict(m, lang, { batch: found.batch, maker: found.manufacturer || '' });
  if (GREETING.test(text) || !/\p{L}/u.test(text)) return smsVerdict(m, lang);
  const route = routeCheck(m, text, true);
  if (route.action === 'confirm') return smsVerdict(m, lang, { names: route.names, form: route.form || '' });
  if (route.action === 'ai') {
    const r = await readText(text).catch(() => null);
    if (r?.names?.length && aiNamesOk(m, r.names, route.parts)) return smsVerdict(m, lang, { names: r.names, form: route.form || '' });
    if (r?.names?.length || r?.brand) return smsVerdict(m, lang, { names: [...(r.names || []), r.brand].filter(Boolean) });
  }
  return smsVerdict(m, lang, { names: route.parts || [text] }); // unknown words: "not sure", with how to send the composition
}

// ponytail: no per-user memory, so the language comes from the message itself (default Marathi); add a KV store if users ask.
export function pickLang(text) {
  if (/english|इंग्रजी|अंग्रेज़ी|अंग्रेजी/i.test(text)) return 'en';
  if (/hindi|हिंदी|हिन्दी/i.test(text)) return 'hi';
  return 'mr';
}

export function reply(m, lang, { ingredients = [], form = '', brand = '', batch = '', maker = '', note = '' }) {
  const t = k => T[lang][k] ?? T.en[k] ?? k;
  const out = note ? [note] : [];
  const nextSteps = () => out.push(`*${t('nextTitle')}*\n1. ${t('next1')}\n2. ${t('next2')}\n3. ${t('next3')}\n📞 ${t('callFda')}: ${FDA.num}\n${t('reportOnline')}: ${FDA.web}`);
  if (ingredients.length) {
    const r = m.checkCombo(ingredients, form);
    const hits = (r.level === 'banned' ? r.hits.filter(h => h.level === 'banned') : r.hits).slice(0, 3);
    out.push(`*${t(r.level)}*\n${t('say_' + r.level)}\n${t('youTyped')}: ${r.input.join(' + ')}${form ? ' · ' + form : ''}${r.unknown.length ? `\n${t('notKnown')}: ${r.unknown.join(', ')}` : ''}`);
    for (const h of hits) out.push(`• ${h.row.text}\n  ${h.row.notice} · ${ddmmyyyy(h.row.date)}${h.row.condition ? `\n  ${t('condition')}: ${h.row.condition}` : ''}`);
    if (hits[0]) out.push(`${t('readNotice')}: ${RAW + hits[0].row.source}`);
    if (r.level === 'banned') nextSteps();
    if (['banned', 'close', 'stayed'].includes(r.level)) {
      const alts = m.alternatives(r.input).filter(a => a.janAushadhi.length || a.nlem.length);
      if (alts.length) out.push(`*${t('altTitle')}*\n${t('altNote')}\n` + alts.map(a => `• ${a.ingredient}${a.nlem.length ? ' ✔ NLEM' : ''}${a.janAushadhi[0] ? ` — ${t('jaTag')}: ${a.janAushadhi[0].name} ₹${a.janAushadhi[0].mrp}` : ''}`).join('\n'));
    }
    const qr = brand && m.h2Check(brand);
    if (qr) out.push(`*${t('h2Title')}: ${qr.brand}*\n${t('h2Say')}`);
  }
  if (batch) {
    const r = m.checkBatch(batch, maker);
    const hits = [...r.hits].sort((a, b) => (b.makerMatch === true) - (a.makerMatch === true) || (b.alert.type === 'spurious') - (a.alert.type === 'spurious'));
    const kind = r.level === 'alert' ? hits[0].alert.type : r.level;
    out.push(`*${t(kind)}* (Batch ${batch})\n${t('say_' + kind)}`);
    for (const { alert: a } of hits.slice(0, 2)) out.push(`• ${a.product}\n  ${t('maker')}: ${a.maker}\n  ${t('lab')}: ${a.lab} · ${a.month}`);
    if (['alert', 'possible'].includes(r.level) && !out.some(s => s.startsWith(`*${t('nextTitle')}`))) nextSteps();
  }
  if (!ingredients.length && !batch) out.push(t('waHelp'));
  const text = out.join('\n\n');
  return text.length > 1500 ? text.slice(0, 1497) + '…' : text; // keep replies short on a phone screen (WhatsApp allows 4096)
}

// Message text (+ an optional photo loader) -> reply text.
export async function answer(text, loadImage = null) {
  const lang = pickLang(text);
  const m = await getMatcher();
  if (loadImage) {
    const image = await loadImage().catch(() => null);
    const read = image ? await readLabel(image, 11_000) : { error: 'no_image' };
    const label = read.label;
    const ingredients = (label?.ingredients || []).map(i => i.name);
    if (!label || label.legible === false || (!ingredients.length && !label.batch)) return T[lang].waNoRead;
    const note = `🤖 ${T[lang].waRead}: ${ingredients.join(' + ') || '—'}${label.batch ? ` · Batch ${label.batch}` : ''}\n${T[lang].waCheck}`;
    return reply(m, lang, { ingredients, form: label.form || '', brand: label.brand || '', batch: label.batch || '', maker: label.manufacturer || '', note });
  }
  const found = m.readLabelText(text);
  const ingredients = found.ingredients.length ? found.ingredients : (text.includes('+') ? parseIngredients(text) : []);
  return reply(m, lang, { ingredients, form: found.form || '', batch: found.batch || '', maker: found.manufacturer || '' });
}

// Bytes -> data URL for the label reader; WhatsApp photos are usually well under 1 MB.
export const toDataUrl = async (res, type) => {
  const bytes = res?.ok ? Buffer.from(await res.arrayBuffer()) : null;
  return bytes && bytes.length < 5_000_000 ? `data:${type};base64,${bytes.toString('base64')}` : null;
};
