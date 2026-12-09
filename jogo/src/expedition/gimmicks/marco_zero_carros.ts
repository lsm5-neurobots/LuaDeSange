// Gimmick do Marco Zero: carros abandonados e postes de concreto na rua.
//  · Carro: vai sendo DESTRUÍDO a cada golpe (CARRO_GOLPES; zumbi arremessado nele vale ZUMBI_GOLPES): amassa, quebra
//    vidro, solta fumaça cada vez mais grossa e só então pega fogo (1 s de aviso: círculo + "!") e EXPLODE em área — fere
//    zumbis (muito) e o squad (pouco); encadeia nos carros e postes perto. Vira carcaça.
//  · Poste: cada golpe racha o concreto e ele inclina mais (POSTE_GOLPES); no último balança 1 s com a faixa de queda
//    avisada e tomba pro lado de quem bateu, derrubando quem estiver na faixa. Explosão perto derruba direto. Fica caído.
// Cada explosão e cada poste derrubado conta 1 uso (desafio 'usarGimmick'). Arte: GIM_MZ (art-src/map/marco-zero.js).
import { registerGimmick, type GimmickCtx } from './registro';
import {
  alvosF, alvosZ, avisoCirculo, avisoFaixa, caixa, dica, exclama, explosao, feriF, feriZ, golpesNoProp, novoProp, type Prop,
} from '../encontros/estado';
import { rnd, type World, type Zombie } from '../world';
import { gDraw, gFx, gFxDraw, gFxTick, gWarmQueue, gWarmStep, type GFx } from './_gimart';

const CORES = ['#c83a3a', '#3a6ab8', '#e8c03a', '#d8d0c0', '#5a8a4a'];
/** aviso antes de explodir/tombar (s) · aviso encadeado (explosão vizinha) */
const AVISO = 1, AVISO_CADEIA = 0.55;
/** raio da explosão (lógico) · fração da vida: squad / zumbis */
const R_EXP = 62, EXP_F = 0.12, EXP_Z = 0.65;
/** comprimento do poste caído (lógico) · meia altura da faixa */
const POSTE_LEN = 128, POSTE_H = 8;
/** golpes até o carro pegar fogo · quanto vale um zumbi arremessado contra ele · golpes até o poste tombar */
const CARRO_GOLPES = 6, ZUMBI_GOLPES = 3, POSTE_GOLPES = 5;

interface Carro { p: Prop; est: 'inteiro' | 'fogo' | 'carcaca'; fuse: number; cor: string; face: 1 | -1; dano: number; tremor: number; zcd: number }
interface Poste { p: Prop; est: 'pe' | 'aviso' | 'caindo' | 'caido'; t: number; dir: 1 | -1; dano: number; tremor: number }
interface St { carros: Carro[]; postes: Poste[]; fx: GFx[]; q?: [string, number, any?][] }

const S = (g: GimmickCtx) => g.st as unknown as St;

function acender(c: Carro, fuse: number, w: World): void {
  if (c.est !== 'inteiro') { if (c.est === 'fogo') c.fuse = Math.min(c.fuse, fuse); return; }
  c.est = 'fogo'; c.fuse = fuse;
  w.fx('tag', 'FOGO!', c.p.x, c.p.y - 60);
  for (let i = 0; i < 8; i++) w.sparks.push({ x: c.p.x + (rnd() - 0.5) * 60, y: c.p.y - 30, vx: (rnd() - 0.5) * 60, vy: -40 - rnd() * 40, t: 0, c: i % 2 ? '#ffa424' : '#ffe14a' });
}

function tombar(P: Poste, dir: 1 | -1, w: World): void {
  if (P.est !== 'pe') return;
  P.est = 'aviso'; P.t = AVISO; P.dir = dir;
  w.fx('tag', 'POSTE!', P.p.x, P.p.y - 120);
}

/** Golpe no carro inteiro: amassa, estilhaça, fumaça; no limite pega fogo. */
function danificar(c: Carro, n: number, dir: number, w: World): void {
  if (c.est !== 'inteiro') return;
  c.dano += n; c.tremor = 0.18;
  const k = c.dano / CARRO_GOLPES, x = c.p.x, y = c.p.y;
  for (let i = 0; i < 5; i++) w.sparks.push({ x: x + (rnd() - 0.5) * 50, y: y - 20 - rnd() * 16, vx: dir * (30 + rnd() * 60), vy: -40 - rnd() * 50, t: 0, c: i % 2 ? '#cfe6ff' : '#ffd23f' });
  if (c.dano >= CARRO_GOLPES) { acender(c, AVISO, w); return; }
  w.fx('tag', k < 0.4 ? 'AMASSOU!' : k < 0.75 ? 'VIDRO!' : 'FUMAÇA!', x, y - 56);
}

/** Golpe no poste em pé: racha e inclina; no limite tomba pro lado de quem bateu. */
function rachar(P: Poste, dir: 1 | -1, w: World): void {
  if (P.est !== 'pe') return;
  P.dano++; P.tremor = 0.2; P.dir = dir;
  for (let i = 0; i < 4; i++) w.sparks.push({ x: P.p.x, y: P.p.y - 20 - rnd() * 30, vx: dir * (20 + rnd() * 50), vy: -30 - rnd() * 40, t: 0, c: '#a8a0a6' });
  if (P.dano >= POSTE_GOLPES) tombar(P, dir, w);
  else w.fx('tag', P.dano >= POSTE_GOLPES - 1 ? 'VAI CAIR!' : 'CRAC!', P.p.x, P.p.y - 110);
}

function explodir(w: World, g: GimmickCtx, c: Carro): void {
  const st = S(g), x = c.p.x, y = c.p.y;
  c.est = 'carcaca';
  explosao(w, x, y, R_EXP, EXP_F, EXP_Z); // fere squad e zumbis (e arma os carros-bomba genéricos, se houver)
  gFx(st.fx, 'mz_explosao', x, y + 1, 16);
  w.hitstop = Math.max(w.hitstop, 0.06);
  g.usar();
  for (const o of st.carros) if (o !== c && Math.hypot(o.p.x - x, (o.p.y - y) * 2.2) < R_EXP + 40) acender(o, AVISO_CADEIA, w);
  for (const P of st.postes) if (Math.hypot(P.p.x - x, (P.p.y - y) * 2.2) < R_EXP + 30) tombar(P, (Math.sign(P.p.x - x) || 1) as 1 | -1, w);
}

/** Zumbi voando (arremessado ou mandado longe) passando pelo carro. */
function zumbiVoando(z: Zombie): boolean {
  const a = z.air as any;
  return !!a && (a.thrown || a.far || Math.abs(a.vx) > 70) && (z.z || 0) < 48;
}

registerGimmick('marco_zero_carros', {
  start(w, g) {
    const st = S(g); st.carros = []; st.postes = []; st.fx = [];
    const L = g.x1 - g.x0, cor = () => CORES[Math.floor(rnd() * CORES.length)];
    const pos: [number, number][] = [[0.24, 164], [0.74, 194]];
    for (const [r, y] of pos) {
      const c: Carro = { p: null as unknown as Prop, est: 'inteiro', fuse: 0, cor: cor(), face: rnd() < 0.5 ? 1 : -1, dano: 0, tremor: 0, zcd: 0 };
      c.p = novoProp(w, 'mz_carro', 'carro', g.x0 + L * r, y, 34, 1e9, (cx, cam, p) => {
        const fi = c.est === 'inteiro' ? 0 : c.est === 'carcaca' ? 4 : 1 + (Math.floor(w.clock * 10) % 3);
        const shake = (c.est === 'fogo' && c.fuse < 0.5) || c.tremor > 0 ? Math.round(Math.sin(w.clock * 60) * (c.tremor > 0 ? 2 : 1)) : 0;
        if (!gDraw(cx, w, 'mz_carro', fi, p.x - cam + shake, p.y, c.face, { opts: { cor: c.cor } })) {
          caixa(cx, p.x - cam - 50, p.y - 26, 100, 22, c.est === 'carcaca' ? '#3a2e30' : c.cor); caixa(cx, p.x - cam - 22, p.y - 42, 44, 16, c.est === 'carcaca' ? '#2a2228' : '#3e5a8a');
        }
        if (c.est === 'inteiro' && c.dano > 0) danoCarro(cx, c, p.x - cam + shake, p.y);
      });
      c.p.st.carro = c;
      c.p.onHit = (_w, _p, f) => { if (c.est === 'inteiro') danificar(c, 1, f?.face ?? 1, w); else if (f) w.sparks.push({ x: c.p.x, y: c.p.y - 30, vx: f.face * 40, vy: -50, t: 0, c: '#ffd23f' }); };
      st.carros.push(c);
    }
    for (const [r, y] of [[0.5, 152], [0.94, 178]] as [number, number][]) {
      const P: Poste = { p: null as unknown as Prop, est: 'pe', t: 0, dir: 1, dano: 0, tremor: 0 };
      P.p = novoProp(w, 'mz_poste', 'poste', g.x0 + L * r, y, 7, 1e9, (cx, cam, p) => {
        let fi = 0, rot = 0;
        if (P.est === 'pe' && P.dano > 0) rot = (P.dano / POSTE_GOLPES) * 0.09 + (P.tremor > 0 ? Math.sin(w.clock * 50) * 0.025 : 0); // inclina a cada golpe
        else if (P.est === 'aviso') rot = 0.09 + Math.sin(w.clock * 40) * 0.05 * (1 - P.t);
        else if (P.est === 'caindo') fi = P.t > 0.12 ? 1 : 2;
        else if (P.est === 'caido') fi = P.t > 0 ? 3 : 4;
        if (!gDraw(cx, w, 'mz_poste', fi, p.x - cam, p.y, P.dir, { rot: rot * P.dir })) {
          if (P.est === 'caido') caixa(cx, p.x - cam + (P.dir > 0 ? 0 : -POSTE_LEN), p.y - 5, POSTE_LEN, 5, '#7c7482'); else caixa(cx, p.x - cam - 3, p.y - 124, 6, 124, '#7c7482', '#a8a0a6');
        }
      });
      P.p.onHit = (_w, _p, f) => rachar(P, (f?.face ?? 1) as 1 | -1, w);
      st.postes.push(P);
    }
    st.q = gWarmQueue(w, [['mz_explosao'], ['mz_poste'], ...st.carros.map((c) => ['mz_carro', { cor: c.cor }] as [string, any])]);
    dica(w, 'Bata nos carros até pegar fogo (ou jogue zumbis neles): EXPLODEM!', 3);
  },

  tick(w, g, dt) {
    const st = S(g);
    gWarmStep(w, st.q);
    gFxTick(w, st.fx, dt);
    const zs = alvosZ(w);
    for (const c of st.carros) {
      const p = c.p;
      if (p.flash > 0) p.flash -= dt;
      if (c.tremor > 0) c.tremor -= dt;
      if (c.zcd > 0) c.zcd -= dt;
      // fumaça cada vez mais grossa conforme amassa
      if (c.est === 'inteiro' && c.dano >= 2 && rnd() < 0.08 * c.dano) w.sparks.push({ x: p.x + (rnd() - 0.4) * 30, y: p.y - 34, vx: (rnd() - 0.5) * 10, vy: -30 - rnd() * 20, t: 0, c: c.dano >= 4 ? '#3a3440' : '#8a8494' });
      if (c.est !== 'carcaca') golpesNoProp(w, p, dt); // golpe do squad → onHit acende
      if (c.est === 'inteiro') {
        if (c.zcd <= 0) for (const z of zs) if (zumbiVoando(z) && Math.abs(z.x - p.x) < 52 && Math.abs(z.y - p.y) < 14) { c.zcd = 0.5; danificar(c, ZUMBI_GOLPES, Math.sign(z.x - p.x) || 1, w); break; }
      } else if (c.est === 'fogo') {
        c.fuse -= dt;
        if (rnd() < 0.3) w.sparks.push({ x: p.x + (rnd() - 0.5) * 70, y: p.y - 40 - rnd() * 20, vx: (rnd() - 0.5) * 20, vy: -60, t: 0, c: rnd() < 0.5 ? '#ffa424' : '#ffe14a' });
        if (c.fuse <= 0) explodir(w, g, c);
      }
    }
    for (const P of st.postes) {
      if (P.tremor > 0) P.tremor -= dt;
      if (P.est === 'pe') { golpesNoProp(w, P.p, dt); continue; }
      P.t -= dt;
      if (P.est === 'aviso' && P.t <= 0) { P.est = 'caindo'; P.t = 0.24; }
      else if (P.est === 'caindo' && P.t <= 0) {
        P.est = 'caido'; P.t = 0.5; g.usar();
        const x0 = Math.min(P.p.x, P.p.x + P.dir * POSTE_LEN), x1 = Math.max(P.p.x, P.p.x + P.dir * POSTE_LEN), y = P.p.y;
        w.shake = Math.max(w.shake, 0.28); w.fx('burst', 'CRASH!', (x0 + x1) / 2, y - 30);
        for (const f of alvosF(w)) if (f.x >= x0 && f.x <= x1 && Math.abs(f.y - y) < POSTE_H + 4) feriF(w, f, 0.1, { heavy: true, push: P.dir * 10 });
        for (const z of alvosZ(w)) if (z.x >= x0 - 4 && z.x <= x1 + 4 && Math.abs(z.y - y) < POSTE_H + 6) feriZ(w, z, 0.55, P.dir);
        for (const c of st.carros) if (c.p.x >= x0 - 20 && c.p.x <= x1 + 20 && Math.abs(c.p.y - y) < 18) acender(c, AVISO_CADEIA, w);
        for (let i = 0; i < 10; i++) w.sparks.push({ x: P.p.x + P.dir * (POSTE_LEN - 10), y: y - 6, vx: (rnd() - 0.5) * 120, vy: -50 - rnd() * 60, t: 0, c: i % 2 ? '#ffffff' : '#ffe14a' });
      }
    }
  },

  draw(c, w, g, cam, camada) {
    const st = S(g);
    if (camada === 'chao') {
      for (const k of st.carros) if (k.est === 'fogo') avisoCirculo(c, w, k.p.x, k.p.y, R_EXP, cam, '255,90,30');
      for (const P of st.postes) if (P.est === 'aviso' || P.est === 'caindo') avisoFaixa(c, w, P.p.x, P.p.x + P.dir * POSTE_LEN, P.p.y, POSTE_H * 2, cam);
      return;
    }
    for (const k of st.carros) if (k.est === 'fogo') exclama(c, w, k.p.x, k.p.y - 96, cam, '#ff7a2a');
    for (const P of st.postes) if (P.est === 'aviso') exclama(c, w, P.p.x + P.dir * 20, P.p.y - 136, cam);
    gFxDraw(c, w, st.fx, cam);
  },

  end(_w, g) {
    // carros e postes FICAM no cenário depois da luta (só param de reagir): o que pegava fogo vira carcaça, o que caía fica caído
    const st = S(g);
    for (const c of st.carros ?? []) { if (c.est === 'fogo') c.est = 'carcaca'; c.tremor = 0; c.p.soZumbi = true; }
    for (const P of st.postes ?? []) { if (P.est === 'aviso' || P.est === 'caindo') { P.est = 'caido'; P.t = 0; } P.tremor = 0; P.p.soZumbi = true; }
    st.carros = []; st.postes = []; st.fx = [];
  },

  hud(_w, g) {
    const st = S(g);
    if (st.carros?.some((c) => c.est === 'fogo')) return 'Carro pegando fogo: saia de perto!';
    return st.carros?.some((c) => c.est === 'inteiro') ? 'Destrua os carros no meio dos zumbis: explodem!' : null;
  },
});


/** Estrago por cima do carro inteiro: amassados, vidro trincado e brasa nas frestas, crescendo com o dano. */
function danoCarro(cx: CanvasRenderingContext2D, c: Carro, x: number, y: number): void {
  const k = Math.min(1, c.dano / CARRO_GOLPES), X = Math.round(x), Y = Math.round(y);
  cx.fillStyle = 'rgba(20,10,24,.55)';
  const amass: [number, number, number, number][] = [[-30, -18, 9, 4], [14, -14, 11, 4], [-6, -22, 7, 3], [30, -20, 8, 5], [-40, -12, 7, 4]];
  for (let i = 0; i < Math.ceil(k * amass.length); i++) { const [ax, ay, aw, ah] = amass[i]; cx.fillRect(X + ax * c.face, Y + ay, aw, ah); }
  if (k >= 0.33) {
    cx.fillStyle = 'rgba(230,240,255,.85)';
    for (let i = 0; i < 4; i++) cx.fillRect(X - 12 + i * 6, Y - 38 + (i % 2) * 3, 1, 6 - (i % 2) * 2);
    cx.fillRect(X - 14, Y - 35, 22, 1);
  }
  if (k >= 0.66) {
    cx.fillStyle = (c.dano + Math.floor(performance.now() / 90)) % 2 ? '#ff7a2a' : '#ffd23f';
    cx.fillRect(X - 20 * c.face, Y - 16, 3, 2); cx.fillRect(X + 18 * c.face, Y - 12, 2, 2);
  }
}
