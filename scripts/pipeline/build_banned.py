"""Official CDSCO / MoHFW ban notifications -> data/build/banned_fdc.json

Sources (data/raw/banned_fdc/):
  * cdsco_banned_drugs_consolidated.pdf: entries banned 1983-2017.
    The 2016 S.O. 705-1048(E) entries are skipped: Delhi HC quashed them, and the
    2018 S.O. 4379-4712(E) notifications replaced them.
  * every gazette PDF named YYYY-MM-DD_*.pdf: one S.O./G.S.R. per FDC.
The matcher (shared/matcher.js) does all name normalisation. Here we only split
ingredients on '+' and record what the notice says, word for word.
"""
import re, os, json, glob
import pypdf

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, '..', '..', 'data', 'raw', 'banned_fdc')
OUT = os.path.join(HERE, '..', '..', 'data', 'build', 'banned_fdc.json')

FORM_WORDS = r'(dispersible tablets?|tablets?|capsules?|suspension|syrup|injection|ointment|cream|gel|drops|lotion|oral liquid|liquid oral|for human use)'


CACHE = os.path.join(HERE, '.cache')


def text_of(path):
    cached = os.path.join(CACHE, os.path.basename(path) + '.txt')
    if os.path.exists(cached):
        return open(cached, encoding='utf-8').read()
    t = re.sub(r'\s+', ' ', ' '.join((p.extract_text() or '') for p in pypdf.PdfReader(path).pages))
    os.makedirs(CACHE, exist_ok=True)
    open(cached, 'w', encoding='utf-8').write(t)
    return t


def clean_combo(combo):
    combo = re.sub(r'^.*?(?:fixe[ds] dose (?:of )?combinations? of|FDC of)\s+', '', combo, flags=re.I)
    # bold text in the 2018 gazette is extracted 4x: "A + BA + BA + BA + B" -> "A + B"
    return re.sub(r'(.{5,150}?)(?: ?\1){3}', r'\1', combo).strip(' “"')


def split_ingredients(combo):
    """'Nimesulide + Paracetamol dispersible tablets' -> (['Nimesulide','Paracetamol'], 'dispersible tablets')"""
    combo, form = clean_combo(combo), ''
    m = re.search(r'\s' + FORM_WORDS + r'.*$', combo, re.I)
    if m and '+' not in m.group(0):
        form, combo = m.group(0).strip(), combo[:m.start()]
    combo = re.sub(r'([a-z])([A-Z][a-z])', r'\1 \2', combo)  # "LevocarnitineTartrate"
    combo = re.sub(r'^Combikit (?:of )?(?:\d+ tablets of )?', '', combo, flags=re.I)
    combo = re.sub(r'\((?:as |[^()]*\d)[^()]*\)', '', combo, flags=re.I)  # "(as enteric coated tablet)", "(100mg, 40mg)"
    combo = re.sub(r'\([^()]*\)', '', combo)
    parts = [re.sub(r'\(.*$|\s+\d[\d./]*\s*(?:m\s?g|SP Units|units)\b.*$|\s+(?:IP|BP|USP)\b|\s+eq\b.*$|\s+flavou?red with.*$|\s+(?:eye|ear)\b.*$|\s+(?:tablets?|capsules?)$', '', p.strip(' .,;:“”"'), flags=re.I).strip()
             for p in re.split(r'\s*[+&]\s*|\s+and\s+(?=[A-Z])|\d+ tablets of ', combo)]
    return [p for p in parts if re.search(r'[A-Za-z]{3}', p) and not p.lower().startswith('per ')], form


def entry(text, ingredients, notice, date, source, status='banned', rule='exact', form='', condition=''):
    return {'ingredients': ingredients, 'text': text.strip(), 'form': form, 'condition': condition,
            'status': status, 'rule': rule, 'notice': notice, 'date': date, 'source': source}


# ---------- gazettes: one notification per FDC ----------
HEADER = re.compile(r'(S\.\s?O\.|G\.\s?S\.\s?R\.)\s*(\d{2,4})\s*\(E\)')
ACTION = re.compile(r'hereby,?\s*(?:[a-z ,]{0,80}?\s)?(prohibits|restricts|regulates)\b(.{0,700})', re.I)
COMBO = re.compile(r'(?:combinations? (?:containing |of )|FDC of |Combikit of |drug )(?:the drug )?(.+?)'
                   r'(?=\s+(?:with immediate effect|for (?:use in )?human (?:use|beings)|shall be subject|subject to|and its formulations)|[”"]|\.\s)', re.I)


def parse_gazette(path):
    name = os.path.basename(path)
    date = name[:10]
    # bold text in the 2018 gazette is extracted 4x ("Metformin ER + Gliclazide Metformin ER + Gliclazide ...")
    t = re.sub(r'(\S.{4,80}?)(?: \1){3}', r'\1', text_of(path))
    t = re.sub(r'\bfi xed\b', 'fixed', t)
    # page headers land mid-sentence when a notice runs onto the next page ("hereby <header> prohibits" hid S.O. 241(E) of 2019)
    t = re.sub(r'\S*Hkkx II\S* 3\(ii\)\S* Hkkjr dk jkti=k % vlk/kj\.k \d+ |\d+ THE GAZETTE OF INDIA : EXTRAORDINARY \[P ?ART II—SEC ?\. 3\(ii\)\] ', '', t)
    out, last, prev_num = [], 0, None
    for a in ACTION.finditer(t):
        # header = last "S.O. N(E)" before this clause that is followed by "Whereas" (skips "in supersession of S.O. 818(E) dated...")
        heads = [h for h in HEADER.finditer(t, last, a.start()) if re.match(r'[\s.()E—–-]*(?:S\.\s?O\.[\s\d.()E]*)*\s*[—–-]?\s*whereas', t[h.end():h.end() + 120], re.I)]
        last = a.end()
        inferred = False
        if heads:
            kind, num = ('S.O.' if heads[-1].group(1).startswith('S') else 'G.S.R.'), int(heads[-1].group(2))
        elif prev_num:  # header glyphs garbled; notifications are numbered in sequence
            kind, num, inferred = kind, prev_num + 1, True
        else:
            continue
        prev_num = num
        notice = f'{kind} {num}(E)'
        clause = a.group(2)
        c = COMBO.search(clause)
        if not c:
            print('  ?? no combo in', notice, clause[:120])
            continue
        combo = clean_combo(c.group(1))
        if 'Combikit' in clause[:120]:
            combo = re.sub(r'\band\b', '+', combo).replace(',', ' +')
        ingredients, form = split_ingredients(combo)
        action = a.group(1).lower()
        status = 'banned' if action == 'prohibits' else 'restricted'
        condition = ''
        if status == 'restricted':
            m = re.search(r'subject to (.{20,700}?)(?=This notification|\[F\.|$)', t[a.start():a.start() + 2500])
            condition = m.group(1).strip() if m else ''
        rule = 'contains' if 'all formulations' in clause[:200] else ('exact' if len(ingredients) > 1 else 'single')
        e = entry(combo, ingredients, notice, date, 'banned_fdc/' + name, status, rule, form, condition)
        if inferred:
            e['notice_inferred'] = True  # number taken from sequence; check against the PDF
        out.append(e)
    return out


# ---------- consolidated list (pre-2016 + 2017) ----------
def parse_consolidated(path):
    t = text_of(path)
    t = t[:t.find('*Presently stayed')] if '*Presently stayed' in t else t
    t = t[t.find('Sr. No.'):]
    # split on serial numbers in order: "1. ", "2. ", ... (robust to wrapped lines)
    cuts, pos, n = [], 0, 1
    while True:
        m = re.compile(r'(?<![\d.])' + str(n) + r'\.\s').search(t, pos)
        if not m:
            break
        cuts.append(m.start()); pos, n = m.end(), n + 1
    chunks = [t[a:b] for a, b in zip(cuts, cuts[1:] + [len(t)])]
    out = []
    for chunk in chunks:
        m = re.search(r'((?:Substituted\s+vide\s+)?(?:GSR|G\.S\.R\.|S\.\s?O\.)\s*(?:NO\.?)?\s*(\d+)\s*\(E\).*)', chunk)
        if not m:
            print('  ?? consolidated, no notice:', chunk[:80])
            continue
        drug, note, num = chunk[chunk.find('.') + 1:m.start()].strip(), m.group(1), m.group(2)
        digits = re.sub(r'\s', '', note)
        d = re.search(r'(\d{2})\.(\d{2})\.(\d{4})', digits)
        date = f'{d.group(3)}-{d.group(2)}-{d.group(1)}' if d else ''
        kind = 'S.O.' if 'S.O' in note else 'G.S.R.'
        if kind == 'S.O.' and 705 <= int(num) <= 1048 and date.startswith('2016'):
            continue  # quashed 2016 list, superseded by 2018 gazette
        status = 'banned'
        marks = drug + note
        if '***' in marks:
            pass  # 2016 list marker, already skipped above
        elif '**' in marks:
            status = 'revoked_with_conditions'  # dextropropoxyphene, G.S.R. 367(E) 13.04.2017
        elif '*' in marks:
            status = 'stayed'  # "*Presently stayed by the Hon'ble High Court of Madras"
        drug = re.sub(r'\s+', ' ', drug.replace('*', '')).strip().replace('Fixed Dose Combinations Of ', '')
        is_combo = '+' in drug
        condition = ''
        if is_combo:
            ingredients, form = split_ingredients(drug)
        else:  # "Nimesulide formulations for human use in children below 12 years" -> Nimesulide + condition
            m = re.match(r'[“"]?([A-Z][\w-]*(?: [A-Z][\w-]*)*?)\b\s*(.*)$', drug.rstrip('.'))
            ingredients, form, condition = [m.group(1)], '', m.group(2)
        rule = 'exact' if is_combo else ('class' if re.search(r'combination|with|containing|preparations', drug, re.I) else 'single')
        out.append(entry(drug, ingredients if rule != 'class' else [], f'{kind} {num}(E)', date,
                         'banned_fdc/' + os.path.basename(path), status, rule, form, condition if rule == 'single' else ''))
    return out


rows = parse_consolidated(os.path.join(RAW, 'cdsco_banned_drugs_consolidated.pdf'))
print('consolidated:', len(rows))
for f in sorted(glob.glob(os.path.join(RAW, '20*.pdf'))):
    if 'GSR255E' in f:  # amendment: carves Tamsulosin+Deflazacort out of the corticosteroid class ban
        continue
    got = parse_gazette(f)
    print(f'{os.path.basename(f)}: {len(got)}')
    rows += got

# Notices whose English text the parser can't use (garbled glyphs or a different wording), entered by hand from the PDF.
CONS = 'banned_fdc/cdsco_banned_drugs_consolidated.pdf'
rows += [
    entry('Buclizine and its formulations', ['Buclizine'], 'S.O. 6161(E)', '2018-12-13',
          'banned_fdc/2018-12-13_SO6161E_Buclizine_restriction.pdf', 'restricted', 'single', '',
          'Label must say "Not to be used as appetite stimulant".'),
    entry('Analgin and all formulations containing analgin for human use', ['Analgin'], 'G.S.R. 86(E)', '2014-02-13',
          CONS, 'restricted', 'single', '', 'Suspended by G.S.R. 378(E) (18.06.2013); later allowed only with the conditions in G.S.R. 86(E).'),
    entry('Pioglitazone and all formulations containing Pioglitazone for human use', ['Pioglitazone'], 'G.S.R. 520(E)', '2013-07-31',
          CONS, 'restricted', 'single', '', 'Suspended by G.S.R. 379(E) (18.06.2013); later allowed only with the conditions in G.S.R. 520(E).'),
]
# Hand fixes, each checked against the PDF: 4x-bold residue, nested ingredients, and single-drug names longer than one word.
FIX = {
    'S.O. 4492(E)': ['Gentamicin Sulphate', 'Clotrimazole', 'Betamethasone', 'Lignocaine'],
    'S.O. 4490(E)': ['Chloramphenicol', 'Lignocaine', 'Betamethasone', 'Clotrimazole', 'Ofloxacin', 'Antipyrine'],
    'S.O. 4494(E)': ['Beclomethasone', 'Clotrimazole', 'Chloramphenicol', 'Gentamycin', 'Lignocaine'],
    'S.O. 4516(E)': ['Mebeverine', 'Streptococcus Faecalis', 'Clostridium butyricum', 'Bacillus mesentricus', 'Lactic Acid Bacillus'],
}
NAMES = {'Chloral': 'Chloral Hydrate', 'Dovers': "Dover's Powder", 'Dover': "Dover's Powder", 'Human': 'Human Placental Extract',
         'Patent': 'Oral Rehydration Salts', 'Mepacrine': 'Mepacrine Hydrochloride', 'Serodiagnostic': 'Serodiagnostic test kits for tuberculosis'}
for r in rows:
    if r['notice'] in FIX:
        r['ingredients'] = FIX[r['notice']]
        r['text'] = ' + '.join(r['ingredients'])
    elif r['rule'] == 'single' and r['ingredients'] and r['ingredients'][0] in NAMES:
        r['ingredients'] = [NAMES[r['ingredients'][0]]]
for r in rows:  # G.S.R. 255(E) of 2021 narrows the corticosteroid class ban
    if 'Corticosteroids with any other drug' in r['text']:
        r['condition'] = ('Does not cover Tamsulosin 0.4 mg + Deflazacort 30 mg capsules, metered-dose inhalers or dry-powder inhalers '
                          '(G.S.R. 255(E), 07.04.2021).')
for r in rows:  # the 2018 gazette's English text misprints S.O. 4707(E) as "S.O. 4607(E)"; the Hindi text and the sequence (4706, 4708) say 4707
    if r['notice'] == 'S.O. 4607(E)' and 'Benzoxonium Chloride' in r['ingredients']:
        r['notice'] = 'S.O. 4707(E)'

# S.O. 697(E) (2019) rescinds S.O. 4616(E) (2018)
for r in rows:
    if r['notice'] == 'S.O. 4616(E)':
        r['status'], r['condition'] = 'revoked', 'Rescinded by S.O. 697(E) dated 05.02.2019'

for r in rows:  # leftovers of the 4x-bold glitch, e.g. "PolynicotinatePioglitazone"; fix by hand from the PDF
    if any(re.search(r'[a-z][A-Z][a-z]', i) for i in r['ingredients']):
        print('  !! check', r['notice'], r['ingredients'])
json.dump(rows, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(rows), 'rows', Counter(r['status'] for r in rows), Counter(r['rule'] for r in rows))

# Self-check: every ingredient we wrote must appear in the text of the PDF it came from.
src_text, missing = {}, []
for r in rows:
    f = os.path.join(RAW, os.path.basename(r['source']))
    if f not in src_text:
        src_text[f] = re.sub(r'[^a-z0-9]', '', text_of(f).lower())
    for i in r['ingredients']:
        if r['notice'] in FIX or i in NAMES.values():
            continue
        if re.sub(r'[^a-z0-9]', '', i.lower()) not in src_text[f]:
            missing.append((r['notice'], i))
print('self-check:', len(missing), 'ingredients not found in their source PDF', missing[:10])
assert len(missing) == 0
