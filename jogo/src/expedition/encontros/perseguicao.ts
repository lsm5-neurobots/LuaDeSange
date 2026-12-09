// Perseguição: um zumbi ladrão foge com um item (saco nas costas). Barra de tempo: derrube-o antes que ela acabe e
// ganhe o prêmio (fichas, fragmento lunar ou projeto); se o tempo acabar ele some pela borda. Andando não alcança:
// corra (ou pegue com golpe de alcance/gancho). A escolta (Arena.ondas) atrapalha.
import { lootMapa } from '../../data/balance';
import { WEAPONS, type WeaponFamily } from '../../data/weapons';
import { dropItem } from '../pickups';
import { aliveF, rnd, setAnim, stepAnim, type World, type Zombie } from '../world';
import { anunciar, caixa, type TipoDef } from './estado';
import { spawnLista } from './ondas';

/** IA do ladrão: foge do lutador mais perto, ziguezagueia, passa por baixo quando encurralado; no fim do tempo sai. */
export function fugaLadrao(w: World, z: Zombie, dt: number): boolean {
  const A = z.K.F.ANIMS, an = A.run ? 'run' : 'walk';
  if (z.anim !== an) setAnim(z, an);
  stepAnim(z, A[an], dt);
  if (z.escapa) {
    z.x += 150 * dt; z.face = 1;
    if (z.x > w.cam + w.W + 30) { z.dead = true; z.deadT = 99; z.artHide = true; z.anim = 'idle'; }
    return true;
  }
  let F = null as any, bd = 1e9;
  for (const f of aliveF(w)) { const d = Math.abs(f.x - z.x) + Math.abs(f.y - z.y) * 2; if (d < bd) { bd = d; F = f; } }
  if (!F) return true;
  const lo = w.cam + 22, hi = w.cam + w.W - 22;
  if (z.passaT > 0) z.passaT -= dt; // passando por baixo do lutador
  else {
    const enc = (z.x < lo + 26 || z.x > hi - 26) && Math.abs(F.x - z.x) < 54;
    if (enc) { z.passaT = 0.7; z.dir = z.x < (lo + hi) / 2 ? 1 : -1; z.passaY = F.y > 176 ? -1 : 1; }
    else z.dir = F.x < z.x ? 1 : -1;
  }
  const sp = (z.passaT > 0 ? 125 : 94) * (z.spdK ?? 1);
  z.x = Math.max(lo, Math.min(hi, z.x + z.dir * sp * dt)); z.face = z.dir;
  const zy = z.passaT > 0 ? z.passaY * 60 : Math.sin(w.clock * 2.6 + z.uid) * 26 + (z.y < F.y ? -14 : 14);
  z.y = Math.max(150, Math.min(204, z.y + zy * dt));
  z.zombaT = (z.zombaT ?? 2) - dt;
  if (z.zombaT <= 0) { z.zombaT = 2.4 + rnd(); w.fx('bubble', ['HEHE!', 'É MEU!', 'PEGA SE PUDER!'][Math.floor(rnd() * 3)], z.x, z.y - 60); }
  return true;
}

function premio(w: World, z: Zombie, tipo: 'fichas' | 'fragmento' | 'projeto'): string {
  if (tipo === 'fragmento') { w.bag.fragmento_lunar = (w.bag.fragmento_lunar ?? 0) + 1; dropItem(w, 'fragmento_lunar', 1, z.x, z.y, 1.4); return '+1 FRAGMENTO LUNAR'; }
  if (tipo === 'projeto') {
    const r = rnd(), fam: WeaponFamily = r < 0.45 ? 'pistola' : r < 0.75 ? 'laser' : 'bastao';
    w.projetos.push(fam); dropItem(w, 'projeto', 1, z.x, z.y, 1.4);
    return `PROJETO: ${WEAPONS[fam].nome.toUpperCase()}`;
  }
  const q = Math.max(5, Math.round(lootMapa(w.map.id).avulso * 3));
  w.bag.fichas = (w.bag.fichas ?? 0) + q; dropItem(w, 'fichas', q, z.x, z.y, 1.6);
  return `+${q} FICHAS`;
}

export const perseguicao: TipoDef = {
  sub: 'PEGA LADRÃO!',
  start(w, R) {
    const P = R.def.perseguicao;
    if (!P) return;
    const [z] = spawnLista(w, [P.ladrao], { lado: 'dir' });
    if (!z) return;
    const k = z.maxhp / Math.max(1, z.K.hp); // mesma escala do mapa/arena
    z.maxhp = P.vida * k; z.hp = z.maxhp;
    z.ctrl = fugaLadrao; z.ladrao = true;
    z.x = w.cam + w.W - 40; z.y = 176;
    R.st.z = z;
  },
  tick(w, R) {
    const P = R.def.perseguicao, z = R.st.z as Zombie | undefined;
    if (!P || !z || R.st.fim) return;
    if (z.dead && !z.escapa) {
      R.st.fim = 'pego';
      const txt = premio(w, z, P.premio);
      anunciar(w, 'LADRÃO DERRUBADO!', txt, 'go');
      w.log(`Ladrão derrubado: ${txt}`);
      return;
    }
    if (R.t >= P.tempo && !z.dead) {
      R.st.fim = 'fugiu'; z.escapa = true; z.stun = 0;
      w.fx('bubble', 'FUI!', z.x, z.y - 60); w.log('O ladrão fugiu com o item');
    }
  },
  segura(_w, R) { const z = R.st.z as Zombie | undefined; return !!z && !z.dead; },
  draw(c, w, R, cam, camada) {
    const z = R.st.z as Zombie | undefined;
    if (camada !== 'topo' || !z || z.dead) return;
    const x = Math.round(z.x - cam), top = Math.round(z.y - (z.z || 0) - z.K.top * ((z.K.F?.KB ?? 1.25) / 2.5));
    caixa(c, x - z.face * 8 - 5, top + 6, 10, 9, '#c8a070', '#e8c890'); // saco nas costas
    c.fillStyle = '#ffd23f'; c.fillRect(x - 1, top - 10 + Math.round(Math.sin(w.clock * 6) * 2), 3, 5); // marcador
  },
  hud(_w, R) {
    const P = R.def.perseguicao;
    if (!P || R.st.fim) return { texto: R.st.fim === 'fugiu' ? 'O ladrão fugiu! Limpe a área' : 'Limpe a área' };
    const left = Math.max(0, P.tempo - R.t);
    return { texto: 'Pegue o ladrão!', tempo: left, barra: left / P.tempo, barraCor: '#ffd23f', alerta: left < 4 };
  },
  nZumbis(R) { return 1 + R.def.ondas.reduce((a, o) => a + o.zumbis.length, 0); },
};
