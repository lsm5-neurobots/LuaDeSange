// Notas (raridade/qualidade) de recrutas e pets: E, D, C, B, A, S.
// Todo recrutamento (recruta ou pet) chega com nota E (NOTA_INICIAL). A nota multiplica vida e dano do recruta
// (e a força do bônus do pet). Sem abrigo, não há mais fusão: a nota é fixa.

export type Grade = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export const GRADES: readonly Grade[] = ['E', 'D', 'C', 'B', 'A', 'S'];

export const GRADE_INFO: Record<Grade, { cor: string; nome: string; /** vida e dano do recruta */ mul: number; /** força do bônus do pet */ pet: number }> = {
  E: { cor: '#c0705e', nome: 'Fraco', mul: 0.85, pet: 0.5 },
  D: { cor: '#9aa0a6', nome: 'Comum', mul: 0.93, pet: 0.75 },
  C: { cor: '#5fd17a', nome: 'Bom', mul: 1, pet: 1 },
  B: { cor: '#4fa3ff', nome: 'Ótimo', mul: 1.1, pet: 1.25 },
  A: { cor: '#b57bff', nome: 'Raro', mul: 1.22, pet: 1.6 },
  S: { cor: '#f5c542', nome: 'Lendário', mul: 1.4, pet: 2 },
};

/** Nota com que todo recruta/pet chega do encontro no mapa. */
export const NOTA_INICIAL: Grade = 'E';

/** Saves antigos sem nota: vira C (quem já tinha nota mantém a sua). */
export const gradeOf = (x: { nota?: Grade } | null | undefined): Grade => (x?.nota && GRADE_INFO[x.nota] ? x.nota : 'C');
export const gradeMul = (g: Grade | undefined) => GRADE_INFO[g ?? 'C'].mul;
export const petMul = (g: Grade | undefined) => GRADE_INFO[g ?? 'C'].pet;
