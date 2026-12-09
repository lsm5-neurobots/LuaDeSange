// Ganchos do kit do Zé Gatilho (RECRUTAS-NOVOS.md): balas próprias desenhadas no canvas (leque do Tambor Relâmpago,
// Bala Ricochete que pula de zumbi em zumbi, Sol a Pino que escurece a tela e derruba um por um), o tiro no zumbi
// arremessado (→J), a passiva Mão rápida (o 6º tiro de cada tambor é crítico) e as variantes A/B que os dados não cobrem.
// Tudo procedural (zonas com `draw`): não depende de FX novo no pacote de arte.
import type { Effect, HitEv, MoveDef } from '../../data/elenco/types';
import { aliveZ, spawnFx, YMAX, YMIN, type Fighter, type World, type Zombie } from '../world';
import { downHittable, escolha, kitBase, kitStrike, type KRun } from '../kit';
import { logMv } from '../moveset';
import { addZone, endZone, type KZone } from '../proj';
import { applyStatus } from '../status';
import { anchorPt } from '../artfx';
import type { CharHooks, KitHook } from './types';

/** Estado próprio do Zé no lutador (fora do KState do motor). */
interface ZState { tiros: number; dodge: boolean }
const zst = (f: Fighter): ZState => ((f as any)._ze ??= { tiros: 0, dodge: false }) as ZState;
const stat = (f: Fighter, k: string, v = 1) => { (f as any)[k] = ((f as any)[k] ?? 0) + v; };
const statMax = (f: Fighter, k: string, v: number) => { (f as any)[k] = Math.max((f as any)[k] ?? 0, v); };

// ---------------- Mão rápida: 6 tiros por tambor, o 6º é crítico ----------------
/** Conta um tiro; devolve true se foi o 6º do tambor (crítico) e recarrega a contagem. */
function tiro(f: Fighter): boolean {
  const S = zst(f);
  S.tiros++;
  if (S.tiros < 6) return false;
  S.tiros = 0;
  stat(f, 'maoRapida');
  return true;
}
const critTag = (w: World, z: Zombie) => w.fx('tag', 'MÃO RÁPIDA!', z.x, z.y - (z.z || 0) - z.K.top - 8);

// ---------------- bala (zona que anda, acerta e desenha o próprio rastro) ----------------
interface BalaOpt {
  m: number; fx: Effect[]; vx: number; vy: number; h: number; life: number;
  /** quantos zumbis atravessa antes de sumir */
  pierce?: number;
  /** pulos de ricochete depois do 1º acerto */
  ric?: number;
  /** multiplicador do dano a cada pulo */
  ricMul?: number;
  crit?: boolean;
  onHit?(w: World, z: Zombie, n: number): void;
}
const SPD = 440;

function podeAcertar(w: World, Z: KZone, z: Zombie): boolean {
  if (z.dead || z.state === 'boom' || z.state === 'grabbed' || Z.hit.has(z.uid)) return false;
  if (z.down && !downHittable(w, z)) return false;
  if (Math.abs(z.x - Z.x) > 5 + z.K.w / 2 || Math.abs(z.y - Z.y) > (z.boss ? 20 : 12)) return false;
  const zh = z.z || 0;
  return zh < 8 || Math.abs(zh + z.K.top * 0.4 - Z.h) < 30;
}

/** Próximo alvo do ricochete: o mais perto (qualquer lado) ainda não acertado, na tela, até 170. */
function proximo(w: World, Z: KZone): Zombie | null {
  let best: Zombie | null = null, bd = 170;
  for (const z of aliveZ(w)) {
    if (z.state === 'boom' || z.state === 'grabbed' || Z.hit.has(z.uid) || (z.down && !downHittable(w, z))) continue;
    if (z.x < w.cam || z.x > w.cam + w.W) continue;
    const d = Math.hypot(z.x - Z.x, (z.y - Z.y) * 2);
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

function bala(w: World, f: Fighter, base: number, x: number, y: number, o: BalaOpt): KZone {
  return addZone(w, {
    kind: 'ze_bala', by: f, x, y, life: o.life, zy: 0.5, vx: o.vx, vy: o.vy, h: o.h, th: null as number | null,
    hit: new Set<number>(), left: o.pierce ?? 1, ric: o.ric ?? 0, m: o.m, n: 0, crit: !!o.crit, ping: 0,
    tick(W, Z, dt) {
      Z.x += Z.vx * dt; Z.y += Z.vy * dt;
      if (Z.th != null) Z.h += (Z.th - Z.h) * Math.min(1, dt * 12);
      Z.ping = Math.max(0, Z.ping - dt);
      if (Z.y < YMIN - 8 || Z.y > YMAX + 8 || Z.x < W.cam - 30 || Z.x > W.cam + W.W + 30) { Z.t = Z.life; return; }
      for (const z of aliveZ(W)) {
        if (!podeAcertar(W, Z, z)) continue;
        Z.hit.add(z.uid); Z.n++;
        const dir = (Math.sign(Z.vx) || f.face) as 1 | -1;
        if (Z.crit) critTag(W, z);
        kitStrike(W, f, z, { m: Z.m * (Z.crit ? 2 : 1), fx: Z.crit ? [...o.fx, 'crit'] : o.fx, elem: true, heavy: Z.crit }, dir, base, 'proj');
        spawnFx(W, 'hitspark', z.x, z.y - (z.z || 0) - z.K.top * 0.5, dir, { cor: Z.crit ? '#ff5a3a' : '#ffd23f' }, 24, true);
        stat(f, 'tiroHit');
        o.onHit?.(W, z, Z.n);
        if (Z.ric > 0) {
          const nz = proximo(W, Z);
          if (!nz) { Z.t = Z.life; return; }
          Z.ric--; Z.m *= o.ricMul ?? 1; Z.t = 0; Z.ping = 0.12; Z.crit = false;
          const dx = nz.x - Z.x, dy = nz.y - Z.y, d = Math.hypot(dx, dy) || 1;
          Z.vx = (dx / d) * SPD * 1.1; Z.vy = (dy / d) * SPD * 1.1; Z.th = (nz.z || 0) + nz.K.top * 0.5;
          W.fx('tag', 'PING!', z.x, z.y - (z.z || 0) - z.K.top - 14);
          logMv(W, 'e:ricochete');
          return;
        }
        Z.crit = false;
        if (--Z.left <= 0) { Z.t = Z.life; return; }
      }
    },
    draw(c, W, cam, Z) {
      const x = Math.round(Z.x - cam), y = Math.round(Z.y - Z.h), k = 0.045, bx = Math.round(x - Z.vx * k), by = Math.round(y - Z.vy * k);
      c.save(); c.globalCompositeOperation = 'lighter';
      c.strokeStyle = Z.crit ? '#ff5a3a' : '#ff9a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, by); c.lineTo(x, y); c.stroke();
      c.strokeStyle = '#fff4c0'; c.lineWidth = 1; c.beginPath(); c.moveTo(Math.round(x - Z.vx * k * 0.5), Math.round(y - Z.vy * k * 0.5)); c.lineTo(x, y); c.stroke();
      c.fillStyle = '#ffffff'; c.fillRect(x - 1, y - 1, 2, 2);
      if (Z.ping > 0) { // faísca do ricochete
        c.fillStyle = '#ffd23f'; for (let i = 0; i < 6; i++) { const a = i * 1.05 + W.clock * 9, r = 4 + (0.12 - Z.ping) * 50; c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2, 1); }
      }
      c.restore();
    },
  });
}

/** Ponta do cano (âncora _tip da arte) em mundo: x, y do chão do lutador e altura h. */
function cano(w: World, f: Fighter): { x: number; y: number; h: number } {
  const t = anchorPt(w, f, 'tip');
  return { x: t.x, y: f.y, h: Math.max(10, f.y - t.y) };
}

/** Risco instantâneo do cano até o alvo (Sol a Pino, tiro no zumbi arremessado). */
function risco(w: World, f: Fighter, z: Zombie, cor = '#ffd23f'): void {
  const p = cano(w, f), zx = z.x, zy = z.y, zh = (z.z || 0) + z.K.top * 0.5;
  addZone(w, {
    kind: 'ze_risco', by: f, x: (p.x + zx) / 2, y: Math.max(f.y, zy) + 1, life: 0.09,
    draw(c, _W, cam) {
      c.save(); c.globalCompositeOperation = 'lighter';
      c.strokeStyle = cor; c.lineWidth = 2; c.beginPath(); c.moveTo(Math.round(p.x - cam), Math.round(p.y - p.h)); c.lineTo(Math.round(zx - cam), Math.round(zy - zh)); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.beginPath(); c.moveTo(Math.round(p.x - cam), Math.round(p.y - p.h)); c.lineTo(Math.round(zx - cam), Math.round(zy - zh)); c.stroke();
      c.restore();
    },
  });
}

// ---------------- Tambor Relâmpago (spU): 6 tiros em leque, um a cada 0,1 s ----------------
const tambor: KitHook = {
  start(_w, f, r) { r.zeN = 0; r.zeAcertos = 0; zst(f).tiros = 0; },
  tick(w, f, r) {
    const t0 = r.ms[0] / 1000, base = kitBase(w, f) * r.mul;
    while (r.zeN < 6 && r.t >= t0 + r.zeN * 0.1) {
      const i = r.zeN++, p = cano(w, f), vy = (i - 2.5) * 24; // leque: de cima pra baixo na faixa
      bala(w, f, base, p.x, p.y, { m: 0.7, fx: ['push'], vx: f.face * SPD, vy, h: p.h, life: 0.8, crit: tiro(f), onHit: () => { r.zeAcertos++; } });
      w.shake = Math.max(w.shake, 0.06);
    }
  },
  end(w, f, r) { if (r.zeAcertos) { statMax(f, 'tamborMax', r.zeAcertos); logMv(w, 'e:tambor'); } },
};

// ---------------- Bala Ricochete (spI): um tiro que pula de zumbi em zumbi ----------------
const ricochete: KitHook = {
  active(w, f, r) {
    const p = cano(w, f), base = kitBase(w, f) * r.mul, saltos = escolha(f, 4) === 'a' ? 8 : 5;
    // mira no mais perto à frente (na tela); sem ninguém, sai reto
    let tg: Zombie | null = null, bd = 1e9;
    for (const z of aliveZ(w)) {
      if (z.state === 'boom' || z.down || z.x < w.cam || z.x > w.cam + w.W || (z.x - f.x) * f.face < -6) continue;
      const d = Math.abs(z.x - f.x) + 2 * Math.abs(z.y - f.y);
      if (d < bd) { bd = d; tg = z; }
    }
    let vx = f.face * SPD, vy = 0;
    if (tg) { const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy) || 1; vx = (dx / d) * SPD; vy = (dy / d) * SPD; }
    const B = bala(w, f, base, p.x, p.y, {
      m: 1.4, fx: ['knock'], vx, vy, h: p.h, life: 0.9, ric: saltos, ricMul: escolha(f, 4) === 'b' ? 1.2 : 1, crit: tiro(f),
      onHit: (W, _z, n) => { statMax(f, 'ricocheteMax', n); if (n >= 5) logMv(W, 'e:ricochete5'); },
    });
    if (tg) B.th = (tg.z || 0) + tg.K.top * 0.5;
    logMv(w, 'e:ricocheteTiro');
  },
};

// ---------------- Sol a Pino (spO): escurece, marca todos na tela e derruba um por um ----------------
const sol: KitHook = {
  active(w, f, r) {
    r.loopFi = 4; // o ativo longo repete só os quadros de tiro (4..9), sem tirar o chapéu de novo
    const base = kitBase(w, f) * r.mul, max = escolha(f, 5) === 'a' ? 20 : 12, crit = escolha(f, 5) === 'b', k0 = w.kills;
    const alvos = aliveZ(w).filter((z) => z.state !== 'boom' && z.x > w.cam - 4 && z.x < w.cam + w.W + 4)
      .sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x)).slice(0, max);
    const life = r.ms[1] / 1000 + 0.3, T0 = 0.8, passo = Math.min(0.16, Math.max(0.06, (life - T0 - 0.3) / Math.max(1, alvos.length)));
    w.fx('bubble', 'O SOL TÁ A PINO...', f.x + f.face * 30, f.y - 100);
    // o tempo "para": quem está na mira fica lento até levar o tiro
    for (const z of alvos) applyStatus(w, z, 'slow', T0 + passo * alvos.length + 0.4, f);
    const miras: KZone[] = alvos.map((z, i) => addZone(w, {
      kind: 'ze_mira', by: f, x: z.x, y: z.y, zy: 1.5, life, alvo: z, ini: 0.12 + i * 0.05,
      tick(_W, Z) { const a = Z.alvo as Zombie; if (a.dead) { Z.t = Z.life; return; } Z.x = a.x; Z.y = a.y; },
      draw(c, W, cam, Z) {
        if (Z.t < Z.ini) return;
        const a = Z.alvo as Zombie, x = Math.round(Z.x - cam), y = Math.round(Z.y - (a.z || 0) - a.K.top * 0.6);
        const g = Math.min(1, (Z.t - Z.ini) / 0.15), rr = Math.round(14 - g * 6), on = Math.floor(W.clock * 10) % 2 === 0;
        c.save();
        c.fillStyle = '#170b1c'; c.fillRect(x - rr - 1, y - 1, rr * 2 + 3, 3); c.fillRect(x - 1, y - rr - 1, 3, rr * 2 + 3);
        c.fillStyle = on ? '#ff3a3a' : '#ffd23f';
        c.fillRect(x - rr, y, rr - 3, 1); c.fillRect(x + 4, y, rr - 3, 1); c.fillRect(x, y - rr, 1, rr - 3); c.fillRect(x, y + 4, 1, rr - 3);
        c.strokeStyle = c.fillStyle; c.lineWidth = 1; c.beginPath(); c.arc(x + 0.5, y + 0.5, rr - 2, 0, Math.PI * 2); c.stroke();
        c.restore();
      },
    }));
    addZone(w, {
      kind: 'ze_sol', by: f, x: f.x, y: f.y, life, flat: true, idx: 0,
      tick(W, Z) {
        while (Z.idx < alvos.length && Z.t >= T0 + Z.idx * passo) {
          const i = Z.idx++, z = alvos[i];
          endZone(W, miras[i]);
          if (z.dead || z.state === 'boom') continue;
          const c2 = crit || tiro(f), dir = (Math.sign(z.x - f.x) || f.face) as 1 | -1;
          f.face = dir;
          risco(W, f, z, c2 ? '#ff5a3a' : '#ffd23f');
          if (c2) critTag(W, z);
          kitStrike(W, f, z, { m: 1.6 * (c2 ? 1.5 : 1), fx: c2 ? ['knock', 'crit'] : ['knock'], elem: true, heavy: true }, dir, base, 'proj');
          spawnFx(W, 'hitspark', z.x, z.y - (z.z || 0) - z.K.top * 0.5, dir, { cor: '#ff7a1e' }, 24, true);
          W.shake = Math.max(W.shake, 0.1);
          stat(f, 'tiroHit');
          if (z.boss) { statMax(f, 'solChefe', 1); logMv(W, 'e:solChefe'); }
        }
      },
      draw(c, W, _cam, Z) {
        // tela inteira no tom do sol do meio-dia: chão escurecido e quente, sol estourando no alto
        const a = Math.min(1, Z.t / 0.25, (Z.life - Z.t) / 0.25);
        if (a <= 0) return;
        c.save();
        c.globalAlpha = 0.5 * a; c.fillStyle = '#2a1206'; c.fillRect(0, 0, W.W, W.H);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.16 * a; c.fillStyle = '#ff9a2a'; c.fillRect(0, 0, W.W, W.H);
        c.globalAlpha = a; const sx = Math.round(W.W / 2), sy = 26, R = 13 + Math.sin(W.clock * 6) * 1;
        c.fillStyle = '#ff8a1e'; for (let i = 0; i < 12; i++) { const an = i * (Math.PI / 6) + W.clock * 0.6, L = i % 2 ? 9 : 16; c.save(); c.translate(sx, sy); c.rotate(an); c.fillRect(R + 2, -1, L, 2); c.restore(); }
        c.fillStyle = '#ffc040'; c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff0a0'; c.beginPath(); c.arc(sx - 2, sy - 2, R * 0.7, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(sx - 4, sy - 4, R * 0.3, 0, Math.PI * 2); c.fill();
        c.restore();
      },
      end(W) { for (const m of miras) endZone(W, m); const n = W.kills - k0; if (n > 0) { statMax(f, 'solAbates', n); logMv(W, 'e:solAbates'); } },
    });
    logMv(w, 'e:solAPino');
  },
};

// ---------------- Chute e tiro (→J): dois tiros no zumbi que voa ----------------
const tiroNoAr: KitHook = {
  start(_w, _f, r) { r.zeAlvo = r.held; r.zeTiro = false; },
  tick(w, f, r) {
    const z = r.zeAlvo as Zombie | null;
    if (r.zeTiro || !z || r.held || f.fi < 4) return;
    r.zeTiro = true;
    if (z.dead) return;
    const base = kitBase(w, f), dir = (Math.sign(z.x - f.x) || f.face) as 1 | -1;
    for (let k = 0; k < 2; k++) {
      const c2 = tiro(f);
      if (c2) critTag(w, z);
      kitStrike(w, f, z, { m: 0.5 * (c2 ? 2 : 1), fx: k ? ['knock'] : ['push'], elem: true }, dir, base, 'proj');
      stat(f, 'tiroHit');
      if (z.dead) break;
    }
    risco(w, f, z);
    spawnFx(w, 'hitspark', z.x, z.y - (z.z || 0) - z.K.top * 0.5, dir, { cor: '#ffd23f' }, 24, true);
    logMv(w, 'e:tiroNoAr');
  },
};

export const ZE_HOOKS: Record<string, KitHook> = { zeTambor: tambor, zeRicochete: ricochete, zeSol: sol, zeTiroNoAr: tiroNoAr };

// ---------------- passiva e variantes ----------------
const ehTiro = (def: MoveDef) => !!def.tags?.includes('tiro');

export const ZE_CHAR: CharHooks = {
  /** Mão rápida: cada acerto de tiro do Basic/carga/rolamento conta no tambor; o 6º sai com dano dobrado. Carga nv 2 manda longe. */
  hits(f: Fighter, def: MoveDef, hs: HitEv[], lvl?: 1 | 2): HitEv[] {
    if (!ehTiro(def) || !hs.length) return hs;
    return hs.map((h) => {
      let o = h;
      if (def.slot === 'charge' && lvl === 2 && !o.fx.includes('farCharge')) o = { ...o, fx: [...o.fx, 'farCharge'] };
      if (tiro(f)) o = { ...o, m: o.m * 2, heavy: true, fx: [...o.fx, 'crit'] };
      return o;
    });
  },
  moveStart(w, f, r: KRun) {
    if (ehTiro(r.def) && r.hits.some((h) => h.fx.includes('crit'))) w.fx('tag', 'MÃO RÁPIDA!', f.x + f.face * 20, f.y - 96);
  },
  onStrike(_w, f, _z, _dmg, r, src) {
    if (src === 'melee' && r && ehTiro(r.def)) stat(f, 'tiroHit');
  },
  tick(w, f) {
    // nó 2B: atira enquanto salta pra trás (um tiro pra frente no começo do pulo)
    const S = zst(f), dodging = !!f.dodge;
    if (dodging && !S.dodge && escolha(f, 2) === 'b') {
      const p = cano(w, f);
      bala(w, f, kitBase(w, f), p.x, p.y, { m: 0.7, fx: ['push'], vx: f.face * SPD, vy: 0, h: p.h, life: 0.7, crit: tiro(f) });
      logMv(w, 'e:recuoTiro');
    }
    S.dodge = dodging;
  },
};
