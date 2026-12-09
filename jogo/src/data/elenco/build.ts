// Atalhos para escrever kits como dados (usados só pelos arquivos de personagem).
import type { AiHint, AiSinal, Effect, HitEv, MoveDef, ProjDef, Slot } from './types';

type Extra = Omit<Partial<MoveDef>, 'id' | 'slot' | 'nome' | 'anim' | 'cmd'>;

/** Comandos padrão (teclado). '~' = segurar; contexto vem do slot. */
export const CMD = {
  basic: ['J'], charge: ['J', '~'], sprint: ['→→', 'J'], unique: ['J', '+', 'L'], uniqueHold: ['J', '+', 'L', '~'],
  air: ['K', 'J'], dive: ['↓', '+', 'J'], launch: ['J', '+', 'K'], doubleJump: ['K'],
  grabTake: ['andar', 'tonto'], grabTakeAir: ['J', 'tonto', 'no ar'], pummel: ['J'],
  throwF: ['→', 'J'], throwB: ['←', 'J'], throwU: ['↑', 'J'], throwD: ['↓', 'J'],
  dodge: ['L'], spU: ['U'], spI: ['I'], spO: ['O'], assist: ['H'],
} as const;

export const ai = (use: AiSinal[], w: number, range: [number, number]): AiHint => ({ use, w, range });
export const hit = (f: number, m: number, fx: Effect[] = [], o: Partial<HitEv> = {}): HitEv => ({ f, m, fx, ...o });
export const proj = (p: ProjDef): ProjDef => p;

export function mv(id: string, slot: Slot, nome: string, anim: string, cmd: readonly string[], o: Extra = {}): MoveDef {
  return { desc: '', tags: [], ai: ai(['perto'], 1, [0, 50]), ...o, id, slot, nome, anim, cmd: [...cmd] };
}

/** Basic em cadeia: liga `chain.next` de cada golpe ao próximo (janela = fim do ativo até +win ms). */
export function cadeia(moves: MoveDef[], win: [number, number][] = []): MoveDef[] {
  return moves.map((m, i) => {
    const t = m.ms ?? [80, 40, 110];
    const w = win[i] ?? [t[0] + t[1], t[0] + t[1] + t[2] + 120];
    return i < moves.length - 1 ? { ...m, chain: { next: moves[i + 1].id, win: w } } : m;
  });
}

/** Especiais: Focus 30/30/60 e invencíveis no ativo (definido pelo motor a partir de `ms`). */
export const SP_FOCUS = { spU: 30, spI: 30, spO: 60 } as const;
