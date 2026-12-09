// extrai quadros isolados (PNG transparente) de ART_EXP: OUT/<F>/<form>/<anim>/<i>.png
import { chromium } from 'playwright';
import fs from 'node:fs';
const OUT = process.env.OUT;
const jobs = JSON.parse(process.argv[2]); // [{f, forms:[...], anims:[...]|null, k}]
const b = await chromium.launch(); const p = await b.newPage();
await p.goto('http://localhost:5199/tools/sheet.html?f=CUSP');
await p.waitForFunction(() => window.ART_EXP);
for (const j of jobs) {
  const res = await p.evaluate(({ f, forms, anims, k }) => {
    const B = window.ART_EXP; B.PIX.setK(k); const F = B[f]; const out = {};
    const meta = {};
    for (const a of (anims || Object.keys(F.ANIMS))) meta[a] = { n: F.ANIMS[a].n, fps: F.ANIMS[a].fps, dur: F.ANIMS[a].dur, ms: F.ANIMS[a].ms };
    for (const form of forms) for (const a of Object.keys(meta)) for (let i = 0; i < meta[a].n; i++) {
      try { const c = F.frame(form, a, i, 5); out[`${form}/${a}/${i}`] = c.toDataURL('image/png'); } catch (e) {}
    }
    return { out, meta, keys: Object.keys(F.ANIMS[Object.keys(F.ANIMS)[0]]) };
  }, j);
  for (const [key, url] of Object.entries(res.out)) {
    const fp = `${OUT}/${j.f}/${key}.png`; fs.mkdirSync(fp.replace(/\/[^/]+$/, ''), { recursive: true });
    fs.writeFileSync(fp, Buffer.from(url.split(',')[1], 'base64'));
  }
  fs.writeFileSync(`${OUT}/${j.f}/meta.json`, JSON.stringify(res.meta, null, 1));
  console.log(j.f, Object.keys(res.out).length, 'quadros; campos anim:', res.keys.join(','));
}
await b.close();
