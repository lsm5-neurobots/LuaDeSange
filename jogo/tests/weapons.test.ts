import { describe, it, expect } from 'vitest';
import {
  craftBlock, craft, equip, equipped, craftCost, bestOwned, tierCap, forcaCap, upgradeBlock, upgradeTier, upgradeCost,
  forjaBlock, forja, forjaCost, addFoundWeapon, addProjeto, MAX_COPIAS, nextTierOf, oficinaLv,
} from '../src/game/weapons';
import type { GameState } from '../src/game/state';
import { recipe, forcaMult, PROJETOS_TIER, FORCA_MAX } from '../src/data/weapons';
import { fresh, rich } from './helpers';

/** Oficina no nível nv (sem abrigo: 1 + mapas vencidos). */
const MAPAS = ['marco_zero', 'olinda', 'pelourinho', 'veropeso', 'lapa', 'amazonia', 'pantanal'];
function setOficina(s: GameState, nv: number): void { s.vencidos = MAPAS.slice(0, Math.max(0, nv - 1)); }

describe('oficina: fabricar (só comum)', () => {
  it('craftBlock: oficina, projeto, recursos e cópias', () => {
    const s = rich(fresh());
    expect(craftBlock(s, 'pistola')).toBe('projeto'); // oficina nv 1 já fabrica o bastão comum
    s.projetos.push('laser');
    expect(craftBlock(s, 'laser')).toBe('serralheria'); // laser pede oficina 3
    setOficina(s, 5);
    expect(craftBlock(s, 'pistola')).toBe('projeto');
    s.projetos.push('pistola');
    expect(craftBlock(s, 'pistola')).toBeNull();
    expect(craftBlock(s, 'bastao')).toBeNull(); // tem 1, cabe mais 1
    craft(s, 'bastao');
    expect(craftBlock(s, 'bastao')).toBe('max');
    const p = fresh(); setOficina(p, 5); p.res.fichas = 0;
    expect(craftBlock(p, 'bastao')).toBe('recursos');
  });
  it('craft cria arma comum força 1, cobra e não mexe no equipado', () => {
    const s = fresh();
    setOficina(s, 1);
    s.res.fichas = 100;
    const custo = craftCost(s, 'bastao', 'comum');
    const it = craft(s, 'bastao')!;
    expect(it.tier).toBe('comum');
    expect(it.nv).toBe(1);
    expect(s.armas).toHaveLength(2);
    expect(s.equip.hero).toBe('w-inicial');
    expect(s.res.fichas).toBe(100 - (custo.fichas ?? 0));
  });
  it('oficina sobe com os mapas vencidos (1..5)', () => {
    const s = fresh();
    expect(oficinaLv(s)).toBe(1);
    s.vencidos = ['marco_zero'];
    expect(oficinaLv(s)).toBe(2);
    setOficina(s, 9);
    expect(oficinaLv(s)).toBe(5);
    const h = fresh();
    h.heroLv = 4; expect(oficinaLv(h)).toBe(2); // ou pelo nível do herói (o maior dos dois)
    h.heroLv = 13; expect(oficinaLv(h)).toBe(5);
  });
  it('craft bloqueado retorna null e não cobra', () => {
    const s = fresh();
    s.res.fichas = 0;
    const antes = { ...s.res };
    expect(craft(s, 'bastao')).toBeNull();
    expect(s.res).toEqual(antes);
  });
});

describe('oficina: evoluir raridade com projetos', () => {
  it('tierCap segue o nível da oficina', () => {
    const s = fresh();
    expect(tierCap(s, 'bastao')).toBe('comum');
    expect(tierCap(s, 'laser')).toBeNull();
    setOficina(s, recipe('bastao', 'incomum').serralheria);
    expect(tierCap(s, 'bastao')).toBe('incomum');
    setOficina(s, 5);
    expect(tierCap(s, 'bastao')).toBe('lunar');
    expect(tierCap(s, 'laser')).toBe('lunar');
  });
  it('upgradeBlock: oficina → projeto → recursos → livre', () => {
    const s = rich(fresh());
    setOficina(s, recipe('bastao', 'incomum').serralheria - 1);
    expect(upgradeBlock(s, 'w-inicial')).toBe('serralheria');
    setOficina(s, 5);
    expect(upgradeBlock(s, 'w-inicial')).toBe('projeto');
    addProjeto(s, 'bastao', PROJETOS_TIER.incomum);
    expect(upgradeBlock(s, 'w-inicial')).toBeNull();
    const p = fresh(); setOficina(p, 5); addProjeto(p, 'bastao', 5); p.res.fichas = 0;
    expect(upgradeBlock(p, 'w-inicial')).toBe('recursos');
  });
  it('upgradeTier mantém id/equipamento, gasta projetos e recursos, para no lunar', () => {
    const s = rich(fresh());
    setOficina(s, 5);
    addProjeto(s, 'bastao', 7); // incomum 1 + raro 2 + lunar 4
    const custo = upgradeCost(s, s.armas[0]);
    const antes = s.res.fichas;
    const w = upgradeTier(s, 'w-inicial')!;
    expect(w.id).toBe('w-inicial');
    expect(w.tier).toBe('incomum');
    expect(s.equip.hero).toBe('w-inicial');
    expect(s.projetosQtd.bastao).toBe(6);
    expect(s.res.fichas).toBe(antes - (custo.fichas ?? 0));
    upgradeTier(s, 'w-inicial'); // raro (−2)
    upgradeTier(s, 'w-inicial'); // lunar (−4)
    expect(w.tier).toBe('lunar');
    expect(s.projetosQtd.bastao).toBe(0);
    expect(nextTierOf(w)).toBeNull();
    expect(upgradeBlock(s, 'w-inicial')).toBe('max');
    expect(upgradeTier(s, 'w-inicial')).toBeNull();
  });
});

describe('oficina: forjar força', () => {
  it('forcaCap = nível da oficina + 1 (máx 5 fora da forja lunar)', () => {
    const s = fresh();
    expect(forcaCap(s)).toBe(2);
    setOficina(s, 2);
    expect(forcaCap(s)).toBe(3);
    setOficina(s, 5);
    expect(forcaCap(s)).toBe(5);
  });
  it('forja sobe a força até o teto da oficina e cobra', () => {
    const s = rich(fresh());
    setOficina(s, 1);
    const c = forjaCost(s, s.armas[0]), antes = s.res.fichas;
    expect(forja(s, 'w-inicial')!.nv).toBe(2);
    expect(s.res.fichas).toBe(antes - (c.fichas ?? 0));
    expect(forjaBlock(s, 'w-inicial')).toBe('serralheria');
    setOficina(s, 5);
    forja(s, 'w-inicial'); forja(s, 'w-inicial'); forja(s, 'w-inicial');
    expect(s.armas[0].nv).toBe(5);
    expect(forjaBlock(s, 'w-inicial')).toBe('lunar'); // ★6+ só com a arma lunar
  });
  it('forja lunar: arma lunar com Oficina nv 5 vai de ★5 a ★10, cobrando fragmentos', () => {
    const s = rich(fresh());
    s.armas[0] = { id: 'w-inicial', familia: 'laser', tier: 'lunar', nv: 5 };
    s.res.fichas = 5000; // forja lunar: FORJA_LUNAR × k fichas (4500 no total)
    setOficina(s, 4);
    expect(forcaCap(s, s.armas[0])).toBe(5);
    expect(forjaBlock(s, 'w-inicial')).toBe('serralheria');
    setOficina(s, 5);
    expect(forcaCap(s, s.armas[0])).toBe(FORCA_MAX);
    expect(forjaCost(s, s.armas[0]).fragmento_lunar).toBe(1);
    const frag = s.res.fragmento_lunar;
    for (let i = 0; i < 5; i++) forja(s, 'w-inicial');
    expect(s.armas[0].nv).toBe(10);
    expect(frag - s.res.fragmento_lunar).toBe(1 + 1 + 2 + 2 + 3);
    expect(forjaBlock(s, 'w-inicial')).toBe('max');
    expect(forcaMult(10)).toBeCloseTo(1.98);
  });
  it('forcaMult cresce com o nível', () => {
    expect(forcaMult(undefined)).toBe(1);
    expect(forcaMult(3)).toBeGreaterThan(forcaMult(2));
    expect(forcaMult(99)).toBe(forcaMult(FORCA_MAX));
    expect(forcaMult(5)).toBeCloseTo(1.48);
  });
});

describe('armas achadas e equipar', () => {
  it('addFoundWeapon: sempre comum; acima do limite vira projeto', () => {
    const s = fresh();
    const a = addFoundWeapon(s, 'pistola')!;
    expect(a.tier).toBe('comum');
    expect(s.projetos).toContain('pistola');
    addFoundWeapon(s, 'pistola');
    expect(s.armas.filter((w) => w.familia === 'pistola')).toHaveLength(MAX_COPIAS);
    expect(addFoundWeapon(s, 'pistola')).toBeNull();
    expect(s.projetosQtd.pistola).toBe(1);
  });
  it('bestOwned pega a maior raridade', () => {
    const s = fresh();
    s.armas.push({ id: 'r', familia: 'bastao', tier: 'raro' });
    expect(bestOwned(s, 'bastao')!.id).toBe('r');
  });
  it('serralheiro reduz o custo', () => {
    const s = fresh();
    const base = craftCost(s, 'bastao', 'incomum');
    s.recs.push({ id: 'r', tipo: 'serralheiro', skin: 'media', nome: 'S', lv: 1, xp: 0 });
    const desc = craftCost(s, 'bastao', 'incomum');
    expect(desc.fichas!).toBeLessThan(base.fichas!);
  });
  it('pedreira barateia só a forja; fragmento lunar nunca tem desconto', () => {
    const s = fresh();
    const base = forjaCost(s, s.armas[0]);
    s.recs.push({ id: 'p', tipo: 'pedreira', skin: 'media', nome: 'P', lv: 1, xp: 0 });
    expect(forjaCost(s, s.armas[0]).fichas!).toBeLessThan(base.fichas!);
    expect(craftCost(s, 'bastao', 'incomum')).toEqual(craftCost(fresh(), 'bastao', 'incomum'));
    s.recs.push({ id: 'r', tipo: 'serralheiro', skin: 'media', nome: 'S', lv: 1, xp: 0 });
    expect(craftCost(s, 'laser', 'lunar').fragmento_lunar).toBe(recipe('laser', 'lunar').custo.fragmento_lunar);
  });
  it('equip: atribui, ignora arma inexistente e move de dono', () => {
    const s = fresh();
    s.armas.push({ id: 'x', familia: 'bastao', tier: 'raro' });
    equip(s, 'r1', 'inexistente');
    expect(s.equip.r1).toBeUndefined();
    equip(s, 'r1', 'x');
    expect(s.equip.r1).toBe('x');
    equip(s, 'hero', 'x');
    expect(s.equip.hero).toBe('x');
    expect(s.equip.r1).toBeUndefined();
  });
  it('equipped devolve arma ou a mão padrão', () => {
    const s = fresh();
    expect(equipped(s, 'hero').id).toBe('w-inicial');
    expect(equipped(s, 'ninguem').id).toBe('mao');
  });
});
