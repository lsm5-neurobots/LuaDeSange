// Relógio do mundo (relógio LOCAL do aparelho): hora do mundo, fase do dia, clima e Lua de Sangue.
// Só serve pro VISUAL/AMBIENTE da expedição (céu, luz, clima) e pra marcar a noite de Lua de Sangue, que é apenas
// um modificador do mapa (mais enluarados/plenilunares, mais XP e loot). Nada é atacado e não há relógio de servidor.
// Funções puras recebem `ms` (epoch); só agora/setClockOffset/initDebugClock mexem em estado (offset de debug).
//
// Regras (mecanicas2.html, aba Mundo e tempo):
//  - DN-01  1 dia do mundo = 24 min reais (1 h do mundo = 1 min real), alinhado ao epoch: cada expedição pega uma
//           hora/fase do dia diferente (céu e luz andam durante a corrida).
//  - LUA-01 Lua de Sangue: expedição INICIADA entre 18:00 e 23:59 na hora LOCAL do jogador (Date do navegador + offset
//           de debug) é noite de Lua de Sangue do começo ao fim (céu 'lua' fixo, não troca no meio). Fora disso, dia
//           e clima normais. Formas/fúria/recompensa: data/balance.ts (FORMA_CHANCE, FURIA_HP, LUA_*_MUL).
//  - CLM-04 Clima determinístico por bloco de 6 min reais e por mapa (pesos por mapa e por fase do dia).

export const HORA_MS = 3600_000;
/** Hora local (inclusiva) em que a Lua de Sangue nasce; ela vai até a meia-noite local. */
export const LUA_HORA_INICIO = 18;
/** Duração de 1 dia do mundo em ms reais (DN-01: 24 min). */
export const DIA_MUNDO_MS = 24 * 60_000;
/** Bloco de clima em ms reais (CLM-04): o tempo pode mudar a cada bloco. */
export const CLIMA_BLOCO_MS = 6 * 60_000;

export interface Janela { inicio: number; fim: number }

// ---------------- relógio local (+ offset de debug) ----------------
let offsetMs = 0;
/** Desloca o relógio do jogo (debug/E2E: `?relogio`, `?hora`, `?horalocal`, `?lua`). */
export function setClockOffset(ms: number): void { offsetMs = Number.isFinite(ms) ? ms : 0; }
export function getClockOffset(): number { return offsetMs; }
/** Agora no relógio do jogo: Date.now() do aparelho + offset de debug. */
export function agora(): number { return Date.now() + offsetMs; }
/** @deprecated nome antigo de `agora()` (não existe mais servidor). */
export const serverNow = agora;

// ---------------- Lua de Sangue (18:00–23:59 hora local) ----------------
/** 18:00 local do dia (local) de `ms`. Usa Date local, então respeita fuso e horário de verão. */
function inicioLuaDoDia(ms: number): number { const d = new Date(ms); d.setHours(LUA_HORA_INICIO, 0, 0, 0); return d.getTime(); }
/** Meia-noite local que fecha o dia (local) de `ms`. */
function meiaNoiteSeguinte(ms: number): number { const d = new Date(ms); d.setHours(24, 0, 0, 0); return d.getTime(); }

/** Expedição iniciada nesse instante é noite de Lua de Sangue? (18:00 ≤ hora local < 24:00) */
export function luaDeSangueEm(ms: number): boolean {
  return new Date(ms).getHours() >= LUA_HORA_INICIO;
}

/** Janela atual (se `ms` está dentro dela) ou a próxima: hoje 18:00 → meia-noite local. */
export function proximaLuaDeSangue(ms: number): Janela {
  return { inicio: inicioLuaDoDia(ms), fim: meiaNoiteSeguinte(ms) };
}

/** Ms reais até a próxima Lua de Sangue nascer (0 se já está no céu). */
export function msAteLuaDeSangue(ms: number): number {
  return luaDeSangueEm(ms) ? 0 : proximaLuaDeSangue(ms).inicio - ms;
}

/** Estado pronto pra UI (Hub, seleção de mapa, título): ativa agora? quando nasce/acaba e quanto falta. */
export interface LuaStatus {
  /** expedição que sair agora é de Lua de Sangue */
  ativa: boolean;
  inicio: number;
  fim: number;
  /** ativa: quanto falta pra acabar (meia-noite); senão: quanto falta pra nascer (18h) */
  faltaMs: number;
  /** texto curto pronto pro selo */
  texto: string;
}
export function luaDeSangueStatus(ms: number = agora()): LuaStatus {
  const j = proximaLuaDeSangue(ms), ativa = luaDeSangueEm(ms);
  const faltaMs = ativa ? j.fim - ms : j.inicio - ms;
  const texto = ativa
    ? `LUA DE SANGUE ATIVA · mais variações · até 00h (${fmtCountdown(faltaMs)})`
    : `Lua de Sangue às ${LUA_HORA_INICIO}h · faltam ${fmtCountdown(faltaMs)}`;
  return { ativa, inicio: j.inicio, fim: j.fim, faltaMs, texto };
}

// nomes antigos (mesma regra nova; mantidos pra quem já importava)
/** @deprecated use luaDeSangueEm */
export const bloodMoonAt = luaDeSangueEm;
/** @deprecated use proximaLuaDeSangue */
export const nextBloodMoon = proximaLuaDeSangue;
/** A expedição que sair agora é de Lua de Sangue? */
export const nextIsBloodMoon = (_s?: unknown, now: number = agora()): boolean => luaDeSangueEm(now);
/** @deprecated use msAteLuaDeSangue */
export const msUntilBloodMoon = (now: number = agora()): number => msAteLuaDeSangue(now);
/** Janela em andamento nesse instante (ou null). */
export function currentBloodMoon(ms: number): Janela | null {
  return luaDeSangueEm(ms) ? proximaLuaDeSangue(ms) : null;
}

/** "3h12", "12min", "45s" (contagem regressiva do HUD). */
export function fmtCountdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h}h${String(m).padStart(2, '0')}`; }
  if (s >= 60) return `${Math.ceil(s / 60)}min`;
  return `${s}s`;
}
/** "18:42" (mm:ss) — quanto falta para a janela acabar. */
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// ---------------- hora e fase do dia ----------------
export type DayPhase = 'madrugada' | 'manha' | 'tarde' | 'anoitecer' | 'noite';
/** Céu/luz que os mapas e o Hub sabem desenhar. 'lua' = noite de Lua de Sangue. */
export type SkyMode = 'manha' | 'tarde' | 'anoitecer' | 'noite' | 'lua';

export const PHASE_NOME: Record<DayPhase, string> = { madrugada: 'Madrugada', manha: 'Manhã', tarde: 'Tarde', anoitecer: 'Anoitecer', noite: 'Noite' };

/** Hora do mundo (0 ≤ h < 24, fracionária). */
export function worldHour(ms: number): number {
  const r = ((ms % DIA_MUNDO_MS) + DIA_MUNDO_MS) % DIA_MUNDO_MS;
  return (r / DIA_MUNDO_MS) * 24;
}
/** "07:30" da hora do mundo. */
export function fmtWorldHour(ms: number): string {
  const h = worldHour(ms), hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Faixas (horas do mundo): madrugada 0–5 · manhã 5–12 · tarde 12–17 · anoitecer 17–19h30 · noite 19h30–24. */
export function phaseOfHour(h: number): DayPhase {
  if (h < 5) return 'madrugada';
  if (h < 12) return 'manha';
  if (h < 17) return 'tarde';
  if (h < 19.5) return 'anoitecer';
  return 'noite';
}
export const dayPhase = (ms: number): DayPhase => phaseOfHour(worldHour(ms));

/** Céu do ciclo do dia (sem Lua de Sangue): madrugada usa o céu da noite. É o céu de uma expedição normal. */
export function skyDia(ms: number): Exclude<SkyMode, 'lua'> {
  const p = dayPhase(ms);
  return p === 'madrugada' ? 'noite' : p;
}
/** Céu a desenhar fora da expedição (Hub/título): das 18h à meia-noite local, Lua de Sangue (DN-02). */
export function skyMode(ms: number): SkyMode {
  return luaDeSangueEm(ms) ? 'lua' : skyDia(ms);
}
/** Ms reais até a próxima troca de fase do dia (para pré-aquecer a arte antes). */
export function msToNextPhase(ms: number): number {
  const h = worldHour(ms), bounds = [5, 12, 17, 19.5, 24], nb = bounds.find((b) => b > h + 1e-9) ?? 24;
  return ((nb - h) / 24) * DIA_MUNDO_MS;
}
/** É escuro (postes e janelas acesos)? anoitecer, noite, madrugada e Lua de Sangue. */
export const isDark = (m: SkyMode): boolean => m === 'anoitecer' || m === 'noite' || m === 'lua';

// ---------------- clima ----------------
export type Clima = 'limpo' | 'nublado' | 'chuva' | 'tempestade' | 'neblina';
export const CLIMAS: readonly Clima[] = ['limpo', 'nublado', 'chuva', 'tempestade', 'neblina'];
export const CLIMA_NOME: Record<Clima, string> = { limpo: 'Céu limpo', nublado: 'Nublado', chuva: 'Chuva', tempestade: 'Tempestade', neblina: 'Neblina' };

/** Pesos por mapa (Recife/Olinda: tropical, chuva de verão frequente e rápida). 'abrigo' fica no Recife. */
export const CLIMA_PESOS: Record<string, Record<Clima, number>> = {
  marco_zero: { limpo: 36, nublado: 22, chuva: 28, tempestade: 7, neblina: 7 },
  olinda: { limpo: 34, nublado: 24, chuva: 26, tempestade: 6, neblina: 10 },
  veropeso: { limpo: 24, nublado: 22, chuva: 34, tempestade: 10, neblina: 10 }, // Belém: chuva da tarde quase todo dia, neblina de rio
  lapa: { limpo: 32, nublado: 24, chuva: 24, tempestade: 8, neblina: 12 }, // Rio: mormaço, pancada de verão e neblina no morro
  abrigo: { limpo: 36, nublado: 22, chuva: 28, tempestade: 7, neblina: 7 },
};
const PESO_PADRAO: Record<Clima, number> = { limpo: 40, nublado: 25, chuva: 22, tempestade: 5, neblina: 8 };

/** Hash determinístico 0..1 de (bloco, semente do mapa). */
function hash01(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function seedOf(mapId: string): number { let s = 7; for (let i = 0; i < mapId.length; i++) s = (Math.imul(s, 31) + mapId.charCodeAt(i)) | 0; return s; }

/** Índice do bloco de clima de um instante. */
export const climaBlock = (ms: number): number => Math.floor(ms / CLIMA_BLOCO_MS);

/** Clima do mapa nesse instante: sorteio fixo por bloco de 6 min. Neblina só de madrugada e de manhã (senão vira nublado). */
export function weatherAt(ms: number, mapId: string): Clima {
  const w = CLIMA_PESOS[mapId] ?? PESO_PADRAO, b = climaBlock(ms);
  const tot = CLIMAS.reduce((a, k) => a + w[k], 0);
  let r = hash01(b, seedOf(mapId)) * tot, c: Clima = 'limpo';
  for (const k of CLIMAS) { if (r < w[k]) { c = k; break; } r -= w[k]; }
  if (c === 'neblina') { const p = dayPhase(b * CLIMA_BLOCO_MS + CLIMA_BLOCO_MS / 2); if (p !== 'madrugada' && p !== 'manha') c = 'nublado'; }
  return c;
}

/** Efeitos leves do clima na expedição (documentados em CLM-15). */
export const CLIMA_EFEITO: Record<Clima, { alcanceCuspe: number; texto: string }> = {
  limpo: { alcanceCuspe: 1, texto: '' },
  nublado: { alcanceCuspe: 1, texto: '' },
  chuva: { alcanceCuspe: 0.9, texto: 'chuva: cuspidores enxergam 10% menos' },
  tempestade: { alcanceCuspe: 0.9, texto: 'tempestade: relâmpagos atordoam zumbis perto do squad' },
  neblina: { alcanceCuspe: 0.8, texto: 'neblina: cuspidores enxergam 20% menos' },
};

// ---------------- ambiente pronto pra desenhar ----------------
/** `ceu` aqui é o do ciclo do dia (skyDia); a expedição decide 'lua' pelo cfg.lua (fixo na partida). */
export interface Ambiente { ms: number; hora: number; fase: DayPhase; ceu: Exclude<SkyMode, 'lua'>; clima: Clima; lua: Janela | null }
let climaForcado: Clima | null = null;
/** Debug/E2E: força o clima (null = volta ao sorteio). */
export function forceWeather(c: Clima | null): void { climaForcado = c; }
export function ambienteAt(ms: number, mapId: string): Ambiente {
  return { ms, hora: worldHour(ms), fase: dayPhase(ms), ceu: skyDia(ms), clima: climaForcado ?? weatherAt(ms, mapId), lua: currentBloodMoon(ms) };
}

/** Debug/E2E: `?relogio=<ms|ISO>` fixa o relógio do jogo nesse instante (e segue andando; ISO sem fuso = hora local);
 *  `?hora=HH[.f]` pula para essa hora do MUNDO; `?horalocal=HH[.f]` põe o relógio local nessa hora de hoje
 *  (`?lua=1` = 19h, Lua de Sangue; `?lua=0` = 12h); `?clima=chuva` força o clima. */
export function initDebugClock(search: string): void {
  const q = new URLSearchParams(search);
  const r = q.get('relogio');
  if (r) { const t = /^\d+$/.test(r) ? Number(r) : Date.parse(r); if (Number.isFinite(t)) setClockOffset(t - Date.now()); }
  let hl = q.get('horalocal');
  const lu = q.get('lua');
  if ((hl == null || hl === '') && lu != null && lu !== '') hl = lu === '0' ? '12' : '19';
  if (hl != null && hl !== '' && Number.isFinite(+hl)) {
    const now = agora(), d = new Date(now), hh = ((+hl % 24) + 24) % 24;
    d.setHours(Math.floor(hh), Math.round((hh % 1) * 60), 0, 0);
    setClockOffset(getClockOffset() + (d.getTime() - now));
  }
  const h = q.get('hora');
  if (h != null && h !== '' && Number.isFinite(+h)) {
    const now = agora(), dia0 = Math.floor(now / DIA_MUNDO_MS) * DIA_MUNDO_MS;
    let t = dia0 + ((+h % 24) / 24) * DIA_MUNDO_MS;
    // o pulo (< 24 min) não pode atravessar 18:00/00:00 locais e ligar/desligar a Lua de Sangue sem querer
    if (luaDeSangueEm(t) !== luaDeSangueEm(now)) t += t > now ? -DIA_MUNDO_MS : DIA_MUNDO_MS;
    setClockOffset(getClockOffset() + (t - now));
  }
  const c = q.get('clima');
  if (c && (CLIMAS as readonly string[]).includes(c)) forceWeather(c as Clima);
}
