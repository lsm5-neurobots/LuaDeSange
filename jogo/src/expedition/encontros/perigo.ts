// Perigo: horda numa arena com perigos ambientais (Arena.perigos; os perigos valem em qualquer tipo, aqui eles são o foco).
// Sem perigos nos dados, usa barris + fogo. Use o perigo a favor: ele fere os zumbis também.
import type { TipoDef } from './estado';
import { nomePerigo } from './perigos';

export const perigo: TipoDef = {
  sub: 'CUIDADO!',
  start() {},
  hud(_w, R) {
    const n = R.def.ondas.length, ps = (R.def.perigos ?? []).filter((p) => p !== 'barril').map(nomePerigo);
    return { texto: `Limpe a área${n > 1 ? ` · onda ${Math.min(n, Math.max(1, R.onda))}/${n}` : ''}${ps.length ? ` · cuidado: ${ps.join(', ')}` : ''}` };
  },
};
