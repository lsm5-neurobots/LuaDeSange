// Herói: passiva "Marcado pela Lua", variantes (DESIGN-ELENCO.md 2.3) e os especiais de taco/beisebol:
//  U Rebatida Lunar (home run: o rebatido voa baixo pela faixa derrubando os outros como pino de boliche),
//  I Taco Trovão (giro completo: varre em volta 2× e o estalo da 2ª atordoa; faíscas de batida, nada de raio),
//  O Placar Virado (3 rebatidas rápidas + home run que manda longe e quica).
// Tudo roda pelos CharHooks (moveStart/moveTick): os especiais não precisam de `hook` nos dados nem de registro extra.
import type { Air } from '../ci';
import { spawnFx, type Fighter, type World, type Zombie } from '../world';
import { escolha, healF, kitBase, type KRun } from '../kit';
import { logMv } from '../moveset';
import { addZone } from '../proj';
import type { CharHooks, KitHook } from './types';

const SP_U = 'hSpRebatida', SP_I = 'hSpGiro', SP_O = 'hSpPlacar';
const NO_ESP = 2; // nó do nv 5 (Rebatida Lunar)

const zOf = (w: World, uid: number): Zombie | undefined => w.zs.find((z) => z.uid === uid);
/** Zumbis que o acerto `i` do golpe pegou. */
const pegos = (w: World, r: KRun, i: number): Zombie[] => [...(r.sets[i] ?? [])].map((u) => zOf(w, u)).filter((z): z is Zombie => !!z && !z.dead);
/** Primeira vez que o acerto `i` disparou (marca no próprio golpe). */
function novo(r: KRun, i: number): boolean {
  if (!r.fired[i]) return false;
  const k = '_hv' + i;
  if (r[k]) return false;
  r[k] = true;
  return true;
}
const hy = (z: Zombie) => z.y - (z.z || 0) - z.K.top * 0.45;

/** Faíscas de batida (taco no zumbi): estilhaços amarelos/brancos + faísca da arte, sem energia. */
function faiscas(w: World, x: number, y: number, dir: 1 | -1, n = 8): void {
  for (let i = 0; i < n; i++) {
    const a = (Math.random() - 0.5) * 2.2 + (dir > 0 ? 0 : Math.PI);
    w.sparks.push({ x, y, vx: Math.cos(a) * (70 + Math.random() * 110), vy: Math.sin(a) * 60 - 40, t: 0, c: ['#fff6c8', '#ffd23f', '#ffffff', '#ff9a3b'][i % 4] });
  }
  spawnFx(w, 'hitspark', x, y, dir, { cor: '#fff2a8' }, 24, true);
}

// ---------------- o rebatido (U e O) ----------------
/**
 * Ajusta o voo de um zumbi que o golpe mandou longe (flingFar → thrown + far) e acompanha: rastro vermelho e dourado
 * (Lua de Sangue), conta os pinos que ele derruba (thrownHits) e fecha com STRIKE! / quantos pinos.
 */
function rebatido(w: World, f: Fighter, z: Zombie, o: { vx: number; vz: number; dmg: number }): void {
  const a = z.air as (Air & { thrown?: boolean; hit?: Set<number>; dmg?: number }) | null;
  if (!a || !a.thrown) return;
  const dir = (Math.sign(a.vx) || f.face) as 1 | -1;
  a.vx = dir * o.vx; a.vz = o.vz; a.far = true; a.dmg = o.dmg;
  w.fx('burst', 'HOME RUN!', z.x + dir * 10, hy(z) - 26);
  logMv(w, 'e:homeRun');
  addZone(w, {
    kind: 'heroi_rebatido', by: f, x: z.x, y: z.y, life: 3.5, alvo: z, n: 0, pts: [] as { x: number; y: number }[],
    tick(W, Z) {
      const zz = Z.alvo as Zombie, aa = zz.air as (Air & { hit?: Set<number> }) | null;
      if (zz.dead || !aa) { Z.life = Z.t; return; }
      const n = aa.hit?.size ?? 0;
      if (n > Z.n) { // derrubou mais um pino
        Z.n = n;
        faiscas(W, zz.x + dir * 6, hy(zz), dir, 6);
        W.fx('tag', n >= 3 ? 'STRIKE!' : n + (n > 1 ? ' PINOS' : ' PINO'), zz.x, hy(zz) - 30);
      }
      Z.x = zz.x; Z.y = zz.y;
      Z.pts.push({ x: zz.x, y: hy(zz) });
      if (Z.pts.length > 9) Z.pts.shift();
    },
    draw(c, _W, cam, Z) {
      const P = Z.pts as { x: number; y: number }[];
      for (let i = 0; i < P.length - 1; i++) {
        const k = (i + 1) / P.length, x = Math.round(P[i].x - cam), y = Math.round(P[i].y);
        const h = Math.max(1, Math.round(6 * k)), wd = Math.max(2, Math.round(Math.abs(P[i + 1].x - P[i].x) + 2));
        const x0 = Math.min(x, Math.round(P[i + 1].x - cam));
        c.fillStyle = '#170b1c'; c.fillRect(x0 - 1, y - h / 2 - 1, wd + 2, h + 2);
        c.fillStyle = '#ff3b55'; c.fillRect(x0, y - h / 2, wd, h);
        if (h >= 3) { c.fillStyle = '#ffd23f'; c.fillRect(x0, y - 1, wd, 2); }
      }
    },
    end(W, Z) {
      const n = Z.n as number;
      if (n >= 3) { W.fx('burst', `STRIKE! ×${n}`, Z.x, Z.y - 70); W.shake = Math.max(W.shake, 0.18); logMv(W, 'e:strike'); }
      (f as any).rebatidaMax = Math.max((f as any).rebatidaMax ?? 0, n);
      logMv(W, 'e:rebatidaMax');
    },
  });
}

// ---------------- Taco Trovão (I) ----------------
/** Rastro horizontal do giro em volta do corpo (elipse na altura do peito) enquanto o taco passa. */
function rastroGiro(w: World, f: Fighter, r: KRun): void {
  addZone(w, {
    kind: 'heroi_giro', by: f, x: f.x, y: f.y, life: 2,
    tick(_W, Z) { if (f.mv !== r) { Z.life = Z.t; return; } Z.x = f.x; Z.y = f.y; },
    draw(c, _W, cam, Z) {
      if (f.mv !== r || f.fi < 1 || f.fi > 6) return;
      const cx = Math.round(Z.x - cam), cy = Math.round(Z.y - 30), rx = 38, ry = 10;
      const a0 = (f.face > 0 ? 0 : Math.PI) + Z.t * 22, n = 16;
      for (let k = 0; k < n; k++) {
        const a = a0 - k * 0.16, t = 1 - k / n, x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
        const s = Math.max(1, Math.round(4 * t));
        c.fillStyle = '#170b1c'; c.fillRect(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2);
        c.fillStyle = k < 4 ? '#fffbe8' : '#f3e2b8'; c.fillRect(x - s / 2, y - s / 2, s, s);
      }
    },
  });
}

/** Estalo da 2ª varrida: anel de poeira/choque no chão que abre em volta + estilhaços (o "trovão" é o som da batida). */
function estalo(w: World, f: Fighter): void {
  w.fx('bubble', 'CRAAAC!', f.x, f.y - 96);
  w.shake = Math.max(w.shake, 0.22); w.hitstop = Math.max(w.hitstop, 0.07);
  spawnFx(w, 'dust', f.x - 20, f.y, -1); spawnFx(w, 'dust', f.x + 20, f.y, 1);
  addZone(w, {
    kind: 'heroi_estalo', by: f, x: f.x, y: f.y, life: 0.32,
    draw(c, _W, cam, Z) {
      const k = Z.t / Z.life, R = 18 + 64 * k, cx = Math.round(Z.x - cam), cy = Math.round(Z.y);
      const n = 28;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * R), y = Math.round(cy + Math.sin(a) * R * 0.32);
        const s = k < 0.5 ? 3 : 2;
        c.fillStyle = '#170b1c'; c.fillRect(x - 1, y - 1, s + 2, s + 1);
        c.fillStyle = i % 2 ? '#fff6c8' : '#ffd23f'; c.fillRect(x, y, s, s - 1);
      }
      if (k < 0.45) { // estilhaços de batida saindo do chão
        c.fillStyle = '#fffbe8';
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3, x = Math.round(cx + Math.cos(a) * R * 0.8), y = Math.round(cy + Math.sin(a) * R * 0.26); c.fillRect(x, y - 4, 1, 3); }
      }
    },
  });
}

// ---------------- especiais por quadro ----------------
function moveTick(w: World, f: Fighter, r: KRun): void {
  const id = r.def.id;
  if (id === SP_U) {
    if (!novo(r, 0)) return;
    const b = escolha(f, NO_ESP) === 'b', base = kitBase(w, f) * r.mul;
    for (const z of pegos(w, r, 0)) {
      faiscas(w, z.x - f.face * 4, hy(z), f.face, 10);
      rebatido(w, f, z, { vx: 360 * (b ? 1.4 : 1), vz: 120, dmg: base * (b ? 2.4 : 1.2) });
    }
    return;
  }
  if (id === SP_I) {
    for (let i = 0; i < 2; i++) {
      if (!novo(r, i)) continue;
      for (const z of pegos(w, r, i)) faiscas(w, z.x, hy(z), (Math.sign(z.x - f.x) || f.face) as 1 | -1, i ? 9 : 5);
      if (i === 1) { estalo(w, f); logMv(w, 'e:tacoTrovao'); }
    }
    return;
  }
  if (id === SP_O) {
    for (let i = 0; i < 4; i++) {
      if (!novo(r, i)) continue;
      const zs = pegos(w, r, i);
      for (const z of zs) faiscas(w, z.x - f.face * 4, hy(z), f.face, i === 3 ? 10 : 4);
      if (i < 3) { if (zs.length) w.fx('tag', `${i + 1} × 3`, f.x + f.face * 18, f.y - 84 - i * 6); continue; }
      w.fx('bubble golpe', zs.length ? '4 × 3: VIROU!' : 'VIROU!', f.x + f.face * 24, f.y - 100);
      const base = kitBase(w, f) * r.mul;
      for (const z of zs) rebatido(w, f, z, { vx: 330, vz: 210, dmg: base * 1.2 }); // arco mais alto: quica no chão e rola
      logMv(w, 'e:placarVirado');
    }
  }
}

function moveStart(w: World, f: Fighter, r: KRun): void {
  if (r.def.id === SP_I) rastroGiro(w, f, r);
}

/** Os especiais rodam pelos CharHooks; fica vazio (nada a registrar no KIT_HOOKS). */
export const HEROI_HOOKS: Record<string, KitHook> = {};

export const HEROI_CHAR: CharHooks = {
  focusMul: 1.2, // +20% de Focus por acerto
  onFinisher(w, f, r) { if (w.mode === 'lua' && !r.healed) { r.healed = true; healF(w, f, 0.02); } }, // Lua de Sangue: finalizador cura 2%
  farMul: (f, r) => (r?.slot === 'charge' && escolha(f, 0) === 'a' ? 1.3 : 1), // nó 0A: Rebatida +30%
  hits: (f, def, hs) => (def.slot === 'unique' && escolha(f, 4) === 'a' && hs.length === 3 ? [hs[0], hs[1], { ...hs[1], f: hs[1].f + 1 }, hs[2]] : hs), // nó 4A: 4 cutucadas
  dodgeDx: (f, dx) => (escolha(f, 5) === 'a' ? 80 : dx), // nó 5A: rolamento de 80
  moveStart,
  moveTick,
};

