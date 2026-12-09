import { describe, it, expect } from 'vitest';
import { fresh, result } from './helpers';
import { buy, buyBlock, itemCount, marketList, takeItems, returnItems, precoDe } from '../src/game/market';
import { MARKET } from '../src/data/market';
import { MERCADO_PRECO } from '../src/data/balance';
import { applyExpedition } from '../src/game/rewards';

describe('mercado', () => {
  it('compra item com fichas e guarda no inventário', () => {
    const s = fresh(); s.res.fichas = 50;
    expect(buy(s, 'kit_cura')).toBe(true);
    expect(itemCount(s, 'kit_cura')).toBe(1);
    expect(s.res.fichas).toBe(50 - MERCADO_PRECO.kit_cura.fichas!);
  });
  it('agricultor na equipe: mercado 15% mais barato (só fichas)', () => {
    const s = fresh(); s.res.fichas = 500;
    const kit = MARKET.find((m) => m.id === 'kit_cura')!;
    expect(precoDe(s, kit)).toEqual(MERCADO_PRECO.kit_cura);
    s.recs.push({ id: 'a', tipo: 'agricultor', skin: 'media', nome: 'A', lv: 1, xp: 0 });
    expect(precoDe(s, kit).fichas).toBe(Math.round(MERCADO_PRECO.kit_cura.fichas! * 0.85));
  });
  it('planta: libera depois do Marco Zero e vira 1 projeto da família', () => {
    const s = fresh(); s.res.fichas = 500;
    expect(buyBlock(s, 'planta_pistola')).toBe('indisponível');
    s.vencidos = ['marco_zero'];
    expect(marketList(s).some((m) => m.id === 'planta_laser')).toBe(false); // laser só depois de Olinda
    expect(buy(s, 'planta_pistola')).toBe(true);
    expect(s.projetosQtd.pistola).toBe(1);
    expect(s.projetos).toContain('pistola');
    expect(s.res.fichas).toBe(500 - MERCADO_PRECO.planta_pistola.fichas!);
  });
  it('bloqueia sem fichas', () => {
    const s = fresh(); s.res.fichas = 0;
    expect(buyBlock(s, 'kit_cura')).toBe('recursos');
    expect(buy(s, 'kit_cura')).toBe(false);
  });
  it('arma comprada entra no arsenal como comum', () => {
    const s = fresh(); s.res.fichas = 100;
    const n = s.armas.length;
    expect(buy(s, 'arma_bastao')).toBe(true);
    expect(s.armas.length).toBe(n + 1);
    expect(s.armas[s.armas.length - 1].tier).toBe('comum');
  });
  it('itens que pedem mapa vencido ficam escondidos', () => {
    const s = fresh();
    expect(marketList(s).some((m) => m.id === 'arma_laser')).toBe(false);
    s.vencidos = ['marco_zero'];
    expect(marketList(s).some((m) => m.id === 'arma_laser')).toBe(true);
  });
  it('levar e devolver itens da expedição', () => {
    const s = fresh(); s.itens = { kit_cura: 2, presente: 3 };
    const got = takeItems(s, { kit_cura: 5, presente: 1 });
    expect(got).toEqual({ kit_cura: 2, presente: 1 });
    expect(itemCount(s, 'kit_cura')).toBe(0);
    returnItems(s, { kit_cura: 1 });
    expect(itemCount(s, 'kit_cura')).toBe(1);
  });
  it('mercado não vende mais chave de baú', () => {
    expect(MARKET.some((m) => /^chave/.test(m.id))).toBe(false);
  });
  it('o que sobrou volta ao inventário no resultado', () => {
    const s = fresh(); s.hero = { nome: 'H' } as any;
    applyExpedition(s, result({ itensSobra: { kit_cura: 2 } } as any));
    expect(itemCount(s, 'kit_cura')).toBe(2);
  });
});
