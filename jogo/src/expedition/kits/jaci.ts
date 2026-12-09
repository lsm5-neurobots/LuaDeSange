// Ganchos do kit da Jaci Flecha (RECRUTAS-NOVOS.md): flechas desenhadas em pixel (sem FX no pacote), carga nível 2 que
// atravessa mais, Chuva de Flechas (área em volta do alvo), Flecha Sagrada da Lua (flecha gigante de luz que corre a faixa e
// purifica), passiva Olho de Jaci (acerto de longe = crítico) e variantes A/B que os dados não cobrem.
import type { ProjDef } from '../../data/elenco/types';
import { aliveZ, rnd, spawnFx, type Fighter, type World, type Zombie } from '../world';
import { damageZ } from '../combat';
import { escolha, kitBase, kitStrike, nearTarget, type KRun } from '../kit';
import { animsOf, logMv } from '../moveset';
import { addZone, freshProj, liveProj, projNow, spawnProjAt, type KProj } from '../proj';
import type { CharHooks, KitHook } from './types';

const SPRITES = ['flecha', 'flechaPerf', 'flechaChuva'] as const;
const isMine = (p: KProj, f: Fighter) => p.by === f && (SPRITES as readonly string[]).includes(p.def.sprite);
const modelo = (f: Fighter): string => String((f.m as any).modelo ?? 'escola');
const cnt = (f: Fighter, k: string, n = 1) => { (f as any)[k] = ((f as any)[k] ?? 0) + n; };
const cntMax = (f: Fighter, k: string, n: number) => { (f as any)[k] = Math.max((f as any)[k] ?? 0, n); };
const okZ = (z: Zombie) => !z.dead && z.state !== 'boom';

/** Distância a partir da qual a flecha é crítica (Olho de Jaci). */
const LONGE = 110;

/** Cores por modelo de arco: [haste, ponta, pena 1, pena 2]. */
const COR: Record<string, [string, string, string, string]> = {
  escola: ['#c9a466', '#d8dce6', '#3b6fd8', '#f2f2f2'],
  pupunha: ['#8a5a32', '#e8e0c8', '#d8382e', '#ffd23f'],
  faisca: ['#c9a466', '#ff9a4a', '#3bd8ff', '#f2f2f2'],
  jaci: ['#dfe6f2', '#ff3b55', '#ff3b55', '#f6f0ff'],
};

/** Estado próprio da Jaci no lutador. */
interface JState { dodge: boolean; dodgeT: number; tagT: number }
const jst = (f: Fighter): JState => ((f as any)._jaci ??= { dodge: false, dodgeT: 0, tagT: 0 }) as JState;

// ---------------- desenho das flechas ----------------
/** Flecha em pixel: linha da haste pelo ângulo do voo, ponta, penas e rastro. len = comprimento. */
function drawArrow(c: CanvasRenderingContext2D, x: number, y: number, ang: number, len: number, cor: [string, string, string, string], glow = false): void {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const px = (t: number, o: number, col: string, s = 1) => { c.fillStyle = col; c.fillRect(Math.round(x + dx * t - dy * o), Math.round(y + dy * t + dx * o), s, s); };
  if (glow) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let t = -len - 10; t < -len + 2; t += 2) px(t, 0, 'rgba(255,90,110,.35)', 2);
    c.restore();
  }
  for (let t = -len; t <= 0; t++) { px(t, -1, '#170b1c'); px(t, 1, '#170b1c'); }
  for (let t = -len; t <= 0; t++) px(t, 0, cor[0]);
  // ponta (losango)
  for (let t = 1; t <= 4; t++) { const w = t < 3 ? 1 : 0; for (let o = -w; o <= w; o++) px(t, o, cor[1]); }
  px(5, 0, '#170b1c');
  // penas
  for (let t = -len; t < -len + 4; t++) { px(t, -2, cor[2]); px(t, 2, cor[3]); px(t - 1, -3, '#170b1c'); px(t - 1, 3, '#170b1c'); }
}

/** Uma zona por mundo que desenha todas as flechas da Jaci (o projétil fica invisível: '-' no cache do projFx). */
function ensureDrawer(w: World, f: Fighter): void {
  const C = ((w as any)._pfx ??= new Map<string, string>()) as Map<string, string>;
  for (const s of SPRITES) if (C.get('jaci|' + s) !== '-') C.set('jaci|' + s, '-');
  const W = w as any;
  if (W._jaciDraw?.on) return;
  W._jaciDraw = addZone(w, {
    kind: 'jaci_flechas', by: f, x: f.x, y: 999, life: Infinity,
    draw(c, Wd, cam) {
      for (const p of liveProj(Wd)) {
        if (p.by.m.charId !== 'jaci' || !(SPRITES as readonly string[]).includes(p.def.sprite)) continue;
        const cor = COR[modelo(p.by)] ?? COR.escola;
        const x = p.x - cam, y = p.y - p.z;
        // sombra no chão
        c.fillStyle = 'rgba(23,11,28,.35)'; c.fillRect(Math.round(x - 5), Math.round(p.y), 10, 1);
        if (p.def.sprite === 'flechaChuva') { drawArrow(c, x, y, Math.PI / 2 - p.dir * 0.25, 12, cor); continue; }
        const vx = p.vx || p.dir, vz = p.def.kind === 'arco' ? -p.vz : 0;
        const ang = Math.atan2(vz, vx);
        const big = p.def.sprite === 'flechaPerf';
        drawArrow(c, x, y, ang, big ? 22 : 14, cor, big || modelo(p.by) === 'jaci');
        if (big) { // rastro de vento da Perfurante
          c.fillStyle = 'rgba(255,255,255,.5)';
          for (let k = 0; k < 3; k++) c.fillRect(Math.round(x - p.dir * (28 + k * 9)), Math.round(y - 4 + k * 4), p.dir * -6, 1);
        }
        if (modelo(p.by) === 'faisca' && Math.floor(Wd.clock * 20) % 2) { c.fillStyle = '#9af6ff'; c.fillRect(Math.round(x + rnd() * 6 - 3), Math.round(y - 3 + rnd() * 6), 1, 1); }
      }
    },
  });
}

/** Flecha cravada no chão depois da chuva (some em 0,6 s). */
function cravada(w: World, f: Fighter, x: number, y: number): void {
  const cor = COR[modelo(f)] ?? COR.escola, tilt = (rnd() - 0.5) * 0.5;
  addZone(w, {
    kind: 'jaci_cravada', by: f, x, y, life: 0.6,
    draw(c, _W, cam, Z) { if (Z.t > 0.45 && Math.floor(Z.t * 20) % 2) return; drawArrow(c, Z.x - cam, Z.y - 2, Math.PI / 2 + tilt, 9, cor); },
  });
}

// ---------------- Chuva de Flechas (spI) ----------------
const CHUVA: ProjDef = { kind: 'chuva', vx: 300, life: 1, r: 9, m: 0.6, fx: ['push'], sprite: 'flechaChuva' };
const CHUVA_LENTA: ProjDef = { ...CHUVA, fx: ['push', 'slow'] };

const chuvaFlechas: KitHook = {
  active(w, f, r) {
    r.loopFi = Math.max(0, ((animsOf(w, f) as any)[r.an]?.n ?? 1) - 1);
    const big = escolha(f, 4) === 'a', lenta = escolha(f, 4) === 'b';
    const rx = big ? 75 : 50, ry = big ? 22 : 15;
    const tg = nearTarget(w, f, 320, true);
    const cx = tg ? tg.x : f.x + f.face * 90, cy = tg ? tg.y : f.y;
    const base = kitBase(w, f) * r.mul, def = lenta ? CHUVA_LENTA : CHUVA;
    w.fx('bubble', 'CHUVA DE FLECHAS!', f.x + f.face * 30, f.y - 96);
    addZone(w, {
      kind: 'jaci_chuva', by: f, x: cx, y: cy, life: 1.5, flat: true, dropT: 0.25, rx, ry, tg,
      tick(W, Z, dt) {
        const t = Z.tg as Zombie | null;
        if (t && okZ(t)) { Z.x += Math.sign(t.x - Z.x) * Math.min(Math.abs(t.x - Z.x), 40 * dt); Z.y += Math.sign(t.y - Z.y) * Math.min(Math.abs(t.y - Z.y), 20 * dt); }
        Z.dropT -= dt;
        while (Z.dropT <= 0) {
          Z.dropT += 0.06;
          const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
          const p = spawnProjAt(W, f, def, base, Z.x + Math.cos(a) * d * Z.rx, Z.y + Math.sin(a) * d * Z.ry, f.face, { z: 130 + rnd() * 40 });
          p.dir = f.face;
        }
      },
      draw(c, W, cam, Z) { // marca no chão: elipse tracejada
        const n = 18;
        for (let i = 0; i < n; i++) {
          if ((i + Math.floor(W.clock * 10)) % 3 === 0) continue;
          const a = (i / n) * Math.PI * 2;
          c.fillStyle = i % 2 ? '#ffd23f' : '#ff7a1e';
          c.fillRect(Math.round(Z.x - cam + Math.cos(a) * Z.rx), Math.round(Z.y + Math.sin(a) * Z.ry), 2, 1);
        }
      },
    });
    logMv(w, 'e:chuvaFlechas');
  },
};

// ---------------- Flecha Sagrada da Lua (spO) ----------------
function purifica(w: World, f: Fighter, z: Zombie, lim: number): boolean {
  if (z.boss || z.dead || z.hp > z.maxhp * lim) return false;
  damageZ(w, z, z.hp + 1, 3, f);
  spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.5, f.face, undefined, 22, true);
  w.fx('tag', 'PURIFICADO!', z.x, z.y - z.K.top - 12);
  logMv(w, 'e:purificado');
  return true;
}

const flechaSagrada: KitHook = {
  active(w, f, r) {
    r.loopFi = Math.max(0, ((animsOf(w, f) as any)[r.an]?.n ?? 1) - 1);
    const volta = escolha(f, 5) === 'a', lim = escolha(f, 5) === 'b' ? 0.4 : 0.25;
    const base = kitBase(w, f) * r.mul, dir = f.face;
    const hit = new Set<number>();
    let n = 0;
    w.fx('bubble', 'FLECHA SAGRADA!', f.x + dir * 30, f.y - 100);
    w.shake = Math.max(w.shake, 4);
    addZone(w, {
      kind: 'jaci_sagrada', by: f, x: f.x + dir * 20, y: f.y, h: 34, life: volta ? 3.2 : 1.8, dir, back: false, zy: 2,
      tick(W, Z, dt) {
        Z.x += Z.dir * 330 * dt;
        const out = Z.x < W.cam - 60 || Z.x > W.cam + W.W + 60;
        if (out && volta && !Z.back) { Z.back = true; Z.dir = -Z.dir; hit.clear(); logMv(W, 'e:sagradaVolta'); }
        else if (out && (Z.back || !volta)) Z.t = Z.life;
        if (Z.back && Math.abs(Z.x - f.x) < 12) Z.t = Z.life;
        for (const z of aliveZ(W)) {
          if (!okZ(z) || hit.has(z.uid)) continue;
          if (Math.abs(z.x - Z.x) > 20 + z.K.w / 2 || Math.abs(z.y - Z.y) > (z.boss ? 24 : 16)) continue;
          hit.add(z.uid); n++;
          kitStrike(W, f, z, { m: 3, fx: ['knock'], heavy: true }, Z.dir as 1 | -1, base, 'proj');
          if (!z.dead) purifica(W, f, z, lim);
        }
      },
      draw(c, W, cam, Z) {
        const x = Math.round(Z.x - cam), y = Math.round(Z.y - Z.h), d = Z.dir as number;
        c.save(); c.globalCompositeOperation = 'lighter';
        // rastro de luz pela faixa
        for (let k = 0; k < 12; k++) {
          const tx = x - d * (30 + k * 12), a = 0.5 - k * 0.04;
          c.fillStyle = `rgba(255,70,100,${Math.max(0.05, a * 0.6)})`; c.fillRect(Math.min(tx, tx - d * 12), y - 7 + (k % 2), 12, 14 - (k % 2) * 2);
          c.fillStyle = `rgba(255,236,245,${Math.max(0.05, a)})`; c.fillRect(Math.min(tx, tx - d * 12), y - 2, 12, 4);
        }
        // haste gigante
        c.fillStyle = 'rgba(255,90,120,.75)'; c.fillRect(d > 0 ? x - 46 : x, y - 4, 46, 8);
        c.fillStyle = '#fff3f8'; c.fillRect(d > 0 ? x - 46 : x, y - 1, 46, 3);
        // ponta em meia-lua
        for (let i = 0; i < 9; i++) { const hgt = 9 - i; c.fillStyle = i < 3 ? '#ffffff' : '#ffb8cc'; c.fillRect(x + d * i - (d < 0 ? 1 : 0), y - hgt, 1, hgt * 2); }
        c.fillStyle = '#ff3b55'; c.fillRect(x + d * 9 - (d < 0 ? 1 : 0), y - 1, 1, 2);
        // penas de luz
        const tx = d > 0 ? x - 52 : x + 46;
        c.fillStyle = 'rgba(255,200,220,.8)'; c.fillRect(tx, y - 10, 6, 6); c.fillRect(tx, y + 4, 6, 6);
        // brilhos
        if (Math.floor(W.clock * 16) % 2) { c.fillStyle = '#ffffff'; c.fillRect(x - d * Math.floor(rnd() * 40), y - 9 + Math.floor(rnd() * 18), 1, 1); }
        c.restore();
      },
      end(W) { cntMax(f, 'sagradaMax', n); if (n >= 8) logMv(W, 'e:sagrada8'); },
    });
    logMv(w, 'e:flechaSagrada');
  },
};

export const JACI_HOOKS: Record<string, KitHook> = { chuvaFlechas, flechaSagrada };

// ---------------- passiva, variantes ----------------
const CARGA_NV2_FX = ['push', 'knock'] as const;

export const JACI_CHAR: CharHooks = {
  /** Olho de Jaci: flecha que acerta de longe (> 110 px de quem atirou) é crítica (×1,5; ×1,75 com o Arco de Jaci). */
  dmgMul(w, f, z, _h, _r, src) {
    const p = projNow.p;
    if (src !== 'proj' || !p || !isMine(p, f) || p.def.kind === 'chuva') return 1;
    if (Math.abs(z.x - f.x) <= LONGE) return 1;
    const S = jst(f);
    if (w.clock - S.tagT > 0.35) { S.tagT = w.clock; w.fx('tag', 'CRÍTICO!', z.x, z.y - (z.z || 0) - z.K.top - 8); }
    cnt(f, 'critLonge');
    logMv(w, 'e:olhoDeJaci');
    return modelo(f) === 'jaci' ? 1.75 : 1.5;
  },
  /** Elemento do arco nas flechas (o motor só aplica elem em acerto corpo a corpo) e contadores dos desafios. */
  onStrike(w, f, z, _dmg, _r, src) {
    if (src !== 'proj') return;
    const p = projNow.p;
    const m = modelo(f);
    if (m === 'faisca' && !z.dead) { if (!z.boss) z.stun = Math.max(z.stun, 0.25); spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.4, f.face, { cor: '#7af0ff' }, 24, true); }
    if (m === 'jaci' && !z.dead) spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.4, f.face, { cor: '#ff3b55' }, 24, true);
    if (p?.def.sprite === 'flechaPerf') { const q = p as any; q._jn = (q._jn ?? 0) + 1; cntMax(f, 'perfuranteMax', q._jn); }
    if (p?.def.sprite === 'flechaChuva') cnt(f, 'chuvaHit');
  },
  tick(w, f, dt) {
    ensureDrawer(w, f);
    const S = jst(f);
    // nó 2B: atira uma flecha no meio do mortal
    const dodging = !!f.dodge;
    if (dodging && !S.dodge && escolha(f, 2) === 'b') S.dodgeT = 0.14;
    if (S.dodgeT > 0) {
      S.dodgeT -= dt;
      if (S.dodgeT <= 0) {
        const def: ProjDef = { kind: 'reto', vx: 380, life: 0.6, r: 5, m: 1, fx: ['knock'], sprite: 'flecha' };
        spawnProjAt(w, f, def, kitBase(w, f), f.x + f.face * 14, f.y, f.face, { z: (f.z || 0) + 34 });
        logMv(w, 'e:mortalFlecha');
      }
    }
    S.dodge = dodging;
  },
  moveTick(w, f, r: KRun) {
    // carga nível 2: uma flecha só (a do meio) que atravessa mais 3 e derruba; nó 0A mantém o leque de 3
    if (r.slot === 'charge' && r.lvl === 2 && !r.jaciNv2 && r.def.spawn?.length) {
      const fresh = freshProj(w, f, r.def.spawn[0].proj);
      if (!fresh.length) return;
      r.jaciNv2 = true;
      cnt(f, 'cargaNv2');
      if (escolha(f, 0) === 'a') { logMv(w, 'e:cargaLeque'); return; }
      const keep = fresh[Math.floor(fresh.length / 2)];
      for (const p of fresh) if (p !== keep) p.on = false;
      const d0 = keep.def;
      keep.def = { ...d0, pierce: (d0.pierce ?? 0) + 3, m: d0.m * 1.25, fx: [...new Set([...d0.fx, ...CARGA_NV2_FX])], life: d0.life * 1.3 };
      keep.left = keep.def.pierce!;
      keep.y = f.y;
      logMv(w, 'e:cargaAtravessa');
    }
  },
};

