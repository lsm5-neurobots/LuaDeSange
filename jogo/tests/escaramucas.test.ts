// Escaramuças no caminho: nenhum trecho longo sem luta, zumbis da própria área, tamanho crescente pelo mapa, sempre
// as mesmas por mapa (sem RNG da partida), geometria igual à dos cenários, e o diretor dispara/limpa sem contar arena.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRng } from '../src/core/rng';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

vi.mock('../src/expedition/combat', () => ({ mkZ: (w: any, kind: string, x: number, y: number) => { const z = { kind, x, y, dead: false, anim: 'idle', done: true, deadT: 0 }; w.zs.push(z); return z; } }));
vi.mock('../src/expedition/pickups', () => ({ rollArenaLoot(w: any, n: number, m: number) { w._loot = { n, m }; }, dropItem() {}, flushArenaLoot() {} }));
vi.mock('../src/expedition/ai', () => ({ aiOf: () => ({ rest: 'chase' }) }));

import { MAPS } from '../src/data/maps';
import { ZOMBIES } from '../src/data/zombies';
import { AREA_LEN, ESC_MAX, ESC_MIN, VAO_MAX, arenasGeo, escaramucasDoMapa, geoMapa, planoEscaramucas, trechos } from '../src/data/maps/escaramucas';
import { buildArenas, director, talvezEscaramuca } from '../src/expedition/director';
import { escaramucasDe, simularExpedicao, arenasDe } from '../tools/balanceSim';

// Escaramuças longas são do modelo ANTIGO (mapa sem `rota`). Os mapas atuais têm rota curta (DESIGN-MAPAS.md): a regra
// legada segue testada sobre uma cópia sem `rota`; no mapa real o corredor curto substitui as escaramuças.
const LEG = (m: any): any => ({ ...m, rota: undefined, areasRota: undefined });
const ARTE: Record<string, string> = { marco_zero: 'marco-zero', veropeso: 'ver-o-peso' };

describe('escaramuças · regra pura', () => {
  for (const map0 of Object.values(MAPS)) {
    const map = LEG(map0);
    it(`${map.id}: nenhum trecho de câmera sem luta passa de ${VAO_MAX}px (antes passava)`, () => {
      const g = geoMapa(map), ar = arenasGeo(map, g), es = planoEscaramucas(map, g, ar);
      expect(Math.max(...trechos(ar).map((t) => t.px))).toBeGreaterThan(VAO_MAX);
      expect(Math.max(...trechos(ar, es).map((t) => t.px))).toBeLessThanOrEqual(VAO_MAX);
    });
  }

  it('só zumbis comuns que já estão nas ondas da área (ou de uma área anterior), 2→5 crescendo pelo mapa', () => {
    for (const map of Object.values(MAPS).map(LEG)) {
      const ids = Object.keys(map.ondas), es = escaramucasDoMapa(map);
      let ant = 0;
      for (const e of es) {
        expect(e.list.length).toBeGreaterThanOrEqual(ESC_MIN);
        expect(e.list.length).toBeLessThanOrEqual(ESC_MAX);
        expect(e.list.length).toBeGreaterThanOrEqual(ant);
        ant = e.list.length;
        const ate = ids.indexOf(e.areaId), pool = new Set(ids.slice(0, ate + 1).flatMap((id) => map.ondas[id].flat()));
        for (const k of e.list) { expect(ZOMBIES[k].boss).toBeFalsy(); expect(pool.has(k)).toBe(true); }
      }
      expect(es[0].list.length).toBe(ESC_MIN);
      expect(es[es.length - 1].list.length).toBe(ESC_MAX);
    }
  });

  it('sempre as mesmas por mapa (hash fixo, não a RNG da partida)', () => {
    const r = Math.random;
    try {
      Math.random = () => 0.999;
      const a = escaramucasDoMapa(LEG(MAPS.marco_zero));
      Math.random = () => 0;
      expect(escaramucasDoMapa(LEG(MAPS.marco_zero))).toEqual(a);
    } finally { Math.random = r; }
  });

  it('comprimentos das áreas e ordem das ondas batem com o DEF dos cenários (art-src/map)', () => {
    for (const map of Object.values(MAPS)) {
      const src = readFileSync(join(__dirname, '..', 'art-src', 'map', `${ARTE[map.id] ?? map.id}.js`), 'utf8');
      const sc = +(/\bSC=(\d+)/.exec(src)?.[1] ?? 0);
      const def = [...src.matchAll(/\{id:'(\w+)'[^\n]*?len:(\d+)/g)].map((m) => ({ id: m[1], len: +m[2] * sc }));
      expect(def.map((d) => d.id)).toEqual(Object.keys(map.ondas));
      for (const d of def) expect(map.areaLen?.[d.id] ?? AREA_LEN).toBe(d.len);
    }
  });
});

// ---------------- diretor ----------------
function mundo(over: any = {}) {
  const map = LEG(MAPS.marco_zero), g = geoMapa(map);
  const AREAS = g.map((A, i) => ({ ...A, n: i + 1, len: A.x1 - A.x0, short: A.id }));
  const lead: any = { slot: 0, x: 0, y: 178, face: 1, down: false, hp: 100, maxhp: 100, state: 'idle', anim: 'idle', m: { lv: 1, nome: 'Lia' } };
  const w: any = {
    cfg: { manual: true, bonus: { dica: 0, loot: 1, cura: 1 }, mapId: map.id, ...over.cfg }, map, MAP: { AREAS }, W: 384,
    phase: 'walk', phaseT: 0, fs: [lead], spots: [], zs: [], proj: [], warns: [], items: [], ai: 0, cam: 0, cleared: 0,
    zk: Object.fromEntries(Object.keys(ZOMBIES).map((k) => [k, { nome: k }])), A: { GORE: { update() {} }, BAU: {} },
    fx() {}, log() {}, banner() {}, setIA() {}, warning() {},
  };
  buildArenas(w);
  w.cam = w.arenas[w.ai].cam;
  return { w, lead };
}

describe('escaramuças · diretor', () => {
  // spawn usa rnd() (= Math.random, semeado pelo replay): aqui também, pra não depender da ordem da suíte
  const real = Math.random;
  beforeEach(() => { Math.random = makeRng(12345); });
  afterEach(() => { Math.random = real; });

  it('a câmera chega na escaramuça: luta trava, zumbis entram pelos dois lados, limpou segue sem contar arena', () => {
    const { w, lead } = mundo();
    const e = w.escs[0];
    expect(e.cam).toBeGreaterThan(w.arenas[0].cam);
    expect(e.cam).toBeLessThan(w.arenas[1].cam);
    w.cam = e.cam - 50; lead.x = w.cam + 200;
    expect(talvezEscaramuca(w)).toBe(false);
    w.cam = e.cam;
    expect(talvezEscaramuca(w)).toBe(true);
    expect(w.phase).toBe('fight');
    expect(w.emb).toBe(true);
    expect(w.esc).toBe(e);
    expect(w.zs.length).toBe(e.list.length);
    expect(w.zs.some((z: any) => z.x < w.cam)).toBe(true);
    expect(w.zs.some((z: any) => z.x > w.cam + w.W)).toBe(true);
    expect(w._loot.n).toBe(e.list.length);
    expect(w._loot.m).toBeLessThan(1); // rende menos que uma arena
    // todos mortos e assentados → volta a andar, arena não conta
    w.zs.forEach((z: any) => { z.dead = true; z.deadT = 5; });
    director(w, 1 / 60);
    expect(w.phase).toBe('walk');
    expect(w.esc).toBeNull();
    expect(w.cleared).toBe(0);
    expect(w.ei).toBe(1);
    expect(talvezEscaramuca(w)).toBe(false); // não repete
  });

  it('o diretor dispara pela caminhada (câmera seguindo o líder) e depois chega na arena', () => {
    const { w, lead } = mundo();
    let lutas = 0;
    for (let f = 0; f < 60 * 60 && w.ai === 0; f++) {
      if (w.phase === 'walk') lead.x += 88 / 60;
      director(w, 1 / 60);
      if (w.phase === 'fight' && w.esc) { lutas++; w.zs.forEach((z: any) => { z.dead = true; z.deadT = 5; }); director(w, 1 / 60); }
    }
    expect(lutas).toBe(w.escs.filter((e: any) => e.cam < w.arenas[1].cam).length);
    expect(w.ai).toBe(1);
  });

  it('escaramuças atrás da arena inicial (?inicio) não disparam; cfg.escaramucas=false desliga', () => {
    const { w } = mundo();
    w.ai = 5; w.cam = w.arenas[5].cam;
    const prox = w.escs.find((e: any) => e.cam > w.cam);
    w.cam = prox.cam;
    expect(talvezEscaramuca(w)).toBe(true);
    expect(w.esc).toBe(prox);
    const o = mundo({ cfg: { escaramucas: false } }).w;
    o.cam = o.escs[0].cam;
    expect(talvezEscaramuca(o)).toBe(false);
    expect(o.phase).toBe('walk');
  });

  it('tipo ausente nesta noite: o trecho fica livre', () => {
    const { w } = mundo();
    w.zk = {};
    w.cam = w.escs[0].cam;
    expect(talvezEscaramuca(w)).toBe(false);
    expect(w.phase).toBe('walk');
  });
});

describe('escaramuças · simulador', () => {
  it('mapa com rota curta: sem escaramuças longas no simulador (só corredores com emboscada pequena)', () => {
    const map = MAPS.marco_zero;
    expect(escaramucasDe(map, false)).toEqual([]);
    expect(arenasDe(map, false).every((a) => typeof a.cam === 'number' || a.cam === undefined)).toBe(true);
  });

  it('mapa legado: mesmas escaramuças do motor, com a força da arena anterior (crescendo pelo mapa)', () => {
    const map = LEG(MAPS.marco_zero), es = escaramucasDe(map, false);
    expect(es.length).toBe(escaramucasDoMapa(map).length);
    const hpZ = (a: { hp: number; list: unknown[] }) => a.hp / a.list.length;
    expect(hpZ(es[es.length - 1])).toBeGreaterThan(hpZ(es[0]) * 3);
    expect(es.every((e) => e.esc && !e.boss)).toBe(true);
  });
});
