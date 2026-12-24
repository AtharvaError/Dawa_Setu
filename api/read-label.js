// POST { image: "data:image/jpeg;base64,..." } -> { ok, label }
// The AI only copies what is printed on the pack. The verdict always comes from shared/matcher.js and the government data.
// The photo is passed through and never stored or logged.

// Both speak the OpenAI chat-completions format. OpenAI first when its key is set, then the Experiential Labs gateway.
const providers = () => [
  { url: 'https://api.openai.com/v1/chat/completions', key: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || 'gpt-5-mini' },
  { url: 'https://api.experientiallabs.ai/v1/chat/completions', key: process.env.EXPLABS_API_KEY, model: process.env.EXPLABS_MODEL || 'gpt-6-luna' },
].filter(p => p.key);
const MAX_CHARS = 1_500_000; // the browser shrinks photos to ~1200 px, well under this
const recent = new Map(); // ponytail: per-instance limit of 10/min per IP; move to a shared store if abuse shows up

const PROMPT = `You read the text printed on an Indian medicine pack (strip, box or bottle).
Copy only what is printed. Reply with JSON only, no other text:
{"brand": string|null, "ingredients": [{"name": string, "strength": string|null}], "form": string|null,
 "batch": string|null, "manufacturer": string|null, "mfg_date": string|null, "exp_date": string|null,
 "has_qr": boolean, "legible": boolean}
Rules: use null for anything you cannot read clearly; never guess or fill in from memory;
ingredient names in English as printed, without IP/BP/USP; "manufacturer" is the company after "Mfd. by" or "Manufactured by";
set legible to false if the photo is too blurred to read the ingredients;
never say whether the medicine is genuine, safe, banned or what dose to take.`;

const str = (v, n = 120) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

export function clean(x) {
  return {
    brand: str(x.brand), form: str(x.form, 60), batch: str(x.batch, 40), manufacturer: str(x.manufacturer, 200),
    mfg_date: str(x.mfg_date, 20), exp_date: str(x.exp_date, 20), has_qr: x.has_qr === true, legible: x.legible !== false,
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
  const image = body.image;
  if (typeof image !== 'string' || image.length > MAX_CHARS || !/^data:image\/(jpeg|png|webp);base64,/.test(image)) {
    return Response.json({ ok: false, error: 'bad_image' }, { status: 400 });
  }

  const out = await readLabel(image);
  if (out.error) return Response.json({ ok: false, ...out }, { status: 502 });
  return Response.json({ ok: true, ...out });
}

// Shared with the WhatsApp bot. Returns { label, model } or { error, upstream? }.
export async function readLabel(image, timeoutMs = 25_000) {
  let out = { error: 'no_key' };
  for (const p of providers()) { // a wrong model name or empty quota on one provider falls through to the next
    out = await askOne(p, image, timeoutMs);
    if (!out.error || out.error === 'unreadable') return out;
  }
  return out;
}

async function askOne({ url, key, model }, image, timeoutMs) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: image } }] }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch(() => null);
  // 404 = model not available to this key; 402 = gateway card check pending; 429 = no quota.
  if (!r || !r.ok) return { error: 'ai_unavailable', upstream: r?.status ?? 0 };

  const data = await r.json().catch(() => ({}));
  const text = data.choices?.[0]?.message?.content ?? '';
  let label = null;
  try { label = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? ''); } catch { /* fall through */ }
  if (!label) return { error: 'unreadable' };
  return { label: clean(label), model: data.model ?? model };
}
