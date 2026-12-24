// The page must read without JavaScript (slow 3G, link previews, AI crawlers), and the FAQ answers come from the matcher.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { transformHtml, faq, llms, dataDates } from '../scripts/build/seo.mjs';

test('index.html carries its text, FAQ and valid structured data before any script runs', () => {
  const html = transformHtml(fs.readFileSync(new URL('../frontend/index.html', import.meta.url), 'utf8'));
  assert.equal((html.match(/data-t="[^"]+"><\//g) || []).length, 0, 'an element is still empty');
  assert.match(html, /<h1[^>]*>हे औषध/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(ld['@graph'][1].mainEntity.length, faq().length);
  assert.ok(!html.includes('<!--FAQ-->'));
});

test('FAQ verdicts are the matcher\'s own, and llms.txt repeats them', () => {
  assert.deepEqual(faq().map(f => f.level), ['banned', 'banned', 'restricted', 'restricted', 'clear', 'how']);
  assert.ok(faq().every(f => llms().includes(f.a)));
  for (const l of ['mr', 'hi']) assert.deepEqual(faq(l).map(f => f.level), faq().map(f => f.level), `${l} FAQ gives the same verdicts`);
});

test('every verdict can say how fresh the lists are', () => {
  const { lists, alerts } = dataDates();
  assert.match(lists, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(alerts, /^\d{4}-(0[1-9]|1[0-2])$/);
  assert.ok(alerts <= lists.slice(0, 7), 'an alert month after the download date');
});
