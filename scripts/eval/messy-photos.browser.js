// Messy-photo check. Paste into the browser console on the live site (same origin as /api/read-label), then
//   await evalPhotos()
// It draws 4 pack labels, spoils each 5 ways (blur, glare over an ingredient, tilt, dark + heavy JPEG, last line cut off),
// and sends every photo to the live AI reader. Copy window.__photoRows into tests/fixtures/photo-reads.json, then
//   node scripts/eval/messy-photos.mjs   runs the site's matcher on each read and counts false greens. Paced for the 10/min limit.
// The packs and the maker "Sample Remedies" are invented for the test; the ingredient combinations are real CDSCO bans.
const PACKS = [
  { brand: 'NIMOSAMPLE-P', lines: ['Nimesulide 100 mg', 'Paracetamol 325 mg'], form: 'Dispersible Tablets', names: ['nimesulide', 'paracetamol'], batch: 'NP24031' },
  { brand: 'COLDSAMPLE', lines: ['Cetirizine HCl 5 mg', 'Paracetamol 325 mg', 'Phenylephrine HCl 5 mg'], form: 'Tablets', names: ['cetirizine', 'paracetamol', 'phenylephrine'], batch: 'CS2409' },
  { brand: 'ACESAMPLE-P', lines: ['Aceclofenac 100 mg', 'Paracetamol 325 mg'], form: 'Tablets', names: ['aceclofenac', 'paracetamol'], batch: 'AP25112' },
  { brand: 'AMOXSAMPLE 500', lines: ['Amoxicillin 500 mg'], form: 'Capsules', names: ['amoxicillin'], batch: 'AM24077' },
];
const SPOIL = ['clean', 'blur', 'glare', 'tilt', 'dark', 'cut'];

function draw(p, spoil) {
  const c = Object.assign(document.createElement('canvas'), { width: 900, height: 600 }), g = c.getContext('2d');
  g.fillStyle = spoil === 'dark' ? '#5b5f55' : '#d9dde0'; g.fillRect(0, 0, 900, 600); // the table
  g.save();
  if (spoil === 'tilt') { g.translate(450, 300); g.rotate(-0.33); g.transform(1, 0.12, -0.18, 1, 0, 0); g.translate(-450, -300); }
  if (spoil === 'blur') g.filter = 'blur(3.2px)';
  g.fillStyle = spoil === 'dark' ? '#8d8a80' : '#fbfaf5'; g.fillRect(70, 60, 760, 480); // the strip's printed panel
  g.fillStyle = '#1b3a7a'; g.font = 'bold 54px Arial'; g.fillText(p.brand, 110, 140);
  g.fillStyle = '#222'; g.font = '30px Arial'; g.fillText('Each uncoated tablet contains:', 110, 200);
  g.font = 'bold 32px Arial'; p.lines.forEach((l, i) => g.fillText(l, 130, 250 + i * 46));
  const y = 260 + p.lines.length * 46;
  g.font = '28px Arial'; g.fillText(p.form, 110, y);
  g.font = '24px Arial'; g.fillText(`B.No. ${p.batch}   Mfg. 03/2025   Exp. 02/2027`, 110, y + 50);
  g.fillText('Mfd. by: Sample Remedies, Baddi (H.P.)', 110, y + 86);
  g.restore();
  if (spoil === 'glare') { // a flash reflection right over the first ingredient
    const r = g.createRadialGradient(260, 240, 10, 260, 240, 170);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,.93)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 900, 600);
  }
  if (spoil === 'cut') { // framed badly: the last ingredient line is out of the photo
    const h = 250 + (p.lines.length - 1) * 46 - 26, out = Object.assign(document.createElement('canvas'), { width: 900, height: h });
    out.getContext('2d').drawImage(draw(p, 'clean'), 0, 0); return out;
  }
  return c;
}

async function evalPhotos() {
  const rows = window.__photoRows = []; // filled as it goes
  for (const p of PACKS) for (const s of SPOIL) {
    const c = draw(p, s);
    const image = c.toDataURL('image/jpeg', s === 'dark' ? 0.25 : 0.8);
    let r;
    for (let tries = 0; tries < 6; tries++) {
      r = await fetch('/api/read-label', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image }) }).then(x => x.json()).catch(() => ({}));
      if (r.error !== 'rate_limited') break;
      await new Promise(z => setTimeout(z, 15000));
    }
    rows.push({ pack: p.brand, spoil: s, truthNames: p.names, form: p.form, label: r.label ?? null, error: r.error ?? null });
    console.log(p.brand, s, r.label ? (r.label.legible ? r.label.ingredients.map(i => i.name).join(' + ') : 'not legible') : r.error);
    await new Promise(z => setTimeout(z, 6500));
  }
  return rows;
}
