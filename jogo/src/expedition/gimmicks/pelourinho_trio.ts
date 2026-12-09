// Gimmick do Pelourinho: um trio elétrico desgovernado (sem motorista, som no talo) atravessa a rua de tempos em tempos.
//  · Aviso 1 s antes: faixa larga piscando, seta na borda e o "TRIO!" — depois ele entra pela lateral e VARRE a faixa:
//    zumbis voam longe, o squad apanha e é empurrado. O paredão pulsa e treme a tela no ritmo.
//  · Caixas de som caídas pela rua (e as que despencam do trio a cada passagem): um golpe CHUTA a caixa, que desliza como
//    projétil derrubando os zumbis do caminho e se espatifa (notas musicais, faíscas).
// Conta 1 uso por passagem do trio que acerta zumbi e por caixa chutada que acerta zumbi.
// Arte: GIM_PELOURINHO (art-src/map/pelourinho.js): pe_trio, pe_caixa, pe_caixaQuebra.
import { registerGimmick, type GimmickCtx } from './registro';
import { alvosF, alvosZ, avisoFaixa, caixa, dica, exclama, feriF, feriZ, golpesNoProp, novoProp, setaBorda, tirarProp, type Prop } from '../encontros/estado';
import { launch } from '../combat';
import { clampY, rnd, type World } from '../world';
import { gDraw, gFx, gFxDraw, gFxTick, gWarmQueue, gWarmStep, type GFx } from './_gimart';

const AVISO = 1, PRIMEIRO = 3.5, INTERVALO = 10;
/** velocidade do trio (lógico/s) · meio comprimento · meia profundidade da faixa */
const V_TRIO = 270, MEIO = 128, FAIXA = 17;
/** caixa chutada: velocidade · distância até espatifar · máx. de caixas na rua */
const V_CX = 290, D_CX = 190, MAX_CX = 4;

interface Trio { fase: 'espera' | 'aviso' | 'passa'; t: number; dir: 1 | -1; y: number; x: number; p: Prop | null; feitos: Set<any>; acertou: boolean; pulso: number; soltou: boolean }
interface Cx { p: Prop; voo: { dir: 1 | -1; d: number; feitos: Set<any>; acertou: boolean } | null }
interface St { trio: Trio; cx: Cx[]; fx: GFx[]; q?: [string, number, any?][] }
const S = (g: GimmickCtx) => g.st as unknown as St;

function novaCaixa(w: World, g: GimmickCtx, x: number, y: number): Cx {
  const st = S(g), k: Cx = { p: null as unknown as Prop, voo: null };
  k.p = novoProp(w, 'pe_caixa', 'caixa', x, y, 10, 1e9, (c, cam, p) => {
    const fi = k.voo ? 1 + (Math.floor(k.voo.d / 12) % 3) : 0;
    if (!gDraw(c, w, 'pe_caixa', fi, p.x - cam, p.y, k.voo?.dir ?? 1)) { caixa(c, p.x - cam - 11, p.y - 20, 22, 20, '#3a3446'); c.fillStyle = '#1e1a24'; c.beginPath(); c.arc(Math.round(p.x - cam), p.y - 9, 6, 0, Math.PI * 2); c.fill(); }
  });
  k.p.onHit = (_w, _p, f) => { // chute
    if (k.voo || !f) return;
    k.voo = { dir: f.face as 1 | -1, d: 0, feitos: new Set(), acertou: false };
    w.fx('tag', 'CHUTE!', k.p.x, k.p.y - 34); w.hitstop = Math.max(w.hitstop, 0.05);
  };
  st.cx.push(k);
  return k;
}

function quebrarCaixa(w: World, g: GimmickCtx, k: Cx): void {
  const st = S(g);
  gFx(st.fx, 'pe_caixaQuebra', k.p.x, k.p.y, 16, k.voo?.dir ?? 1);
  w.shake = Math.max(w.shake, 0.08);
  tirarProp(w, k.p); st.cx.splice(st.cx.indexOf(k), 1);
}

registerGimmick('pelourinho_trio', {
  start(w, g) {
    const st = S(g); st.fx = []; st.cx = [];
    st.trio = { fase: 'espera', t: PRIMEIRO, dir: 1, y: 176, x: 0, p: null, feitos: new Set(), acertou: false, pulso: 0, soltou: false };
    const L = g.x1 - g.x0;
    novaCaixa(w, g, g.x0 + L * 0.35, 194); novaCaixa(w, g, g.x0 + L * 0.66, 158);
    st.q = gWarmQueue(w, [['pe_caixa'], ['pe_caixaQuebra'], ['pe_trio']]);
    dica(w, 'Chute as caixas de som nos zumbis — e cuidado com o trio!', 3);
  },

  tick(w, g, dt) {
    const st = S(g), T = st.trio;
    gWarmStep(w, st.q);
    gFxTick(w, st.fx, dt);
    T.t -= dt;
    if (T.fase === 'espera' && T.t <= 0) {
      const F = alvosF(w), f = F.length ? F[Math.floor(rnd() * F.length)] : null;
      T.fase = 'aviso'; T.t = AVISO; T.dir = rnd() < 0.5 ? 1 : -1;
      T.y = clampY((f ? f.y : 176) + (rnd() - 0.5) * 10);
      T.feitos = new Set(); T.acertou = false; T.soltou = false;
      w.fx('tag', 'TRIO ELÉTRICO!', w.cam + w.W / 2, T.y - 70);
    } else if (T.fase === 'aviso' && T.t <= 0) {
      T.fase = 'passa'; T.x = T.dir > 0 ? w.cam - MEIO - 20 : w.cam + w.W + MEIO + 20;
      T.p = novoProp(w, 'pe_trio', 'trio', T.x, T.y, 110, 1e9, (c, cam, p) => {
        const fi = Math.floor(w.clock * 8) % 4;
        if (!gDraw(c, w, 'pe_trio', fi, p.x - cam, p.y, T.dir)) {
          caixa(c, p.x - cam - MEIO, p.y - 68, MEIO * 2, 52, '#ffd23f'); caixa(c, p.x - cam + T.dir * (MEIO - 26) - 24, p.y - 66, 48, 48, '#f2f0e8');
        }
      });
      T.p.soZumbi = true;
    } else if (T.fase === 'passa' && T.p) {
      T.x += T.dir * V_TRIO * dt; T.p.x = T.x;
      if ((T.pulso -= dt) <= 0) { T.pulso = 0.25; w.shake = Math.max(w.shake, 0.05); }
      for (const f of alvosF(w)) if (!T.feitos.has(f) && Math.abs(f.x - T.x) < MEIO && Math.abs(f.y - T.y) < FAIXA) { T.feitos.add(f); feriF(w, f, 0.14, { heavy: true, push: T.dir * 30 }); }
      for (const z of alvosZ(w)) if (!T.feitos.has(z) && Math.abs(z.x - T.x) < MEIO && Math.abs(z.y - T.y) < FAIXA + 2) {
        T.feitos.add(z); feriZ(w, z, 0.6);
        if (!z.dead && !z.boss) { launch(z, T.dir, 230); if (z.air) z.air.vx = T.dir * 170; }
        if (!T.acertou) { T.acertou = true; g.usar(); }
      }
      for (const k of [...st.cx]) if (!k.voo && Math.abs(k.p.x - T.x) < MEIO && Math.abs(k.p.y - T.y) < FAIXA) quebrarCaixa(w, g, k); // passa por cima
      // uma caixa despenca do trio no meio da tela
      if (!T.soltou && Math.abs(T.x - (w.cam + w.W / 2)) < 30 && st.cx.length < MAX_CX) {
        T.soltou = true;
        const ny = clampY(T.y + (T.y > 176 ? -24 : 24));
        novaCaixa(w, g, T.x - T.dir * 40, ny);
        for (let i = 0; i < 6; i++) w.sparks.push({ x: T.x - T.dir * 40, y: ny - 10, vx: (rnd() - 0.5) * 80, vy: -40 - rnd() * 40, t: 0, c: '#ffd23f' });
      }
      const fora = T.dir > 0 ? T.x > w.cam + w.W + MEIO + 30 : T.x < w.cam - MEIO - 30;
      if (fora) { tirarProp(w, T.p); T.p = null; T.fase = 'espera'; T.t = INTERVALO - AVISO; }
    }
    // caixas: chute (golpe) e voo
    for (const k of [...st.cx]) {
      if (!k.voo) { golpesNoProp(w, k.p, dt); continue; }
      const V = k.voo, step = V.dir * V_CX * dt;
      k.p.x += step; V.d += Math.abs(step);
      for (const z of alvosZ(w)) if (!V.feitos.has(z) && Math.abs(z.x - k.p.x) < 13 && Math.abs(z.y - k.p.y) < 12 && (z.z || 0) < 24) {
        V.feitos.add(z); feriZ(w, z, 0.4, V.dir);
        if (!V.acertou) { V.acertou = true; g.usar(); }
      }
      if (V.d > D_CX || k.p.x < w.cam + 6 || k.p.x > w.cam + w.W - 6) quebrarCaixa(w, g, k);
    }
  },

  draw(c, w, g, cam, camada) {
    const st = S(g), T = st.trio;
    if (camada === 'chao') {
      if (T?.fase === 'aviso') { avisoFaixa(c, w, w.cam, w.cam + w.W, T.y, FAIXA * 2, cam, '255,60,200'); setaBorda(c, w, T.y - 14, T.dir); }
      return;
    }
    if (T?.fase === 'aviso') { // luz do trio chegando pela borda (pulsa em cores) + "!"
      const ex = T.dir > 0 ? 0 : w.W, cor = ['#ff4a5a', '#ffd23f', '#3ad0d0', '#e83a8a'][Math.floor(w.clock * 8) % 4];
      c.save(); c.globalAlpha = 0.25 + 0.2 * Math.sin(w.clock * 30); c.fillStyle = cor; c.beginPath(); c.ellipse(ex, T.y - 50, 46, 70, 0, 0, Math.PI * 2); c.fill(); c.restore();
      exclama(c, w, w.cam + (T.dir > 0 ? 26 : w.W - 26), T.y - 44, cam, '#ff4ad8');
    }
    gFxDraw(c, w, st.fx, cam);
  },

  end(w, g) {
    const st = S(g);
    if (st.trio?.p) tirarProp(w, st.trio.p);
    for (const k of st.cx ?? []) tirarProp(w, k.p);
    st.cx = []; st.fx = [];
  },

  hud(_w, g) {
    const st = S(g);
    if (st.trio?.fase === 'aviso' || st.trio?.fase === 'passa') return 'TRIO ELÉTRICO! Saia da faixa';
    return st.cx?.length ? 'Chute as caixas de som nos zumbis' : null;
  },
});
