// WhatsApp webhook: only Meta-signed deliveries, the verify handshake, and a photo verdict that comes from the lists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { validMetaSignature, GET } from '../api/whatsapp.js';
import { photoReply } from '../api/sms.js';

test('only a correctly signed Meta delivery is accepted', () => {
  const raw = '{"entry":[]}', sig = 'sha256=' + createHmac('sha256', 's3cret').update(raw).digest('hex');
  assert.ok(validMetaSignature(raw, sig, 's3cret'));
  assert.ok(!validMetaSignature(raw, sig, 'other'));
  assert.ok(!validMetaSignature(raw + ' ', sig, 's3cret'));
  assert.ok(!validMetaSignature(raw, null, 's3cret'));
});

test('the verify handshake echoes the challenge only with the right token', async () => {
  process.env.META_VERIFY_TOKEN = 'tok';
  const u = t => new Request(`https://x/api/whatsapp?hub.mode=subscribe&hub.verify_token=${t}&hub.challenge=42`);
  assert.equal(await GET(u('tok')).text(), '42');
  assert.equal(GET(u('bad')).status, 403);
});

test('a photo read as Nimesulide + Paracetamol dispersible is banned; an unreadable one is not sure', async () => {
  const banned = await photoReply({ legible: true, form: 'Dispersible Tablets', ingredients: [{ name: 'Nimesulide' }, { name: 'Paracetamol' }] }, 'english');
  assert.match(banned, /Banned/i);
  const blurry = await photoReply({ legible: false, ingredients: [{ name: 'Paracetamol' }] });
  assert.doesNotMatch(blurry, /बंदी यादीत सापडले नाही/); // never "not found on the ban list" from a blurry photo
});
