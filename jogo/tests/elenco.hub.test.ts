// Ações e leituras do Hub do elenco (game/elenco.ts, trilha UI): dupla, nós A/B, especiais, modelos, raridade/forja,
// plantas, skins, desafios e silhuetas de recrutamento. Tudo sobre o save v4 puro.
import { describe, expect, it } from 'vitest';
import { novoSave, type SaveV4 } from '../src/game/state';
import {
  comprarPlanta, comprarSkin, definirLider, definirParceiro, desafiosDe, duplaDef, equiparModelo, equiparSkin, escolherNo, especiaisDe,
  evoluirArma, evoluirInfo, forjaInfo, forjarArma, gastarPontoChar, golpesDestaque, liberarModelo, liberarNo, maestriaInfo, modelosDe,
  noBloqueio, novoCharSave, plantasAVenda, pontosChar, recrutaInfo, resetarPontosChar, resgatarDesafio, skinEstado, upEspecial,
} from '../src/game/elenco';
import { CHAR_IDS, CHAR_INICIAL, DUPLAS, ELENCO, type CharId } from '../src/data/elenco';
import { ESPECIAL_LIBERA, MODELO_PRECO, NO_PRECO, PLANTA_MERCADO, RECRUTA_CHANCE_BASE, RECRUTA_PITY_GARANTIA } from '../src/data/balance';
import { TIERS } from '../src/data/weapons';

const rico = (s: SaveV4) => { s.res.fichas = 1e9; s.res.fragmento_lunar = 1e6; return s; };
function save(ids: CharId[] = [CHAR_INICIAL, 'kaua', 'graca'], lv = 1): SaveV4 {
  const s = novoSave(1);
  for (const id of ids) s.elenco[id] = novoCharSave(id, lv);
  return s;
}
const outro = CHAR_IDS.find((c) => c !== CHAR_INICIAL && c !== 'kaua' && c !== 'graca')!;

describe('dupla (líder + parceiro)', () => {
  it('definir líder troca com o parceiro quando ele já era parceiro', () => {
    const s = save();
    expect(definirParceiro(s, 'kaua')).toBe(true);
    expect(definirLider(s, 'kaua')).toBe(true);
    expect([s.lider, s.parceiro]).toEqual(['kaua', CHAR_INICIAL]);
  });
  it('não aceita quem não está no elenco; null = sozinho', () => {
    const s = save();
    expect(definirLider(s, outro)).toBe(false);
    expect(definirParceiro(s, outro)).toBe(false);
    definirParceiro(s, 'graca');
    expect(definirParceiro(s, null)).toBe(true);
    expect(s.parceiro).toBeNull();
  });
  it('escolher o líder como parceiro inverte os papéis', () => {
    const s = save();
    definirParceiro(s, 'graca');
    expect(definirParceiro(s, CHAR_INICIAL)).toBe(true);
    expect([s.lider, s.parceiro]).toEqual(['graca', CHAR_INICIAL]);
  });
  it('afinidade de dupla vale nas duas ordens', () => {
    const d = DUPLAS[0];
    expect(duplaDef(d.par[0], d.par[1])).toBe(d);
    expect(duplaDef(d.par[1], d.par[0])).toBe(d);
    expect(duplaDef(d.par[0], d.par[0])).toBeNull();
  });
});

describe('atributos e maestria', () => {
  it('1 ponto por nível; redistribuir cobra fichas', () => {
    const s = save([CHAR_INICIAL], 4);
    expect(pontosChar(s.elenco.heroi!).livres).toBe(3);
    expect(gastarPontoChar(s, CHAR_INICIAL, 'forca')).toBe(true);
    expect(pontosChar(s.elenco.heroi!).livres).toBe(2);
    s.res.fichas = 0;
    expect(resetarPontosChar(s, CHAR_INICIAL)).toBe(false);
    rico(s);
    expect(resetarPontosChar(s, CHAR_INICIAL)).toBe(true);
    expect(pontosChar(s.elenco.heroi!).livres).toBe(3);
  });
  it('resgatar desafio feito dá prêmio e maestria (uma vez)', () => {
    const s = save();
    const cs = s.elenco.kaua!, d = ELENCO.kaua.desafios[0];
    expect(resgatarDesafio(s, 'kaua', d.id)).toBe(false);
    cs.desafios[d.id] = d.meta;
    expect(desafiosDe('kaua', cs)[0].estado).toBe('feito');
    const f0 = s.res.fichas ?? 0, xp0 = cs.maestria.xp;
    expect(resgatarDesafio(s, 'kaua', d.id)).toBe(true);
    expect(cs.maestria.xp).toBeGreaterThan(xp0);
    expect((s.res.fichas ?? 0) + (s.res.fragmento_lunar ?? 0)).toBeGreaterThanOrEqual(f0);
    expect(cs.desafios[d.id]).toBe('resgatado');
    expect(resgatarDesafio(s, 'kaua', d.id)).toBe(false);
  });
  it('maestria lê o rank pelo XP acumulado', () => {
    const cs = novoCharSave('kaua');
    cs.maestria = { xp: 1e9, rank: 0 };
    expect(maestriaInfo(cs).rank).toBe(4);
    expect(maestriaInfo(cs).prox).toBeNull();
  });
});

describe('nós A/B', () => {
  it('libera pagando NO_PRECO, troca A↔B de graça', () => {
    const s = rico(save([CHAR_INICIAL, 'kaua'], 30));
    const i = 0;
    const f0 = s.res.fichas!;
    expect(liberarNo(s, 'kaua', i, 'b')).toBe(true);
    expect(s.elenco.kaua!.nos[i]).toBe('b');
    expect(f0 - s.res.fichas!).toBe(NO_PRECO[i].fichas ?? 0);
    const f1 = s.res.fichas!;
    expect(escolherNo(s, 'kaua', i, 'a')).toBe(true);
    expect(s.res.fichas).toBe(f1);
    expect(noBloqueio(s, 'kaua', i)).toBe('comprado');
  });
  it('bloqueia por nível e não deixa escolher lado sem liberar', () => {
    const s = rico(save([CHAR_INICIAL, 'kaua'], 1));
    const i = ELENCO.kaua.nos.findIndex((n) => n.nv > 1);
    expect(noBloqueio(s, 'kaua', i)).toBe('nivel');
    expect(liberarNo(s, 'kaua', i)).toBe(false);
    expect(escolherNo(s, 'kaua', i, 'b')).toBe(false);
  });
});

describe('especiais', () => {
  it('nv 1 grátis ao chegar no nível; depois cobra; respeita o nível', () => {
    const s = rico(save([CHAR_INICIAL, 'kaua'], 1));
    const [u, i] = especiaisDe(s, 'kaua');
    s.elenco.kaua!.esp = {};
    s.elenco.kaua!.lv = Math.max(ESPECIAL_LIBERA.spU, 1);
    const f0 = s.res.fichas!;
    expect(upEspecial(s, 'kaua', u.move.id)).toBe(true);
    expect(s.res.fichas).toBe(f0);
    expect(upEspecial(s, 'kaua', u.move.id)).toBe(true);
    expect(s.res.fichas!).toBeLessThan(f0);
    if (ESPECIAL_LIBERA.spI > s.elenco.kaua!.lv) expect(upEspecial(s, 'kaua', i.move.id)).toBe(false);
  });
});

describe('arma assinatura', () => {
  it('modelo precisa de planta, paga o preço e gasta a planta; equipar é grátis', () => {
    const s = rico(save());
    const m = ELENCO.kaua.arma.modelos.find((x) => x.nivel === 1)!;
    expect(modelosDe(s, 'kaua').find((x) => x.def.id === m.id)!.estado).toBe('semPlanta');
    expect(liberarModelo(s, 'kaua', m.id)).toBe(false);
    s.elenco.kaua!.plantas.push(m.id);
    const f0 = s.res.fichas!;
    expect(liberarModelo(s, 'kaua', m.id)).toBe(true);
    expect(f0 - s.res.fichas!).toBe(MODELO_PRECO[1].fichas ?? 0);
    expect(s.elenco.kaua!.plantas).not.toContain(m.id);
    const f1 = s.res.fichas!;
    expect(equiparModelo(s, 'kaua', m.id)).toBe(true);
    expect(s.elenco.kaua!.arma.modelo).toBe(m.id);
    expect(s.res.fichas).toBe(f1);
  });
  it('no inicial cada modelo guarda raridade/força próprias', () => {
    const s = rico(save());
    const a = s.elenco.heroi!.arma, m0 = a.modelo;
    const m1 = ELENCO.heroi.arma.modelos.find((x) => x.id !== m0)!.id;
    a.tier = 'raro'; a.nv = 3; a.modelos.push(m1);
    expect(equiparModelo(s, CHAR_INICIAL, m1)).toBe(true);
    expect([a.tier, a.nv]).toEqual(['comum', 1]);
    expect(equiparModelo(s, CHAR_INICIAL, m0)).toBe(true);
    expect([a.tier, a.nv]).toEqual(['raro', 3]);
    expect(a.porModelo?.[m1]).toEqual({ tier: 'comum', nv: 1 });
  });
  it('evoluir pede projetos do personagem; forja sobe ★ até o teto da raridade', () => {
    const s = rico(save());
    expect(evoluirInfo(s, 'kaua')!.bloqueio).toBe('projeto');
    expect(evoluirArma(s, 'kaua')).toBe(false);
    s.elenco.kaua!.projetos = 99;
    expect(evoluirArma(s, 'kaua')).toBe(true);
    expect(s.elenco.kaua!.arma.tier).toBe(TIERS[1]);
    const nv0 = s.elenco.kaua!.arma.nv;
    expect(forjarArma(s, 'kaua')).toBe(true);
    expect(s.elenco.kaua!.arma.nv).toBe(nv0 + 1);
    while (forjaInfo(s, 'kaua') && !forjaInfo(s, 'kaua')!.bloqueio) forjarArma(s, 'kaua');
    expect(forjaInfo(s, 'kaua')?.bloqueio ?? 'max').not.toBeNull();
  });
});

describe('plantas no Mercado', () => {
  it('só aparecem depois de vencer o mapa da planta, e somem depois de compradas', () => {
    const s = rico(save());
    expect(plantasAVenda(s).filter((p) => p.id === 'kaua')).toHaveLength(0);
    const m = ELENCO.kaua.arma.modelos.find((x) => x.nivel === 1 && x.planta)!;
    s.vencidos.push(m.planta!.mapa);
    const it0 = plantasAVenda(s).find((p) => p.id === 'kaua' && p.modelo.id === m.id);
    expect(it0).toBeTruthy();
    expect(it0!.preco.fichas).toBeLessThanOrEqual(PLANTA_MERCADO.fichas!);
    expect(comprarPlanta(s, 'kaua', m.id)).toBe(true);
    expect(s.elenco.kaua!.plantas).toContain(m.id);
    expect(plantasAVenda(s).some((p) => p.id === 'kaua' && p.modelo.id === m.id)).toBe(false);
  });
});

describe('visual', () => {
  it('só o visual inicial (loja paga de re-personalizar/skins vem depois): vestida e nada a comprar', () => {
    const s = rico(save());
    for (const c of CHAR_IDS) {
      expect(ELENCO[c].skins).toHaveLength(1);
      expect(ELENCO[c].skins[0].unlock.tipo).toBe('inicial');
    }
    const sk = ELENCO.kaua.skins[0];
    expect(skinEstado(s, 'kaua', sk)).toBe('equipada');
    expect(comprarSkin(s, 'kaua', sk.id)).toBe(false);
    expect(equiparSkin(s, 'kaua', sk.id)).toBe(true);
  });
});

describe('recrutamento (silhueta)', () => {
  it('chance base + pity; garante na 3ª falha', () => {
    const s = save([CHAR_INICIAL]);
    const id = CHAR_IDS.find((c) => { const u = ELENCO[c].unlock; return !u.inicial && u.ordem === 1; })!;
    const u = ELENCO[id].unlock as { mapa: string };
    let r = recrutaInfo(s, id)!;
    expect(r.pendente).toBe(true);
    expect(r.chanceBase).toBeCloseTo(RECRUTA_CHANCE_BASE);
    s.recrutaPity[u.mapa] = 1;
    r = recrutaInfo(s, id)!;
    expect(r.chanceBase).toBeGreaterThan(RECRUTA_CHANCE_BASE);
    s.recrutaPity[u.mapa] = RECRUTA_PITY_GARANTIA;
    expect(recrutaInfo(s, id)!.garantido).toBe(true);
    expect(recrutaInfo(s, CHAR_INICIAL)).toBeNull();
  });
  it('o 2º recruta do mapa espera o 1º entrar', () => {
    const s = save([CHAR_INICIAL]);
    const dois = CHAR_IDS.find((c) => { const u = ELENCO[c].unlock; return !u.inicial && u.ordem === 2; });
    if (!dois) return;
    const r = recrutaInfo(s, dois)!;
    expect(r.pendente).toBe(false);
    expect(r.antes).toBeTruthy();
  });
  it('cartão de recruta novo: 3 golpes de destaque existentes', () => {
    for (const c of CHAR_IDS) expect(golpesDestaque(c).filter(Boolean)).toHaveLength(3);
  });
});

describe('posse (ponto de extensão da loja)', () => {
  it('possui lê o save hoje e os direitos pagos quando instalados', async () => {
    const { possui, definirDireitos, charDoSave, fonteChar } = await import('../src/game/elenco');
    const s = save([CHAR_INICIAL]);
    expect(possui(s, { tipo: 'char', id: CHAR_INICIAL })).toBe(true);
    expect(possui(s, { tipo: 'char', id: 'kaua' })).toBe(false);
    expect(charDoSave(s, 'kaua')).toBeUndefined();
    definirDireitos({ chars: ['kaua'] });
    expect(possui(s, { tipo: 'char', id: 'kaua' })).toBe(true);
    expect(charDoSave(s, 'kaua')?.lv).toBe(1);
    definirDireitos({});
    expect(possui(s, { tipo: 'skin', char: 'kaua', id: ELENCO.kaua.skins[0].id })).toBe(true);
    expect(fonteChar(CHAR_INICIAL)).toBe('inicial');
    for (const c of CHAR_IDS) expect(['inicial', 'chefe', 'loja', 'evento']).toContain(fonteChar(c));
  });
});
