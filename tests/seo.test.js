// The page must read without JavaScript (slow 3G, link previews, AI crawlers), and the FAQ answers come from the matcher.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { transformHtml, faq, llms } from '../scripts/seo.mjs';

test('index.html carries its text, FAQ and valid structured data before any script runs', () => {
  const html = transformHtml(fs.readFileSync(new URL('../web/index.html', import.meta.url), 'utf8'));
  assert.equal((html.match(/data-t="[^"]+"><\//g) || []).length, 0, 'an element is still empty');
  assert.match(html, /<h1[^>]*>हे औषध/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(ld['@graph'][1].mainEntity.length, faq().length);
  assert.ok(!html.includes('<!--FAQ-->'));
});

test('FAQ verdicts are the matcher\'s own, and llms.txt repeats them', () => {
  assert.deepEqual(faq().map(f => f.level), ['banned', 'banned', 'restricted', 'restricted', 'clear', 'how']);
  assert.ok(faq().every(f => llms().includes(f.a)));
});
