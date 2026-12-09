// Tela de campanha: estado dos nós da rota (bloqueado/disponível/atual/vencido), ordem montada dos dados,
// estrelas, recrutas com pity, dificuldade e rota que se desenha.
import { describe, it, expect } from 'vitest';
import { MAPS, type MapDef } from '../src/data/maps';
import { ORDEM_MAPAS } from '../src/data/elenco';
import { RECRUTA_PITY_GARANTIA, RECRUTA_CHANCE_MAX } from '../src/data/balance';
import {
  ordemCampanha, nosCampanha, rotaRevelada, selecaoInicial, vizinho, estrelasMapa, zumbisDoMapa, poderTime, dificuldade,
  recrutasNo, recompensasNo, melhorAreaNo, trechosNovos, mapaLivre, type SaveCampanha,
} from '../src/ui/campanha/estado';
import { fresh } from './helpers';

const rota = ordemCampanha(MAPS, ORDEM_MAPAS);
const pronto = () => true;
const save = (over: Partial<SaveCampanha> = {}): SaveCampanha => ({ vitorias: 0, vencidos: [], derrotados: {}, statsMapa: {}, ...over });

describe('ordem da rota', () => {
  it('segue ORDEM_MAPAS e contém todos os mapas', () => {
    expect(rota.map((m) => m.id).slice(0, ORDEM_MAPAS.length)).toEqual([...ORDEM_MAPAS]);
    expect(rota.length).toBe(Object.keys(MAPS).length);
  });
  it('mapa novo (live-ops) entra logo depois do mapa que ele requer', () => {
    const extra: MapDef = { ...MAPS.olinda, id: 'evento_x', nome: 'Evento X', requer: 'olinda' };
    const fim: MapDef = { ...MAPS.olinda, id: 'evento_y', nome: 'Evento Y', requer: 'evento_x' };
    const r = ordemCampanha({ ...MAPS, evento_y: fim, evento_x: extra }, ORDEM_MAPAS).map((m) => m.id);
    expect(r.indexOf('evento_x')).toBe(r.indexOf('olinda') + 1);
    expect(r.indexOf('evento_y')).toBe(r.indexOf('evento_x') + 1);
  });
  it('mapa sem requisito fora da ordem vai pro fim', () => {
    const solto: MapDef = { ...MAPS.olinda, id: 'solto', nome: 'Solto', requer: undefined };
    const r = ordemCampanha({ ...MAPS, solto }, ORDEM_MAPAS).map((m) => m.id);
    expect(r[r.length - 1]).toBe('solto');
  });
});

describe('estado dos nós', () => {
  it('início: só o primeiro é jogável e ele é o atual; o resto bloqueado com o requisito', () => {
    const nos = nosCampanha(save(), rota, pronto);
    expect(nos[0].estado).toBe('atual');
    expect(nos[0].jogavel).toBe(true);
    expect(nos.slice(1).every((n) => n.estado === 'bloqueado' && !n.jogavel)).toBe(true);
    expect(nos[1].requerNome).toBe(MAPS.marco_zero.nome);
    expect(rotaRevelada(nos)).toBe(0);
  });
  it('meio (3 vencidos): três vencidos, o 4º é o atual, rota revelada até ele', () => {
    const s = save({ vitorias: 3, vencidos: ['marco_zero', 'olinda', 'pelourinho'] });
    const nos = nosCampanha(s, rota, pronto);
    expect(nos.slice(0, 3).map((n) => n.estado)).toEqual(['vencido', 'vencido', 'vencido']);
    expect(nos[3].estado).toBe('atual');
    expect(nos[4].estado).toBe('bloqueado');
    expect(rotaRevelada(nos)).toBe(3);
    expect(nos.filter((n) => n.estado === 'atual').length).toBe(1);
  });
  it('save antigo com vitória mas sem vencidos libera Olinda (regra do Marco Zero)', () => {
    const s = save({ vitorias: 2 });
    expect(mapaLivre(s, MAPS.olinda)).toBe(true);
    expect(nosCampanha(s, rota, pronto)[1].jogavel).toBe(true);
  });
  it('sem arte do cenário = em construção (não jogável), mesmo liberado', () => {
    const nos = nosCampanha(save({ vencidos: ['marco_zero'] }), rota, (m) => m.id !== 'olinda');
    expect(nos[1].estado).toBe('construcao');
    expect(nos[1].jogavel).toBe(false);
  });
  it('tudo vencido: nenhum atual', () => {
    const nos = nosCampanha(save({ vencidos: rota.map((m) => m.id) }), rota, pronto);
    expect(nos.some((n) => n.estado === 'atual')).toBe(false);
    expect(nos.every((n) => n.estado === 'vencido')).toBe(true);
  });
  it('chefe e mini boss vêm das ondas e só se revelam depois de abatidos', () => {
    const zs = zumbisDoMapa(MAPS.marco_zero);
    const nos0 = nosCampanha(save(), rota, pronto)[0];
    expect(nos0.chefe).toBe(zs[zs.length - 1]);
    expect(nos0.chefeVisto).toBe(false);
    const nos1 = nosCampanha(save({ derrotados: { [nos0.chefe!]: 1 } }), rota, pronto)[0];
    expect(nos1.chefeVisto).toBe(true);
    expect(nos1.zumbis.vistos).toBe(1);
  });
});

describe('estrelas', () => {
  const m = MAPS.marco_zero;
  it('0 sem vencer, 1 vencido, +1 com 3 vitórias, +1 com o bestiário completo', () => {
    expect(estrelasMapa(save(), m)).toBe(0);
    expect(estrelasMapa(save({ vencidos: [m.id] }), m)).toBe(1);
    expect(estrelasMapa(save({ vencidos: [m.id], statsMapa: { [m.id]: { vit: 3 } } }), m)).toBe(2);
    const todos = Object.fromEntries(zumbisDoMapa(m).map((k) => [k, 1]));
    expect(estrelasMapa(save({ vencidos: [m.id], statsMapa: { [m.id]: { vit: 3 } }, derrotados: todos }), m)).toBe(3);
  });
});

describe('seleção e navegação', () => {
  it('abre no último mapa jogado se jogável; senão no atual', () => {
    const s = save({ vencidos: ['marco_zero'], ultimoMapa: 'marco_zero' });
    expect(selecaoInicial(s, nosCampanha(s, rota, pronto))).toBe('marco_zero');
    const t = save({ ultimoMapa: 'pantanal' });
    expect(selecaoInicial(t, nosCampanha(t, rota, pronto))).toBe('marco_zero');
  });
  it('setas andam pela rota e param nas pontas', () => {
    const nos = nosCampanha(save(), rota, pronto);
    expect(vizinho(nos, 'marco_zero', -1)).toBe('marco_zero');
    expect(vizinho(nos, 'marco_zero', 1)).toBe('olinda');
    expect(vizinho(nos, rota[rota.length - 1].id, 1)).toBe(rota[rota.length - 1].id);
  });
});

describe('recrutas, recompensas, poder', () => {
  it('recrutas do chefe: o primeiro não recrutado é o próximo; pity acumula até garantir', () => {
    const s0 = save();
    const r0 = recrutasNo(s0, 'marco_zero', false);
    expect(r0.length).toBeGreaterThan(0);
    expect(r0[0].proximo).toBe(true);
    expect(r0[0].falhas).toBe(0);
    expect(r0[0].chanceMin).toBeLessThan(r0[0].chanceMax);
    const s1 = save({ recrutaPity: { marco_zero: RECRUTA_PITY_GARANTIA }, elenco: { [r0[0].id]: { lv: 1 } } });
    const r1 = recrutasNo(s1, 'marco_zero', false);
    expect(r1[0].recrutado).toBe(true);
    if (r1[1]) { expect(r1[1].proximo).toBe(true); expect(r1[1].garantido).toBe(true); expect(r1[1].chanceMin).toBe(1); }
    expect(r0[0].chanceMax).toBeLessThanOrEqual(RECRUTA_CHANCE_MAX);
  });
  it('recompensa: projeto da 1ª vitória só enquanto não venceu; Lua multiplica', () => {
    expect(recompensasNo(save(), 'olinda', false).projeto1a).toBeGreaterThan(0);
    expect(recompensasNo(save({ vencidos: ['olinda'] }), 'olinda', false).projeto1a).toBe(0);
    expect(recompensasNo(save(), 'olinda', true).luaMul).toBeGreaterThan(1);
  });
  it('poder do time = média de líder e parceiro; dificuldade pela diferença', () => {
    const s = fresh();
    expect(poderTime(s as unknown as SaveCampanha)).toBeGreaterThanOrEqual(1);
    expect(poderTime(save({ lider: 'a', parceiro: 'b', elenco: { a: { lv: 10 }, b: { lv: 6 } } }))).toBe(8);
    expect(dificuldade(10, 6)).toBe('facil');
    expect(dificuldade(6, 6)).toBe('justo');
    expect(dificuldade(4, 6)).toBe('dificil');
    expect(dificuldade(1, 22)).toBe('mortal');
  });
  it('melhor área: vencido = todas; atual = recorde; bloqueado = 0', () => {
    const s = save({ melhorArea: 7 });
    const nos = nosCampanha(s, rota, pronto);
    expect(melhorAreaNo(s, nos[0], 12)).toBe(7);
    expect(melhorAreaNo(s, nos[1], 10)).toBe(0);
  });
  it('rota que se desenha: anima só os trechos novos desde a última visita', () => {
    expect(trechosNovos(null, 3)).toBeNull();
    expect(trechosNovos(3, 3)).toBeNull();
    expect(trechosNovos(1, 3)).toEqual({ de: 1, ate: 3 });
  });
});
