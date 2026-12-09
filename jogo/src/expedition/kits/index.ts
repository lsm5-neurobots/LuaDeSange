// Pontos de extensão do kit: o motor NÃO tem lista de personagens nem switch por CharId.
// Personagem novo = src/data/elenco/<char>.ts (+ índice) + art-src/kits/<char>.js; código só se a passiva/golpe pedir:
// um arquivo aqui que exporte KitHook (MoveDef.hook) e/ou CharHooks (passiva/variantes), registrado abaixo ou via registerChar().
import type { Fighter } from '../world';
import type { CharHooks, KitHook } from './types';
import { KAUA_CHAR, KAUA_HOOKS } from './kaua';
import { GRACA_CHAR, GRACA_HOOKS } from './graca';
import { HEROI_CHAR } from './heroi';
import { BIU_CHAR, BIU_HOOKS } from './biu';
import { TONHO_CHAR, TONHO_HOOKS } from './tonho';
import { CHICO_CHAR, CHICO_HOOKS } from './chico';
import { DANDARA_CHAR, DANDARA_HOOKS } from './dandara';
import { SOCORRO_CHAR, SOCORRO_HOOKS } from './socorro';
import { CIDA_CHAR, CIDA_HOOKS } from './cida';
import { DAMIAO_CHAR, DAMIAO_HOOKS } from './damiao';
import { TICO_CHAR, TICO_HOOKS } from './tico';
import { KENJI_CHAR, KENJI_HOOKS } from './kenji';
import { RAFA_CHAR, RAFA_HOOKS } from './rafa';
import { MARE_CHAR, MARE_HOOKS } from './mare';
import { YUMI_CHAR, YUMI_HOOKS } from './yumi';
import { JACI_CHAR, JACI_HOOKS } from './jaci';
import { ZE_CHAR, ZE_HOOKS } from './ze';

export type { CharHooks, KitHook } from './types';

export const KIT_HOOKS: Record<string, KitHook> = { ...KAUA_HOOKS, ...GRACA_HOOKS };
export const CHAR_HOOKS: Record<string, CharHooks> = { heroi: HEROI_CHAR, kaua: KAUA_CHAR, graca: GRACA_CHAR };

/** Registra passiva/ganchos de um personagem (conteúdo novo sem tocar no motor). */
export function registerChar(id: string, c: CharHooks, hooks: Record<string, KitHook> = {}): void {
  CHAR_HOOKS[id] = { ...(CHAR_HOOKS[id] ?? {}), ...c };
  Object.assign(KIT_HOOKS, hooks);
}
const NONE: CharHooks = {};
export const charHooks = (f: Fighter): CharHooks => CHAR_HOOKS[String(f.m.charId ?? '')] ?? NONE;

registerChar('biu', BIU_CHAR, BIU_HOOKS);
registerChar('tonho', TONHO_CHAR, TONHO_HOOKS);
registerChar('chico', CHICO_CHAR, CHICO_HOOKS);
registerChar('dandara', DANDARA_CHAR, DANDARA_HOOKS);
registerChar('socorro', SOCORRO_CHAR, SOCORRO_HOOKS);
registerChar('cida', CIDA_CHAR, CIDA_HOOKS);
registerChar('damiao', DAMIAO_CHAR, DAMIAO_HOOKS);
registerChar('tico', TICO_CHAR, TICO_HOOKS);
registerChar('kenji', KENJI_CHAR, KENJI_HOOKS);
registerChar('rafa', RAFA_CHAR, RAFA_HOOKS);
registerChar('mare', MARE_CHAR, MARE_HOOKS);
registerChar('yumi', YUMI_CHAR, YUMI_HOOKS);
registerChar('jaci', JACI_CHAR, JACI_HOOKS);
registerChar('ze', ZE_CHAR, ZE_HOOKS);
