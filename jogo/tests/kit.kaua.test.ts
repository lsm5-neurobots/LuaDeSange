// Kit do Kauã: Aú que cai atrás do zumbi, pulo duplo (Mortal), cadeia aérea de 3, Berimbau que faz flutuar,
// cocorinha + Rabo de arraia, rasteira que passa por baixo de projétil, combo de 5 com martelo.
import { describe, it, expect, vi } from 'vitest';
import { makeSim } from './kitSim';
import { hurtF } from '../src/expedition/fighter';
import { hasSt } from '../src/expedition/status';

vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('kit do Kauã', () => {
  it('J ×5: ginga kB1→kB5 e o martelo manda longe', () => {
    const s = makeSim('kaua'), z = s.zombie(150);
    for (let i = 0; i < 5; i++) { s.tap('j'); s.step(26); }
    for (const id of ['kB1', 'kB2', 'kB3', 'kB4', 'kB5']) expect(s.log('m:kaua.' + id)).toBe(1);
    expect(s.log('e:longe:fin')).toBe(1);
    expect(z.x).toBeGreaterThan(170);
  });

  it('J+L = Aú: passa por cima e cai do outro lado do zumbi (invencível no meio)', () => {
    const s = makeSim('kaua'), z = s.zombie(150);
    expect(s.L.x).toBeLessThan(z.x);
    s.down('j'); s.down('l'); s.step(2); s.up('j'); s.up('l');
    s.step(8);
    const hp = s.L.hp; hurtF(s.w, s.L, 40); expect(s.L.hp).toBe(hp);
    s.step(30);
    expect(s.log('m:kaua.kUnique')).toBe(1);
    expect(s.log('e:atras')).toBe(1);
    expect(s.L.x).toBeGreaterThan(z.x);
    expect(s.L.face).toBe(-1);
  });

  it('K no ar = Mortal (pulo duplo): sobe mais que o pulo simples', () => {
    const one = makeSim('kaua');
    one.tap('k'); let top1 = 0; for (let i = 0; i < 60; i++) { one.step(1); top1 = Math.max(top1, one.L.jz ?? 0); }
    const s = makeSim('kaua');
    s.tap('k'); s.step(16); s.tap('k');
    let top2 = 0; for (let i = 0; i < 80; i++) { s.step(1); top2 = Math.max(top2, s.L.jz ?? 0); }
    expect(s.log('m:jump2')).toBe(1);
    expect(s.log('m:kaua.kMortal')).toBe(1);
    expect(top2).toBeGreaterThan(top1 + 15);
  });

  it('cadeia aérea de 3 (kA1→kA2→kA3) no zumbi lançado', () => {
    const s = makeSim('kaua'), z = s.zombie(150);
    s.down('j'); s.down('k'); s.step(2); s.up('j'); s.up('k'); s.step(16);
    expect(s.log('m:kaua.kLaunch')).toBe(1);
    expect(z.air).toBeTruthy();
    s.tap('k'); s.step(8);
    for (let i = 0; i < 3; i++) { s.tap('j'); s.step(9); }
    expect(s.log('m:kaua.kA1')).toBe(1);
    expect(s.log('m:kaua.kA2')).toBe(1);
    expect(s.log('m:kaua.kA3')).toBe(1);
  });

  it('I = Berimbau Chamando: quem está em volta flutua (nível 4, 30 Focus)', () => {
    const s = makeSim('kaua'), a = s.zombie(160), b = s.zombie(80);
    s.L.sp = 40;
    s.tap('i'); s.step(30);
    expect(s.log('m:kaua.kSpBerimbau')).toBe(1);
    expect(s.log('e:flutua')).toBe(2);
    expect(hasSt(a, 'float') && hasSt(b, 'float')).toBe(true);
    expect(a.air).toBeTruthy();
  });

  it('L = cocorinha (parada, invencível); J logo depois = Rabo de arraia', () => {
    const s = makeSim('kaua'), z = s.zombie(150);
    const x0 = s.L.x;
    s.tap('l'); s.step(4);
    expect(s.L.x).toBe(x0);
    expect(s.L.dodge?.ifr).toBeGreaterThan(0);
    s.step(14);
    s.tap('j'); s.step(30);
    expect(s.log('m:kaua.kRabo')).toBe(1);
    expect(z.x).toBeGreaterThan(160);
  });

  it('correndo + J = rasteira: passa por baixo de projétil', () => {
    const s = makeSim('kaua'); s.zombie(220);
    s.tap('d', 1); s.step(2); s.down('d'); s.step(3); s.tap('j'); s.step(4);
    expect(s.log('m:kaua.kSprint')).toBe(1);
    const hp = s.L.hp; hurtF(s.w, s.L, 40, { proj: true });
    expect(s.L.hp).toBe(hp);
    s.up('d');
  });
});
