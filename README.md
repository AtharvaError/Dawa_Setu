# Dawa Setu

**Problem:** A first-time smartphone user in rural Maharashtra struggles to tell whether the cough syrup or painkiller their chemist sold is banned or fake, which risks their health and wastes their money.

**What it does:** Dawa Setu reads a medicine label (photo, typed name or spoken name, in Marathi, Hindi or English) and checks it against official Indian government lists:
- CDSCO banned fixed-dose combinations (FDCs)
- CDSCO not-of-standard-quality (NSQ) and spurious alerts
- Schedule H2 QR-code brands

It answers in Marathi and cites the exact gazette notice or alert behind each answer.

**Rule:** AI only *reads* the label. Plain code gives every verdict. The app never says "fake" from a photo alone, and never suggests a dose or a replacement medicine.

> Status: being built during Code Clash 2026, Round 2 (24 Dec 2026, 10:00 AM to 25 Dec 2026, 10:00 AM IST).

## Prepared before the build window (disclosure)

Before 10:00 AM IST on 24 Dec, we:
- downloaded official public datasets (CDSCO, PMBI Jan Aushadhi, NLEM 2022) into `data/raw/`. Their sources and download dates are listed in [`data/SOURCES.md`](data/SOURCES.md).
- wrote [`BUILD_PLAN.md`](BUILD_PLAN.md).

No application code was written before 10:00 AM. All code, including the conversion of the PDFs into JSON, was written during the window, as the commit history shows.

## What's real vs mocked
To be filled in as each part ships.
