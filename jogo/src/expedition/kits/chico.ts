// Ganchos e passiva do Seu Chico, agricultor (DESIGN-ELENCO.md 2.12): sulco do Arado, Espantalho (isca que explode),
// Plantar (status bury, 1B colhe explodindo), jerimum que quica (0A), Salto de vara e "Distância certa" (ponta do alcance).
// Dupla Roça (Tonho + Seu Chico): com o Tonho girando perto, o espantalho entrega a horda dentro do giro.
import type { HitEv } from '../../data/elenco/types';
import { aliveZ, clampY, spawnFx, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, kitStrike, type KRun } from '../kit';
import { addZone, endZone, explodeAt, freshProj, liveZones, type KZone } from '../proj';
import { hasSt, stOf } from '../status';
import { logMv } from '../moveset';
import { artProp, drawFx, endProp, fxAdd, fxWidth, ownFx, type ArtProp } from '../artfx';
import type { CharHooks, KitHook } from './types';

const hasFx = (w: World, k: string): boolean => !!(w.A as any).FX?.N?.[k];
/** FX da arte do Seu Chico (chico_*) ou um genérico se a arte ainda não tem. */
function fx(w: World, k: string, fb: string, x: number, y: number, face: 1 | -1, opts?: any): void {
  if (hasFx(w, k)) spawnFx(w, k, x, y, face, undefined, 20, fxAdd(w, k));
  else spawnFx(w, fb, x, y, face, opts, 22, fb !== 'dust');
}
function endEarly(r: KRun): void { r.aEnd = Math.min(r.aEnd, r.t); r.sus = false; r.defer = false; }
const free = (z: Zombie) => !z.dead && !z.boss && !z.air && !z.down && z.state !== 'grabbed' && z.state !== 'boom';

// ---------------- Arado: sulco ----------------
const SULCO_T = 3, SULCO_T_A = 5;

function sulcoTick(w: World, S: KZone): void {
  if (S.dragging) { const f = S.by as Fighter; if (f.mv?.def.id === 'xSprint') S.x1 = f.x; else S.dragging = false; }
  const lo = Math.min(S.x, S.x1), hi = Math.max(S.x, S.x1);
  if (hi - lo < 4) return;
  const done: Set<number> = S.done;
  for (const z of aliveZ(w)) {
    if (!free(z) || done.has(z.uid) || z.x < lo || z.x > hi || Math.abs(z.y - S.y) > 7) continue;
    if (z.stun > 0 && z.state === 'hurt') continue; // já apanhando do próprio arado
    done.add(z.uid);
    const f = S.by as Fighter;
    kitStrike(w, f, z, { m: 0.3, fx: S.slow ? ['knock', 'slow'] : ['knock'], dur: 2 }, (Math.sign(z.x - f.x) || f.face) as 1 | -1, kitBase(w, f), 'proj');
    w.fx('tag', 'TROPEÇOU', z.x, z.y - z.K.top * 0.6 - 10);
    f.sulcoHit = (f.sulcoHit ?? 0) + 1;
    logMv(w, 'e:sulco');
  }
}

function sulcoDraw(c: CanvasRenderingContext2D, w: World, cam: number, S: KZone): void {
  const left = S.life - S.t;
  if (!S.dragging && left < 0.6 && Math.floor(left * 10) % 2) return;
  const lo = Math.round(Math.min(S.x, S.x1) - cam), hi = Math.round(Math.max(S.x, S.x1) - cam), y = Math.round(S.y);
  if (hi - lo < 2 || hi < -10 || lo > w.W + 10) return;
  // arte: o chico_sulco (âncora na ponta de trás, no chão) esticado do começo do arado até onde ele chegou
  const fw = fxWidth(w, 'chico_sulco');
  if (fw > 0) {
    const face = (S.x1 >= S.x ? 1 : -1) as 1 | -1, fi = Math.min(3, Math.floor(S.t * 12));
    if (drawFx(c, w, 'chico_sulco', fi, Math.round(S.x - cam), y, face, { sx: (hi - lo) / fw })) return;
  }
  c.fillStyle = '#3a2414'; c.fillRect(lo, y - 1, hi - lo, 3); // terra revirada
  c.fillStyle = '#7a5a34'; c.fillRect(lo, y - 2, hi - lo, 1);
  c.fillStyle = '#1e120a'; c.fillRect(lo, y, hi - lo, 1);
  for (let x = lo + 3; x < hi - 2; x += 9) { c.fillStyle = '#8a6a40'; c.fillRect(x, y - 3, 2, 1); }
}

/** Arado: arrasta a enxada abrindo um sulco por onde passou; quem pisa nele (3 s; 4A 5 s) tropeça (4B: e fica lento). */
const sulco: KitHook = {
  start(w, f, r) {
    ownFx(r, 'chico_sulco'); // o sulco é a zona esticada (não o FX de uma vez do fxAt)
    r.sulco = addZone(w, {
      kind: 'chico_sulco', by: f, x: f.x, x1: f.x, y: f.y, life: 99, dragging: true, slow: escolha(f, 4) === 'b', flat: true,
      done: new Set<number>(), tick: sulcoTick, draw: sulcoDraw,
    });
  },
  tick(w, f, r, dt) {
    if (r.t < r.ms[0] / 1000 || r.t > r.aEnd) return;
    r.dustT = (r.dustT ?? 0) - dt;
    if (r.dustT <= 0) { r.dustT = 0.1; spawnFx(w, 'dust', f.x + f.face * 22, f.y, f.face); }
  },
  end(_w, f, r) {
    const S = r.sulco as KZone | undefined;
    if (!S) return;
    S.dragging = false; S.x1 = f.x;
    S.life = S.t + (escolha(f, 4) === 'a' ? SULCO_T_A : SULCO_T);
  },
};

// ---------------- Espantalho ----------------
const ESP_T = 6, ESP_R = 120, ESP_BOOM = { r: 60, m: 2.5 };

/** Tonho girando perto do espantalho (dupla Roça): a horda vai pro giro dele. */
function tonhoGirando(w: World, E: KZone): Fighter | null {
  for (const o of w.fs) if (o.m.charId === 'tonho' && !o.down && (o.mv as KRun | null)?.def.id === 'tUnique' && Math.hypot(o.x - E.x, (o.y - E.y) * 2) < 170) return o;
  return null;
}

function espTick(w: World, E: KZone, dt: number): void {
  const T = E.roca ? tonhoGirando(w, E) : null;
  const cx = T ? T.x : E.x, cy = T ? T.y : E.y, v = T ? 70 : 38;
  if (T && !E.rocaLog) { E.rocaLog = true; logMv(w, 'e:espantalhoGiro'); }
  for (const z of aliveZ(w)) {
    if (!free(z) || z.stun > 0) continue;
    const dx = cx - z.x, dy = cy - z.y, d = Math.hypot(dx, dy * 2);
    if (d > E.R + z.K.w / 2 || d < 16 + z.K.w / 2) continue;
    z.x += Math.sign(dx) * Math.min(Math.abs(dx), v * dt);
    z.y = clampY(z.y + Math.sign(dy) * Math.min(Math.abs(dy), v * 0.5 * dt));
    if (Math.abs(dx) > 4) z.face = (dx > 0 ? 1 : -1) as 1 | -1;
    z.tgT = Math.max(z.tgT ?? 0, 0.3); // segura a troca de alvo enquanto vai atrás do espantalho
  }
}

function espDraw(c: CanvasRenderingContext2D, w: World, cam: number, E: KZone): void {
  if (E.prop) return; // a arte (prop) desenha o espantalho
  const x = Math.round(E.x - cam), y = Math.round(E.y);
  if (x < -30 || x > w.W + 30) return;
  const left = E.life - E.t, warn = left < 1 && Math.floor(left * 12) % 2;
  const sw = Math.round(Math.sin(w.clock * 6) * 1.5), rise = Math.min(1, E.t / 0.2), H = Math.round(44 * rise);
  c.fillStyle = 'rgba(23,11,28,.35)'; c.fillRect(x - 8, y - 1, 16, 3); // sombra
  c.fillStyle = '#170b1c'; c.fillRect(x - 2, y - H - 1, 4, H + 1);
  c.fillStyle = '#7a4a2a'; c.fillRect(x - 1, y - H, 2, H); // mastro
  const ay = y - H + 14;
  c.fillStyle = '#170b1c'; c.fillRect(x - 15 + sw, ay - 1, 30, 4);
  c.fillStyle = '#7a4a2a'; c.fillRect(x - 14 + sw, ay, 28, 2); // braços
  c.fillStyle = warn ? '#ff5a3a' : '#c8503a'; c.fillRect(x - 7 + sw, ay - 2, 14, 14); // camisa
  c.fillStyle = '#e8c860'; c.fillRect(x - 16 + sw, ay + 1, 3, 3); c.fillRect(x + 13 + sw, ay + 1, 3, 3); // palha nas mãos
  c.fillStyle = '#170b1c'; c.fillRect(x - 6 + sw, ay - 12, 12, 11);
  c.fillStyle = '#d8b860'; c.fillRect(x - 5 + sw, ay - 11, 10, 9); // cabeça de saco
  c.fillStyle = '#170b1c'; c.fillRect(x - 3 + sw, ay - 8, 2, 2); c.fillRect(x + 1 + sw, ay - 8, 2, 2);
  c.fillStyle = '#c8a050'; c.fillRect(x - 10 + sw, ay - 13, 20, 2); c.fillRect(x - 5 + sw, ay - 17, 10, 4); // chapéu
}

/** Espantalho: atrai os zumbis por 6 s (2A: 2× mais longe) e explode no fim (2B: 2× mais forte). */
const espantalho: KitHook = {
  start(_w, _f, r) { ownFx(r, 'chico_espantalho'); },
  active(w, f, r) {
    for (const e of liveZones(w, 'chico_espantalho')) if (e.by === f) endZone(w, e); // um por vez (o velho explode)
    const x = Math.max(w.cam + 24, Math.min(w.cam + w.W - 24, f.x + f.face * 36));
    const E = addZone(w, {
      prop: null as ArtProp | null,
      kind: 'chico_espantalho', by: f, x, y: f.y, face: f.face, life: ESP_T, R: escolha(f, 2) === 'a' ? ESP_R * 2 : ESP_R,
      boomM: ESP_BOOM.m * (escolha(f, 2) === 'b' ? 2 : 1), roca: w.fs.some((o) => o !== f && o.m.charId === 'tonho'),
      tick: espTick, draw: espDraw,
      end(ww: World, E: KZone) {
        const B = E.by as Fighter;
        endProp(E.prop);
        const n = explodeAt(ww, B, E.x, E.y, { r: ESP_BOOM.r, m: E.boomM, fx: ['knock'] }, kitBase(ww, B), E.face, { fx: 'chico_estouro', cor: '#ffb040' });
        B.espantalhoMax = Math.max(B.espantalhoMax ?? 0, n);
        ww.fx('burst', 'BUM!', E.x, E.y - 70);
        logMv(ww, 'e:espantalhoBoom');
      },
    });
    // arte: espantalho balançando em laço pelos 6 s, piscando no último segundo antes de explodir
    E.prop = artProp(w, 'chico_espantalho', x, f.y, f.face, { loop: [0, 3], fps: 6, zy: 0.5, life: ESP_T, blink: 1, follow: () => E.on });
    if (!E.prop) spawnFx(w, 'dust', x, f.y, f.face);
    w.fx('bubble', 'ESPANTALHO!', x, f.y - 86);
    logMv(w, 'e:espantalho');
    endEarly(r);
  },
};

export const CHICO_HOOKS: Record<string, KitHook> = { sulco, espantalho };

// ---------------- passiva e golpes sem gancho ----------------
/** Distância certa: acerto nos últimos 30% do alcance (borda do zumbi) dá +25% de dano e manda 25% mais longe. */
function ponta(w: World, f: Fighter, z: Zombie, h: Partial<HitEv>, src: 'melee' | 'proj'): number {
  f.xPonta = false;
  if (src !== 'melee' || !h.reach || h.around) return 1;
  const d = Math.abs(z.x - f.x) - z.K.w / 2;
  if (d < h.reach * 0.7) return 1;
  f.xPonta = true;
  f.acertoPonta = (f.acertoPonta ?? 0) + 1;
  spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.5, f.face, { cor: '#ffe08a' }, 26, true);
  logMv(w, 'e:acertoPonta');
  return 1.25;
}

export const CHICO_CHAR: CharHooks = {
  dmgMul: (w, f, z, h, _r, src) => ponta(w, f, z, h, src),
  farMul: (f) => (f.xPonta ? 1.25 : 1),
  // Plantar 1B: o plantado explode ao ser colhido (golpe do Seu Chico nele)
  onStrike(w, f, z, _dmg, r, src) {
    if (!r || src !== 'melee' || r.slot === 'grabTake' || escolha(f, 1) !== 'b' || !hasSt(z, 'bury')) return;
    delete stOf(z).bury; z.stun = 0;
    explodeAt(w, f, z.x, z.y, { r: 36, m: 1.5, fx: ['knock'] }, kitBase(w, f), f.face, { fx: 'chico_estouro', cor: '#c8a070' });
    w.fx('burst', 'COLHEU!', z.x, z.y - 70);
    logMv(w, 'e:colheita');
  },
  hits(f, def, hs: HitEv[]) {
    if (def.slot === 'basic' && f.m.modelo === 'ancinho') return hs.map((h) => ({ ...h, yTol: Math.max(h.yTol ?? 14, 20) })); // Ancinho: ±20 em y
    if (def.id === 'xCharge' && escolha(f, 3) === 'a' && hs.length === 3) return [hs[0], hs[1], { ...hs[1], f: Math.min(hs[2].f - 1, hs[1].f + 2) }, hs[2]]; // 3A: 4 enxadadas
    if (def.id === 'xSpColheita' && escolha(f, 5) === 'a' && hs.length === 1) return [hs[0], { ...hs[0], f: hs[0].f + 2 }]; // 5A: 2 foiçadas
    return hs;
  },
  tick(w, f) { // Salto de vara: poeira do cabo da enxada fincado
    if (f.dodge && !f.xVara) { f.xVara = true; fx(w, 'chico_vara', 'dust', f.x, f.y, f.face); }
    else if (!f.dodge) f.xVara = false;
  },
  moveTick(w, f, r) {
    if (r.def.id === 'xUnique' && escolha(f, 0) === 'a' && r.spawned[0] && !r.quique) { // 0A: o jerimum quica e explode 2×
      r.quique = true;
      for (const p of freshProj(w, f, r.def.spawn![0].proj)) p.bounces = 1;
    }
    if (r.def.id === 'xGrab' && r.fired.every(Boolean) && !r.plantCount) { // desafio: plantados ao mesmo tempo
      r.plantCount = true;
      const n = aliveZ(w).filter((z) => hasSt(z, 'bury')).length;
      f.plantadosMax = Math.max(f.plantadosMax ?? 0, n);
    }
  },
};
