// Balanceamento (jogador típico de tools/balanceSim.ts: só expedições manuais, sem idle; 50 min de jogo por dia).
// Roda poucas sementes e poucos dias pra ficar rápido; a tabela completa sai de `npx vite-node tools/balance.ts`.
// Metas da economia de fichas (data/balance.ts): Marco Zero em ~8–15 expedições e até ~3 h de jogo, a 1ª saída não
// vence, e toda volta ao Hub tem algo pra comprar.
import { describe, it, expect } from 'vitest';
import { correr, med } from '../tools/balanceSim';
import { ameaca } from '../src/data/balance';

describe('balanceamento · jogador típico', () => {
  const runs = [0, 1, 2, 3].map((i) => correr(1000 + i * 7919, 4));

  it('1ª expedição alcança pelo menos a área 2 (mediana)', () => {
    expect(med(runs.map((r) => r.primeira))).toBeGreaterThanOrEqual(2);
  });

  it('Marco Zero: a 1ª saída não vence; o jogador típico vence em 6–16 expedições e até ~3 h', () => {
    for (const r of runs) expect(r.chefeExp.marco_zero ?? 99).toBeGreaterThan(1);
    const ex = runs.map((r) => r.chefeExp.marco_zero ?? 99), h = runs.map((r) => r.chefeH.marco_zero ?? 99);
    expect(med(ex)).toBeGreaterThanOrEqual(6);
    expect(med(ex)).toBeLessThanOrEqual(16);
    expect(med(h)).toBeLessThanOrEqual(3.2);
  });

  it('economia: quase toda volta ao Hub compra algo e as fichas não empilham à toa', () => {
    for (const r of runs) expect(r.comprou / r.voltas).toBeGreaterThanOrEqual(0.85);
    for (const r of runs) expect(r.gasto / Math.max(1, r.ganho)).toBeGreaterThan(0.5);
    expect(med(runs.flatMap((r) => r.saldo))).toBeLessThan(400);
  });

  it('antes do chefe, a área típica e o poder do squad sobem dia a dia', () => {
    // rota curta (7 áreas): a área típica já passa de 5 no dia 1 e satura perto do teto, então só o dia 4 supera o dia 1
    const tip = [0, 1, 2, 3].map((d) => med(runs.map((r) => r.linhas[d].tipica)));
    expect(tip[1]).toBeGreaterThanOrEqual(tip[0]);
    expect(tip[2]).toBeGreaterThanOrEqual(tip[1]);
    expect(tip[3]).toBeGreaterThan(tip[0]);
    const P = [0, 3].map((d) => med(runs.map((r) => r.linhas[d].P)));
    expect(P[1]).toBeGreaterThan(P[0]);
  });

  it('a dificuldade cresce pelo mapa e pela arena, não pelos dias', () => {
    expect(ameaca('marco_zero', 5)).toBeGreaterThan(ameaca('marco_zero', 0));
    expect(ameaca('olinda', 0)).toBeGreaterThan(ameaca('marco_zero', 0));
    expect(ameaca('veropeso', 0)).toBeGreaterThan(ameaca('pelourinho', 0));
    expect(ameaca('lapa', 0)).toBeGreaterThan(ameaca('veropeso', 0));
  });
});
