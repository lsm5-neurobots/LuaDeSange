// Registro de mapas. Mapa novo = arquivo novo + entrada em MAPS.
import type { ZombieId } from '../zombies';
import type { MapaRedesenho } from './encontros';
import { MARCO_ZERO } from './marcoZero';
import { LAPA } from './lapa';
import { OLINDA } from './olinda';
import { PELOURINHO } from './pelourinho';
import { VEROPESO } from './ver-o-peso';
import { AMAZONIA } from './amazonia';
import { PANTANAL } from './pantanal';

/** Com `rota` (MapaRedesenho), a expedição usa as arenas da rota e as áreas de `areasRota` (motor: expedition/encontros). */
export interface MapDef extends Partial<MapaRedesenho> {
  id: string;
  nome: string;
  desc: string;
  /** chave do cenário em ART_EXP (factory com o contrato do MAP) */
  art: string;
  /** id do mapa que precisa ter sido vencido para liberar este (vazio = livre) */
  requer?: string;
  /** nº de áreas (o cenário define as áreas; usado na UI antes de carregar) */
  areas: number;
  nivelRecomendado: number;
  /** id da área → lista de ondas (cada onda = lista de zumbis) */
  ondas: Record<string, ZombieId[][]>;
  arenaPos?: Record<string, number[]>;
  /** comprimento (px lógicos = DEF.len × 3 do cenário) das áreas fora do padrão 2304; usado pelas escaramuças no simulador */
  areaLen?: Record<string, number>;
  semVasculhar?: string[];
  // loot (fichas, fragmentos, chance de projeto) fica em data/balance.ts → LOOT_MAPA / lootMapa(id)
}

export const MAPS: Record<string, MapDef> = {
  [MARCO_ZERO.id]: MARCO_ZERO,
  [OLINDA.id]: OLINDA,
  [PELOURINHO.id]: PELOURINHO,
  [VEROPESO.id]: VEROPESO,
  [LAPA.id]: LAPA,
  [AMAZONIA.id]: AMAZONIA,
  [PANTANAL.id]: PANTANAL,
};

export const DEFAULT_MAP = MARCO_ZERO.id;
