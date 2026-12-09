// Monta a demonstração da prévia (GolpePreview.playDemo) a partir de um golpe do kit (MoveDef): a anim do próprio
// personagem quando o rig já tem; senão a anim base equivalente (a arte está sendo feita em paralelo). A reação do
// Errante vem dos efeitos dos acertos (HitEv.fx) e os especiais reaproveitam os FX procedurais da prévia antiga.
import type { CharId, Effect, KitDef, MoveDef, Slot } from '../../data/elenco';
import type { GolpeId } from '../../data/golpes';
import type { Demo, React, Step } from './golpePreview';

/** Anim base equivalente por categoria (quando o rig ainda não tem a anim própria do golpe). */
export const FALLBACK: Record<Slot, string[]> = {
  basic: ['atkH', 'atkK', 'atkS', 'combo'], charge: ['chargeRel', 'atkV', 'atkFin'], sprint: ['dash', 'atkS'], unique: ['atkSpin', 'special', 'atkFin'],
  air: ['airAtk', 'jumpKick'], dive: ['dive', 'jumpKick'], launch: ['launcher', 'atkFin'], doubleJump: ['jumpUp', 'jump'],
  grabTake: ['grab'], grabPummel: ['grab'], throw: ['throw'], dodge: ['roll', 'backstep'], spU: ['special'], spI: ['special'], spO: ['special'],
  assist: ['atkFin', 'special'], extra: ['atkFin', 'atkS'],
};

/** Reação principal do zumbi para um acerto. */
export function reacao(fx: Effect[], heavy?: boolean): React {
  const has = (...e: Effect[]) => e.some((x) => fx.includes(x));
  if (has('farFin', 'farCharge', 'farSprint', 'wallSplat')) return 'fling';
  if (has('launch', 'launchHi', 'float')) return 'launch';
  if (has('spike', 'bounce')) return 'spike';
  if (has('juggle')) return 'juggle';
  if (has('knock', 'bury', 'trap', 'bag')) return 'knock';
  if (has('stun', 'sedate', 'miss', 'slow')) return 'stun';
  if (has('push', 'pull', 'behind')) return heavy ? 'heavy' : 'push';
  return heavy ? 'heavy' : 'hit';
}
const reacts = (m: MoveDef): React[] => (m.hits?.length ? m.hits.map((h) => reacao(h.fx, h.heavy)) : ['hit']);
const hitF = (m: MoveDef): number[] => (m.hits ?? []).map((h) => h.f);
const anims = (m: MoveDef): string[] => [m.anim, ...FALLBACK[m.slot]];
const strike = (m: MoveDef, o: Partial<Step> = {}): Step => ({ a: anims(m), react: reacts(m), hitF: hitF(m), ...o });

/** FX procedural de especial (prévia antiga) mais próximo do golpe. */
const FX_ID: Record<string, GolpeId> = {
  gSpBenze: 'benzedura', gSpAdren: 'benzedura', gSpPlantao: 'benzedura',
  kSpRoda: 'meia_lua', kSpBerimbau: 'grito_frevo', kSpParafuso: 'esfera_espiral', dSpApito: 'grito_frevo', dSpLanterna: 'tiro_laser', dSpRecolher: 'grito_frevo',
  fSpFogos: 'grito_frevo', fSpQuadrilha: 'meia_lua', fSpBalao: 'grito_frevo', sSpMuro: 'baque_virado', sSpTerremoto: 'baque_virado', sSpDesaba: 'baque_virado',
  cSpLatas: 'tiro_laser', cSpRede: 'grito_frevo', cSpMontanha: 'esfera_espiral', bSpFaiscas: 'grito_frevo', bSpPortao: 'baque_virado', bSpForja: 'mao_trovao',
  rSpLunar: 'corte_lunar', ySpTrovao: 'mao_trovao', ySpEsfera: 'esfera_espiral', tSpCanhao: 'tiro_laser', jSpPerf: 'tiro_laser',
  tSpMadeira: 'corte_lunar', tSpFuria: 'benzedura', tSpSerra: 'meia_lua', xSpMilho: 'grito_frevo', xSpEspantalho: 'baque_virado', xSpColheita: 'corte_lunar',
};
/** Especiais que a prévia mostra só como golpe (o efeito é do próprio golpe, sem FX procedural antigo). */
const SO_GOLPE = new Set(['hSpRebatida', 'hSpGiro', 'hSpPlacar', 'tSpPunho', 'tSpMisseis', 'kSpIai', 'kSpPetalas', 'kSpDragao', 'rSpTornado', 'rSpDespertar',
  'mrSpCanhao', 'mrSpAncora', 'mrSpBoiuna', 'ySpClones', 'jSpChuva', 'jSpSagrada', 'zSpTambor', 'zSpRicochete', 'zSpSol']);
export function fxDoEspecial(m: MoveDef): GolpeId {
  if (FX_ID[m.id]) return FX_ID[m.id];
  const fx = (m.hits ?? []).flatMap((h) => h.fx);
  if (m.self?.heal || fx.includes('heal')) return 'benzedura';
  if (m.hits?.some((h) => h.around)) return fx.includes('stun') || fx.includes('float') ? 'grito_frevo' : 'baque_virado';
  if (m.spawn?.length) return 'tiro_laser';
  return m.slot === 'spO' ? 'esfera_espiral' : 'corte_lunar';
}
/** Posições da prévia antiga por FX (mesmos números de golpePreview SP_DEMO). */
const SP_POS: Record<GolpeId, Partial<Demo>> = {
  meia_lua: { hx: 0.5, zd: 84, z2: -84 }, grito_frevo: { hx: 0.5, zd: 96, z2: -96 }, benzedura: { hx: 0.4, zd: 120 },
  mao_trovao: { hx: 0.18, zd: 150 }, tiro_laser: { hx: 0.16, zd: 120, z2: 190 }, corte_lunar: { hx: 0.14, zd: 110, z2: 175 },
  baque_virado: { hx: 0.5, zd: 96, z2: -96 }, esfera_espiral: { hx: 0.26, zd: 108 },
};

const JUMP: Step = { a: ['jumpUp', 'jump'], air: 'jump', dx: 34 };
const FALL: Step[] = [{ a: ['jumpFall', 'jump'], air: 'down' }, { a: ['land'] }];
const WALK: Step = { a: ['walk'], loopFor: 0.45, dx: 70 };

/** Golpes da cadeia (Basic/Air) do 1º até `m` (o ritmo aparece na prévia). */
function cadeiaAte(lista: MoveDef[], m: MoveDef): MoveDef[] {
  const i = lista.findIndex((x) => x.id === m.id);
  return i < 0 ? [m] : lista.slice(0, i + 1);
}

/** Demonstração de um golpe do kit. `kit` dá o contexto (cadeia do Basic/Air, agarrão antes do arremesso). */
export function demoDe(m: MoveDef, kit: KitDef, cor: string): Demo {
  const nome = m.nome;
  switch (m.slot) {
    case 'basic': {
      const ch = cadeiaAte(kit.basic, m);
      return { cor, nome, steps: ch.map((x, i) => strike(x, i === ch.length - 1 && reacts(x).includes('fling') ? { shout: 'MANDOU LONGE!' } : {})) };
    }
    case 'charge':
      return { cor, nome, steps: [{ a: [m.hold?.loopAnim ?? 'chargeHold', 'chargeHold', 'guard'], loopFor: 0.75, shout: 'CARREGANDO' }, strike(m, { shout: nome.toUpperCase() + '!' })] };
    case 'sprint':
      return { cor, nome, hx: 0.07, zd: 150, steps: [{ a: ['run', 'walk'], loopFor: 0.42, dx: 70 }, strike(m, { shout: nome.toUpperCase() + '!', dx: m.self?.dx ? Math.min(90, m.self.dx) : undefined })] };
    case 'unique': case 'assist': case 'extra': {
      const atras = m.self?.moveTo === 'behindTarget';
      const pre: Step[] = m.slot === 'extra' && kit.dodge ? [{ a: anims(kit.dodge), ifr: true }] : [];
      return {
        cor, nome, zd: atras ? 70 : 92, tail: 0.9,
        steps: [...pre, strike(m, { shout: (m.slot === 'assist' ? 'ASSIST! ' : '') + nome.replace(/^Assist: /, '').toUpperCase() + '!', dx: atras ? 130 : undefined })],
      };
    }
    case 'air': {
      const ch = cadeiaAte(kit.air, m);
      return { cor, nome, hx: 0.24, steps: [JUMP, ...ch.map((x) => strike(x, { dx: 10 })), ...FALL] };
    }
    case 'dive':
      return { cor, nome, hx: 0.22, steps: [{ ...JUMP, dx: 30 }, strike(m, { shout: nome.toUpperCase() + '!' })] };
    case 'doubleJump':
      return { cor, nome, hx: 0.24, steps: [JUMP, { a: anims(m), air: 'jump', dx: 24, shout: nome.toUpperCase() + '!' }, ...FALL] };
    case 'launch':
      return { cor, nome, tail: 1.1, steps: [strike(m, { shout: 'LANÇADOR!' })] };
    case 'grabTake':
      return { cor, nome, dizzy: true, zd: 128, steps: [WALK, { a: anims(m), react: ['grab'], shout: 'AGARROU!' }] };
    case 'grabPummel':
      return { cor, nome, dizzy: true, zd: 128, steps: [WALK, { a: [kit.grab.take.anim, 'grab'], react: ['grab'], shout: 'AGARROU!' }, strike(m, { react: reacts(m).map(() => 'hit' as React) })] };
    case 'throw':
      return { cor, nome, dizzy: true, zd: 128, steps: [WALK, { a: [kit.grab.take.anim, 'grab'], react: ['grab'], shout: 'AGARROU!' }, strike(m, { react: ['throw'], shout: nome.toUpperCase() + '!' })] };
    case 'dodge': {
      const dx = m.self?.dx ?? 46, dy = m.self?.dy;
      return {
        cor, nome, zAttack: true, zd: 92,
        steps: [{ a: ['guard', 'idle'], loopFor: 0.42 }, { a: anims(m), dx: dy ? 0 : -Math.min(80, Math.abs(dx)), ifr: true, shout: 'ESQUIVOU!' }, { a: ['guard', 'idle'], loopFor: 0.5 }],
      };
    }
    case 'spU': case 'spI': case 'spO': {
      if (SO_GOLPE.has(m.id)) return { cor, nome, zd: 96, steps: [strike(m, { shout: nome.toUpperCase() + '!' })] };
      const sp = fxDoEspecial(m);
      return { cor, nome, special: sp, tail: 1.0, ...SP_POS[sp], steps: [{ a: anims(m), hold: 0 }] };
    }
  }
}

/** Cor por categoria (a taxonomia do kit usa sempre as mesmas). */
export const COR_SLOT: Record<Slot, string> = {
  basic: '#ffd23f', charge: '#ff7a1e', sprint: '#ff5a2a', unique: '#ff3b8a', air: '#3ed4ff', dive: '#7af0ff', launch: '#7dff6a', doubleJump: '#3ed4ff',
  grabTake: '#c78bff', grabPummel: '#c78bff', throw: '#c78bff', dodge: '#9ae0ff', spU: '#ff2e4d', spI: '#ff2e4d', spO: '#ffd23f', assist: '#5fe07a', extra: '#ff9a4a',
};
export const idPrev = (c: CharId, m: MoveDef, extra = '') => `${c}.${m.id}${extra}`;
