// Gimmick 'pantanal_oncas' (Pantanal · mata ciliar): uma ONÇA-PINTADA NEUTRA entra na arena.
//  · aviso: olhos acendem no mato da borda por 1 s, depois ela sai andando;
//  · ela ronda e caça o alvo MAIS PERTO — zumbi ou squad, tanto faz. Isca: zumbi ferido/sangrando (acabou de apanhar
//    ou com pouca vida) atrai mais, então dá pra puxar a onça pra cima dos zumbis batendo neles perto dela;
//  · bote telegrafado: agacha 1 s (círculo de aviso no alvo), salta e dá a patada; derruba e fere quem estiver lá
//    (zumbi atingido = uso do gimmick);
//  · FOGE depois de ~14 s em cena ou na hora que levar um golpe do squad; volta mais tarde.
// Assume o perigo genérico 'predador' se os dados o puseram na arena (é a versão completa, com arte própria).
import { registerGimmick, type GimmickCtx } from './registro';
import { YMAX, YMIN, clampY, rnd, type Fighter, type World, type Zombie } from '../world';
import { alcanca, alvosF, alvosZ, avisoCirculo, encOf, exclama, feriF, feriZ, golpeando, novoProp, tirarProp, type Prop } from '../encontros/estado';
import { mDraw, pulando, warmQueue, warmStep } from './_mapgim';

const M = 'PANTANAL' as const;
export const ONCA = {
  espera0: 3, volta: [10, 14] as const, olhos: 1.0, emCena: 14, ronda: 46, galope: 150, alcance: 34,
  agacha: 1.0, bote: 0.42, alto: 20, patada: 0.3, descanso: 1.3, raio: 24, danoZ: 0.45, danoF: 0.12, isca: 0.35,
};

type Fase = 'fora' | 'olhos' | 'entra' | 'ronda' | 'agacha' | 'bote' | 'patada' | 'descanso' | 'foge';
interface Onca { fase: Fase; t: number; cena: number; x: number; y: number; face: 1 | -1; lado: 1 | -1; alvo: Fighter | Zombie | null; tx: number; ty: number; x0: number; y0: number; hitCd: Map<Fighter, number> }
interface St { o: Onca; p: Prop | null; warm: [string, number, any?][] }
const S = (g: GimmickCtx) => g.st as St;

const isca = (z: Zombie) => z.flash > 0 || z.hp < z.maxhp * 0.6 || z.state === 'hurt' || z.state === 'down';

function escolhe(w: World, o: Onca): Fighter | Zombie | null {
  let best: Fighter | Zombie | null = null, bd = 1e9;
  for (const f of alvosF(w)) { const d = Math.hypot(f.x - o.x, (f.y - o.y) * 2); if (d < bd) { bd = d; best = f; } }
  for (const z of alvosZ(w)) {
    if (pulando(z) || (z.air && !z.down)) continue;
    const d = Math.hypot(z.x - o.x, (z.y - o.y) * 2) * (isca(z) ? ONCA.isca : 1);
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

function desenhaOnca(c: CanvasRenderingContext2D, w: World, o: Onca, cam: number): void {
  if (o.fase === 'fora' || o.fase === 'olhos') return;
  let fi = Math.floor(w.clock * 9) % 4, z = 0;
  if (o.fase === 'agacha') fi = 4;
  else if (o.fase === 'bote') { fi = 5; z = Math.sin((1 - Math.max(0, o.t) / ONCA.bote) * Math.PI) * ONCA.alto; }
  else if (o.fase === 'patada') fi = 6;
  else if (o.fase === 'descanso') fi = 0;
  else if (o.fase === 'foge') fi = 7 + (Math.floor(w.clock * 12) % 2);
  if (!mDraw(c, w, M, 'pan_onca', fi, o.x - cam, o.y - z, o.face)) {
    c.fillStyle = '#d89a30'; c.fillRect(Math.round(o.x - cam) - 16, Math.round(o.y - z) - 16, 32, 12);
  }
}

function foge(w: World, o: Onca, msg: string): void {
  o.fase = 'foge'; o.t = 0; o.alvo = null;
  o.face = (o.x < w.cam + w.W / 2 ? -1 : 1) as 1 | -1;
  w.fx('tag', msg, o.x, o.y - 46);
}

registerGimmick('pantanal_oncas', {
  start(w, g) {
    const R = encOf(w).run;
    if (R) R.perigos = R.perigos.filter((p) => p.tipo !== 'predador');
    const st = {
      p: null,
      o: { fase: 'fora', t: ONCA.espera0, cena: 0, x: 0, y: 176, face: 1, lado: 1, alvo: null, tx: 0, ty: 0, x0: 0, y0: 0, hitCd: new Map() },
      warm: warmQueue(w, M, [['pan_onca'], ['pan_olhos']]),
    } as St;
    // a onça é um ator ordenado por y junto com lutadores e zumbis
    st.p = novoProp(w, 'onca', 'onca', 0, 0, 0, 1e9, (c, cam) => desenhaOnca(c, w, st.o, cam));
    g.st = st as any;
  },

  tick(w, g, dt) {
    const st = S(g), o = st.o;
    warmStep(w, M, st.warm, 2);
    o.t -= dt;
    const emCena = o.fase !== 'fora' && o.fase !== 'olhos';
    if (emCena && o.fase !== 'foge') {
      o.cena += dt;
      // levou golpe do squad: foge (uma checagem por golpe, com respiro por lutador)
      for (const f of alvosF(w)) {
        const cd = (o.hitCd.get(f) ?? 0) - dt; o.hitCd.set(f, cd);
        if (cd > 0 || !golpeando(f) || !alcanca(f, o.x, o.y, 18)) continue;
        o.hitCd.set(f, 0.5);
        w.shake = Math.max(w.shake, 0.1);
        foge(w, o, 'A ONÇA FUGIU!'); break; // espantar a onça não conta uso (só zumbi atingido conta)
      }
      if ((o.fase as Fase) !== 'foge' && o.cena > ONCA.emCena && (o.fase === 'ronda' || o.fase === 'descanso')) foge(w, o, 'A onça foi embora');
    }

    switch (o.fase) {
      case 'fora':
        if (o.t <= 0 && w.phase === 'fight') {
          o.lado = (rnd() < 0.5 ? -1 : 1) as 1 | -1; o.fase = 'olhos'; o.t = ONCA.olhos; o.cena = 0;
          o.x = o.lado < 0 ? w.cam - 30 : w.cam + w.W + 30; o.y = clampY(160 + rnd() * 34); o.face = (-o.lado) as 1 | -1;
          w.fx('tag', 'ONÇA!', o.lado < 0 ? w.cam + 50 : w.cam + w.W - 50, o.y - 40);
        }
        break;
      case 'olhos':
        if (o.t <= 0) { o.fase = 'entra'; o.t = 1.2; }
        break;
      case 'entra':
        o.x += o.face * ONCA.ronda * 1.6 * dt;
        if (o.t <= 0) { o.fase = 'ronda'; o.t = 0; }
        break;
      case 'ronda': {
        if (o.t <= 0) { o.alvo = escolhe(w, o); o.t = 0.5; }
        const a = o.alvo;
        if (!a || a.dead) { o.alvo = null; break; }
        const dx = a.x - o.x, dy = a.y - o.y, d = Math.hypot(dx, dy * 2) || 1;
        o.face = (dx >= 0 ? 1 : -1) as 1 | -1;
        if (d < ONCA.alcance) { o.fase = 'agacha'; o.t = ONCA.agacha; o.tx = a.x; o.ty = a.y; break; }
        o.x += (dx / d) * ONCA.ronda * dt; o.y += (dy / d) * ONCA.ronda * 0.7 * dt;
        break;
      }
      case 'agacha':
        if (o.alvo && !o.alvo.dead) { o.tx = o.alvo.x; o.ty = o.alvo.y; o.face = (o.tx >= o.x ? 1 : -1) as 1 | -1; }
        if (o.t <= 0) { o.fase = 'bote'; o.t = ONCA.bote; o.x0 = o.x; o.y0 = o.y; w.fx('tag', 'BOTE!', o.x, o.y - 40); }
        break;
      case 'bote': {
        const k = 1 - Math.max(0, o.t) / ONCA.bote;
        o.x = o.x0 + (o.tx - o.face * 8 - o.x0) * k; o.y = o.y0 + (o.ty - o.y0) * k;
        if (o.t <= 0) {
          o.fase = 'patada'; o.t = ONCA.patada;
          w.shake = Math.max(w.shake, 0.16); w.fx('burst', 'NHAC!', o.tx, o.ty - 34);
          for (const f of alvosF(w)) if (Math.hypot(f.x - o.tx, (f.y - o.ty) * 2) < ONCA.raio) feriF(w, f, ONCA.danoF, { push: o.face * 26, heavy: true });
          for (const z of alvosZ(w)) if (!pulando(z) && Math.hypot(z.x - o.tx, (z.y - o.ty) * 2) < ONCA.raio) { feriZ(w, z, ONCA.danoZ, o.face); g.usar(); }
        }
        break;
      }
      case 'patada':
        if (o.t <= 0) { o.fase = 'descanso'; o.t = ONCA.descanso; }
        break;
      case 'descanso':
        if (o.t <= 0) { o.fase = 'ronda'; o.t = 0; }
        break;
      case 'foge':
        o.x += o.face * ONCA.galope * dt;
        if (o.x < w.cam - 60 || o.x > w.cam + w.W + 60) { o.fase = 'fora'; o.t = ONCA.volta[0] + rnd() * (ONCA.volta[1] - ONCA.volta[0]); }
        break;
    }
    if (st.p) { st.p.x = o.x; st.p.y = o.y; st.p.hide = o.fase === 'fora' || o.fase === 'olhos'; }
    if (o.fase !== 'fora' && o.fase !== 'olhos' && o.fase !== 'entra' && o.fase !== 'foge') o.x = Math.max(w.cam + 14, Math.min(w.cam + w.W - 14, o.x));
    o.y = Math.max(YMIN, Math.min(YMAX, o.y));
  },

  draw(c, w, g, cam, camada) {
    const o = S(g).o;
    if (camada === 'chao') {
      if (o.fase === 'agacha') avisoCirculo(c, w, o.tx, o.ty, ONCA.raio, cam);
      if (o.fase !== 'fora' && o.fase !== 'olhos') { // sombra
        c.fillStyle = 'rgba(8,3,14,.4)'; c.beginPath(); c.ellipse(Math.round(o.x - cam), Math.round(o.y), 20, 4, 0, 0, Math.PI * 2); c.fill();
      }
      return;
    }
    if (o.fase === 'olhos') {
      const xo = o.lado < 0 ? 14 : w.W - 14;
      if (Math.floor(w.clock * 6) % 4) mDraw(c, w, M, 'pan_olhos', Math.floor(w.clock * 3), xo, o.y - 14, -o.lado);
      exclama(c, w, xo + cam, o.y - 36, cam, '#ffb020');
    } else if (o.fase === 'agacha') exclama(c, w, o.x, o.y - 40, cam);
  },

  end(w, g) { const st = S(g); st.o.fase = 'fora'; if (st.p) tirarProp(w, st.p); st.p = null; },

  hud(_w, g) {
    const f = S(g).o.fase;
    return f === 'fora' ? null : f === 'foge' ? 'A onça fugiu' : 'Onça solta: puxe ela pros zumbis feridos';
  },
});
