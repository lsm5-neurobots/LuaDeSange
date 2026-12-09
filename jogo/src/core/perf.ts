// Log de desempenho por quadro (verificação do prompt padrão CI): `?perf=1` liga.
// Custo quase zero e SEM alocação por quadro: buffers Float64Array pré-alocados em anel; só performance.now() e escrita em índice.
// Etapas da expedição: update (simulação), render (draw/compose do canvas), hud (DOM a 10 Hz + ambiente), idle (pré-geração
// em segundo plano), total (trabalho do quadro) e raf (intervalo entre callbacks de requestAnimationFrame).
// window.__perf.dump() → média, p50, p95, p99, máx e histograma de cada etapa.

import { DEBUG } from './debug';

export const PERF_STAGES = ['update', 'render', 'hud', 'idle', 'total', 'raf'] as const;
export type PerfStage = (typeof PERF_STAGES)[number];

/** Capacidade do anel (quadros). 90 s a 60 fps = 5400; folga pra 144 Hz por 60 s. */
const CAP = 16384;
const NS = PERF_STAGES.length;
const IDX: Record<PerfStage, number> = { update: 0, render: 1, hud: 2, idle: 3, total: 4, raf: 5 };

const on = DEBUG && typeof location !== 'undefined' && new URLSearchParams(location.search).get('perf') === '1';
const buf = on ? new Float64Array(CAP * NS) : new Float64Array(0);
/** marca do início de cada quadro e da etapa em curso */
let n = 0, t0 = 0, tStage = 0, lastRaf = 0, armed = false;
/** contexto opcional por quadro (zumbis vivos etc.) — também pré-alocado */
const ctx = on ? new Float64Array(CAP * 2) : new Float64Array(0);
/** Contadores do quadro em curso (diagnóstico de picos): quadros gerados na hora, vindos do disco, ms gerando no render. */
export const PERF_CNT = ['gen', 'mat', 'genMs', 'tag', 'mapMs', 'ambMs'] as const;
const NC = PERF_CNT.length;
const cnt = new Float64Array(NC);
/** Picos: quadros com total > SPIKE_MS ou intervalo de rAF > 25 ms (etapas + contadores), anel pré-alocado. */
const SPIKE_MS = 12, SCAP = 4096, SW = NS + NC + 2;
const spk = on ? new Float64Array(SCAP * SW) : new Float64Array(0);
let sn = 0;
const genLog: string[] = [];

export const perf = {
  on,
  /** começo do quadro (passar o `now` do rAF) */
  begin(now: number): void {
    if (!on) return;
    const i = (n % CAP) * NS;
    buf[i + 5] = lastRaf ? now - lastRaf : 0;
    lastRaf = now;
    t0 = tStage = performance.now();
    buf[i] = buf[i + 1] = buf[i + 2] = buf[i + 3] = 0;
    cnt.fill(0);
    armed = true;
  },
  /** fecha a etapa atual (o tempo desde a última marca vai pra `s`) */
  mark(s: PerfStage): void {
    if (!on || !armed) return;
    const t = performance.now();
    buf[(n % CAP) * NS + IDX[s]] += t - tStage;
    tStage = t;
  },
  /** fim do quadro: grava o total e avança o anel. zs/fx = contexto (quantos zumbis, partículas). */
  end(zs = 0, fx = 0): void {
    if (!on || !armed) return;
    const i = n % CAP;
    buf[i * NS + 4] = performance.now() - t0;
    ctx[i * 2] = zs; ctx[i * 2 + 1] = fx;
    const b = i * NS;
    if (buf[b + 4] > SPIKE_MS || buf[b + 5] > 25) {
      const o = (sn % SCAP) * SW;
      spk[o] = n; for (let k = 0; k < NS; k++) spk[o + 1 + k] = buf[b + k];
      for (let k = 0; k < NC; k++) spk[o + 1 + NS + k] = cnt[k];
      spk[o + 1 + NS + NC] = zs; sn++;
    }
    n++; armed = false;
  },
  /** soma `v` no contador `k` do quadro em curso (sem alocação) */
  add(k: number, v = 1): void { if (on) cnt[k] += v; },
  /** diagnóstico: chave de um quadro gerado/materializado durante a partida (aloca, mas só quando já houve geração) */
  log(k: string): void { if (on && armed && genLog.length < 8000) genLog.push(n + ' ' + k); },
  genLog: () => genLog.slice(),
  /** etiqueta numérica do quadro (ex.: arena×100 + fase) */
  tag(v: number): void { if (on) cnt[3] = v; },
  /** picos gravados (aloca: só fora do laço) */
  spikes(): Record<string, number>[] {
    const m = Math.min(sn, SCAP), first = sn > SCAP ? sn - SCAP : 0, out: Record<string, number>[] = [];
    for (let j = 0; j < m; j++) {
      const o = ((first + j) % SCAP) * SW, r: Record<string, number> = { f: spk[o] };
      PERF_STAGES.forEach((s, k) => { r[s] = +spk[o + 1 + k].toFixed(2); });
      PERF_CNT.forEach((s, k) => { r[s] = +spk[o + 1 + NS + k].toFixed(2); });
      r.zs = spk[o + 1 + NS + NC];
      out.push(r);
    }
    return out;
  },
  /** descarta o quadro em curso (tela de carga, pausa) sem gravar */
  skip(now: number): void { if (on) { lastRaf = now; armed = false; } },
  reset(): void { n = 0; sn = 0; genLog.length = 0; lastRaf = 0; armed = false; },
  count: () => Math.min(n, CAP),
  /** estatísticas (aloca: só chamar fora do laço) */
  dump(): PerfReport {
    const m = Math.min(n, CAP), first = n > CAP ? n - CAP : 0;
    const stages = {} as PerfReport['stages'];
    const col = new Float64Array(m);
    for (const s of PERF_STAGES) {
      const k = IDX[s];
      for (let j = 0; j < m; j++) col[j] = buf[((first + j) % CAP) * NS + k];
      stages[s] = stats(col, s === 'raf' ? 1 : 0);
    }
    let zmax = 0, zsum = 0;
    for (let j = 0; j < m; j++) { const z = ctx[((first + j) % CAP) * 2]; zsum += z; if (z > zmax) zmax = z; }
    const over = (lim: number) => { let c = 0; for (let j = 0; j < m; j++) if (buf[((first + j) % CAP) * NS + 5] > lim) c++; return c; };
    return {
      frames: m, stages, zumbisMedia: m ? zsum / m : 0, zumbisMax: zmax,
      rafAcima: { '16.7': over(16.7 * 1.25), '33': over(33.4) },
    };
  },
  /** série crua (ms) de uma etapa — pra gráfico */
  series(s: PerfStage): number[] {
    const m = Math.min(n, CAP), first = n > CAP ? n - CAP : 0, k = IDX[s], out: number[] = [];
    for (let j = 0; j < m; j++) out.push(+buf[((first + j) % CAP) * NS + k].toFixed(3));
    return out;
  },
};

export interface StageStats { media: number; p50: number; p95: number; p99: number; max: number; hist: Record<string, number> }
export interface PerfReport { frames: number; stages: Record<PerfStage, StageStats>; zumbisMedia: number; zumbisMax: number; rafAcima: Record<string, number> }

const BINS = [1, 2, 4, 6, 8, 10, 12, 14, 16.7, 20, 25, 33.4, 50, 100, Infinity];
function stats(v: Float64Array, skipFirst: number): StageStats {
  const a = Array.from(v.subarray(Math.min(skipFirst, v.length))).sort((x, y) => x - y);
  const q = (p: number) => (a.length ? a[Math.min(a.length - 1, Math.floor(p * (a.length - 1)))] : 0);
  const hist: Record<string, number> = {};
  let lo = 0;
  for (const b of BINS) { hist[`${lo}-${b === Infinity ? '∞' : b}`] = 0; lo = b; }
  const keys = Object.keys(hist);
  let sum = 0;
  for (const x of a) { sum += x; let i = 0; while (x > BINS[i]) i++; hist[keys[i]]++; }
  const r = (x: number) => +x.toFixed(3);
  return { media: r(a.length ? sum / a.length : 0), p50: r(q(0.5)), p95: r(q(0.95)), p99: r(q(0.99)), max: r(a.length ? a[a.length - 1] : 0), hist };
}

if (on && typeof window !== 'undefined') (window as any).__perf = perf;
