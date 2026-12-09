// Elite: primeiro a escolta (Arena.ondas); limpa a escolta, o mini-chefe/elite entra em luta própria (WARNING curto).
// O elite avisa cada golpe ("!" + preparação mais lenta: eliteMod.ts). Métrica eliteSemDano: derrotar sem o squad
// levar dano desde que ele entrou.
import { ZOMBIES } from '../../data/zombies';
import type { TipoDef } from './estado';
import { aplicarElite, marcarAviso, ELITE } from './eliteMod';
import { spawnLista } from './ondas';
import type { World } from '../world';
import type { RunArena } from './estado';

function entrarElite(w: World, R: RunArena): void {
  R.st.entrou = true;
  const E = R.def.elite;
  if (!E) return;
  const [z] = spawnLista(w, [E.id], { lado: 'dir' });
  if (!z) return;
  const mod = E.mod ?? (ZOMBIES[E.id].boss ? undefined : 'gigante');
  if (mod) aplicarElite(w, z, mod);
  marcarAviso(z);
  z.dano0 = w.enc?.met.dano ?? 0;
  R.st.z = z;
  if (!ZOMBIES[E.id].boss) w.warning('ELITE', `${ZOMBIES[E.id].nome}${mod ? ' ' + ELITE[mod].nome : ''}`);
  else w.warning('MINI BOSS', ZOMBIES[E.id].nome);
  w.log(`Elite: <b>${ZOMBIES[E.id].nome}${mod ? ' ' + ELITE[mod].nome : ''}</b>`);
}

export const elite: TipoDef = {
  sub: 'ELITE',
  start() {},
  // chamado quando a escolta (todas as ondas) acabou: o elite entra
  segura(w, R) {
    if (!R.st.entrou && R.def.elite) { entrarElite(w, R); return true; }
    return !!R.st.z && !R.st.z.dead;
  },
  hud(_w, R) {
    const z = R.st.z;
    if (!R.st.entrou) return { texto: 'Derrube a escolta · o elite vem aí' };
    if (!z || z.dead) return { texto: 'Limpe a área' };
    return { texto: `Derrote ${z.K.nome}${z.elite ? ' ' + ELITE[z.elite as keyof typeof ELITE].nome : ''}`, barra: Math.max(0, z.hp / z.maxhp), barraCor: z.eliteCor ?? '#ff4a5a' };
  },
  nZumbis(R) { return 3 + R.def.ondas.reduce((a, o) => a + o.zumbis.length, 0); },
};
