// One short SMS for a verdict, from the same matcher as the website. No links and no long text: Devanagari SMS parts hold
// only 70 characters, and a feature phone shows plain text only. Used by api/sms.js (incoming SMS) and the web "Send by SMS" button.
import { T, FDA, ddmmyyyy } from './strings.js';

// The reply language comes from the message: a language name switches it, Hindi or Hinglish words pick Hindi, else Marathi.
// ponytail: no per-number memory, so every SMS is judged on its own; add a KV store if people ask for a sticky language.
export function smsLang(text) {
  if (/english|इंग्रजी|अंग्रेज़ी|अंग्रेजी/i.test(text)) return 'en';
  if (/marathi|मराठी/i.test(text)) return 'mr';
  if (/hindi|हिंदी|हिन्दी|(^|[\s,?])(kya|hai|nahi|nahin|aur|है|क्या|नहीं|और)(?=$|[\s,?।])/i.test(text)) return 'hi';
  return 'mr';
}

export function smsVerdict(m, lang, { names = [], form = '', batch = '', maker = '', brands = [] } = {}) {
  const t = k => T[lang][k] ?? T.en[k];
  const out = ['Dawa Setu'];
  if (batch) {
    const r = m.checkBatch(batch, maker);
    const a = r.hits[0]?.alert; // strongest first
    out.push(`${t(r.level === 'alert' ? a.type : r.level)}: ${batch}`);
    out.push(a ? `${a.product} · CDSCO ${a.month}\n${t('next1')} FDA ${FDA.num}` : t('smsBatchNone'));
  } else if (names.length) {
    const r = m.checkCombo(names, form);
    for (const b of [...brands, ...r.brands]) out.push(`${b.typed} = ${b.ingredients.join(' + ')} (NPPA)`); // a brand read from NPPA's list
    out.push(`${t(r.level)}: ${[...r.input, ...(r.unknown || [])].join(' + ')}${form ? ' · ' + form : ''}`);
    const h = r.hits.find(x => x.level === r.level)?.row;
    if (h) out.push(`${h.notice}, ${ddmmyyyy(h.date)}`);
    const forms = form ? [] : [...new Set(r.hits.filter(x => x.match === 'other_form').map(x => x.row.form))];
    if (forms.length) out.push(t('smsForm').replace('{f}', forms.slice(0, 3).join(' / ')));
    if (r.level === 'banned') out.push(`${t('next1')} FDA ${FDA.num}`);
    if (r.level === 'unsure') out.push(t('smsUnsure'));
    if (r.level === 'clear') out.push(t('smsClear'));
  } else out.push(t('smsHelp'));
  return out.join('\n');
}

// SMS parts the carrier will bill: 160 / 153 characters in plain Latin text, 70 / 67 once any Devanagari is in it.
export function smsParts(text) {
  const [one, many] = /^[\x20-\x7e\n]*$/.test(text) ? [160, 153] : [70, 67];
  return text.length <= one ? 1 : Math.ceil(text.length / many);
}
