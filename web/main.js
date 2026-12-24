import { makeMatcher, parseIngredients } from '../shared/matcher.js';
import banned from '../data/build/banned_fdc.json';
import h2 from '../data/build/schedule_h2.json';
import nlem from '../data/build/nlem.json';
import janAushadhi from '../data/build/jan_aushadhi.json';
import synonyms from '../data/build/synonyms.json';

const RAW = 'https://github.com/AtharvaError/Dawa_Setu/blob/main/data/raw/';
const FDA = { tel: 'tel:1800222365', num: '1800-222-365', web: 'https://complaints.mahafda.in/' };

const T = {
  mr: {
    title: 'दवा सेतू', tagline: 'औषधावर बंदी आहे का, ते सरकारी नोंदीवरून तपासा',
    comboTitle: 'औषधाचे घटक तपासा', ingLabel: 'घटक (पाकिटावर लिहिलेले, + ने वेगळे करा)', formLabel: 'प्रकार (गोळी, सिरप…) — ऐच्छिक',
    brandLabel: 'ब्रँडचे नाव — ऐच्छिक', check: 'तपासा', batchTitle: 'बॅच नंबर तपासा', batchLabel: 'बॅच नंबर (B.No.)',
    makerLabel: 'उत्पादक कंपनी (Mfd. by) — ऐच्छिक', checkBatch: 'बॅच तपासा',
    banned: 'बंदी असलेले औषध', restricted: 'अटींसह परवानगी', stayed: 'बंदीला न्यायालयाची स्थगिती',
    close: 'जवळपास जुळते — डॉक्टरांना विचारा', clear: 'बंदी यादीत सापडले नाही',
    say_banned: 'हे मिश्रण भारत सरकारने बंद केले आहे. हे औषध घेऊ नका.',
    say_restricted: 'हे औषध फक्त खालील अटींसह विकता येते.',
    say_stayed: 'या बंदीला सध्या उच्च न्यायालयाची स्थगिती आहे. डॉक्टरांचा सल्ला घ्या.',
    say_close: 'घटक पूर्ण जुळत नाहीत, पण बंदी असलेल्या मिश्रणासारखे आहेत. डॉक्टर किंवा फार्मासिस्टला विचारा.',
    say_clear: 'आमच्या सरकारी यादीत (२४ डिसेंबर २०२६ पर्यंत) हे सापडले नाही. याचा अर्थ औषध खरे आहे किंवा तुमच्यासाठी योग्य आहे, असा नाही.',
    exact: 'पूर्ण जुळते', subset: 'काही घटक जुळतात', class: 'गट नियम', other_form: 'दुसऱ्या प्रकारावर बंदी', single: 'हा घटक असलेली औषधे', contains: 'हे घटक असलेली सर्व औषधे',
    readNotice: 'मूळ आदेश वाचा', condition: 'अट', youTyped: 'तुम्ही लिहिले',
    nextTitle: 'आता काय करावे', next1: 'हे औषध घेऊ नका.', next2: 'पाकीट आणि बिल जपून ठेवा.', next3: 'औषध दुकानदाराला परत करा.',
    callFda: 'FDA महाराष्ट्रला फोन करा', reportOnline: 'ऑनलाइन तक्रार करा',
    altTitle: 'हे डॉक्टरांना दाखवा', altNote: 'स्वतः औषध बदलू नका. हे पर्याय फक्त डॉक्टरांशी बोलण्यासाठी आहेत.',
    nlemTag: 'आवश्यक औषध यादी (NLEM 2022)', jaTag: 'जन औषधी', mrp: 'MRP',
    spurious: 'बनावट औषधाची सूचना', nsq: 'गुणवत्ता तपासणीत नापास', possible: 'सूचनेत हा बॅच नंबर आहे', other_maker: 'दुसऱ्या कंपनीचा बॅच', none: 'बॅच नंबर सूचनांमध्ये नाही',
    say_spurious: 'या बॅच नंबरचे औषध बनावट (spurious) असल्याचे CDSCO ने नोंदवले आहे.',
    say_nsq: 'या बॅच नंबरचे औषध सरकारी गुणवत्ता तपासणीत नापास झाले आहे.',
    say_possible: 'हा बॅच नंबर सरकारी सूचनेत आहे. तुमच्या पाकिटावरील कंपनीचे नाव खालील नावाशी जुळते का, ते पाहा.',
    say_other_maker: 'हा बॅच नंबर दुसऱ्या कंपनीच्या औषधाचा आहे. बहुधा तुमचे औषध यात नाही.',
    say_none: 'हा बॅच नंबर CDSCO सूचनांमध्ये (जानेवारी २०१९ – नोव्हेंबर २०२६) सापडला नाही. याचा अर्थ औषध खरे आहेच, असा नाही.',
    maker: 'कंपनी', lab: 'तपासणी', month: 'महिना',
    h2Title: 'QR कोड तपासा', h2Say: 'या ब्रँडच्या पाकिटावर QR कोड असणे कायद्याने बंधनकारक आहे. QR कोड नसेल तर दुकानदाराला विचारा आणि उत्पादन तारीख पाहा (१ ऑगस्ट २०२३ नंतरच्या पाकिटावर QR हवा).',
    photoTitle: 'पाकिटाचा फोटो घ्या', photoHint: 'घटक आणि बॅच नंबर दिसेल अशा बाजूचा फोटो घ्या. डॉक्टरांची चिठ्ठी किंवा तुमचे नाव फोटोत घेऊ नका.',
    takePhoto: '📷 फोटो घ्या', reading: 'पाकिटावरचे शब्द वाचत आहे…',
    aiRead: 'AI ने पाकिटावरचे शब्द वाचले. ते तुमच्या पाकिटाशी जुळतात का ते पाहा; चूक असल्यास वर दुरुस्त करून पुन्हा तपासा. निर्णय सरकारी यादीवरून आहे, AI चा नाही.',
    ocrRead: 'इंटरनेट/AI उपलब्ध नसल्याने फोनवरच शब्द वाचले. हे कमी अचूक असू शकते; घटक नीट तपासा.',
    blurry: 'फोटो स्पष्ट नाही. उजेडात, जवळून पुन्हा फोटो घ्या किंवा घटक हाताने लिहा.', photoFail: 'फोटो वाचता आला नाही. घटक हाताने लिहा.',
    micHint: 'औषधांची नावे इंग्रजीत बोला, उदा. “Nimesulide Paracetamol”.', listening: 'ऐकत आहे… बोला', speak: '🔊 ऐका',
    offline: 'ऑफलाइन — सरकारी यादी फोनमध्येच आहे, तपासणी चालू राहील.',
    empty: 'घटकांची नावे लिहा.', loading: 'तपासत आहे…',
    privacy: 'आम्ही तुमचे नाव, फोटो किंवा माहिती साठवत नाही.', dataNote: 'माहिती: CDSCO, आरोग्य मंत्रालय राजपत्र, NLEM 2022, जन औषधी (२४ डिसेंबर २०२६ पर्यंत).',
  },
  hi: {
    title: 'दवा सेतु', tagline: 'दवा पर प्रतिबंध है या नहीं, सरकारी रिकॉर्ड से जाँचें',
    comboTitle: 'दवा के घटक जाँचें', ingLabel: 'घटक (पैक पर लिखे हुए, + से अलग करें)', formLabel: 'प्रकार (गोली, सिरप…) — वैकल्पिक',
    brandLabel: 'ब्रांड का नाम — वैकल्पिक', check: 'जाँचें', batchTitle: 'बैच नंबर जाँचें', batchLabel: 'बैच नंबर (B.No.)',
    makerLabel: 'बनाने वाली कंपनी (Mfd. by) — वैकल्पिक', checkBatch: 'बैच जाँचें',
    banned: 'प्रतिबंधित दवा', restricted: 'शर्तों के साथ अनुमति', stayed: 'प्रतिबंध पर कोर्ट की रोक',
    close: 'मिलता-जुलता — डॉक्टर से पूछें', clear: 'प्रतिबंध सूची में नहीं मिला',
    say_banned: 'भारत सरकार ने इस मिश्रण पर प्रतिबंध लगाया है। यह दवा न लें।',
    say_restricted: 'यह दवा केवल नीचे दी गई शर्तों के साथ बेची जा सकती है।',
    say_stayed: 'इस प्रतिबंध पर अभी हाई कोर्ट की रोक है। डॉक्टर से सलाह लें।',
    say_close: 'घटक पूरी तरह नहीं मिलते, पर प्रतिबंधित मिश्रण जैसे हैं। डॉक्टर या फार्मासिस्ट से पूछें।',
    say_clear: 'हमारी सरकारी सूची (24 दिसंबर 2026 तक) में यह नहीं मिला। इसका मतलब यह नहीं कि दवा असली है या आपके लिए सही है।',
    exact: 'पूरा मिलता है', subset: 'कुछ घटक मिलते हैं', class: 'समूह नियम', other_form: 'दूसरे प्रकार पर प्रतिबंध', single: 'यह घटक वाली दवाएँ', contains: 'ये घटक वाली सभी दवाएँ',
    readNotice: 'मूल आदेश पढ़ें', condition: 'शर्त', youTyped: 'आपने लिखा',
    nextTitle: 'अब क्या करें', next1: 'यह दवा न लें।', next2: 'स्ट्रिप और बिल संभालकर रखें।', next3: 'दवा दुकानदार को लौटाएँ।',
    callFda: 'FDA महाराष्ट्र को फ़ोन करें', reportOnline: 'ऑनलाइन शिकायत करें',
    altTitle: 'यह डॉक्टर को दिखाएँ', altNote: 'खुद दवा न बदलें। ये विकल्प सिर्फ़ डॉक्टर से बात करने के लिए हैं।',
    nlemTag: 'आवश्यक दवा सूची (NLEM 2022)', jaTag: 'जन औषधि', mrp: 'MRP',
    spurious: 'नकली दवा का अलर्ट', nsq: 'गुणवत्ता जाँच में फ़ेल', possible: 'अलर्ट में यह बैच नंबर है', other_maker: 'दूसरी कंपनी का बैच', none: 'बैच नंबर अलर्ट में नहीं',
    say_spurious: 'CDSCO के अनुसार इस बैच नंबर की दवा नकली (spurious) पाई गई है।',
    say_nsq: 'इस बैच नंबर की दवा सरकारी गुणवत्ता जाँच में फ़ेल हुई है।',
    say_possible: 'यह बैच नंबर सरकारी अलर्ट में है। देखें कि आपके पैक पर कंपनी का नाम नीचे वाले नाम से मिलता है या नहीं।',
    say_other_maker: 'यह बैच नंबर किसी दूसरी कंपनी की दवा का है। शायद आपकी दवा इसमें नहीं है।',
    say_none: 'यह बैच नंबर CDSCO अलर्ट (जनवरी 2019 – नवंबर 2026) में नहीं मिला। इसका मतलब यह नहीं कि दवा असली ही है।',
    maker: 'कंपनी', lab: 'जाँच', month: 'महीना',
    h2Title: 'QR कोड जाँचें', h2Say: 'इस ब्रांड के पैक पर QR कोड होना ज़रूरी है। QR कोड न हो तो दुकानदार से पूछें और बनने की तारीख देखें (1 अगस्त 2023 के बाद के पैक पर QR होना चाहिए)।',
    photoTitle: 'पैक की फ़ोटो लें', photoHint: 'जिस तरफ़ घटक और बैच नंबर लिखा हो, उसकी फ़ोटो लें। डॉक्टर की पर्ची या अपना नाम फ़ोटो में न लें।',
    takePhoto: '📷 फ़ोटो लें', reading: 'पैक पर लिखा पढ़ रहे हैं…',
    aiRead: 'AI ने पैक पर लिखा पढ़ा है। देखें कि यह आपके पैक से मिलता है; गलती हो तो ऊपर ठीक करके फिर जाँचें। फ़ैसला सरकारी सूची से है, AI से नहीं।',
    ocrRead: 'इंटरनेट/AI नहीं मिला, इसलिए फ़ोन पर ही पढ़ा गया। यह कम सही हो सकता है; घटक ध्यान से जाँचें।',
    blurry: 'फ़ोटो साफ़ नहीं है। रोशनी में, पास से फिर फ़ोटो लें या घटक हाथ से लिखें।', photoFail: 'फ़ोटो पढ़ी नहीं जा सकी। घटक हाथ से लिखें।',
    micHint: 'दवाओं के नाम अंग्रेज़ी में बोलें, जैसे “Nimesulide Paracetamol”.', listening: 'सुन रहे हैं… बोलिए', speak: '🔊 सुनें',
    offline: 'ऑफ़लाइन — सरकारी सूची फ़ोन में ही है, जाँच चलती रहेगी।',
    empty: 'घटकों के नाम लिखें।', loading: 'जाँच रहे हैं…',
    privacy: 'हम आपका नाम, फ़ोटो या जानकारी सेव नहीं करते।', dataNote: 'स्रोत: CDSCO, स्वास्थ्य मंत्रालय राजपत्र, NLEM 2022, जन औषधि (24 दिसंबर 2026 तक)।',
  },
  en: {
    title: 'Dawa Setu', tagline: 'Check a medicine against the government ban lists',
    comboTitle: 'Check the ingredients', ingLabel: 'Ingredients (as on the pack, separated by +)', formLabel: 'Form (tablet, syrup…) — optional',
    brandLabel: 'Brand name — optional', check: 'Check', batchTitle: 'Check a batch number', batchLabel: 'Batch number (B.No.)',
    makerLabel: 'Manufacturer (Mfd. by) — optional', checkBatch: 'Check batch',
    banned: 'Banned medicine', restricted: 'Allowed only with conditions', stayed: 'Ban on hold by a court',
    close: 'Close match — ask your doctor', clear: 'Not found on the ban lists',
    say_banned: 'The Government of India has banned this combination. Do not take this medicine.',
    say_restricted: 'This medicine may only be sold under the conditions below.',
    say_stayed: 'A High Court has put this ban on hold for now. Ask your doctor.',
    say_close: 'The ingredients do not match exactly, but they are close to a banned combination. Ask your doctor or pharmacist.',
    say_clear: 'Not found in our government lists (up to 24 Dec 2026). This does not mean the medicine is genuine or right for you.',
    exact: 'exact match', subset: 'some ingredients match', class: 'group rule', other_form: 'banned in another form', single: 'any medicine with this ingredient', contains: 'any medicine with these ingredients',
    readNotice: 'Read the notice', condition: 'Condition', youTyped: 'You typed',
    nextTitle: 'What to do now', next1: 'Do not take this medicine.', next2: 'Keep the strip and the bill.', next3: 'Return it to the chemist.',
    callFda: 'Call Maharashtra FDA', reportOnline: 'Complain online',
    altTitle: 'Show this to your doctor', altNote: 'Do not change medicines yourself. These options are only to discuss with your doctor.',
    nlemTag: 'Essential medicines list (NLEM 2022)', jaTag: 'Jan Aushadhi', mrp: 'MRP',
    spurious: 'Fake medicine alert', nsq: 'Failed quality test', possible: 'This batch number is in an alert', other_maker: 'Batch of another company', none: 'Batch number not in the alerts',
    say_spurious: 'CDSCO has reported this batch number as a fake (spurious) medicine.',
    say_nsq: 'This batch number failed a government quality test.',
    say_possible: 'This batch number is in a government alert. Check that the company on your pack matches the name below.',
    say_other_maker: 'This batch number belongs to another company\'s medicine. Your medicine is probably not in it.',
    say_none: 'This batch number is not in the CDSCO alerts (Jan 2019 – Nov 2026). This does not prove the medicine is genuine.',
    maker: 'Company', lab: 'Tested by', month: 'Month',
    h2Title: 'Check the QR code', h2Say: 'By law this brand\'s pack must carry a QR code. If it has none, ask the chemist and check the manufacturing date (packs made after 1 Aug 2023 must have one).',
    photoTitle: 'Take a photo of the pack', photoHint: 'Photograph the side with the ingredients and batch number. Keep prescriptions and your name out of the photo.',
    takePhoto: '📷 Take photo', reading: 'Reading the pack…',
    aiRead: 'AI read the text on the pack. Check it matches your pack; if anything is wrong, fix it above and check again. The verdict comes from the government lists, not from the AI.',
    ocrRead: 'No internet/AI, so the phone read the text itself. This can be less accurate; check the ingredients carefully.',
    blurry: 'The photo is not clear. Take it again closer, in good light, or type the ingredients.', photoFail: 'Could not read the photo. Please type the ingredients.',
    micHint: 'Say the medicine names in English, e.g. “Nimesulide Paracetamol”.', listening: 'Listening… speak now', speak: '🔊 Listen',
    offline: 'Offline — the government lists are on your phone, checks still work.',
    empty: 'Type the ingredient names.', loading: 'Checking…',
    privacy: 'We do not store your name, photos or details.', dataNote: 'Data: CDSCO, Health Ministry gazettes, NLEM 2022, Jan Aushadhi (up to 24 Dec 2026).',
  },
};

let lang = localStorage.getItem('lang') || 'mr';
const t = k => T[lang][k] ?? T.en[k] ?? k;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ddmmyyyy = iso => iso ? iso.split('-').reverse().join('.') : '';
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
      <p class="small">${t('youTyped')}: ${esc(r.input.join(' + '))}${form ? ' · ' + esc(form) : ''}</p>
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

$('#combo').addEventListener('submit', e => {
  e.preventDefault();
  const ingredients = parseIngredients($('#ing').value);
  const form = $('#form').value.trim(), brand = $('#brand').value.trim();
  last = () => show(ingredients.length ? renderCombo(ingredients, form, brand) : `<p>${t('empty')}</p>`);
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

// Voice input: drug names are printed in English, so listen in Indian English and pick known names out of what was said.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  $('#mic').hidden = false; $('#micHint').hidden = false;
  $('#mic').addEventListener('click', () => {
    const rec = new SR();
    rec.lang = 'en-IN'; rec.interimResults = false; rec.maxAlternatives = 1;
    const before = $('#ing').placeholder;
    $('#mic').classList.add('on'); $('#ing').placeholder = t('listening');
    rec.onresult = e => {
      const said = e.results[0][0].transcript;
      const found = m.readLabelText(said).ingredients;
      $('#ing').value = found.length ? found.join(' + ') : said;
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
