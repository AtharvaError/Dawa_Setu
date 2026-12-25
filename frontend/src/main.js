import { makeMatcher, parseIngredients, judgeClaim } from '../../shared/matcher.js';
import { mountBhai } from './bhai.js';
import { RAW, FDA, NEON, T, ddmmyyyy } from '../../shared/strings.js';
import { smsVerdict } from '../../shared/sms.js';
import banned from '../../data/build/banned_fdc.json';
import h2 from '../../data/build/schedule_h2.json';
import nlem from '../../data/build/nlem.json';
import synonyms from '../../data/build/synonyms.json';


let lang = localStorage.getItem('lang') || 'mr';
const t = k => T[lang][k] ?? T.en[k] ?? k;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);

let m, janAushadhi = [], alerts = [], brands;
const build = (a = alerts) => (m = makeMatcher({ banned, alerts: (alerts = a), h2, nlem, janAushadhi, synonyms, brands }));
build();
// The Jan Aushadhi price list (55 KB of a 121 KB first load) arrives right after the page; until then a name found
// only in that list reads "not sure", never green.
import('../../data/build/jan_aushadhi.json').then(({ default: ja }) => { janAushadhi = ja; build(); });
// Brand names ("Dolo 650") -> ingredients, from NPPA's price sheets. Until it arrives a brand reads "not sure".
import('../../data/build/brands.json').then(({ default: b }) => { brands = b; build(); });
let withAlerts = null; // the 2.8 MB alert list loads only when it is needed
const loadAll = () => withAlerts ??= import('../../data/build/alerts.json').then(({ default: a }) => build(a));
// Online, Neon Postgres returns just this batch's alerts (a few KB on 3G); offline or on any error, the bundled full list.
async function loadAlerts(batch) {
  if (withAlerts || !batch || !navigator.onLine) return loadAll();
  const r = await fetch(`${NEON.api}/batch?no=${encodeURIComponent(batch)}`, { signal: AbortSignal.timeout(6000) })
    .then(r => r.json()).catch(() => null);
  if (!r?.ok) return loadAll();
  build(r.alerts);
}

// Anonymous count of each verdict shown (tool, verdict, official names only), once per page load. Never blocks the answer.
const counted = new Set();
let liveRows = []; // today's checks by verdict, from Neon Realtime (see the end of this file)
function count(kind, level, names = []) {
  names = [...names].sort(); // "paracetamol + nimesulide" and "nimesulide + paracetamol" are one combination on the impact page
  const key = [kind, level, ...names].join('|');
  if (!navigator.onLine || counted.has(key)) return;
  counted.add(key);
  fetch(`${NEON.api}/check`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind, level, names: names.slice(0, 8) }), keepalive: true }).catch(() => {});
}

let last = null; // re-render the last result when the language changes
function setLang(l) {
  lang = l; localStorage.setItem('lang', l); document.documentElement.lang = l;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-alt]').forEach(el => { el.alt = t(el.dataset.alt); });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
  if (typeof renderMeds === 'function') renderMeds();
  if (liveRows.length) renderLive();
  renderShots();
  if (last) last();
}

// Read the verdict aloud for people who find reading hard. Marathi falls back to a Hindi voice (same script) if the phone has none.
const VOICE_LANG = { mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' };
const speakBtn = key => 'speechSynthesis' in window ? `<button type="button" class="speak" data-speak="${key}">${t('speak')}</button>` : '';
const sayBtn = text => 'speechSynthesis' in window ? `<button type="button" class="speak" data-say="${esc(text)}">${t('speak')}</button>` : '';
const say = (key, el) => sayText(`${t(key)}. ${t('say_' + key)}`, el);

// Voice look: the mic is a glowing orb; under it a row of sound-wave bars, flat while listening, moving once a voice is
// heard (or while the answer is spoken). CSS-only animation, no audio analysis, so it costs nothing on a cheap phone.
const MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
function waveFor(btn) {
  const host = btn.closest('.row, .compose');
  if (host.nextElementSibling?.classList.contains('wave')) return host.nextElementSibling;
  const wv = Object.assign(document.createElement('div'), { className: 'wave', hidden: true });
  wv.innerHTML = Array.from({ length: 23 }, (_, i) => `<i style="height:${8 + Math.round(24 * Math.abs(Math.sin(i * 0.7)))}px;animation-delay:-${(i * 0.17 % 1).toFixed(2)}s"></i>`).join('') + '<span role="status"></span>';
  host.after(wv);
  return wv;
}
function talking(el, on) {
  el?.classList.toggle('talk', on);
  if (!el?.classList.contains('mic')) return;
  const wv = waveFor(el);
  if (!on && !wv.classList.contains('talk')) return; // a voice that ended late must not wipe "listening" or "try again"
  wv.hidden = !on; wv.className = on ? 'wave talk' : 'wave'; wv.lastChild.textContent = on ? t('speaking') : '';
}
const fmt = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
// el: the control that is "talking" (a 🔊 button or the mic orb), animated while the voice plays.
function sayText(text, el) {
  const u = new SpeechSynthesisUtterance(text);
  u.onstart = () => talking(el, true); u.onend = u.onerror = () => talking(el, false);
  const voices = speechSynthesis.getVoices();
  const v = voices.find(v => v.lang.replace('_', '-').startsWith(VOICE_LANG[lang])) || (lang === 'mr' && voices.find(v => v.lang.startsWith('hi')));
  u.lang = v?.lang || VOICE_LANG[lang]; if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

const nextSteps = () => `
  <h4>${t('nextTitle')}</h4>
  <ol><li>${t('next1')}</li><li>${t('next2')}</li><li>${t('next3')}</li></ol>
  <div class="actions">
    <a href="${FDA.tel}">📞 ${t('callFda')} — ${FDA.num}</a>
    <a class="secondary" href="${FDA.web}" target="_blank" rel="noopener">${t('reportOnline')}</a>
  </div>`;

function altCard(ingredients) {
  // Only ingredients with no ban or condition of their own: never offer "Nimesulide Tablets" (not for children under 12)
  // as the option after a banned nimesulide combination.
  const items = m.alternatives(ingredients).filter(a => (a.nlem.length || a.janAushadhi.length) && m.checkCombo([a.ingredient]).level === 'clear');
  if (!items.length) return '';
  return `<div class="result info"><h3>${t('altTitle')}</h3><p class="small">${t('altNote')}</p>
    ${items.map(a => `<div class="hit"><b>${esc(a.ingredient)}</b>
      ${a.nlem.length ? `<div class="small">✔ ${t('nlemTag')}</div>` : ''}
      ${a.janAushadhi.length ? `<ul>${a.janAushadhi.map(p => `<li>${t('jaTag')}: ${esc(p.name)} — ${esc(p.unit)} — ${t('mrp')} ₹${esc(p.mrp)}</li>`).join('')}</ul>` : ''}
    </div>`).join('')}</div>`;
}

// How fresh the answer is, on every verdict: when the lists were downloaded and the newest batch-alert month (set at build).
const DATES = __DATA_DATES__;
const asOf = () => `<p class="small">🗓 ${fmt(t('listsAsOf'), { d: ddmmyyyy(DATES.lists) })} · ${fmt(t('alertsUpTo'), { m: new Date(DATES.alerts + '-15').toLocaleDateString(VOICE_LANG[lang] + '-u-nu-latn', { month: 'long', year: 'numeric' }) })}</p>`;

let current = null; // the medicine on screen, for "save"
function renderCombo(ingredients, form, brand) {
  const r = m.checkCombo(ingredients, form);
  current = { ingredients: r.input, form, brand };
  count('combo', r.level, r.level === 'unsure' ? [] : r.input);
  // Missing word: a ban that names one form only ("injection") decides the answer, so ask for that one detail.
  const forms = form ? [] : [...new Set(r.hits.filter(h => h.match === 'other_form').map(h => h.row.form))];
  const ask = forms.length ? `<div class="result info">${speakBtn('askForm')}<h3>❓ ${t('askForm')}</h3><p>${t('say_askForm')}</p>
      <div class="chips">${forms.map(f => `<button type="button" data-form="${esc(f)}">${esc(f)}</button>`).join('')}
      <button type="button" data-form="other">${t('otherForm')}</button></div></div>` : '';
  const worry = ['banned', 'restricted', 'stayed', 'close'].includes(r.level);
  const pharma = worry ? `<div class="chips"><button type="button" data-pharma>${t('askPharmacist')}</button></div>
      <div class="pharma" hidden><b>${t('pharmaTitle')}</b><br>Ingredients: ${esc(r.input.join(' + '))}${form ? ' · ' + esc(form) : ''}
      ${r.hits.slice(0, 3).map(h => `<br>• ${esc(h.row.notice)} (${ddmmyyyy(h.row.date)}): ${esc(h.row.text)}${h.row.condition ? ' — ' + esc(h.row.condition) : ''}`).join('')}
      <br><span class="small">Source: CDSCO / Gazette of India. Please check the pack against this order.</span></div>` : '';
  // "Not sure" (usually a brand name like Dolo 650): the composition is printed on the back of the strip, so offer the camera.
  // A photo taken here joins any earlier one of the same pack and both are read together.
  const back = r.level === 'unsure' || r.brands.length ? `<div class="chips"><button type="button" data-backphoto>${t('backPhoto')}</button></div>` : '';
  // The phone's own SMS app, pre-filled with the same short verdict the SMS line sends: no account, works on any plan.
  const save = r.input.length && r.level !== 'unsure' ? `<div class="chips"><button type="button" data-save>${t('save')}</button>
      <a class="sms" href="sms:?&body=${encodeURIComponent(smsVerdict(m, lang, { names: r.input, form }))}">${t('smsSend')}</a></div>` : '';
  const shown = r.level === 'banned' ? r.hits.filter(h => h.level === 'banned') : r.hits; // an exact ban hides the near-misses
  const hits = shown.slice(0, 5).map(h => `<div class="hit">
      <b>${esc(h.row.text)}</b>
      <span class="small">${t(h.match)} · ${t(h.level)}</span><br>
      ${['contains', 'single'].includes(h.match) ? `<span class="small">${t('triggeredBy')}: ${esc([...h.row.keys].filter(k => r.input.includes(k)).join(' + '))}</span><br>` : ''}
      ${esc(h.row.notice)} · ${ddmmyyyy(h.row.date)} · <a href="${RAW + h.row.source}" target="_blank" rel="noopener">${t('readNotice')}</a>
      ${h.row.form ? `<div class="small">${esc(h.row.form)}</div>` : ''}
      ${h.row.condition ? `<div><b>${t('condition')}:</b> ${esc(h.row.condition)}</div>` : ''}
    </div>`).join('');
  // A brand read from NPPA's list: say where the ingredients came from, and ask the user to check them on the strip.
  const read = r.brands.map(b => `<p class="note">${fmt(t('brandNote'), { b: `<b>${esc(b.brand)}</b>`, i: `<b>${esc(b.ingredients.join(' + '))}</b>` })}
      <br><span class="small">${esc(b.source.title)} · ${ddmmyyyy(b.source.date)} · <a href="${esc(b.source.url)}" target="_blank" rel="noopener">${t('readNotice')}</a></span></p>`).join('');
  const qr = (brand || r.brands[0]?.typed) && m.h2Check(brand || r.brands[0].typed);
  return ask + read + `<div class="result ${r.level}">${speakBtn(r.level)}<h3>${t(r.level)}</h3><p>${t('say_' + r.level)}</p>
      <p class="small">${t('youTyped')}: ${esc(r.input.join(' + '))}${form ? ' · ' + esc(form) : ''}${r.unknown?.length ? ` · ${t('notKnown')}: ${esc(r.unknown.join(', '))}` : ''}</p>${asOf()}
      ${hits}${r.level === 'banned' ? nextSteps() : ''}${pharma}${back}${save}</div>
    ${qr ? `<div class="result info"><h3>${t('h2Title')}: ${esc(qr.brand)}</h3><p>${t('h2Say')}</p>
      <p class="small">${esc(qr.notice)} · ${ddmmyyyy(qr.date)}</p></div>` : ''}
    ${['banned', 'close', 'stayed'].includes(r.level) ? altCard(r.input) : ''}`;
}

function renderBatch(batch, maker, ingredients = []) {
  const r = m.checkBatch(batch, maker, ingredients);
  count('batch', r.level);
  // Strongest alert first (checkBatch sorts); the heading names it (fake / failed test) only when the maker matches.
  const hits = r.hits;
  const kind = r.level === 'alert' ? hits[0].alert.type : r.level;
  return `<div class="result ${r.level === 'alert' ? 'banned' : r.level}">${speakBtn(kind)}<h3>${t(kind)}</h3><p>${t('say_' + kind)}</p>${asOf()}
    ${hits.slice(0, 5).map(({ alert: a }) => `<div class="hit"><b>${esc(a.product)}</b>
      Batch ${esc(a.batch)} · ${t(a.type)}<br>
      ${t('maker')}: ${esc(a.maker)}<br>
      ${t('lab')}: ${esc(a.lab)} · ${t('month')}: ${esc(a.month)}
      ${a.result ? `<div class="small">${esc(a.result)}</div>` : ''}</div>`).join('')}
    ${['alert', 'possible'].includes(r.level) ? nextSteps() : ''}</div>`;
}

// The blister strip: four pockets, one open tool at a time.
function openPanel(id) {
  document.querySelectorAll('.pocket').forEach(p => p.setAttribute('aria-pressed', p.dataset.panel === id));
  document.querySelectorAll('.tool .panels > .panel').forEach(f => { f.hidden = f.id !== id; });
}
document.querySelectorAll('.pocket').forEach(p => p.addEventListener('click', () => {
  openPanel(p.dataset.panel);
  if (p.dataset.panel === 'photo' && matchMedia('(max-width: 859px)').matches) return $('#pic').click(); // phone: straight to the camera
  $('#' + p.dataset.panel).querySelector('input:not([hidden]), textarea')?.focus({ preventScroll: true });
}));
openPanel('photo');

function show(html) { $('#out').innerHTML = html; $('#out').scrollIntoView({ behavior: 'smooth' }); }

$('#combo').addEventListener('submit', async e => {
  e.preventDefault();
  const typed = $('#ing').value, ingredients = parseIngredients(typed);
  const form = $('#form').value.trim(), brand = $('#brand').value.trim();
  last = () => show(ingredients.length ? renderCombo(ingredients, form, brand) : `<p>${t('empty')}</p>`);
  last();
  // Names we don't recognise (Hindi script, misspelt): ask the AI to fix the spelling, then the matcher decides again.
  if (!ingredients.length || !m.checkCombo(ingredients, form).unknown.length || !navigator.onLine) return;
  const r = await fetch('/api/read-label', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: typed }) })
    .then(r => r.json()).catch(() => ({}));
  if (!r.ok || !(r.names?.length || r.brand) || typed !== $('#ing').value) return;
  // A typed brand ("Dolo 650 aur cetirizine") stays in as a name we can't verify: we never guess what a brand contains,
  // so the verdict can't turn green on the other names alone.
  const names = [...(r.names || []), r.brand].filter(Boolean);
  last = () => show(`<p class="note">${t('aiUnderstood')}: <b>${esc(names.join(' + '))}</b></p>` + renderCombo(names, form, brand || r.brand || ''));
  last();
});

// Photo -> shrink to ~1200 px JPEG in the browser (cheap upload on 3G) -> AI reads the text -> the matcher decides.
async function shrink(file, max = 1200) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

async function readWithAI(images) {
  const r = await fetch('/api/read-label', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ images }) });
  const j = await r.json().catch(() => ({}));
  return j.ok ? j.label : null;
}

async function readOnPhone(images) { // fallback when offline or the AI is unavailable: read each side, match on all the text
  const { default: Tesseract } = await import('tesseract.js');
  let text = '';
  for (const img of images) text += '\n' + (await Tesseract.recognize(img, 'eng')).data.text;
  return { ...m.readLabelText(text), legible: true };
}

// Several photos of one pack (front, back, sides) are read together, so the ingredients and the batch number can be on different sides.
const MAX_SHOTS = 4;
let shots = [], photoBusy = false, photoReading = false;
function renderShots() {
  $('#shots').hidden = !shots.length;
  $('#shots').innerHTML = shots.map((s, i) => `<figure><img src="${s}" alt="${t('photoN')} ${i + 1}"><button type="button" data-drop="${i}" aria-label="${t('removePhoto')} ${i + 1}">×</button></figure>`).join('');
  $('#addShots').hidden = shots.length >= MAX_SHOTS;
  $('#picLabel').dataset.t = shots.length ? 'addPhoto' : 'takePhoto';
  $('#picLabel').textContent = t($('#picLabel').dataset.t);
  $('#cameraBtn').className = shots.length ? 'btn2 gal photo-btn' : 'submit photo-btn'; // once a photo is in, "Check" is the main button
  const go = $('#submitShots');
  go.hidden = !shots.length;
  go.disabled = photoBusy;
  go.dataset.t = photoReading ? 'reading' : 'scanPhotos';
  go.textContent = t(go.dataset.t);
  $('#photo').setAttribute('aria-busy', String(photoBusy));
  document.querySelectorAll('#photo [data-pick], #shots [data-drop]').forEach(b => { b.disabled = photoBusy; });
}
async function addShots(e) {
  const files = [...e.target.files].slice(0, MAX_SHOTS - shots.length);
  e.target.value = '';
  if (!files.length || photoBusy) return;
  photoBusy = true;
  renderShots();
  let added = 0;
  try {
    for (const f of files) {
      try { shots.push(await shrink(f)); added++; } catch {}
    }
    if (added) { last = null; $('#out').innerHTML = ''; }
    if (added !== files.length) { last = () => show(`<p class="note">${t('photoFail')}</p>`); last(); }
  } finally { photoBusy = false; renderShots(); }
}
document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => $('#' + b.dataset.pick).click()));
$('#pic').addEventListener('change', addShots);
$('#gal').addEventListener('change', addShots);
$('#shots').addEventListener('click', e => {
  const b = e.target.closest('[data-drop]'); if (!b || photoBusy) return;
  shots.splice(+b.dataset.drop, 1);
  last = null; $('#out').innerHTML = '';
  renderShots();
});
$('#photo').addEventListener('submit', async e => {
  e.preventDefault();
  if (!shots.length || photoBusy) return;
  photoBusy = photoReading = true;
  last = null;
  renderShots();
  try { await readShots(); }
  catch { last = () => show(`<p class="note">${t('photoFail')}</p>`); last(); }
  finally { photoBusy = photoReading = false; renderShots(); }
});

async function readPack(images) {
  let label = null, note = 'aiRead';
  try {
    label = navigator.onLine ? await readWithAI(images).catch(() => null) : null;
    if (!label) { note = 'ocrRead'; label = await readOnPhone(images); }
  } catch { label = null; }
  return { label, note };
}

async function readShots() {
  if (!shots.length) return;
  show(`<p>${t('reading')}</p>`);
  const { label, note } = await readPack(shots);
  if (!label) { last = () => show(`<p class="note">${t('photoFail')}</p>`); return last(); }
  if (label.legible === false) { last = () => show(`<p class="note">${t('blurry')}</p>`); return last(); }

  const names = (label.ingredients || []).map(i => i.name ?? i);
  // Part of the list out of the photo (cut off, glare): keep a placeholder the matcher can't verify, so a pack whose
  // hidden ingredient is the banned one never shows green. Real ban matches on what was read still show.
  const cut = label.complete === false && names.length;
  const judged = cut ? [...names, t('restOfList')] : names;
  $('#ing').value = names.join(' + ');
  $('#form').value = label.form || '';
  $('#brand').value = label.brand || '';
  $('#bno').value = label.batch || '';
  $('#maker').value = label.manufacturer || '';
  if (label.batch) await loadAlerts(label.batch);
  const many = shots.length > 1 ? ' ' + fmt(t('photosRead'), { n: shots.length }) : '';
  last = () => show(`<p class="note">${t(note)}${many}</p>` + (cut ? `<p class="note">${t('cutPhoto')}</p>` : '') +
    (names.length ? renderCombo(judged, label.form || '', label.brand || '') : `<p class="note">${t('empty')}</p>`) +
    // A cut-off ingredient list can't rule an alert's medicine out, so it is compared only when the read is complete.
    (label.batch ? renderBatch(label.batch, label.manufacturer || '', cut ? [] : names) : ''));
  last();
}

$('#batch').addEventListener('submit', async e => {
  e.preventDefault();
  const batch = $('#bno').value.trim(), maker = $('#maker').value.trim();
  show(`<p>${t('loading')}</p>`);
  await loadAlerts(batch);
  last = () => show(renderBatch(batch, maker));
  last();
});

document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
$('#out').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.speak) say(d.speak, b);
  if (d.say) sayText(d.say, b);
  if (d.form) { $('#form').value = d.form === 'other' ? t('otherForm') : d.form; $('#combo').requestSubmit(); }
  if ('pharma' in d) { b.closest('.result').querySelector('.pharma').hidden = false; sayText(t('pharmaLine')); }
  if ('save' in d && current) { saveMed(current); b.replaceWith(Object.assign(document.createElement('p'), { className: 'saved', textContent: t('savedOk') })); }
  if ('share' in d) navigator.share ? navigator.share({ text: d.share }).catch(() => {}) : navigator.clipboard?.writeText(d.share).then(() => { b.textContent = t('copied'); });
  if ('go' in d) { openPanel('photo'); $('#check').scrollIntoView({ behavior: 'smooth' }); }
  if ('backphoto' in d) backPhoto();
});
function backPhoto() { openPanel('photo'); $('#check').scrollIntoView({ behavior: 'smooth' }); $('#pic').click(); }

// My medicines: saved on this phone only. Each visit re-checks them against the current lists and shows any new order.
// ?asof=2025-01-01 saves as if checked on that date (demo: a later real notice then shows up as new).
const ASOF = new URLSearchParams(location.search).get('asof') || '';
const meds = () => JSON.parse(localStorage.getItem('meds') || '[]');
function saveMed({ ingredients, form, brand }) {
  const r = m.checkCombo(ingredients, form, ASOF);
  const list = meds().filter(x => x.ingredients.join('+') !== ingredients.join('+') || x.form !== form);
  list.unshift({ ingredients, form, brand, level: r.level, notices: r.hits.map(h => h.row.notice), savedOn: ASOF || new Date().toISOString().slice(0, 10) });
  localStorage.setItem('meds', JSON.stringify(list.slice(0, 20)));
  renderMeds();
}
function renderMeds() {
  const list = meds();
  $('#meds').hidden = !list.length;
  $('#meds').innerHTML = list.length ? `<div class="result info"><h3>${t('myMeds')}</h3>${list.map((x, i) => {
    const r = m.checkCombo(x.ingredients, x.form);
    const fresh = r.hits.filter(h => !x.notices.includes(h.row.notice));
    const name = esc(x.brand || x.ingredients.join(' + '));
    return `<div class="hit"><b>${name}</b><span class="small">${t('savedOn')}: ${ddmmyyyy(x.savedOn)}</span>
      ${fresh.length ? `<div class="result ${r.level}" style="margin:6px 0">${sayBtn(t('newNotice') + '. ' + name + '. ' + t(r.level))}<b>${t('newNotice')}</b>
        <div>${t('was')}: ${t(x.level)} → ${t('now')}: <b>${t(r.level)}</b></div>
        ${fresh.slice(0, 3).map(h => `<div class="small">• ${esc(h.row.notice)} · ${ddmmyyyy(h.row.date)} · ${esc(h.row.text)} · <a href="${RAW + h.row.source}" target="_blank" rel="noopener">${t('readNotice')}</a></div>`).join('')}</div>`
      : `<div class="small">✔ ${t('noChange')}</div>`}
      <div class="chips"><button type="button" data-remove="${i}">${t('remove')}</button></div></div>`;
  }).join('')}</div>` : '';
}
$('#meds').addEventListener('click', e => {
  const b = e.target.closest('[data-remove],[data-say]'); if (!b) return;
  if (b.dataset.say) return sayText(b.dataset.say);
  localStorage.setItem('meds', JSON.stringify(meds().filter((_, i) => i !== +b.dataset.remove)));
  renderMeds();
});

// Check a forwarded message: the AI says what the rumour claims; the government lists say what is true.
let shotFile = null;
$('#shot').addEventListener('change', e => { shotFile = e.target.files[0] || null; $('#shotName').textContent = shotFile?.name || ''; });
$('#msg').addEventListener('submit', async e => {
  e.preventDefault();
  const text = $('#claim').value.trim();
  if (!text && !shotFile) return;
  show(`<p>${t('msgReading')}</p>`);
  let r = null;
  if (navigator.onLine) {
    const image = shotFile ? await shrink(shotFile).catch(() => null) : null;
    r = await fetch('/api/read-label', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ claim: text, image }) })
      .then(x => x.json()).catch(() => null);
  }
  if (!r?.ok) r = { names: m.readLabelText(text).ingredients, claim: /बंदी|प्रतिबंध|ban/i.test(text) ? 'banned' : 'other', summary: '' }; // offline: word match
  last = () => show(renderClaim(r));
  last();
});

function renderClaim({ names = [], claim, summary }) {
  let said = summary ? `<p class="note">${t('msgSays')}: ${esc(summary)}</p>` : '';
  if (!names.length) return said + `<p class="note">${t('empty')}</p>`;
  const read = [];
  if (claim !== 'fake' && claim !== 'recalled') names = names.flatMap(n => {
    const b = !m.aboutIngredient(n).known && m.checkCombo([n]).brands[0];
    if (b) read.push(`<p class="note">${fmt(t('brandNote'), { b: `<b>${esc(b.brand)}</b>`, i: `<b>${esc(b.ingredients.join(' + '))}</b>` })}</p>`);
    return b ? b.ingredients : [n];
  });
  said += read.join('');
  // "Codeine and chlorpheniramine syrup": a ban is usually on the combination, so check the names together first;
  // one by one, each would read "not banned outright".
  const known = names.length > 1 && names.every(n => m.aboutIngredient(n).known);
  const together = known && ['banned', 'restricted', 'stayed', 'close'].includes(m.checkCombo(names).level)
    ? `<p class="note">${t('msgTogether')}: <b>${esc(names.join(' + '))}</b></p>` + renderCombo(names, '', '') : '';
  return said + together + names.slice(0, 3).map(name => {
    const a = m.aboutIngredient(name), n = a.known ? a.name : name;
    const v = judgeClaim(a, claim, m.checkCombo([n]).level), { cls, list } = v, head = t(v.head), body = fmt(t(v.body), { n, c: a.combos.length });
    count('msg', cls, a.known ? [n] : []);
    const share = `${head}: ${n}\n${body}\n${list.map(r => `• ${r.text} (${r.notice}, ${ddmmyyyy(r.date)})`).join('\n')}\n${t('fixSource')}`;
    return `<div class="result ${cls}">${sayBtn(head + '. ' + body)}<h3>${esc(head)}: ${esc(n)}</h3><p>${esc(body)}</p>${asOf()}
      ${list.length ? `<b>${cls === 'close' ? t('combosEg') : ''}</b>` : ''}
      ${list.map(r => `<div class="hit"><b>${esc(r.text)}</b>${esc(r.notice)} · ${ddmmyyyy(r.date)} · <a href="${RAW + r.source}" target="_blank" rel="noopener">${t('readNotice')}</a>
        ${r.condition ? `<div><b>${t('condition')}:</b> ${esc(r.condition)}</div>` : ''}</div>`).join('')}
      <div class="chips"><button type="button" data-share="${esc(share)}">${t('shareFix')}</button><button type="button" data-go>${t('checkYours')}</button></div></div>`;
  }).join('');
}

// Voice input in the chosen language; Hindi/Marathi words are spelt out by the AI when the form is checked.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
// One listening helper for the name box and the Bhai chat.
function listen(btn, input, done) {
  const rec = new SR();
  rec.lang = VOICE_LANG[lang]; rec.interimResults = false; rec.maxAlternatives = 1;
  const before = input.placeholder, wv = waveFor(btn);
  let heard = false, failed = '';
  speechSynthesis?.cancel();
  btn.classList.add('on'); input.placeholder = t('listening');
  wv.hidden = false; wv.className = 'wave'; wv.lastChild.textContent = t('listening');
  rec.onsoundstart = () => wv.classList.add('heard');
  rec.onresult = e => { heard = true; done(e.results[0][0].transcript); };
  rec.onerror = e => { failed = e.error; };
  rec.onend = () => {
    btn.classList.remove('on'); input.placeholder = before; wv.className = 'wave';
    if (heard) return void (wv.hidden = true);
    // Say why nothing happened instead of going quiet: no voice heard, or the microphone is blocked.
    wv.lastChild.textContent = t(failed === 'not-allowed' || failed === 'service-not-allowed' ? 'micBlocked' : 'micRetry');
    setTimeout(() => { if (!btn.classList.contains('on')) wv.hidden = true; }, 4000);
  };
  rec.start();
}
if (SR) {
  $('#mic').hidden = false; $('#micHint').hidden = false;
  $('#mic').addEventListener('click', () => listen($('#mic'), $('#ing'), said => {
    // Use the tidy names only for a complete read: "paracetamol aur nimesulid" keeps the full words, so nothing is dropped.
    const read = m.readLabelText(said), found = read.ingredients;
    $('#ing').value = found.length && !m.checkCombo([said]).unknown.length ? found.join(' + ') : said;
    if (read.form) $('#form').value = read.form; // "...dispersible tablets" said aloud fills the form too
    // Asked by voice, answered by voice: read out the first card that appears (the verdict, or the "which form?" question).
    new MutationObserver((_, o) => { const s = $('#out .speak'); if (s) { o.disconnect(); say(s.dataset.speak, $('#mic')); } })
      .observe($('#out'), { childList: true, subtree: true });
    $('#combo').requestSubmit();
  }));
}

// Offline: the service worker keeps the app and the government lists on the phone after the first visit.
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
const netState = () => { $('#offline').hidden = navigator.onLine; };
addEventListener('online', netState); addEventListener('offline', netState); netState();

setLang(lang);

// Photos open up as they scroll into view; without JS or with reduced motion they are simply shown.
document.documentElement.classList.add('js');
const reveal = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } }), { threshold: .25 });
document.querySelectorAll('[data-reveal]').forEach(el => reveal.observe(el));
mountBhai({ matcher: () => m, loadAlerts, say: sayText, raw: RAW, translate: t, formatDate: ddmmyyyy, count, listen: SR ? listen : null, shrink, readPack });
document.querySelectorAll('.mic').forEach(b => { b.innerHTML = MIC_SVG; });

// Live line: today's checks across all users, pushed by Neon Realtime (no polling). Online only; the SDK loads on demand.
// ponytail: the sealed query is for the day the page opened; it rolls over on the next page load.
function renderLive() {
  const n = liveRows.reduce((s, r) => s + r.n, 0), b = liveRows.filter(r => ['banned', 'alert'].includes(r.level)).reduce((s, r) => s + r.n, 0);
  $('#live').hidden = !n;
  $('#liveText').textContent = fmt(t('liveLine'), { n, b });
}
// The live line waits 3 s so its 38 KB client doesn't compete with the checker on 3G.
if (navigator.onLine) setTimeout(() => import('@neon/realtime/client').then(({ createRealtimeClient }) => {
  const seal = () => fetch(`${NEON.api}/live`, { method: 'POST' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const sub = createRealtimeClient({ url: NEON.realtime }).subscribe({ sealer: { seal } });
  sub.onChange(s => { liveRows = s.data ?? []; renderLive(); });
  sub.autoRenew();
}).catch(() => {}), 3000);
