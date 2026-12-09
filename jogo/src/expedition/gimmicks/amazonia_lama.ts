// Gimmick 'amazonia_lama' (Amazônia · igarapé/margem): poças de LAMA no chão da arena.
//  · lama deixa lento quem pisa (squad e zumbi);
//  · zumbi que CAI na lama (arremessado, derrubado, lançado) ATOLA: fica preso ~2,5 s (status 'trap'), fácil de agarrar
//    e de bater — cada atolado conta uso do gimmick;
//  · as poças mudam de lugar de tempos em tempos: a nova borbulha 1 s antes (aviso) de virar lama.
// Se a arena já tem o perigo genérico 'lama', o gimmick usa as MESMAS poças (o desenho vem do delegate
// amazonia_lama em fx.js) e só acrescenta o atolar; sem ele, cria e desenha as próprias poças.
import { registerGimmick, type GimmickCtx } from './registro';
import { rnd, type World, type Zombie } from '../world';
import { alvosF, alvosZ, avisoCirculo, encOf, lentoF, lentoZ, randX, randY } from '../encontros/estado';
import { applyStatus, hasSt } from '../status';
import { mDraw, warmQueue, warmStep } from './_mapgim';

const M = 'AMAZONIA' as const;
export const LAMA = { n: 3, rx: 48, ry: 9, lentoF: 0.5, lentoZ: 0.55, atola: 2.5, troca: [11, 15] as const, aviso: 1.0 };

interface Poca { x: number; y: number; rx: number; ry: number; nasce: number }
interface Atol { z: Zombie; t: number }
interface St { proprias: boolean; Z: Poca[]; nova: { p: Poca; i: number } | null; atol: Atol[]; viu: Map<number, string>; trocaT: number; warm: [string, number, any?][] }
const S = (g: GimmickCtx) => g.st as St;
const dentro = (o: Poca, x: number, y: number) => ((x - o.x) / o.rx) ** 2 + ((y - o.y) / o.ry) ** 2 < 1;

function novaPoca(w: World, outras: Poca[], nasce: number): Poca {
  let best: Poca = { x: randX(w, 60), y: randY(14), rx: LAMA.rx, ry: LAMA.ry, nasce }, bd = -1;
  for (let k = 0; k < 6; k++) {
    const p: Poca = { x: randX(w, 60), y: randY(14), rx: LAMA.rx, ry: LAMA.ry, nasce };
    let d = 1e9; for (const o of outras) d = Math.min(d, Math.hypot(o.x - p.x, (o.y - p.y) * 3));
    if (d > bd) { bd = d; best = p; }
  }
  return best;
}

registerGimmick('amazonia_lama', {
  start(w, g) {
    const P = encOf(w).run?.perigos.find((p) => p.tipo === 'lama');
    const st: St = {
      proprias: !P, Z: [], nova: null, atol: [], viu: new Map(), trocaT: LAMA.troca[0],
      warm: warmQueue(w, M, [['amz_lama_larga'], ['amz_atolado'], ['amz_respingo']]),
    };
    if (P) st.Z = P.st.Z as Poca[]; // mesma referência: o perigo cuida da lentidão, o gimmick do atolar
    else for (let i = 0; i < LAMA.n; i++) st.Z.push(novaPoca(w, st.Z, 0));
    g.st = st as any;
  },

  tick(w, g, dt) {
    const st = S(g);
    warmStep(w, M, st.warm, 2);
    const ativas = st.Z;
    if (st.nova && (st.nova.p.nasce -= dt) <= 0) { st.Z.splice(st.nova.i, 1, st.nova.p); st.nova = null; } // muta o array compartilhado

    if (st.proprias) for (const o of ativas) {
      for (const f of alvosF(w)) if (dentro(o, f.x, f.y)) lentoF(f, LAMA.lentoF);
      for (const z of alvosZ(w)) if (dentro(o, z.x, z.y)) lentoZ(z, LAMA.lentoZ);
    }

    // atolar: o zumbi chega ao chão derrubado dentro da lama (transição ar/arremesso -> caído)
    for (const z of alvosZ(w)) {
      const antes = st.viu.get(z.uid) ?? '', agora = z.air ? 'air' : z.state;
      st.viu.set(z.uid, agora);
      if (z.boss || agora !== 'down' || antes === 'down' || hasSt(z, 'trap')) continue;
      if (!ativas.some((o) => dentro(o, z.x, z.y))) continue;
      if (applyStatus(w, z, 'trap', LAMA.atola, null)) {
        st.atol.push({ z, t: 0 }); w.fx('tag', 'ATOLOU!', z.x, z.y - 40); g.usar();
      }
    }
    for (const a of st.atol) a.t += dt;
    st.atol = st.atol.filter((a) => !a.z.dead && a.t < LAMA.atola);

    // a lama "anda": uma poça some e outra borbulha em outro lugar (aviso de 1 s)
    if (!st.nova && (st.trocaT -= dt) <= 0 && st.Z.length) {
      st.trocaT = LAMA.troca[0] + rnd() * (LAMA.troca[1] - LAMA.troca[0]);
      const i = Math.floor(rnd() * st.Z.length);
      st.nova = { p: novaPoca(w, st.Z.filter((_, k) => k !== i), LAMA.aviso), i };
    }
  },

  draw(c, w, g, cam, camada) {
    const st = S(g);
    if (camada === 'chao') {
      if (st.proprias) for (const o of st.Z) mDraw(c, w, M, 'amz_lama_larga', Math.floor(w.clock * 6), o.x - cam, o.y); // senão o perigo genérico já desenhou
      if (st.nova) { // a poça que vai nascer borbulha (aviso) e a que vai sumir pisca
        const n = st.nova.p, v = st.Z[st.nova.i];
        avisoCirculo(c, w, n.x, n.y, n.rx * 0.6, cam, '150,100,40');
        mDraw(c, w, M, 'amz_lama_larga', Math.floor(w.clock * 10), n.x - cam, n.y, 1, { alpha: 0.35 + 0.25 * Math.sin(w.clock * 20) });
        if (v) avisoCirculo(c, w, v.x, v.y, v.rx * 0.4, cam, '120,90,60');
      }
      return;
    }
    for (const a of st.atol) mDraw(c, w, M, 'amz_atolado', Math.floor(a.t * 8), a.z.x - cam, a.z.y + 1);
  },
  end(_w, g) { S(g).nova = null; },
  hud(_w, g) {
    return S(g).atol.length ? 'Atolado: agarre ou espanque!' : 'Derrube zumbis na lama pra atolar';
  },
});
