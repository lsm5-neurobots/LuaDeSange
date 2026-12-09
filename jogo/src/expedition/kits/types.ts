// Contratos dos pontos de extensão do kit (sem lógica: evita import circular entre motor e personagens).
import type { Effect, HitEv, MoveDef } from '../../data/elenco/types';
import type { Fighter, World, Zombie } from '../world';
import type { KRun } from '../kit';

/** Gancho de golpe (MoveDef.hook). `moves: true` = o gancho cuida do deslocamento (o motor ignora a trilha da arte). */
export interface KitHook {
  moves?: boolean;
  start?(w: World, f: Fighter, r: KRun): void;
  active?(w: World, f: Fighter, r: KRun): void;
  tick?(w: World, f: Fighter, r: KRun, dt: number): void;
  end?(w: World, f: Fighter, r: KRun): void;
}

/** Passiva + variantes A/B que mudam número fora do patch do MoveDef. Tudo opcional. */
export interface CharHooks {
  /** multiplicador do Focus ganho por acerto */
  focusMul?: number;
  /** fração do Focus ganho que também vai pro parceiro */
  focusShare?: number;
  /** acertou no ar durante o pulo do próprio lutador */
  onAirHit?(w: World, f: Fighter): void;
  /** multiplicador da gravidade do pulo */
  gravityMul?(f: Fighter): number;
  /** multiplicador contínuo da velocidade de movimento */
  speedMul?(w: World, f: Fighter): number;
  /** acerto de finalizador (último Basic) ou de carga */
  onFinisher?(w: World, f: Fighter, r: KRun): void;
  /** troca os HitEv de um golpe (variante que acrescenta acertos); lvl = nível da carga (2 = segurou até o fim) */
  hits?(f: Fighter, def: MoveDef, hits: HitEv[], lvl?: 1 | 2): HitEv[];
  /** cargas antes da recarga (undefined = a do MoveDef) */
  charges?(f: Fighter, def: MoveDef): number | undefined;
  /** duração / intensidade de status aplicado */
  statusDur?(f: Fighter, e: Effect, dur: number | undefined): number | undefined;
  statusK?(f: Fighter, e: Effect): number | undefined;
  /** multiplicador da distância do "mandar longe" */
  farMul?(f: Fighter, r: KRun | undefined): number;
  /** fração da vida com que o reviver (efeito revive) levanta */
  reviveFrac?(f: Fighter): number;
  /** agarrão que imobiliza: crítico que o parceiro dá no agarrado (0/undefined = agarrão comum) */
  grabCrit?(f: Fighter): number;
  /** deslocamento da esquiva */
  dodgeDx?(f: Fighter, dx: number): number;
  /** janela (s) da emenda pós-esquiva (extra com cmd ['L','J']) depois do fim da esquiva */
  afterDodgeWin?(f: Fighter): number;
  /** golpes aéreos devolvidos pelo pulo duplo */
  airRefill?(f: Fighter): number;
  /** multiplicador do dano de um acerto do kit (Sangue quente do Tonho, ponta do alcance do Seu Chico, Forja Rubra do Biu) */
  dmgMul?(w: World, f: Fighter, z: Zombie, h: Partial<HitEv> & { m: number; fx: Effect[] }, r: KRun | undefined, src: 'melee' | 'proj'): number;
  /** depois do dano de um acerto do kit (roubo de vida, colheita do plantado...) */
  onStrike?(w: World, f: Fighter, z: Zombie, dmg: number, r: KRun | undefined, src: 'melee' | 'proj'): void;
  /** super armadura extra (além de `self.armor`) durante o golpe em andamento */
  armor?(f: Fighter, r: KRun): boolean;
  /** relógio da passiva (todo quadro, com ou sem golpe) */
  tick?(w: World, f: Fighter, dt: number): void;
  /** todo quadro de qualquer golpe do kit (golpes sem `hook` nos dados: giro que anda, maçarico segurado...) */
  moveTick?(w: World, f: Fighter, r: KRun, dt: number): void;
  /** começo de qualquer golpe do kit (marca os FX que o personagem desenha sozinho em `r.fxOwn`, prepara variantes) */
  moveStart?(w: World, f: Fighter, r: KRun): void;
  /** agarra este zumbi mesmo sem estar tonto (Olho de catadora: vida < 50%) */
  grabAny?(f: Fighter, z: Zombie): boolean;
  /** raio em que zumbi caído perde a invencibilidade de levantar (Pé no chão) */
  wakeOpen?: number;
  /** a esquiva some e reaparece `dx` à frente (teleporte com o FX da anim na origem e no destino) */
  dodgeTeleport?: boolean;
}
