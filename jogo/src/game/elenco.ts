// Elenco no save (v4): criação e normalização do CharSave, nível de chegada, maestria e recrutamento pelo chefe.
// Regras de progressão completas (comprar nós, modelos, especiais, desafios) entram na fase 3; aqui fica o contrato.
import {
  CHAR_IDS, CHAR_INICIAL, DUPLAS, ELENCO, MAESTRIA, isCharId, recrutasDoMapa,
  type CharDef, type CharId, type DesafioDef, type DuplaDef, type MaestriaDef, type ModeloDef, type MoveDef, type NoDef, type SkinDef,
} from '../data/elenco';
import { resolveKit } from '../data/elenco/resolve';
import { FORCA_BASE, FORCA_MAX, TIERS, TIER_INFO, forcaCusto, forcaMaxDe, forcaMult, type Tier, type WeaponFamily } from '../data/weapons';
import {
  ARMA_TIER_MUL, ATTR_RESET_K, BONUS_RECRUTA, CONQ_PREMIO, ESPECIAL_LIBERA, ESPECIAL_NV_MAX, MAESTRIA_XP_DESAFIO, MODELO_PRECO, NO_PRECO,
  PESO_ARMA, PLANTA_MERCADO, PROJETOS_POR_TIER, RECRUTA_CHANCE_BASE, RECRUTA_NV_ATRAS, RECRUTA_PITY_GARANTIA, RECRUTA_PITY_POR_FALHA,
  danoMulLutador, especialCusto, estrelaMul, vidaMaxLutador, xpToNext,
} from '../data/balance';
import type { Bag, ResId } from '../data/resources';
import type { Grade } from '../data/grades';
import type { ArmaSave, CharSave, MemberAttrs, SaveV4 } from './state';

export type Rank = 0 | 1 | 2 | 3 | 4;
/** Maestria ↔ nota antiga (só para a camada de compatibilidade): Bronze E · Prata C · Ouro B · Rubi A · Lunar S. */
export const RANK_NOTA: readonly Grade[] = ['E', 'C', 'B', 'A', 'S'];
export const notaParaRank = (g: Grade | undefined): Rank => ({ E: 0, D: 0, C: 1, B: 2, A: 3, S: 4 } as const)[g ?? 'C'] ?? 1;

export const maestriaMul = (rank: number): number => MAESTRIA[Math.max(0, Math.min(4, rank | 0))].mul;
/** Rank alcançado com este XP de maestria. */
export function rankDoXp(xp: number): Rank {
  let r: Rank = 0;
  for (const m of MAESTRIA) if (xp >= m.xp) r = m.rank;
  return r;
}

/** Especiais liberados no nível (U nv 1, I nv 4, O nv 8). */
export function especiaisDoNivel(id: CharId, lv: number): string[] {
  const sp = ELENCO[id].kit.specials, req = [1, 4, 8];
  return sp.filter((_, i) => lv >= req[i]).map((m) => m.id);
}

export function novaArma(id: CharId): ArmaSave {
  const m0 = ELENCO[id].arma.modelos[0].id;
  return { modelo: m0, modelos: [m0], tier: 'comum', nv: 1 };
}

/** Especiais do Herói renomeados (2026-11-27): o nível comprado passa pro golpe novo do mesmo slot. */
const ESP_RENOMEADO: Record<string, string> = { hSpCorte: 'hSpRebatida', hSpTrovao: 'hSpGiro', hSpEsfera: 'hSpPlacar' };

export function novoCharSave(id: CharId, lv = 1): CharSave {
  const def = ELENCO[id];
  const esp: Record<string, number> = {};
  for (const s of especiaisDoNivel(id, lv)) esp[s] = 1;
  return {
    lv, xp: 0, maestria: { xp: 0, rank: 0 }, attrs: {},
    skin: def.skins[0].id, skins: [def.skins[0].id],
    esp, espEq: def.kit.specials.map((m) => m.id), nos: {},
    arma: novaArma(id), projetos: 0, plantas: [], desafios: {},
  };
}

/** Nível com que um recruta novo entra: max(1, maior nível do elenco − RECRUTA_NV_ATRAS). */
export function nivelChegada(elenco: Partial<Record<CharId, CharSave>>): number {
  const max = Math.max(1, ...Object.values(elenco).map((c) => c?.lv ?? 1));
  return Math.max(1, max - RECRUTA_NV_ATRAS);
}

/** Próximo recruta que a vitória sobre o chefe deste mapa traz (null se o mapa não tem mais ninguém). */
export function recrutaDoChefe(elenco: Partial<Record<CharId, CharSave>>, mapa: string): CharId | null {
  return recrutasDoMapa(mapa).find((d) => !elenco[d.id])?.id ?? null;
}

const int = (v: unknown, min: number, max: number, def: number) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
};
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Normaliza um CharSave vindo do save (valores ruins → padrão; nada de fora do contrato sobrevive). */
export function normalizarChar(id: CharId, raw: unknown): CharSave {
  const def = ELENCO[id], base = novoCharSave(id);
  if (!isObj(raw)) return base;
  const r = raw as Record<string, any>;
  const modelos = def.arma.modelos.map((m) => m.id);
  const lv = int(r.lv, 1, 999, 1);
  const a: Record<string, any> = isObj(r.arma) ? r.arma : {};
  const tier: Tier = TIERS.includes(a.tier) ? a.tier : 'comum';
  const own = [modelos[0], ...strs(a.modelos).filter((m) => modelos.includes(m) && m !== modelos[0])];
  const arma: ArmaSave = { modelo: own.includes(a.modelo) ? a.modelo : modelos[0], modelos: own, tier, nv: int(a.nv, 1, FORCA_MAX, 1) };
  if (isObj(a.porModelo)) {
    const pm: NonNullable<ArmaSave['porModelo']> = {};
    for (const [k, v] of Object.entries(a.porModelo)) if (own.includes(k) && isObj(v)) pm[k] = { tier: TIERS.includes(v.tier as Tier) ? (v.tier as Tier) : 'comum', nv: int(v.nv, 1, FORCA_MAX, 1) };
    if (Object.keys(pm).length) arma.porModelo = pm;
  }
  const spIds = def.kit.specials.map((m) => m.id);
  const esp: Record<string, number> = { ...base.esp };
  if (isObj(r.esp)) for (const [k0, v] of Object.entries(r.esp)) { const k = ESP_RENOMEADO[k0] ?? k0; if (spIds.includes(k)) esp[k] = Math.max(esp[k] ?? 0, int(v, 0, 5, 0)); }
  for (const s of especiaisDoNivel(id, lv)) esp[s] = Math.max(1, esp[s] ?? 0);
  const nos: CharSave['nos'] = {};
  if (isObj(r.nos)) for (const [k, v] of Object.entries(r.nos)) { const i = Number(k); if (Number.isInteger(i) && i >= 0 && i < def.nos.length && (v === 'a' || v === 'b' || v === null)) nos[i] = v; }
  const skinIds = def.skins.map((s) => s.id);
  const skins = [skinIds[0], ...strs(r.skins).filter((s) => skinIds.includes(s) && s !== skinIds[0])];
  const desafios: CharSave['desafios'] = {};
  if (isObj(r.desafios)) for (const [k, v] of Object.entries(r.desafios)) if (def.desafios.some((d) => d.id === k)) {
    if (v === 'feito' || v === 'resgatado') desafios[k] = v; else if (typeof v === 'number' && v >= 0) desafios[k] = v;
  }
  const attrs: MemberAttrs = {};
  if (isObj(r.attrs)) for (const k of ['forca', 'vida', 'agilidade'] as const) if (r.attrs[k] != null) attrs[k] = int(r.attrs[k], 0, 999, 0);
  const out: CharSave = {
    lv, xp: int(r.xp, 0, 1e9, 0),
    maestria: { xp: int(r.maestria?.xp, 0, 1e9, 0), rank: int(r.maestria?.rank, 0, 4, 0) as Rank },
    attrs, skin: skins.includes(r.skin) ? r.skin : skins[0], skins, esp,
    espEq: strs(r.espEq).map((s) => ESP_RENOMEADO[s] ?? s).filter((s) => spIds.includes(s)).slice(0, 3),
    nos, arma, projetos: int(r.projetos, 0, 999, 0),
    plantas: strs(r.plantas).filter((p) => modelos.includes(p)),
    desafios,
  };
  if (!out.espEq.length) out.espEq = [...spIds];
  if (typeof r.tom === 'string') out.tom = r.tom;
  if (typeof r.apelido === 'string') out.apelido = r.apelido.slice(0, 40);
  if (isObj(r.visual)) out.visual = Object.fromEntries(Object.entries(r.visual).filter(([, v]) => typeof v === 'string')) as Record<string, string>;
  return out;
}

/** Normaliza o mapa do elenco: só CharIds válidos; o personagem inicial sempre presente. */
export function normalizarElenco(raw: unknown): Partial<Record<CharId, CharSave>> {
  const out: Partial<Record<CharId, CharSave>> = {};
  const r = isObj(raw) ? raw : {};
  for (const id of CHAR_IDS) if (r[id] !== undefined) out[id] = normalizarChar(id, r[id]);
  if (!out[CHAR_INICIAL]) out[CHAR_INICIAL] = novoCharSave(CHAR_INICIAL);
  return out;
}

export { isCharId };

// =====================================================================================================================
// LEITURA E AÇÕES DO HUB (fase 1, trilha UI). Funções puras sobre o save v4 (`ElencoSv`): a UI chama dentro de uma
// mutação e cuida de gravar. Nada aqui lê a visão antiga (recs/armas/equip/golpes/atributos).
// =====================================================================================================================

/** O pedaço do save v4 que o Hub do elenco lê e escreve. */
export type ElencoSv = Pick<SaveV4, 'elenco' | 'res' | 'lider' | 'parceiro' | 'recrutaPity' | 'vencidos'>;

const podePagar = (res: ElencoSv['res'], c: Bag) => Object.entries(c).every(([k, v]) => (res[k as ResId] ?? 0) >= (v ?? 0));
function pagar(res: ElencoSv['res'], c: Bag): boolean {
  if (!podePagar(res, c)) return false;
  for (const [k, v] of Object.entries(c)) res[k as ResId] = (res[k as ResId] ?? 0) - (v ?? 0);
  return true;
}
const ganhar = (res: ElencoSv['res'], b: Bag) => { for (const [k, v] of Object.entries(b)) res[k as ResId] = (res[k as ResId] ?? 0) + (v ?? 0); };
/** Desconto só nas fichas (fragmento não tem desconto). */
const desconto = (b: Bag, k: number): Bag => (k >= 1 || !b.fichas ? { ...b } : { ...b, fichas: Math.max(1, Math.round(b.fichas * k)) });

export const liberado = (sv: Pick<ElencoSv, 'elenco'>, id: CharId): boolean => !!sv.elenco[id];
/** Dupla atual (líder primeiro). */
export const dupla = (sv: Pick<ElencoSv, 'lider' | 'parceiro'>): CharId[] => (sv.parceiro && sv.parceiro !== sv.lider ? [sv.lider, sv.parceiro] : [sv.lider]);

// ---------------- dupla e equipe ----------------
/** Torna `id` o líder. Se ele era o parceiro, os dois trocam de lugar. */
export function definirLider(sv: ElencoSv, id: CharId): boolean {
  if (!sv.elenco[id]) return false;
  if (sv.lider === id) return true;
  const old = sv.lider;
  sv.lider = id;
  if (sv.parceiro === id) sv.parceiro = old;
  return true;
}
/** Define o parceiro da IA (null = sozinho). Escolher o próprio líder troca os papéis com o parceiro atual. */
export function definirParceiro(sv: ElencoSv, id: CharId | null): boolean {
  if (id === null) { sv.parceiro = null; return true; }
  if (!sv.elenco[id]) return false;
  if (id === sv.lider) {
    if (!sv.parceiro) return false;
    sv.lider = sv.parceiro; sv.parceiro = id;
    return true;
  }
  sv.parceiro = id;
  return true;
}
/** Afinidade da dupla (em qualquer ordem). */
export function duplaDef(a: CharId | null, b: CharId | null): DuplaDef | null {
  if (!a || !b || a === b) return null;
  return DUPLAS.find((d) => (d.par[0] === a && d.par[1] === b) || (d.par[0] === b && d.par[1] === a)) ?? null;
}
type BonusK = keyof typeof BONUS_RECRUTA;
const BONUS_TXT: Record<BonusK, (v: number) => string> = {
  catadora: (v) => `+${Math.round(v * 100)}% fichas nas expedições`,
  lenhador: (v) => `+${Math.round(v * 100)}% fichas nas expedições`,
  serralheiro: (v) => `−${Math.round(v * 100)}% para evoluir a raridade das armas`,
  pedreira: (v) => `−${Math.round(v * 100)}% na forja`,
  agricultor: (v) => `−${Math.round(v * 100)}% no Mercado`,
};
export interface BonusEquipe { char: CharId; chave: BonusK; valor: number; txt: string }
/** Bônus de economia que a dupla dá (passivas de equipe dos personagens). */
export function bonusEquipe(ids: CharId[]): BonusEquipe[] {
  const out: BonusEquipe[] = [];
  for (const id of ids) for (const [k, v] of Object.entries(ELENCO[id].passivaEquipe ?? {})) {
    const chave = k as BonusK;
    if (typeof v === 'number' && v > 0 && BONUS_TXT[chave]) out.push({ char: id, chave, valor: v, txt: BONUS_TXT[chave](v) });
  }
  return out;
}
const descontoDupla = (sv: Pick<ElencoSv, 'lider' | 'parceiro'>, chave: 'serralheiro' | 'pedreira' | 'agricultor'): number =>
  1 - bonusEquipe(dupla(sv)).filter((b) => b.chave === chave).reduce((a, b) => a + b.valor, 0);

// ---------------- nível, maestria, atributos ----------------
export function xpInfo(cs: CharSave): { lv: number; xp: number; prox: number; frac: number } {
  const prox = Math.max(1, xpToNext(cs.lv));
  return { lv: cs.lv, xp: cs.xp, prox, frac: Math.max(0, Math.min(1, cs.xp / prox)) };
}
export function maestriaInfo(cs: CharSave): { rank: Rank; def: MaestriaDef; prox: MaestriaDef | null; xp: number; frac: number } {
  const rank = Math.max(cs.maestria.rank, rankDoXp(cs.maestria.xp)) as Rank;
  const def = MAESTRIA[rank], prox = MAESTRIA[rank + 1] ?? null, xp = cs.maestria.xp;
  const frac = prox ? Math.max(0, Math.min(1, (xp - def.xp) / Math.max(1, prox.xp - def.xp))) : 1;
  return { rank, def, prox, xp, frac };
}
/** Teto de pontos por atributo (igual a game/atributos.ts). */
export const ATTR_MAX = 20;
export type AttrChar = 'forca' | 'vida' | 'agilidade';
export const ATTR_CHARS: readonly AttrChar[] = ['forca', 'vida', 'agilidade'];
export function pontosChar(cs: CharSave): { total: number; gastos: number; livres: number } {
  const total = Math.max(0, cs.lv - 1);
  const gastos = ATTR_CHARS.reduce((t, k) => t + Math.max(0, cs.attrs[k] ?? 0), 0);
  return { total, gastos, livres: Math.max(0, total - gastos) };
}
export function gastarPontoChar(sv: ElencoSv, id: CharId, a: AttrChar): boolean {
  const cs = sv.elenco[id];
  if (!cs || !ATTR_CHARS.includes(a) || pontosChar(cs).livres <= 0 || (cs.attrs[a] ?? 0) >= ATTR_MAX) return false;
  cs.attrs = { ...cs.attrs, [a]: (cs.attrs[a] ?? 0) + 1 };
  return true;
}
export const resetPontosCusto = (cs: CharSave): Bag => ({ fichas: ATTR_RESET_K * Math.max(1, cs.lv) });
export function resetarPontosChar(sv: ElencoSv, id: CharId): boolean {
  const cs = sv.elenco[id];
  if (!cs || pontosChar(cs).gastos === 0 || !pagar(sv.res, resetPontosCusto(cs))) return false;
  cs.attrs = {};
  return true;
}
/** Família antiga equivalente à classe de peso (os preços reaproveitam os números das famílias). */
export const FAMILIA_DO_PESO: Record<CharDef['arma']['peso'], WeaponFamily> = { leve: 'bastao', media: 'pistola', pesada: 'laser' };
/** Números da ficha: vida e multiplicador de dano (nível × maestria × estrelas × atributos × raridade/força da arma). */
export function fichaChar(id: CharId, cs: CharSave): { vida: number; dano: number; vel: number; focus: number; armaMul: number } {
  const def = ELENCO[id], mm = maestriaMul(maestriaInfo(cs).rank), st = def.stars;
  const armaMul = TIER_INFO[cs.arma.tier].mult * forcaMult(cs.arma.nv);
  const vida = Math.round(vidaMaxLutador(cs.lv, mm * estrelaMul('vida', st.vida), 1, cs.attrs));
  const dano = Math.round(10 * danoMulLutador(cs.lv, mm * estrelaMul('forca', st.forca), cs.attrs) * armaMul) / 10;
  const vel = Math.round(estrelaMul('vel', st.vel) * (1 + 0.015 * (cs.attrs.agilidade ?? 0)) * 100) / 100;
  return { vida, dano, vel, focus: Math.round(estrelaMul('focus', st.focus) * 100) / 100, armaMul };
}

// ---------------- desafios ----------------
export interface DesafioEstado { def: DesafioDef; prog: number; estado: 'andando' | 'feito' | 'resgatado'; premio: Bag; xp: number }
export function desafiosDe(id: CharId, cs: CharSave | undefined): DesafioEstado[] {
  return ELENCO[id].desafios.map((d) => {
    const v = cs?.desafios[d.id];
    const estado = v === 'feito' ? 'feito' : v === 'resgatado' ? 'resgatado' : typeof v === 'number' && v >= d.meta ? 'feito' : 'andando';
    const prog = estado === 'andando' ? Math.min(d.meta, typeof v === 'number' ? v : 0) : d.meta;
    return { def: d, prog, estado, premio: CONQ_PREMIO[d.tier], xp: MAESTRIA_XP_DESAFIO[d.tier] };
  });
}
/**
 * Fim da expedição: soma no save os contadores de desafio que o kit gravou (r.statsChar). Stat terminado em
 * Max/Abates é recorde de uma vez só (vale o maior); o resto acumula entre expedições. Devolve os desafios que fecharam agora.
 */
export function aplicarDesafiosChar(sv: Pick<ElencoSv, 'elenco'>, stats: Record<string, Record<string, number>> | undefined): { char: CharId; nome: string }[] {
  const feitos: { char: CharId; nome: string }[] = [];
  for (const [id, st] of Object.entries(stats ?? {})) {
    if (!isCharId(id)) continue;
    const cs = sv.elenco[id];
    if (!cs) continue;
    for (const d of ELENCO[id].desafios) {
      const v = st[d.stat], cur = cs.desafios[d.id];
      if (typeof v !== 'number' || cur === 'feito' || cur === 'resgatado') continue;
      const antes = typeof cur === 'number' ? cur : 0, recorde = /(Max|Abates)$/.test(d.stat);
      const prog = recorde ? Math.max(antes, v) : antes + v;
      cs.desafios[d.id] = prog >= d.meta ? 'feito' : prog;
      if (prog >= d.meta) feitos.push({ char: id, nome: d.nome });
    }
  }
  return feitos;
}
/** Resgata o prêmio de um desafio cumprido: fichas/fragmentos + XP de maestria (o rank sobe junto). */
export function resgatarDesafio(sv: ElencoSv, id: CharId, desafioId: string): boolean {
  const cs = sv.elenco[id];
  const d = cs && desafiosDe(id, cs).find((x) => x.def.id === desafioId);
  if (!cs || !d || d.estado !== 'feito') return false;
  ganhar(sv.res, d.premio);
  const xp = cs.maestria.xp + d.xp;
  cs.maestria = { xp, rank: Math.max(cs.maestria.rank, rankDoXp(xp)) as Rank };
  cs.desafios[desafioId] = 'resgatado';
  return true;
}

// ---------------- recrutamento (silhuetas) ----------------
export interface RecrutaInfo {
  mapa: string; ordem: 1 | 2 | 3; onde: 'meio' | 'chefe'; dica: string; fala: string;
  /** é o próximo do mapa (aparece na próxima ida ao chefe) */
  pendente: boolean;
  /** quem precisa entrar antes (ordem 1 do mesmo mapa) */
  antes: CharId | null;
  falhas: number; pityPts: number; garantido: boolean;
  /** chance mínima pela base + pity (o desempenho na luta soma até +75%) */
  chanceBase: number;
}
export function recrutaInfo(sv: Pick<ElencoSv, 'elenco' | 'recrutaPity'>, id: CharId): RecrutaInfo | null {
  const u = ELENCO[id].unlock;
  // loja/evento: por enquanto tudo é de graça, então quem tem mapa entra pelo chefe como os outros
  if (u.inicial || !(u as { mapa?: string }).mapa) return null;
  const prox = recrutaDoChefe(sv.elenco, u.mapa);
  const antes = recrutasDoMapa(u.mapa).find((d) => !d.unlock.inicial && d.unlock.ordem < u.ordem && !sv.elenco[d.id])?.id ?? null;
  const falhas = prox === id ? Math.max(0, sv.recrutaPity[u.mapa] ?? 0) : 0;
  const garantido = falhas >= RECRUTA_PITY_GARANTIA;
  return {
    mapa: u.mapa, ordem: u.ordem, onde: u.onde, dica: u.dica, fala: u.fala, pendente: prox === id, antes,
    falhas, pityPts: falhas * RECRUTA_PITY_POR_FALHA, garantido,
    chanceBase: garantido ? 1 : RECRUTA_CHANCE_BASE + falhas * RECRUTA_PITY_POR_FALHA,
  };
}

// ---------------- kit, variantes A/B e especiais ----------------
/** Kit efetivo do personagem (modelo equipado + escolhas A/B). Sem save: kit base. */
export const kitDe = (id: CharId, cs?: CharSave) => resolveKit(ELENCO[id], cs?.arma.modelo, cs?.nos ?? {});

/** Golpe por id no kit base ou nos kits de modelo (inclusive extras). */
export function moveDoKit(id: CharId, moveId: string): MoveDef | null {
  const def = ELENCO[id];
  const kits = [def.kit, ...def.arma.modelos.map((m) => m.kit).filter(Boolean)] as Partial<CharDef['kit']>[];
  for (const k of kits) {
    const g = k.grab;
    const list: (MoveDef | undefined)[] = [
      ...(k.basic ?? []), k.charge, k.sprint, k.unique, ...(k.air ?? []), k.dive, k.launch, k.doubleJump,
      g?.take, g?.takeAir, g?.pummel, g?.throws.f, g?.throws.b, g?.throws.u, g?.throws.d, k.dodge, ...(k.specials ?? []), k.assist, ...(k.extras ?? []),
    ];
    const m = list.find((x) => x?.id === moveId);
    if (m) return m;
  }
  return null;
}

export interface NoEstado { i: number; def: NoDef; alvo: MoveDef | null; nivelOk: boolean; comprado: boolean; escolha: 'a' | 'b' | null; custo: Bag }
export function nosDe(id: CharId, cs: CharSave | undefined): NoEstado[] {
  return ELENCO[id].nos.map((no, i) => {
    const v = cs?.nos[i];
    return {
      i, def: no, alvo: moveDoKit(id, no.alvo), nivelOk: (cs?.lv ?? 0) >= no.nv, comprado: v !== undefined,
      escolha: v === 'a' || v === 'b' ? v : null, custo: NO_PRECO[i] ?? {},
    };
  });
}
export type NoBloqueio = 'nivel' | 'recursos' | 'comprado' | 'bloqueado';
export function noBloqueio(sv: Pick<ElencoSv, 'elenco' | 'res'>, id: CharId, i: number): NoBloqueio | null {
  const cs = sv.elenco[id], no = ELENCO[id].nos[i];
  if (!cs || !no) return 'bloqueado';
  if (cs.nos[i] !== undefined) return 'comprado';
  if (cs.lv < no.nv) return 'nivel';
  if (!podePagar(sv.res, NO_PRECO[i] ?? {})) return 'recursos';
  return null;
}
/** Libera o nó i (paga NO_PRECO[i]) já com o lado escolhido (A por padrão); a troca A↔B depois é grátis. */
export function liberarNo(sv: ElencoSv, id: CharId, i: number, lado: 'a' | 'b' = 'a'): boolean {
  if (noBloqueio(sv, id, i)) return false;
  if (!pagar(sv.res, NO_PRECO[i] ?? {})) return false;
  sv.elenco[id]!.nos[i] = lado;
  return true;
}
/** Escolhe A ou B num nó já liberado (grátis). */
export function escolherNo(sv: ElencoSv, id: CharId, i: number, o: 'a' | 'b'): boolean {
  const cs = sv.elenco[id];
  if (!cs || cs.nos[i] === undefined || (o !== 'a' && o !== 'b')) return false;
  cs.nos[i] = o;
  return true;
}

export type SpSlot = 'spU' | 'spI' | 'spO';
export const SP_SLOTS: readonly SpSlot[] = ['spU', 'spI', 'spO'];
export interface EspecialEstado { move: MoveDef; slot: SpSlot; req: number; nv: number; custo: Bag | null; bloqueio: 'nivel' | 'max' | 'recursos' | 'bloqueado' | null }
export function especiaisDe(sv: Pick<ElencoSv, 'elenco' | 'res'>, id: CharId): EspecialEstado[] {
  const cs = sv.elenco[id];
  return ELENCO[id].kit.specials.map((m, i) => {
    const slot = SP_SLOTS[i], req = ESPECIAL_LIBERA[slot], nv = cs?.esp[m.id] ?? 0;
    const custo = nv >= ESPECIAL_NV_MAX ? null : nv === 0 ? {} : especialCusto(slot, nv + 1);
    const bloqueio = !cs ? 'bloqueado' : nv >= ESPECIAL_NV_MAX ? 'max' : cs.lv < req ? 'nivel' : custo && !podePagar(sv.res, custo) ? 'recursos' : null;
    return { move: m, slot, req, nv, custo, bloqueio };
  });
}
/** Sobe o especial um nível (o nv 1 é grátis a partir do nível que libera). */
export function upEspecial(sv: ElencoSv, id: CharId, moveId: string): boolean {
  const e = especiaisDe(sv, id).find((x) => x.move.id === moveId);
  if (!e || e.bloqueio || !e.custo || !pagar(sv.res, e.custo)) return false;
  sv.elenco[id]!.esp[moveId] = e.nv + 1;
  return true;
}

// ---------------- arma assinatura ----------------
export type ModeloEstado = 'equipado' | 'liberado' | 'comprar' | 'semPlanta';
export interface ModeloInfo { def: ModeloDef; estado: ModeloEstado; custo: Bag; temPlanta: boolean; precisaPlanta: boolean }
export function modelosDe(sv: Pick<ElencoSv, 'elenco'>, id: CharId): ModeloInfo[] {
  const cs = sv.elenco[id];
  return ELENCO[id].arma.modelos.map((m) => {
    const own = !!cs?.arma.modelos.includes(m.id), temPlanta = !!cs?.plantas.includes(m.id), precisaPlanta = m.nivel > 0;
    const estado: ModeloEstado = cs?.arma.modelo === m.id ? 'equipado' : own ? 'liberado' : !precisaPlanta || temPlanta ? 'comprar' : 'semPlanta';
    return { def: m, estado, custo: MODELO_PRECO[m.nivel] ?? {}, temPlanta, precisaPlanta };
  });
}
/** Libera um modelo: precisa da planta (baú/chefe ou Mercado) e paga MODELO_PRECO[nivel]. A planta é gasta. */
export function liberarModelo(sv: ElencoSv, id: CharId, modeloId: string): boolean {
  const cs = sv.elenco[id], mi = modelosDe(sv, id).find((x) => x.def.id === modeloId);
  if (!cs || !mi || mi.estado !== 'comprar' || !pagar(sv.res, mi.custo)) return false;
  cs.arma.modelos.push(modeloId);
  cs.plantas = cs.plantas.filter((p) => p !== modeloId);
  return true;
}
/** Equipa um modelo liberado (grátis). No inicial cada modelo é uma arma com raridade/força próprias (porModelo). */
export function equiparModelo(sv: ElencoSv, id: CharId, modeloId: string): boolean {
  const cs = sv.elenco[id];
  if (!cs || !cs.arma.modelos.includes(modeloId)) return false;
  const a = cs.arma;
  if (a.modelo === modeloId) return true;
  if (id === CHAR_INICIAL) {
    const pm = { ...(a.porModelo ?? {}) };
    pm[a.modelo] = { tier: a.tier, nv: a.nv };
    const novo = pm[modeloId] ?? { tier: 'comum' as Tier, nv: 1 };
    delete pm[modeloId];
    a.tier = novo.tier; a.nv = novo.nv;
    if (Object.keys(pm).length) a.porModelo = pm; else delete a.porModelo;
  }
  a.modelo = modeloId;
  return true;
}
/** Nome da arma na raridade atual (no inicial: nome do modelo + raridade). */
export function nomeArma(id: CharId, cs: CharSave): string {
  const def = ELENCO[id];
  if (id === CHAR_INICIAL) { const m = def.arma.modelos.find((x) => x.id === cs.arma.modelo); return `${m?.nome ?? ''} ${TIER_INFO[cs.arma.tier].nome.toLowerCase()}`.trim(); }
  return def.arma.nomes[cs.arma.tier];
}
export interface EvoluirInfo { prox: Tier; custo: Bag; projetos: number; tem: number; bloqueio: 'projeto' | 'recursos' | null }
/** Próxima raridade: fichas pela classe de peso (desconto do Biu na dupla), fragmentos na lunar e projetos do personagem. */
export function evoluirInfo(sv: ElencoSv, id: CharId): EvoluirInfo | null {
  const cs = sv.elenco[id];
  if (!cs) return null;
  const i = TIERS.indexOf(cs.arma.tier) + 1;
  if (i >= TIERS.length) return null;
  const p = PESO_ARMA[ELENCO[id].arma.peso];
  const base: Bag = { fichas: Math.round(p.base * ARMA_TIER_MUL[i]) };
  if (TIERS[i] === 'lunar') base.fragmento_lunar = p.lunarFrag;
  const custo = desconto(base, descontoDupla(sv, 'serralheiro')), projetos = PROJETOS_POR_TIER[i];
  return { prox: TIERS[i], custo, projetos, tem: cs.projetos, bloqueio: cs.projetos < projetos ? 'projeto' : !podePagar(sv.res, custo) ? 'recursos' : null };
}
export function evoluirArma(sv: ElencoSv, id: CharId): boolean {
  const e = evoluirInfo(sv, id), cs = sv.elenco[id];
  if (!e || !cs || e.bloqueio || !pagar(sv.res, e.custo)) return false;
  cs.projetos -= e.projetos;
  cs.arma.tier = e.prox;
  return true;
}
export interface ForjaInfo { nv: number; max: number; custo: Bag; lunar: boolean; bloqueio: 'lunar' | 'recursos' | null }
/** Forja (força ★): ★5 é o teto fora da raridade lunar; a forja lunar vai a ★10. Desconto da Socorro na dupla. */
export function forjaInfo(sv: ElencoSv, id: CharId): ForjaInfo | null {
  const cs = sv.elenco[id];
  if (!cs || cs.arma.nv >= FORCA_MAX) return null;
  const max = forcaMaxDe(cs.arma.tier);
  const custo = desconto(forcaCusto(FAMILIA_DO_PESO[ELENCO[id].arma.peso], cs.arma.tier, cs.arma.nv), descontoDupla(sv, 'pedreira'));
  return { nv: cs.arma.nv, max, custo, lunar: cs.arma.nv >= FORCA_BASE, bloqueio: cs.arma.nv >= max ? 'lunar' : !podePagar(sv.res, custo) ? 'recursos' : null };
}
export function forjarArma(sv: ElencoSv, id: CharId): boolean {
  const f = forjaInfo(sv, id), cs = sv.elenco[id];
  if (!f || !cs || f.bloqueio || !pagar(sv.res, f.custo)) return false;
  cs.arma.nv += 1;
  return true;
}

// ---------------- plantas no Mercado ----------------
/** Plantas de modelo à venda: modelos 2 e 3 de quem está no elenco, depois de vencer o mapa onde a planta cai. */
export function plantasAVenda(sv: ElencoSv): { id: CharId; modelo: ModeloDef; preco: Bag }[] {
  const out: { id: CharId; modelo: ModeloDef; preco: Bag }[] = [];
  const preco = desconto(PLANTA_MERCADO, descontoDupla(sv, 'agricultor'));
  for (const id of CHAR_IDS) {
    const cs = sv.elenco[id];
    if (!cs) continue;
    for (const m of ELENCO[id].arma.modelos) {
      if (m.nivel !== 1 && m.nivel !== 2) continue;
      if (!m.planta || !sv.vencidos.includes(m.planta.mapa)) continue;
      if (cs.arma.modelos.includes(m.id) || cs.plantas.includes(m.id)) continue;
      out.push({ id, modelo: m, preco });
    }
  }
  return out;
}
export function comprarPlanta(sv: ElencoSv, id: CharId, modeloId: string): boolean {
  const it = plantasAVenda(sv).find((p) => p.id === id && p.modelo.id === modeloId);
  if (!it || !pagar(sv.res, it.preco)) return false;
  sv.elenco[id]!.plantas.push(modeloId);
  return true;
}

// ---------------- skins ----------------
export type SkinEstado = 'equipada' | 'liberada' | 'comprar' | 'maestria' | 'desafio';
export function skinEstado(sv: Pick<ElencoSv, 'elenco'>, id: CharId, sk: SkinDef): SkinEstado {
  const cs = sv.elenco[id];
  if (cs?.skin === sk.id) return 'equipada';
  if (cs?.skins.includes(sk.id) || sk.unlock.tipo === 'inicial') return 'liberada';
  const u = sk.unlock;
  if (u.tipo === 'maestria') return cs && maestriaInfo(cs).rank >= u.rank ? 'liberada' : 'maestria';
  if (u.tipo === 'desafio') { const d = cs && desafiosDe(id, cs).find((x) => x.def.id === u.id); return d && d.estado !== 'andando' ? 'liberada' : 'desafio'; }
  return 'comprar';
}
export function comprarSkin(sv: ElencoSv, id: CharId, skinId: string): boolean {
  const cs = sv.elenco[id], sk = ELENCO[id].skins.find((x) => x.id === skinId);
  if (!cs || !sk || sk.unlock.tipo !== 'fichas' || skinEstado(sv, id, sk) !== 'comprar') return false;
  if (!pagar(sv.res, { fichas: sk.unlock.preco })) return false;
  cs.skins.push(skinId);
  return true;
}
/** Veste a skin (liberada por compra, maestria ou desafio). */
export function equiparSkin(sv: ElencoSv, id: CharId, skinId: string): boolean {
  const cs = sv.elenco[id], sk = ELENCO[id].skins.find((x) => x.id === skinId);
  if (!cs || !sk) return false;
  const e = skinEstado(sv, id, sk);
  if (e !== 'liberada' && e !== 'equipada') return false;
  if (!cs.skins.includes(skinId)) cs.skins.push(skinId);
  cs.skin = skinId;
  return true;
}
export const TONS = ['media', 'escura', 'clara'] as const;
/** Tom de pele da arte (rigs que têm: media, escura, clara). */
export function definirTom(sv: ElencoSv, id: CharId, tom: string): boolean {
  const cs = sv.elenco[id];
  if (!cs || !(TONS as readonly string[]).includes(tom)) return false;
  cs.tom = tom;
  return true;
}

// ---------------- cartão de boas-vindas ----------------
/** 3 golpes de destaque do kit (Unique, o Special U e o Charge): o cartão de "NOVO RECRUTA!". */
export function golpesDestaque(id: CharId): MoveDef[] {
  const k = ELENCO[id].kit;
  return [k.unique, k.specials[0], k.charge];
}

// ---------------- posse (ponto de extensão da loja) ----------------
/** Direitos pagos (futuro: `entitlements/{uid}`, só leitura no cliente). Hoje sempre vazio. */
export interface Direitos { chars?: readonly string[]; skins?: readonly string[]; pets?: readonly string[] }
let direitos: Direitos = {};
/** Instala os direitos lidos do servidor (a loja ainda não existe: ninguém chama isto hoje). */
export function definirDireitos(d: Direitos): void { direitos = { ...d }; }
export type ItemPosse = { tipo: 'char'; id: CharId } | { tipo: 'skin'; char: CharId; id: string } | { tipo: 'pet'; id: string };
/**
 * Fonte única de "liberado" para personagem/skin/pet: hoje lê o save; quando a loja existir, também os direitos pagos.
 * A UI pergunta sempre por aqui (nunca `elenco[id]` direto para decidir se está bloqueado).
 */
export function possui(sv: Pick<SaveV4, 'elenco'> & { pets?: readonly { tipo: string }[] }, it: ItemPosse): boolean {
  if (it.tipo === 'char') return !!sv.elenco[it.id] || !!direitos.chars?.includes(it.id);
  if (it.tipo === 'skin') {
    const sk = ELENCO[it.char]?.skins.find((x) => x.id === it.id);
    if (!sk) return false;
    return sk.unlock.tipo === 'inicial' || !!sv.elenco[it.char]?.skins.includes(it.id) || !!direitos.skins?.includes(it.id);
  }
  return !!sv.pets?.some((p) => p.tipo === it.id) || !!direitos.pets?.includes(it.id);
}
/** Ficha do personagem para exibir: o save dele, ou um novo se ele é possuído (direito pago) e ainda não tem save. */
export function charDoSave(sv: Pick<SaveV4, 'elenco'>, id: CharId): CharSave | undefined {
  return sv.elenco[id] ?? (possui(sv, { tipo: 'char', id }) ? novoCharSave(id) : undefined);
}

/** De onde o personagem vem: inicial, chefe de mapa, loja (pago) ou evento. Lê `unlock.fonte` quando os dados trouxerem. */
export type FonteChar = 'inicial' | 'chefe' | 'loja' | 'evento';
export function fonteChar(id: CharId): FonteChar {
  const u = ELENCO[id].unlock as { inicial?: boolean; fonte?: string; mapa?: string };
  if (u.inicial) return 'inicial';
  if (u.fonte === 'loja' || u.fonte === 'evento') return u.fonte;
  return 'chefe';
}
