import { intent, routeCheck, aiRead, SENDABLE, YES } from '../../shared/routing.js';
// A conversation holds only the last confirmed pack and an optional pending question.
// Only an explicit name or photo read uses the label API; chat history is not sent.
const words = {
  en: [
    'Ask Bhai', 'Hi! Send a photo or type the ingredients from one pack. I can check government notices, batch alerts and Jan Aushadhi prices.',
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
    'Bhai ला विचारा', 'नमस्कार! औषधाचा फोटो पाठवा किंवा एकाच पॅकवरील घटक लिहा. मी सरकारी सूचना, बॅच आणि जन औषधी किंमत तपासू शकतो.',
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
    'Bhai से पूछें', 'नमस्ते! दवा का फोटो भेजें या एक ही पैक के घटक लिखें। मैं सरकारी सूचना, बैच और जन औषधि का दाम जाँच सकता हूँ।',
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

export async function readName(name, send = fetch) {
  if (!SENDABLE.test(name)) return [];
  try {
    const res = await send('/api/read-label', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: name }), signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) return [];
    const data = await res.json();
    const names = data.ok && Array.isArray(data.names) ? [...data.names, ...(data.brand ? [data.brand] : [])] : [];
    return names.length <= 12 && names.every(n => typeof n === 'string' && n.trim() && n.length <= 100) ? names : [];
  } catch { return []; }
}

// A cut-off or unreadable photo must never turn into a confirmed composition.
export function photoNames(label) {
  if (!label || label.legible === false || label.complete === false || !Array.isArray(label.ingredients)) return [];
  const names = label.ingredients.map(i => i?.name ?? i);
  return names.length <= 12 && names.every(n => typeof n === 'string' && n.trim() && n.length <= 100) ? names : [];
}

const photoUI = {
  en: ['Medicine checks', 'Close chat', 'Attach photos', 'Medicine pack only (up to 4 photos). Photos may be sent to the label reader. No personal details.', 'Check the ingredients I read before confirming.'],
  mr: ['औषध तपासणी', 'चॅट बंद करा', 'फोटो जोडा', 'फक्त औषधाचे पॅक (४ फोटोपर्यंत). फोटो वाचन सेवेला पाठवले जाऊ शकतात. वैयक्तिक माहिती देऊ नका.', 'मी वाचलेले घटक खात्री करण्यापूर्वी तपासा.'],
  hi: ['दवा की जाँच', 'चैट बंद करें', 'फोटो जोड़ें', 'सिर्फ़ दवा का पैक (४ फोटो तक)। फोटो पढ़ने की सेवा को भेजे जा सकते हैं। निजी जानकारी न दें।', 'पुष्टि से पहले पढ़े गए घटक जाँचें।']
};

export function mountBhai({ matcher, loadAlerts, say, raw, translate, formatDate, count = () => {}, listen = null, shrink, readPack }) {
  const launcher = document.createElement('button');
  launcher.id = 'bhai-launcher'; launcher.type = 'button';
  launcher.setAttribute('aria-controls', 'bhai'); launcher.setAttribute('aria-expanded', 'false');
  launcher.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg><span></span>';
  const panel = document.createElement('section');
  panel.id = 'bhai'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'bhai-title');
  panel.innerHTML = `<style>
    #bhai-launcher{position:fixed;right:20px;bottom:max(20px,env(safe-area-inset-bottom));z-index:20;display:flex;align-items:center;gap:10px;min-height:56px;padding:0 21px;border:0;border-radius:999px;background:var(--seal);color:#fff;font:inherit;font-weight:700;box-shadow:0 5px 20px #16233f33;cursor:pointer}
    #bhai-launcher svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    #bhai{position:fixed;z-index:21;right:16px;bottom:max(16px,env(safe-area-inset-bottom));width:min(420px,calc(100% - 32px));height:min(650px,calc(100vh - 32px));height:min(650px,calc(100dvh - 32px));display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--line);border-radius:20px;background:#fff;box-shadow:0 16px 56px #16233f33;color:var(--ink)}
    #bhai-launcher[hidden],#bhai[hidden],#bhai [hidden]{display:none!important}
    #bhai header{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid var(--line);background:var(--seal);color:#fff;min-height:72px}
    #bhai h2{font-size:24px;line-height:1.15;margin:0;color:inherit}
    #bhai header p{margin:3px 0 0;font-size:14px;color:#e5ebff}
    #bhai form{display:flex;flex:1;min-height:0;flex-direction:column;gap:9px;padding:12px;margin:0}
    #bhai [role=log]{flex:1;min-height:60px;overflow:auto;overscroll-behavior:contain;background:#f3f5f8;padding:12px;border-radius:12px}
    #bhai [role=log] p{margin:0 0 10px;padding:11px 13px;white-space:pre-line;overflow-wrap:anywhere;font-size:16px;line-height:1.55;background:white;border-radius:3px 14px 14px 14px;width:fit-content;max-width:95%}
    #bhai [role=log] .mine{background:#e1eaf8;border-radius:14px 3px 14px 14px;margin-left:auto;color:#172b56}
    #bhai button{font:inherit;font-size:15px;min-height:44px;padding:6px 10px;border:1px solid var(--line);border-radius:9px;background:white;color:var(--seal);cursor:pointer}
    #bhai .close{color:#fff;border-color:#ffffff55;background:transparent;font-size:27px;width:44px;padding:0;line-height:1}
    #bhai .quick{display:flex;flex-wrap:wrap;gap:6px;max-height:104px;overflow:auto;overscroll-behavior:contain}
    #bhai .quick button{font-size:14px;line-height:1.25}
    #bhai .compose{display:flex;align-items:center;gap:8px}
    #bhai .compose input{min-width:0;flex:1;width:auto;margin:0;font-size:16px;min-height:48px}
    #bhai .compose .mic{width:44px;height:44px;min-height:44px;flex:0 0 44px;padding:0;color:white;background:var(--seal);border:0;border-radius:50%}
    #bhai .mic::before{display:none}
    #bhai .compose button[type=submit]{background:var(--seal);color:white;border-color:var(--seal);font-weight:700;min-height:48px}
    #bhai .compose input[hidden]~button[type=submit]{flex:1}
    #bhai .attach-row{display:flex;align-items:center;gap:8px}
    #bhai .attach-row button{display:inline-flex;align-items:center;gap:7px;flex-shrink:0;font-weight:600}
    #bhai .attach-row svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
    #bhai .privacy-hint{font-size:12.5px;line-height:1.4;color:var(--ink-2);margin:0;overflow-wrap:anywhere}
    #bhai .preview{display:flex;gap:8px;overflow-x:auto;min-height:0}
    #bhai .preview figure{flex:0 0 62px;position:relative;margin:0}
    #bhai .preview img{width:62px;height:62px;object-fit:cover;border-radius:9px;border:1px solid var(--line)}
    #bhai .preview button{position:absolute;right:0;top:0;min-height:30px;width:30px;padding:0;color:white;background:var(--ink);border:1px solid white;line-height:1;font-size:20px}
    #bhai a{display:block;color:var(--seal);padding:6px 0;overflow-wrap:anywhere}
    #bhai button:disabled{opacity:.55;cursor:not-allowed}
    @media(max-height:450px){#bhai header{min-height:52px;padding:6px 12px}#bhai form{gap:5px;padding:8px}#bhai .quick{max-height:44px;flex-wrap:nowrap;overflow-x:auto}#bhai .quick button{flex-shrink:0}#bhai .privacy-hint{font-size:12px}#bhai [role=log]{min-height:32px}}
    </style><header><div><h2 id="bhai-title">Bhai</h2><p class="subtitle"></p></div><button type="button" class="close">×</button></header>
    <form><div role="log" aria-live="polite" aria-labelledby="bhai-title"></div><div class="quick"></div>
    <div class="preview" hidden></div><div class="attach-row"><button type="button" class="attach"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="15" rx="3"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13.5" r="3.5"/></svg><span></span></button><p class="privacy-hint"></p></div>
    <input type="file" accept="image/*" multiple hidden><div class="compose"><input maxlength="220" autocomplete="off"><button type="submit"></button></div></form>`;
  document.body.append(launcher, panel);
  const form = panel.querySelector('form'), input = form.querySelector('.compose input');
  const log = form.querySelector('[role=log]'), nav = form.querySelector('.quick');
  const attach = panel.querySelector('.attach'), photoInput = panel.querySelector('[type=file]'), previews = panel.querySelector('.preview');
  const submit = form.querySelector('[type=submit]'), close = panel.querySelector('.close');
  function openChat(open) {
    panel.hidden = !open; launcher.hidden = open; launcher.setAttribute('aria-expanded', String(open));
    if (open) { close.focus({ preventScroll: true }); log.scrollTop = log.scrollHeight; }
    else launcher.focus({ preventScroll: true });
  }
  launcher.onclick = () => openChat(true); close.onclick = () => openChat(false);
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); openChat(false); } });
  // Voice still goes through the same text routing; never send unrelated speech with a photo.
  const mic = listen && Object.assign(document.createElement('button'), { type: 'button', className: 'mic', textContent: '🎤' });
  if (mic) { form.querySelector('.compose').insertBefore(mic, submit); mic.onclick = () => listen(mic, input, q => { if (!busy && !images.length) { voice = true; ask(q); } }); }
  let w, ui, pending, pack, evidence, turn = 0, voice = false, busy = false, images = [];
  function updateComposer() {
    previews.hidden = !images.length;
    previews.replaceChildren();
    images.forEach((src, i) => {
      const fig = document.createElement('figure'), img = document.createElement('img'), remove = document.createElement('button');
      img.src = src; img.alt = translate('photoN') + ' ' + (i + 1);
      remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', translate('removePhoto') + ' ' + (i + 1));
      remove.disabled = busy; remove.onclick = () => { images.splice(i, 1); updateComposer(); attach.focus(); };
      fig.append(img, remove); previews.append(fig);
    });
    attach.disabled = busy || images.length >= 4;
    input.hidden = !!images.length; input.disabled = busy;
    if (mic) { mic.hidden = !!images.length; mic.disabled = busy; }
    submit.textContent = images.length ? translate('scanPhotos') : w[3];
    submit.disabled = busy || (!images.length && !input.value.trim());
    nav.querySelectorAll('button').forEach(b => { b.disabled = busy; });
    form.setAttribute('aria-busy', String(busy));
  }
  attach.onclick = () => photoInput.click();
  photoInput.onchange = async () => {
    const files = Array.from(photoInput.files).slice(0, 4 - images.length);
    photoInput.value = '';
    if (!files.length || busy) return;
    const id = ++turn; busy = true; updateComposer();
    try {
      for (const file of files) {
        if (id !== turn) break;
        try { const src = await shrink(file); if (id === turn) images.push(src); }
        catch { if (id === turn) line(translate('photoFail')); }
      }
    } finally { if (id === turn) { busy = false; updateComposer(); } }
    if (id === turn && images.length) submit.focus({ preventScroll: true });
  };
  input.addEventListener('input', updateComposer);
  function line(text, mine = false) {
    const p = document.createElement('p');
    p.textContent = text;
    if (mine) p.className = 'mine';
    log.append(p);
    while (log.children.length > 40) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    return p;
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
    turn++; pending = pack = evidence = null; images = []; busy = voice = false;
    w = words[document.documentElement.lang] || words.en;
    ui = photoUI[document.documentElement.lang] || photoUI.en;
    launcher.querySelector('span').textContent = w[0]; panel.querySelector('.subtitle').textContent = ui[0];
    close.setAttribute('aria-label', ui[1]); attach.querySelector('span').textContent = ui[2];
    panel.querySelector('.privacy-hint').textContent = ui[3];
    input.placeholder = w[2]; input.setAttribute('aria-label', w[2]); input.value = '';
    mic?.setAttribute('aria-label', w[27]);
    log.replaceChildren(); answer(w[1]); updateComposer();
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
    const details = evidence.slice(0, 3).map(row => [row.text, ...[row.form, row.condition].filter(x => x && !row.text.toLowerCase().includes(x.toLowerCase())), row.notice, formatDate(row.date)].filter(Boolean).join(' · ')); // the form is often already in the text
    answer([names.join(' + '), translate(r.level), translate('say_' + r.level), ...details].join('\n'));
  }
  function confirm(names, type, brands = [], actions = []) {
    pending = { confirm: [names, type || ''] };
    const read = brands.map(b => translate('brandNote').replace('{b}', b.brand).replace('{i}', b.ingredients.join(' + ')) + '\n').join('');
    answer(read + w[12] + '\n' + names.join(' + ') + (type ? ' · ' + type : ''), [[w[13], () => check(names, type || "")], ...actions]);
  }
  async function ask(text) {
    const id = ++turn;
    line(text, true);
    const kind = intent(text, matcher().readLabelText(text).ingredients.length > 0 || /[\u0900-\u097F]/.test(text));
    if (kind === 'advice') { pending = pack = evidence = null; return answer(w[15]); }
    if (kind === 'scheme') { pending = null; return answer(w[28]); }
    if (kind === 'source' && !pending) return sources();
    if (pending === 'form' && /^(dispersible tablets?|tablets?|capsules?|injection|syrup|suspension|drops|cream|gel|ointment|oral liquid)$/i.test(text)) return check(pack, text);
    if (pending?.confirm && YES.test(text.trim())) return check(...pending.confirm);
    // Waiting for the company of a batch, but this is a new question ("paracetamol price"): answer that instead.
    if (pending?.code && (kind !== 'check' || matcher().readLabelText(text).ingredients.length)) pending = null;
    if (pending?.code) {
      const code = pending.code;
      if (!/[\p{L}]/u.test(text) || text.length > 100) return answer(w[11]);
      pending = null; nav.replaceChildren(); button(w[4], reset);
      try { await loadAlerts(code); } catch { if (id === turn) answer(w[16]); return; }
      if (id !== turn) return;
      const r = matcher().checkBatch(code, text), hits = r.hits; // strongest first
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
      // "paracetamol ka daam", "Dolo 650 price": the matcher finds the name (or the NPPA brand) inside the words
      const c = query && m.checkCombo([query]);
      const names = query ? (c.input.length && !c.unknown.length ? c.input : [query]) : pack;
      if (!names || names.length !== 1 || !m.aboutIngredient(names[0]).known) {
        pending = 'price'; return answer(w[24]);
      }
      const items = m.alternatives(names).flatMap(a => a.janAushadhi).filter(p => Number(p.mrp) > 0);
      return answer(items.length ? [w[23], ...items.slice(0, 4).map(p => 'PMBI · ' + p.name + ' · ' + p.unit + ' · ₹' + p.mrp)].join('\n') : w[17]);
    }
    pack = evidence = null;
    const route = routeCheck(m, text, navigator.onLine);
    const backPhoto = [[translate('backPhoto'), () => photoInput.click()]];
    if (route.action === 'cannot') return answer(w[16], backPhoto);
    if (route.action === 'confirm') return confirm(route.names, route.form, route.brands);
    if (route.action === 'retype') return answer(w[9], backPhoto);
    answer(w[9] + '\n' + w[19], [[w[14], async () => {
      if (id !== turn) return;
      nav.replaceChildren(); button(w[4], reset);
      const names = await readName(text);
      if (id !== turn) return;
      const ok = aiRead(m, { names }, route.parts);
      if (ok) confirm(ok.names, route.form, ok.brands);
      else answer(w[16], backPhoto); // a brand or unreadable name: read the back of the strip instead
    }]]);
  }
  async function askPhotos(selected) {
    const id = ++turn;
    pending = pack = evidence = null; voice = false; busy = true; updateComposer();
    line(translate('photoN') + ' × ' + selected.length, true);
    const progress = line(translate('reading'));
    try {
      const { label, note } = await readPack(selected);
      if (id !== turn) return;
      if (!label) return answer(translate('photoFail'));
      if (label.legible === false) return answer(translate('blurry'));
      const batch = typeof label.batch === 'string' ? label.batch.trim() : '';
      const actions = /^[a-z0-9][a-z0-9/-]{2,15}$/i.test(batch) ? [[w[6] + ' · ' + batch, () => ask('Batch ' + batch)]] : [];
      if (label.complete === false) return answer(translate('cutPhoto'), actions);
      const names = photoNames(label);
      if (!names.length) return answer(w[16], actions);
      line(note === 'ocrRead' ? translate('ocrRead') : ui[4]);
      confirm(names, typeof label.form === 'string' ? label.form : '', [], actions);
    } catch { if (id === turn) answer(translate('photoFail')); }
    finally { if (id === turn) { progress.remove(); busy = false; updateComposer(); log.scrollTop = log.scrollHeight; } }
  }
  form.onsubmit = e => {
    e.preventDefault();
    if (busy) return;
    if (images.length) { const selected = images; images = []; askPhotos(selected); return; }
    const text = input.value.trim(); input.value = ''; voice = false; updateComposer();
    if (text) ask(text);
  };
  new MutationObserver(reset).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  reset();
}
