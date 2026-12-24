# BandiDawa: phase-by-phase build plan

> Historical: the plan written before the build window (the project was first called BandiDawa). Folder names below are the original plan; the current layout is in the README.

**Problem:** A first-time smartphone user in rural Maharashtra struggles to tell whether the cough syrup or painkiller their chemist sold is banned or fake, which risks their health and wastes their money.

**Rules we never break:**
- AI only *reads* labels and speech. Plain code gives every verdict and cites the official notice or alert.
- The app never says "fake" from a photo alone, and never suggests a replacement medicine or a dose.
- No project code before **10:00 AM IST, 24 Dec**. Commit small and often after that.

## Stack: free, no AWS
| Part | Use | Cost | If it fails |
|---|---|---|---|
| App + backend | **Vercel** (Hobby): React + Vite PWA, plus `api/` serverless functions in the same repo | Free | Netlify (also has functions) |
| Reading labels | **Google Gemini API** (`gemini-3.8-flash`, free tier from Google AI Studio), called only from `api/` so the key never reaches the phone | Free (rate-limited) | In-browser **tesseract.js** OCR + text rules (free, offline, less accurate) |
| Voice | **Web Speech API** in Chrome (`mr-IN` in and out) | Free | **Sarvam** (Indian; reported ₹1,000 free credits on sign-up) |
| Data | JSON files in the repo, no database | Free | — |
| WhatsApp | **Meta WhatsApp Cloud API** test number → `api/whatsapp-meta` on Vercel. *Paused: the Meta business portfolio is locked (error 131031).* | Free | — |
| Code + CI | GitHub (public repo) | Free | — |

**Privacy note (goes in the README):** on Gemini's free tier, Google may use inputs to improve its products. So the app tells users to photograph only the medicine pack, never a prescription with a name on it, and photos are never stored.

**How to use this file:** do the phases in order. Each phase has a "Tell Claude" line to paste, and a **Done when** check. Don't start the next phase until the check passes. If a phase runs more than 1 hour over, cut its "stretch" items.

---

## Phase 0: before 10 AM (no code)
- [x] Tools installed: GitHub CLI, Git, Node 26, Python 3.14 (AWS CLI is installed but unused)
- [x] Official data downloaded to `data/raw/`, listed in `data/SOURCES.md`
- [x] Maharashtra FDA helpline: 1800-222-365, complaints.mahafda.in
- [ ] `gh auth login`
- [ ] **Gemini API key:** sign in at aistudio.google.com → Get API key. Keep it private; you paste it into Vercel yourself.
- [ ] **Vercel account:** sign up at vercel.com with your GitHub account (Hobby plan)
- [ ] (Optional) Sarvam or Bhashini key for Marathi voice backup
- [ ] Photograph 10 real medicine strips/bottles for testing (include at least one cough syrup and one painkiller combination)
- [ ] Sleep. The build is 24 hours.

---

## Phase 1: repo setup · 10:00–10:30
- Create the public GitHub repo `bandidawa` and `git init` locally.
- **First commit:** only `data/raw/`, `data/SOURCES.md` and `BUILD_PLAN.md`. Message: *"Add official raw datasets and plan prepared before the build window (no code)"*.
- Add a README with the disclosure note: data and plan were prepared before 10 AM, no code was.
- **Tell Claude:** "Start Phase 1"
- **Done when:** the repo is public on GitHub and shows exactly 1 commit, made after 10:00.

### Folder layout (created in this phase)
```
bandidawa/
├─ data/
│  ├─ raw/            official files, unchanged (already downloaded)
│  ├─ build/          generated JSON (Phase 2), committed
│  └─ SOURCES.md
├─ scripts/           PDF/JSON → data/build converters (Python)
├─ shared/            matcher.js: the ONE verdict engine, used by web + api
├─ web/               React + Vite PWA (Marathi, Hindi, English)
├─ api/               Vercel functions: read-label.js (Gemini), whatsapp.js
├─ tests/             node --test files for the matcher
└─ README.md          problem, demo link, real vs mocked, sources, disclosure
```

---

## Phase 2: data → JSON · 10:30–14:00
Convert the official files into clean JSON in `data/build/`:

| Output | From | Fields |
|---|---|---|
| `banned_fdc.json` | CDSCO consolidated list + the 13 gazettes + PIB 16 | ingredients[], form, condition (dose/age), notification no., date, status: `banned` / `restricted` / `stayed` / `revoked` |
| `alerts.json` | 95 NSQ + 16 spurious monthly files | brand, generic, batch, maker, real maker (for fakes), type (`nsq`/`spurious`), month, result |
| `schedule_h2.json` | G.S.R. 823(E) + 757(E) + 506(E) | brand, generic, maker |
| `nlem.json` | NLEM 2022 | medicine, strength, form |
| `jan_aushadhi.json` | PMBI JSON | generic name, unit, MRP, group |
| `synonyms.json` | hand-made | e.g. Paracetamol = Acetaminophen, CPM = Chlorpheniramine Maleate |

- Some older gazettes may be scanned images. Use AI to transcribe those pages, then check them by hand.
- Mark the 2026 draft (S.O. 4996(E)) as *not in force*, and the 2019 revocation (S.O. 697(E)) as `revoked`.
- **Tell Claude:** "Start Phase 2"
- **Done when:** a person checks 30 random rows of `banned_fdc.json` against the PDFs with zero errors; row counts are written in SOURCES.md; committed.

---

## Phase 3: matcher + tests · 14:00–16:00
`shared/matcher.js`, plain JavaScript with no dependencies:
1. Normalise names (lowercase, strip salts and "IP"/"BP", apply synonyms).
2. **Banned check:** exact ingredient-set match, plus special rules ("Analgin with any other drug", "below 4 years"). A ban on A+B does **not** cover A+B+C, so report that as "close match: ask your doctor".
3. **Batch check:** batch number **and** maker must match (batch numbers repeat across companies). Treat 0/O, 1/I and 8/B as look-alikes.
4. **H2 check:** if the brand is in Schedule H2, say "genuine packs carry a QR code".
5. Every result returns: verdict, notice/alert number + date, and a confidence.
- About 20 tests with `node --test`, using real cases (e.g. Paracetamol + Lignocaine from the PIB 16 = banned; a plain Paracetamol tablet = not on the list).
- **Tell Claude:** "Start Phase 3"
- **Done when:** all tests pass; committed.

---

## Phase 4: MVP web app, typed check · 16:00–18:30 ✅ *first demo-able version*
- React + Vite. One screen: type a medicine name or its ingredients → result card in **Marathi** (with a Hindi/English toggle), citing the notice.
- Result card states: 🔴 Banned · 🟠 Ban stayed by court / restricted · 🟡 Close match: ask your doctor · 🟢 Not on any list (clearly labelled "not proof it is safe").
- Deploy: import the GitHub repo into Vercel. Every push then redeploys automatically.
- **Tell Claude:** "Start Phase 4"
- **Done when:** the live link works on a phone; committed. **From here on, there's always something to show.**

---

## Phase 5: photo label reader · 18:30–21:30
- `api/read-label.js`: a Vercel function. The phone shrinks the photo to about 1,200 px first (works on slow networks), then the function sends it to **Gemini** with a fixed prompt and a JSON schema. It gets back brand, ingredients with strengths, batch, maker, expiry, and a confidence for each field (`null` if unreadable). The photo is never stored.
- The `GEMINI_API_KEY` lives only in Vercel environment variables; you paste it there yourself.
- Web: camera button → "Is this right?" card the user can fix → matcher.
- Fallback: if Gemini is down or the free quota runs out, run **tesseract.js** in the browser and tell the user "basic reading mode, please check the text".
- Per-user rate limit plus a daily cap so the free quota can't be drained.
- **Tell Claude:** "Start Phase 5"
- **Done when:** 5 of your test photos read correctly end to end; the fallback works with the key removed; committed.

---

## Phase 6: legal-medicine card + what to do next · 21:30–23:30
- **Fake batch:** "This batch is on CDSCO's fake list (month, alert)". The brand is legal and only this batch is fake; show the real maker named in the alert and how to check the QR code.
- **Banned combination:** list which single ingredients are legal (NLEM) and their Jan Aushadhi versions with MRP, headed **"Show this to your doctor"**. Never show a dose or "take this instead".
- **What to do next** (Marathi): don't take it; keep the strip and bill; return it to the chemist; tap-to-call **1800-222-365**, or open complaints.mahafda.in.
- **Tell Claude:** "Start Phase 6"
- **Done when:** the demo strips show all three cards correctly; committed.
---
## Phase 7: voice + offline · 23:30–02:00
- **Voice in:** a mic button using the Web Speech API (`mr-IN`) to say the medicine name. Sarvam/Bhashini is the backup.
- **Voice out:** read the verdict aloud with the phone's Marathi voice.
- **Offline:** a service worker caches the app and all `data/build/*.json`. Typed and spoken name checks work in airplane mode; the photo reader shows "needs internet".
- **Tell Claude:** "Start Phase 7"
- **Done when:** a name check works in airplane mode on a cheap Android phone; committed.

---

## Phase 8: WhatsApp bot · 02:00–04:30 *(stretch: cut first if behind)*
- `api/whatsapp-meta.js`: the Meta WhatsApp Cloud API webhook on Vercel; answers come from `shared/bot.js`.
  - Meta checks the webhook once with `META_VERIFY_TOKEN`; every delivery is checked with `X-Hub-Signature-256` and `META_APP_SECRET`.
  - A photo is downloaded from the Graph API, read by the AI, then checked by the matcher. A typed name goes straight to the matcher.
  - The reply goes out through the Graph API, in Marathi by default, citing the notice number.
- **Status: built and tested, paused.** Meta has locked the business portfolio (error 131031) and only delivers real messages to published apps. A review has been requested.
- **Done when:** the test number answers a photo and a name; committed.

---

## Phase 9: freeze + submit · 04:30–10:00
- **04:30 feature freeze.** Only bug fixes after this.
- Test on a cheap Android phone with Chrome throttled to slow 3G.
- README: problem sentence, live link, how it works, **what's real vs mocked** (WhatsApp on Meta's test number; Gemini free tier), data sources, limits, privacy note, pre-window disclosure.
- Record a 2-minute backup demo video.
- 08:00 submission ready; 10:00 hard deadline.
- **Tell Claude:** "Start Phase 9"
- **Done when:** submitted, with the repo link, live demo link and video.

---

## Demo script (2-minute video and live pitch, 26 Dec)
Use a cheap Android phone in Chrome, interface in Marathi. Record the screen with sound. Before recording: open `/?asof=2025-01-01`, check the cold tablet (Caffeine + Paracetamol + Phenylephrine + Chlorpheniramine), tap 💾, then go back to `/`.

| Time | Show | Say (one line) |
|---|---|---|
| 0:00–0:20 | 💬 Paste the forward `🚨 सरकारने पॅरासिटामॉलवर बंदी घातली आहे…` → 🟠 *misleading*, tap 📤 | "Aaji gets this in the family group. Paracetamol alone isn't banned; 121 specific combinations are. Here's the order. Share the facts back." |
| 0:20–0:50 | Photo of a *Mefenamic Acid + Paracetamol* pack with the form covered by a thumb → ❓ *what form?* → tap **Injection** → 🔴 S.O. 3293(E) | "It knows which missing word decides the answer, and asks for just that." (Live pitch: let a judge cover the word.) |
| 0:50–1:10 | Type the 4-ingredient cold tablet → 🟠 under-4 warning, *triggered by chlorpheniramine + phenylephrine* | "Four ingredients, a two-ingredient rule. Exact matching misses this; our rule engine doesn't." |
| 1:10–1:25 | Tap 🗣️ *Ask the pharmacist* | "She doesn't have to argue. The phone asks politely and shows the chemist the order." |
| 1:25–1:45 | Scroll up to 🔔 *My medicines* → ⚠️ *new government order*, before → now | "Saved in Jan 2025. Two real orders came after. She finds out when she opens the app." |
| 1:45–2:00 | Airplane mode → `पैरासिटामोल + निमेसुलाइड`, or `Aceclofenac + Paracetamol + Rabeprazole` → card | "No internet? It still works. Every answer comes from an Indian government list, never from the AI's memory." |

Close with: **"A notification published in Delhi should reach a mother at a medical store in rural Maharashtra, in her language, when she needs it."**

**Q&A prep (every member):** why the AI never decides (traceable verdicts); how the missing-word question is picked (bans naming one form only); `contains` vs `exact` rules; `asOf` re-check; the "unsure" rule; the A+B vs A+B+C rule; batch + maker match; offline service worker; first load ~106 KB; WhatsApp is built but Meta locked the account (error 131031).
