// Gimmick 'lapa_bonde' (Lapa · Santa Teresa): a arena é EM CIMA do bonde amarelo subindo pros Arcos/Santa Teresa.
//  · cenário rola: paisagem em parallax (morros e casarões) passando atrás do bonde, teto e balaústres fixos na tela;
//  · borda do bonde = queda: quem cuida é o perigo genérico 'plataformaMovel' (faixa y 155..199, solavanco avisado).
//    A arte do piso marca as bordas com listras; sem o perigo na arena, o gimmick só segura o squad dentro do piso;
//  · FIO DA CATENÁRIA: de tempos em tempos um poste passa com o fio desencapado pendurado numa faixa (aviso de 1 s
//    + seta). Quem está na faixa no chão leva choque (squad: dano + atordoa; zumbi: dano forte + atordoa). Pular
//    ou esquivar passa por baixo/por cima. Zumbi eletrocutado = uso do gimmick. Substitui o perigo genérico 'poste'
//    nesta arena (poste caindo em cima de um bonde não faz sentido);
//  · zumbis entram como PINGENTES (penduram no estribo do lado de cá com "!" e pulam pra dentro: golpe neles antes
//    disso = caem do bonde, uso do gimmick) ou SALTAM DOS POSTES que passam do lado de lá; o resto vem andando pelo bonde.
// Coerente com o chefe Maquinista (arena dos Arcos, fora daqui): aqui não há bonde atropelando, só o bonde como chão.
import { registerGimmick, type GimmickCtx } from './registro';
import { YMAX, YMIN, clampY, rnd, type World, type Zombie } from '../world';
import { alcanca, alvosF, alvosZ, avisoFaixa, encOf, exclama, feriF, feriZ, golpeando, novoProp, setaBorda, tirarProp, type Prop } from '../encontros/estado';
import { stunF } from '../fighter';
import { killZ } from '../combat';
import { foraDaTela, invencivel, mDraw, mTile, noAr, pulando, soltar, startHop, tickHops, warmQueue, warmStep, type Hop } from './_mapgim';

const M = 'LAPA' as const;
/** mesma faixa do perigo plataformaMovel (encontros/perigos.ts) */
const BANDA = { y0: YMIN + 9, y1: YMAX - 7 };
/** velocidade do bonde (px lógicos/s): paisagem de perto anda ~70%, os postes andam junto */
const VEL = 240;
/** fio da catenária: espera inicial, intervalo [min, max], aviso, velocidade, meia-largura da faixa, altura do pulo que passa */
export const CAT = { espera0: 3.5, espera: [6.5, 8.5] as const, aviso: 1.0, vel: 380, tol: 10, alto: 12, danoF: 0.1, danoZ: 0.35, stunF: 0.7, stunZ: 1.3 };
/** entrada dos zumbis: chance de pingente / de saltar do poste (resto anda), tempo pendurado, pulo */
export const ENTRA = { pingente: 0.4, poste: 0.3, segura: 0.9, pulo: 0.42, alto: 24 };
const Y_TETO = 0, Y_COL = 12, Y_LADO = 125, Y_DECK = 150, Y_FRENTE = 204, Y_POSTE = 14, ARM = 19.5;

interface Cat { fase: 'espera' | 'aviso' | 'passa'; t: number; y: number; x: number; hit: Set<unknown>; fio: Prop | null }
interface Ping { z: Zombie; t: number; x: number; modo: 'pingente' | 'poste'; px: number }
interface Fx { k: string; x: number; y: number; t: number; fps: number }
interface St { scroll: number; rail: number; cat: Cat; seen: Set<number>; hops: Hop[]; ping: Ping[]; band: boolean; warm: [string, number, any?][]; fx: Fx[] }

const S = (g: GimmickCtx) => g.st as St;

/** x livre no bonde, longe do squad (pra entrada não cair em cima de ninguém). */
function xLivre(w: World): number {
  let best = w.cam + w.W / 2, bd = -1;
  for (let k = 0; k < 5; k++) {
    const x = w.cam + 50 + rnd() * (w.W - 100);
    let d = 1e9; for (const f of alvosF(w)) d = Math.min(d, Math.abs(f.x - x));
    if (d > bd) { bd = d; best = x; }
  }
  return best;
}

function fioProp(w: World, st: St): Prop {
  const p = novoProp(w, 'lapa_fio', 'lapa_fio', st.cat.x, st.cat.y, 0, 1e9, (c, cam, pp) => {
    const tip = pp.y - 6, len = Math.max(60, Math.round(((tip - (Y_POSTE + 12)) * 2) / 20) * 20);
    if (!mDraw(c, w, M, 'lapa_fio', Math.floor(w.clock * 16), pp.x - cam, tip, 1, { opts: { len } })) {
      c.fillStyle = '#2a2438'; c.fillRect(Math.round(pp.x - cam) - 1, Y_POSTE + 12, 2, tip - Y_POSTE - 12);
      c.fillStyle = '#7ad8ff'; c.fillRect(Math.round(pp.x - cam) - 3, tip - 3, 6, 6);
    }
  });
  return p;
}

function choque(w: World, st: St, x: number, y: number): void {
  st.fx.push({ k: 'lapa_choque', x, y, t: 0, fps: 16 });
  w.shake = Math.max(w.shake, 0.12);
  for (let i = 0; i < 6; i++) w.sparks.push({ x, y: y - 20, vx: (rnd() - 0.5) * 120, vy: -30 - rnd() * 60, t: 0, c: i % 2 ? '#7ad8ff' : '#ffffff' });
}

registerGimmick('lapa_bonde', {
  start(w, g) {
    const R = encOf(w).run;
    // o fio da catenária é o "poste" desta arena: tira o poste genérico (poste caindo) se os dados pediram
    if (R) R.perigos = R.perigos.filter((p) => p.tipo !== 'poste');
    const st: St = {
      scroll: 0, rail: 0.4, seen: new Set(w.zs.map((z) => z.uid)), hops: [], ping: [], fx: [],
      band: !!R?.perigos.some((p) => p.tipo === 'plataformaMovel'),
      cat: { fase: 'espera', t: CAT.espera0, y: 180, x: 0, hit: new Set(), fio: null },
      warm: warmQueue(w, M, [['lapa_deck'], ['lapa_lado'], ['lapa_teto'], ['lapa_coluna'], ['lapa_perto'], ['lapa_longe'], ['lapa_frente'], ['lapa_poste'], ['lapa_choque'], ['lapa_fio', { len: 280 }], ['lapa_fio', { len: 320 }]]),
    };
    g.st = st as any;
  },

  tick(w, g, dt) {
    const st = S(g), C = st.cat;
    warmStep(w, M, st.warm, 2);
    st.scroll += VEL * dt;
    if ((st.rail -= dt) <= 0) { st.rail = 0.42 + rnd() * 0.1; w.shake = Math.max(w.shake, 0.03); } // juntas do trilho
    if (rnd() < dt * 2.5) w.sparks.push({ x: w.cam + 110 + rnd() * 160, y: 12, vx: -70 - rnd() * 90, vy: 8 + rnd() * 24, t: 0, c: rnd() < 0.5 ? '#ffe27a' : '#64baff' }); // trole na catenária
    if (!st.band) for (const f of alvosF(w)) f.y = Math.max(BANDA.y0, Math.min(BANDA.y1, f.y));

    // ---- entrada dos zumbis ----
    for (const z of w.zs) {
      if (z.dead || z.boss || st.seen.has(z.uid)) continue;
      st.seen.add(z.uid);
      if (!foraDaTela(w, z) || z.air) continue;
      const r = rnd();
      if (r < ENTRA.pingente) { const x = xLivre(w); st.ping.push({ z, t: 0, x, modo: 'pingente', px: 0 }); z.x = x; z.y = BANDA.y1; z.z = -8; }
      else if (r < ENTRA.pingente + ENTRA.poste) { const x = xLivre(w); st.ping.push({ z, t: 0, x, modo: 'poste', px: w.cam + w.W + 40 }); z.x = x; z.y = BANDA.y0 + 1; z.artHide = true; }
    }
    for (const p of st.ping) {
      const z = p.z;
      p.t += dt;
      if (z.dead) { z.artHide = false; p.t = -99; continue; }
      if (p.modo === 'pingente') {
        z.x = p.x; z.y = BANDA.y1; z.z = -8; z.face = (z.x < w.cam + w.W / 2 ? 1 : -1) as 1 | -1;
        const f = p.t > 0.15 ? w.fs.find((ff) => golpeando(ff) && alcanca(ff, z.x, z.y)) : undefined;
        if (f) { // derrubou o pingente antes de ele subir
          w.fx('tag', 'CAIU DO BONDE!', z.x, z.y - 50); w.shake = Math.max(w.shake, 0.1);
          z.z = 0; killZ(w, z, f); g.usar(); p.t = -99; continue;
        }
        if (p.t >= ENTRA.segura) { st.hops.push(startHop(z, p.x + (rnd() - 0.5) * 12, clampY(BANDA.y1 - 12 - rnd() * 22), ENTRA.pulo, ENTRA.alto, { z0: 0 })); p.t = -99; }
      } else {
        p.px -= VEL * dt;
        z.x = p.x; z.y = BANDA.y0 + 1; z.artHide = true;
        if (p.px <= p.x + ARM || p.t > 4) {
          z.artHide = false;
          st.hops.push(startHop(z, p.x + (rnd() - 0.5) * 16, clampY(BANDA.y0 + 12 + rnd() * 22), 0.55, 10, { z0: 64 }));
          w.fx('tag', 'PULOU DO POSTE!', z.x, BANDA.y0 - 60);
          p.t = -98; // o poste segue passando (desenho) até sair da tela
        }
      }
    }
    for (const p of st.ping) if (p.modo === 'poste' && p.t <= -98) p.px -= VEL * dt;
    st.ping = st.ping.filter((p) => p.t > -98 || (p.modo === 'poste' && p.t === -98 && p.px > w.cam - 60));
    st.hops = tickHops(st.hops, dt);

    // ---- fio da catenária ----
    if (C.fase === 'espera') {
      C.t -= dt;
      if (C.t <= 0 && w.phase === 'fight') {
        const F = alvosF(w), f = F.length ? F[Math.floor(rnd() * F.length)] : null;
        C.y = Math.max(BANDA.y0 + 5, Math.min(BANDA.y1 - 5, f ? f.y + (rnd() - 0.5) * 10 : 177));
        C.fase = 'aviso'; C.t = CAT.aviso;
        w.fx('tag', 'FIO DESENCAPADO! PULE!', w.cam + w.W / 2, C.y - 50);
      }
    } else if (C.fase === 'aviso') {
      if ((C.t -= dt) <= 0) { C.fase = 'passa'; C.x = w.cam + w.W + 30; C.hit = new Set(); C.fio = fioProp(w, st); }
    } else {
      C.x -= CAT.vel * dt;
      if (C.fio) { C.fio.x = C.x; C.fio.y = C.y + 0.5; }
      for (const f of alvosF(w)) {
        if (C.hit.has(f) || Math.abs(f.y - C.y) >= CAT.tol || Math.abs(f.x - C.x) >= 7) continue;
        C.hit.add(f);
        if (noAr(f, CAT.alto) || invencivel(f)) { w.fx('tag', 'PASSOU!', f.x, f.y - 80); continue; }
        feriF(w, f, CAT.danoF); if (!f.down) stunF(w, f, CAT.stunF, 'CHOQUE!');
        choque(w, st, f.x, f.y);
      }
      for (const z of alvosZ(w)) {
        if (C.hit.has(z) || z.boss || pulando(z) || Math.abs(z.y - C.y) >= CAT.tol || Math.abs(z.x - C.x) >= 7) continue;
        C.hit.add(z);
        if ((z.z || 0) > CAT.alto) continue;
        feriZ(w, z, CAT.danoZ, 0);
        if (!z.dead) z.stun = Math.max(z.stun, CAT.stunZ);
        w.fx('tag', 'ZZZT!', z.x, z.y - z.K.top - 8);
        choque(w, st, z.x, z.y); g.usar();
      }
      if (C.x < w.cam - 40) {
        if (C.fio) { tirarProp(w, C.fio); C.fio = null; }
        C.fase = 'espera'; C.t = CAT.espera[0] + rnd() * (CAT.espera[1] - CAT.espera[0]);
      }
    }
  },

  draw(c, w, g, cam, camada) {
    const st = S(g), C = st.cat;
    if (camada === 'chao') {
      // paisagem passando (some atrás do painel do bonde)
      mTile(c, w, M, 'lapa_longe', 0, st.scroll * 0.08, 104);
      mTile(c, w, M, 'lapa_perto', 0, st.scroll * 0.7, 150);
      // postes passando do lado de lá (o da catenária e os de onde os zumbis saltam)
      for (const p of st.ping) if (p.modo === 'poste') mDraw(c, w, M, 'lapa_poste', 0, p.px - cam - ARM, Y_POSTE);
      if (C.fase === 'passa') mDraw(c, w, M, 'lapa_poste', 0, C.x - cam - ARM, Y_POSTE);
      for (let x = 30; x < w.W; x += 108) mDraw(c, w, M, 'lapa_coluna', 0, x, Y_COL);
      mTile(c, w, M, 'lapa_teto', 0, 0, Y_TETO);
      mTile(c, w, M, 'lapa_lado', 0, 0, Y_LADO);
      mTile(c, w, M, 'lapa_deck', 0, 0, Y_DECK);
      // avisos por cima do piso (o piso cobre o que veio antes nesta camada)
      const P = encOf(w).run?.perigos.find((p) => p.tipo === 'plataformaMovel');
      if (P && P.st.aviso > 0) avisoFaixa(c, w, cam, cam + w.W, P.st.dir > 0 ? P.st.y1 - 5 : P.st.y0 + 5, 10, cam);
      if (C.fase === 'aviso') { avisoFaixa(c, w, cam, cam + w.W, C.y, CAT.tol * 2, cam, '120,200,255'); setaBorda(c, w, C.y - 10, -1); }
      return;
    }
    // topo: saia do bonde do lado de cá, "!" dos pingentes, choques
    mTile(c, w, M, 'lapa_frente', Math.floor(w.clock * 8) % 2, 0, Y_FRENTE);
    for (const p of st.ping) if (p.modo === 'pingente' && p.t >= 0 && !p.z.dead) exclama(c, w, p.z.x, p.z.y - p.z.K.top - 6, cam, '#ff5a3a');
    let j = 0;
    for (const e of st.fx) {
      e.t += 1 / 60;
      const fi = Math.floor(e.t * e.fps);
      if (fi >= 4) continue;
      mDraw(c, w, M, e.k, fi, e.x - cam, e.y);
      st.fx[j++] = e;
    }
    st.fx.length = j;
  },

  end(w, g) {
    const st = S(g);
    if (st.cat.fio) tirarProp(w, st.cat.fio);
    for (const p of st.ping) { p.z.artHide = false; if (p.modo === 'pingente' && p.t >= 0) p.z.z = 0; }
    for (const h of st.hops) soltar(h.z);
  },

  hud(_w, g) {
    const C = S(g).cat;
    return C.fase === 'aviso' ? 'Fio da catenária: PULE!' : 'Derrube os pingentes antes de subirem';
  },
});
