// Ninhos: N focos quebráveis espalhados pela arena; cada um solta um zumbi do `pool` a cada `intervalo` s (teto de
// vivos cresce com os ninhos de pé). A arena só acaba com todos os ninhos quebrados (e os zumbis mortos).
// `vida` = nº de golpes para quebrar um ninho (valores grandes, > 30, são lidos como vida em pontos: ÷ 40).
import { lootMapa } from '../../data/balance';
import { dropItem } from '../pickups';
import { aliveZ, rnd, type World } from '../world';
import { arteProp, caixa, golpesNoProp, novoProp, tirarProp, type Prop, type TipoDef } from './estado';
import { spawnEm } from './ondas';

function desenhaNinho(c: CanvasRenderingContext2D, w: World, cam: number, p: Prop): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y);
  const pulso = p.st.t < 0.6 ? 1 + Math.sin(w.clock * 30) * 0.15 : 1 + Math.sin(w.clock * 4) * 0.05;
  if (p.dead) { if (!arteProp(c, w, 'ninho', 2, x, y, 1, { estado: 'quebrado' })) caixa(c, x - 12, y - 4, 24, 4, '#3a1a3a'); return; }
  if (!arteProp(c, w, 'ninho', Math.floor(w.clock * 8), x, y, 1, { estado: p.st.t < 0.6 ? 'aviso' : 'ativo', vida: p.hp / p.maxhp })) {
    const r = Math.round(13 * pulso);
    c.fillStyle = '#170b1c'; c.beginPath(); c.ellipse(x, y - 8, r + 1, 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6a2a6a'; c.beginPath(); c.ellipse(x, y - 8, r, 9, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#9a4a9a'; c.fillRect(x - 6, y - 15, 5, 3); c.fillRect(x + 3, y - 12, 4, 2);
    c.fillStyle = p.st.t < 0.6 ? '#ffd23f' : '#ff3b4e'; c.fillRect(x - 2, y - 10, 4, 3);
  }
  if (p.flash > 0) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x - 14, y - 18, 28, 18); }
  const fr = Math.max(0, p.hp / p.maxhp);
  c.fillStyle = '#170b1c'; c.fillRect(x - 11, y - 25, 22, 4);
  c.fillStyle = '#c86aff'; c.fillRect(x - 10, y - 24, Math.round(20 * fr), 2);
}

export const ninhos: TipoDef = {
  sub: 'DESTRUA OS NINHOS',
  start(w, R) {
    const N = R.def.ninhos ?? { n: 3, vida: 8, intervalo: 4, pool: R.arena?.list ?? [] };
    const golpes = N.vida > 30 ? Math.max(4, Math.round(N.vida / 40)) : Math.max(1, N.vida);
    const ps: Prop[] = [];
    for (let i = 0; i < N.n; i++) {
      const x = w.cam + w.W * (0.22 + (0.62 * (i + 0.5)) / N.n), y = i % 2 ? 196 : 158;
      const p = novoProp(w, 'ninho', 'ninho', x, y, 14, golpes, (c, cam, pp) => desenhaNinho(c, w, cam, pp));
      p.st.t = N.intervalo * (0.4 + 0.25 * i);
      p.onHit = (ww, pp) => { ww.fx('hurt', `${pp.hp}`, pp.x, pp.y - 30); };
      p.onBreak = (ww, pp) => {
        ww.fx('burst', 'NINHO DESTRUÍDO!', pp.x, pp.y - 30); ww.shake = Math.max(ww.shake, 0.2);
        for (let k = 0; k < 12; k++) ww.sparks.push({ x: pp.x, y: pp.y - 8, vx: (rnd() - 0.5) * 120, vy: -30 - rnd() * 70, t: 0, c: '#9a4a9a' });
        const q = Math.max(1, Math.round(lootMapa(ww.map.id).avulso * 0.3));
        ww.bag.fichas = (ww.bag.fichas ?? 0) + q; dropItem(ww, 'fichas', q, pp.x, pp.y, 1.2);
      };
      ps.push(p);
    }
    R.st.ps = ps; R.st.N = N;
  },
  tick(w, R, dt) {
    const ps = R.st.ps as Prop[], N = R.st.N;
    const vivos = ps.filter((p) => !p.dead).length, cap = Math.min(8, 2 + vivos * 2);
    for (const p of ps) {
      if (p.flash > 0) p.flash -= dt;
      if (p.dead) continue;
      golpesNoProp(w, p, dt);
      p.st.t -= dt;
      if (p.st.t <= 0) {
        p.st.t = N.intervalo;
        if (aliveZ(w).length < cap && N.pool.length) spawnEm(w, N.pool[Math.floor(rnd() * N.pool.length)], p.x + (rnd() - 0.5) * 10, p.y + 2);
      }
    }
  },
  segura(_w, R) { return (R.st.ps as Prop[]).some((p) => !p.dead); },
  hud(_w, R) {
    const ps = R.st.ps as Prop[], q = ps.filter((p) => p.dead).length;
    return q < ps.length ? { texto: `Destrua os ninhos (${q}/${ps.length})`, barra: q / ps.length, barraCor: '#c86aff' } : { texto: 'Limpe a área' };
  },
  end(w, R) { for (const p of R.st.ps as Prop[]) tirarProp(w, p); },
  nZumbis(R) { const N = R.def.ninhos; return N ? N.n * 3 : 9; },
};
