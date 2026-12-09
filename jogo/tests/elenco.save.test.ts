// Save v4 do elenco: CharSave novo/normalizado, nível de chegada, recrutamento pelo chefe, maestria e preços (fase 0).
import { describe, it, expect } from 'vitest';
import { novoCharSave, normalizarChar, normalizarElenco, nivelChegada, recrutaDoChefe, maestriaMul, rankDoXp, especiaisDoNivel } from '../src/game/elenco';
import { especialCusto, NO_PRECO, NO_NIVEIS, MODELO_PRECO, PESO_ARMA, estrelaMul, recrutaChanceChefe, RECRUTA_PITY_GARANTIA, RECRUTA_CHANCE_MAX, type RecrutaDesempenho } from '../src/data/balance';
import { ELENCO, CHAR_IDS } from '../src/data/elenco';
import { NOS_NIVEIS } from '../src/data/elenco/validate';

describe('CharSave', () => {
  it('novo para cada personagem: nv 1, Bronze, skin inicial, modelo padrão, só o especial U', () => {
    for (const id of CHAR_IDS) {
      const c = novoCharSave(id), d = ELENCO[id];
      expect(c).toMatchObject({ lv: 1, xp: 0, maestria: { rank: 0 }, skin: d.skins[0].id, arma: { modelo: d.arma.modelos[0].id, tier: 'comum', nv: 1 } });
      expect(Object.keys(c.esp)).toEqual([d.kit.specials[0].id]);
      expect(normalizarChar(id, JSON.parse(JSON.stringify(c)))).toEqual(c);
    }
  });
  it('especiais liberam no nv 1 / 4 / 8', () => {
    expect(especiaisDoNivel('kaua', 3)).toHaveLength(1);
    expect(especiaisDoNivel('kaua', 4)).toHaveLength(2);
    expect(especiaisDoNivel('kaua', 8)).toHaveLength(3);
    expect(Object.keys(novoCharSave('biu', 9).esp)).toHaveLength(3);
  });
  it('normaliza lixo: skin/modelo/desafio/nó fora do contrato somem', () => {
    const c = normalizarChar('cida', { lv: -3, skin: 'kaua_padrao', skins: ['cida_feira', 'x'], arma: { modelo: 'naoTem', tier: 'xx' }, desafios: { cida_ensacados: 4, outro: 1 }, nos: { 9: 'a', 2: 'b' }, esp: { cSpRede: 9, xx: 1 } });
    expect(c.lv).toBe(1);
    expect(c.skin).toBe('cida_padrao');
    expect(c.skins).toEqual(['cida_padrao']); // só o visual inicial por enquanto (loja paga depois)
    expect(c.arma).toEqual({ modelo: 'vergalhao', modelos: ['vergalhao'], tier: 'comum', nv: 1 });
    expect(c.desafios).toEqual({ cida_ensacados: 4 });
    expect(c.nos).toEqual({ 2: 'b' });
    expect(c.esp.cSpRede).toBe(5);
    expect(c.esp).not.toHaveProperty('xx');
  });
  it('elenco normalizado sempre tem o personagem inicial e só CharIds', () => {
    expect(Object.keys(normalizarElenco({ zzz: {} }))).toEqual(['heroi']);
    expect(Object.keys(normalizarElenco(null))).toEqual(['heroi']);
  });
});

describe('recrutamento e progressão', () => {
  it('recruta só pelo chefe, na ordem do mapa', () => {
    expect(recrutaDoChefe({ heroi: novoCharSave('heroi') }, 'marco_zero')).toBe('kaua');
    expect(recrutaDoChefe({ heroi: novoCharSave('heroi'), kaua: novoCharSave('kaua') }, 'marco_zero')).toBe('graca');
    expect(recrutaDoChefe({ heroi: novoCharSave('heroi'), kaua: novoCharSave('kaua'), graca: novoCharSave('graca') }, 'marco_zero')).toBeNull();
    expect(recrutaDoChefe({}, 'pantanal')).toBe('chico');
  });
  it('chance de recrutar sobe com o desempenho no chefe; pity acumula e garante', () => {
    const ruim: RecrutaDesempenho = { vidaRecruta: 0.1, vidaSquad: 0.2, tempoChefe: 200, comboMax: 2, quedas: 3, danoRecebido: 1.5, golpesVariados: 1, recrutaCaiu: true, lua: false, falhas: 0 };
    const bom: RecrutaDesempenho = { vidaRecruta: 1, vidaSquad: 0.9, tempoChefe: 45, comboMax: 25, quedas: 0, danoRecebido: 0.2, golpesVariados: 9, recrutaCaiu: false, lua: true, falhas: 0 };
    const r = recrutaChanceChefe(ruim), b = recrutaChanceChefe(bom);
    expect(b.chance).toBeGreaterThan(r.chance);
    expect(b.chance).toBe(RECRUTA_CHANCE_MAX);
    expect(r.chance).toBeGreaterThanOrEqual(0.1);
    expect(b.fatores.map((f) => f.id)).toContain('lua');
    expect(r.fatores.find((f) => f.id === 'recrutaCaiu')!.pts).toBeLessThan(0);
    expect(recrutaChanceChefe({ ...ruim, falhas: 1 }).chance).toBeGreaterThan(r.chance);
    const g = recrutaChanceChefe({ ...ruim, falhas: RECRUTA_PITY_GARANTIA });
    expect(g.garantido).toBe(true);
    expect(g.chance).toBe(1);
  });
  it('quem chega entra no maior nível − 3 (mín. 1)', () => {
    expect(nivelChegada({ heroi: novoCharSave('heroi', 2) })).toBe(1);
    expect(nivelChegada({ heroi: novoCharSave('heroi', 9), kaua: novoCharSave('kaua', 5) })).toBe(6);
  });
  it('maestria: multiplicador e rank pelo XP', () => {
    expect(maestriaMul(0)).toBe(0.85);
    expect(maestriaMul(4)).toBe(1.4);
    expect(rankDoXp(0)).toBe(0);
    expect(rankDoXp(1200)).toBe(2);
    expect(rankDoXp(1e9)).toBe(4);
  });
  it('preços do elenco em balance.ts', () => {
    expect(NO_NIVEIS).toEqual(NOS_NIVEIS);
    expect(NO_PRECO.map((b) => b.fichas)).toEqual([20, 30, 45, 60, 80, 100]);
    expect(MODELO_PRECO[1]).toEqual({ fichas: 45 });
    expect(MODELO_PRECO[3]).toEqual({ fichas: 120, fragmento_lunar: 3 });
    expect(especialCusto('spU', 2)).toEqual({ fichas: 32 });
    expect(especialCusto('spI', 4)).toEqual({ fichas: 112, fragmento_lunar: 1 });
    expect(especialCusto('spO', 5)).toEqual({ fichas: 220, fragmento_lunar: 3 });
    expect(PESO_ARMA.pesada.base).toBeGreaterThan(PESO_ARMA.leve.base);
    expect(estrelaMul('vida', 5)).toBeCloseTo(1.24);
    expect(estrelaMul('vel', 1)).toBeCloseTo(0.84);
  });
});
