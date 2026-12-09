// Ganchos do kit do Rafa Lâmina (RECRUTAS-NOVOS.md, ficha "Rafa Lâmina"; dados em src/data/elenco/rafa.ts):
//  · Corte Lunar (spU): a lua crescente vermelha que nasce na lâmina (arte, corte:1..3) vira uma onda que corre a faixa,
//    cresce enquanto anda e atravessa todo mundo. Desenhada aqui (zona própria, pixel art assada em tempo de execução).
//  · Tornado de Três Lâminas (spI): repete os quadros do giro durante o ativo, puxa os zumbis pra dentro e desenha o
//    redemoinho no chão (as duas lâminas de energia são da arte: campo de pose `laminas`).
//  · Despertar Carmim (spO): 8 s despertado (+25% de dano, +10% de velocidade), aura vermelha e preta seguindo o Rafa e
//    todo finalizador (último corte do combo ou carga) solta um Corte Lunar.
//  · Passiva Fio da Lua: a cada 10 acertos corpo a corpo, o próximo finalizador solta uma meia-lua pequena.
//  · Variantes A/B que os dados não cobrem (n0a onda na carga nv 2, n3a/n3b ondas, n4a puxão longo, n5a/n5b despertar)
//    e o modelo de arma (cosplay +10 de alcance no combo; Lua Rubra = onda 30% maior).
import type { HitEv } from '../../data/elenco/types';
import { aliveZ, RS, type Fighter, type World, type Zombie } from '../world';
import { downHittable, escolha, healF, kitBase, kitStrike, kst, type KRun } from '../kit';
import { logMv } from '../moveset';
import { addZone, type KZone } from '../proj';
import type { CharHooks, KitHook } from './types';

/** Estado próprio do Rafa no lutador (fora do KState do motor). */
interface RState { hits: number; fio: boolean; desp: number; despK0: number; despMax: number }
const rst = (f: Fighter): RState => ((f as any)._rafa ??= { hits: 0, fio: false, desp: 0, despK0: 0, despMax: 0 }) as RState;
const stat = (f: Fighter, k: string, v: number, max = true) => { const o = f as any; o[k] = max ? Math.max(o[k] ?? 0, v) : (o[k] ?? 0) + v; };

// ---------------- onda do Corte Lunar (pixel art assada) ----------------
const PAL = { fio: '#fff2f4', rosa: '#ffa0ae', rubro: '#ff3b55', vinho: '#a8143a', escuro: '#4a0a20', preto: '#1a0810' };
const bakeCache = new Map<string, HTMLCanvasElement>();
/** Lua crescente de pé, barriga pra +x (as pontas encostam em x=0). Altura H em unidades lógicas, desenhada em pixels da tela (×RS). */
function bakeLua(H: number, v: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = H + '|' + v;
  let cv = bakeCache.get(key);
  if (cv) return cv;
  const h = (H * RS) / 2, Ro = H * 0.42 * RS, Ri = Ro * (0.36 + v * 0.05);
  const W = Math.ceil(Ro) + 6, HH = Math.ceil(h * 2) + 2;
  cv = document.createElement('canvas');
  cv.width = W; cv.height = HH;
  const g = cv.getContext('2d')!;
  const im = g.createImageData(W, HH), d = im.data;
  const put = (i: number, hex: string) => { d[i] = parseInt(hex.slice(1, 3), 16); d[i + 1] = parseInt(hex.slice(3, 5), 16); d[i + 2] = parseInt(hex.slice(5, 7), 16); d[i + 3] = 255; };
  for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
    const u = x + 0.5, vv = y + 0.5 - HH / 2;
    const e1 = Math.hypot(u / Ro, vv / h), e2 = Math.hypot(u / Ri, vv / (h * 0.97));
    if (e1 > 1 || e2 < 1) continue;
    const i = (y * W + x) * 4;
    // borda de dentro escura (preto/vinho) → rubro → rosa → fio branco na barriga
    const col = e2 < 1.08 ? PAL.preto : e2 < 1.25 ? PAL.escuro : e1 > 0.95 ? PAL.fio : e1 > 0.86 ? PAL.rosa : e1 > 0.7 ? PAL.rubro : PAL.vinho;
    put(i, col);
  }
  g.putImageData(im, 0, 0);
  bakeCache.set(key, cv);
  return cv;
}

interface OndaOpt { scale: number; m: number; dy?: number; delay?: number; mini?: boolean }
/** Solta uma onda do Corte Lunar a partir da frente do Rafa. Devolve a zona. */
function soltaOnda(w: World, f: Fighter, base: number, o: OndaOpt): KZone {
  const dir = f.face, H0 = 40 * o.scale, H1 = 70 * o.scale, sp = o.mini ? 260 : 300;
  const hit = new Set<number>();
  let n = 0;
  if (!o.mini) w.shake = Math.max(w.shake, 0.14);
  return addZone(w, {
    kind: 'rafa_onda', by: f, x: f.x + dir * 26, y: f.y + (o.dy ?? 0), life: (o.mini ? 0.55 : 0.95) + (o.delay ?? 0), H: H0, zy: 0.3, dir, wait: o.delay ?? 0,
    tick(W, Z, dt) {
      if (Z.wait > 0) { Z.wait -= dt; Z.x = f.x + dir * 26; Z.y = f.y + (o.dy ?? 0); return; }
      Z.x += dir * sp * dt;
      const k = Math.min(1, (Z.t - (o.delay ?? 0)) / ((o.mini ? 0.55 : 0.95) * 0.8));
      Z.H = H0 + (H1 - H0) * k;
      if (Z.x < W.cam - 40 || Z.x > W.cam + W.W + 40) { Z.life = 0; return; }
      for (const z of aliveZ(W)) {
        if (hit.has(z.uid) || z.state === 'boom' || z.state === 'grabbed') continue;
        if (z.down && !downHittable(W, z)) continue;
        const zw = z.K.w / 2;
        if (Math.abs(z.x - Z.x) > 9 + zw || Math.abs(z.y - Z.y) > 12 + Z.H * 0.1 || (z.z || 0) > Z.H) continue;
        hit.add(z.uid); n++;
        const h: Partial<HitEv> & { m: number; fx: HitEv['fx'] } = { m: o.m, fx: ['knock'], heavy: !o.mini, elem: true };
        kitStrike(W, f, z, h, dir, base, 'proj');
        stat(f, 'ondaHit', 1, false);
      }
    },
    draw(c, W, cam, Z) {
      if (Z.wait > 0) return;
      const H = Math.round(Z.H / 2) * 2, fi = Math.floor(W.clock * 20) % 2, cv = bakeLua(H, fi);
      const x = Z.x - cam, y = Z.y - 2;
      const fade = Math.min(1, (Z.life - Z.t) / 0.15);
      // chão riscado embaixo da onda
      c.fillStyle = PAL.escuro; c.fillRect(Math.round((x - dir * 22) * RS) / RS, y, 26 * (o.mini ? 0.5 : 1), 1);
      if (!cv) { c.fillStyle = PAL.rubro; c.fillRect(x - 3, y - H, 6, H); return; }
      const blit = (dx: number, a: number) => {
        c.save(); c.globalAlpha = a * fade;
        c.translate(Math.round((x + dx) * RS) / RS, Math.round((y - H / 2) * RS) / RS);
        if (dir < 0) c.scale(-1, 1);
        c.drawImage(cv, 0, -cv.height / RS / 2, cv.width / RS, cv.height / RS);
        c.restore();
      };
      blit(-dir * 16, 0.25); blit(-dir * 8, 0.5); blit(0, 1); // rastro
      // fagulhas pretas e vermelhas soltando da borda de trás
      for (let i = 0; i < 4; i++) {
        const s = (Math.floor(W.clock * 30) + i * 7) % 11;
        c.fillStyle = i % 2 ? PAL.preto : PAL.rubro;
        c.fillRect(x - dir * (6 + s * 2), y - H * (0.2 + 0.18 * i), 1.2, 1.2);
      }
    },
    end() {
      stat(f, 'ondaMax', n);
      if (n >= 5) logMv(w, 'e:onda5');
    },
  });
}

/** Tamanho da onda pelo modelo de arma (Lâmina da Lua Rubra: 30% maior). */
const escala = (f: Fighter) => (f.m.modelo === 'lua_rubra' ? 1.3 : 1);

// ---------------- Corte Lunar (spU) ----------------
const corteLunar: KitHook = {
  active(w, f, r) {
    const big = escolha(f, 3) === 'b', dupla = escolha(f, 3) === 'a';
    const base = kitBase(w, f) * r.mul, sc = escala(f) * (big ? 1.5 : 1), m = 2.2 * (big ? 1.5 : 1);
    soltaOnda(w, f, base, { scale: sc, m });
    if (dupla) soltaOnda(w, f, base, { scale: sc * 0.85, m: m * 0.8, delay: 0.16, dy: 4 });
    w.fx('bubble', 'CORTE LUNAR!', f.x + f.face * 30, f.y - 100);
    logMv(w, 'e:corteLunar');
  },
};

// ---------------- Tornado de Três Lâminas (spI) ----------------
const tornado: KitHook = {
  start(_w, _f, r) { r.loopFi = 1; r.pulled = new Set<number>(); },
  active(w, f, r) {
    const R = escolha(f, 4) === 'a' ? 135 : 90, dur = r.ms[1] / 1000;
    addZone(w, {
      kind: 'rafa_tornado', by: f, x: f.x, y: f.y, life: dur, zy: -0.5, flat: false,
      tick(W, Z, dt) {
        if (f.mv !== r || f.down) { Z.life = 0; return; }
        Z.x = f.x; Z.y = f.y;
        for (const z of aliveZ(W)) {
          if (z.boss || z.air || z.down || z.state === 'grabbed' || z.state === 'boom') continue;
          const dx = f.x - z.x, dy = f.y - z.y, d = Math.hypot(dx, dy * 2);
          if (d > R + z.K.w / 2 || d < 20) continue;
          z.x += Math.sign(dx) * Math.min(Math.abs(dx) - 18, 80 * dt);
          z.y += Math.sign(dy) * Math.min(Math.abs(dy), 26 * dt);
          (r.pulled as Set<number>).add(z.uid);
        }
      },
      draw(c, W, cam, Z) {
        // redemoinho vermelho e preto no chão (elipses quebradas girando)
        const x = Z.x - cam, y = Z.y, t = W.clock * 14;
        for (let ring = 0; ring < 3; ring++) {
          const rx = 22 + ring * 12, ry = 6 + ring * 3;
          for (let k = 0; k < 14; k++) {
            const a = t * (1 - ring * 0.2) + (k / 14) * Math.PI * 2;
            if ((k + ring) % 3 === 0) continue;
            c.fillStyle = ring === 1 ? PAL.preto : k % 2 ? PAL.rubro : PAL.rosa;
            c.fillRect(Math.round((x + Math.cos(a) * rx) * RS) / RS, Math.round((y + Math.sin(a) * ry - ring * 4) * RS) / RS, 1.6, 1.2);
          }
        }
        // risco do vento subindo
        c.fillStyle = PAL.vinho;
        for (let k = 0; k < 5; k++) { const a = t * 0.7 + k * 1.3; c.fillRect(x + Math.cos(a) * 30, y - 10 - ((k * 11 + Math.floor(t * 3)) % 40), 1.2, 4); }
      },
    });
    logMv(w, 'e:tornado');
  },
  tick(w, f, r) {
    // durante o ativo, o giro (quadros 1–4) se repete; o fim (5–7: sobe cortando, volta ao ombro) toca uma vez só
    if (r.t < r.aEnd && f.fi >= 5) { f.fi = 1; f.acc = 0; f.done = false; }
  },
  end(_w, f, r) { stat(f, 'tornadoMax', (r.pulled as Set<number> | undefined)?.size ?? 0); },
};

// ---------------- Despertar Carmim (spO) ----------------
function auraZona(w: World, f: Fighter, front: boolean): void {
  addZone(w, {
    kind: front ? 'rafa_auraF' : 'rafa_aura', by: f, x: f.x, y: f.y, life: 30, zy: front ? 0.5 : -0.5,
    tick(_W, Z) { if (rst(f).desp <= 0) { Z.life = 0; return; } Z.x = f.x; Z.y = f.y; },
    draw(c, W, cam, Z) {
      if (f.down) return;
      const x = Z.x - cam, y = Z.y - (f.z || 0), t = W.clock;
      if (!front) {
        // línguas de fogo vermelhas e pretas subindo em volta do corpo
        for (let k = 0; k < 9; k++) {
          const u = k / 8, bx = x - 16 + u * 32, tall = (28 + 10 * Math.sin(t * 9 + k * 1.7)) * (1 - Math.abs(u - 0.5) * 0.8), wd = 3.2;
          const dark = k % 3 === 1;
          for (let j = 0; j < 6; j++) {
            const q = j / 6, w0 = wd * (1 - q * 0.8), yy = y - q * tall, xx = bx + Math.sin(t * 7 + k + q * 3) * 1.6 * q;
            c.fillStyle = dark ? (j < 2 ? PAL.escuro : PAL.preto) : j < 2 ? PAL.rubro : j < 4 ? PAL.vinho : PAL.escuro;
            c.fillRect(Math.round((xx - w0 / 2) * RS) / RS, Math.round((yy - 2.4) * RS) / RS, w0, 2.4);
          }
        }
      } else {
        // brasas subindo por cima
        for (let k = 0; k < 6; k++) {
          const s = (t * 40 + k * 17) % 50;
          c.fillStyle = k % 2 ? PAL.rosa : PAL.preto;
          c.fillRect(Math.round((x - 14 + ((k * 23) % 28) + Math.sin(t * 5 + k) * 2) * RS) / RS, Math.round((y - 10 - s) * RS) / RS, 1.2, 1.2);
        }
      }
    },
  });
}
const despertar: KitHook = {
  active(w, f) {
    const S = rst(f), dur = escolha(f, 5) === 'a' ? 12 : 8;
    const ja = S.desp > 0;
    S.desp = dur; S.despK0 = w.kills; S.despMax = 0;
    kst(f).buff = { t: dur, dmg: 1.25, spd: 1.1 };
    if (escolha(f, 5) === 'b') healF(w, f, 0.15);
    if (!ja) { auraZona(w, f, false); auraZona(w, f, true); }
    w.fx('burst', 'DESPERTOU!', f.x, f.y - 100);
    logMv(w, 'e:despertar');
  },
};

export const RAFA_HOOKS: Record<string, KitHook> = { rafaCorteLunar: corteLunar, rafaTornado: tornado, rafaDespertar: despertar };

// ---------------- passiva, variantes e modelo ----------------
export const RAFA_CHAR: CharHooks = {
  hits(f, def, hs: HitEv[]) {
    if (def.slot === 'basic' && f.m.modelo === 'cosplay') return hs.map((h) => (h.reach ? { ...h, reach: h.reach + 10 } : h)); // prop reforçado: +10
    return hs;
  },
  onStrike(w, f, z: Zombie, _dmg, _r, src) {
    const S = rst(f);
    if (src === 'melee' && !S.fio) {
      S.hits++;
      if (S.hits >= 10) { S.fio = true; S.hits = 0; w.fx('tag', 'FIO DA LUA', f.x, f.y - 96); }
    }
    if (S.desp > 0 && z.dead && z.boss) { stat(f, 'chefeDespertado', 1); logMv(w, 'e:chefeDespertado'); }
  },
  onFinisher(w, f, r: KRun) {
    if (r.rafaOnda) return; // um finalizador solta no máximo uma onda (onFinisher roda a cada quadro de acerto)
    const S = rst(f), base = kitBase(w, f), sc = escala(f);
    if (S.desp > 0) { r.rafaOnda = true; soltaOnda(w, f, base, { scale: sc * 0.8, m: 1.4 }); logMv(w, 'e:ondaDespertar'); return; }
    if (r.slot === 'charge' && r.lvl === 2 && escolha(f, 0) === 'a') { r.rafaOnda = true; soltaOnda(w, f, base, { scale: sc * 0.6, m: 1, mini: true }); logMv(w, 'e:ondaCarga'); return; }
    if (S.fio && r.fin) { r.rafaOnda = true; S.fio = false; soltaOnda(w, f, base, { scale: sc * 0.5, m: 0.9, mini: true }); logMv(w, 'e:fioDaLua'); }
  },
  tick(w, f, dt) {
    const S = rst(f);
    if (S.desp <= 0) return;
    S.desp -= dt;
    stat(f, 'despertarAbates', w.kills - S.despK0);
    if (S.desp <= 0) { S.desp = 0; w.fx('tag', 'DESPERTAR ACABOU', f.x, f.y - 90); }
  },
  moveTick(_w, f, r: KRun) {
    // Estocada que atravessa: quantos zumbis a ponta pegou
    if (r.def.id === 'rUnique' && r.fired.every(Boolean)) { let n = 0; for (const s of r.sets) n += s.size; stat(f, 'estocadaMax', n); }
  },
};
