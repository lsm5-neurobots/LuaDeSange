// Atributos (força, vida, agilidade): pontos por nível, gastar/resetar, ficha do Hub e efeito REAL na luta.
import { describe, it, expect } from 'vitest';
import {
  ATTR_IDS, ATTRS, pontosTotais, pontosGastos, pontosLivres, gastarPonto, resetarPontos, resetCusto, ficha, fichaCom,
} from '../src/game/atributos';
import { buildExpedition, buildExpeditionCom, teamMember } from '../src/game/team';
import { DODGE, LMUL, SPD, VMAX, meleeBase } from '../src/expedition/fighter';
import { ATTR_EFEITO, ATTR_RESET_K, danoMulLutador, vidaMaxLutador } from '../src/data/balance';
import { danoPrincipal } from '../src/data/weapons';
import type { GameState } from '../src/game/state';
import type { TeamMember } from '../src/expedition/types';
import { fresh } from './helpers';

function save(): GameState {
  const s = fresh();
  s.hero = { nome: 'Zé' };
  s.heroLv = 6; // 5 pontos
  s.recs.push({ id: 'r1', tipo: 'capoeirista', skin: 'media', nome: 'Kel', lv: 3, xp: 0, nota: 'B' });
  return s;
}

/** Mundo/lutador mínimos pras fórmulas do motor (VMAX, LMUL, DODGE, SPD, meleeBase). */
function lutador(m: TeamMember, bonus = { vida: 1, dano: 1, esquiva: 0, loot: 1, cura: 1, dica: 0 }) {
  const w = { cfg: { bonus } } as any;
  const f = { m, fam: m.arma.familia, tier: m.arma.tier } as any;
  return { w, f };
}

describe('pontos de atributo', () => {
  it('exports e metadados', () => {
    expect(ATTR_IDS).toEqual(['forca', 'vida', 'agilidade']);
    for (const k of ATTR_IDS) {
      expect(ATTRS[k].nome).toBeTruthy();
      expect(ATTRS[k].max).toBeGreaterThan(0);
      expect(ATTRS[k].porPonto).toMatch(/%/);
    }
    expect(ATTRS.forca.porPonto).toBe('+4% dano');
  });
  it('1 ponto por nível acima do 1', () => {
    const s = save();
    expect(pontosTotais(s, 'hero')).toBe(5);
    expect(pontosTotais(s, 'r1')).toBe(2);
    expect(pontosTotais(s, 'fantasma')).toBe(0);
    s.heroLv = 1;
    expect(pontosTotais(s, 'hero')).toBe(0);
  });
  it('gastar: consome ponto livre; falha sem ponto, membro inexistente ou no máximo', () => {
    const s = save();
    expect(gastarPonto(s, 'r1', 'forca')).toBe(true);
    expect(gastarPonto(s, 'r1', 'vida')).toBe(true);
    expect(gastarPonto(s, 'r1', 'vida')).toBe(false); // sem ponto
    expect(s.atributos.r1).toEqual({ forca: 1, vida: 1 });
    expect(pontosGastos(s, 'r1')).toBe(2);
    expect(pontosLivres(s, 'r1')).toBe(0);
    expect(gastarPonto(s, 'fantasma', 'forca')).toBe(false);
    s.heroLv = 100;
    for (let i = 0; i < ATTRS.agilidade.max; i++) expect(gastarPonto(s, 'hero', 'agilidade')).toBe(true);
    expect(gastarPonto(s, 'hero', 'agilidade')).toBe(false); // no máximo
    expect(gastarPonto(s, 'hero', 'forca')).toBe(true);
  });
  it('resetar devolve todos os pontos e custa fichas (nível × ATTR_RESET_K)', () => {
    const s = save();
    expect(resetarPontos(s, 'hero')).toBe(false); // nada gasto
    gastarPonto(s, 'hero', 'forca'); gastarPonto(s, 'hero', 'agilidade');
    expect(pontosLivres(s, 'hero')).toBe(3);
    expect(resetCusto(s, 'hero')).toEqual({ fichas: ATTR_RESET_K * s.heroLv });
    s.res.fichas = 0;
    expect(resetarPontos(s, 'hero')).toBe(false); // sem fichas
    s.res.fichas = 100;
    expect(resetarPontos(s, 'hero')).toBe(true);
    expect(s.res.fichas).toBe(100 - ATTR_RESET_K * s.heroLv);
    expect(pontosLivres(s, 'hero')).toBe(5);
    expect(s.atributos.hero).toBeUndefined();
    expect(resetarPontos(s, 'fantasma')).toBe(false);
  });
});

describe('ficha do membro', () => {
  it('dados básicos e stats com a mesma fórmula do motor', () => {
    const s = save();
    const f = ficha(s, 'r1')!;
    expect(f).toMatchObject({ id: 'r1', nome: 'Kel', kind: 'rec', tipoNome: 'Capoeirista', lv: 3, nota: 'B', livres: 2, armaNome: 'Mãos nuas' });
    expect(f.attrs).toEqual({ forca: 0, vida: 0, agilidade: 0 });
    expect(f.xpProx).toBe(15 * 9); // xpToNext(3) = 15 × 3²
    const h = ficha(s, 'hero')!;
    expect(h).toMatchObject({ kind: 'hero', tipoNome: 'Sobrevivente', armaNome: 'Cassetete de borracha', velocidade: 1 });
    expect(h.nota).toBeUndefined();
    // a ficha usa o mesmo número que o motor (VMAX/LMUL/DODGE) com o time que sairia do Hub
    const cfg = buildExpedition(s);
    const { w, f: lf } = lutador(cfg.team[0], cfg.bonus);
    expect(h.vida).toBe(Math.round(VMAX(w, lf)));
    expect(h.dano).toBeCloseTo(meleeBase(w, lf), 1);
    expect(h.esquiva).toBeCloseTo(DODGE(w, lf), 3);
    expect(ficha(s, 'fantasma')).toBeNull();
  });
  it('fichaCom mostra o ganho de +1 sem gastar', () => {
    const s = save();
    const a = ficha(s, 'hero')!, b = fichaCom(s, 'hero', 'vida')!;
    expect(b.attrs.vida).toBe(1);
    expect(b.livres).toBe(a.livres - 1);
    expect(b.vida).toBe(Math.round(a.vida * (1 + ATTR_EFEITO.vida)));
    expect(pontosGastos(s, 'hero')).toBe(0);
    const c = fichaCom(s, 'hero', 'agilidade')!;
    expect(c.esquiva).toBeCloseTo(a.esquiva + ATTR_EFEITO.agiEsquiva, 3);
    expect(c.velocidade).toBeCloseTo(1 + ATTR_EFEITO.agiVel, 3);
    s.heroLv = 1; // sem ponto livre: prévia igual à ficha
    expect(fichaCom(s, 'hero', 'forca')!.attrs.forca).toBe(0);
  });
  it('dano da ficha segue arma, força da arma e nota', () => {
    const s = save();
    s.armas.push({ id: 'w-p', familia: 'pistola', tier: 'raro', nv: 3 });
    s.equip.r1 = 'w-p';
    const f = ficha(s, 'r1')!;
    expect(f.armaNome).toBe('Pistola com mira');
    expect(f.dano).toBeCloseTo(danoPrincipal('pistola', 'raro', 3) * danoMulLutador(3, 1.1), 1);
    expect(f.vida).toBe(Math.round(vidaMaxLutador(3, 1.1, 1)));
  });
});

describe('atributos valem na luta (TeamMember → fighter)', () => {
  it('teamMember leva os pontos e o motor multiplica vida, dano, esquiva e velocidade', () => {
    const s = save();
    const base = teamMember(s, 'hero')!;
    const b0 = lutador(base);
    gastarPonto(s, 'hero', 'forca'); gastarPonto(s, 'hero', 'forca');
    gastarPonto(s, 'hero', 'vida');
    gastarPonto(s, 'hero', 'agilidade'); gastarPonto(s, 'hero', 'agilidade');
    const m = teamMember(s, 'hero')!;
    expect(m.attrs).toEqual({ forca: 2, vida: 1, agilidade: 2 });
    const b1 = lutador(m);
    expect(VMAX(b1.w, b1.f)).toBeCloseTo(VMAX(b0.w, b0.f) * 1.05);
    expect(LMUL(b1.f)).toBeCloseTo(LMUL(b0.f) * 1.08);
    expect(meleeBase(b1.w, b1.f)).toBeCloseTo(meleeBase(b0.w, b0.f) * 1.08);
    expect(DODGE(b1.w, b1.f)).toBeCloseTo(DODGE(b0.w, b0.f) + 0.04);
    expect(SPD(b0.f)).toBe(1);
    expect(SPD(b1.f)).toBeCloseTo(1.03);
  });
  it('a expedição montada pelo Hub carrega os atributos de líder e parceiro', () => {
    const s = save();
    s.lider = 'r1'; s.parceiro = 'hero';
    gastarPonto(s, 'r1', 'vida');
    gastarPonto(s, 'hero', 'forca');
    const cfg = buildExpedition(s);
    expect(cfg.team.map((m) => m.id)).toEqual(['r1', 'hero']);
    expect(cfg.team[0].attrs).toEqual({ vida: 1 });
    expect(cfg.team[1].attrs).toEqual({ forca: 1 });
    expect(buildExpeditionCom(s, ['hero'], null).team[0].attrs).toEqual({ forca: 1 });
  });
});
