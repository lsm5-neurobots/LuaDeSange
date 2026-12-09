// Gimmick de Olinda (carnaval): bonecos gigantes caídos na rua viram arma de cenário.
//  · Líder perto de um boneco caído: J = "pegar boneco". Carregando, cada J é um golpe LARGO (giro do boneco) com alcance
//    enorme na frente: dano alto e zumbis voando. 6 golpes; no último o boneco se desmancha em cacos de papel machê,
//    confete, serpentina e espuma. Cair/trocar de líder larga o boneco no chão (com os golpes que sobraram).
//  · Sem bonecos no chão nem na mão, outro boneco TOMBA na rua 12 s depois — faixa avisada 1 s antes: derruba quem
//    estiver embaixo (zumbis e squad).
// Cada golpe que acerta zumbi conta 1 uso. Squad automático (sem manual): o líder pega e gira sozinho.
// Arte: GIM_OLINDA (art-src/map/olinda.js): ol_bonecoChao, ol_boneco, ol_bonecoPedacos.
import { registerGimmick, type GimmickCtx } from './registro';
import { alvosF, alvosZ, avisoFaixa, caixa, dica, encOf, exclama, feriF, feriZ, lentoF, novoProp, tirarProp, type Prop } from '../encontros/estado';
import { damageZ, launch } from '../combat';
import { meleeBase } from '../fighter';
import { clampY, rnd, type Fighter, type World } from '../world';
import { gDraw, gFx, gFxDraw, gFxTick, gWarmQueue, gWarmStep, type GFx } from './_gimart';

const USOS = 6;
/** alcance do giro (lógico, à frente) · meia altura · multiplicador do dano corpo a corpo base */
const ALC = 104, ALC_Y = 24, DANO = 2.4;
/** duração do giro (s) · instante do acerto · tempo pra outro boneco tombar */
const GIRO = 0.46, GIRO_HIT = 0.13, REPOE = 12, AVISO = 1;
/** meia largura do boneco caído (lógico) */
const MEIO = 52;
const CORES: [string, string][] = [['#e8a03a', '#3a6ad0'], ['#c83a8a', '#ffd23f'], ['#2a8a5a', '#e83a3a'], ['#3a6ad0', '#ff8a2a']];

interface Chao { p: Prop; usos: number; cor: [string, string]; face: 1 | -1; aviso: number }
interface Carga { f: Fighter; usos: number; cor: [string, string]; giro: number; hit: boolean; p: Prop; cd: number }
interface St { chao: Chao[]; carga: Carga | null; repoe: number; fx: GFx[]; q?: [string, number, any?][]; prevJ?: World['manualJ']; myJ?: World['manualJ'] }
const S = (g: GimmickCtx) => g.st as unknown as St;
const op = (c: [string, string]) => ({ cor: c[0], cor2: c[1] });

function noChao(w: World, st: St, x: number, y: number, usos: number, cor: [string, string], aviso = 0): Chao {
  const b: Chao = { p: null as unknown as Prop, usos, cor, face: rnd() < 0.5 ? 1 : -1, aviso };
  b.p = novoProp(w, 'ol_boneco', 'boneco', x, y, 40, 1e9, (c, cam, p) => {
    if (b.aviso > 0) return; // ainda não caiu
    const L = w.fs[0], perto = !!L && !L.down && !st.carga && Math.abs(L.x - p.x) < MEIO && Math.abs(L.y - p.y) < 14;
    const fi = perto && Math.floor(w.clock * 6) % 2 ? 1 : 0;
    if (!gDraw(c, w, 'ol_bonecoChao', fi, p.x - cam, p.y, b.face, { opts: op(cor) })) {
      caixa(c, p.x - cam - MEIO, p.y - 14, MEIO * 2 - 20, 12, cor[0]); c.fillStyle = '#e0a070'; c.beginPath(); c.arc(Math.round(p.x - cam + b.face * (MEIO - 12)), p.y - 14, 13, 0, Math.PI * 2); c.fill();
    }
    if (perto) exclama(c, w, p.x, p.y - 40, cam);
  });
  b.p.soZumbi = true; // golpes do squad passam reto (só se pega com J)
  b.p.hide = aviso > 0; // ainda no ar: sem sombra nem desenho no chão
  st.chao.push(b);
  return b;
}

function pegar(w: World, st: St, f: Fighter, b: Chao): void {
  tirarProp(w, b.p); st.chao.splice(st.chao.indexOf(b), 1);
  const C: Carga = { f, usos: b.usos, cor: b.cor, giro: 0, hit: false, cd: 0, p: null as unknown as Prop };
  C.p = novoProp(w, 'ol_bonecoMao', 'boneco', f.x, f.y + 0.6, 0, 1e9, (c, cam) => {
    const F = C.f, t = GIRO - C.giro;
    const fi = C.giro <= 0 ? 0 : t < 0.08 ? 1 : t < 0.2 ? 2 : 3;
    const x = F.x - cam + F.face * 6, y = F.y - (F.z || 0) - 22;
    if (!gDraw(c, w, 'ol_boneco', fi, x, y, F.face, { opts: op(C.cor) })) {
      c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(F.face, 1); c.rotate(fi === 0 ? -0.3 : fi === 1 ? -0.6 : fi === 2 ? 0.7 : 1.6);
      caixa(c, -8, -70, 16, 60, C.cor[0]); c.fillStyle = '#e0a070'; c.beginPath(); c.arc(0, -82, 15, 0, Math.PI * 2); c.fill(); c.restore();
    }
    // golpes que sobram (barrinha amarela sobre a cabeça)
    c.fillStyle = '#170b1c'; c.fillRect(Math.round(F.x - cam) - 10, Math.round(F.y - 104), 20, 3);
    c.fillStyle = '#ffd23f'; c.fillRect(Math.round(F.x - cam) - 9, Math.round(F.y - 103), Math.round(18 * C.usos / USOS), 1);
  });
  st.carga = C;
  w.fx('tag', 'BONECÃO!', f.x, f.y - 92);
  dica(w, `Boneco gigante: ${C.usos} giros (J)`, 2);
}

function girar(w: World, st: St, C: Carga): void {
  if (C.giro > 0) return;
  C.giro = GIRO; C.hit = false;
  lentoF(C.f, 0.85, GIRO); // planta o pé no giro
}

function quebrar(w: World, st: St, C: Carga): void {
  const f = C.f;
  gFx(st.fx, 'ol_bonecoPedacos', f.x + f.face * 40, f.y, 14, f.face, op(C.cor));
  w.fx('burst', 'QUEBROU!', f.x + f.face * 30, f.y - 70); w.shake = Math.max(w.shake, 0.15);
  const conf = ['#ff4a5a', '#ffd23f', '#3ad0d0', '#7af07a', '#e83a8a'];
  for (let i = 0; i < 16; i++) w.sparks.push({ x: f.x + f.face * 40, y: f.y - 60, vx: (rnd() - 0.5) * 160, vy: -60 - rnd() * 80, t: 0, c: conf[i % conf.length] });
  tirarProp(w, C.p); st.carga = null; st.repoe = REPOE;
}

function largar(w: World, st: St, C: Carga): void {
  tirarProp(w, C.p); st.carga = null;
  noChao(w, st, C.f.x + C.f.face * 20, clampY(C.f.y + 2), C.usos, C.cor);
  w.fx('tag', 'LARGOU', C.f.x, C.f.y - 80);
}

registerGimmick('olinda_bonecos', {
  start(w, g) {
    const st = S(g); st.chao = []; st.carga = null; st.repoe = 0; st.fx = [];
    const L = g.x1 - g.x0;
    noChao(w, st, g.x0 + L * 0.3, 190, USOS, CORES[0]);
    noChao(w, st, g.x0 + L * 0.72, 160, USOS, CORES[1]);
    st.q = gWarmQueue(w, [...CORES.slice(0, 2).flatMap((c) => [['ol_bonecoChao', op(c)], ['ol_boneco', op(c)]] as [string, any][]), ['ol_bonecoPedacos', op(CORES[0])]]);
    // J do líder: pegar / girar (encadeado com o que já existia: baú, encontro, arma genérica)
    st.prevJ = w.manualJ;
    st.myJ = (f, commit) => {
      if (f === w.fs[0] && !f.down) {
        const C = st.carga;
        if (C && C.f === f) { if (commit) girar(w, st, C); return 'girar boneco'; }
        if (!C && !encOf(w).arma) { // com a arma genérica do cenário na mão, o J segue pra ela (não pega boneco junto)
          const b = st.chao.find((o) => o.aviso <= 0 && Math.abs(o.p.x - f.x) < MEIO && Math.abs(o.p.y - f.y) < 14);
          if (b) { if (commit) pegar(w, st, f, b); return 'pegar boneco'; }
        }
      }
      return st.prevJ?.(f, commit) ?? null;
    };
    w.manualJ = st.myJ;
    dica(w, 'Boneco gigante caído: pegue com J e gire nos zumbis!', 3);
  },

  tick(w, g, dt) {
    const st = S(g);
    gWarmStep(w, st.q);
    gFxTick(w, st.fx, dt);
    const C = st.carga;
    if (C) {
      const f = C.f;
      C.p.x = f.x; C.p.y = f.y + 0.6;
      if (f.down || f !== w.fs[0]) { largar(w, st, C); }
      else {
        if (!w.cfg.manual) { // squad automático: gira quando tem zumbi na frente
          C.cd -= dt;
          if (C.cd <= 0 && alvosZ(w).some((z) => (z.x - f.x) * f.face > -10 && (z.x - f.x) * f.face < ALC * 0.8 && Math.abs(z.y - f.y) < ALC_Y)) { C.cd = 0.9; girar(w, st, C); }
        }
        if (C.giro > 0) {
          C.giro -= dt;
          if (!C.hit && GIRO - C.giro >= GIRO_HIT) {
            C.hit = true;
            const base = meleeBase(w, f) * DANO;
            let n = 0;
            for (const z of alvosZ(w)) {
              const dx = (z.x - f.x) * f.face;
              if (dx > -14 && dx < ALC + z.K.w / 2 && Math.abs(z.y - f.y) < ALC_Y && (z.z || 0) < 70) {
                n++; damageZ(w, z, base, 3, f);
                if (!z.dead && !z.boss) launch(z, f.face, 175);
              }
            }
            w.shake = Math.max(w.shake, n ? 0.16 : 0.06);
            if (n) { w.hitstop = Math.max(w.hitstop, 0.07); w.fx('burst', n > 2 ? 'STRIKE!' : 'POF!', f.x + f.face * 60, f.y - 60); g.usar(); }
            C.usos--;
          }
          if (C.giro <= 0 && C.usos <= 0) quebrar(w, st, C);
        }
      }
    } else {
      if (!w.cfg.manual) { const f = w.fs[0]; const b = f && !f.down && !encOf(w).arma ? st.chao.find((o) => o.aviso <= 0 && Math.abs(o.p.x - f.x) < MEIO && Math.abs(o.p.y - f.y) < 14) : null; if (b) pegar(w, st, f, b); }
      if (!st.chao.length && (st.repoe -= dt) <= 0) { // outro boneco tomba na rua (avisado)
        const x = w.cam + 70 + rnd() * (w.W - 140), y = clampY(152 + rnd() * 48);
        noChao(w, st, x, y, USOS, CORES[Math.floor(rnd() * CORES.length)], AVISO);
        w.fx('tag', 'BONECO CAINDO!', x, y - 80);
      }
    }
    for (const b of st.chao) if (b.aviso > 0) {
      b.aviso -= dt;
      if (b.aviso <= 0) {
        b.p.hide = false;
        const x0 = b.p.x - MEIO, x1 = b.p.x + MEIO;
        w.shake = Math.max(w.shake, 0.22); w.fx('burst', 'TUM!', b.p.x, b.p.y - 30);
        for (const f of alvosF(w)) if (f.x > x0 && f.x < x1 && Math.abs(f.y - b.p.y) < 12) feriF(w, f, 0.07, { push: Math.sign(f.y - b.p.y || 1) * 6 });
        for (const z of alvosZ(w)) if (z.x > x0 && z.x < x1 && Math.abs(z.y - b.p.y) < 14) feriZ(w, z, 0.4, b.face);
      }
    }
  },

  draw(c, w, g, cam, camada) {
    const st = S(g);
    if (camada === 'chao') { for (const b of st.chao) if (b.aviso > 0) avisoFaixa(c, w, b.p.x - MEIO, b.p.x + MEIO, b.p.y, 22, cam); return; }
    for (const b of st.chao) if (b.aviso > 0) { // boneco despencando do alto (cai de pé e tomba)
      const k = 1 - b.aviso / AVISO, x = b.p.x - cam, y = b.p.y - 140 * (1 - k * k);
      if (k > 0.35) gDraw(c, w, 'ol_boneco', 0, x, y, b.face, { opts: op(b.cor), rot: b.face * (k - 0.35) * 2.2, alpha: 0.95 });
    }
    gFxDraw(c, w, st.fx, cam);
  },

  end(w, g) {
    const st = S(g);
    for (const b of st.chao ?? []) tirarProp(w, b.p);
    if (st.carga) tirarProp(w, st.carga.p);
    st.chao = []; st.carga = null; st.fx = [];
    if (st.myJ && w.manualJ === st.myJ) w.manualJ = st.prevJ;
  },

  hud(_w, g) {
    const C = S(g).carga;
    return C ? `Boneco gigante: ${C.usos} giro${C.usos === 1 ? '' : 's'} (J)` : 'Pegue o boneco gigante (J)';
  },
});
