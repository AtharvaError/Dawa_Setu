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
| `raw/jan_aushadhi/` | Jan Aushadhi product + MRP list: 2,453 products (JSON from the site's own API, and the official PDF) | janaushadhi.gov.in (PMBI) |

**Maharashtra FDA complaints** (from fda.maharashtra.gov.in/contact-us, checked 24 Dec 2026):
- Toll-free: **1800-222-365**
- Online: https://complaints.mahafda.in/
- Grievance cell phone: 022-26590548 (from the Attached Offices page)
- Address: Survey No. 341, 2nd Floor, Bandra Kurla Complex, Bandra East, Mumbai 400051
