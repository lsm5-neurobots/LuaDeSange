// Ganchos e passiva do Tonho Machado, lenhador (DESIGN-ELENCO.md 2.11): "MADEIRA!" (tronco caindo), Fúria do Mato,
// giro que anda (Unique segurado), machado bumerangue (2 machados / volta 2×), motosserra que anda e Sangue quente.
// Dupla Roça (Tonho + Seu Chico): com o Espantalho em campo, o giro puxa 2× (o espantalho entrega a horda no giro).
import type { HitEv } from '../../data/elenco/types';
import { aliveZ, clampY, spawnFx, stepAnim, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, nearTarget, type KRun } from '../kit';
import { SPD, fAnim } from '../fighter';
import { ciOf } from '../ci';
import { addZone, freshProj, liveZones, spawnProj, type KZone } from '../proj';
import { padOf } from '../manual';
import { logMv } from '../moveset';
import { animFxDx, animTimeTo, anchorPt, artProp, endProp, followAnchor, fxAdd, ownFx } from '../artfx';
import type { CharHooks, KitHook } from './types';

const hasFx = (w: World, k: string): boolean => !!(w.A as any).FX?.N?.[k];
/** FX da arte do Tonho (tonho_*) ou um genérico se a arte ainda não tem. */
function fx(w: World, k: string, fb: string, x: number, y: number, face: 1 | -1, opts?: any): void {
  if (hasFx(w, k)) spawnFx(w, k, x, y, face, undefined, 20, fxAdd(w, k));
  else spawnFx(w, fb, x, y, face, opts, 22, true);
}
const partnerIs = (w: World, f: Fighter, id: string): boolean => w.fs.some((o) => o !== f && !o.guest && o.m.charId === id);
function endEarly(r: KRun): void { r.aEnd = Math.min(r.aEnd, r.t); r.sus = false; r.defer = false; }
const leadPad = (w: World, f: Fighter) => (w.cfg.manual && f.slot === 0 ? padOf(w) : null);
const clampX = (w: World, x: number) => Math.max(w.cam + 20, Math.min(w.cam + w.W - 20, x));
const MANUAL_X = 88, MANUAL_Y = 50; // mesmos números do andar manual (fighter.ts)

/** Anda durante o golpe (giro, motosserra): líder pelo direcional, IA atrás do zumbi mais perto. */
function walkWith(w: World, f: Fighter, k: number, dt: number): void {
  const pad = leadPad(w, f);
  let ax = 0, ay = 0;
  if (pad) { const a = pad.axes(); ax = a.x; ay = a.y; }
  else {
    const z = nearTarget(w, f, 160, true);
    if (z) { ax = Math.abs(z.x - f.x) > 10 ? Math.sign(z.x - f.x) : 0; ay = Math.abs(z.y - f.y) > 4 ? Math.sign(z.y - f.y) : 0; }
  }
  const s = SPD(f) * k;
  if (ax) { f.x = clampX(w, f.x + ax * MANUAL_X * s * dt); if (Math.sign(ax) !== f.face && k < 0.55) f.face = Math.sign(ax) as 1 | -1; }
  if (ay) f.y = clampY(f.y + ay * MANUAL_Y * s * dt);
}

/** Puxa zumbis em volta pro centro (giro com espantalho / motosserra 5B). */
function pullIn(w: World, f: Fighter, r: number, v: number, dt: number, ahead = false): number {
  let n = 0;
  for (const z of aliveZ(w)) {
    if (z.boss || z.air || z.down || z.state === 'grabbed' || z.state === 'boom') continue;
    const dx = z.x - f.x, dy = (z.y - f.y) * 2;
    if (ahead && dx * f.face < -4) continue;
    const d = Math.hypot(dx, dy);
    if (d > r + z.K.w / 2 || d < 14 + z.K.w / 2) continue;
    z.x -= Math.sign(dx) * Math.min(Math.abs(dx), v * dt);
    z.y = clampY(z.y - Math.sign(z.y - f.y) * Math.min(Math.abs(z.y - f.y), v * 0.5 * dt));
    n++;
  }
  return n;
}

// ---------------- "MADEIRA!" ----------------
const TRONCO_CAI = 0.35, TRONCO_CHAO = 4;
/** Comprimento (px lógicos) da árvore deitada na arte tonho_arvore (art-src/shared/fx.js: tronco 140 + copa até ~192). */
const ARVORE_LEN = 192;

function troncoDraw(c: CanvasRenderingContext2D, w: World, cam: number, T: KZone): void {
  const k = Math.min(1, T.t / ((T.cai as number) || TRONCO_CAI)), ang = (1 - k * k) * (Math.PI / 2); // de pé → deitado (acelera caindo)
  const len = T.len as number, x0 = Math.round(T.x - cam), y0 = Math.round(T.y);
  if (x0 + len < -30 && x0 - len > w.W + 30) return;
  const left = T.life - T.t;
  if (k >= 1 && left < 0.6 && Math.floor(left * 10) % 2) return;
  if (T.art && (!T.landed || !T.obst)) return; // a arte (tonho_arvore) desenha a queda; o procedural só fica como obstáculo
  c.save();
  c.translate(x0, y0);
  c.scale(T.face, 1);
  c.rotate(-ang);
  c.fillStyle = '#170b1c'; c.fillRect(-2, -7, len + 4, 9);
  c.fillStyle = '#7a4a2a'; c.fillRect(0, -6, len, 7);
  c.fillStyle = '#c89060'; c.fillRect(0, -6, len, 2);
  for (let i = 18; i < len - 10; i += 26) { c.fillStyle = '#5a3418'; c.fillRect(i, -5, 2, 5); } // nós da casca
  c.fillStyle = '#3e7a2e'; c.fillRect(len - 18, -14, 26, 20); c.fillStyle = '#5aa040'; c.fillRect(len - 14, -12, 18, 8); // copa
  c.restore();
}

function troncoTick(w: World, T: KZone): void {
  if (!T.landed && T.t >= ((T.cai as number) ?? TRONCO_CAI)) {
    T.landed = true;
    w.shake = Math.max(w.shake, 0.22);
    for (let i = 0; i < 5; i++) spawnFx(w, 'dust', T.x + T.face * (20 + i * (T.len / 5)), T.y, T.face);
    if (!T.art) spawnFx(w, 'impactBig', T.x + T.face * T.len * 0.6, T.y - 10, T.face, { cor: '#c89060' }, 22, true);
    if (!T.obst) T.life = Math.min(T.life, T.t + 0.5);
  }
  if (!T.landed || !T.obst) return;
  // 5B: o tronco fica no chão; quem tenta passar por cima tropeça (lento)
  const x1 = T.x, x2 = T.x + T.face * T.len, lo = Math.min(x1, x2), hi = Math.max(x1, x2);
  for (const z of aliveZ(w)) {
    if (z.boss || z.air || z.down || z.x < lo || z.x > hi) continue;
    if (Math.abs(z.y - T.y) > 6) continue;
    const s = (T.side as Map<number, number>).get(z.uid) ?? (Math.sign(z.y - T.y) || 1);
    (T.side as Map<number, number>).set(z.uid, s);
    z.y = clampY(T.y + s * 6); // barra na profundidade
  }
}

/** "MADEIRA!": um tronco cai pela faixa (o acerto é o HitEv; o gancho desenha a árvore caindo e o 5A/5B). */
const tronco: KitHook = {
  start(w, f, r) {
    w.fx('bubble golpe', 'MADEIRA!', f.x + f.face * 30, f.y - 100);
    // arte: a árvore (0 de pé → 6 deitada) nasce com o golpe e cai no ritmo da anim, chegando no chão no quadro do acerto
    if (!hasFx(w, 'tonho_arvore')) return;
    ownFx(r, 'tonho_arvore');
    const A = fAnim(w, f) as any, hq = Number(Object.keys(A?.hits ?? {})[0] ?? 5) || 5;
    const fps = Math.max(8, Math.min(30, 6 / Math.max(0.12, animTimeTo(w, f, hq))));
    const n = escolha(f, 2) === 'a' ? 2 : 1, obst = escolha(f, 2) === 'b', dx = animFxDx(A, 'tonho_arvore', 16);
    // a árvore deitada da arte mede ~192 px da base à copa (canvas de 280 com folga pro pó); estica em x pra copa
    // chegar no fim do alcance do acerto (reach dos dados, 240) em vez de bater em zumbi além da arte
    const reach = r.hits?.[0]?.reach ?? 240, sx = Math.max(1, Math.min(1.4, (reach - dx) / ARVORE_LEN));
    r.trees = [];
    for (let i = 0; i < n; i++) {
      const dy = n === 2 ? (i ? 12 : -12) : 0;
      r.trees.push(artProp(w, 'tonho_arvore', f.x + f.face * dx, clampY(f.y + dy), f.face, {
        hold: obst ? 6 : 7, fps, zy: 0.5, sx, life: 7 / fps + (obst ? TRONCO_CHAO : 0.5), blink: 0.6,
      }));
    }
  },
  active(w, f, r) {
    const n = escolha(f, 2) === 'a' ? 2 : 1, len = (r.hits[0]?.reach ?? 240) * 0.9;
    const trees = (r.trees ?? []) as ({ on: boolean; x: number; y: number } | null)[];
    for (let i = 0; i < n; i++) {
      const dy = n === 2 ? (i ? 12 : -12) : 0, P = trees[i], art = !!P?.on;
      const x = art ? P!.x : f.x + f.face * 16, y = art ? P!.y : clampY(f.y + dy);
      // com a arte a árvore já caiu no ritmo da anim: a zona só cuida do chão (pó, 5B obstáculo)
      const cai = art ? 0.02 : TRONCO_CAI;
      addZone(w, {
        kind: 'tonho_tronco', by: f, x, y, face: f.face, len, cai,
        life: escolha(f, 2) === 'b' ? cai + TRONCO_CHAO : cai + 0.5, obst: escolha(f, 2) === 'b', side: new Map<number, number>(), art,
        tick: (ww: World, T: KZone) => troncoTick(ww, T), draw: troncoDraw,
      });
    }
    logMv(w, 'e:madeira');
  },
  end(_w, f, r) {
    let n = 0;
    for (const s of r.sets) n += s.size;
    f.madeiraMax = Math.max(f.madeiraMax ?? 0, n);
  },
};

// ---------------- Fúria do Mato ----------------
const FURIA_T = 6;
/** Fúria do Mato: 6 s com +25% de velocidade de ataque e 3% de roubo de vida (o efeito segue no tick da passiva). */
const furia: KitHook = {
  start(_w, _f, r) { ownFx(r, 'tonho_furia'); },
  active(w, f, r) {
    f.kFuria = FURIA_T;
    // arte: aura em laço nos pés pelos 6 s da Fúria
    endProp(f._furiaFx);
    f._furiaFx = artProp(w, 'tonho_furia', f.x, f.y, f.face, { loop: [0, 3], fps: 12, zy: 0.4, follow: followAnchor(f, 'ground', () => (f.kFuria ?? 0) > 0) });
    if (!f._furiaFx) spawnFx(w, 'impactBig', f.x, f.y - 40, f.face, { cor: '#ff3b3b' }, 22, true);
    w.fx('burst', 'FÚRIA!', f.x, f.y - 92);
    logMv(w, 'e:furia');
    endEarly(r);
  },
};

export const TONHO_HOOKS: Record<string, KitHook> = { tronco, furia };

// ---------------- golpes sem gancho ----------------
function holdSetup(r: KRun): void {
  if (r.holdSet) return;
  r.holdSet = true;
  const mx = r.def.hold?.maxT;
  if (mx) { r.aEnd = r.ms[0] / 1000 + mx; r.safety = r.aEnd + r.ms[2] / 1000 + 1.6; }
}

/** Machadada giratória: tornado que anda a 0,6× enquanto J+L segurado (até hold.maxT; 0A 3 s). */
function giro(w: World, f: Fighter, r: KRun, dt: number): void {
  holdSetup(r);
  const pad = leadPad(w, f);
  if (pad && r.t > 0.25 && r.t < r.aEnd && !pad.held('j') && !pad.held('l')) endEarly(r);
  if (r.t < r.ms[0] / 1000 || r.t >= r.aEnd) return;
  walkWith(w, f, 0.6, dt);
  if (!r.giroTry) { // arte: tornado em laço nos pés enquanto gira
    r.giroTry = true;
    r.giroFx = artProp(w, 'tonho_giro', f.x, f.y, f.face, { loop: [0, 3], zy: 0.4, follow: followAnchor(f, 'ground', () => f.mv === r && r.t < r.aEnd) });
  }
  // Roça (dupla com o Seu Chico): o giro puxa — 2× com o espantalho em campo
  if (partnerIs(w, f, 'chico')) {
    const esp = liveZones(w, 'chico_espantalho').length > 0;
    if (pullIn(w, f, esp ? 92 : 60, esp ? 90 : 45, dt) && esp && !r.rocaLog) { r.rocaLog = true; logMv(w, 'e:espantalhoGiro'); }
  }
  r.dustT = (r.dustT ?? 0) - dt;
  if (r.dustT <= 0) {
    r.dustT = r.giroFx ? 0.3 : 0.12;
    spawnFx(w, 'dustRun', f.x, f.y, f.face);
  }
  let n = 0;
  for (const s of r.sets) n += s.size;
  r.giroHits = Math.max(r.giroHits ?? 0, n);
  if (r.giroHits > (f.giroMax ?? 0)) f.giroMax = r.giroHits;
}

/** Motosserra: anda com ela (0,45×), 5A +1 s, 5B puxa quem está perto; faíscas na lâmina. */
function serra(w: World, f: Fighter, r: KRun, dt: number): void {
  if (!r.serraSet) { r.serraSet = true; if (escolha(f, 5) === 'a') { r.aEnd += 1; r.safety += 1; } }
  if (r.t < r.ms[0] / 1000 || r.t >= r.aEnd) return;
  walkWith(w, f, 0.45, dt);
  if (escolha(f, 5) === 'b') pullIn(w, f, 70, 70, dt, true);
  r.sparkT = (r.sparkT ?? 0) - dt;
  if (r.sparkT <= 0) {
    const tp = anchorPt(w, f, 'tip', true), x = tp.x, y = tp.y;
    if (hasFx(w, 'tonho_serragem')) { r.sparkT = 0.24; spawnFx(w, 'tonho_serragem', x, y, f.face, undefined, 22, true); }
    else { r.sparkT = 0.1; spawnFx(w, 'hitspark', x, y, f.face, { cor: Math.random() < 0.5 ? '#ffd23f' : '#ff7a1e' }, 26, true); }
  }
}

/** Machado voador: 1A solta 2 machados, 1B o machado volta 2×. */
function machado(w: World, f: Fighter, r: KRun): void {
  const sp = r.def.spawn?.[0];
  if (!sp || !r.spawned[0] || r.machadoSet) return;
  r.machadoSet = true;
  const ps = freshProj(w, f, sp.proj);
  if (escolha(f, 1) === 'b') for (const p of ps) p.trips = 2;
  if (escolha(f, 1) === 'a') spawnProj(w, f, sp.proj, kitBase(w, f) * r.mul, { dy: f.y > 176 ? -12 : 12 });
}

/** Sangue quente: +5% de dano a cada 10 de combo (máx. +25%; Machado Lunar +40%). */
function sangue(w: World, f: Fighter): number {
  const cap = f.m.modelo === 'machado_lunar' ? 0.4 : 0.25;
  return Math.min(cap, 0.05 * Math.floor(ciOf(w).combo / 10));
}

export const TONHO_CHAR: CharHooks = {
  dmgMul: (w, f) => 1 + sangue(w, f),
  onStrike(w, f, _z: Zombie, dmg) { if ((f.kFuria ?? 0) > 0 && !f.down) { const h = Math.min(f.maxhp - f.hp, dmg * 0.03); if (h > 0) f.hp += h; } }, // Fúria: 3% de roubo de vida
  hits(f, def, hs: HitEv[]) {
    if (def.id === 'tSpMadeira' && escolha(f, 2) === 'a') return hs.map((h) => ({ ...h, yTol: Math.max(h.yTol ?? 14, 26) })); // 5A: 2 troncos cobrem mais a faixa
    if (def.id === 'tPummel' && escolha(f, 4) === 'a') return hs.flatMap((h) => [h, { ...h, f: h.f + 2 }]); // 4A: +2 voltas
    if (def.slot === 'basic' && f.m.modelo === 'cabo_longo') return hs.map((h) => (h.reach ? { ...h, reach: h.reach + 8 } : h)); // cabo longo: +8
    return hs;
  },
  tick(w, f, dt) {
    const s = sangue(w, f);
    if (f.slot === 0 && s >= (f.m.modelo === 'machado_lunar' ? 0.4 : 0.25)) { f.sangueMaxT = (f.sangueMaxT ?? 0) + dt; }
    if (!(f.kFuria > 0)) return;
    f.kFuria -= dt;
    f.kFuriaFx = (f.kFuriaFx ?? 0) - dt;
    if (f.kFuriaFx <= 0 && !f.down && !f._furiaFx?.on) { // aura vermelha (overlay da arte em laço, ou faíscas vermelhas)
      if (hasFx(w, 'tonho_furia')) { f.kFuriaFx = 0.6; spawnFx(w, 'tonho_furia', f.x, f.y - (f.z || 0), f.face, undefined, 16, true); }
      else { f.kFuriaFx = 0.18; spawnFx(w, 'hitspark', f.x + (Math.random() - 0.5) * 20, f.y - 20 - Math.random() * 40 - (f.z || 0), f.face, { cor: '#ff3b3b' }, 20, true); }
    }
    if (f.kFuria <= 0) { f.kFuria = 0; endProp(f._furiaFx); w.fx('tag', 'FÚRIA ACABOU', f.x, f.y - 90); }
  },
  moveStart(_w, _f, r) { if (r.def.id === 'tUnique') ownFx(r, 'tonho_giro'); },
  moveTick(w, f, r, dt) {
    // Fúria: +25% de velocidade de ataque (a anim e o relógio do golpe andam 25% a mais)
    if ((f.kFuria ?? 0) > 0 && r.slot !== 'dodge' && !r.def.hook) { r.t += dt * 0.25; if (!f.hold) stepAnim(f, fAnim(w, f), dt * 0.25); }
    switch (r.def.id) {
      case 'tUnique': giro(w, f, r, dt); break;
      case 'tSpSerra': serra(w, f, r, dt); break;
      case 'tA1': machado(w, f, r); break;
    }
  },
};
