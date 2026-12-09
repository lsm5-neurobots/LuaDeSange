// Horda: mate todas as ondas (o encontro clássico). As ondas são soltas pelo index (Arena.ondas, atraso, lado, elite).
import type { TipoDef } from './estado';

export const horda: TipoDef = {
  sub: 'LIMPE A ÁREA',
  start() {},
  hud(_w, R) {
    const n = R.def.ondas.length;
    return { texto: n > 1 ? `Limpe a área · onda ${Math.min(n, Math.max(1, R.onda))}/${n}` : 'Limpe a área' };
  },
};
