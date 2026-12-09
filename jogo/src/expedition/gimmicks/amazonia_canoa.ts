// Gimmick 'amazonia_canoa' (Amazônia · trecho de rio): a luta é numa BALSA de toras descendo o rio.
//  · o rio corre (água ladrilhada rolando); a balsa fica fixa na tela, as pontas são água aberta:
//    squad não sai da balsa; zumbi arremessado/derrubado pra fora das pontas cai no rio (afoga = uso do gimmick);
//  · zumbis chegam em CANOAS que encostam do lado de lá (aparece a canoa, "!" por 1 s) e pulam pra balsa;
//  · o BALANÇO periódico (aviso + empurrão pra frente/trás + queda na beirada) vem do perigo 'plataformaMovel'
//    que os dados põem na arena; aqui só redesenhamos o aviso por cima do chão opaco;
//  · TRONCOS à deriva varrem uma faixa da balsa (aviso de 1 s + seta): pule ou esquive; derrubam quem estiver no chão,
//    inclusive zumbis (uso do gimmick).
import { registerGimmick, type GimmickCtx } from './registro';
import { YMAX, YMIN, clampY, rnd, type World, type Zombie } from '../world';
import { alvosF, alvosZ, avisoFaixa, encOf, exclama, feriF, feriZ, setaBorda } from '../encontros/estado';
import { stunF } from '../fighter';
import { killZ } from '../combat';
import { foraDaTela, invencivel, mDraw, mTile, noAr, pulando, soltar, startHop, tickHops, warmQueue, warmStep, type Hop } from './_mapgim';

const M = 'AMAZONIA' as const;
const BANDA = { y0: YMIN + 9, y1: YMAX - 7 };
/** balsa na tela: x esquerdo, largura (300 = 600 un.), topo do desenho */
const BX = 42, BW = 300, BY = 147, Y_FRENTE = 201;
/** correnteza (px/s) */
const RIO = 70;
export const CANOA = { vel: 140, aviso: 1.0, max: 3, intervalo: 0.35, pulo: 0.5, alto: 22, ground: 147 };
export const TRONCO = { espera0: 5, espera: [7, 10] as const, aviso: 1.0, vel: 170, tol: 9, meio: 40, alto: 12, danoF: 0.08, danoZ: 0.25, stunF: 0.6 };

interface Canoa { x: number; tx: number; dir: 1 | -1; fase: 'chega' | 'para' | 'sai'; t: number; zs: Zombie[] }
interface Tronco { fase: 'aviso' | 'rola'; t: number; y: number; x: number; dir: 1 | -1; hit: Set<unknown> }
interface Fx { k: string; x: number; y: number; t: number; fps: number; face: number }
interface St { scroll: number; seen: Set<number>; canoas: Canoa[]; hops: Hop[]; tr: Tronco | null; trT: number; band: boolean; warm: [string, number, any?][]; fx: Fx[] }
const S = (g: GimmickCtx) => g.st as St;

const xa = (w: World) => w.cam + BX + 6, xb = (w: World) => w.cam + BX + BW - 6;

function respingo(w: World, st: St, x: number, y: number): void {
  st.fx.push({ k: 'amz_respingo', x, y, t: 0, fps: 12, face: 1 });
  for (let i = 0; i < 5; i++) w.sparks.push({ x, y: y - 6, vx: (rnd() - 0.5) * 80, vy: -40 - rnd() * 50, t: 0, c: i % 2 ? '#a8d8d0' : '#f4f8f0' });
}

/** segura o zumbi em pé dentro da canoa (o motor o vê "no ar" e não mexe). */
function naCanoa(z: Zombie, x: number): void {
  z.x = x; z.y = BANDA.y0 - 2; z.z = 4;
  z.air = { vz: 1, vx: 0, spin: 0, gimHop: true } as any; z.state = 'air'; z.down = null;
}

registerGimmick('amazonia_canoa', {
  start(w, g) {
    const R = encOf(w).run;
    const st: St = {
      scroll: 0, seen: new Set(w.zs.map((z) => z.uid)), canoas: [], hops: [], tr: null, trT: TRONCO.espera0, fx: [],
      band: !!R?.perigos.some((p) => p.tipo === 'plataformaMovel'),
      warm: warmQueue(w, M, [['amz_agua'], ['amz_balsa'], ['amz_balsa_frente'], ['amz_canoa'], ['amz_tronco'], ['amz_respingo']]),
    };
    g.st = st as any;
  },

  tick(w, g, dt) {
    const st = S(g);
    warmStep(w, M, st.warm, 2);
    st.scroll += RIO * dt;

    // squad preso na balsa
    for (const f of alvosF(w)) {
      f.x = Math.max(xa(w), Math.min(xb(w), f.x));
      if (!st.band) f.y = Math.max(BANDA.y0, Math.min(BANDA.y1, f.y));
    }
    // zumbi fora das pontas: arremessado/derrubado/no ar afunda; andando, a beirada segura
    for (const z of alvosZ(w)) {
      if (z.boss || pulando(z) || foraDaTela(w, z, -2)) continue;
      if (z.x >= xa(w) - 4 && z.x <= xb(w) + 4) continue;
      if (z.air || z.state === 'down' || z.state === 'hurt') {
        respingo(w, st, z.x, z.y); w.fx('tag', 'AFUNDOU!', z.x, z.y - 40);
        encOf(w).met.perigoAbates++; killZ(w, z, z.air?.by ?? null); g.usar();
      } else z.x = Math.max(xa(w) - 4, Math.min(xb(w) + 4, z.x));
    }

    // ---- canoas: os zumbis novos (fora da tela) chegam embarcados ----
    for (const z of w.zs) {
      if (z.dead || z.boss || st.seen.has(z.uid)) continue;
      st.seen.add(z.uid);
      if (!foraDaTela(w, z) || z.air) continue;
      const dir: 1 | -1 = z.x < w.cam ? 1 : -1;
      let cn = st.canoas.find((k) => k.fase === 'chega' && k.dir === dir && k.zs.length < CANOA.max);
      if (!cn) {
        const x0 = dir > 0 ? w.cam - 80 : w.cam + w.W + 80;
        cn = { x: x0, tx: w.cam + BX + 60 + rnd() * (BW - 120), dir, fase: 'chega', t: 0, zs: [] };
        st.canoas.push(cn);
        w.fx('tag', 'CANOA CHEGANDO!', dir > 0 ? w.cam + 60 : w.cam + w.W - 60, 120);
      }
      cn.zs.push(z);
    }
    for (const cn of st.canoas) {
      cn.t += dt;
      if (cn.fase === 'chega') {
        const d = cn.tx - cn.x;
        cn.x += Math.sign(d) * Math.min(Math.abs(d), CANOA.vel * dt);
        if (Math.abs(d) < 1 && cn.t >= CANOA.aviso) { cn.fase = 'para'; cn.t = 0; }
      } else if (cn.fase === 'para') {
        // um a um, pulam pra balsa
        const vivos = cn.zs.filter((z) => !z.dead && (z.air as any)?.gimHop && !st.hops.some((h) => h.z === z));
        const ja = cn.zs.length - vivos.length;
        if (vivos.length && cn.t >= CANOA.intervalo * (ja + 1) - 0.2) {
          const z = vivos[0];
          st.hops.push(startHop(z, Math.max(xa(w) + 8, Math.min(xb(w) - 8, z.x + (rnd() - 0.5) * 20)), clampY(BANDA.y0 + 10 + rnd() * 28), CANOA.pulo, CANOA.alto, { z0: 6 }));
        }
        if (!vivos.length && cn.t > 0.5) { cn.fase = 'sai'; cn.t = 0; }
      } else cn.x += cn.dir * CANOA.vel * 1.3 * dt;
      // quem ainda está embarcado acompanha a canoa
      let i = 0;
      for (const z of cn.zs) {
        if (z.dead || st.hops.some((h) => h.z === z) || !(z.air as any)?.gimHop) continue;
        if (cn.fase === 'sai') continue;
        naCanoa(z, cn.x + (i - (cn.zs.length - 1) / 2) * 22); i++;
      }
    }
    st.canoas = st.canoas.filter((k) => k.fase !== 'sai' || (k.x > w.cam - 160 && k.x < w.cam + w.W + 160));
    st.hops = tickHops(st.hops, dt);

    // ---- troncos à deriva ----
    const T = st.tr;
    if (!T) {
      if ((st.trT -= dt) <= 0 && w.phase === 'fight') {
        const F = alvosF(w), f = F.length ? F[Math.floor(rnd() * F.length)] : null;
        const y = Math.max(BANDA.y0 + 4, Math.min(BANDA.y1 - 4, f ? f.y + (rnd() - 0.5) * 8 : 177));
        const dir: 1 | -1 = rnd() < 0.5 ? 1 : -1;
        st.tr = { fase: 'aviso', t: TRONCO.aviso, y, x: dir > 0 ? w.cam - 60 : w.cam + w.W + 60, dir, hit: new Set() };
        w.fx('tag', 'TRONCO! PULE!', w.cam + w.W / 2, y - 50);
      }
    } else if (T.fase === 'aviso') {
      if ((T.t -= dt) <= 0) T.fase = 'rola';
    } else {
      T.x += T.dir * TRONCO.vel * dt;
      for (const f of alvosF(w)) {
        if (T.hit.has(f) || Math.abs(f.y - T.y) >= TRONCO.tol || Math.abs(f.x - T.x) >= TRONCO.meio) continue;
        T.hit.add(f);
        if (noAr(f, TRONCO.alto) || invencivel(f)) { w.fx('tag', 'PASSOU!', f.x, f.y - 80); continue; }
        feriF(w, f, TRONCO.danoF, { push: T.dir * 30, heavy: true }); if (!f.down) stunF(w, f, TRONCO.stunF, 'TRONCO!');
        respingo(w, st, f.x, f.y);
      }
      for (const z of alvosZ(w)) {
        if (T.hit.has(z) || z.boss || pulando(z) || Math.abs(z.y - T.y) >= TRONCO.tol || Math.abs(z.x - T.x) >= TRONCO.meio) continue;
        T.hit.add(z);
        if ((z.z || 0) > TRONCO.alto) continue;
        z.x += T.dir * 24; feriZ(w, z, TRONCO.danoZ, T.dir); respingo(w, st, z.x, z.y); g.usar();
      }
      if ((T.dir > 0 && T.x > w.cam + w.W + 70) || (T.dir < 0 && T.x < w.cam - 70)) { st.tr = null; st.trT = TRONCO.espera[0] + rnd() * (TRONCO.espera[1] - TRONCO.espera[0]); }
    }
  },

  draw(c, w, g, cam, camada) {
    const st = S(g);
    if (camada === 'chao') {
      // rio inteiro (duas faixas de ladrilho, a de baixo um pouco mais rápida)
      const fa = Math.floor(w.clock * 6);
      mTile(c, w, M, 'amz_agua', fa, st.scroll, 100);
      mTile(c, w, M, 'amz_agua', fa + 1, st.scroll * 1.25, 185);
      // canoas do lado de lá (atrás da balsa)
      for (const cn of st.canoas) mDraw(c, w, M, 'amz_canoa', Math.floor(w.clock * 4), cn.x - cam, CANOA.ground, cn.dir > 0 ? 1 : -1);
      mDraw(c, w, M, 'amz_balsa', 0, BX, BY + Math.sin(w.clock * 2) * 0.6);
      const P = encOf(w).run?.perigos.find((p) => p.tipo === 'plataformaMovel');
      if (P && P.st.aviso > 0) avisoFaixa(c, w, cam, cam + w.W, P.st.dir > 0 ? P.st.y1 - 5 : P.st.y0 + 5, 10, cam);
      const T = st.tr;
      if (T?.fase === 'aviso') { avisoFaixa(c, w, cam + BX, cam + BX + BW, T.y, TRONCO.tol * 2, cam); setaBorda(c, w, T.y - 8, T.dir); }
      if (T?.fase === 'rola') mDraw(c, w, M, 'amz_tronco', Math.floor(w.clock * 8), T.x - cam, T.y + 2, T.dir);
      return;
    }
    mDraw(c, w, M, 'amz_balsa_frente', Math.floor(w.clock * 3) % 2, BX, Y_FRENTE);
    for (const cn of st.canoas) if (cn.fase === 'chega') exclama(c, w, cn.x, CANOA.ground - 70, cam, '#ff5a3a');
    let j = 0;
    for (const e of st.fx) {
      e.t += 1 / 60;
      const fi = Math.floor(e.t * e.fps);
      if (fi >= 4) continue;
      mDraw(c, w, M, e.k, fi, e.x - cam, e.y, e.face);
      st.fx[j++] = e;
    }
    st.fx.length = j;
  },

  end(_w, g) {
    for (const cn of S(g).canoas) for (const z of cn.zs) soltar(z); for (const h of S(g).hops) soltar(h.z);
  },

  hud(_w, g) {
    return S(g).tr?.fase === 'aviso' ? 'Tronco vindo: PULE!' : 'Jogue os zumbis no rio pelas pontas da balsa';
  },
});
