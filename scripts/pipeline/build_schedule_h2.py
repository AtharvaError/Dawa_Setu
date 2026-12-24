"""Schedule H2 (QR code on the label) -> data/build/schedule_h2.json

Table 1: the 300 brands in G.S.R. 823(E) of 17.11.2022 (in force since 01.08.2023).
Table 2: categories added by G.S.R. 506(E) of 22.06.2026. Not in force until 01.07.2027
(antimicrobials until 01.07.2028), so it is stored as 'upcoming' only.
"""
import re, os, json
import pypdf

HERE = os.path.dirname(__file__)
SRC = os.path.join(HERE, '..', '..', 'data', 'raw', 'schedule_h2', '2022-11-17_GSR823E_Schedule_H2_top_300_brands.pdf')
OUT = os.path.join(HERE, '..', '..', 'data', 'build', 'schedule_h2.json')

lines = '\n'.join((p.extract_text() or '') for p in pypdf.PdfReader(SRC).pages).splitlines()
start = next(i for i, l in enumerate(lines) if 'SCHEDULE H2' in l)
brands = []
for l in lines[start:]:
    m = re.match(r'\s*(\d{1,3})\.\s+([A-Z0-9][A-Z0-9 .,/%&()+-]+)$', l.strip())
    if not m:
        continue
    product = re.sub(r'\s+', ' ', m.group(2)).strip()
    # brand name = words before the first strength number or dosage form
    brand = re.split(r'\s(?=\d)|\s(?:TABLET|CAPSULE|SYRUP|INJECTION|SUSPENSION|CREAM|OINTMENT|GEL|DROPS|INHALER|SOLUTION|GRANULES|POWDER|EXPECTORANT|SACHET|RESPULES|GARGLE|LOTION|SPRAY)\b', product)[0]
    brands.append({'serial': int(m.group(1)), 'brand': brand.strip(), 'product': product})

data = {
    'notice': 'G.S.R. 823(E)', 'date': '2022-11-17', 'in_force_from': '2023-08-01',
    'source': 'schedule_h2/2022-11-17_GSR823E_Schedule_H2_top_300_brands.pdf',
    'brands': brands,
    'upcoming': {'notice': 'G.S.R. 506(E)', 'date': '2026-06-22', 'in_force_from': '2027-07-01',
                 'categories': ['All vaccines', 'All antimicrobials (from 2028-07-01)',
                                'All NDPS Act narcotic and psychotropic drugs', 'All anticancer drugs'],
                 'source': 'schedule_h2/2026-06-22_GSR506E_Schedule_H2_more_categories.pdf'},
}
json.dump(data, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(brands), 'H2 products,', len({b['brand'] for b in brands}), 'brands')
