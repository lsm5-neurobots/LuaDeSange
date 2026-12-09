// Gimmick 'pantanal_enchente' (Pantanal · cheia): ONDAS de enchente varrem a arena de um lado ao outro.
//  · aviso de 1 s (setas na borda de onde vem + "ENCHENTE!" + barulho/tremor) antes de cada onda;
//  · a onda empurra e DERRUBA todo mundo que estiver no chão baixo — squad e zumbis (zumbi derrubado = uso do gimmick);
//  · quem está num LUGAR ALTO (montinho de terra/cupinzeiro ou pallet) ou no ar (pulo alto) fica a salvo;
//  · depois da onda, a lâmina d'água volta devagar (só visual).
// Substitui o perigo genérico 'enchente' desta arena (o gimmick é a versão completa, com lugar alto).
import { registerGimmick, type GimmickCtx } from './registro';
import { YMAX, YMIN, rnd, type World } from '../world';
import { alvosF, alvosZ, encOf, feriF, avisoCirculo, feriZ, novoProp, randX, setaBorda, tirarProp, type Prop } from '../encontros/estado';
import { stunF } from '../fighter';
import { invencivel, mDraw, mTile, noAr, pulando, warmQueue, warmStep } from './_mapgim';

const M = 'PANTANAL' as const;
export const ONDA = { espera0: 4, intervalo: [7.5, 9] as const, aviso: 1.0, vel: 250, meio: 14, alto: 14, empurraF: 46, empurraZ: 60, danoF: 0.06, stunF: 0.8, danoZ: 0.15, nAlto: 3, raioX: 24, raioY: 8 };

interface Alto { p: Prop; kind: 'pan_montinho' | 'pan_pallet' }
interface Onda { dir: 1 | -1; fase: 'aviso' | 'vai'; t: number; x: number; feitos: Set<unknown> }
interface Fx { x: number; y: number; t: number; face: number }
interface St { altos: Alto[]; ondas: Onda[]; cd: number; recua: { x: number; dir: number; t: number } | null; warm: [string, number, any?][]; fx: Fx[] }
const S = (g: GimmickCtx) => g.st as St;

const noAlto = (st: St, x: number, y: number) => st.altos.some((a) => Math.abs(x - a.p.x) < ONDA.raioX && Math.abs(y - a.p.y) < ONDA.raioY);

function espirro(w: World, st: St, x: number, y: number, dir: number): void {
  st.fx.push({ x, y, t: 0, face: dir });
  for (let i = 0; i < 4; i++) w.sparks.push({ x, y: y - 8, vx: dir * (40 + rnd() * 60), vy: -30 - rnd() * 50, t: 0, c: i % 2 ? '#a8d8f0' : '#f4fbff' });
}

registerGimmick('pantanal_enchente', {
  start(w, g) {
    const R = encOf(w).run;
    if (R) R.perigos = R.perigos.filter((p) => p.tipo !== 'enchente');
    const st: St = { altos: [], ondas: [], cd: ONDA.espera0, recua: null, fx: [], warm: warmQueue(w, M, [['pan_onda'], ['pan_agua'], ['pan_montinho'], ['pan_pallet'], ['pan_espirro']]) };
    // lugares altos espalhados (longe um do outro)
    const pos: { x: number; y: number }[] = [];
    for (let i = 0; i < ONDA.nAlto; i++) {
      let best = { x: randX(w, 50), y: 160 + rnd() * 36 }, bd = -1;
      for (let k = 0; k < 8; k++) {
        const q = { x: w.cam + w.W * (0.18 + 0.64 * ((i + rnd()) / ONDA.nAlto)), y: 160 + rnd() * 36 };
        let d = 1e9; for (const o of pos) d = Math.min(d, Math.hypot(o.x - q.x, (o.y - q.y) * 3));
        if (d > bd) { bd = d; best = q; }
      }
      pos.push(best);
      const kind = i % 2 ? 'pan_pallet' : 'pan_montinho' as const;
      const p = novoProp(w, 'alto', kind, best.x, best.y, 0, 1e9, (c, cam, pp) => { mDraw(c, w, M, kind, 0, pp.x - cam, pp.y + 3); });
      st.altos.push({ p, kind });
    }
    g.st = st as any;
  },

  tick(w, g, dt) {
    const st = S(g);
    warmStep(w, M, st.warm, 2);
    if (st.ondas.length === 0 && (st.cd -= dt) <= 0 && w.phase === 'fight') {
      const dir: 1 | -1 = rnd() < 0.5 ? 1 : -1;
      st.ondas.push({ dir, fase: 'aviso', t: ONDA.aviso, x: dir > 0 ? w.cam - 30 : w.cam + w.W + 30, feitos: new Set() });
      w.fx('tag', 'ENCHENTE! SUBA!', w.cam + w.W / 2, 120);
      w.shake = Math.max(w.shake, 0.08);
    }
    for (const o of st.ondas) {
      if (o.fase === 'aviso') { if ((o.t -= dt) <= 0) o.fase = 'vai'; continue; }
      o.x += o.dir * ONDA.vel * dt;
      for (const f of alvosF(w)) {
        if (o.feitos.has(f) || Math.abs(f.x - o.x) >= ONDA.meio) continue;
        o.feitos.add(f);
        if (noAlto(st, f.x, f.y) || noAr(f, ONDA.alto) || invencivel(f)) { w.fx('tag', 'A SALVO!', f.x, f.y - 80); continue; }
        f.x = Math.max(w.cam + 20, Math.min(w.cam + w.W - 20, f.x + o.dir * ONDA.empurraF));
        feriF(w, f, ONDA.danoF, { push: o.dir * 20, heavy: true });
        if (!f.down) stunF(w, f, ONDA.stunF, 'ARRASTADO!');
        espirro(w, st, f.x, f.y, o.dir);
      }
      for (const z of alvosZ(w)) {
        if (o.feitos.has(z) || pulando(z) || Math.abs(z.x - o.x) >= ONDA.meio) continue;
        o.feitos.add(z);
        if (z.boss || noAlto(st, z.x, z.y) || (z.z || 0) > ONDA.alto) continue;
        z.x += o.dir * ONDA.empurraZ;
        feriZ(w, z, ONDA.danoZ, o.dir);
        espirro(w, st, z.x, z.y, o.dir); g.usar();
      }
    }
    const fim = st.ondas.find((o) => o.fase === 'vai' && (o.x < w.cam - 80 || o.x > w.cam + w.W + 80));
    if (fim) { st.recua = { x: fim.x, dir: fim.dir, t: 0 }; st.cd = ONDA.intervalo[0] + rnd() * (ONDA.intervalo[1] - ONDA.intervalo[0]); }
    st.ondas = st.ondas.filter((o) => o !== fim);
    if (st.recua && (st.recua.t += dt) > 1.6) st.recua = null;
  },

  draw(c, w, g, cam, camada) {
    const st = S(g), fa = Math.floor(w.clock * 6);
    if (camada === 'chao') {
      if (st.ondas.some((o) => o.fase === 'aviso')) for (const a of st.altos) avisoCirculo(c, w, a.p.x, a.p.y, ONDA.raioX, cam, '80,230,120'); // onde subir
      // lâmina d'água atrás da frente da onda (e recuando depois que ela passa)
      for (const o of st.ondas) {
        if (o.fase !== 'vai') continue;
        const xf = o.x - cam, x0 = o.dir > 0 ? 0 : xf, x1 = o.dir > 0 ? xf : w.W;
        if (x1 - x0 > 2) { c.save(); c.beginPath(); c.rect(x0, YMIN - 14, x1 - x0, YMAX - YMIN + 26); c.clip(); mTile(c, w, M, 'pan_agua', fa, -o.dir * w.clock * 60, YMIN - 14, x0, x1); c.restore(); }
      }
      if (st.recua) {
        const a = 1 - st.recua.t / 1.6;
        mTile(c, w, M, 'pan_agua', fa, w.clock * 30, YMIN - 14, 0, w.W, { alpha: 0.7 * a });
      }
      return;
    }
    for (const o of st.ondas) {
      if (o.fase === 'aviso') {
        for (const y of [158, 176, 194]) setaBorda(c, w, y, o.dir);
        continue;
      }
      // frente da onda em pé: 100 px de altura cobrem a profundidade toda do chão
      mDraw(c, w, M, 'pan_onda', fa, o.x - cam, YMAX + 6, o.dir);
    }
    let j = 0;
    for (const e of st.fx) {
      e.t += 1 / 60;
      const fi = Math.floor(e.t * 12);
      if (fi >= 4) continue;
      mDraw(c, w, M, 'pan_espirro', fi, e.x - cam, e.y, e.face);
      st.fx[j++] = e;
    }
    st.fx.length = j;
  },

  end(w, g) { for (const a of S(g).altos) tirarProp(w, a.p); },

  hud(_w, g) {
    return S(g).ondas.some((o) => o.fase === 'aviso') ? 'Onda vindo: suba num lugar alto!' : 'Montinhos e pallets salvam da onda';
  },
});
