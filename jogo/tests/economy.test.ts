// Economia: uma moeda (fichas) + recurso raro (fragmento lunar). Regras puras e o desenho dos preços (data/balance.ts).
import { describe, it, expect } from 'vitest';
import { canPay, pay, gain, scaleBag, addBags, descontoFichas, bagText } from '../src/game/economy';
import { RESOURCES, RES_HUD, RES_IDS, lootRes } from '../src/data/resources';
import { RES_INICIAL, LOOT_MAPA, MERCADO_PRECO, ARMA_BASE, CONQ_PREMIO, GOLPE_PRECO } from '../src/data/balance';
import { MAPS } from '../src/data/maps';
import { ZOMBIES } from '../src/data/zombies';
import { MARKET } from '../src/data/market';
import { CONQUISTAS } from '../src/data/conquistas';
import { GOLPE_IDS, golpeCusto } from '../src/data/golpes';
import { TIERS, recipe, forcaCusto, type WeaponFamily } from '../src/data/weapons';
import { fresh } from './helpers';

const FAMS: WeaponFamily[] = ['bastao', 'pistola', 'laser'];
const soMoedaNova = (b: object) => Object.keys(b).every((k) => k === 'fichas' || k === 'fragmento_lunar');

describe('economia', () => {
  it('save novo começa só com fichas e fragmento', () => {
    const s = fresh();
    expect(Object.keys(s.res).sort()).toEqual(['fichas', 'fragmento_lunar']);
    expect(s.res.fichas).toBe(RES_INICIAL.fichas);
    expect(s.res.fragmento_lunar).toBe(0);
  });
  it('canPay: suficiente, exato e insuficiente', () => {
    const s = fresh();
    s.res.fichas = 12;
    expect(canPay(s, { fichas: 12 })).toBe(true);
    expect(canPay(s, { fichas: 13 })).toBe(false);
    expect(canPay(s, {})).toBe(true);
    expect(canPay(s, { fichas: 1, fragmento_lunar: 1 })).toBe(false);
  });
  it('pay debita; sem saldo não altera nada', () => {
    const s = fresh();
    s.res.fichas = 20;
    expect(pay(s, { fichas: 5 })).toBe(true);
    expect(s.res.fichas).toBe(15);
    expect(pay(s, { fichas: 5, fragmento_lunar: 1 })).toBe(false);
    expect(s.res.fichas).toBe(15);
  });
  it('gain soma, arredonda e ignora recurso desconhecido', () => {
    const s = fresh();
    s.res.fichas = 0;
    gain(s, { fichas: 3, fragmento_lunar: 2 });
    gain(s, { fichas: 5 }, 1.5); // 7.5 -> 8
    gain(s, { sucata: 99 } as any);
    expect(s.res).toEqual({ fichas: 11, fragmento_lunar: 2 });
  });
  it('scaleBag/addBags não mutam; descontoFichas não mexe no fragmento', () => {
    const b = { fichas: 5, fragmento_lunar: 1 };
    expect(scaleBag(b, 0.5)).toEqual({ fichas: 3, fragmento_lunar: 1 });
    expect(scaleBag(b, -2)).toEqual({ fichas: 0, fragmento_lunar: 0 });
    expect(addBags(b, { fichas: 2 })).toEqual({ fichas: 7, fragmento_lunar: 1 });
    expect(descontoFichas({ fichas: 100, fragmento_lunar: 2 }, 0.85)).toEqual({ fichas: 85, fragmento_lunar: 2 });
    expect(b).toEqual({ fichas: 5, fragmento_lunar: 1 });
  });
  it('bagText em português, com o que falta em <em>', () => {
    expect(bagText({ fichas: 1 })).toBe('1 ficha');
    expect(bagText({ fichas: 12, fragmento_lunar: 2 })).toBe('12 fichas · 2 fragmentos lunares');
    expect(bagText({ fichas: 12 }, { fichas: 3 })).toBe('<em>12 fichas</em>');
  });
});

describe('economia · desenho (nenhum recurso antigo sobrou)', () => {
  it('só existem 2 recursos e os 2 aparecem no topo', () => {
    expect(RES_IDS).toEqual(['fichas', 'fragmento_lunar']);
    expect(RES_HUD).toEqual(['fichas', 'fragmento_lunar']);
    expect(RESOURCES.fichas.nome).toBe('Fichas');
  });
  it('qualquer item de vasculhar vira fichas; fragmento continua fragmento', () => {
    for (const it of ['sucata', 'madeira', 'lata', 'açaí', 'xyz']) expect(lootRes(it)).toBe('fichas');
    expect(lootRes('fragmento_lunar')).toBe('fragmento_lunar');
  });
  it('loot, drops, preços e prêmios só usam fichas/fragmento', () => {
    for (const id of Object.keys(MAPS)) {
      const L = LOOT_MAPA[id];
      expect(L, id).toBeDefined();
      for (const b of [L.porArena, L.vitoria, L.miniBoss]) expect(soMoedaNova(b), id).toBe(true);
    }
    for (const z of Object.values(ZOMBIES)) expect(soMoedaNova(z.drop ?? {}), z.nome).toBe(true);
    for (const m of MARKET) expect(soMoedaNova(m.preco), m.id).toBe(true);
    for (const c of CONQUISTAS) expect(soMoedaNova(c.premio), c.id).toBe(true);
    for (const g of GOLPE_IDS) for (let n = 1; n <= 5; n++) expect(soMoedaNova(golpeCusto(g, n))).toBe(true);
    for (const f of FAMS) for (const t of TIERS) expect(soMoedaNova(recipe(f, t).custo)).toBe(true);
    for (const f of FAMS) for (let nv = 1; nv < 10; nv++) expect(soMoedaNova(forcaCusto(f, 'lunar', nv))).toBe(true);
  });
  it('loot cresce de mapa em mapa (porArena e vitória)', () => {
    const ids = ['marco_zero', 'olinda', 'pelourinho', 'veropeso', 'lapa', 'amazonia', 'pantanal'];
    for (let i = 1; i < ids.length; i++) {
      expect(LOOT_MAPA[ids[i]].porArena.fichas!).toBeGreaterThan(LOOT_MAPA[ids[i - 1]].porArena.fichas!);
      expect(LOOT_MAPA[ids[i]].vitoria.fichas!).toBeGreaterThan(LOOT_MAPA[ids[i - 1]].vitoria.fichas!);
    }
  });
  it('preços em escada: famílias, raridades, golpes e prêmios', () => {
    expect(ARMA_BASE.bastao).toBeLessThan(ARMA_BASE.pistola);
    expect(ARMA_BASE.pistola).toBeLessThan(ARMA_BASE.laser);
    for (const f of FAMS) for (let i = 1; i < TIERS.length; i++) expect(recipe(f, TIERS[i]).custo.fichas!).toBeGreaterThan(recipe(f, TIERS[i - 1]).custo.fichas!);
    for (const f of FAMS) expect(recipe(f, 'lunar').custo.fragmento_lunar).toBeGreaterThan(0);
    expect(golpeCusto('meia_lua', 3)).toEqual({ fichas: GOLPE_PRECO.meia_lua.fichas * 3 });
    expect(golpeCusto('meia_lua', 5).fragmento_lunar).toBe(2);
    expect(golpeCusto('corte_lunar', 1).fragmento_lunar).toBe(1);
    expect(CONQ_PREMIO[2].fichas!).toBeGreaterThan(CONQ_PREMIO[0].fichas!);
    // o 1º kit cabe no bolso de um save novo
    expect(MERCADO_PRECO.kit_cura.fichas!).toBeLessThanOrEqual(RES_INICIAL.fichas!);
  });
});
