// Ganchos do kit da Cida Gancho (DESIGN-ELENCO.md 2.9): carrinho de supermercado (investida que recolhe zumbis e vira
// boliche), Ensacar (o zumbi vira um saco que o squad chuta), Rolamento de coleta, Rede de pesca e a dupla
// Imobiliza e Ensaca (Cida + Graça: o imobilizado pela Graça é ensacado de longe).
// FX da arte com prefixo cida_ (art-src/shared/fx.js); se ainda não existir no pacote, cai no genérico sem erro.
import { aliveF, aliveZ, clampY, spawnFx, type ExtraActor, type Fighter, type World, type Zombie } from '../world';
import { dropGrab, escolha, kitBase, kitStrike, type KGrab, type KRun } from '../kit';
import { flingZ, logMv } from '../moveset';
import { addZone, endZone, explodeAt, freshProj, fxKind } from '../proj';
import { applyStatus, hasSt, stOf } from '../status';
import type { Air } from '../ci';
import { animFxDx, artProp, endProp, hasFx, ownFx, type ArtProp } from '../artfx';
import { fAnim } from '../fighter';
import type { CharHooks, KitHook } from './types';

const isChar = (f: Fighter | null | undefined, id: string) => !!f && f.m.charId === id;
const fx = (w: World, want: string, fb: string, x: number, y: number, face: 1 | -1 = 1, add = false) => spawnFx(w, fxKind(w, want, fb), x, y, face, undefined, 22, add);
const addActor = (w: World, a: ExtraActor): ExtraActor => { (w.actors ??= []).push(a); return a; };
const dropActor = (w: World, a: ExtraActor | null | undefined) => { if (a && w.actors) { const i = w.actors.indexOf(a); if (i >= 0) w.actors.splice(i, 1); } };
const clampX = (w: World, x: number, m = 14) => Math.max(w.cam + m, Math.min(w.cam + w.W - m, x));

interface CState { dodge: boolean; lata: boolean }
const cst = (f: Fighter): CState => ((f as any)._cida ??= { dodge: false, lata: false }) as CState;

/** Prende o zumbi "dentro" de algo (carrinho, saco): sem física própria, tonto, na posição que o dono mandar. */
function prender(z: Zombie, x: number, y: number, h: number): void {
  z.air = null; z.down = null; z.react = null; z.move = null;
  if (z.state !== 'hurt') { z.state = 'hurt'; }
  z.x = x; z.y = y; z.z = h; z.stun = Math.max(z.stun, 0.15);
}

/** Desenho do carrinho de supermercado (coordenadas lógicas, pés em y). */
function drawCarrinho(c: CanvasRenderingContext2D, X: number, Y: number, dir: number, t: number): void {
  X = Math.round(X); Y = Math.round(Y);
  const s = dir >= 0 ? 1 : -1, x0 = X - 9, roda = Math.floor(t * 12) % 2;
  c.fillStyle = '#170b1c'; c.fillRect(x0 - 1, Y - 16, 20, 12);
  c.fillStyle = '#9aa0b4'; c.fillRect(x0, Y - 15, 18, 10); // cesto
  c.fillStyle = '#5a5e70';
  for (let i = 2; i < 18; i += 4) c.fillRect(x0 + i, Y - 15, 1, 10);
  for (let j = 3; j < 10; j += 3) c.fillRect(x0, Y - 15 + j, 18, 1);
  c.fillStyle = '#e8e8f0'; c.fillRect(x0, Y - 15, 18, 1);
  c.fillStyle = '#170b1c'; c.fillRect(X - s * 11, Y - 19, 2, 7); c.fillStyle = '#ff3b55'; c.fillRect(X - s * 11, Y - 20, 2, 2); // alça
  c.fillStyle = '#170b1c'; c.fillRect(x0 + 2, Y - 4, 3, 3); c.fillRect(x0 + 13, Y - 4, 3, 3);
  c.fillStyle = roda ? '#5a5e70' : '#9aa0b4'; c.fillRect(x0 + 3, Y - 3, 1, 1); c.fillRect(x0 + 14, Y - 3, 1, 1);
}

// ---------------- Carrinho de supermercado (sprint) ----------------
/** No fim o carrinho vira projétil (boliche) com quem estiver dentro; para na borda ou depois de 1,2 s (0B: explode). */
function soltarCarrinho(w: World, f: Fighter, r: KRun): void {
  const dentro = (r.cart as Zombie[]).filter((z) => !z.dead);
  const dir = f.face, base = kitBase(w, f), hit = new Set<number>(dentro.map((z) => z.uid)), cdx = (r.cartDx as number | undefined) ?? 16;
  dropActor(w, r.cartActor); r.cartActor = null; endProp(r.cartProp); r.cartProp = null;
  logMv(w, 'e:carrinhoSolto');
  const C = addZone(w, {
    kind: 'cida_carrinho', by: f, x: clampX(w, f.x + dir * cdx), y: f.y, life: 1.2, dir, dentro, borda: false, actor: null as ExtraActor | null, prop: null as ArtProp | null,
    tick(W, Z, dt) {
      const nx = Z.x + Z.dir * 260 * dt, lo = W.cam + 12, hi = W.cam + W.W - 12;
      if (nx < lo || nx > hi) { Z.x = Math.max(lo, Math.min(hi, nx)); Z.borda = true; endZone(W, Z); return; }
      Z.x = nx;
      Z.dentro.forEach((z: Zombie, i: number) => { if (!z.dead) prender(z, Z.x - Z.dir * (i % 2) * 4, Z.y + 0.5, 8 + Math.floor(i / 2) * 6); });
      for (const z of aliveZ(W)) {
        if (hit.has(z.uid) || z.down || z.state === 'boom' || z.state === 'grabbed') continue;
        if (Math.abs(z.x - Z.x) < 10 + z.K.w / 2 && Math.abs(z.y - Z.y) < 12) {
          hit.add(z.uid);
          kitStrike(W, f, z, { m: 1.8, fx: ['knock'], heavy: true }, Z.dir as 1 | -1, base, 'proj');
          logMv(W, 'e:carrinhoStrike');
        }
      }
    },
    end(W, Z) {
      dropActor(W, Z.actor); endProp(Z.prop);
      const dir = Z.dir as 1 | -1;
      for (const z of Z.dentro as Zombie[]) { if (z.dead) continue; z.z = 0; kitStrike(W, f, z, { m: 1.2, fx: ['knock'], heavy: true }, dir, base, 'proj'); }
      if (Z.borda && Z.dentro.length >= 2) { logMv(W, 'e:carrinhoBorda'); W.fx('bubble', 'STRIKE!', Z.x, Z.y - 60); }
      spawnFx(W, 'impactBig', Z.x, Z.y - 10, dir, undefined, 22, true);
      W.shake = Math.max(W.shake, 0.14);
      if (escolha(f, 0) === 'b') explodeAt(W, f, Z.x, Z.y, { r: 44, m: 2, fx: ['knock'] }, base, dir, { fx: 'cida_explosao' }); // nó 0B
    },
  });
  // arte: o carrinho (rodinhas em laço 0–3) segue rolando como projétil; sem a arte, o procedural
  C.prop = artProp(w, 'cida_carrinho', C.x, C.y, dir, { loop: [0, 3], zy: 1, follow: (_W, p) => { if (!C.on) return false; p.x = C.x; p.y = C.y; return true; } });
  if (!C.prop) C.actor = addActor(w, { x: C.x, y: C.y, w0: 10, draw(c, cam) { C.actor!.x = C.x; drawCarrinho(c, C.x - cam, C.y, C.dir, C.t); } });
}

const carrinho: KitHook = {
  moves: true,
  start(w, f, r) {
    r.cart = [] as Zombie[];
    r.cap = escolha(f, 0) === 'a' ? 4 : 2;
    ownFx(r, 'cida_carrinho'); // o carrinho vira prop persistente (e depois projétil), não o FX de uma vez do fxAt
    const dx = r.cartDx = hasFx(w, 'cida_carrinho') ? animFxDx(fAnim(w, f), 'cida_carrinho', 16) : 16;
    r.cartProp = artProp(w, 'cida_carrinho', f.x + f.face * dx, f.y, f.face, {
      loop: [0, 3], zy: 1, follow: (_W, p) => { if (r.launched) return false; p.x = f.x + f.face * dx; p.y = f.y; p.face = f.face; return true; },
    });
    if (!r.cartProp) {
      r.cartActor = addActor(w, { x: f.x, y: f.y + 1, w0: 10, draw(c, cam) { if (r.cartActor) { r.cartActor.x = f.x + f.face * 16; r.cartActor.y = f.y + 1; } drawCarrinho(c, f.x + f.face * 16 - cam, f.y, f.face, r.t); } });
      fx(w, 'cida_carrinho', 'dustRun', f.x, f.y, f.face);
    }
  },
  tick(w, f, r, dt) {
    if (r.launched) return;
    const t0 = r.ms[0] / 1000;
    if (r.t >= t0 && r.t <= r.aEnd) {
      f.x = clampX(w, f.x + f.face * 170 * dt, 20); f.y = clampY(f.y);
      r.dustT = (r.dustT ?? 0) - dt;
      if (r.dustT <= 0) { r.dustT = 0.1; spawnFx(w, 'dust', f.x, f.y, f.face); }
    }
    // até 2 (0A: 4) zumbis atingidos caem dentro
    const cart = r.cart as Zombie[];
    for (const s of r.sets) for (const uid of s) {
      if (cart.length >= r.cap) break;
      const z = w.zs.find((o) => o.uid === uid);
      if (z && !z.dead && !z.boss && z.kind !== 'rastejante' && !cart.includes(z)) { cart.push(z); w.fx('tag', 'NO CARRINHO!', z.x, z.y - z.K.top - 8); }
    }
    const cdx = (r.cartDx as number | undefined) ?? 16;
    cart.forEach((z, i) => { if (!z.dead) prender(z, clampX(w, f.x + f.face * (cdx - (i % 2) * 4)), f.y + 0.5, 8 + Math.floor(i / 2) * 6); });
    if (r.t >= r.aEnd) { r.launched = true; soltarCarrinho(w, f, r); }
  },
  end(w, f, r) { if (!r.launched) { r.launched = true; soltarCarrinho(w, f, r); } dropActor(w, r.cartActor); endProp(r.cartProp); },
};

// ---------------- Ensacar (↓J no agarrão) ----------------
/** O zumbi vira saco por `dur` s; qualquer golpe do squad chuta o saco como projétil (1B: o saco chutado explode). */
export function ensacar(w: World, f: Fighter, z: Zombie, dur: number, aqui = false): void {
  if (z.dead) return;
  prender(z, aqui ? z.x : clampX(w, f.x + f.face * 22), aqui ? z.y : f.y, 0);
  if (!applyStatus(w, z, 'bag', dur, f)) return;
  logMv(w, 'e:ensacou');
  const S = addZone(w, {
    kind: 'cida_saco', by: f, x: z.x, y: z.y, life: dur, alvo: z, hp0: z.hp, chutado: false, prop: null as ArtProp | null,
    end(_W, Z) { (Z.alvo as Zombie).artHide = false; endProp(Z.prop); },
    tick(W, Z) {
      const s = Z.alvo as Zombie;
      if (s.dead) { endZone(W, Z); return; }
      Z.x = s.x; Z.y = s.y;
      if (Z.chutado) { // voando: 1B explode ao cair
        if (!s.air) { if (escolha(f, 1) === 'b') explodeAt(W, f, s.x, s.y, { r: 40, m: 1.6, fx: ['knock'] }, kitBase(W, f), (Math.sign(Z.vx) || 1) as 1 | -1, { fx: 'cida_explosao' }); endZone(W, Z); }
        return;
      }
      if (!hasSt(s, 'bag')) { endZone(W, Z); return; }
      if (s.hp < Z.hp0 - 0.01) { // levou golpe: vira projétil pra longe de quem bateu
        const k = aliveF(W).sort((a, b) => Math.abs(a.x - s.x) + Math.abs(a.y - s.y) - Math.abs(b.x - s.x) - Math.abs(b.y - s.y))[0] ?? f;
        const dir = (Math.sign(s.x - k.x) || k.face) as 1 | -1;
        delete stOf(s).bag;
        flingZ(W, s, k, dir, 260, 70, kitBase(W, k) * 1.4);
        (s.air as Air).far = true;
        Z.chutado = true; Z.vx = dir; Z.life = Z.t + 3;
        W.fx('burst', 'CHUTOU O SACO!', s.x, s.y - 60);
        logMv(W, 'e:sacoChutado');
        return;
      }
      prender(s, s.x, s.y, 0);
    },
    draw(c, W, cam, Z) {
      const s = Z.alvo as Zombie;
      if (Z.prop || s.dead || (Z.chutado && !s.air)) return;
      const X = Math.round(s.x - cam), Y = Math.round(s.y - (s.z || 0)), h = Math.max(14, Math.round(s.K.top * 0.75));
      c.fillStyle = '#170b1c'; c.fillRect(X - 8, Y - h - 2, 16, h + 2);
      c.fillStyle = '#2a2a34'; c.fillRect(X - 7, Y - h, 14, h - 1); // saco de lixo preto
      c.fillStyle = '#4a4a5a'; c.fillRect(X - 6, Y - h + 2, 3, h - 5); c.fillRect(X + 1, Y - h + 4, 2, h - 8);
      c.fillStyle = '#ffd23f'; c.fillRect(X - 2, Y - h - 4, 4, 3); // nó amarelo
      if (Math.floor(W.clock * 6) % 2) { c.fillStyle = '#2a2a34'; c.fillRect(X - 8, Y - 6, 1, 3); c.fillRect(X + 7, Y - 9, 1, 3); } // se debatendo
    },
  });
  // arte: o saco fecha (0–2) e se debate em laço (3–5) com o zumbi dentro (o sprite dele some enquanto ensacado)
  S.prop = artProp(w, 'cida_saco', z.x, z.y, f.face, {
    loop: [3, 5], zy: 0.5, follow: (_W, p) => { if (!S.on || z.dead) return false; p.x = z.x; p.y = z.y; p.h = z.z || 0; return true; },
  });
  if (S.prop) z.artHide = true;
  else fx(w, 'cida_saco', 'dust', z.x, z.y, f.face);
}

const saco: KitHook = {
  start(_w, _f, r) { r.sacoZ = r.held; ownFx(r, 'cida_saco'); },
  tick(w, f, r) {
    const z = r.sacoZ as Zombie | null;
    if (!z || r.held) return;
    r.sacoZ = null;
    ensacar(w, f, z, r.hits[0]?.dur ?? 3);
  },
  end(w, f, r) { const z = r.sacoZ as Zombie | null; if (z) { r.sacoZ = null; ensacar(w, f, z, r.hits[0]?.dur ?? 3); } },
};

// ---------------- Rolamento de coleta (esquiva) ----------------
/** Passou por cima de item: pega na hora e guarda uma lata (o próximo Arremesso de lata sai 50% mais forte). */
function coletar(w: World, f: Fighter): void {
  let n = 0;
  for (const it of w.items) {
    if (it.t < 0 || Math.abs(it.x - f.x) > 20 || Math.abs(it.y - f.y) > 14) continue;
    it.state = 'magnet'; it.t = Math.max(it.t, 0.6); it.x = f.x; it.y = f.y; n++;
  }
  if (!n) return;
  cst(f).lata = true;
  w.fx('tag', 'PEGOU!', f.x, f.y - 80);
  logMv(w, 'e:coleta');
}
const coleta: KitHook = { start(w, f) { coletar(w, f); }, tick(w, f) { coletar(w, f); } };

// ---------------- Rede de pesca (spI) ----------------
/** Desenha a rede sobre quem ficou preso (o `trap` dos dados já deixa agarrável e arremessável). */
const rede: KitHook = {
  start(_w, _f, r) { ownFx(r, 'cida_rede'); },
  active(w, f, r) {
    // arte: a tarrafa abre (0–2), cai (3–5) e o quadro 5 fica no chão por cima dos presos enquanto a rede segura
    const x = f.x + f.face * animFxDx(fAnim(w, f), 'cida_rede', 40);
    r.redeProp = artProp(w, 'cida_rede', x, f.y, f.face, {
      hold: 5, zy: 14, follow: (_W, p) => { const Z = r.redeZ as { on: boolean } | undefined; return Z ? Z.on : p.t < 1.2; },
    });
    if (!r.redeProp) fx(w, 'cida_rede', 'chain', f.x + f.face * 40, f.y - 30, f.face, true);
    w.fx('bubble', 'NA REDE!', f.x + f.face * 30, f.y - 92);
  },
  tick(w, f, r) {
    if (r.redeOk || !r.fired.length || !r.fired[0]) return;
    r.redeOk = true;
    const presos = [...r.sets[0]].map((uid) => w.zs.find((o) => o.uid === uid)).filter((z): z is Zombie => !!z && !z.dead && hasSt(z, 'trap'));
    if (!presos.length) return;
    logMv(w, 'e:rede');
    r.redeZ = addZone(w, {
      kind: 'cida_rede', by: f, x: f.x, y: f.y, life: (r.hits[0]?.dur ?? 3) + 0.2, presos, art: !!r.redeProp,
      tick(W, Z) { Z.presos = (Z.presos as Zombie[]).filter((z) => !z.dead && hasSt(z, 'trap')); if (!Z.presos.length) endZone(W, Z); },
      draw(c, _W, cam, Z) {
        if (Z.art) return;
        for (const z of Z.presos as Zombie[]) {
          if (z.state === 'grabbed') continue;
          const X = Math.round(z.x - cam), top = Math.round(z.y - (z.z || 0) - z.K.top * 0.9), Y = Math.round(z.y - (z.z || 0));
          c.fillStyle = 'rgba(200,184,140,.9)';
          for (let x = X - 8; x <= X + 8; x += 4) c.fillRect(x, top, 1, Y - top);
          for (let y = top; y <= Y; y += 4) c.fillRect(X - 8, y, 17, 1);
          c.fillStyle = '#ffd23f'; c.fillRect(X - 9, top - 1, 2, 2); c.fillRect(X + 8, top - 1, 2, 2); // boias
        }
      },
    });
  },
};

export const CIDA_HOOKS: Record<string, KitHook> = { carrinho, saco, coleta, rede };

// ---------------- passiva da esquiva, lata e dupla ----------------
const PUXA = new Set(['charge', 'unique', 'grabTake']);
export const CIDA_CHAR: CharHooks = {
  /** Olho de catadora: agarra zumbi com menos de 50% da vida mesmo sem estar tonto. */
  grabAny: (_f, z) => !z.boss && z.hp < z.maxhp * 0.5,
  tick(w, f) {
    // a esquiva não passa pelo startMove: o Rolamento de coleta roda aqui
    const S = cst(f), d = !!f.dodge;
    if (d) coletar(w, f);
    S.dodge = d;
  },
  moveTick(w, f, r) {
    // Arremesso de lata: com lata coletada sai 50% mais forte
    if (r.def.id === 'cLata' && !r.lataChk && r.def.spawn?.length) {
      const fresh = freshProj(w, f, r.def.spawn[0].proj);
      if (fresh.length) { r.lataChk = true; if (cst(f).lata) { cst(f).lata = false; for (const p of fresh) p.base *= 1.5; logMv(w, 'e:lataColetada'); } }
    }
    // Imobiliza e Ensaca (Cida + Graça): golpe de puxar da Cida com zumbi imobilizado pela Graça a até 170 = ensaca de longe
    if (r.ensChk || !PUXA.has(r.slot)) return;
    r.ensChk = true;
    const G = w.fs.find((o) => isChar(o, 'graca') && !o.down);
    const g = G?.kgrab as KGrab | null | undefined;
    if (!G || !g || !g.imob || g.z.dead) return;
    const z = g.z;
    if (Math.abs(z.x - f.x) > 170 || Math.abs(z.y - f.y) > 24) return;
    dropGrab(G);
    ensacar(w, f, z, escolha(f, 1) === 'a' ? 5 : 3, true);
    w.fx('bubble', 'IMOBILIZA E ENSACA!', z.x, z.y - 80);
    logMv(w, 'e:ensacaDistancia');
  },
};
