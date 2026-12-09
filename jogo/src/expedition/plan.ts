// Plano da expedição (escolhido no Hub antes de partir): kits de cura usados sozinhos quando a vida cai, e o que sobra volta pro inventário.
import type { ItemMk } from '../data/market';
import type { PetType, RecruitType } from '../data/recruits';
import { aliveF, spawnFx, type World } from './world';

export interface ExpeditionPlan {
  /** aceitar encontros/missões de recrutamento no mapa */
  recrutar: boolean;
  /** usar kits de cura automaticamente */
  usarKits: boolean;
  /** vida (0..1) abaixo da qual o kit é usado */
  kitLimiar: number;
  /** bônus em pontos percentuais na chance de recrutar (presentes) */
  isca: number;
  /** itens levados do inventário */
  itens: Partial<Record<ItemMk, number>>;
  /** gatilho do kit: 'um' = alguém abaixo do limiar · 'media' = média do squad abaixo (ausente = 'um') */
  kitModo?: 'um' | 'media';
  /** máximo de kits por arena (0/ausente = sem limite) */
  kitMaxArena?: number;
  /** ofícios que o squad aceita recrutar (ausente = todos) */
  oficios?: RecruitType[];
  /** pets que o squad aceita (ausente = todos) */
  pets?: PetType[];
  /** só aceita missão se a vida média do squad estiver acima disso (0..1; ausente = 0) */
  recrutarVidaMin?: number;
  /** recua sozinho (guardando o loot) quando a vida média do squad cai abaixo disso e não há kit (0 = nunca; ausente = 0) */
  recuarVida?: number;
}

/** Vida média do squad (caído conta 0). */
export const squadVida = (w: World): number => (w.fs.length ? w.fs.reduce((a, f) => a + (f.down ? 0 : f.hp / f.maxhp), 0) / w.fs.length : 0);
/** O plano manda recuar agora? (em luta, sem kit pra usar) */
export function querRecuar(w: World): boolean {
  // no chefe arrisca mais (limiar ×0,4)
  const lim = (w.cfg.plano?.recuarVida ?? 0) * (w.boss && !w.boss.dead ? 0.4 : 1);
  return lim > 0 && w.phase === 'fight' && !(w.kits ?? 0) && squadVida(w) < lim && aliveF(w).length > 0;
}

/** O plano aceita esse encontro (ofício/pet na lista)? */
export function aceitaEncontro(p: Pick<ExpeditionPlan, 'recrutar' | 'oficios' | 'pets'> | undefined, e: { kind: 'rec' | 'pet'; recTipo?: RecruitType; petTipo?: PetType }): boolean {
  if (!p || p.recrutar === false) return false;
  if (e.kind === 'rec') return !p.oficios || (!!e.recTipo && p.oficios.includes(e.recTipo));
  return !p.pets || (!!e.petTipo && p.pets.includes(e.petTipo));
}

export function initPlan(w: World): void {
  const p = w.cfg.plano;
  w.kits = p?.usarKits === false ? 0 : p?.itens.kit_cura ?? 0;
  w.kitsLevados = p?.itens.kit_cura ?? 0;
  w.kitsUsados = 0; w.kitCd = 0; w.kitArena = -1; w.kitArenaN = 0;
}

export function updatePlan(w: World, dt: number): void {
  w.kitCd = Math.max(0, (w.kitCd ?? 0) - dt);
  if (!w.kits || w.kitCd > 0 || (w.phase !== 'fight' && w.phase !== 'warning')) return;
  const p = w.cfg.plano, lim = p?.kitLimiar ?? 0.35;
  if (w.kitArena !== w.ai) { w.kitArena = w.ai; w.kitArenaN = 0; }
  if (p?.kitMaxArena && (w.kitArenaN ?? 0) >= p.kitMaxArena) return;
  const fs = aliveF(w);
  const baixo = p?.kitModo === 'media' ? fs.reduce((a, f) => a + f.hp / f.maxhp, 0) / Math.max(1, fs.length) < lim : fs.some((f) => f.hp < f.maxhp * lim);
  if (!baixo) return;
  w.kits--; w.kitsUsados = (w.kitsUsados ?? 0) + 1; w.kitCd = 2.5; w.kitArenaN = (w.kitArenaN ?? 0) + 1;
  for (const f of fs) {
    f.hp = Math.min(f.maxhp, f.hp + f.maxhp * 0.5);
    spawnFx(w, 'pickup', f.x, f.y - 34, 1, undefined, 24, true);
  }
  w.fx('burst', 'KIT DE CURA!', fs[0].x, fs[0].y - 96);
  w.log(`Kit de cura usado (+50% de vida) · restam ${w.kits}`);
}

/** O que volta pro inventário: kits não usados. */
export function planLeftover(w: World): Partial<Record<ItemMk, number>> {
  const p = w.cfg.plano;
  if (!p) return {};
  const out: Partial<Record<ItemMk, number>> = {};
  const kitsLeft = (w.kitsLevados ?? 0) - (w.kitsUsados ?? 0);
  if (kitsLeft > 0) out.kit_cura = kitsLeft;
  return out;
}
