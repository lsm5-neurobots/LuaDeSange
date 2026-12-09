// Gimmick de Olinda (ladeiras): de tempos em tempos desce rolando pela rua um barril pintado de carnaval ou um zumbi
// folião embolado, numa faixa avisada 1 s antes (faixa laranja + seta na borda). Derruba QUEM pegar: squad e zumbis.
// Golpear o rolante devolve ele pro outro lado, mais rápido, e aí ele só derruba zumbis (o jogador usa a ladeira a favor).
// Cada rolante que derruba zumbi conta 1 uso. Arte: GIM_OLINDA (art-src/map/olinda.js): ol_barril, ol_rolante, ol_estilhaco.
import { registerGimmick, type GimmickCtx } from './registro';
import { alvosF, alvosZ, avisoFaixa, caixa, dica, feriF, feriZ, golpesNoProp, novoProp, setaBorda, tirarProp, type Prop } from '../encontros/estado';
import { launch } from '../combat';
import { clampY, rnd, type World } from '../world';
import { gDraw, gFx, gFxDraw, gFxTick, gWarmQueue, gWarmStep, type GFx } from './_gimart';

const AVISO = 1;
/** velocidade (lógico/s): descendo · devolvido */
const V = 200, V_DEV = 270;
/** intervalo entre rolantes (s) · 2 rolantes juntos depois de N s de arena */
const INTERVALO: [number, number] = [5, 7], DUPLO_APOS = 30;

interface Rol { p: Prop | null; kind: 'barril' | 'zumbi'; dir: 1 | -1; y: number; x: number; aviso: number; v: number; dev: boolean; feitos: Set<any>; derrubou: boolean; d: number }
interface St { L: Rol[]; cd: number; fx: GFx[]; q?: [string, number, any?][] }
const S = (g: GimmickCtx) => g.st as unknown as St;

function novo(w: World, g: GimmickCtx, y?: number): Rol {
  const F = alvosF(w), alvo = F.length ? F[Math.floor(rnd() * F.length)] : null;
  const ly = y ?? (alvo ? clampY(alvo.y + (rnd() - 0.5) * 10) : clampY(150 + rnd() * 52));
  const dir: 1 | -1 = rnd() < 0.5 ? 1 : -1; // a ladeira desce pros dois lados conforme a rua
  return { p: null, kind: rnd() < 0.6 ? 'barril' : 'zumbi', dir, y: ly, x: dir > 0 ? w.cam - 24 : w.cam + w.W + 24, aviso: AVISO, v: V, dev: false, feitos: new Set(), derrubou: false, d: 0 };
}

function soltar(w: World, o: Rol): void {
  o.p = novoProp(w, 'ol_rolante', o.kind, o.x, o.y, 11, 1e9, (c, cam, p) => {
    const fi = Math.floor(o.d / 9);
    if (!gDraw(c, w, o.kind === 'barril' ? 'ol_barril' : 'ol_rolante', fi, p.x - cam, p.y, o.dir)) {
      c.fillStyle = '#170b1c'; c.beginPath(); c.arc(Math.round(p.x - cam), Math.round(p.y - 10), 10, 0, Math.PI * 2); c.fill();
      caixa(c, p.x - cam - 7, p.y - 17, 14, 14, o.kind === 'barril' ? '#a8662e' : '#8aa070');
    }
  });
  o.p.onHit = (_w, _p, f) => { // golpe devolve o rolante
    if (!f || o.dev) return;
    o.dir = f.face as 1 | -1; o.v = V_DEV; o.dev = true; o.feitos.clear();
    w.fx('tag', 'DEVOLVEU!', o.x, o.y - 40); w.hitstop = Math.max(w.hitstop, 0.05);
    for (let i = 0; i < 6; i++) w.sparks.push({ x: o.x, y: o.y - 10, vx: o.dir * (40 + rnd() * 60), vy: -30 - rnd() * 40, t: 0, c: '#ffd23f' });
  };
}

registerGimmick('olinda_ladeira', {
  start(w, g) {
    const st = S(g); st.L = []; st.cd = 2.5; st.fx = [];
    st.q = gWarmQueue(w, [['ol_barril'], ['ol_rolante'], ['ol_estilhaco']]);
    dica(w, 'Ladeira! Coisas rolam rua abaixo — golpeie pra devolver nos zumbis', 3);
  },

  tick(w, g, dt) {
    const st = S(g);
    gWarmStep(w, st.q);
    gFxTick(w, st.fx, dt);
    if ((st.cd -= dt) <= 0) {
      st.cd = INTERVALO[0] + rnd() * (INTERVALO[1] - INTERVALO[0]);
      const a = novo(w, g); st.L.push(a);
      if (g.t > DUPLO_APOS && rnd() < 0.5) { const b = novo(w, g, clampY(a.y + (a.y > 176 ? -26 : 26))); b.dir = a.dir; b.x = a.x; st.L.push(b); }
    }
    const zs = alvosZ(w), fs = alvosF(w);
    for (const o of st.L) {
      if (o.aviso > 0) { o.aviso -= dt; if (o.aviso <= 0) soltar(w, o); continue; }
      const step = o.dir * o.v * dt;
      o.x += step; o.d += Math.abs(step);
      const p = o.p!; p.x = o.x;
      golpesNoProp(w, p, dt);
      if (!o.dev) for (const f of fs) if (!o.feitos.has(f) && Math.abs(f.x - o.x) < 12 && Math.abs(f.y - o.y) < 10) { o.feitos.add(f); feriF(w, f, 0.09, { push: o.dir * 22 }); }
      for (const z of zs) if (!o.feitos.has(z) && Math.abs(z.x - o.x) < 13 && Math.abs(z.y - o.y) < 11 && (z.z || 0) < 20) {
        o.feitos.add(z); feriZ(w, z, o.dev ? 0.5 : 0.35);
        if (!z.dead && !z.boss) launch(z, o.dir, 140);
        if (!o.derrubou) { o.derrubou = true; g.usar(); }
      }
    }
    // saiu da tela: some (o devolvido se espatifa na borda)
    st.L = st.L.filter((o) => {
      if (o.aviso > 0) return true;
      const fora = o.x < w.cam - 40 || o.x > w.cam + w.W + 40;
      if (o.dev && (o.x < w.cam + 6 || o.x > w.cam + w.W - 6)) { gFx(st.fx, 'ol_estilhaco', o.x, o.y, 18, o.dir); w.shake = Math.max(w.shake, 0.1); if (o.p) tirarProp(w, o.p); return false; }
      if (fora) { if (o.p) tirarProp(w, o.p); return false; }
      return true;
    });
  },

  draw(c, w, g, cam, camada) {
    const st = S(g);
    if (camada === 'chao') {
      for (const o of st.L) if (o.aviso > 0) { avisoFaixa(c, w, w.cam, w.cam + w.W, o.y, 14, cam, '255,170,40'); setaBorda(c, w, o.y - 12, o.dir); }
      return;
    }
    gFxDraw(c, w, st.fx, cam);
  },

  end(w, g) {
    const st = S(g);
    for (const o of st.L ?? []) if (o.p) tirarProp(w, o.p);
    st.L = []; st.fx = [];
  },

  hud(_w, g) { return S(g).L?.some((o) => o.aviso > 0) ? 'Vem coisa rolando: saia da faixa!' : 'Golpeie o que rola pra devolver nos zumbis'; },
});
