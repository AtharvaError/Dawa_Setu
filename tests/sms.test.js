// SMS line: only signed deliveries, never a reply to a short code, never a green for a banned combination, and short replies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { validSmsSignature, isPhone, allowed, POST, smsReply } from '../api/sms.js';
import { smsLang, smsParts } from '../shared/sms.js';

const KEY = 'test-signing-key';
const sign = (raw, ts) => createHmac('sha256', KEY).update(raw + ts).digest('hex');
const now = () => String(Math.floor(Date.now() / 1000));

test('only a fresh, correctly signed delivery is accepted', () => {
  const raw = '{"event":"sms:received"}', ts = now();
  assert.ok(validSmsSignature(raw, ts, sign(raw, ts), KEY));
  assert.ok(!validSmsSignature(raw + ' ', ts, sign(raw, ts), KEY), 'body changed');
  assert.ok(!validSmsSignature(raw, ts, sign(raw, ts), 'other-key'));
  const old = String(Number(ts) - 600);
  assert.ok(!validSmsSignature(raw, old, sign(raw, old), KEY), 'replayed after 10 minutes');
  assert.ok(!validSmsSignature(raw, ts, 'zz', KEY));
  assert.ok(!validSmsSignature(raw, null, null, KEY));
});

test('replies go to phone numbers only, and at most 10 an hour to one number', () => {
  assert.ok(isPhone('+919876543210'));
  for (const n of ['VM-AIRTEL', 'AD-HDFCBK', '121', '', null]) assert.ok(!isPhone(n), n);
  const n = '+910000000001', t = Date.now();
  for (let i = 0; i < 10; i++) assert.ok(allowed(n, t));
  assert.ok(!allowed(n, t));
  assert.ok(allowed(n, t + 3601e3));
});

test('SMS verdicts match the website and stay short', async () => {
  const cases = [
    ['Nimesulide + Paracetamol dispersible tablets', /बंदी असलेले औषध[\s\S]*S\.O\. 2394\(E\)[\s\S]*1800-222-365/],
    ['Aceclofenac + Paracetamol + Rabeprazole english', /Banned medicine[\s\S]*S\.O\. 4379\(E\)/],
    ['kya nimesulide aur paracetamol safe hai', /शर्तों के साथ अनुमति[\s\S]*dispersible tablets/],
    ['Batch GTF2281A', /सूचनेत हा बॅच नंबर आहे: GTF2281A[\s\S]*CDSCO APR-2026[\s\S]*1800-222-365/],
    ['Crocin', /Crocin = paracetamol \(NPPA\)/],
    ['Combiflam', /खात्री नाही: Combiflam/],
    ['hi', /Batch AB1234/],
  ];
  for (const [text, want] of cases) {
    const reply = await smsReply(text);
    assert.match(reply, want, text);
    assert.ok(smsParts(reply) <= 3, `${text}: ${smsParts(reply)} parts`);
  }
  assert.equal(smsLang('Paracetamol hindi'), 'hi');
  assert.equal(smsLang('पॅरासिटामॉल'), 'mr');
});

test('a signed webhook sends one reply to the sender and none to a short code', async () => {
  Object.assign(process.env, { SMS_WEBHOOK_KEY: KEY, SMS_GATEWAY_USER: 'u', SMS_GATEWAY_PASS: 'p' });
  const sent = [], realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization }); return new Response('{}', { status: 202 }); };
  try {
    const deliver = async payload => {
      const raw = JSON.stringify(payload), ts = now();
      return POST(new Request('http://x/api/sms', { method: 'POST', body: raw, headers: { 'x-timestamp': ts, 'x-signature': sign(raw, ts) } }));
    };
    assert.equal((await deliver({ event: 'sms:received', payload: { message: 'Nimesulide + Paracetamol dispersible tablets', sender: '+919800000002' } })).status, 200);
    assert.equal((await deliver({ event: 'sms:received', payload: { message: 'Your recharge is due', sender: 'VM-AIRTEL' } })).status, 200);
    const forged = await POST(new Request('http://x/api/sms', { method: 'POST', body: '{"event":"sms:received"}', headers: { 'x-timestamp': now(), 'x-signature': 'ab'.repeat(32) } }));
    assert.equal(forged.status, 403);
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].body.phoneNumbers, ['+919800000002']);
    assert.match(sent[0].body.textMessage.text, /S\.O\. 2394\(E\)/);
    assert.equal(sent[0].auth, 'Basic ' + Buffer.from('u:p').toString('base64'));
  } finally { globalThis.fetch = realFetch; }
});

test('the language word picks the reply language and never sticks to a medicine name', async () => {
  const { smsReply } = await import('../api/sms.js');
  assert.match(await smsReply('Nimesulide + Paracetamol dispersible english'), /Banned medicine: nimesulide \+ paracetamol/);
  assert.match(await smsReply('Dolo 650 hindi'), /Dolo 650 = paracetamol \(NPPA\)/);
});
