// Montagem da expedição a partir do Hub: líder no slot 0, parceiro IA, pet, sempre manual, sem bônus de abrigo.
import { describe, it, expect } from 'vitest';
import { buildExpedition, buildExpeditionCom, timeDoHub, bonusExpedicao, membroExiste } from '../src/game/team';
import { novoCharSave } from '../src/game/elenco';
import type { GameState } from '../src/game/state';
import { fresh } from './helpers';

function save(): GameState {
  const s = fresh();
  s.hero = { nome: 'Zé' };
  s.expedicoes = 4;
  s.recs.push({ id: 'r1', tipo: 'enfermeira', skin: 'media', nome: 'Cida', lv: 2, xp: 0, nota: 'E' });
  s.recs.push({ id: 'r2', tipo: 'vigia', skin: 'media', nome: 'Biu', lv: 5, xp: 0, nota: 'C' });
  s.pets.push({ id: 'p1', tipo: 'capivara', variante: '', nome: 'Mexerica', nota: 'C' });
  return s;
}

describe('buildExpedition (Hub)', () => {
  it('padrão: herói sozinho, manual, sem pet', () => {
    const cfg = buildExpedition(save(), 'marco_zero', { lua: false });
    expect(cfg.team.map((m) => m.id)).toEqual(['hero']);
    expect(cfg.manual).toBe(true);
    expect(cfg.pet).toBeNull();
    expect(cfg.lua).toBe(false);
    expect(cfg.bonus).toEqual({ vida: 1, dano: 1, esquiva: 0, loot: 1, cura: 1, dica: 0 });
  });
  it('líder sempre no slot 0, parceiro no 1, pet ativo junto', () => {
    const s = save();
    s.lider = 'r2'; s.parceiro = 'r1'; s.petAtivo = 'p1';
    const cfg = buildExpedition(s, 'olinda', { lua: true });
    expect(cfg.mapId).toBe('olinda');
    expect(cfg.team.map((m) => m.id)).toEqual(['r2', 'r1']);
    expect(cfg.pet).toMatchObject({ tipo: 'capivara', nome: 'Mexerica' });
    expect(cfg.bonus.vida).toBeCloseTo(1.15);
    expect(cfg.bonus.cura).toBeCloseTo(1.5); // enfermeira no time
    expect(cfg.lua).toBe(true);
    expect(cfg.manual).toBe(true);
  });
  it('escolhas inválidas caem no padrão (líder herói, sem parceiro repetido/inexistente, sem pet fantasma)', () => {
    const s = save();
    s.lider = 'sumiu'; s.parceiro = 'hero'; s.petAtivo = 'nada';
    expect(timeDoHub(s)).toEqual(['hero']);
    expect(buildExpedition(s).pet).toBeNull();
    s.lider = 'r1'; s.parceiro = 'r1';
    expect(timeDoHub(s)).toEqual(['r1']);
  });
  it('recruta só pelo chefe: sem encontro de recruta no caminho; o pendente do mapa vem em cfg.recruta (com pity)', () => {
    const s = save(); s.expedicoes = 0;
    s.recrutaPity = { marco_zero: 2 };
    const cfg = buildExpedition(s, 'marco_zero', { lua: false });
    expect((cfg.encontros ?? []).some((e) => e.kind === 'rec')).toBe(false);
    expect(cfg.recruta?.charId).toBe('kaua'); // Graça (enfermeira) já está no elenco; o Kauã é o próximo do Marco Zero
    expect(cfg.recruta?.falhas).toBe(2);
    expect(cfg.recruta?.membro.kit).toBeTruthy();
    expect(cfg.team.some((m) => m.id === cfg.recruta?.membro.id)).toBe(false);
  });
  it('líder/parceiro por CharId uniforme: Dandara (só no elenco) não cai no herói', () => {
    const s = save() as GameState & { elenco: Record<string, unknown> };
    s.elenco = { ...(s.elenco ?? {}), dandara: novoCharSave('dandara') };
    s.lider = 'dandara'; s.parceiro = 'heroi';
    expect(membroExiste(s, 'dandara')).toBe(true);
    expect(timeDoHub(s)).toEqual(['dandara', 'heroi']);
    const cfg = buildExpedition(s, 'marco_zero', { lua: false });
    expect(cfg.team.map((m) => m.charId)).toEqual(['dandara', 'heroi']);
  });
  it('variante explícita respeita a ordem e corta em 2', () => {
    const cfg = buildExpeditionCom(save(), ['r1', 'hero', 'r2'], 'p1', 'marco_zero', { lua: false });
    expect(cfg.team.map((m) => m.id)).toEqual(['r1', 'hero']);
    expect(cfg.manual).toBe(true);
  });
  it('capoeirista na equipe dá +10% esquiva mesmo fora do time', () => {
    const s = save();
    s.recs.push({ id: 'r3', tipo: 'capoeirista', skin: 'media', nome: 'Kel', lv: 1, xp: 0 });
    expect(bonusExpedicao(s, ['hero'], null).esquiva).toBeCloseTo(0.1);
  });
});
