import { makeMatcher, parseIngredients } from '../shared/matcher.js';
import { RAW, FDA, T, ddmmyyyy } from '../shared/strings.js';
import banned from '../data/build/banned_fdc.json';
import h2 from '../data/build/schedule_h2.json';
import nlem from '../data/build/nlem.json';
import janAushadhi from '../data/build/jan_aushadhi.json';
import synonyms from '../data/build/synonyms.json';


let lang = localStorage.getItem('lang') || 'mr';
const t = k => T[lang][k] ?? T.en[k] ?? k;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);

let m = makeMatcher({ banned, alerts: [], h2, nlem, janAushadhi, synonyms });
let withAlerts = null; // the 2.8 MB alert list loads only on the first batch check
const loadAlerts = () => withAlerts ??= import('../data/build/alerts.json').then(({ default: alerts }) =>
  (m = makeMatcher({ banned, alerts, h2, nlem, janAushadhi, synonyms })));

let last = null; // re-render the last result when the language changes
function setLang(l) {
  lang = l; localStorage.setItem('lang', l); document.documentElement.lang = l;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
  if (last) last();
}

// Read the verdict aloud for people who find reading hard. Marathi falls back to a Hindi voice (same script) if the phone has none.
const VOICE_LANG = { mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' };
const speakBtn = key => 'speechSynthesis' in window ? `<button type="button" class="speak" data-speak="${key}">${t('speak')}</button>` : '';
function say(key) {
  const u = new SpeechSynthesisUtterance(`${t(key)}. ${t('say_' + key)}`);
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
  const items = m.alternatives(ingredients).filter(a => a.nlem.length || a.janAushadhi.length);
  if (!items.length) return '';
  return `<div class="result info"><h3>${t('altTitle')}</h3><p class="small">${t('altNote')}</p>
    ${items.map(a => `<div class="hit"><b>${esc(a.ingredient)}</b>
      ${a.nlem.length ? `<div class="small">✔ ${t('nlemTag')}</div>` : ''}
      ${a.janAushadhi.length ? `<ul>${a.janAushadhi.map(p => `<li>${t('jaTag')}: ${esc(p.name)} — ${esc(p.unit)} — ${t('mrp')} ₹${esc(p.mrp)}</li>`).join('')}</ul>` : ''}
    </div>`).join('')}</div>`;
}

function renderCombo(ingredients, form, brand) {
  const r = m.checkCombo(ingredients, form);
  const shown = r.level === 'banned' ? r.hits.filter(h => h.level === 'banned') : r.hits; // an exact ban hides the near-misses
  const hits = shown.slice(0, 5).map(h => `<div class="hit">
      <b>${esc(h.row.text)}</b>
      <span class="small">${t(h.match)} · ${t(h.level)}</span><br>
      ${esc(h.row.notice)} · ${ddmmyyyy(h.row.date)} · <a href="${RAW + h.row.source}" target="_blank" rel="noopener">${t('readNotice')}</a>
      ${h.row.form ? `<div class="small">${esc(h.row.form)}</div>` : ''}
      ${h.row.condition ? `<div><b>${t('condition')}:</b> ${esc(h.row.condition)}</div>` : ''}
    </div>`).join('');
  const qr = brand && m.h2Check(brand);
  return `<div class="result ${r.level}">${speakBtn(r.level)}<h3>${t(r.level)}</h3><p>${t('say_' + r.level)}</p>
      <p class="small">${t('youTyped')}: ${esc(r.input.join(' + '))}${form ? ' · ' + esc(form) : ''}${r.unknown?.length ? ` · ${t('notKnown')}: ${esc(r.unknown.join(', '))}` : ''}</p>
      ${hits}${r.level === 'banned' ? nextSteps() : ''}</div>
    ${qr ? `<div class="result info"><h3>${t('h2Title')}: ${esc(qr.brand)}</h3><p>${t('h2Say')}</p>
      <p class="small">${esc(qr.notice)} · ${ddmmyyyy(qr.date)}</p></div>` : ''}
    ${['banned', 'close', 'stayed'].includes(r.level) ? altCard(r.input) : ''}`;
}

function renderBatch(batch, maker) {
  const r = m.checkBatch(batch, maker);
  // Show the strongest alert first; the heading names it (fake / failed test) only when the maker matches.
  const hits = [...r.hits].sort((a, b) => (b.makerMatch === true) - (a.makerMatch === true) || (b.alert.type === 'spurious') - (a.alert.type === 'spurious'));
  const kind = r.level === 'alert' ? hits[0].alert.type : r.level;
  return `<div class="result ${r.level === 'alert' ? 'banned' : r.level}">${speakBtn(kind)}<h3>${t(kind)}</h3><p>${t('say_' + kind)}</p>
    ${hits.slice(0, 5).map(({ alert: a }) => `<div class="hit"><b>${esc(a.product)}</b>
      Batch ${esc(a.batch)} · ${t(a.type)}<br>
      ${t('maker')}: ${esc(a.maker)}<br>
      ${t('lab')}: ${esc(a.lab)} · ${t('month')}: ${esc(a.month)}
      ${a.result ? `<div class="small">${esc(a.result)}</div>` : ''}</div>`).join('')}
    ${['alert', 'possible'].includes(r.level) ? nextSteps() : ''}</div>`;
}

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
  if (!r.ok || !r.names?.length || typed !== $('#ing').value) return;
  last = () => show(`<p class="note">${t('aiUnderstood')}: <b>${esc(r.names.join(' + '))}</b></p>` + renderCombo(r.names, form, brand || r.brand || ''));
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

async function readWithAI(dataUrl) {
  const r = await fetch('/api/read-label', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: dataUrl }) });
  const j = await r.json().catch(() => ({}));
  return j.ok ? j.label : null;
}

async function readOnPhone(dataUrl) { // fallback when offline or the AI is unavailable
  const { default: Tesseract } = await import('tesseract.js');
  const { data } = await Tesseract.recognize(dataUrl, 'eng');
  return { ...m.readLabelText(data.text), legible: true };
}

$('#pic').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  show(`<p>${t('reading')}</p>`);
  let label = null, note = 'aiRead';
  try {
    const dataUrl = await shrink(file);
    label = navigator.onLine ? await readWithAI(dataUrl).catch(() => null) : null;
    if (!label) { note = 'ocrRead'; label = await readOnPhone(dataUrl); }
  } catch { label = null; }
  if (!label) { last = () => show(`<p class="note">${t('photoFail')}</p>`); return last(); }
  if (label.legible === false) { last = () => show(`<p class="note">${t('blurry')}</p>`); return last(); }

  const names = (label.ingredients || []).map(i => i.name ?? i);
  $('#ing').value = names.join(' + ');
  $('#form').value = label.form || '';
  $('#brand').value = label.brand || '';
  $('#bno').value = label.batch || '';
  $('#maker').value = label.manufacturer || '';
  if (label.batch) await loadAlerts();
  last = () => show(`<p class="note">${t(note)}</p>` +
    (names.length ? renderCombo(names, label.form || '', label.brand || '') : `<p class="note">${t('empty')}</p>`) +
    (label.batch ? renderBatch(label.batch, label.manufacturer || '') : ''));
  last();
});

$('#batch').addEventListener('submit', async e => {
  e.preventDefault();
  const batch = $('#bno').value.trim(), maker = $('#maker').value.trim();
  show(`<p>${t('loading')}</p>`);
  await loadAlerts();
  last = () => show(renderBatch(batch, maker));
  last();
});

document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
$('#out').addEventListener('click', e => { const b = e.target.closest('[data-speak]'); if (b) say(b.dataset.speak); });

// Voice input in the chosen language; Hindi/Marathi words are spelt out by the AI when the form is checked.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  $('#mic').hidden = false; $('#micHint').hidden = false;
  $('#mic').addEventListener('click', () => {
    const rec = new SR();
    rec.lang = VOICE_LANG[lang]; rec.interimResults = false; rec.maxAlternatives = 1;
    const before = $('#ing').placeholder;
    $('#mic').classList.add('on'); $('#ing').placeholder = t('listening');
    rec.onresult = e => {
      const said = e.results[0][0].transcript;
      const found = m.readLabelText(said).ingredients;
      $('#ing').value = found.length ? found.join(' + ') : said;
      $('#combo').requestSubmit();
    };
    rec.onend = () => { $('#mic').classList.remove('on'); $('#ing').placeholder = before; };
    rec.start();
  });
}

// Offline: the service worker keeps the app and the government lists on the phone after the first visit.
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
const netState = () => { $('#offline').hidden = navigator.onLine; };
addEventListener('online', netState); addEventListener('offline', netState); netState();

setLang(lang);
