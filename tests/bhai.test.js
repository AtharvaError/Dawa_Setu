import test from 'node:test';
import assert from 'node:assert/strict';
import { readName, photoNames } from '../frontend/src/bhai.js';
import { intent, YES } from '../shared/routing.js';

test('Bhai routes mixed-language questions and prioritizes clinical boundaries', () => {
  for (const q of ['डोस किती?', 'how many tablets', 'is it safe?', 'खुराक', 'price and dose']) assert.equal(intent(q), 'advice');
  for (const q of ['किंमत', 'daam', 'MRP', 'कीमत']) assert.equal(intent(q), 'price');
  assert.equal(intent('batch B95Y032'), 'batch');
  assert.equal(intent('source?'), 'source');
  assert.equal(intent('Mefenamic Acid + Paracetamol'), 'check');
});
test('spelling lookup returns names and a brand in English letters, and rejects bad replies and provider failures', async () => {
  const send = data => async (path, options) => {
    assert.equal(path, '/api/read-label');
    assert.deepEqual(JSON.parse(options.body), {text:'nimesulid'});
    return Response.json(data);
  };
  assert.deepEqual(await readName('nimesulid',send({ok:true,names:['Nimesulide']})),['Nimesulide']);
  assert.deepEqual(await readName('nimesulid',send({ok:true,names:[],brand:'Crocin'})),['Crocin']);
  for (const data of [{ok:false},{ok:true,names:[null]},{ok:true,names:['x'],brand:7}])
    assert.deepEqual(await readName('nimesulid',send(data)),[]);
  assert.deepEqual(await readName('nimesulid',async()=>{throw Error('offline')}),[]);
  assert.deepEqual(await readName('nimesulid',async()=>new Response(null,{status:429})),[]);
});
test('numbers and email addresses stay out of spelling lookup', async () => {
  let calls = 0;
  for (const text of ['1234567890','someone@example.com','98765 43210','call 9876 543 210']) await readName(text,()=>{calls++});
  assert.equal(calls,0);
  await readName('Dolo 650 aur cetirizine', () => { calls++; return { ok: false }; });
  assert.equal(calls, 1);
});

test('naming a medicine turns "is it safe?" into a ban check; dose questions stay refused', () => {
  assert.equal(intent('kya paracetamol aur nimesulide safe hai', true), 'check');
  assert.equal(intent('is it safe?'), 'advice');
  assert.equal(intent('paracetamol kitni leni hai', true), 'advice');
});
test('a typed yes in Hinglish, Marathi or Hindi confirms the read; a question does not', () => {
  for (const y of ['haan', 'Haa', 'ho', 'होय', 'हाँ', 'हां', 'yes', 'ok', 'ji haan', 'बरोबर']) assert.ok(YES.test(y), y);
  for (const n of ['haan kya safe hai', 'nahi', 'नाही', 'paracetamol', 'how']) assert.ok(!YES.test(n), n);
});

test('Bhai photo checks require a legible, complete composition and valid names', () => {
  const ingredients = [{ name: 'Nimesulide' }, { name: 'Paracetamol' }];
  assert.deepEqual(photoNames({ ingredients, complete: true, legible: true }), ['Nimesulide', 'Paracetamol']);
  assert.deepEqual(photoNames({ ingredients: ['Paracetamol'] }), ['Paracetamol']); // device OCR still requires user confirmation
  for (const label of [null, { ingredients, complete: false }, { ingredients, legible: false },
    { ingredients: ['Paracetamol', null] }, { ingredients: [' '] }, { ingredients: Array(13).fill('Paracetamol') }]) {
    assert.deepEqual(photoNames(label), []);
  }
});
