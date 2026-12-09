import { describe, it, expect } from 'vitest';
import { newGame } from '../src/game/state';
import { buildExpedition } from '../src/game/team';
import { applyExpedition } from '../src/game/rewards';
import { PRIMEIRA_FACIL } from '../src/data/balance';
import { fresh, result } from './helpers';

describe('onboarding', () => {
  it('save novo: herói como líder, sem parceiro nem pet, sem abrigo', () => {
    const s = newGame(1_000);
    expect(s).toMatchObject({ lider: 'hero', parceiro: null, petAtivo: null, recs: [], atributos: {} });
    expect(s).not.toHaveProperty('estruturas');
    expect(s).not.toHaveProperty('alojamento');
  });
  it('só a 1ª expedição é marcada como primeira (zumbis mais fracos)', () => {
    const s = newGame(1_000);
    s.hero = { nome: 'H' };
    expect(PRIMEIRA_FACIL).toBeLessThan(1);
    expect(buildExpedition(s).primeira).toBe(true);
    s.expedicoes = 1;
    expect(buildExpedition(s).primeira).toBe(false);
  });
  it('se a 1ª expedição cair, volta com todo o loot; as outras perdem metade', () => {
    const a = fresh(); a.expedicoes = 0;
    const ra = applyExpedition(a, result({ sucesso: false, primeira: true, loot: { fichas: 5 } }), () => 0.999);
    expect(ra.loot.fichas).toBe(5);
    const b = fresh(); b.expedicoes = 5;
    const rb = applyExpedition(b, result({ sucesso: false, loot: { fichas: 5 } }), () => 0.999);
    expect(rb.loot.fichas).toBe(2);
  });
});
