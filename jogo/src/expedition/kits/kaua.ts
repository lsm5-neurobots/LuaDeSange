// Ganchos do kit do Kauã (DESIGN-ELENCO.md 2.4).
import { clampY, spawnFx, type Fighter, type World } from '../world';
import { escolha, healF, kst, type KRun } from '../kit';
import { ciOf } from '../ci';
import { logMv } from '../moveset';
import type { CharHooks, KitHook } from './types';

/** Roda de Capoeira: aús atravessando a faixa durante o ativo (o acerto contínuo é o HitEv com tick). */
const rodaLaco: KitHook = {
  moves: true,
  tick(w: World, f: Fighter, r: KRun, dt: number) {
    const t0 = r.ms[0] / 1000;
    if (r.t < t0 || r.t > r.aEnd) return;
    const nx = f.x + f.face * 300 * dt, lo = w.cam + 20, hi = w.cam + w.W - 20;
    if (nx < lo || nx > hi) f.face = -f.face as 1 | -1; // bate na borda e volta (laço)
    f.x = Math.max(lo, Math.min(hi, nx));
    f.y = clampY(f.y);
    r.dustT = (r.dustT ?? 0) - dt;
    if (r.dustT <= 0) { r.dustT = 0.1; spawnFx(w, 'dust', f.x, f.y, f.face); }
  },
};

export const KAUA_HOOKS: Record<string, KitHook> = { rodaLaco };

/** Ginga (cada golpe no ar tira 10% da gravidade, até 40%; combo >= 20 dá +10% de velocidade) e variantes. */
export const KAUA_CHAR: CharHooks = {
  onAirHit(_w, f) { kst(f).ginga = Math.min(4, kst(f).ginga + 1); },
  gravityMul: (f) => 1 - 0.1 * Math.min(4, kst(f).ginga),
  speedMul: (w, f) => (f.slot === 0 && ciOf(w).combo >= 20 ? 1.1 : 1),
  charges: (f, def) => (def.slot === 'unique' && escolha(f, 0) === 'a' ? 2 : undefined), // nó 0A: 2 aús
  statusDur: (f, e, d) => (e === 'float' && escolha(f, 4) === 'a' ? 2.5 : d), // nó 4A: flutuam 2,5 s
  afterDodgeWin: (f) => (escolha(f, 2) === 'a' ? 0.25 : 0.15), // nó 2A: janela do rabo de arraia +100 ms
  airRefill: (f) => (escolha(f, 5) === 'a' ? 2 : 1), // nó 5A: mortal devolve 2 golpes aéreos
  moveTick: (w, f, r) => berimbauCura(w, f, r),
};

/** Dupla Roda e Reza (Kauã + Graça): o Berimbau Chamando também cura 5% do squad (uma vez, no começo do ativo). */
function berimbauCura(w: World, f: Fighter, r: KRun): void {
  if (r.def.id !== 'kSpBerimbau' || r.rezou || r.t * 1000 < r.ms[0]) return;
  r.rezou = true;
  if (!w.fs.some((o) => o !== f && !o.guest && o.m.charId === 'graca')) return;
  for (const o of w.fs) healF(w, o, 0.05);
  w.fx('burst', 'RODA E REZA!', f.x, f.y - 96);
  logMv(w, 'e:berimbauCura');
}
