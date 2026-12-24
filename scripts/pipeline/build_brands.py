"""Brand names -> composition, from NPPA's ceiling-price calculation sheets -> data/build/brands.json

To fix a ceiling price for an NLEM 2022 medicine, NPPA lists every brand on the market under its composition,
for example "2.1.5 Paracetamol ... DOLO 650 MG TABLET 15 DOLO MICRO LABS LTD 650 MG 15 TABLET ...".
These are the sheets approved by the Authority (nppa.gov.in -> Archive, "Display of calculation of ceiling price ...").
Only brands of NLEM medicines are in them: combination brands such as Combiflam are not, and stay "not sure" in the app.

Each row gives the composition (mixed case) and then the pack description, which starts with the brand; the brand
column repeats the brand after it. The brand is the longest leading run of words that appears again in the row.
"""
import re, os, json
import pypdf

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, '..', '..', 'data', 'raw')
OUT = os.path.join(HERE, '..', '..', 'data', 'build', 'brands.json')
BASE = 'https://nppa.gov.in/storage/uploads/tender/'

# (date, NPPA file name, number of formulations), from the Archive page, checked 24 Dec 2026
SHEETS = [
    ('2022-12-26', '20a806e04d7983589b93c06d1aaf28d3.pdf', 119), ('2023-01-06', 'e9aaeb95f8be19f55560c517991eec97.pdf', 31),
    ('2023-01-06', '0c7293826c6997d7b8b6783b38a48940.pdf', 97), ('2023-01-16', '79addf0aa26c299012c90817692b1fcc.pdf', 128),
    ('2023-02-03', 'a66877ff25c92c545128ccfd7735a8e0.pdf', 54), ('2023-03-02', 'e1039b7739694f6b0896b565ae56f70f.pdf', 81),
    ('2023-04-06', '17428cb0893acc2aef46cc23fe665dfb.pdf', 173), ('2023-05-11', '25785c66fffa9f9c78d4229804a342ae.pdf', 20),
    ('2023-06-12', '2761ba0e2c6770ef921ec76ab30e7ab5.pdf', 18), ('2023-07-06', 'b68bd708d7c902c857a5cb7ff5c9e8d5.pdf', 2),
    ('2023-11-16', '9-Ceiling-Working.pdf', 9), ('2024-03-06', 'UPLOAD-06.03.2024.pdf', 31),
    ('2024-05-22', 'UPLOAD_22.05.2024_CP.pdf', 6), ('2025-01-09', 'f5c16c77fd59de44aabb50925fbc1c3e.pdf', 13),
    ('2025-06-13', '8eaf235c53e88ec0a76cbac752d2e966.pdf', 9), ('2025-08-08', 'aba4492a8d731bfa7d022dff09f5d3f3.pdf', 4),
    ('2025-11-25', '217973239e56051500c77f6d06056e35.pdf', 6),
]
CAPS = re.compile(r"[A-Z0-9][A-Z0-9\-.()/&'+,]*")


def rows(text):
    """-> (composition, brand) for every brand row of one sheet."""
    for line in text.splitlines():
        m = re.match(r'^\d+ (?:\d+(?:\.\d+)+ )?(.+)$', line.strip())
        if not m or not re.search(r'\d+\.\d+%', line):  # a brand row ends with its market-share percentages
            continue
        words = m.group(1).split(' ')
        # the composition is mixed case; the pack description starts at the first all-caps word ("(A)", IP, BP do not count)
        i = next((k for k, w in enumerate(words) if CAPS.fullmatch(w) and re.search(r'[A-Z]{2}', w)
                  and not re.fullmatch(r'\([A-Z]\)|IP|BP|USP', w)), None)
        if not i:
            continue
        comp, rest = ' '.join(words[:i]).strip(), ' '.join(words[i:])
        brand = None
        for k in range(1, min(6, len(words) - i)):
            p = ' '.join(words[i:i + k])
            if rest.find(p + ' ', len(p)) > 0:
                brand = p
            else:
                break
        if comp and brand and re.search(r'[A-Z]{3}', brand):
            yield comp, brand


files, comps, out, seen = [], [], [], set()
for date, name, n in SHEETS:
    rel = f'nppa_ceiling/{date}_{name}'
    text = '\n'.join((p.extract_text() or '') for p in pypdf.PdfReader(os.path.join(RAW, rel)).pages)
    files.append({'file': rel, 'date': date, 'url': BASE + name,
                  'title': f'NPPA ceiling price calculation sheet, {n} NLEM 2022 formulations'})
    for comp, brand in rows(text):
        if comp not in comps:
            comps.append(comp)
        row = (brand, comps.index(comp))
        if row not in seen:
            seen.add(row)
            out.append([brand, comps.index(comp), len(files) - 1])

json.dump({'source': 'NPPA ceiling price calculation sheets, NLEM 2022 (nppa.gov.in, Archive)', 'files': files,
           'comps': comps, 'brands': out}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'brand rows,', len({b for b, _, _ in out}), 'brand names,', len(comps), 'compositions from', len(files), 'sheets')
