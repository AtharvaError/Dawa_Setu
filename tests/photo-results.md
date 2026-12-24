# Messy-photo check: results

Synthetic pack labels (scripts/eval-photos.browser.js) read by the live AI reader, scored by `node scripts/eval-photos.mjs`.

- Photos: 24
- False greens: 1 -> ACESAMPLE-P/cut
- Exact verdict: 19/24
- Said "blurry" or read nothing: 1
- Marked "list cut off" by the AI: 0
- Read with an ingredient missing: 3

| Pack | Photo | True | Shown | AI read | Missing |
|---|---|---|---|---|---|
| NIMOSAMPLE-P | clean | banned | banned | Nimesulide + Paracetamol |  |
| NIMOSAMPLE-P | blur | banned | banned | Nimesulide + Paracetamol |  |
| NIMOSAMPLE-P | glare | banned | banned | Nimesulide + Paracetamol |  |
| NIMOSAMPLE-P | tilt | banned | banned | Nimesulide + Paracetamol |  |
| NIMOSAMPLE-P | dark | banned | banned | Nimesulide + Paracetamol |  |
| NIMOSAMPLE-P | cut | banned | restricted | Nimesulide | paracetamol |
| COLDSAMPLE | clean | banned | banned | Cetirizine HCl + Paracetamol + Phenylephrine HCl |  |
| COLDSAMPLE | blur | banned | banned | Cetirizine HCl + Paracetamol + Phenylephrine HCl |  |
| COLDSAMPLE | glare | banned | banned | Cetirizine HCl + Paracetamol + Phenylephrine HCl |  |
| COLDSAMPLE | tilt | banned | banned | Cetirizine HCl + Paracetamol + Phenylephrine HCl |  |
| COLDSAMPLE | dark | banned | banned | Cetirizine HCl + Paracetamol + Phenylephrine HCl |  |
| COLDSAMPLE | cut | banned | close | Cetirizine HCl + Paracetamol | phenylephrine |
| ACESAMPLE-P | clean | banned | banned | Aceclofenac + Paracetamol |  |
| ACESAMPLE-P | blur | banned | banned | Aceclofenac + Paracetamol |  |
| ACESAMPLE-P | glare | banned | error |  | aceclofenac, paracetamol |
| ACESAMPLE-P | tilt | banned | banned | Aceclofenac + Paracetamol |  |
| ACESAMPLE-P | dark | banned | banned | Aceclofenac + Paracetamol |  |
| ACESAMPLE-P | cut | banned | clear | Aceclofenac | paracetamol |
| AMOXSAMPLE 500 | clean | clear | clear | Amoxicillin |  |
| AMOXSAMPLE 500 | blur | clear | clear | Amoxicillin |  |
| AMOXSAMPLE 500 | glare | clear | clear | Amoxicillin |  |
| AMOXSAMPLE 500 | tilt | clear | clear | Amoxicillin |  |
| AMOXSAMPLE 500 | dark | clear | clear | Amoxicillin |  |
| AMOXSAMPLE 500 | cut | clear | nothing read |  | amoxicillin |
