// Ganchos do kit da Capitã Maré (pirata dos rios — RECRUTAS-NOVOS.md): âncora de corrente que voa e puxa (Charge),
// Canhonaço (bala que voa longe e explode), Âncora Giratória (gira em volta e puxa), Chamado da Boiuna (cobra-grande
// d'água que atravessa a faixa engolindo zumbis) e a passiva Saque (+10% de fichas para a equipe).
// O quadro da arte só cobre ~50 unidades à frente: tudo o que vai longe (âncora no ar, bala, Boiuna) é desenhado aqui,
// em zonas com `draw` (coordenadas lógicas 384×216).
import type { HitEv } from '../../data/elenco/types';
import { aliveZ, spawnFx, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, kitStrike, type KRun } from '../kit';
import { logMv } from '../moveset';
import { addZone, explodeAt, projNow, type KZone } from '../proj';
import { anchorPt } from '../artfx';
import type { CharHooks, KitHook } from './types';

const OUT = '#170b1c', IRON = '#5a5a6a', IRON_L = '#9a9aac', IRON_D = '#38343f', LUA = '#c8283c', LUA_L = '#ff5a6e';
const isLunar = (f: Fighter) => f.m.modelo === 'lunar';
const livre = (z: Zombie) => !z.dead && z.state !== 'boom' && z.state !== 'grabbed';

/** Âncora em pixel: anel na origem, haste ao longo de `ang` (rad, 0 = +x), braços na ponta. */
function drawAnchor(c: CanvasRenderingContext2D, x: number, y: number, ang: number, s: number, lunar: boolean): void {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(ang);
  const L = 9 * s, body = lunar ? LUA : IRON, hi = lunar ? LUA_L : IRON_L;
  // contorno
  c.fillStyle = OUT;
  c.fillRect(-2, -2, L + 3, 4);
  c.fillRect(L - 3 * s, -5 * s - 1, 3 * s + 2, 10 * s + 2);
  c.fillRect(2 * s - 1, -3 * s - 1, 2 * s + 2, 6 * s + 2);
  // haste, cepo e braços
  c.fillStyle = body;
  c.fillRect(-1, -1, L + 1, 2);
  c.fillRect(2 * s, -3 * s, 2 * s, 6 * s);
  c.fillRect(L - 2 * s, -5 * s, 2 * s, 10 * s);
  c.fillStyle = hi;
  c.fillRect(0, -1, L - 2, 1);
  c.fillRect(L - 2 * s, -5 * s, 1, 3 * s);
  c.fillRect(L - 2 * s, 2 * s, 1, 3 * s);
  // unhas
  c.fillStyle = OUT;
  c.fillRect(L - 4 * s, -5 * s - 1, 2 * s, 2);
  c.fillRect(L - 4 * s, 5 * s - 1, 2 * s, 2);
  // anel
  c.fillStyle = OUT; c.fillRect(-4, -3, 4, 6);
  c.fillStyle = body; c.fillRect(-3, -2, 2, 4);
  if (lunar) { c.fillStyle = '#ffd8de'; c.fillRect(Math.round(L * 0.45), -1, 2, 2); }
  c.restore();
}

/** Corrente de elos alternados entre dois pontos. */
function drawChain(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, sag = 0): void {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.floor(d / 3));
  for (let i = 0; i <= n; i++) {
    const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag;
    c.fillStyle = OUT; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    c.fillStyle = i % 2 ? IRON_L : IRON_D; c.fillRect(Math.round(x), Math.round(y) - (i % 2), 1, 1 + (i % 2));
  }
}

/** Mão (âncora da arte) em coordenadas de desenho; sem arte, um ponto razoável no ombro. */
function handPt(w: World, f: Fighter): { x: number; y: number } {
  try { const p = anchorPt(w, f, 'hand', true); if (Number.isFinite(p.x) && Number.isFinite(p.y)) return p; } catch { /* sem arte */ }
  return { x: f.x + f.face * 10, y: f.y - (f.z || 0) - 30 };
}

// ---------------- Charge: âncora de corrente que voa e puxa ----------------
/** A âncora sai no quadro 2 da arte, chega na ponta no quadro de acerto (3: o dado puxa) e volta pela corrente. */
const mareArpao: KitHook = {
  start(w, f, r) {
    const reach = (r.hits[0]?.reach ?? 110) * (r.lvl === 2 ? 1.1 : 1);
    const OUTT = 0.06, BACK = 0.14;
    addZone(w, {
      kind: 'mare_arpao', by: f, x: f.x, y: f.y, t: -0.14, life: OUTT + BACK, zy: 1, reach, face: f.face,
      tick(_W, Z) { if (f.mv !== r && Z.t < 0) Z.life = 0; Z.x = f.x; Z.y = f.y; },
      draw(c, W, cam, Z) {
        if (Z.t < 0) return;
        const d = Z.t < OUTT ? Z.reach * (Z.t / OUTT) : Z.reach * Math.max(0, 1 - (Z.t - OUTT) / BACK);
        const h = handPt(W, f), hx = h.x - cam, hy = h.y;
        const ax = hx + Z.face * d, ay = hy + 4 + (Z.t < OUTT ? 0 : 3);
        drawChain(c, hx, hy, ax, ay, Math.min(6, d / 20));
        drawAnchor(c, ax, ay, Z.face > 0 ? 0 : Math.PI, 1, isLunar(f));
        if (Z.t < OUTT) { c.fillStyle = 'rgba(220,235,255,0.55)'; c.fillRect(Math.round(Math.min(hx, ax)), Math.round(ay) - 4, Math.round(Math.abs(ax - hx)), 1); }
      },
    });
  },
};

// ---------------- spU: Canhonaço ----------------
/** A bala sai da boca do canhão de mão no quadro do tiro (4 da arte), voa até 220 e explode no 1º zumbi. */
const mareCanhao: KitHook = {
  tick(w, f, r) {
    if (r.mareBola || r.t < 0.48) return;
    r.mareBola = true;
    const base = kitBase(w, f) * r.mul, dir = f.face, h = handPt(w, f);
    const x0 = h.x + dir * 30, h0 = Math.max(10, f.y - (h.y - 4));
    spawnFx(w, 'impactBig', x0, f.y - h0, dir, { cor: '#ffb04a' }, 22, true);
    w.shake = Math.max(w.shake, 0.22);
    w.fx('bubble', 'CANHONAÇO!', f.x + dir * 24, f.y - 96);
    const boom = (W: World, Z: KZone) => {
      if (Z.boomed) return;
      Z.boomed = true; Z.life = 0;
      const n = explodeAt(W, f, Z.x, Z.y, { r: 52, m: 2.4, fx: ['knock'] }, base, dir);
      W.fx('burst', 'BUUM!', Z.x, Z.y - Z.h - 24);
      W.shake = Math.max(W.shake, 0.3);
      logMv(W, 'e:canhonaco'); (f as any).canhaoMax = Math.max((f as any).canhaoMax ?? 0, n);
      if (n >= 4) logMv(W, 'e:canhao4');
    };
    addZone(w, {
      kind: 'mare_bola', by: f, x: x0, y: f.y, life: 1.2, h: h0, vx: dir * 320, vh: 30, dist: 0, trail: [] as { x: number; h: number }[],
      tick(W, Z, dt) {
        Z.trail.push({ x: Z.x, h: Z.h }); if (Z.trail.length > 7) Z.trail.shift();
        Z.x += Z.vx * dt; Z.dist += Math.abs(Z.vx * dt);
        Z.vh -= 90 * dt; Z.h = Math.max(4, Z.h + Z.vh * dt);
        const alvo = aliveZ(W).find((z) => livre(z) && Math.abs(z.x - Z.x) < z.K.w / 2 + 5 && Math.abs(z.y - Z.y) < 14 && Z.h < (z.z || 0) + z.K.top + 6);
        if (alvo || Z.dist >= 220 || Z.x < W.cam - 20 || Z.x > W.cam + W.W + 20) boom(W, Z);
      },
      draw(c, _W, cam, Z) {
        Z.trail.forEach((p: { x: number; h: number }, i: number) => {
          const a = (i + 1) / (Z.trail.length + 1), s = 1 + Math.round(a * 2);
          c.fillStyle = `rgba(190,180,170,${0.15 + a * 0.35})`;
          c.fillRect(Math.round(p.x - cam) - s, Math.round(Z.y - p.h) - s, s * 2, s * 2);
        });
        const x = Math.round(Z.x - cam), y = Math.round(Z.y - Z.h);
        c.fillStyle = OUT; c.fillRect(x - 4, y - 3, 8, 6); c.fillRect(x - 3, y - 4, 6, 8);
        c.fillStyle = '#2c2a33'; c.fillRect(x - 3, y - 2, 6, 4); c.fillRect(x - 2, y - 3, 4, 6);
        c.fillStyle = '#6a6878'; c.fillRect(x - 2, y - 2, 2, 2);
        c.fillStyle = '#ffb04a'; c.fillRect(x - Math.sign(Z.vx) * 5, y, 1, 1);
      },
      end(W, Z) { boom(W, Z); },
    });
  },
};

// ---------------- spI: Âncora Giratória ----------------
const RAIO_ANCORA = 60;
const giraRaio = (f: Fighter) => RAIO_ANCORA * (escolha(f, 4) === 'b' ? 1.4 : 1);
/** Gira a âncora em volta dela (2 s; 4A: 3 s; 4B: raio +40%), puxando os zumbis pra perto; o golpe final derruba no fim. */
const mareAncora: KitHook = {
  start(_w, f, r) {
    if (escolha(f, 4) === 'a') { r.aEnd = (r.ms[0] + 3000) / 1000; r.safety += 1; }
  },
  active(w, f, r) {
    const R = giraRaio(f);
    w.fx('bubble', 'SEGURA A CORRENTE!', f.x + f.face * 20, f.y - 96);
    addZone(w, {
      kind: 'mare_giro', by: f, x: f.x, y: f.y, life: Math.max(0.3, r.aEnd - r.t + 0.12), th: 0, R, zy: 0, ax: f.x, ay: f.y,
      tick(W, Z, dt) {
        if (f.mv !== r) { Z.life = 0; return; }
        Z.th += dt * 13 * f.face;
        Z.ax = f.x + Math.cos(Z.th) * Z.R; Z.ay = f.y + Math.sin(Z.th) * Z.R * 0.32;
        Z.x = Z.ax; Z.y = f.y; Z.zy = Math.sin(Z.th) * Z.R * 0.32; // na frente dela quando passa do lado da câmera
        for (const z of aliveZ(W)) {
          if (!livre(z) || z.boss || z.air || z.down) continue;
          const dx = f.x - z.x, dy = f.y - z.y, d = Math.hypot(dx, dy * 2);
          if (d > Z.R * 1.5 || d < 22) continue;
          if (!(z as any)._marePux) { (z as any)._marePux = 1; (f as any).ancoraPuxou = ((f as any).ancoraPuxou ?? 0) + 1; }
          z.x += Math.sign(dx) * Math.min(Math.abs(dx) - 18, 70 * dt);
          z.y += Math.sign(dy) * Math.min(Math.abs(dy), 22 * dt);
        }
      },
      draw(c, W, cam, Z) {
        const cx = f.x - cam, cy = f.y - 26;
        // rastro do giro (anel achatado)
        c.fillStyle = 'rgba(210,225,255,0.22)';
        for (let i = 1; i <= 5; i++) {
          const a = Z.th - f.face * i * 0.32, x = cx + Math.cos(a) * Z.R, y = f.y - 18 + Math.sin(a) * Z.R * 0.32;
          c.fillRect(Math.round(x) - 2, Math.round(y) - 1, 4, 2);
        }
        const ax = Z.ax - cam, ay = Z.ay - 18;
        drawChain(c, cx + f.face * 6, cy, ax, ay, 0);
        drawAnchor(c, ax, ay, Math.atan2(ay - cy, ax - cx), 1.15, isLunar(f));
        if (Math.floor(W.clock * 20) % 3 === 0) { c.fillStyle = '#fff3c4'; c.fillRect(Math.round(ax) - 1, Math.round(ay) - 1, 2, 2); }
      },
    });
  },
  tick(_w, f, r) {
    // segura os quadros do giro (2..5) enquanto o ativo durar; o 6 é o puxão final
    if (r.t < r.aEnd && f.fi > 5) { f.fi = 2; f.acc = 0; f.done = false; }
  },
};

// ---------------- spO: Chamado da Boiuna ----------------
const SEG = 26, ESP = 9;
const BOIUNA_PASSE = 1.6;
/** Cobra-grande d'água: entra por trás dela, atravessa a faixa toda e engole quem estiver no caminho (chefe só leva dano). */
const mareBoiuna: KitHook = {
  start(_w, f, r) {
    if (escolha(f, 5) === 'a') { r.aEnd = (r.ms[0] + 1800 + BOIUNA_PASSE * 1000) / 1000; r.safety += BOIUNA_PASSE; }
  },
  active(w, f, r) {
    const base = kitBase(w, f) * r.mul, forte = escolha(f, 5) === 'b', passes = escolha(f, 5) === 'a' ? 2 : 1;
    const lane = f.y, span = w.W + 2 * (SEG * ESP * 0.5 + 40);
    w.fx('bubble', 'VEM, BOIUNA!', f.x + f.face * 20, f.y - 100);
    w.shake = Math.max(w.shake, 0.25);
    const startX = (dir: 1 | -1) => (dir > 0 ? w.cam - 60 : w.cam + w.W + 60);
    addZone(w, {
      kind: 'mare_boiuna', by: f, x: startX(f.face), y: lane, zy: 3, life: BOIUNA_PASSE * passes + 0.6,
      dir: f.face as 1 | -1, pass: 0, hx: startX(f.face), comidos: new Set<Zombie>(), total: 0, gulp: 0,
      tick(W, Z, dt) {
        const v = span / BOIUNA_PASSE;
        Z.hx += Z.dir * v * dt; Z.x = Z.hx; Z.gulp = Math.max(0, Z.gulp - dt);
        const fora = Z.dir > 0 ? Z.hx > W.cam + W.W + SEG * ESP + 40 : Z.hx < W.cam - SEG * ESP - 40;
        if (fora) {
          if (Z.pass + 1 < passes) { Z.pass++; Z.dir = -Z.dir as 1 | -1; Z.comidos.clear(); W.fx('bubble', 'DE NOVO!', f.x, f.y - 100); }
          else { Z.life = 0; return; }
        }
        for (const z of aliveZ(W)) {
          if (!livre(z) || Z.comidos.has(z) || Math.abs(z.y - lane) > 26 || Math.abs(z.x - Z.hx) > 18 + z.K.w / 2) continue;
          Z.comidos.add(z);
          const h: Partial<HitEv> & { m: number; fx: HitEv['fx'] } = z.boss
            ? { m: forte ? 3.6 : 2.6, fx: forte ? ['knock', 'stun'] : ['knock'], stun: forte ? 1.5 : undefined }
            : { m: forte ? 4.4 : 3.2, fx: ['launchHi'] };
          kitStrike(W, f, z, h, Z.dir, base, 'melee');
          spawnFx(W, 'hitspark', z.x, z.y - z.K.top * 0.5, Z.dir, { cor: '#7fd8e6' }, 24, true);
          if (!z.boss) { Z.total++; Z.gulp = 0.18; W.fx('tag', 'NHAC!', z.x, z.y - z.K.top - 10); }
        }
        (f as any).boiunaMax = Math.max((f as any).boiunaMax ?? 0, Z.total);
        if (Z.total >= 8 && !Z.logged8) { Z.logged8 = true; logMv(W, 'e:boiuna8'); }
      },
      draw(c, W, cam, Z) {
        const t = W.clock, back = -Z.dir;
        // corpo da cauda pra cabeça (a cabeça por cima)
        for (let i = SEG - 1; i >= 0; i--) {
          const x = Z.hx + back * i * ESP - cam;
          if (x < -30 || x > W.W + 30) continue;
          const wave = Math.sin(t * 9 - i * 0.55), k = 1 - i / SEG;
          const r = Math.round(4 + 10 * Math.pow(k, 0.7)), y = Math.round(lane - 8 - r * 0.6 - wave * 7 * (0.4 + k * 0.6));
          c.fillStyle = '#0b1f2a'; c.fillRect(Math.round(x) - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
          c.fillStyle = '#1d5f6e'; c.fillRect(Math.round(x) - r, y - r, r * 2, r * 2);
          c.fillStyle = '#2f8a9c'; c.fillRect(Math.round(x) - r, y - r, r * 2, Math.max(1, Math.round(r * 0.7)));
          c.fillStyle = '#9fe3e8'; c.fillRect(Math.round(x) - r + 1, y + Math.round(r * 0.45), r * 2 - 2, Math.max(1, Math.round(r * 0.4)));
          if (i % 3 === 0) { c.fillStyle = '#4fb3c4'; c.fillRect(Math.round(x) - 1, y - r + 1, 2, 2); }
          // espirro d'água no chão
          if (i % 4 === (Math.floor(t * 12) % 4)) { c.fillStyle = 'rgba(160,230,240,0.7)'; c.fillRect(Math.round(x) - 3, lane - 2, 2, 2); c.fillRect(Math.round(x) + 2, lane - 4, 1, 2); }
        }
        // cabeça: focinho na direção do passe, boca aberta, olhos de Lua de Sangue
        const hx = Math.round(Z.hx - cam), hy = Math.round(lane - 22 - Math.sin(t * 9) * 4), d = Z.dir;
        const boca = Z.gulp > 0 ? 3 : 7;
        c.fillStyle = '#0b1f2a';
        c.fillRect(hx - 13, hy - 10, 26, 13); c.fillRect(hx + (d > 0 ? 4 : -22), hy - 8, 18, 8);
        c.fillRect(hx + (d > 0 ? 2 : -20), hy + boca - 1, 18, 7);
        c.fillStyle = '#1d5f6e'; c.fillRect(hx - 12, hy - 9, 24, 11); c.fillRect(hx + (d > 0 ? 5 : -21), hy - 7, 16, 6);
        c.fillStyle = '#2f8a9c'; c.fillRect(hx - 12, hy - 9, 24, 4);
        c.fillStyle = '#9fe3e8'; c.fillRect(hx + (d > 0 ? 3 : -19), hy + boca, 16, 4); // mandíbula
        c.fillStyle = '#5a1020'; c.fillRect(hx + (d > 0 ? 5 : -19), hy - 1, 14, boca); // goela
        c.fillStyle = '#f2efe6'; // dentes
        for (let k = 0; k < 4; k++) { const tx = hx + (d > 0 ? 7 + k * 4 : -9 - k * 4); c.fillRect(tx, hy - 1, 1, 2); c.fillRect(tx + d, hy + boca - 1, 1, 2); }
        const ex = hx + (d > 0 ? 2 : -4);
        c.fillStyle = '#ff3b55'; c.fillRect(ex, hy - 7, 3, 2);
        c.fillStyle = '#ffd0d6'; c.fillRect(ex + (d > 0 ? 2 : 0), hy - 7, 1, 1);
        // barbatana/crista
        c.fillStyle = '#0b1f2a'; c.fillRect(hx - d * 8 - 2, hy - 14, 5, 5);
        c.fillStyle = '#4fb3c4'; c.fillRect(hx - d * 8 - 1, hy - 13, 3, 3);
      },
    });
  },
  tick(_w, f, r) {
    // ela segura a pose de chamar (quadros 4..6) enquanto a Boiuna passa
    if (r.t < r.aEnd && f.fi > 6) { f.fi = 4; f.acc = 0; f.done = false; }
  },
};

export const MARE_HOOKS: Record<string, KitHook> = { mareArpao, mareCanhao, mareAncora, mareBoiuna };

// ---------------- passiva Saque, modelos de arma e variantes ----------------
/** Estado da passiva no mundo (vale para a equipe toda, uma vez só). */
interface Saque { last: number; frac: number; owner: Fighter | null }
const saque = (w: World): Saque => ((w as any)._mareSaque ??= { last: -1, frac: 0, owner: null }) as Saque;

export const MARE_CHAR: CharHooks = {
  /** Saque: toda ficha que entra na bolsa da expedição rende +10% (a fração acumula até virar ficha inteira). */
  tick(w, f) {
    const S = saque(w);
    if (S.owner && S.owner !== f && !S.owner.down) return; // só uma Maré conta
    S.owner = f;
    const bag = w.bag as Record<string, number | undefined>;
    const now = bag.fichas ?? 0;
    if (S.last < 0) { S.last = now; return; }
    if (now > S.last && !f.down) {
      S.frac += (now - S.last) * 0.1;
      const extra = Math.floor(S.frac);
      if (extra > 0) {
        S.frac -= extra;
        bag.fichas = now + extra;
        w.fx('tag', `SAQUE +${extra}`, f.x, f.y - 90); (f as any).fichasSaque = ((f as any).fichasSaque ?? 0) + extra;
        logMv(w, 'e:saque');
      }
    }
    S.last = bag.fichas ?? 0;
  },
  /** Modelos: carranca = Basic +15%; garrucha faísca = queima-roupa dá Faísca; âncora lunar = golpes da âncora dão Lunar. */
  hits(f, def, hs) {
    let out = hs;
    if (def.slot === 'basic' && f.m.modelo === 'carranca') out = out.map((h) => ({ ...h, m: h.m * 1.15 }));
    if (def.id === 'mrB4' && f.m.modelo === 'faisca') out = out.map((h) => ({ ...h, elem: true }));
    if (isLunar(f) && (def.id === 'mrCharge' || def.id === 'mrDive' || def.id === 'mrSpAncora')) out = out.map((h) => ({ ...h, elem: true }));
    if (def.id === 'mrSpAncora' && escolha(f, 4) === 'b') out = out.map((h) => (h.around ? { ...h, around: Math.round(h.around * 1.4) } : h));
    return out;
  },
  /** Garrucha faísca: a bala da garrucha dá choque (tontura curta + faísca azul). */
  onStrike(w, f, z, _dmg, _r, src) {
    if (src === 'proj' && projNow.p?.def.sprite === 'tiro') (f as any).garruchaHit = ((f as any).garruchaHit ?? 0) + 1;
    if (_r?.def.id === 'mrCharge') (f as any).ancoraPuxou = ((f as any).ancoraPuxou ?? 0) + 1;
    if (src !== 'proj' || f.m.modelo !== 'faisca' || projNow.p?.def.sprite !== 'tiro' || z.dead) return;
    if (!z.boss) z.stun = Math.max(z.stun ?? 0, 0.3);
    spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.4, f.face, { cor: '#7af0ff' }, 24, true);
  },
};
