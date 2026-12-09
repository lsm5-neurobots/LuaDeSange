// Ganchos do kit do TICO-9 (RECRUTAS-NOVOS.md, ficha TICO-9): Punho Foguete (Unique) e Punho Foguete Duplo (U) com o
// antebraço voando de verdade (zona desenhada no canvas, o rig mostra o braço faltando enquanto ele voa), feixe do Canhão
// Fotônico (I) atravessando a tela (o dano vem do HitEv com tick nos dados; aqui só o desenho que segue a boca do cano),
// Sobrecarga: Chuva de Mísseis (O) marcando até 8 alvos, passiva Bateria e as variantes A/B que os dados não cobrem.
// Tudo procedural (sem FX novo no fx.js): mira, punho, feixe e mísseis são desenhados aqui em coordenadas lógicas.
import { aliveZ, rnd, RS, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, kitStrike, type KRun } from '../kit';
import { logMv } from '../moveset';
import { addZone, explodeAt, projNow, type KZone } from '../proj';
import { applyStatus } from '../status';
import { anchorPt } from '../artfx';
import type { CharHooks, KitHook } from './types';

const OUT = '#170b1c';
/** Cores do modelo de arma equipado: [brilho, energia, escuro] + cor de detalhe do punho. */
function paleta(f: Fighter): { en: [string, string, string]; acc: string } {
  switch (f.m.modelo) {
    case 'faisca': return { en: ['#ffffff', '#6aa8ff', '#4a3aff'], acc: '#d08040' };
    case 'lamina': return { en: ['#ffffff', '#3affb0', '#10a070'], acc: '#7affc8' };
    case 'lunar': return { en: ['#ffffff', '#ff3a5a', '#a0102a'], acc: '#ff6a6a' };
    default: return { en: ['#ffffff', '#3ad8ff', '#1a6ab8'], acc: '#ee741c' };
  }
}
const cnt = (f: Fighter, k: string, n = 1) => { (f as any)[k] = ((f as any)[k] ?? 0) + n; };
const maxOf = (f: Fighter, k: string, n: number) => { (f as any)[k] = Math.max((f as any)[k] ?? 0, n); };

// ---------------- Punho Foguete ----------------
/** Retângulo espelhado pelo lado em que o punho voa (x0 medido a partir do centro, rumo ao voo). */
function rr(c: CanvasRenderingContext2D, x: number, y: number, dir: number, x0: number, y0: number, w: number, h: number, col: string): void {
  c.fillStyle = col;
  c.fillRect(dir > 0 ? x + x0 : x - x0 - w, y + y0, w, h);
}
/** Antebraço-foguete: placa branca, faixa laranja, punho de junta, chama atrás (pisca). `back` = voltando (chama na frente). */
function drawPunho(c: CanvasRenderingContext2D, W: World, x: number, y: number, dir: number, back: boolean, acc: string): void {
  x = Math.round(x); y = Math.round(y);
  const fl = Math.floor(W.clock * 20) % 2, d = back ? -dir : dir; // a chama sempre sai do lado do encaixe (atrás do voo)
  // chama
  rr(c, x, y, d, -14 - fl * 2, -2, 6 + fl * 2, 4, '#ff5a1e');
  rr(c, x, y, d, -11 - fl, -1, 5 + fl, 2, '#ffd23f');
  rr(c, x, y, d, -9, -1, 2, 2, '#ffffff');
  // contorno
  rr(c, x, y, dir, -8, -4, 16, 8, OUT);
  // antebraço (placa) e faixa
  rr(c, x, y, dir, -7, -3, 8, 6, '#d8d4ca');
  rr(c, x, y, dir, -7, 1, 8, 2, '#9a968c');
  rr(c, x, y, dir, -7, -3, 8, 1, '#fffbf0');
  rr(c, x, y, dir, -4, -3, 2, 6, acc);
  rr(c, x, y, dir, -8, -2, 1, 4, '#4c5266');
  // punho
  rr(c, x, y, dir, 1, -3, 6, 6, '#5c6276');
  rr(c, x, y, dir, 1, 1, 6, 2, '#363a4a');
  rr(c, x, y, dir, 2, -3, 4, 1, '#8a90a4');
  rr(c, x, y, dir, 6, -2, 1, 1, '#363a4a'); rr(c, x, y, dir, 6, 0, 1, 1, '#363a4a');
}

interface PunhoOpts { dy: number; delay: number; flight: number; range: number; m: number; boom: boolean; fx: ('push' | 'knock')[] }
function lancarPunho(w: World, f: Fighter, r: KRun, o: PunhoOpts): KZone {
  const tip = anchorPt(w, f, 'tip'), base = kitBase(w, f) * r.mul, dir = f.face, pal = paleta(f);
  const x0 = f.face > 0 ? Math.max(tip.x, f.x + 6) : Math.min(tip.x, f.x - 6), h = Math.max(14, f.y - tip.y + o.dy);
  return addZone(w, {
    kind: 'tico_punho', by: f, x: x0, y: f.y, life: o.delay + o.flight, h, zy: 1, dir, hit: new Set<number>(), back: false, turnX: x0, gone: false,
    tick(W, Z) {
      const t = Z.t - o.delay;
      if (t < 0) { Z.x = f.x + dir * 8; Z.y = f.y; return; }
      const k = t / o.flight;
      if (!Z.back && (k >= 0.5 || Z.gone)) { Z.back = true; Z.turnX = Z.x; (Z.hit as Set<number>).clear(); }
      if (!Z.back) { const e = 1 - (1 - k * 2) ** 2; Z.x = x0 + dir * o.range * e; }
      else { const e = Math.min(1, Math.max(0, (k - 0.5) * 2)) ** 2, home = f.x + dir * 10; Z.x = Z.turnX + (home - Z.turnX) * e; Z.y += (f.y - Z.y) * Math.min(1, e); }
      for (const z of aliveZ(W)) {
        if (z.state === 'boom' || z.state === 'grabbed' || (Z.hit as Set<number>).has(z.uid)) continue;
        if (Math.abs(z.x - Z.x) > 7 + z.K.w / 2 || Math.abs(z.y - Z.y) > (z.boss ? 20 : 14) || (z.z || 0) > 40) continue;
        (Z.hit as Set<number>).add(z.uid);
        if (o.boom && !Z.back && !Z.gone) {
          Z.gone = true;
          explodeAt(W, f, Z.x, Z.y, { r: 30, m: o.m * 1.4, fx: ['knock'] }, base, dir);
          logMv(W, 'e:punhoExplode');
        } else kitStrike(W, f, z, { m: o.m, fx: Z.back ? ['push'] : o.fx }, (Z.back ? -dir : dir) as 1 | -1, base, 'proj');
        cnt(f, 'punhoHit');
        logMv(W, 'e:punhoHit');
      }
    },
    draw(c, W, cam, Z) {
      if (Z.t < o.delay) return;
      drawPunho(c, W, Z.x - cam, Z.y - Z.h, Z.dir, !!Z.back, pal.acc);
    },
  });
}

/** Unique: um punho (nó 1A: 50% mais longe · nó 1B: explode no 1º zumbi e volta). */
const punho: KitHook = {
  active(w, f, r) {
    const e = escolha(f, 1);
    lancarPunho(w, f, r, { dy: 0, delay: 0, flight: 0.42, range: e === 'a' ? 165 : 110, m: 1.2, boom: e === 'b', fx: ['knock'] });
    w.fx('tag', 'PUNHO FOGUETE!', f.x + f.face * 20, f.y - 92);
    logMv(w, 'e:punhoFoguete');
  },
};
/** Especial U: os dois antebraços (o de trás sai um pouco depois e mais baixo), atravessam a faixa e voltam. */
const punhoDuplo: KitHook = {
  active(w, f, r) {
    lancarPunho(w, f, r, { dy: 0, delay: 0, flight: 0.56, range: 190, m: 1.5, boom: false, fx: ['knock'] });
    lancarPunho(w, f, r, { dy: -5, delay: 0.06, flight: 0.5, range: 175, m: 1.5, boom: false, fx: ['knock'] });
    logMv(w, 'e:punhoDuplo');
  },
};

// ---------------- Canhão Fotônico ----------------
/** O feixe que a arte desenha até a borda do quadro continua aqui até a borda da tela, seguindo a boca do cano. */
const fotonico: KitHook = {
  active(w, f, r) {
    const pal = paleta(f), wide = escolha(f, 4) === 'b';
    w.shake = Math.max(w.shake, 0.25);
    addZone(w, {
      kind: 'tico_feixe', by: f, x: f.x, y: f.y, life: r.ms[1] / 1000, h: 30, zy: 2, dir: f.face, cT: 0,
      tick(W, Z, dt) {
        if (f.mv !== r || f.down) { Z.t = Z.life; return; } // golpe interrompido: o feixe some
        const tip = anchorPt(W, f, 'tip', true);
        Z.x = tip.x; Z.y = f.y; Z.h = f.y - tip.y; Z.dir = f.face;
        W.shake = Math.max(W.shake, 0.06);
        Z.cT -= dt;
        if (Z.cT <= 0) { // quantos o feixe pega agora (desafio "feixe que pega 5")
          Z.cT = 0.12;
          const tol = wide ? 30 : 18;
          const n = aliveZ(W).filter((z) => !z.down && z.state !== 'boom' && (z.x - f.x) * f.face > -6 && Math.abs(z.y - f.y) < tol && z.x > W.cam - 10 && z.x < W.cam + W.W + 10).length;
          maxOf(f, 'feixeMax', n);
        }
      },
      draw(c, W, cam, Z) {
        const x = Math.round(Z.x - cam), y = Math.round(Z.y - Z.h), end = Z.dir > 0 ? W.W + 4 : -4, x0 = Math.min(x, end), L = Math.abs(end - x);
        const k = 1 / RS, pulse = Math.sin(W.clock * 40) * 0.8, fade = Math.min(1, (Z.life - Z.t) / 0.15);
        const wo = Math.max(4, ((wide ? 24 : 18) * k + pulse) * fade), wm = wo * 0.68, wc = wo * 0.32;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = pal.en[2]; c.fillRect(x0, Math.round(y - wo / 2), L, Math.round(wo));
        c.fillStyle = pal.en[1]; c.fillRect(x0, Math.round(y - wm / 2), L, Math.round(wm));
        c.fillStyle = pal.en[0]; c.fillRect(x0, Math.round(y - wc / 2), L, Math.max(1, Math.round(wc)));
        // ondas correndo pelo feixe
        const sp = Math.floor(W.clock * 220) % 24;
        c.fillStyle = pal.en[1];
        for (let s = sp; s < L; s += 24) { const xx = Z.dir > 0 ? x + s : x - s; c.fillRect(xx - 2, Math.round(y - wo / 2 - 1), 4, 1); c.fillRect(xx + 6, Math.round(y + wo / 2), 4, 1); }
        // clarão na boca do cano
        const r0 = Math.round(wo * 0.7);
        c.fillStyle = pal.en[1]; c.fillRect(x - r0, y - r0, r0 * 2, r0 * 2);
        c.fillStyle = pal.en[0]; c.fillRect(x - Math.round(r0 / 2), y - Math.round(r0 / 2), r0, r0);
        c.restore();
      },
    });
    logMv(w, 'e:fotonico');
  },
};

// ---------------- Sobrecarga: Chuva de Mísseis ----------------
const misseis: KitHook = {
  active(w, f, r) {
    const n = escolha(f, 5) === 'a' ? 12 : 8, burn = escolha(f, 5) === 'b', base = kitBase(w, f) * r.mul, dir = f.face, k0 = w.kills;
    const vivos = aliveZ(w).filter((z) => !z.dead && z.state !== 'boom' && z.x > w.cam - 10 && z.x < w.cam + w.W + 10)
      .sort((a, b) => Math.abs(a.x - f.x) + 2 * Math.abs(a.y - f.y) - (Math.abs(b.x - f.x) + 2 * Math.abs(b.y - f.y)));
    const alvos = vivos.slice(0, 8);
    w.fx('bubble', alvos.length ? `ALVOS: ${alvos.length}!` : 'VARRENDO ÁREA!', f.x + f.face * 30, f.y - 96);
    let vivas = n;
    for (let i = 0; i < n; i++) {
      const tg: Zombie | null = alvos.length ? alvos[i % alvos.length] : null;
      const delay = 0.22 + i * 0.07 + (i >= alvos.length && alvos.length ? 0.12 : 0), fall = 0.32;
      const x = tg ? tg.x : f.x + dir * (40 + rnd() * 140), y = tg ? tg.y : 150 + rnd() * 50;
      addZone(w, {
        kind: 'tico_missil', by: f, x, y, life: delay + fall, tg, dlay: delay, fall, flat: false, zy: 0.5, sx: (rnd() - 0.5) * 30,
        tick(W, Z) { const z = Z.tg as Zombie | null; if (z && !z.dead && Z.t < Z.dlay + Z.fall * 0.7) { Z.x = z.x; Z.y = z.y; } },
        draw(c, W, cam, Z) {
          const x = Math.round(Z.x - cam), y = Math.round(Z.y);
          // mira piscando no alvo
          if (Math.floor(W.clock * 12) % 2 || Z.t > Z.dlay) {
            c.fillStyle = '#ff3b3b';
            c.fillRect(x - 7, y - 2, 4, 1); c.fillRect(x + 3, y - 2, 4, 1); c.fillRect(x - 7, y + 2, 4, 1); c.fillRect(x + 3, y + 2, 4, 1);
            c.fillRect(x - 7, y - 2, 1, 5); c.fillRect(x + 6, y - 2, 1, 5);
            c.fillStyle = '#ffd0d0'; c.fillRect(x - 1, y, 2, 1);
          }
          if (Z.t < Z.dlay) return;
          // míssil caindo de cima, levemente inclinado, com chama e fumaça atrás
          const k = Math.min(1, (Z.t - Z.dlay) / Z.fall), hz = (1 - k) * 150, mx = Math.round(x + Z.sx * (1 - k)), my = Math.round(y - 6 - hz);
          c.fillStyle = 'rgba(200,190,220,.55)'; for (let j = 1; j < 4; j++) c.fillRect(mx - 2 + Math.round(Z.sx * 0.04 * j), my - 9 - j * 6, 4, 5);
          c.fillStyle = '#ff5a1e'; c.fillRect(mx - 1, my - 9, 3, 4); c.fillStyle = '#ffd23f'; c.fillRect(mx, my - 8, 1, 3);
          c.fillStyle = OUT; c.fillRect(mx - 2, my - 6, 5, 9);
          c.fillStyle = '#e8e4dc'; c.fillRect(mx - 1, my - 5, 3, 6);
          c.fillStyle = '#a8a49c'; c.fillRect(mx + 1, my - 5, 1, 6);
          c.fillStyle = '#ff3b3b'; c.fillRect(mx - 1, my + 1, 3, 2); c.fillRect(mx - 2, my - 5, 1, 2); c.fillRect(mx + 2, my - 5, 1, 2);
        },
        end(W, Z) {
          explodeAt(W, f, Z.x, Z.y, { r: 24, m: 1.3, fx: burn ? ['knock', 'burn'] : ['knock'] }, base, dir);
          if (--vivas === 0) { const ab = W.kills - k0; if (ab > 0) maxOf(f, 'misseisAbates', ab); logMv(W, 'e:misseisFim'); }
        },
      });
    }
    logMv(w, 'e:misseis');
  },
};

export const TICO_HOOKS: Record<string, KitHook> = { punho, punhoDuplo, fotonico, misseis };

// ---------------- passiva Bateria e variante da esquiva ----------------
/** Estado próprio do TICO-9 no lutador (fora do KState do motor). */
interface TState { hp: number; sp: number; dodge: boolean }
const tst = (f: Fighter): TState => ((f as any)._tico ??= { hp: f.hp, sp: f.sp, dodge: false }) as TState;
const isSp = (r: KRun | null | undefined) => !!r && (r.slot === 'spU' || r.slot === 'spI' || r.slot === 'spO');

export const TICO_CHAR: CharHooks = {
  tick(w, f) {
    const S = tst(f);
    // Bateria: o dano recebido recarrega o Focus (+4 a cada 10% da vida máxima perdida)
    if (f.hp < S.hp && !f.down) {
      const ganho = ((S.hp - f.hp) / Math.max(1, f.maxhp)) * 40;
      f.sp = Math.min(100, f.sp + ganho);
      if (ganho >= 2) { w.fx('tag', 'BATERIA +' + Math.round(ganho), f.x, f.y - 92); logMv(w, 'e:bateria'); }
    }
    S.hp = f.hp; S.sp = f.sp;
    // nó 2B: a chama do Propulsor queima quem estava em volta na saída
    const dodging = !!f.dodge;
    if (dodging && !S.dodge && escolha(f, 2) === 'b') {
      const base = kitBase(w, f);
      for (const z of aliveZ(w)) {
        if (z.down || z.state === 'boom' || Math.hypot(z.x - f.x, (z.y - f.y) * 2) > 28 + z.K.w / 2) continue;
        kitStrike(w, f, z, { m: 0.4, fx: [] }, (Math.sign(z.x - f.x) || f.face) as 1 | -1, base, 'proj');
        if (!z.dead) applyStatus(w, z, 'burn', 2, f);
      }
      logMv(w, 'e:propulsorChama');
    }
    S.dodge = dodging;
  },
  onStrike(_w, f, _z, _dmg, _r, src) {
    const sp = projNow.p?.def.sprite;
    if (src === 'proj' && (sp === 'tiro' || sp === 'feixe')) cnt(f, 'tiroHit'); // desafio "60 acertos de tiro"
  },
};
