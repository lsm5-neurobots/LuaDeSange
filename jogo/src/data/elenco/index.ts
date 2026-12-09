// ELENCO: os 17 jogáveis (fonte única dos kits, armas assinatura, variantes, desafios, skins e recrutamento).
import type { CharDef, CharId } from './types';
import { HEROI } from './heroi';
import { KAUA } from './kaua';
import { GRACA } from './graca';
import { DAMIAO } from './damiao';
import { DANDARA } from './dandara';
import { SOCORRO } from './socorro';
import { CIDA } from './cida';
import { BIU } from './biu';
import { TONHO } from './tonho';
import { CHICO } from './chico';
import { TICO } from './tico';
import { KENJI } from './kenji';
import { RAFA } from './rafa';
import { MARE } from './mare';
import { YUMI } from './yumi';
import { JACI } from './jaci';
import { ZE } from './ze';

export * from './types';
export { BASE_COMPARTILHADA, BASE_QUADROS, VIGIA_ANIMS_EXISTENTES, VIGIA_TETO_POSES, MAESTRIA, DUPLAS } from './shared';

export const ELENCO: Record<CharId, CharDef> = {
  heroi: HEROI, kaua: KAUA, graca: GRACA, damiao: DAMIAO, dandara: DANDARA,
  socorro: SOCORRO, cida: CIDA, biu: BIU, tonho: TONHO, chico: CHICO,
  tico: TICO, kenji: KENJI, rafa: RAFA, mare: MARE, yumi: YUMI, jaci: JACI, ze: ZE,
};

/** Ordem dos mapas = ordem de recrutamento (só vencendo o chefe; chance pelo desempenho + pity; ordem 1 → 2 do mapa). */
export const ORDEM_MAPAS = ['marco_zero', 'olinda', 'pelourinho', 'veropeso', 'lapa', 'amazonia', 'pantanal'] as const;

/** Recrutas de um mapa, na ordem em que entram (1ª vitória sobre o chefe → ordem 1, a próxima → ordem 2). */
export function recrutasDoMapa(mapa: string): CharDef[] {
  return Object.values(ELENCO)
    .filter((c) => !c.unlock.inicial && c.unlock.mapa === mapa)
    .sort((a, b) => (a.unlock.inicial ? 0 : a.unlock.ordem) - (b.unlock.inicial ? 0 : b.unlock.ordem));
}

export const isCharId = (x: unknown): x is CharId => typeof x === 'string' && x in ELENCO;
