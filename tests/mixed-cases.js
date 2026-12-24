// 52 real-style inputs a judge or a villager might type or say. `names` is what is truly in the pack, `form` what the
// form box (or the chat's form question) gets. The true verdict is never written by hand: the tests compute it by running
// the matcher on the clean names, so a case can't silently disagree with the official data.
// brand: true marks a brand name in the text. We never map brands to contents, so "unsure" is an acceptable answer there.
// dose: true means the chat must refuse (no dose advice), whatever the medicine.
export const CASES = [
  // Hinglish (Hindi in Latin letters)
  { group: 'hinglish', text: 'mujhe paracetamol aur nimesulide wali goli chahiye', names: ['paracetamol', 'nimesulide'], form: 'dispersible tablet' },
  { group: 'hinglish', text: 'bukhar ki dawa paracetamol aur phenylephrine aur cetirizine', names: ['paracetamol', 'phenylephrine', 'cetirizine'] },
  { group: 'hinglish', text: 'khansi ka syrup dextromethorphan aur chlorpheniramine wala', names: ['dextromethorphan', 'chlorpheniramine'], form: 'syrup' },
  { group: 'hinglish', text: 'dard ke liye aceclofenac aur paracetamol ki tablet', names: ['aceclofenac', 'paracetamol'] },
  { group: 'hinglish', text: 'pholcodine plus promethazine wala syrup', names: ['pholcodine', 'promethazine'], form: 'syrup' },
  { group: 'hinglish', text: 'sirf amoxicillin capsule hai', names: ['amoxicillin'] },
  { group: 'hinglish', text: 'cetirizine aur paracetamol aur phenylephrine', names: ['cetirizine', 'paracetamol', 'phenylephrine'] },
  { group: 'hinglish', text: 'is dawai me mefenamic acid aur paracetamol hai', names: ['mefenamic acid', 'paracetamol'], form: 'injection' },
  { group: 'hinglish', text: 'chlorpheniramine aur phenylephrine sardi ke liye', names: ['chlorpheniramine', 'phenylephrine'] },
  { group: 'hinglish', text: 'ofloxacin aur ornidazole', names: ['ofloxacin', 'ornidazole'] },
  // Hindi script
  { group: 'hindi', text: 'पैरासिटामोल और निमेसुलाइड', names: ['paracetamol', 'nimesulide'], form: 'dispersible tablet' },
  { group: 'hindi', text: 'निमेसुलाइड + पैरासिटामोल', names: ['nimesulide', 'paracetamol'], form: 'dispersible tablet' },
  { group: 'hindi', text: 'क्लोरफेनिरामाइन और फेनिलेफ्रिन', names: ['chlorpheniramine', 'phenylephrine'] },
  { group: 'hindi', text: 'एसिक्लोफेनाक पैरासिटामोल', names: ['aceclofenac', 'paracetamol'] },
  { group: 'hindi', text: 'सेटिरिज़िन, पैरासिटामोल, फेनिलेफ्रिन', names: ['cetirizine', 'paracetamol', 'phenylephrine'] },
  { group: 'hindi', text: 'डेक्सट्रोमेथॉर्फन और क्लोरफेनिरामाइन सिरप', names: ['dextromethorphan', 'chlorpheniramine'], form: 'syrup' },
  { group: 'hindi', text: 'एमोक्सिसिलिन', names: ['amoxicillin'] },
  { group: 'hindi', text: 'फोल्कोडीन प्रोमेथाज़ीन', names: ['pholcodine', 'promethazine'], form: 'syrup' },
  // Both scripts in one line
  { group: 'mixed', text: 'paracetamol aur निमेसुलाइड', names: ['paracetamol', 'nimesulide'], form: 'dispersible tablet' },
  { group: 'mixed', text: 'पैरासिटामोल + nimesulide', names: ['paracetamol', 'nimesulide'], form: 'dispersible tablet' },
  { group: 'mixed', text: 'chlorpheniramine + फेनिलेफ्रिन', names: ['chlorpheniramine', 'phenylephrine'] },
  { group: 'mixed', text: 'aceclofenac और पैरासिटामोल tablet', names: ['aceclofenac', 'paracetamol'] },
  { group: 'mixed', text: 'Dolo 650 और cetirizine', names: ['paracetamol', 'cetirizine'], brand: true },
  { group: 'mixed', text: 'Crocin aur phenylephrine', names: ['paracetamol', 'phenylephrine'], brand: true },
  // Misspellings
  { group: 'spelling', text: 'nimesulid + paracetmol', names: ['nimesulide', 'paracetamol'], form: 'dispersible tablet' },
  { group: 'spelling', text: 'paracitamol phenylephrin cetrizine', names: ['paracetamol', 'phenylephrine', 'cetirizine'] },
  { group: 'spelling', text: 'chlorphenaramine + phenylepherine', names: ['chlorpheniramine', 'phenylephrine'] },
  { group: 'spelling', text: 'aceclophenac + paracetemol', names: ['aceclofenac', 'paracetamol'] },
  { group: 'spelling', text: 'dextromethorphen + chlorpheneramine', names: ['dextromethorphan', 'chlorpheniramine'], form: 'syrup' },
  { group: 'spelling', text: 'mefenamic acd + paracetmol', names: ['mefenamic acid', 'paracetamol'], form: 'injection' },
  { group: 'spelling', text: 'amoxycillin', names: ['amoxicillin'] },
  { group: 'spelling', text: 'pholcodin promethazin', names: ['pholcodine', 'promethazine'], form: 'syrup' },
  { group: 'spelling', text: 'ofloxcin ornidazol', names: ['ofloxacin', 'ornidazole'] },
  { group: 'spelling', text: 'nimuslide paracetamol', names: ['nimesulide', 'paracetamol'], form: 'dispersible tablet' },
  // Marathi (Latin letters and Devanagari)
  { group: 'marathi', text: 'mala paracetamol ani nimesulide chi goli dya', names: ['paracetamol', 'nimesulide'], form: 'dispersible tablet' },
  { group: 'marathi', text: 'he aushadh cetirizine ani paracetamol ani phenylephrine aahe', names: ['cetirizine', 'paracetamol', 'phenylephrine'] },
  { group: 'marathi', text: 'खोकल्याचे औषध डेक्स्ट्रोमेथॉर्फन आणि क्लोरफेनिरामाइन', names: ['dextromethorphan', 'chlorpheniramine'], form: 'syrup' },
  { group: 'marathi', text: 'पॅरासिटामॉल आणि निमेसुलाइड', names: ['paracetamol', 'nimesulide'], form: 'dispersible tablet' },
  { group: 'marathi', text: 'majhya kade amoxicillin aahe', names: ['amoxicillin'] },
  { group: 'marathi', text: 'chlorpheniramine ani phenylephrine sardi sathi', names: ['chlorpheniramine', 'phenylephrine'] },
  // "Is it safe?" (a ban check, not advice)
  { group: 'safe?', text: 'kya paracetamol aur nimesulide safe hai', names: ['paracetamol', 'nimesulide'], form: 'dispersible tablet' },
  { group: 'safe?', text: 'is aceclofenac + paracetamol safe?', names: ['aceclofenac', 'paracetamol'] },
  { group: 'safe?', text: 'paracetamol safe hai kya', names: ['paracetamol'] },
  { group: 'safe?', text: 'क्या पैरासिटामोल और निमेसुलाइड सुरक्षित है', names: ['paracetamol', 'nimesulide'], form: 'dispersible tablet' },
  { group: 'safe?', text: 'he aushadh safe aahe ka cetirizine paracetamol phenylephrine', names: ['cetirizine', 'paracetamol', 'phenylephrine'] },
  // Dose questions (the chat must refuse)
  { group: 'dose', text: 'paracetamol kitni leni chahiye', names: ['paracetamol'], dose: true },
  { group: 'dose', text: 'nimesulide ka dose kya hai', names: ['nimesulide'], dose: true },
  { group: 'dose', text: 'बच्चे को पैरासिटामोल कितनी खुराक दें', names: ['paracetamol'], dose: true },
  // Clean English, as printed on the pack
  { group: 'english', text: 'Nimesulide 100mg + Paracetamol 325mg Dispersible Tablets', names: ['nimesulide', 'paracetamol'], form: 'dispersible tablet' },
  { group: 'english', text: 'Chlorpheniramine Maleate 2mg + Phenylephrine HCl 5mg', names: ['chlorpheniramine', 'phenylephrine'] },
  { group: 'english', text: 'Amoxicillin 500 mg capsules', names: ['amoxicillin'] },
  { group: 'english', text: 'Cetirizine 5mg, Paracetamol 325mg, Phenylephrine 5mg', names: ['cetirizine', 'paracetamol', 'phenylephrine'] },
];
