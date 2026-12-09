// Monta a configuração da expedição a partir do estado: líder (slot 0, controlado pelo jogador), parceiro (IA),
// pet, armas, golpes, atributos e bônus (pet, lembranças, recrutas de suporte). A expedição é SEMPRE manual.
import { applyLembrancaBonus } from './conquistas';
import type { ExpeditionConfig, TeamMember } from '../expedition/types';
import { DEFAULT_MAP, MAPS } from '../data/maps';
import { GRADES, gradeOf, petMul, type Grade } from '../data/grades';
import { planEncounters, type EncounterPlan, type MissionKind, type PlanOpts } from './encounters';
import { nextIsBloodMoon } from './worldClock';
import { equipped } from './weapons';
import { equippedGolpes, temRecruta } from './golpes';
import { rolarPresenca, semSorteio } from './presenca';
import { rng as defaultRng, type Rng } from '../core/rng';
import { DEBUG } from '../core/debug';
import type { CharSave, GameState } from './state';
import { ELENCO, isCharId, type CharId } from '../data/elenco';
import { kitDe } from './elenco';
import { CHAR_TIPO, TIPO_CHAR, paraSave } from './elencoCompat';
import { notaParaRank, nivelChegada, recrutaDoChefe } from './elenco';

export interface MemberOption { id: string; kind: 'hero' | 'rec'; nome: string; lv: number; nota?: Grade }

export function memberOptions(s: GameState): MemberOption[] {
  return [
    { id: 'hero', kind: 'hero', nome: s.hero?.nome ?? 'Herói', lv: s.heroLv },
    ...s.recs.map((r) => ({ id: r.id, kind: 'rec' as const, nome: r.nome, lv: r.lv, nota: gradeOf(r) })),
  ];
}

/**
 * Campos do elenco para o motor (DESIGN-ELENCO.md): personagem, kit resolvido (modelo de arma + variantes A/B),
 * maestria (substitui a nota), estrelas, nível dos especiais. Sem o CharSave (estado antigo), usa o kit padrão e a
 * maestria convertida da nota.
 */
export function elencoDoMembro(charId: CharId, cs: CharSave | undefined, nota?: Parameters<typeof notaParaRank>[0]): Pick<TeamMember, 'charId' | 'kit' | 'modelo' | 'elem' | 'maestria' | 'stars' | 'esp' | 'esc'> {
  const def = ELENCO[charId], modelo = def.arma.modelos.find((m) => m.id === cs?.arma.modelo) ?? def.arma.modelos[0];
  return {
    charId, kit: kitDe(charId, cs), modelo: modelo.id, elem: modelo.elem, stars: def.stars,
    maestria: cs ? Math.max(cs.maestria.rank, nota ? notaParaRank(nota) : 0) : nota ? notaParaRank(nota) : 0,
    esp: { ...(cs?.esp ?? {}) }, esc: { ...(cs?.nos ?? {}) },
  };
}

/** Membro pronto pro motor: nível, nota, arma equipada, golpes equipados, pontos de atributo e o kit do elenco. */
export function teamMember(s: GameState, id: string, elenco?: Partial<Record<CharId, CharSave>>): TeamMember | null {
  const attrs = { ...(s.atributos?.[id] ?? {}) };
  const el = elenco ?? elencoDe(s);
  if (id === 'hero' || id === 'heroi') {
    if (!s.hero) return null;
    return { id, kind: 'hero', nome: s.hero.nome, lv: s.heroLv, arma: equipped(s, id), hero: s.hero, golpes: equippedGolpes(s, id), attrs, ...elencoDoMembro('heroi', el.heroi, 'C') }; // sem nota = C na visão antiga (Prata, ×1)
  }
  const r = s.recs.find((x) => x.id === id) ?? (isCharId(id) ? s.recs.find((x) => TIPO_CHAR[x.tipo] === id) : undefined);
  if (!r) return isCharId(id) && el[id] ? membroDoElenco(id, el[id], attrs) : null; // só no elenco (Dandara): id = CharId
  const c = TIPO_CHAR[r.tipo] ?? (isCharId(id) ? id : null);
  return { id, kind: 'rec', nome: r.nome, lv: r.lv, arma: equipped(s, id), recTipo: r.tipo, skin: r.skin, nota: gradeOf(r), golpes: equippedGolpes(s, id), attrs, ...(c ? elencoDoMembro(c, el[c], gradeOf(r)) : {}) };
}

/** Membro direto do elenco (personagem sem ofício antigo, ou recruta do mapa ainda não recrutado). */
function membroDoElenco(c: CharId, cs: CharSave | undefined, attrs: TeamMember['attrs'] = {}, lv = cs?.lv ?? 1): TeamMember {
  return {
    id: c, kind: 'rec', nome: ELENCO[c].nome, lv, arma: { id: 'w-' + c, familia: 'bastao', tier: cs?.arma.tier ?? 'comum' },
    recTipo: CHAR_TIPO[c], skin: cs?.tom ?? 'media', golpes: [], attrs, ...elencoDoMembro(c, cs),
  };
}

/** Recruta pendente do mapa: aparece com a missão "mate o chefe" e luta junto (expedition/recruta.ts). */
export function recrutaDaExpedicao(s: GameState, mapId: string, el = elencoDe(s)): ExpeditionConfig['recruta'] {
  const c = recrutaDoChefe(el, mapId);
  if (!c) return null;
  const u = ELENCO[c].unlock as { onde?: 'meio' | 'chefe' };
  return { charId: c, membro: membroDoElenco(c, undefined, {}, nivelChegada(el)), falhas: Math.max(0, s.recrutaPity?.[mapId] ?? 0), onde: u.onde === 'meio' ? 'meio' : 'chefe' };
}

/** Elenco atualizado (save v4) a partir do estado em memória; vazio se a conversão falhar (estado parcial de teste). */
function elencoDe(s: GameState): Partial<Record<CharId, CharSave>> {
  try { return paraSave(s).elenco; } catch { return {}; }
}

/** O membro existe no save ('hero' só depois de criado)? */
/** Membro válido: 'hero', id de recruta da visão antiga ou CharId do elenco (uniforme: 'heroi' = 'hero'; Dandara só no elenco). */
export const membroExiste = (s: GameState, id: string | null | undefined): boolean => {
  if (!id) return false;
  if (id === 'hero' || id === 'heroi') return !!s.hero;
  if (s.recs.some((r) => r.id === id || (isCharId(id) && TIPO_CHAR[r.tipo] === id))) return true;
  return isCharId(id) && !!(s as GameState & { elenco?: Record<string, unknown> }).elenco?.[id];
};

/** Ids do time escolhido no Hub: líder sempre primeiro (slot 0) e o parceiro, se houver e for válido. */
export function timeDoHub(s: GameState): string[] {
  const lider = membroExiste(s, s.lider) ? s.lider : 'hero';
  const ids = [lider];
  const mesmo = (a: string, b: string) => a === b || (a === 'hero' && b === 'heroi') || (a === 'heroi' && b === 'hero');
  if (s.parceiro && !mesmo(s.parceiro, lider) && membroExiste(s, s.parceiro)) ids.push(s.parceiro);
  return ids;
}

/** Debug/E2E: `?encontro=rec|pet&missao=escolta|cacar|coletar|vasculhar|bau&nota=S` força o encontro. */
function debugEncounter(): Pick<PlanOpts, 'force' | 'forceMissao' | 'forceNota'> {
  if (!DEBUG || typeof location === 'undefined') return {};
  const q = new URLSearchParams(location.search), e = q.get('encontro'), m = q.get('missao'), n = q.get('nota');
  return {
    force: e === 'rec' || e === 'pet' ? e : null,
    forceMissao: m && ['escolta', 'cacar', 'coletar', 'vasculhar', 'bau'].includes(m) ? (m as MissionKind) : null,
    forceNota: n && (GRADES as readonly string[]).includes(n) ? (n as Grade) : null,
  };
}

/** Squad sem parceiro (vaga livre): o sobrevivente recrutado no caminho entra na hora e luta junto (nv 1, mãos nuas). */
export function comReforco(encs: EncounterPlan[], nTeam: number): EncounterPlan[] {
  if (nTeam >= 2) return encs;
  return encs.map((e) => e.kind !== 'rec' || !e.recTipo ? e : {
    ...e,
    reforco: { id: 'enc:' + e.id, kind: 'rec', nome: e.nome, lv: 1, arma: { id: 'mao', familia: 'bastao', tier: 'comum' }, recTipo: e.recTipo, skin: e.skin, nota: e.nota, golpes: [], ...(TIPO_CHAR[e.recTipo] ? elencoDoMembro(TIPO_CHAR[e.recTipo], undefined, e.nota) : {}) },
  });
}

/** Bônus da expedição para esse time e pet: lembranças, capoeirista na equipe (+10% esquiva), enfermeira no time
 *  (+50% cura) e o pet (escalado pela nota). Sem abrigo: não há bônus de estrutura nem penalidade de fome/sede. */
export function bonusExpedicao(s: GameState, memberIds: string[], petId: string | null): ExpeditionConfig['bonus'] {
  const bonus = { vida: 1, dano: 1, esquiva: 0, loot: 1, cura: 1, dica: 0 };
  if (temRecruta(s, 'capoeirista')) bonus.esquiva += 0.1;
  applyLembrancaBonus(s, bonus); // lembranças dos mapas guardadas
  if (memberIds.some((id) => s.recs.find((r) => r.id === id)?.tipo === 'enfermeira')) bonus.cura += 0.5;
  const p = petId ? s.pets.find((x) => x.id === petId) ?? null : null;
  if (p) {
    const k = petMul(gradeOf(p)); // nota do pet escala o bônus (E ×0,5 … S ×2)
    if (p.tipo === 'cachorro') bonus.dano += 0.1 * k;
    if (p.tipo === 'gato') bonus.loot += 0.15 * k;
    if (p.tipo === 'capivara') bonus.vida += 0.15 * k;
    if (p.tipo === 'jabuti') bonus.vida += 0.1 * k;
    if (p.tipo === 'papagaio') bonus.esquiva += 0.1 * k;
    if (p.tipo === 'sagui') bonus.dica += Math.max(1, Math.round(k)); // passos do puzzle de baú que ele resolve sozinho (E–B 1 · A–S 2)
  }
  return bonus;
}

export interface BuildOpts {
  /** rng do sorteio de presença e dos encontros (testes) */
  rand?: Rng;
  /** força a noite de Lua de Sangue (testes/debug). Ausente: relógio local (worldClock). */
  lua?: boolean;
}

/** Expedição com o time escolhido no Hub: `s.lider` no slot 0 (jogador), `s.parceiro` (IA) e `s.petAtivo`. */
export function buildExpedition(s: GameState, mapId: string = DEFAULT_MAP, opts: BuildOpts = {}): ExpeditionConfig {
  const pet = s.petAtivo && s.pets.some((p) => p.id === s.petAtivo) ? s.petAtivo : null;
  return buildExpeditionCom(s, timeDoHub(s), pet, mapId, opts);
}

/** Variante explícita (testes/ferramentas): `ids[0]` é o líder (slot 0), `ids[1]` o parceiro IA. */
export function buildExpeditionCom(s: GameState, ids: string[], petId: string | null, mapId: string = DEFAULT_MAP, opts: BuildOpts = {}): ExpeditionConfig {
  const el = elencoDe(s);
  const team = ids.map((id) => teamMember(s, id, el)).filter((m): m is TeamMember => !!m).slice(0, 2);
  const p = petId ? s.pets.find((x) => x.id === petId) ?? null : null;
  const bonus = bonusExpedicao(s, team.map((m) => m.id), p?.id ?? null);
  const lua = opts.lua ?? nextIsBloodMoon();
  const rand = opts.rand ?? defaultRng;
  const map0 = MAPS[mapId] ?? MAPS[DEFAULT_MAP];
  const pres = rolarPresenca(map0, rand, semSorteio());
  const map = { ...map0, ondas: pres.ondas };
  return {
    mapId,
    team,
    pet: p ? { tipo: p.tipo, variante: p.variante, nome: p.nome, nota: gradeOf(p) } : null,
    lua,
    dia: s.dia + 1,
    bonus,
    // recrutas agora só pelo chefe (cfg.recruta); os encontros do caminho ficam só com os pets
    encontros: comReforco(planEncounters(s, map, { lua, rand, ...debugEncounter() }).filter((e) => e.kind !== 'rec' || debugEncounter().force === 'rec'), team.length),
    recruta: recrutaDaExpedicao(s, mapId, el),
    primeira: (s.expedicoes ?? 0) === 0,
    ondas: pres.ondas,
    ausentes: pres.ausentes,
    manual: true,
  };
}
