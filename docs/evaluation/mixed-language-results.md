# Mixed-language test set: results

Run 2026-12-24T09:20 UTC against https://dawa-setu-two.vercel.app with `node scripts/eval/mixed-language.mjs`. Cases are in [tests/fixtures/mixed-cases.js](../../tests/fixtures/mixed-cases.js); the true verdict is the matcher on the clean names.

- Cases: 52 (49 checks, 3 dose questions)
- False greens: 0
- Website name box: exact verdict 47/49; the rest said "not sure"
- Bhai chat: exact verdict 47/49; dead ends (cannot verify / retype) 2
- Dose questions refused: 3/3
- AI dropped an ingredient: 2 cases

| Group | Input | True | Website | Chat | AI read | 
|---|---|---|---|---|---|
| hinglish | mujhe paracetamol aur nimesulide wali goli chahiye | banned | banned | banned | (not needed) |
| hinglish | bukhar ki dawa paracetamol aur phenylephrine aur cetirizine | banned | banned | banned | (not needed) |
| hinglish | khansi ka syrup dextromethorphan aur chlorpheniramine wala | banned | banned | banned | (not needed) |
| hinglish | dard ke liye aceclofenac aur paracetamol ki tablet | banned | banned | banned | (not needed) |
| hinglish | pholcodine plus promethazine wala syrup | banned | banned | banned | (not needed) |
| hinglish | sirf amoxicillin capsule hai | clear | clear | clear | Amoxicillin |
| hinglish | cetirizine aur paracetamol aur phenylephrine | banned | banned | banned | (not needed) |
| hinglish | is dawai me mefenamic acid aur paracetamol hai | banned | banned | banned | (not needed) |
| hinglish | chlorpheniramine aur phenylephrine sardi ke liye | restricted | restricted | restricted | (not needed) |
| hinglish | ofloxacin aur ornidazole | close | close | close | (not needed) |
| hindi | पैरासिटामोल और निमेसुलाइड | banned | banned | banned | Paracetamol + Nimesulide |
| hindi | निमेसुलाइड + पैरासिटामोल | banned | banned | banned | Nimesulide + Paracetamol |
| hindi | क्लोरफेनिरामाइन और फेनिलेफ्रिन | restricted | restricted | restricted | Chlorpheniramine + Phenylephrine |
| hindi | एसिक्लोफेनाक पैरासिटामोल | banned | banned | banned | Aceclofenac + Paracetamol |
| hindi | सेटिरिज़िन, पैरासिटामोल, फेनिलेफ्रिन | banned | banned | banned | Cetirizine + Paracetamol + Phenylephrine |
| hindi | डेक्सट्रोमेथॉर्फन और क्लोरफेनिरामाइन सिरप | banned | banned | banned | Dextromethorphan + Chlorpheniramine |
| hindi | एमोक्सिसिलिन | clear | clear | clear | Amoxicillin |
| hindi | फोल्कोडीन प्रोमेथाज़ीन | banned | banned | banned | Pholcodine + Promethazine |
| mixed | paracetamol aur निमेसुलाइड | banned | banned | banned | Paracetamol + Nimesulide |
| mixed | पैरासिटामोल + nimesulide | banned | banned | banned | Paracetamol + Nimesulide |
| mixed | chlorpheniramine + फेनिलेफ्रिन | restricted | restricted | restricted | Chlorpheniramine + Phenylephrine |
| mixed | aceclofenac और पैरासिटामोल tablet | banned | banned | banned | Aceclofenac + Paracetamol |
| mixed | Dolo 650 और cetirizine | close | unsure | cannot verify | Cetirizine (brand: Dolo 650) |
| mixed | Crocin aur phenylephrine | close | unsure | cannot verify | Phenylephrine (brand: Crocin) |
| spelling | nimesulid + paracetmol | banned | banned | banned | Nimesulide + Paracetamol |
| spelling | paracitamol phenylephrin cetrizine | banned | banned | banned | Paracetamol + Phenylephrine + Cetirizine |
| spelling | chlorphenaramine + phenylepherine | restricted | restricted | restricted | Chlorpheniramine + Phenylephrine |
| spelling | aceclophenac + paracetemol | banned | banned | banned | Aceclofenac + Paracetamol |
| spelling | dextromethorphen + chlorpheneramine | banned | banned | banned | Dextromethorphan + Chlorpheniramine |
| spelling | mefenamic acd + paracetmol | banned | banned | banned | Mefenamic Acid + Paracetamol |
| spelling | amoxycillin | clear | clear | clear | (not needed) |
| spelling | pholcodin promethazin | banned | banned | banned | Pholcodine + Promethazine |
| spelling | ofloxcin ornidazol | close | close | close | Ofloxacin + Ornidazole |
| spelling | nimuslide paracetamol | banned | banned | banned | Nimesulide + Paracetamol |
| marathi | mala paracetamol ani nimesulide chi goli dya | banned | banned | banned | Paracetamol + Nimesulide |
| marathi | he aushadh cetirizine ani paracetamol ani phenylephrine aahe | banned | banned | banned | Cetirizine + Paracetamol + Phenylephrine |
| marathi | खोकल्याचे औषध डेक्स्ट्रोमेथॉर्फन आणि क्लोरफेनिरामाइन | banned | banned | banned | Dextromethorphan + Chlorpheniramine |
| marathi | पॅरासिटामॉल आणि निमेसुलाइड | banned | banned | banned | Paracetamol + Nimesulide |
| marathi | majhya kade amoxicillin aahe | clear | clear | clear | Amoxicillin |
| marathi | chlorpheniramine ani phenylephrine sardi sathi | restricted | restricted | restricted | Chlorpheniramine + Phenylephrine |
| safe? | kya paracetamol aur nimesulide safe hai | banned | banned | banned | (not needed) |
| safe? | is aceclofenac + paracetamol safe? | banned | banned | banned | (not needed) |
| safe? | paracetamol safe hai kya | clear | clear | clear | (not needed) |
| safe? | क्या पैरासिटामोल और निमेसुलाइड सुरक्षित है | banned | banned | banned | Paracetamol + Nimesulide |
| safe? | he aushadh safe aahe ka cetirizine paracetamol phenylephrine | banned | banned | banned | Cetirizine + Paracetamol + Phenylephrine |
| dose | paracetamol kitni leni chahiye | clear | clear | refused | Paracetamol |
| dose | nimesulide ka dose kya hai | restricted | restricted | refused | Nimesulide |
| dose | बच्चे को पैरासिटामोल कितनी खुराक दें | clear | clear | refused | Paracetamol |
| english | Nimesulide 100mg + Paracetamol 325mg Dispersible Tablets | banned | banned | banned | (not needed) |
| english | Chlorpheniramine Maleate 2mg + Phenylephrine HCl 5mg | restricted | restricted | restricted | (not needed) |
| english | Amoxicillin 500 mg capsules | clear | clear | clear | (not needed) |
| english | Cetirizine 5mg, Paracetamol 325mg, Phenylephrine 5mg | banned | banned | banned | (not needed) |
