// ENERGIA: barra que enche com o tempo real; partir numa expedição gasta. Números em data/balance.ts (bloco ENERGIA).
// Lógica pura: tudo recebe `agoraMs` (epoch). Nada de timer: a energia é calculada do par guardado { v, t }
// (valor `v` no instante `t`). Cada mudança "rebaseia" o par para o instante atual.
//
// Relógio: `relogioEnergia()` = agora() (worldClock, com o offset de debug) + offset do SERVIDOR quando logado
// (services/relogioServidor, medido no Firestore). Sem Firebase, relógio local.
// Relógio voltando para trás (agoraMs < t): não regenera, não fica negativo e `t` não recua (senão o tempo
// "devolvido" contaria duas vezes quando o relógio voltasse ao normal).
//
// Firestore: `t` é gravado como serverTimestamp() (services/firebaseRemoto) e as rules conferem com request.time que
// `v` não passa do que o tempo explica (firestore.rules → energiaOk). Espelho das rules: `energiaGravacaoOk` (testes).
import {
  ENERGIA_MAX, ENERGIA_REGEN_MS, ENERGIA_TETO, ENERGIA_BONUS_INICIAL, ENERGIA_CUSTO, ENERGIA_CUSTO_PADRAO,
  ENERGIA_DEVOLVE_FALHA, ENERGIA_RECARGA_PONTOS, ENERGIA_RECARGA_PRECO, ENERGIA_RECARGA_LIMITE, ENERGIA_RECARGA_MAPA,
  ENERGIA_FOLGA_S,
} from '../data/balance';
import { agora } from './worldClock';
import { offsetServidor } from '../services/relogioServidor';
import { DEBUG } from '../core/debug';

/** No save: `v` = energia no instante `t` (ms, pode ter fração); `rd` = dia local da última recarga com fichas;
 *  `rn` = recargas feitas nesse dia. */
export interface EnergiaSave { v: number; t: number; rd: number; rn: number }

/** O mínimo do estado que a energia usa (GameState e SaveV4 servem). */
export interface ComEnergia {
  energia: EnergiaSave;
  expedicoes?: number;
  vencidos?: string[];
  res?: Record<string, number>;
}

/** Ponto de extensão: hoje só fichas. Compra com dinheiro real entra aqui, validada no servidor (não implementado). */
export type FonteRecarga = 'fichas';
export const FONTE_RECARGA: readonly FonteRecarga[] = ['fichas'];

const DIA_MS = 86_400_000;
const EPS = 1e-9;

// ---------------- relógio ----------------
/** Agora no relógio da energia: relógio do jogo (com debug) + offset do servidor (0 sem Firebase). */
export function relogioEnergia(): number { return agora() + offsetServidor(); }

/** Dia LOCAL (fuso do aparelho) de um instante, como inteiro: muda à meia-noite local. */
export function diaLocal(ms: number): number {
  return Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / DIA_MS);
}

// ---------------- save ----------------
/** Save novo: cheia + bônus da 1ª sessão (acima do máximo). */
export function novaEnergia(agoraMs: number): EnergiaSave {
  return { v: ENERGIA_MAX + ENERGIA_BONUS_INICIAL, t: agoraMs, rd: 0, rn: 0 };
}

/** ms de um `t` vindo do disco: número, Timestamp do Firestore (toMillis) ou {seconds, nanoseconds} (JSON). */
export function tsMs(t: unknown): number | null {
  if (typeof t === 'number' && Number.isFinite(t)) return t;
  if (t && typeof t === 'object') {
    const o = t as { toMillis?: () => number; seconds?: number; nanoseconds?: number; _seconds?: number };
    if (typeof o.toMillis === 'function') { const v = o.toMillis(); return Number.isFinite(v) ? v : null; }
    const sec = o.seconds ?? o._seconds;
    if (typeof sec === 'number') return sec * 1000 + Math.floor((o.nanoseconds ?? 0) / 1e6);
  }
  return null;
}

/** Normaliza o campo do disco. Save antigo sem energia ganha a barra cheia (sem o bônus de save novo). */
export function normalizarEnergia(raw: unknown, agoraMs: number): EnergiaSave {
  if (!raw || typeof raw !== 'object') return { v: ENERGIA_MAX, t: agoraMs, rd: 0, rn: 0 };
  const r = raw as Record<string, unknown>;
  const v = Number(r.v);
  const t = tsMs(r.t);
  const rd = Math.floor(Number(r.rd));
  const rn = Math.floor(Number(r.rn));
  return {
    v: Number.isFinite(v) ? Math.max(0, Math.min(ENERGIA_TETO, v)) : ENERGIA_MAX,
    t: t ?? agoraMs,
    rd: Number.isFinite(rd) && rd > 0 ? rd : 0,
    rn: Number.isFinite(rn) ? Math.max(0, Math.min(ENERGIA_RECARGA_LIMITE, rn)) : 0,
  };
}

// ---------------- leitura ----------------
/** Energia agora (com fração). Acima do máximo não regenera; relógio para trás não regenera. */
export function energiaDe(e: EnergiaSave, agoraMs: number): number {
  const v = Math.max(0, e.v);
  if (v >= ENERGIA_MAX) return Math.min(ENERGIA_TETO, v);
  const dt = Math.max(0, agoraMs - e.t);
  return Math.min(ENERGIA_MAX, v + dt / ENERGIA_REGEN_MS);
}
export function energiaAgora(s: ComEnergia, agoraMs: number): number { return energiaDe(s.energia, agoraMs); }
/** Pontos inteiros (o que a UI mostra e o que paga custos). */
export function energiaInt(s: ComEnergia, agoraMs: number): number { return Math.floor(energiaAgora(s, agoraMs) + EPS); }

/** ms até o próximo ponto inteiro (0 = cheia ou acima). */
export function proximoPontoMs(s: ComEnergia, agoraMs: number): number {
  const v = energiaAgora(s, agoraMs);
  if (v >= ENERGIA_MAX - EPS) return 0;
  const falta = Math.floor(v + EPS) + 1 - v;
  return Math.max(0, Math.ceil(falta * ENERGIA_REGEN_MS));
}
/** ms até a barra encher (0 = cheia ou acima). */
export function cheiaEmMs(s: ComEnergia, agoraMs: number): number {
  const v = energiaAgora(s, agoraMs);
  return v >= ENERGIA_MAX - EPS ? 0 : Math.ceil((ENERGIA_MAX - v) * ENERGIA_REGEN_MS);
}
/** ms até ter `n` pontos (0 = já tem; Infinity = acima do máximo, só com recarga). */
export function msAteTer(s: ComEnergia, n: number, agoraMs: number): number {
  const v = energiaAgora(s, agoraMs);
  if (v + EPS >= n) return 0;
  if (n > ENERGIA_MAX) return Infinity;
  return Math.ceil((n - v) * ENERGIA_REGEN_MS);
}

// ---------------- expedição ----------------
/** Custo para partir no mapa. A 1ª expedição do save (tutorial) é grátis. */
export function custoMapa(mapId: string): number { return ENERGIA_CUSTO[mapId] ?? ENERGIA_CUSTO_PADRAO; }
export function custoExpedicao(s: ComEnergia, mapId: string): number {
  return (s.expedicoes ?? 0) === 0 ? 0 : custoMapa(mapId);
}
export function podeExpedir(s: ComEnergia, mapId: string, agoraMs: number, isento = false): boolean {
  return isento || energiaAgora(s, agoraMs) + EPS >= custoExpedicao(s, mapId);
}
/** ms até poder partir nesse mapa (0 = já pode). */
export function msAteExpedir(s: ComEnergia, mapId: string, agoraMs: number): number {
  return msAteTer(s, custoExpedicao(s, mapId), agoraMs);
}

/** Leva o par {v, t} para o instante atual (sem mudar a energia). `t` nunca recua. */
export function rebase(s: ComEnergia, agoraMs: number): void {
  const v = energiaAgora(s, agoraMs);
  s.energia = { ...s.energia, v, t: Math.max(s.energia.t, agoraMs) };
}

/** Gasta o custo da expedição. Devolve o custo gasto, ou null se não tem energia (nada muda). Isento: gasta 0. */
export function gastar(s: ComEnergia, mapId: string, agoraMs: number, isento = false): number | null {
  if (isento) return 0;
  const c = custoExpedicao(s, mapId);
  if (!podeExpedir(s, mapId, agoraMs)) return null;
  rebase(s, agoraMs);
  s.energia.v = Math.max(0, s.energia.v - c);
  return c;
}

/** O que o resultado precisa dizer para a devolução. */
export interface ResultadoEnergia { sucesso: boolean; areaAlcancada: number; arenasLimpas: number }
/** Quanto do custo volta: venceu 0; saiu logo (área 1, nenhuma arena) tudo; recuou/caiu ENERGIA_DEVOLVE_FALHA. */
export function devolucao(custo: number, r: ResultadoEnergia): number {
  if (custo <= 0 || r.sucesso) return 0;
  if (r.areaAlcancada <= 1 && r.arenasLimpas <= 0) return custo;
  return Math.floor(custo * ENERGIA_DEVOLVE_FALHA);
}
/** Devolve parte do custo conforme o resultado (pode passar do máximo, não do teto). Devolve os pontos devolvidos. */
export function devolver(s: ComEnergia, custo: number, r: ResultadoEnergia, agoraMs: number): number {
  const n = devolucao(custo, r);
  if (n <= 0) return 0;
  rebase(s, agoraMs);
  const antes = s.energia.v;
  s.energia.v = Math.min(ENERGIA_TETO, antes + n);
  return s.energia.v - antes;
}

// ---------------- recarga com fichas ----------------
export interface RecargaInfo {
  /** recargas feitas hoje (dia local) e o limite */
  feitas: number; limite: number;
  /** preço da próxima (null = limite do dia) */
  preco: number | null;
  /** pode comprar agora (tem fichas, não passa do teto, dentro do limite) */
  pode: boolean;
  motivo: '' | 'limite' | 'fichas' | 'teto' | 'relogio';
}
export function precoRecarga(n: number, vencidos: number): number | null {
  if (n >= ENERGIA_RECARGA_LIMITE || n >= ENERGIA_RECARGA_PRECO.length) return null;
  return Math.round(ENERGIA_RECARGA_PRECO[n] * (1 + ENERGIA_RECARGA_MAPA * Math.max(0, vencidos)));
}
export function recargaInfo(s: ComEnergia, agoraMs: number): RecargaInfo {
  const dia = diaLocal(agoraMs), e = s.energia;
  const limite = ENERGIA_RECARGA_LIMITE;
  // relógio voltou para antes do dia da última recarga: bloqueia (o dia gravado nunca recua)
  if (dia < e.rd) return { feitas: e.rn, limite, preco: null, pode: false, motivo: 'relogio' };
  const feitas = dia > e.rd ? 0 : e.rn;
  const preco = precoRecarga(feitas, (s.vencidos ?? []).length);
  if (preco == null) return { feitas, limite, preco, pode: false, motivo: 'limite' };
  if (energiaAgora(s, agoraMs) + ENERGIA_RECARGA_PONTOS > ENERGIA_TETO + EPS) return { feitas, limite, preco, pode: false, motivo: 'teto' };
  if ((s.res?.fichas ?? 0) < preco) return { feitas, limite, preco, pode: false, motivo: 'fichas' };
  return { feitas, limite, preco, pode: true, motivo: '' };
}
/** Compra uma recarga com fichas. Devolve o preço pago, ou null se não pôde (nada muda). */
export function recarregar(s: ComEnergia, agoraMs: number, fonte: FonteRecarga = 'fichas'): number | null {
  if (fonte !== 'fichas' || !s.res) return null;
  const info = recargaInfo(s, agoraMs);
  if (!info.pode || info.preco == null) return null;
  rebase(s, agoraMs);
  s.res.fichas = (s.res.fichas ?? 0) - info.preco;
  s.energia.v = Math.min(ENERGIA_TETO, s.energia.v + ENERGIA_RECARGA_PONTOS);
  s.energia.rd = diaLocal(agoraMs);
  s.energia.rn = info.feitas + 1;
  return info.preco;
}

// ---------------- modos de verificação e debug ----------------
/** ?energia=cheia (enche) · ?energia=vazia (zera, para ver o bloqueio) · ?energia=on (cobra mesmo em verificação). */
export function energiaDaUrl(search: string): 'cheia' | 'vazia' | 'on' | null {
  if (!DEBUG) return null; // produção: nenhum parâmetro de URL mexe na energia
  const v = new URLSearchParams(search).get('energia');
  return v === 'cheia' || v === 'vazia' || v === 'on' ? v : null;
}
/**
 * Verificação/debug não paga energia nem é bloqueada: ?seed, ?fixed, ?rec, ?inicio, roteiro/bot injetado
 * (window.__HX_ROTEIRO / __HX_BOT), navegador automatizado (navigator.webdriver: E2E) e ?energia=cheia.
 * ?energia=on / ?energia=vazia desligam a isenção (para testar o bloqueio de propósito).
 * Só com DEBUG (dev server ou build de teste, core/debug.ts): em produção nada isenta e a URL não mexe na energia.
 */
export function energiaIsenta(search: string, win: { __HX_ROTEIRO?: unknown; __HX_BOT?: unknown; navigator?: { webdriver?: boolean } } = {}): boolean {
  if (!DEBUG) return false; // produção (build sem VITE_LDS_DEBUG): ninguém é isento
  const q = new URLSearchParams(search), modo = energiaDaUrl(search);
  if (modo === 'on' || modo === 'vazia') return false;
  if (modo === 'cheia') return true;
  return q.has('seed') || q.has('fixed') || q.get('rec') === '1' || q.has('inicio') || !!win.__HX_ROTEIRO || !!win.__HX_BOT || !!win.navigator?.webdriver;
}
/** Isenção do navegador atual. */
export function energiaIsentaAqui(): boolean {
  if (!DEBUG || typeof location === 'undefined') return false;
  return energiaIsenta(location.search, typeof window !== 'undefined' ? (window as never) : {});
}
/** Aplica ?energia=cheia|vazia no estado (uma vez por carga; a UI chama). */
export function aplicarEnergiaDebug(s: ComEnergia, modo: ReturnType<typeof energiaDaUrl>, agoraMs: number): boolean {
  if (modo === 'cheia') { s.energia = { ...s.energia, v: Math.max(ENERGIA_MAX, energiaAgora(s, agoraMs)), t: Math.max(s.energia.t, agoraMs) }; return true; }
  if (modo === 'vazia') { s.energia = { ...s.energia, v: 0, t: Math.max(s.energia.t, agoraMs) }; return true; }
  return false;
}

// ---------------- espelho das rules (firestore.rules → energiaOk) ----------------
export interface GravacaoEnergia {
  /** energia já gravada (null = doc novo ou save antigo sem energia); `t` em ms do servidor */
  antes: EnergiaSave | null;
  depois: EnergiaSave;
  /** request.time em ms */
  agoraServidor: number;
  /** a escrita também fecha uma expedição (expedicoes + 1): permite devolução até o maior custo */
  fechouExpedicao: boolean;
  /** depois.t foi gravado com serverTimestamp() (== request.time) */
  tServidor: boolean;
}
/** Mesma regra das firestore.rules, em TS, para testar sem emulador. */
export function energiaGravacaoOk(g: GravacaoEnergia): boolean {
  const { antes: a, depois: d, agoraServidor: now } = g;
  const diaSrv = Math.floor(now / DIA_MS);
  const formaOk = d.v >= 0 && d.v <= ENERGIA_TETO && d.rn >= 0 && d.rn <= ENERGIA_RECARGA_LIMITE && Number.isInteger(d.rd) && Number.isInteger(d.rn) && d.rd <= diaSrv + 1;
  if (!formaOk) return false;
  const igual = a != null && a.v === d.v && a.t === d.t && a.rd === d.rd && a.rn === d.rn;
  if (igual) return true;
  if (!g.tServidor) return false;
  if (a == null) return d.v <= ENERGIA_MAX + ENERGIA_BONUS_INICIAL + d.rn * ENERGIA_RECARGA_PONTOS;
  if (d.rd < a.rd) return false;
  const novas = d.rd === a.rd ? d.rn - a.rn : d.rn;
  if (novas < 0) return false;
  const seg = Math.max(0, Math.floor((now - a.t) / 1000));
  const regen = a.v >= ENERGIA_MAX ? a.v : Math.min(ENERGIA_MAX, a.v + (seg + ENERGIA_FOLGA_S) / (ENERGIA_REGEN_MS / 1000));
  const extra = novas * ENERGIA_RECARGA_PONTOS + (g.fechouExpedicao ? Math.max(ENERGIA_CUSTO_PADRAO, ...Object.values(ENERGIA_CUSTO)) : 0);
  return d.v <= regen + extra + 1e-6;
}
