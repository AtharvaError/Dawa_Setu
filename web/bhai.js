// A conversation holds only the last confirmed pack and an optional pending question.
// No chat history is sent to a provider. Only an explicit spelling lookup uses the label API.
const words = {
  en: [
    'Ask Bhai', 'Type the ingredients from ONE pack, e.g. Mefenamic Acid + Paracetamol. I can check notices, batch alerts and Jan Aushadhi prices. Leave out personal details.',
    'Ask about a medicine', 'Send', 'Reset', 'Check ingredients', 'Batch alert', 'Price', 'Source',
    'Type every active ingredient on the same pack, separated by +. A brand alone is not enough.',
    'Enter the batch code printed on the pack.', 'Which manufacturer is printed on that pack?',
    'Please check what I read. Is this the complete composition on one pack?', 'Confirm', 'Read name with AI',
    'I can’t verify that here. Ask a pharmacist. I can’t advise on dosing, treatment or whether a medicine is safe.',
    'I couldn’t verify a match. Check the spelling or scan the pack.', 'No exact listing here. A price is not a substitute recommendation.',
    'No linked notice for this check. Absence from a list does not establish safety or authenticity.',
    'Optional AI sends only the medicine name to the label service. Never enter personal details.',
    'Which form is on the label?', 'New check', 'Listen', 'Check the complete listing and pack size with your pharmacist. Never switch based on price.',
    'Enter one ingredient exactly as printed for a catalogue search.', 'Type the code alone, without spaces.', 'Read only the matches below. Other checks may still be needed.', 'Speak',
    'I only know the government ban and batch-alert lists and Jan Aushadhi prices. I can’t answer scheme rules: ask at a government hospital or a Jan Aushadhi Kendra.'
  ],
  mr: [
    'Bhai ला विचारा', 'एकाच पॅकवरील सर्व घटक लिहा, उदा. Mefenamic Acid + Paracetamol. मी सरकारी सूचना, बॅच आणि जन औषधी किंमत तपासू शकतो. वैयक्तिक माहिती लिहू नका.',
    'औषधाबद्दल विचारा', 'पाठवा', 'साफ करा', 'घटक तपासा', 'बॅच तपासा', 'किंमत', 'स्रोत',
    'एकाच पॅकवरील सर्व सक्रिय घटक + ने जोडून लिहा. फक्त ब्रँड पुरेसा नाही.',
    'पॅकवरील बॅच क्रमांक लिहा.', 'त्या पॅकवर उत्पादकाचे नाव काय आहे?',
    'मी वाचलेले घटक तपासा. एकाच पॅकवरील सर्व घटक हेच आहेत का?', 'होय', 'AI ने नाव वाचा',
    'मी खात्री देऊ शकत नाही. फार्मासिस्टला विचारा. औषधाचा डोस, उपचार किंवा सुरक्षिततेबद्दल मी सल्ला देऊ शकत नाही.',
    'खात्री करता आली नाही. नाव तपासा किंवा पॅक स्कॅन करा.', 'अचूक नोंद सापडली नाही. किंमत पाहून औषध बदलू नका.',
    'या तपासणीसाठी सूचनेची लिंक नाही. यादीत नाव नसल्याने औषध सुरक्षित किंवा अस्सल ठरत नाही.',
    'AI वापरल्यास औषधाचे नाव बाहेरच्या सेवेला पाठवले जाते. वैयक्तिक माहिती देऊ नका.',
    'पॅकवर औषधाचा कोणता प्रकार लिहिला आहे?', 'नवीन तपासणी', 'ऐका', 'नाव व पॅकचा आकार फार्मासिस्टशी तपासा. किंमत पाहून औषध बदलू नका.',
    'किंमतीसाठी पॅकवरील एक घटक लिहा.', 'फक्त बॅच क्रमांक सलग लिहा.', 'खालील जुळणाऱ्या नोंदी पाहा. आणखी तपासणी लागू शकते.', 'बोला',
    'मला फक्त सरकारी बंदी व बॅच-इशारा याद्या आणि जन औषधी किमती माहीत आहेत. योजनेचे नियम मी सांगू शकत नाही: सरकारी रुग्णालयात किंवा जन औषधी केंद्रात विचारा.'
  ],
  hi: [
    'Bhai से पूछें', 'एक ही पैक की पूरी सामग्री लिखें, जैसे Mefenamic Acid + Paracetamol। मैं सरकारी सूचना, बैच और जन औषधि का दाम जाँच सकता हूँ। निजी जानकारी न लिखें।',
    'दवा के बारे में पूछें', 'भेजें', 'साफ़ करें', 'घटक जाँचें', 'बैच जाँचें', 'दाम', 'स्रोत',
    'एक ही पैक के सभी सक्रिय घटक + से जोड़कर लिखें। सिर्फ़ ब्रांड काफ़ी नहीं है।',
    'पैक पर लिखा बैच नंबर भेजें।', 'इस पैक पर निर्माता का नाम क्या है?',
    'मैंने जो पढ़ा उसे जाँचें। क्या ये एक ही पैक के सभी घटक हैं?', 'हाँ', 'AI से नाम पढ़ें',
    'मैं इसकी पुष्टि नहीं कर सकता। फार्मासिस्ट से पूछें। मैं खुराक, इलाज या दवा की सुरक्षा पर सलाह नहीं दे सकता।',
    'पुष्टि नहीं हुई। नाम जाँचें या पैक स्कैन करें।', 'सटीक सूची नहीं मिली। दाम देखकर दवा न बदलें।',
    'इस जाँच की सूचना का लिंक नहीं मिला। सूची में नाम न होना सुरक्षा या असली होने का प्रमाण नहीं है।',
    'AI इस्तेमाल करने पर दवा का नाम बाहरी सेवा को भेजा जाता है। निजी जानकारी न दें।',
    'पैक पर दवा का कौन सा रूप लिखा है?', 'नई जाँच', 'सुनें', 'पूरी जानकारी और पैक का आकार फार्मासिस्ट से जाँचें। दाम देखकर दवा न बदलें।',
    'दाम के लिए पैक पर लिखा एक घटक भेजें।', 'सिर्फ़ बैच नंबर बिना स्पेस के लिखें।', 'नीचे मिली जानकारी देखें। और जाँच ज़रूरी हो सकती है।', 'बोलें',
    'मुझे सिर्फ़ सरकारी प्रतिबंध व बैच-अलर्ट सूचियाँ और जन औषधि दाम पता हैं। योजना के नियम मैं नहीं बता सकता: सरकारी अस्पताल या जन औषधि केंद्र में पूछें।'
  ]
};

// hasNames: the text names a medicine. "Is paracetamol + nimesulide safe?" is then a ban check, not a request for advice.
export function intent(text, hasNames = false) {
  if (/\b(dos(e|age)|how (many|much to take)|take|pregnan\w*|treat\w*|cure|symptoms?|side effects?|lena|khau|kitni|interaction\w*|le sakte|de sakte|bacc?h?e ko|bachon ko)\b|डोस|खुराक|उपचार|लेना|घ्याव|दुष्परिणाम|इलाज|कितना (सिरप|दवा|दूं|दें|लें)|कितनी (गोली|गोलियां|बार|खुराक)|किती (गोळ्या|वेळा|सिरप|द्याव)|गरोदर|गर्भ|प्रेग्नेंसी|बच्चे को|बच्चों को|मुलाला|मुलांना|घेऊ शकत|ले सकत|दे सकत/i.test(text)) return 'advice';
  if (!hasNames && /\bsafe\b|सुरक्षित/i.test(text)) return 'advice';
  // Scheme rules (PM-JAY, free medicine) are not in our lists: say so instead of guessing.
  if (/\b(pm-?jay|ayushman|yojana|scheme|muft|free (dawa|dava|medicines?))\b|योजना|आयुष्मान|मोफत|मुफ्त|मुफ़्त/i.test(text)) return 'scheme';
  if (/^(source|why|proof|notice|स्रोत|पुरावा|क्यों|का)\??$/i.test(text)) return 'source';
  if (/^(batch|lot|बैच|बॅच)(?=$|[\s:#-])/i.test(text)) return 'batch';
  if (/\b(price|cost|mrp|daam|kimat)\b|किंमत|कीमत|दाम|भाव/i.test(text)) return 'price';
  return 'check';
}

// The chat's routing for one medicine check, kept pure so tests/mixed-language.test.js runs the same code without a page.
// confirm: a complete local read · ai: offer the AI reader · cannot: an unreadable part blocks any verdict · retype: ask again.
// Text the AI spelling reader may receive: at least one letter, at most 6 digits in all (a strength like "650", never a
// phone number), spaces and list joiners, at most 80 characters.
const SENDABLE = /^(?=.*\p{L})(?!(?:\D*\d){7})[\p{L}\p{M}\p{N} +,&.-]{2,80}$/u;
export function routeCheck(m, text, online = true) {
  const parts = text.split(/\s*[+,&]\s*|\s+and\s+/i);
  const found = m.readLabelText(text);
  // Confirm only a complete read: "paracetamol aur निमेसुलाइड" must not be offered as just paracetamol.
  if (found.ingredients.length && !m.checkCombo(parts).unknown.length) return { action: 'confirm', names: found.ingredients, form: found.form };
  // Misspelt or Hindi-script names go to the AI reader; aiNamesOk() then refuses any read that dropped a part.
  if (online && SENDABLE.test(text)) return { action: 'ai', parts, form: found.form };
  // Offline: an unreadable part of an explicitly joined list blocks any verdict, it is never silently dropped.
  return { action: parts.length > 1 ? 'cannot' : 'retype' };
}
// AI names are used only if none of the typed parts was dropped and every name is in the official data.
export const aiNamesOk = (m, names, parts) => names.length >= parts.length && names.every(n => m.aboutIngredient(n).known);

export async function readName(name, send = fetch) {
  if (!SENDABLE.test(name)) return [];
  try {
    const res = await send('/api/read-label', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: name }), signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.ok && !data.brand && Array.isArray(data.names) && data.names.length <= 12 &&
      data.names.every(n => typeof n === 'string' && n.trim() && n.length <= 100) ? data.names : [];
  } catch { return []; }
}

export function mountBhai({ matcher, loadAlerts, say, raw, translate, formatDate, count = () => {}, listen = null, photo = null }) {
  const panel = document.createElement('section'); // a .panel: opened from its own pocket like the other tools
  panel.className = 'panel'; panel.hidden = true;
  panel.id = 'bhai';
  panel.innerHTML = `<style>
    #bhai form{margin:8px 0 0;border:0;padding:0}
    #bhai [role=log]{max-height:44vh;overflow:auto;overscroll-behavior:contain;background:#f6f8f5;padding:8px;border-radius:10px}
    #bhai p{margin:6px 0;white-space:pre-line;overflow-wrap:anywhere;font-size:16px}
    #bhai .mine{background:#dcf1e7;border-radius:12px 12px 0 12px;padding:8px 12px;width:fit-content;max-width:90%;margin-left:auto}
    #bhai button{font:inherit;font-size:15px;min-height:44px;padding:6px 10px;border:1px solid #b4d0c1;border-radius:12px;background:white;color:var(--seal);cursor:pointer}
    #bhai nav,#bhai .compose{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
    #bhai input{min-width:0;flex:1;width:auto;margin:0;font-size:16px}
    #bhai button[type=submit]{background:var(--seal);color:white}
    #bhai a{display:block;color:var(--seal);padding:6px 0}
    </style><h2></h2><form><div role="log" aria-live="polite"></div><nav></nav>
    <div class="compose"><input maxlength="220" autocomplete="off" required><button type="submit"></button></div></form>`;
  document.querySelector('#photo').before(panel);
  const form = panel.querySelector('form'), input = form.querySelector('input');
  const log = form.querySelector('[role=log]'), nav = form.querySelector('nav');
  // Speak instead of typing: what was heard goes through the same routing as typed text (mixed Hindi-English included).
  const mic = listen && Object.assign(document.createElement('button'), { type: 'button', className: 'mic', textContent: '🎤' });
  if (mic) { form.querySelector('.compose').insertBefore(mic, form.querySelector('button[type=submit]')); mic.onclick = () => listen(mic, input, q => { voice = true; ask(q); }); }
  let w, pending, pack, evidence, turn = 0, voice = false; // voice: the last question was spoken, so answers are spoken too
  function line(text, mine = false) {
    const p = document.createElement('p');
    p.textContent = text;
    if (mine) p.className = 'mine';
    log.append(p);
    while (log.children.length > 40) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  function button(text, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.onclick = fn; nav.append(b);
  }
  function answer(text, actions = []) {
    line(text);
    nav.replaceChildren();
    for (const [label, fn] of actions) button(label, fn);
    if (!pending) {
      button(w[5], () => { turn++; pack = evidence = null; answer(w[9]); input.focus(); });
      button(w[6], () => ask('Batch'));
      button(w[7], () => ask('MRP'));
      if (evidence?.length) button(w[8], sources);
    }
    if ('speechSynthesis' in window) { button(w[22], () => say(text)); if (voice) say(text, mic); }
    button(w[4], reset);
  }
  function reset() {
    turn++; pending = pack = evidence = null;
    w = words[document.documentElement.lang] || words.en;
    panel.querySelector('h2').textContent = w[0];
    input.placeholder = w[2]; input.setAttribute('aria-label', w[2]); input.value = '';
    form.querySelector('button[type=submit]').textContent = w[3];
    mic?.setAttribute('aria-label', w[27]);
    log.replaceChildren(); answer(w[1]);
  }
  function sources() {
    if (!evidence?.length) return answer(w[18]);
    answer(w[8]);
    for (const row of evidence.slice(0, 5)) {
      const a = document.createElement('a');
      a.textContent = row.notice + ' · ' + formatDate(row.date);
      a.href = raw + row.source; a.target = '_blank'; a.rel = 'noopener'; log.append(a);
    }
    log.scrollTop = log.scrollHeight;
  }
  function check(names, type = '') {
    pending = null;
    const r = matcher().checkCombo(names, type);
    if (r.unknown.length) return answer(w[16]);
    pack = names;
    const forms = [...new Set(r.hits.filter(h => h.match === 'other_form').map(h => h.row.form))];
    if (!type && forms.length) {
      pending = 'form';
      return answer(w[20], forms.map(f => [f, () => { line(f, true); check(names, f); }]));
    }
    evidence = r.hits.map(h => h.row);
    count('chat', r.level, r.input);
    const details = evidence.slice(0, 3).map(row => [row.text, row.form, row.condition, row.notice, formatDate(row.date)].filter(Boolean).join(' · '));
    answer([names.join(' + '), translate(r.level), translate('say_' + r.level), ...details].join('\n'));
  }
  function confirm(names, type) {
    pending = 'confirm';
    answer(w[12] + '\n' + names.join(' + ') + (type ? ' · ' + type : ''), [[w[13], () => check(names, type || "")]]);
  }
  async function ask(text) {
    const id = ++turn;
    line(text, true);
    const kind = intent(text, matcher().readLabelText(text).ingredients.length > 0 || /[\u0900-\u097F]/.test(text));
    if (kind === 'advice') { pending = pack = evidence = null; return answer(w[15]); }
    if (kind === 'scheme') { pending = null; return answer(w[28]); }
    if (kind === 'source' && !pending) return sources();
    if (pending === 'form' && /^(dispersible tablets?|tablets?|capsules?|injection|syrup|suspension|drops|cream|gel|ointment|oral liquid)$/i.test(text)) return check(pack, text);
    if (pending?.code) {
      const code = pending.code;
      if (!/[\p{L}]/u.test(text) || text.length > 100) return answer(w[11]);
      pending = null; nav.replaceChildren(); button(w[4], reset);
      try { await loadAlerts(code); } catch { if (id === turn) answer(w[16]); return; }
      if (id !== turn) return;
      const r = matcher().checkBatch(code, text);
      const hits = [...r.hits].sort((a,b) => Number(b.makerMatch === true) - Number(a.makerMatch === true));
      const key = r.level === 'alert' ? hits[0].alert.type : r.level;
      return answer([translate(key), translate('say_' + key), ...hits.slice(0, 3).map(({alert:a}) =>
        [a.product, a.batch, a.maker, 'CDSCO', a.month, a.lab].join(' · '))].join('\n'));
    }
    if (kind === 'batch' || pending === 'batch') {
      pack = evidence = null;
      const code = text.replace(/^(batch|lot|बैच|बॅच)\s*[:#-]?\s*/i, '').trim();
      pending = 'batch';
      if (!/^[a-z0-9][a-z0-9/-]{2,15}$/i.test(code)) return answer(code ? w[25] : w[10]);
      pending = { code }; return answer(w[11]);
    }
    const price = kind === 'price' || pending === 'price';
    pending = null;
    const m = matcher();
    if (price) {
      const query = text.replace(/\b(price|cost|mrp|daam|kimat|of)\b|किंमत|कीमत|दाम|भाव/gi, '').trim();
      if (query) pack = evidence = null;
      const names = query ? [query] : pack;
      if (!names || names.length !== 1 || !m.aboutIngredient(names[0]).known) {
        pending = 'price'; return answer(w[24]);
      }
      const items = m.alternatives(names).flatMap(a => a.janAushadhi).filter(p => Number(p.mrp) > 0);
      return answer(items.length ? [w[23], ...items.slice(0, 4).map(p => 'PMBI · ' + p.name + ' · ' + p.unit + ' · ₹' + p.mrp)].join('\n') : w[17]);
    }
    pack = evidence = null;
    const route = routeCheck(m, text, navigator.onLine);
    const backPhoto = photo ? [[translate('backPhoto'), photo]] : [];
    if (route.action === 'cannot') return answer(w[16], backPhoto);
    if (route.action === 'confirm') return confirm(route.names, route.form);
    if (route.action === 'retype') return answer(w[9], backPhoto);
    answer(w[9] + '\n' + w[19], [[w[14], async () => {
      if (id !== turn) return;
      nav.replaceChildren(); button(w[4], reset);
      const names = await readName(text);
      if (id !== turn) return;
      if (aiNamesOk(m, names, route.parts)) confirm(names, route.form);
      else answer(w[16], backPhoto); // a brand or unreadable name: read the back of the strip instead
    }]]);
  }
  form.onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim(); input.value = '';
    voice = false;
    if (text) ask(text);
  };
  new MutationObserver(reset).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  reset();
}
