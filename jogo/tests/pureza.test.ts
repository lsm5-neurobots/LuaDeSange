import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo .mjs sem tipos
import { resumo } from '../tools/checarPureza.mjs';

// src/data/** e src/game/** viram o pacote de regras do servidor (SEGURANCA.md): sem DOM, sem Math.random, sem services/ui/art.
// Violações antigas ficam na ALLOWLIST de tools/checarPureza.mjs (pendências da fase 1); qualquer nova falha aqui.
describe('pureza de src/data e src/game', () => {
  const r = resumo() as { novas: { arquivo: string; linha: number; regra: string; motivo: string }[]; obsoletas: string[] };
  it('não há violações novas', () => {
    expect(r.novas.map((a) => `${a.arquivo}:${a.linha} [${a.regra}] ${a.motivo}`)).toEqual([]);
  });
  it('a allowlist não tem entradas obsoletas', () => {
    expect(r.obsoletas).toEqual([]);
  });
});
