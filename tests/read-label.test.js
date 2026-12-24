import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clean, POST } from '../api/read-label.js';

test('a photo with part of the ingredient list cut off is marked incomplete; a full one is not', () => {
  assert.equal(clean({ ingredients: ['Aceclofenac'], complete: false }).complete, false);
  assert.equal(clean({ ingredients: ['Aceclofenac'] }).complete, true);
});

test('clean keeps only expected fields and drops empty ingredients', () => {
  const c = clean({ brand: ' Dolo 650 ', ingredients: [{ name: 'Paracetamol', strength: '650 mg' }, { name: '' }, 'Caffeine'], extra: 'x', has_qr: 'yes' });
  assert.deepEqual(c.ingredients, [{ name: 'Paracetamol', strength: '650 mg' }, { name: 'Caffeine', strength: null }]);
  assert.equal(c.brand, 'Dolo 650');
  assert.equal(c.has_qr, false);
  assert.equal('extra' in c, false);
});
test('rejects non-image input before calling the AI', async () => {
  process.env.EXPLABS_API_KEY = 'test-not-a-real-key';
  const r = await POST(new Request('http://x/api/read-label', { method: 'POST', body: JSON.stringify({ image: 'javascript:alert(1)' }) }));
  assert.equal(r.status, 400);
  delete process.env.EXPLABS_API_KEY;
});
test('several photos of one pack go to the AI in one request; more than 4 are refused', async () => {
  process.env.EXPLABS_API_KEY = 'k';
  const realFetch = globalThis.fetch; let sent = null;
  globalThis.fetch = async (url, opts) => { sent = JSON.parse(opts.body);
    return Response.json({ choices: [{ message: { content: '{"ingredients":[{"name":"Nimesulide"},{"name":"Paracetamol"}],"batch":"B1","legible":true}' } }] }); };
  const img = 'data:image/jpeg;base64,AAAA', call = images => POST(new Request('http://x/api/read-label', { method: 'POST', body: JSON.stringify({ images }) }));
  try {
    const res = await (await call([img, img])).json();
    assert.equal(res.label.batch, 'B1');
    assert.equal(sent.messages[0].content.filter(c => c.type === 'image_url').length, 2);
    assert.match(sent.messages[0].content[0].text, /same pack/);
    assert.equal((await call([img, img, img, img, img])).status, 400);
  } finally { globalThis.fetch = realFetch; delete process.env.EXPLABS_API_KEY; }
});
test('falls back to the second provider when the first one fails', async () => {
  Object.assign(process.env, { OPENAI_API_KEY: 'k1', EXPLABS_API_KEY: 'k2' });
  const realFetch = globalThis.fetch, hit = [];
  globalThis.fetch = async url => { hit.push(url); return url.includes('openai') ? new Response('no model', { status: 404 })
    : Response.json({ choices: [{ message: { content: '{"ingredients":[{"name":"Paracetamol"}],"legible":true}' } }] }); };
  try {
    const { readLabel } = await import('../api/read-label.js');
    const out = await readLabel('data:image/jpeg;base64,AAAA');
    assert.equal(out.label.ingredients[0].name, 'Paracetamol');
    assert.equal(hit.length, 2);
  } finally { globalThis.fetch = realFetch; delete process.env.OPENAI_API_KEY; delete process.env.EXPLABS_API_KEY; }
});

test('typed Hindi-script names come back as English ingredient names', async () => {
  process.env.EXPLABS_API_KEY = 'k';
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => { assert.match(opts.body, /पैरासिटामोल/);
    return Response.json({ choices: [{ message: { content: '{"names":["Paracetamol","Nimesulide"],"brand":null}' } }] }); };
  try {
    const { POST } = await import('../api/read-label.js');
    const res = await POST(new Request('http://x/api/read-label', { method: 'POST', body: JSON.stringify({ text: 'पैरासिटामोल + nimesulid' }) }));
    assert.deepEqual((await res.json()).names, ['Paracetamol', 'Nimesulide']);
  } finally { globalThis.fetch = realFetch; delete process.env.EXPLABS_API_KEY; }
});

test('a forwarded rumour comes back as names + claim, with unknown claims as "other"', async () => {
  process.env.EXPLABS_API_KEY = 'k';
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ choices: [{ message: { content: '{"names":["Paracetamol"],"claim":"poison","summary":"x"}' } }] });
  try {
    const { POST } = await import('../api/read-label.js');
    const res = await POST(new Request('http://x/api/read-label', { method: 'POST', body: JSON.stringify({ claim: 'सरकारने पॅरासिटामॉलवर बंदी घातली' }) }));
    const j = await res.json();
    assert.deepEqual([j.names, j.claim], [['Paracetamol'], 'other']);
  } finally { globalThis.fetch = realFetch; delete process.env.EXPLABS_API_KEY; }
});
test('a busy provider (429) is asked once more before giving up', async () => {
  process.env.EXPLABS_API_KEY = 'k';
  const realFetch = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => ++calls === 1 ? new Response('busy', { status: 429 })
    : Response.json({ choices: [{ message: { content: '{"names":["Nimesulide"],"brand":null}' } }] });
  try {
    const res = await (await POST(new Request('http://x/api/read-label', { method: 'POST', headers: { 'x-forwarded-for': 'retry-test' }, body: JSON.stringify({ text: 'निमेसुलाइड' }) }))).json();
    assert.deepEqual(res.names, ['Nimesulide']);
    assert.equal(calls, 2);
  } finally { globalThis.fetch = realFetch; delete process.env.EXPLABS_API_KEY; }
});
