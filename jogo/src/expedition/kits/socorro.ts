// Ganchos do kit da Dona Socorro (DESIGN-ELENCO.md 2.8): Muro de Taipa (prop que barra zumbis e projéteis e vira chuva
// de tijolos), rachadura do mergulho (zona lenta), passiva Pé no chão (+15% em caído), variantes A/B fora do patch e as
// duplas Obra e Festa (muro quebrado por explosão = tijolos dobrados) e Mutirão (Rebatida do Herói em zumbi da onda).
// FX da arte com prefixo socorro_ (art-src/shared/fx.js); se ainda não existir no pacote, cai no genérico sem erro.
import type { ProjDef } from '../../data/elenco/types';
import { aliveZ, clampY, spawnFx, type ExtraActor, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, kitEnd, type KRun } from '../kit';
import { logMv } from '../moveset';
import { EXPLODE_HOOKS, addZone, endZone, freshProj, fxKind, liveZones, projNow, spawnProjAt, type KZone } from '../proj';
import { applyStatus } from '../status';
import type { Air } from '../ci';
import { anchorPt, animFxDx, artProp, endProp, ownFx, type ArtProp } from '../artfx';
import { fAnim } from '../fighter';
import type { CharHooks, KitHook } from './types';

const isChar = (f: Fighter | null | undefined, id: string) => !!f && f.m.charId === id;
const duo = (w: World, a: string, b: string) => w.fs.some((o) => isChar(o, a) && !o.down) && w.fs.some((o) => isChar(o, b) && !o.down);
const fx = (w: World, want: string, fb: string, x: number, y: number, face: 1 | -1 = 1, add = false) => spawnFx(w, fxKind(w, want, fb), x, y, face, undefined, 22, add);
const addActor = (w: World, a: ExtraActor): ExtraActor => { (w.actors ??= []).push(a); return a; };
const dropActor = (w: World, a: ExtraActor | null | undefined) => { if (a && w.actors) { const i = w.actors.indexOf(a); if (i >= 0) w.actors.splice(i, 1); } };

interface SState { stunQ: { z: Zombie; t: number }[] }
const sst = (f: Fighter): SState => ((f as any)._socorro ??= { stunQ: [] }) as SState;

// ---------------- Muro de Taipa (spU) ----------------
const MURO_HP = 12, MURO_MEIO = 6, MURO_FUNDO = 14, MURO_ALT = 34;
/** Tijolos (0,8 cada) em leque de arcos para a frente do muro. */
const TIJOLOS: ProjDef[] = [110, 150, 190, 230, 270].map((vx, i): ProjDef => ({ kind: 'arco', vx, vz: 120 + i * 14, g: 420, life: 1.4, r: 7, m: 0.8, fx: ['knock'], sprite: 'tijolo' }));

function chuvaTijolos(w: World, f: Fighter, M: KZone, dobro: boolean): void {
  const base = kitBase(w, f), n = dobro ? 2 : 1;
  for (let k = 0; k < n; k++) TIJOLOS.forEach((d, i) => spawnProjAt(w, f, d, base, M.x + M.dir * 4, M.y + (i - 2) * 4 + (k ? 3 : 0), (k && i % 2 ? -M.dir : M.dir) as 1 | -1, { z: 10 + i * 5 + k * 8 }));
  spawnFx(w, fxKind(w, 'socorro_tijolos', 'rockBreak'), M.x, M.y - 10, M.dir, undefined, 26);
  spawnFx(w, 'dust', M.x, M.y, M.dir);
  w.shake = Math.max(w.shake, 0.18);
  w.fx('bubble', dobro ? 'TIJOLADA DUPLA!' : 'TIJOLADA!', M.x, M.y - 70);
  logMv(w, dobro ? 'e:muroExplosao' : 'e:tijolos');
}

/** Derruba o muro: os tijolos voam (explosão + dupla Obra e Festa = chuva dobrada). */
function quebrarMuro(w: World, M: KZone, porExplosao = false): void {
  if (!M.on || M.quebrado) return;
  M.quebrado = true;
  chuvaTijolos(w, M.by, M, porExplosao && duo(w, 'socorro', 'dandara'));
  endZone(w, M);
}

function ergueMuro(w: World, f: Fighter): KZone {
  const dir = f.face, x = Math.max(w.cam + 24, Math.min(w.cam + w.W - 24, f.x + dir * animFxDx(fAnim(w, f), 'socorro_muro', 34))), y = f.y;
  const side = new Map<number, number>();
  const M = addZone(w, {
    kind: 'socorro_muro', by: f, x, y, dir, life: escolha(f, 2) === 'a' ? 10 : 5, hp: MURO_HP, quebrado: false, actor: null as ExtraActor | null,
    tick(W, Z, dt) {
      const k = Math.min(1, Z.t / 0.3);
      for (const z of aliveZ(W)) {
        if (z.state === 'boom' || z.state === 'grabbed' || Math.abs(z.y - Z.y) > MURO_FUNDO) { side.delete(z.uid); continue; }
        const half = MURO_MEIO + z.K.w / 2, dx = z.x - Z.x;
        if (!side.has(z.uid)) { side.set(z.uid, Math.abs(dx) >= half * 0.5 ? Math.sign(dx) || Z.dir : Z.dir); }
        if (k < 1) continue;
        const s = side.get(z.uid)!;
        const a = z.air as Air | null;
        if (a?.thrown || a?.far) { // arremessado/mandado longe bate no muro
          if ((z.x - Z.x) * s < half) { z.x = Z.x + s * half; a.vx = -a.vx * 0.25; Z.hp -= 3; spawnFx(W, 'impact', Z.x, Z.y - 18, s as 1 | -1, undefined, 24, true); }
          continue;
        }
        if ((z.x - Z.x) * s < half) z.x = Z.x + s * half; // barra
        if ((z.x - Z.x) * s < half + 3 && !z.down && !z.air) Z.hp -= dt * (z.boss ? 2.4 : 0.8) * (z.dmgMul || 1); // zumbi encostado bate no muro
      }
      // barra os projéteis dos zumbis (ácido, pedra, gancho)
      for (const p of W.proj) {
        if (p.done || p.kind === 'bullet' || Math.abs(p.y1 - Z.y) > 24) continue;
        if (Math.abs(p.x - Z.x) < 8 && Math.sign(p.x0 - Z.x) !== Math.sign(p.x1 - Z.x)) {
          p.done = true; p.d = 1e9; p.t = Math.min(p.t, 0.99); Z.hp -= 1;
          spawnFx(W, 'rockBreak', Z.x, Z.y - 20, Z.dir as 1 | -1, undefined, 26);
          logMv(W, 'e:muroBarrou');
        }
      }
      if (Z.hp <= 0) quebrarMuro(W, Z);
    },
    end(W, Z) { dropActor(W, Z.actor); endProp(Z.prop); if (!Z.quebrado) { Z.quebrado = true; chuvaTijolos(W, Z.by, Z, false); } },
  });
  // arte: o muro sobe do chão e fica de pé no quadro 5 (o motor segura); sem a arte, o procedural abaixo
  M.prop = artProp(w, 'socorro_muro', x, y, dir, { hold: 5, follow: () => M.on }) as ArtProp | null;
  if (!M.prop) M.actor = addActor(w, {
    x, y, w0: 10,
    draw(c, cam) {
      const h = Math.round(MURO_ALT * Math.min(1, M.t / 0.3)), X = Math.round(M.x - cam), Y = Math.round(M.y);
      if (h <= 0) return;
      const dano = 1 - Math.max(0, M.hp) / MURO_HP, top = Y - h;
      c.fillStyle = '#170b1c'; c.fillRect(X - 8, top - 4, 16, h + 5);
      c.fillStyle = '#7a5034'; c.fillRect(X - 7, top - 3, 14, 4); // topo
      c.fillStyle = '#a0704a'; c.fillRect(X - 7, top + 1, 14, h - 1); // face de taipa
      c.fillStyle = '#b8845a'; c.fillRect(X - 7, top + 1, 14, 2);
      c.fillStyle = '#5a3a24'; // ripas da taipa
      for (let yy = top + 5; yy < Y - 2; yy += 7) c.fillRect(X - 7, yy, 14, 1);
      c.fillRect(X - 3, top + 1, 1, h - 1); c.fillRect(X + 3, top + 1, 1, h - 1);
      if (dano > 0.3) { c.fillStyle = '#2a1810'; c.fillRect(X - 5, top + 6, 1, 6); c.fillRect(X - 4, top + 11, 2, 1); c.fillRect(X - 3, top + 12, 1, 5); }
      if (dano > 0.6) { c.fillStyle = '#2a1810'; c.fillRect(X + 4, top + 3, 1, 9); c.fillRect(X + 2, top + 12, 2, 1); c.fillRect(X + 1, top + 13, 1, 7); c.fillStyle = '#170b1c'; c.fillRect(X + 5, top - 3, 2, 3); }
    },
  });
  if (!M.prop) fx(w, 'socorro_muro', 'rockBreak', x, y - 6, dir);
  spawnFx(w, 'dust', x, y, dir);
  w.shake = Math.max(w.shake, 0.12);
  if (escolha(f, 2) === 'b') chuvaTijolos(w, f, M, false); // nó 2B: explode em tijolos ao subir (o muro fica)
  logMv(w, 'e:muro');
  return M;
}

/** Muro de Taipa: ergue o muro e ela volta a lutar; U de novo com o muro de pé derruba ele em tijolos (Focus devolvido). */
const muro: KitHook = {
  start(w, f, r) {
    ownFx(r, 'socorro_muro'); // o gancho ergue o muro (prop persistente) no lugar do fxAt da anim
    const old = liveZones(w, 'socorro_muro').filter((z) => z.by === f);
    if (old.length) { r.quebra = true; for (const M of old) quebrarMuro(w, M); }
  },
  active(w, f, r) {
    if (r.quebra) { f.sp = Math.min(100, f.sp + (r.def.focus ?? 30)); kitEnd(w, f); return; }
    ergueMuro(w, f);
  },
  tick(w, f, r) { if (r.hooked && r.t > r.ms[0] / 1000 + 0.4) kitEnd(w, f); }, // não fica 5 s presa na pose
};

// ---------------- Racha o chão (mergulho) ----------------
/** Zona de 3 s (3A: 5 s) que deixa lento (−40%; 3B: −60%) quem está no chão dentro dela. */
const rachadura: KitHook = {
  start(_w, _f, r) { ownFx(r, 'socorro_racha'); }, // a rachadura fica (prop no chão) em vez do FX de uma vez só
  tick(w, f, r) {
    if (r.racha || f.jmp || !r.fired.length || !r.fired.every(Boolean)) return;
    r.racha = true;
    const dur = escolha(f, 3) === 'a' ? 5 : 3, k = escolha(f, 3) === 'b' ? 0.6 : 0.4, R = 48;
    const cx = f.x + f.face * animFxDx(fAnim(w, f), 'socorro_racha', 0);
    const seed = Math.floor(cx * 7 + f.y * 13);
    const ramos = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + ((seed >> i) & 3) * 0.2; return { a, L: 26 + ((seed >> (i + 2)) & 15) }; });
    // arte: rachaduras abrem e o quadro 5 fica no chão enquanto a zona dura
    const prop = artProp(w, 'socorro_racha', cx, f.y, f.face, { hold: 5, flat: true, life: dur, blink: 0.5 });
    if (!prop) fx(w, 'socorro_racha', 'rockBreak', cx, f.y - 2, f.face);
    addZone(w, {
      kind: 'socorro_racha', by: f, x: cx, y: f.y, life: dur, tk: 0, flat: true, prop,
      tick(W, Z, dt) {
        Z.tk -= dt;
        if (Z.tk > 0) return;
        Z.tk = 0.25;
        for (const z of aliveZ(W)) if (!z.air && (z.z || 0) < 8 && Math.hypot(z.x - Z.x, (z.y - Z.y) * 2) < R + z.K.w / 2) applyStatus(W, z, 'slow', 0.6, f, k);
      },
      end(_W, Z) { endProp(Z.prop); },
      draw(c, W, cam, Z) {
        if (Z.prop) return;
        const X = Math.round(Z.x - cam), Y = Math.round(Z.y), fade = Math.min(1, (Z.life - Z.t) / 0.5);
        c.save(); c.globalAlpha = 0.85 * fade;
        for (const b of ramos) {
          const ex = Math.cos(b.a) * b.L, ey = Math.sin(b.a) * b.L * 0.3;
          for (let s = 0; s <= 8; s++) {
            const t = s / 8, jx = Math.round(X + ex * t + ((s * 5 + seed) % 3) - 1), jy = Math.round(Y + ey * t + ((s * 3 + seed) % 2));
            c.fillStyle = '#170b1c'; c.fillRect(jx, jy, 2, 1);
            if (s % 3 === 1) { c.fillStyle = '#7a3a1a'; c.fillRect(jx, jy - 1, 1, 1); }
          }
        }
        if (Math.floor(W.clock * 4) % 2) { c.fillStyle = 'rgba(122,168,255,.35)'; c.fillRect(X - 6, Y - 1, 12, 2); }
        c.restore();
      },
    });
    logMv(w, 'e:rachadura');
  },
};

export const SOCORRO_HOOKS: Record<string, KitHook> = { muro, rachadura };

// ---------------- passiva, variantes e duplas ----------------
let explodeHooked = false;
/** Obra e Festa: explosão (de qualquer aliado) perto do muro derruba ele; com Socorro + Dandara a chuva de tijolos dobra. */
function hookExplosions(): void {
  if (explodeHooked) return;
  explodeHooked = true;
  EXPLODE_HOOKS.push((w, by, x, y, r) => {
    if (projNow.p?.def.sprite === 'tijolo') return; // tijolo do próprio muro não derruba outro muro
    for (const M of liveZones(w, 'socorro_muro')) {
      if (M.t < 0.3 || Math.hypot(M.x - x, (M.y - y) * 2) > r + 12) continue;
      if (!duo(w, 'socorro', 'dandara') && by !== M.by) continue; // sem a dupla, a explosão de outro não derruba
      quebrarMuro(w, M, true);
    }
  });
}

export const SOCORRO_CHAR: CharHooks = {
  /** Pé no chão: zumbi caído perto dela não ganha a invencibilidade de levantar (kit.downHittable). */
  wakeOpen: 80,
  /** Pilão: nível 2 = a onda sai para frente e para trás. */
  hits: (_f, def, hs, lvl) => (def.slot === 'charge' && lvl === 2 ? hs.map((h) => ({ ...h, both: true })) : hs),
  /** Pé no chão: +15% de dano em zumbi caído. */
  dmgMul(w, _f, z) { if (!z.down) return 1; logMv(w, 'e:golpeCaido'); return 1.15; },
  /** nó 5B: os blocos do Desabamento atordoam 1 s (aplicado depois do derrubar, no tick). */
  onStrike(w, f, z, _d, _r, src) { if (src === 'proj' && projNow.p?.def.sprite === 'bloco' && escolha(f, 5) === 'b' && !z.boss) sst(f).stunQ.push({ z, t: w.clock }); },
  statusDur: (f, e, d) => (e === 'slow' && escolha(f, 3) === 'a' ? 5 : d), // nó 3A: rachadura 5 s
  statusK: (f, e) => (e === 'slow' && escolha(f, 3) === 'b' ? 0.6 : undefined), // nó 3B: −60%
  /** Marca os zumbis pegos pela onda de pilão (carga, pilão curto) para a dupla Mutirão. */
  onFinisher(w, _f, r) {
    if (r.slot !== 'charge' && !r.fin) return;
    for (const s of r.sets) for (const uid of s) { const z = w.zs.find((o) => o.uid === uid); if (z) (z as any)._ondaT = w.clock; }
  },
  tick(w, f) {
    hookExplosions();
    // nó 5B: atordoa quem foi atingido pelo bloco assim que ele não estiver mais no ar
    const S = sst(f);
    if (S.stunQ.length) S.stunQ = S.stunQ.filter((q) => {
      if (q.z.dead || w.clock - q.t > 2.5) return false;
      if (q.z.air) return true;
      q.z.stun = Math.max(q.z.stun, 1); w.fx('tag', 'TONTO', q.z.x, q.z.y - q.z.K.top * 0.5 - 12);
      return false;
    });
    // Mutirão (Herói + Socorro): Rebatida em zumbi derrubado pela onda de pilão manda 30% mais longe
    if (!duo(w, 'heroi', 'socorro')) return;
    const H = w.fs.find((o) => isChar(o, 'heroi'));
    if (!H || (H.mv as KRun | null)?.slot !== 'charge') return;
    for (const z of w.zs) {
      const zz = z as any, a = z.air as Air | null;
      if (!a?.far || zz._ondaBoost === a || w.clock - (zz._ondaT ?? -9) > 3) continue;
      zz._ondaBoost = a; a.vx *= 1.3;
      w.fx('tag', 'MUTIRÃO!', z.x, z.y - z.K.top - 10); logMv(w, 'e:mutirao');
    }
  },
  moveTick(w, f, r) {
    // Pilão nível 2: a onda da arte também corre pra trás
    if (r.slot === 'charge' && r.lvl === 2 && !r.ondaB && r.fired.length && r.fired[0]) {
      r.ondaB = true;
      const p = anchorPt(w, f, 'ground'), dx = animFxDx(fAnim(w, f), 'socorro_onda', 18);
      fx(w, 'socorro_onda', 'rockBreak', p.x - f.face * dx, p.y, -f.face as 1 | -1);
      logMv(w, 'e:pilaoTras');
    }
    // nó 4A: Alavanca lança ainda mais alto
    if (r.def.id === 'sLaunch' && escolha(f, 4) === 'a' && !r.alto && r.fired[0]) {
      r.alto = true;
      for (const uid of r.sets[0]) { const a = w.zs.find((o) => o.uid === uid)?.air as Air | undefined; if (a) a.vz *= 1.25; }
    }
    // nó 5A: Desabamento com 8 blocos (2 a mais nos próximos zumbis)
    if (r.def.id === 'sSpDesaba' && escolha(f, 5) === 'a' && !r.mais && r.def.spawn?.length) {
      const fresh = freshProj(w, f, r.def.spawn[0].proj);
      if (!fresh.length) return;
      r.mais = true;
      const usados = new Set(fresh.map((p) => p.tg?.uid));
      const extra = aliveZ(w).filter((z) => !usados.has(z.uid) && !z.down && z.x > w.cam && z.x < w.cam + w.W).slice(0, 2);
      for (let i = 0; i < 2; i++) { const z = extra[i] ?? null, p0 = fresh[0]; spawnProjAt(w, f, p0.def, p0.base, z ? z.x : f.x + f.face * (60 + i * 30), z ? z.y : clampY(f.y), f.face, { z: 170 + i * 18, tg: z }); }
    }
  },
};
