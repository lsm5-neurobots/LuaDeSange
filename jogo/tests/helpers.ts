import { newGame, type GameState } from '../src/game/state';
import type { ExpeditionResult } from '../src/expedition/types';

/** Save novo (v3: fichas + fragmento lunar; começa com RES_INICIAL). */
export function fresh(): GameState {
  return newGame(1_000);
}

export function rich(s: GameState): GameState {
  for (const k of Object.keys(s.res) as (keyof GameState['res'])[]) s.res[k] = 1000;
  return s;
}

export function result(over: Partial<ExpeditionResult> = {}): ExpeditionResult {
  return {
    mapId: 'marco_zero', sucesso: true, areaAlcancada: 3, totalAreas: 12, arenasLimpas: 3, totalArenas: 12,
    abates: 10, abatesPorTipo: { errante: 10 }, loot: { fichas: 10 }, projetos: [],
    miniBoss: false, chefe: false, lua: false, duracao: 100, teamIds: ['hero'], ...over,
  };
}
