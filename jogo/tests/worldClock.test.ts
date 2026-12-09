import { describe, it, expect, afterEach } from 'vitest';
import {
  bloodMoonAt, nextBloodMoon, currentBloodMoon, DIA_MUNDO_MS, CLIMA_BLOCO_MS, luaDeSangueEm, proximaLuaDeSangue, msAteLuaDeSangue,
  luaDeSangueStatus, skyDia, LUA_HORA_INICIO,
  worldHour, dayPhase, phaseOfHour, skyMode, msToNextPhase, weatherAt, climaBlock, CLIMAS, fmtCountdown, fmtClock, fmtWorldHour,
  setClockOffset, serverNow, agora, initDebugClock, forceWeather, ambienteAt, nextIsBloodMoon, msUntilBloodMoon, type Clima,
} from '../src/game/worldClock';

const D = Date.UTC(2026, 10, 8); // 08/11/2026 00:00 UTC
const H = 3600_000, MIN = 60_000;
/** instante na hora LOCAL (o teste vale em qualquer fuso) */
const L = (h: number, m = 0, s = 0, ms = 0, dia = 8) => new Date(2026, 10, dia, h, m, s, ms).getTime();

afterEach(() => { setClockOffset(0); forceWeather(null); });

describe('Lua de Sangue: expedição iniciada das 18:00 às 23:59 (hora local)', () => {
  it('fronteiras exatas', () => {
    expect(LUA_HORA_INICIO).toBe(18);
    expect(luaDeSangueEm(L(17, 59, 59, 999))).toBe(false);
    expect(luaDeSangueEm(L(17, 59))).toBe(false);
    expect(luaDeSangueEm(L(18, 0))).toBe(true);
    expect(luaDeSangueEm(L(21, 30))).toBe(true);
    expect(luaDeSangueEm(L(23, 59))).toBe(true);
    expect(luaDeSangueEm(L(23, 59, 59, 999))).toBe(true);
    expect(luaDeSangueEm(L(0, 0, 0, 0, 9))).toBe(false);
    expect(luaDeSangueEm(L(9, 0))).toBe(false);
    expect(luaDeSangueEm(L(12, 15))).toBe(false); // a janela antiga (00:00/12:00 UTC) não existe mais
    expect(bloodMoonAt).toBe(luaDeSangueEm);
  });
  it('proximaLuaDeSangue devolve a de hoje (atual ou próxima) e a de amanhã depois da meia-noite', () => {
    expect(proximaLuaDeSangue(L(10, 0))).toEqual({ inicio: L(18, 0), fim: L(0, 0, 0, 0, 9) });
    expect(proximaLuaDeSangue(L(19, 0))).toEqual({ inicio: L(18, 0), fim: L(0, 0, 0, 0, 9) });
    expect(proximaLuaDeSangue(L(0, 0, 0, 0, 9))).toEqual({ inicio: L(18, 0, 0, 0, 9), fim: L(0, 0, 0, 0, 10) });
    expect(nextBloodMoon(L(10, 0))).toEqual(proximaLuaDeSangue(L(10, 0)));
    expect(currentBloodMoon(L(17, 0))).toBeNull();
    expect(currentBloodMoon(L(18, 1))).toEqual({ inicio: L(18, 0), fim: L(0, 0, 0, 0, 9) });
  });
  it('contagem e status pra UI', () => {
    expect(msAteLuaDeSangue(L(15, 50))).toBe(2 * H + 10 * MIN);
    expect(msAteLuaDeSangue(L(18, 0))).toBe(0);
    expect(msUntilBloodMoon(L(17, 0))).toBe(H);
    expect(nextIsBloodMoon(undefined, L(18, 0))).toBe(true);
    expect(nextIsBloodMoon(undefined, L(17, 59))).toBe(false);
    const a = luaDeSangueStatus(L(15, 50));
    expect(a).toMatchObject({ ativa: false, faltaMs: 2 * H + 10 * MIN });
    expect(a.texto).toBe('Lua de Sangue às 18h · faltam 2h10');
    const b = luaDeSangueStatus(L(22, 0));
    expect(b).toMatchObject({ ativa: true, faltaMs: 2 * H });
    expect(b.texto).toContain('LUA DE SANGUE ATIVA');
    expect(serverNow).toBe(agora); // nome antigo = relógio local
  });
  it('céu: Hub/título pintam lua das 18h à 0h; o céu da expedição (skyDia/ambiente) nunca vira lua sozinho', () => {
    expect(skyMode(L(19, 0))).toBe('lua');
    expect(skyMode(L(10, 0))).not.toBe('lua');
    for (let t = L(18, 0); t < L(23, 59); t += 7 * MIN) {
      expect(skyDia(t)).not.toBe('lua');
      expect(ambienteAt(t, 'olinda').ceu).not.toBe('lua');
      expect(ambienteAt(t, 'olinda').lua).not.toBeNull();
    }
  });
});

describe('hora e fase do dia (1 dia do mundo = 24 min reais)', () => {
  it('1 min real = 1 h do mundo', () => {
    expect(worldHour(D + 12 * H)).toBe(0);
    expect(worldHour(D + MIN)).toBeCloseTo(1); // 1 min real = 1 h do mundo
    expect(worldHour(D + 12 * MIN)).toBeCloseTo(12);
    expect(fmtWorldHour(D + 7 * MIN + 30_000)).toBe('07:30');
  });
  it('faixas', () => {
    expect(phaseOfHour(0)).toBe('madrugada');
    expect(phaseOfHour(4.99)).toBe('madrugada');
    expect(phaseOfHour(5)).toBe('manha');
    expect(phaseOfHour(12)).toBe('tarde');
    expect(phaseOfHour(17)).toBe('anoitecer');
    expect(phaseOfHour(19.49)).toBe('anoitecer');
    expect(phaseOfHour(19.5)).toBe('noite');
    expect(dayPhase(D + 2 * H + 9 * MIN)).toBe('manha'); // fora da janela: 09h do mundo
  });
  it('céu do dia: madrugada usa o céu da noite', () => {
    expect(skyDia(D + 2 * H + 2 * MIN)).toBe('noite'); // 02h
    expect(skyDia(D + 2 * H + 8 * MIN)).toBe('manha');
    expect(skyDia(D + 2 * H + 14 * MIN)).toBe('tarde');
    expect(skyDia(D + 2 * H + 18 * MIN)).toBe('anoitecer');
    expect(skyDia(D + 2 * H + 21 * MIN)).toBe('noite');
  });
  it('msToNextPhase aponta a próxima troca', () => {
    const t = D + 2 * H + 10 * MIN; // 10h → tarde às 12h = 2 min reais
    expect(msToNextPhase(t)).toBeCloseTo(2 * MIN, -1);
    expect(dayPhase(t + msToNextPhase(t) + 1)).toBe('tarde');
  });
});

describe('clima determinístico por bloco e mapa', () => {
  it('mesmo bloco = mesmo clima; varia entre blocos', () => {
    const t = D + 3 * H;
    for (const m of ['marco_zero', 'olinda', 'abrigo']) {
      const c = weatherAt(t, m);
      expect(weatherAt(t + 1000, m)).toBe(c);
      expect(weatherAt(climaBlock(t) * CLIMA_BLOCO_MS, m)).toBe(c);
      expect(CLIMAS).toContain(c);
    }
    const seen = new Set<Clima>();
    for (let i = 0; i < 400; i++) seen.add(weatherAt(D + i * CLIMA_BLOCO_MS, 'marco_zero'));
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });
  it('Recife é tropical: chuva frequente; neblina só de madrugada/manhã', () => {
    const n: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) {
      const t = D + i * CLIMA_BLOCO_MS, c = weatherAt(t, 'marco_zero');
      n[c] = (n[c] ?? 0) + 1;
      if (c === 'neblina') expect(['madrugada', 'manha']).toContain(dayPhase(climaBlock(t) * CLIMA_BLOCO_MS + CLIMA_BLOCO_MS / 2));
    }
    expect((n.chuva ?? 0) + (n.tempestade ?? 0)).toBeGreaterThan(4000 * 0.25);
    expect(n.limpo ?? 0).toBeGreaterThan(4000 * 0.25);
  });
  it('mapas diferentes não andam juntos', () => {
    let diff = 0;
    for (let i = 0; i < 200; i++) if (weatherAt(D + i * CLIMA_BLOCO_MS, 'marco_zero') !== weatherAt(D + i * CLIMA_BLOCO_MS, 'olinda')) diff++;
    expect(diff).toBeGreaterThan(40);
  });
});

describe('relógio do servidor e debug', () => {
  it('offset e ?relogio / ?hora / ?clima', () => {
    setClockOffset(5 * H);
    expect(Math.abs(serverNow() - (Date.now() + 5 * H))).toBeLessThan(50);
    setClockOffset(0);
    initDebugClock('?relogio=' + L(19, 18, 42));
    expect(luaDeSangueEm(serverNow())).toBe(true);
    setClockOffset(0);
    initDebugClock('?relogio=2026-11-08T17:30:00'); // ISO sem fuso = hora local
    expect(luaDeSangueEm(serverNow())).toBe(false);
    setClockOffset(0);
    initDebugClock('?horalocal=20.5');
    expect(new Date(serverNow()).getHours()).toBe(20);
    expect(luaDeSangueEm(serverNow())).toBe(true);
    setClockOffset(0);
    initDebugClock('?lua=1');
    expect(luaDeSangueEm(serverNow())).toBe(true);
    initDebugClock('?lua=0');
    expect(luaDeSangueEm(serverNow())).toBe(false);
    setClockOffset(0);
    initDebugClock('?horalocal=17.99&hora=14'); // o pulo da hora do mundo não atravessa as 18h
    expect(dayPhase(serverNow())).toBe('tarde');
    expect(luaDeSangueEm(serverNow())).toBe(false);
    setClockOffset(0);
    initDebugClock('?horalocal=18.01&hora=3');
    expect(luaDeSangueEm(serverNow())).toBe(true);
    expect(dayPhase(serverNow())).toBe('madrugada');
    initDebugClock('?clima=tempestade');
    expect(ambienteAt(serverNow(), 'olinda').clima).toBe('tempestade');
  });
  it('formatos do HUD', () => {
    expect(fmtCountdown(3 * H + 12 * MIN)).toBe('3h12');
    expect(fmtCountdown(11 * MIN + 1000)).toBe('12min');
    expect(fmtCountdown(45_000)).toBe('45s');
    expect(fmtClock(18 * MIN + 42_000)).toBe('18:42');
  });
});
