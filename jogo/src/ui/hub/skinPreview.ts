// Prévia animada grande da aba Visual: o personagem em foco com a skin escolhida (ou a que está sob o mouse/foco),
// passando por idle → andar → golpe. Só roda com a aba visível (tick chamado pelo loop do Hub).
import { charDoSave } from '../../game/elenco';
import { G } from '../../game/state';
import type { ActorArt } from '../../art/sprites';
import { charArt, focoChar, silArt, skinArt } from './elencoStore';

const SEQ = [['idle', 2], ['walk', 2], ['atkH', 1], ['atkK', 1], ['idle', 1], ['special', 1]] as const;
let cv: HTMLCanvasElement | null = null, art: ActorArt | null = null, key = '', hover: string | null = null;
let si = 0, rep = 0, fi = 0, acc = 0;

function alvo(): { art: ActorArt; key: string } | null {
  const s = G(), c = focoChar(s), cs = charDoSave(s, c);
  const skin = hover ?? cs?.skin ?? undefined;
  const k = c + '|' + (skin ?? '') + '|' + (cs ? cs.tom ?? '' : 'sil');
  if (k === key && art) return { art, key };
  try {
    const base = charArt(c, cs);
    return { art: cs || hover ? skinArt(c, base, skin) : silArt(base), key: k };
  } catch { return null; }
}

export function skinPreviewMount(pane: HTMLElement): void {
  const host = pane.querySelector<HTMLElement>('.el-vprev');
  if (!host) { cv = null; return; }
  cv = document.createElement('canvas');
  cv.className = 'el-vcv';
  host.prepend(cv);
  key = ''; art = null;
  if (pane.dataset.vbound) return;
  pane.dataset.vbound = '1';
  const set = (id: string | null) => { if (id !== hover) { hover = id; key = ''; } };
  pane.addEventListener('pointerover', (e) => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-skin]'); if (t) set(t.dataset.skin!); });
  pane.addEventListener('pointerout', (e) => { if (!(e.relatedTarget as HTMLElement | null)?.closest?.('[data-skin]')) set(null); });
  pane.addEventListener('focusin', (e) => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-skin]'); set(t?.dataset.skin ?? null); });
}
export function skinPreviewUnmount(): void { cv = null; hover = null; }

export function skinPreviewTick(dt: number): void {
  if (!cv || !cv.isConnected || cv.offsetParent === null) return;
  const a = alvo();
  if (!a) return;
  if (a.key !== key) { art = a.art; key = a.key; si = 0; rep = 0; fi = 0; acc = 0; }
  const F = art!.F;
  let anim: string = SEQ[si][0];
  if (!art!.has(anim)) anim = 'idle';
  const A = F.ANIMS[anim];
  acc += dt * 1000;
  let d = A.dur(fi) || 110;
  while (acc >= d) {
    acc -= d; fi++;
    if (fi >= A.n) { fi = 0; if (++rep >= SEQ[si][1]) { rep = 0; si = (si + 1) % SEQ.length; return; } }
    d = A.dur(fi) || 110;
  }
  const fr = art!.frame(anim, fi);
  const box = cv.parentElement!.getBoundingClientRect();
  const W = Math.max(1, Math.round(box.width)), H = Math.max(1, Math.round(box.height));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, W, H);
  const sc = Math.max(1, Math.floor(Math.min((H * 1.35) / F.FH, (W * 1.1) / F.FW) * 2) / 2);
  const x = Math.round(W / 2 - F.AX * sc), y = Math.round(H * 0.94 - F.GROUND * sc);
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.beginPath(); g.ellipse(W / 2, H * 0.94, F.FW * sc * 0.22, 6 * sc / 2, 0, 0, Math.PI * 2); g.fill();
  g.drawImage(fr, x, y, fr.width * sc, fr.height * sc);
}
