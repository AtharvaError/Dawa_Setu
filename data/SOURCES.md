# Data sources (downloaded 24 Dec 2026, 1:45–3:30 AM IST, from an Indian network)

Everything in `raw/` is an unchanged copy from an official Government of India site.

| Folder | What | Source |
|---|---|---|
| `raw/banned_fdc/cdsco_banned_drugs_consolidated.pdf` | CDSCO consolidated list of banned drugs | cdsco.gov.in → Banned Drugs (`/opencms/resources/UploadCDSCOWeb/2018/UploadAlertsFiles/banneddrugs_1.pdf`) |
| `raw/banned_fdc/*.pdf` (13 files) | Section 26A ban and restriction gazettes, 2011–2026 (incl. 2018 S.O. 4379–4712, 2019 revocation S.O. 697(E), 2023 14 FDCs, 2024 156 FDCs, 2026 16 FDCs, 2026 CPM + Phenylephrine below 4 years) | cdsco.gov.in → Notifications → Gazette Notifications |
| `raw/banned_fdc/draft/` | Draft S.O. 4996(E), Sep 2026: **not in force**, do not treat as a ban | same |
| `raw/banned_fdc/156_FDCs_Banned_Order_and_Notifications.pdf` | Copy of the 2024 156-FDC order | dfcojk.org (J&K Drugs & Food Control Organisation) |
| `raw/pib_16_fdc/pib_release_2275595.html` | PIB release listing the 16 FDCs banned in 2026 | pib.gov.in PRID 2275595 |
| `raw/cdsco_alerts/nsq/` (95 files) | Monthly failed-quality (NSQ) alerts, Jan 2019 – Nov 2026, 7,584 rows | cdscoonline.gov.in `/CDSCO/filteredNsqDrugTable?month=Mon-YYYY&source=All&tab=nsq` |
| `raw/cdsco_alerts/spurious/` (16 files) | Monthly fake (spurious) alerts on the separate tab, 58 rows. A further 76 NSQ rows mention "spurious". | `/CDSCO/filteredSpuriousDrugTable` |
| `raw/schedule_h2/` (3 files) | QR-code rule: G.S.R. 823(E) top 300 brands (17 Nov 2022), plus expansions G.S.R. 757(E) (Oct 2025) and G.S.R. 506(E) (Jun 2026) | cdsco.gov.in Gazette Notifications |
| `raw/nlem_2022/NLEM_2022.pdf` | National List of Essential Medicines 2022 | cdsco.gov.in (`num_id=OTAxMw==`) |
| `raw/nppa_ceiling/` (17 files) | NPPA ceiling-price calculation sheets for NLEM 2022 medicines, approved by the Authority, 26 Dec 2022 – 25 Nov 2025: every brand on the market under its composition. File names are `date_` + NPPA's own file name | nppa.gov.in → Archive, "Display of calculation of ceiling price …" (`/storage/uploads/tender/<file>`) |
| `raw/jan_aushadhi/` | Jan Aushadhi product + MRP list: 2,453 products (JSON from the site's own API, and the official PDF) | janaushadhi.gov.in (PMBI) |

**Maharashtra FDA complaints** (from fda.maharashtra.gov.in/contact-us, checked 24 Dec 2026):
- Toll-free: **1800-222-365**
- Online: https://complaints.mahafda.in/
- Grievance cell phone: 022-26590548 (from the Attached Offices page)
- Address: Survey No. 341, 2nd Floor, Bandra Kurla Complex, Bandra East, Mumbai 400051

## Built files (`build/`, made by `scripts/pipeline/build_*.py` from `raw/` only)

Run: `pip install pypdf`, then `python scripts/pipeline/build_banned.py` (and `build_alerts.py`, `build_jan_aushadhi.py`, `build_schedule_h2.py`, `build_nlem.py`, `build_brands.py`).

| File | Rows | From |
|---|---|---|
| `banned_fdc.json` | 706: 690 banned, 13 restricted, 1 stayed (Madras HC), 1 revoked with conditions, 1 rescinded | Consolidated list (98 entries from 1983–2017; the 2016 S.O. 705–1048(E) entries are left out because Delhi HC quashed them and the 2018 gazette replaced them) + 2018, 2019, 2023, 2024, 2025 and 2026 gazettes |
| `alerts.json` | 7,521 batch alerts (133 spurious, the rest failed quality) | `raw/cdsco_alerts/`, duplicates removed |
| `schedule_h2.json` | 299 products (273 brands) that must carry a QR code, plus the 2027 categories as "upcoming" | G.S.R. 823(E) and G.S.R. 506(E) |
| `nlem.json` | 427 entries (357 medicines) | NLEM 2022 |
| `jan_aushadhi.json` | 2,453 generic products with MRP | Jan Aushadhi API |
| `brands.json` | 4,129 brand rows (4,069 brand names, 274 compositions) | NPPA sheets in `raw/nppa_ceiling/` |
| `synonyms.json` | 23 spelling groups | Written by hand from spellings in the files above |

**Known gaps (say so in the app, never guess):**
- None missing from the gazettes: every notice in each gazette PDF is read (334 of S.O. 4379–4712(E), 80 of S.O. 180–259(E)). Two needed care: S.O. 241(E) (2019) runs across a page break, and S.O. 4707(E) (2018) is misprinted as "S.O. 4607(E)" in the gazette's English text (the Hindi text and the sequence give 4707).
- `brands.json`: rows where the PDF text runs the composition into the brand (e.g. "Benzoyl PeroxideACBENZ") have no readable ingredient and are skipped, so those brands say "not sure".
- Schedule H2 serial 300 is missing from the text layer (299 of 300 rows).
- `2011-02-10_GSR82E_drugs_prohibited.pdf` is a scan with no text; its five entries are already in the consolidated list.

**Checks:** `build_banned.py` asserts that every ingredient it writes appears in the text of its source PDF (0 misses). A person still has to check 30 random rows against the PDFs by eye.
