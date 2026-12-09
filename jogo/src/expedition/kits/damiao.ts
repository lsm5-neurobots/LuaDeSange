// Ganchos do kit do Seu Damião (DESIGN-ELENCO.md 2.6): Guarda com contra-ataque "PARADO!", Lanterna (cone de luz),
// Toque de recolher (3 apitos), passiva Couro grosso e a dupla Plantão (Damião + Graça: contra-ataque dá Focus à Graça).
// Zero quadro novo no rig do Vigia: tudo aqui é lógica + FX/overlay em tempo de execução.
// FX da arte com prefixo damiao_ (art-src/shared/fx.js); se ainda não existir no pacote, cai no genérico sem erro.
import type { MoveDef } from '../../data/elenco/types';
import { aliveZ, spawnFx, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, kitOf, kitStrike, nearTarget, startMove, type KRun } from '../kit';
import { logMv } from '../moveset';
import { addZone, fxKind } from '../proj';
import { hasSt } from '../status';
import { RHP_HOLD } from '../ci';
import { anchorPt, artProp, endProp, followAnchor } from '../artfx';
import type { CharHooks, KitHook } from './types';

const isChar = (f: Fighter | null | undefined, id: string) => !!f && f.m.charId === id;
const hasArt = (w: World, k: string) => !!((w.A as any)?.FX?.N as Record<string, number> | undefined)?.[k];

interface DState { hp: number }
const dst = (f: Fighter): DState => ((f as any)._damiao ??= { hp: -1 }) as DState;

/** Sinal de "apanhou" durante a Guarda: o ciOnHurt sempre põe rhpT = RHP_HOLD (> 0), mesmo com dano zerado pelo bloqueio. */
const SENTINELA = -77;

// ---------------- Guarda (Unique) ----------------
function contraAtaque(w: World, f: Fighter, r: KRun): void {
  const K = kitOf(f), def = K?.extras?.find((m: MoveDef) => m.id === 'dContra');
  r.contra = true;
  (f as any).rhpT = RHP_HOLD;
  const Z = nearTarget(w, f, 80, true);
  if (Z) f.face = (Z.x >= f.x ? 1 : -1) as 1 | -1;
  w.hitstop = Math.max(w.hitstop, 0.1);
  w.shake = Math.max(w.shake, 0.12);
  endProp(r.guardaFx);
  if (!hasArt(w, 'damiao_contra')) spawnFx(w, 'impactCI', f.x + f.face * 18, f.y - 40, f.face, undefined, 22, true); // com a arte, o damiao_contra sai no zumbi (onStrike)
  w.fx('bubble', 'PARADO!', f.x + f.face * 26, f.y - 96);
  // Couro grosso: contra-ataque perfeito dá 15 de Focus; Plantão (com a Graça): +10 de Focus para ela
  f.sp = Math.min(100, f.sp + 15);
  const G = w.fs.find((o) => isChar(o, 'graca') && !o.down);
  if (G && G !== f) { G.sp = Math.min(100, G.sp + 10); w.fx('tag', 'PLANTÃO +10', G.x, G.y - 92); logMv(w, 'e:contraFocus'); }
  // nó 0B: o contra-ataque atordoa todo mundo em volta
  if (escolha(f, 0) === 'b') {
    for (const z of aliveZ(w)) if (!z.down && !z.boss && Math.hypot(z.x - f.x, (z.y - f.y) * 2) < 60 + z.K.w / 2) kitStrike(w, f, z, { m: 0, fx: ['stun'], stun: 1.2 }, (Math.sign(z.x - f.x) || f.face) as 1 | -1, kitBase(w, f), 'melee');
    spawnFx(w, fxKind(w, 'damiao_atordoa', 'stun'), f.x, f.y - 50, f.face, undefined, 22, true);
  }
  (f as any).contras = ((f as any).contras ?? 0) + 1;
  logMv(w, 'e:contra');
  if (def) startMove(w, f, def, { noCd: true, fin: true, tgt: Z });
}

/** Postura de 500 ms: apanhou dentro dela = dano anulado (bloqueio 1 + armadura do CharHooks) e contra-ataque na hora. */
const guardaContra: KitHook = {
  start(w, f, r) {
    r.rh0 = (f as any).rhpT ?? 0;
    (f as any).rhpT = SENTINELA;
    // arte: escudo azul pulsando em laço no peito enquanto a postura está aberta
    const win = (r.ms[0] + r.ms[1]) / 1000;
    r.guardaFx = artProp(w, 'damiao_guarda', f.x + f.face * 10, f.y, f.face, {
      loop: [0, 3], fps: 12, zy: 0.6,
      follow: (_W, p) => {
        if (f.mv !== r || r.contra || r.t > win + 0.02 || f.down) return false;
        p.face = f.face; p.x = f.x + f.face * 10; p.y = f.y; p.h = 40 + (f.z || 0);
        return true;
      },
    });
    if (r.guardaFx) r.guardaFx.h = 40 + (f.z || 0);
    w.fx('tag', 'GUARDA', f.x, f.y - 92);
  },
  tick(w, f, r) {
    if (r.contra) return;
    const win = (r.ms[0] + r.ms[1]) / 1000;
    if (r.t <= win + 0.02 && ((f as any).rhpT ?? SENTINELA) > 0) { contraAtaque(w, f, r); return; }
    if (r.t > win && !r.fim) { r.fim = true; if ((f as any).rhpT === SENTINELA) (f as any).rhpT = r.rh0; logMv(w, 'e:guardaErrou'); }
  },
  end(_w, f, r) { endProp(r.guardaFx); if (!r.contra && (f as any).rhpT === SENTINELA) (f as any).rhpT = r.rh0; },
};

// ---------------- Lanterna (spI) ----------------
/** Cone de luz pela faixa (o `miss` vem dos dados). 4A: pega a faixa vizinha também; 4B: erram 2 ataques. */
const coneLuz: KitHook = {
  active(w, f, r) {
    const dir = f.face;
    // arte: o facho da lanterna (damiao_lanterna, em laço) sai da mão e acompanha o Damião por 0,6 s
    r.coneFx = artProp(w, 'damiao_lanterna', f.x + dir * 12, f.y, dir, { loop: [0, 3], fps: 12, zy: 0.6, life: 0.6, follow: followAnchor(f, 'hand', () => true) });
    w.fx('bubble', 'TÁ VENDO?', f.x + dir * 26, f.y - 96);
    if (r.coneFx) { logMv(w, 'e:coneLuz'); return; }
    addZone(w, {
      kind: 'damiao_cone', by: f, x: f.x, y: f.y, life: 0.6, dir, larga: escolha(f, 4) === 'a',
      draw(c, W, cam, Z) {
        const ox = Math.round(Z.by.x - cam + Z.dir * 12), oy = Math.round(Z.by.y - 40), L = 200, a = Math.max(0, 1 - Z.t / Z.life);
        const half = Z.larga ? 34 : 20;
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55 * a;
        const g = c.createLinearGradient(ox, oy, ox + Z.dir * L, oy);
        g.addColorStop(0, 'rgba(255,244,160,1)'); g.addColorStop(1, 'rgba(255,244,160,0)');
        c.fillStyle = g;
        c.beginPath(); c.moveTo(ox, oy - 2); c.lineTo(ox + Z.dir * L, oy + 40 - half); c.lineTo(ox + Z.dir * L, oy + 40 + half); c.lineTo(ox, oy + 2); c.closePath(); c.fill();
        c.globalAlpha = 0.9 * a; c.fillStyle = '#ffffff'; c.fillRect(ox - 1, oy - 2, 3, 4);
        c.restore();
      },
    });
    logMv(w, 'e:coneLuz');
  },
  tick(w, f, r) {
    if (r.coneOk || !r.fired.length || !r.fired[0]) return;
    r.coneOk = true;
    const h = r.hits[0], dur = h?.dur ?? 4, pegos = new Set(r.sets[0]);
    if (escolha(f, 4) === 'a') { // a faixa vizinha (até 32 de profundidade) também é ofuscada
      const base = kitBase(w, f);
      for (const z of aliveZ(w)) {
        if (pegos.has(z.uid) || z.down) continue;
        const dx = (z.x - f.x) * f.face, dy = Math.abs(z.y - f.y);
        if (dx > -6 && dx < (h?.reach ?? 200) + z.K.w / 2 && dy < 32) { pegos.add(z.uid); kitStrike(w, f, z, { m: h?.m ?? 0.3, fx: ['miss'], dur }, f.face, base, 'melee', r); }
      }
    }
    if (escolha(f, 4) === 'b') { // erram 2 ataques: o "erra o próximo" rearma uma vez enquanto o ofuscado durar
      const alvos = [...pegos].map((uid) => w.zs.find((o) => o.uid === uid)).filter((z): z is Zombie => !!z && !z.dead);
      const resta = new Map<number, number>(alvos.map((z) => [z.uid, 1]));
      addZone(w, {
        kind: 'damiao_ofusca2', by: f, x: f.x, y: f.y, life: dur,
        tick() {
          for (const z of alvos) {
            const n = resta.get(z.uid) ?? 0;
            if (n > 0 && !z.dead && hasSt(z, 'miss') && !z.missNext) { z.missNext = true; resta.set(z.uid, n - 1); logMv(w, 'e:miss2'); }
          }
        },
      });
    }
  },
};

// ---------------- Toque de recolher (spO) ----------------
/** 3 apitos (o lento da tela vem dos dados; 50% de lentidão, 5B: 70%). */
const tresApitos: KitHook = {
  active(w, f) {
    let n = 0;
    const apito = () => {
      n++;
      const hd = anchorPt(w, f, 'head', true), art = hasArt(w, 'damiao_apito');
      spawnFx(w, fxKind(w, 'damiao_apito', 'whistle'), art ? hd.x : f.x + f.face * 8, art ? hd.y : f.y - 52, f.face, undefined, 22, !art);
      w.rings.push({ x: f.x, y: f.y - 60, t: 0 });
      w.fx('bubble', n < 3 ? 'PRIII!' : 'TOQUE DE RECOLHER!', f.x + f.face * 24, f.y - 96 - n * 4);
      w.shake = Math.max(w.shake, 0.05 * n);
    };
    apito();
    addZone(w, {
      kind: 'damiao_apitos', by: f, x: f.x, y: f.y, life: 0.85, k: 1,
      tick(_W, Z) { if (Z.k === 1 && Z.t >= 0.4) { Z.k = 2; apito(); } },
      end() { apito(); },
    });
    logMv(w, 'e:tresApitos');
  },
};

export const DAMIAO_HOOKS: Record<string, KitHook> = { guardaContra, coneLuz, tresApitos };

export const DAMIAO_CHAR: CharHooks = {
  /** Contra-ataque "PARADO!": a estrela de impacto da arte (damiao_contra) no zumbi que levou o 1º acerto. */
  onStrike(w, f, z, _dmg, r) {
    if (r?.def.id !== 'dContra' || r.contraFx || !hasArt(w, 'damiao_contra')) return;
    r.contraFx = true;
    spawnFx(w, 'damiao_contra', z.x, z.y - z.K.top * 0.5 - (z.z || 0), f.face, undefined, 22, true);
  },
  /** Guarda: armadura na janela da postura (o bloqueio 1 dos dados zera o dano; aqui some a reação de apanhar). */
  armor: (f, r) => r.def.hook === 'guardaContra' && !r.contra && r.t * 1000 <= r.ms[0] + r.ms[1] + 20,
  /** nó 0A: o contra-ataque manda 50% mais longe. */
  farMul: (f, r) => (r?.def.id === 'dContra' && escolha(f, 0) === 'a' ? 1.5 : 1),
  /** Toque de recolher: 50% mais lentos (nó 5B: 70%). */
  statusK: (f, e) => (e === 'slow' ? (escolha(f, 5) === 'b' ? 0.7 : 0.5) : undefined),
  /** Couro grosso: −15% de dano recebido (devolve 15% do que a vida caiu no quadro; o dano entra pelo fighter.hurtF). */
  tick(w, f) {
    const S = dst(f);
    if (f.down || S.hp < 0) { S.hp = f.hp; return; }
    if (f.hp < S.hp && f.hp > 0) { const back = (S.hp - f.hp) * 0.15; f.hp = Math.min(f.maxhp, f.hp + back); logMv(w, 'e:couroGrosso'); }
    S.hp = f.hp;
  },
};
