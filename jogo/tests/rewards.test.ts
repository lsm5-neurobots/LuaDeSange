import { describe, it, expect } from 'vitest';
import { applyExpedition, xpToNext } from '../src/game/rewards';
import { xpAbate } from '../src/data/balance';
import { makeRng } from '../src/core/rng';
import { fresh, result } from './helpers';
import type { Grade } from '../src/data/grades';
import type { EncounterOutcome, EncounterPlan } from '../src/game/encounters';
import { comReforco } from '../src/game/team';

const nunca = () => 0.999;

function outcome(kind: 'rec' | 'pet', ok: boolean, nota: Grade): EncounterOutcome {
  const plan: EncounterPlan = kind === 'rec'
    ? { id: 'e1', kind, recTipo: 'capoeirista', skin: 'media', nome: 'Kel', nota, area: 'alfandega', ate: 'feira', missao: { tipo: 'cacar', alvo: 'errante', n: 3 } }
    : { id: 'e2', kind, petTipo: 'capivara', variante: '', nome: 'Mexerica', nota, area: 'alfandega', ate: 'alfandega', missao: { tipo: 'escolta', hp: 100 } };
  return { plan, ok, progresso: '3/3', motivo: 'missão cumprida', desempenho: 0.8, chance: 0.7, roll: ok ? 0.1 : 0.9 };
}
const XP = 10 * xpAbate('marco_zero', 4) + 3 * 4; // 10 errantes (xp base 4 × escala do mapa) + área 3 * 4

describe('applyExpedition', () => {
  it('loot entra no estoque (fichas e fragmento)', () => {
    const s = fresh();
    s.expedicoes = 5;
    const f0 = s.res.fichas;
    const r = applyExpedition(s, result({ loot: { fichas: 40, fragmento_lunar: 1 } }), nunca);
    expect(s.res.fichas).toBe(f0 + 40);
    expect(s.res.fragmento_lunar).toBe(1);
    expect(r.loot).toEqual({ fichas: 40, fragmento_lunar: 1 });
    expect(r.fichasAntes).toBe(f0);
  });
  it('recurso antigo que chegue no resultado é ignorado', () => {
    const s = fresh();
    s.expedicoes = 5;
    const r = applyExpedition(s, result({ loot: { fichas: 5, sucata: 9 } as any }), nunca);
    expect(r.loot).toEqual({ fichas: 5 });
    expect(Object.keys(s.res).sort()).toEqual(['fichas', 'fragmento_lunar']);
  });
  it('falha (squad caiu) perde metade (arredondando pra baixo)', () => {
    const s = fresh();
    s.expedicoes = 5;
    const f0 = s.res.fichas;
    applyExpedition(s, result({ sucesso: false, loot: { fichas: 9, fragmento_lunar: 1 } }), nunca);
    expect(s.res.fichas).toBe(f0 + 4);
    expect(s.res.fragmento_lunar).toBe(0);
    expect(s.vitorias).toBe(0);
  });
  it('recuar a tempo guarda o loot e as sobras', () => {
    const s = fresh();
    s.expedicoes = 5;
    const f0 = s.res.fichas;
    applyExpedition(s, result({ sucesso: false, recuou: true, loot: { fichas: 5 }, itensSobra: { kit_cura: 2 } }), nunca);
    expect(s.res.fichas).toBe(f0 + 5);
    expect(s.itens?.kit_cura ?? 0).toBe(2);
    expect(s.vitorias).toBe(0);
  });
  it('catadora (+15%) e lenhador (+10%) dão fichas extras', () => {
    const s = fresh();
    s.expedicoes = 5;
    const f0 = s.res.fichas;
    s.recs.push({ id: 'a', tipo: 'lenhador', skin: 'media', nome: 'L', lv: 1, xp: 0 }, { id: 'b', tipo: 'catadora', skin: 'media', nome: 'C', lv: 1, xp: 0 });
    const r = applyExpedition(s, result({ loot: { fichas: 100, fragmento_lunar: 2 } }), nunca);
    expect(r.bonusFichas).toBe(25);
    expect(s.res.fichas).toBe(f0 + 125);
    expect(s.res.fragmento_lunar).toBe(2); // fragmento não tem bônus
  });
  it('1ª vitória no mapa dá 1 projeto da família da arma do líder; a 2ª não', () => {
    const s = fresh();
    s.expedicoes = 5;
    const r = applyExpedition(s, result(), nunca);
    expect(r.projetoVitoria).toBe('Bastão');
    expect(s.projetosQtd.bastao).toBe(1);
    const r2 = applyExpedition(s, result(), nunca);
    expect(r2.projetoVitoria).toBeUndefined();
    expect(s.projetosQtd.bastao).toBe(1);
    const r3 = applyExpedition(s, result({ sucesso: false, mapId: 'olinda' }), nunca);
    expect(r3.projetoVitoria).toBeUndefined();
  });
  it('não muta o loot do resultado', () => {
    const s = fresh();
    s.expedicoes = 5;
    const res = result({ sucesso: false, loot: { fichas: 10 } });
    applyExpedition(s, res, nunca);
    expect(res.loot).toEqual({ fichas: 10 });
  });
  it('sem encontro no mapa não aparece recruta/pet no fim', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = fresh();
      const r = applyExpedition(s, result(), makeRng(seed));
      expect(r.novoRecruta).toBeNull();
      expect(r.novoPet).toBeNull();
      expect(s.recs).toHaveLength(0);
    }
  });
  it('encontro recrutado entra na equipe com a nota', () => {
    const s = fresh();
    const r = applyExpedition(s, result({ encontros: [outcome('rec', true, 'A')] }), nunca);
    expect(r.novoRecruta).not.toBeNull();
    expect(s.recs).toHaveLength(1);
    expect(s.recs[0]).toMatchObject({ tipo: 'capoeirista', nota: 'A', lv: 1 });
    expect(r.encontros).toHaveLength(1);
    expect(s.missoes).toEqual({ ok: 1, falhou: 0 });
  });
  it('encontro que não veio (rolagem falhou) não entra', () => {
    const s = fresh();
    const r = applyExpedition(s, result({ encontros: [outcome('rec', false, 'S')] }), nunca);
    expect(r.novoRecruta).toBeNull();
    expect(s.recs).toHaveLength(0);
    expect(s.missoes.falhou).toBe(1);
  });
  it('sem cama nem alojamento: recruta resgatado sempre entra em recs, mesmo com muitos', () => {
    const s = fresh();
    s.expedicoes = 9;
    for (let i = 0; i < 12; i++) s.recs.push({ id: 'a' + i, tipo: 'vigia', skin: 'media', nome: 'V' + i, lv: 1, xp: 0 });
    const r = applyExpedition(s, result({ encontros: [outcome('rec', true, 'C')] }), nunca);
    expect(r.novoRecruta!.tipo).toBe('capoeirista');
    expect(s.recs).toHaveLength(13);
    expect(r).not.toHaveProperty('semCama');
    expect(r).not.toHaveProperty('alojado');
    expect(r).not.toHaveProperty('ataque');
  });
  it('pet recrutado vira pet com nota', () => {
    const s = fresh();
    s.expedicoes = 1;
    const r = applyExpedition(s, result({ encontros: [outcome('pet', true, 'S')] }), nunca);
    expect(r.novoPet).toMatchObject({ tipo: 'capivara', nota: 'S' });
    expect(s.pets).toHaveLength(1);
  });
  it('xp do herói e level up (curva 15 × nv²)', () => {
    const s = fresh();
    s.expedicoes = 5;
    expect([1, 2, 10].map(xpToNext)).toEqual([15, 60, 1500]);
    const r = applyExpedition(s, result(), nunca);
    expect(r.xp).toBe(XP);
    expect(s.heroLv).toBe(3); // 82 xp: nv 1→2 custa 15, nv 2→3 custa 60
    expect(s.heroXp).toBe(XP - 15 - 60);
    const r2 = applyExpedition(s, result({ abatesPorTipo: { errante: 40 } }), nunca); // 40 × 7 + 12
    expect(r2.xp).toBe(292);
    expect(s.heroLv).toBe(4); // 7 + 292 = 299: paga nv 3 (135); nv 4 custa 240 e sobram 164
    expect(s.heroXp).toBe(XP - 15 - 60 + 292 - 135);
    expect(r2.ups).toHaveLength(1);
  });
  it('vários level ups de uma vez', () => {
    const s = fresh();
    s.expedicoes = 5;
    applyExpedition(s, result({ abatesPorTipo: { errante: 1000 } }), nunca); // 7000 + 12 = 7012 xp
    // custos 15·(1²+…+10²) = 5775 ≤ 7012 < 7590 (até o nv 11) → nv 11 com 7012 − 5775 de sobra
    expect(s.heroLv).toBe(11);
    expect(s.heroXp).toBe(7012 - 15 * 385);
  });
  it('mapas seguintes dão mais xp por abate', () => {
    const s = fresh();
    s.expedicoes = 5;
    const r = applyExpedition(s, result({ mapId: 'olinda', abatesPorTipo: { errante: 10 } }), nunca);
    expect(r.xp).toBe(xpAbate('olinda', 4) * 10 + 12);
    expect(xpAbate('olinda', 4)).toBeGreaterThan(xpAbate('marco_zero', 4));
  });
  it('xp só pra quem foi: recruta fora do time não ganha', () => {
    const s = fresh();
    s.expedicoes = 5;
    s.recs.push({ id: 'rec1', tipo: 'vigia', skin: 'media', nome: 'V', lv: 1, xp: 0 });
    applyExpedition(s, result({ teamIds: ['hero'], abatesPorTipo: { errante: 40 } }), nunca);
    expect(s.recs[0]).toMatchObject({ lv: 1, xp: 0 });
    expect(s.heroLv).toBe(4); // 292 xp
  });
  it('xp vai pro recruta no time e ignora ids desconhecidos', () => {
    const s = fresh();
    s.expedicoes = 5;
    s.recs.push({ id: 'rec1', tipo: 'vigia', skin: 'media', nome: 'V', lv: 1, xp: 0 });
    applyExpedition(s, result({ teamIds: ['hero', 'rec1', 'fantasma'], abatesPorTipo: { errante: 40 } }), nunca);
    expect(s.recs[0].lv).toBe(4);
    expect(s.recs[0].xp).toBe(292 - 15 - 60 - 135);
  });
  it('dia, expedicoes, vitorias e melhorArea', () => {
    const s = fresh();
    s.expedicoes = 5;
    s.melhorArea = 6;
    applyExpedition(s, result({ areaAlcancada: 4 }), nunca);
    expect(s.dia).toBe(1);
    expect(s.expedicoes).toBe(6);
    expect(s.vitorias).toBe(1);
    expect(s.melhorArea).toBe(6);
    applyExpedition(s, result({ areaAlcancada: 9, sucesso: false }), nunca);
    expect(s.melhorArea).toBe(9);
    expect(s.vitorias).toBe(1);
    expect(s.dia).toBe(2);
  });
  it('projetos: libera a família sem duplicar e cada um vira projeto de melhoria', () => {
    const s = fresh();
    s.expedicoes = 5;
    s.vencidos = ['marco_zero']; // sem o projeto garantido da 1ª vitória
    const r = applyExpedition(s, result({ projetos: ['pistola', 'pistola'] }), nunca);
    expect(s.projetos).toEqual(['pistola']);
    expect(s.projetosQtd.pistola).toBe(2);
    expect(r.projetosNovos).toHaveLength(2);
    applyExpedition(s, result({ projetos: ['pistola'] }), nunca);
    expect(s.projetos).toEqual(['pistola']);
    expect(s.projetosQtd.pistola).toBe(3);
  });
  it('armas achadas na expedição chegam sempre comuns; repetidas demais viram projeto', () => {
    const s = fresh();
    s.expedicoes = 5;
    s.vencidos = ['marco_zero'];
    const r = applyExpedition(s, result({ armas: ['laser', 'bastao', 'bastao'] }), nunca);
    expect(s.armas.filter((w) => w.familia === 'laser').map((w) => w.tier)).toEqual(['comum']);
    expect(s.projetos).toContain('laser');
    expect(s.armas.filter((w) => w.familia === 'bastao')).toHaveLength(2); // inicial + 1
    expect(s.projetosQtd.bastao).toBe(1); // a 3ª virou projeto
    expect(s.armas.every((w) => w.tier === 'comum')).toBe(true);
    expect(r.armasNovas).toHaveLength(3);
  });
  it('vencer em noite de Lua conta luasVencidas; perder ou vencer sem Lua não conta', () => {
    const s = fresh();
    s.expedicoes = 5;
    applyExpedition(s, result({ lua: true, sucesso: false }), nunca);
    expect(s.stats.luasVencidas).toBe(0);
    applyExpedition(s, result({ lua: false }), nunca);
    expect(s.stats.luasVencidas).toBe(0);
    applyExpedition(s, result({ lua: true }), nunca);
    expect(s.stats.luasVencidas).toBe(1);
  });
  it('recuou (fora a 1ª) guarda todo o loot; caiu perde metade', () => {
    const a = fresh(); a.expedicoes = 3;
    expect(applyExpedition(a, result({ sucesso: false, recuou: true, loot: { fichas: 9 } }), nunca).loot.fichas).toBe(9);
    const b = fresh(); b.expedicoes = 3;
    expect(applyExpedition(b, result({ sucesso: false, loot: { fichas: 9 } }), nunca).loot.fichas).toBe(4);
  });
});

describe('recruta que entra no squad no caminho', () => {
  it('comReforco: só com vaga no squad e só recruta (pet não)', () => {
    const rec = outcome('rec', true, 'E').plan, pet = outcome('pet', true, 'E').plan;
    const [r1, p1] = comReforco([rec, pet], 1);
    expect(r1.reforco).toMatchObject({ kind: 'rec', recTipo: 'capoeirista', nome: 'Kel', lv: 1, nota: 'E' });
    expect(p1.reforco).toBeUndefined();
    expect(comReforco([rec], 2)[0].reforco).toBeUndefined();
  });
  it('entrou: ganha o XP da expedição e vira o parceiro', () => {
    const s = fresh();
    s.expedicoes = 5;
    const o = { ...outcome('rec', true, 'E'), entrou: true };
    const r = applyExpedition(s, result({ encontros: [o] }), nunca);
    expect(r.novoRecruta).toBeTruthy();
    const kel = s.recs.find((x) => x.nome === 'Kel')!;
    expect(kel.lv > 1 || kel.xp > 0).toBe(true);
    expect(s.parceiro).toBe(kel.id);
  });
  it('recrutado sem entrar no squad chega com 0 de XP', () => {
    const s = fresh();
    s.expedicoes = 5;
    applyExpedition(s, result({ encontros: [outcome('rec', true, 'E')] }), nunca);
    const kel = s.recs.find((x) => x.nome === 'Kel')!;
    expect(kel.xp).toBe(0); expect(kel.lv).toBe(1);
    expect(s.parceiro).toBeNull();
  });
});
