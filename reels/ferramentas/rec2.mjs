import { open, rec, sleep, BASE } from './lib.mjs';
import { buildSave, inject } from './save.mjs';
const O = process.env.OUT, only = process.argv[2];
const CICLO = 12 * 3600e3, lua = Math.floor(Date.now() / CICLO) * CICLO + 4 * 60e3;
const js = (page, f, ...a) => page.evaluate(f, ...a);
function saveBest() {
  const s = JSON.parse(buildSave());
  s.derrotados = { cuspidor: 629, errante: 900, corredor: 300 };
  s.derrotadosForma = { 'cuspidor:comum': 480, 'cuspidor:enluarado': 112, 'cuspidor:plenilunar': 37 };
  return JSON.stringify(s);
}
async function best() {
  const { browser, ctx, page, cdp } = await open();
  await inject(ctx, saveBest());
  await page.goto(BASE + '?hora=20&clima=limpo&inj');
  await page.click('text=CONTINUAR', { timeout: 60000 }); await sleep(3500);
  await page.click('text=Bestiário'); await sleep(1500);
  await page.screenshot({ path: O + '/b1.png' });
  console.log(await page.$$eval('.modal.on [data-act], .modal.on button', (b) => b.slice(0, 60).map((x) => (x.dataset.act || '') + '|' + (x.dataset.id || x.dataset.k || '') + '|' + x.innerText.trim().replace(/\s+/g, ' ').slice(0, 30)).join('\n')));
  await browser.close();
}
async function luaExp() {
  const { browser, ctx, page, cdp } = await open();
  await inject(ctx, buildSave());
  await page.goto(BASE + '?relogio=' + lua + '&clima=limpo&inj');
  await page.click('text=CONTINUAR', { timeout: 60000 }); await sleep(3000);
  await page.click('text=Pular').catch(() => {}); await sleep(1500);
  await js(page, () => document.querySelectorAll('.modal.on button').forEach((b) => /Fechar/.test(b.innerText) && b.click()));
  await sleep(800);
  await js(page, () => document.querySelector('button[aria-label^="Expedição"]').click()); await sleep(1200);
  await js(page, () => document.querySelector('[data-act=next]').click()); await sleep(700);
  await js(page, () => document.querySelector('.modal.on [data-act=go]').click()); await sleep(800);
  await js(page, () => document.querySelector('.modal.on [data-act=go]').click());
  await page.waitForFunction(() => !/Acordando os mortos|Carregando/i.test(document.body.innerText), null, { timeout: 120000 });
  await sleep(1000);
  await rec(cdp, 'lua', 30000);
  await browser.close();
}
for (const [k, f] of Object.entries({ best, luaExp })) if (!only || only === k) await f();
