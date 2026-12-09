import { chromium } from 'playwright';
import { buildSave } from './save.mjs';
const O = process.env.OUT, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = JSON.parse(buildSave());
s.derrotados = { cuspidor: 629, errante: 900, corredor: 300 };
s.derrotadosForma = { 'cuspidor:comum': 480, 'cuspidor:enluarado': 112, 'cuspidor:plenilunar': 37 };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 3 });
await ctx.addInitScript((sv) => { if (location.search.includes('inj')) localStorage.setItem('lds_save_v1', sv); }, JSON.stringify(s));
const p = await ctx.newPage();
await p.goto('http://localhost:5199/?hora=20&clima=limpo&inj');
await p.click('text=CONTINUAR', { timeout: 60000 }); await sleep(3500);
await p.click('text=Bestiário'); await sleep(2000);
const card = p.locator('[data-act=cycle][data-id=cuspidor]');
for (let i = 0; i < 3; i++) {
  const bb = await card.boundingBox();
  await p.screenshot({ path: `${O}/card${i}.png`, clip: { x: bb.x - 14, y: bb.y - 18, width: bb.width + 28, height: bb.height + 30 } });
  await card.click(); await sleep(3500);
}
await b.close(); console.log('ok');
