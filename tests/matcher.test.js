import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeMatcher, parseIngredients } from '../shared/matcher.js';

const j = f => JSON.parse(fs.readFileSync(new URL('../data/build/' + f, import.meta.url), 'utf8'));
const m = makeMatcher({ banned: j('banned_fdc.json'), alerts: j('alerts.json'), h2: j('schedule_h2.json'),
  nlem: j('nlem.json'), janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json') });
const top = (x, form) => m.checkCombo(x, form).hits[0];
const has = (x, notice, level) => m.checkCombo(x).hits.some(h => h.row.notice === notice && (!level || h.level === level));

test('norm strips salts, strengths and pharmacopoeia tags', () => {
  assert.equal(m.norm('Chlorpheniramine Maleate IP 2mg'), 'chlorpheniramine');
  assert.equal(m.norm('Diclofenac Potassium'), 'diclofenac');
  assert.equal(m.norm('Paracetamol (Acetaminophen)'), 'paracetamol');
});
test('norm keeps mineral salts whole and maps synonyms', () => {
  assert.equal(m.norm('Sodium Citrate'), 'sodium citrate');
  assert.equal(m.norm('Acetaminophen'), 'paracetamol');
  assert.equal(m.norm('Albuterol'), 'salbutamol');
});
test('exact banned FDC cites its gazette notice', () => {
  const h = top(['Aceclofenac', 'Paracetamol', 'Rabeprazole']);
  assert.equal(h.level, 'banned');
  assert.equal(h.row.notice, 'S.O. 4379(E)');
  assert.equal(h.row.date, '2018-09-07');
});
test('order, case and salt names do not matter', () => {
  assert.equal(top(['Rabeprazole Sodium', 'paracetamol', 'ACECLOFENAC']).row.notice, 'S.O. 4379(E)');
});
test('ban on A+B does not cover A+B+C: close, not banned', () => {
  assert.ok(has(['Nimesulide', 'Diclofenac', 'Vitamin C'], 'S.O. 4380(E)', 'close'));
  assert.ok(!has(['Nimesulide', 'Diclofenac', 'Vitamin C'], 'S.O. 4380(E)', 'banned'));
});
test('"Analgin with any other drug" class rule', () => {
  assert.equal(top(['Analgin', 'Paracetamol']).row.notice, 'G.S.R. 405(E)');
  assert.equal(top(['Analgin', 'Paracetamol']).level, 'banned');
});
test('corticosteroid class rule (internal use only) is a close match', () => {
  assert.ok(m.checkCombo(['Betamethasone', 'Neomycin']).hits.some(h => h.row.notice === 'G.S.R. 738(E)' && h.level === 'close'));
});
test('CPM + Phenylephrine restriction applies to every formulation containing both', () => {
  assert.ok(has(['Chlorpheniramine Maleate', 'Phenylephrine HCl', 'Paracetamol'], 'S.O. 4595(E)', 'restricted'));
  assert.match(m.checkCombo(['CPM', 'Phenylephrine']).hits.find(h => h.row.notice === 'S.O. 4595(E)').row.condition, /four years/);
});
test('rescinded S.O. 4616(E) is never reported', () => {
  assert.ok(!has(['Paracetamol', 'Caffeine', 'Phenylephrine', 'Chlorpheniramine'], 'S.O. 4616(E)'));
});
test('Madras HC stay is reported as stayed', () => {
  assert.equal(m.checkCombo(['Phenylpropanolamine']).level, 'stayed');
});
test('single-drug ban with a condition is restricted, with the condition', () => {
  const h = top(['Nimesulide']);
  assert.equal(h.level, 'restricted');
  assert.match(h.row.condition, /children below 12/);
});
test('animal-use ban does not flag human diclofenac', () => {
  assert.equal(m.checkCombo(['Diclofenac']).level, 'clear');
});
test('plain paracetamol is clear', () => {
  assert.equal(m.checkCombo(['Paracetamol']).level, 'clear');
});
test('form-specific ban: banned only when the pack says that form', () => {
  assert.ok(has(['Nimesulide', 'Paracetamol'], 'S.O. 2394(E)', 'close'));
  assert.equal(m.checkCombo(['Nimesulide', 'Paracetamol'], 'Dispersible Tablets').hits.find(h => h.row.notice === 'S.O. 2394(E)').level, 'banned');
});
test('every hit carries a notice, a date and a source file', () => {
  for (const x of [['Aceclofenac', 'Paracetamol', 'Rabeprazole'], ['Analgin', 'Paracetamol'], ['Nimesulide']]) {
    for (const h of m.checkCombo(x).hits) assert.ok(h.row.notice && h.row.date && h.row.source, JSON.stringify(h.row));
  }
});
test('batch: spurious alert found; look-alike 1/I typed', () => {
  assert.equal(m.checkBatch('GTF2281A').hits[0].alert.type, 'spurious');
  assert.equal(m.checkBatch('gtf 228IA').hits.length, 1);
});
test('batch needs the maker to match before saying "alert"', () => {
  assert.equal(m.checkBatch('UOME1801', 'Bal Pharma Ltd').level, 'alert');
  assert.equal(m.checkBatch('UOME1801', 'Cipla').level, 'other_maker');
  assert.equal(m.checkBatch('UOME1801').level, 'possible');
  assert.equal(m.checkBatch('ZZZ999999').level, 'none');
});
test('Schedule H2 brand needs a QR code', () => {
  assert.equal(m.h2Check('Dolo 650 Tablet').brand, 'DOLO');
  assert.equal(m.h2Check('allegra 120').brand, 'ALLEGRA');
  assert.equal(m.h2Check('Random 500'), null);
});
test('alternatives: NLEM + cheapest Jan Aushadhi generics with MRP', () => {
  const [a] = m.alternatives(['Paracetamol']);
  assert.ok(a.nlem.length >= 1);
  assert.ok(a.janAushadhi.length >= 1 && a.janAushadhi.every(p => p.mrp > 0));
});
test('parseIngredients splits on + , & and "and"', () => {
  assert.deepEqual(parseIngredients('Nimesulide + Paracetamol and Caffeine, Menthol'), ['Nimesulide', 'Paracetamol', 'Caffeine', 'Menthol']);
});
test('OCR fallback pulls ingredients, batch and maker from raw label text', () => {
  const r = m.readLabelText('NIMESULIDE & PARACETAMOL\nDISPERSIBLE TABLETS\nEach tablet contains: Nimesulide BP 50 mg\nParacetamol IP 125 mg\nB.No. : AB1234\nMfd. by: Acme Labs Pvt Ltd, Baddi');
  assert.deepEqual(r.ingredients.sort(), ['nimesulide', 'paracetamol']);
  assert.equal(r.batch, 'AB1234');
  assert.match(r.manufacturer, /^Acme Labs/);
  assert.equal(m.checkCombo(r.ingredients, r.form).level, 'banned'); // dispersible tablets: S.O. 2394(E)
});
test('voice transcript (no punctuation) still yields the ingredient list', () => {
  assert.deepEqual(m.readLabelText('aceclofenac paracetamol and rabeprazole tablet').ingredients.sort(), ['aceclofenac', 'paracetamol', 'rabeprazole']);
});

test('a name we do not know is "unsure", never "clear"', () => {
  assert.equal(m.checkCombo(['Crocin']).level, 'unsure');
  assert.equal(m.checkCombo(['पैरासिटामोल']).level, 'unsure');
  assert.equal(m.checkCombo(['paracetamol']).level, 'clear');
  assert.equal(m.checkCombo(['Nimesulide', 'paracetamol wali goli']).input.includes('paracetamol'), true);
});

test('rumour check, the four-ingredient trap and the asOf date', () => {
  const p = m.aboutIngredient('Paracetamol');
  assert.equal(p.alone, null);
  assert.ok(p.combos.length > 50);
  assert.ok(m.aboutIngredient('Nimesulide').alone); // restricted by itself (children below 12)
  const cold = m.checkCombo(['Caffeine', 'Paracetamol', 'Phenylephrine', 'Chlorpheniramine']);
  assert.ok(cold.hits.some(h => h.match === 'contains' && h.row.notice === 'S.O. 1717(E)'));
  const before = m.checkCombo(['Caffeine', 'Paracetamol', 'Phenylephrine', 'Chlorpheniramine'], '', '2025-01-01');
  assert.ok(!before.hits.some(h => h.row.notice === 'S.O. 1717(E)'));
  assert.equal(m.checkCombo(['Mefenamic Acid', 'Paracetamol'], 'Injection').level, 'banned');
  assert.ok(m.checkCombo(['Mefenamic Acid', 'Paracetamol']).hits.some(h => h.match === 'other_form'));
});

test('mixed Hindi-English input never drops a name it cannot read (no false green)', () => {
  assert.equal(m.checkCombo(['mujhe paracetamol aur निमेसुलाइड wali goli']).level, 'unsure');
  assert.equal(m.checkCombo(['paracetamol aur nimuslide']).level, 'unsure');
  assert.equal(m.checkCombo(['paracetamol wali goli']).level, 'clear');
  assert.equal(m.checkCombo(['Paracetamol 500mg tablet']).level, 'clear');
  assert.equal(m.checkCombo(['cetirizine hydrochloride']).level, 'clear');
});
test('the Jan Aushadhi list spelling "Nimesulid" is the same medicine, so it is never shown as not found', () => {
  assert.equal(m.checkCombo(['nimesulid']).level, m.checkCombo(['nimesulide']).level);
  assert.notEqual(m.checkCombo(['nimesulid']).level, 'clear');
});
test('a batch alert for another medicine of the same company is not read as an alert on this pack', () => {
  assert.equal(m.checkBatch('TJPE802', 'Unicure India', ['Nimesulide', 'Paracetamol']).level, 'other_product');
  assert.equal(m.checkBatch('TJPE802', 'Unicure India', ['Pantoprazole']).level, 'alert');
  assert.equal(m.checkBatch('TJPE802', 'Unicure India').level, 'alert'); // ingredients unknown: unchanged
  assert.equal(m.checkBatch('TJPE802', '', ['Nimesulide']).level, 'other_product');
});
test('a brand from NPPA price sheets is read as its ingredients, and only an exact brand counts', () => {
  const file = { file: 'nppa_ceiling/x.pdf', date: '2023-01-06', title: 'sheet' };
  const b = makeMatcher({ banned: j('banned_fdc.json'), alerts: [], h2: j('schedule_h2.json'), nlem: j('nlem.json'),
    janAushadhi: [], synonyms: j('synonyms.json'),
    brands: { files: [file], comps: ['Paracetamol', 'Metformin', 'Metoprolol', 'Nimesulide'], brands: [['DOLO', 0, 0], ['MET', 1, 0], ['MET', 2, 0], ['NIMULID', 3, 0]] } });
  for (const typed of ['Dolo 650', 'dolo650 tablet', 'DOLO 650 wali goli']) {
    const r = b.checkCombo([typed]);
    assert.deepEqual([r.level, r.input, r.brands[0]?.brand], ['clear', ['paracetamol'], 'DOLO'], typed);
  }
  assert.equal(b.checkCombo(['Dolo Cold']).level, 'unsure'); // another product: never guessed from "Dolo"
  assert.equal(b.checkCombo(['Met 500']).level, 'unsure');   // one name, two compositions: not sure
  assert.equal(b.checkCombo(['Nimulid', 'Paracetamol']).level, m.checkCombo(['Nimesulide', 'Paracetamol']).level);
  assert.deepEqual(m.checkCombo(['Dolo 650']).brands, []);   // no brand list loaded: not sure, as before
  assert.equal(m.checkCombo(['Dolo 650']).level, 'unsure');
});
test('common brands from the NPPA sheets read as their ingredients', () => {
  const b = makeMatcher({ banned: j('banned_fdc.json'), alerts: [], h2: j('schedule_h2.json'), nlem: j('nlem.json'),
    janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json'), brands: j('brands.json') });
  const read = t => b.checkCombo([t]).input.join('+');
  assert.equal(read('Dolo 650'), 'paracetamol');
  assert.equal(read('Crocin'), 'paracetamol');
  assert.equal(read('Pan 40'), 'pantoprazole');
  assert.equal(read('Thyronorm 50'), 'levothyroxine');
  assert.equal(b.checkCombo(['Combiflam']).level, 'unsure'); // combination brands are not in the NLEM sheets
  assert.equal(b.checkCombo(['new']).level, 'unsure');
});

test('the two once-missing gazette notices are in the ban list with their right numbers', () => {
  const rows = j('banned_fdc.json'), find = n => rows.find(r => r.notice === n);
  assert.deepEqual(find('S.O. 241(E)').ingredients, ['Glucosamine', 'Vitamin C', 'Calcium', 'Methyl Sulfonyl Methane', 'Chondroitin', 'Manganese']);
  assert.equal(find('S.O. 4707(E)').status, 'restricted');
  assert.ok(find('S.O. 4707(E)').ingredients.includes('Benzoxonium Chloride'));
  assert.ok(!rows.some(r => r.notice === 'S.O. 4607(E)' && r.ingredients.includes('Benzoxonium Chloride')));
  assert.ok(!rows.some(r => /Hkkx|GAZETTE OF INDIA/.test(r.condition + r.text)), 'no page headers inside notice text');
  const m = makeMatcher({ banned: rows, alerts: [], h2: j('schedule_h2.json'), nlem: j('nlem.json'), janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json') });
  assert.equal(m.checkCombo(['Glucosamine', 'Vitamin C', 'Calcium', 'Methyl Sulfonyl Methane', 'Chondroitin', 'Manganese']).level, 'banned');
});

test('an AI-transliterated brand counts only through NPPA, and a dropped part still means not sure', async () => {
  const { aiRead } = await import('../shared/routing.js');
  const m = makeMatcher({ banned: j('banned_fdc.json'), alerts: [], h2: j('schedule_h2.json'), nlem: j('nlem.json'), janAushadhi: j('jan_aushadhi.json'), synonyms: j('synonyms.json'), brands: j('brands.json') });
  assert.deepEqual(aiRead(m, { names: [], brand: 'Crocin' }, ['क्रोसिन']).names, ['paracetamol']);
  assert.equal(aiRead(m, { names: ['Nimesulide'] }, ['निमेसुलाइड', 'पेरासिटामोल']), null);
  assert.equal(aiRead(m, { names: [], brand: 'Combiflam' }, ['कॉम्बिफ्लेम']), null);
  assert.deepEqual(aiRead(m, { names: ['Nimesulide', 'Paracetamol'] }, ['a', 'b']).names, ['nimesulide', 'paracetamol']);
});
