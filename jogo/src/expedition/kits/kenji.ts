// Ganchos do kit do Kenji Ronin (samurai): Aparar com contra-ataque perfeito, Iai Relâmpago (rastro + cortes atrasados),
// Iai em linha, Mil Pétalas (pétalas cortantes em volta) e Voo do Dragão Celeste (tela escura + corte gigante em arco).
// Passiva Bushido: o contra-ataque que sai do aparar é crítico garantido. Efeitos próprios desenhados aqui (zonas com draw).
import type { MoveDef } from '../../data/elenco/types';
import { aliveZ, spawnFx, type Fighter, type World, type Zombie } from '../world';
import { escolha, healF, kitBase, kitOf, kitStrike, nearTarget, startMove, type KRun } from '../kit';
import { logMv } from '../moveset';
import { addZone, type KZone } from '../proj';
import { RHP_HOLD } from '../ci';
import type { CharHooks, KitHook } from './types';

const stat = (f: Fighter, k: string, v = 1) => { (f as any)[k] = ((f as any)[k] ?? 0) + v; };
const statMax = (f: Fighter, k: string, v: number) => { (f as any)[k] = Math.max((f as any)[k] ?? 0, v); };
const dirTo = (f: Fighter, z: Zombie) => (Math.sign(z.x - f.x) || f.face) as 1 | -1;
const zTop = (z: Zombie) => z.y - (z.z || 0) - z.K.top * 0.5;

const COR = { aco: '#e8f4ff', brilho: '#ffffff', carmim: '#e0203c', escuro: '#7a0f24', petala: '#ff8fb8', petala2: '#ff4d7a', ouro: '#ffd23f' };

/** Sinal de "apanhou" durante o aparar: o ciOnHurt sempre põe rhpT = RHP_HOLD (> 0), mesmo com o dano zerado pelo bloqueio. */
const SENTINELA = -77;

// ---------------- efeitos desenhados ----------------
/** Rastro do saque: faixa branca fina com borda carmim que some (do ponto de saída ao de chegada). */
function rastro(w: World, f: Fighter, x0: number, x1: number, y: number, life = 0.32): void {
  addZone(w, {
    kind: 'kenji_rastro', by: f, x: (x0 + x1) / 2, y, x0, x1, life, zy: 1,
    draw(c, _W, cam, Z) {
      const k = 1 - Z.t / Z.life, a = Math.round(Math.min(Z.x0, Z.x1) - cam), b = Math.round(Math.max(Z.x0, Z.x1) - cam), h = Math.max(1, Math.round(4 * k));
      const yy = Math.round(Z.y - 34);
      c.save(); c.globalAlpha = Math.min(1, k * 1.4);
      c.fillStyle = COR.carmim; c.fillRect(a, yy - h - 1, b - a, h * 2 + 2);
      c.fillStyle = COR.aco; c.fillRect(a, yy - h, b - a, h * 2);
      c.fillStyle = COR.brilho; c.fillRect(a + 4, yy - 1, Math.max(0, b - a - 8), 2);
      c.restore();
    },
  });
}

/** Marca de corte num zumbi (X ou risco diagonal) que estoura e some. */
function marcaCorte(w: World, f: Fighter, z: Zombie, x = false, delay = 0): KZone {
  return addZone(w, {
    kind: 'kenji_marca', by: f, x: z.x, y: z.y, z, x2: x, life: 0.28 + delay, delay, zy: 2,
    tick(_W, Z) { if (Z.z && !Z.z.dead) { Z.x = Z.z.x; Z.y = Z.z.y; } },
    draw(c, _W, cam, Z) {
      const t = Z.t - Z.delay;
      if (t < 0) return;
      const k = 1 - t / 0.28, zz = Z.z as Zombie, cx = Math.round(Z.x - cam), cy = Math.round(zTop(zz)), L = Math.round(14 + (1 - k) * 10);
      c.save(); c.globalAlpha = Math.max(0, k);
      const linha = (sx: number) => {
        for (let i = -L; i <= L; i++) {
          const w2 = Math.abs(i) < L * 0.6 ? 2 : 1;
          c.fillStyle = COR.carmim; c.fillRect(cx + i - 1, cy + sx * i * 0.7 - w2, 3, w2 * 2 + 1);
          c.fillStyle = COR.brilho; c.fillRect(cx + i, cy + sx * i * 0.7 - (w2 - 1), 1, Math.max(1, w2 * 2 - 1));
        }
      };
      linha(-1);
      if (Z.x2) linha(1);
      c.restore();
    },
  });
}

// ---------------- Aparar (esquiva) ----------------
function contraPerfeito(w: World, f: Fighter, r: KRun): void {
  r.contra = true;
  (f as any).rhpT = RHP_HOLD;
  const Z = nearTarget(w, f, 90, true);
  if (Z) f.face = dirTo(f, Z);
  w.hitstop = Math.max(w.hitstop, 0.12);
  w.shake = Math.max(w.shake, 0.1);
  spawnFx(w, 'hitspark', f.x + f.face * 16, f.y - 52, f.face, { cor: COR.ouro }, 24, true);
  spawnFx(w, 'impactCI', f.x + f.face * 20, f.y - 46, f.face, undefined, 22, true);
  w.fx('bubble', 'TÍIM!', f.x + f.face * 22, f.y - 96);
  if (escolha(f, 2) === 'b') healF(w, f, 0.03); // nó 2B
  stat(f, 'contraPerfeito');
  logMv(w, 'e:aparar');
  const def = kitOf(f)?.extras?.find((m: MoveDef) => m.id === 'kContra');
  if (!def) return;
  const run = startMove(w, f, def, { noCd: true, fin: true, tgt: Z });
  if (run) run.perfeito = true;
}

/** Janela de aparar: apanhou dentro dela = dano anulado (block 1 + armadura do CharHooks) e contra-ataque perfeito na hora. */
const aparar: KitHook = {
  start(w, f, r) {
    r.rh0 = (f as any).rhpT ?? 0;
    (f as any).rhpT = SENTINELA;
    spawnFx(w, 'hitspark', f.x + f.face * 8, f.y - 70, f.face, { cor: COR.aco }, 24, true);
  },
  tick(w, f, r) {
    if (r.contra) return;
    const win = (r.ms[0] + r.ms[1]) / 1000;
    if (r.t <= win + 0.02 && ((f as any).rhpT ?? SENTINELA) > 0) { contraPerfeito(w, f, r); return; }
    if (r.t > win && !r.fim) { r.fim = true; if ((f as any).rhpT === SENTINELA) (f as any).rhpT = r.rh0; }
  },
  end(_w, f, r) { if (!r.contra && (f as any).rhpT === SENTINELA) (f as any).rhpT = r.rh0; },
};

// ---------------- Iai Relâmpago (Unique) ----------------
/** O motor leva o Kenji para trás do alvo (moveTo); aqui só o rastro do saque e o brilho na chegada. */
const iaiAtras: KitHook = {
  start(w, f, r) { r.ix0 = f.x; spawnFx(w, 'speedLines', f.x, f.y - 40, f.face, undefined, 24, true); },
  tick(w, f, r) {
    if (r.rastro || !r.flipped) return;
    r.rastro = true;
    rastro(w, f, r.ix0, f.x, f.y);
    spawnFx(w, 'dust', f.x, f.y, f.face);
  },
};

// ---------------- Iai Relâmpago em Linha (spU) ----------------
/** Corre `self.dx` pela faixa marcando quem cruzou; ao guardar a katana, todos levam o corte juntos (X na hora). */
const iaiLinha: KitHook = {
  start(w, f, r) { r.lx0 = f.x; r.lAlvos = new Set<Zombie>(); spawnFx(w, 'speedLines', f.x, f.y - 40, f.face, undefined, 24, true); },
  tick(w, f, r) {
    const ms0 = r.ms[0] / 1000, ms1 = r.ms[1] / 1000;
    if (r.t >= ms0 && r.t <= ms0 + ms1 + 0.03) {
      for (const z of aliveZ(w)) if (!z.dead && Math.abs(z.y - f.y) < 22 && Math.abs(z.x - f.x) < 18 + z.K.w / 2) r.lAlvos.add(z);
      return;
    }
    if (r.t > ms0 + ms1 && !r.lFeito) {
      r.lFeito = true;
      rastro(w, f, r.lx0, f.x, f.y, 0.5);
      const alvos = [...(r.lAlvos as Set<Zombie>)], base = kitBase(w, f), mul = r.mul;
      for (const z of alvos) marcaCorte(w, f, z, true, 0.32);
      // os cortes acertam um instante depois, quando a lâmina encosta na bainha
      addZone(w, {
        kind: 'kenji_linhaCorte', by: f, x: f.x, y: f.y, life: 0.4,
        end(W) {
          let n = 0;
          for (const z of alvos) {
            if (z.dead) continue;
            kitStrike(W, f, z, { m: 2.4 * mul, fx: ['knock'], heavy: true, elem: true }, dirTo(f, z), base, 'melee');
            spawnFx(W, 'hitspark', z.x, zTop(z), dirTo(f, z), { cor: COR.carmim }, 24, true);
            n++;
          }
          if (n) { W.hitstop = Math.max(W.hitstop, 0.1); W.shake = Math.max(W.shake, 0.14); statMax(f, 'iaiLinhaMax', n); logMv(W, 'e:iaiLinha'); }
        },
      });
    }
  },
};

// ---------------- Mil Pétalas (spI) ----------------
/** Pétalas cortantes girando em volta: 2 zonas (atrás e na frente do corpo) que seguem o Kenji e cortam a cada 0,3 s. */
const milPetalas: KitHook = {
  active(w, f) {
    const R = escolha(f, 4) === 'a' ? 96 : 64, life = escolha(f, 4) === 'b' ? 8 : 5, base = kitBase(w, f), N = 14;
    const semente = Array.from({ length: N }, (_, i) => ({ a: (i / N) * Math.PI * 2, r: 0.75 + ((i * 37) % 10) / 40, h: 18 + ((i * 53) % 34), c: i % 3 }));
    const drawLado = (frente: boolean) => (c: CanvasRenderingContext2D, W: World, cam: number, Z: KZone) => {
      const fade = Math.min(1, Z.t / 0.3, (Z.life - Z.t) / 0.4);
      if (fade <= 0) return;
      c.save(); c.globalAlpha = fade;
      for (const p of semente) {
        const a = p.a + W.clock * 4.2, s = Math.sin(a);
        if ((s >= 0) !== frente) continue;
        const px = Math.round(Z.x - cam + Math.cos(a) * R * p.r), py = Math.round(Z.y - p.h + s * R * 0.32 * p.r);
        const g = (Math.floor(W.clock * 10) + p.c) % 2; // gira a pétala
        c.fillStyle = COR.escuro; c.fillRect(px - 3, py - 1, 6, 3); c.fillRect(px - 1, py - 3, 3, 6);
        c.fillStyle = p.c === 2 ? COR.petala2 : COR.petala;
        if (g) { c.fillRect(px - 2, py - 1, 5, 2); c.fillRect(px - 1, py - 2, 2, 4); } else { c.fillRect(px - 1, py - 2, 3, 4); c.fillRect(px - 2, py, 4, 1); }
        c.fillStyle = COR.brilho; c.fillRect(px, py - 1, 1, 1);
      }
      c.restore();
    };
    const tras = addZone(w, { kind: 'kenji_petalasT', by: f, x: f.x, y: f.y, life, zy: -1, draw: drawLado(false) });
    addZone(w, {
      kind: 'kenji_petalas', by: f, x: f.x, y: f.y, life, zy: 1, tk: 0.3, draw: drawLado(true),
      tick(W, Z, dt) {
        if (f.down) { Z.life = Math.min(Z.life, Z.t + 0.3); tras.life = Z.life; }
        Z.x = f.x; Z.y = f.y; tras.x = f.x; tras.y = f.y;
        Z.tk -= dt;
        if (Z.tk > 0) return;
        Z.tk = 0.3;
        for (const z of aliveZ(W)) {
          if (z.dead || z.down || Math.hypot(z.x - f.x, (z.y - f.y) * 2) > R + z.K.w / 2) continue;
          kitStrike(W, f, z, { m: 0.35, fx: ['push'] }, dirTo(f, z), base, 'melee');
          if (Math.random() < 0.4) spawnFx(W, 'hitspark', z.x, zTop(z), dirTo(f, z), { cor: COR.petala }, 24, true);
          stat(f, 'petalaHit');
        }
      },
    });
    logMv(w, 'e:petalas');
  },
};

// ---------------- Voo do Dragão Celeste (spO) ----------------
/** Tela escurece (zona plana atrás dos atores), puxa os zumbis perto e solta o corte gigante em arco (os acertos vêm dos dados). */
const vooDragao: KitHook = {
  start(w, f, r) {
    r.k0 = w.kills;
    const life = (r.ms[0] + r.ms[1] + r.ms[2]) / 1000 + 0.2;
    addZone(w, {
      kind: 'kenji_escuro', by: f, x: f.x, y: f.y, life, flat: true,
      draw(c, W, cam, Z) {
        const a = Math.min(1, Z.t / 0.25, (Z.life - Z.t) / 0.3);
        if (a <= 0) return;
        c.save();
        c.globalAlpha = 0.72 * a; c.fillStyle = '#07030f'; c.fillRect(0, 0, W.W, W.H);
        // lua de sangue no alto e um risco carmim no chão sob o Kenji
        const mx = Math.round(Z.x - cam), my = 54;
        c.globalAlpha = 0.85 * a; c.fillStyle = COR.escuro; c.beginPath(); c.arc(mx, my, 26, 0, Math.PI * 2); c.fill();
        c.fillStyle = COR.carmim; c.beginPath(); c.arc(mx, my, 22, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#07030f'; c.beginPath(); c.arc(mx + 9, my - 4, 19, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 0.5 * a; c.fillStyle = COR.carmim; c.fillRect(0, Math.round(Z.y) - 1, W.W, 2);
        c.restore();
      },
    });
    w.fx('tag', '...', f.x, f.y - 100);
  },
  tick(w, f, r, dt) {
    if (r.t < r.ms[0] / 1000) { // sucção: puxa quem está perto para dentro do arco
      for (const z of aliveZ(w)) {
        if (z.dead || z.boss || z.down) continue;
        const dx = f.x - z.x;
        if (Math.abs(dx) > 160 || Math.abs(dx) < 26) continue;
        z.x += Math.sign(dx) * 90 * dt;
        z.y += Math.sign(f.y - z.y) * Math.min(Math.abs(f.y - z.y), 30 * dt);
      }
    }
  },
  active(w, f) {
    w.shake = Math.max(w.shake, 0.3);
    w.hitstop = Math.max(w.hitstop, 0.08);
    spawnFx(w, 'speedLines', f.x, f.y - 50, f.face, undefined, 24, true);
    addZone(w, {
      kind: 'kenji_arco', by: f, x: f.x, y: f.y, face: f.face, life: 0.45, zy: 2,
      draw(c, _W, cam, Z) {
        const k = Z.t / Z.life, cx = Math.round(Z.x - cam), cy = Math.round(Z.y - 40), R = Math.round(90 + k * 220);
        c.save(); c.globalAlpha = Math.max(0, 1 - k * k);
        const arco = (rr: number, cor: string, lw: number) => {
          c.strokeStyle = cor; c.lineWidth = lw; c.beginPath();
          if (Z.face > 0) c.arc(cx - rr * 0.35, cy, rr, -1.25, 1.1); else c.arc(cx + rr * 0.35, cy, rr, Math.PI - 1.1, Math.PI + 1.25);
          c.stroke();
        };
        arco(R, COR.escuro, 16 * (1 - k) + 4);
        arco(R, COR.carmim, 11 * (1 - k) + 3);
        arco(R - 2, COR.aco, 6 * (1 - k) + 2);
        arco(R - 3, COR.brilho, 2);
        c.restore();
      },
    });
    logMv(w, 'e:dragao');
  },
  end(w, f, r) { const n = w.kills - (r.k0 ?? w.kills); if (n > 0) { statMax(f, 'dragaoAbates', n); logMv(w, 'e:dragaoAbates'); } },
};

export const KENJI_HOOKS: Record<string, KitHook> = { aparar, iaiAtras, iaiLinha, milPetalas, vooDragao };

// ---------------- passiva Bushido ----------------
export const KENJI_CHAR: CharHooks = {
  // aparar: nada de recuo dentro da janela (o dano já some pelo block 1)
  armor(_f, r) { return r.def.id === 'keDodge' && !r.contra && r.t * 1000 <= r.ms[0] + r.ms[1] + 20; },
  dmgMul(w, _f, z, _h, r) {
    if (!r?.perfeito || r.def.id !== 'kContra') return 1;
    if (!r.critTag) { r.critTag = true; w.fx('bubble', 'CRÍTICO!', z.x, z.y - 90); logMv(w, 'e:bushido'); }
    return 2;
  },
  onStrike(w, f, z, _dmg, r) {
    if (!r) return;
    if (r.def.id === 'keUnique') { stat(f, 'iaiHit'); marcaCorte(w, f, z, false); }
    else if (r.def.id === 'keCharge') stat(f, 'cargaHit');
    else if (r.def.id === 'kContra' && r.perfeito) spawnFx(w, 'hitspark', z.x, zTop(z), dirTo(f, z), { cor: COR.ouro }, 24, true);
  },
};
