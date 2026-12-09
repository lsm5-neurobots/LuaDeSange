// Métricas dos desafios (ExpeditionResult.metricas): medidas a cada passo pelo motor de encontros, em todo mapa
// (com ou sem rota). Dano recebido = soma das quedas de vida do squad (sem o recruta convidado); quedas = vezes que um
// lutador do squad caiu; comboMax = maior combo do líder (ci.ts).
import type { MetricasExpedicao } from '../types';
import { ciOf } from '../ci';
import type { World } from '../world';
import { encOf } from './estado';

export function tickMetricas(w: World): void {
  const E = encOf(w), M = E.met;
  for (let i = 0; i < w.fs.length; i++) {
    const f = w.fs[i];
    if (f.guest) continue;
    const prev = E.hpPrev[i];
    if (prev != null && f.hp < prev) M.dano += prev - f.hp;
    E.hpPrev[i] = f.hp;
    if (f.down && !E.downPrev[i]) M.quedas++;
    E.downPrev[i] = !!f.down;
  }
}

/** Extras além do contrato MetricasExpedicao (todos baratos). */
export interface MetricasExtra {
  /** zumbis mortos por perigos do cenário (fogo, carro-bomba, queda da plataforma...) */
  perigoAbates: number;
  /** elites/mini-chefes derrotados */
  elites: number;
  /** golpes do kit executados (w.mvLog: 'm:basic', 'e:borda', 'r:lancado'...) — contadores dos desafios de kit */
  golpes: Record<string, number>;
}

export function metricasDe(w: World, tempo: number): MetricasExpedicao & MetricasExtra {
  const E = encOf(w), M = E.met, rec = w.fs.find((f) => f.guest);
  return {
    comboMax: ciOf(w).best,
    quedas: M.quedas,
    tempo: Math.round(tempo),
    recrutaVivo: !!rec && !rec.down,
    danoRecebido: Math.round(M.dano),
    arenasPerfeitas: M.perfeitas,
    gimmickUsos: M.gimmickUsos,
    eliteSemDano: M.eliteSemDano,
    secretas: [...M.secretas],
    perigoAbates: M.perigoAbates,
    elites: M.elites,
    golpes: { ...(((w as any).mvLog ?? {}) as Record<string, number>) },
  };
}
