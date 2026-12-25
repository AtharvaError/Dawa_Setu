// Dawa Setu matcher: pure functions over the official JSON in data/build. No network, no AI.
// AI only reads the label; every verdict here comes from a government notice and cites it.

const SALTS = new Set(('hydrochloride hcl hydrobromide hbr maleate sodium potassium sulphate sulfate citrate phosphate tartrate ' +
  'besylate besilate mesylate succinate fumarate acetate bromide dihydrate trihydrate monohydrate pentahydrate magnesium ' +
  'ip bp usp er sr mr cr xr dt ec anhydrous mg mcg ml g iu m').split(' '));
const MINERALS = new Set('sodium potassium calcium magnesium zinc ferrous ferric ammonium aluminium aluminum copper cupric manganese'.split(' '));
const MAKER_NOISE = new Set('m s ms pvt ltd limited private pharma pharmaceuticals pharmaceutical laboratories labs lab india healthcare co and the plot no'.split(' '));
const CORTICOSTEROIDS = ['betamethasone', 'dexamethasone', 'prednisolone', 'prednisone', 'hydrocortisone', 'methylprednisolone',
  'deflazacort', 'triamcinolone', 'beclomethasone', 'budesonide', 'fluticasone', 'clobetasol', 'mometasone'];
const RANK = { banned: 5, restricted: 4, stayed: 3, close: 2, unsure: 1, clear: 0 };

export function makeMatcher({ banned, alerts, h2, nlem, janAushadhi, synonyms, brands = { files: [], comps: [], brands: [] } }) {
  const syn = new Map();
  for (const [name, aliases] of Object.entries(synonyms)) if (Array.isArray(aliases)) for (const a of aliases) syn.set(a, name);

  // "Chlorpheniramine Maleate IP 2mg" -> "chlorpheniramine"
  function norm(name) {
    let s = String(name).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    s = syn.get(s) ?? s;
    let w = s.split(' ');
    if (!MINERALS.has(w[0])) w = [w[0], ...w.slice(1).filter(x => !SALTS.has(x) && !/^\d/.test(x))];
    s = w.join(' ');
    return syn.get(s) ?? s;
  }
  const set = list => new Set(list.map(norm).filter(Boolean));

  const rows = banned.filter(r => r.status !== 'revoked' && !/animal use/i.test(r.condition + r.text)).map(r => {
    const anyOther = r.text.match(/combinations? of (.+?) with any (?:other|anti)/i);
    let classDrugs = null;
    if (r.rule === 'class' && anyOther) {
      classDrugs = /corticosteroid/i.test(anyOther[1]) ? CORTICOSTEROIDS : anyOther[1].split(/ or |\//).map(norm);
    }
    return { ...r, keys: set(r.ingredients), classDrugs };
  });

  function levelOf(row) {
    if (row.status === 'banned') return row.condition && row.rule === 'single' ? 'restricted' : 'banned';
    if (row.status === 'stayed') return 'stayed';
    return 'restricted'; // restricted, revoked_with_conditions
  }

  // ingredients: ["Nimesulide", "Paracetamol"], form: "dispersible tablet" -> { level, hits:[{level, match, row}], input, unknown }
  // A name we do not recognise (misspelt, Hindi script, a brand) is never treated as safe: the level becomes "unsure".
  // asOf "YYYY-MM-DD": only notices published by then (shows what changed for a medicine saved earlier).
  function checkCombo(ingredients, form = '', asOf = '') {
    const unknown = [], names = [], brandsRead = [];
    for (const raw of ingredients) {
      if (known.has(norm(raw))) { names.push(raw); continue; }
      const { ingredients: found, rest } = readLabelText(raw); // "paracetamol wali goli" -> paracetamol
      const b = !found.length && brandOf(raw); // "Dolo 650" -> paracetamol, from NPPA's price sheets
      if (b) { names.push(...b.ingredients); brandsRead.push({ typed: String(raw).trim(), ...b }); continue; }
      names.push(...found);
      // Anything left that could be a medicine name ("aur निमेसुलाइड", "aur nimesulid") must not be silently dropped.
      if (!found.length || /[\u0900-\u097F]/.test(raw) || rest.some(w => w.length >= 4 && !FILLER.has(w) && !/^\d/.test(w))) unknown.push(String(raw).trim());
    }
    const U = set(names);
    const hits = [];
    for (const row of rows) {
      if (asOf && row.date > asOf) continue;
      const R = row.keys;
      if (row.classDrugs) {
        // "X with any other drug": any combination that contains X. Corticosteroid rule covers internal use only, so it is a "close" match.
        if (U.size > 1 && row.classDrugs.some(d => U.has(d))) {
          hits.push({ level: /internal use/i.test(row.text) ? 'close' : levelOf(row), match: 'class', row });
        }
        continue; // ponytail: other drug-class rules (e.g. "vitamins with anti-inflammatory agents") need a drug-class list; not matched yet
      }
      if (!R.size) continue;
      const shared = [...R].filter(k => U.has(k)).length;
      if (row.rule === 'single') {
        if (shared) hits.push({ level: levelOf(row), match: 'single', row });
      } else if (row.rule === 'contains') {
        if (shared === R.size) hits.push({ level: levelOf(row), match: 'contains', row });
      } else if (shared === R.size && R.size === U.size) {
        // Some bans name one form only ("dispersible tablets"): unless the pack says that form, it is a close match.
        const formOk = !row.form || form.toLowerCase().includes(row.form.toLowerCase().split(' ')[0].replace(/s$/, ''));
        hits.push({ level: formOk ? levelOf(row) : 'close', match: formOk ? 'exact' : 'other_form', row });
      } else if (shared >= 2 && shared === Math.min(R.size, U.size)) {
        // A ban on A+B does not cover A+B+C (and vice versa): never call it banned, tell the user to ask.
        hits.push({ level: 'close', match: 'subset', row });
      }
    }
    hits.sort((a, b) => RANK[b.level] - RANK[a.level]);
    const level = hits[0]?.level ?? (unknown.length ? 'unsure' : 'clear');
    return { level, hits, input: [...U], unknown, brands: brandsRead };
  }

  // Batch numbers: ignore spaces/dashes and treat look-alikes 0/O, 1/I, 8/B as equal.
  const bkey = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/I/g, '1').replace(/B/g, '8');
  const byBatch = new Map();
  for (const a of alerts) {
    const k = bkey(a.batch);
    if (k.length >= 3) byBatch.set(k, [...(byBatch.get(k) ?? []), a]);
  }
  const makerWords = s => new Set(String(s).toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !MAKER_NOISE.has(w)));

  // -> { level: 'alert'|'possible'|'other_maker'|'other_product'|'none', hits:[{alert, makerMatch, productMatch}] }, strongest first.
  // ingredients: the pack's, when known (a photo). One company can reuse a batch code across its medicines, so an alert for
  // Pantoprazole is not about a Nimesulide pack. Unknown on either side (no ingredients, a product name we can't read) = null.
  function checkBatch(batch, maker = '', ingredients = []) {
    const found = byBatch.get(bkey(batch)) ?? [];
    const mine = makerWords(maker), pack = set(ingredients);
    const hits = found.map(a => {
      const theirs = makerWords(a.maker);
      const unknown = !mine.size || !theirs.size || /under investigation/i.test(a.maker);
      const inAlert = pack.size ? set(readLabelText(a.product).ingredients) : new Set();
      return { alert: a, makerMatch: unknown ? null : [...mine].some(w => theirs.has(w)),
        productMatch: inAlert.size ? [...pack].some(i => inAlert.has(i)) : null };
    }).sort((x, y) => (x.productMatch === false) - (y.productMatch === false) || (y.makerMatch === true) - (x.makerMatch === true)
      || (y.alert.type === 'spurious') - (x.alert.type === 'spurious'));
    const ours = hits.filter(h => h.productMatch !== false);
    const level = !hits.length ? 'none' : !ours.length ? 'other_product'
      : ours.some(h => h.makerMatch === true) ? 'alert'
      : ours.some(h => h.makerMatch === null) ? 'possible' : 'other_maker';
    return { level, hits };
  }

  // Schedule H2: top brands must carry a QR code. "Dolo 650 Tablet" -> the DOLO entry.
  const h2Brands = [...new Set(h2.brands.map(b => b.brand))].sort((a, b) => b.length - a.length);
  function h2Check(productName) {
    const p = ' ' + String(productName).toUpperCase().replace(/[^A-Z0-9 -]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const brand = h2Brands.find(b => p.startsWith(' ' + b + ' '));
    return brand ? { brand, products: h2.brands.filter(b => b.brand === brand), notice: h2.notice, date: h2.date } : null;
  }

  // Legal single-ingredient options to show a doctor: NLEM entries + Jan Aushadhi generics with MRP. Never a dose, never "take this".
  const FORM_CUT = /\s(tablets?|capsules?|injection|syrup|oral|suspension|cream|ointment|gel|drops|lotion|solution|powder|inhaler|spray|ip|bp|usp)\b.*$/i;
  const ja = janAushadhi.map(p => ({ ...p, keys: set(p.name.replace(FORM_CUT, '').split(/\s+and\s+|\s*[+,&]\s*/i)) }));
  function alternatives(ingredients) {
    return [...set(ingredients)].map(ing => ({
      ingredient: ing,
      nlem: nlem.filter(m => m.ingredients.length === 1 && norm(m.ingredients[0]) === ing),
      janAushadhi: ja.filter(p => p.keys.size === 1 && p.keys.has(ing) && p.mrp > 0).sort((a, b) => a.mrp - b.mrp).slice(0, 3)
        .map(({ keys, ...p }) => p),
    }));
  }

  // Every ingredient name in the official lists (ban notices, NLEM, Jan Aushadhi) plus synonyms.
  const known = new Set([...rows.flatMap(r => [...r.keys]), ...nlem.flatMap(n => n.ingredients.map(norm)),
    ...ja.flatMap(p => [...p.keys]), ...syn.keys(), ...syn.values()].filter(v => v.length >= 3));
  // Offline fallback: raw OCR text (tesseract) -> known ingredient names, batch number, maker. No AI involved.
  const vocab = [...new Set([...rows.flatMap(r => [...r.keys]), ...nlem.flatMap(n => n.ingredients.map(norm)), ...syn.keys()])]
    .filter(v => v.length >= 4).sort((a, b) => b.length - a.length);
  // Everyday words and salt names around a medicine name (Hinglish, Marathi in Latin letters, English).
  // ponytail: hand list; a word missing here only makes the answer "not sure", never a false green.
  const FILLER = new Set(('mujhe mujhko mere meri mera maza mazi majhe aur ani aani with plus and wali wala vali vala goli goliya goliyan golya dawa dava dawai davai ' +
    'aushadh aushadha tablet tablets capsule capsules syrup suspension injection drops cream ointment lotion dispersible oral liquid liye lie chahiye pahije ' +
    'hai ahe kya kaay safe this that medicine drug please bhai saheb bukhar fever cold khansi sardi dard pain headache naam name the for from ' +
    'hydrochloride maleate sodium potassium citrate sulphate sulfate phosphate acetate hydrobromide besylate mesylate succinate tartrate bromide chloride ' +
    'monohydrate trihydrate dihydrate anhydrous') .split(' '));
  function readLabelText(text) {
    let hay = ' ' + String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
    const found = [];
    for (const v of vocab) {
      if (hay.includes(' ' + v + ' ')) { found.push(norm(v)); hay = hay.split(' ' + v + ' ').join(' | '); }
    }
    const batch = String(text).match(/\b(?:B\.?\s*No|Batch(?:\s*No)?|Lot(?:\s*No)?)\.?\s*[:.]?\s*([A-Z0-9][A-Z0-9\-\/]{2,15})/i)?.[1] ?? null;
    const manufacturer = String(text).match(/(?:Mfd|Mfg|Manufactured)\.?\s*by\s*[:.]?\s*([^\n]{3,80})/i)?.[1].trim() ?? null;
    const form = String(text).match(/\b(dispersible(?: tablets?)?|tablets?|capsules?|syrup|suspension|injection|drops|cream|ointment|gel|lotion|oral liquid)\b/i)?.[1] ?? null;
    return { ingredients: [...new Set(found)], batch, manufacturer, form, rest: hay.split(/[\s|]+/).filter(Boolean) };
  }

  // Brand -> ingredients, from NPPA's ceiling-price calculation sheets: every brand of an NLEM medicine, listed under its
  // composition. A brand name listed with two different compositions is left out, so it stays "not sure".
  // Only numbers, units and form words may be left over: "Dolo 650 tablet" is DOLO, but "Dolo Cold" is another product.
  const BRAND_OK = new Set('mg mcg ml gm g iu tab tabs tablet tablets cap caps capsule capsules syrup suspension injection inj drops strip goli goliya goliyan golya wali wala vali vala ki ka ke ko'.split(' '));
  const brandKey = s => String(s).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/([a-z])(\d)|(\d)([a-z])/g, '$1$3 $2$4')
    .split(/[^a-z0-9]+/).filter(w => w && !/^\d/.test(w) && !BRAND_OK.has(w)).join(' ');
  // Brand names that are also everyday words (or a generic, ORS): typing "new" or "fine" must never pick a medicine.
  const WORDS = new Set('new one easy fine back well sun star life day pill gel ors must can demo fact base tax stat vac pro ace let tri con dope pony emty bact pil wik leon luna sane lone mile safe cold'.split(' '));
  const compIngredients = brands.comps.map(c => [...set(readLabelText(c).ingredients)].sort());
  const byBrand = new Map();
  for (const [brand, c, f] of brands.brands) {
    const k = brandKey(brand), ingredients = compIngredients[c];
    if (k.length < 3 || !ingredients.length || known.has(k) || WORDS.has(k)) continue;
    const seen = byBrand.get(k);
    if (!seen) byBrand.set(k, { brand, ingredients, source: brands.files[f] });
    else if (seen.ingredients.join('+') !== ingredients.join('+')) seen.ambiguous = true;
  }
  function brandOf(text) {
    const b = byBrand.get(brandKey(text));
    return b && !b.ambiguous ? b : null;
  }

  // For rumours ("X is banned"): is X banned by itself, and which banned combinations contain it?
  function aboutIngredient(name) {
    const n = norm(name);
    if (!known.has(n)) return { name: n, known: false, alone: null, combos: [] };
    const alone = rows.find(r => r.rule === 'single' && r.keys.has(n)) ?? null;
    const combos = rows.filter(r => r.rule !== 'single' && r.status === 'banned' && r.keys.has(n));
    return { name: n, known: true, alone, combos };
  }

  return { norm, checkCombo, checkBatch, h2Check, alternatives, readLabelText, aboutIngredient };
}

// A forwarded message about one medicine: the lists decide, whatever the message claims. The claim only picks the heading,
// so a forward calling a banned medicine "safe now" or "ban lifted" still shows the ban and its order.
// a: aboutIngredient(name); level: checkCombo([name]).level, the name box's own verdict (banned / restricted / stayed).
// Returns string keys for shared/strings.js and the list rows to cite.
export function judgeClaim(a, claim, level) {
  // "X is fake": CDSCO lists fake and failed batches by batch number, never a whole brand, so point to the batch check.
  const fake = ['fake', 'recalled'].includes(claim) && !(a.known && a.alone);
  if (fake) return { cls: 'info', head: 'claimFake', body: 'say_claimFake', list: [] };
  if (!a.known) return { cls: 'unsure', head: 'unsure', body: 'say_unsure', list: [] };
  if (a.alone && level !== 'banned') return { cls: level, head: level, body: 'say_' + level, list: [a.alone] };
  if (a.alone) return claim === 'banned' ? { cls: 'banned', head: 'claimTrue', body: 'say_claimTrue', list: [a.alone] }
    : claim === 'safe' ? { cls: 'banned', head: 'claimStillBanned', body: 'say_claimStillBanned', list: [a.alone] }
    : { cls: 'banned', head: 'banned', body: 'say_banned', list: [a.alone] };
  if (a.combos.length) return { cls: 'close', head: ['banned', 'safe'].includes(claim) ? 'claimMisleading' : 'claimCombos', body: 'say_claimMisleading', list: a.combos.slice(0, 3) };
  if (claim === 'banned') return { cls: 'clear', head: 'claimNoBan', body: 'say_claimNoBan', list: [] };
  if (claim === 'safe') return { cls: 'clear', head: 'claimNoBan', body: 'say_clear', list: [] };
  return { cls: 'info', head: 'claimOther', body: 'say_claimOther', list: [] };
}

// "Nimesulide + Paracetamol", "nimesulide, paracetamol", "Nimesulide and Paracetamol" -> ["Nimesulide", "Paracetamol"]
export const parseIngredients = text => String(text).split(/\s*[+,&\n]\s*|\s+and\s+/i).map(s => s.trim()).filter(Boolean);
