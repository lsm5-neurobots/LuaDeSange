// Contrato compartilhado do redesenho de mapas (2026-11-26, pedido "mapas grandes, poucos desafios, repetitivo").
// Mapas curtos e densos: 5–7 arenas por mapa, cada uma com um TIPO de encontro, composição por papel,
// ideia própria do mapa (gimmick), desafios opcionais e salas secretas por personagem.
// Dados: src/data/maps/<mapa>.ts (campos opcionais em MapDef). Motor: src/expedition/encontros/** e gimmicks/**.
import type { ZombieId } from '../zombies';
import type { CharId } from '../elenco/types';

/** Tipos de encontro. 'horda' = mate todos (o antigo). */
export type TipoEncontro =
  | 'horda'        // mate todas as ondas
  | 'defender'     // proteger alvo (barricada/sobrevivente) com vida; perde a arena se o alvo cair
  | 'sobreviver'   // aguentar `dur` s de horda contínua até o resgate
  | 'ninhos'       // N focos geram zumbis até serem quebrados
  | 'perseguicao'  // zumbi ladrão foge com item; alcançar/derrubar antes que saia da tela
  | 'perigo'       // horda numa arena com perigo ambiental (ver Perigo)
  | 'elite'        // mini-chefe/elite com golpe legível + escolta
  | 'chefe';       // luta do chefe (missão do recruta)

/** Perigos/objetos ambientais genéricos (motor) — cada mapa combina os seus. */
export type Perigo =
  | 'fogo'           // fogo se espalha por faixas, avisado
  | 'mare'           // água sobe e encolhe a área jogável (faixa y)
  | 'carroBomba'     // carro em chamas: golpeado explode (dano em área, também em zumbis)
  | 'poste'          // poste que cai numa faixa avisada
  | 'barril'         // barril/quebrável com item
  | 'armaCenario'    // objeto pegável usado como arma (ex.: boneco gigante de Olinda)
  | 'rolante'        // objetos/zumbis rolando ladeira abaixo numa faixa
  | 'veiculo'        // veículo atravessa a arena numa faixa avisada (trio elétrico, bonde)
  | 'plataformaMovel'// luta em cima de veículo em movimento (bonde, canoa): borda = queda/dano
  | 'lama'           // zona que deixa lento (lutadores e zumbis)
  | 'enchente'       // água periódica que empurra/derruba
  | 'predador';      // fauna neutra que ataca quem estiver perto (onça) — zumbis e squad

export interface Onda {
  zumbis: ZombieId[];
  /** lado de entrada; padrão 'ambos' */
  lado?: 'esq' | 'dir' | 'ambos' | 'cima';
  /** atraso (s) depois da onda anterior ser limpa (ou do início, na 1ª) */
  atraso?: number;
  /** modificador de elite aplicado a 1 zumbi da onda */
  elite?: EliteMod;
}

export type EliteMod = 'blindado' | 'veloz' | 'explosivo' | 'regenera' | 'gigante' | 'furioso';

export interface Arena {
  id: string;
  /** área do cenário (id de área em art-src/map/<mapa>.js) onde a arena acontece */
  area: string;
  /** posição relativa (0..1) dentro da área; padrão 0.5 */
  pos?: number;
  tipo: TipoEncontro;
  /** título curto mostrado ao entrar ("Segure a barricada!") */
  titulo: string;
  ondas: Onda[];
  perigos?: Perigo[];
  /** parâmetros por tipo */
  defender?: { alvo: 'barricada' | 'sobrevivente' | 'gerador'; vida: number };
  sobreviver?: { dur: number; maxVivos: number; pool: ZombieId[] };
  ninhos?: { n: number; vida: number; intervalo: number; pool: ZombieId[] };
  perseguicao?: { ladrao: ZombieId; vida: number; tempo: number; premio: 'fichas' | 'fragmento' | 'projeto' };
  elite?: { id: ZombieId; mod?: EliteMod };
  /** gimmick(s) do mapa ativo(s) nesta arena (ids registrados em src/expedition/gimmicks). Vários = todos rodam juntos,
   *  na ordem da lista (start/tick/draw nessa ordem; end na ordem inversa). Use `gimmicksDaArena` para ler. */
  gimmick?: string | string[];
  /** ajuste fino opcional dos perigos (motor tem padrões): n = quantos objetos (carros, barris, lama...),
   *  intervalo = s entre disparos (fogo, poste, rolante, veículo, enchente), dano = fração da vida máx. do lutador */
  perigoCfg?: Partial<Record<Perigo, { n?: number; intervalo?: number; dano?: number }>>;
}

/** Ids dos gimmicks da arena (sempre lista; vazia sem gimmick). */
export const gimmicksDaArena = (a: Pick<Arena, 'gimmick'>): string[] => (a.gimmick == null ? [] : Array.isArray(a.gimmick) ? a.gimmick : [a.gimmick]);

export interface Desafio {
  id: string;
  nome: string;
  /** métrica medida pelo motor no fim da expedição */
  tipo: 'comboMin' | 'semCair' | 'tempoMax' | 'recrutaVivo' | 'semDano' | 'arenaPerfeita' | 'usarGimmick' | 'eliteSemDano' | 'secretas';
  alvo: number;
  premio: { fichas?: number; fragmento?: number };
}

export interface SalaSecreta {
  id: string;
  /** área onde fica a entrada */
  area: string;
  pos: number;
  /** quem abre: personagem específico OU qualquer um com o golpe/gancho */
  abre: { char?: CharId; gancho?: string; dica: string };
  /** aparência da entrada (padrão 'parede' = parede rachada) */
  visual?: 'parede' | 'porta' | 'grade';
  /** conteúdo: arena curta opcional + baú */
  arena?: Omit<Arena, 'area' | 'id'>;
  bau: { fichas: number; fragmento?: number; projeto?: boolean };
}

/** Campos novos de MapDef (todos opcionais; quando `rota` existe, substitui `ondas`). */
export interface MapaRedesenho {
  /** sequência de arenas da expedição (5–7 + chefe); ordem = ordem de jogo */
  rota: Arena[];
  /** áreas do cenário usadas, na ordem (as demais são puladas); comprimento curto entre arenas */
  areasRota: string[];
  /** ideia própria do mapa (texto para UI/design) */
  ideia: string;
  desafios: Desafio[];
  secretas: SalaSecreta[];
}

// ---------------- papéis dos zumbis (composição) ----------------
/** Papel tático de um zumbi, para os dados comporem as ondas (ex.: 1 escudo + 2 cuspidores + corredores). */
export type Papel = 'escudo' | 'cuspidor' | 'explosivo' | 'agarrador' | 'corredor' | 'tanque' | 'suporte' | 'chefe';

/** Papéis derivados do comportamento de cada zumbi (data/zombies.ts + expedition/ai). Comum sem papel = 'massa'. */
export const PAPEL_ZUMBI: Partial<Record<ZombieId, Papel[]>> = {
  errante: [], rastejante: ['agarrador'], corredor: ['corredor'], cuspidor: ['cuspidor'],
  gritador: ['suporte'], barrigudo: ['explosivo', 'tanque'], saltador: ['corredor'], estalador: ['agarrador'], blindado: ['escudo', 'tanque'],
  percussionista: ['suporte'], barqueiro: ['cuspidor', 'agarrador'], malandro: ['corredor'], frevista: ['escudo', 'corredor'],
  baiana: ['cuspidor', 'tanque'], turista: ['suporte', 'cuspidor'], peixeiro: ['cuspidor', 'tanque'], acaizeiro: ['tanque', 'agarrador'],
  seresteiro: ['suporte'], garcom: ['cuspidor', 'escudo'], grafiteiro: ['suporte'], seringueiro: ['cuspidor'], garimpeiro: ['tanque', 'agarrador'],
  bugio: ['corredor', 'suporte'], piranha: ['corredor'], peao: ['agarrador', 'suporte'], tuiuiu: ['corredor'], queixada: ['corredor'], ariranha: ['corredor'],
  brutamonte: ['chefe'], acougueiro: ['chefe'], chorona: ['chefe'], meianoite: ['chefe'], vendedorfitas: ['chefe'], ascensorista: ['chefe'],
  erveira: ['chefe'], estivador: ['chefe'], passista: ['chefe'], maquinista: ['chefe'], onca: ['chefe'], cobragrande: ['chefe'], tamandua: ['chefe'], reijacare: ['chefe'],
};
export const papeisDe = (id: ZombieId): Papel[] => PAPEL_ZUMBI[id] ?? [];
/** Zumbis (da lista dada) que têm o papel. */
export const comPapel = (ids: ZombieId[], p: Papel): ZombieId[] => ids.filter((k) => papeisDe(k).includes(p));
