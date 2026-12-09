// Ganchos e passiva do Biu Faísca, serralheiro (DESIGN-ELENCO.md 2.10): Portão de ferro (grade), Forja Rubra,
// maçarico segurado, bloqueio "Aguenta" + contra-marretada, Trator mais rápido e a Armadura de oficina.
// Dupla Ferro-velho (Cida + Biu): zumbi arremessado pela Cida contra a grade explode (m 2).
import type { Effect, HitEv } from '../../data/elenco/types';
import { YMAX, YMIN, aliveZ, spawnFx, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, kitOf, kitStrike, nearTarget, startMove, type KRun } from '../kit';
import { addZone, endZone, explodeAt, liveZones, type KZone } from '../proj';
import { padOf } from '../manual';
import { logMv } from '../moveset';
import { artProp, endProp, followAnchor, fxAdd, fxN, hasFx, ownFx, type ArtProp } from '../artfx';
import type { CharHooks, KitHook } from './types';

/** FX da arte do Biu (biu_*) ou um genérico se a arte ainda não tem. */
function fx(w: World, k: string, fb: string, x: number, y: number, face: 1 | -1, opts?: any): void {
  if (hasFx(w, k)) spawnFx(w, k, x, y, face, undefined, 20, fxAdd(w, k));
  else spawnFx(w, fb, x, y, face, opts, 22, true);
}
const partnerIs = (w: World, f: Fighter, id: string): boolean => w.fs.some((o) => o !== f && !o.guest && o.m.charId === id);
/** Encerra cedo um golpe de duração longa nos dados (o efeito segue numa zona/estado próprio). */
function endEarly(r: KRun): void { r.aEnd = Math.min(r.aEnd, r.t); r.sus = false; r.defer = false; }
const leadPad = (w: World, f: Fighter) => (w.cfg.manual && f.slot === 0 ? padOf(w) : null);

// ---------------- Portão de ferro ----------------
const GRADE_DUR = 5, GRADE_DUR_A = 8;

/** Barra um zumbi do lado em que ele estava; devolve true se encostou na grade agora. */
function barra(G: KZone, z: Zombie): boolean {
  const side: Map<number, number> = G.side;
  let s = side.get(z.uid) ?? 0;
  if (!s) { s = Math.sign(z.x - G.x) || (G.face as number); side.set(z.uid, s); }
  const lim = G.x + s * (4 + z.K.w / 2);
  if ((z.x - lim) * s >= 0) return false;
  z.x = lim;
  return true;
}

/** Zumbi arremessado que bate na grade: para; na dupla Ferro-velho, se foi a Cida que jogou, explode (m 2). */
function thrownHit(w: World, G: KZone, z: Zombie): void {
  const a = z.air!;
  a.vx = -a.vx * 0.25;
  w.shake = Math.max(w.shake, 0.12);
  fx(w, 'biu_faisca', 'hitspark', G.x, z.y - 30, (Math.sign(z.x - G.x) || 1) as 1 | -1, { cor: '#ffd23f' });
  logMv(w, 'e:gradeBate');
  const by = a.by as Fighter | undefined;
  if (by?.m.charId === 'cida' && partnerIs(w, by, 'biu') && !z._gradeBoom) {
    z._gradeBoom = true;
    const B = G.by;
    explodeAt(w, B, z.x, z.y, { r: 40, m: 2, fx: ['knock'] }, kitBase(w, B), (Math.sign(z.x - G.x) || 1) as 1 | -1, { fx: 'biu_onda', cor: '#ffb04a' });
    w.fx('burst', 'FERRO-VELHO!', G.x, z.y - 80);
    logMv(w, 'e:gradeExplode');
  }
}

function gradeTick(w: World, G: KZone, dt: number): void {
  const cd: Map<number, number> = G.cd;
  for (const [k, v] of cd) { if (v - dt <= 0) cd.delete(k); else cd.set(k, v - dt); }
  for (const z of w.zs) {
    if (z.dead || z.state === 'boom' || z.state === 'grabbed') continue;
    const a = z.air;
    if (a?.thrown) { // corpo voando: bate e para do lado de quem jogou
      const s = Math.sign(a.vx);
      if (s && Math.sign(G.x - z.x) === s && Math.abs(G.x - z.x) < 6 + z.K.w / 2) { thrownHit(w, G, z); z.x = G.x - s * (6 + z.K.w / 2); }
      continue;
    }
    if (a) continue;
    if (!barra(G, z)) continue;
    if (z.boss) { // chefe arromba a grade
      fx(w, 'biu_faisca', 'impactBig', G.x, z.y - 30, z.face, { cor: '#ffd23f' });
      w.fx('burst', 'ARROMBOU!', G.x, z.y - 80);
      logMv(w, 'e:gradeArrombada');
      endZone(w, G);
      return;
    }
    if (cd.has(z.uid) || z.down) continue;
    cd.set(z.uid, 1.6);
    const dir = (Math.sign(z.x - G.x) || 1) as 1 | -1;
    kitStrike(w, G.by, z, { m: G.eletro ? 0.3 : 0, fx: ['stun'], stun: 1 }, dir, kitBase(w, G.by), 'proj');
    if (G.eletro) spawnFx(w, 'hitspark', G.x, z.y - z.K.top * 0.4, dir, { cor: '#7af0ff' }, 24, true);
    G.by.gradeStun = (G.by.gradeStun ?? 0) + 1;
    logMv(w, 'e:gradeStun');
  }
  // projéteis dos zumbis (ácido, pedra, gancho) que cruzam a grade somem nela
  for (const p of w.proj) {
    if (p.done || p.kind === 'bullet') continue;
    if (Math.sign(p.x - G.x) !== Math.sign(p.x0 - G.x) && Math.sign(p.x1 - G.x) !== Math.sign(p.x0 - G.x)) {
      p.done = true;
      fx(w, 'biu_faisca', 'hitspark', G.x, p.y, 1, { cor: '#ffd23f' });
      logMv(w, 'e:gradeProjetil');
    }
  }
}

function gradeDraw(c: CanvasRenderingContext2D, w: World, cam: number, G: KZone): void {
  if (G.prop) return; // a arte do portão (prop) desenha no lugar do procedural
  const left = G.life - G.t;
  if (left < 0.8 && Math.floor(left * 10) % 2) return; // pisca antes de cair
  const rise = Math.min(1, G.t / 0.25), H = Math.round(40 * rise);
  const x0 = Math.round(G.x - cam);
  if (x0 < -20 || x0 > w.W + 20) return;
  const zap = G.eletro && Math.floor(w.clock * 14) % 3 === 0;
  const iron = zap ? '#7af0ff' : '#5e6070', hi = zap ? '#ffffff' : '#9aa0b4';
  // grade atravessando a faixa em profundidade (inclinada um tico pro 2.5D)
  const sk = (y: number) => Math.round((y - YMIN) * 0.18);
  for (let y = YMIN - 2; y <= YMAX + 2; y += 6) {
    const x = x0 + sk(y);
    c.fillStyle = '#170b1c'; c.fillRect(x - 1, y - H - 1, 4, H + 2);
    c.fillStyle = iron; c.fillRect(x, y - H, 2, H);
    c.fillStyle = hi; c.fillRect(x, y - H, 1, H);
  }
  for (const k of [0.15, 0.85]) { // travessas
    const hy = Math.round(H * k);
    c.strokeStyle = '#170b1c'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + sk(YMIN - 2), YMIN - 2 - hy); c.lineTo(x0 + sk(YMAX + 2), YMAX + 2 - hy); c.stroke();
    c.strokeStyle = iron; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0 + sk(YMIN - 2), YMIN - 2 - hy); c.lineTo(x0 + sk(YMAX + 2), YMAX + 2 - hy); c.stroke();
  }
  if (G.t < 0.4) { c.fillStyle = '#ffd23f'; for (let i = 0; i < 4; i++) c.fillRect(x0 + sk(YMIN + i * 16) + (i % 2 ? 2 : -2), YMIN + i * 16 - H, 2, 2); } // solda
}

/** Portão de ferro: solda uma grade na frente que barra zumbis e projéteis (5 s; 5A 8 s; 5B eletrificada). */
const grade: KitHook = {
  start(_w, _f, r) { ownFx(r, 'biu_portao'); }, // o portão vira prop persistente (não o FX de uma vez do fxAt)
  active(w, f, r) {
    for (const g of liveZones(w, 'biu_grade')) if (g.by === f) endZone(w, g); // uma grade por vez
    const x = Math.max(w.cam + 24, Math.min(w.cam + w.W - 24, f.x + f.face * 40));
    const life = escolha(f, 5) === 'a' ? GRADE_DUR_A : GRADE_DUR;
    const G = addZone(w, {
      kind: 'biu_grade', by: f, x, y: f.y, face: f.face, life, prop: null as ArtProp | null, props: [] as (ArtProp | null)[],
      eletro: escolha(f, 5) === 'b' || f.m.elem === 'faisca', side: new Map<number, number>(), cd: new Map<number, number>(),
      tick: gradeTick, draw: gradeDraw,
      end: (ww: World, G: KZone) => { for (const p of (G.props ?? []) as (ArtProp | null)[]) endProp(p); fx(ww, 'biu_faisca', 'rockBreak', G.x, G.y - 20, 1); logMv(ww, 'e:gradeCaiu'); },
    });
    // arte: o portão sobe soldado e fica no último quadro, piscando antes de cair. A grade barra a faixa inteira
    // (x = G.x em toda a profundidade): um painel da arte (estreitado, visto de lado) a cada ~12 px de y, cada um na sua
    // profundidade, pra cerca cobrir de YMIN a YMAX como a barreira
    const ys: number[] = [];
    for (let y = YMIN + 2; y <= YMAX; y += 12) ys.push(y);
    G.props = ys.map((y) => artProp(w, 'biu_portao', x, y, f.face, {
      hold: Math.max(0, fxN(w, 'biu_portao') - 1), zy: 0.5, life, blink: 0.8, sx: 0.55, follow: () => G.on,
    }));
    G.prop = G.props[0] ?? null;
    if (!G.prop) spawnFx(w, 'impactBig', x, f.y - 20, f.face, { cor: '#ffd23f' }, 22, true);
    w.fx('burst', 'PORTÃO!', x, f.y - 86);
    logMv(w, 'e:grade');
    endEarly(r);
  },
};

// ---------------- Forja Rubra ----------------
/** Forja Rubra: marreta incandescente pela duração do ativo nos dados (8 s; Marreta Lunar 12 s). */
const forjaRubra: KitHook = {
  start(_w, _f, r) { ownFx(r, 'biu_brasa'); },
  active(w, f, r) {
    f.kForja = Math.max(0.5, r.ms[1] / 1000);
    // arte: brasa em laço presa na ponta da marreta enquanto a Forja durar
    endProp(f._brasa);
    f._brasa = artProp(w, 'biu_brasa', f.x + f.face * 14, f.y, f.face, { loop: [0, 3], zy: 0.6, follow: followAnchor(f, 'tip', () => (f.kForja ?? 0) > 0) });
    if (!f._brasa) spawnFx(w, 'impactBig', f.x + f.face * 14, f.y - 40, f.face, { cor: '#ff5a1e' }, 22, true);
    w.fx('burst', 'FORJA RUBRA!', f.x, f.y - 92);
    logMv(w, 'e:forja');
    endEarly(r);
  },
};

const FAR: Effect[] = ['farFin', 'farCharge', 'farSprint', 'wallSplat'];
function forjaHits(hs: HitEv[]): HitEv[] {
  return hs.map((h) => {
    const fx: Effect[] = h.fx.includes('burn') ? [...h.fx] : [...h.fx, 'burn'];
    if (!h.tick && !h.fx.some((e) => FAR.includes(e))) fx.push('farFin'); // golpe contínuo só queima
    return { ...h, fx, dur: h.dur ?? 3 };
  });
}

export const BIU_HOOKS: Record<string, KitHook> = { grade, forjaRubra };

// ---------------- passiva e golpes sem gancho ----------------
/** Maçarico segurado (J+L): dura até `hold.maxT`, soltar encerra; chama contínua na ponta. */
function macarico(w: World, f: Fighter, r: KRun, dt: number): void {
  if (!r.holdSet) { r.holdSet = true; const mx = r.def.hold?.maxT; if (mx) { r.aEnd = r.ms[0] / 1000 + mx; r.safety = r.aEnd + r.ms[2] / 1000 + 1.6; } }
  const pad = leadPad(w, f);
  if (pad && r.t > 0.25 && r.t < r.aEnd && !pad.held('j') && !pad.held('l')) endEarly(r);
  if (r.t < r.ms[0] / 1000 || r.t >= r.aEnd) return;
  if (!r.chamaTry) { // arte: chama contínua em laço presa na ponta do maçarico enquanto segura
    r.chamaTry = true;
    r.chama = artProp(w, 'biu_chama', f.x + f.face * 30, f.y, f.face, { loop: [0, Math.max(0, fxN(w, 'biu_chama') - 1)], zy: 0.6, follow: followAnchor(f, 'tip', () => f.mv === r && r.t < r.aEnd) });
  }
  if (r.chama) return;
  r.flameT = (r.flameT ?? 0) - dt;
  if (r.flameT <= 0) {
    r.flameT = 0.16;
    const x = f.x + f.face * 30, y = f.y - 34;
    spawnFx(w, 'hitspark', x + f.face * 10, y, f.face, { cor: '#ff7a1e' }, 24, true);
  }
}

/** Bloqueio "Aguenta": J durante o bloqueio = contra-marretada (IA: contra se apanhou e tem alguém colado). */
function bloqueio(w: World, f: Fighter, r: KRun): void {
  r.hp0 ??= f.hp;
  if (f.hp < r.hp0 - 0.01) { r.hp0 = f.hp; r.blocked = (r.blocked ?? 0) + 1; f.bloqueios = (f.bloqueios ?? 0) + 1; logMv(w, 'e:bloqueio'); fx(w, 'biu_faisca', 'hitspark', f.x + f.face * 10, f.y - 40, f.face, { cor: '#ffd23f' }); }
  const contra = kitOf(f)?.extras?.find((m) => m.id === 'bContra');
  if (!contra) return;
  const pad = leadPad(w, f);
  const go = pad ? pad.take('j') : !!r.blocked && r.t > 0.2 && !!nearTarget(w, f, 52);
  if (go) { startMove(w, f, contra, { noCd: true }); logMv(w, 'e:contraMarretada'); }
}

/** Armadura de oficina, Forja Rubra, maçarico, bloqueio, Trator 1A, queima dobrada 0B e contra 2B. */
export const BIU_CHAR: CharHooks = {
  // super armadura em todo golpe com m ≥ 1,4 (Marreta dupla: m ≥ 1) durante a antecipação e o ativo
  armor(f, r) {
    if (r.slot === 'dodge' || !r.hits.length) return false;
    const lim = f.m.modelo === 'dupla' ? 1 : 1.4;
    return r.hits.some((h) => h.m >= lim) && r.t * 1000 <= r.ms[0] + r.ms[1] + 40;
  },
  hits(f, def, hs) {
    let out = hs;
    if (def.id === 'bContra' && escolha(f, 2) === 'b') out = out.map((h) => ({ ...h, fx: h.fx.includes('stun') ? h.fx : [...h.fx, 'stun' as Effect], stun: 1.2 })); // nó 2B: contra atordoa
    if ((f.kForja ?? 0) > 0 && def.slot !== 'dodge' && def.slot !== 'grabTake') out = forjaHits(out);
    return out;
  },
  dmgMul(w, f, z, h, r, src) {
    let k = (f.kForja ?? 0) > 0 && src === 'melee' ? 1.5 : 1; // Forja Rubra ×1,5
    if (r?.def.id === 'bSprint' && h.fx.includes('wallSplat')) { // esmagamento: na borda da tela dói mais (nó 1B: ×2)
      const borda = z.x < w.cam + 44 || z.x > w.cam + w.W - 44;
      if (borda) { k *= escolha(f, 1) === 'b' ? 2 : 1.25; f.wallSplats = (f.wallSplats ?? 0) + 1; logMv(w, 'e:esmagouBorda'); }
    }
    return k;
  },
  statusK: (f, e) => (e === 'burn' && escolha(f, 0) === 'b' ? 0.04 : undefined), // nó 0B: queima dobrada
  tick(w, f, dt) {
    if (!(f.kForja > 0)) return;
    f.kForja -= dt;
    f.kForjaFx = (f.kForjaFx ?? 0) - dt;
    if (f.kForjaFx <= 0 && !f.down && !f._brasa?.on) { // brasa na marreta (procedural, só sem a arte)
      f.kForjaFx = 0.14;
      spawnFx(w, 'hitspark', f.x + f.face * (14 + Math.random() * 8), f.y - 44 - Math.random() * 14 - (f.z || 0), f.face, { cor: Math.random() < 0.5 ? '#ff5a1e' : '#ffd23f' }, 24, true);
    }
    if (f.kForja <= 0) { f.kForja = 0; endProp(f._brasa); w.fx('tag', 'FORJA ESFRIOU', f.x, f.y - 90); logMv(w, 'e:forjaFim'); }
  },
  moveStart(_w, f, r) { if (r.def.id === 'bUnique') ownFx(r, 'biu_chama'); },
  moveTick(w, f, r, dt) {
    switch (r.def.id) {
      case 'bUnique': macarico(w, f, r, dt); break;
      case 'bDodge': bloqueio(w, f, r); break;
      case 'bSprint': // nó 1A: Trator mais rápido
        if (escolha(f, 1) === 'a' && r.t >= r.ms[0] / 1000 && r.t <= r.aEnd) f.x = Math.max(w.cam + 20, Math.min(w.cam + w.W - 20, f.x + f.face * 45 * dt));
        break;
    }
  },
};
