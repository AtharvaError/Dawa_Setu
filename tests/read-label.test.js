import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clean, POST } from '../api/read-label.js';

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
