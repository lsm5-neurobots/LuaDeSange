// Mapas novos (Amazônia e Pantanal) e o modelo rápido de expedição do simulador (tools/balanceSim.ts).
import { describe, it, expect } from 'vitest';
import { ORDEM, arenasDe, squadPower } from '../tools/balanceSim';
import { ameaca } from '../src/data/balance';
import { MAPS } from '../src/data/maps';
import type { TeamMember } from '../src/expedition/types';

const membro = (over: Partial<TeamMember> = {}): TeamMember => ({ id: 'hero', kind: 'hero', nome: 'H', lv: 10, arma: { id: 'w', familia: 'pistola', tier: 'raro', nv: 3 }, ...over });
const BONUS = { vida: 1, dano: 1, esquiva: 0, loot: 1, cura: 1, dica: 0 };

describe('balanceamento · mapas novos', () => {
  it('o simulador conhece todos os mapas, em ordem', () => {
    expect(ORDEM).toEqual(['marco_zero', 'olinda', 'pelourinho', 'veropeso', 'lapa', 'amazonia', 'pantanal']);
    for (const id of ORDEM) expect(MAPS[id]).toBeDefined();
  });

  it('a ameaça cresce da Lapa à Amazônia e ao Pantanal', () => {
    expect(ameaca('amazonia', 0)).toBeGreaterThan(ameaca('lapa', 0));
    expect(ameaca('pantanal', 0)).toBeGreaterThan(ameaca('amazonia', 0));
    expect(ameaca('pantanal', 5)).toBeGreaterThan(ameaca('pantanal', 0));
  });

  it('arenas mais duras a cada mapa (vida × dano da 1ª arena)', () => {
    const k = (id: string) => { const a = arenasDe(MAPS[id], false)[0]; return a.hp * a.dmg; };
    for (let i = 1; i < ORDEM.length; i++) expect(k(ORDEM[i])).toBeGreaterThan(k(ORDEM[i - 1]));
    const lua = arenasDe(MAPS.lapa, true)[0], dia = arenasDe(MAPS.lapa, false)[0];
    expect(lua.hp * lua.dmg).toBeGreaterThan(dia.hp * dia.dmg);
  });

  it('atributos aumentam o poder do squad no simulador (mesmas fórmulas do motor)', () => {
    const p0 = squadPower([membro()], BONUS);
    const pf = squadPower([membro({ attrs: { forca: 10 } })], BONUS);
    const pv = squadPower([membro({ attrs: { vida: 10 } })], BONUS);
    expect(pf.dps).toBeCloseTo(p0.dps * 1.4);
    expect(pv.ehp).toBeCloseTo(p0.ehp * 1.5);
  });
});
