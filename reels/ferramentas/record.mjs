import { open, rec, sleep, BASE } from './lib.mjs';
import { buildSave, inject } from './save.mjs';
const O = process.env.OUT, only = process.argv[2];
const Q = '?hora=20&clima=limpo';
const js = (page, f, ...a) => page.evaluate(f, ...a);

async function create() {
  const { browser, page, cdp } = await open();
  await page.goto(BASE + Q);
  await page.click('text=JOGAR AGORA', { timeout: 60000 });
  await page.waitForSelector('text=Aleatório'); await sleep(2500);
  await rec(cdp, 'create', 6500, async () => { for (let i = 0; i < 5; i++) { await sleep(1100); await page.click('text=Aleatório'); } });
  await browser.close();
}
async function moon() {
  const { browser, ctx, page, cdp } = await open();
  await inject(ctx, buildSave({ offlineH: 8, lua: true }));
  await page.goto(BASE + Q + '&inj');
  await page.waitForSelector('text=CONTINUAR', { timeout: 60000 }); await sleep(800);
  await rec(cdp, 'moon', 15000, async () => { await page.click('text=CONTINUAR'); });
  await browser.close();
}
async function shelterExp() {
  const { browser, ctx, page, cdp } = await open();
  await inject(ctx, buildSave());
  await page.goto(BASE + Q + '&inj');
  await page.waitForSelector('text=CONTINUAR', { timeout: 60000 }); await sleep(800);
  await rec(cdp, 'shelter', 11000, async () => { await page.click('text=CONTINUAR'); });
  await js(page, () => document.querySelector('button[aria-label^="Expedição"]').click());
  await sleep(1200);
  await rec(cdp, 'maps', 4000);
  await js(page, () => document.querySelector('[data-act=next]').click()); await sleep(700);
  await js(page, () => document.querySelectorAll('.modal.on [data-act=psel]')[2].click()); await sleep(500);
  await js(page, () => { const b = [...document.querySelectorAll('.modal.on button')].find((x) => /Caramelo/.test(x.innerText) && !x.dataset.act); b?.click(); });
  await sleep(500);
  await js(page, () => document.querySelector('.modal.on [data-act=go]').click()); await sleep(800);
  await js(page, () => document.querySelector('.modal.on [data-act=go]').click());
  // espera o mundo carregar (some o card de carregamento)
  await page.waitForFunction(() => !/Acordando os mortos|Carregando/i.test(document.body.innerText), null, { timeout: 120000 });
  await sleep(1500);
  await rec(cdp, 'exp', 50000);
  await page.screenshot({ path: O + '/exp_end.png' });
  await browser.close();
}
const all = { create, moon, shelterExp };
for (const [k, f] of Object.entries(all)) if (!only || only === k) await f();
