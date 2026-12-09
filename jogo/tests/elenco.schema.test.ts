// Contrato do elenco (fase 0): schema de todos os kits, comandos, animações nomeadas, orçamento de quadros, Vigia sem anim nova.
import { describe, it, expect } from 'vitest';
import { ELENCO, CHAR_IDS, DUPLAS, MAESTRIA, ORDEM_MAPAS, recrutasDoMapa, BASE_QUADROS } from '../src/data/elenco';
import { validarElenco, validarChar, quadrosDoKit, BUDGET_MAX } from '../src/data/elenco/validate';
import { resolveKit, movesOf } from '../src/data/elenco/resolve';
import { MAPS } from '../src/data/maps';

const MAPAS = Object.keys(MAPS);

describe('elenco: schema', () => {
  it('os 10 personagens passam no validador (kits, modelos, variantes, desafios, skins, recrutamento)', () => {
    expect(validarElenco(ELENCO, MAPAS)).toEqual([]);
  });
  it('ids e chaves batem com CHAR_IDS', () => {
    expect(Object.keys(ELENCO).sort()).toEqual([...CHAR_IDS].sort());
    for (const id of CHAR_IDS) expect(ELENCO[id].id).toBe(id);
  });
  it('orçamento: todo kit resolvido (por modelo) cabe em ≤ 150 quadros exclusivos', () => {
    for (const d of Object.values(ELENCO)) for (const m of d.arma.modelos) {
      expect(quadrosDoKit(d, resolveKit(d, m.id)), `${d.id}/${m.id}`).toBeLessThanOrEqual(Math.min(d.budget, BUDGET_MAX));
    }
    expect(BASE_QUADROS).toBeGreaterThan(40);
  });
  it('Seu Damião (Vigia) não usa nenhuma anim nova', () => {
    const d = ELENCO.damiao;
    expect(Object.values(d.anims).every((a) => a.o === 'R')).toBe(true);
    expect(validarChar(d, MAPAS)).toEqual([]);
  });
  it('validador pega erros: anim inexistente, quadro fora, comando colidindo e orçamento', () => {
    const k = ELENCO.kaua;
    const ruim = { ...k, kit: { ...k.kit, launch: { ...k.kit.launch, anim: 'naoExiste', cmd: ['J', '+', 'L'] }, charge: { ...k.kit.charge, hits: [{ f: 99, m: 1, fx: [] }] } }, budget: 50 };
    const err = validarChar(ruim as typeof k, MAPAS).join('\n');
    expect(err).toMatch(/naoExiste/);
    expect(err).toMatch(/quadro 99/);
    expect(err).toMatch(/colide/);
    expect(err).toMatch(/orçamento/);
    const vig = { ...ELENCO.damiao, kit: { ...ELENCO.damiao.kit, dive: { ...ELENCO.damiao.kit.dive, anim: 'pisao' } }, anims: { ...ELENCO.damiao.anims, pisao: { q: 6, o: 'N' as const } } };
    expect(validarChar(vig, MAPAS).join('\n')).toMatch(/Vigia sem anim nova/);
  });
  it('3 especiais exclusivos por personagem (nenhum repetido entre personagens)', () => {
    const nomes = Object.values(ELENCO).flatMap((d) => d.kit.specials.map((s) => s.nome));
    expect(new Set(nomes).size).toBe(nomes.length);
  });
  it('modelo e variante mudam o golpe alvo', () => {
    const d = ELENCO.heroi;
    const a = resolveKit(d), b = resolveKit(d, undefined, { 2: 'b' });
    expect(b.specials[0].hits![0].reach).toBeGreaterThan(a.specials[0].hits![0].reach!);
    expect(resolveKit(d, 'pistola').basic[3].anim).toBe('shoot');
    expect(resolveKit(ELENCO.chico, 'enxada_lunar').unique.charges).toBe(3);
  });
  it('todo golpe tem animação nomeada e comando', () => {
    for (const d of Object.values(ELENCO)) for (const m of movesOf(d.kit)) {
      expect(m.anim, `${d.id}.${m.id}`).toBeTruthy();
      expect(m.cmd.length, `${d.id}.${m.id}`).toBeGreaterThan(0);
    }
  });
});

describe('elenco: recrutamento só pelo chefe', () => {
  it('1 inicial; cada mapa tem 1–2 recrutas; a ordem dos mapas cobre os 9', () => {
    expect(Object.values(ELENCO).filter((d) => d.unlock.inicial).map((d) => d.id)).toEqual(['heroi']);
    const total = ORDEM_MAPAS.reduce((n, m) => n + recrutasDoMapa(m).length, 0);
    expect(total).toBe(9);
    for (const m of ORDEM_MAPAS) { const r = recrutasDoMapa(m); expect(r.length).toBeGreaterThanOrEqual(1); expect(r.length).toBeLessThanOrEqual(2); }
    expect(recrutasDoMapa('marco_zero').map((d) => d.id)).toEqual(['kaua', 'graca']);
  });
});

describe('maestria e duplas', () => {
  it('maestria reaproveita os multiplicadores E/C/B/A/S e sobe', () => {
    expect(MAESTRIA.map((m) => m.mul)).toEqual([0.85, 1, 1.1, 1.22, 1.4]);
    for (let i = 1; i < MAESTRIA.length; i++) expect(MAESTRIA[i].xp).toBeGreaterThan(MAESTRIA[i - 1].xp);
  });
  it('duplas apontam para personagens que existem, sem par repetido', () => {
    const ks = DUPLAS.map((d) => [...d.par].sort().join('+'));
    expect(new Set(ks).size).toBe(ks.length);
    for (const d of DUPLAS) for (const c of d.par) expect(CHAR_IDS).toContain(c);
  });
});
