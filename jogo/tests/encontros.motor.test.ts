// Motor de encontros (src/expedition/encontros): arenas da rota terminam e o defender perde a arena quando o alvo cai.
// Mundo mínimo, zumbis de mentira (mkZ mockado como em escaramucas.test.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRng } from '../src/core/rng';

vi.mock('../src/expedition/combat', () => ({ mkZ: (w: any, kind: string, x: number, y: number) => { const z = { kind, x, y, dead: false, hp: 10, maxhp: 10, anim: 'idle', done: true, deadT: 0, K: w.zk[kind], uid: ++w.uid }; w.zs.push(z); return z; } }));
vi.mock('../src/expedition/pickups', () => ({ rollArenaLoot() {}, dropItem() {}, flushArenaLoot() {} }));
vi.mock('../src/expedition/ai', () => ({ aiOf: () => ({ rest: 'chase', spawn: (w: any) => ({ x: w.cam + 300, y: 170, face: -1, state: 'chase', anim: 'walk' }) }) }));

import { MAPS } from '../src/data/maps';
import { ZOMBIES } from '../src/data/zombies';
import { geoMapa } from '../src/data/maps/escaramucas';
import { buildArenas } from '../src/expedition/director';
import { encFim, encSegura, startEncontro, tickEncontros } from '../src/expedition/encontros';

function mundo(mapId: string) {
  const map = MAPS[mapId], ids = (map as any).areasRota ?? Object.keys(map.ondas);
  const g = geoMapa(map).filter((A) => ids.includes(A.id));
  const AREAS = g.map((A, i) => ({ ...A, n: i + 1, len: A.x1 - A.x0, short: A.id }));
  const AN = new Proxy({}, { get: () => ({ n: 2, dur: () => 80 }) });
  const lead: any = { art: { has: () => true, F: { ANIMS: AN } }, w: { } , acc: 0, fi: 0, done: false, stunT: 0, dodge: null, checked: null, cd: 0, charge: 0, slot: 0, x: 100, y: 178, face: 1, down: false, hp: 100, maxhp: 100, state: 'idle', anim: 'idle', z: 0, sp: 0, fam: 'bastao', tier: 'comum', m: { lv: 1, nome: 'Lia' } };
  const K = (k: string): any => ({ ...(ZOMBIES as any)[k], nome: k, F: { ANIMS: new Proxy({}, { get: () => ({ n: 1, dur: () => 100 }) }) }, w: 12, top: 50, dmg: 1 });
  const w: any = {
    cfg: { manual: true, bonus: { dica: 0, loot: 1, cura: 1 }, mapId }, map, MAP: { AREAS }, W: 384, mode: 'noite', clock: 0, uid: 0,
    phase: 'walk', phaseT: 0, fs: [lead], spots: [], zs: [], proj: [], warns: [], items: [], pools: [], sparks: [], vfx: [], rings: [], beams: [], actors: [],
    ai: 0, cam: 0, cleared: 0, kills: 0, killsBy: {}, bag: {}, boss: null, hitstop: 0, shake: 0,
    zk: new Proxy({}, { get: (_t, k: string) => (ZOMBIES[k as keyof typeof ZOMBIES] ? K(k) : undefined) }),
    A: { GORE: { update() {}, hit() {}, burst() {}, stain() {}, color: () => ['#a00'] }, BAU: {}, TWEEN: { track: () => 0 } },
    fx() {}, log() {}, banner() {}, setIA() {}, warning() {}, golpeHud() {},
  };
  buildArenas(w);
  return w;
}

const real = Math.random;
beforeEach(() => { Math.random = makeRng(777); });
afterEach(() => { Math.random = real; });

describe('encontros · mapa com rota', () => {
  it('buildRota monta uma arena por item da rota, só nas áreas de areasRota, com o chefe por último', () => {
    for (const map of Object.values(MAPS)) {
      const r: any = map;
      if (!r.rota?.length) continue;
      const w = mundo(map.id);
      expect(w.arenas.length, map.id).toBe(r.rota.length);
      expect(new Set(w.arenas.map((a: any) => a.area.id)).size).toBeLessThanOrEqual(r.areasRota.length);
      for (const a of w.arenas) expect(r.areasRota, `${map.id}/${a.area.id}`).toContain(a.area.id);
      expect(r.rota[r.rota.length - 1].tipo, map.id).toBe('chefe');
    }
  });

  it('defender: alvo sem vida = arena perdida (recuo); alvo vivo e zumbis mortos = encerra normal', () => {
    const w = mundo('marco_zero');
    const i = w.arenas.findIndex((a: any) => a.def?.tipo === 'defender');
    expect(i).toBeGreaterThanOrEqual(0);
    w.ai = i; w.cam = w.arenas[i].cam; w.phase = 'fight';
    startEncontro(w, w.arenas[i]);
    const R = w.enc.run;
    expect(R.tipo).toBe('defender');
    for (let f = 0; f < 120; f++) tickEncontros(w, 1 / 30);
    expect(w.phase).toBe('fight');
    R.st.alvo.hp = 0;
    tickEncontros(w, 1 / 30);
    expect(w.phase).toBe('failed');
    expect(w.recuo).toBe(true);
    expect(w.enc.run).toBeNull();
  });

  it('cada tipo da rota (horda, defender, sobreviver, ninhos...) termina: mortos os zumbis e soltas as ondas, encSegura libera', () => {
    const w = mundo('marco_zero');
    const vistos = new Set<string>();
    for (let i = 0; i < w.arenas.length; i++) {
      const A = w.arenas[i], tipo = A.def?.tipo;
      if (!tipo || tipo === 'chefe' || tipo === 'perseguicao') continue; // perseguição/chefe dependem de IA real
      vistos.add(tipo);
      w.ai = i; w.cam = A.cam; w.phase = 'fight'; w.zs = [];
      startEncontro(w, A);
      let ok = false;
      for (let f = 0; f < 60 * 120 && !ok; f++) {
        tickEncontros(w, 1 / 60); w.clock += 1 / 60;
        if (w.phase === 'failed') break;
        for (const z of w.zs) if (!z.dead) { z.dead = true; z.deadT = 5; }
        for (const p of (w.enc.run?.st.ps ?? []) as any[]) p.dead = true; // ninhos: destruídos pelo squad
        if (w.enc.run && !encSegura(w)) ok = true;
      }
      expect(w.phase, `${tipo} (${A.def.id}) falhou sozinho`).not.toBe('failed');
      expect(ok, `${tipo} (${A.def.id}) não terminou`).toBe(true);
      encFim(w, false);
      expect(w.enc.run).toBeNull();
    }
    expect(vistos.size).toBeGreaterThanOrEqual(3);
  });
});
