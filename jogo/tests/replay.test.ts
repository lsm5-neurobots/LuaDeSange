// Determinismo da verificação (src/expedition/replay.ts): seed fixa + roteiro de teclas + passo fixo de 1/60 s
// → mesmo estado depois de N quadros. Mundo de mentira com a física real do CI (lançador, juggle, mandar longe) e a
// entrada real do manual (makeInput) num relógio virtual. O teste de ponta a ponta no Chrome fica em
// trabalho/scripts/determinismo.mjs e gravar-roteiro.mjs (replay sem o bot confere o hash a cada 300 quadros).
import { afterEach, describe, expect, it } from 'vitest';
import { FIXED_DT, FRAME_MS, Recorder, ReplayCursor, seedRandom, worldHash, type RoteiroEv } from '../src/expedition/replay';
import { rnd } from '../src/expedition/world';
import { rng } from '../src/core/rng';
import { flingFar, juggleZ, launchUp, stepAirZ, tickCI } from '../src/expedition/ci';
import { makeInput } from '../src/expedition/manual';

const realRandom = Math.random;
afterEach(() => { Math.random = realRandom; });

const ANIM = { n: 2, dur: () => 100 };
const F = { ANIMS: { hurt: ANIM, fall: ANIM, airUp: ANIM, airDown: ANIM, bounce: ANIM, tumble: ANIM } };
let uid = 0;
const zb = (x: number, y: number): any => ({
  uid: ++uid, kind: 'errante', K: { w: 12, top: 50, F, nome: 'Errante' }, x, y, z: 0, face: -1, hp: 400, maxhp: 400,
  dead: false, down: null, air: null, state: 'chase', boss: false, stun: 0, poise: 0, flash: 0, anim: 'walk', fi: 0, acc: 0, done: false,
});

/** Simulação mínima: o líder anda com WASD, J = lançador/juggle no alvo mais perto, K = manda longe. Zumbis vagueiam com rnd(). */
function simular(seed: number, evs: RoteiroEv[], frames: number): string {
  seedRandom(seed);
  uid = 0;
  let simF = 0;
  const inp = makeInput(() => simF * FRAME_MS, () => false);
  const L: any = { slot: 0, x: 120, y: 178, z: 0, face: 1, hp: 100, maxhp: 100, sp: 0, down: false, tier: 'comum', fam: 'bastao', state: 'guard', anim: 'idle', fi: 0 };
  const w: any = {
    clock: 0, cam: 0, W: 2000, ai: 0, phase: 'fight', kills: 0, bag: {}, fs: [L], vfx: [], hitstop: 0, shake: 0, mode: 'noite',
    zs: [zb(200, 170), zb(260, 186), zb(330, 178)], fx() {}, log() {}, banner() {},
    A: { GORE: { hit() {}, stain() {}, burst() {}, color: () => ['#f00'] } },
  };
  const cur = new ReplayCursor(evs);
  for (; simF < frames; simF++) {
    cur.due(simF, (e) => (e.d ? inp.down(e.k) : inp.up(e.k)));
    const dt = FIXED_DT;
    w.clock += dt;
    tickCI(w, dt);
    const ax = inp.pad.axes();
    L.x += ax.x * 88 * dt; L.y += ax.y * 50 * dt;
    const alvo = w.zs.filter((z: any) => !z.dead).sort((a: any, b: any) => Math.abs(a.x - L.x) - Math.abs(b.x - L.x))[0];
    if (alvo && inp.pad.take('j')) { if (alvo.air) juggleZ(w, alvo, 1, 'light'); else launchUp(w, alvo, 1); alvo.hp -= 10 + rnd() * 5; }
    if (alvo && inp.pad.take('k') && !alvo.air) flingFar(w, alvo, L, 1, 'fin', 20 + rng() * 10);
    for (const z of w.zs) {
      if (z.air) stepAirZ(w, z, dt);
      else if (!z.down) { z.x += (rnd() - 0.5) * 40 * dt; z.y = Math.max(146, Math.min(206, z.y + (rnd() - 0.5) * 20 * dt)); }
      if (z.hp <= 0 && !z.dead) { z.dead = true; w.kills++; }
    }
  }
  return worldHash(w);
}

const ROTEIRO: RoteiroEv[] = [
  { f: 10, k: 'd', d: 1 }, { f: 70, k: 'd', d: 0 }, { f: 80, k: 'j', d: 1 }, { f: 82, k: 'j', d: 0 },
  { f: 95, k: 'j', d: 1 }, { f: 97, k: 'j', d: 0 }, { f: 110, k: 'j', d: 1 }, { f: 112, k: 'j', d: 0 },
  { f: 160, k: 's', d: 1 }, { f: 200, k: 's', d: 0 }, { f: 210, k: 'k', d: 1 }, { f: 212, k: 'k', d: 0 },
  { f: 260, k: 'd', d: 1 }, { f: 262, k: 'd', d: 0 }, { f: 266, k: 'd', d: 1 }, { f: 330, k: 'd', d: 0 },
];

describe('determinismo da expedição (seed + roteiro + passo fixo)', () => {
  it('seedRandom: Math.random, world.rnd e core.rng seguem a mesma sequência semeada', () => {
    seedRandom(42); const a = [Math.random(), rnd(), rng()];
    seedRandom(42); const b = [Math.random(), rnd(), rng()];
    expect(a).toEqual(b);
    seedRandom(43); expect(Math.random()).not.toBe(a[0]);
  });

  it('mesmo seed + mesmo roteiro → mesmo estado depois de 600 quadros', () => {
    const h1 = simular(7, ROTEIRO, 600), h2 = simular(7, ROTEIRO, 600);
    expect(h1).toBe(h2);
  });

  it('seed diferente ou roteiro diferente → outro estado', () => {
    const base = simular(7, ROTEIRO, 600);
    expect(simular(8, ROTEIRO, 600)).not.toBe(base);
    expect(simular(7, ROTEIRO.filter((e) => e.f < 260), 600)).not.toBe(base); // sem a corrida do fim
  });

  it('o relógio virtual vale pra entrada: toque duplo no passo fixo vira corrida (sem performance.now)', () => {
    let f = 0;
    const inp = makeInput(() => f * FRAME_MS, () => false);
    inp.down('d'); f += 3; inp.up('d'); f += 3; inp.down('d');
    expect(inp.pad.run()).toBe(1);
    f += 30; inp.up('d'); f += 30; inp.down('d');
    expect(inp.pad.run()).toBe(0);
  });

  it('ReplayCursor toca cada evento uma vez, em ordem, no quadro certo', () => {
    const c = new ReplayCursor(ROTEIRO), seen: string[] = [];
    for (let f = 0; f <= 400; f++) c.due(f, (e) => seen.push(`${f}:${e.k}${e.d}`));
    expect(seen.length).toBe(ROTEIRO.length);
    expect(seen[0]).toBe('10:d1');
    expect(c.done).toBe(true);
  });

  it('Recorder grava só bordas (ignora repeat do teclado) e normaliza maiúsculas', () => {
    const r = new Recorder();
    r.push(1, 'J', true); r.push(2, 'j', true); r.push(5, 'j', false); r.push(6, 'j', false); r.push(7, 'Escape', true);
    expect(r.evs).toEqual([{ f: 1, k: 'j', d: 1 }, { f: 5, k: 'j', d: 0 }, { f: 7, k: 'Escape', d: 1 }]);
  });
});
