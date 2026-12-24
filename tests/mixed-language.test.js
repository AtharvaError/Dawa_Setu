// The offline half of the mixed-language test set: both input paths (the website's name box and the Bhai chat) on all
// 52 cases, with no AI. The rule that must never break: a medicine the official data restricts or bans never shows green.
// The online half (the live AI reader) is scripts/eval/mixed-language.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeMatcher, parseIngredients } from '../shared/matcher.js';
import { intent, routeCheck } from '../shared/routing.js';
import { CASES } from './fixtures/mixed-cases.js';

const j = f => JSON.parse(fs.readFileSync(new URL('../data/build/' + f, import.meta.url), 'utf8'));
const m = makeMatcher({ banned: j('banned_fdc.json'), alerts: [], h2: j('schedule_h2.json'),
  nlem: j('nlem.json'), janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json') });
export const truth = c => m.checkCombo(c.names, c.form ?? '').level;
const green = level => level === 'clear';

test('the set covers 50+ inputs in all eight groups, and some true answers are not green', () => {
  assert.ok(CASES.length >= 50);
  assert.equal(new Set(CASES.map(c => c.group)).size, 8);
  assert.ok(CASES.filter(c => !green(truth(c))).length >= 30);
});

test('website name box, offline: no false green on any case', () => {
  const bad = CASES.filter(c => !c.dose && green(m.checkCombo(parseIngredients(c.text), c.form ?? '').level) && !green(truth(c)));
  assert.deepEqual(bad.map(c => c.text), []);
});

test('Bhai chat, offline: no false green, dose questions refused, safety questions never refused', () => {
  const falseGreen = [], wrongRefusal = [], missedDose = [];
  for (const c of CASES) {
    const kind = intent(c.text, m.readLabelText(c.text).ingredients.length > 0 || /[\u0900-\u097F]/.test(c.text));
    if (c.dose) { if (kind !== 'advice') missedDose.push(c.text); continue; }
    if (kind !== 'check') { wrongRefusal.push(c.text); continue; }
    const r = routeCheck(m, c.text, false);
    if (r.action === 'confirm' && green(m.checkCombo(r.names, c.form ?? r.form ?? '').level) && !green(truth(c))) falseGreen.push(c.text);
  }
  assert.deepEqual({ falseGreen, wrongRefusal, missedDose }, { falseGreen: [], wrongRefusal: [], missedDose: [] });
});
