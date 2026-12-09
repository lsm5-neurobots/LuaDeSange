// Lua de Sangue (LUA-01): expedição iniciada das 18:00 às 23:59 (hora local) = mapa em modo lua, mais formas e mais recompensa.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { FORMA_CHANCE, FURIA_HP, LUA_LOOT_MUL, LUA_XP_MUL, formaPorSorteio, type FormaComum } from '../src/data/balance';
import { formFor } from '../src/expedition/combat';
import { makeRng } from '../src/core/rng';
import { buildExpeditionCom } from '../src/game/team';
import { applyExpedition } from '../src/game/rewards';
import type { World } from '../src/expedition/world';
import { fresh, result } from './helpers';

/** instante na hora LOCAL (vale em qualquer fuso) */
const L = (h: number, m = 0, s = 0, ms = 0, dia = 26) => new Date(2026, 10, dia, h, m, s, ms).getTime();

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

function contar(lua: boolean, n: number, seed: number): Record<FormaComum, number> {
  const r = makeRng(seed), out: Record<FormaComum, number> = { comum: 0, enluarado: 0, plenilunar: 0 };
  for (let i = 0; i < n; i++) out[formaPorSorteio(lua, r())]++;
  return out;
}

describe('expedição começa em Lua de Sangue pela hora local de saída', () => {
  const cfgAs = (ms: number) => { vi.useFakeTimers(); vi.setSystemTime(ms); return buildExpeditionCom(fresh(), ['hero'], null, 'marco_zero'); };
  it('17:59 → normal · 18:00 e 23:59 → lua · 00:00 → normal', () => {
    expect(cfgAs(L(17, 59, 59, 999)).lua).toBe(false);
    expect(cfgAs(L(18, 0)).lua).toBe(true);
    expect(cfgAs(L(23, 59, 59)).lua).toBe(true);
    expect(cfgAs(L(0, 0, 0, 0, 27)).lua).toBe(false);
  });
  it('opts.lua continua forçando (testes/debug)', () => {
    vi.useFakeTimers(); vi.setSystemTime(L(10, 0));
    expect(buildExpeditionCom(fresh(), ['hero'], null, 'marco_zero', { lua: true }).lua).toBe(true);
  });
});

describe('formas dos zumbis comuns (data/balance.FORMA_CHANCE)', () => {
  it('chances somam 1 e a lua tem muito mais variações', () => {
    for (const k of ['normal', 'lua'] as const) {
      const c = FORMA_CHANCE[k];
      expect(c.comum + c.enluarado + c.plenilunar).toBeCloseTo(1, 9);
    }
    expect(FORMA_CHANCE.lua.enluarado).toBeGreaterThan(FORMA_CHANCE.normal.enluarado * 4);
    expect(FORMA_CHANCE.lua.plenilunar).toBeGreaterThan(FORMA_CHANCE.normal.plenilunar * 5);
  });
  it('fronteiras do sorteio', () => {
    expect(formaPorSorteio(false, 0)).toBe('enluarado');
    expect(formaPorSorteio(false, 0.0799)).toBe('enluarado');
    expect(formaPorSorteio(false, 0.08)).toBe('plenilunar');
    expect(formaPorSorteio(false, 0.1)).toBe('comum');
    expect(formaPorSorteio(true, 0.41)).toBe('enluarado');
    expect(formaPorSorteio(true, 0.5)).toBe('plenilunar');
    expect(formaPorSorteio(true, 0.61)).toBe('comum');
  });
  it('distribuição com a seed: normal ~90/8/2, lua ~40/42/18', () => {
    const N = 20000, n = contar(false, N, 42), l = contar(true, N, 42);
    expect(n.comum / N).toBeCloseTo(0.9, 1);
    expect(n.enluarado / N).toBeCloseTo(0.08, 1);
    expect(l.comum / N).toBeCloseTo(0.4, 1);
    expect(l.enluarado / N).toBeCloseTo(0.42, 1);
    expect(l.plenilunar / N).toBeCloseTo(0.18, 1);
    expect(l.enluarado + l.plenilunar).toBeGreaterThan(5 * (n.enluarado + n.plenilunar));
  });
  it('determinístico: mesma seed, mesma sequência', () => {
    expect(contar(true, 500, 7)).toEqual(contar(true, 500, 7));
  });
  it('formFor segue o modo do mundo e o Math.random semeado; chefe é sempre normal', () => {
    const w = (mode: string) => ({ mode, zk: { errante: { boss: undefined }, rei: { boss: 'chefe' } } }) as unknown as World;
    const roda = (mode: string) => {
      const r = makeRng(99); vi.spyOn(Math, 'random').mockImplementation(r);
      const out: Record<string, number> = {};
      for (let i = 0; i < 4000; i++) { const f = formFor(w(mode), 'errante' as never); out[f] = (out[f] ?? 0) + 1; }
      vi.restoreAllMocks();
      return out;
    };
    const dia = roda('tarde'), lua = roda('lua');
    expect((lua.enluarado ?? 0) + (lua.plenilunar ?? 0)).toBeGreaterThan(2000);
    expect((dia.enluarado ?? 0) + (dia.plenilunar ?? 0)).toBeLessThan(600);
    expect(roda('lua')).toEqual(lua);
    expect(formFor(w('lua'), 'rei' as never)).toBe('normal');
  });
});

describe('fúria e recompensa', () => {
  it('chefe entra em fúria mais cedo na lua; lua paga mais XP e loot', () => {
    expect(FURIA_HP.lua).toBeGreaterThan(FURIA_HP.normal);
    expect(LUA_LOOT_MUL).toBeGreaterThan(1);
    expect(LUA_XP_MUL).toBeGreaterThan(1);
  });
  it('applyExpedition aplica LUA_XP_MUL', () => {
    const a = applyExpedition(fresh(), result({ lua: false })), b = applyExpedition(fresh(), result({ lua: true }));
    expect(b.xp).toBe(Math.round(a.xp * LUA_XP_MUL));
  });
});
