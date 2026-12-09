// Contrato entre o Hub e o motor da expedição.
import type { Bag } from '../data/resources';
import type { WeaponFamily } from '../data/weapons';
import type { GolpeId } from '../data/golpes';
import type { ZombieId } from '../data/zombies';
import type { HeroCfg, MemberAttrs, WeaponItem } from '../game/state';
import type { RecruitType, PetType } from '../data/recruits';
import type { Grade } from '../data/grades';
import type { EncounterPlan, EncounterOutcome } from '../game/encounters';

export interface TeamMember {
  /** 'hero' ou id do recruta */
  id: string;
  kind: 'hero' | 'rec';
  nome: string;
  lv: number;
  arma: WeaponItem;
  hero?: HeroCfg;
  recTipo?: RecruitType;
  skin?: string;
  /** nota do recruta (E..S): multiplica vida e dano */
  nota?: Grade;
  /** golpes especiais equipados no Hub (o líder usa nas teclas; o parceiro IA usa sozinho) */
  golpes?: { id: GolpeId; nv: number }[];
  /** pontos de atributo (força, vida, agilidade): multiplicam dano, vida, esquiva e velocidade (data/balance.ts) */
  attrs?: MemberAttrs;
  // ---- elenco (DESIGN-ELENCO.md): com `charId` + `kit` o lutador luta pelo kit de dados (expedition/kit.ts) ----
  /** personagem do elenco */
  charId?: import('../data/elenco/types').CharId;
  /** kit resolvido (modelo de arma + variantes escolhidas) */
  kit?: import('../data/elenco/types').KitDef;
  /** modelo de arma equipado e o elemento dele */
  modelo?: string;
  elem?: import('../data/elenco/types').Elemento;
  /** rank de maestria 0..4 (multiplica vida e dano, substitui a nota) */
  maestria?: number;
  /** estrelas da ficha do personagem */
  stars?: import('../data/elenco/types').Stars;
  /** nível de cada especial (id do golpe → 1..5) */
  esp?: Record<string, number>;
  /** variantes escolhidas (índice do nó → 'a' | 'b' | null) */
  esc?: Partial<Record<number, 'a' | 'b' | null>>;
}

export interface ExpeditionConfig {
  mapId: string;
  team: TeamMember[];
  pet?: { tipo: PetType; variante: string; nome: string; nota?: Grade } | null;
  /** sobreviventes/pets que aparecem no mapa pedindo missão (game/encounters) */
  encontros?: EncounterPlan[];
  /** ondas desta expedição já com o sorteio de raridade (game/presenca); ausente = ondas do mapa */
  ondas?: Record<string, ZombieId[][]>;
  /** tipos do mapa que não vieram nesta expedição */
  ausentes?: ZombieId[];
  /** noite de Lua de Sangue: zumbis enluarados, céu vermelho, mais loot */
  lua: boolean;
  dia: number;
  /** multiplicadores da expedição (pet, lembranças, recrutas de suporte...) · dica = passos do puzzle de baú que o pet/lembrança resolve sozinho */
  bonus: { vida: number; dano: number; esquiva: number; loot: number; cura: number; dica: number };
  /** plano escolhido antes de partir (recrutar, kits...) */
  plano?: import('./plan').ExpeditionPlan;
  /** debug/teste: índice da arena inicial */
  inicio?: number;
  /** false desliga as escaramuças do caminho (harness/testes que querem só as arenas) */
  escaramucas?: boolean;
  /** 1ª expedição do save (onboarding): zumbis mais fracos (PRIMEIRA_FACIL) e, se cair, volta com todo o loot */
  primeira?: boolean;
  /** o jogador controla o líder (slot 0) no teclado; parceiro e pet ficam com a IA. buildExpedition sempre liga.
   *  Ausente ou false: o squad todo luta sozinho (só testes/ferramentas). */
  manual?: boolean;
  /** recruta pendente do mapa (game/elenco.recrutaDoChefe): aparece no cenário com a missão "mate o chefe" e luta junto.
   *  `falhas` = save.recrutaPity[mapa]. O motor mede o desempenho na luta do chefe e rola a chance (expedition/recruta.ts). */
  recruta?: { charId: import('../data/elenco/types').CharId; membro: TeamMember; falhas: number; onde: 'meio' | 'chefe' } | null;
}

/** Recrutamento ao vivo (HUD: src/ui/expedition/recrutaHud.ts RecrutaAoVivo). */
export interface RecrutaAoVivo {
  charId: import('../data/elenco/types').CharId;
  mapa: string;
  /** o recruta está na luta do chefe */
  ativo: boolean;
  vida?: number;
  desempenho: import('../data/balance').RecrutaDesempenho;
}
/** Rolagem do recrutamento no fim (só quando o chefe morreu com o recruta em campo). */
export interface RecrutaFim {
  charId: import('../data/elenco/types').CharId;
  mapa: string;
  chance: number;
  rolagem: number;
  ok: boolean;
  garantido: boolean;
  falhas: number;
  fatores: { id: import('../data/balance').RecrutaFatorId; valor: number; pts: number }[];
}

/** Métricas medidas pelo motor no fim da expedição (desafios/salas secretas; game/desafios.ts avalia). */
export interface MetricasExpedicao {
  comboMax: number;
  quedas: number;
  /** duração da expedição em segundos */
  tempo: number;
  recrutaVivo: boolean;
  danoRecebido: number;
  arenasPerfeitas: number;
  gimmickUsos: number;
  /** nº de elites derrotados sem levar dano durante a luta (boolean também aceito: true = 1) */
  eliteSemDano: number | boolean;
  /** ids das salas secretas abertas/achadas */
  secretas: string[];
  /** extras do motor de encontros (expedition/encontros/metricas.ts): abates por perigo do cenário, elites
   *  derrotados e contadores de golpes do kit (w.mvLog) */
  perigoAbates?: number;
  elites?: number;
  golpes?: Record<string, number>;
}

export interface ExpeditionResult {
  mapId: string;
  /** contadores dos desafios do elenco que o kit gravou no lutador (charId → stat → valor nesta expedição) */
  statsChar?: Record<string, Record<string, number>>;
  /** desafios/secretas (opcional até o motor entregar) */
  metricas?: MetricasExpedicao;
  sucesso: boolean;
  /** maior área alcançada (1..N) */
  areaAlcancada: number;
  totalAreas: number;
  arenasLimpas: number;
  totalArenas: number;
  abates: number;
  abatesPorTipo: Partial<Record<ZombieId, number>>;
  /** abates por 'tipo:variação' */
  abatesPorForma?: Record<string, number>;
  /** itens do plano que sobraram (voltam pro inventário) */
  itensSobra?: Partial<Record<import('../data/market').ItemMk, number>>;
  /** kits de cura usados */
  kitsUsados?: number;
  loot: Bag;
  projetos: WeaponFamily[];
  /** armas achadas na expedição (sempre raridade comum) */
  armas?: WeaponFamily[];
  miniBoss: boolean;
  chefe: boolean;
  lua: boolean;
  /** era a 1ª expedição do save (onboarding) */
  primeira?: boolean;
  /** o squad recuou a tempo (manual ou pelo plano): falha, mas guarda o loot; cair = perde tudo */
  recuou?: boolean;
  duracao: number;
  teamIds: string[];
  /** encontros do mapa: missão cumprida ou não */
  encontros?: EncounterOutcome[];
  /** recrutamento pelo chefe (rolagem feita no motor; rewards aplica: entra no elenco ou soma pity) */
  recruta?: RecrutaFim;
}
