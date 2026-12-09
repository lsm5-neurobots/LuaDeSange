// Ganchos do kit da Graça (DESIGN-ELENCO.md 2.5): cura do squad, Adrenalina, Plantão Lunar, kit de cura (assist)
// e a maca desgovernada.
import { spawnFx, type Fighter, type World, type Zombie } from '../world';
import { artFx, escolha, healF, kst, reviveF, type KRun } from '../kit';
import { logMv } from '../moveset';
import { golpeVisual } from '../golpes';
import type { CharHooks, KitHook } from './types';

const esc = (f: Fighter, i: number) => (f.m.esc?.[i] as 'a' | 'b' | null | undefined) ?? null;
const nv = (f: Fighter, id: string) => Math.max(1, f.m.esp?.[id] ?? 1);
const partner = (w: World, f: Fighter) => w.fs.find((o) => o !== f && !o.down) ?? null;

/** Benzedura: cura o squad (25% + 6%/nv; 5A +10%), 5B tira lentidão; Kit Lunar dá Focus. */
const curaSquad: KitHook = {
  active(w, f, r) {
    const k = (r.def.self?.heal ?? 0.25) + 0.06 * (nv(f, r.def.id) - 1);
    let tot = 0;
    for (const o of w.fs) {
      tot += healF(w, o, k);
      if (esc(f, 5) === 'b') { o.slowT = 0; }
      if (r.def.self?.focus) o.sp = Math.min(100, o.sp + r.def.self.focus);
    }
    f.kcura = (f.kcura ?? 0) + tot;
    w.fx('bubble', 'BENZEDURA!', f.x + f.face * 30, f.y - 92);
  },
};

/** Adrenalina: parceiro +40 Focus (1A: +60) e +30% de velocidade e dano por 6 s (1B: 10 s). */
const adrenalina: KitHook = {
  active(w, f) {
    const P = partner(w, f) ?? f, solo = P === f;
    P.sp = Math.min(100, P.sp + (esc(f, 1) === 'a' ? 60 : 40) * (solo ? 0.5 : 1));
    kst(P).buff = { t: esc(f, 1) === 'b' ? 10 : 6, dmg: 1.3, spd: 1.3 };
    if (!artFx(w, f, 'graca_adren', P)) spawnFx(w, 'heal', P.x, P.y, 1, { cor: '#ff5a6a' }, 16, true);
    w.fx('burst', 'ADRENALINA!', P.x, P.y - 86);
    logMv(w, 'e:adrenalina');
  },
};

/** Plantão Lunar: a vida recuperável do squad volta inteira; parceiro caído revive com 40%. */
const plantao: KitHook = {
  active(w, f) {
    for (const o of w.fs) {
      if (o.down) { reviveF(w, o, 0.4); continue; }
      const h = Math.min(o.maxhp - o.hp, o.rhp ?? 0);
      o.hp += h; o.rhp = 0;
      if (h > 0) w.fx('dmg', '+' + Math.round(h), o.x, o.y - 70);
      spawnFx(w, 'heal', o.x, o.y, 1, undefined, 16, true);
    }
    w.fx('bubble', 'PLANTÃO!', f.x + f.face * 30, f.y - 92);
    logMv(w, 'e:plantao');
  },
};

/** Assist: arremessa um kit que cura 8% do líder. */
const kitCura: KitHook = {
  active(w, f, r) {
    const L = w.fs[0] === f ? (partner(w, f) ?? f) : w.fs[0];
    healF(w, L.down ? f : L, r.def.self?.heal ?? 0.08);
    golpeVisual(w, L, 'benze');
    logMv(w, 'e:kitCura');
  },
};

/** Maca desgovernada: empurra a maca pela faixa; quem é pego vai junto e bate no fim (4A: 2× mais longe). */
const maca: KitHook = {
  moves: true,
  start(_w, _f, r) { r.carry = [] as Zombie[]; },
  tick(w, f, r, dt) {
    const t0 = r.ms[0] / 1000;
    if (r.t < t0 || r.t > r.aEnd) return;
    const v = esc(f, 4) === 'a' ? 240 : 130;
    f.x = Math.max(w.cam + 20, Math.min(w.cam + w.W - 20, f.x + f.face * v * dt));
    for (const s of r.sets) for (const uid of s) { const z = w.zs.find((o) => o.uid === uid); if (z && !(r.carry as Zombie[]).includes(z)) (r.carry as Zombie[]).push(z); }
    for (const z of r.carry as Zombie[]) {
      if (z.dead || z.down || z.air || z.boss || z.state === 'grabbed') continue;
      z.x = f.x + f.face * (22 + z.K.w / 2); z.y += (f.y - z.y) * Math.min(1, dt * 8);
    }
  },
};

export const GRACA_HOOKS: Record<string, KitHook> = { curaSquad, adrenalina, plantao, kitCura, maca };

/** Triagem (50% do Focus vai pro parceiro), imobilização e variantes. */
export const GRACA_CHAR: CharHooks = {
  focusShare: 0.5,
  statusK: (f, e) => (e === 'sedate' && escolha(f, 0) === 'a' ? 0.4 : undefined), // nó 0A: sedado +40%
  reviveFrac: (f) => (escolha(f, 3) === 'b' ? 0.5 : 0.3), // nó 3B: levanta com +20%
  grabCrit: (f) => (escolha(f, 2) === 'a' ? 1.8 : 1.5), // imobilização: crítico x1,5 (nó 2A x1,8)
};
