// Energia (game/energia.ts): regeneração por timestamp, teto, relógio voltando, gasto/devolução, bloqueio, isenção da
// verificação, recarga com fichas (preço crescente, limite diário, virada do dia) e o espelho das firestore.rules.
import { describe, expect, it } from 'vitest';
import {
  energiaAgora, energiaInt, podeExpedir, gastar, devolver, devolucao, proximoPontoMs, cheiaEmMs, msAteExpedir,
  custoExpedicao, novaEnergia, normalizarEnergia, tsMs, rebase, recargaInfo, recarregar, precoRecarga, diaLocal,
  energiaIsenta, aplicarEnergiaDebug, energiaGravacaoOk, type ComEnergia, type EnergiaSave,
} from '../src/game/energia';
import {
  ENERGIA_MAX, ENERGIA_REGEN_MS, ENERGIA_TETO, ENERGIA_BONUS_INICIAL, ENERGIA_CUSTO, ENERGIA_RECARGA_PONTOS,
  ENERGIA_RECARGA_PRECO, ENERGIA_RECARGA_LIMITE, ENERGIA_RECARGA_MAPA, ENERGIA_DEVOLVE_FALHA,
} from '../src/data/balance';
import { newGame, migrate, snapshot } from '../src/game/state';

const T0 = new Date(2026, 10, 26, 9, 0, 0).getTime(); // 09:00 local
const MIN = 60_000;
const est = (v: number, t = T0, extra: Partial<ComEnergia> = {}): ComEnergia => ({
  energia: { v, t, rd: 0, rn: 0 }, expedicoes: 5, vencidos: [], res: { fichas: 10_000 }, ...extra,
});

describe('regeneração', () => {
  it('1 ponto a cada ENERGIA_REGEN_MS, calculado pelo timestamp', () => {
    const s = est(10);
    expect(energiaAgora(s, T0)).toBe(10);
    expect(energiaInt(s, T0 + ENERGIA_REGEN_MS - 1)).toBe(10);
    expect(energiaInt(s, T0 + ENERGIA_REGEN_MS)).toBe(11);
    expect(energiaInt(s, T0 + 5 * ENERGIA_REGEN_MS + 1)).toBe(15);
  });
  it('próximo ponto e cheia em', () => {
    const s = est(10);
    expect(proximoPontoMs(s, T0)).toBe(ENERGIA_REGEN_MS);
    expect(proximoPontoMs(s, T0 + ENERGIA_REGEN_MS / 2)).toBe(ENERGIA_REGEN_MS / 2);
    expect(cheiaEmMs(s, T0)).toBe((ENERGIA_MAX - 10) * ENERGIA_REGEN_MS);
    expect(cheiaEmMs(est(ENERGIA_MAX), T0)).toBe(0);
    expect(proximoPontoMs(est(ENERGIA_MAX + 5), T0)).toBe(0);
  });
  it('rebase não muda a energia e guarda a fração', () => {
    const s = est(10);
    rebase(s, T0 + ENERGIA_REGEN_MS * 1.5);
    expect(s.energia.v).toBeCloseTo(11.5);
    expect(energiaAgora(s, T0 + ENERGIA_REGEN_MS * 2)).toBeCloseTo(12);
  });
});

describe('teto', () => {
  it('a regeneração para no máximo', () => {
    expect(energiaAgora(est(ENERGIA_MAX - 1), T0 + 100 * ENERGIA_REGEN_MS)).toBe(ENERGIA_MAX);
  });
  it('acima do máximo (bônus/recarga) não regenera e não passa do teto absoluto', () => {
    expect(energiaAgora(est(ENERGIA_MAX + 7), T0 + 50 * ENERGIA_REGEN_MS)).toBe(ENERGIA_MAX + 7);
    expect(energiaAgora(est(ENERGIA_TETO + 50), T0)).toBe(ENERGIA_TETO);
  });
  it('save novo começa acima do máximo (1ª sessão generosa) e a 1ª expedição é grátis', () => {
    const g = newGame(T0);
    expect(g.energia.v).toBe(ENERGIA_MAX + ENERGIA_BONUS_INICIAL);
    expect(custoExpedicao(g, 'marco_zero')).toBe(0);
    expect(custoExpedicao({ ...g, expedicoes: 1 }, 'marco_zero')).toBe(ENERGIA_CUSTO.marco_zero);
  });
});

describe('relógio voltando para trás', () => {
  it('não regenera, não fica negativo e t não recua', () => {
    const s = est(5, T0);
    expect(energiaAgora(s, T0 - 10 * ENERGIA_REGEN_MS)).toBe(5);
    rebase(s, T0 - 10 * ENERGIA_REGEN_MS);
    expect(s.energia.t).toBe(T0);
    // quando o relógio volta ao normal, o tempo "de trás" não conta duas vezes
    expect(energiaInt(s, T0 + ENERGIA_REGEN_MS)).toBe(6);
  });
  it('energia negativa no save vira 0', () => {
    expect(energiaAgora(est(-20), T0)).toBe(0);
    expect(normalizarEnergia({ v: -3, t: T0 }, T0).v).toBe(0);
  });
  it('recarga com o relógio antes do dia gravado fica bloqueada', () => {
    const s = est(0); s.energia.rd = diaLocal(T0) + 2; s.energia.rn = 1;
    expect(recargaInfo(s, T0)).toMatchObject({ pode: false, motivo: 'relogio' });
    expect(recarregar(s, T0)).toBeNull();
  });
});

describe('gasto e devolução', () => {
  it('gastar tira o custo do mapa; sem energia nada muda', () => {
    const s = est(20);
    expect(gastar(s, 'marco_zero', T0)).toBe(ENERGIA_CUSTO.marco_zero);
    expect(energiaAgora(s, T0)).toBe(20 - ENERGIA_CUSTO.marco_zero);
    const pobre = est(ENERGIA_CUSTO.olinda - 1);
    expect(gastar(pobre, 'olinda', T0)).toBeNull();
    expect(pobre.energia.v).toBe(ENERGIA_CUSTO.olinda - 1);
  });
  it('devolução: vitória 0, saiu logo tudo, recuou/caiu uma fração', () => {
    const c = 20;
    expect(devolucao(c, { sucesso: true, areaAlcancada: 12, arenasLimpas: 20 })).toBe(0);
    expect(devolucao(c, { sucesso: false, areaAlcancada: 1, arenasLimpas: 0 })).toBe(c);
    expect(devolucao(c, { sucesso: false, areaAlcancada: 5, arenasLimpas: 6 })).toBe(Math.floor(c * ENERGIA_DEVOLVE_FALHA));
    expect(devolucao(0, { sucesso: false, areaAlcancada: 1, arenasLimpas: 0 })).toBe(0);
  });
  it('devolver soma de volta (até o teto)', () => {
    const s = est(30);
    const c = gastar(s, 'pelourinho', T0)!;
    expect(devolver(s, c, { sucesso: false, areaAlcancada: 1, arenasLimpas: 0 }, T0)).toBe(c);
    expect(energiaAgora(s, T0)).toBeCloseTo(30);
    const cheio = est(ENERGIA_TETO - 1);
    expect(devolver(cheio, 20, { sucesso: false, areaAlcancada: 1, arenasLimpas: 0 }, T0)).toBe(1);
  });
});

describe('bloqueio sem energia', () => {
  it('podeExpedir e o tempo até poder', () => {
    const s = est(ENERGIA_CUSTO.veropeso - 2);
    expect(podeExpedir(s, 'veropeso', T0)).toBe(false);
    expect(msAteExpedir(s, 'veropeso', T0)).toBe(2 * ENERGIA_REGEN_MS);
    expect(podeExpedir(s, 'veropeso', T0 + 2 * ENERGIA_REGEN_MS)).toBe(true);
  });
});

describe('modo de verificação isento', () => {
  it('?seed, ?fixed, ?rec, ?inicio, roteiro/bot e webdriver não pagam nem bloqueiam', () => {
    for (const q of ['?seed=7', '?fixed=1', '?fixed=step', '?rec=1', '?inicio=3', '?energia=cheia']) expect(energiaIsenta(q)).toBe(true);
    expect(energiaIsenta('', { __HX_ROTEIRO: { evs: [] } })).toBe(true);
    expect(energiaIsenta('', { __HX_BOT: () => {} })).toBe(true);
    expect(energiaIsenta('', { navigator: { webdriver: true } })).toBe(true);
    expect(energiaIsenta('')).toBe(false);
    expect(energiaIsenta('?debug')).toBe(false);
  });
  it('?energia=on/vazia ligam a cobrança mesmo em verificação', () => {
    expect(energiaIsenta('?seed=1&energia=on')).toBe(false);
    expect(energiaIsenta('?energia=vazia', { navigator: { webdriver: true } })).toBe(false);
  });
  it('isento: podeExpedir passa e gastar cobra 0', () => {
    const s = est(0);
    expect(podeExpedir(s, 'pantanal', T0, true)).toBe(true);
    expect(gastar(s, 'pantanal', T0, true)).toBe(0);
    expect(s.energia.v).toBe(0);
  });
  it('?energia=cheia enche e ?energia=vazia zera', () => {
    const s = est(3);
    aplicarEnergiaDebug(s, 'cheia', T0); expect(energiaAgora(s, T0)).toBe(ENERGIA_MAX);
    aplicarEnergiaDebug(s, 'vazia', T0); expect(energiaAgora(s, T0)).toBe(0);
  });
});

describe('recarga com fichas', () => {
  it('preço sobe a cada recarga do dia e acompanha os mapas vencidos', () => {
    expect(precoRecarga(0, 0)).toBe(ENERGIA_RECARGA_PRECO[0]);
    expect(precoRecarga(1, 0)).toBeGreaterThan(precoRecarga(0, 0)!);
    expect(precoRecarga(2, 0)).toBeGreaterThan(precoRecarga(1, 0)!);
    expect(precoRecarga(0, 2)).toBe(Math.round(ENERGIA_RECARGA_PRECO[0] * (1 + 2 * ENERGIA_RECARGA_MAPA)));
    const s = est(0);
    const pagos: number[] = [];
    for (let i = 0; i < ENERGIA_RECARGA_LIMITE; i++) pagos.push(recarregar(s, T0 + i * MIN)!);
    expect(pagos).toEqual(ENERGIA_RECARGA_PRECO.slice(0, ENERGIA_RECARGA_LIMITE));
    expect(s.res!.fichas).toBe(10_000 - pagos.reduce((a, b) => a + b, 0));
    expect(energiaAgora(s, T0 + 3 * MIN)).toBeCloseTo(ENERGIA_RECARGA_LIMITE * ENERGIA_RECARGA_PONTOS, 0);
  });
  it('limite diário', () => {
    const s = est(0);
    for (let i = 0; i < ENERGIA_RECARGA_LIMITE; i++) expect(recarregar(s, T0)).not.toBeNull();
    expect(recargaInfo(s, T0)).toMatchObject({ pode: false, motivo: 'limite', feitas: ENERGIA_RECARGA_LIMITE, preco: null });
    expect(recarregar(s, T0)).toBeNull();
  });
  it('vira o dia à meia-noite local: contador e preço voltam ao começo', () => {
    const quase = new Date(2026, 10, 26, 23, 59, 0).getTime(), depois = new Date(2026, 10, 27, 0, 1, 0).getTime();
    const s = est(0, quase);
    for (let i = 0; i < ENERGIA_RECARGA_LIMITE; i++) recarregar(s, quase);
    expect(recargaInfo(s, quase).motivo).toBe('limite');
    s.energia = { ...s.energia, v: 0, t: depois }; // gastou nas expedições
    const r = recargaInfo(s, depois);
    expect(r).toMatchObject({ pode: true, feitas: 0, preco: ENERGIA_RECARGA_PRECO[0] });
    expect(recarregar(s, depois)).toBe(ENERGIA_RECARGA_PRECO[0]);
    expect(s.energia.rd).toBe(diaLocal(depois));
    expect(s.energia.rn).toBe(1);
  });
  it('sem fichas ou passando do teto não recarrega', () => {
    expect(recargaInfo(est(0, T0, { res: { fichas: 1 } }), T0).motivo).toBe('fichas');
    expect(recargaInfo(est(ENERGIA_TETO - 1), T0).motivo).toBe('teto');
  });
});

describe('save', () => {
  it('a energia vai e volta no save v4 (inclusive t como Timestamp do Firestore)', () => {
    const g = newGame(T0);
    g.hero = { nome: 'Lia' } as never;
    g.energia = { v: 12.5, t: T0, rd: 20000, rn: 2 };
    const sv = snapshot(g);
    expect(sv.energia).toEqual({ v: 12.5, t: T0, rd: 20000, rn: 2 });
    const back = migrate({ ...JSON.parse(JSON.stringify(sv)), energia: { ...sv.energia, t: { seconds: T0 / 1000, nanoseconds: 0 } } })!;
    expect(back.energia).toEqual({ v: 12.5, t: T0, rd: 20000, rn: 2 });
  });
  it('save antigo sem energia ganha a barra cheia', () => {
    expect(normalizarEnergia(undefined, T0)).toEqual({ v: ENERGIA_MAX, t: T0, rd: 0, rn: 0 });
    expect(tsMs({ toMillis: () => 42 })).toBe(42);
    expect(novaEnergia(T0).v).toBe(ENERGIA_MAX + ENERGIA_BONUS_INICIAL);
  });
});

describe('espelho das firestore.rules (energiaOk)', () => {
  const S = 1000, H = 3600 * S;
  const a: EnergiaSave = { v: 10, t: T0, rd: 0, rn: 0 };
  const ok = (depois: EnergiaSave, now: number, extra: Partial<Parameters<typeof energiaGravacaoOk>[0]> = {}) =>
    energiaGravacaoOk({ antes: a, depois, agoraServidor: now, fechouExpedicao: false, tServidor: true, ...extra });
  it('aceita a regeneração que o tempo do servidor explica', () => {
    expect(ok({ ...a, v: 14, t: T0 + H }, T0 + H)).toBe(true); // 1 h = 4 pontos
    expect(ok({ ...a, v: ENERGIA_MAX, t: T0 + 100 * H }, T0 + 100 * H)).toBe(true);
  });
  it('recusa relógio do aparelho adiantado (energia que o servidor não viu passar)', () => {
    expect(ok({ ...a, v: 10 + 8, t: T0 + H }, T0 + H)).toBe(false); // diz 2 h, servidor viu 1 h
    expect(ok({ ...a, v: ENERGIA_MAX + 1, t: T0 + 100 * H }, T0 + 100 * H)).toBe(false); // passou do máximo sem recarga
  });
  it('t tem de ser o tempo do servidor quando a energia muda', () => {
    expect(ok({ ...a, v: 5, t: T0 + H }, T0 + H, { tServidor: false })).toBe(false);
    expect(energiaGravacaoOk({ antes: a, depois: a, agoraServidor: T0 + H, fechouExpedicao: false, tServidor: false })).toBe(true); // sem mudança
  });
  it('gasto (para baixo) sempre passa; negativo e acima do teto não', () => {
    expect(ok({ ...a, v: 0, t: T0 + S }, T0 + S)).toBe(true);
    expect(ok({ ...a, v: -1, t: T0 + S }, T0 + S)).toBe(false);
    expect(ok({ ...a, v: ENERGIA_TETO + 1, t: T0 + S }, T0 + S)).toBe(false);
  });
  it('recargas: só as novas do dia, dentro do limite; o dia não recua', () => {
    const dia = Math.floor(T0 / 86_400_000);
    expect(ok({ v: 10 + ENERGIA_RECARGA_PONTOS, t: T0 + S, rd: dia, rn: 1 }, T0 + S)).toBe(true);
    expect(ok({ v: 10 + 2 * ENERGIA_RECARGA_PONTOS, t: T0 + S, rd: dia, rn: 1 }, T0 + S)).toBe(false);
    expect(ok({ v: 10, t: T0 + S, rd: dia, rn: ENERGIA_RECARGA_LIMITE + 1 }, T0 + S)).toBe(false);
    const ontem = { v: 10, t: T0, rd: dia, rn: 3 };
    expect(energiaGravacaoOk({ antes: ontem, depois: { v: 10 + ENERGIA_RECARGA_PONTOS, t: T0 + S, rd: dia + 1, rn: 1 }, agoraServidor: T0 + S, fechouExpedicao: false, tServidor: true })).toBe(true);
    expect(energiaGravacaoOk({ antes: ontem, depois: { v: 10, t: T0 + S, rd: dia - 1, rn: 0 }, agoraServidor: T0 + S, fechouExpedicao: false, tServidor: true })).toBe(false);
    expect(ok({ v: 10, t: T0 + S, rd: dia + 5, rn: 0 }, T0 + S)).toBe(false); // dia no futuro
  });
  it('devolução só quando a escrita fecha uma expedição', () => {
    expect(ok({ ...a, v: 20, t: T0 + S }, T0 + S)).toBe(false);
    expect(ok({ ...a, v: 20, t: T0 + S }, T0 + S, { fechouExpedicao: true })).toBe(true);
  });
  it('doc novo / save sem energia: até máximo + bônus inicial', () => {
    const novo = (v: number) => energiaGravacaoOk({ antes: null, depois: { v, t: T0, rd: 0, rn: 0 }, agoraServidor: T0, fechouExpedicao: false, tServidor: true });
    expect(novo(ENERGIA_MAX + ENERGIA_BONUS_INICIAL)).toBe(true);
    expect(novo(ENERGIA_MAX + ENERGIA_BONUS_INICIAL + 1)).toBe(false);
  });
});
