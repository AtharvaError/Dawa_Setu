// SMS without a business account: a spare Android phone with a normal SIM runs "SMS Gateway for Android" (open source,
// cloud mode). The phone posts each incoming SMS here, signed; the reply goes back out through the same phone and SIM.
// Works from any phone, including a ₹1,000 keypad phone. Same matcher and verdicts as the website (shared/sms.js).
// Env: SMS_WEBHOOK_KEY (the app's webhook signing key), SMS_GATEWAY_USER, SMS_GATEWAY_PASS, optional SMS_GATEWAY_URL.
// Privacy: the sender's number is used only to send the reply. Nothing typed, and no number, is stored or logged.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { makeMatcher } from '../shared/matcher.js';
import { smsLang, smsVerdict } from '../shared/sms.js';
import { T } from '../shared/strings.js';
import { readText } from './read-label.js';
import { routeCheck, aiRead } from '../shared/routing.js';
import banned from '../data/build/banned_fdc.json' with { type: 'json' };
import h2 from '../data/build/schedule_h2.json' with { type: 'json' };
import nlem from '../data/build/nlem.json' with { type: 'json' };
import janAushadhi from '../data/build/jan_aushadhi.json' with { type: 'json' };
import synonyms from '../data/build/synonyms.json' with { type: 'json' };
import brands from '../data/build/brands.json' with { type: 'json' };

let matcher = null;
const getMatcher = async () => matcher ??= makeMatcher({
  banned, h2, nlem, janAushadhi, synonyms, brands,
  alerts: (await import('../data/build/alerts.json', { with: { type: 'json' } })).default,
});

// One SMS in, one short SMS out. Typed names are read the same way as in the Bhai chat: known names straight to the
// matcher, misspelt or Devanagari ones through the AI name reader (never with a phone number in them), and a name nobody
// can confirm (a brand like Crocin) ends at "not sure", never at "safe".
const GREETING = /^\s*(hi|hii|hello|help|start|namaste|marathi|hindi|english|नमस्कार|नमस्ते|मराठी|हिंदी|हिन्दी|\?)\s*$/i;
export async function smsReply(text) {
  const m = await getMatcher(), lang = smsLang(text);
  // "... english": the language word picks the reply language and is not part of a medicine name
  text = text.replace(/\b(english|marathi|hindi)\b|इंग्रजी|अंग्रेज़ी|अंग्रेजी|मराठी|हिंदी|हिन्दी/gi, ' ').replace(/\s+/g, ' ').trim() || text;
  const found = m.readLabelText(text);
  if (found.batch) return smsVerdict(m, lang, { batch: found.batch, maker: found.manufacturer || '' });
  if (GREETING.test(text) || !/\p{L}/u.test(text)) return smsVerdict(m, lang);
  const route = routeCheck(m, text, true);
  if (route.action === 'confirm') return smsVerdict(m, lang, { names: route.names, form: route.form || '', brands: route.brands });
  if (route.action === 'ai') {
    const r = await readText(text).catch(() => null);
    const ok = aiRead(m, r, route.parts);
    if (ok) return smsVerdict(m, lang, { names: ok.names, form: route.form || '', brands: ok.brands });
    if (r?.names?.length || r?.brand) return smsVerdict(m, lang, { names: [...(r.names || []), r.brand].filter(Boolean) });
  }
  return smsVerdict(m, lang, { names: route.parts || [text] }); // unknown words: "not sure", with how to send the composition
}

// A pack photo, already read by the AI label reader: the AI only reads the words, the verdict still comes from the lists.
export async function photoReply(label, caption = '') {
  const m = await getMatcher(), lang = smsLang(caption);
  const names = (label?.legible === false ? [] : label?.ingredients || []).map(i => i.name);
  const out = [];
  if (names.length) out.push(smsVerdict(m, lang, { names, form: label.form || '' }));
  if (label?.batch) out.push(smsVerdict(m, lang, { batch: label.batch, maker: label.manufacturer || '' }));
  if (!out.length) return `Dawa Setu\n${T[lang].unsure}\n${T[lang].smsUnsure}`; // unreadable photo: "not sure", type the composition
  return out.join('\n').replace(/\nDawa Setu\n/g, '\n\n'); // one header for both answers
}

export function validSmsSignature(raw, timestamp, signature, key, now = Date.now()) {
  if (!/^\d{9,11}$/.test(timestamp || '') || Math.abs(now / 1000 - Number(timestamp)) > 300) return false; // 5-minute replay window
  const want = createHmac('sha256', key).update(raw + timestamp).digest();
  const got = Buffer.from(/^[0-9a-f]+$/i.test(signature || '') ? signature : '', 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}

// Reply only to phone numbers, never to carrier, bank or OTP short codes ("VM-AIRTEL"): that wastes SMS and can loop.
export const isPhone = n => /^\+?\d{10,13}$/.test(n || '');

// ponytail: per-instance memory, so the cap is rough across Vercel instances. A shared KV store if anyone abuses it.
const recent = new Map();
export function allowed(num, now = Date.now()) {
  const list = (recent.get(num) || []).filter(t => now - t < 3600e3);
  if (list.length >= 10) return false; // 10 replies per number per hour: the SIM's daily SMS limit is the real budget
  recent.set(num, [...list, now]);
  return true;
}

export async function POST(request) {
  const { SMS_WEBHOOK_KEY: key, SMS_GATEWAY_USER: user, SMS_GATEWAY_PASS: pass } = process.env;
  if (!key || !user || !pass) return new Response('not configured', { status: 503 });
  const raw = await request.text();
  if (raw.length > 20_000 || !validSmsSignature(raw, request.headers.get('x-timestamp'), request.headers.get('x-signature'), key)) { console.warn('sms: bad signature (check SMS_WEBHOOK_KEY)'); return new Response('forbidden', { status: 403 }); }

  const { event, payload = {} } = JSON.parse(raw);
  const messages = event === 'sms:received' ? [payload] : event === 'sms:batch:received' ? payload.messages || [] : [];
  console.log('sms: received', messages.length, event); // counts only: never the number or the text
  // ponytail: no dedupe; if a reply takes too long the phone may retry and send a second copy. Add a seen-id store if it shows up.
  for (const msg of messages) {
    const from = msg.sender ?? msg.phoneNumber, text = String(msg.message || '').slice(0, 300);
    if (!isPhone(from) || !text.trim() || !allowed(from)) continue;
    const r = await fetch(process.env.SMS_GATEWAY_URL || 'https://api.sms-gate.app/3rdparty/v1/messages', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ textMessage: { text: await smsReply(text) }, phoneNumbers: [from] }),
    }).catch(() => null);
    if (!r?.ok) console.error('sms send failed', r?.status); // never log the number or the text
    else console.log('sms: reply sent');
  }
  return new Response('ok'); // 200 for every signed delivery, otherwise the phone keeps retrying for two days
}
