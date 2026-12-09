// Arte x dados do elenco: toda anim nova ('N') do catálogo de cada personagem existe no rig/kit de arte (art-src) com o
// mesmo número de quadros, e nada sobra na arte sem estar no catálogo. Lê as fontes de arte (as mesmas do `npm run art`).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ELENCO, CHAR_IDS } from '../src/data/elenco';

const ART = path.resolve(__dirname, '../art-src');

describe('elenco: anims dos dados existem na arte', () => {
  for (const id of CHAR_IDS) {
    const d = ELENCO[id];
    const f = path.join(ART, 'kits', `${id}.js`);
    if (!fs.existsSync(f)) continue;
    it(`${id}: kit de arte tem todas as anims N do catálogo, com os mesmos quadros`, () => {
      const src = fs.readFileSync(f, 'utf8');
      const nome = /const (\w+_KIT)/.exec(src)![1];
      const anims = (new Function(`${src};return ${nome};`)() as { anims(G: unknown): Record<string, { n: number }> }).anims(() => ({}));
      for (const [k, v] of Object.entries(d.anims)) {
        if (v.o !== 'N') continue;
        expect(anims[k], `${id}.${k} ausente na arte`).toBeTruthy();
        expect(anims[k].n, `${id}.${k} quadros`).toBe(v.q);
      }
      expect(Object.keys(anims).filter((k) => !(k in d.anims)), `${id}: anims na arte sem catálogo`).toEqual([]);
    });
  }
  it('heroi: anims N do catálogo estão em art-src/shared/heroi.js', () => {
    const src = fs.readFileSync(path.join(ART, 'shared', 'heroi.js'), 'utf8');
    for (const [k, v] of Object.entries(ELENCO.heroi.anims)) if (v.o === 'N') expect(new RegExp(`\\b${k}\\b`).test(src), `heroi.${k}`).toBe(true);
  });
});
