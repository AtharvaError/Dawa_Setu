import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { POST, validSignature, pickLang } from '../api/whatsapp.js';

const URL_ = 'https://example.vercel.app/api/whatsapp';
const TOKEN = 'test-token-not-real';
const sign = p => createHmac('sha1', TOKEN).update(URL_ + Object.keys(p).sort().map(k => k + p[k]).join('')).digest('base64');
const send = (p, sig = sign(p)) => POST(new Request(URL_, { method: 'POST', headers: { 'x-twilio-signature': sig }, body: new URLSearchParams(p) }));

test('signature check accepts Twilio-signed requests and rejects others', async () => {
  const p = { Body: 'hi', From: 'whatsapp:+910000000000' };
  assert.equal(validSignature(URL_, p, sign(p), TOKEN), true);
  assert.equal(validSignature(URL_, { ...p, Body: 'changed' }, sign(p), TOKEN), false);
  process.env.TWILIO_AUTH_TOKEN = TOKEN;
  assert.equal((await send(p, 'bogus')).status, 403);
});

test('a typed banned combination gets the banned verdict with the notice, in Hindi when asked', async () => {
  process.env.TWILIO_AUTH_TOKEN = TOKEN;
  const r = await send({ Body: 'Hindi: Aceclofenac + Paracetamol + Rabeprazole', NumMedia: '0' });
  const body = await r.text();
  assert.match(r.headers.get('content-type'), /xml/);
  assert.match(body, /प्रतिबंधित दवा/);
  assert.match(body, /S\.O\. 4379\(E\)/);
  assert.match(body, /1800-222-365/);
});

test('batch number lookup and the help message', async () => {
  process.env.TWILIO_AUTH_TOKEN = TOKEN;
  assert.match(await (await send({ Body: 'English Batch UOME1801 Mfd by Bal Pharma Ltd' })).text(), /Failed quality test/);
  assert.match(await (await send({ Body: 'hello' })).text(), /नमस्कार/);
  assert.equal(pickLang('हिंदी'), 'hi');
});
