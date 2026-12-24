// WhatsApp Cloud API (Meta) webhook: a text or a pack photo in, the same verdict as the SMS line and the website out.
// Env: META_APP_SECRET (signature check), META_ACCESS_TOKEN, META_PHONE_NUMBER_ID, META_VERIFY_TOKEN, optional META_GRAPH_VERSION.
// Privacy: the sender's number is used only to reply. Nothing typed, no photo and no number is stored or logged.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { smsReply, photoReply, allowed } from './sms.js';
import { readLabel } from './read-label.js';

const graph = path => `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || 'v25.0'}/${path}`;
const auth = () => ({ Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` });

export function validMetaSignature(raw, header, secret) {
  const want = Buffer.from('sha256=' + createHmac('sha256', secret).update(raw).digest('hex'));
  const got = Buffer.from(header || '');
  return got.length === want.length && timingSafeEqual(got, want);
}

// Meta calls this once when you press "Verify and save" in the app's WhatsApp → Configuration page.
export function GET(request) {
  const q = new URL(request.url).searchParams, token = process.env.META_VERIFY_TOKEN;
  const ok = token && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === token;
  return ok ? new Response(q.get('hub.challenge')) : new Response('forbidden', { status: 403 });
}

async function photo(id) {
  const meta = await (await fetch(graph(id), { headers: auth() })).json();
  if (!meta.url || meta.file_size > 5e6) return null; // ponytail: 5 MB cap, phone photos fit
  const r = await fetch(meta.url, { headers: auth() });
  return `data:${meta.mime_type || 'image/jpeg'};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
}

export async function POST(request) {
  const { META_APP_SECRET: secret, META_ACCESS_TOKEN: token, META_PHONE_NUMBER_ID: phoneId } = process.env;
  if (!secret || !token || !phoneId) return new Response('not configured', { status: 503 });
  const raw = await request.text();
  if (raw.length > 100_000 || !validMetaSignature(raw, request.headers.get('x-hub-signature-256'), secret)) {
    console.warn('whatsapp: bad signature (check META_APP_SECRET)');
    return new Response('forbidden', { status: 403 });
  }
  const messages = JSON.parse(raw).entry?.flatMap(e => e.changes?.flatMap(c => c.value?.messages || []) || []) || [];
  if (messages.length) console.log('whatsapp: received', messages.length); // counts only
  // ponytail: no dedupe; Meta may redeliver after a slow 200. Add a seen-id store if double replies show up.
  for (const msg of messages) {
    if (!allowed(msg.from)) continue;
    let body;
    if (msg.type === 'image') {
      const img = await photo(msg.image.id).catch(() => null);
      const r = img ? await readLabel(img).catch(() => ({ error: 'read' })) : { error: 'download' };
      body = await photoReply(r.label, msg.image.caption || '');
    } else body = await smsReply(String(msg.text?.body || '').slice(0, 500));
    const r = await fetch(graph(`${phoneId}/messages`), {
      method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: msg.from, type: 'text', text: { body, preview_url: false } }),
    }).catch(() => null);
    if (r?.ok) console.log('whatsapp: reply sent');
    else console.error('whatsapp send failed', r?.status, (await r?.text().catch(() => ''))?.slice(0, 300)); // Meta's error code, no user data
  }
  return new Response('ok'); // 200 for every signed delivery, otherwise Meta keeps retrying
}
