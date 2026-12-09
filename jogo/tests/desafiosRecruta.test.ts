// Desafios dos mapas (avaliar/aplicarDesafios: prêmio só na 1ª vez), recrutamento pelo chefe (aplicarRecruta) e
// gimmicks: todo id citado nos dados de mapa está registrado.
import { describe, expect, it } from 'vitest';
import { fresh, result } from './helpers';
import { MAPS } from '../src/data/maps';
import { gimmicksDaArena } from '../src/data/maps/encontros';
import { avaliar, aplicarDesafios, desafiosDoMapa, secretasDoMapa } from '../src/game/desafios';
import { aplicarRecruta } from '../src/game/rewards';
import { gimmickIds } from '../src/expedition/gimmicks';
import type { MetricasExpedicao } from '../src/expedition/types';
import { ELENCO, recrutasDoMapa } from '../src/data/elenco';

const met = (o: Partial<MetricasExpedicao> = {}): MetricasExpedicao => ({
  comboMax: 0, quedas: 9, tempo: 9999, recrutaVivo: false, danoRecebido: 9999, arenasPerfeitas: 0, gimmickUsos: 0, eliteSemDano: 0, secretas: [], ...o,
});

describe('desafios', () => {
  it('avaliar: cada tipo e a exigência de vitória', () => {
    const d = (tipo: any, alvo: number) => ({ id: 'x', nome: 'x', tipo, alvo, premio: {} });
    expect(avaliar(undefined, d('comboMin', 1))).toBe(false);
    expect(avaliar(met({ comboMax: 30 }), d('comboMin', 30))).toBe(true);
    expect(avaliar(met({ comboMax: 29 }), d('comboMin', 30))).toBe(false);
    expect(avaliar(met({ quedas: 0, tempo: 200 }), d('semCair', 0))).toBe(true);
    expect(avaliar(met({ quedas: 0 }), d('semCair', 0), false)).toBe(false); // exige vitória
    expect(avaliar(met({ tempo: 240 }), d('tempoMax', 240))).toBe(true);
    expect(avaliar(met({ tempo: 241 }), d('tempoMax', 240))).toBe(false);
    expect(avaliar(met({ gimmickUsos: 3 }), d('usarGimmick', 3), false)).toBe(true); // vale mesmo sem vencer
    expect(avaliar(met({ secretas: ['a', 'b'] }), d('secretas', 2))).toBe(true);
    expect(avaliar(met({ eliteSemDano: true }), d('eliteSemDano', 0))).toBe(true);
  });

  it('aplicarDesafios: paga o prêmio só na 1ª vez e registra no save', () => {
    const mapId = Object.keys(MAPS).find((m) => desafiosDoMapa(m).length)!;
    expect(mapId).toBeTruthy();
    const ds = desafiosDoMapa(mapId);
    // métricas ótimas: cumpre todos os desafios do mapa
    const otima = met({ comboMax: 999, quedas: 0, tempo: 1, recrutaVivo: true, danoRecebido: 0, arenasPerfeitas: 99, gimmickUsos: 99, eliteSemDano: 9, secretas: secretasDoMapa(mapId).map((x) => x.id) });
    const s = fresh(), f0 = s.res.fichas;
    const r1 = aplicarDesafios(s, result({ mapId, sucesso: true, metricas: otima }));
    expect(r1.desafios.length).toBe(ds.length);
    expect(r1.desafios.every((x) => x.novo)).toBe(true);
    const premio = ds.reduce((a, d) => a + (d.premio.fichas ?? 0), 0) + secretasDoMapa(mapId).reduce((a, x) => a + (x.bau.fichas ?? 0), 0);
    expect(s.res.fichas - f0).toBe(premio);
    expect(s.desafios[mapId].sort()).toEqual(ds.map((d) => d.id).sort());
    const f1 = s.res.fichas;
    const r2 = aplicarDesafios(s, result({ mapId, sucesso: true, metricas: otima }));
    expect(r2.desafios.length).toBe(ds.length);
    expect(r2.desafios.every((x) => !x.novo)).toBe(true);
    expect(r2.secretas.every((x) => !x.novo)).toBe(true);
    expect(s.res.fichas).toBe(f1); // nada pago de novo
  });

  it('sem métricas ou sem cumprir: nada acontece', () => {
    const s = fresh(), f0 = s.res.fichas;
    expect(aplicarDesafios(s, result({ metricas: undefined }))).toEqual({ desafios: [], secretas: [] });
    expect(aplicarDesafios(s, result({ metricas: met() })).desafios).toEqual([]);
    expect(s.res.fichas).toBe(f0);
  });
});

describe('recrutamento pelo chefe', () => {
  const mapa = 'marco_zero', alvo = recrutasDoMapa(mapa)[0].id;
  const rec = (ok: boolean) => ({ charId: alvo, membro: {} as any, falhas: 0, onde: 'chefe' as const, mapa, ok }) as any;

  it('ok: entra no elenco, zera o pity e não duplica', () => {
    const s = fresh();
    s.recrutaPity = { [mapa]: 2 };
    expect(s.elenco[alvo]).toBeUndefined();
    expect(aplicarRecruta(s, rec(true))).toBe(alvo);
    expect(s.elenco[alvo]).toBeTruthy();
    expect(s.recrutaPity[mapa]).toBeUndefined();
    expect(s.recs.some((r) => r.id === alvo)).toBe(true);
    expect(aplicarRecruta(s, rec(true))).toBeNull(); // já no elenco
    expect(s.recs.filter((r) => r.id === alvo)).toHaveLength(1);
  });

  it('falha: pity +1 e ninguém entra', () => {
    const s = fresh();
    expect(aplicarRecruta(s, rec(false))).toBeNull();
    expect(aplicarRecruta(s, rec(false))).toBeNull();
    expect(s.recrutaPity[mapa]).toBe(2);
    expect(s.elenco[alvo]).toBeUndefined();
    expect(aplicarRecruta(s, undefined)).toBeNull();
  });
  it('o recruta existe no catálogo', () => { expect(ELENCO[alvo]).toBeTruthy(); });
});

describe('gimmicks', () => {
  it('todo gimmick citado em arena de mapa está registrado', () => {
    const reg = new Set(gimmickIds());
    const faltam: string[] = [];
    for (const m of Object.values(MAPS)) for (const a of ((m as any).rota ?? []) as any[]) for (const id of gimmicksDaArena(a)) if (!reg.has(id)) faltam.push(`${m.id}:${a.id}:${id}`);
    expect(faltam).toEqual([]);
  });
  it('mapas com rota usam pelo menos um gimmick cada (a ideia própria do mapa)', () => {
    for (const m of Object.values(MAPS)) {
      const r = ((m as any).rota ?? []) as any[];
      if (!r.length) continue;
      expect(r.some((a) => gimmicksDaArena(a).length > 0), m.id).toBe(true);
    }
  });
});
