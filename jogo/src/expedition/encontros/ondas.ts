// Nascimento das ondas dos encontros (mesma regra de entrada do director.spawnWave: fora da tela, espaçados em fila e
// faixas de profundidade), com lado de entrada, elite e marcação de "mira no alvo" (defender).
import type { EliteMod, Onda } from '../../data/maps/encontros';
import { ZOMBIES, type ZombieId } from '../../data/zombies';
import { aiOf } from '../ai';
import { mkZ } from '../combat';
import { rnd, YMIN, YMAX, type World, type Zombie } from '../world';
import { aplicarElite, marcarAviso } from './eliteMod';
import { emPlataforma, PLAT_Y0, PLAT_Y1 } from './estado';

/** Tipo presente nesta noite (arte carregada e não sorteado como ausente). */
export const presente = (w: World, k: ZombieId): boolean => !!w.zk[k] && (ZOMBIES[k].boss != null || !(w.cfg.ausentes ?? []).includes(k));

export interface SpawnOpts { lado?: Onda['lado']; elite?: EliteMod; /** chamado em cada zumbi criado */ cada?: (z: Zombie, i: number) => void }

/** Solta a lista de zumbis entrando na arena. Devolve os criados. */
export function spawnLista(w: World, list: ZombieId[], o: SpawnOpts = {}): Zombie[] {
  const out: Zombie[] = [];
  const lado = o.lado ?? 'ambos';
  let eliteFeito = !o.elite;
  const plat = emPlataforma(w); // em cima do bonde/da canoa: nasce dentro da faixa do piso
  list.forEach((k, i) => {
    if (!presente(w, k)) return;
    const K = w.zk[k]!, AI = aiOf(K);
    const fromLeft = lado === 'esq' ? true : lado === 'dir' ? false : i % 2 === 1;
    let z: Zombie;
    if (K.boss) {
      const s = AI.spawn!(w, i, false);
      z = mkZ(w, k, s.x, s.y, s.face, s.state, s.anim);
      w.boss = z; w.shake = 0.5;
      w.banner(K.nome.toUpperCase(), 2.2);
    } else if (lado === 'cima') { // cai do alto dentro da tela
      z = mkZ(w, k, w.cam + 40 + rnd() * (w.W - 80), YMIN + 6 + rnd() * (YMAX - YMIN - 12), rnd() < 0.5 ? 1 : -1, AI.rest, 'walk');
      z.z = 110; z.air = { vz: -20, vx: 0, spin: 0, bounced: true }; z.state = 'air';
    } else if (AI.spawn) { const s = AI.spawn(w, i, fromLeft); z = mkZ(w, k, s.x, s.y, s.face, s.state, s.anim); }
    else z = mkZ(w, k, fromLeft ? w.cam - 26 - i * 22 : w.cam + w.W + 26 + i * 24, 150 + ((i * 19) % 50) + rnd() * 8, fromLeft ? 1 : -1, AI.rest, 'walk');
    if (plat && !K.boss) z.y = platY(i);
    if (!eliteFeito && !K.boss) { aplicarElite(w, z, o.elite!); marcarAviso(z); eliteFeito = true; }
    o.cada?.(z, i);
    out.push(z);
  });
  if (!eliteFeito && out.length) { aplicarElite(w, out[0], o.elite!); marcarAviso(out[0]); }
  return out;
}

/** y de nascimento na plataforma em movimento (PLAT_Y0..PLAT_Y1), espalhado por índice. */
const platY = (i: number) => PLAT_Y0 + ((i * 17) % (PLAT_Y1 - PLAT_Y0 - 6)) + rnd() * 6;

/** Um zumbi saindo de um ponto (ninho, porta, sala). */
export function spawnEm(w: World, k: ZombieId, x: number, y: number): Zombie | null {
  if (!presente(w, k)) return null;
  const K = w.zk[k]!, AI = aiOf(K);
  if (emPlataforma(w) && !K.boss) y = Math.max(PLAT_Y0, Math.min(PLAT_Y1, y));
  return mkZ(w, k, x, y, x < w.cam + w.W / 2 ? 1 : -1, AI.rest, 'walk');
}

/** Todos os zumbis citados pela arena (pré-carga dos quadros: warm.ts lê Arena.list). */
export function zumbisDaArena(d: import('../../data/maps/encontros').Arena): ZombieId[] {
  const s = new Set<ZombieId>();
  for (const o of d.ondas) for (const k of o.zumbis) s.add(k);
  if (d.elite) s.add(d.elite.id);
  if (d.perseguicao) s.add(d.perseguicao.ladrao);
  for (const k of d.sobreviver?.pool ?? []) s.add(k);
  for (const k of d.ninhos?.pool ?? []) s.add(k);
  return [...s];
}
