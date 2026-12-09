// Recrutamento no mapa (sem abrigo): nota E fixa, chance de aparecer, recusa e nomes. Recrutado sempre entra em recs.
import { describe, it, expect } from 'vitest';
import { NOTA_INICIAL } from '../src/data/grades';
import { NOMES_F, NOMES_M, NOMES_PET, RECRUITS, nomesDe, type RecruitType } from '../src/data/recruits';
import {
  applyEncounters, encounterOdds, planEncounters, choiceLines, thanksLines, ENCOUNTER_CHANCE, ENCOUNTER_CHANCE_LUA, PET_SHARE,
  type EncounterOutcome, type EncounterPlan,
} from '../src/game/encounters';
import { migrate, type Recruit, type Pet } from '../src/game/state';
import { MAPS } from '../src/data/maps';
import { makeRng } from '../src/core/rng';
import { fresh } from './helpers';

const MZ = MAPS.marco_zero;
const rec = (id: string, over: Partial<Recruit> = {}): Recruit => ({ id, tipo: 'vigia', skin: 'media', nome: id, lv: 1, xp: 0, nota: 'E', ...over });
const pet = (id: string, over: Partial<Pet> = {}): Pet => ({ id, tipo: 'gato', variante: '', nome: id, nota: 'E', ...over });

describe('nota E fixa no recrutamento', () => {
  it('todo encontro (recruta e pet) chega com nota E, em qualquer mapa, com ou sem Lua', () => {
    expect(NOTA_INICIAL).toBe('E');
    for (const m of Object.values(MAPS)) for (const lua of [false, true]) for (let seed = 1; seed <= 15; seed++) {
      const s = fresh(); s.expedicoes = 3 + seed;
      for (const p of planEncounters(s, m, { lua, rand: makeRng(seed), force: seed % 2 ? 'rec' : 'pet' })) expect(p.nota).toBe('E');
    }
  });
  it('save antigo mantém as notas que já tinha', () => {
    const s = migrate({ ...fresh(), recs: [rec('a', { nota: 'A' })], pets: [pet('p', { nota: 'S' })] })!;
    expect(s.recs[0].nota).toBe('A');
    expect(s.pets[0].nota).toBe('S');
  });
});

describe('chance de aparecer por mapa (fonte única)', () => {
  it('1ª expedição: recruta garantido; 2ª sem pet: pet garantido; depois a chance base dividida', () => {
    const s = fresh();
    expect(encounterOdds(s, MZ, { lua: false })).toMatchObject({ rec: 1, pet: 0, garantido: 'rec' });
    s.expedicoes = 1;
    expect(encounterOdds(s, MZ, { lua: false })).toMatchObject({ rec: 0, pet: 1, garantido: 'pet' });
    s.expedicoes = 5;
    const o = encounterOdds(s, MZ, { lua: false }), l = encounterOdds(s, MZ, { lua: true });
    expect(o.rec + o.pet).toBeCloseTo(ENCOUNTER_CHANCE);
    expect(o.pet).toBeCloseTo(ENCOUNTER_CHANCE * PET_SHARE);
    expect(l.rec + l.pet).toBeCloseTo(ENCOUNTER_CHANCE_LUA);
  });
  it('bate com o sorteio real de planEncounters', () => {
    const s = fresh(); s.expedicoes = 5;
    const r = makeRng(99), n = 20000, c = { rec: 0, pet: 0 };
    for (let i = 0; i < n; i++) { const p = planEncounters(s, MZ, { lua: true, rand: r })[0]; if (p) c[p.kind]++; }
    const o = encounterOdds(s, MZ, { lua: true });
    expect(c.rec / n).toBeCloseTo(o.rec, 1);
    expect(c.pet / n).toBeCloseTo(o.pet, 1);
  });
});

describe('fluxo do encontro: recusa e agradecimento', () => {
  const plan = (kind: 'rec' | 'pet'): EncounterPlan => ({ id: 'e', kind, recTipo: 'lenhador', petTipo: 'gato', skin: 'media', variante: '', nome: 'Tonho', nota: 'E', area: 'a', ate: 'a', missao: { tipo: 'vasculhar', n: 2 } });
  it('missão recusada não entra nem conta como falha', () => {
    const s = fresh(); s.expedicoes = 3;
    const o: EncounterOutcome = { plan: plan('rec'), ok: false, recusada: true, progresso: 'recusada', motivo: '', desempenho: 0, chance: 0, roll: 1 };
    const rw = applyEncounters(s, [o]);
    expect(rw).toMatchObject({ ok: 0, falhou: 0 });
    expect(s.recs).toHaveLength(0);
  });
  it('falas de escolha e de agradecimento existem pra recruta e pet', () => {
    expect(choiceLines(plan('rec'), true)[0].quem).toBe('hero');
    expect(choiceLines(plan('rec'), false)).toHaveLength(2);
    expect(thanksLines(plan('rec'))[0].texto).toMatch(/tchê|Bah/);
    expect(thanksLines(plan('pet')).length).toBeGreaterThan(0);
  });
});

describe('nomes por gênero', () => {
  it('cada tipo tem gênero e o encontro sorteia da lista certa', () => {
    expect(RECRUITS.enfermeira.genero).toBe('f');
    expect(RECRUITS.catadora.genero).toBe('f');
    expect(RECRUITS.pedreira.genero).toBe('f');
    expect(RECRUITS.lenhador.genero).toBe('m');
    for (const t of Object.keys(RECRUITS) as RecruitType[]) {
      const lista = RECRUITS[t].genero === 'f' ? NOMES_F : NOMES_M;
      expect(nomesDe(t)).toBe(lista);
      for (let seed = 1; seed <= 20; seed++) {
        const s = fresh(); s.expedicoes = 4;
        const p = planEncounters(s, MZ, { lua: false, rand: makeRng(seed * 13), force: 'rec' })[0];
        if (p.recTipo === t) expect(lista).toContain(p.nome);
      }
    }
    expect(NOMES_M.some((n) => NOMES_F.includes(n))).toBe(false);
  });
  it('pet repetido sorteia apelido de pet; o 1º do tipo leva o clássico', () => {
    const s = fresh(); s.expedicoes = 4;
    const p1 = planEncounters(s, MZ, { lua: false, rand: makeRng(3), force: 'pet' })[0];
    expect(p1.nome).not.toBe('');
    s.pets = (['cachorro', 'gato', 'capivara', 'jabuti', 'papagaio', 'sagui'] as const).map((t, i) => ({ id: 'p' + i, tipo: t, variante: '', nome: 'N' + i, nota: 'E' as const }));
    for (let seed = 1; seed <= 10; seed++) expect(NOMES_PET).toContain(planEncounters(s, MZ, { lua: false, rand: makeRng(seed), force: 'pet' })[0].nome);
  });
  it('save v4: o recruta vira o personagem do elenco, com nome fixo (DESIGN-ELENCO: sem nome sorteado)', () => {
    const s = migrate({ ...fresh(), recs: [rec('a', { nome: 'Russo', tipo: 'enfermeira' })] })!;
    expect(s.recs[0].nome).toBe('Graça');
    expect(s.recs[0].id).toBe('graca');
  });
});

describe('recrutado sempre entra', () => {
  it('applyEncounters põe recruta em recs e pet em pets, sem limite', () => {
    const s = fresh(); s.expedicoes = 9;
    s.recs = Array.from({ length: 30 }, (_, i) => rec('r' + i));
    const p: EncounterPlan = { id: 'e', kind: 'rec', recTipo: 'pedreira', skin: 'media', nome: 'Cida', nota: 'E', area: 'a', ate: 'a', missao: { tipo: 'bau' } };
    const rw = applyEncounters(s, [{ plan: p, ok: true, progresso: '1/1', motivo: '', desempenho: 1, chance: 1, roll: 0 }]);
    expect(rw.recrutas).toHaveLength(1);
    expect(s.recs).toHaveLength(31);
    expect(rw).not.toHaveProperty('semCama');
    expect(rw).not.toHaveProperty('alojados');
  });
});
