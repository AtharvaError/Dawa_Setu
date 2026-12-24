// SMS without a business account: a spare Android phone with a normal SIM runs "SMS Gateway for Android" (open source,
// cloud mode). The phone posts each incoming SMS here, signed; the reply goes back out through the same phone and SIM.
// Works from any phone, including a ₹1,000 keypad phone. Same matcher and verdicts as the website (shared/sms.js).
// Env: SMS_WEBHOOK_KEY (the app's webhook signing key), SMS_GATEWAY_USER, SMS_GATEWAY_PASS, optional SMS_GATEWAY_URL.
// Privacy: the sender's number is used only to send the reply. Nothing typed, and no number, is stored or logged.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { smsReply } from '../shared/bot.js';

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
  if (raw.length > 20_000 || !validSmsSignature(raw, request.headers.get('x-timestamp'), request.headers.get('x-signature'), key)) return new Response('forbidden', { status: 403 });

  const { event, payload = {} } = JSON.parse(raw);
  const messages = event === 'sms:received' ? [payload] : event === 'sms:batch:received' ? payload.messages || [] : [];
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
  }
  return new Response('ok'); // 200 for every signed delivery, otherwise the phone keeps retrying for two days
}
