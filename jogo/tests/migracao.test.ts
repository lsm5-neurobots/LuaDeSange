// Save v4 (elenco). Não há saves antigos em uso: formato diferente do atual é descartado (novo jogo, sem migração).
import { describe, it, expect } from 'vitest';
import { migrate, newGame, novoSave, snapshot, liderChar, parceiroChar, SAVE_VERSION } from '../src/game/state';
import { RES_INICIAL } from '../src/data/balance';
import { ELENCO } from '../src/data/elenco';

const rec = (id: string, extra: Record<string, unknown> = {}) => ({ id, tipo: 'vigia', skin: 'media', nome: id, lv: 3, xp: 10, ...extra });

describe('save v4', () => {
  it('save novo: só o personagem inicial no elenco, líder = inicial, fichas e fragmento', () => {
    const s = newGame(5);
    expect(SAVE_VERSION).toBe(4);
    expect(s.v).toBe(4);
    expect(s.res).toEqual({ fichas: RES_INICIAL.fichas, fragmento_lunar: 0 });
    expect(Object.keys(s.elenco)).toEqual(['heroi']);
    expect(s.elenco.heroi).toMatchObject({ lv: 1, xp: 0, maestria: { xp: 0, rank: 0 }, skin: 'heroi_padrao', arma: { modelo: 'bastao', tier: 'comum', nv: 1 } });
    expect(s.elenco.heroi!.espEq).toEqual(ELENCO.heroi.kit.specials.map((m) => m.id));
    expect(s.elenco.heroi!.esp).toEqual({ hSpRebatida: 1 });
    expect(liderChar(s)).toBe('heroi');
    expect(parceiroChar(s)).toBeNull();
    // compat: a visão antiga existe só em memória
    expect(s.lider).toBe('hero');
    expect(s.hero).toBeNull();
    expect(s.equip.hero).toBe('w-inicial');
  });
  it('o que vai para o disco é o v4 puro: sem recs/armas/heroLv/notas', () => {
    const s = newGame(5); s.hero = { nome: 'Zé', pele: 'escura' }; s.heroLv = 4;
    const sv = snapshot(s);
    for (const k of ['recs', 'armas', 'equip', 'golpes', 'heroLv', 'heroXp', 'hero', 'atributos', 'projetos', 'projetosQtd']) expect(sv).not.toHaveProperty(k);
    expect(sv.elenco.heroi).toMatchObject({ lv: 4, apelido: 'Zé', visual: { pele: 'escura' } });
    expect(sv.lider).toBe('heroi');
    expect(JSON.stringify(sv)).not.toMatch(/"nota"/);
  });
  it('save de outro formato (v1 idle, v2, v3 com recrutas sorteados, lixo) é descartado', () => {
    expect(migrate({ v: 1, hero: { nome: 'Zé' }, res: { madeira: 50 } })).toBeNull();
    expect(migrate({ v: 2, hero: { nome: 'Zé' }, res: { madeira: 50, sucata: 9 } })).toBeNull();
    expect(migrate({ v: 3, hero: { nome: 'Zé' }, recs: [rec('r1')], armas: [], equip: {} })).toBeNull();
    expect(migrate({ hero: { nome: 'Zé' } })).toBeNull();
    expect(migrate(null)).toBeNull();
    expect(migrate('x')).toBeNull();
  });
  it('save v4 puro passa; recurso estranho some, valores ruins viram padrão; idempotente', () => {
    const raw = { ...novoSave(5), res: { fichas: 123.9, fragmento_lunar: -2, sucata: 40 },
      elenco: { heroi: { lv: 7, xp: 3, visual: {}, apelido: 'Zé', arma: { modelo: 'laser', modelos: ['bastao', 'laser', 'naoExiste'], tier: 'raro', nv: 99 }, nos: { 0: 'a', 7: 'b', 1: 'x' } }, kaua: { lv: 2 }, fantasma: { lv: 9 } } };
    const s = migrate(JSON.parse(JSON.stringify(raw)))!;
    expect(s.res).toEqual({ fichas: 123, fragmento_lunar: 0 });
    expect(Object.keys(s.elenco).sort()).toEqual(['heroi', 'kaua']);
    expect(s.elenco.heroi!.arma).toEqual({ modelo: 'laser', modelos: ['bastao', 'laser'], tier: 'raro', nv: 10 });
    expect(s.elenco.heroi!.nos).toEqual({ 0: 'a' });
    expect(s.heroLv).toBe(7);
    expect(s.hero).toEqual({ nome: 'Zé' });
    expect(s.recs.map((r) => r.id)).toEqual(['kaua']);
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(migrate(JSON.parse(JSON.stringify(snapshot(s))))).toEqual(s);
  });
  it('campos ausentes voltam ao padrão; líder/parceiro inválidos também (CharId uniforme)', () => {
    const raw: any = { ...novoSave(5), elenco: { heroi: {}, cida: { lv: 3 } }, lider: 'fantasma', parceiro: 'biu', petAtivo: 'p9' };
    delete raw.missoes; delete raw.conquistas;
    const s = migrate(raw)!;
    expect(s.missoes).toEqual({ ok: 0, falhou: 0 });
    expect(s.conquistas).toEqual({});
    expect(liderChar(s)).toBe('heroi');
    expect(parceiroChar(s)).toBeNull(); // biu não está no elenco
    expect(s.petAtivo).toBeNull();
    const t = migrate({ ...novoSave(5), elenco: { heroi: {}, cida: {} }, lider: 'cida', parceiro: 'heroi' })!;
    expect(liderChar(t)).toBe('cida');
    expect(parceiroChar(t)).toBe('heroi');
    expect(t.lider).toBe('cida');
    expect(t.parceiro).toBe('hero');
  });
  it('compat: estado em memória com recrutas da visão antiga vira elenco (ofício → personagem, nota → maestria)', () => {
    const s0 = newGame(5); s0.hero = { nome: 'Zé' };
    const raw: any = { ...s0, recs: [rec('r1', { nota: 'B', lv: 5 }), rec('r2', { lv: 2 }), rec('x', { tipo: 'capoeirista', nota: 'S' })], lider: 'x', parceiro: 'r1',
      armas: [...s0.armas, { id: 'w9', familia: 'pistola', tier: 'raro', nv: 3 }], equip: { hero: 'w9', r1: 'w-inicial' }, atributos: { r1: { forca: 2 } } };
    const s = migrate(raw)!;
    expect(s.elenco.damiao).toMatchObject({ lv: 5, maestria: { rank: 2 }, attrs: { forca: 2 } }); // 2 vigias viram 1 Seu Damião
    expect(s.elenco.kaua!.maestria.rank).toBe(4);
    expect(s.elenco.heroi!.arma).toMatchObject({ modelo: 'pistola', tier: 'raro', nv: 3 });
    expect(s.recs.map((r) => [r.id, r.nome, r.nota])).toEqual([['kaua', 'Kauã Gingado', 'S'], ['damiao', 'Seu Damião', 'B']]);
    expect(s.lider).toBe('kaua');
    expect(s.parceiro).toBe('damiao');
    expect(s.equip).toEqual({ hero: 'w9', damiao: 'w-inicial' });
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});
