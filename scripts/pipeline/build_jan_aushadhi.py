"""PMBI Jan Aushadhi product list -> data/build/jan_aushadhi.json"""
import json, os

HERE = os.path.dirname(__file__)
SRC = os.path.join(HERE, '..', '..', 'data', 'raw', 'jan_aushadhi', 'jan_aushadhi_products.json')
OUT = os.path.join(HERE, '..', '..', 'data', 'build', 'jan_aushadhi.json')

rows = json.load(open(SRC, encoding='utf-8-sig'))['responseBody']['newProductResponsesList']
out = [{'code': r['drugCode'], 'name': r['genericName'].strip(), 'group': r['groupName'],
        'unit': r['unitSize'], 'mrp': r['mrp']} for r in rows if r.get('status') == 1]
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'Jan Aushadhi products')
