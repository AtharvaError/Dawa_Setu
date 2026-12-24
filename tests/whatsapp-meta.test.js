import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { GET, POST } from '../api/whatsapp-meta.js';

Object.assign(process.env, { META_APP_SECRET: 'test-secret', META_ACCESS_TOKEN: 'test-token', META_PHONE_NUMBER_ID: '123', META_VERIFY_TOKEN: 'verify-me' });
const URL_ = 'https://example.vercel.app/api/whatsapp-meta';
const post = (obj, sig) => {
  const raw = JSON.stringify(obj);
  return POST(new Request(URL_, { method: 'POST', body: raw,
    headers: { 'x-hub-signature-256': sig ?? 'sha256=' + createHmac('sha256', 'test-secret').update(raw).digest('hex') } }));
};
const textMsg = body => ({ entry: [{ changes: [{ value: { messages: [{ from: '910000000000', type: 'text', text: { body } }] } }] }] });

test('webhook verification echoes the challenge only for the right token', async () => {
  assert.equal(await (await GET(new Request(URL_ + '?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42'))).text(), '42');
  assert.equal((await GET(new Request(URL_ + '?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=42'))).status, 403);
});

test('unsigned delivery is rejected; a signed text gets the banned verdict sent back via Graph', async () => {
  assert.equal((await post(textMsg('hi'), 'sha256=bogus')).status, 403);
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => { sent.push({ url, body: JSON.parse(opts.body) }); return new Response('{}'); };
  try {
    assert.equal((await post(textMsg('English Aceclofenac + Paracetamol + Rabeprazole'))).status, 200);
  } finally { globalThis.fetch = realFetch; }
  assert.equal(sent.length, 1);
  assert.match(sent[0].url, /\/123\/messages$/);
  assert.equal(sent[0].body.to, '910000000000');
  assert.match(sent[0].body.text.body, /Banned medicine[\s\S]*S\.O\. 4379\(E\)/);
});

test('a photo is downloaded from Meta, read by the AI, and checked', async () => {
  process.env.EXPLABS_API_KEY = 'test-key';
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => {
    if (String(url).endsWith('/media-1')) return Response.json({ url: 'https://lookaside.example/img', mime_type: 'image/jpeg' });
    if (url === 'https://lookaside.example/img') return new Response(new Uint8Array([0xff, 0xd8, 0xff]));
    if (String(url).includes('experientiallabs')) return Response.json({ choices: [{ message: { content:
      '{"ingredients":[{"name":"Nimesulide"},{"name":"Paracetamol"}],"form":"Dispersible tablets","batch":"AB1234","legible":true}' } }] });
    sent.push(JSON.parse(opts.body)); return new Response('{}');
  };
  try {
    await post({ entry: [{ changes: [{ value: { messages: [{ from: '910000000000', type: 'image', image: { id: 'media-1', mime_type: 'image/jpeg', caption: 'english' } }] } }] }] });
  } finally { globalThis.fetch = realFetch; delete process.env.EXPLABS_API_KEY; }
  assert.match(sent[0].text.body, /AI read on the pack: Nimesulide \+ Paracetamol · Batch AB1234/);
  assert.match(sent[0].text.body, /S\.O\. 2394\(E\)/);
});
