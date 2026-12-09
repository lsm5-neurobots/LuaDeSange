// Kit da Graça e da dupla: injeção que seda (+dano), desfibrilador nv 2 que levanta o parceiro, Focus dividido,
// Benzedura, Adrenalina, imobilização (crítico do parceiro), assist (H) e troca (segurar H).
import { describe, it, expect, vi } from 'vitest';
import { makeSim } from './kitSim';
import { hasSt } from '../src/expedition/status';
import { kitStrike } from '../src/expedition/kit';
import { ASSIST_CD } from '../src/data/balance';

vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('kit da Graça', () => {
  it('J ×3: a injeção (gB3) seda e o sedado leva +25% de dano', () => {
    const s = makeSim('graca'), z = s.zombie(150);
    for (let i = 0; i < 3; i++) { s.tap('j'); s.step(28); }
    expect(s.log('m:graca.gB3')).toBe(1);
    expect(s.log('e:sedado')).toBe(1);
    expect(hasSt(z, 'sedate')).toBe(true);
    const clean = s.zombie(150, { y: 178 });
    const h0 = z.hp, c0 = clean.hp;
    kitStrike(s.w, s.L, z, { m: 1, fx: [] }, 1, 40); kitStrike(s.w, s.L, clean, { m: 1, fx: [] }, 1, 40);
    expect((h0 - z.hp) / (c0 - clean.hp)).toBeCloseTo(1.25, 1);
  });

  it('desfibrilador nível 2 levanta o parceiro caído no cone (nível 1 não)', () => {
    const s = makeSim('graca', 'heroi'); s.zombie(260);
    const P = s.P!;
    P.x = s.L.x + 30; P.down = true; P.hp = 0; P.state = 'down';
    s.hold('j', 0.5); s.step(40);
    expect(s.log('m:graca.gCharge')).toBe(1);
    expect(P.down).toBe(true);
    s.hold('j', 1.0); s.step(40);
    expect(s.log('e:cargaNv2')).toBe(1);
    expect(s.log('e:reviveu')).toBe(1);
    expect(P.down).toBe(false);
    expect(P.hp).toBeGreaterThan(0);
  });

  it('Triagem: metade do Focus que ela ganha vai pro parceiro', () => {
    const s = makeSim('graca', 'kaua'); s.zombie(150);
    s.P!.x = 40; // longe da briga
    s.tap('j'); s.step(26);
    expect(s.L.sp).toBeGreaterThan(0);
    expect(s.P!.sp).toBeCloseTo(s.L.sp / 2, 1);
    expect(s.log('e:focusParceiro')).toBeGreaterThan(0);
  });

  it('U = Benzedura cura o squad; I = Adrenalina dá +40 Focus e buff ao parceiro', () => {
    const s = makeSim('graca', 'heroi'); s.P!.x = 40;
    s.L.sp = 100; s.P!.hp = 1000; s.L.hp = 3000;
    s.tap('u'); s.step(30);
    expect(s.log('m:graca.gSpBenze')).toBe(1);
    expect(s.P!.hp).toBeGreaterThan(1000);
    expect(s.L.hp).toBeGreaterThan(3000);
    const sp0 = s.P!.sp;
    s.tap('i'); s.step(30);
    expect(s.log('m:graca.gSpAdren')).toBe(1);
    expect(s.P!.sp).toBeGreaterThanOrEqual(Math.min(100, sp0 + 40));
    expect(s.P!._k.buff?.dmg).toBe(1.3);
  });

  it('imobilização: enquanto ela segura, o golpe do parceiro no zumbi é crítico ×1,5', () => {
    const s = makeSim('graca', 'heroi'), z = s.zombie(140, { stun: 2, state: 'hurt' });
    s.P!.x = 40;
    s.down('d'); s.step(14); s.up('d'); s.step(14);
    expect(s.log('e:agarrou')).toBe(1);
    expect(z.state).toBe('grabbed');
    const ref = s.zombie(300);
    const h0 = z.hp, r0 = ref.hp;
    kitStrike(s.w, s.P!, z, { m: 1, fx: [] }, 1, 40); kitStrike(s.w, s.P!, ref, { m: 1, fx: [] }, 1, 40);
    expect(s.log('e:critImob')).toBe(1);
    expect((h0 - z.hp) / (r0 - ref.hp)).toBeCloseTo(1.5, 1);
  });
});

describe('dupla: assist e troca', () => {
  it('H (toque) = assist do parceiro (Graça: kit de cura no líder) e recarga de 10 s', () => {
    const s = makeSim('heroi', 'graca'); s.zombie(160);
    s.L.hp = 2000;
    s.tap('h'); s.step(40);
    expect(s.log('m:assist')).toBe(1);
    expect(s.log('m:graca.gAssist')).toBe(1);
    expect(s.L.hp).toBeGreaterThan(2000);
    expect((s.w as any).kteam.acd).toBeGreaterThan(ASSIST_CD - 1);
    s.tap('h'); s.step(10);
    expect(s.log('m:assist')).toBe(1);
  });

  it('assist do Kauã: Aú por trás do alvo do líder', () => {
    const s = makeSim('heroi', 'kaua'), z = s.zombie(170);
    s.P!.x = 60;
    s.tap('h'); s.step(40);
    expect(s.log('m:kaua.kAssist')).toBe(1);
    expect(s.P!.x).toBeGreaterThan(z.x);
    expect(z.hp).toBeLessThan(z.maxhp);
  });

  it('segurar H = troca líder ⇄ parceiro (o novo entra com o assist)', () => {
    const s = makeSim('heroi', 'kaua'); s.zombie(170);
    const A = s.L, B = s.P!;
    s.hold('h', 0.5); s.step(4);
    expect(s.w.fs[0]).toBe(B);
    expect(s.w.fs[1]).toBe(A);
    expect(B.slot).toBe(0);
    expect(s.log('m:troca')).toBe(1);
    expect(s.log('m:kaua.kAssist')).toBe(1);
    expect((s.w as any).kteam.acd).toBe(0); // troca não gasta o assist
    s.step(60);
    const b0 = s.log('m:kaua.kB1');
    s.tap('j'); s.step(4);
    expect(s.log('m:kaua.kB1')).toBe(b0 + 1); // agora o teclado dirige o Kauã
  });
});
