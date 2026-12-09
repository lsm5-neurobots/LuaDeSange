// Baú sem chave: o puzzle prende o líder, não pausa o mundo, chama emboscada; errar não encerra (só faz barulho);
// desistir deixa trancado de vez; o líder caído fecha o puzzle como desistência.
import { describe, expect, it, vi } from 'vitest';

// o motor real de zumbis/loot não importa aqui: só contamos quem nasceu
vi.mock('../src/expedition/combat', () => ({ mkZ: (w: any, kind: string, x: number, y: number) => { const z = { kind, x, y, dead: false }; w.zs.push(z); return z; } }));
vi.mock('../src/expedition/pickups', () => ({ rollArenaLoot() {}, dropItem() {}, flushArenaLoot() {} }));
vi.mock('../src/expedition/ai', () => ({ aiOf: () => ({ rest: 'chase' }) }));

import { BAU_EMB, BAU_ERROS_POR_ZUMBI, BAU_EXTRA_MAX, manualSpot, tickBaus } from '../src/expedition/director';
import { sprTarget } from '../src/expedition/world';

function mundo(tipo = 'comum') {
  const sp: any = { t: 'bau', tipo, x: 200, y: 152, state: 'fechado', done: false };
  const t = sprTarget(sp);
  const lead: any = { slot: 0, x: t.x, y: t.y, face: 1, down: false, hp: 100, maxhp: 100, state: 'idle', anim: 'idle' };
  const area = { id: 'a1', x0: 0, x1: 2000, n: 1, short: 'Rua' };
  let pz: any = null, cancelado = 0;
  const w: any = {
    cfg: { manual: true, bonus: { dica: 0, loot: 1 } }, phase: 'walk', phaseT: 0, fs: [lead], spots: [sp], zs: [],
    A: { BAU: { TIPOS: { comum: { nome: 'Baú comum' }, raro: { nome: 'Baú raro' } } } },
    map: { ondas: { a1: [['errante', 'errante']] } }, MAP: { AREAS: [area] }, arenas: [{ cam: 0, area, k: 0, list: ['errante'] }],
    ai: 0, zk: { errante: {} }, cam: 0, W: 384, clock: 0, shake: 0, paused: false, pzOpen: false, bauPz: null,
    fx() {}, log() {}, banner() {}, setIA() {},
    openPuzzle: (_t: string, _n: string, o: any) => { pz = o; return { cancel() { cancelado++; }, hint: () => false }; },
  };
  return { w, sp, lead, pz: () => pz, cancelado: () => cancelado };
}

describe('baú: puzzle sob ataque', () => {
  it('J no baú prende o líder no puzzle sem pausar o mundo e chama a emboscada', () => {
    const { w, sp } = mundo();
    expect(manualSpot(w, w.fs[0], false)).toBe('abrir');
    manualSpot(w, w.fs[0], true);
    expect(w.bauPz?.sp).toBe(sp);
    expect(w.pzOpen).toBe(false); // o loop do engine só para com paused/pzOpen: o mundo segue rodando
    expect(w.phase).toBe('fight');
    expect(w.emb).toBe(true);
    expect(w.zs.length).toBe(BAU_EMB.comum);
  });

  it('baú raro chama mais zumbis (teto 4)', () => {
    const { w } = mundo('raro');
    manualSpot(w, w.fs[0], true);
    expect(w.zs.length).toBe(Math.min(4, BAU_EMB.raro));
  });

  it('errar não encerra: faz barulho e a cada 2 erros vem mais 1 zumbi, com teto', () => {
    const { w, sp, pz } = mundo();
    manualSpot(w, w.fs[0], true);
    const base = w.zs.length;
    for (let i = 1; i <= 20; i++) pz().onErr(i);
    expect(w.bauPz).not.toBeNull();
    expect(sp.state).toBe('fechado');
    expect(w.bauPz.erros).toBe(20);
    expect(w.zs.length - base).toBe(Math.min(BAU_EXTRA_MAX, Math.floor(20 / BAU_ERROS_POR_ZUMBI)));
    expect((w as any)._noise.list.length).toBeGreaterThan(0);
  });

  it('desistir deixa o baú trancado e ele não reabre', () => {
    const { w, sp, pz } = mundo();
    manualSpot(w, w.fs[0], true);
    pz().done(false);
    expect(w.bauPz).toBeNull();
    expect(sp.state).toBe('trancado');
    w.phase = 'walk';
    expect(manualSpot(w, w.fs[0], false)).toBeNull();
  });

  it('resolver abre com loot extra', () => {
    const { w, sp, pz } = mundo();
    manualSpot(w, w.fs[0], true);
    pz().done(true);
    expect(sp.state).toBe('abrindo');
    expect(sp.bonus).toBe(true);
    expect(w.bauPz).toBeNull();
  });

  it('líder caído fecha o puzzle como desistência', () => {
    const { w, sp, cancelado } = mundo();
    manualSpot(w, w.fs[0], true);
    w.fs[0].down = true;
    tickBaus(w, 1 / 60);
    expect(cancelado()).toBe(1);
    expect(w.bauPz).toBeNull();
    expect(sp.state).toBe('trancado');
  });
});
