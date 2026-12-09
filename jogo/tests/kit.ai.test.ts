// IA do parceiro com kit (squadAi), anim substituta com aviso único, projéteis do kit (pistola do Herói) e luta
// do parceiro sozinho: escolhe golpes válidos do kit, nunca 3× seguidas, deixa o juggle do líder em paz.
import { describe, it, expect, vi } from 'vitest';
import { makeSim, fighterOf } from './kitSim';
import { aiClose } from '../src/expedition/ai/squadAi';
import { resolveAnim, kst, startMove, kitOf } from '../src/expedition/kit';
import { resolveKit } from '../src/data/elenco/resolve';
import { ELENCO } from '../src/data/elenco';
import { updateKitProj } from '../src/expedition/proj';

const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('IA do parceiro (squadAi)', () => {
  it('escolhe só golpes do kit que valem no alcance e nunca o mesmo 3× seguidas', () => {
    const s = makeSim('heroi', 'kaua'), T = s.zombie(165);
    const P = s.P!; P.x = 150;
    const seq: string[] = [];
    for (let i = 0; i < 300; i++) {
      kst(P).gap = 0; for (const k in kst(P).cd) kst(P).cd[k] = 0;
      const c = aiClose(s.w, P, T);
      if (c && c !== 'dodge') seq.push(c.key);
    }
    expect(seq.length).toBeGreaterThan(200);
    for (let i = 2; i < seq.length; i++) expect(seq[i] === seq[i - 1] && seq[i] === seq[i - 2]).toBe(false);
    const ids = new Set(seq);
    expect(ids.has('basic')).toBe(true);
    expect(ids.has('kUnique') || ids.has('kLaunch')).toBe(true);
    expect(ids.has('kSpRoda')).toBe(false); // sem Focus: nada de especial
  });

  it('respeita o intervalo entre golpes (não rouba a cena)', () => {
    const s = makeSim('heroi', 'graca'), T = s.zombie(165);
    s.P!.x = 150; kst(s.P!).gap = 0.3;
    expect(aiClose(s.w, s.P!, T)).toBeNull();
  });

  it('não bate no zumbi do juggle do líder com golpe comum', () => {
    const s = makeSim('heroi', 'kaua'), T = s.zombie(165, { air: { vz: 50, vx: 0, spin: 0, jug: true } as any, z: 40 });
    s.L.target = T; s.P!.x = 150;
    for (let i = 0; i < 100; i++) {
      kst(s.P!).gap = 0;
      const c = aiClose(s.w, s.P!, T);
      if (c && c !== 'dodge') expect(c.def.ai.use).toContain('juggleLider');
    }
  });

  it('parceiro luta sozinho pelo updateFighter: golpes do kit no log', () => {
    const s = makeSim('heroi', 'graca'); s.zombie(200);
    s.P!.x = 170;
    s.step(60 * 6);
    const k = Object.keys((s.w as any).mvLog ?? {}).filter((x) => x.startsWith('m:graca.'));
    expect(k.length).toBeGreaterThan(0);
  });
});

describe('anim substituta e projéteis', () => {
  it('anim que o rig não tem cai na base do slot e avisa uma vez só', () => {
    const s = makeSim('heroi');
    const f = fighterOf(s.w, 'damiao', 1);
    warn.mockClear();
    const def = { ...kitOf(f)!.specials[0], anim: 'spNaoFeitaAinda' };
    const a = resolveAnim(s.w, f, def), b = resolveAnim(s.w, f, def);
    expect(a.real).toBe(false);
    expect(a.an).toBe('special');
    expect(b.an).toBe('special');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('pistola do Herói: o 4º golpe solta um projétil do pool que acerta o zumbi', () => {
    const s = makeSim('heroi'), z = s.zombie(220);
    s.L.m.kit = resolveKit(ELENCO.heroi, 'pistola');
    const def = kitOf(s.L)!.basic[3];
    startMove(s.w, s.L, def, { idx: 3, fin: true });
    for (let i = 0; i < 60; i++) { s.step(1); updateKitProj(s.w, 1 / 60); }
    expect(s.log('e:projetil')).toBe(1);
    expect(z.hp).toBeLessThan(z.maxhp);
    expect(((s.w as any).kproj ?? []).length).toBe(1); // reaproveitado
  });
});
