import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, pickLang } from '../shared/bot.js';

test('a typed banned combination gets the banned verdict with the notice, in Hindi when asked', async () => {
  const body = await answer('Hindi: Aceclofenac + Paracetamol + Rabeprazole');
  assert.match(body, /प्रतिबंधित दवा/);
  assert.match(body, /S\.O\. 4379\(E\)/);
  assert.match(body, /1800-222-365/);
});

test('batch number lookup and the help message', async () => {
  assert.match(await answer('English Batch UOME1801 Mfd by Bal Pharma Ltd'), /Failed quality test/);
  assert.match(await answer('hello'), /नमस्कार/);
  assert.equal(pickLang('हिंदी'), 'hi');
});
