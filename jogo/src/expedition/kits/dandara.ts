// Ganchos do kit da Dandara Fogueteira (DESIGN-ELENCO.md 2.7): bomba viva amarrada no zumbi, Balão de São João,
// detonar a bomba plantada (J+L de novo), passiva Pavio curto, variantes A/B que os dados não cobrem e a dupla
// São João (Kauã + Dandara: fogos pegam zumbi no ar com crítico).
// FX da arte com prefixo dandara_ (art-src/shared/fx.js); se ainda não existir no pacote, cai no genérico sem erro.
import type { ProjDef } from '../../data/elenco/types';
import { aliveZ, rnd, spawnFx, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, kitEnd, kitStrike, kst, type KRun } from '../kit';
import { animsOf, logMv } from '../moveset';
import { EXPLODE_HOOKS, addZone, detonate, explodeAt, freshProj, fxKind, liveProj, projNow, spawnProjAt, type KProj } from '../proj';
import { applyStatus } from '../status';
import { artProp, drawFx, endProp, ownFx, type ArtProp } from '../artfx';
import type { CharHooks, KitHook } from './types';

const isChar = (f: Fighter | null | undefined, id: string) => !!f && f.m.charId === id;
/** Dupla em campo (líder + parceiro, em qualquer ordem, ambos de pé). */
const duo = (w: World, a: string, b: string) => w.fs.some((o) => isChar(o, a) && !o.down) && w.fs.some((o) => isChar(o, b) && !o.down);
const fx = (w: World, want: string, fb: string, x: number, y: number, face: 1 | -1 = 1, add = true) => spawnFx(w, fxKind(w, want, fb), x, y, face, undefined, 22, add);
const myBombs = (w: World, f: Fighter): KProj[] => liveProj(w).filter((p) => p.by === f && p.def.kind === 'armadilha');
const uniqueId = (f: Fighter): string => (f.m.kit as any)?.unique?.id ?? 'fUnique';

/** Estado próprio da Dandara no lutador (fora do KState do motor). */
interface DState { cdHeld: number; dodge: boolean; ringT: number }
const dst = (f: Fighter): DState => ((f as any)._dandara ??= { cdHeld: 0, dodge: false, ringT: 0 }) as DState;

// ---------------- bomba viva (→J no agarrão) ----------------
/** Amarra a bomba no zumbi: ele explode em 1,5 s onde estiver (around 40, m 2, derruba). */
function armarBomba(w: World, f: Fighter, alvo: Zombie): void {
  const base = kitBase(w, f);
  const B = addZone(w, {
    kind: 'dandara_bombaViva', by: f, x: alvo.x, y: alvo.y, life: 1.5, alvo, h: alvo.K.top * 0.5, zy: 0.6, prop: null as ArtProp | null,
    tick(_w, Z) { const z = Z.alvo as Zombie; if (!z.dead) { Z.x = z.x; Z.y = z.y; Z.h = (z.z || 0) + z.K.top * 0.5; } },
    draw(c, W, cam, Z) {
      if (Z.prop) return; // a arte (dandara_faisca) segue o zumbi
      const x = Math.round(Z.x - cam), y = Math.round(Z.y - Z.h);
      c.fillStyle = '#170b1c'; c.fillRect(x - 4, y - 4, 8, 8);
      c.fillStyle = '#5a5a6a'; c.fillRect(x - 3, y - 3, 6, 6);
      c.fillStyle = '#8a8a9a'; c.fillRect(x - 3, y - 3, 6, 2);
      const fast = Z.t > 1 ? 16 : 8; // pisca mais rápido perto de explodir
      if (Math.floor(W.clock * fast) % 2) { c.fillStyle = '#ffd23f'; c.fillRect(x - 1, y - 8, 2, 3); c.fillStyle = '#ff3b55'; c.fillRect(x - 1, y - 4, 2, 1); }
    },
    end(W, Z) {
      endProp(Z.prop);
      explodeAt(W, f, Z.x, Z.y, { r: 40, m: 2, fx: ['knock'] }, base, f.face, { fx: 'dandara_explosao' });
      logMv(W, 'e:bombaViva');
    },
  });
  // faísca do pavio por cima do zumbi enquanto a bomba está viva (laço da arte)
  B.prop = artProp(w, 'dandara_faisca', alvo.x, alvo.y, f.face, {
    loop: [0, 2], zy: 0.6, follow: (_W, p) => { if (!B.on) return false; p.x = B.x; p.y = B.y; p.h = B.h; return true; },
  });
  w.fx('tag', 'BOMBA VIVA!', alvo.x, alvo.y - alvo.K.top - 10);
}

const bombaViva: KitHook = {
  start(_w, _f, r) { r.bombZ = r.held; },
  tick(w, f, r) {
    const z = r.bombZ as Zombie | null;
    if (!z || r.held) return; // ainda segurando: a bomba arma quando o arremesso solta
    r.bombZ = null;
    armarBomba(w, f, z);
  },
  end(w, f, r) { const z = r.bombZ as Zombie | null; if (z) { r.bombZ = null; armarBomba(w, f, z); } },
};

// ---------------- Balão de São João (spO) ----------------
/** O balão sobe e despeja fogos na tela inteira (3 s; 5A: 5 s; 5B: explosões maiores). */
const balao: KitHook = {
  active(w, f, r) {
    const dur = escolha(f, 5) === 'a' ? 5 : 3, big = escolha(f, 5) === 'b';
    const base = kitBase(w, f) * r.mul, k0 = w.kills;
    const drop: ProjDef = big
      ? { kind: 'chuva', vx: 170, life: 1.4, r: 8, m: 0.5, fx: ['knock'], sprite: 'fogos', explode: { r: 30, m: 0.7, fx: ['knock'] } }
      : { kind: 'chuva', vx: 170, life: 1.4, r: 10, m: 0.5, fx: ['knock'], sprite: 'fogos' };
    const art = !!(w.A as any)?.FX?.N?.dandara_balao;
    // ativo de 3 s sem acerto: o motor repetiria a anim inteira (rig pegando outro balão + fxAt soltando um 2º); segura a pose final
    r.loopFi = Math.max(0, ((animsOf(w, f) as any)[r.an]?.n ?? 1) - 1);
    if (!art) fx(w, 'dandara_balao', 'speedLines', f.x, f.y - 40, f.face);
    w.fx('bubble', 'SOBE, BALÃO!', f.x + f.face * 30, f.y - 96);
    addZone(w, {
      kind: 'dandara_balao', by: f, x: f.x, y: f.y, life: dur, h: art ? 110 : 20, dropT: 0.5,
      tick(W, Z, dt) {
        Z.h = Math.min(120, Z.h + 80 * dt);
        Z.x = Math.max(W.cam + 30, Math.min(W.cam + W.W - 30, Z.x + (Math.sin(Z.t * 1.3) * 18 + f.face * 8) * dt));
        Z.dropT -= dt;
        if (Z.dropT > 0 || Z.h < 50) return;
        Z.dropT = big ? 0.32 : 0.24;
        const vivos = aliveZ(W).filter((z) => !z.down && z.state !== 'boom' && z.x > W.cam && z.x < W.cam + W.W);
        const tg = vivos.length ? vivos[Math.floor(rnd() * vivos.length)] : null;
        const x = tg ? tg.x : W.cam + 20 + rnd() * (W.W - 40), y = tg ? tg.y : 150 + rnd() * 50;
        spawnProjAt(W, f, drop, base, x, y, f.face, { z: Z.h, tg });
      },
      draw(c, W, cam, Z) {
        // com a arte, a pose do rig já solta o balão e o leva até sumir no topo (balao 4..6): a zona só aparece (já no
        // alto) depois disso, sem 2 balões na tela
        if (art && f.mv === r && f.anim === 'spBalao' && f.fi < 7) return;
        const x = Math.round(Z.x - cam), y = Math.round(Z.y - Z.h), sw = Math.round(Math.sin(W.clock * 2) * 1);
        // arte: o quadro 0/1 (chama piscando) tem o balão na âncora; o quadro 1 já subiu 26 px na arte, compensa
        const fi = Math.floor(W.clock * 8) % 2;
        if (drawFx(c, W, 'dandara_balao', fi, x + sw, y - 2 + fi * 26, 1)) return;
        c.fillStyle = '#170b1c'; c.fillRect(x - 8 + sw, y - 22, 16, 18); c.fillRect(x - 6 + sw, y - 24, 12, 22);
        const tiras = ['#ff3b55', '#ffd23f', '#3bb0ff', '#7dff9a'];
        for (let i = 0; i < 4; i++) { c.fillStyle = tiras[i]; c.fillRect(x - 7 + sw + i * 3.5, y - 23, 3.5, 20); }
        c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x - 6 + sw, y - 22, 2, 8);
        c.fillStyle = '#ffd23f'; c.fillRect(x - 2, y - 2, 4, 3); // bucha acesa
        if (Math.floor(W.clock * 10) % 2) { c.fillStyle = '#ff7a1e'; c.fillRect(x - 1, y + 1, 2, 2); }
      },
      end(W) { const n = W.kills - k0; if (n > 0) { (f as any).balaoAbates = Math.max((f as any).balaoAbates ?? 0, n); logMv(W, 'e:balaoAbates'); } },
    });
    logMv(w, 'e:balao');
  },
  tick(w, f, r) {
    // a chuva dos dados (12 fogos, vx 0) não cai sozinha: faz cada um descer num tempo diferente dentro do ativo
    if (r.fixDrop || !r.def.spawn?.length) return;
    const fresh = freshProj(w, f, r.def.spawn[0].proj);
    if (!fresh.length) return;
    r.fixDrop = true;
    for (const p of fresh) p.vz = -p.z / (0.5 + rnd() * Math.max(0.5, p.def.life - 0.8));
  },
};

// ---------------- detonar (extra J+L com bomba no chão) ----------------
function detonarAgora(w: World, f: Fighter): number {
  const n = detonate(w, f);
  if (n) {
    fx(w, 'dandara_detona', 'hitspark', f.x + f.face * 10, f.y - 40, f.face);
    w.fx('bubble', n > 1 ? `BUM ×${n}!` : 'BUM!', f.x + f.face * 24, f.y - 92);
    (f as any).detonacoes = ((f as any).detonacoes ?? 0) + n;
    logMv(w, 'e:detonou');
  }
  return n;
}
const detonar: KitHook = {
  active(w, f) { if (!detonarAgora(w, f)) w.fx('tag', 'SEM BOMBA', f.x, f.y - 90); },
};

export const DANDARA_HOOKS: Record<string, KitHook> = { bombaViva, balao, detonar };

// ---------------- passiva, variantes e dupla ----------------
let explodeHooked = false;
/** Ouvinte de explosão registrado na 1ª vez que a Dandara roda (evita efeito colateral no import circular). */
function hookExplosions(): void {
  if (explodeHooked) return;
  explodeHooked = true;
  EXPLODE_HOOKS.push((w, by, x, y, _r, n, p) => {
    if (!isChar(by, 'dandara')) return;
    // Pavio curto: explosão dela que pega >= 3 zumbis devolve 10 de Focus
    if (n >= 3) { by.sp = Math.min(100, by.sp + 10); w.fx('tag', 'PAVIO CURTO +10', by.x, by.y - 96); logMv(w, 'e:pavioCurto'); }
    if (n >= 5) logMv(w, 'e:explosao5');
    // nó 0B: o rojão gruda e explode 2× (a 2ª explosão sai 0,45 s depois no mesmo ponto)
    if (p && p.def.sprite === 'rojao' && escolha(by, 0) === 'b' && p.def.explode) {
      const ex = p.def.explode, base = p.base, dir = p.dir;
      addZone(w, { kind: 'dandara_rojao2', by, x, y, life: 0.45, end(W) { explodeAt(W, by, x, y, ex, base, dir, { fx: 'dandara_explosao' }); logMv(W, 'e:rojaoGruda'); } });
    }
  });
}

export const DANDARA_CHAR: CharHooks = {
  dodgeTeleport: true,
  /** São João (Kauã + Dandara): fogos de artifício que pegam zumbi no ar dão crítico (×1,5). */
  dmgMul(w, f, z, _h, _r, src) {
    if (src !== 'proj' || projNow.p?.def.sprite !== 'fogos') return 1;
    if (!z.air && (z.z || 0) < 6) return 1;
    if (!duo(w, 'kaua', 'dandara')) return 1;
    w.fx('tag', 'CRÍTICO!', z.x, z.y - (z.z || 0) - z.K.top - 8);
    logMv(w, 'e:saoJoao');
    return 1.5;
  },
  tick(w, f, dt) {
    hookExplosions();
    const S = dst(f), K = kst(f), uid = uniqueId(f), bombs = myBombs(w, f);
    // J+L de novo detona: com bomba no chão, a recarga do Unique fica guardada e o J+L passa (o moveTick detona)
    if (bombs.length) { if ((K.cd[uid] ?? 0) > 0) { S.cdHeld = Math.max(S.cdHeld, K.cd[uid]); K.cd[uid] = 0; } else if (S.cdHeld > 0) S.cdHeld = Math.max(0.01, S.cdHeld - dt); }
    else if (S.cdHeld > 0) { K.cd[uid] = Math.max(K.cd[uid] ?? 0, S.cdHeld); S.cdHeld = 0; }
    // nó 1B: a bomba puxa os zumbis no último 1 s do pavio
    if (escolha(f, 1) === 'b') for (const p of bombs) {
      if (p.t < p.def.life - 1) continue;
      for (const z of aliveZ(w)) {
        if (z.boss || z.air || z.down || z.state === 'grabbed' || z.state === 'boom') continue;
        const dx = p.x - z.x;
        if (Math.abs(dx) < 70 && Math.abs(z.y - p.y) < 20) { z.x += Math.sign(dx) * Math.min(Math.abs(dx), 60 * dt); z.y += Math.sign(p.y - z.y) * Math.min(Math.abs(p.y - z.y), 20 * dt); }
      }
    }
    // Fumaça colorida (esquiva): o motor faz o teleporte com a nuvem na origem e no destino (dodgeTeleport);
    // nó 2B: a fumaça cega (miss 3 s em volta de 30) na saída
    const dodging = !!f.dodge;
    if (dodging && !S.dodge) {
      if (escolha(f, 2) === 'b') {
        for (const z of aliveZ(w)) if (!z.down && Math.hypot(z.x - f.x, (z.y - f.y) * 2) < 30 + z.K.w / 2) applyStatus(w, z, 'miss', 3, f);
        logMv(w, 'e:fumacaCega');
      }
    }
    S.dodge = dodging;
    // Quadrilha: nó 4A raio +50% (o anel pega até 60), nó 4B empurra para fora
    const anel = liveProj(w).some((p) => p.by === f && p.def.kind === 'orbita');
    if (anel) {
      const e = escolha(f, 4);
      if (e === 'b') for (const z of aliveZ(w)) {
        if (z.boss || z.air || z.down || z.state === 'grabbed') continue;
        const dx = z.x - f.x, d = Math.hypot(dx, (z.y - f.y) * 2);
        if (d < 48 + z.K.w / 2) z.x += (Math.sign(dx) || f.face) * 70 * dt;
      }
      if (e === 'a') {
        S.ringT -= dt;
        if (S.ringT <= 0) {
          S.ringT = 0.4;
          const base = kitBase(w, f);
          for (const z of aliveZ(w)) {
            if (z.down || z.state === 'boom') continue;
            const d = Math.hypot(z.x - f.x, (z.y - f.y) * 2);
            if (d > 30 + z.K.w / 2 && d < 60 + z.K.w / 2) kitStrike(w, f, z, { m: 0.3, fx: ['push'] }, (Math.sign(z.x - f.x) || f.face) as 1 | -1, base, 'proj');
          }
        }
      }
    }
  },
  moveTick(w, f, r: KRun) {
    // J+L de novo com bomba no chão (Unique em recarga guardada): detona em vez de plantar outra
    if (r.slot === 'unique' && !r.detChk) {
      r.detChk = true;
      const S = dst(f);
      if (S.cdHeld > 0 && myBombs(w, f).length) {
        detonarAgora(w, f);
        r.spawned = r.spawned.map(() => true);
        kst(f).cd[r.def.id] = S.cdHeld; S.cdHeld = 0;
        kitEnd(w, f);
        return;
      }
    }
    // Buscapé: nó 3A solta 2, nó 3B dura 4 s
    if (r.slot === 'sprint' && !r.busChk && r.def.spawn?.length) {
      const fresh = freshProj(w, f, r.def.spawn[0].proj);
      if (!fresh.length) return;
      r.busChk = true;
      const e = escolha(f, 3);
      if (e === 'a') { const p0 = fresh[0], q = spawnProjAt(w, f, p0.def, p0.base, p0.x, p0.y + 8, p0.dir, { z: p0.z }); q.vx = p0.vx * 0.8; logMv(w, 'e:buscape2'); }
      if (e === 'b') for (const p of fresh) p.t -= 2;
    }
  },
};
