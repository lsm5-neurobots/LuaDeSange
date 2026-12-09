// Física de impacto estilo Cosmic Invasion (src/expedition/ci.ts) e entrada do manual (src/expedition/manual.ts),
// num mundo de mentira: lançador, juggle (limite), quique, borda, mandar longe, boliche, combo e vida recuperável.
import { describe, expect, it } from 'vitest';
import {
  COMBO_T, FAR, JUG_MAX, LAUNCH_V, ciOf, ciOnHit, ciOnHurt, flingFar, juggleZ, launchUp, manualFx, stepAirZ, tickCI,
} from '../src/expedition/ci';
import { CHARGE_T, makeInput } from '../src/expedition/manual';

const ANIM = { n: 2, dur: () => 100 };
const F = { ANIMS: { hurt: ANIM, fall: ANIM, airUp: ANIM, airDown: ANIM, bounce: ANIM, tumble: ANIM } };
const zb = (o: any = {}) => ({
  uid: Math.random(), kind: 'errante', K: { w: 12, top: 50, F, nome: 'Errante' }, x: 150, y: 178, z: 0, face: -1, hp: 500, maxhp: 500,
  dead: false, down: null, air: null, state: 'chase', boss: false, stun: 0, poise: 0, flash: 0, anim: 'walk', fi: 0, acc: 0, done: false, ...o,
});
const world = (zs: any[] = []): any => ({
  zs, fs: [], vfx: [], cam: 0, W: 384, hitstop: 0, shake: 0, mode: 'noite', fx() {}, log() {}, banner() {},
  A: { GORE: { hit() {}, stain() {}, burst() {}, color: () => ['#f00'] } },
});
const fighter = (o: any = {}): any => ({ slot: 0, x: 100, y: 178, z: 0, face: 1, hp: 100, maxhp: 100, sp: 0, down: false, tier: 'comum', fam: 'bastao', ...o });

/** Roda o voo até o zumbi sair do ar (ou 5 s). Devolve a altura máxima. */
function fly(w: any, z: any, dt = 1 / 60): number {
  let top = 0;
  for (let t = 0; t < 5 && z.air; t += dt) { stepAirZ(w, z, dt); top = Math.max(top, z.z); }
  return top;
}

describe('física de impacto (CI)', () => {
  it('lançador sobe ~1,5 corpo quase no lugar e cai com quique', () => {
    const z = zb(), w = world([z]);
    launchUp(w, z as any, 1);
    expect(z.air!.vz).toBe(LAUNCH_V);
    const x0 = z.x;
    const top = fly(w, z);
    expect(top).toBeGreaterThan(70); // ≈ 1,5 corpo (personagem ≈ 54 un.)
    expect(Math.abs(z.x - x0)).toBeLessThan(40);
    expect(w.mvLog['e:quique']).toBe(1);
    expect(z.state).toBe('down');
  });

  it('juggle segura no ar (gravidade baixa) e despenca depois de 6 golpes', () => {
    const z = zb(), w = world([z]);
    launchUp(w, z as any, 1);
    for (let i = 0; i < 10; i++) stepAirZ(w, z, 1 / 60);
    for (let i = 0; i < JUG_MAX; i++) { juggleZ(w, z as any, 1, 'light'); expect(z.air!.vz).toBeGreaterThanOrEqual(120); for (let k = 0; k < 6; k++) stepAirZ(w, z, 1 / 60); }
    juggleZ(w, z as any, 1, 'light');
    expect(z.air!.vz).toBeLessThan(0); // 7º golpe: cai
    expect(w.mvLog['e:jugCaiu']).toBe(1);
  });

  it('mandar longe (finalizador) voa ~60–80% da tela, gira, quica 1× e rola', () => {
    const z = zb({ x: 60 }), w = world([z]), f = fighter({ x: 40 });
    w.W = 2000; // sem borda no caminho
    flingFar(w, z as any, f, 1, 'fin', 10);
    expect(z.air!.thrown).toBe(true);
    fly(w, z);
    // rolada no chão (down.v): 0,3 s
    const roll = ((z.down as any).v ?? 70) * 0.3;
    const dist = z.x - 60 + roll;
    expect(dist).toBeGreaterThan(384 * 0.55);
    expect(dist).toBeLessThan(384 * 0.9);
    expect(w.mvLog['e:quique']).toBe(1);
    expect(FAR.charge[0]).toBeGreaterThan(FAR.fin[0]);
  });

  it('borda da tela rebate o corpo voando', () => {
    const z = zb({ x: 340 }), w = world([z]), f = fighter({ x: 320 });
    flingFar(w, z as any, f, 1, 'charge', 10);
    fly(w, z);
    expect(w.mvLog['e:borda']).toBeGreaterThanOrEqual(1);
    expect(z.x).toBeLessThanOrEqual(384 - 16);
  });

  it('corpo mandado longe derruba quem está no caminho (boliche)', () => {
    const z = zb({ x: 60 }), o1 = zb({ x: 110 }), o2 = zb({ x: 150, y: 180 }), w = world([z, o1, o2]), f = fighter({ x: 40 });
    w.W = 2000;
    flingFar(w, z as any, f, 1, 'fin', 10);
    for (let t = 0; t < 2; t += 1 / 60) { if (z.air) stepAirZ(w, z, 1 / 60); }
    expect(o1.air || o1.down).toBeTruthy();
    expect(w.mvLog['e:arremessoAcertou']).toBeGreaterThanOrEqual(1);
  });

  it('chefe não voa: golpe do jogador só dá um recuo', () => {
    const b = zb({ boss: true }), w = world([b]), f = fighter({ mfx: 'charge' });
    expect(manualFx(w, f, b as any, 1, false, 20)).toBe(true);
    expect(b.air).toBeNull();
    expect(b.x).toBe(156);
  });

  it('mergulho num zumbi no ar crava (spike) e garante o quique', () => {
    const z = zb(), w = world([z]), f = fighter({ mfx: 'dive' });
    launchUp(w, z as any, 1);
    for (let i = 0; i < 20; i++) stepAirZ(w, z, 1 / 60);
    expect(manualFx(w, f, z as any, 1, true, 20)).toBe(true);
    expect(z.air!.vz).toBe(-320);
    fly(w, z);
    expect(w.mvLog['e:quique']).toBe(1);
  });
});

describe('HUD de combate', () => {
  it('combo conta acertos do líder, some depois de 2 s e zera ao apanhar', () => {
    const w = world(), f = fighter(), p = fighter({ slot: 1 });
    w.fs = [f, p];
    ciOnHit(w, f, 10); ciOnHit(w, f, 10); ciOnHit(w, p, 10);
    expect(ciOf(w).combo).toBe(2);
    tickCI(w, COMBO_T + 0.1);
    expect(ciOf(w).combo).toBe(0);
    ciOnHit(w, f, 10); ciOnHurt(w, f, 5);
    expect(ciOf(w).combo).toBe(0);
  });

  it('vida recuperável: parte do dano volta batendo', () => {
    const w = world(), f = fighter();
    w.fs = [f];
    f.hp = 60; ciOnHurt(w, f, 40);
    expect(f.rhp).toBeCloseTo(24);
    ciOnHit(w, f, 20);
    expect(f.hp).toBeCloseTo(66);
    expect(f.rhp).toBeCloseTo(18);
  });
});

describe('entrada do manual', () => {
  const mk = () => { let t = 0; const io = makeInput(() => t, () => false); return { ...io, at: (ms: number) => { t = ms; } }; };

  it('toque duplo na direção = correr; soltar para', () => {
    const io = mk();
    io.at(0); io.down('d'); io.at(80); io.up('d');
    expect(io.pad.run()).toBe(0);
    io.at(200); io.down('d');
    expect(io.pad.run()).toBe(1);
    io.at(400); io.up('d');
    expect(io.pad.run()).toBe(1); // folga curta
    io.at(700);
    expect(io.pad.run()).toBe(0);
    io.at(1000); io.down('a'); io.at(1500); io.up('a'); io.at(1900); io.down('a');
    expect(io.pad.run()).toBe(0); // devagar demais
  });

  it('segurar J e soltar = golpe carregado (só uma vez); toque curto não carrega', () => {
    const io = mk();
    io.at(0); io.down('j'); io.at(120); io.up('j');
    expect(io.pad.take('j')).toBe(true);
    expect(io.pad.takeCharge()).toBe(false);
    io.at(1000); io.down('j'); io.at(1000 + CHARGE_T * 1000 + 50);
    expect(io.pad.chargeT()).toBeGreaterThan(CHARGE_T);
    io.up('j');
    expect(io.pad.charged()).toBe(true);
    expect(io.pad.takeCharge()).toBe(true);
    expect(io.pad.takeCharge()).toBe(false);
  });

  it('J+K juntos ficam visíveis como acorde (lançador)', () => {
    const io = mk();
    io.at(0); io.down('k'); io.at(40); io.down('j');
    expect(io.pad.take('j')).toBe(true);
    expect(io.pad.recent('k', 100)).toBe(true);
    io.at(400);
    expect(io.pad.recent('k', 100)).toBe(false);
  });

  it('repeat do teclado não vira outro press', () => {
    const io = mk();
    io.down('j'); expect(io.pad.take('j')).toBe(true);
    io.down('j'); expect(io.pad.take('j')).toBe(false);
  });
});
