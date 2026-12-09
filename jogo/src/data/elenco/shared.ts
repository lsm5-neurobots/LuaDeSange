// Peças comuns do elenco: base de animação compartilhada, catálogo de anims existentes, maestria e duplas.
import type { AnimDef, DuplaDef, MaestriaDef } from './types';

/**
 * Base compartilhada por esqueleto (locomoção e reação). Gerada no corpo de cada rig, sem animação nova.
 * Não conta no orçamento de quadros exclusivos.
 */
export const BASE_COMPARTILHADA: Record<string, number> = {
  idle: 8, walk: 8, run: 8, guard: 8, jumpUp: 3, jumpFall: 3, land: 3, hurt: 4, hurtPush: 5, launched: 7, fall: 7, getup: 6, victory: 8,
};
export const BASE_QUADROS = Object.values(BASE_COMPARTILHADA).reduce((a, b) => a + b, 0);

/** Anims que já existem no kit compartilhado (art-src/shared/moveset.js + strikes.js), com os quadros de hoje. */
export const R: Record<string, AnimDef> = {
  atkH: { q: 8, o: 'R' }, atkV: { q: 9, o: 'R' }, atkS: { q: 7, o: 'R' }, atkSpin: { q: 10, o: 'R' }, atkFin: { q: 9, o: 'R' },
  airAtk: { q: 5, o: 'R' }, chargeHold: { q: 4, o: 'R' }, chargeRel: { q: 7, o: 'R' }, atkK: { q: 7, o: 'R' }, dash: { q: 7, o: 'R' },
  dive: { q: 8, o: 'R' }, launcher: { q: 6, o: 'R' }, grab: { q: 7, o: 'R' }, throw: { q: 8, o: 'R' }, backstep: { q: 5, o: 'R' },
  roll: { q: 6, o: 'R' }, special: { q: 8, o: 'R' },
};
/** Retocada (mesmos quadros, poses ajustadas pela arte). */
export const Rs = (id: keyof typeof R): AnimDef => ({ q: R[id].q, o: 'R*' });
export const N = (q: number): AnimDef => ({ q, o: 'N' });

/**
 * Rig do Vigia: teto duro de 900 poses em cache (869 usadas). O kit do Seu Damião só pode usar ESTAS anims
 * (as que existem hoje em art-src/shared/vigia.js), com os quadros de hoje. `acender` sai do aquecimento dele.
 */
export const VIGIA_ANIMS_EXISTENTES: Record<string, number> = {
  idle: 8, walk: 8, guard: 8, advance: 8, combo: 12, comboB: 11, special: 7, hurt: 4, jump: 7, air: 6, run: 8, dash: 6, launcher: 6,
  roll: 6, hurtB: 4, hurtC: 4, fall: 7, getup: 6, victory: 8, atkH: 8, atkV: 9, atkS: 7, atkSpin: 10, atkFin: 9,
  jumpUp: 3, jumpFall: 3, land: 3, airAtk: 5, chargeHold: 4, chargeRel: 7, atkK: 7, jumpKick: 8, dive: 8, airCombo: 9, grab: 7,
  throw: 8, areaSpin: 9, backstep: 5, hurtPush: 5, launched: 7, taunt: 8, sigJoelho: 8, sigOmbro: 7,
};
export const VIGIA_TETO_POSES = 900;

/** Maestria (substitui a nota E..S): multiplicadores reaproveitam E/C/B/A/S. XP: 1 por acerto, ×2 golpe ainda não usado. */
export const MAESTRIA: readonly MaestriaDef[] = [
  { rank: 0, nome: 'Bronze', mul: 0.85, xp: 0, premio: 'visual inicial' },
  { rank: 1, nome: 'Prata', mul: 1, xp: 400, premio: 'título + provocação' },
  { rank: 2, nome: 'Ouro', mul: 1.1, xp: 1200, premio: 'título Ouro + pose de vitória' },
  { rank: 3, nome: 'Rubi', mul: 1.22, xp: 3000, premio: 'título Rubi + moldura' },
  { rank: 4, nome: 'Lunar', mul: 1.4, xp: 6000, premio: 'título Lunar + planta do modelo 4' },
];

/** Afinidades de dupla (líder + parceiro, em qualquer ordem). Nenhuma dá tratamento especial ao personagem inicial. */
export const DUPLAS: readonly DuplaDef[] = [
  { id: 'roda_reza', par: ['kaua', 'graca'], nome: 'Roda e Reza', desc: 'Berimbau Chamando também cura 5% do squad.', hook: 'berimbauCura' },
  { id: 'ferro_velho', par: ['cida', 'biu'], nome: 'Ferro-velho', desc: 'Zumbi arremessado pela Cida contra a grade do Biu explode (m 2).', hook: 'gradeExplode' },
  { id: 'obra_festa', par: ['socorro', 'dandara'], nome: 'Obra e Festa', desc: 'Muro de Taipa quebrado por explosão vira chuva de tijolos dobrada.', hook: 'muroExplosao' },
  { id: 'mutirao', par: ['heroi', 'socorro'], nome: 'Mutirão', desc: 'Rebatida em zumbi caído pela onda de pilão manda 30% mais longe.', hook: 'rebatidaOnda' },
  { id: 'plantao', par: ['damiao', 'graca'], nome: 'Plantão', desc: 'Contra-ataque do Damião dá 10 de Focus para a Graça.', hook: 'contraFocus' },
  { id: 'roca', par: ['tonho', 'chico'], nome: 'Roça', desc: 'O Espantalho atrai para dentro do giro do Tonho (o giro puxa 2×).', hook: 'espantalhoGiro' },
  { id: 'sao_joao', par: ['kaua', 'dandara'], nome: 'São João', desc: 'Fogos de artifício pegam zumbis no ar com crítico.', hook: 'fogosCritAr' },
  { id: 'imobiliza_ensaca', par: ['cida', 'graca'], nome: 'Imobiliza e Ensaca', desc: 'Zumbi imobilizado pela Graça pode ser ensacado pela Cida à distância.', hook: 'ensacaDistancia' },
];
