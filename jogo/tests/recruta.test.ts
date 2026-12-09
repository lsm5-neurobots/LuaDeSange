// Recrutamento pelo chefe no motor: o recruta pendente entra como convidado na arena certa, o desempenho é medido só
// na luta do chefe (w.recruta, lido pelo HUD) e a rolagem sai no fim só se o chefe morreu com ele em campo.
import { describe, it, expect, vi } from 'vitest';
import { makeSim, fighterOf } from './kitSim';
import { initRecruta, recrutaFim, tickRecruta } from '../src/expedition/recruta';
import { recrutaChanceChefe } from '../src/data/balance';
import { kitAssist } from '../src/expedition/kit';
import { aliveSquad } from '../src/expedition/world';

vi.spyOn(console, 'warn').mockImplementation(() => {});

function arma(onde: 'meio' | 'chefe', falhas = 0) {
  const s = makeSim('heroi', 'graca'), w: any = s.w;
  w.arenas = [{ list: ['errante'] }, { list: ['errante'] }, { list: ['acougueiro'] }];
  w.ai = 0; w.phase = 'fight';
  w.cfg.recruta = { charId: 'kaua', membro: { id: 'kaua' }, falhas, onde };
  w.addFighter = (_m: any, x: number, y: number, o: any) => { const f = fighterOf(w, 'kaua', w.fs.length); f.x = x; f.y = y; f.guest = !!o?.guest; return true; };
  initRecruta(w);
  return { s, w };
}

describe('recruta do mapa (chefe)', () => {
  it('"chefe": entra só na arena do chefe, como convidado (não é assist, não segura a expedição)', () => {
    const { s, w } = arma('chefe');
    tickRecruta(w); expect(w.fs.length).toBe(2);
    w.ai = 2; tickRecruta(w);
    expect(w.fs.length).toBe(3);
    const R = w.fs[2];
    expect(R.guest).toBe(true);
    expect(w.recruta.ativo).toBe(false); // chefe ainda não apareceu
    s.L.hp = 3000; kitAssist(w, s.L, true);
    expect(s.log('m:kaua.kAssist')).toBe(0);
    s.L.down = true; s.P!.down = true;
    expect(aliveSquad(w).length).toBe(0);
  });

  it('"meio": entra no meio do caminho; mede desempenho na luta do chefe e rola no fim', () => {
    const { s, w } = arma('meio', 1);
    w.ai = 1; tickRecruta(w);
    expect(w.fs.length).toBe(3);
    const boss = s.zombie(250, { kind: 'acougueiro', boss: true } as any);
    w.boss = boss; w.ai = 2;
    tickRecruta(w);
    expect(w.recruta.ativo).toBe(true);
    w.clock += 30; s.L.hp -= 1000; (w as any).ci = { combo: 12, comboT: 1, best: 12 };
    (w as any).mvLog = { 'm:heroi.hB1': 1, 'm:heroi.hLaunch': 2 };
    tickRecruta(w);
    const d = w.recruta.desempenho;
    expect(d.tempoChefe).toBeCloseTo(30, 0);
    expect(d.comboMax).toBe(12);
    expect(d.golpesVariados).toBe(2);
    expect(d.danoRecebido).toBeGreaterThan(0);
    expect(d.falhas).toBe(1);
    expect(recrutaFim(w)).toBeUndefined(); // chefe vivo: não rola
    boss.dead = true; w.chefe = true; tickRecruta(w);
    const fim = recrutaFim(w)!;
    expect(fim.charId).toBe('kaua');
    expect(fim.chance).toBeCloseTo(recrutaChanceChefe(d).chance, 5);
    expect(fim.ok).toBe(fim.garantido || fim.rolagem < fim.chance);
    expect(fim.fatores.some((f) => f.id === 'pity')).toBe(true);
  });

  it('pity cheio = garantido; recruta que caiu conta contra', () => {
    const { s, w } = arma('chefe', 3);
    w.ai = 2; tickRecruta(w);
    w.boss = s.zombie(250, { kind: 'acougueiro', boss: true } as any); tickRecruta(w);
    w.fs[2].down = true; tickRecruta(w);
    expect(w.recruta.desempenho.recrutaCaiu).toBe(true);
    w.chefe = true; tickRecruta(w);
    const fim = recrutaFim(w)!;
    expect(fim.garantido).toBe(true);
    expect(fim.ok).toBe(true);
  });
});
