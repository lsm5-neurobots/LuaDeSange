// Mundo mínimo para testar o kit do elenco pelo caminho real: teclas (makeInput) → updateFighter → golpe → efeito.
// Arte sintética (cada anim 8 quadros × 50 ms) com os nomes do rig; o que faltar cai na base (resolveAnim avisa).
import { ELENCO, type CharId } from '../src/data/elenco';
import { elencoDoMembro } from '../src/game/team';
import { WEAPONS } from '../src/data/weapons';
import { attachPad, makeInput } from '../src/expedition/manual';
import { updateFighter } from '../src/expedition/fighter';
import { stepAirZ } from '../src/expedition/ci';
import type { Fighter, World, Zombie } from '../src/expedition/world';
import { seedRandom } from '../src/expedition/replay';

const BASE = ['idle', 'walk', 'run', 'guard', 'hurt', 'hurtB', 'hurtC', 'combo', 'fall', 'getup', 'victory', 'roll', 'atkH', 'atkV', 'atkS', 'atkFin', 'chargeHold',
  'dash', 'airAtk', 'dive', 'launcher', 'grab', 'throw', 'special', 'jumpUp', 'jumpDown'];
export const RIG_ANIMS: Record<CharId, string[]> = {
  heroi: [...BASE, 'sigRebatida', 'sigEstocadas', 'throwBack', 'spRebatida', 'spGiro', 'spPlacar'],
  kaua: [...BASE, 'gArmada', 'gQueixada', 'gPonteira', 'gMeiaLua', 'martelo', 'bencao', 'au', 'airChapeu', 'airArmada', 'airParafuso', 'mortal', 'pisao', 'compasso', 'tesoura', 'tesouraSolta', 'cocorinha', 'raboArraia', 'berimbau'],
  graca: [...BASE, 'desfibRel', 'desfibHold', 'maca', 'sigSedativo', 'imobiliza', 'sidestep', 'spBenze', 'spAdren', 'spPlantao', 'assistKit'],
  damiao: BASE, dandara: BASE, socorro: BASE, cida: BASE, biu: BASE, tonho: BASE, chico: BASE,
  tico: BASE, kenji: BASE, rafa: BASE, mare: BASE, yumi: BASE, jaci: BASE, ze: BASE,
};
const LOOPS = new Set(['idle', 'walk', 'run', 'guard', 'chargeHold', 'desfibHold']);
function anims(names: string[]): Record<string, any> {
  const o: Record<string, any> = {};
  for (const n of names) o[n] = { n: 8, dur: () => 50, nome: n, ...(n === 'grab' || n === 'imobiliza' || n === 'tesoura' ? { grab: 3 } : {}) };
  return o;
}

export interface Sim {
  w: World; L: Fighter; P: Fighter | null; T: { now: number };
  down(k: string): void; up(k: string): void; tap(k: string, frames?: number): void; hold(k: string, s: number): void;
  step(n?: number): void; zombie(x: number, o?: Partial<Zombie>): Zombie; log(k: string): number;
}

export function fighterOf(w: World, c: CharId, slot: number, o: { lv?: number; esc?: Record<number, 'a' | 'b'>; modelo?: string } = {}): Fighter {
  const el = elencoDoMembro(c, undefined, 'C');
  const m: any = { id: c, kind: c === 'heroi' ? 'hero' : 'rec', nome: ELENCO[c].nome, lv: o.lv ?? 10, arma: { id: 'x', familia: 'bastao', tier: 'comum', nv: 1 }, golpes: [], attrs: {}, ...el, esc: o.esc ?? {} };
  const AN = anims(RIG_ANIMS[c]);
  const f: any = {
    m, rig: 'generic', art: { has: (a: string) => !!AN[a], F: { ANIMS: AN } }, fam: 'bastao', w: WEAPONS.bastao, tier: 'comum',
    x: 120 + slot * 30, y: 178, z: 0, face: 1, hp: 1, maxhp: 1, sp: 0, state: 'guard', anim: 'guard', fi: 0, acc: 0, done: false,
    down: false, stunT: 0, dodge: null, checked: null, target: null, cd: 0, charge: 0, slot,
  };
  f.maxhp = f.hp = 5000;
  w.fs.push(f);
  return f;
}

export function makeSim(lead: CharId, partner: CharId | null = null, o: { lv?: number; esc?: Record<number, 'a' | 'b'> } = {}): Sim {
  const ZA = { hurt: { n: 3, dur: () => 80 }, idle: { n: 1, dur: () => 100 }, walk: { n: 1, dur: () => 100 } };
  const K: any = { id: 'errante', nome: 'Errante', hp: 9e6, dmg: 0, top: 100, w: 18, F: { ANIMS: ZA } };
  const w: any = {
    cfg: { manual: true, bonus: { vida: 1, dano: 1, esquiva: 0, loot: 1, cura: 1, dica: 0 }, mapId: 'marco_zero' }, mode: 'noite', cam: 0, W: 384, clock: 0, phase: 'fight',
    fs: [], zs: [], warns: [], sparks: [], vfx: [], rings: [], beams: [], spots: [], proj: [], actors: [], pools: [], items: [],
    hitstop: 0, shake: 0, uid: 0, kills: 0, killsBy: {}, bag: {}, boss: null, map: { id: 'marco_zero', loot: {} }, ai: 0, arenas: [],
    A: { GORE: { color: () => ['#a00', '#800', '#600', '#400'], hit() {}, burst() {}, stain() {} }, TWEEN: { track: () => 0 } },
    zk: { errante: K }, fx() {}, log() {}, banner() {}, setIA() {}, golpeHud() {},
  };
  seedRandom(0x5eed); // IA do parceiro sorteia: teste reproduzível
  const T = { now: 10_000 }; // relógio da entrada não pode começar em 0 (jDown = 0 é 'solto')
  const inp = makeInput(() => T.now, () => false);
  attachPad(w, inp.pad);
  const L = fighterOf(w, lead, 0, o);
  const P = partner ? fighterOf(w, partner, 1) : null;
  const sim: Sim = {
    w, L, P, T,
    down: (k) => inp.down(k), up: (k) => inp.up(k),
    tap(k, frames = 2) { inp.down(k); sim.step(frames); inp.up(k); },
    hold(k, s) { inp.down(k); sim.step(Math.round(s * 60)); inp.up(k); },
    step(n = 1) {
      for (let i = 0; i < n; i++) {
        const dt = 1 / 60;
        T.now += 1000 / 60; w.clock += dt;
        if (w.hitstop > 0) { w.hitstop -= dt; continue; }
        for (const f of [...w.fs]) updateFighter(w, f, dt);
        for (const z of w.zs) {
          if (z.dead) continue;
          if (z.air) stepAirZ(w, z, dt);
          else if (z.down) { z.down.t += dt; if (z.down.t > 0.8) { z.down = null; z.state = 'chase'; } }
          else if (z.stun > 0 && z.state !== 'grabbed') z.stun -= dt;
        }
      }
    },
    zombie(x, zo = {}) {
      const z: any = { uid: ++w.uid, kind: 'errante', K, form: 'comum', x, y: 178, z: 0, face: -1, hp: 9e6, maxhp: 9e6, dmgMul: 1, state: 'chase', anim: 'idle', fi: 0, acc: 0, done: false, cd: 9, stun: 0, poise: -1e12, dead: false, deadT: 0, down: null, air: null, react: null, flash: 0, boss: false, tg: null, tgT: 0, ...zo };
      w.zs.push(z); return z;
    },
    log: (k) => (w.mvLog?.[k] ?? 0),
  };
  return sim;
}
