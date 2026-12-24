// Check routing shared by the Bhai chat (frontend), the SMS line (api/sms.js) and the tests: pure functions, no page, no network.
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

// The chat's routing for one medicine check, kept pure so the web chat, the SMS line and tests/mixed-language.test.js run the same code.
// confirm: a complete local read · ai: offer the AI reader · cannot: an unreadable part blocks any verdict · retype: ask again.
// Text the AI spelling reader may receive: at least one letter, at most 6 digits in all (a strength like "650", never a
// phone number), spaces and list joiners, at most 80 characters.
export const SENDABLE = /^(?=.*\p{L})(?!(?:\D*\d){7})[\p{L}\p{M}\p{N} +,&.-]{2,80}$/u;
export function routeCheck(m, text, online = true) {
  const parts = text.split(/\s*[+,&]\s*|\s+and\s+/i);
  const found = m.readLabelText(text), c = m.checkCombo(parts);
  // Confirm only a complete read: "paracetamol aur निमेसुलाइड" must not be offered as just paracetamol.
  // A brand in NPPA's lists ("Dolo 650") is read as its ingredients, and the user confirms them against the pack.
  if (c.input.length && !c.unknown.length) return { action: 'confirm', names: c.input, form: found.form, brands: c.brands };
  // Misspelt or Hindi-script names go to the AI reader; aiNamesOk() then refuses any read that dropped a part.
  if (online && SENDABLE.test(text)) return { action: 'ai', parts, form: found.form };
  // Offline: an unreadable part of an explicitly joined list blocks any verdict, it is never silently dropped.
  return { action: parts.length > 1 ? 'cannot' : 'retype' };
}
// A typed "yes" to "is this the complete composition?" (Hinglish, Marathi, Hindi), same as pressing the Yes button.
export const YES = /^(yes|y|ok|okay|ha+n?|haa?n|ho|hoy|ji|ji haan|theek|thik|sahi|हाँ|हां|हा|होय|हो|जी|जी हाँ|ठीक|बरोबर)[\s!.।]*$/i;
// The AI's spelling fix { names, brand }, judged again by the matcher: used only if no typed part was dropped and every name is
// in the official data or is an exact NPPA brand ("क्रोसिन" -> brand "Crocin" -> paracetamol). Else null, which means "not sure".
export function aiRead(m, r, parts) {
  const names = [...(r?.names || []), r?.brand].filter(Boolean);
  const c = names.length >= parts.length && m.checkCombo(names);
  return c && c.input.length && !c.unknown.length ? { names: c.input, brands: c.brands } : null;
}
