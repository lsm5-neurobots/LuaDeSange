import { chromium } from 'playwright';
import fs from 'node:fs';
export const OUT = process.env.OUT;
export const BASE = 'http://localhost:5199/';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open(q = '') {
  const browser = await chromium.launch({ headless: false, args: ['--window-size=1940,1180', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  const cdp = await ctx.newCDPSession(page);
  return { browser, ctx, page, cdp };
}
/** grava frames jpeg + timestamps em OUT/<name>/ */
export async function rec(cdp, name, ms, during) {
  const dir = `${OUT}/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const stamps = []; let n = 0;
  const h = async (f) => {
    const i = n++; fs.writeFileSync(`${dir}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64'));
    stamps.push(f.metadata.timestamp);
    try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch {}
  };
  cdp.on('Page.screencastFrame', h);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  const t0 = Date.now();
  const p = during ? during() : null;
  await sleep(ms);
  await p;
  await cdp.send('Page.stopScreencast');
  cdp.off('Page.screencastFrame', h);
  fs.writeFileSync(`${dir}/stamps.json`, JSON.stringify(stamps));
  const dur = stamps.at(-1) - stamps[0];
  console.log(name, n, 'frames', (n / dur).toFixed(1), 'fps', dur.toFixed(1), 's');
}
