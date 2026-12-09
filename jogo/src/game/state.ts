// Estado do jogo: tipo, criação, store único com save versionado.
import { emit } from '../core/events';
import { api } from '../services/api';
import type { ResId } from '../data/resources';
import { RES_INICIAL } from '../data/balance';
import type { RecruitType, PetType } from '../data/recruits';
import type { Grade } from '../data/grades';
import type { WeaponFamily, Tier } from '../data/weapons';
import type { GolpeId } from '../data/golpes';
import { CHAR_INICIAL, isCharId, type CharId } from '../data/elenco';
import { normalizarElenco, novoCharSave } from './elenco';
import { comLegado, paraSave, temVisaoLegado } from './elencoCompat';
import { novaEnergia, normalizarEnergia, rebase, relogioEnergia, type EnergiaSave } from './energia';

/**
 * v4: ELENCO (DESIGN-ELENCO.md). Dez personagens únicos com o mesmo status (CharId uniforme; `heroi` é só o INICIAL),
 * cada um com nível, maestria, variantes, especiais, arma assinatura, skins e desafios. Save fora do formato = jogo novo.
 */
export const SAVE_VERSION = 4;

/** Opções visuais do HEROI (corpo, pele, cabelo...). */
export type HeroCfg = { nome: string } & Record<string, string>;

/** Atributos treináveis de cada membro. Pontos vêm do nível (ver game/atributos.ts). */
export type AttrId = 'forca' | 'vida' | 'agilidade';
export type MemberAttrs = Partial<Record<AttrId, number>>;

// ---------------- save v4 (o que vai para o disco/Firestore) ----------------

/** Arma assinatura: modelo equipado, modelos liberados, raridade e força (★1–10). `porModelo` (Herói): raridade/força
 *  próprias de um modelo (bastão/pistola/laser são armas diferentes); ausente = usa `tier`/`nv`. */
export interface ArmaSave {
  modelo: string;
  modelos: string[];
  tier: Tier;
  nv: number;
  porModelo?: Partial<Record<string, { tier: Tier; nv: number }>>;
}

/** Progresso de um personagem do elenco. Presença em `elenco` = desbloqueado. */
export interface CharSave {
  lv: number;
  xp: number;
  maestria: { xp: number; rank: 0 | 1 | 2 | 3 | 4 };
  attrs: MemberAttrs;
  /** skin selecionada (SkinDef.id) e skins liberadas */
  skin: string;
  skins: string[];
  /** tom de pele da arte ('media' | 'escura' | 'clara'), quando o rig tem */
  tom?: string;
  /** nome e visual escolhidos na criação (hoje só o personagem inicial usa) */
  apelido?: string;
  visual?: Record<string, string>;
  /** nível de cada especial (id do golpe → 0..5) e a ordem equipada nos slots U/I/O */
  esp: Record<string, number>;
  espEq: string[];
  /** variantes: índice do nó → escolha (null = liberado sem escolha; ausente = bloqueado) */
  nos: Partial<Record<number, 'a' | 'b' | null>>;
  arma: ArmaSave;
  /** projetos de raridade do personagem e plantas de modelo achadas (id do modelo) */
  projetos: number;
  plantas: string[];
  /** progresso dos desafios: contador, 'feito' (prêmio a resgatar) ou 'resgatado' */
  desafios: Record<string, number | 'feito' | 'resgatado'>;
}

/** Ponte temporária: o que a UI/motor antigos usam e o v4 ainda não expressa (some na fase 3). */
export interface LegadoSave {
  armas?: WeaponItem[];
  equip?: Record<string, string>;
  golpes?: Record<string, MemberGolpes>;
  projetos?: WeaponFamily[];
  projetosQtd?: Partial<Record<WeaponFamily, number>>;
}

export interface SaveV4 {
  v: number;
  criadoEm: number;
  /** personagem com que o save começou (líder padrão) */
  inicial: CharId;
  elenco: Partial<Record<CharId, CharSave>>;
  /** Hub: quem o jogador controla e o parceiro da IA */
  lider: CharId;
  parceiro: CharId | null;
  pets: Pet[];
  res: Record<ResId, number>;
  petAtivo: string | null;
  /** expedições feitas (mostrado como "dia") */
  dia: number;
  expedicoes: number;
  vitorias: number;
  /** ids dos mapas já vencidos (libera os próximos) */
  vencidos: string[];
  /** abates por tipo de zumbi (acumulado): mostra o bestiário de cada mapa */
  derrotados: Record<string, number>;
  /** itens de expedição comprados no mercado (kits, presentes...) */
  itens: Partial<Record<import('../data/market').ItemMk, number>>;
  /** abates por tipo+variação ('errante:enluarado'): cartas do bestiário */
  derrotadosForma: Record<string, number>;
  ultimoMapa?: string;
  /** maior área alcançada (1..12) */
  melhorArea: number;
  log: LogEntry[];
  /** missões de pets/sobreviventes encontrados no mapa: cumpridas e falhadas */
  missoes: { ok: number; falhou: number };
  /** conquistas: 'feita' (bateu a meta, prêmio a resgatar) ou 'resgatada' */
  conquistas: Record<string, 'feita' | 'resgatada'>;
  /** lembranças dos mapas guardadas: id → dia em que achou */
  lembrancas: Record<string, number>;
  /** contadores por mapa (vitórias) */
  statsMapa: Record<string, { vit: number }>;
  /** contadores gerais pras conquistas */
  stats: { luasVencidas: number };
  /** pity do recrutamento: vitórias sobre o chefe do mapa que falharam a rolagem do recruta pendente (zera ao recrutar) */
  recrutaPity: Record<string, number>;
  /** desafios opcionais concluídos por mapa (ids de Desafio; prêmio só na 1ª vez) */
  desafios: Record<string, string[]>;
  /** salas secretas achadas por mapa (ids de SalaSecreta; baú só na 1ª vez) */
  secretas: Record<string, string[]>;
  /** energia (game/energia.ts): valor `v` no instante `t` (ms; no Firestore, serverTimestamp) + recargas do dia */
  energia: EnergiaSave;
  /** revisão do save (cada gravação soma 1; o cliente ignora um save mais velho) */
  rev?: number;
  legado?: LegadoSave;
}

// ---------------- visão antiga (compatibilidade: motor/UI ainda leem isto) ----------------

/** @deprecated visão antiga derivada do elenco (game/elencoCompat). Fases 1–3 migram para `s.elenco`. */
export interface Recruit { id: string; tipo: RecruitType; skin: string; nome: string; lv: number; xp: number; nota?: Grade }
export interface Pet { id: string; tipo: PetType; variante: string; nome: string; nota?: Grade }
/** @deprecated arma da Oficina antiga. `nv` = força (1..10). Ausente = 1. */
export interface WeaponItem { id: string; familia: WeaponFamily; tier: Tier; nv?: number }
/** @deprecated golpes especiais globais (somem com os especiais exclusivos do kit). */
export interface MemberGolpes { nv: Partial<Record<GolpeId, number>>; eq: GolpeId[] }
export interface LogEntry { t: number; html: string }

/** @deprecated campos derivados do elenco para o código antigo; não vão para o save (paraSave lê de volta). */
export interface LegadoView {
  /** personagem inicial: nome/visual (null antes da criação) */
  hero: HeroCfg | null;
  heroLv: number;
  heroXp: number;
  /** demais personagens desbloqueados com ofício antigo (id = CharId) */
  recs: Recruit[];
  projetos: WeaponFamily[];
  projetosQtd: Partial<Record<WeaponFamily, number>>;
  golpes: Record<string, MemberGolpes>;
  /** pontos de atributo por membro ('hero' ou CharId) */
  atributos: Record<string, MemberAttrs>;
  armas: WeaponItem[];
  equip: Record<string, string>;
  /** líder/parceiro na visão antiga: 'hero' (personagem inicial) ou CharId */
  lider: string;
  parceiro: string | null;
}

/** Estado em memória: save v4 + visão antiga. Código novo usa `elenco`, `liderChar()` e `parceiroChar()`. */
export type GameState = Omit<SaveV4, 'lider' | 'parceiro' | 'legado'> & LegadoView;

/** Líder/parceiro como CharId (código novo). */
export const liderChar = (s: GameState): CharId => (s.lider === 'hero' ? CHAR_INICIAL : isCharId(s.lider) ? s.lider : CHAR_INICIAL);
export const parceiroChar = (s: GameState): CharId | null =>
  s.parceiro === 'hero' ? CHAR_INICIAL : isCharId(s.parceiro) ? s.parceiro : null;

export function novoSave(now = Date.now()): SaveV4 {
  return {
    v: SAVE_VERSION,
    criadoEm: now,
    inicial: CHAR_INICIAL,
    elenco: { [CHAR_INICIAL]: novoCharSave(CHAR_INICIAL) },
    lider: CHAR_INICIAL,
    parceiro: null,
    pets: [],
    res: { fichas: RES_INICIAL.fichas ?? 0, fragmento_lunar: RES_INICIAL.fragmento_lunar ?? 0 },
    petAtivo: null,
    dia: 0,
    expedicoes: 0,
    vitorias: 0,
    vencidos: [],
    derrotados: {},
    itens: {},
    derrotadosForma: {},
    melhorArea: 0,
    log: [],
    missoes: { ok: 0, falhou: 0 },
    conquistas: {},
    lembrancas: {},
    statsMapa: {},
    stats: { luasVencidas: 0 },
    recrutaPity: {},
    desafios: {},
    secretas: {},
    energia: novaEnergia(now),
  };
}

export function newGame(now = Date.now()): GameState {
  return comLegado(novoSave(now));
}

/** Normaliza um save v4 puro (sem visão antiga). Campos ausentes voltam ao padrão; escolhas inválidas também. */
export function normalizarSave(raw: Record<string, any>): SaveV4 {
  const base = novoSave(raw.criadoEm ?? Date.now());
  const s = { ...base, ...raw } as SaveV4 & Record<string, unknown>;
  for (const [k, v] of Object.entries(base)) if (s[k] === undefined) s[k] = v;
  s.v = SAVE_VERSION;
  s.inicial = CHAR_INICIAL;
  s.res = { fichas: Math.max(0, Math.floor(Number(raw.res?.fichas) || 0)), fragmento_lunar: Math.max(0, Math.floor(Number(raw.res?.fragmento_lunar) || 0)) };
  s.elenco = normalizarElenco(raw.elenco);
  if (!isCharId(s.lider) || !s.elenco[s.lider]) s.lider = CHAR_INICIAL;
  if (s.parceiro !== null && (!isCharId(s.parceiro) || !s.elenco[s.parceiro] || s.parceiro === s.lider)) s.parceiro = null;
  s.pets = (Array.isArray(s.pets) ? s.pets : []).map((p) => (p.nota ? p : { ...p, nota: 'C' }));
  if (s.petAtivo && !s.pets.some((p) => p.id === s.petAtivo)) s.petAtivo = null;
  const rp: Record<string, number> = {};
  if (raw.recrutaPity && typeof raw.recrutaPity === 'object') for (const [k, v] of Object.entries(raw.recrutaPity)) { const n = Math.floor(Number(v)); if (n > 0) rp[k] = Math.min(99, n); }
  s.recrutaPity = rp;
  const listas = (v: unknown): Record<string, string[]> => {
    const o: Record<string, string[]> = {};
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [k, l] of Object.entries(v as Record<string, unknown>)) {
        if (!Array.isArray(l)) continue;
        const ids = [...new Set(l.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 40))].slice(0, 20);
        if (ids.length) o[k.slice(0, 40)] = ids;
      }
    }
    return o;
  };
  s.desafios = listas(raw.desafios);
  s.secretas = listas(raw.secretas);
  s.energia = normalizarEnergia(raw.energia, relogioEnergia());
  const lg = raw.legado;
  if (lg && typeof lg === 'object') {
    s.legado = {
      armas: Array.isArray(lg.armas) ? lg.armas : [],
      equip: lg.equip && typeof lg.equip === 'object' ? lg.equip : {},
      golpes: lg.golpes && typeof lg.golpes === 'object' ? lg.golpes : {},
      projetos: Array.isArray(lg.projetos) ? lg.projetos : [],
      projetosQtd: lg.projetosQtd && typeof lg.projetosQtd === 'object' ? lg.projetosQtd : {},
    };
  } else delete s.legado;
  return s;
}

/**
 * Carrega um save do formato atual (v4) — puro (disco/Firestore) ou estado em memória com a visão antiga (outra aba,
 * testes). Qualquer outro formato (v1 idle, v2, v3 com recrutas sorteados e notas) devolve null: jogo novo, sem migração.
 */
export function migrate(raw: any): GameState | null {
  if (!raw || typeof raw !== 'object' || raw.v !== SAVE_VERSION) return null;
  const puro = temVisaoLegado(raw) ? paraSave(raw as GameState) : (raw as SaveV4);
  return comLegado(normalizarSave(JSON.parse(JSON.stringify(puro))));
}

// ---------------- store ----------------
let state: GameState | null = null;

export const G = (): GameState => {
  if (!state) throw new Error('jogo não carregado');
  return state;
};
export const hasGame = () => !!state?.hero;

/** Esquece o jogo em memória ao sair da conta. Não apaga o save remoto nem o local. */
export function soltarJogo(): void {
  state = null;
}

export async function loadGame(): Promise<GameState | null> {
  const next = migrate(await api.loadSave());
  if (state && next && (next.rev ?? 0) < (state.rev ?? 0)) return state;
  state = next;
  return state;
}

export function startNewGame(): GameState {
  state = newGame();
  return state;
}

/** Save v4 do estado em memória (a visão antiga é lida de volta para o elenco). */
export function snapshot(s: GameState): SaveV4 {
  return paraSave(s);
}

/** Grava o save (localStorage ou Firestore, conforme a sessão). */
export function save(): void {
  if (!state) return;
  state.rev = (state.rev ?? 0) + 1;
  rebase(state, relogioEnergia()); // energia gravada no instante da gravação (no Firestore, t = serverTimestamp)
  const sv = paraSave(state);
  state.elenco = sv.elenco; // o elenco em memória acompanha o que foi gravado
  void api.writeSave(sv);
}

/** Troca o save em memória por outro (ex.: outra aba). Não grava de volta. */
export function replaceState(raw: unknown, opts?: { seMaisNovo?: boolean }): GameState | null {
  const next = migrate(raw);
  if (opts?.seMaisNovo && state && next && (next.rev ?? 0) < (state.rev ?? 0)) return state;
  state = next;
  emit('state:changed');
  return state;
}

/** Aplica uma mudança, salva e avisa as telas. */
export function mutate(fn: (s: GameState) => void): void {
  fn(G());
  save();
  emit('state:changed');
}

export async function resetGame(): Promise<void> {
  await api.clearSave();
  state = null;
}

export function addLog(s: GameState, html: string): void {
  s.log.unshift({ t: Date.now(), html });
  s.log = s.log.slice(0, 60);
}
