"""NLEM 2022 (National List of Essential Medicines) -> data/build/nlem.json

One row per medicine: {code, name, ingredients, levels, forms}. Levels: P = primary, S = secondary, T = tertiary care.
"""
import re, os, json
import pypdf

HERE = os.path.dirname(__file__)
SRC = os.path.join(HERE, '..', '..', 'data', 'raw', 'nlem_2022', 'NLEM_2022.pdf')
OUT = os.path.join(HERE, '..', '..', 'data', 'build', 'nlem.json')

lines = '\n'.join((p.extract_text() or '') for p in pypdf.PdfReader(SRC).pages).splitlines()
ROW = re.compile(r'^(\d{1,2}(?:\.\d{1,2}){1,4})\s+(.+?)\s+((?:[PST],)*[PST])\b\s*(.*)$')
meds, cur = [], None
for l in lines:
    l = re.sub(r'\s+', ' ', l).strip()
    m = ROW.match(l)
    if m:
        name = re.sub(r'\*+|\s*\([A-Z]\)', '', m.group(2)).strip()
        cur = {'code': m.group(1), 'name': name, 'ingredients': [i.strip() for i in name.split('+')],
               'levels': m.group(3).split(','), 'forms': [m.group(4)] if m.group(4) else []}
        meds.append(cur)
    elif cur and re.match(r'^(Tablet|Capsule|Injection|Oral|Syrup|Cream|Ointment|Drops|Eye|Ear|Gel|Powder|Inhal|Suspension|Lotion|Solution|Modified|Dispersible|Suppositor|Spray|Patch|Granules|Pessary|Liquid)', l, re.I):
        cur['forms'].append(l)

json.dump(meds, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(meds), 'NLEM entries,', len({m['name'].lower() for m in meds}), 'unique medicines')
assert any(m['name'] == 'Paracetamol' for m in meds) and len(meds) > 350
