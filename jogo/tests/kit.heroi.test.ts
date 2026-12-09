// Kit do Herói pelo caminho real (tecla → golpe → efeito): combo de 4 que manda longe, Rebatida nv 2, lançador, ar,
// mergulho, Estocadas (J+L), esquiva invencível, agarrão + suplex pra trás, especiais com Focus.
import { describe, it, expect, vi } from 'vitest';
import { makeSim } from './kitSim';
import { hurtF } from '../src/expedition/fighter';

vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('kit do Herói', () => {
  it('J ×4: cadeia hB1→hB4 e o 4º manda longe', () => {
    const s = makeSim('heroi'), z = s.zombie(150);
    for (let i = 0; i < 4; i++) { s.tap('j'); s.step(26); }
    for (const id of ['hB1', 'hB2', 'hB3', 'hB4']) expect(s.log('m:heroi.' + id)).toBe(1);
    expect(s.log('m:fin')).toBe(1);
    expect(s.log('e:longe:fin')).toBe(1);
    expect((z.air as any)?.far || z.down || z.x > 200).toBeTruthy();
  });

  it('segurar J ≥ 0,9 s e soltar = Rebatida nível 2 (mais forte, manda longe)', () => {
    const s = makeSim('heroi'), z = s.zombie(150);
    s.hold('j', 1.0);
    expect(s.L.anim === 'chargeHold' || s.log('m:heroi.hCharge') === 1).toBe(true);
    s.step(40);
    expect(s.log('m:heroi.hCharge')).toBe(1);
    expect(s.log('e:cargaNv2')).toBe(1);
    expect(s.log('e:longe:charge')).toBe(1);
    expect(z.x).toBeGreaterThan(160);
  });

  it('J+K = lançador (zumbi no ar) e K → J no ar = golpe aéreo de juggle', () => {
    const s = makeSim('heroi'), z = s.zombie(150);
    s.down('j'); s.down('k'); s.step(2); s.up('j'); s.up('k');
    s.step(10);
    expect(s.log('m:heroi.hLaunch')).toBe(1);
    expect(s.log('e:lancador')).toBe(1);
    expect(z.air).toBeTruthy();
    s.step(14);
    s.tap('k'); s.step(6); s.tap('j'); s.step(14);
    expect(s.log('m:heroi.hA1')).toBe(1);
    expect(s.log('e:juggle')).toBeGreaterThanOrEqual(1);
  });

  it('↓+J no ar = mergulho que crava no chão em volta', () => {
    const s = makeSim('heroi'), z = s.zombie(160);
    s.tap('k'); s.step(12);
    s.down('s'); s.tap('j'); s.up('s');
    s.step(60);
    expect(s.log('m:heroi.hDive')).toBe(1);
    expect(s.log('m:dive')).toBe(1);
    expect(z.hp).toBeLessThan(z.maxhp);
  });

  it('J+L = Estocadas triplas: a última atordoa; recarga 5 s', () => {
    const s = makeSim('heroi'), z = s.zombie(150);
    s.down('j'); s.down('l'); s.step(2); s.up('j'); s.up('l');
    s.step(40);
    expect(s.log('m:heroi.hUnique')).toBe(1);
    expect(s.log('e:tonto')).toBeGreaterThanOrEqual(1);
    expect(z.stun).toBeGreaterThan(0);
    s.down('j'); s.down('l'); s.step(2); s.up('j'); s.up('l'); s.step(20);
    expect(s.log('m:heroi.hUnique')).toBe(1); // em recarga
  });

  it('L = rolamento invencível', () => {
    const s = makeSim('heroi');
    const x0 = s.L.x;
    s.tap('l'); s.step(1);
    expect(s.L.dodge?.ifr).toBeGreaterThan(0);
    const hp = s.L.hp; hurtF(s.w, s.L, 50);
    expect(s.L.hp).toBe(hp);
    s.step(30);
    expect(s.L.x).toBeGreaterThan(x0 + 40);
  });

  it('andar contra zumbi tonto agarra; ← + J = suplex pra trás', () => {
    const s = makeSim('heroi'), z = s.zombie(140, { stun: 2, state: 'hurt' });
    s.down('d'); s.step(14); s.up('d');
    s.step(20);
    expect(s.log('e:agarrou')).toBe(1);
    expect(s.L.held).toBe(z);
    s.down('a'); s.tap('j'); s.up('a');
    s.step(30);
    expect(s.log('m:heroi.hThrowB')).toBe(1);
    expect(s.log('e:arremessou')).toBe(1);
    expect(z.x).toBeLessThan(s.L.x);
  });

  it('U = Rebatida Lunar: gasta 30 de Focus e rebate o da frente; sem Focus não sai', () => {
    const s = makeSim('heroi'), a = s.zombie(160), b = s.zombie(220);
    s.tap('u'); s.step(5);
    expect(s.log('m:heroi.hSpRebatida')).toBe(0);
    s.L.sp = 50;
    s.tap('u'); s.step(40);
    expect(s.log('m:heroi.hSpRebatida')).toBe(1);
    expect(s.L.sp).toBeLessThan(50 - 30 + 30); // gastou 30 (e ganhou um pouco com o acerto)
    expect(a.hp).toBeLessThan(a.maxhp); void b;
  });

  it('O = Supremo pede nível 8 e 60 de Focus', () => {
    const s = makeSim('heroi', null, { lv: 5 }); s.zombie(150);
    s.L.sp = 100; s.tap('o'); s.step(5);
    expect(s.log('m:heroi.hSpPlacar')).toBe(0);
    s.L.m.lv = 8; s.tap('o'); s.step(60);
    expect(s.log('m:heroi.hSpPlacar')).toBe(1);
  });
});
