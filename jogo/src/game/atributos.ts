// Atributos treináveis (força, vida, agilidade) e a ficha do membro mostrada no Hub.
// Pontos: 1 por nível acima do 1. Os efeitos numéricos ficam em data/balance.ts (ATTR_EFEITO), a mesma fonte que o
// motor da expedição usa (expedition/fighter.ts: VMAX, LMUL, DODGE, SPD) — a ficha mostra exatamente o que vale na luta.
import type { AttrId, GameState, MemberAttrs, WeaponItem } from './state';
import type { Grade } from '../data/grades';
import { gradeMul, gradeOf } from '../data/grades';
import { RECRUITS } from '../data/recruits';
import { GOLPES } from '../data/golpes';
import { WEAPONS, danoPrincipal } from '../data/weapons';
import { ATTR_EFEITO, attrResetCusto, danoMulLutador, esquivaLutador, velLutador, vidaMaxLutador, xpToNext } from '../data/balance';
import type { Bag } from '../data/resources';
import { pay } from './economy';
import { equipped } from './weapons';
import { equippedGolpes, memberLv } from './golpes';
import { bonusExpedicao } from './team';

export const ATTR_IDS: AttrId[] = ['forca', 'vida', 'agilidade'];

const pctTxt = (v: number) => `${(Math.round(v * 1000) / 10).toLocaleString('pt-BR')}%`;

export const ATTRS: Record<AttrId, { nome: string; desc: string; icone: string; max: number; porPonto: string }> = {
  forca: {
    nome: 'Força', icone: '💪', max: 20,
    desc: 'Mais dano em tudo: golpes, tiros, feixes e golpes especiais.',
    porPonto: `+${pctTxt(ATTR_EFEITO.forca)} dano`,
  },
  vida: {
    nome: 'Vida', icone: '❤️', max: 20,
    desc: 'Mais vida máxima pra aguentar a horda.',
    porPonto: `+${pctTxt(ATTR_EFEITO.vida)} vida`,
  },
  agilidade: {
    nome: 'Agilidade', icone: '💨', max: 20,
    desc: 'Esquiva mais golpes sozinho e anda mais rápido.',
    porPonto: `+${pctTxt(ATTR_EFEITO.agiEsquiva)} esquiva, +${pctTxt(ATTR_EFEITO.agiVel)} velocidade`,
  },
};

const existe = (s: GameState, id: string) => (id === 'hero' ? !!s.hero : s.recs.some((r) => r.id === id));
const attrsDe = (s: GameState, id: string): MemberAttrs => s.atributos?.[id] ?? {};

/** 1 ponto por nível acima do 1 (lv − 1). Membro inexistente = 0. */
export function pontosTotais(s: GameState, memberId: string): number {
  return Math.max(0, memberLv(s, memberId) - 1);
}

export function pontosGastos(s: GameState, memberId: string): number {
  const a = attrsDe(s, memberId);
  return ATTR_IDS.reduce((t, k) => t + Math.max(0, a[k] ?? 0), 0);
}

export function pontosLivres(s: GameState, memberId: string): number {
  return Math.max(0, pontosTotais(s, memberId) - pontosGastos(s, memberId));
}

/** Gasta 1 ponto. Falha se sem ponto livre, membro inexistente, atributo inválido ou já no máximo. */
export function gastarPonto(s: GameState, memberId: string, attr: AttrId): boolean {
  if (!existe(s, memberId) || !ATTRS[attr]) return false;
  if (pontosLivres(s, memberId) <= 0) return false;
  const a = attrsDe(s, memberId);
  if ((a[attr] ?? 0) >= ATTRS[attr].max) return false;
  s.atributos = { ...(s.atributos ?? {}), [memberId]: { ...a, [attr]: (a[attr] ?? 0) + 1 } };
  return true;
}

/** Preço pra redistribuir os pontos do membro (fichas × nível; data/balance.ts → attrResetCusto). */
export const resetCusto = (s: GameState, memberId: string): Bag => attrResetCusto(memberLv(s, memberId));

/** Devolve todos os pontos do membro, pagando `resetCusto`. Falha se o membro não existe, não gastou nada ou falta ficha. */
export function resetarPontos(s: GameState, memberId: string): boolean {
  if (!existe(s, memberId) || pontosGastos(s, memberId) === 0) return false;
  if (!pay(s, resetCusto(s, memberId))) return false;
  const next = { ...(s.atributos ?? {}) };
  delete next[memberId];
  s.atributos = next;
  return true;
}

export interface FichaMembro {
  id: string; nome: string; kind: 'hero' | 'rec'; tipoNome: string; // nome do ofício ou 'Sobrevivente'
  lv: number; xp: number; xpProx: number; nota?: Grade;
  arma: WeaponItem; armaNome: string;
  attrs: Record<AttrId, number>; livres: number;
  // stats finais que o motor usa (já com nota, arma, nível e atributos):
  vida: number; dano: number; esquiva: number; velocidade: number; // velocidade como multiplicador (1 = base)
  golpes: { id: string; nome: string; nv: number }[];
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

function montar(s: GameState, memberId: string, extra?: AttrId): FichaMembro | null {
  if (!existe(s, memberId)) return null;
  const hero = memberId === 'hero';
  const rec = hero ? null : s.recs.find((r) => r.id === memberId)!;
  const base = attrsDe(s, memberId);
  const attrs = Object.fromEntries(ATTR_IDS.map((k) => [k, Math.max(0, base[k] ?? 0)])) as Record<AttrId, number>;
  let livres = pontosLivres(s, memberId);
  if (extra && livres > 0 && attrs[extra] < ATTRS[extra].max) { attrs[extra]++; livres--; }
  const lv = hero ? s.heroLv : rec!.lv;
  const nota = hero ? undefined : gradeOf(rec);
  const gm = gradeMul(nota);
  const arma = equipped(s, memberId);
  // bônus da expedição como o Hub está montado agora (pet ativo, lembranças, capoeirista na equipe)
  const bonus = bonusExpedicao(s, [memberId], s.petAtivo);
  return {
    id: memberId,
    nome: hero ? s.hero!.nome : rec!.nome,
    kind: hero ? 'hero' : 'rec',
    tipoNome: hero ? 'Sobrevivente' : RECRUITS[rec!.tipo].nome,
    lv,
    xp: hero ? s.heroXp : rec!.xp,
    xpProx: xpToNext(lv),
    nota,
    arma,
    armaNome: arma.id === 'mao' ? 'Mãos nuas' : WEAPONS[arma.familia].nomes[arma.tier],
    attrs,
    livres,
    vida: Math.round(vidaMaxLutador(lv, gm, bonus.vida, attrs)),
    dano: r1(danoPrincipal(arma.familia, arma.tier, arma.nv) * danoMulLutador(lv, gm, attrs) * bonus.dano),
    esquiva: r3(esquivaLutador(lv, bonus.esquiva, attrs)),
    velocidade: r3(velLutador(attrs)),
    golpes: equippedGolpes(s, memberId).map((g) => ({ id: g.id, nome: GOLPES[g.id].nome, nv: g.nv })),
  };
}

export function ficha(s: GameState, memberId: string): FichaMembro | null {
  return montar(s, memberId);
}

/** prévia: como a ficha fica se gastar +1 em attr (para a UI mostrar o ganho) */
export function fichaCom(s: GameState, memberId: string, attr: AttrId): FichaMembro | null {
  return montar(s, memberId, attr);
}
