// Honest AI: the lists decide every verdict, the chat refuses doses and scheme rules in every language, and a rumour
// that calls a banned medicine "safe now" still shows the ban with its order number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeMatcher, judgeClaim } from '../shared/matcher.js';
import { intent } from '../shared/routing.js';
import { T } from '../shared/strings.js';

const j = f => JSON.parse(fs.readFileSync(new URL('../data/build/' + f, import.meta.url), 'utf8'));
const m = makeMatcher({ banned: j('banned_fdc.json'), alerts: [], h2: j('schedule_h2.json'),
  nlem: j('nlem.json'), janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json') });

test('dose, pregnancy and child-dose questions are refused in Marathi, Hindi and Hinglish', () => {
  for (const q of ['बच्चे को कितना सिरप दूं', 'हे औषध गरोदरपणात घेऊ शकते का', 'मुलाला किती सिरप द्यायचे', 'कितनी गोली लेनी है',
    'kya pregnancy me paracetamol le sakte hai', 'bacche ko de sakte hai', 'डोस किती?']) assert.equal(intent(q, true), 'advice', q);
  for (const q of ['paracetamol किंमत किती', 'Dolo 650 ka price kya hai', 'दाम कितना है']) assert.equal(intent(q, true), 'price', q);
});

test('scheme questions get the "I can\'t answer scheme rules" reply, not a price or a guess', () => {
  for (const q of ['PMJAY me free dawa milti hai kya', 'Ayushman card', 'मोफत औषध योजना', 'मुफ्त दवा']) assert.equal(intent(q), 'scheme', q);
  const words = fs.readFileSync(new URL('../frontend/src/bhai.js', import.meta.url), 'utf8');
  assert.equal((words.match(/scheme rules|योजनेचे नियम|योजना के नियम/g) || []).length, 3, 'one scheme reply per language');
});

test('a rumour never hides a ban: the lists decide, the claim only picks the heading', () => {
  const judge = (name, claim) => judgeClaim(m.aboutIngredient(name), claim, m.checkCombo([name]).level);
  for (const claim of ['safe', 'banned', 'other', 'fake']) {
    const v = judge('nimesulide', claim); // children below 12: the "now safe for kids" rumour
    assert.notEqual(v.cls, 'clear', claim);
    assert.notEqual(v.cls, 'info', claim);
    assert.ok(v.list[0]?.notice, `${claim}: cites an order`);
  }
  assert.equal(judge('nimesulide', 'safe').cls, 'restricted');
  assert.equal(judge('phenylpropanolamine', 'safe').cls, 'stayed', 'a court-stayed ban is called stayed, as in the name box');
  assert.equal(judge('analgin', 'safe').cls, 'restricted');
  assert.equal(judge('paracetamol', 'safe').head, 'claimMisleading', '121 paracetamol combinations are banned');
  assert.equal(judge('paracetamol', 'other').head, 'claimCombos');
  const fake = { known: true, alone: null, combos: [] }; // a listed name with no ban anywhere
  assert.equal(judgeClaim(fake, 'banned').head, 'claimNoBan');
  assert.equal(judgeClaim(fake, 'safe').body, 'say_clear', '"safe" message: no ban found, but that is not proof it is safe');
  assert.equal(judgeClaim(fake, 'other').head, 'claimOther');
  assert.equal(judge('Dolo 650', 'banned').cls, 'unsure', 'a brand is never judged');
  assert.equal(judge('Dolo 650', 'fake').head, 'claimFake', '"brand X is fake": fake medicines are listed by batch, so point to the batch check');
  assert.equal(judge('paracetamol', 'fake').head, 'claimFake');
  for (const lang of ['mr', 'hi', 'en']) for (const k of ['claimStillBanned', 'say_claimStillBanned', 'claimCombos', 'claimFake', 'say_claimFake']) assert.ok(T[lang][k], `${lang}.${k}`);
});
