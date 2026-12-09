// CONTRATO DO ELENCO (fase 0 do DESIGN-ELENCO.md). Tipos puros: nada aqui roda no motor ainda.
// Fonte única de personagens, kits (golpes como dados), armas assinatura, variantes A/B, maestria, desafios e duplas.
// Unidades: alcance/velocidade em unidades lógicas do mundo (384×216, as mesmas de `hitsx.reach`); tempo em ms (exceto
// onde diz "s"); dano `m` = multiplicador do dano base do lutador (golpe básico ≈ 1).
import type { Tier } from '../weapons';

/** Os 17 jogáveis. Nenhum é "principal": `heroi` é só o personagem INICIAL (o único com nome/visual customizável). */
export type CharId = 'heroi' | 'kaua' | 'graca' | 'damiao' | 'dandara' | 'socorro' | 'cida' | 'biu' | 'tonho' | 'chico'
  | 'tico' | 'kenji' | 'rafa' | 'mare' | 'yumi' | 'jaci' | 'ze';
export const CHAR_IDS: readonly CharId[] = ['heroi', 'kaua', 'graca', 'damiao', 'dandara', 'socorro', 'cida', 'biu', 'tonho', 'chico',
  'tico', 'kenji', 'rafa', 'mare', 'yumi', 'jaci', 'ze'];
/** Personagem com que todo save começa (líder padrão). Mesmo status de qualquer outro. */
export const CHAR_INICIAL: CharId = 'heroi';

/** Taxonomia MCI do kit. `extra` = golpe de emenda fora da taxonomia (rabo de arraia, contra-ataque, detonar...). */
export type Slot =
  | 'basic' | 'charge' | 'sprint' | 'unique' | 'air' | 'dive' | 'launch' | 'doubleJump'
  | 'grabTake' | 'grabPummel' | 'throw' | 'dodge' | 'spU' | 'spI' | 'spO' | 'assist' | 'extra';

/** Efeitos que um acerto aplica. Os de status (sedate, burn, slow, float, trap, bury, bag, miss) vão para `status.ts`. */
export type Effect =
  | 'push' | 'knock' | 'launch' | 'launchHi' | 'juggle' | 'spike' | 'bounce'
  | 'farFin' | 'farCharge' | 'farSprint' | 'wallSplat' | 'behind'
  | 'stun' | 'pull' | 'float' | 'sedate' | 'burn' | 'slow' | 'trap' | 'bury' | 'bag' | 'miss'
  | 'crit' | 'heal' | 'focus' | 'revive' | 'grabInto';
export const EFFECTS: readonly Effect[] = [
  'push', 'knock', 'launch', 'launchHi', 'juggle', 'spike', 'bounce', 'farFin', 'farCharge', 'farSprint', 'wallSplat', 'behind',
  'stun', 'pull', 'float', 'sedate', 'burn', 'slow', 'trap', 'bury', 'bag', 'miss', 'crit', 'heal', 'focus', 'revive', 'grabInto',
];

export type Elemento = 'faisca' | 'brasa' | 'lunar' | 'peso';
export type Peso = 'leve' | 'media' | 'pesada';

/** Evento de acerto num quadro da animação. `f` é o índice do quadro (0..q-1 da anim do golpe). */
export interface HitEv {
  f: number;
  m: number;
  fx: Effect[];
  reach?: number;
  /** acerta em volta (raio) em vez de à frente */
  around?: number;
  /** tolerância de profundidade (eixo y); padrão do motor quando ausente */
  yTol?: number;
  /** acerta à frente e atrás */
  both?: boolean;
  /** só pega alvo no ar */
  air?: boolean;
  /** tontura em s */
  stun?: number;
  /** duração em s do status aplicado (sedate, burn, slow, float, trap, bury, bag, miss) */
  dur?: number;
  heavy?: boolean;
  /** atravessa N alvos (Infinity = todos) */
  pierce?: number;
  /** pega zumbi caído */
  otg?: boolean;
  /** aplica o elemento do modelo de arma equipado */
  elem?: boolean;
  /** dano contínuo: repete a cada `tick` s enquanto o golpe dura (giro, maçarico, serra) */
  tick?: number;
}

export type ProjKind = 'reto' | 'arco' | 'chao' | 'persegue' | 'bumerangue' | 'armadilha' | 'orbita' | 'chuva';
export interface ProjDef {
  kind: ProjKind;
  vx: number;
  vz?: number;
  g?: number;
  /** vida em s */
  life: number;
  pierce?: number;
  /** raio de colisão */
  r: number;
  m: number;
  fx: Effect[];
  explode?: { r: number; m: number; fx: Effect[] };
  /** quantos saem juntos (leque/chuva) */
  n?: number;
  /** id do sprite/overlay do projétil (a arte desenha em runtime, não assado) */
  sprite: string;
}

export type AiSinal = 'perto' | 'linha' | 'cercado' | 'noAr' | 'tonto' | 'longe' | 'aliadoFerido' | 'chefe' | 'juggleLider' | 'caido';
export interface AiHint {
  use: AiSinal[];
  /** peso na pontuação (0 = a IA nunca escolhe sozinha) */
  w: number;
  /** distância ao alvo em que vale usar [min, max] */
  range: [number, number];
}

/** Contexto de entrada em que o comando vale (o validador checa colisão dentro de cada contexto). */
export type Ctx = 'chao' | 'ar' | 'agarrado' | 'global';

export interface MoveDef {
  /** id único dentro do personagem (a prévia usa `char.id`) */
  id: string;
  slot: Slot;
  nome: string;
  desc: string;
  tags: string[];
  /** nome da animação no rig (art-src). A arte manda nos tempos (`dur`) e no deslocamento (`move`/`z`). */
  anim: string;
  /** tokens do comando para a UI ('J', '+', 'L', '~' = segurar, '→→', '↓') */
  cmd: string[];
  /** alvo de design em ms: [antecipação, ativo, recuperação] (a arte deve bater com isto) */
  ms?: [number, number, number];
  hits?: HitEv[];
  spawn?: { f: number; proj: ProjDef }[];
  /** função de código em `expedition/kits/<char>.ts` (muro, rede, balão, carrinho...) */
  hook?: string;
  self?: {
    armor?: [number, number];
    /** invencível (ms desde o início) */
    ifr?: [number, number];
    /** invencível só a projéteis */
    ifrProj?: [number, number];
    heal?: number;
    focus?: number;
    moveTo?: 'behindTarget';
    /** deslocamento no eixo y (passo lateral) */
    dy?: number;
    /** deslocamento no eixo x (teleporte/salto) */
    dx?: number;
    /** redução de dano recebido durante o golpe (bloqueio) */
    block?: number;
  };
  /** janela de emenda do Basic/aéreo (ms desde o início): próximo golpe da cadeia */
  chain?: { next?: string; win: [number, number] };
  /** a partir de `from` ms pode cancelar nestes slots */
  cancel?: { into: Slot[]; from: number };
  /** carga/segurar: `min`/`lvl2` em s; `loopAnim` = anim em laço enquanto segura; `maxT` = teto em s */
  hold?: { min: number; lvl2?: number; loopAnim?: string; maxT?: number };
  /** recarga em s */
  cd?: number;
  focus?: number;
  charges?: number;
  ai: AiHint;
  /** patch por opção de nó de variante (`n0a`, `n0b`...; índice do nó em `CharDef.nos`) */
  variants?: Record<string, Partial<MoveDef>>;
}

export interface KitDef {
  basic: MoveDef[];
  charge: MoveDef;
  sprint: MoveDef;
  unique: MoveDef;
  air: MoveDef[];
  dive: MoveDef;
  launch: MoveDef;
  grab: {
    take: MoveDef;
    /** agarrão no ar (só Kauã hoje) */
    takeAir?: MoveDef;
    pummel: MoveDef;
    throws: Partial<Record<'f' | 'b' | 'u' | 'd', MoveDef>>;
  };
  dodge: MoveDef;
  doubleJump?: MoveDef;
  specials: [MoveDef, MoveDef, MoveDef];
  assist: MoveDef;
  extras?: MoveDef[];
  passive: { nome: string; desc: string };
}

/** Arma assinatura: um modelo muda uma propriedade do kit; raridade e forja são numéricos. */
export interface ModeloDef {
  id: string;
  nome: string;
  desc: string;
  elem?: Elemento;
  /** patch nos golpes (id do golpe → campos) */
  patch?: Record<string, Partial<MoveDef>>;
  /** troca slots inteiros do kit (Herói: kits de pistola/laser) */
  kit?: Partial<KitDef>;
  /** 0 = padrão (grátis), 1–2 = planta + fichas, 3 = lunar (planta lunar + fichas + fragmentos). Preço em balance.ts. */
  nivel: 0 | 1 | 2 | 3;
  /** onde cai a planta (mapa do recrutamento do personagem); lunar = drop de chefe a partir desse mapa */
  planta: { mapa: string; lunar?: boolean } | null;
}
export interface WeaponSigDef {
  peso: Peso;
  /** nome da ferramenta em cada raridade */
  nomes: Record<Tier, string>;
  modelos: [ModeloDef, ModeloDef, ModeloDef, ModeloDef];
}

/** Nó de variante: escolha A ou B que muda um golpe. Liberado no nível `nv`. */
export interface NoDef {
  nv: number;
  /** id do golpe alvo (o patch fica em `MoveDef.variants['n<i>a'|'n<i>b']`) */
  alvo: string;
  a: string;
  b: string;
}

export interface DesafioDef {
  id: string;
  nome: string;
  /** contador lido do motor/estatísticas (ex.: 'juggle5', 'contraAtaques') */
  stat: string;
  meta: number;
  /** 0 fácil, 1 médio, 2 difícil (prêmio CONQ_PREMIO[tier] + XP de maestria) */
  tier: 0 | 1 | 2;
}

export type SkinUnlock =
  | { tipo: 'inicial' }
  | { tipo: 'fichas'; preco: number }
  | { tipo: 'maestria'; rank: 1 | 2 | 3 | 4 }
  | { tipo: 'desafio'; id: string };
export interface SkinDef {
  id: string;
  nome: string;
  /** descrição da paleta para a arte (a arte já tem `skins` por rig) */
  paleta: string;
  unlock: SkinUnlock;
}

/** Recrutamento: SÓ derrotando o chefe do mapa. O personagem aparece no mapa com a missão "mate o chefe". */
export type UnlockDef =
  | { inicial: true }
  | {
      inicial?: false;
      mapa: string;
      /** ordem dentro do mapa: o recruta de ordem 1 fica pendente até entrar (chance pelo desempenho no chefe + pity); depois vem o 2 */
      ordem: 1 | 2 | 3;
      /** onde ele aparece pedindo ajuda */
      onde: 'meio' | 'chefe';
      fala: string;
      dica: string;
    };

export interface AnimDef {
  /** quadros (poses-chave) */
  q: number;
  /** R = já existe no rig · R* = existe, poses retocadas · N = nova (a trilha de arte produz) */
  o: 'R' | 'R*' | 'N';
}

export interface Stars { vida: number; forca: number; vel: number; alc: number; focus: number }

export interface CharDef {
  id: CharId;
  nome: string;
  oficio: string;
  genero: 'm' | 'f';
  /** arquivo do rig em art-src (heroi, capo, enfe, vigia, fogueteira, pedreira, cata, serralheiro, lenhador, agri) */
  rig: string;
  arquetipo: string;
  /** 1 linha para a carta do Elenco */
  resumo: string;
  stars: Stars;
  kit: KitDef;
  arma: WeaponSigDef;
  nos: [NoDef, NoDef, NoDef, NoDef, NoDef, NoDef];
  /** bônus de economia que vale com o personagem como líder ou parceiro (chaves de BONUS_RECRUTA) */
  passivaEquipe?: Partial<Record<'catadora' | 'lenhador' | 'serralheiro' | 'pedreira' | 'agricultor', number>>;
  unlock: UnlockDef;
  desafios: DesafioDef[];
  skins: SkinDef[];
  /** catálogo de animações de ataque do personagem (fora a base compartilhada) */
  anims: Record<string, AnimDef>;
  /** teto de quadros exclusivos por kit resolvido (≤ 150) */
  budget: number;
}

export interface MaestriaDef {
  rank: 0 | 1 | 2 | 3 | 4;
  nome: 'Bronze' | 'Prata' | 'Ouro' | 'Rubi' | 'Lunar';
  /** vida e dano (substitui a nota E..S) */
  mul: number;
  /** XP de maestria acumulado para chegar neste rank */
  xp: number;
  premio: string;
}

export interface DuplaDef {
  id: string;
  par: [CharId, CharId];
  nome: string;
  desc: string;
  /** gancho do motor (fase 3) */
  hook: string;
}
