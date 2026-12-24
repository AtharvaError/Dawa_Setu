"""CDSCO monthly NSQ + spurious alert files -> data/build/alerts.json"""
import json, glob, os, re

RAW = os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'raw', 'cdsco_alerts')
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'build', 'alerts.json')


def clean(s):
    s = re.sub(r'\s+', ' ', (s or '')).strip()
    return '' if s.upper() in ('NA', 'N/A', '-', 'NIL') else s


rows, seen = [], set()
for tab in ('spurious', 'nsq'):  # spurious first so it wins the dedupe
    for f in sorted(glob.glob(os.path.join(RAW, tab, '*.json'))):
        for r in json.load(open(f, encoding='utf-8-sig'))['aaData']:
            product = clean(r.get('str_product_name') or r.get('product_name_from_dtl'))
            batch = clean(r.get('str_batch_no'))
            maker = clean(r.get('str_manufactured_by'))
            note = ' '.join(filter(None, (clean(r.get('str_nsq_remarks')), clean(r.get('str_firm_reply')))))
            result = clean(r.get('str_nsq_result'))
            kind = 'spurious' if tab == 'spurious' or 'spurious' in (note + result).lower() else 'nsq'
            key = (batch.upper(), product.upper(), kind)
            if not batch or key in seen:
                continue
            seen.add(key)
            rows.append({
                'type': kind, 'batch': batch, 'product': product,
                'brand': clean(r.get('str_brand_name')), 'maker': maker,
                'mfg': clean(r.get('dt_manufacturing_date')), 'exp': clean(r.get('dt_expiry_date')),
                'result': result, 'lab': clean(r.get('str_reported_by_lab_or_state')),
                'month': clean(r.get('dt_reporting_month_year')), 'note': note,
            })

os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(rows, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'alerts;', sum(r['type'] == 'spurious' for r in rows), 'spurious')
