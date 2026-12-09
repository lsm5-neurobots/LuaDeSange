// Golpes especiais: liberados e upados no Hub, equipados por membro (o líder usa nas teclas, a IA do parceiro sozinha).
// Todos são criações nossas, com tema brasileiro / Lua de Sangue.
import type { Bag } from './resources';
import { GOLPE_PRECO } from './balance';

export type GolpeId =
  | 'meia_lua' | 'grito_frevo' | 'benzedura' | 'mao_trovao'
  | 'tiro_laser' | 'corte_lunar' | 'baque_virado' | 'esfera_espiral';

/** Como o auto-combate decide usar: linha (fila na frente), perto (alvo colado), area (grupo em volta), cura (aliado ferido). */
export type GolpeAlvo = 'linha' | 'perto' | 'area' | 'cura';

export interface GolpeDef {
  nome: string;
  /** frase curta que aparece no balão */
  grito: string;
  desc: string;
  cor: string;
  alvo: GolpeAlvo;
  /** recarga em segundos (cai 6% por nível) */
  cd: number;
  /** multiplicador de dano no nível 1 (+25% por nível) */
  dano: number;
  /** nível do personagem pra liberar (cada nível do golpe pede +1) */
  nvMin: number;
}

export const GOLPE_MAX = 5;

export const GOLPES: Record<GolpeId, GolpeDef> = {
  meia_lua: {
    nome: 'Meia-Lua', grito: 'MEIA-LUA!', cor: '#ffd23f', alvo: 'area', cd: 7, dano: 1.6, nvMin: 1,
    desc: 'Chute giratório de capoeira: acerta todo mundo em volta e empurra pros dois lados.',
  },
  grito_frevo: {
    nome: 'Grito de Frevo', grito: 'É FREVO!', cor: '#ff5fa8', alvo: 'area', cd: 13, dano: 0.5, nvMin: 2,
    desc: 'Um grito com confete e sombrinha que atordoa os zumbis próximos.',
  },
  benzedura: {
    nome: 'Benzedura', grito: 'BENZE!', cor: '#7dff9a', alvo: 'cura', cd: 18, dano: 0, nvMin: 2,
    desc: 'Reza de benzedeira com ramo de arruda: cura o squad inteiro.',
  },
  mao_trovao: {
    nome: 'Mão de Trovão', grito: 'MÃO DE TROVÃO!', cor: '#7af0ff', alvo: 'perto', cd: 10, dano: 2.6, nvMin: 3,
    desc: 'Investida elétrica de perto: avança no alvo, explode em raios e atordoa.',
  },
  tiro_laser: {
    nome: 'Tiro Laser', grito: 'TIRO LASER!', cor: '#ff4a5a', alvo: 'linha', cd: 9, dano: 2.2, nvMin: 3,
    desc: 'Feixe largo que atravessa a fila. Com arma laser equipada, +50% de dano.',
  },
  corte_lunar: {
    nome: 'Corte Lunar', grito: 'CORTE LUNAR!', cor: '#ff3b55', alvo: 'linha', cd: 11, dano: 2.4, nvMin: 4,
    desc: 'Onda de energia em arco, vermelha como a lua, que corre pela linha e corta tudo no caminho.',
  },
  baque_virado: {
    nome: 'Baque Virado', grito: 'BAQUE VIRADO!', cor: '#ffa040', alvo: 'area', cd: 14, dano: 1.5, nvMin: 4,
    desc: 'Pisão no ritmo do maracatu: uma onda de choque pelo chão derruba os zumbis.',
  },
  esfera_espiral: {
    nome: 'Esfera Espiral', grito: 'ESFERA ESPIRAL!', cor: '#b98cff', alvo: 'perto', cd: 15, dano: 3.2, nvMin: 5,
    desc: 'Junta uma esfera de energia girando na mão e estoura no alvo, derrubando quem estiver perto.',
  },
};

export const GOLPE_IDS = Object.keys(GOLPES) as GolpeId[];

/** Custo pra chegar no nível n (1 = liberar). */
/** Preço em data/balance.ts (GOLPE_PRECO): fichas × n; fragmentos = `frag` do golpe + (n − 3) a partir do nv 4. */
export function golpeCusto(id: GolpeId, n: number): Bag {
  const p = GOLPE_PRECO[id], frag = (p.frag ?? 0) + Math.max(0, n - 3);
  const out: Bag = { fichas: Math.round(p.fichas * n) };
  if (frag > 0) out.fragmento_lunar = frag;
  return out;
}

/** Nível do personagem exigido pro nível n do golpe. */
export const golpeNvReq = (id: GolpeId, n: number) => GOLPES[id].nvMin + (n - 1);
export const golpeCd = (id: GolpeId, n: number) => GOLPES[id].cd * (1 - 0.06 * (n - 1));
export const golpeDano = (id: GolpeId, n: number) => GOLPES[id].dano * (1 + 0.25 * (n - 1));
/** Slots de golpe por nível do personagem: 1 · 2 (nv 3) · 3 (nv 6). */
export const golpeSlots = (lv: number) => (lv >= 6 ? 3 : lv >= 3 ? 2 : 1);

// =================== exibição no Hub (só textos/metadados; o motor não lê nada daqui) ===================
/** Focus gasto por especial no modo manual (espelha FOCUS_COST de expedition/ci.ts). */
export const GOLPE_FOCUS = 30;

/** Token de comando: tecla, separador ('+' juntas, '>' depois) ou tecla segurada ('J~'). */
export type CmdTok = string;

export interface GolpeUi {
  /** etiquetas curtas do efeito (chips) */
  tags: string[];
  /** como usar, em uma frase */
  dica: string;
  /** texto extra por nível (cura, tempo de tontura...) */
  extra?: (n: number) => string;
}

export const GOLPE_UI: Record<GolpeId, GolpeUi> = {
  meia_lua: { tags: ['Em volta', 'Empurra'], dica: 'Use cercado: acerta quem está dos dois lados.' },
  grito_frevo: { tags: ['Área grande', 'Atordoa'], dica: 'Atordoa a roda toda: emende com agarrão e arremesso.', extra: (n) => `tontura ${(1.4 + 0.25 * n).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} s` },
  benzedura: { tags: ['Cura o squad'], dica: 'Guarde pra quando a vida do squad estiver baixa.', extra: (n) => `cura ${Math.round((0.2 + 0.06 * n) * 100)}% da vida` },
  mao_trovao: { tags: ['Avança', 'Atordoa'], dica: 'Fecha a distância sozinho: bom pra pegar quem cospe de longe.', extra: (n) => `tontura ${(1.1 + 0.2 * n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s` },
  tiro_laser: { tags: ['Fila', 'Atravessa'], dica: 'Alinhe os zumbis na mesma faixa e dispare.' },
  corte_lunar: { tags: ['Fila', 'Lança pro alto'], dica: 'A onda corre pela faixa e joga todos pro alto: pule e emende no ar.' },
  baque_virado: { tags: ['Em volta', 'Derruba'], dica: 'Onda no chão que derruba todo mundo perto.' },
  esfera_espiral: { tags: ['Perto', 'Dano alto', 'Derruba'], dica: 'Demora pra carregar: solte com o alvo na frente.' },
};

/** Golpes básicos (moveset do modo manual). Comandos espelham o topo de expedition/manual.ts. */
export type MoveId = 'combo' | 'carga' | 'lancador' | 'aereo' | 'mergulho' | 'investida' | 'agarrao' | 'esquiva';
export interface MoveUi {
  nome: string;
  desc: string;
  /** teclado */
  kb: CmdTok[];
  /** gamepad */
  pad: CmdTok[];
  tags: string[];
  cor: string;
}
export const MOVES: Record<MoveId, MoveUi> = {
  combo: { nome: 'Combo', cor: '#ffd23f', kb: ['J', '>', 'J', '>', 'J', '>', 'J'], pad: ['X', '>', 'X', '>', 'X', '>', 'X'], tags: ['4 golpes', '4º manda longe'],
    desc: 'Aperte J no ritmo: três golpes rápidos e o quarto arremessa o zumbi pra longe.' },
  carga: { nome: 'Golpe carregado', cor: '#ff9a3d', kb: ['J~'], pad: ['X~'], tags: ['Segure e solte', 'Manda longe'],
    desc: 'Segure J até brilhar e solte: um golpe pesado que manda o zumbi voando e derruba quem estiver atrás.' },
  lancador: { nome: 'Lançador', cor: '#3ed4ff', kb: ['J', '+', 'K'], pad: ['X', '+', 'A'], tags: ['Lança pro alto', 'Abre o juggle'],
    desc: 'J e K juntos jogam o zumbi pro alto. Pule e bata no ar: ele fica quicando enquanto você acerta.' },
  aereo: { nome: 'Ataque aéreo', cor: '#7ad8ff', kb: ['K', '>', 'J'], pad: ['A', '>', 'X'], tags: ['No ar', 'Juggle'],
    desc: 'Pule e aperte J no ar. Se o zumbi estiver no ar, vira combo aéreo.' },
  mergulho: { nome: 'Mergulho', cor: '#b98cff', kb: ['K', '>', '↓', '+', 'J'], pad: ['A', '>', '↓', '+', 'X'], tags: ['De cima', 'Quica o alvo'],
    desc: 'No ar, segure ↓ e aperte J: cai de cima cravando o golpe e o zumbi quica no chão.' },
  investida: { nome: 'Investida', cor: '#ff5f7a', kb: ['→', '→', '+', 'J'], pad: ['→', '→', '+', 'X'], tags: ['Correndo', 'Atravessa', 'Derruba'],
    desc: 'Toque duas vezes ← ou → pra correr e aperte J: atravessa a fila e derruba.' },
  agarrao: { nome: 'Agarrão e arremesso', cor: '#7dff9a', kb: ['→', '>', 'J'], pad: ['→', '>', 'X'], tags: ['Zumbi tonto', 'Arremessa'],
    desc: 'Ande contra um zumbi tonto pra agarrar (joelhadas). Depois J ou K arremessa ele contra os outros.' },
  esquiva: { nome: 'Esquiva', cor: '#c8d8f0', kb: ['L'], pad: ['B'], tags: ['Invencível', 'Recua'],
    desc: 'Aperte L um instante antes do golpe chegar: você sai do caminho sem levar dano.' },
};
export const MOVE_IDS = Object.keys(MOVES) as MoveId[];
