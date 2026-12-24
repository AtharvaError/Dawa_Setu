// Meta WhatsApp Cloud API webhook (paused: the Meta business portfolio is locked). Answers come from shared/bot.js; replies go out via the Graph API.
// Env: META_APP_SECRET (signature check), META_ACCESS_TOKEN, META_PHONE_NUMBER_ID, META_VERIFY_TOKEN, optional META_GRAPH_VERSION.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { answer, toDataUrl } from '../shared/bot.js';

const graph = path => `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || 'v25.0'}/${path}`;
const auth = () => ({ Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` });

export function validMetaSignature(rawBody, header, secret) {
  const expected = Buffer.from('sha256=' + createHmac('sha256', secret).update(rawBody).digest('hex'));
  const got = Buffer.from(header || '');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

// Meta calls this once when you press "Verify and save" on the webhook settings.
export function GET(request) {
  const q = new URL(request.url).searchParams;
  const ok = process.env.META_VERIFY_TOKEN && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === process.env.META_VERIFY_TOKEN;
  return ok ? new Response(q.get('hub.challenge')) : new Response('forbidden', { status: 403 });
}

async function loadMedia(id, type) {
  const meta = await (await fetch(graph(id), { headers: auth() })).json();
  return toDataUrl(await fetch(meta.url, { headers: auth() }), type || meta.mime_type);
}

export async function POST(request) {
  const { META_APP_SECRET: secret, META_ACCESS_TOKEN: token, META_PHONE_NUMBER_ID: phoneId } = process.env;
  if (!secret || !token || !phoneId) return new Response('not configured', { status: 503 });
  const raw = await request.text();
  if (!validMetaSignature(raw, request.headers.get('x-hub-signature-256'), secret)) return new Response('forbidden', { status: 403 });

  const messages = JSON.parse(raw).entry?.flatMap(e => e.changes?.flatMap(c => c.value?.messages || []) || []) || [];
  // ponytail: no dedupe; Meta may redeliver on a slow 200 and the user gets a second copy. Add a seen-id store if it shows up.
  for (const msg of messages) {
    const text = msg.text?.body || msg.image?.caption || '';
    const photo = msg.type === 'image' ? () => loadMedia(msg.image.id, msg.image.mime_type) : null;
    const body = await answer(text, photo);
    const r = await fetch(graph(`${phoneId}/messages`), {
      method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: msg.from, type: 'text', text: { body, preview_url: false } }),
    }).catch(() => null);
    if (!r?.ok) console.error('whatsapp send failed', r?.status, await r?.text().catch(() => '')); // e.g. 131031 = account locked
  }
  return new Response('ok'); // always 200 for a valid delivery, otherwise Meta keeps retrying
}
