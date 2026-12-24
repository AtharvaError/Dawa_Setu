// POST { image: "data:image/jpeg;base64,..." } or { images: [up to 4 sides of one pack] } -> { ok, label }
// POST { text: "पैरासिटामोल + nimesulid" } -> { ok, names, brand }: spelling / script fixes for typed or spoken names.
// POST { claim: "forwarded message", image?: screenshot } -> { ok, names, claim }: what a rumour says, never whether it is true.
// The AI only copies what is printed on the pack. The verdict always comes from shared/matcher.js and the government data.
// The photo is passed through and never stored or logged.

// Both speak the OpenAI chat-completions format. OpenAI first when its key is set, then the Experiential Labs gateway.
const providers = () => [
  { url: 'https://api.openai.com/v1/chat/completions', key: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || 'gpt-5-mini' },
  { url: 'https://api.experientiallabs.ai/v1/chat/completions', key: process.env.EXPLABS_API_KEY, model: process.env.EXPLABS_MODEL || 'gpt-6-luna' },
  // Neon AI Gateway (OpenAI-compatible, one Neon credential). Last: it answers only once the Neon account has AI credits.
  { url: process.env.NEON_AI_GATEWAY_BASE_URL + '/v1/chat/completions', key: process.env.NEON_AI_GATEWAY_TOKEN, model: process.env.NEON_AI_MODEL || 'llama-4-maverick' },
].filter(p => p.key);
const MAX_CHARS = 1_500_000; // per photo; the browser shrinks photos to ~1200 px, well under this
const MAX_PHOTOS = 4; // front, back and sides of one pack; 4 x ~400 KB stays under Vercel's 4.5 MB body limit
const isImage = s => typeof s === 'string' && s.length < MAX_CHARS && /^data:image\/(jpeg|png|webp);base64,/.test(s);
const recent = new Map(); // ponytail: per-instance limit of 10/min per IP; move to a shared store if abuse shows up

const PROMPT = `You read the text printed on an Indian medicine pack (strip, box or bottle).
Copy only what is printed. Reply with JSON only, no other text:
{"brand": string|null, "ingredients": [{"name": string, "strength": string|null}], "form": string|null,
 "batch": string|null, "manufacturer": string|null, "mfg_date": string|null, "exp_date": string|null,
 "has_qr": boolean, "legible": boolean, "complete": boolean}
Rules: use null for anything you cannot read clearly; never guess or fill in from memory;
ingredient names in English as printed, without IP/BP/USP; "manufacturer" is the company after "Mfd. by" or "Manufactured by";
set legible to false if the photo is too blurred to read the ingredients;
set complete to false if the ingredient list may go on past the edge of the photo, or any part of it is hidden by glare, a finger, a fold or a tear;
never say whether the medicine is genuine, safe, banned or what dose to take.`;

const TEXT_PROMPT = `An Indian user typed or spoke the name of a medicine or its ingredients. It may be in Devanagari (Hindi/Marathi),
Hinglish, or misspelt. Reply with JSON only: {"names": [string], "brand": string|null}.
"names": the English generic ingredient names they wrote, spelling fixed (e.g. "पैरासिटामोल" -> "Paracetamol", "nimesulid" -> "Nimesulide").
"brand": a brand name they wrote, spelt in English letters the way it is printed on Indian packs (e.g. "क्रोसिन" -> "Crocin", "दोलो 650" -> "Dolo 650"), else null.
Rules: only fix spelling and script; never add an ingredient they did not write; never fill in what a brand contains from memory;
skip words that are not medicine names (goli, wali, tablet, dawa); never say whether it is safe, banned or what dose to take.
Text: `;

const CLAIM_PROMPT = `This is a message forwarded on WhatsApp in India (text and/or a screenshot), in Marathi, Hindi, English or a mix.
Reply with JSON only: {"names": [string], "claim": "banned"|"fake"|"recalled"|"safe"|"other", "summary": string}.
"names": the English generic names of the medicines the message talks about (e.g. "पॅरासिटामॉल" -> "Paracetamol"); a brand only if no generic is named.
"claim": what the message says happened to them; "safe" when it says a medicine is safe, approved, or that its ban was lifted. "summary": the claim in one short English sentence, as the message states it.
Rules: only report what the message says; never judge whether it is true; never add medicines it does not name;
if it names a brand (e.g. "Dolo 650"), return the brand as written, never the ingredients you think it contains.
Message: `;

const str = (v, n = 120) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

export function clean(x) {
  return {
    brand: str(x.brand), form: str(x.form, 60), batch: str(x.batch, 40), manufacturer: str(x.manufacturer, 200),
    mfg_date: str(x.mfg_date, 20), exp_date: str(x.exp_date, 20), has_qr: x.has_qr === true, legible: x.legible !== false, complete: x.complete !== false,
    ingredients: (Array.isArray(x.ingredients) ? x.ingredients : []).slice(0, 20)
      .map(i => ({ name: str(i?.name ?? i), strength: str(i?.strength, 40) })).filter(i => i.name),
  };
}

export async function POST(request) {
  const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const now = Date.now();
  const mine = (recent.get(ip) || []).filter(t => now - t < 60_000);
  if (mine.length >= 10) return Response.json({ ok: false, error: 'rate_limited' }, { status: 429 });
  recent.set(ip, [...mine, now]);

  if (!providers().length) return Response.json({ ok: false, error: 'no_key' }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  if (typeof body.claim === 'string') {
    const img = typeof body.image === 'string' && body.image.length < MAX_CHARS && /^data:image\/(jpeg|png|webp);base64,/.test(body.image) ? body.image : null;
    if ((!body.claim.trim() && !img) || body.claim.length > 2000) return Response.json({ ok: false, error: 'bad_claim' }, { status: 400 });
    const out = await readClaim(body.claim, img);
    return out.error ? Response.json({ ok: false, ...out }, { status: 502 }) : Response.json({ ok: true, ...out });
  }
  if (typeof body.text === 'string') {
    if (!body.text.trim() || body.text.length > 300) return Response.json({ ok: false, error: 'bad_text' }, { status: 400 });
    const out = await readText(body.text);
    return out.error ? Response.json({ ok: false, ...out }, { status: 502 }) : Response.json({ ok: true, ...out });
  }
  const images = Array.isArray(body.images) ? body.images : [body.image];
  if (!images.length || images.length > MAX_PHOTOS || !images.every(isImage)) {
    return Response.json({ ok: false, error: 'bad_image' }, { status: 400 });
  }

  const out = await readLabel(images);
  if (out.error) return Response.json({ ok: false, ...out }, { status: 502 });
  return Response.json({ ok: true, ...out });
}

// Returns { label, model } or { error, upstream? }.
// image: one data URL, or an array of photos of the same pack (front, back, side), read together into one label.
export async function readLabel(image, timeoutMs = 25_000) {
  const imgs = [].concat(image);
  const text = imgs.length > 1 ? `These ${imgs.length} photos show different sides of the same pack. Combine what they show into one answer.\n` + PROMPT : PROMPT;
  const out = await ask([{ type: 'text', text }, ...imgs.map(url => ({ type: 'image_url', image_url: { url } }))], timeoutMs);
  return out.error ? out : { label: clean(out.json), model: out.model };
}

export async function readText(text, timeoutMs = 15_000) {
  const out = await ask([{ type: 'text', text: TEXT_PROMPT + JSON.stringify(text) }], timeoutMs);
  if (out.error) return out;
  const names = (Array.isArray(out.json.names) ? out.json.names : []).map(n => str(n, 60)).filter(Boolean).slice(0, 10);
  return { names, brand: str(out.json.brand, 60), model: out.model };
}

export async function readClaim(text, image = null, timeoutMs = 25_000) {
  const content = [{ type: 'text', text: CLAIM_PROMPT + JSON.stringify(text || '(see screenshot)') }];
  if (image) content.push({ type: 'image_url', image_url: { url: image } });
  const out = await ask(content, timeoutMs);
  if (out.error) return out;
  const names = (Array.isArray(out.json.names) ? out.json.names : []).map(n => str(n, 60)).filter(Boolean).slice(0, 5);
  const claim = ['banned', 'fake', 'recalled', 'safe'].includes(out.json.claim) ? out.json.claim : 'other';
  return { names, claim, summary: str(out.json.summary, 200), model: out.model };
}

async function ask(content, timeoutMs) {
  let out = { error: 'no_key' };
  for (const p of providers()) { // a wrong model name or empty quota on one provider falls through to the next
    out = await askOne(p, content, timeoutMs);
    if (!out.error || out.error === 'unreadable') return out;
  }
  return out;
}

async function askOne(p, content, timeoutMs, retry = true) {
  const { url, key, model } = p;
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch(() => null);
  // 404 = model not available to this key; 402 = gateway card check pending; 429 = no quota or a burst (several checks at
  // once): wait a second and ask the same provider once more before falling through.
  if (r?.status === 429 && retry) { await new Promise(s => setTimeout(s, 1000)); return askOne(p, content, timeoutMs, false); }
  if (!r || !r.ok) {
    console.warn('read-label:', new URL(url).host, 'answered', r?.status ?? 'nothing'); // which provider failed, never the key
    return { error: 'ai_unavailable', upstream: r?.status ?? 0 };
  }

  const data = await r.json().catch(() => ({}));
  const text = data.choices?.[0]?.message?.content ?? '';
  let json = null;
  try { json = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? ''); } catch { /* fall through */ }
  if (!json) return { error: 'unreadable' };
  return { json, model: data.model ?? model };
}
